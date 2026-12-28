import test from "node:test";
import assert from "node:assert/strict";
import {Backend,Failure,enabled,validMailbox,eml,summary,detail,base64url,encoder,CALLBACK,MAIL} from "../supabase/functions/_shared/afrimail.ts";
const env=(k:string)=>({AFRIMAIL_TOKEN_KEY:base64url(new Uint8Array(32).fill(17)),AFRIMAIL_LARK_APP_ID:"mock-app",AFRIMAIL_LARK_APP_SECRET:"mock-secret"} as Record<string,string>)[k];
const m={owner_id:"test-owner",mailbox:"alex.test@afriflow.cc.cd",open_id:"ou_mock1",tenant_key:"tenant_mock",enabled:true};
const state={...m};
const row={message_id:"m1",subject:"Exemple",head_from:{mail_address:"a@example.com"},body_plain_text:base64url(encoder.encode("Texte <script> littéral")),body_preview:base64url(encoder.encode("Résumé")),internal_date:"1760000000000",label_ids:["UNREAD"],attachments:[{id:"a1",filename:"fichier.txt"}]};
const req=new Request("https://test.invalid");
test("default flag disabled and reserved institutional mailbox denied",()=>{assert.equal(enabled(env),false);assert.equal(validMailbox("afriflow@afriflow.cc.cd"),false);assert.equal(validMailbox("contact@afriflow.cc.cd"),false);assert.equal(validMailbox("personne@other.com"),false);assert.equal(validMailbox(m.mailbox),true)});
test("AES-GCM owner and token type bound; different random ciphertext",async()=>{const b=new Backend(env);const x=await b.crypt("secret","user-a","access","seal"),y=await b.crypt("secret","user-a","access","seal");assert.notEqual(x,y);assert.equal(await b.crypt(x,"user-a","access","open"),"secret");await assert.rejects(b.crypt(x,"user-b","access","open"));await assert.rejects(b.crypt(x,"user-a","refresh","open"))});
test("MIME safe UTF8 plain body and rejects injected email or subject",()=>{assert.match(eml(m.mailbox,{to:["foo@example.com"],subject:"Été",body_text:"Salut"}),/Content-Type: text\/plain/);assert.throws(()=>eml(m.mailbox,{to:["foo@example.com\r\nBcc: other@example.com"],subject:"test"}));assert.throws(()=>eml(m.mailbox,{to:["foo@example.com"],subject:"test\r\nBcc: x",body_text:""}))});
test("known SDK fields only and no HTML execution",()=>{assert.equal(summary(row).preview,"Résumé");assert.equal(detail(row).body_text,"Texte <script> littéral");assert.equal(detail(row).attachments[0].name,"fichier.txt")});
test("auth mapping checks role and rejects unapproved",async()=>{class B extends Backend{override async db(p:string){return p.startsWith("afrimail_accounts")?[m]:[{requested_role:"shareholder",access_mode:"pending"}]}}assert.equal(await new B(env).mapping("test"),null)});
test("provider quota blocks honest and redirect forbidden",async()=>{const b=new Backend(env,async(url,opt)=>{assert.match(String(url),/\/user_mailboxes\/me\/messages/);assert.equal(opt?.redirect,"error");return Response.json({code:99991403})});await assert.rejects(b.call(MAIL+"/messages","u-token"),(e:Failure)=>e.status===429)});
test("OAuth callback verifies account and state can be consumed only once",async()=>{class B extends Backend{
 count=0;ss:any;override async db(p:string,method="GET",body?:any){if(p.startsWith("afrimail_accounts")&&method==="PATCH"){Object.assign(state,body);return [state]}if(p.startsWith("afrimail_oauth_states")&&method==="POST"){this.ss=body;return [body]}if(p.startsWith("afrimail_oauth_states")&&method==="DELETE"){const x=this.ss;this.ss=null;return x?[x]:[]}throw Error(p)}
 override async mapping(){return state}
 override async call(p:string){return p.endsWith("/profile")?{primary_email_address:state.mailbox}:{open_id:state.open_id,tenant_key:state.tenant_key}}
 }const b=new B(env,async(url,opt)=>{assert.match(String(url),/authen\/v2\/oauth\/token/);assert.equal(JSON.parse(String(opt?.body)).redirect_uri,CALLBACK);return Response.json({code:0,access_token:"mock-token",expires_in:3600})});const {authorization_url}=await b.connect("test-owner",state);const auth=new URL(authorization_url);assert.equal(auth.searchParams.get("code_challenge_method"),"S256");assert.equal(auth.searchParams.get("redirect_uri"),CALLBACK);await b.callback(auth.searchParams.get("state")!,"mock-code");assert.ok((state as any).access_enc);await assert.rejects(b.callback(auth.searchParams.get("state")!,"mock-code"),(e:Failure)=>e.code==="expired_oauth")});
