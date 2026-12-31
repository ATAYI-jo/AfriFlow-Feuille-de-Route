import test from "node:test";
import assert from "node:assert/strict";
let handler;
const envValues={SUPABASE_URL:"https://stub.example",SUPABASE_SERVICE_ROLE_KEY:"dummy",AFRIMAIL_ENABLED:"true"};
globalThis.Deno={env:{get:k=>envValues[k]},serve:fn=>{handler=fn}};
await import("../supabase/functions/afrimail-provision/index.ts");
test("unauthorized origins rejected before network", async()=>{
 const r=await handler(new Request("https://stub.example",{method:"POST",headers:{origin:"https://evil.example"}}));
 assert.equal(r.status,403);
});
test("no real claim when database enable flag absent",async()=>{
 const old=globalThis.fetch;let count=0;globalThis.fetch=async(url)=>{
  ++count;if(url.includes("afrimail_provision_settings"))return new Response(JSON.stringify([{enabled:false,department_id:"od-123",free_limit:20}]),{status:200});assert.match(url,/\/auth\/v1\/user$/);
  return new Response(JSON.stringify({id:"mock-user",email:"member@example.net",email_confirmed_at:"2027-01-01T00:00:00Z"}),{status:200});
 };
 try{
 const r=await handler(new Request("https://stub.example",{method:"POST",headers:{origin:"https://afriflow.pages.dev",authorization:"Bearer mock"}}));
 assert.equal((await r.json()).status,"unavailable");assert.equal(count,2);
 }finally{globalThis.fetch=old;}
});
