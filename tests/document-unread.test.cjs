const fs=require('node:fs'),vm=require('node:vm'),test=require('node:test'),assert=require('node:assert/strict');
const src=fs.readFileSync('document-urgency.js','utf8');
test('unread and urgency derive from published documents and per-account version',async()=>{
 const records={'pub:docurgent':{items:{'/old':{path:'/old',urgent:true,at:1},'/a':{path:'/a',urgent:true,at:2}}},'pub:dbxshow':{items:[{path:'/A',id:'a',at:10},{path:'/b',id:'b',at:20}]}};
 const counters={},storage={},callbacks={};const elements={};const brand={append(el){elements[el.id]=el;el.parentElement=brand},classList:{toggle(){}}};const label={},badge={},button={parentElement:brand};
 function createElement(){return {hidden:false,children:[],append(el){this.children.push(el);elements[el.id]=el},setAttribute(){},querySelector(){return this.span??={}},set innerHTML(s){this._html=s}}}
 const doc={hidden:false,readyState:'loading',getElementById(id){return elements[id]||({'afHomeUrgent':button,'afHomeUrgentLabel':label,'afHomeUrgentCount':badge})[id]},querySelector(q){return q==='#view-home .brand'?brand:null},querySelectorAll(){return []},createElement,addEventListener(n,f){callbacks[n]=f}};
 const win={loggedUserEmail:'a@example.org',USER_ROLE:'admin',__sb:{from(){return {select(){return this},eq(k,key){this.key=key;return this},async maybeSingle(){return {data:{value:records[this.key]}}}}}},addEventListener(){}};
 const sandbox={document:doc,window:win,localStorage:{getItem:k=>storage[k],setItem:(k,v)=>{storage[k]=v}},setTimeout(){},setInterval(){},MutationObserver:function(){}, console};
 // Export only pure/internal test entry points; production remains a closed module.
 vm.runInNewContext(src.replace('if(document.readyState==="loading")','window.testHooks={poll:poll,readDocument:readDocument};if(document.readyState==="loading")'),sandbox);
 const hooks=win.testHooks;
 await hooks.poll();assert.equal(badge.textContent,'1');assert.equal(elements.afUnread_document.span.textContent,'2');
 hooks.readDocument({detail:{account:'a@example.org',path:'/A',publishedAt:10,publishedId:'a',started:30}});assert.equal(badge.textContent,'');assert.equal(elements.afUnread_document.span.textContent,'1');
 // Newly urgent version is unread again. Old unpublished flag never counts.
 records['pub:docurgent'].items['/a'].at=40;await hooks.poll();assert.equal(badge.textContent,'1');
 hooks.readDocument({detail:{account:'a@example.org',path:'/A',publishedAt:10,publishedId:'a',started:30}});assert.equal(badge.textContent,'1');
 // Another account never inherits local read state.
 win.loggedUserEmail='b@example.org';await hooks.poll();assert.equal(elements.afUnread_document.span.textContent,'2');
 records['pub:dbxshow'].items=[];await hooks.poll();assert.equal(button.hidden,true);assert.equal(elements.afUnread_document.hidden,true);
});
