import { needsSecondFactor } from "../_shared/second-factor.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { unzipSync, strFromU8 } from "npm:fflate@0.8.2";
const originSet=new Set(["https://afriflow.pages.dev","https://atayi-jo.github.io"]);
const root=(Deno.env.get("DROPBOX_ROOT")||"").replace(/\/+$/,"");
function cors(req:Request){const o=req.headers.get("origin")||"";return {"Access-Control-Allow-Origin":originSet.has(o)?o:"https://afriflow.pages.dev","Vary":"Origin","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json","Cache-Control":"no-store"}}
function out(req:Request,data:unknown,status=200){return new Response(JSON.stringify(data),{status,headers:cors(req)})}
function safePath(input:unknown){const p=String(input||"");if(!p.startsWith("/")||p.includes("\\")||p.split("/").includes("..")||p.split("/").includes("."))throw Error("Chemin Dropbox invalide");if(root&&p.toLowerCase()!==root.toLowerCase()&&!p.toLowerCase().startsWith(root.toLowerCase()+"/"))throw Error("Chemin hors du dossier autorisé");return p}

/* --- Registre vivant Dropbox (validé par Ayikoe le 19/12/2026) ---
   Lit directement, côté serveur uniquement, les deux fichiers sources :
   le Règlement Général des Associés (postes) et l'état financier
   (parts). Aucun secret ne quitte le serveur ; le client admin ne reçoit
   que les postes et les parts parsés. Cache mémoire 5 minutes. */
