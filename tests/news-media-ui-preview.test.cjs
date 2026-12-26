const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('afriflow-profile.js','utf8').split('// Shared member announcements')[1];
const id='22c09340-f73c-4c2b-9a9c-9f4b7f994001';
const media={id,mime:'audio/mpeg',size:24};
class El{
 constructor(tag){this.tagName=tag;this.children=[];this.style={};this.dataset={};this.attributes={};this.value='';this.events={};this.open=false;this.hidden=false;this.classList={contains:()=>true,add:()=>{}}}
 get firstElementChild(){return this.children[0]}
 get isConnected(){return !!this.parent}
 append(...els){for(const e of els){e.parent=this;this.children.push(e)}}
 after(el){this.parent.append(el)}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);this.parent=null}
 replaceChildren(){this.children.forEach(x=>x.parent=null);this.children=[]}
 setAttribute(k,v){this.attributes[k]=v}
 getAttribute(k){return this.attributes[k]||''}
 removeAttribute(k){delete this.attributes[k];delete this[k]}
 addEventListener(k,v){this.events[k]=v}
 removeEventListener(k){delete this.events[k]}
 showModal(){this.open=true}
 close(){this.open=false;this.onclose?.()}
 pause(){this.paused=true}
 load(){}
 reset(){for(const e of this.querySelectorAll('input,textarea,select'))e.value='';}
 focus(){}
 getContext(){return {drawImage(){},fillRect(){}}}
 async decode(){}
 toBlob(cb){const b=new Uint8Array(24);b.set([255,216,255]);b.set([255,217],22);cb(new Blob([b],{type:'image/jpeg'}))}
 querySelectorAll(selector){return all(this).filter(e=>selector.split(',').includes(e.tagName))}
 querySelector(selector){return this.querySelectorAll(selector)[0]||null}
}
function all(root){return root.children.flatMap(x=>[x,...all(x)])}
function harness(role='admin',seed=null){
 const root=new El('root'),head=new El('head'),body=new El('body'),side=new El('aside'),card=new El('button'),face=new El('div');
 root.append(head,body);body.append(side);side.append(card);card.append(face);side.querySelector=(s)=>s.includes('afvSidePromo')||s.includes('afMemberEntry')?card:null;
 let revision=1,items=seed||[{title:'Audio',body:'Message',media},{title:'GIF',body:'Ancien',image:'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'}];
 let revoked=[],uploads=[],downloads=[],saves=[],visibility=true;let serial=0;
 const docEvents={};const doc={head,body,hidden:false,getElementById:id=>id==='side'?side:null,createElement:t=>new El(t),addEventListener(k,v){docEvents[k]=v}};
 const box={document:doc,window:{USER_ROLE:role,loggedUserEmail:'test@example.invalid',afriMarketSession:{access_mode:'shareholder_approved'},addEventListener(){},__sb:{
  rpc:async(name,args)=>{if(name==='af_member_news_since')return {data:args.p_revision===revision?{revision}:{revision,items}};
   if(name==='af_save_member_news'){saves.push(args);items=args.p_items;return {data:++revision}}return {data:true}},
  functions:{invoke:async(_name,opts)=>{if(opts.headers?.['x-af-media-action']==='upload'){uploads.push(opts);return {data:{media:{id,mime:opts.headers["x-af-media-mime"],size:opts.body.byteLength}}}}
  if(opts.body?.action==='status')return {data:{connected:true,privateFolder:'private',used:1,allocated:1000000000,requiredScopes:true}};
  downloads.push(opts.body);return {data:new Blob([new Uint8Array(24)])}}}
 }},URL:{createObjectURL:()=> 'blob:test/'+(++serial),revokeObjectURL:u=>revoked.push(u)},File,Blob,Image:class extends El{constructor(){super('img');this.naturalWidth=320;this.naturalHeight=200;}},MutationObserver:class{observe(){}},setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},navigator:{},performance,Date,console,Option:function(){},confirm:()=>true};
 vm.runInNewContext(source,box);
 const find=(text,tag='button')=>all(root).find(x=>x.tagName===tag&&x.textContent===text);
 const get=tag=>all(root).find(x=>x.tagName===tag);
 return {root,card,find,get,uploads,downloads,saves,revoked,box,
  change(items2){items=items2;revision++},hidden(value){doc.hidden=value;docEvents.visibilitychange?.()},wait:()=>new Promise(resolve=>setImmediate(resolve)),
  click:el=>el.onclick?.({preventDefault(){},stopImmediatePropagation(){}}),
  detail:()=>card.events.click({preventDefault(){},stopImmediatePropagation(){},isTrusted:false})
 };
}
test('member opens a media slide then explicitly loads it, while GIF remains unchanged',async()=>{
 const h=harness('user');await h.wait();
 const next=all(h.root).find(el=>el.ariaLabel==='Suivant');h.click(next);
 assert.ok(h.find('Audio','strong'));
 h.detail();await h.wait();
 assert.equal(h.downloads.length,0);
 await h.click(h.find('Charger • Message audio'));
 assert.equal(h.downloads.length,1);const player=h.get('audio');assert.equal(player.hidden,false);assert.equal(player.src,'blob:test/1');
 h.click(h.find('Fermer'));
 assert.deepEqual(h.revoked,['blob:test/1']);assert.equal(player.paused,true);
 h.click(next);assert.equal(h.get('img').src.startsWith('data:image/gif'),true);
 assert.equal(h.find('Gérer le carrousel'),undefined);
});
test('admin file selection remains local; transfer starts only on submitting and old GIF persists',async()=>{
 const h=harness();await h.wait();await h.click(h.find('Gérer le carrousel'));await h.wait();
 const file=all(h.root).find(x=>x.tagName==='input'&&x.type==='file'), form=h.get('form');
 file.files=[new File([new Uint8Array(24)],'test.mp3',{type:'audio/mpeg'})];file.onchange();
 assert.equal(h.uploads.length,0);assert.equal(h.get('audio').src,'blob:test/1');
 await form.onsubmit({preventDefault(){}});await h.wait();
 assert.equal(h.uploads.length,1);assert.equal(h.saves.length,1);
 assert.equal(h.saves[0].p_items[0].media.mime,'audio/mpeg');
 assert.equal(h.saves[0].p_items[2].image.startsWith('data:image/gif'),true);
 assert.ok(h.revoked.includes('blob:test/1'));
});

