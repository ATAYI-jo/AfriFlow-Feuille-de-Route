const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const source=fs.readFileSync(require("node:path").join(__dirname,"../modules/auth/account-management.js"),"utf8");
const gate=source.slice(source.indexOf("// Mandatory reservation only;"));

const flush=()=>new Promise(r=>setImmediate(r));
function fixture(data,{role="reader",mode="shareholder_approved",email="example@gmail.com",reserveResponse,invokeResponse}={}){
 let dialog=null,reserves=[],logouts=0,events={},rpcReads=0,invocations=[];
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
 win.__sb={rpc:async(name,args)=>{if(name==="af_professional_onboarding_status"){rpcReads++;const result=typeof data==="function"?await data():data;return {data:result,error:null}} reserves.push(args);return reserveResponse?await reserveResponse(args):{data:{prefix:args.p_prefix,status:"pending",memberConfirmed:true},error:null}},functions:{invoke:async(name,options)=>{invocations.push({name,options});return invokeResponse?await invokeResponse():{data:{status:"needs_connection"},error:null}}}};
 const doc={createElement(type){return type==="dialog"?create():el()},body:{append(node){node.isConnected=true;}},getElementById(){return statusNode}};
 vm.runInNewContext(gate,{window:win,document:doc});
 return {win,events,dialog:()=>dialog,reserves,invocations,logouts:()=>logouts,rpcReads:()=>rpcReads};
}
const missing={eligible:true,required:true,first:"Élodie",last:"Demo"};
function fill(d){d.parts.prefix.value="elodie.demo";d.parts.job.value="Direction";d.parts.consent.checked=true;}
test("explicit successful confirmed reservation triggers one provider call, with no supplied email or owner",async()=>{
 const x=fixture(missing);await flush();
 assert.equal(x.invocations.length,0);
 const d=x.dialog();fill(d);await d.parts.form.listeners.submit({preventDefault(){}});await flush();
 assert.equal(x.reserves.length,1);assert.equal(x.invocations.length,1);
 assert.equal(JSON.stringify(x.invocations[0]),JSON.stringify({name:"afrimail-provision",options:{body:{}}}));
 assert.equal(x.win.AfriProfessionalIdentity.email(),"");
 assert.match(d.parts.status.textContent,/vérifier et relier/);
 d.parts.actions.last.onclick();await x.win.AfriProfessionalIdentity.requireBeforeEntry();
 x.events["pageshow"]();x.events["afriflow:verified-role"]();await flush();
 assert.equal(x.invocations.length,1);
});
test("legacy unconfirmed selection opens blank form and does not invoke provider",async()=>{
 const x=fixture({...missing,prefix:"ancien.nom",status:"pending",memberConfirmed:false,memberConfirmationRequired:true});
 await flush();assert.equal(x.invocations.length,0);assert.equal(x.dialog().parts.prefix.value,"");
 assert.equal(x.dialog().parts.prefix.placeholder,"prenom.nom");
});
test("reservation response lacking member confirmation must not trigger provider",async()=>{
 const x=fixture(missing,{reserveResponse:async(args)=>({data:{prefix:args.p_prefix,status:"pending",memberConfirmed:false},error:null})});
 await flush();const d=x.dialog();fill(d);await d.parts.form.listeners.submit({preventDefault(){}});await flush();
 assert.equal(x.invocations.length,0);assert.equal(x.win.AfriProfessionalIdentity.email(),"");
});
test("confirmed existing pending with either shareholder or collaborator invokes once",async()=>{
 for(const mode of ["shareholder_approved","collaborator"]){
  const x=fixture({...missing,prefix:"elodie.demo",status:"pending",memberConfirmed:true},{mode});
  await x.win.AfriProfessionalIdentity.requireBeforeEntry();await flush();assert.equal(x.invocations.length,1);assert.equal(x.dialog(),null);
  x.events.pageshow();x.events.online();x.events["afriflow:startup-ready"]();await flush();assert.equal(x.invocations.length,1);
 }
});
test("existing verified mapping, unavailable/mismatched requests, client role and unconfirmed request do not call provider",async()=>{
 for(const data of [{...missing,existingPrefix:"elodie.demo",status:"pending",memberConfirmed:true},{...missing,prefix:"elodie.demo",status:"destination_changed",memberConfirmed:true},{...missing,prefix:"elodie.demo",status:"mailbox_unverified",memberConfirmed:true},{...missing,prefix:"elodie.demo",status:"pending",memberConfirmed:false}]){
  const x=fixture(data);await x.win.AfriProfessionalIdentity.requireBeforeEntry();await flush();assert.equal(x.invocations.length,0);
 }
 const x=fixture({...missing,prefix:"elodie.demo",status:"pending",memberConfirmed:true},{mode:"client"});
 await x.win.AfriProfessionalIdentity.requireBeforeEntry();await flush();assert.equal(x.invocations.length,0);
});
test("failed provider does not block access or fabricate verified identity",async()=>{
 const x=fixture(missing,{invokeResponse:async()=>{throw new Error("network")}});
 await flush();const d=x.dialog();fill(d);await d.parts.form.listeners.submit({preventDefault(){}});await flush();
 assert.equal(x.invocations.length,1);assert.match(d.parts.status.textContent,/attente/);
 d.parts.actions.last.onclick();assert.equal(await x.win.AfriProfessionalIdentity.requireBeforeEntry(),true);
 assert.equal(x.win.AfriProfessionalIdentity.email(),"");assert.equal(x.win.AfriProfessionalIdentity.reservation().status,"pending");
});
test("account change before reservation confirmation completes never creates old mailbox",async()=>{
 let resolve;const x=fixture(missing,{reserveResponse:()=>new Promise(r=>resolve=r)});
 await flush();const d=x.dialog();fill(d);const action=d.parts.form.listeners.submit({preventDefault(){}});
 x.win.loggedUserEmail="";await x.win.AfriProfessionalIdentity.requireBeforeEntry();
 resolve({data:{prefix:"elodie.demo",memberConfirmed:true,status:"pending"},error:null});await action;await flush();
 assert.equal(x.invocations.length,0);assert.equal(x.win.AfriProfessionalIdentity.reservation(),null);
});
test("late provider callback from previous account does not mutate dialog or identity",async()=>{
 let resolve;const x=fixture(missing,{invokeResponse:()=>new Promise(r=>resolve=r)});
 await flush();const d=x.dialog();fill(d);await d.parts.form.listeners.submit({preventDefault(){}});await flush();
 x.win.loggedUserEmail="";await x.win.AfriProfessionalIdentity.requireBeforeEntry();
 resolve({data:{status:"needs_connection"},error:null});await flush();
 assert.equal(x.win.AfriProfessionalIdentity.email(),"");assert.equal(x.win.AfriProfessionalIdentity.reservation(),null);assert.match(d.parts.status.textContent,/attente/);
});
test("same-email Supabase client replacement revalidates using new session object",async()=>{
 const x=fixture({...missing,prefix:"elodie.demo",status:"pending",memberConfirmed:true});await x.win.AfriProfessionalIdentity.requireBeforeEntry();await flush();
 assert.equal(x.invocations.length,1);const original=x.win.__sb;let newCalls=0;
 x.win.__sb={rpc:async(...args)=>original.rpc(...args),functions:{invoke:async()=>{newCalls++;return {data:{status:"pending"},error:null};}}};
 await x.win.AfriProfessionalIdentity.requireBeforeEntry();await flush();
 assert.equal(x.rpcReads(),2);assert.equal(newCalls,1);
});
