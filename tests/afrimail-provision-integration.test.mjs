import test from "node:test";
import assert from "node:assert/strict";
import {Backend,PROD_ORIGIN} from "../supabase/functions/_shared/afrimail.ts";
import {Backend as Callback} from "../supabase/functions/_shared/afrimail-callback.ts";
const owner="c0000000-0000-4000-8000-000000000001";
const mailbox="test.member@afriflow.cc.cd";
const nonce="nonce";
const row={owner_id:owner,enabled:false,pilot_admin:false,mailbox,tenant_key:"tenant",open_id:"ou_expected",connection_nonce:nonce};
const claim={prefix:"test.member",tenant_key:"tenant",open_id:"ou_expected"};
const oauthState={owner_id:owner,mailbox,tenant_key:"tenant",open_id:"ou_expected",connection_nonce:nonce,verifier_enc:"encrypted"};
for(const C of [Backend,Callback]){
 test(C===Backend?"v6 active eligible member":"v5 active eligible member", async()=>{
   for (const access_mode of ["collaborator","shareholder_approved"]) {
     const b=new C(()=>undefined);
     b.db=async (path)=>{
       if(path.startsWith("afrimail_accounts"))return [{...row,enabled:true}];
       if(path.includes("afriflow_market_profiles"))return [{access_mode}];
       if(path==="rpc/afrimail_provision_eligible")return true;
       throw Error(path);
     };
     assert.equal((await b.mapping(owner)).mailbox,mailbox);
     b.db=async(path)=>path==="rpc/afrimail_provision_eligible"?false:path.startsWith("afrimail_accounts")?[{...row,enabled:true}]:[];
     assert.equal(await b.mapping(owner),null);
   }
 });
 test(C===Backend?"v6 disabled mapping only exact claim":"v5 disabled mapping only exact claim",async()=>{
   const b=new C(()=>undefined);
   b.db=async(path)=>path==="rpc/afrimail_provision_eligible"?true:path.includes("afrimail_provision_claims")?[claim]:path.includes("enabled=eq.false")?[row]:[];
   assert.equal(await b.mapping(owner),null);
   assert.equal((await b.pendingMapping(owner)).mailbox,mailbox);
   b.db=async(path)=>path==="rpc/afrimail_provision_eligible"?true:path.includes("afrimail_provision_claims")?[{...claim,open_id:"ou_wrong"}]:path.includes("enabled=eq.false")?[row]:[];
   assert.equal(await b.pendingMapping(owner),null);
 });
}
test("v6 pending cannot read/send, only status/connect",async()=>{
 const b=new Backend(()=>undefined);
 b.mapping=async()=>null;b.pendingMapping=async()=>row;b.connect=async()=>({authorization_url:"safe"});
 const req=new Request("https://example.net",{headers:{origin:PROD_ORIGIN}});
 assert.equal((await b.actions(req,{action:"status"},owner)).status,"needs_connection");
 assert.equal((await b.actions(req,{action:"connect"},owner)).authorization_url,"safe");
 for(const action of ["read","send","list","disconnect"])assert.equal((await b.actions(req,{action},owner)).status,"unavailable");
});
function callback(profile=mailbox,open="ou_expected",tenant="tenant"){
 const b=new Callback(()=> "x",async()=>new Response(JSON.stringify({code:0,access_token:"test-access",refresh_token:"test-refresh",expires_in:3600,refresh_token_expires_in:7200}),{status:200}));
 b.mapping=async()=>null;b.pendingMapping=async()=>row;b.crypt=async()=>"sealed";
 b.call=async(path)=>path.includes("user_info")?{open_id:open,tenant_key:tenant}:{primary_email_address:profile};
 let verified=0;
 b.db=async(path,method,payload)=>{
  if(path.includes("afrimail_oauth_states")&&method==="DELETE")return [oauthState];
  if(path==="rpc/afrimail_verify_provision"){verified++;assert.equal(payload.p_mailbox,mailbox);assert.equal(payload.p_owner,owner);assert.equal(payload.p_nonce,nonce);return true;}
  throw Error(path);
 };
 return {b,verified:()=>verified};
}
test("v5 callback exact profile atomically verifies pending mailbox",async()=>{
 const {b,verified}=callback();await b.callback("m_"+"a".repeat(43),"code");assert.equal(verified(),1);
});
test("v5 callback mismatch never enables mailbox",async()=>{
 for(const tuple of [["wrong@afriflow.cc.cd"],[mailbox,"ou_wrong"],[mailbox,"ou_expected","wrong"]]){
  const {b,verified}=callback(...tuple);
  await assert.rejects(b.callback("m_"+"a".repeat(43),"code"),/mapping_mismatch/);
  assert.equal(verified(),0);
 }
});
