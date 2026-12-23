const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function probe(source, width, reduced, click = false) {
  const block = source.slice(source.indexOf('/* v33 —'), source.indexOf('/* v34 —'));
  assert.ok(block.includes('AfriAdminMarketOpen'));
  const buttons = [], scheduled = [], animated = [];
  let giftClicks = 0, events = 0, storageWrites = 0;
  const actions = { appendChild(button) { buttons.push(button); } };
  const head = { querySelector(selector) {
    return selector === '.afm-head-actions' ? actions : (selector === '.afm-replay' ? buttons[0] || null : null);
  }, appendChild: actions.appendChild };
  const gift = { click() { giftClicks++; } };
  const nodes = Array.from({length: 10}, (_, i) => ({
    getBoundingClientRect: () => ({width:100, height:50, top:i===9?1000:10, bottom:i===9?1050:60}),
    animate(frames, options) { animated.push({frames,options}); return {cancel(){}}; }
  }));
  const root = {dataset:{},querySelector(selector) {
    if(selector === '.afm-head') return head;
    if(selector === '.afm-gift') return gift;
    return null;
  },querySelectorAll(selector) {
    if(selector === '.afm-market-intro,.afm-offers-heading,.afm-card') return nodes;
    return [];
  },dispatchEvent() { events++; }};
  const window = {innerWidth:width,innerHeight:844,AfriAdminMarketOpen(){}};
  const matchMedia = query => ({matches: (query.includes('max-width: 700px') && width<=700) ||
    (query.includes('prefers-reduced-motion: reduce') && reduced)});
  const ctx = {window, matchMedia, localStorage:{getItem(){return '1'},removeItem(){storageWrites++}},
    document:{querySelector:()=>root,createElement:()=>({}),body:{contains:()=>true}},
    setTimeout(fn,delay){scheduled.push({fn,delay});}, CustomEvent: class{}};
  vm.runInNewContext(block, ctx);
  window.AfriAdminMarketOpen();
  const beforeClick=animated.length;
  if(click&&buttons[0])buttons[0].onclick();
  return {buttons:buttons.length, beforeClick, animations:animated.length, timers:scheduled.length,
    giftClicks,events,storageWrites};
}

const source = fs.readFileSync(path.join(__dirname,'..','afriflow-admin-market.js'),'utf8');
test('Manual mobile replay is available and does not start a promotion or animation automatically',()=>{
  const result=probe(source,390,false,true);
  assert.deepEqual(result,{buttons:1,beforeClick:0,animations:6,timers:0,giftClicks:0,events:0,storageWrites:0});
});
test('Manual replay remains unavailable on desktop and with reduced motion',()=>{
  for(const [width,reduced] of [[1024,false],[390,true]]) {
    const result=probe(source,width,reduced,true);
    assert.deepEqual(result,{buttons:0,beforeClick:0,animations:0,timers:0,giftClicks:0,events:0,storageWrites:0});
  }
});
module.exports = {probe};
