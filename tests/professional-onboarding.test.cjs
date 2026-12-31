const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const source=fs.readFileSync("modules/auth/account-management.js","utf8");
const gate=source.slice(source.indexOf("// Mandatory reservation only;"));
const migration=fs.readFileSync("supabase/migrations/20261231145000_professional_identity_onboarding.sql","utf8");
const flush=()=>new Promise(r=>setImmediate(r));
function fixture(data,{role="reader",mode="shareholder_approved",email="example@gmail.com"}={}){
 let dialog=null,reserves=[],logouts=0,events={},rpcReads=0;
 function el(){return {textContent:"",value:"",disabled:false,checked:false,listeners:{},setAttribute(){},append(){},addEventListener(k,v){this.listeners[k]=v},focus(){},remove(){},querySelectorAll(){return []}}}
 function create(){
   const d=el(),form=el(),prefix=el(),job=el(),consent=el(),personal=el(),phone=el(),phoneCountry=el(),preview=el(),status=el(),submit=el(),signout=el(),retry=el(),actions=el();
   form.elements={prefix,job,consent,personal,phone,phoneCountry};form.querySelector=q=>q==="[type=submit]"?submit:actions;form.querySelectorAll=()=>[prefix,job,consent,submit,signout];
   actions.append=function(b){this.last=b;};
   d.querySelector=q=>({"form":form,"[data-preview]":preview,"[data-status]":status,"[data-signout]":signout,"[data-retry]":retry}[q]);
   d.isConnected=false;d.showModal=()=>{if(!d.isConnected)throw Error("InvalidStateError: dialog must be connected");dialog=d;};d.close=()=>{dialog=null;};d.remove=()=>{d.isConnected=false;};d.parts={form,prefix,job,consent,personal,phone,phoneCountry,preview,status,submit,signout,retry,actions};
   return d;
 }
 const statusNode={textContent:email,childNodes:[{nodeType:3,textContent:email}]};
 const win={loggedUserEmail:email,USER_ROLE:role,afriMarketSession:{access_mode:mode},logout(){logouts++;win.loggedUserEmail="";events["afriflow:verified-role"]()},addEventListener(k,v){events[k]=v}};
 win.__sb={rpc:async(name,args)=>{if(name==="af_professional_onboarding_status"){rpcReads++;const result=typeof data==="function"?await data():data;return {data:result,error:null}} reserves.push(args);return {data:{prefix:args.p_prefix,status:"pending",memberConfirmed:true},error:null}}};
 const doc={createElement(type){return type==="dialog"?create():el()},body:{append(node){node.isConnected=true;}},getElementById(){return statusNode}};
 vm.runInNewContext(gate,{window:win,document:doc});
 return {win,events,dialog:()=>dialog,reserves,logouts:()=>logouts,rpcReads:()=>rpcReads};
}
const missing={eligible:true,required:true,first:"Élodie",last:"Demo"};
test("approved existing/new member sees compulsory reservation, then continues with pending request",async()=>{
 const x=fixture(missing);await flush();
 const d=x.dialog();assert(d);assert.equal(d.parts.prefix.value,"");assert.equal(d.parts.prefix.placeholder,"elodie.demo");d.parts.prefix.value="elodie.demo";
 let prevented=false;d.listeners.cancel({preventDefault(){prevented=true}});assert(prevented);
 d.parts.job.value="Comptabilité";d.parts.consent.checked=true;
 await d.parts.form.listeners.submit({preventDefault(){}});
 assert.equal(x.reserves.length,1);assert.equal(x.reserves[0].p_prefix,"elodie.demo");assert.equal(x.reserves[0].p_phone,null);assert.equal(d.parts.personal.value,"example@gmail.com");
 assert.match(d.parts.status.textContent,/attente/);assert.equal(x.win.AfriProfessionalIdentity.email(),"");assert.equal(x.win.AfriProfessionalIdentity.reservation().address,"elodie.demo@afriflow.cc.cd");
 assert.equal(d.parts.actions.last.textContent,"Accéder à AfriFlow");d.parts.actions.last.onclick();assert.equal(x.dialog(),null);
});
test("mapped member sees real institutional identity but no modal",async()=>{
 const x=fixture({...missing,existingPrefix:"elodie.demo"});await flush();assert.equal(x.dialog(),null);assert.equal(x.win.AfriProfessionalIdentity.email(),"elodie.demo@afriflow.cc.cd");
});
test("pending request, inactive setting and customer are not blocked",async()=>{
 for(const data of [{...missing,prefix:"elodie.demo",status:"pending"},{...missing,required:false}]){
   const x=fixture(data);await flush();assert.equal(x.dialog(),null);
 }
 const x=fixture(missing,{mode:"client"});await flush();assert.equal(x.rpcReads(),0);assert.equal(x.dialog(),null);
});
test("collaborator gets gate; administrator retains emergency access and logout",async()=>{
 const m=fixture(missing,{mode:"collaborator"});await flush();assert(m.dialog());
 m.dialog().parts.signout.onclick();assert.equal(m.logouts(),1);assert.equal(m.dialog(),null);
 const a=fixture(missing,{role:"admin"});await flush();assert.match(a.dialog().parts.actions.last.textContent,/administrateur/);a.dialog().parts.actions.last.onclick();assert.equal(a.dialog(),null);
});
test("slow RPC from a previous user never opens stale onboarding or displays old address",async()=>{
 let resolve;const x=fixture(()=>new Promise(r=>resolve=r));
 x.win.loggedUserEmail="";x.events["afriflow:verified-role"]();resolve({...missing,existingPrefix:"elodie.demo"});await flush();
 assert.equal(x.dialog(),null);assert.equal(x.win.AfriProfessionalIdentity.email(),"");
});
test("server migration preserves auth and routes, limits verified public identities to active members and does not flip launch flag",()=>{
 assert.match(migration,/m\.access_mode in \('shareholder_approved','collaborator'\)/);
 assert.match(migration,/active_directory_member\(\(select auth\.uid\(\)\)\)/);
 assert.match(migration,/a\.enabled/);assert.match(migration,/a\.open_id is not null/);
 assert.doesNotMatch(migration,/update\s+auth\.users|update\s+public\.af_professional_onboarding_settings|drop\s+table/i);
});