test('new GIF loads only on its visible slide, reuses cached blob, and releases it on hide',async()=>{
 const picture={id,mime:'image/gif',size:24},h=harness('user',[{title:'GIF privé',body:'',media:picture},{title:'Audio',body:'Message',media:{...media,id:'22c09340-f73c-4c2b-9a9c-9f4b7f994002'}}]);
 await h.wait();assert.equal(h.downloads.length,0);
 const next=all(h.root).find(el=>el.ariaLabel==='Suivant');h.click(next);await h.wait();
 assert.equal(h.downloads.length,1);assert.equal(h.get('img').src,'blob:test/1');
 h.detail();await h.wait();assert.equal(h.downloads.length,1);assert.equal(all(h.root).filter(x=>x.tagName==='img').at(-1).src,'blob:test/1');
 h.click(h.find('Fermer'));
 h.click(next);h.click(next);h.click(next);await h.wait();
 assert.equal(h.downloads.length,1,'no repeated GIF transfer during slide cycles');
 h.hidden(true);await h.wait();assert.ok(h.revoked.includes('blob:test/1'));
 h.hidden(false);await h.wait();h.click(next);await h.wait();assert.equal(h.downloads.length,2);
});
test('new GIF is transferred unchanged and new photo rendered to JPEG in Dropbox only at publication',async()=>{
 for(const [type,name] of [['image/gif','animated.gif'],['image/png','photo.png']]){
  const h=harness();await h.wait();await h.click(h.find('Gérer le carrousel'));
  const input=all(h.root).find(x=>x.type==='file'),form=h.get('form');
  const bytes=new Uint8Array(24);bytes.set([71,73,70,56,57,97]);bytes[23]=59;
  input.files=[new File([bytes],name,{type})];input.onchange();await h.wait();
  assert.equal(h.uploads.length,0);
  await form.onsubmit({preventDefault(){}});await h.wait();
  assert.equal(h.uploads.length,1);const sent=h.uploads[0].body, mime=h.uploads[0].headers['x-af-media-mime'];
  assert.equal(h.uploads[0].headers['Content-Type'],undefined);
  assert.equal(mime,type==='image/png'?'image/jpeg':'image/gif');
  if(type==='image/gif')assert.deepEqual(new Uint8Array(sent),bytes);
  assert.equal(h.saves[0].p_items[0].image,undefined);
  assert.equal(h.saves[0].p_items[0].media.mime,mime);
  assert.equal(h.saves[0].p_items[2].image.startsWith('data:image/gif'),true);
 }
});
