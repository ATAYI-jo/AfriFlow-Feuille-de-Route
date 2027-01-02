const fs=require('fs');const s=fs.readFileSync('afriflow-eye-history.js','utf8');
const must=['af_eye_closed_forever:','closeEyeForever','eyeClosedForever','localStorage.setItem(eyeClosedKey(), "1")'];
for(const m of must) if(!s.includes(m)) throw new Error('missing '+m);
if(/clignement reprend/.test(s)) throw new Error('old resume text');
const resume=s.slice(s.indexOf('function resumeBlink'),s.indexOf('function render'));
if(!resume.includes('eyeClosedForever()')) throw new Error('resumeBlink must keep closed');
console.log('eye-closed-forever ok');
