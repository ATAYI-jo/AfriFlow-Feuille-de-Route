import test from "node:test";
import assert from "node:assert/strict";
import {validateClaim,checkInventory,provisionContact} from "../supabase/functions/afrimail-provision/provider.mjs";
const claim = {owner_id:"c0000000-0000-4000-8000-000000000001",member_confirmed_at:"2027-01-01T00:00:00Z",eligible:true,auth_email_verified:true,status:"pending",claim_id:"claim",mapping_exists:false,prefix:"test.member",destination:"member@example.net",auth_email:"member@example.net",name:"Test Member"};
const inventory = [{open_id:"ou_abc",email:"other@example.net",enterprise_email:"other.member@afriflow.cc.cd"}];
const cfg={claim,inventory,maxFreeMembers:20,enabled:true,department:"od-123",appId:"app",appSecret:"secret"};
test("legacy unconfirmed requests never create",async()=>assert.rejects(provisionContact({...cfg,claim:{...claim,member_confirmed_at:null}}),/unconfirmed_or_ineligible/));
test("disabled by default",async()=>assert.rejects(provisionContact({...cfg,enabled:false}),/provisioning_disabled/));
test("existing verified mapping preserved",()=>assert.throws(()=>validateClaim({...claim,mapping_exists:true}),/unconfirmed_or_ineligible/));
test("auth identity must match destination",()=>assert.throws(()=>validateClaim({...claim,destination:"wrong@example.net"}),/invalid_identity/));
test("hidden enterprise email blocks create",()=>assert.throws(()=>checkInventory([{open_id:"ou_123",email:"other@example.net"}],validateClaim(claim),20),/visibility_unverified/));
test("existing identity is never reattached",()=>assert.throws(()=>checkInventory([{...inventory[0],enterprise_email:"test.member@afriflow.cc.cd"}],validateClaim(claim),20),/existing_provider_identity/));
test("verified free seat capacity required",()=>assert.throws(()=>checkInventory(inventory,validateClaim(claim),1),/capacity_unverified/));
const auth=()=>new Response(JSON.stringify({code:0,tenant_access_token:"tenant"}),{status:200});
test("provider creates contact but no active mailbox claim",async()=>{
 let n=0; const result=await provisionContact({...cfg,fetcher:async(url,options)=>{
   if (++n===1) return auth();
   assert.match(url,/contact\/v3\/users/);const payload=JSON.parse(options.body);
   assert.equal(payload.enterprise_email,"test.member@afriflow.cc.cd");assert.equal(payload.email,"member@example.net");
   assert.equal(payload.user_id,"afw_c0000000000040008000000000000001");assert.equal(payload.mobile,undefined);assert.equal(payload.employee_type,1);assert.equal(new URL(url).searchParams.get("client_token"),claim.claim_id);
   return new Response(JSON.stringify({code:0,data:{user:{open_id:"ou_new",email:payload.email,enterprise_email:payload.enterprise_email,department_ids:["od-123"]}}}),{status:200});
 }});
 assert.equal(n,2);assert.equal(result.status,"awaiting_mailbox_verification");
});
test("creation timeout treated as unknown, no retry",async()=>{
 let n=0; await assert.rejects(provisionContact({...cfg,fetcher:async()=>{if(++n===1)return auth();throw Error("TIMEOUT");}}),err=>err.uncertain===true&&err.code==="provider_outcome_unknown");
 assert.equal(n,2);
});
test("successful creation with hidden fields not treated as verified",async()=>{
 let n=0; await assert.rejects(provisionContact({...cfg,fetcher:async()=>++n===1?auth():new Response(JSON.stringify({code:0,data:{user:{open_id:"ou_new"}}}),{status:200})}),err=>err.uncertain===true&&err.code==="provider_contact_created_unverified");
});
import {collectInventory} from "../supabase/functions/afrimail-provision/provider.mjs";
const response=data=>new Response(JSON.stringify({code:0,data}),{status:200});
test("complete root and child inventory deduplicates members; no write sent",async()=>{
 const paths=[];
 const rows=await collectInventory({appId:"app",appSecret:"secret",department:"od-123",pilotOpenId:"ou_abc",fetcher:async(url,options)=>{
  if(url.includes("/auth/"))return auth();
  assert.equal(options.method,"GET");const u=new URL(url);paths.push(u.pathname+" "+u.searchParams.get("department_id"));
  if(u.pathname.includes("children"))return response({items:[{open_department_id:"od-123",name:"Membres AfriFlow"}],has_more:false});
  return response({items:[inventory[0]],has_more:false});
 }});
 assert.equal(rows.length,1);assert.equal(paths.length,3);
});
test("wrong tenant missing pilot prevents create",async()=>{
 await assert.rejects(collectInventory({appId:"app",appSecret:"secret",department:"od-123",pilotOpenId:"ou_wrong",fetcher:async(url)=>{
  if(url.includes("/auth/"))return auth();
  if(url.includes("children"))return response({items:[{open_department_id:"od-123",name:"Membres AfriFlow"}],has_more:false});
  return response({items:[inventory[0]],has_more:false});
 }}),/provider_tenant_unverified/);
});
test("paginated inventory requires valid complete page tokens",async()=>{
 await assert.rejects(collectInventory({appId:"app",appSecret:"secret",department:"od-123",pilotOpenId:"ou_abc",fetcher:async(url)=>{
  if(url.includes("/auth/"))return auth();
  return response({items:[],has_more:true,page_token:""});
 }}),/provider_inventory_unavailable/);
});

test("Lark production returns department ID without name; exact configured ID works",async()=>{const rows=await collectInventory({appId:"app",appSecret:"secret",department:"od-123",pilotOpenId:"ou_abc",fetcher:async(url)=>url.includes("/auth/")?auth():url.includes("children")?response({items:[{open_department_id:"od-123"}],has_more:false}):response({items:[inventory[0]],has_more:false})});assert.equal(rows.length,1);});
test("sparse create response can be reconciled by one exact department read without re-creating",async()=>{let writes=0,reads=0;const r=await provisionContact({...cfg,fetcher:async(url,options)=>{if(url.includes("/auth/"))return auth();if(options.method==="POST"){writes++;return response({user:{open_id:"ou_new"}});}reads++;assert.equal(new URL(url).searchParams.get("department_id"),"od-123");return response({items:[{open_id:"ou_new",email:claim.destination,enterprise_email:claim.prefix+"@afriflow.cc.cd"}],has_more:false});}});assert.equal(r.open_id,"ou_new");assert.equal(writes,1);assert.equal(reads,1);});

test("numeric provider rejection is retained without raw private details",async()=>{let writes=0;await assert.rejects(provisionContact({...cfg,fetcher:async(url)=>url.includes("/auth/")?auth():(writes++,new Response(JSON.stringify({code:99992402,msg:"private"}),{status:400}))}),{code:"provider_rejected_99992402"});assert.equal(writes,1);});