let registryCache:{at:number,data:unknown}|null=null;
function xmlText(x:string){return x.replace(/<[^>]+>/g,"").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").trim()}
function docxLines(bytes:Uint8Array):string[]{
  const files=unzipSync(bytes);const lines:string[]=[];
  const doc=files["word/document.xml"];
  if(doc){const xml=strFromU8(doc);
    for(const para of xml.match(/<w:p[ >][\s\S]*?<\/w:p>/g)||[]){
      const t=[...para.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g)].map(m=>xmlText(m[1])).join("").trim();
      if(t)lines.push(t);}}
  if(lines.length<5&&files["word/afchunk.mht"]){
    let mht=strFromU8(files["word/afchunk.mht"]);
    const htmlPart=mht.split(/Content-Type:\s*text\/html/i)[1]||"";
    let body=htmlPart.split(/\r?\n\r?\n/).slice(1).join("\n").split(/------=/)[0];
    body=body.replace(/=\r?\n/g,"").replace(/=([0-9A-Fa-f]{2})/g,(_m,h)=>String.fromCharCode(parseInt(h,16)));
    try{body=decodeURIComponent(escape(body))}catch(_e){/* déjà utf-8 */}
    body=body.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi,"")
      .replace(/<\/(p|tr|div|h\d|li)>/gi,"\n").replace(/<\/t[dh]>/gi," | ")
      .replace(/<[^>]+>/g,"")
      .replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">");
    for(const l of body.split(/\n/)){const t=l.replace(/\s+/g," ").trim().replace(/^\||\|$/g,"").trim();if(t)lines.push(t)}}
  return lines;
}
function parsePostes(lines:string[]){
  const out:{name:string,poste:string}[]=[];
  for(let i=0;i<lines.length;i++){
    const m=lines[i].match(/^(?:M\.|Mme\.?|Mlle\.?)\s+(.+)$/);
    if(!m)continue;
    let name=m[1].trim(),poste="";
    const inline=name.split(/Poste\s*\/\s*Qualité\s*:/i);
    if(inline.length>1){name=inline[0].trim();poste=inline[1].trim()}
    else for(let j=i+1;j<Math.min(i+3,lines.length);j++){
      const pm=lines[j].match(/Poste\s*\/\s*Qualité\s*:\s*(.*)$/i);
      if(pm){poste=pm[1].trim();break}}
    poste=poste.replace(/_+/g,"").replace(/\s+/g," ").trim();
    if(name&&poste&&!out.some(o=>o.name===name))out.push({name,poste});
  }
  return out;
}
function parseParts(bytes:Uint8Array){
  const files=unzipSync(bytes);
  const ss=files["xl/sharedStrings.xml"]?strFromU8(files["xl/sharedStrings.xml"]):"";
  const strings=[...(ss.match(/<si>[\s\S]*?<\/si>/g)||[])].map(x=>xmlText(x));
  const sheetName=Object.keys(files).find(k=>/^xl\/worksheets\/sheet\d+\.xml$/.test(k))||"";
  const sheet=sheetName?strFromU8(files[sheetName]):"";
  const out:{name:string,parts:number,amount:number,uncertain?:boolean}[]=[];
  for(const row of sheet.match(/<row[^>]*>[\s\S]*?<\/row>/g)||[]){
    const cells:Record<string,string>={};
    for(const c of row.matchAll(/<c r="([A-Z]+)\d+"([^>]*)>([\s\S]*?)<\/c>/g)){
      const v=(c[3].match(/<v>([\s\S]*?)<\/v>/)||[])[1]||"";
      cells[c[1]]=/t="s"/.test(c[2])&&v!==""?(strings[Number(v)]||""):xmlText(v);
    }
    const name=(cells.B||"").replace(/^\d+\.\s*/,"").replace(/\s+/g," ").trim();
    const partsText=cells.C||"";
    if(!name||!/part/i.test(partsText))continue;
    const parts=[...partsText.matchAll(/(\d+)\s*parts?/gi)].reduce((a,m)=>a+Number(m[1]),0);
    const amount=Number(String(cells.D||"").replace(/[^\d]/g,""))||0;
    if(parts>0)out.push({name,parts,amount,uncertain:/\(/.test(partsText)||/\(/.test(name)});
  }
  return out;
}
async function dropboxDownload(token:string,path:string){
  const r=await fetch("https://content.dropboxapi.com/2/files/download",{method:"POST",
    headers:{Authorization:"Bearer "+token,"Dropbox-API-Arg":JSON.stringify({path})}});
  if(!r.ok)throw Error("Dropbox download "+r.status+" "+path);
  return new Uint8Array(await r.arrayBuffer());
}

/* Recherche plein texte Dropbox (admin uniquement, validée 19/12/2026) */
function docType(path:string){const x=path.toLowerCase();
  if(/statut/.test(x))return "statuts";
  if(/pacte/.test(x))return "pacte";
  if(/proc[eè]s[- ]verbal|\bpv\b|assembl/.test(x))return "pv";
  if(/r[eè]glement|rga|rgp/.test(x))return "reglement";
  if(/rapport|compte rendu|tr[eé]sorerie|[eé]tat financier/.test(x))return "rapports";
  return "autres"}
function b64(bytes:Uint8Array){let o="";for(let i=0;i<bytes.length;i+=32768)o+=String.fromCharCode(...bytes.subarray(i,i+32768));return btoa(o)}
/* Documents partagés aux associés (2027-01-02) : un administrateur marque
   explicitement chaque document visible par les associés approuvés.
   Jamais de partage automatique, et les documents sensibles ci-dessous
   sont bloqués au partage même pour un administrateur (statuts avec
   passeports/CNIB, pièces d'identité, CV, signatures, secrets). */
function isSensitive(path:string){const x=path.toLowerCase();
  return /statut|passeport|passport|\bcnib\b|\bcni\b|pi[eè]ce d.identit|carte d.identit|\bcv\b|curriculum|signature|tampon|mot de passe|password|secret|cl[eé] priv/.test(x)}
async function sharedRows(supabase:any){
  const {data,error}=await supabase.from("afriflow_shared_documents").select("path,name,size,modified,shared_at").order("shared_at",{ascending:false});
  if(error)return null;
  return data||[];
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors(req)});
 if(req.method!=="POST")return out(req,{error:"Méthode interdite"},405);
 try{
  const jwt=(req.headers.get("authorization")||"").replace(/^Bearer\s+/i,"");
  if(!jwt)return out(req,{error:"Connexion requise"},401);
  const supabase=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:{user},error}=await supabase.auth.getUser(jwt);
  if(error||!user?.email||!user.email_confirmed_at)return out(req,{error:"Session invalide"},401);
  if (needsSecondFactor(user.factors, jwt)) return out(req,{error:"Double authentification requise"},403);
  const email=user.email.toLowerCase();
  const body=await req.json();
  const action=String(body.action||"status");
  const check=await supabase.from("afriflow_admins").select("email").eq("email",email).maybeSingle();
  const isAdmin=!check.error&&Boolean(check.data);
  /* Associé approuvé : seul rôle non-admin admis, et seulement pour lire
     les documents explicitement partagés (shared_list + preview partagé). */
  let isShareholder=false;
  if(!isAdmin){
    const prof=await supabase.from("afriflow_market_profiles").select("access_mode").eq("user_id",user.id).maybeSingle();
    isShareholder=!prof.error&&prof.data?.access_mode==="shareholder_approved";
  }
  const memberAction=action==="shared_list"||action==="preview";
  if(!isAdmin&&!(isShareholder&&memberAction))return out(req,{error:isShareholder?"Action réservée à l'administrateur":"Accès réservé aux administrateurs et associés approuvés"},403);
  const appKey=Deno.env.get("DROPBOX_APP_KEY")||"",refresh=Deno.env.get("DROPBOX_REFRESH_TOKEN")||"";
  if(action==="status")return out(req,{connected:Boolean(appKey&&refresh),mode:"server",root:root||"/"});
  if(action==="shared_list"){
    const rows=await sharedRows(supabase);
    if(rows===null)return out(req,{error:"shared_unavailable"},503);
    return out(req,{success:true,count:rows.length,results:rows.map((r:any)=>({name:r.name,path:r.path,size:r.size||0,modified:r.modified||null,type:docType(r.path),shared:true,sharedAt:r.shared_at}))});
  }
  if(action!=="upload"&&action!=="registry"&&action!=="search"&&action!=="preview"&&action!=="list"&&action!=="share"&&action!=="unshare")return out(req,{error:"Action non reconnue"},400);
  if(!appKey||!refresh)return out(req,{error:"Connexion Dropbox serveur non configurée"},503);
  const params0=new URLSearchParams({grant_type:"refresh_token",refresh_token:refresh,client_id:appKey});
  const secret0=Deno.env.get("DROPBOX_APP_SECRET");if(secret0)params0.set("client_secret",secret0);
  const tokenResponse0=await fetch("https://api.dropboxapi.com/oauth2/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:params0});
  const token0=await tokenResponse0.json();
  if(!tokenResponse0.ok||!token0.access_token)return out(req,{error:"Dropbox serveur : reconnexion administrateur nécessaire"},503);
  if(action==="registry"){
    if(registryCache&&Date.now()-registryCache.at<300000)return out(req,registryCache.data);
    const base=(root&&root!=="/"?root:"/AfriFlow").replace(/\/+$/,"");
    const rgaPath=base+"/A lire et à signer/AFRIFLOW - Règlement Général des Associés et du Personnel (RGA & RGP).docx";
    const etatPath=base+"/Trésorerie/Etat financier/Afriflow_Etat_Financier.xlsx";
    const [rgaBytes,etatBytes]=await Promise.all([dropboxDownload(token0.access_token,rgaPath),dropboxDownload(token0.access_token,etatPath)]);
    const postes=parsePostes(docxLines(rgaBytes));
    const parts=parseParts(etatBytes);
    if(!postes.length||!parts.length)return out(req,{error:"Registre Dropbox illisible (postes ou parts introuvables)"},502);
    const data={success:true,source:"dropbox-live",syncedAt:new Date().toISOString(),postes,parts,
      totalParts:parts.reduce((a,p)=>a+p.parts,0),totalAmount:parts.reduce((a,p)=>a+p.amount,0)};
    registryCache={at:Date.now(),data};
    return out(req,data);
  }
  if(action==="search"||action==="preview"||action==="list"||action==="share"||action==="unshare"){
    const base=(root&&root!=="/"?root:"/AfriFlow").replace(/\/+$/,"");
    if(action==="share"||action==="unshare"){
      const path=safePath(body.path);
      if(!path.toLowerCase().startsWith(base.toLowerCase()+"/"))return out(req,{error:"Chemin hors du dossier autorisé"},403);
      if(action==="unshare"){
        const {error}=await supabase.from("afriflow_shared_documents").delete().ilike("path",path);
        if(error)return out(req,{error:"shared_unavailable"},503);
        return out(req,{success:true,path,shared:false});
      }
      if(isSensitive(path))return out(req,{error:"sensitive_blocked"},403);
      const mr=await fetch("https://api.dropboxapi.com/2/files/get_metadata",{method:"POST",headers:{Authorization:"Bearer "+token0.access_token,"Content-Type":"application/json"},body:JSON.stringify({path,include_deleted:false})});
      const mj=await mr.json();
      if(!mr.ok||mj[".tag"]!=="file")return out(req,{error:"Document Dropbox introuvable"},404);
      const canonical=mj.path_display||path;
      if(isSensitive(canonical))return out(req,{error:"sensitive_blocked"},403);
      const {error}=await supabase.from("afriflow_shared_documents").upsert(
        {path:canonical,name:mj.name||canonical.split("/").pop(),size:mj.size||0,modified:mj.server_modified||null,shared_by:email,shared_at:new Date().toISOString()},
        {onConflict:"path"});
      if(error)return out(req,{error:"shared_unavailable"},503);
      return out(req,{success:true,path:canonical,shared:true});
    }
    if(action==="preview"){
      const path=safePath(body.path);
      if(!path.toLowerCase().startsWith(base.toLowerCase()+"/"))return out(req,{error:"Chemin hors du dossier autorisé"},403);
      if(!isAdmin){
        /* Associé approuvé : uniquement un document explicitement partagé,
           revérifié à chaque accès (retrait = accès coupé immédiatement). */
        const rows=await sharedRows(supabase);
        if(rows===null)return out(req,{error:"shared_unavailable"},503);
        if(!rows.some((r:any)=>String(r.path).toLowerCase()===path.toLowerCase()))
          return out(req,{error:"Document non partagé aux associés"},403);
      }
      const bytes=await dropboxDownload(token0.access_token,path);
      if(bytes.byteLength>8*1024*1024)return out(req,{error:"Document trop volumineux pour l'aperçu (8 Mo max), utilisez Télécharger"},413);
      const ext=(path.split(".").pop()||"").toLowerCase();
      const mime:Record<string,string>={pdf:"application/pdf",png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",txt:"text/plain",csv:"text/csv",json:"application/json",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"};
      let text="";
      if(ext==="docx")text=docxLines(bytes).join("\n").slice(0,60000);
      else if(["txt","csv","json"].includes(ext))text=strFromU8(bytes).slice(0,60000);
      return out(req,{success:true,name:path.split("/").pop(),path,mime:mime[ext]||"application/octet-stream",text,data:text?"":b64(bytes)});
    }
    if(action==="list"){
      let entries:any[]=[],cursor="";
      for(let page=0;page<10;page++){
        const endpoint=cursor?"list_folder/continue":"list_folder";
        const payload=cursor?{cursor}:{path:base,recursive:true,include_deleted:false,include_has_explicit_shared_members:false,limit:2000};
        const lr=await fetch("https://api.dropboxapi.com/2/files/"+endpoint,{method:"POST",headers:{Authorization:"Bearer "+token0.access_token,"Content-Type":"application/json"},body:JSON.stringify(payload)});
        const lj=await lr.json(); if(!lr.ok)return out(req,{error:"Liste Dropbox refusée ("+lr.status+")"},502);
        entries=entries.concat(lj.entries||[]); if(!lj.has_more)break; cursor=lj.cursor||"";
      }
      const rows=await sharedRows(supabase);
      const sharedSet=new Set((rows||[]).map((r:any)=>String(r.path).toLowerCase()));
      const results=entries.filter((m:any)=>m[".tag"]==="file").map((m:any)=>{const p=m.path_display||m.path_lower;return {name:m.name,path:p,size:m.size||0,modified:m.server_modified||null,type:docType(p||m.name||""),shared:sharedSet.has(String(p).toLowerCase()),sensitive:isSensitive(p||"")}})
        .sort((a:any,b:any)=>String(b.modified||"").localeCompare(String(a.modified||""))).slice(0,300);
      return out(req,{success:true,count:results.length,results,sharedKnown:rows!==null,listedAt:new Date().toISOString()});
    }
    const query=String(body.query||"").trim().slice(0,120);
    if(query.length<2)return out(req,{error:"Recherche trop courte (2 caractères minimum)"},400);
    const sr=await fetch("https://api.dropboxapi.com/2/files/search_v2",{method:"POST",
      headers:{Authorization:"Bearer "+token0.access_token,"Content-Type":"application/json"},
      body:JSON.stringify({query,options:{path:base,max_results:50,file_status:"active",filename_only:false}})});
    const sj=await sr.json();
    if(!sr.ok)return out(req,{error:"Recherche Dropbox refusée ("+sr.status+")"},502);
    const results=(sj.matches||[]).map((m:any)=>m.metadata?.metadata||m.metadata||{}).filter((m:any)=>m[".tag"]==="file")
      .map((m:any)=>({name:m.name,path:m.path_display||m.path_lower,size:m.size||0,modified:m.server_modified||null,type:docType(m.path_display||m.name||"")}));
    return out(req,{success:true,query,count:results.length,results,searchedAt:new Date().toISOString()});
  }
  const dest=safePath(body.path);
  if(!/\.(pdf|txt|png|jpe?g|docx|xlsx|csv|json|zip|webp)$/i.test(dest))return out(req,{error:"Format de fichier non autorisé"},400);
  const b64=String(body.data||"");
  if(b64.length>10500000||b64.length<1||!/^[A-Za-z0-9+/]+={0,2}$/.test(b64))return out(req,{error:"Document invalide ou trop volumineux"},413);
  const bytes=Uint8Array.from(atob(b64),x=>x.charCodeAt(0));
  if(bytes.byteLength>7*1024*1024)return out(req,{error:"Document trop volumineux (maximum 7 Mo)"},413);
  const params=new URLSearchParams({grant_type:"refresh_token",refresh_token:refresh,client_id:appKey});
  const secret=Deno.env.get("DROPBOX_APP_SECRET");
  if(secret)params.set("client_secret",secret);
  const refreshResponse=await fetch("https://api.dropboxapi.com/oauth2/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:params});
  const token=await refreshResponse.json();
  if(!refreshResponse.ok||!token.access_token)return out(req,{error:"Dropbox serveur : reconnexion administrateur nécessaire"},503);
  const upload=await fetch("https://content.dropboxapi.com/2/files/upload",{method:"POST",headers:{Authorization:"Bearer "+token.access_token,"Dropbox-API-Arg":JSON.stringify({path:dest,mode:"overwrite",autorename:false,mute:true}),"Content-Type":"application/octet-stream"},body:bytes});
  if(!upload.ok){console.error("Dropbox upload HTTP",upload.status);return out(req,{error:"Dropbox a refusé l'enregistrement ("+upload.status+")"},502)}
  return out(req,{success:true});
 }catch(e){console.error("Dropbox admin upload failed",(e as Error).message);return out(req,{error:"Opération Dropbox indisponible"},500)}
});