test("send requires confirmation and only previously created owner draft",async()=>{class B extends Backend{override async mapping(){return {...m,access_enc:"cipher",access_expires_at:new Date(Date.now()+900000).toISOString()}}override async crypt(){return "user-token"}override async db(){return []}override async call(){return {}}}const b=new B(env);await assert.rejects(b.actions(req,{action:"send",draft_id:"d",request_id:"r"},"owner"),(e:Failure)=>e.code==="confirmation_required");await assert.rejects(b.actions(req,{action:"send",draft_id:"d",request_id:"r",confirm:true},"owner"),(e:Failure)=>e.code==="draft_not_found")});
test("pilot mapping requires server-verified administrator and explicit allowlist",async()=>{
 const pilot={...m,tenant_key:null,open_id:null,pilot_admin:true};
 const e=(k:string)=>k==="SUPABASE_URL"?"https://mock.invalid":k==="SUPABASE_SERVICE_ROLE_KEY"?"test-service":env(k);
 let allow=true,admin=true,identity="joel.example@gmail.com";
 class B extends Backend{override async db(p:string){
 if(p.startsWith("afrimail_accounts"))return [pilot];
 if(p.startsWith("afriflow_market_profiles"))return [{requested_role:"shareholder",access_mode:"shareholder_approved"}];
 if(p.startsWith("afrimail_pilot_admins"))return allow?[{owner_id:"test-owner"}]:[];
 if(p.startsWith("afriflow_admins"))return admin?[{email:"joel.example@gmail.com"}]:[];
 throw Error(p)
 }}
 const b=new B(e,async(url)=>{assert.match(String(url),/auth\/v1\/admin\/users\/test-owner$/);return Response.json({id:"test-owner",email:identity,email_confirmed_at:"2026-01-01"})});
 assert.equal(await b.mapping("test-owner"),pilot);allow=false;assert.equal(await b.mapping("test-owner"),null);allow=true;admin=false;assert.equal(await b.mapping("test-owner"),null);admin=true;identity="afriflow.info@gmail.com";assert.equal(await b.mapping("test-owner"),null);
});
test("pilot first OAuth binds only real expected mailbox, tenant and open identity, rejects mismatches",async()=>{
 for(const bad of ["mailbox","tenant","open_id","nonce","none"]){
 const account:any={...m,tenant_key:bad==="tenant"?"expected-tenant":null,open_id:bad==="open_id"?"ou_expected":null,pilot_admin:true};let saved:any;let final=0;
 class B extends Backend{override async mapping(){return account}
 override async db(p:string,method="GET",body?:any){
 if(p.startsWith("afrimail_accounts")&&method==="PATCH"){Object.assign(account,body);if(body.access_enc)final++;return [account]}
 if(p.startsWith("afrimail_oauth_states")&&method==="POST"){saved=body;return [body]}
 if(p.startsWith("afrimail_oauth_states")&&method==="DELETE"){const x=saved;saved=null;return x?[x]:[]}
 throw Error(p)}
 override async call(p:string){return p.endsWith("/profile")?{primary_email_address:bad==="mailbox"?"other@afriflow.cc.cd":m.mailbox}:{open_id:"ou_actual",tenant_key:"actual-tenant"}}
 }
 const b=new B(env,async()=>Response.json({code:0,access_token:"test-access",refresh_token:"test-refresh",expires_in:3600}));
 const url=new URL((await b.connect(m.owner_id,account)).authorization_url);if(bad==="nonce")account.connection_nonce="wrong";
 if(bad==="none"){await b.callback(url.searchParams.get("state")!,"code");assert.equal(final,1);assert.equal(account.tenant_key,"actual-tenant");assert.equal(account.open_id,"ou_actual");assert.equal(await b.crypt(account.access_enc,m.owner_id,"access:"+m.mailbox+":actual-tenant:ou_actual","open"),"test-access");await assert.rejects(b.crypt(account.access_enc,"other","access:"+m.mailbox+":actual-tenant:ou_actual","open"))}
 else{await assert.rejects(b.callback(url.searchParams.get("state")!,"code"),(e:Failure)=>e.code==="mapping_mismatch");assert.equal(final,0)}
 }
});
