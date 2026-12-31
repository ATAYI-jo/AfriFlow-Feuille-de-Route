import { createClient } from "npm:@supabase/supabase-js@2.49.10";
import { needsSecondFactor } from "../_shared/second-factor.ts";

// All new internal-mail attachments are stored in a dedicated PRIVATE Dropbox root.
// Signed receipts bind the bytes, message, sender and original recipients;
// only authenticated message participants can request a temporary download.
const CHUNK=2*1024*1024, MAX=350*1024*1024*1024;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MESSAGE=/^[0-9]{1,16}:[a-z0-9]{1,16}$/;
const origins=new Set((Deno.env.get("AFRIFLOW_ALLOWED_ORIGINS")||"https://afriflow.pages.dev,https://atayi-jo.github.io").split(",").map(x=>x.trim()));
function headers(req:Request) {
 const o=req.headers.get("origin")||"";
 return {...(origins.has(o)?{"Access-Control-Allow-Origin":o,Vary:"Origin"}:{}),"Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
}
function json(req:Request,data:unknown,status=200){return new Response(JSON.stringify(data),{status,headers:headers(req)});}
function folder(){const root=Deno.env.get("DROPBOX_MAIL_PRIVATE_ROOT")||"/AfriFlow-Mail-Private";if(!/^\/[A-Za-z0-9][A-Za-z0-9_-]{1,63}$/.test(root))throw Error("Dossier privé non configuré");return root;}
function normalizeEmail(s:unknown){return String(s||"").trim().toLowerCase();}
function fileName(s:unknown){return String(s||"").replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g,"_").trim().slice(0,160);}
function pathFor(id:string,name:string){if(!UUID.test(id)||!name||fileName(name)!==name)throw Error("Fichier invalide");return folder()+"/"+id+"-"+name;}
function apiArg(value:unknown) {
  return JSON.stringify(value).replace(/[^\x20-\x7e]/g,c=>"\\u"+c.charCodeAt(0).toString(16).padStart(4,"0"));
}
function rawB64(value:string) {
  return Uint8Array.from(atob(value),c=>c.charCodeAt(0));
}
async function dropboxToken(service:ReturnType<typeof createClient>) {
  // Same server-side encrypted refresh token as the Marketplace integration.
  const stored=await service.from("afriflow_private_integrations").select("ciphertext,iv").eq("key","dropbox_refresh_token").maybeSingle();
  let refresh="";
  if(stored.data&&!stored.error) {
    try {
      const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||""));
      const key=await crypto.subtle.importKey("raw",digest,"AES-GCM",false,["decrypt"]);
      refresh=new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:rawB64(stored.data.iv)},key,rawB64(stored.data.ciphertext)));
    } catch { /* fall back only to configured server secret */ }
  }
  refresh=refresh||Deno.env.get("DROPBOX_REFRESH_TOKEN")||"";
  const appKey=Deno.env.get("DROPBOX_APP_KEY")||"fabkaj1klaccpeg";
  const secret=Deno.env.get("DROPBOX_APP_SECRET");
  if(!refresh)throw Error("Dropbox configuration unavailable");
  const body=new URLSearchParams({grant_type:"refresh_token",refresh_token:refresh,client_id:appKey});
  if(secret)body.set("client_secret",secret);
  const response=await fetch("https://api.dropboxapi.com/oauth2/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body});
  const data=await response.json();
  if(!response.ok||!data.access_token)throw Error("Dropbox token unavailable");
  return {token:data.access_token as string,scopes:typeof data.scope==="string"?data.scope.split(/\s+/).filter(Boolean):null};
}
async function storageQuota(token:string) {
  const response=await fetch("https://api.dropboxapi.com/2/users/get_space_usage",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:"null"});
  if(!response.ok)return null;
  const q=await response.json();const used=q?.used,allocated=q?.allocation?.allocated;
  return Number.isFinite(used)&&Number.isFinite(allocated)&&used>=0&&allocated>0?{used,allocated}:null;
}
function scopesOk(scopes:string[]|null) {return scopes===null?null:["account_info.read","files.metadata.read","files.content.read","files.content.write"].every(x=>scopes.includes(x));}
async function inspectFolder(token:string) {
  const response=await fetch("https://api.dropboxapi.com/2/files/get_metadata",{method:"POST",
    headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
    body:JSON.stringify({path:folder()})});
  const data=await response.json();
  if(response.status===409&&data?.error?.[".tag"]==="path"&&data.error.path?.[".tag"]==="not_found")return false;
  if(!response.ok||data?.[".tag"]!=="folder"||data.sharing_info)throw Error("Dropbox folder is unavailable or shared");
  return true;
}
async function ensureFolder(token:string) {
  if(await inspectFolder(token))return;
  const response=await fetch("https://api.dropboxapi.com/2/files/create_folder_v2",{method:"POST",
    headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
    body:JSON.stringify({path:folder(),autorename:false})});
  if(!response.ok) {
    const data=await response.json();
    if(!(response.status===409&&data?.error?.[".tag"]==="path"&&data.error.path?.[".tag"]==="conflict"&&data.error.path.conflict?.[".tag"]==="folder"))
      throw Error("Dropbox destination unavailable");
  }
  if(!await inspectFolder(token))throw Error("Private Dropbox folder unavailable");
}