test("private international phone and country saved; mismatched prefix rejected",async()=>{const x=fixture(missing);await flush();const d=x.dialog();d.parts.prefix.value="elodie.demo";d.parts.job.value="Direction";d.parts.consent.checked=true;d.parts.phoneCountry.value="TG";d.parts.phone.value="+33 612345678";await d.parts.form.listeners.submit({preventDefault(){}});assert.equal(x.reserves.length,0);d.parts.phone.value="+228 90 12 34 56";await d.parts.form.listeners.submit({preventDefault(){}});assert.equal(x.reserves[0].p_phone,"+22890123456");assert.equal(x.reserves[0].p_country,"TG");assert(!("p_email" in x.reserves[0]));});
test("private contacts require own authenticated reservation and do not enable notifications",()=>{const sql=fs.readFileSync("supabase/migrations/20261231172500_professional_contact_details.sql","utf8");assert.match(sql,/auth\.uid\(\)/);assert.match(sql,/enable row level security/);assert.match(sql,/revoke all on public\.af_professional_contact_details from public,anon,authenticated/);assert.match(sql,/sms_opt_in boolean not null default false/);assert.match(sql,/whatsapp_opt_in boolean not null default false/);});

test("country list has all geographic calling regions and normalizes national numbers",async()=>{const map=JSON.parse(source.match(/const dialHints=(\{[^;]+\});/)[1]);assert.equal(Object.keys(map).length,245);assert.equal(map.FR,"33");assert.equal(map.TG,"228");assert.equal(map.US,"1");assert.equal(map.CA,"1");assert.equal(map.IT,"39");
 for(const [country,phone,expected] of [["FR","06 12 34 56 78","+33612345678"],["TG","90 12 34 56","+22890123456"],["IT","02 12345678","+390212345678"],["US","1 202 555 0123","+12025550123"],["DE","015123456789","+4915123456789"]]){
  const x=fixture(missing);await flush();const d=x.dialog();d.parts.prefix.value="elodie.demo";d.parts.job.value="Direction";d.parts.consent.checked=true;d.parts.phoneCountry.value=country;d.parts.phone.value=phone;await d.parts.form.listeners.submit({preventDefault(){}});assert.equal(x.reserves[0]?.p_phone,expected,country);
 }
});

