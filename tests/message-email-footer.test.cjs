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
function harness({personal=true}={}){
 let handler,sent,transport;
 const to="recipient@example.test",from="sender@example.test",userId="fictional-id";
 const db={from:table=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:table==="afriflow_state"?{key:"user:"+to}:table==="afriflow_profiles"?{user_id:userId,first_name:"Alice Demo",last_name:"Test"}:{avatar_kind:"photo",avatar_value:"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg=="}})})})}),
 auth:{admin:{getUserById:async()=>({data:{user:{email:from,email_confirmed_at:"2026-01-01"}}})}}};
 const code=stripTypeScriptTypes(source.replace(/^import .*;$/gm,"").replace(/^export function /gm,"function "));
 const ctx=vm.createContext({Deno:{serve:fn=>handler=fn,env:{get:k=>({WEBHOOK_SECRET:"test",SUPABASE_URL:"https://test.invalid",SUPABASE_SERVICE_ROLE_KEY:"test",GMAIL_USER:"Afriflow.info@gmail.com",GMAIL_APP_PASSWORD:"test"})[k]}},createClient:()=>db,
 nodemailer:{createTransport:v=>(transport=v,{sendMail:async v=>{sent=v}})},URL,URLSearchParams,Request,Response,AbortSignal,atob,btoa,fetch:()=>{throw Error("Unexpected network request")}});
 vm.runInContext(code,ctx);
 const value={to,from,subject:"Urgent · Test <message>",body:"Bonjour <ami>\nLe document reste joint.",att:true,urgent:true};
 const key="msg:"+to+":"+(personal?"1234567890123:demo":"cod-fake");
 const request=new Request("https://test.invalid",{method:"POST",headers:{"x-webhook-secret":"test","Content-Type":"application/json"},body:JSON.stringify({record:{key,value}})});
 return {run:async()=>{const r=await handler(request);assert.equal(r.status,200);return {sent,transport}}};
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
