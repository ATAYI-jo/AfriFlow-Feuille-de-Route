import assert from "node:assert/strict";
import {createTestHandler} from "./checkout.ts";
let key, calls=0;
const auth=async token=>token==="admin"?{status:200,id:"a"}:{status:403};
const request=(t="admin",origin="https://afriflow.pages.dev")=>new Request("https://test.example/admin",{method:"POST",headers:{authorization:"Bearer "+t,origin},body:JSON.stringify({amount:1, customer_email:"ignore@example.org"})});
const fake=async (url,options)=>{
 ++calls;assert.equal(url,"https://sandbox-api.saspay.me/api/v1/checkout-sessions/");assert.equal(options.redirect,"error");
 const b=JSON.parse(options.body);assert.equal(b.amount,"5000.00");assert.equal(b.currency,"XOF");assert.equal(b.country,"BF");assert.equal(b.customer_email,"afriflow-test@example.com");
 return Response.json({status:"PENDING",currency:"XOF",amount:"5000.00",checkout_url:"https://sandbox-checkout.saspay.me/checkout/example=="},{status:201});
};
const h=createTestHandler({auth,key:()=>key,fetcher:fake});
assert.equal((await h(request("client"))).status,403);
assert.equal((await h(request("admin","https://elsewhere.example"))).status,403);
assert.equal((await h(new Request("https://example.com",{method:"POST"}))).status,401);
assert.equal((await h(request())).status,503);
key="sk_live_mock";assert.equal((await h(request())).status,503);assert.equal(calls,0);
key="sk_test_mock";const res=await h(request());assert.equal(res.status,200);assert.equal((await res.json()).mode,"sandbox");assert.equal(calls,1);
assert.equal((await h(request())).status,429);
const bad=createTestHandler({auth,key:()=>key,fetcher:async()=>Response.json({status:"PENDING",currency:"XOF",amount:"5000",checkout_url:"https://example.org/checkout/test"},{status:201})});
assert.equal((await bad(request())).status,502);
const liveLink=createTestHandler({auth,key:()=>key,fetcher:async()=>Response.json({status:"PENDING",currency:"XOF",amount:"5000",checkout_url:"https://pay.saspay.me/checkout/example=="},{status:201})});
const refused=await liveLink(request());
assert.equal(refused.status,502);
assert.deepEqual(await refused.json(),{code:"unexpected_checkout"});
const wrapped=createTestHandler({auth,key:()=>key,fetcher:async()=>Response.json({
 success:true,code:201,data:{status:"PENDING",currency:"XOF",amount:"5000.00",checkout_url:"https://sandbox-checkout.saspay.me/checkout/example=="}
},{status:201})});
assert.equal((await wrapped(request())).status,200);
console.log("Auth, mode test, données fictives, URL, double-clic : OK");
