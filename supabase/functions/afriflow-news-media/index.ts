import { createClient } from "npm:@supabase/supabase-js@2.49.10";
import { needsSecondFactor } from "../_shared/second-factor.ts";

// Never return Dropbox tokens, URLs or internal paths to browsers.
const MB=1024*1024;
const formats: Record<string,{ext:string,max:number}> = {
  "video/mp4":{ext:"mp4",max:12*MB},
  "audio/mpeg":{ext:"mp3",max:8*MB},
  "audio/mp4":{ext:"m4a",max:8*MB},
  "image/jpeg":{ext:"jpg",max:2*MB},
  "image/gif":{ext:"gif",max:3*MB},
};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const defaults=["https://afriflow.pages.dev","https://atayi-jo.github.io"];
function originAllowed(req:Request) {
  const configured=(Deno.env.get("AFRIFLOW_ALLOWED_ORIGINS")||"").split(",").map(x=>x.trim()).filter(Boolean);
  return new Set(configured.length?configured:defaults).has(req.headers.get("origin")||"");
}
function headers(req:Request) {
  return {...(originAllowed(req)?{"Access-Control-Allow-Origin":req.headers.get("origin")!,Vary:"Origin"}:{}),
    "Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info,x-af-media-action,x-af-media-mime",
    "Access-Control-Allow-Methods":"POST, OPTIONS",
    "Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Content-Type":"application/json"};
}
function json(req:Request, value:unknown, status=200) {
  return new Response(JSON.stringify(value),{status,headers:headers(req)});
}
function folder() {
  // The business documents root may already be shared in Dropbox. Fail closed
  // unless it is a dedicated root-level private folder. The chosen default
  // is outside the shared AfriFlow directory; metadata is checked on access.
  const path=Deno.env.get("DROPBOX_NEWS_PRIVATE_ROOT")||"/AfriFlow-Media-Private";
  if(!/^\/[A-Za-z0-9][A-Za-z0-9_-]{1,63}$/.test(path))throw Error("Private Dropbox root not configured");
  return path;
}
function pathFor(id:string,mime:string) {
  if(!UUID.test(id)||!Object.hasOwn(formats,mime))throw Error("Invalid media descriptor");
  return folder()+"/"+id.toLowerCase()+"."+formats[mime].ext;
}

