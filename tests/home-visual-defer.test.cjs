const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const core=fs.readFileSync(path.join(__dirname,"..","afriflow-core.js"),"utf8");
const extract=(a,b)=>{const i=core.indexOf(a),j=core.indexOf(b,i);assert.ok(i>=0&&j>i);return core.slice(i,j);};
function harness(){
 const flags={body:new Set(),root:new Set()},home={style:{display:""}},frames=[],calls=[];
 const c={document:{hidden:false,body:{classList:{contains:x=>flags.body.has(x)}},documentElement:{classList:{contains:x=>flags.root.has(x)}}},$:(id)=>id==="view-home"?home:null,
 requestAnimationFrame:fn=>(frames.push(fn),frames.length),drawRoad:()=>calls.push("road"),renderMap:()=>calls.push("map"),tick:()=>calls.push("tick"),
 WORLD:null,VEH:[],loopOn:false,loggedUserEmail:"",USER_ROLE:"reader",afriMarketSession:null};
 c.window=c;vm.createContext(c);vm.runInContext(extract("var homeVisualFrame","function drawRoad(){"),c);
 const flush=()=>{while(frames.length){const f=frames.shift();f();}};
 return {c,flags,home,frames,calls,flush};
}
test("guest, pending role, loading skeleton, hidden workspace and hidden tab never mount home visuals",()=>{
 const h=harness(),{c,flags,home,frames}=h;
 c.scheduleHomeVisuals();assert.equal(frames.length,0);
 c.loggedUserEmail="fixture@example.invalid";c.afriMarketSession={access_mode:"shareholder_pending"};
 c.scheduleHomeVisuals();assert.equal(frames.length,0);
 c.afriMarketSession={access_mode:"shareholder_approved"};
 for(const [set,key] of [[flags.root,"af-role-checking"],[flags.root,"af-startup-pending"],[flags.body,"af-market-mode"]]){
   set.add(key);c.scheduleHomeVisuals();assert.equal(frames.length,0);set.delete(key);
 }
 home.style.display="none";c.scheduleHomeVisuals();assert.equal(frames.length,0);
 home.style.display="";c.document.hidden=true;c.scheduleHomeVisuals();assert.equal(frames.length,0);
});
test("approved home mounts once; leaving before the first frame prevents work, and returning mounts again",()=>{
 const h=harness(),{c,flags,frames,calls,flush}=h;
 c.loggedUserEmail="fixture@example.invalid";c.USER_ROLE="admin";
 c.scheduleHomeVisuals();c.scheduleHomeVisuals();assert.equal(frames.length,1);
 flags.body.add("af-market-mode");flush();assert.deepEqual(calls,[]);
 flags.body.delete("af-market-mode");c.scheduleHomeVisuals();flush();assert.deepEqual(calls,["road","map"]);
 c.scheduleHomeVisuals();flush();assert.deepEqual(calls,["road","map"]);
 flags.body.add("af-market-mode");c.scheduleHomeVisuals();flags.body.delete("af-market-mode");
 c.scheduleHomeVisuals();flush();assert.deepEqual(calls,["road","map","road","map"]);
});
test("returning home uses existing map geometry when clean; no idle route animation without vehicles",()=>{
 const h=harness(),{c,flush,calls}=h;
 c.loggedUserEmail="fixture@example.invalid";c.afriMarketSession={access_mode:"collaborator"};c.WORLD=[];c.homeMapDirty=false;
 c.scheduleHomeVisuals();flush();assert.deepEqual(calls,["road"]);assert.equal(c.loopOn,false);
 c.document.hidden=true;c.scheduleHomeVisuals();c.document.hidden=false;c.VEH=[{}];
 c.scheduleHomeVisuals();flush();assert.deepEqual(calls,["road","road","tick"]);
});
test("expensive road and map operations check the visibility gate before running",()=>{
 assert.match(core,/function drawRoad\(\)\{\s*if\(!homeVisualActive\(\)\)return/);
 assert.match(core,/function updateCarPosition\(\)\{\s*if\(!homeVisualActive\(\)\)return/);
 assert.match(core,/function loadWorld\(\)\{\s*if\(!homeVisualActive\(\)\s*\|\| WORLD \|\| loadingWorld\) return/);
 assert.match(core,/function renderMap\(\)\{\s*if\(!homeVisualActive\(\)\)\{homeMapDirty=true;return;/);
 assert.match(core,/pendingWorldTopology=res\[2\];\s*if\(homeVisualActive\(\)\)renderMap/);
 assert.match(core,/function tick\(t\)\{\s*if\(!homeVisualActive\(\)\|\|!VEH.length\)/);
 assert.doesNotMatch(core,/restoreTheme\(\);\s*buildMts\(\);\s*renderMap\(\);/);
});
