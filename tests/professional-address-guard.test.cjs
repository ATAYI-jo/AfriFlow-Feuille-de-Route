const fs=require("fs"),assert=require("assert");
const s=fs.readFileSync("modules/auth/account-management.js","utf8");
assert(s.includes("Sans adresse professionnelle AfriFlow, l’accès à l’espace membre reste fermé"));
assert(s.includes("même si elle n’est pas encore reliée à Lark"));
assert(s.includes("existingPrefix&&validPrefix"),"existing address enters");
assert(/if\(r\.data\.prefix&&validPrefix\(r\.data\.prefix\)\)\{[\s\S]*?settle\(run,true\);return;\}/.test(s),"reserved/unlinked address enters");
assert(!s.includes("if(!r.data.required){settle(run,true)"),"no address must not enter");
assert(s.includes('if(window.USER_ROLE==="admin")settle(run,true)'),"admin never locked on check failure");
console.log("professional-address-guard ok");
