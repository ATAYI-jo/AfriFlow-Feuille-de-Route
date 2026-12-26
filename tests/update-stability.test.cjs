/* Automatic release checks without network, browser or credentials. */
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto');
const source=fs.readFileSync(path.join(__dirname,'..','updates.js'),'utf8');
const ATTEMPT='afriflow_web_update_attempt_v1';
function harness(options={}){
 let now=100000,version='initial',unavailable=false,reloads=0,fetches=0,hold=null;
 const intervals=[],events=[],nodes=new Map(),storage=options.storage||new Map();
 const market={ready:true,filtered:false,tab:'home'};
 let route='market',auth='guest';
 function target(){
  const listeners=new Map();
  return {addEventListener(type,fn){listeners.set(type,[...(listeners.get(type)||[]),fn]);},
   dispatchEvent(event){for(const f of listeners.get(event.type)||[])f(event);}};
 }
 function node(id){
  const n={id,hidden:false,tagName:'DIV',classList:{contains(){return false;}},
   getClientRects(){return this.hidden?[]:[{}];}};
  nodes.set(id,n);return n;
 }
 const body=node('body'),classes=new Set(['af-market-mode']),htmlClasses=new Set();
 body.classList={contains:k=>classes.has(k)};
 const document=Object.assign(target(),{
  querySelector(selector){return this.querySelectorAll(selector)[0]||null;},
  readyState:'complete',hidden:false,activeElement:null,body,
  documentElement:{classList:{contains:k=>htmlClasses.has(k)}},
  getElementById:id=>nodes.get(id)||null,
  querySelectorAll(selector){return [...nodes.values()].filter(n=>!['body','market-view','view-home','viewHost'].includes(n.id)&&selector.includes('#'+n.id));}
 });
 node('market-view');node('view-home').hidden=true;node('viewHost').hidden=true;
 const window=Object.assign(target(),{document,AfriStartup:{state:()=>auth},AfriNav:{current:()=>route},AfriMarket:{viewportContext:()=>market},loggedUserEmail:''});
 window.addEventListener('afriflow-update-ready',e=>events.push(e));
 const navigator={onLine:true},location={href:'https://afriflow.pages.dev/',origin:'https://afriflow.pages.dev',search:'',hash:'',reload(){reloads++;}};
 const context={
  window,document,navigator,location,URL,AbortController,setTimeout,clearTimeout,TextEncoder,Uint8Array,Date:class extends Date{static now(){return now;}},
  CustomEvent:class{constructor(type,init={}){this.type=type;this.detail=init.detail;}},
  sessionStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>{if(options.denyStorage)throw Error('denied');storage.set(k,v);}},
  getComputedStyle:n=>({visibility:n.hidden?'hidden':'visible'}),
  crypto:{subtle:{async digest(_,bytes){return createHash('sha256').update(bytes).digest();}}},
  async fetch(url,opts){
   fetches++;if(hold)await hold;
   const page=url===location.href,changed=url.endsWith('afriflow-alerts.js');
   const type=page?'text/html':url.endsWith('.css')?'text/css':'application/javascript';
   const etag=changed?version:'stable:'+url;
   if(unavailable)return {ok:false,status:503};
   if(opts.headers?.['If-None-Match']===etag)return {ok:false,status:304};
   return {ok:true,status:200,headers:new Map([['content-type',type],['etag',etag]]),
    async text(){return page?'<main id="market-view"></main><div id="view-home"></div>':etag;}};
  },
  setInterval(fn,delay){intervals.push({fn,delay});},console
 };
 vm.runInNewContext(source,context,{filename:'updates.js'});
 async function settle(){for(let i=0;i<60;i++)await Promise.resolve();}
 return {document,window,navigator,location,market,events,storage,settle,
  get reloads(){return reloads;},get fetches(){return fetches;},
  setVersion:v=>{version=v;},setUnavailable:v=>{unavailable=v;},
  block(id,open=true){(nodes.get(id)||node(id)).hidden=!open;},
  setRoute(id){route=id;auth='authenticated';window.loggedUserEmail='fixture@example.invalid';classes.delete('af-market-mode');nodes.get('market-view').hidden=true;nodes.get('view-home').hidden=id!=='home';nodes.get('viewHost').hidden=id==='home';},
  setStartup(pending){pending?htmlClasses.add('af-startup-pending'):htmlClasses.delete('af-startup-pending');},
  interact(ev='scroll'){window.dispatchEvent({type:ev});},
  freezeFetch(){let release;hold=new Promise(r=>release=r);return ()=>{hold=null;release();};},
  async advance(ms,network=true){now+=ms;for(const t of intervals){if(network||t.delay===5000)t.fn();}await settle();},
  async foreground(){document.hidden=false;window.dispatchEvent({type:'focus'});document.dispatchEvent({type:'visibilitychange'});await settle();}
 };
}
async function detect(app){await app.settle();app.setVersion('deployment-2');await app.advance(120000);}
test('Initial page establishes its own baseline without repeated reload or a stale notification',async()=>{
 const app=harness({storage:new Map([['afriflow_site_fingerprint_v2','yesterday']])});await app.settle();
 await app.advance(120000);await app.foreground();await app.advance(240000);
 assert.equal(app.reloads,0);assert.equal(app.events.length,0);
 assert.equal(app.document.getElementById('afUpdateNotice'),null);
});
test('Stable deployment automatically reloads once after a second independent check and safe inactivity',async()=>{
 const app=harness();await detect(app);assert.equal(app.reloads,0);assert.equal(app.events.length,1);
 let before=app.fetches;await app.advance(5000,false);assert.equal(app.reloads,1);assert.equal(app.fetches-before,14);
 assert.ok(app.storage.has(ATTEMPT));await app.advance(120000);await app.foreground();
 assert.equal(app.reloads,1);assert.equal(app.document.getElementById('afUpdateNotice'),null);
});
test('Recent touch, typing and scrolling postpone automatic update until fifteen seconds of calm',async()=>{
 const app=harness();await detect(app);app.interact('pointerdown');await app.advance(60000,false);assert.equal(app.reloads,0);
 app.interact('pointerup');await app.advance(10000,false);app.interact('scroll');await app.advance(10000,false);assert.equal(app.reloads,0);
 await app.advance(5000,false);assert.equal(app.reloads,1);
});
test('Word, Excel, meetings, chat, modal checkout and focused controls defer without requiring a click',async()=>{
 const app=harness();await detect(app);
 for(const id of ['dwApp','afExcel','afVisio','aiBox','msgBox','afModal','afRoleChooser','profilePanel']){
  app.block(id);await app.advance(60000,false);assert.equal(app.reloads,0,id);app.block(id,false);
 }
 app.document.activeElement={tagName:'INPUT'};await app.advance(60000,false);assert.equal(app.reloads,0);
 app.document.activeElement=null;await app.advance(5000,false);assert.equal(app.reloads,1);
});
test('Administrative document routes, filtered catalogue, cart and unverified startup are protected',async()=>{
 const app=harness();await detect(app);app.market.tab='cart';await app.advance(60000,false);assert.equal(app.reloads,0);
 app.market.tab='home';app.market.filtered=true;await app.advance(60000,false);assert.equal(app.reloads,0);
 app.market.filtered=false;app.setRoute('treasury');await app.advance(60000,false);assert.equal(app.reloads,0);
 app.setRoute('documents');await app.advance(60000,false);assert.equal(app.reloads,0);
 app.setRoute('home');app.setStartup(true);await app.advance(60000,false);assert.equal(app.reloads,0);
 app.setStartup(false);await app.advance(5000,false);assert.equal(app.reloads,1);
});
test('Background, offline and OAuth never reload; foreground activity resets idle',async()=>{
 const app=harness();await detect(app);app.document.hidden=true;await app.advance(60000);assert.equal(app.reloads,0);
 await app.foreground();await app.advance(10000,false);assert.equal(app.reloads,0);
 app.navigator.onLine=false;await app.advance(60000,false);assert.equal(app.reloads,0);
 app.navigator.onLine=true;app.location.search='?code=oauth-return';await app.advance(60000,false);assert.equal(app.reloads,0);
 app.location.search='';await app.advance(5000,false);assert.equal(app.reloads,1);
});
test('Unavailable or rolled back deployment never reloads',async()=>{
 const app=harness();await app.settle();app.setVersion('deployment-2');app.setUnavailable(true);
 await app.advance(120000);assert.equal(app.reloads,0);assert.equal(app.events.length,0);
 app.setUnavailable(false);await app.advance(120000);assert.equal(app.events.length,1);
 app.setVersion('initial');await app.advance(5000,false);assert.equal(app.reloads,0);
 await app.advance(120000);assert.equal(app.reloads,0);
});
test('A user starting work while confirmation is in flight cancels the reload',async()=>{
 const app=harness();await detect(app);const release=app.freezeFetch();await app.advance(5000,false);
 app.interact('keydown');release();await app.settle();assert.equal(app.reloads,0);
 await app.advance(60000,false);assert.equal(app.reloads,1);
});
test('A different fingerprint during confirmation is not applied until independently stable',async()=>{
 const app=harness();await detect(app);app.setVersion('deployment-3');await app.advance(5000,false);
 assert.equal(app.reloads,0);assert.equal(app.events.length,2);
 await app.advance(30000,false);assert.equal(app.reloads,1);
});
test('Reload guard prevents repeated attempts at the same release; blocked storage never loops',async()=>{
 const first=harness();await detect(first);await first.advance(5000,false);assert.equal(first.reloads,1);
 const repeat=harness({storage:first.storage});await detect(repeat);await repeat.advance(5000,false);assert.equal(repeat.reloads,0);
 const denied=harness({denyStorage:true});await detect(denied);await denied.advance(5000,false);assert.equal(denied.reloads,0);
});
