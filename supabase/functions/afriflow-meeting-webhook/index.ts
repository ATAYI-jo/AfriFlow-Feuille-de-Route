import { WebhookReceiver } from "npm:livekit-server-sdk@2.13.3";
import { createClient } from "npm:@supabase/supabase-js@2";
const answer=(message:string,status=200)=>new Response(message,{status,headers:{"Content-Type":"text/plain; charset=UTF-8","Cache-Control":"no-store"}});
Deno.serve(async (req:Request)=>{
  if(req.method!=="POST")return answer("Method not allowed",405);
  const authorization=req.headers.get("authorization");
  if(!authorization)return answer("Unauthorized",401);
  const key=Deno.env.get("LIVEKIT_API_KEY"),secret=Deno.env.get("LIVEKIT_API_SECRET");
  const url=Deno.env.get("SUPABASE_URL"),serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!key||!secret||!url||!serviceKey)return answer("Unavailable",503);
  // Limit bytes before signature verification; never inspect/log unauthenticated payloads.
  if(Number(req.headers.get("content-length")||0)>131072)return answer("Too large",413);
  let raw:string;
  try{
    const reader=req.body?.getReader();
    if(!reader)return answer("Missing body",400);
    const chunks:Uint8Array[]=[];let total=0;
    for(;;){const {done,value}=await reader.read();if(done)break;if(!value)continue;total+=value.byteLength;if(total>131072){await reader.cancel();return answer("Too large",413);}chunks.push(value);}
    const bytes=new Uint8Array(total);let at=0;for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.byteLength;}
    raw=new TextDecoder().decode(bytes);
  }catch{return answer("Bad request",400)}
  let event;
  try{event=await new WebhookReceiver(key,secret).receive(raw,authorization);}catch{return answer("Unauthorized",401)}
  const type={participant_joined:"joined",participant_left:"left",participant_connection_aborted:"aborted"} as const;
  const kind=type[event.event as keyof typeof type];
  if(!kind)return answer("Ignored",200);
  const room=event.room,participant=event.participant;
  const mt=/^af-(m[a-z0-9]{5,35})$/.exec(String(room?.name||""));
  const identity=String(participant?.identity||"");
  const validId=(x:unknown)=>typeof x==="string"&&x.length>0&&x.length<=120&&/^[A-Za-z0-9_-]+$/.test(x);
  const eventId=String(event.id||""),roomSid=String(room?.sid||""),participantSid=String(participant?.sid||"");
  const seconds=Number(event.createdAt);
  if(!mt||!validId(eventId)||!validId(roomSid)||!validId(participantSid)||
     !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identity)||
     !Number.isSafeInteger(seconds)||seconds<=0||seconds>Math.floor(Date.now()/1000)+60)return answer("Ignored",200);
  try{
    const service=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
    const meetingId=mt[1];
    const {data:row,error:meetingError}=await service.from("afriflow_state").select("value").eq("key","meet:"+meetingId).maybeSingle();
    if(meetingError)return answer("Unavailable",503);
    if(!row||!["visio","audio"].includes(row.value?.mode))return answer("Ignored",200);
    const start=Number(row.value.start),dur=Number(row.value.dur||60),occurred=seconds*1000;
    if(!Number.isFinite(start)||!Number.isFinite(dur)||occurred<start-900000||occurred>start+dur*60000+7200000)return answer("Ignored",200);
    const {data:userData,error:userError}=await service.auth.admin.getUserById(identity);
    if(userError)return answer(userError.status===404?"Ignored":"Unavailable",userError.status===404?200:503);
    const email=String(userData?.user?.email||"").toLowerCase();
    if(!email||email==="afriflow.info@gmail.com")return answer("Ignored",200);
    const {error}=await service.from("afriflow_meeting_media_events").upsert({
      event_id:eventId,meeting_id:meetingId,room_sid:roomSid,participant_sid:participantSid,user_id:identity,
      kind,occurred_at:new Date(occurred).toISOString()
    },{onConflict:"event_id",ignoreDuplicates:true});
    if(error){console.warn("AfriMeet media event could not be saved",error.code);return answer("Unavailable",503);}
    return answer("OK");
  }catch{console.warn("AfriMeet media event unavailable");return answer("Unavailable",503);}
});
