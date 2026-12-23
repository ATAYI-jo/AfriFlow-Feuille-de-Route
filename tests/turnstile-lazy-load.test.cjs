const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.join(__dirname,".."),core=fs.readFileSync(path.join(root,"afriflow-core.js"),"utf8"),html=fs.readFileSync(path.join(root,"index.html"),"utf8"),market=fs.readFileSync(path.join(root,"market.js"),"utf8"),oauth=fs.readFileSync(path.join(root,"modules/auth/account-management.js"),"utf8");
const URL="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const fragment=core.slice(core.indexOf('var AUTH_MODE = "login"'),core.indexOf("function authFinalStep()"));
function harness(){
 let hidden=true,appendCount=0,renderCount=0,removeCount=0,latestScript,callbacks,now=0,id=0;
 const jobs=new Map(),screen={classList:{contains:x=>x==="off"&&hidden}},host={innerHTML:"",clientWidth:320},retry={},error={textContent:""},window={innerWidth:390};
 const doc={documentElement:{dataset:{theme:"light"}},createElement(tag){assert.equal(tag,"script");return {remove(){this.removed=true}}},head:{appendChild(s){appendCount++;latestScript=s;assert.equal(s.src,URL);assert.equal(s.async,true)}}};
 const ctx={window,document:doc,$:id=>({"auth-screen":screen,authCaptcha:host,authCaptchaRetry:retry,authError:error}[id]||null),console:{warn(){}},setTimeout(fn,delay){const n=++id;jobs.set(n,{fn,time:now+delay});return n},clearTimeout:n=>jobs.delete(n)};
 vm.createContext(ctx);vm.runInContext(fragment,ctx);
 function sdk(){window.turnstile={render(el,config){assert.equal(el,host);renderCount++;callbacks=config;return "widget"+renderCount},remove(){removeCount++},reset(){}}}
 function advance(ms){const end=now+ms;while(true){const next=[...jobs.entries()].filter(x=>x[1].time<=end).sort((a,b)=>a[1].time-b[1].time)[0];if(!next)break;now=next[1].time;jobs.delete(next[0]);next[1].fn()}now=end}
 return {ctx,host,window,retry,advance,sdk,open(){hidden=false;ctx.mountCaptcha()},close(){hidden=true;ctx.cleanupCaptcha()},get script(){return latestScript},get appendCount(){return appendCount},get renderCount(){return renderCount},get removeCount(){return removeCount},get callbacks(){return callbacks},get jobs(){return jobs.size}};
}
test("no external Turnstile script is loaded by the public HTML; login loads it once",()=>{
 assert.ok(!html.includes('<script src="'+URL+'"'));
 const h=harness();h.ctx.mountCaptcha();assert.equal(h.appendCount,0);
 h.open();h.ctx.mountCaptcha();h.advance(500);assert.equal(h.appendCount,1);assert.equal(h.renderCount,0);assert.notEqual(h.ctx.captchaProblem(),"");
 h.sdk();h.script.onload();assert.equal(h.renderCount,1);h.ctx.mountCaptcha();assert.equal(h.renderCount,1);assert.equal(h.jobs,0);
 assert.notEqual(h.ctx.captchaProblem(),"");h.callbacks.callback("synthetic-token");assert.equal(h.ctx.captchaProblem(),"");
 h.callbacks["expired-callback"]();assert.notEqual(h.ctx.captchaProblem(),"");
});
test("close clears token and ignores stale callbacks; reopen uses same SDK",()=>{
 const h=harness();h.open();h.sdk();h.script.onload();const stale=h.callbacks;stale.callback("synthetic-token");h.close();
 assert.equal(h.removeCount,1);assert.notEqual(h.ctx.captchaProblem(),"");stale.callback("old");assert.notEqual(h.ctx.captchaProblem(),"");
 h.open();assert.equal(h.appendCount,1);assert.equal(h.renderCount,2);assert.notEqual(h.ctx.captchaProblem(),"");
 h.callbacks.callback("new-test");assert.equal(h.ctx.captchaProblem(),"");
});
test("loading while closed never renders a hidden widget",()=>{
 const h=harness();h.open();h.close();h.sdk();h.script.onload();assert.equal(h.renderCount,0);assert.equal(h.jobs,0);
 h.open();assert.equal(h.renderCount,1);assert.equal(h.appendCount,1);
});
test("blocked script fails closed and explicit retry restores the widget",()=>{
 const h=harness();h.open();const old=h.script;old.onerror();assert.equal(old.removed,true);assert.match(h.host.innerHTML,/Réessayer/);assert.notEqual(h.ctx.captchaProblem(),"");assert.equal(h.jobs,0);
 h.retry.onclick();assert.equal(h.appendCount,2);h.sdk();h.script.onload();assert.equal(h.renderCount,1);assert.notEqual(h.ctx.captchaProblem(),"");
});
test("hung script fails closed and can be retried",()=>{
 const h=harness();h.open();h.advance(10000);assert.match(h.host.innerHTML,/Réessayer/);assert.equal(h.script.removed,true);assert.notEqual(h.ctx.captchaProblem(),"");assert.equal(h.jobs,0);h.retry.onclick();assert.equal(h.appendCount,2);
});
test("recovery view does not load a login widget; all protected actions retain token checks",()=>{
 const h=harness();h.ctx.AUTH_MODE="recovery";h.open();assert.equal(h.appendCount,0);
 assert.match(core,/captchaError=captchaProblem\(\);if\(captchaError\)\{err\.textContent=captchaError;return;\}/);
 assert.match(core,/captchaError=captchaProblem\(\); if\(captchaError\)\{err\.textContent=captchaError;return;\}/);
 assert.match(core,/AFRI\.login\(email, pwd, intent, turnstileToken\)/);
 assert.match(core,/AFRI\.register\(email, name, pwd, intent, turnstileToken\)/);
 assert.match(core,/resetPasswordForEmail\(email,\{redirectTo:.*captchaToken:turnstileToken/);
 assert.match(oauth,/captchaError=captchaProblem\(\); if\(captchaError\)/);
 assert.match(oauth,/captchaToken:turnstileToken/);
 assert.match(market,/function closeAuth\(\).*window\.cleanupCaptcha/);
});
if(process.env.AFRIFLOW_TURNSTILE_BASELINE)test("before / after public page startup request count",()=>{
 const old=fs.readFileSync(process.env.AFRIFLOW_TURNSTILE_BASELINE,"utf8");
 const count=s=>s.split('<script src="'+URL+'"').length-1;
 assert.equal(count(old),1);assert.equal(count(html),0);
 const h=harness();h.ctx.mountCaptcha();assert.equal(h.appendCount,0);h.open();assert.equal(h.appendCount,1);
 console.log(JSON.stringify({initialBefore:count(old),initialAfter:count(html),afterOpeningLogin:h.appendCount}));
});
