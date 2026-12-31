/** Isolated prototype: fail-closed; individual user OAuth only. */
export const PILOT_ORIGIN = "https://afrimail-pilot.afriflow.pages.dev";
export const PROD_ORIGIN = "https://afriflow.pages.dev";
export const PORTAL = PILOT_ORIGIN + "/";
export const isAllowedOrigin=(origin:string|null)=>origin===PILOT_ORIGIN||origin===PROD_ORIGIN;
export function callbackPortal(state:string){return /^m_[\w-]{43}$/.test(state)?PROD_ORIGIN+"/":PORTAL;}
export const CALLBACK = "https://jgvwdpzevghfavmpjbqp.supabase.co/functions/v1/afrimail-oauth-callback";
export const LARK = "https://open.larksuite.com/open-apis";
export const MAIL = "/mail/v1/user_mailboxes/me";
const SCOPES = "mail:user_mailbox:readonly mail:user_mailbox.folder:read mail:user_mailbox.message:readonly mail:user_mailbox.message.subject:read mail:user_mailbox.message.address:read mail:user_mailbox.message.body:read mail:user_mailbox.message:modify mail:user_mailbox.message:send offline_access";
export class Failure extends Error { constructor(public status:number, public code:string){super(code)} }
export const encoder = new TextEncoder();
export const decoder = new TextDecoder();
export type Env = (key:string)=>string|undefined;
export type Transport = typeof fetch;
type Obj = Record<string,any>;
const str=(v:unknown)=>typeof v==="string"?v:"";
export function base64url(bytes:Uint8Array){return btoa(Array.from(bytes,x=>String.fromCharCode(x)).join("")).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");}
export function decode64(s:unknown){try{const x=str(s).replace(/-/g,"+").replace(/_/g,"/");return Uint8Array.from(atob(x.padEnd(Math.ceil(x.length/4)*4,"=")),c=>c.charCodeAt(0))}catch{return new Uint8Array()}}
export function plain(s:unknown){return decoder.decode(decode64(s)).replace(/\u0000/g,"")}
export const random=()=>base64url(crypto.getRandomValues(new Uint8Array(32)));
export async function hash(s:string){return base64url(new Uint8Array(await crypto.subtle.digest("SHA-256",encoder.encode(s))))}
export function validMailbox(s:string){return /^[a-z0-9][a-z0-9._-]{0,62}@afriflow\.cc\.cd$/.test(s)&& !/^(?:afriflow|contact|admin|censeur|support)@/.test(s)}
export function id(v:unknown){const s=str(v);if(!/^[A-Za-z0-9_+=.:-]{1,253}$/.test(s)||s==="."||s==="..")throw new Failure(400,"invalid_id");return s}
// Lark's documented system folder aliases and the sole supported label filter.
const SYSTEM_FOLDERS=new Set(["INBOX","SENT","DRAFT","SCHEDULED","TRASH","SPAM","ARCHIVED"]);
const MAX_FOLDERS=1000;
type MailFolder={id:string,name:string,folder_type:1|2,parent_folder_id:string|null};
function folderSelector(v:unknown){
 let value:string;try{value=id(v)}catch{throw new Failure(400,"invalid_folder")}if(value==="0"||value.startsWith("INTERNAL_"))throw new Failure(400,"invalid_folder");
 return value==="ARCHIVE"?"ARCHIVED":value;
}
function providerId(v:unknown){try{return id(v)}catch{throw new Failure(502,"invalid_provider_data")}}
function pageToken(v:unknown,status=400){
 if(v===undefined||v===null||v==="")return "";
 if(typeof v!=="string"||v.length>1024||/[\u0000-\u001f\u007f]/.test(v))throw new Failure(status,status===400?"invalid_page_token":"invalid_provider_data");
 return v;
}
function providerItems(page:Obj,max:number):unknown[]{
 const items=page?.items;if(items===undefined||items===null)return [];
 if(!Array.isArray(items)||items.length>max)throw new Failure(502,"invalid_provider_data");return items;
}
function pagination(page:Obj){
 if(page?.has_more!==true)return {};
 const next=pageToken(page.page_token,502);if(!next)throw new Failure(502,"invalid_provider_data");return {next_page_token:next};
}
function safeFolder(x:unknown,expected:1|2):MailFolder{
 const o=x as Obj;if(!o||typeof o!=="object"||o.folder_type!==expected)throw new Failure(502,"invalid_provider_data");
 const fid=providerId(o.id);if(fid==="0"||fid.startsWith("INTERNAL_")||(expected===2&&(SYSTEM_FOLDERS.has(fid)||fid==="ARCHIVE"||fid==="FLAGGED")))throw new Failure(502,"invalid_provider_data");
 const name=str(o.name);if(!name.trim()||Array.from(name).length>250||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(name))throw new Failure(502,"invalid_provider_data");
 const parent_folder_id=o.parent_folder_id===undefined||o.parent_folder_id===null?null:providerId(o.parent_folder_id);
 if(parent_folder_id===fid||parent_folder_id?.startsWith("INTERNAL_"))throw new Failure(502,"invalid_provider_data");
 return {id:fid,name,folder_type:expected,parent_folder_id};
}
function validateFolderTree(folders:MailFolder[]){
 const byId=new Map<string,MailFolder>();for(const folder of folders){if(byId.has(folder.id))throw new Failure(502,"invalid_provider_data");byId.set(folder.id,folder)}
 for(const folder of folders){let parent=folder.parent_folder_id;const seen=new Set([folder.id]);while(parent&&parent!=="0"){
  if(seen.has(parent))throw new Failure(502,"invalid_provider_data");seen.add(parent);
  const row=byId.get(parent);if(!row){if(SYSTEM_FOLDERS.has(parent)||parent==="ARCHIVE")break;throw new Failure(502,"invalid_provider_data")}parent=row.parent_folder_id;
 }}return folders;
}
export function response(req:Request,value:unknown,status=200){const origin=req.headers.get("origin");return new Response(JSON.stringify(value),{status,headers:{"Content-Type":"application/json","X-Content-Type-Options":"nosniff","Cache-Control":"private, no-store","Vary":"Origin","Referrer-Policy":"no-referrer",...(isAllowedOrigin(origin)?{"Access-Control-Allow-Origin":origin!}:{}),"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"}})}
export function enabled(env:Env){return env("AFRIMAIL_ENABLED")==="true"}
function need(env:Env,key:string){const s=env(key);if(!s)throw new Failure(503,"unavailable");return s}
export class Backend{
 constructor(readonly env:Env,readonly f:Transport=fetch){}
 async db(path:string,method="GET",body?:unknown){const key=need(this.env,"SUPABASE_SERVICE_ROLE_KEY");const r=await this.f(need(this.env,"SUPABASE_URL")+"/rest/v1/"+path,{method,headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",Prefer:"return=representation"},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:"error",signal:AbortSignal.timeout(10000)});if(!r.ok)throw new Failure(r.status===409?409:503,r.status===409?"conflict":"database_unavailable");return await r.json().catch(()=>[])}
 async user(req:Request){const bearer=req.headers.get("authorization")||"";if(!/^Bearer [^\s]+$/.test(bearer))throw new Failure(401,"authentication_required");const r=await this.f(need(this.env,"SUPABASE_URL")+"/auth/v1/user",{headers:{apikey:need(this.env,"SUPABASE_SERVICE_ROLE_KEY"),Authorization:bearer},redirect:"error",signal:AbortSignal.timeout(10000)});const u=await r.json().catch(()=>null);if(!r.ok||!u?.id||!u.email_confirmed_at||u.is_anonymous||str(u.email).trim().toLowerCase()==="afriflow.info@gmail.com")throw new Failure(401,"authentication_required");if((u.factors||[]).some((x:Obj)=>x.status==="verified")){let aal="";try{aal=JSON.parse(plain(bearer.split(".")[1])).aal}catch{}if(aal!=="aal2")throw new Failure(403,"mfa_required")}return u}
 async mapping(owner:string){const rows=await this.db("afrimail_accounts?owner_id=eq."+encodeURIComponent(owner)+"&enabled=eq.true&select=*");const m=rows[0];if(!m||!validMailbox(m.mailbox)||(!m.tenant_key&&m.pilot_admin!==true))return null;
 const p=await this.db("afriflow_market_profiles?user_id=eq."+encodeURIComponent(owner)+"&select=requested_role,access_mode");if(m.pilot_admin===true){const users=await this.db("afrimail_pilot_admins?owner_id=eq."+encodeURIComponent(owner)+"&select=owner_id");return users.length===1&&await this.isPilotAdmin(owner)?m:null}
 if(m.tenant_key&&await this.db("rpc/afrimail_provision_eligible","POST",{p_owner:owner})===true)return m;
 return null}
 // Only an exact pending provider claim can allow OAuth on a disabled mapping.
 async pendingMapping(owner:string){
  if(await this.db("rpc/afrimail_provision_eligible","POST",{p_owner:owner})!==true)return null;
  const claims=await this.db("afrimail_provision_claims?owner_id=eq."+encodeURIComponent(owner)+"&status=eq.contact_created&select=prefix,tenant_key,open_id");
  const rows=await this.db("afrimail_accounts?owner_id=eq."+encodeURIComponent(owner)+"&enabled=eq.false&pilot_admin=eq.false&select=*");
  if(claims.length!==1||rows.length!==1)return null;
  const c=claims[0],m=rows[0];
  if(!validMailbox(m.mailbox)||m.mailbox!==c.prefix+"@afriflow.cc.cd"||m.tenant_key!==c.tenant_key||m.open_id!==c.open_id||!m.open_id||m.access_enc||m.refresh_enc)return null;
  return m;
 }
 async isPilotAdmin(owner:string){
  const key=need(this.env,"SUPABASE_SERVICE_ROLE_KEY");const r=await this.f(need(this.env,"SUPABASE_URL")+"/auth/v1/admin/users/"+encodeURIComponent(owner),{headers:{apikey:key,Authorization:"Bearer "+key},redirect:"error",signal:AbortSignal.timeout(10000)});
  const u=await r.json().catch(()=>null);const email=str(u?.email).trim().toLowerCase();if(!r.ok||u?.id!==owner||!u.email_confirmed_at||!email||email==="afriflow.info@gmail.com")return false;
  const admins=await this.db("afriflow_admins?email=ilike."+encodeURIComponent(email)+"&select=email");
  return admins.some((a:Obj)=>str(a.email).trim().toLowerCase()===email);
 }
 async crypt(value:string,owner:string,kind:string,mode:"seal"|"open"){const keyRaw=decode64(need(this.env,"AFRIMAIL_TOKEN_KEY"));if(keyRaw.length!==32)throw new Failure(503,"unavailable");const key=await crypto.subtle.importKey("raw",keyRaw,{name:"AES-GCM"},false,["encrypt","decrypt"]);const additionalData=encoder.encode("afrimail-v1:"+owner+":"+kind);if(mode==="seal"){const iv=crypto.getRandomValues(new Uint8Array(12));const data=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData},key,encoder.encode(value));return base64url(iv)+"."+base64url(new Uint8Array(data))}
 const [iv,ct]=value.split(".");return decoder.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:decode64(iv),additionalData},key,decode64(ct)))}
 async call(path:string,token:string,method="GET",body?:unknown){if(!(path.startsWith(MAIL+"/")||path==="/authen/v1/user_info"))throw new Failure(500,"invalid_api_path");let r:Response;try{r=await this.f(LARK+path,{method,headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:"error",signal:AbortSignal.timeout(15000)})}catch{throw new Failure(503,"provider_unavailable")}
 const j=await r.json().catch(()=>null);if(j?.code===99991403||r.status===429)throw new Failure(429,"quota_exhausted");if(r.status===401||j?.code===99991663||j?.code===99991668)throw new Failure(401,"reconnect_required");if(!r.ok||!j||j.code!==0)throw new Failure(502,"provider_rejected");return j.data??{}}
 async connect(owner:string,m:Obj,origin:string|null=null){const state=(origin===PROD_ORIGIN?"m_":"p_")+random(),verifier=random(),nonce=random();const changed=await this.db("afrimail_accounts?owner_id=eq."+owner+"&enabled=eq."+(m.enabled===false?"false":"true")+"&mailbox=eq."+encodeURIComponent(m.mailbox),"PATCH",{connection_nonce:nonce,refresh_claim:null,refresh_claim_at:null});if(changed.length!==1)throw new Failure(403,"mapping_mismatch");const expires_at=new Date(Date.now()+600000).toISOString();await this.db("afrimail_oauth_states","POST",{state_hash:await hash(state),owner_id:owner,connection_nonce:nonce,mailbox:m.mailbox,tenant_key:m.tenant_key,open_id:m.open_id,verifier_enc:await this.crypt(verifier,owner,"verifier","seal"),expires_at});const q=new URLSearchParams({client_id:need(this.env,"AFRIMAIL_LARK_APP_ID"),redirect_uri:CALLBACK,response_type:"code",scope:SCOPES,state,code_challenge:await hash(verifier),code_challenge_method:"S256"});return {authorization_url:"https://accounts.larksuite.com/open-apis/authen/v1/authorize?"+q}}
 async callback(state:string,code:string){if(!/^(?:[pm]_)?[\w-]{43}$/.test(state)||!code||code.length>2048)throw new Failure(400,"invalid_oauth");const ss=await this.db("afrimail_oauth_states?state_hash=eq."+await hash(state)+"&expires_at=gt."+encodeURIComponent(new Date().toISOString()),"DELETE");const s=ss[0];if(!s)throw new Failure(400,"expired_oauth");const m=await this.mapping(s.owner_id)||await this.pendingMapping(s.owner_id);if(!m||m.mailbox!==s.mailbox||(m.open_id??null)!==(s.open_id??null)||(m.tenant_key??null)!==(s.tenant_key??null)||m.connection_nonce!==s.connection_nonce)throw new Failure(403,"mapping_mismatch");
 const r=await this.f(LARK+"/authen/v2/oauth/token",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({grant_type:"authorization_code",client_id:need(this.env,"AFRIMAIL_LARK_APP_ID"),client_secret:need(this.env,"AFRIMAIL_LARK_APP_SECRET"),code,redirect_uri:CALLBACK,code_verifier:await this.crypt(s.verifier_enc,s.owner_id,"verifier","open")}),redirect:"error",signal:AbortSignal.timeout(15000)});const token=await r.json().catch(()=>null);if(!r.ok||token?.code!==0||!token.access_token||!Number.isFinite(token.expires_in))throw new Failure(502,"oauth_failed");
 const identity=await this.call("/authen/v1/user_info",token.access_token),profile=await this.call(MAIL+"/profile",token.access_token);if(!/^ou_[A-Za-z0-9]+$/.test(str(identity.open_id))||(m.open_id&&identity.open_id!==m.open_id)||(!identity.tenant_key||(m.tenant_key&&identity.tenant_key!==m.tenant_key)||(!m.tenant_key&&m.pilot_admin!==true))||str(profile.primary_email_address).toLowerCase()!==m.mailbox)throw new Failure(403,"mapping_mismatch");
 if(m.enabled===false){
  const bind=m.mailbox+":"+identity.tenant_key+":"+identity.open_id;
  const verified=await this.db("rpc/afrimail_verify_provision","POST",{
   p_owner:s.owner_id,p_mailbox:m.mailbox,p_tenant:identity.tenant_key,p_open_id:identity.open_id,p_nonce:s.connection_nonce,
   p_access_enc:await this.crypt(token.access_token,s.owner_id,"access:"+bind,"seal"),
   p_refresh_enc:token.refresh_token?await this.crypt(token.refresh_token,s.owner_id,"refresh:"+bind,"seal"):null,
   p_access_expires:new Date(Date.now()+Math.min(token.expires_in,86400)*1000).toISOString(),
   p_refresh_expires:token.refresh_token&&Number.isFinite(token.refresh_token_expires_in)?new Date(Date.now()+token.refresh_token_expires_in*1000).toISOString():null
  });if(verified!==true)throw new Failure(403,"mapping_mismatch");return;
 }
 const updated=await this.db("afrimail_accounts?owner_id=eq."+s.owner_id+"&enabled=eq.true&mailbox=eq."+encodeURIComponent(m.mailbox)+(m.open_id?"&open_id=eq."+encodeURIComponent(m.open_id):"&open_id=is.null")+(m.tenant_key?"&tenant_key=eq."+encodeURIComponent(m.tenant_key):"&tenant_key=is.null")+"&connection_nonce=eq."+s.connection_nonce,"PATCH",{open_id:identity.open_id,tenant_key:identity.tenant_key,refresh_claim:null,refresh_claim_at:null,access_enc:await this.crypt(token.access_token,s.owner_id,"access:"+m.mailbox+":"+identity.tenant_key+":"+identity.open_id,"seal"),refresh_enc:token.refresh_token?await this.crypt(token.refresh_token,s.owner_id,"refresh:"+m.mailbox+":"+identity.tenant_key+":"+identity.open_id,"seal"):null,refresh_expires_at:token.refresh_token&&Number.isFinite(token.refresh_token_expires_in)?new Date(Date.now()+token.refresh_token_expires_in*1000).toISOString():null,access_expires_at:new Date(Date.now()+Math.min(token.expires_in,86400)*1000).toISOString()});if(updated.length!==1)throw new Failure(403,"mapping_mismatch")}

 async usableToken(owner:string,m:Obj){
  if(!m.open_id)throw new Failure(401,"reconnect_required");
  const bind=m.mailbox+":"+m.tenant_key+":"+m.open_id;
  if(m.access_enc&&Date.parse(m.access_expires_at)>Date.now()+30000)return await this.crypt(m.access_enc,owner,"access:"+bind,"open");
  if(m.refresh_claim){
   if(Date.parse(m.refresh_claim_at)>Date.now()-60000)throw new Failure(409,"refresh_pending");
   await this.db("afrimail_accounts?owner_id=eq."+owner+"&connection_nonce=eq."+encodeURIComponent(m.connection_nonce||"")+"&refresh_claim=eq."+encodeURIComponent(m.refresh_claim),"PATCH",{access_enc:null,refresh_enc:null,access_expires_at:null,refresh_expires_at:null,refresh_claim:null,refresh_claim_at:null});
   throw new Failure(401,"reconnect_required");
  }
  if(!m.refresh_enc||!m.connection_nonce||(m.refresh_expires_at&&Date.parse(m.refresh_expires_at)<=Date.now()+30000))throw new Failure(401,"reconnect_required");
  const claim=random(),nonce=m.connection_nonce;
  const filter="afrimail_accounts?owner_id=eq."+owner+"&enabled=eq.true&connection_nonce=eq."+encodeURIComponent(nonce)+"&refresh_claim=";
  const claimed=await this.db(filter+"is.null&refresh_enc=eq."+encodeURIComponent(m.refresh_enc),"PATCH",{refresh_claim:claim,refresh_claim_at:new Date().toISOString()});
  if(claimed.length!==1)throw new Failure(409,"refresh_pending");
  try{
   const r=await this.f(LARK+"/authen/v2/oauth/token",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({grant_type:"refresh_token",client_id:need(this.env,"AFRIMAIL_LARK_APP_ID"),client_secret:need(this.env,"AFRIMAIL_LARK_APP_SECRET"),refresh_token:await this.crypt(m.refresh_enc,owner,"refresh:"+bind,"open")}),redirect:"error",signal:AbortSignal.timeout(15000)});
   const t=await r.json().catch(()=>null);
   if(!r.ok||t?.code!==0||!t.access_token||!t.refresh_token||!Number.isFinite(t.expires_in))throw new Failure(401,"reconnect_required");
   const u=await this.call("/authen/v1/user_info",t.access_token);
   const profile=await this.call(MAIL+"/profile",t.access_token);if(u.open_id!==m.open_id||u.tenant_key!==m.tenant_key||str(profile.primary_email_address).toLowerCase()!==m.mailbox)throw new Failure(401,"reconnect_required");
   const updated=await this.db(filter+"eq."+claim,"PATCH",{access_enc:await this.crypt(t.access_token,owner,"access:"+bind,"seal"),refresh_enc:await this.crypt(t.refresh_token,owner,"refresh:"+bind,"seal"),access_expires_at:new Date(Date.now()+Math.min(t.expires_in,86400)*1000).toISOString(),refresh_expires_at:Number.isFinite(t.refresh_token_expires_in)?new Date(Date.now()+t.refresh_token_expires_in*1000).toISOString():null,refresh_claim:null,refresh_claim_at:null});
   if(updated.length!==1)throw new Failure(401,"reconnect_required");return t.access_token;
  }catch(e){try{await this.db(filter+"eq."+claim,"PATCH",{access_enc:null,refresh_enc:null,access_expires_at:null,refresh_expires_at:null,refresh_claim:null,refresh_claim_at:null})}catch{}if(e instanceof Failure&&e.status===429)throw e;throw new Failure(401,"reconnect_required")}
 }
 // The folder/list paths are read-only and use the exact same user-token owner binding as OAuth.
 // Recheck identity against the provider before any mailbox query and the mapping after it;
 // do not return data from an account which was disabled, disconnected or remapped mid-request.
 async confirmReadIdentity(m:Obj,owner:string,token:string){
  if(m.owner_id!==owner||m.enabled!==true||!m.connection_nonce||!m.open_id||!m.tenant_key||!token||token.startsWith("t-"))throw new Failure(401,"reconnect_required");
  const identity=await this.call("/authen/v1/user_info",token);
  const profile=await this.call(MAIL+"/profile",token);
  if(identity.open_id!==m.open_id||identity.tenant_key!==m.tenant_key||str(profile.primary_email_address).toLowerCase()!==m.mailbox)throw new Failure(401,"reconnect_required");
 }
 async assertReadMapping(owner:string,m:Obj){
  const current=await this.mapping(owner);
  if(!current||current.enabled!==true||current.owner_id!==owner||current.mailbox!==m.mailbox||current.open_id!==m.open_id||current.tenant_key!==m.tenant_key||current.connection_nonce!==m.connection_nonce)throw new Failure(403,"mapping_mismatch");
 }
 async providerFolders(token:string){
  // The documented folder list is not paginated; request both real folder types explicitly.
  const result:MailFolder[]=[];
  for(const kind of [1,2] as const){
   const page=await this.call(MAIL+"/folders?"+new URLSearchParams({folder_type:String(kind)}),token);
   if(page?.has_more===true||page?.page_token)throw new Failure(502,"invalid_provider_data");
   result.push(...providerItems(page,MAX_FOLDERS).map(x=>safeFolder(x,kind)));
   if(result.length>MAX_FOLDERS)throw new Failure(502,"invalid_provider_data");
  }
  return validateFolderTree(result);
 }
 async readFolders(b:Obj,owner:string,m:Obj){
  const listing=b.action==="list";
  const folder=listing?folderSelector(b.folder):"";
  const cursor=listing?pageToken(b.page_token):"";
  // Do not accept client-chosen mailbox ids or label/filter parameters.
  if("mailbox" in b||"user_mailbox_id" in b||"folder_id" in b||"label_id" in b||"tenant_key" in b||"open_id" in b)throw new Failure(400,"invalid_request");
  const binding={...m},token=await this.usableToken(owner,binding);
  await this.confirmReadIdentity(binding,owner,token);
  if(!listing){const items=await this.providerFolders(token);await this.assertReadMapping(owner,binding);return {items}}
  if(!SYSTEM_FOLDERS.has(folder)&&folder!=="FLAGGED"){
   const ownFolders=await this.providerFolders(token);
   if(!ownFolders.some(x=>x.id===folder))throw new Failure(400,"invalid_folder");
   await this.assertReadMapping(owner,binding);
  }
  const q=new URLSearchParams({page_size:"20"});if(cursor)q.set("page_token",cursor);
  let result:Obj;
  if(folder==="DRAFT"){
   q.set("format","metadata");const page=await this.call(MAIL+"/drafts?"+q,token);
   result={items:providerItems(page,20).map(value=>{const d=value as Obj;return summary({...d?.message,message_id:providerId(d?.id),message_state:3})}),...pagination(page)};
  }else{
   // Official List emails supports label_id=FLAGGED. No arbitrary label queries, no fake Promotions folder.
   q.set(folder==="FLAGGED"?"label_id":"folder_id",folder);
   const page=await this.call(MAIL+"/messages?"+q,token);
   const ids=providerItems(page,20).map(providerId);if(new Set(ids).size!==ids.length)throw new Failure(502,"invalid_provider_data");
   const batch=ids.length?await this.call(MAIL+"/messages/batch_get",token,"POST",{message_ids:ids,format:"metadata"}):{messages:[]};
   const messages=batch.messages??[];if(!Array.isArray(messages)||messages.length>ids.length)throw new Failure(502,"invalid_provider_data");
   const seen=new Set<string>();const items=messages.map((value:Obj)=>{const mid=providerId(value?.message_id);if(!ids.includes(mid)||seen.has(mid))throw new Failure(502,"invalid_provider_data");seen.add(mid);return summary(value)});
   result={items,...pagination(page)};
  }
  await this.assertReadMapping(owner,binding);return result;
 }
 async actions(req:Request,b:Obj,owner:string){const m=await this.mapping(owner);
 if(!m){
  if(b.action==="status"||b.action==="connect"){
   const pending=await this.pendingMapping(owner);
   if(pending){if(b.action==="connect")return await this.connect(owner,pending,req.headers.get("origin"));return {status:"needs_connection",email:pending.mailbox}}
  }
  return {status:"unavailable"};
 }const connected=!!m.access_enc&&Date.parse(m.access_expires_at)>Date.now()+30000;
 if(b.action==="status"){if(!connected&&m.refresh_enc){try{await this.usableToken(owner,m);return {status:"connected",email:m.mailbox}}catch(e){if(e instanceof Failure&&[409,429].includes(e.status))throw e;return {status:"reconnect_required",email:m.mailbox}}}return {status:connected?"connected":m.access_enc?"reconnect_required":"needs_connection",email:m.mailbox}}if(b.action==="connect")return await this.connect(owner,m,req.headers.get("origin"));
 if(b.action==="disconnect"){await this.db("afrimail_oauth_states?owner_id=eq."+owner,"DELETE");await this.db("afrimail_accounts?owner_id=eq."+owner,"PATCH",{access_enc:null,refresh_enc:null,access_expires_at:null,refresh_expires_at:null,refresh_claim:null,refresh_claim_at:null,connection_nonce:random()});return {status:"needs_connection",email:m.mailbox}}
 if(b.action==="attachment")throw new Failure(501,"attachment_unavailable");
 if(b.action==="folders"||b.action==="list")return await this.readFolders(b,owner,m);
 const token=await this.usableToken(owner,m);
 if(b.action==="read"){if(b.draft===true){const r=await this.call(MAIL+"/drafts/"+encodeURIComponent(id(b.id))+"?format=full",token);return detail({...r.draft?.message,message_id:r.draft?.id,message_state:3})}const r=await this.call(MAIL+"/messages/"+encodeURIComponent(id(b.id))+"?format=full",token);return detail(r.message)}
 if(b.action==="draft"){if(b.attachments?.length)throw new Failure(501,"attachment_unavailable");let reply:Obj|undefined;if(b.reply_to_id){const sent=await this.call(MAIL+"/messages/"+encodeURIComponent(id(b.reply_to_id))+"?format=metadata",token);reply=sent.message;if(!validSmtpId(reply?.smtp_message_id))throw new Failure(409,"reply_thread_unavailable")}const raw=eml(m.mailbox,b,reply);const r=await this.call(MAIL+"/drafts",token,"POST",{raw:base64url(encoder.encode(raw))});const draft_id=id(r.draft?.id);await this.db("afrimail_drafts","POST",{owner_id:owner,draft_id});return {draft_id}}
 if(b.action==="send"){if(b.confirm!==true)throw new Failure(400,"confirmation_required");const draft_id=id(b.draft_id),request_id=id(b.request_id);const prior=await this.db("afrimail_sends?owner_id=eq."+owner+"&draft_id=eq."+encodeURIComponent(draft_id)+"&select=status,request_id");if(prior.length){if(prior[0].request_id!==request_id)throw new Failure(409,"send_already_attempted");return {status:prior[0].status}}const owned=await this.db("afrimail_drafts?owner_id=eq."+owner+"&draft_id=eq."+encodeURIComponent(draft_id)+"&select=draft_id");const current=await this.call(MAIL+"/drafts/"+encodeURIComponent(draft_id)+"?format=metadata",token);if(current.draft?.id!==draft_id)throw new Failure(404,"draft_not_found");if(!owned.length){try{await this.db("afrimail_drafts","POST",{owner_id:owner,draft_id})}catch(e){if(!(e instanceof Failure)||e.status!==409)throw e}}try{await this.db("afrimail_sends","POST",{owner_id:owner,draft_id,request_id,status:"unknown"})}catch(e){if(!(e instanceof Failure)||e.status!==409)throw e;const rows=await this.db("afrimail_sends?owner_id=eq."+owner+"&draft_id=eq."+encodeURIComponent(draft_id)+"&request_id=eq."+encodeURIComponent(request_id)+"&select=status");if(!rows.length)throw new Failure(409,"send_already_attempted");return {status:rows[0].status}}
 let status="unknown";try{const r=await this.call(MAIL+"/drafts/"+encodeURIComponent(draft_id)+"/send",token,"POST",{});status=r.automation_send_disable?"rejected":r.message_id?"sent":"unknown"}catch(e){if(e instanceof Failure&&[401,429].includes(e.status))status="rejected"}await this.db("afrimail_sends?owner_id=eq."+owner+"&draft_id=eq."+encodeURIComponent(draft_id)+"&request_id=eq."+encodeURIComponent(request_id),"PATCH",{status});return {status}}
 throw new Failure(400,"unsupported_action")}
}
function address(x:Obj){return str(x?.mail_address)}
export function summary(m:Obj){if(!m)throw new Failure(502,"invalid_provider_data");return {id:id(m.message_id),subject:str(m.subject),from:address(m.head_from),preview:plain(m.body_preview),date:mailDate(m.internal_date),unread:Array.isArray(m.label_ids)?m.label_ids.includes("UNREAD"):null,has_attachments:!!m.attachments?.length,draft:m.message_state===3}}
function mailDate(s:unknown){const d=new Date(Number(s));return Number.isFinite(d.getTime())?d.toISOString():""}
export function detail(m:Obj){return {...summary(m),to:(m.to||[]).map(address),body_text:plain(m.body_plain_text),attachments:(m.attachments||[]).filter((a:Obj)=>a.id).map((a:Obj)=>({id:id(a.id),name:str(a.filename),size:null,type:null}))}}
function emails(x:unknown,required=false){if(x===undefined&&!required)return [];if(!Array.isArray(x)||x.length>25||(required&&!x.length))throw new Failure(400,"invalid_recipients");return x.map(v=>{if(typeof v!=="string"||!/^[-A-Za-z0-9.!#$%&'*+/=?^_`{|}~]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,63}$/.test(v)||v.length>254)throw new Failure(400,"invalid_recipients");return v})}
function validSmtpId(v:unknown){return /^<[^<>\s\r\n@]{1,250}@[^<>\s\r\n@]{1,250}>$/.test(str(v))}
export function eml(mailbox:string,b:Obj,reply?:Obj){if(!validMailbox(mailbox))throw new Failure(400,"invalid_mailbox");const to=emails(b.to,true),cc=emails(b.cc),bcc=emails(b.bcc);if(to.length+cc.length+bcc.length>25)throw new Failure(400,"invalid_recipients");const subject=str(b.subject);const body=str(b.body_text);if(subject.length>200||/[\r\n]/.test(subject)||body.length>100000)throw new Failure(400,"invalid_message");const mime64=(v:string)=>btoa(Array.from(encoder.encode(v),x=>String.fromCharCode(x)).join(""));return ["From: "+mailbox,"To: "+to.join(", "),...(cc.length?["Cc: "+cc.join(", ")]:[]),...(bcc.length?["Bcc: "+bcc.join(", ")]:[]),"Subject: =?UTF-8?B?"+mime64(subject)+"?=",...(reply&&validSmtpId(reply.smtp_message_id)?["In-Reply-To: "+reply.smtp_message_id,"References: "+[...str(reply.references).split(/\s+/).filter(validSmtpId).slice(-10),reply.smtp_message_id].join(" ")]:[]),"MIME-Version: 1.0","Content-Type: text/plain; charset=UTF-8","Content-Transfer-Encoding: base64","",mime64(body).match(/.{1,76}/g)?.join("\r\n")||""].join("\r\n")}
