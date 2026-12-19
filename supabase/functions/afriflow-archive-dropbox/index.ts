import { createClient } from "npm:@supabase/supabase-js@2.49.10";
const reply = (status: number, label: string) => new Response(label, {status, headers:{"Cache-Control":"no-store"}});
const arg = (value: unknown) => JSON.stringify(value).replace(/[^\x20-\x7E]/g,
  ch => "\\u"+ch.charCodeAt(0).toString(16).padStart(4,"0"));

Deno.serve(async req => {
  if(req.method!=="POST") return reply(405,"method");
  const ticket=req.headers.get("x-af-copy");
  if(!ticket || !/^[0-9a-f]{64}$/.test(ticket)) return reply(403,"denied");
  let stage="claim";
  try {
    const client=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      {auth:{persistSession:false,autoRefreshToken:false}});
    const {data:job,error}=await client.rpc("af_claim_dropbox_copy",{ticket});
    if(error) return reply(503,stage);
    if(!job) return reply(403,"denied");
    stage="decode";
    const bytes=Uint8Array.from(atob(job.content),c=>c.charCodeAt(0));
    if(bytes.length!==job.bytes || !Number.isInteger(job.slot) || job.slot<1 || job.slot>7) return reply(500,stage);
    stage="configuration";
    const key=Deno.env.get("DROPBOX_APP_KEY"), refresh=Deno.env.get("DROPBOX_REFRESH_TOKEN");
    const root=(Deno.env.get("DROPBOX_ROOT")||"").replace(/\/+$/,"");
    if(!key || !refresh || (root && !root.startsWith("/"))) return reply(503,stage);
    const path=root+"/AfriFlow-Recovery-v1/day-"+job.slot+".pgp";
    const auth=new URLSearchParams({grant_type:"refresh_token",client_id:key,refresh_token:refresh});
    const secret=Deno.env.get("DROPBOX_APP_SECRET");
    if(secret) auth.set("client_secret",secret);
    stage="oauth";
    const response=await fetch("https://api.dropboxapi.com/oauth2/token",{
      method:"POST",body:auth,redirect:"error",signal:AbortSignal.timeout(8000)});
    if(!response.ok) return reply(503,stage+" "+response.status);
    const token=(await response.json()).access_token;
    if(!token) return reply(503,stage);
    const send=(op:string,params:unknown,body?:Uint8Array)=>fetch("https://content.dropboxapi.com/2/files/"+op,{
      method:"POST",redirect:"error",signal:AbortSignal.timeout(18000),
      headers:{Authorization:"Bearer "+token,"Dropbox-API-Arg":arg(params),
        ...(body?{"Content-Type":"application/octet-stream"}:{})},body
    });
    stage="upload";
    // Never overwrite an unknown file. A lost receipt can be recovered by re-reading identical bytes.
    const mode=job.previous ? {".tag":"update",update:job.previous} : "add";
    const saved=await send("upload",{path,mode,autorename:false,mute:true,strict_conflict:true},bytes);
    if(!saved.ok && saved.status!==409) return reply(503,stage+" "+saved.status);
    const rev=saved.ok ? (await saved.json()).rev : null;
    stage="download";
    const result=await send("download",{path});
    if(!result.ok) return reply(503,stage+" "+result.status);
    const meta=JSON.parse(result.headers.get("Dropbox-API-Result")||"{}");
    if(!meta.rev || (rev && meta.rev!==rev) || meta.size!==bytes.length) return reply(409,"file conflict");
    const copy=new Uint8Array(await result.arrayBuffer());
    if(copy.length!==bytes.length || !copy.every((v,i)=>bytes[i]===v)) return reply(409,"mismatch");
    stage="receipt";
    const ack=await client.rpc("af_ack_dropbox_copy",{copy_day:job.day,copy_bytes:copy.length,copy_rev:meta.rev});
    return ack.error || !ack.data ? reply(503,stage) : reply(200,"verified");
  } catch {return reply(503,stage);}
});
