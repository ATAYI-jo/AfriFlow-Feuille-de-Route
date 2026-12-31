const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const crypto=require("node:crypto");
const {stripTypeScriptTypes}=require("node:module");
const source=fs.readFileSync("supabase/functions/super-function/index.ts","utf8");
const logo="/assets/email/afriflow-logo-9c833ba7.png";
const base="https://afriflow.pages.dev";
const png=fs.readFileSync("."+logo);
function harness({personal=true,institutional=false,mapping=null,claimStatus="claimed",claimOwner="fictional-id",providerError="",sendResult={message_id:"mail-1"},failPhase="",claimError=false}={}){
 let handler,sent,transport,phase=[],settled=[],gmailSends=0,providerSends=0;
 const to="recipient@example.test",from="sender@example.test",userId="fictional-id";
 const db={rpc:async()=>({data:claimError?null:{status:claimStatus,owner:claimOwner},error:claimError?{code:"failed"}:null}),
 from:table=>({update:val=>({eq:()=>({eq:async()=>{settled.push(val.state);return {error:null}}})}),select:()=>({eq:()=>({maybeSingle:async()=>({data:table==="afriflow_state"?{key:"user:"+to}:table==="afriflow_profiles"?{user_id:userId,first_name:"Alice Demo",last_name:"Test"}:{avatar_kind:"photo",avatar_value:"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg=="}})})})}),
 auth:{admin:{getUserById:async()=>({data:{user:{email:from,email_confirmed_at:"2026-01-01"}}})}}};
 class Failure extends Error {constructor(status,code){super(code);this.status=status;}}
 class Backend{
   async mapping(owner){phase.push("mapping");assert.equal(owner,userId);if(failPhase==="mapping")throw Error("x");return mapping;}
   async usableToken(){phase.push("token");if(failPhase==="token")throw Error("x");return "u-token";}
   async confirmReadIdentity(m,o,t){phase.push("provider-identity");if(failPhase==="identity")throw Error("x");}
   async assertReadMapping(){phase.push("verify");if(failPhase==="verify")throw Error("x");}
   async call(path,token,method,payload){
    assert.equal(token,"u-token");assert.equal(method,"POST");
    if(path==="/mail/drafts"){phase.push("draft");assert.equal(payload.raw,"encoded");if(failPhase==="draft")throw Error("x");return {draft:{id:"draft-1"}};}
    assert.equal(path,"/mail/drafts/draft-1/send");++providerSends;phase.push("send");
    if(providerError==="quota")throw new Failure(429,"quota_exhausted");
    if(providerError==="uncertain")throw Error("timeout");
    return sendResult;
   }
 }
 const code=stripTypeScriptTypes(source.replace(/^import .*;$/gm,"").replace(/^export function /gm,"function "));
 const ctx=vm.createContext({Deno:{serve:fn=>handler=fn,env:{get:k=>({WEBHOOK_SECRET:"test",SUPABASE_URL:"https://test.invalid",SUPABASE_SERVICE_ROLE_KEY:"test",GMAIL_USER:"Afriflow.info@gmail.com",GMAIL_APP_PASSWORD:"test"})[k]}},createClient:()=>db,Backend,Failure,MAIL:"/mail",base64url:()=>"encoded",providerId:v=>v,enabled:()=>true,
 nodemailer:{createTransport:v=>(transport=v,{sendMail:async v=>{sent=v;if(transport.streamTransport)return {message:Uint8Array.from([1,2,3])};gmailSends++;}})},Uint8Array,URL,URLSearchParams,Request,Response,AbortSignal,atob,btoa,fetch:()=>{throw Error("Unexpected network request")}});
 vm.runInContext(code,ctx);
 const value={to,from,subject:"Urgent · Test <message>",body:"Bonjour <ami>\nLe document reste joint.",att:true,urgent:true,...(institutional?{notification_route:"professional"}:{})};
 const key="msg:"+to+":"+(personal?"1234567890123:demo":"cod-fake");
 const request=new Request("https://test.invalid",{method:"POST",headers:{"x-webhook-secret":"test","Content-Type":"application/json"},body:JSON.stringify({record:{key,value}})});
 return {run:async(expected=200)=>{const r=await handler(request);assert.equal(r.status,expected);return {sent,transport,phase,settled,gmailSends,providerSends}}};
}
test("official footer PNG uses transparent pixels and preserved original digest",()=>{
 assert.equal(png.readUInt32BE(16),480);assert.equal(png.readUInt32BE(20),397);assert.equal(png[25],6);
 assert.equal(crypto.createHash("sha256").update(png).digest("hex"),"9c833ba7dc0f9233af5e9e650a68d61357b4aeb262bc7e24b0e1cd287c00ba43");
 assert.equal(png.length,92169);for(const file of ["_worker.js","tools/build-public.cjs"])assert(fs.readFileSync(file,"utf8").includes(logo));
});
test("Gmail personal notice preserves sender, reply-to, attachment reminder and existing visual hierarchy; only footer added",async()=>{
 const {sent,transport}=await harness().run();
 assert.equal(transport.host,"smtp.gmail.com");assert.equal(sent.from.address,"Afriflow.info@gmail.com");
 assert.equal(sent.from.name,"Alice • AfriFlow");assert.equal(sent.replyTo.address,"sender@example.test");
 assert.equal(sent.attachments.length,1);assert.equal(sent.attachments[0].cid,"sender-portrait@afriflow");
 assert.match(sent.subject,/AfriFlow · Urgent/);assert.match(sent.html,/De Alice Demo Test/);
 assert.match(sent.html,/Bonjour &lt;ami&gt;<br>Le document reste joint/);
 assert.match(sent.html,/Les pièces jointes sont disponibles dans votre messagerie AfriFlow/);
 assert.match(sent.html,/Ouvrir la messagerie/);assert.match(sent.html,/https:\/\/afriflow\.pages\.dev\/logo\.png/);
 assert.equal(sent.html.split(base+logo).length,2);
 assert(sent.html.indexOf(base+logo)>sent.html.indexOf("Vous pouvez répondre"));
 assert.match(sent.html,/width="72" height="60" alt="Logo AfriFlow"/);
 assert.doesNotMatch(sent.text,/assets\/email/);
});
test("system notice preserves existing sender and has exactly one footer; no Lark route opened",async()=>{
 const {sent}=await harness({personal:false}).run();
 assert.equal(sent.from.address,"Afriflow.info@gmail.com");assert.equal(sent.from.name,"AfriFlow · Alerte");assert.equal(sent.replyTo,undefined);assert.equal(sent.attachments,undefined);
 assert.equal(sent.html.split(base+logo).length,2);assert.doesNotMatch(sent.html,/larksuite/);
});

