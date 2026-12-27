const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const root=path.resolve(__dirname,'..');
// Regression: a thick side on a rounded pill/card draws a moon-shaped arc.
// Real chevrons, separators and straight-edge graphics are not rounded controls.
const checks={
 'afriflow-glass-restore.css':['#roadStepsList .step-card .date-badge'],
 'index.html':['.fdr-row{','.fdr-ban{','.profile-status{'],
 'afriflow-alerts.css':['#af-alert-toast{'],
 'afriflow-admin-profile.css':['.profile-status'],
 'afriflow-overlay-isolation.css':['.mail-urgent'],
 'afriflow-core.css':['.step-card{'],
 'afriflow-admin-market.css':['.afm-mini-board:nth-of-type'],
 'market.css':['.af-product.af-announcement-card','.af-guest-pending','.af-sale-simulator','.af-partner-order{','.af-partner-report{','.af-disputes{'],
 'modules/collaboration/attendance.css':['.af-att-zone{']
};
for(const [file,targets] of Object.entries(checks))test(`no asymmetric thick edge in ${file}`,()=>{
 const css=fs.readFileSync(path.join(root,file),'utf8');
 for(const target of targets){
  let count=0;
  for(const block of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)){
   if(!(block[1]+ '{').includes(target))continue;
   count++;
   assert.doesNotMatch(block[2],/border-(?:left|right|inline-start|inline-end|top|bottom)(?:-width)?\s*:\s*(?:[2-9]|[1-9]\d+)px\b/i,`${file}: ${target}`);
  }
  assert.ok(count,`${file}: missing ${target}`);
 }
});