// Fixed provider and paths. Never resolve a supplied URL or follow redirects.
function youtubeVideoId(value:unknown){
  if(typeof value!=="string"||value.length>2048||!/^https:\/\/[a-zA-Z0-9.-]+(?:[/?#][A-Za-z0-9._~!$&'()*+,;=:@%/?#-]*)?$/.test(value)||
    /%(?![0-9a-f]{2})|%(?:0[0-9a-f]|1[0-9a-f]|7f|5c)/i.test(value))return null;
  try{
    const u=new URL(value);let id:string|null=null;
    if(u.protocol!=="https:"||u.port||u.username||u.password)return null;
    if(u.hostname==="youtu.be")id=/^\/([A-Za-z0-9_-]{11})\/?$/.exec(u.pathname)?.[1]||null;
    else if(["youtube.com","www.youtube.com","m.youtube.com"].includes(u.hostname)){
      if(u.pathname==="/watch"&&u.searchParams.getAll("v").length===1)id=u.searchParams.get("v");
      else id=/^\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{11})\/?$/.exec(u.pathname)?.[1]||null;
    }
    return id&&/^[A-Za-z0-9_-]{11}$/.test(id)?id:null;
  }catch{return null}
}
function previewText(value:unknown,max:number){
  return typeof value==="string"?value.replace(/[\u0000-\u001f\u007f]/g," ").trim().slice(0,max):"";
}
async function providerFetch(url:string){
  return fetch(url,{redirect:"error",signal:AbortSignal.timeout(6000),headers:{"Accept":"application/json, image/jpeg","Cache-Control":"no-cache"}});
}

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
function signature(bytes:Uint8Array,mime:string) {
  if(bytes.length<16)return false;
  const ascii=(start:number,n:number)=>String.fromCharCode(...bytes.slice(start,start+n));
  if(mime==="image/jpeg")return bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff&&bytes[bytes.length-2]===0xff&&bytes[bytes.length-1]===0xd9;
  if(mime==="image/gif")return (ascii(0,6)==="GIF87a"||ascii(0,6)==="GIF89a")&&bytes[bytes.length-1]===0x3b;
  // These are container signatures, not a codec/transcoding guarantee.
  if(mime==="video/mp4"||mime==="audio/mp4")return ascii(4,4)==="ftyp";
  return mime==="audio/mpeg"&&(ascii(0,3)==="ID3"||(bytes[0]===0xff&&(bytes[1]&0xe0)===0xe0));
}

Deno.serve(async(req:Request)=>{
  if(req.headers.get("origin")&&!originAllowed(req))return json(req,{error:"Origine non autorisée"},403);
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:headers(req)});
  if(req.method!=="POST")return json(req,{error:"Méthode interdite"},405);
  try {
    const jwt=(req.headers.get("authorization")||"").replace(/^Bearer\s+/i,"");
    if(!jwt)return json(req,{error:"Connexion requise"},401);
    const url=Deno.env.get("SUPABASE_URL")!,key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const service=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data:{user},error:authError}=await service.auth.getUser(jwt);
    if(authError||!user||!user.email_confirmed_at)return json(req,{error:"Session invalide"},401);
    if(needsSecondFactor(user.factors,jwt))return json(req,{error:"Double authentification requise"},403);
    const caller=createClient(url,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:"Bearer "+jwt}},auth:{persistSession:false,autoRefreshToken:false}});

    if(req.headers.get("x-af-media-action")==="upload") {
      const {data:admin,error}=await caller.rpc("af_is_admin");
      if(error||admin!==true)return json(req,{error:"Accès administrateur requis"},403);
      const contentType=(req.headers.get("content-type")||"").toLowerCase().split(";")[0].trim();
      const declared=(req.headers.get("x-af-media-mime")||"").toLowerCase().trim();
      // Retain legacy correct binary requests, and accept the SDK's default octet-stream.
      if(declared&&contentType!=="application/octet-stream"&&contentType!==declared)return json(req,{error:"Type de fichier contradictoire"},415);
      const mime=contentType==="application/octet-stream"?declared:contentType;
      if(!Object.hasOwn(formats,mime))return json(req,{error:"Formats JPEG, GIF, MP4, MP3 et M4A uniquement"},415);
      if(req.headers.get("content-length")==="0")return json(req,{error:"Fichier reçu vide"},400);
      const bytes=await readBounded(req,formats[mime].max);
      if(!bytes)return json(req,{error:"Fichier trop volumineux"},413);
      if(!bytes.length)return json(req,{error:"Fichier reçu vide"},400);
      if(!signature(bytes,mime))return json(req,{error:"Fichier média non reconnu"},415);
      const id=crypto.randomUUID(),path=pathFor(id,mime);
      const {token,scopes}=await dropboxToken(service);
      const quota=await storageQuota(token);
      if(scopesOk(scopes)===false||!quota)return json(req,{error:"Dropbox non vérifié : reconnecte le stockage avant le transfert"},503);
      if(quota.allocated-quota.used<bytes.length)return json(req,{error:"Espace Dropbox insuffisant"},507);
      await ensureFolder(token);
      const uploaded=await fetch("https://content.dropboxapi.com/2/files/upload",{method:"POST",
        headers:{Authorization:"Bearer "+token,"Dropbox-API-Arg":apiArg({path,mode:"add",autorename:false,mute:true,strict_conflict:true}),"Content-Type":"application/octet-stream"},
        body:bytes});
      if(!uploaded.ok)throw Error("Dropbox upload refused");
      const metadata=await uploaded.json();
      if(metadata.sharing_info||metadata.size!==bytes.length||typeof metadata.content_hash!=="string"||!(/^[0-9a-f]{64}$/).test(metadata.content_hash))throw Error("Dropbox upload integrity unavailable");
      const {data,error:registerError}=await service.rpc("af_register_news_media",{p_id:id,p_mime:mime,p_size:bytes.length,p_hash:metadata.content_hash});
      if(registerError||!data)throw Error("Media registration unavailable");
      return json(req,{media:data},201);
    }

    const requestBody=await readBounded(req,4096);
    if(!requestBody)return json(req,{error:"Requête invalide"},400);
    let request:{action?:unknown,id?:unknown,url?:unknown};
    try{request=JSON.parse(new TextDecoder().decode(requestBody))}catch{return json(req,{error:"Requête invalide"},400)}
    if(request?.action==="link-preview"||request?.action==="link-thumbnail"){
      const {data:admin,error}=await caller.rpc("af_is_admin");
      if(error||admin!==true)return json(req,{error:"Accès administrateur requis"},403);
      const id=youtubeVideoId(request.url);
      if(!id)return json(req,{error:"Lien YouTube non reconnu"},400);
      // The supplied URL, its tracking query parameters, and user credentials
      // never leave AfriFlow. Only the canonical public video ID is sent.
      if(request.action==="link-preview"){
        const params=new URLSearchParams({url:"https://www.youtube.com/watch?v="+id,format:"json"});
        const response=await providerFetch("https://www.youtube.com/oembed?"+params.toString());
        if(!response.ok||!response.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return json(req,{error:"Aperçu indisponible"},404);
        const bytes=await readBounded(response,64*1024);
        if(!bytes)return json(req,{error:"Aperçu invalide"},422);
        const info=JSON.parse(new TextDecoder().decode(bytes));
        const title=previewText(info?.title,55),author=previewText(info?.author_name,120);
        if(!title||info?.provider_name!=="YouTube"||info?.type!=="video")return json(req,{error:"Aperçu indisponible"},404);
        // No HTML, embed code, remote thumbnail URL or untrusted metadata survives.
        return json(req,{title,author});
      }
      const response=await providerFetch("https://i.ytimg.com/vi/"+id+"/hqdefault.jpg");
      if(!response.ok||response.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="image/jpeg")return json(req,{error:"Miniature indisponible"},404);
      const bytes=await readBounded(response,formats["image/jpeg"].max);
      if(!bytes||!signature(bytes,"image/jpeg"))return json(req,{error:"Miniature invalide"},422);
      // Local preview only. Existing upload flow handles quota, privacy and registry after Publish.
      return new Response(bytes,{headers:{...headers(req),"Content-Type":"application/octet-stream"}});
    }
    if(request?.action==="status"){
      const {data:admin,error}=await caller.rpc("af_is_admin");
      if(error||admin!==true)return json(req,{error:"Accès administrateur requis"},403);
      const {token,scopes}=await dropboxToken(service);
      const q=await storageQuota(token);
      let privateFolder="absent";
      try{if(await inspectFolder(token))privateFolder="private";}catch{privateFolder="unavailable_or_shared";}
      return json(req,{connected:true,privateFolder,used:q?.used??null,allocated:q?.allocated??null,requiredScopes:scopesOk(scopes)});
    }
    if(request?.action!=="read"||typeof request.id!=="string"||!UUID.test(request.id))return json(req,{error:"Média invalide"},400);
    const {data:media,error:readError}=await caller.rpc("af_news_media_info",{p_id:request.id});
    if(readError)return json(req,{error:"Accès réservé"},403);
    if(!media)return json(req,{error:"Média non publié"},404);
    const path=pathFor(media.id,media.mime);
    const {token}=await dropboxToken(service);
    if(!await inspectFolder(token))return json(req,{error:"Média temporairement indisponible"},503);
    const downloaded=await fetch("https://content.dropboxapi.com/2/files/download",{method:"POST",
      headers:{Authorization:"Bearer "+token,"Dropbox-API-Arg":apiArg({path})}});
    if(!downloaded.ok||!downloaded.body)return json(req,{error:"Média temporairement indisponible"},503);
    // Compare the Dropbox metadata to the registered upload before transferring bytes.
    const metadata=JSON.parse(downloaded.headers.get("Dropbox-API-Result")||"{}");
    if(metadata.sharing_info||metadata.size!==media.size||metadata.content_hash!==media.hash||media.size>formats[media.mime].max){
      await downloaded.body.cancel();
      return json(req,{error:"Média modifié ou invalide"},409);
    }
    // Supabase JS decodes application/octet-stream as Blob. Use typed object URLs in the client.
    return new Response(downloaded.body,{headers:{...headers(req),"Content-Type":"application/octet-stream"}});
  } catch {
    // Don't log tokens, filenames or private storage paths.
    return json(req,{error:"Service média temporairement indisponible"},503);
  }
});
