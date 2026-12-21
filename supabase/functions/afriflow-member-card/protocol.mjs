const tokenFormat=/^[0-9a-f]{48}$/;
const hex=b=>Array.from(b,v=>v.toString(16).padStart(2,"0")).join("");
const hash=async s=>new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)));
const digest=async s=>hex(await hash(s));

async function smallJson(req){
  if(!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")||!req.body)return null;
  const reader=req.body.getReader(), chunks=[];
  let size=0;
  try{
    while(true){
      const {value,done}=await reader.read();
      if(done)break;
      size+=value.length;
      if(size>1024){await reader.cancel();return null;}
      chunks.push(value);
    }
    const data=new Uint8Array(size);
    let offset=0;
    for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.length;}
    return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(data));
  }catch{return null;}
}

export function makeMemberCardHandler(deps){
  const origin=new URL(deps.origin).origin;
  const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin","Cache-Control":"no-store","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"};
  const json=(body,status=200,extra={})=>new Response(JSON.stringify(body),{status,headers:{...headers,"Content-Type":"application/json; charset=utf-8",...extra}});
  const error=(message,status)=>json({error:message},status);
  return async req=>{
    const incoming=req.headers.get("origin");
    if(incoming&&incoming!==origin)return error("Origine non autorisée.",403);
    if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
    if(req.method!=="POST")return error("Méthode non autorisée.",405);
    const input=await smallJson(req);
    if(!input||typeof input!=="object"||Array.isArray(input))return error("Demande invalide.",400);
    try{
      if(input.action==="verify"){
        const viewer=await deps.identity(req.headers.get("authorization")||"");
        if(!viewer)return error("Connecte-toi à AfriFlow pour vérifier la carte.",401);
        const token=input.token;
        if(typeof token!=="string"||!tokenFormat.test(token))return error("Lien invalide ou expiré.",404);
        // Bucket by verified account, never by client-supplied IP.
        const address=viewer;
        if(!await deps.allow(new DataView((await hash(address)).buffer).getUint16(0)))return json({error:"Trop de tentatives. Réessaie dans une minute."},429,{"Retry-After":"60"});
        const row=await deps.lookup(viewer,await digest(token));
        if(row?.denied===true)return error("Réservé aux actionnaires approuvés.",403);
        if(!row)return error("Lien invalide ou expiré.",404);
        return json({name:row.name,status:row.status});
      }
      if(input.action!=="issue"&&input.action!=="revoke"&&input.action!=="status")return error("Action inconnue.",400);
      const owner=await deps.identity(req.headers.get("authorization")||"");
      if(!owner)return error("Connexion et vérification de sécurité requises.",401);
      if(input.action==="revoke"){await deps.revoke(owner);return json({revoked:true});}
      if(input.action==="status"){
        const saved=await deps.status(owner);
        if(!saved||!tokenFormat.test(saved.token))return json({active:false});
        const url=origin+"/verifier-carte-membre#"+saved.token;
        return json({active:true,url,qrSvg:deps.qr(url),expiresAt:saved.expiresAt});
      }
      if(input.consent!==true)return error("Le partage doit être confirmé.",400);
      const token=hex(crypto.getRandomValues(new Uint8Array(24)));
      const url=origin+"/verifier-carte-membre#"+token;
      const image=deps.qr(url);
      const expiresAt=await deps.issue(owner,await digest(token),token);
      if(!expiresAt)return error("Un nom renseigné dans ton profil et un statut d’actionnaire approuvé sont nécessaires.",409);
      return json({url,qrSvg:image,expiresAt});
    }catch{
      return error("Vérification temporairement indisponible.",503);
    }
  };
}