const mailbox={mailbox:"alice.demo@afriflow.cc.cd",enabled:true,open_id:"ou_abc",tenant_key:"tenant",connection_nonce:"verified"};
test("manual verified sender uses its own Lark mailbox, provider identity before draft and one send",async()=>{
 const x=await harness({institutional:true,mapping:mailbox}).run();
 assert.equal(x.transport.streamTransport,true);assert.equal(x.sent.from.address,mailbox.mailbox);assert.equal(x.sent.replyTo.address,mailbox.mailbox);
 assert.match(x.sent.text,/alice.demo@afriflow.cc.cd/);assert.doesNotMatch(x.sent.text,/sender@example.test/);
 assert.equal(x.gmailSends,0);assert.equal(x.providerSends,1);assert.deepEqual(x.phase,["mapping","token","provider-identity","verify","draft","verify","send"]);assert.deepEqual(x.settled,["sent"]);
});
test("no Lark mailbox uses existing fallback exactly once; system notice never impersonates member",async()=>{
 const x=await harness({institutional:true}).run();assert.equal(x.gmailSends,1);assert.equal(x.sent.from.address,"Afriflow.info@gmail.com");assert.equal(x.providerSends,0);assert.deepEqual(x.settled,["fallback"]);
 const y=await harness({personal:false,institutional:true,mapping:mailbox}).run();assert.equal(y.gmailSends,1);assert.equal(y.providerSends,0);assert.equal(y.phase.length,0);
});
test("unverified owner/claim is rejected; duplicate never sends",async()=>{
 for(const claim of [{claimStatus:"unverified"},{claimOwner:"different"},{claimError:true}]){
  const x=await harness({institutional:true,mapping:mailbox,...claim}).run(claim.claimError?503:403);
  assert.equal(x.gmailSends,0);assert.equal(x.providerSends,0);
 }
 const dup=await harness({institutional:true,mapping:mailbox,claimStatus:"already_handled"}).run();assert.equal(dup.gmailSends,0);assert.equal(dup.providerSends,0);
});
test("failed identity/draft/mapping or revoked mapping does not use another provider",async()=>{
 for(const failPhase of ["mapping","identity","token","draft","verify"]){const x=await harness({institutional:true,mapping:mailbox,failPhase}).run();assert.equal(x.gmailSends,0);assert.equal(x.providerSends,0);assert.deepEqual(x.settled,["rejected"]);}
});
test("quota, automation disable, timeout or unknown receipt never falls back or retries",async()=>{
 for(const [options,status] of [[{providerError:"quota"},"rejected"],[{sendResult:{automation_send_disable:true}},"rejected"],[{providerError:"uncertain"},"unknown"],[{sendResult:{}},"unknown"]]){
  const x=await harness({institutional:true,mapping:mailbox,...options}).run();assert.equal(x.providerSends,1);assert.equal(x.gmailSends,0);assert.deepEqual(x.settled,[status]);
 }
});
test("disabled rollout preserves existing SMTP sender without Lark access",async()=>{
 const x=await harness({institutional:true,mapping:mailbox,claimStatus:"disabled"}).run();assert.equal(x.gmailSends,1);assert.equal(x.providerSends,0);
});
