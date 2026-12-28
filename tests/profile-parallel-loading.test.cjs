const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const profile=fs.readFileSync(path.join(__dirname,"..","afriflow-profile.js"),"utf8");
const source=profile.slice(profile.indexOf("(function(){")+12,profile.indexOf("function field("))
 + "\n" + profile.slice(profile.indexOf("let cardCheck="),profile.indexOf("function approvedForCard("))
 + "\n" + profile.match(/function renderCardEntry\(\)\{[\s\S]*?\n\}/)[0];
function harness(){
 const a={id:"fake-a",email:"a@example.test"},b={id:"fake-b",email:"b@example.test"};
 let user=a;
 const pending=[],nodes=Object.fromEntries(["sideGreeting","sideAvatar","profileOpen","profileReminder"].map(k=>[k,{querySelector(){return null},dataset:{},classList:{toggle(){}},innerHTML:"",textContent:""}]));
 const client={auth:{getUser:async()=>({data:{user}})},from(table){return{select(fields){return{eq(key,id){assert.equal(key,"user_id");return{maybeSingle(){return new Promise(resolve=>pending.push({table,fields,id,resolve}));}}}}}}}};
 const window={__sb:client,loggedUserEmail:a.email,USER_NAME:"",afriMarketSession:{}};
 const api=vm.runInNewContext("(function(){"+source+"\nreturn {loadHeader,load,resetProfileSession,getCurrent:()=>current};})()",{window,document:{getElementById:id=>nodes[id]},URLSearchParams,Set,Date,removeIdentityCapsule(){},updateIdentityCapsule(){}});
 return {a,b,api,pending,nodes,window,change(next){user=next;window.loggedUserEmail=next.email;api.resetProfileSession(next.email);}};
}
async function settle(){for(let i=0;i<8;i++)await Promise.resolve();}
function finish(h,start,name,photo){
 h.pending[start].resolve({data:{first_name:name}});
 h.pending[start+1].resolve({data:{avatar_kind:"photo",avatar_value:photo}});
}
test("profile and directory queries start concurrently only after auth, with the same verified ID",async()=>{
 const h=harness(),p=h.api.loadHeader();await settle();
 assert.deepEqual(h.pending.map(x=>[x.table,x.id]),[["afriflow_profiles","fake-a"],["afriflow_member_directory","fake-a"]]);
 finish(h,0,"Alpha","data:image/png;base64,AAA=");await p;
 assert.equal(h.nodes.sideGreeting.textContent,"Hey Alpha");
 assert.match(h.nodes.sideAvatar.innerHTML,/AAA=/);
});
test("delayed portrait cannot overwrite another account or the same account after logout and login",async()=>{
 for(const same of [false,true]){
  const h=harness(),old=h.api.loadHeader();
  const rejected=assert.rejects(old,/Session expirée/);
  await settle();
  h.change(same?h.a:h.b);
  const recent=h.api.loadHeader();await settle();
  assert.equal(h.pending.length,4);
  assert.equal(h.pending[2].id,same?h.a.id:h.b.id);
  finish(h,2,"Recent","data:image/png;base64,BBB=");await recent;
  finish(h,0,"Old","data:image/png;base64,AAA=");await rejected;
  assert.equal(h.nodes.sideGreeting.textContent,"Hey Recent");
  assert.match(h.nodes.sideAvatar.innerHTML,/BBB=/);
  assert.doesNotMatch(h.nodes.sideAvatar.innerHTML,/AAA=/);
 }
});
test("directory-only failure leaves previous verified header and form unchanged, with no partial state",async()=>{
 const h=harness(),first=h.api.loadHeader();await settle();
 finish(h,0,"Saved","data:image/png;base64,AAA=");await first;
 const failed=h.api.loadHeader();const reject=assert.rejects(failed,/Photo indisponible/);await settle();
 h.pending[2].resolve({data:{first_name:"Partial"}});
 h.pending[3].resolve({error:new Error("Photo indisponible")});await reject;
 assert.equal(h.nodes.sideGreeting.textContent,"Hey Saved");
 assert.match(h.nodes.sideAvatar.innerHTML,/AAA=/);
 assert.equal(h.api.getCurrent(),null);
});
