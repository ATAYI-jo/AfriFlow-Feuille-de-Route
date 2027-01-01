const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const auth=read("modules/auth/account-management.js");
const core=read("afriflow-core.js");
const profile=read("afriflow-profile.js");
const countries=read("afriflow-countries.js");
const admin=read("market.js");
const signIn=read("supabase/functions/afriflow-member-login/index.ts");
const signProtocol=read("supabase/functions/afriflow-member-login/protocol.mjs");
const cert=read("supabase/functions/afriflow-certificates/index.ts");
test("email login stays on Supabase Auth; identifiers have guarded sign-in",()=>{
 assert.match(auth,/auth.signInWithPassword/);
 assert.match(auth,/functions.invoke\("afriflow-member-login"/);
 assert.match(auth,/auth.setSession/);
 assert.match(signIn,/auth.admin.getUserById/);
 assert.match(signIn,/auth.signInWithPassword/);
 assert.match(signProtocol,/Trop de tentatives/);
 assert.match(signProtocol,/account:/);
 assert.match(signIn,/afrimail_login_owner/);
 assert.doesNotMatch(signIn,/console.log\(.*password/);
 assert.match(core,/identifiant personnel AfriFlow/);
});
test("member profile keeps both immutable references private, outside certificates",()=>{
 const identifiers=profile.slice(profile.indexOf("async function loadIdentifiers()"),profile.indexOf("async function loadCertificatesProfile()"));
 const migration=read("supabase/migrations/20261122200000_member_ids_login_country.sql");
 const live=cert.slice(cert.indexOf("async function liveProfile("),cert.indexOf("async function profilePdf("));
 const pdf=cert.slice(cert.indexOf("async function profilePdf("),cert.indexOf("Deno.serve("));
 const certificatePdf=cert.slice(cert.indexOf("async function certificatePdf("),cert.indexOf("async function liveProfile("));
 const publicRow=cert.slice(cert.indexOf("function publicRow("),cert.indexOf("async function eligibility("));
 assert.match(identifiers,/from\("afriflow_member_ids"\)\.select\("login_id,admin_number"\)\.eq\("user_id",current\.user\.id\)/);
 assert.match(identifiers,/Identifiant de connexion/);
 assert.match(identifiers,/Numéro administratif/);
 assert.match(identifiers,/esc\(id\.login_id/);
 assert.match(identifiers,/esc\(id\.admin_number/);
 assert.match(migration,/login_id text generated always as/);
 assert.match(migration,/admin_number text generated always as/);
 assert.match(migration,/alter table public\.afriflow_member_ids enable row level security/);
 assert.match(migration,/revoke all on public\.afriflow_member_ids from public,anon,authenticated/);
 assert.match(migration,/grant select on public\.afriflow_member_ids to authenticated/);
 assert.match(migration,/create policy af_member_id_own_read on public\.afriflow_member_ids for select to authenticated using \(\(select auth\.uid\(\)\)=user_id\)/);
 assert.match(live,/from\("afriflow_member_ids"\)\.select\("login_id,admin_number"\)\.eq\("user_id",userId\)/);
 assert.match(live,/loginId:ids\.data\?\.login_id/);
 assert.match(live,/adminNumber:ids\.data\?\.admin_number/);
 const authStart=cert.indexOf("await db.auth.getUser(bearer)");
 const summaryStart=cert.indexOf('if(action==="profile_summary")');
 assert.ok(authStart>=0 && summaryStart>authStart,"profile summary must follow authentication");
 assert.match(cert.slice(authStart,summaryStart),/if\(userError\|\|!user\?\.id\|\|!user\.email\|\|!user\.email_confirmed_at\)return json/);
 assert.match(cert.slice(summaryStart),/if\(action==="profile_summary"\)\{\s*const result=await liveProfile\(db,user\.id\);\s*return json\(\{profile:result\}\)/);
 for(const body of [pdf,certificatePdf,publicRow]){
  assert.ok(body.length>100,"expected complete function");
  assert.doesNotMatch(body,/adminNumber|loginId|admin_number|login_id|Identifiant de connexion|Numéro administratif/i);
 }
 assert.match(pdf,/row\("Référence :",ref\)/);
});
test("ISO country selections are separate from market",()=>{
 assert.match(countries,/ISO 3166-1/);
 assert.match(countries,/TG/);
 assert.match(countries,/FR/);
 assert.match(profile,/pf_countryCode/);
 assert.match(profile,/country_code:countryCode/);
 assert.match(admin,/market_name:market,\s*country_code:/);
});

 test("Professional AFW matricule is read for the verified owner only and is not a login credential",()=>{
 const identifiers=profile.slice(profile.indexOf("async function loadIdentifiers()"),profile.indexOf("async function loadCertificatesProfile()"));
 assert.match(identifiers,/from\("afriflow_professional_member_codes"\)\.select\("code"\)\.eq\("user_id",owner\)\.maybeSingle\(\)/);
 assert.match(identifiers,/current\?\.user\?\.id===owner&&sameProfileSession\(session\)&&profileViewRun===run/);
 assert.match(identifiers,/Matricule professionnel/);assert.match(identifiers,/esc\(pro\.data\.code\)/);
 assert.doesNotMatch(auth,/afriflow_professional_member_codes/);
 });

test("AFW matricule displays only valid owned row, preserves old references and drops stale session",async()=>{
 const vm=require("node:vm"),source=profile.slice(profile.indexOf("async function loadIdentifiers()"),profile.indexOf("async function loadCertificatesProfile()"));
 async function scenario(result,switchOwner=false){
  const host={isConnected:true,innerHTML:"",rows:[],append(row){this.rows.push(row.innerHTML)}},queries=[];let resolveCode;
  const user={user:{id:"fixture-1"}},ctx={current:user,profileViewRun:1,profileSession:()=>({owner:"fixture"}),sameProfileSession:()=>true,$:()=>host,esc:s=>String(s),document:{createElement:()=>({})}};
  ctx.window={__sb:{from:table=>({select:fields=>({eq:(key,id)=>{queries.push([table,fields,key,id]);return {single:async()=>({data:{login_id:"LOGIN",admin_number:"ADMIN"}}),maybeSingle:()=>new Promise(resolve=>{resolveCode=resolve;})};}})})}};
  const run=vm.runInNewContext(source+"loadIdentifiers()",ctx);await new Promise(r=>setImmediate(r));
  if(switchOwner)ctx.current={user:{id:"fixture-2"}};resolveCode(result);await run;
  assert.deepEqual(queries.map(x=>x[3]),["fixture-1","fixture-1"]);assert.match(host.innerHTML,/LOGIN/);assert.match(host.innerHTML,/ADMIN/);return host.rows;
 }
 assert.match((await scenario({data:{code:"AFW-26-GM7T-ZT"}}))[0],/AFW-26-GM7T-ZT/);
 assert.deepEqual(await scenario({data:null}),[]);assert.deepEqual(await scenario({data:{code:"<img>"}}),[]);assert.deepEqual(await scenario({data:{code:"AFW-26-GM7T-ZT"}},true),[]);
});

test("Sidebar member reference is distinct from the hidden technical release seed",()=>{
 const html=read("index.html"),source=profile.slice(profile.indexOf("function renderSidebarIdentifier("),profile.indexOf("function removeIdentityCapsule("));
 assert.match(html,/id="afBuildLabel" data-build-seed="[0-9a-f]{8}" hidden/);
 assert.match(html,/Votre identifiant AfriFlow :/);
 assert.match(admin,/const seed=label\?\.dataset\.buildSeed/);
 assert.doesNotMatch(admin,/label\.textContent="AfriFlow · "/);
 assert.match(admin,/af_report_build",\{p_installation:token,p_build:release/);
 const vm=require("node:vm"),label={hidden:true},value={textContent:""},ctx={$:id=>id==="afBuildLabel"?label:value};
 vm.runInNewContext(source+'renderSidebarIdentifier("AFW-26-GM7T-ZT")',ctx);assert.equal(value.textContent,"AFW-26-GM7T-ZT");assert.equal(label.hidden,false);
 vm.runInNewContext(source+'renderSidebarIdentifier("abd6bbea")',ctx);assert.equal(value.textContent,"");assert.equal(label.hidden,true);
});

test("Active member roster uses the filtered security-invoker directory; history remains intact",()=>{
 const migration=read("supabase/migrations/20261229000726_active_internal_member_directory.sql");
 const directory=auth.slice(auth.indexOf("AFRI.listMembers=async"),auth.indexOf("AFRI.listMemberAvatars="));
 const avatars=auth.slice(auth.indexOf("AFRI.listMemberAvatars="),auth.indexOf("AFRI.listRequests="));
 assert.match(directory,/from\("afriflow_active_member_directory"\)/);
 assert.match(avatars,/from\("afriflow_member_directory"\)/);
 assert.match(migration,/security_invoker=true/);assert.match(migration,/p\.access_mode in \('shareholder_approved','collaborator'\)/);
 assert.match(migration,/email_confirmed_at is not null/);assert.match(migration,/banned_until is null/);
 assert.doesNotMatch(migration,/delete from|drop table/i);assert.match(migration,/grant select on public\.afriflow_active_member_directory to authenticated/);
});
