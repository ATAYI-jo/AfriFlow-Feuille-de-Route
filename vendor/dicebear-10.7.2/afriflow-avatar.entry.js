import { Avatar, Style } from '@dicebear/core';
import definition from '@dicebear/styles/lorelei.json';

const style = new Style(definition);
const color = /^[0-9a-f]{6}$/i;
const hair = /^variant(?:0[1-9]|[1-3][0-9]|4[0-8])$/;
const validSeed = v => typeof v === 'string' && v.length >= 1 && v.length <= 256 && !/[\x00-\x1f\x7f-\x9f]/.test(v);
const defaults = { hairColor:'2c1b18',skinColor:'f2d3b1',backgroundColor:'e8f2ec' };
const generated = new Set(), cache = new Map();
// Bound generated data and option caches. This is not a persistent trust store.
const limit = 512;
function addTrusted(src) {
  generated.delete(src); generated.add(src);
  if(generated.size>limit) generated.delete(generated.values().next().value);
}
function raster(value) {
  if(typeof value !== 'string'||value.length>1500000) return '';
  const m=/^data:image\/(png|jpe?g|webp);base64,([A-Za-z0-9+/]+={0,2})$/i.exec(value);
  if(!m||m[2].length%4!==0) return '';
  try {
    const bytes=atob(m[2].slice(0,20));
    if(m[1].toLowerCase()==='png' && bytes.startsWith('\x89PNG\r\n\x1a\n')) return value;
    if(/^jpe?g$/i.test(m[1]) && bytes.startsWith('\xff\xd8\xff')) return value;
    if(m[1].toLowerCase()==='webp' && bytes.startsWith('RIFF') && bytes.slice(8,12)==='WEBP') return value;
  } catch {}
  return '';
}
function validateOptionsFromConfig(value) {
  if(typeof value !== 'string'||value.length>4096) return null;
  let c;
  if(value.trimStart().startsWith('{')) { try { c=JSON.parse(value); } catch { return null; } }
  else return validSeed(value)&&!/^https?:|^data:|^javascript:|^[{[]/i.test(value)?{seed:value}:null;
  if(!c||typeof c!=='object'||Array.isArray(c)||!validSeed(c.seed)) return null;
  const opts={ seed:c.seed };
  if(typeof c.hairVariant==='string'&&hair.test(c.hairVariant)) opts.hairVariant=c.hairVariant;
  for(const key of Object.keys(defaults)) opts[key]=typeof c[key]==='string'&&color.test(c[key])?c[key].toLowerCase():defaults[key];
  if(c.glasses===true){opts.glassesProbability=100;opts.glassesVariant='variant01';}
  if(c.earrings===true){opts.earringsProbability=100;opts.earringsVariant='variant01';}
  if(c.flowers===true){opts.hairAccessoriesProbability=100;opts.hairAccessoriesVariant='flowers';}
  if(c.flip===true) opts.flip='horizontal';
  return opts;
}
const checks={seed:validSeed,hairVariant:v=>hair.test(v),hairColor:v=>color.test(v),skinColor:v=>color.test(v),backgroundColor:v=>color.test(v),glassesProbability:v=>v==='100',glassesVariant:v=>v==='variant01',earringsProbability:v=>v==='100',earringsVariant:v=>v==='variant01',hairAccessoriesProbability:v=>v==='100',hairAccessoriesVariant:v=>v==='flowers',flip:v=>v==='horizontal'};
function optionsFromMeeting(value) {
  if(typeof value!=='string'||value.length>2048) return null;
  const match=/^https:\/\/api\.dicebear\.com\/10\.x\/lorelei\/(?:svg|png)\?([^#]+)$/.exec(value);
  if(!match) return null;
  const opts={}, seen=new Set();
  for(const [key,val] of new URLSearchParams(match[1])) {
    if(seen.has(key)||!Object.hasOwn(checks,key)||!checks[key](val)) return null;
    seen.add(key);
    opts[key]=key.endsWith('Probability')?Number(val):key.endsWith('Color')?val.toLowerCase():val;
  }
  return seen.has('seed')?opts:null;
}
function render(opts) {
  if(!opts) return '';
  const key=JSON.stringify(Object.keys(opts).sort().map(k=>[k,opts[k]]));
  if(cache.has(key)){
    const src=cache.get(key); cache.delete(key);cache.set(key,src);addTrusted(src);return src;
  }
  try {
    const svg=new Avatar(style,{...opts,idRandomization:false}).toString();
    // Only the pinned official style can reach this point; user-controlled options are
    // allowlisted, not interpolated into markup. No arbitrary SVG/URL is accepted.
    const bytes=new TextEncoder().encode(svg);
    const src='data:image/svg+xml;base64,'+btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(''));
    cache.set(key,src);addTrusted(src);
    if(cache.size>limit)cache.delete(cache.keys().next().value);
    return src;
  } catch {return '';}
}
function source(kind,value) {
  if(kind==='photo') return raster(value);
  if(kind!=='dicebear') return '';
  // Existing plain seed/JSON; only canonical URL, local parsing, never fetching.
  return render(optionsFromMeeting(value)||validateOptionsFromConfig(value));
}
function fromMeeting(value) {return raster(value)||render(optionsFromMeeting(value));}
function isGenerated(value){return typeof value==='string'&&generated.has(value);}
function isTrustedSource(value){return !!raster(value)||isGenerated(value);}
window.AfriAvatar=Object.freeze({source,fromMeeting,isTrustedSource,isGenerated});
