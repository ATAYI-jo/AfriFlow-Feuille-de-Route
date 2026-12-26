const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'..','market.js'),'utf8').split('/* Actualisation mobile :')[1];
assert.ok(source);
// Run the gesture handler independently of the installation reporting module.
const end=source.indexOf('\n})();');
assert.ok(end>0,'mobile refresh module must be complete');
const code='/* Actualisation mobile :'+source.slice(0,end+6);

function fixture(options={}){
 const listeners=new Map(),windowListeners=new Map(),timers=new Map();
 let id=0,reloads=0,indicator=null,block=false;
 class El {
  constructor(name){this.name=name;this.isConnected=true;this.scrollTop=0;this.scrollHeight=this.clientHeight=100;this.scrollWidth=this.clientWidth=100;this.dataset={};this.style={setProperty(){}};this.classList={contains:()=>false,toggle(){}};this.parts=[];this.textContent='';this.lang='fr';}
  getClientRects(){return this.isConnected?[{}]:[]}
  contains(n){return n===this||n?.parentElement===this}
  closest(s){return s.includes('#market-view')?root:(options.interactive?this:null)}
  matches(s){return this===root&&options.home?s==='#view-home':this===root&&options.admin?s.includes('afm-sourcing')&&!s.includes('afm-public-shell'):this===active&&options.input}
  querySelectorAll(){return this===root&&options.cart?[{textContent:'2'}]:[]}
  querySelector(){return this.parts[1]}
  setAttribute(){}
  append(...e){this.parts.push(...e);if(this===body){indicator=e[0];indicator.parentElement=body}}
  remove(){this.isConnected=false;if(this===indicator)indicator=null}
 }
 const body=new El('body'),root=new El('root'),target=new El('target'),active=new El('active');
 target.parentElement=root;root.parentElement=body;active.parentElement=options.input?root:body;
 root.scrollTop=options.scroll||0;
 const media={matches:options.mobile!==false,addEventListener(){}};
 const doc={body,activeElement:active,scrollingElement:{scrollTop:options.docScroll||0},documentElement:{classList:{contains:()=>false},getAttribute:()=>null},querySelectorAll:()=>block?[root]:[],createElement:n=>new El(n),addEventListener:(n,fn)=>listeners.set(n,fn),removeEventListener:(n,fn)=>{if(listeners.get(n)===fn)listeners.delete(n);}};
 const win={loggedUserEmail:options.home&&!options.guest?'test@example.invalid':'',AfriNav:{current:()=>options.route||'home'},matchMedia:()=>media,location:{reload:()=>reloads++},visualViewport:{scale:options.zoom||1},scrollY:options.docScroll||0,addEventListener:(n,fn)=>windowListeners.set(n,fn)};
 vm.runInNewContext(code,{document:doc,window:win,Element:El,getComputedStyle:()=>({visibility:'visible',overflowX:'visible',overflowY:'visible'}),setTimeout:fn=>{timers.set(++id,fn);return id},clearTimeout:i=>timers.delete(i)});
 function e(type,x,y,extra={}){
  const t={identifier:1,clientX:x,clientY:y};
  const event={target,touches:type==='touchend'?[]:[t],changedTouches:[t],cancelable:true,preventDefault(){this.prevented=true},...extra};
  listeners.get(type)?.(event);return event;
 }
 const settle=()=>{for(const [k,fn] of [...timers]){timers.delete(k);fn()}};
 return {start:(x=20,y=20)=>e('touchstart',x,y),move:(x,y,extra)=>e('touchmove',x,y,extra),end:(x,y)=>e('touchend',x,y),cancel:()=>e('touchcancel',0,0),nav:()=>windowListeners.get('afriflow:navigate')(),settle,root,get indicator(){return indicator},get reloads(){return reloads},block:()=>{block=true}};
}
test('Pull to refresh only reloads once after a long downward drag and release',()=>{
 const f=fixture();f.start();assert.equal(f.move(20,50).prevented,true);assert.equal(f.indicator.dataset.stage,'pull');
 f.move(20,120);assert.equal(f.indicator.dataset.stage,'ready');assert.equal(f.reloads,0);
 f.end(20,120);assert.equal(f.indicator.dataset.stage,'refresh');f.settle();assert.equal(f.reloads,1);
 f.settle();assert.equal(f.reloads,1);
});
test('Short, lateral, upward, reversed, cancelled and multi-touch gestures do not reload',()=>{
 for(const run of [f=>{f.move(20,65);f.end(20,65)},f=>{f.move(130,30);f.end(130,30)},f=>{f.move(20,0);f.end(20,0)},f=>{f.move(20,120);f.move(20,55);f.end(20,55)},f=>{f.move(20,120);f.cancel()},f=>{f.move(20,120,{touches:[{},{}]});f.end(20,120)}]){
  const f=fixture();f.start();run(f);f.settle();assert.equal(f.reloads,0);assert.equal(f.indicator,null);
 }
});
test('Desktop, nested content, scrolled pages, zoom, input, and demo basket cannot reload',()=>{
 for(const options of [{mobile:false},{interactive:true},{scroll:10},{docScroll:10},{zoom:1.2},{input:true},{admin:true,cart:true}]){
  const f=fixture(options);f.start();f.move(20,120);f.end(20,120);f.settle();assert.equal(f.reloads,0,JSON.stringify(options));assert.equal(f.indicator,null);
 }
});
test('Opened dialogs and route changes cancel pending refresh; detached root is not reloaded',()=>{
 for(const stop of [f=>f.block(),f=>f.nav(),f=>{f.root.isConnected=false}]){
  const f=fixture();f.start();f.move(20,120);f.end(20,120);stop(f);f.settle();assert.equal(f.reloads,0);
 }
});
test('The fixed administrator catalogue can refresh at its own top even if the workspace underneath is scrolled',()=>{
 const f=fixture({admin:true,docScroll:40});f.start();f.move(20,120);f.end(20,120);f.settle();assert.equal(f.reloads,1);
});

test("Verified home refreshes at the top; guest or different internal routes cannot refresh",()=>{
 for(const route of ["home","market"]){const f=fixture({home:true,route});f.start();f.move(20,120);f.end(20,120);f.settle();assert.equal(f.reloads,1);}
 for(const options of [{home:true,guest:true},{home:true,route:"documents"},{home:true,docScroll:25}]){
  const q=fixture(options);q.start();q.move(20,120);q.end(20,120);q.settle();assert.equal(q.reloads,0);
 }
});
