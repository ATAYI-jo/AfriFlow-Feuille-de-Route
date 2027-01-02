const fs=require('fs'),assert=require('assert');
const core=fs.readFileSync(__dirname+'/../afriflow-core.js','utf8');
const idx=fs.readFileSync(__dirname+'/../index.html','utf8');
// Handler délégué capture + référence core avant wrappers
assert(core.includes('var afCoreLogout = logout;'));
assert(core.includes('e.target.closest("#logout-btn")'));
assert(core.includes('afHomeLogout(e)'));
assert(!core.includes('$("logout-btn").onclick'));
// Étapes isolées, fallback session + écran
assert(core.includes('var step=function(fn){ try{ fn(); }catch(e){} };'));
assert(core.includes('window.__sb.auth.signOut({scope:"local"})'));
assert(core.includes('if(!opened)'));
assert(core.includes('localStorage.removeItem(SESSION_KEY)'));
// CSS cliquable / anti hover iOS
assert(idx.includes('#logout-btn{position:relative;z-index:6;pointer-events:auto!important;touch-action:manipulation'));
assert(idx.includes('@media (hover:none){#logout-btn:hover{transform:none!important'));
assert(/afriflow-core\.js\?v=[a-f0-9]{16}/.test(idx));
console.log('logout-home ok');
