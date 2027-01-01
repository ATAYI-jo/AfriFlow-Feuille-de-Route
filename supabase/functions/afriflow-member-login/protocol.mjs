// No raw email or password is logged or returned to the caller. The only
// successful response is an ordinary password-authenticated Supabase session.
const ORIGIN="https://afriflow.pages.dev";
export const normalizeIdentifier=value=>{
 if(typeof value!=="string"||value.length>80)return null;
 const input=value.trim();if(/^AF-[0-9]{6,12}$/i.test(input))return {key:input.toUpperCase(),kind:"member"};
 const alias=input.toLowerCase();if(alias.length<=55&&/^[a-z0-9]+(?:[.-][a-z0-9]+)*@afriflow\.cc\.cd$/.test(alias))return {key:alias,kind:"alias"};
 return null;
};
const cors={"Access-Control-Allow-Origin":ORIGIN,"Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json; charset=utf-8"}});
const invalid=()=>reply({error:"Identifiant ou mot de passe incorrect."},401);
const digest=async(value)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,"0")).join("");
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DUMMY_ID="00000000-0000-0000-0000-000000000000";
async function boundedJSON(req){const reader=req.body?.getReader();if(!reader)return null;let n=0,txt="";const decoder=new TextDecoder();try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>22000){await reader.cancel();return null;}txt+=decoder.decode(value,{stream:true});}txt+=decoder.decode();return JSON.parse(txt);}catch{return null;}finally{reader.releaseLock();}}
export function makeLoginHandler(deps){return async req=>{
 if(req.method==="OPTIONS")return req.headers.get("origin")===ORIGIN?new Response(null,{status:204,headers:cors}):reply({error:"Origine non autorisée"},403);
 if(req.method!=="POST")return reply({error:"Méthode non autorisée"},405);
 if(req.headers.get("origin")!==ORIGIN)return reply({error:"Origine non autorisée"},403);
 const payload=await boundedJSON(req),identifier=normalizeIdentifier(payload?.identifier),password=payload?.password;
 if(!identifier||typeof password!=="string"||!password||password.length>1024||!payload||Array.isArray(payload)||Object.keys(payload).some(x=>!["identifier","password","captchaToken"].includes(x)))return invalid();
 const captcha=typeof payload.captchaToken==="string"?payload.captchaToken.slice(0,4096):undefined;
 try{
  const key=await digest(identifier.key),owner=await deps.lookup(identifier);
  if(owner!==null&&(typeof owner!=="string"||!uuid.test(owner)))throw Error("lookup");
  const keys=[key];if(owner)keys.push(await digest("account:"+owner.toLowerCase()));
  const attempts=await deps.beginAttempts(keys);
  if(attempts===null)return identifier.kind==="alias"?invalid():reply({error:"Trop de tentatives. Réessayez ultérieurement ou utilisez votre adresse e-mail."},429);
  if(!Array.isArray(attempts)||attempts.length!==keys.length)throw Error("attempts");
  // An unknown identifier follows the same lookup/password-verification path.
  const candidate=await deps.getUser(owner||DUMMY_ID);
  const usable=owner&&candidate?.id===owner&&candidate.email_confirmed_at&&typeof candidate.email==="string"&&!!candidate.email&&!candidate.is_anonymous&&!candidate.deleted_at&&(!candidate.banned_until||Date.parse(candidate.banned_until)<=Date.now());
  const email=usable?candidate.email:"unknown-"+key.slice(0,24)+"@invalid.afriflow.local";
  const auth=await deps.passwordSignIn(email,password,captcha);
  if(!usable||auth.error||auth.data?.user?.id!==owner||!auth.data.session?.access_token||!auth.data.session?.refresh_token)return invalid();
  // Refuse a mapping disabled/reassigned while password verification was in flight.
  if(await deps.lookup(identifier)!==owner)return invalid();
  try{await deps.success(attempts);}catch{/* Rate-limit records may expire naturally; login remains authenticated. */}
  return reply({access_token:auth.data.session.access_token,refresh_token:auth.data.session.refresh_token});
 }catch{return reply({error:"Connexion par identifiant momentanément indisponible."},503);}
};}
