// Dedicated contact-provisioning backend: no mailbox, OAuth, mail content or sending code.
export const PILOT_ORIGIN = "https://afrimail-pilot.afriflow.pages.dev";
export const PROD_ORIGIN = "https://afriflow.pages.dev";
export const isAllowedOrigin=(origin:string|null)=>origin===PILOT_ORIGIN||origin===PROD_ORIGIN;
export class Failure extends Error { constructor(public status:number, public code:string){super(code)} }
export type Env = (key:string)=>string|undefined;
export type Transport = typeof fetch;
type Obj = Record<string,any>;
const str=(v:unknown)=>typeof v==="string"?v:"";
export const decoder = new TextDecoder();
export function decode64(s:unknown){try{const x=str(s).replace(/-/g,"+").replace(/_/g,"/");return Uint8Array.from(atob(x.padEnd(Math.ceil(x.length/4)*4,"=")),c=>c.charCodeAt(0))}catch{return new Uint8Array()}}
export function plain(s:unknown){return decoder.decode(decode64(s)).replace(/\u0000/g,"")}
export function response(req:Request,value:unknown,status=200){const origin=req.headers.get("origin");return new Response(JSON.stringify(value),{status,headers:{"Content-Type":"application/json","X-Content-Type-Options":"nosniff","Cache-Control":"private, no-store","Vary":"Origin","Referrer-Policy":"no-referrer",...(isAllowedOrigin(origin)?{"Access-Control-Allow-Origin":origin!}:{}),"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"}})}
export function enabled(env:Env){return env("AFRIMAIL_ENABLED")==="true"}
function need(env:Env,key:string){const s=env(key);if(!s)throw new Failure(503,"unavailable");return s}
export class Backend{
 constructor(readonly env:Env,readonly f:Transport=fetch){}
 async db(path:string,method="GET",body?:unknown){if(!((path.startsWith("afrimail_provision_claims?owner_id=eq.")||path==="afrimail_provision_settings?singleton=eq.true&select=enabled,department_id,free_limit")&&method==="GET" || ["rpc/afrimail_claim_provision","rpc/afrimail_provision_result"].includes(path)&&method==="POST"))throw new Failure(403,"database_path_denied");const key=need(this.env,"SUPABASE_SERVICE_ROLE_KEY");const r=await this.f(need(this.env,"SUPABASE_URL")+"/rest/v1/"+path,{method,headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",Prefer:"return=representation"},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:"error",signal:AbortSignal.timeout(10000)});if(!r.ok)throw new Failure(r.status===409?409:503,r.status===409?"conflict":"database_unavailable");return await r.json().catch(()=>[])}
 async user(req:Request){const bearer=req.headers.get("authorization")||"";if(!/^Bearer [^\s]+$/.test(bearer))throw new Failure(401,"authentication_required");const r=await this.f(need(this.env,"SUPABASE_URL")+"/auth/v1/user",{headers:{apikey:need(this.env,"SUPABASE_SERVICE_ROLE_KEY"),Authorization:bearer},redirect:"error",signal:AbortSignal.timeout(10000)});const u=await r.json().catch(()=>null);if(!r.ok||!u?.id||!u.email_confirmed_at||u.is_anonymous||str(u.email).trim().toLowerCase()==="afriflow.info@gmail.com")throw new Failure(401,"authentication_required");if((u.factors||[]).some((x:Obj)=>x.status==="verified")){let aal="";try{aal=JSON.parse(plain(bearer.split(".")[1])).aal}catch{}if(aal!=="aal2")throw new Failure(403,"mfa_required")}return u}
}
