const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=x=>fs.readFileSync(path.join(__dirname,"..",x),"utf8");
const edge=read("supabase/functions/afriflow-certificates/index.ts");
const profilePdf=edge.slice(edge.indexOf("async function profilePdf"),edge.indexOf("Deno.serve"));
test("Attestation profil professionnelle, accents, sans données sensibles ni capital",()=>{
 assert.match(profilePdf,/Du territoire africain vers le monde/);
 assert.match(profilePdf,/ne constitue pas un titre de propriété/);
 assert.match(profilePdf,/Référence :/);assert.match(profilePdf,/Date d'émission :/);
 assert.match(profilePdf,/setTitle/);assert.match(profilePdf,/borderColor:deep/);
 assert.doesNotMatch(profilePdf,/Date de naissance|loginId|row\("Parts|row\("Capital/i);
 assert.match(edge,/"Content-Type":"application\/pdf"/);
 assert.doesNotMatch(edge,/application\/octet-stream/);
});
test("Aucune promesse QR fausse, slogan correct",()=>{
 const admin=read("afriflow-admin-profile.js");
 assert.doesNotMatch(admin,/terroire|Attestation QR/);
 assert.match(admin,/Du territoire africain vers le monde/);
});
test("Relevé trésorerie document interne, sauvegarde JSON versionnée",()=>{
 assert.match(read("afriflow-workspace.js"),/Document interne AfriFlow/);
 assert.match(read("afriflow-workspace.js"),/n'est pas un relevé bancaire/);
 const core=read("afriflow-core.js");
 assert.match(core,/sauvegarde-journal/);assert.match(core,/version:2/);assert.match(core,/Ne pas partager publiquement/);
});
test("Exports assistant avec charte AfriFlow",()=>{
 const chat=read("modules/assistant/chat-ui.js");
 assert.match(chat,/Du territoire africain vers le monde/);
 assert.match(chat,/wb\.Props=/);assert.match(chat,/setProperties/);
 assert.doesNotMatch(chat,/"Feuille1"/);
});
test("Page vérification brandée avec mention",()=>{
 const v=read("verify-certificate.html");
 assert.match(v,/logo\.svg/);assert.match(v,/ne constitue pas un titre de propriété/);
 assert.match(v,/Trop de vérifications/);
});
