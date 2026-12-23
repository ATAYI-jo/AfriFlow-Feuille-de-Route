const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const auth=read("modules/auth/account-management.js");
const core=read("afriflow-core.js");
const profile=read("afriflow-profile.js");
const countries=read("afriflow-countries.js");
const admin=read("market.js");
const signIn=read("supabase/functions/afriflow-member-login/index.ts");
const cert=read("supabase/functions/afriflow-certificates/index.ts");
test("email login stays on Supabase Auth; identifiers have guarded sign-in",()=>{
 assert.match(auth,/auth.signInWithPassword/);
 assert.match(auth,/functions.invoke\("afriflow-member-login"/);
 assert.match(auth,/auth.setSession/);
 assert.match(signIn,/auth.admin.getUserById/);
 assert.match(signIn,/auth.signInWithPassword/);
 assert.match(signIn,/Trop de tentatives/);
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
