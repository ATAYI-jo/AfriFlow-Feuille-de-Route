import { createClient } from "npm:@supabase/supabase-js@2.49.10";
const bucket = "afriflow-recovery-private-v1";
const reply = (status: number, label: string) => new Response(label, {status, headers:{"Cache-Control":"no-store"}});
Deno.serve(async req => {
  if(req.method !== "POST") return reply(405,"method");
  const ticket = req.headers.get("x-af-copy");
  if(!ticket || !/^[0-9a-f]{64}$/.test(ticket)) return reply(403,"denied");
  let stage="claim";
  try {
    const client=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      {auth:{persistSession:false,autoRefreshToken:false}});
    const {data:job,error}=await client.rpc("af_take_encrypted_copy",{ticket});
    if(error) return reply(503,stage);
    if(!job) return reply(403,"denied");
    stage="decode";
    const bytes=Uint8Array.from(atob(job.content),c=>c.charCodeAt(0));
    if(bytes.length!==job.bytes || !/^business-v1\/day-[1-7]\.pgp$/.test(job.path)) return reply(500,stage);
    stage="private bucket";
    let info=await client.storage.getBucket(bucket);
    if(!info.data){
      await client.storage.createBucket(bucket,{public:false,fileSizeLimit:16777216});
      info=await client.storage.getBucket(bucket);
    }
    if(info.error || info.data?.public!==false) return reply(503,stage);
    stage="upload";
    const store=client.storage.from(bucket);
    const saved=await store.upload(job.path,bytes,{contentType:"application/octet-stream",upsert:true,cacheControl:"0"});
    if(saved.error) return reply(503,stage);
    stage="readback";
    const result=await store.download(job.path);
    if(result.error||!result.data) return reply(503,stage);
    const copy=new Uint8Array(await result.data.arrayBuffer());
    if(copy.length!==bytes.length || !copy.every((v,i)=>bytes[i]===v)) return reply(500,"mismatch");
    stage="receipt";
    const ack=await client.rpc("af_ack_encrypted_copy",{copy_day:job.day,copy_bytes:copy.length});
    return ack.error || !ack.data ? reply(503,stage) : reply(200,"verified");
  } catch {return reply(503,stage);}
});
