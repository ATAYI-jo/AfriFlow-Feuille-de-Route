const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const read=f=>fs.readFileSync(path.join(__dirname,"..",f),"utf8");
const profile=read("afriflow-profile.js");
const source=profile.slice(profile.indexOf("(function(){")+12,profile.indexOf("function field("))
 + "\n" + profile.slice(profile.indexOf("let cardCheck="),profile.indexOf("function approvedForCard("))
 + "\n" + profile.match(/function renderCardEntry\(\)\{[\s\S]*?\n\}/)[0];
function harness({delayAuth=false}={}){
 const account={id:"fake-user",email:"member@example.test",created_at:"2026-01-01"};
 const p={first_name:"Jo",last_name:"Test",email:account.email,phone:"private-phone",address:"private-address",birth_date:"2000-01-01",country:"Togo",country_code:"TG",city:"Lomé",job_title:"Test",department:"Test",organization:"AfriFlow",languages:"FR",emergency_name:"private-name",emergency_phone:"private-num",profile_completed_at:null,profile_due_at:"2027-01-01",user_id:account.id,created_at:"2026-01-01",updated_at:"2026-01-01"};
 const d={avatar_kind:"photo",avatar_value:"data:image/png;base64,AAA=",job_title:"Test",department:"Test",organization:"AfriFlow",country:"Togo",country_code:"TG",city:"Lomé",bio:"Test",user_id:account.id,email:account.email,first_name:"Jo",last_name:"Test",display_name:"Jo Test",created_at:"2026-01-01",updated_at:"2026-01-01"};
 const records={afriflow_profiles:p,afriflow_member_directory:d},calls=[];
 const nodes=Object.fromEntries(["sideGreeting","sideAvatar","profileOpen","profileReminder"].map(k=>[k,{querySelector(){return null},dataset:{},classList:{toggle(){}},innerHTML:"",textContent:""}]));
 let resume;
 const sb={auth:{getUser:()=>delayAuth?new Promise(r=>resume=r):Promise.resolve({data:{user:account}})},
   from(table){return{select(fields){calls.push({table,fields});return{eq(key,value){assert.equal(key,"user_id");assert.equal(value,account.id);return{maybeSingle:async()=>({data:fields==="*"?records[table]:Object.fromEntries(fields.split(",").map(f=>[f,records[table][f]]))})}}}}}}};
 const window={__sb:sb,loggedUserEmail:account.email,USER_NAME:"Joel",afriMarketSession:{requested_role:"shareholder"}};
 const context={window,document:{getElementById:id=>nodes[id]},URLSearchParams,Set,Date,removeIdentityCapsule(){},updateIdentityCapsule(){}};
 const api=vm.runInNewContext("(function(){"+source+"\nreturn {load,loadHeader,resetProfileSession,getCurrent:()=>current,getChosen:()=>chosen,setChosen:v=>chosen=v};})()",context);
 return {api,window,nodes,calls,p,d,account,resume:()=>resume({data:{user:account}})};
}
test("login header requests five columns and cannot populate private form state",async()=>{
 const h=harness();
 await h.api.loadHeader();
 assert.deepEqual(h.calls,[
  {table:"afriflow_profiles",fields:"first_name,profile_completed_at,profile_due_at"},
  {table:"afriflow_member_directory",fields:"avatar_kind,avatar_value"}
 ]);
 assert.equal(h.api.getCurrent(),null);
 assert.equal(h.nodes.sideGreeting.textContent,"Hey Jo");
 assert.match(h.nodes.sideAvatar.innerHTML,/data:image\/png;base64,AAA=/);
 assert.equal(h.nodes.sideAvatar.dataset.profileOwner,h.account.email);
 assert.equal(h.nodes.profileReminder.hidden,true);assert.equal(h.nodes.profileReminder.innerHTML,"");
});
test("explicit profile opening retains every field actually used by the form and holder card",async()=>{
 const h=harness();await h.api.loadHeader();await h.api.load();
 const current=h.api.getCurrent();
 const profileFields=Object.keys(h.p).filter(k=>!["user_id","created_at","updated_at"].includes(k));
 const directoryFields=["avatar_kind","avatar_value","job_title","department","organization","country","country_code","city","bio"];
 for(const k of profileFields)assert.equal(current.profile[k],h.p[k]);
 for(const k of directoryFields)assert.equal(current.directory[k],h.d[k]);
 assert.equal(current.user.id,h.account.id);
 assert.equal(h.calls[2].fields.split(",").length,17);
 assert.equal(h.calls[3].fields.split(",").length,9);
 assert.equal(h.api.getChosen().value,h.d.avatar_value);
 const edited={kind:"dicebear",value:"draft"};h.api.setChosen(edited);
 await h.api.loadHeader();
 assert.equal(h.api.getCurrent(),current);assert.equal(h.api.getChosen(),edited);
});
test("concurrent header requests are coalesced and stale session results discarded",async()=>{
 const h=harness({delayAuth:true});
 const a=h.api.loadHeader(),b=h.api.loadHeader();assert.equal(a,b);
 h.window.loggedUserEmail="other@example.test";h.api.resetProfileSession("other@example.test");
 h.resume();await assert.rejects(a,/Session introuvable/);
 assert.equal(h.calls.length,0);assert.equal(h.nodes.sideGreeting.textContent,"");
 assert.equal(h.api.getCurrent(),null);
});
test("startup and periodic paths use the lightweight loader; opening stays full",()=>{
 assert.match(profile,/window\.onRole=function\(\).*loadHeader\(\)/);
 assert.match(profile,/setInterval\(function\(\)\{if\(window\.loggedUserEmail&&headerOwner!==profileEmail\(\)\)loadHeader\(\)/);
 assert.match(profile,/async function open\(\).*await openProfileContent\(\)/);
 assert.match(profile,/try\{await load\(run\);if\(live\(\)\)profilePage\(\)/);
 assert.doesNotMatch(profile,/\.select\("\*"\)/);
});

test("retired reminder stays hidden for incomplete profiles, editing remains available",async()=>{const h=harness();h.p.profile_due_at=new Date(Date.now()+15*86400000).toISOString();await h.api.loadHeader();assert.equal(h.nodes.profileReminder.hidden,true);await h.api.load();assert.equal(h.api.getCurrent().profile.profile_completed_at,null);assert.doesNotMatch(read("modules/roadmap/timeline.js"),/Profil à compléter/);});
