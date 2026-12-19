import { needsSecondFactor } from "../_shared/second-factor.ts";
// Supabase Edge Function: certificate issuance, PDF, and public bearer-token verification.
import { createClient } from "npm:@supabase/supabase-js@2.49.10";
import { PDFDocument, StandardFonts, rgb } from "npm:pdf-lib@1.17.1";
import qrcode from "npm:qrcode-generator@1.4.4";

const ORIGIN="https://afriflow.pages.dev";
const cors={"Access-Control-Allow-Origin":ORIGIN,"Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"GET, POST, OPTIONS","Vary":"Origin"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const uuid=(s:unknown)=>typeof s==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const ascii=(s:unknown)=>String(s??"").replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/[\u2013\u2014]/g,"-").replace(/\u2026/g,"...").replace(/[^\x20-\x7e\xa0-\xff\u20ac]/g," ").replace(/\s+/g," ").trim();
const string=(s:unknown,max=200)=>typeof s==="string"?s.trim().slice(0,max):"";
function verifyUrl(token:string){return ORIGIN+"/verify-certificate.html?token="+encodeURIComponent(token)}
function publicRow(row:any,valid:boolean){return {number:"AF-"+row.certificate_type.toUpperCase().slice(0,3)+"-"+row.id.slice(0,8).toUpperCase(),type:row.certificate_type,name:row.holder_name,market:row.market_name||null,issuedAt:row.issued_at,status:valid?"active":"invalid"}}
async function eligibility(db:any,row:any){
 const {data:p,error:e}=await db.from("afriflow_market_profiles").select("requested_role,access_mode").eq("user_id",row.holder_user_id).maybeSingle();
 if(e||!p)return false;
 if(row.certificate_type==="partner"){
  if(p.requested_role!=="partner"||p.access_mode!=="partner_approved")return false;
  const [terms,market]=await Promise.all([
   db.from("afriflow_partner_terms").select("is_enabled").eq("partner_user_id",row.holder_user_id).maybeSingle(),
   db.from("afriflow_partner_markets").select("market_name").eq("partner_user_id",row.holder_user_id).maybeSingle()
  ]);
  return Boolean(terms.data?.is_enabled&&market.data?.market_name===row.market_name);
 }
 return p.requested_role==="shareholder"&&p.access_mode==="shareholder_approved"&&row.legal_evidence_confirmed===true;
}
function lines(text:string,font:any,size:number,maxWidth:number){
 const words=ascii(text).split(/\s+/),out:string[]=[];let line="";
 for(const word of words){
  const next=line?line+" "+word:word;
  if(font.widthOfTextAtSize(next,size)>maxWidth&&line){out.push(line);line=word;}else line=next;
 }
 if(line)out.push(line);
 return out;
}
async function certificatePdf(row:any){
 const doc=await PDFDocument.create(),page=doc.addPage([595.28,841.89]),{width:w,height:h}=page.getSize();
 const font=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
 // Use the official AfriFlow logo when its public PNG can be fetched;
 // failure must never block certificate generation.
 try{
  const response=await fetch(ORIGIN+"/logo.png",{signal:AbortSignal.timeout(2500)});
  if(response.ok&&response.headers.get("content-type")?.includes("image/png")){
   const bytes=new Uint8Array(await response.arrayBuffer());
   if(bytes.length<600000){
    const logo=await doc.embedPng(bytes),size=logo.scaleToFit(62,58);
    page.drawImage(logo,{x:70,y:h-117,width:size.width,height:size.height});
   }
  }
 }catch(_e){}

 const green=rgb(.10,.34,.22),muted=rgb(.34,.42,.38),gold=rgb(.73,.55,.18);
 page.drawRectangle({x:0,y:h-18,width:w,height:18,color:green});
 page.drawRectangle({x:32,y:32,width:w-64,height:h-80,borderColor:green,borderWidth:1.2});
 page.drawRectangle({x:40,y:40,width:w-80,height:h-96,borderColor:gold,borderWidth:.5});
 function center(str:string,y:number,f:any,size:number,color=green){const t=ascii(str);page.drawText(t,{x:(w-f.widthOfTextAtSize(t,size))/2,y,size,font:f,color});}
 center("AFRIFLOW",h-90,bold,28);
 center("Du territoire africain vers le monde",h-115,font,11,muted);
 const isPartner=row.certificate_type==="partner";
 center(isPartner?"CERTIFICAT DE PARTENARIAT COMMERCIAL":"ATTESTATION DE STATUT ACTIONNAIRE",h-183,bold,isPartner?17:16);
 center(isPartner?"Commercial Partnership Certificate":"Shareholder Status Attestation",h-207,font,10,muted);
 center("La Direction d'AfriFlow atteste que",h-270,font,12,muted);
 const name=ascii(row.holder_name);
 center(name,h-315,bold,Math.min(21,Math.max(12,410/(Math.max(1,name.length)*.55))),green);
 const para=isPartner
  ?"est reconnu(e) comme partenaire commercial d'AfriFlow sur le marché indiqué ci-dessous, selon les conditions contractuelles en vigueur."
  :"est reconnu(e) comme actionnaire d'AfriFlow, après vérification des justificatifs par la Direction. Ce document ne constitue pas un titre de propriété.";
 let y=h-365;for(const l of lines(para,font,11,450)){center(l,y,font,11,muted);y-=19;}
 if(isPartner){center("MARCHÉ COMMERCIAL ATTRIBUÉ",h-450,bold,11,gold);center(row.market_name,h-475,bold,17,green)}
 const no="AF-"+row.certificate_type.toUpperCase().slice(0,3)+"-"+row.id.slice(0,8).toUpperCase();
 page.drawText(Référence : "+no,{x:80,y:310,size:10,font:bold,color:green});
 page.drawText(Date d'émission : "+new Date(row.issued_at).toLocaleDateString("fr-FR",{timeZone:"UTC"}),{x:80,y:286,size:10,font,color:muted});
 page.drawText("Statut lors de l'émission : Actif",{x:80,y:264,size:10,font,color:muted});
 page.drawText("Validation électronique AfriFlow",{x:80,y:222,size:11,font:bold,color:green});
 page.drawText("Document vérifiable en ligne. Aucune signature manuscrite simulée.",{x:80,y:201,size:9,font,color:muted});
 const qr=qrcode(0,"M");qr.addData(verifyUrl(row.verification_token));qr.make();
 const count=qr.getModuleCount(),unit=2.65,qx=w-80-count*unit,qy=175;
 page.drawRectangle({x:qx-6,y:qy-6,width:count*unit+12,height:count*unit+12,color:rgb(1,1,1)});
 for(let r=0;r<count;r++)for(let c=0;c<count;c++)if(qr.isDark(r,c))page.drawRectangle({x:qx+c*unit,y:qy+(count-1-r)*unit,width:unit+.03,height:unit+.03,color:green});
 page.drawText("Scannez pour vérifier",{x:qx-5,y:qy-22,size:8,font,color:muted});
 center("Vérification de validité : ce certificat peut être révoqué.",80,font,8,muted);
 return doc.save();
}

async function liveProfile(db:any,userId:string){
 const [identity,role,market,terms,ids]=await Promise.all([
  db.from("afriflow_profiles").select("first_name,last_name,job_title,organization,country,country_code,city,birth_date").eq("user_id",userId).maybeSingle(),
  db.from("afriflow_market_profiles").select("requested_role,access_mode").eq("user_id",userId).maybeSingle(),
  db.from("afriflow_partner_markets").select("market_name,country_code").eq("partner_user_id",userId).maybeSingle(),
  db.from("afriflow_partner_terms").select("is_enabled").eq("partner_user_id",userId).maybeSingle(),
  db.from("afriflow_member_ids").select("login_id,admin_number").eq("user_id",userId).maybeSingle()
 ]);
 for(const x of [identity,role,market,terms,ids])if(x.error)throw x.error;
 const p=identity.data||{},r=role.data||{},type=["partner","shareholder"].includes(r.requested_role)?r.requested_role:"member";
 const approved=type!=="member"&&r.access_mode===type+"_approved"&&(type!=="partner"||terms.data?.is_enabled===true);
 const marketName=type==="partner"?string(market.data?.market_name,80):"";
 return {loginId:ids.data?.login_id||null,adminNumber:ids.data?.admin_number||null,name:string([p.first_name,p.last_name].filter(Boolean).join(" "),160)||"Membre AfriFlow",
   type,approved,market:marketName||null,roleStatus:string(r.access_mode,40)||"non renseigné",
   job:string(p.job_title,120)||null,birth:string(p.birth_date,10)||null,organization:string(p.organization,120)||null,
   country:string(p.country,80)||null,countryCode:string(p.country_code,2)||null,marketCode:string(market.data?.country_code,2)||null,city:string(p.city,80)||null};
}
async function profilePdf(data:any){
 const doc=await PDFDocument.create();
 const page=doc.addPage([595.28,841.89]),w=595.28,h=841.89;
 const body=await doc.embedFont(StandardFonts.Helvetica),
       bold=await doc.embedFont(StandardFonts.HelveticaBold),
       italic=await doc.embedFont(StandardFonts.HelveticaOblique);
 const ink=rgb(.08,.12,.10),grey=rgb(.35,.42,.38),
       green=rgb(18/255,89/255,51/255),deep=rgb(10/255,58/255,34/255),
       leaf=rgb(60/255,145/255,55/255),gold=rgb(196/255,145/255,32/255),
       orange=rgb(231/255,135/255,17/255),paper=rgb(.985,.995,.985);
 page.drawRectangle({x:0,y:0,width:w,height:h,color:paper});
 // Double cadre vert/or + frise pagne discrète (losanges) en haut et en bas.
 page.drawRectangle({x:26,y:26,width:w-52,height:h-52,borderColor:deep,borderWidth:2});
 page.drawRectangle({x:34,y:34,width:w-68,height:h-68,borderColor:gold,borderWidth:.8});
 const frise=(y:number)=>{for(let i=0;i<28;i++){const cx=52+i*17.6,c=[leaf,gold,orange,green][i%4];
  page.drawSvgPath("M0 -4 L4 0 L0 4 L-4 0 Z",{x:cx,y:y,color:c,opacity:.55});}};
 frise(h-52);frise(52);
 const write=(value:string,atX:number,y:number,font:any=body,size=11,color=ink)=>{
  page.drawText(ascii(value),{x:atX,y,font,size,color});};
 const centered=(value:string,y:number,font:any=body,size=11,color=ink)=>{
  const t=ascii(value);write(t,(w-font.widthOfTextAtSize(t,size))/2,y,font,size,color);};
 const wrapped=(value:string,atX:number,y:number,width:number,font:any=body,size=11,leading=16,color=ink)=>{
  for(const line of lines(value,font,size,width)){write(line,atX,y,font,size,color);y-=leading}
  return y;};
 let logoOk=false;
 try{
  const resp=await fetch(ORIGIN+"/logo.png",{signal:AbortSignal.timeout(2200)});
  if(resp.ok&&resp.headers.get("content-type")?.includes("image/png")){
   const bytes=new Uint8Array(await resp.arrayBuffer());
   if(bytes.length<600000){const logo=await doc.embedPng(bytes),size=logo.scaleToFit(72,62);
    page.drawImage(logo,{x:(w-size.width)/2,y:h-132,width:size.width,height:size.height});logoOk=true}
  }
 }catch(_e){}
 if(!logoOk)centered("AfriFlow",h-105,bold,26,deep);
 centered("AFRIFLOW",h-152,bold,15,deep);
 centered("Du territoire africain vers le monde",h-170,italic,10.5,grey);
 const title="ATTESTATION DE "+(data.approved&&data.type==="partner"?"PARTENARIAT COMMERCIAL":data.approved&&data.type==="shareholder"?"STATUT ACTIONNAIRE":"PROFIL");
 centered(title,h-212,bold,title.length>35?15:17,green);
 page.drawLine({start:{x:w/2-70,y:h-224},end:{x:w/2+40,y:h-224},thickness:2,color:leaf});
 page.drawLine({start:{x:w/2+42,y:h-224},end:{x:w/2+70,y:h-224},thickness:2,color:orange});
 centered("La Direction d'AfriFlow atteste que",h-262,body,11.5,grey);
 let name=ascii(data.name||"Membre AfriFlow"),nameSize=20;
 while(nameSize>11&&bold.widthOfTextAtSize(name,nameSize)>w-150)nameSize--;
 centered(name,h-300,bold,nameSize,deep);
 const poste=ascii(data.job||"");
 if(poste)centered(poste,h-324,body,11.5,green);
 const intro=data.approved&&data.type==="partner"
  ?"est enregistré(e) comme partenaire commercial approuvé(e) dans AfriFlow, pour le marché indiqué ci-dessous, selon les conditions en vigueur."
  :data.approved&&data.type==="shareholder"
  ?"dispose d'un compte actionnaire approuvé dans la plateforme AfriFlow, sous réserve des actes sociaux applicables."
  :"dispose d'un profil AfriFlow dont le statut institutionnel reste à confirmer. Ce document ne certifie pas une qualité d'actionnaire ou de partenaire.";
 let yy=h-362;
 for(const line of lines(intro,body,11.5,w-170)){centered(line,yy,body,11.5,ink);yy-=17;}
 yy-=22;
 const x=78,right=w-78;
 page.drawLine({start:{x,y:yy},end:{x:right,y:yy},thickness:1,color:green});
 page.drawLine({start:{x:right-52,y:yy},end:{x:right,y:yy},thickness:2.2,color:orange});
 yy-=34;
 const issued=new Date(),date=issued.toLocaleDateString("fr-FR",{timeZone:"UTC",day:"numeric",month:"long",year:"numeric"});
 const seed=name+"|"+issued.toISOString().slice(0,10);let hash=0;
 for(let i=0;i<seed.length;i++)hash=((hash*31)+seed.charCodeAt(i))>>>0;
 const ref="AF-ATT-"+issued.toISOString().slice(0,10).replace(/-/g,"")+"-"+hash.toString(16).toUpperCase().padStart(6,"0").slice(0,6);
 const row=(label:string,value:string)=>{
  write(label,x,yy,bold,10.5,green);
  const next=wrapped(value||"Non renseigné",225,yy,right-225,body,10.5,15);
  yy=Math.min(yy-27,next-13);};
 row("Référence :",ref);
 row("Rôle :",data.type==="partner"?"Partenaire commercial":data.type==="shareholder"?"Actionnaire":"Membre AfriFlow");
 row("Statut :",data.approved?"Approuvé dans AfriFlow":"En attente ou non approuvé");
 if(data.type==="partner")row("Marché commercial :",(data.market||"Non renseigné")+(data.marketCode?" ("+data.marketCode+")":""));
 if(data.organization)row("Organisation :",data.organization);
 if(data.city||data.country)row("Localisation :",[data.city,data.country].filter(Boolean).join(", ")+(data.countryCode?" ("+data.countryCode+")":""));
 row("Date d'émission :",date);
 yy-=16;
 page.drawLine({start:{x,y:yy},end:{x:right,y:yy},thickness:.6,color:gold});
 yy-=30;
 yy=wrapped("Ce document est généré automatiquement à partir des données du profil AfriFlow, sans signature manuscrite ni tampon. Il ne constitue pas un titre de propriété et ne remplace ni un acte d'actionnariat, ni un reçu de parts sociales, ni un accord de partenariat.",x,yy,right-x,italic,9.5,14,grey);
 write("Pour AfriFlow",345,150,body,11,ink);
 write("La Direction",345,130,bold,11,deep);
 centered("AfriFlow — Du territoire africain vers le monde",78,italic,9,grey);
 doc.setTitle("AfriFlow - Attestation de profil - "+name);
 doc.setAuthor("AfriFlow");doc.setSubject("Attestation générée depuis le profil AfriFlow - "+ref);
 doc.setKeywords(["AfriFlow","attestation","profil",ref]);doc.setProducer("AfriFlow");
 doc.setCreationDate(issued);doc.setModificationDate(issued);
 return doc.save();
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response(null,{headers:cors});
 if(req.headers.get("origin")&&req.headers.get("origin")!==ORIGIN)return json({error:"Origine non autorisee"},403);
 if(!["GET","POST"].includes(req.method))return json({error:"Methode non autorisee"},405);
 const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
 try{
  const url=new URL(req.url),body=req.method==="POST"?await req.json().catch(()=>({})):{};
  const action=string(req.method==="GET"?url.searchParams.get("action"):body.action,25);
  if(action==="verify"&&req.method==="GET"){
   const token=url.searchParams.get("token")||"";
   if(!/^[0-9a-f]{64}$/i.test(token))return json({valid:false},404);
   const address = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",").pop()?.trim() || "unknown";
   const digest = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(address));
   const {data:allowed,error:counterError}=await db.rpc("af_allow_certificate_check",{p_bucket:new DataView(digest).getUint16(0)});
   if(counterError || typeof allowed !== "boolean")return json({error:"Vérification temporairement indisponible"},503);
   if(!allowed)return new Response(JSON.stringify({error:"Veuillez réessayer dans une minute"}),{status:429,headers:{...cors,"Content-Type":"application/json","Retry-After":"60","Cache-Control":"no-store"}});
   const {data:row}=await db.from("afriflow_certificates").select("*").eq("verification_token",token).maybeSingle();
   if(!row)return json({valid:false},404);
   const valid=row.status==="active"&&await eligibility(db,row);
   return json({valid,certificate:publicRow(row,valid)});
  }
  const bearer=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");
  if(!bearer)return json({error:"Authentification requise"},401);
  const {data:{user},error:userError}=await db.auth.getUser(bearer);
  if(userError||!user?.id||!user.email||!user.email_confirmed_at)return json({error:"Session invalide"},401);
  if (needsSecondFactor(user.factors, bearer)) return json({error:"Double authentification requise"},403);
  const {data:admin}=await db.from("afriflow_admins").select("email").ilike("email",user.email).maybeSingle();
  const isAdmin=!!admin;
  if(action==="profile_summary"){
    const result=await liveProfile(db,user.id);
    return json({profile:result});
  }
  if(action==="profile_pdf"){
    const data=await liveProfile(db,user.id);
    const pdf=await profilePdf(data);
    const disposition=body.disposition==="inline"?"inline":"attachment";
    return new Response(pdf,{status:200,headers:{...cors,"Content-Type":"application/pdf","Content-Disposition":disposition+'; filename="AfriFlow-profil.pdf"',"Cache-Control":"no-store"}});
  }
  if(action==="mine"){
   const {data, error}=await db.from("afriflow_certificates").select("*").eq("holder_user_id",user.id).order("issued_at",{ascending:false}).limit(20);
   if(error)throw error;
   const result=[];
   for(const row of data||[]){
    const valid=row.status==="active"&&await eligibility(db,row);
    result.push({...publicRow(row,valid),id:row.id,verifyUrl:verifyUrl(row.verification_token)});
   }
   return json({certificates:result});
  }
  if(action==="admin_list"){
   if(!isAdmin)return json({error:"Administration requise"},403);
   const {data,error}=await db.from("afriflow_certificates").select("id,holder_user_id,holder_name,certificate_type,market_name,issued_at,status").order("issued_at",{ascending:false}).limit(250);
   if(error)throw error;
   return json({certificates:data||[]});
  }
  if(action==="issue"){return json({error:"Émission manuelle désactivée : les attestations sont générées automatiquement depuis le profil."},410);}
  if(action==="revoke"){
   if(!isAdmin)return json({error:"Administration requise"},403);
   const id=string(body.certificateId,40),reason=string(body.reason,300);
   if(!uuid(id)||reason.length<5)return json({error:"Certificat et motif de revocation requis"},400);
   const {error}=await db.from("afriflow_certificates").update({status:"revoked",revoked_at:new Date().toISOString(),revoked_by:user.id,revocation_reason:reason}).eq("id",id).eq("status","active");
   if(error)throw error;return json({ok:true});
  }
  if(action==="download"){
   const id=string(body.certificateId,40);if(!uuid(id))return json({error:"Certificat invalide"},400);
   const {data:row,error}=await db.from("afriflow_certificates").select("*").eq("id",id).maybeSingle();
   if(error||!row)return json({error:"Certificat introuvable"},404);
   if(row.holder_user_id!==user.id&&!isAdmin)return json({error:"Acces refuse"},403);
   if(row.status!=="active"||!(await eligibility(db,row)))return json({error:"Ce certificat n'est plus valide. Une reemission est necessaire."},409);
   const pdf=await certificatePdf(row);
   const disposition=body.disposition==="inline"?"inline":"attachment";
   return new Response(pdf,{status:200,headers:{...cors,"Content-Type":"application/pdf","Content-Disposition":disposition+'; filename="AfriFlow-certificat-'+row.id.slice(0,8)+'.pdf"',"Cache-Control":"no-store"}});
  }
  return json({error:"Action inconnue"},400);
 }catch(e){console.error("Certificate service error",e);return json({error:"Service certificats momentanement indisponible"},500);}
});
