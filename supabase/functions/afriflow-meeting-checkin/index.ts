import { needsSecondFactor } from "../_shared/second-factor.ts";
import { AccessToken, RoomServiceClient, TrackSource } from "npm:livekit-server-sdk@2.13.3";
import { createClient } from "npm:@supabase/supabase-js@2";

const origins=new Set(["https://afriflow.pages.dev","https://atayi-jo.github.io"]);
function cors(req:Request){
 const origin=req.headers.get("origin")||"",custom=(Deno.env.get("AFRIFLOW_ALLOWED_ORIGINS")||"").split(",").map(x=>x.trim()).filter(Boolean);
 return {...((custom.length?new Set(custom):origins).has(origin)?{"Access-Control-Allow-Origin":origin,Vary:"Origin"}:{}),
 "Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info",
 "Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json","Cache-Control":"no-store"};
}
function reply(req:Request,data:unknown,status=200){return new Response(JSON.stringify(data),{status,headers:cors(req)});}
Deno.serve(async(req:Request)=>{
 // Capture trusted arrival before authentication/database latency. The client
 // cannot supply or backdate this value; the database validates and merges it.
 const receivedAt=new Date().toISOString();
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors(req)});
 if(req.method!=="POST")return reply(req,{error:"Méthode interdite"},405);
 if(req.headers.get("origin")&&!cors(req)["Access-Control-Allow-Origin"])return reply(req,{error:"Origine interdite"},403);
 try{
  const token=(req.headers.get("authorization")||"").replace(/^Bearer\s+/i,"");
  if(!token)return reply(req,{error:"Connexion requise"},401);
  const service=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:auth,error:authErr}=await service.auth.getUser(token),user=auth.user;
  if(authErr||!user?.id||!user.email||!user.email_confirmed_at)return reply(req,{error:"Session invalide"},401);
  if (needsSecondFactor(user.factors, token)) return reply(req,{error:"Double authentification requise"},403);
  const payload=await req.json().catch(()=>({}));
  const url=Deno.env.get("LIVEKIT_URL")?.trim()||"", key=Deno.env.get("LIVEKIT_API_KEY")?.trim(), secret=Deno.env.get("LIVEKIT_API_SECRET")?.trim();
  const ready=!!(key&&secret&&/^wss:\/\/[a-z0-9-]+\.livekit\.cloud\/?$/i.test(url));
  const isModerator=async()=>{
    const {data:cfg}=await service.from("afriflow_state").select("value").eq("key","pub:meetcfg").maybeSingle();
    return !!cfg?.value?.censeurs?.some((email:string)=>email.trim().toLowerCase()===user.email!.toLowerCase());
  };
  if(payload.action==="capabilities"){
    if(!await isModerator()){
      // L’administrateur peut vérifier le service, sans programmer de réunion.
      const {data:admin,error:denied}=await service.from("afriflow_admins")
        .select("email").eq("email",user.email.toLowerCase()).maybeSingle();
      if(denied||!admin)return reply(req,{visio:false},403);
    }
    if(!ready)return reply(req,{visio:false,reason:"configuration"});
    // Probe a reserved name without creating a room or exposing room metadata.
    try{
      const probe=new AccessToken(key!,secret!,{ttl:60});
      probe.addGrant({roomList:true});
      const endpoint=new URL("/twirp/livekit.RoomService/ListRooms",url.replace(/^wss:/,"https:"));
      const response=await fetch(endpoint,{method:"POST",redirect:"error",signal:AbortSignal.timeout(7000),
        headers:{"Content-Type":"application/json","Authorization":"Bearer "+await probe.toJwt()},
        body:JSON.stringify({names:["afrimeet-readiness"]})});
      if(!response.ok){
        // Ne pas journaliser la réponse, qui peut contenir un identifiant.
        const detail=await response.text();
        const reason=/invalid signature|signature|cryptographic/i.test(detail)?"signature":
          /unknown api key|api key.{0,80}(not found|invalid)|invalid api key|invalid token issuer/i.test(detail)?"key":
          /expired|not valid yet|not yet valid/i.test(detail)?"clock":
          response.status===401?"credentials":response.status===403?"permission":"unavailable";
        console.warn("AfriMeet readiness",response.status,reason);
        return reply(req,{visio:false,reason});
      }
      const result=await response.json();
      return reply(req,{visio:!!result&&typeof result==="object"&&!result.error});
    }catch{
      console.warn("AfriMeet readiness network");
      return reply(req,{visio:false,reason:"unavailable"});
    }
  }
  const meetingId=String(payload.meetingId||"");
  if(!/^m[a-z0-9]{5,35}$/.test(meetingId))return reply(req,{error:"Réunion invalide"},400);
  const {data:row,error:readError}=await service.from("afriflow_state").select("value").eq("key","meet:"+meetingId).maybeSingle();
  if(readError||!row)return reply(req,{error:"Réunion indisponible"},404);
  const meeting=row.value, room="af-"+meetingId;
  const internal=["visio","audio"].includes(meeting.mode);
  if(internal&&!ready)return reply(req,{error:"Visio non configurée"},503);
  if(payload.action==="mute"||payload.action==="remove"){
    if(!internal||!await isModerator()||!meeting.invitees?.includes(user.email.toLowerCase())||
       Date.now()<Number(meeting.start)-900000||Date.now()>Number(meeting.start)+meeting.dur*60000)
      return reply(req,{error:"Modération interdite"},403);
    const client=new RoomServiceClient(url.replace(/^wss:/,"https:"),key!,secret!);
    if(payload.action==="mute")await client.mutePublishedTrack(room,payload.identity,payload.sid,true);
    else await client.removeParticipant(room,payload.identity);
    return reply(req,{ok:true});
  }
  const {data,error}=await service.rpc("af_meeting_checkin_write",{
    p_meeting_id:meetingId,p_user_id:user.id,p_received_at:receivedAt,
    p_source:String(payload.source||"home")
  });
  if(error){
    const status=error.code==="42501"?403:error.code==="P0002"?404:error.code==="22023"?409:503;
    return reply(req,{error:status===503?"Pointage indisponible. Réessayez sans fermer cette invitation.":error.message},status);
  }
  if(!data?.ok||!data.record)throw new Error("Réponse de pointage incomplète");
  if(internal){
    if(data.meeting.mode!==meeting.mode)return reply(req,{error:"Réunion modifiée, réessayez."},409);
    const moderator=await isModerator();
    const access=new AccessToken(key!,secret!,{identity:user.id,metadata:JSON.stringify({moderator}),name:String(user.user_metadata?.full_name||"Membre").slice(0,80),ttl:120});
    access.addGrant({room,roomJoin:true,canPublish:true,canSubscribe:true,canPublishData:true,canUpdateOwnMetadata:false,
      ...(meeting.mode==="audio"?{canPublishSources:[TrackSource.MICROPHONE]}:{})});
    // The meeting check-in above verified membership, invitation and time.
    // Expose only the invited roster's display names and LiveKit identities.
    // No email addresses, private profiles, or other meetings are returned.
    let roster: {identity:string,name:string}[]|undefined;
    if(Array.isArray(meeting.invitees)){
      const invitees=[...new Set<string>(meeting.invitees.filter((e:unknown)=>typeof e==="string").map((e:string)=>e.trim().toLowerCase()).filter(Boolean))];
      if(invitees.length<=300){
        try{
          const {data:people,error:rosterError}=invitees.length?await service.from("afriflow_member_directory").select("user_id,email,display_name,first_name,last_name").in("email",invitees):{data:[],error:null};
          if(!rosterError){
            const byEmail=new Map((people||[]).map(person=>[String(person.email).trim().toLowerCase(),person]));
            roster=invitees.filter(email=>email!=="afriflow.info@gmail.com").map((email,index)=>{
              const person=byEmail.get(email);
              const name=person?.display_name||[person?.first_name,person?.last_name].filter(Boolean).join(" ");
              return {identity:person?.user_id||("invited-"+index),name:String(name||"Invité "+(index+1)).slice(0,80)};
            });
          }
        }catch{ /* The call itself must remain usable if the roster lookup is unavailable. */ }
      }
    }
    data.visio={url,token:await access.toJwt(),moderator,roster};
  }
  return reply(req,data);
 }catch(e){console.error("afriflow-meeting-checkin",e instanceof Error?e.name:"error");return reply(req,{error:"Pointage indisponible"},503);}
});