// The entry barrier is shared with the verified-role/startup events and does not resolve early.
test("workspace entry stays pending until the server confirms the reservation",async()=>{
 let resolve;const x=fixture(()=>new Promise(r=>resolve=r));let opened=false;
 const waiting=x.win.AfriProfessionalIdentity.requireBeforeEntry().then(ok=>{opened=ok;return ok});await flush();assert.equal(opened,false);assert.equal(x.rpcReads(),1);
 resolve(missing);await flush();assert.equal(opened,false);const d=x.dialog();d.parts.prefix.value="elodie.demo";d.parts.job.value="Direction";d.parts.consent.checked=true;
 await d.parts.form.listeners.submit({preventDefault(){}});assert.equal(opened,false);d.parts.actions.last.onclick();assert.equal(await waiting,true);assert.equal(opened,true);
});
test("unavailable status blocks workspace, retries, and does not carry an old account through logout",async()=>{
 let attempts=0;const x=fixture(()=>{if(++attempts===1)throw Error('network');return missing});let opened=false;
 const waiting=x.win.AfriProfessionalIdentity.requireBeforeEntry().then(ok=>{opened=ok;return ok});await flush();assert.equal(opened,false);assert(x.dialog());
 x.dialog().parts.retry.onclick();await flush();assert.equal(x.rpcReads(),2);assert.equal(opened,false);assert.equal(x.dialog().parts.prefix.value,'');assert.equal(x.dialog().parts.prefix.placeholder,'elodie.demo');
 x.dialog().parts.signout.onclick();assert.equal(await waiting,false);assert.equal(x.dialog(),null);
});
test("confirmed pending and verified addresses enter; clients preserve marketplace access",async()=>{
 for(const data of [{...missing,prefix:'elodie.demo',status:'pending'},{...missing,existingPrefix:'elodie.demo'}]){const x=fixture(data);assert.equal(await x.win.AfriProfessionalIdentity.requireBeforeEntry(),true);assert.equal(x.dialog(),null);}
 const client=fixture(missing,{mode:'client'});assert.equal(await client.win.AfriProfessionalIdentity.requireBeforeEntry(),true);assert.equal(client.rpcReads(),0);
 const core=fs.readFileSync('afriflow-core.js','utf8');const enter=core.slice(core.indexOf('function enterApp('),core.indexOf('function logout('));
 assert.ok(enter.indexOf('await window.AfriProfessionalIdentity.requireBeforeEntry()')<enter.indexOf('renderRoadmap()'));assert.match(enter,/if\(!professionalReady\|\|loggedUserEmail!==email\)return false/);
});

test("reservation is distinct from verified mailbox and scoped to current account",async()=>{
 const x=fixture({...missing,prefix:"elodie.demo",status:"pending"});assert.equal(await x.win.AfriProfessionalIdentity.requireBeforeEntry(),true);
 assert.equal(x.win.AfriProfessionalIdentity.email(),"");assert.equal(x.win.AfriProfessionalIdentity.reservation().address,"elodie.demo@afriflow.cc.cd");assert.equal(x.win.AfriProfessionalIdentity.reservation().status,"pending");
 x.win.loggedUserEmail="other@example.test";assert.equal(x.win.AfriProfessionalIdentity.reservation(),null);
 x.win.loggedUserEmail="";await x.win.AfriProfessionalIdentity.requireBeforeEntry();assert.equal(x.win.AfriProfessionalIdentity.reservation(),null);
 const y=fixture({...missing,prefix:"elodie.demo",status:"mailbox_unverified"});await y.win.AfriProfessionalIdentity.requireBeforeEntry();assert.equal(y.win.AfriProfessionalIdentity.reservation().status,"mailbox_unverified");
});

test("a legacy unconfirmed choice must be typed and confirmed before access",async()=>{
 const x=fixture({...missing,prefix:"ancien.nom",status:"pending",memberConfirmationRequired:true});let entered=false;
 const waiting=x.win.AfriProfessionalIdentity.requireBeforeEntry().then(ok=>{entered=ok;return ok});await flush();
 const d=x.dialog();assert(d);assert.equal(d.parts.prefix.value,"");assert.equal(d.parts.prefix.placeholder,"ancien.nom");assert.equal(entered,false);
 d.parts.job.value="Direction";d.parts.consent.checked=true;await d.parts.form.listeners.submit({preventDefault(){}});assert.equal(x.reserves.length,0);
 d.parts.prefix.value="nouveau.nom";await d.parts.form.listeners.submit({preventDefault(){}});assert.equal(x.reserves[0].p_prefix,"nouveau.nom");assert.equal(entered,false);
 d.parts.actions.last.onclick();assert.equal(await waiting,true);
});