async function readBounded(req:Request|Response,limit:number) {
  const length=Number(req.headers.get("content-length"));
  if(length>limit)return null;
  const reader=req.body?.getReader();
  if(!reader)return null;
  const chunks:Uint8Array[]=[];let total=0;
  try {
    for(;;) {
      const {done,value}=await reader.read();
      if(done)break;
      total+=value.byteLength;
      if(total>limit){await reader.cancel();return null}
      chunks.push(value);
    }
    const result=new Uint8Array(total);let offset=0;
    for(const chunk of chunks){result.set(chunk,offset);offset+=chunk.length}
    return result;
  } finally {reader.releaseLock()}
}

const b64url=(v:Uint8Array)=>btoa(String.fromCharCode(...v)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
function unurl(s:string){return rawB64(s.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-s.length%4)%4));}
async function signer(){return crypto.subtle.importKey("raw",new TextEncoder().encode(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"]);}
async function sign(v:any){const b=new TextEncoder().encode(JSON.stringify(v));return b64url(b)+"."+b64url(new Uint8Array(await crypto.subtle.sign("HMAC",await signer(),b)));}
async function verify(s:unknown){const [a,b,...rest]=String(s||"").split(".");if(!a||!b||rest.length||a.length>32768)throw Error("Référence invalide");const data=unurl(a);if(!await crypto.subtle.verify("HMAC",await signer(),unurl(b),data))throw Error("Référence invalide");return JSON.parse(new TextDecoder().decode(data));}
function bytes(s:unknown){if(typeof s!=="string"||s.length>Math.ceil(CHUNK*4/3)+8||!/^[A-Za-z0-9+/]*={0,2}$/.test(s))throw Error("Bloc invalide");const b=rawB64(s);if(b.length>CHUNK)throw Error("Bloc invalide");return b;}
async function api(t:string,method:string,payload:unknown){const res=await fetch("https://api.dropboxapi.com/2/"+method,{method:"POST",redirect:"error",headers:{Authorization:"Bearer "+t,"Content-Type":"application/json"},body:JSON.stringify(payload)});if(!res.ok)throw Error("Dropbox indisponible ("+res.status+")");return res.json();}
async function content(t:string,method:string,args:unknown,body:Uint8Array){const res=await fetch("https://content.dropboxapi.com/2/files/"+method,{method:"POST",redirect:"error",headers:{Authorization:"Bearer "+t,"Dropbox-API-Arg":apiArg(args),"Content-Type":"application/octet-stream"},body});if(!res.ok){const err=await res.json().catch(()=>null);const correct=err?.error?.correct_offset??err?.error?.incorrect_offset?.correct_offset??err?.error?.lookup_failed?.incorrect_offset?.correct_offset;if(Number.isSafeInteger(correct))return {correct_offset:correct};throw Error("Dropbox a refusé le transfert ("+res.status+")");}const raw=await res.text();return raw?JSON.parse(raw):{};}
async function receipt(t:string,v:any,metadata:any){if(metadata?.sharing_info||metadata?.size!==v.size||!/^[0-9a-f]{64}$/.test(metadata?.content_hash||""))throw Error("Intégrité de la pièce jointe non confirmée");const {sessionId,expires,kind,...descriptor}=v;return sign({...descriptor,kind:"mail-file-v1",hash:metadata.content_hash});}
async function member(caller:any,user:any){const admin=await caller.rpc("af_is_admin");if(admin.data===true&&!admin.error)return true;const profile=await caller.from("afriflow_market_profiles").select("access_mode").eq("user_id",user.id).maybeSingle();return !profile.error&&["shareholder_approved","collaborator"].includes(profile.data?.access_mode);}
Deno.serve(async(req:Request)=>{
 if(req.headers.get("origin")&&!origins.has(req.headers.get("origin")!))return json(req,{error:"Origine non autorisée"},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:headers(req)});
 if(req.method!=="POST")return json(req,{error:"Méthode interdite"},405);
 try{
  const jwt=(req.headers.get("authorization")||"").replace(/^Bearer\s+/i,"");
  const url=Deno.env.get("SUPABASE_URL")!,key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const opts={auth:{persistSession:false,autoRefreshToken:false}};
  const service=createClient(url,key,opts),caller=createClient(url,Deno.env.get("SUPABASE_ANON_KEY")!,{...opts,global:{headers:{Authorization:"Bearer "+jwt}}});
  const auth=jwt?await service.auth.getUser(jwt):null,user=auth?.data?.user;
  if(auth?.error||!user||!user.email_confirmed_at||user.is_anonymous||user.banned_until&&Date.parse(user.banned_until)>Date.now())return json(req,{error:"Session invalide"},401);
  if(needsSecondFactor(user.factors,jwt)||!await member(caller,user))return json(req,{error:"Accès membre requis"},403);
  const email=normalizeEmail(user.email),len=Number(req.headers.get("content-length")||0);
  if(len>CHUNK*2)return json(req,{error:"Bloc trop volumineux"},413);
  const raw=await readBounded(req,CHUNK*2);if(!raw)return json(req,{error:"Bloc trop volumineux"},413);
  const input=JSON.parse(new TextDecoder().decode(raw)),action=input.action;
  if(action==="download"){
   const v=await verify(input.receipt);
   if(v.kind!=="mail-file-v1"||!MESSAGE.test(v.message)||!UUID.test(v.id)||!Array.isArray(v.recipients)||!v.hash)return json(req,{error:"Pièce jointe invalide"},400);
   const sender=v.uid===user.id&&v.email===email;
   if(!sender&&!v.recipients.includes(email))return json(req,{error:"Accès interdit"},403);
   // Read through the caller's own RLS, never service-role message reads.
   const message=await caller.from("afriflow_state").select("value").eq("key",(sender?"sent:":"msg:")+email+":"+v.message).maybeSingle();
   const m=message.data?.value;
   if(message.error||!m||m.att!==v.message||normalizeEmail(m.from)!==v.email||(!sender&&normalizeEmail(m.to)!==email))return json(req,{error:"Message introuvable"},404);
   const att=await caller.from("afriflow_state").select("value").eq("key","att:"+v.message).maybeSingle();
   if(att.error||normalizeEmail(att.data?.value?.from)!==v.email||!att.data?.value?.files?.some((f:any)=>f?.r===input.receipt))return json(req,{error:"Pièce jointe introuvable"},404);
   const {token:t}=await dropboxToken(service);if(!await inspectFolder(t))return json(req,{error:"Stockage indisponible"},503);
   const path=pathFor(v.id,v.name),meta=await api(t,"files/get_metadata",{path});
   if(meta.sharing_info||meta.size!==v.size||meta.content_hash!==v.hash)return json(req,{error:"Pièce jointe indisponible"},404);
   const link=await api(t,"files/get_temporary_link",{path});
   if(!/^https:\/\//.test(link.link))throw Error("Lien de téléchargement indisponible");
   return json(req,{url:link.link});
  }
  if(action==="start"){
   const size=Number(input.size),name=fileName(input.name),mime=String(input.mime||"application/octet-stream").slice(0,120),message=String(input.message||""),id=crypto.randomUUID();
   const recipients=[...new Set((Array.isArray(input.recipients)?input.recipients:[]).map(normalizeEmail))];
   if(!MESSAGE.test(message)||!name||!Number.isSafeInteger(size)||size<0||size>MAX||!recipients.length||recipients.length>500||recipients.some(x=>!x||x===email||x.length>254))return json(req,{error:"Fichier ou destinataires invalides"},400);
   // Validate against the same active directory used by AfriMail.
   const roster=await caller.from("afriflow_active_member_directory").select("email").in("email",recipients);
   if(roster.error||recipients.some(x=>!(roster.data||[]).some((r:any)=>normalizeEmail(r.email)===x)))return json(req,{error:"Destinataire non autorisé"},403);
   const data=bytes(input.data),v={uid:user.id,email,message,recipients,id,name,mime,size};
   if(data.length!==Math.min(CHUNK,size))return json(req,{error:"Bloc incomplet"},400);
   const {token:t,scopes}=await dropboxToken(service),quota=await storageQuota(t);
   if(scopesOk(scopes)===false||!quota)return json(req,{error:"Connexion Dropbox à vérifier"},503);
   if(quota.allocated-quota.used<size)return json(req,{error:"Espace Dropbox insuffisant"},507);
   await ensureFolder(t);
   if(data.length===size){const meta=await content(t,"upload",{path:pathFor(id,name),mode:"add",autorename:false,mute:true,strict_conflict:true},data);return json(req,{receipt:await receipt(t,v,meta),offset:size});}
   const session=await content(t,"upload_session/start",{close:false},data);
   return json(req,{ticket:await sign({...v,kind:"mail-upload-v1",sessionId:session.session_id,expires:Date.now()+24*60*60*1000}),offset:data.length});
  }
  if(action!=="append"&&action!=="finish")return json(req,{error:"Action inconnue"},400);
  const v=await verify(input.ticket),offset=Number(input.offset),data=bytes(input.data);
  if(v.kind!=="mail-upload-v1"||v.uid!==user.id||v.email!==email||v.expires<Date.now()||!Number.isSafeInteger(offset)||offset<CHUNK||offset+data.length>v.size||!data.length||(action==="finish")!==(offset+data.length===v.size))return json(req,{error:"Session de transfert invalide"},400);
  const {token:t}=await dropboxToken(service),cursor={session_id:v.sessionId,offset};
  if(action==="append"){
   const out=await content(t,"upload_session/append_v2",{cursor,close:false},data);
   if(Number.isSafeInteger(out.correct_offset)&&out.correct_offset!==offset+data.length)throw Error("Décalage de transfert inattendu");
   return json(req,{offset:offset+data.length});
  }
  if(!await inspectFolder(t))return json(req,{error:"Dossier privé indisponible"},503);
  const path=pathFor(v.id,v.name);
  const meta=await content(t,"upload_session/finish",{cursor,commit:{path,mode:"add",autorename:false,mute:true,strict_conflict:true}},data);
  return json(req,{receipt:await receipt(t,v,meta),offset:v.size});
 }catch(e){console.error("AfriMail Dropbox",e instanceof Error?e.message:"Erreur");return json(req,{error:e instanceof Error?e.message:"Transfert indisponible"},500);}
});
