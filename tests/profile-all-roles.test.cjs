const fs=require('fs'),assert=require('assert');
const loader=fs.readFileSync(__dirname+'/../afriflow-profile.js','utf8');
const profile=fs.readFileSync(__dirname+'/../afriflow-admin-profile.js','utf8');
for(const mode of ['shareholder_approved','collaborator','partner_approved']){
  assert(loader.includes(mode),'loader '+mode);
  assert(profile.includes(mode),'profile '+mode);
}
assert(profile.includes('function isMemberProfile()'));
assert(profile.includes('isMemberProfile() ? activate()'));
assert(!profile.includes('injectShareholderCharts();\n  }') || profile.includes('data-afv-shareholder-charts'));
// Admin-only stays admin-only
assert(profile.includes('if (!isAdmin()) throw Error("Registre complet'));
assert(profile.includes('id === "documents" && !isAdmin()'));
assert(profile.includes('if(!f||!isAdmin())return'));
// Private identity: explicit click, own read only, no owner_id sent
assert(profile.includes('data-afv-reveal-identity'));
assert(profile.includes('afriflow-private-identity", { body: { action: "read" } }'));
assert(!/private-identity[^)]*owner_id/.test(profile));
assert(profile.includes('jamais par les autres membres'));
console.log('profile-all-roles ok');
