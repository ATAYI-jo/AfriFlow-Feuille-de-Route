
(function(){
"use strict";
var CFG="pub:meetcfg", PRE="meet:", ATT="att:";
var cfg={link:"",censeurs:[]},cfgFor="", meets=[], atts={}, active=false,pageGeneration=0;
var attendanceData=null,loadError="",loadSequence=0,dataFor="",roster=[],joining=new Set(),pendingMeeting="",pendingSource="push",previewBusy=false,loadingMeetings=true,visioLoading=null;

function $(i){return document.getElementById(i)}
function SB(){return window.__sb} function TB(){return window.__TABLE||"afriflow_state"}
function me(){return String(window.loggedUserEmail||"").toLowerCase()}
function isAdmin(){return window.USER_ROLE==="admin"}
function isCens(){return isAdmin()||(cfg.censeurs||[]).indexOf(me())>-1}
function maySchedule(){return !!me()&&(isAdmin()||(cfgFor===me()&&cfg.censeurs.includes(me())))}
window.AfriCensorAccess=function(){return isAdmin()?true:(me()&&cfgFor===me()?isCens():null)};
function invited(m,email){
  if(!m||!Array.isArray(m.invitees))return true; // Older/all-member meetings.
  return m.invitees.some(function(v){return String(v).trim().toLowerCase()===String(email).trim().toLowerCase()});
}
function isApprovedMember(){var s=window.afriMarketSession;return !!s&&["collaborator","shareholder_approved"].includes(s.access_mode)}
function professionalEmail(){try{return String(window.AfriProfessionalIdentity?.email()||"").toLowerCase()}catch(e){return ""}}
// Approved members always see scheduled meetings and their countdown, even
// when the frozen invitee list holds another address (e.g. the professional
// @afriflow.cc.cd mailbox) than the signed-in account. Attendance/check-in
// stays invitee-gated server-side, with the professional alias accepted.
function visibleMeeting(m){return isAdmin()||isCens()||isApprovedMember()||invited(m,me())||invited(m,professionalEmail())}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function inviteeAvatar(u){
  var name=u.name||u.display_name||[u.first_name,u.last_name].filter(Boolean).join(" "),letters=String(name||"Membre").trim().split(/\s+/).slice(0,2).map(function(x){return (x[0]||"").toUpperCase()}).join("");
  // Use only the shared local avatar renderer. Never send directory IDs, names,
  // seed, colours, accessories or photos to a third-party image service.
  var src="";try{src=window.AfriAvatar?.source(u.avatar_kind,u.avatar_value)||"";}catch(e){}
  var style="width:48px;height:48px;border-radius:50%;object-fit:cover;flex:none;background:#e8f2ec;border:1px solid rgba(20,75,51,.18)";
  if(src&&/^data:image\/(?:svg\+xml|png|jpe?g|webp)[;,]/i.test(src))return '<img src="'+esc(src)+'" alt="" loading="lazy" referrerpolicy="no-referrer" style="'+style+'">';
  return '<span aria-hidden="true" style="'+style+';display:grid;place-items:center;color:#193d2b;font-weight:650">'+esc(letters)+'</span>';
}
function inviteeCard(u){
  var identity=String(u.identity_email||u.professional_email||u.email||"").toLowerCase();
  var name=u.name||u.display_name||[u.first_name,u.last_name].filter(Boolean).join(" ")||identity;
  var role=[u.job_title,u.department].filter(Boolean).join(" · ")||"Poste non renseigné";
  return '<label style="display:flex;align-items:center;gap:11px;padding:12px;border:1px solid rgba(20,75,51,.2);border-radius:14px;background:var(--card,rgba(255,255,255,.76));color:var(--ink,#193d2b);min-width:0;cursor:pointer">'
    +'<input type="checkbox" data-cs-invite="'+esc(identity)+'" style="width:18px;height:18px;flex:none;accent-color:#14633f">'
    +inviteeAvatar(u)
    +'<span style="min-width:0;display:flex;flex-direction:column;gap:3px"><strong style="font-size:.91rem;overflow-wrap:anywhere;color:inherit">'+esc(name)+'</strong>'
    +'<small style="font-size:.79rem;color:var(--muted,#456152);overflow-wrap:anywhere">'+esc(role)+'</small>'
    +'<small style="font-size:.79rem;color:var(--muted,#456152);overflow-wrap:anywhere">'+esc(identity)+'</small></span></label>';
}
function toast(m){(window.toast||alert)(m)}
var modes={visio:"AfriMeet",audio:"AfriMeet Audio",teams:"Microsoft Teams",meet:"Google Meet",zoom:"Zoom",onsite:"Présentiel"};
function okUrl(u,mode){
  if(["visio","audio","onsite"].includes(mode))return !u;
  if(typeof u!=="string"||/[\s\\\x00-\x1f]/.test(u))return false;
  if(mode==="meet")return /^https:\/\/meet\.google\.com\/[a-zA-Z0-9_-]+/.test(u);
  if(mode==="zoom")return /^https:\/\/([a-z0-9-]+\.)*zoom\.(us|com)\/(j|my|wc|s)\/.+/.test(u);
  return (!mode||mode==="teams")&&/^https:\/\/teams\.(microsoft\.com|live\.com|microsoft\.us)\//.test(u);
}
function validId(id){return /^m[a-z0-9]{5,35}$/.test(String(id||""))}
function uid(){return "m"+Date.now().toString(36)+Math.floor(Math.random()*1e4).toString(36)}
function fdt(ms){return new Date(ms).toLocaleString("fr-FR",{weekday:"long",day:"numeric",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit",timeZoneName:"short"})}
function durationLabel(m){var d=Number(m&&m.dur);return Number.isFinite(d)&&d>0?Math.round(d)+" min":"durée non renseignée"}
function fh(ms){return new Date(ms).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit",timeZoneName:"short"})}
function pad(n){return ("0"+n).slice(-2)}
// Suggest a future five-minute boundary in the scheduler's local timezone.
function suggestedMeetingStart(now){
  var d=new Date(now+20*60000);
  d.setSeconds(0,0);
  d.setMinutes(Math.ceil(d.getMinutes()/5)*5);
  return d;
}
function isFutureMeetingStart(start,now){
  return Number.isFinite(start)&&start>=now+2*60000;
}

/* ---------- Lecture des données ---------- */
async function load(){
  if(!SB()||!me())return;
  var email=me(),sequence=++loadSequence;loadingMeetings=true;drawCard();
  if(dataFor!==email){meets=[];atts={};attendanceData=null;dataFor=email;loadError="";}
  try{
    var a=await SB().from(TB()).select("value").eq("key",CFG).maybeSingle();
    if(email!==me()||sequence!==loadSequence)return;
    if(a.error)throw a.error;
    cfg=a.data&&a.data.value||{link:"",censeurs:[]};cfg.censeurs=(cfg.censeurs||[]).map(function(x){return String(x).toLowerCase()});cfgFor=email;syncAdminConfig();
    // Meetings (and their countdown) must stay visible for every invitee even
    // when attendance/pointage reads are refused for their role: only the
    // meetings read is essential, the rest degrades to "unavailable".
    var responses=await Promise.allSettled([
      readMeetings(),
      readPointages(isCens()?ATT+"m%":ATT+"m%:"+email),
      window.AfriAttendance.load()
    ]);
    if(email!==me()||sequence!==loadSequence)return;
    if(responses[0].status!=="fulfilled")throw responses[0].reason;
    if(responses[0].value.error)throw responses[0].value.error;
    var nextAtts={};if(responses[1].status==="fulfilled")responses[1].value.forEach(function(x){nextAtts[x.key]=x.value});
    meets=responses[0].value.map(function(x){return x.value}).filter(function(v){return v&&v.start&&visibleMeeting(v)}).sort(function(x,y){return x.start-y.start});
    atts=nextAtts;attendanceData=responses[2].status==="fulfilled"?responses[2].value:null;
    loadError=(responses[1].status!=="fulfilled"||responses[2].status!=="fulfilled")?"Présences indisponibles pour le moment.":"";loadingMeetings=false;
  }catch(error){
    if(email===me()&&sequence===loadSequence){loadError="Les réunions et présences ne peuvent pas être vérifiées pour le moment. Actualisez pour réessayer.";loadingMeetings=false;drawCard();}
    throw error;
  }
}
async function readMeetings(){
  var rows=[],offset=0;
  while(true){var result=await SB().from(TB()).select("key,value").like("key",PRE+"%").order("key").range(offset,offset+499);
    if(result.error)throw result.error;
    rows=rows.concat(result.data||[]);if(!result.data||result.data.length<500)return rows;offset+=500;
  }
}
async function readPointages(pattern){
  var rows=[],offset=0;
  while(true){var result=await SB().from(TB()).select("key,value").like("key",pattern).order("key").range(offset,offset+499);
    if(result.error)throw result.error;
    rows=rows.concat(result.data||[]);if(!result.data||result.data.length<500)return rows;offset+=500;
  }
}

/* ---------- Réunion en cours / prochaine ---------- */
function pick(){
  var n=Date.now();
  var cur=meets.filter(function(m){return n>=m.start&&n<Number(m.start)+m.dur*6e4});
  if(cur.length)return {m:cur[0],live:true};
  var nx=meets.filter(function(m){return m.start>n})[0];
  return nx?{m:nx,live:false}:null;
}
function statut(m,rec,email){
  var context=window.AfriAttendance.context(attendanceData,m.id,email);
  if(loadError)context.unavailable=true;
  return window.AfriAttendance.status(m,rec,context);
}

/* ---------- Carte « Réunion » sur l'accueil ---------- */
var MEET_ICON_SVG="<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 64 64\" width=\"64\" height=\"64\" role=\"img\" aria-label=\"AfriMeet\"><title>AfriMeet</title><style>.am-pulse{stroke-dasharray:1 1;animation:afSignal 3.6s ease-in-out infinite}.am-breathe{transform-origin:32px 32px;transform-box:view-box;animation:afLogoBreathe 3.6s ease-in-out infinite}@keyframes afSignal{0%,75%,100%{stroke-dasharray:.25 1}37.5%{stroke-dasharray:1 1}}@keyframes afLogoBreathe{0%,75%,100%{transform:scale(.84)}37.5%{transform:scale(1)}}@media(prefers-reduced-motion:reduce){.am-pulse,.am-breathe{animation:none}}</style><defs><linearGradient id=\"amEdge\" x2=\"1\" y2=\"1\"><stop stop-color=\"#67b82a\"/><stop offset=\"1\" stop-color=\"#23732a\"/></linearGradient><linearGradient id=\"amLens\" x1=\"0\" y1=\".85\" x2=\"1\" y2=\".12\"><stop stop-color=\"#205e26\"/><stop offset=\".48\" stop-color=\"#39872a\"/><stop offset=\"1\" stop-color=\"#d57306\"/></linearGradient></defs><g class=\"am-breathe\">\n\n<path d=\"M45 24 55 17Q57 16 57 19V45Q57 48 55 47L45 40Z\" fill=\"#ef8510\"/>\n<rect x=\"8\" y=\"15\" width=\"38\" height=\"34\" rx=\"17\" fill=\"url(#amLens)\" stroke=\"url(#amEdge)\" stroke-width=\"3.2\"/>\n<svg x=\"12\" y=\"21\" width=\"30\" height=\"23\" viewBox=\"24 56 645 480\" preserveAspectRatio=\"xMidYMid meet\"><path fill=\"#ffffff\" fill-rule=\"evenodd\" d=\"M232.2 56.8Q235 56 237.9 56.4L245 57.5Q248 58 251.1 58L258 58Q259 58 259.8 57.4L261.2 56.6Q262 56 263 56L265.6 56Q267 56 268.3 56.5L270.8 57.5Q272 58 272.6 59.1L273.4 60.9Q274 62 273.4 63.1L271.6 66Q271 67 271 68.1L271 69.9Q271 71 270.3 71.9L267.7 75.1Q267 76 265.9 76L263.8 76Q263 76 263 76.8L263 78.2Q263 79 263.8 79L275.2 79Q277 79 278.4 80.1L280.6 81.9Q282 83 283.8 83.3L294.1 84.7Q296 85 296.8 86.7L298.2 89.3Q299 91 300.7 91.8L303.3 93.2Q305 94 306.9 94L311.8 94Q314 94 315.7 95.4L318.9 98.1Q320 99 321.4 99L323.8 99Q325 99 325.3 97.9L325.7 96.1Q326 95 325.1 94.3L322.2 92.2Q322 92 322 91.7L322 91.3Q322 91 322 90.7L322 90.3Q322 90 322.2 89.8L324.9 87.8Q326 87 327.4 86.6L334 84.8Q337 84 340.1 84L346.1 84Q348 84 349.7 84.8L352.3 86.2Q354 87 355.1 88.5L359 94.2Q361 97 364.4 97.1L383.5 97.9Q387 98 389.1 100.8L395.2 108.9Q396 110 396 111.4L396 113.6Q396 115 395 116L392.4 118.6Q391 120 389 120.3L385.8 120.7Q384 121 382.6 122.1L380.4 123.9Q379 125 377.3 125.6L372 127.6Q371 128 371 129.1L371 131.4Q371 132 370.4 132.3L369.6 132.7Q369 133 369.1 133.6L369.7 138Q370 140 368.6 141.4L366.4 143.6Q365 145 363.4 146.1L352.9 153.1Q350 155 346.8 156.5L336.8 161.2Q335 162 335 164L335 167.1Q335 169 334.2 170.7L332.8 173.3Q332 175 332.4 176.8L334.4 185.3Q335 188 337.2 189.7L340.8 192.3Q343 194 345.8 193.7L352.4 193.1Q354 193 355.1 194.1L356.9 195.9Q358 197 358 198.6L358 201.6Q358 203 356.9 203.8L355.1 205.2Q354 206 353.8 207.4L353.3 211Q353 213 354.3 214.5L356.6 217.3Q358 219 359.9 220.1L365.2 223.3Q368 225 369.7 227.8L372.8 233.1Q374 235 371.8 235.3L366.8 235.9Q366 236 365.4 235.4L364.6 234.6Q364 234 363.2 234L334.5 232.2Q331 232 328 233.9L316.2 241.3Q315 242 315 243.4L315 245.6Q315 247 316 248L317.9 249.9Q319 251 319 252.6L319 256.8Q319 259 317.7 260.8L310.1 271.2Q308 274 307 277.4L304.7 285.7Q304 288 304.8 290.2L306.6 294.9Q307 296 307.8 296.8L309.2 298.2Q310 299 311.1 299.4L321.2 303.3Q323 304 324.4 305.4L326.8 307.8Q328 309 328.3 310.7L328.7 313.3Q329 315 327.9 316.3L325.4 319.3Q324 321 321.9 321.6L311.8 324.8Q311 325 311 325.8L311 327.7Q311 328 311.3 328L311.7 328Q312 328 312.3 328L312.7 328Q313 328 313.2 328.2L314.4 330.2Q315 331 314.8 332L314.3 334.6Q314 336 313.1 337.1L310.4 340.3Q309 342 306.9 342.6L297.4 345.1Q294 346 290.5 346L282.6 346Q281 346 279.9 344.9L278.1 343.1Q277 342 277 340.4L277 333.3Q277 332 276.4 330.9L275.6 329.1Q275 328 274.1 327.2L260.7 315.5Q259 314 257.9 312L255.7 308.2Q255 307 255 305.6L255 303.2Q255 302 255.8 301.2L257.2 299.8Q258 299 258 297.8L258 291.6Q258 290 259.1 288.9L261.2 286.8Q262 286 262 284.9L262 283.1Q262 282 261 281.5L259.1 280.6Q258 280 257.8 278.8L257.3 276.4Q257 275 256.2 273.8L253.7 270Q253 269 251.9 268.4L250.1 267.6Q249 267 247.7 267.1L232.3 267.9Q230 268 228.9 266L226.7 262.2Q226 261 224.9 260.2L223.1 258.8Q222 258 220.7 257.4L217.7 255.8Q216 255 214.1 254.8L209.1 254.2Q207 254 205 254.8L202 256.2Q200 257 198.4 258.4L195 261.3Q193 263 190.6 263.9L185.1 265.9Q182 267 178.8 266.5L162.8 264.3Q161 264 159.3 264.6L156.1 265.6Q155 266 154.2 266.8L152.8 268.2Q152 269 150.8 269.2L142.7 270.7Q141 271 139.3 270.4L136.7 269.6Q135 269 133.8 267.7L121.3 253.6Q119 251 115.8 249.5L108 245.9Q106 245 104.6 243.3L102.4 240.7Q101 239 100.7 236.8L100.2 232.6Q100 231 98.9 229.9L97.1 228.1Q96 227 94.6 226.3L83.9 221.4Q83 221 82.4 220.2L81.6 218.8Q81 218 81 217L81 211.5Q81 209 80.2 206.6L78.7 202.1Q78 200 79.7 198.6L82.3 196.4Q84 195 84.6 192.9L89.5 175.6Q90 174 90 172.3L90 169.7Q90 168 89.5 166.4L87.8 161.5Q87 159 87.3 156.4L87.7 151.8Q88 149 89.5 146.6L93.1 141Q95 138 97.5 135.5L103.9 129.1Q105 128 105.6 126.6L106.5 124.2Q107 123 108.1 122.4L109.9 121.6Q111 121 111.8 120.1L117.7 113.6Q120 111 123 109.3L131 104.7Q134 103 136.5 100.5L140.5 96.5Q143 94 143.7 90.6L145.3 82.4Q146 79 149.1 77.4L165.1 69Q167 68 168.4 66.3L170.6 63.7Q172 62 174.1 62.6L179.3 64.2Q182 65 184.8 65L189.2 65Q192 65 194.5 63.7L200.9 60.6Q204 59 207.5 59L222.1 59Q225 59 227.8 58.2Z\"/>\n<path fill=\"#ffffff\" fill-rule=\"evenodd\" d=\"M494.6 76.4Q496 75 498 75.3L501 75.7Q503 76 504.6 77.1L512.3 82.2Q515 84 518.1 85.1L522.9 86.9Q526 88 528.2 90.4L533.6 96.5Q535 98 536.7 99.1L539.8 101.2Q541 102 540.7 103.4L540.3 105.6Q540 107 538.6 107L536.4 107Q535 107 534 106L531.8 103.8Q531 103 529.9 103L527.3 103Q527 103 527 103.3L527 103.7Q527 104 527 104.3L527 104.7Q527 105 527.3 105L527.7 105Q528 105 528.3 105L528.7 105Q529 105 529.2 105.2L534.4 111.3Q535 112 535.8 112.3L537.2 112.7Q538 113 538.2 113.9L539.4 118Q540 120 542 120.6L548.8 122.6Q550 123 549.4 121.9L548.6 120.1Q548 119 546.9 118.4L542.6 116.3Q542 116 542.3 115.4L542.7 114.6Q543 114 543.6 114L554.1 114.8Q557 115 559.5 116.4L565.8 119.9Q566 120 566 120.3L566 120.7Q566 121 566 121.3L566 121.7Q566 122 566.2 122.2L569.6 124.9Q571 126 572 127.5L587 149.1Q589 152 590.6 155.1L594.4 162.9Q596 166 598 168.8L605 178.6Q606 180 606.6 181.7L607.8 185.4Q608 186 608.6 186.3L609.4 186.7Q610 187 610 187.6L610 189.9Q610 191 608.9 191.1L540.6 198.9Q540 199 539.7 199.6L539.3 200.4Q539 201 539.4 201.4L551.5 213.5Q554 216 556.9 217.9L565.1 223.4Q566 224 566 225.1L566 226.9Q566 228 565.1 228.7L545.4 245Q543 247 540.2 248.4L534.4 251.3Q533 252 531.9 253.1L530.1 254.9Q529 256 527.5 256.6L521 259.2Q519 260 517.3 261.4L514.1 264.1Q513 265 511.6 265L509.4 265Q508 265 507 264.1L500.1 258Q499 257 497.6 256.4L495.4 255.6Q494 255 493.3 253.7L491.1 249.2Q490 247 488.1 245.4L482.7 240.6Q482 240 481.7 239.2L481.3 237.8Q481 237 480.1 237L475.8 237Q475 237 474.4 237.6L473.6 238.4Q473 239 473.1 239.8L473.7 243.3Q474 245 475.3 246.1L479 249.3Q481 251 482 253.4L484.3 259.2Q485 261 486.4 262.4L489 265Q490 266 491.4 266L493.8 266Q495 266 495.8 266.8L497.2 268.2Q498 269 497.7 270.1L497.3 271.9Q497 273 495.9 273.4L492.1 274.6Q491 275 490.2 275.8L488.8 277.2Q488 278 486.8 277.9L482.2 277.3Q480 277 478.5 275.3L473.6 269.7Q473 269 472.2 268.7L470.8 268.3Q470 268 469.5 267.3L461.3 255Q460 253 458.3 251.3L454.6 247.6Q454 247 453.2 247L451.8 247Q451 247 450.5 247.7L446.6 253.7Q445 256 442.2 256L437.3 256Q435 256 433 254.9L429.9 253.1Q428 252 425.8 252L422.2 252Q420 252 418.3 253.4L414.6 256.5Q414 257 414 257.8L414 259.2Q414 260 414.8 260.3L416.2 260.7Q417 261 416.6 261.8L415.5 264Q415 265 413.9 265L412.1 265Q411 265 410 265.4L399.2 269.7Q396 271 393.4 273.4L385.2 280.8Q385 281 384.7 281L384.3 281Q384 281 383.7 281L383.3 281Q383 281 383 281.3L383 283.2Q383 284 383.6 284.6L385.3 286.3Q386 287 385.4 287.8L384.6 289.2Q384 290 383 290.3L377.6 291.8Q377 292 376.7 292.6L376.3 293.4Q376 294 375.4 294.3L366 299Q364 300 361.8 300L357.2 300Q356 300 355.2 299.2L353.8 297.8Q353 297 351.8 297.1L339.2 298.6Q336 299 334.3 296.2L331 290.7Q330 289 328 289L323.6 289Q323 289 322.7 289.6L322.3 290.4Q322 291 321.4 290.8L319.1 290.3Q318 290 317.9 288.8L317.2 278.5Q317 275 319.2 272.3L326.8 262.7Q329 260 329 256.5L329 248.2Q329 247 329.8 246.2L331.2 244.8Q332 244 333.1 243.5L334.9 242.6Q336 242 337.3 242L345.6 242Q348 242 350.2 242.8L353.8 244.2Q356 245 358.4 245.4L372.7 247.6Q375 248 377.2 247.4L380.8 246.6Q383 246 383.6 243.8L384.8 238.6Q385 238 385.6 237.7L386.4 237.3Q387 237 387.3 236.4L389.9 230.5Q391 228 388.9 226.3L369.7 210.5Q369 210 369 209.2L369 207.8Q369 207 369.6 206.4L372.6 203.4Q374 202 376 202.2L381.4 202.9Q382 203 382.3 203.6L382.7 204.4Q383 205 383.6 205L390.8 205Q392 205 391.7 203.9L391.2 201.8Q391 201 391.6 200.4L392.4 199.6Q393 199 393.7 199.4L397.9 201.5Q399 202 399.8 201.2L401.2 199.8Q402 199 403.2 198.8L407 198.3Q409 198 409.5 196.1L410.6 192.3Q411 191 412.4 191L414.6 191Q416 191 417.1 190.2L422.1 186.7Q423 186 424.1 186L425.9 186Q427 186 427.6 185.1L430.5 180.7Q431 180 431.8 180L433.2 180Q434 180 434.7 179.5L436.9 177.8Q438 177 439.4 177L445.8 177Q448 177 449.4 175.3L452 172.3Q453 171 452.2 169.6L450.8 167.4Q450 166 450 164.4L450 155.4Q450 154 451.1 153.2L453.1 151.7Q454 151 455.1 151L456.9 151Q458 151 458.9 151.7L461.6 153.9Q463 155 462.3 156.6L459.8 162.2Q459 164 461 164.3L464 164.7Q466 165 464.9 166.6L463.1 169.3Q462 171 463.8 172L468.7 174.7Q471 176 473.5 175.2L478.5 173.5Q480 173 481.1 174.1L483 176Q484 177 485.4 177L487.6 177Q489 177 490.1 176.2L496.1 171.7Q497 171 498.1 171L499.9 171Q501 171 501.8 171.8L503.2 173.2Q504 174 505.2 174L507.8 174Q509 174 509.8 173.2L511.2 171.8Q512 171 511.9 169.8L511.1 160.2Q511 159 511.8 158.2L513.2 156.8Q514 156 515.1 156L516.9 156Q518 156 518.9 156.7L521.2 158.4Q522 159 522.8 158.4L524.8 157.2Q525 157 525 156.7L525 156.3Q525 156 525 155.7L525 155.3Q525 155 524.8 154.8L518.5 149.3Q517 148 517 146L517 143Q517 141 515.2 140.2L512 138.8Q510 138 509.2 136L507.6 132.5Q507 131 505.9 129.9L503.8 127.8Q503 127 504.1 126.7L505.9 126.3Q507 126 506.7 124.9L506.2 122.6Q506 122 506.6 121.7L507.4 121.3Q508 121 508.2 120.4L510.6 114Q511 113 511 111.9L511 110.1Q511 109 510 108.4L507 106.6Q506 106 504.9 106L503.1 106Q502 106 501.3 106.9L499.8 108.9Q499 110 499 111.4L499 113.6Q499 115 497.8 115.7L492.5 118.6Q490 120 490 122.9L490 133Q490 134 490.6 134.8L491.4 136.2Q492 137 493 137.2L496.1 137.8Q497 138 497.3 138.8L497.7 140.2Q498 141 497.4 141.6L495.8 143.2Q495 144 495 145.1L495 146.9Q495 148 494 148.5L492.1 149.4Q491 150 490.8 151.2L489.5 159.2Q489 162 486.2 162.6L480.2 163.8Q479 164 478.4 165.1L477.4 167.2Q477 168 476.2 168L474.8 168Q474 168 473.5 167.3L471.8 165.1Q471 164 472.4 163.7L475.1 163.2Q476 163 476.3 162.2L476.7 160.8Q477 160 476.2 159.7L474.8 159.3Q474 159 473.4 158.3L470.4 154.7Q469 153 468.1 151L464.4 142.8Q464 142 463.2 141.7L461.8 141.3Q461 141 460.5 141.7L459.6 143.2Q459 144 458 144L453.3 144Q452 144 450.9 144.6L448.8 145.6Q448 146 447.2 146L445.8 146Q445 146 444.4 145.4L442.8 143.8Q442 143 442.2 141.8L442.7 138.6Q443 137 441.9 135.9L440.1 134.1Q439 133 439 131.4L439 124Q439 123 439.8 122.4L441.2 121.6Q442 121 441.8 120L441.3 118.1Q441 117 441.9 116.3L443.9 114.8Q445 114 446.4 114L449.2 114Q450 114 450.6 113.4L451.4 112.6Q452 112 452.1 111.2L452.9 106.8Q453 106 453.8 106L455.2 106Q456 106 455.9 106.8L455 111.7Q455 112 455.3 112L455.7 112Q456 112 456.3 112L456.7 112Q457 112 457.2 111.8L459.3 110.5Q460 110 459.7 109.2L459.3 107.8Q459 107 459.8 107L461.2 107Q462 107 462.7 106.5L464.9 104.8Q466 104 465.6 102.7L464.6 99.7Q464 98 465.5 97L474.8 91.2Q475 91 475 90.7L475 90.3Q475 90 475 89.7L475 89.3Q475 89 474.8 88.8L472.8 87.6Q472 87 472.2 86L472.7 84.1Q473 83 474.2 83L480.2 83Q482 83 482.6 81.3L483.9 77.3Q484 77 484.3 77L484.7 77Q485 77 485.3 77L485.7 77Q486 77 486.2 77.2L487.5 79.3Q488 80 488.8 80L490.2 80Q491 80 491.6 79.4ZM522.6 137.9Q522 138 521.4 138.3L520.6 138.7Q520 139 520.3 139.5L521.4 141.2Q522 142 523 142L531.7 142Q532 142 532.3 142L532.7 142Q533 142 533.3 142L533.7 142Q534 142 534 141.7L534 141.3Q534 141 534 140.7L534 140.3Q534 140 533.7 140L531.1 140Q530 140 529.2 139.2L527.8 137.8Q527 137 525.8 137.2Z\"/>\n<path fill=\"#ffffff\" fill-rule=\"evenodd\" d=\"M661.6 191.2Q663 191 664.4 191L666.6 191Q668 191 668.3 192.4L668.7 194.6Q669 196 668.6 197.4L635.3 308Q635 309 634.2 308.4L632.8 307.6Q632 307 631.6 306.1L629.1 300.5Q628 298 626.3 295.8L616.9 284.2Q616 283 615.4 281.6L614.3 278.7Q614 278 613.4 277.4L612.6 276.6Q612 276 611.2 276L608.6 276Q608 276 607.7 276.6L607.3 277.4Q607 278 606.4 278.2L602 279.4Q600 280 598.2 281L566.7 297.6Q566 298 565.2 298L563.8 298Q563 298 562.2 298.4L526.8 315.6Q526 316 525.2 316L523.8 316Q523 316 522.2 316.4L506.1 324.4Q503 326 499.7 327.1L483.3 332.9Q480 334 476.8 335.5L454.6 345.7Q454 346 453.4 345.7L452.6 345.3Q452 345 452.6 344.7L475.8 333.5Q479 332 481.8 329.9L501 316Q501 316 501 316L491.4 318.2Q488 319 484.8 320.4L443.2 338.6Q440 340 436.7 341.1L402.7 352.7Q402 353 401.4 353.6L400.6 354.4Q400 355 399.2 355L397.1 355Q396 355 395 355.5L388.8 358.6Q386 360 383 360.8L361.8 366.8Q361 367 360.4 367.6L359.6 368.4Q359 369 358.2 369.2L292.4 387.1Q289 388 285.6 388.6L254 394.4Q251 395 247.9 395L243.1 395Q240 395 237 395.5L226.4 397.4Q223 398 219.5 398.1L174.5 399.9Q171 400 167.5 399.6L118.5 394.4Q115 394 111.6 393.1L99.4 389.9Q96 389 92.8 387.7L77.2 381.3Q74 380 71.1 378.1L62.2 372.4Q60 371 58.3 369L54.2 364.2Q54 364 53.7 364L53.3 364Q53 364 52.7 364L52.3 364Q52 364 51.8 363.8L47.4 357.1Q46 355 44.3 353L41.7 350Q40 348 39.1 345.6L37.1 340.1Q36 337 36 333.7L36 311.5Q36 308 37.4 304.8L42.6 292.2Q44 289 46.3 286.4L63.6 266.5Q64 266 64.3 266.6L64.7 267.4Q65 268 64.6 268.5L60.7 273.8Q59 276 58.1 278.6L53.2 292.7Q52 296 52 299.5L52 314Q52 316 52.6 318L53.4 321Q54 323 55 324.8L60.3 334Q62 337 64.8 339.1L80.2 350.9Q83 353 86.3 354.1L114.7 363.9Q118 365 121.5 365.5L158.5 370.5Q162 371 165.5 371L212.5 371Q216 371 219.5 370.6L256.5 366.4Q260 366 263.4 365.3L317.6 353.7Q321 353 324.3 351.9L390.7 331.1Q394 330 397.3 328.7L454.7 306.3Q458 305 461.1 303.5L521.4 274.3Q522 274 522.3 273.4L522.7 272.6Q523 272 523.6 271.7L536.6 265.7Q538 265 539.1 263.9L540.9 262.1Q542 261 543.5 260.5L547.4 259.2Q548 259 548.3 258.4L548.7 257.6Q549 257 549.6 256.7L569.9 245.7Q573 244 575.9 242.1L593 230.6Q594 230 593.7 228.9L593.3 227.1Q593 226 592 225.4L566.5 209.9Q565 209 563.6 207.9L560.2 205.2Q560 205 560 204.7L560 204.3Q560 204 560 203.7L560 203.3Q560 203 560.3 203Z\"/>\n<path fill=\"#ffffff\" fill-rule=\"evenodd\" d=\"M607.5 276.4Q608 276 608.6 276.3L609.4 276.7Q610 277 609.5 277.3L606.4 279.2Q605 280 604.1 281.4L601.2 285.8Q601 286 600.7 286L600.3 286Q600 286 599.7 286L599.3 286Q599 286 598.8 286.2L571.2 312.8Q571 313 570.7 313L570.3 313Q570 313 569.7 313L569.3 313Q569 313 568.8 313.2L547.1 332Q546 333 544.6 333.6L541.9 334.6Q541 335 540.4 335.8L539.6 337.2Q539 338 538.1 338.5L531.1 342.3Q528 344 525.3 346.2L519.1 351.3Q517 353 514.5 354.1L510.5 355.9Q508 357 505.8 358.7L500.9 362.5Q499 364 496.8 364.8L491.6 366.8Q491 367 490.7 367.6L490.3 368.4Q490 369 489.4 369.1L486.4 369.7Q485 370 483.8 370.7L470.1 378.3Q467 380 463.7 381.3L415.8 399.7Q415 400 414.2 399.7L412.8 399.3Q412 399 412.8 398.6L460.4 375.3Q461 375 461.3 374.4L461.7 373.6Q462 373 462.6 372.7L472.5 367.7Q474 367 474.8 365.6L476.5 362.8Q477 362 476.2 361.7L474.8 361.3Q474 361 473.2 361.4L426.1 385.4Q423 387 419.8 388.3L364.2 410.7Q361 412 357.7 413.1L313.3 427.9Q310 429 306.6 429.8L253.4 443.2Q250 444 246.5 444.4L196.5 450.6Q193 451 189.5 451L151.5 451Q148 451 144.5 450.4L108.5 444.6Q105 444 101.7 442.7L77.3 433.3Q74 432 71 430.2L54 419.8Q51 418 48.7 415.3L34.6 398.9Q33 397 31.9 394.8L30.1 391.2Q29 389 28.4 386.6L24.9 373.4Q24 370 24 366.5L24 352.9Q24 350 24.6 347.2L25.9 340.3Q26 340 26.3 340L26.7 340Q27 340 27.3 340L27.7 340Q28 340 28.1 340.3L30.4 352.6Q31 356 32.8 359L40.2 371Q42 374 44.8 376.1L61.2 388.9Q64 391 67.2 392.5L81.8 399.5Q85 401 88.4 402L112.6 409Q116 410 119.5 410.4L151.5 414.6Q155 415 158.5 414.9L212.5 414.1Q216 414 219.5 413.6L252.5 409.4Q256 409 259.4 408.3L286.6 402.7Q290 402 293.4 401.1L347.6 385.9Q351 385 354.3 383.9L379.7 375.1Q383 374 386.3 372.7L430.7 355.3Q434 354 437.1 352.4L450.2 345.4Q451 345 451.8 345.3L453.2 345.7Q454 346 454.8 345.7L461.9 343.1Q465 342 467.9 340.5L478.5 334.8Q480 334 481.7 333.7L484.6 333.2Q486 333 487.1 332.2L488.9 330.8Q490 330 491.3 329.5L522.7 317.3Q526 316 529.1 314.4L539.9 308.6Q543 307 546.3 305.7L562.7 299.3Q566 298 569.1 296.4L599.3 280.4Q600 280 600.8 280L602.2 280Q603 280 603.7 279.5Z\"/>\n<path fill=\"#ffffff\" fill-rule=\"evenodd\" d=\"M485.7 376.1Q486 376 486.3 376L486.7 376Q487 376 487.3 376L487.7 376Q488 376 488 376.3L488 376.7Q488 377 488 377.3L488 377.7Q488 378 487.8 378.2L478 390.6Q476 393 476.6 396.1L477.7 402.6Q478 404 478 405.4L478 408Q478 409 477.4 409.8L476.6 411.2Q476 412 476 413L476 422.5Q476 426 473.3 428.2L467.7 432.8Q465 435 461.9 436.7L445.1 445.9Q443 447 441.3 448.7L438.7 451.3Q437 453 437.8 455.2L439.9 461.1Q441 464 441 467.1L441 472.8Q441 475 439.6 476.7L437.4 479.3Q436 481 433.9 481.6L422.8 484.8Q422 485 421.4 485.6L420.6 486.4Q420 487 420 487.8L420 492.8Q420 495 418.6 496.7L411.8 504.8Q410 507 407.5 508.4L403.5 510.6Q401 512 399.1 514.1L394.3 519.4Q392 522 389.1 523.9L382.4 528.4Q380 530 377.2 530.8L372.8 532.2Q370 533 367.1 533L354.9 533Q353 533 351.3 533.8L348.7 535.2Q347 536 345.1 535.7L342 535.3Q340 535 338.4 533.9L335.7 532.1Q334 531 334 529L334 519.6Q334 518 333.2 516.6L331.8 514.4Q331 513 330.1 511.6L327.4 507.2Q326 505 324.1 503.1L319.5 498.5Q317 496 316.2 492.6L311.8 474.4Q311 471 308.9 468.2L299 455.3Q298 454 298 452.3L298 449.4Q298 448 298.8 446.9L300.2 445.1Q301 444 302.3 443.4L305.3 441.8Q307 441 308.9 440.7L316.5 439.5Q320 439 323.4 438L343.6 432Q347 431 350.3 429.9L398.7 413.1Q402 412 405.3 410.7L449.7 393.3Q453 392 456.1 390.5Z\"/>\n<path fill=\"#ffffff\" fill-rule=\"evenodd\" d=\"M508.8 416.2Q509 416 509.3 416L509.7 416Q510 416 510.3 416L510.7 416Q511 416 511.1 416.2L513.2 419.6Q514 421 514.1 422.6L514.7 429.1Q515 432 513.6 434.5L511.4 438.5Q510 441 509.1 443.7L503.1 460.7Q502 464 500.4 467.1L496.2 475.7Q495 478 493.3 480L489.8 484Q489 485 487.9 485.6L486.1 486.4Q485 487 483.7 487L477.6 487Q477 487 476.4 486.7L475.6 486.3Q475 486 474.8 485.4L472.8 481Q472 479 471.8 476.9L471.2 469.8Q471 468 471.6 466.3L472.4 463.7Q473 462 474 460.6L478.9 453.8Q481 451 481.3 447.5L481.9 439.8Q482 438 483.1 436.6L484.9 434.4Q486 433 487.7 432.3L496.7 428.5Q498 428 498.8 426.9L500.8 424.2Q501 424 501.3 424L501.7 424Q502 424 502.3 424L502.7 424Q503 424 503.2 423.8Z\"/>\n<path fill=\"#ffffff\" fill-rule=\"evenodd\" d=\"M382.9 131.8Q384 131 385.2 131.7L389.3 134Q391 135 393 134.7L396.8 134.2Q398 134 398.8 134.8L400.2 136.2Q401 137 401.3 138.1L402.6 142.7Q403 144 402.2 145.1L400.5 147.3Q400 148 399.2 148.3L397.3 148.9Q397 149 397 149.3L397 149.7Q397 150 397 150.3L397 150.7Q397 151 397.2 151.2L399.9 155.4Q401 157 401.3 159L401.7 162Q402 164 403.4 165.4L406.2 168.2Q407 169 407 170.1L407 171.9Q407 173 408 173.6L410.6 175.2Q412 176 412.8 177.4L414.5 180.1Q415 181 414.4 181.8L413.6 183.2Q413 184 412 184.2L410.1 184.7Q409 185 408.6 186.1L407.6 188.6Q407 190 405.5 190.1L385 191.8Q383 192 381 192.3L377.4 192.8Q376 193 374.9 193.8L372.7 195.5Q372 196 371.2 195.7L369.8 195.3Q369 195 369 194.1L369 192.1Q369 191 369.8 190.2L371.9 188.1Q373 187 374.6 186.8L382.7 186Q383 186 383 185.7L383 185.3Q383 185 383 184.7L383 184.3Q383 184 382.7 184L382.3 184Q382 184 381.7 184L381.3 184Q381 184 380.9 183.8L378.8 180.4Q378 179 379 177.7L387.5 166.7Q388 166 388 165.2L388 163.6Q388 163 387.4 162.7L386.6 162.3Q386 162 386 161.4L386 157.7Q386 156 384.7 154.9L381.6 152.3Q380 151 378 150.4L373.8 149.2Q373 149 373.6 148.4L374.4 147.6Q375 147 375 146.2L375 143.3Q375 143 375.3 143L375.7 143Q376 143 376.3 143L376.7 143Q377 143 377.1 142.8L379.4 139Q380 138 380 136.9L380 135.1Q380 134 380.9 133.3Z\"/>\n<path fill=\"#ffffff\" fill-rule=\"evenodd\" d=\"M80.8 271.2Q81 271 81.3 271L81.7 271Q82 271 82.3 271L82.7 271Q83 271 83 271.3L83 271.7Q83 272 83 272.3L83 272.7Q83 273 82.8 273.2L81.6 274.4Q81 275 80.8 275.8L77.8 287.6Q77 291 76.8 294.5L76.2 306.5Q76 310 76.8 313.4L80.2 327.6Q81 331 83 333.9L93.8 349.3Q95 351 93 350.2L90 348.8Q88 348 86.1 347L80.1 344.1Q78 343 76.3 341.3L73.7 338.7Q72 337 71.1 334.8L65.4 321.2Q64 318 64 314.5L64 308.5Q64 305 65 301.6L67 294.4Q68 291 69.9 288.1Z\"/>\n<path fill=\"#ffffff\" fill-rule=\"evenodd\" d=\"M372.7 152.6Q373 152 373.2 152.6L373.7 154.9Q374 156 373 156.5L371.1 157.4Q370 158 370.1 159.2L370.9 166.4Q371 167 370.4 167.3L369.6 167.7Q369 168 369 168.6L369 170.9Q369 172 368.4 172.9L366.1 176.3Q365 178 363 178.4L352.6 180.6Q351 181 349.3 181L346 181Q345 181 344.2 180.4L342.7 179.5Q342 179 341.7 178.2L341.3 176.8Q341 176 341.7 175.4L347.7 170.1Q349 169 348.7 167.3L348.2 164Q348 163 348.6 162.2L349.4 160.8Q350 160 351 160.2L354.3 160.7Q356 161 357.3 159.9L362.3 155.5Q364 154 366.2 154L371.4 154Q372 154 372.3 153.4Z\"/>\n<path fill=\"#ffffff\" fill-rule=\"evenodd\" d=\"M449.4 258.6Q450 258 450.7 258.4L452.2 259.4Q453 260 452.8 261L452.3 264.3Q452 266 453.3 267.1L456.3 269.6Q458 271 457.9 273.2L457.1 284.5Q457 286 455.6 286.6L453.3 287.5Q452 288 450.6 288.3L448.4 288.7Q447 289 446.7 287.6L445.6 283.2Q445 281 445 278.7L445 271.4Q445 270 446.1 269.2L447.9 267.8Q449 267 448.8 265.6L448.1 260.8Q448 260 448.6 259.4Z\"/>\n<path fill=\"#ffffff\" fill-rule=\"evenodd\" d=\"M434.1 103.6Q435 103 436.1 103L438.4 103Q439 103 439.3 103.6L439.7 104.4Q440 105 439.6 105.4L437.8 107.2Q437 108 435.9 108L434.1 108Q433 108 431.9 108.3L429.3 108.9Q429 109 429 108.7L429 108.3Q429 108 429 107.7L429 107.3Q429 107 429.2 106.8Z\"/>\n<path fill=\"#ffffff\" fill-rule=\"evenodd\" d=\"M411.2 276.8Q412 276 413 276.7L415.8 278.8Q416 279 416 279.3L416 279.7Q416 280 416 280.3L416 280.7Q416 281 415.8 281.2L413.8 282.4Q413 283 412 282.8L409.8 282.2Q409 282 409 281.2L409 279.8Q409 279 409.6 278.4Z\"/>\n<path fill=\"#ffffff\" fill-rule=\"evenodd\" d=\"M418.4 63.1Q419 62 420.2 62.5L422.8 63.5Q424 64 423.4 65.1L422.6 66.9Q422 68 420.8 67.5L418.2 66.5Q417 66 417.6 64.9Z\"/>\n<path fill=\"#ffffff\" fill-rule=\"evenodd\" d=\"M402.7 116.1Q403 116 403.3 116L403.7 116Q404 116 404.3 116L404.7 116Q405 116 405 116.3L405 118.2Q405 119 404.2 119.4L401.9 120.5Q401 121 400.4 120.2L399.6 118.8Q399 118 399.9 117.5Z\"/></svg>\n<path d=\"M10.229 19.362L8.951 18.399\" fill=\"none\" stroke=\"#4e9c2f\" stroke-width=\"2.15\" stroke-linecap=\"round\" class=\"am-pulse\" pathLength=\"1\"/><path d=\"M10.229 44.638L8.951 45.601\" fill=\"none\" stroke=\"#f28b0f\" stroke-width=\"2.15\" stroke-linecap=\"round\" class=\"am-pulse\" pathLength=\"1\"/><path d=\"M14.071 15.452L12.778 13.797\" fill=\"none\" stroke=\"#4e9c2f\" stroke-width=\"2.15\" stroke-linecap=\"round\" class=\"am-pulse\" pathLength=\"1\"/><path d=\"M14.071 48.548L12.778 50.203\" fill=\"none\" stroke=\"#f28b0f\" stroke-width=\"2.15\" stroke-linecap=\"round\" class=\"am-pulse\" pathLength=\"1\"/><path d=\"M18.795 12.669L17.779 10.276\" fill=\"none\" stroke=\"#4e9c2f\" stroke-width=\"2.15\" stroke-linecap=\"round\" class=\"am-pulse\" pathLength=\"1\"/><path d=\"M18.795 51.331L17.779 53.724\" fill=\"none\" stroke=\"#f28b0f\" stroke-width=\"2.15\" stroke-linecap=\"round\" class=\"am-pulse\" pathLength=\"1\"/><path d=\"M24.077 11.204L23.632 8.036\" fill=\"none\" stroke=\"#4e9c2f\" stroke-width=\"2.15\" stroke-linecap=\"round\" class=\"am-pulse\" pathLength=\"1\"/><path d=\"M24.077 52.796L23.632 55.964\" fill=\"none\" stroke=\"#f28b0f\" stroke-width=\"2.15\" stroke-linecap=\"round\" class=\"am-pulse\" pathLength=\"1\"/><path d=\"M29.559 11.157L30.022 7.385\" fill=\"none\" stroke=\"#4e9c2f\" stroke-width=\"2.15\" stroke-linecap=\"round\" class=\"am-pulse\" pathLength=\"1\"/><path d=\"M29.559 52.843L30.022 56.615\" fill=\"none\" stroke=\"#f28b0f\" stroke-width=\"2.15\" stroke-linecap=\"round\" class=\"am-pulse\" pathLength=\"1\"/><path d=\"M34.867 12.529L36.515 8.450\" fill=\"none\" stroke=\"#4e9c2f\" stroke-width=\"2.15\" stroke-linecap=\"round\" class=\"am-pulse\" pathLength=\"1\"/><path d=\"M34.867 51.471L36.515 55.550\" fill=\"none\" stroke=\"#f28b0f\" stroke-width=\"2.15\" stroke-linecap=\"round\" class=\"am-pulse\" pathLength=\"1\"/><path d=\"M39.638 15.229L42.647 11.235\" fill=\"none\" stroke=\"#4e9c2f\" stroke-width=\"2.15\" stroke-linecap=\"round\" class=\"am-pulse\" pathLength=\"1\"/><path d=\"M39.638 48.771L42.647 52.765\" fill=\"none\" stroke=\"#f28b0f\" stroke-width=\"2.15\" stroke-linecap=\"round\" class=\"am-pulse\" pathLength=\"1\"/><path d=\"M43.548 19.071L47.882 15.685\" fill=\"none\" stroke=\"#4e9c2f\" stroke-width=\"2.15\" stroke-linecap=\"round\" class=\"am-pulse\" pathLength=\"1\"/><path d=\"M43.548 44.929L47.882 48.315\" fill=\"none\" stroke=\"#f28b0f\" stroke-width=\"2.15\" stroke-linecap=\"round\" class=\"am-pulse\" pathLength=\"1\"/></g></svg>";
var MEET_ICON_URI="data:image/svg+xml,"+encodeURIComponent(MEET_ICON_SVG);
// The whole frosted card has a decorative, non-interactive textile layer.
var MEET_ICON=MEET_ICON_SVG
  .replace('<svg xmlns=', '<svg class="am-card-icon" aria-hidden="true" focusable="false" style="width:clamp(72px,11vw,84px);height:clamp(72px,11vw,84px);display:block;flex:none" xmlns=')
  .replace(/<style>[\s\S]*?<\/style>/,`<style>
    /* Match exactly the identity capsule's simple glass material, not its pill shape. */
    #meetCard .mt-card{
      position:relative;isolation:isolate;
      background:linear-gradient(155deg,var(--af-id-glass-light,rgba(255,255,255,.24)) 0%,transparent 34%,transparent 72%,var(--af-id-glass-low,rgba(17,55,43,.07)) 100%),color-mix(in srgb,var(--card) 30%,transparent)!important;
      border:1px solid var(--af-id-glass-rim,rgba(255,255,255,.58))!important;
      box-shadow:0 6px 24px #102f221a,inset 0 1px 0 #ffffff40,inset 0 -1px 3px #26483519!important;
      -webkit-backdrop-filter:blur(10px) saturate(150%)!important;backdrop-filter:blur(10px) saturate(150%)!important
    }
    :root[data-theme="dark"] #meetCard,body.af-night #meetCard,body.afv-night #meetCard{
      --af-id-glass-light:rgba(222,255,247,.13);--af-id-glass-low:rgba(0,0,0,.17);--af-id-glass-rim:rgba(226,255,248,.26)
    }
    @media(prefers-reduced-transparency:reduce),(forced-colors:active),(prefers-contrast:more){
      #meetCard .mt-card{background:var(--card)!important;border-color:var(--line)!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
      #meetCard .mt-card>.am-card-pagne{display:none!important}
    }
    #meetCard .mt-card>.am-card-pagne{
      position:absolute;inset:0;border-radius:inherit;z-index:-1;pointer-events:none;
      --am-pagne-light:url("/assets/storefront/pagne-010a02575755160a.webp");
      --am-pagne-dark:url("/assets/storefront/pagne-9f34a973a909a93d.webp");
      background:linear-gradient(rgba(248,251,242,.66),rgba(248,251,242,.66)),var(--am-pagne-light) center/cover no-repeat;
      opacity:0;animation:afMeetPagneBreathe 3.6s ease-in-out infinite
    }
    /* The original Marketplace palette: three light and four dark textiles. */
    #meetCard .am-card-pagne[data-pagne-light="1"]{--am-pagne-light:url("/assets/storefront/pagne-b0a3d7253c24628c.webp")}
    #meetCard .am-card-pagne[data-pagne-light="2"]{--am-pagne-light:url("/assets/storefront/pagne-161b087da574f1de.webp")}
    #meetCard .am-card-pagne[data-pagne-dark="1"]{--am-pagne-dark:url("/assets/storefront/pagne-dfb3d0eb0226c9c0.webp")}
    #meetCard .am-card-pagne[data-pagne-dark="2"]{--am-pagne-dark:url("/assets/storefront/pagne-b762e9fdcbe59ef2.webp")}
    #meetCard .am-card-pagne[data-pagne-dark="3"]{--am-pagne-dark:url("/assets/storefront/pagne-f17c616ce378f1b1.webp")}
    :root[data-theme="dark"] #meetCard .mt-card>.am-card-pagne,:root:not([data-theme="light"]) body.afv-night #meetCard .mt-card>.am-card-pagne{
      background:linear-gradient(rgba(14,32,22,.58),rgba(14,32,22,.58)),var(--am-pagne-dark) center/cover no-repeat
    }
    @media(prefers-color-scheme:dark){
      :root:not([data-theme="light"]) #meetCard .mt-card>.am-card-pagne{
        background:linear-gradient(rgba(14,32,22,.58),rgba(14,32,22,.58)),var(--am-pagne-dark) center/cover no-repeat
      }
    }
    #meetCard .am-card-icon,#meetCard .am-card-icon svg{filter:none}
    #meetCard .am-card-icon .am-pulse{stroke-dasharray:1 1;animation:afSignal 3.6s ease-in-out infinite}
    #meetCard .am-card-icon .am-breathe{transform-origin:32px 32px;transform-box:view-box;animation:afLogoBreathe 3.6s ease-in-out infinite}
    @keyframes afSignal{0%,75%,100%{stroke-dasharray:.25 1}37.5%{stroke-dasharray:1 1}}
    @keyframes afLogoBreathe{0%,75%,100%{transform:scale(.84)}37.5%{transform:scale(1)}}
    @keyframes afMeetPagneBreathe{0%,75%,100%{opacity:0}37.5%{opacity:.22}}
    @media(prefers-reduced-motion:reduce){
      #meetCard .am-card-icon .am-pulse,#meetCard .am-card-icon .am-breathe{animation:none}
      #meetCard .mt-card>.am-card-pagne{animation:none;display:none}
    }
  </style>`)
  .replace(/amEdge/g,"afMeetCardEdge").replace(/amLens/g,"afMeetCardLens");
var cardDeadline=0, countdownStart=0;
function countdownValues(start){
  var seconds=Math.max(0,Math.ceil((start-Date.now())/1000));
  if(seconds>=86400)return [Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60].map(function(v){return String(v).padStart(2,"0")});
  return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(function(v){return String(v).padStart(2,"0")});
}
function countdownMarkup(start){
  var labels=start-Date.now()>=86400000?["jours","heures","minutes"]:["heures","minutes","secondes"];
  return '<span class="mt-countdown" role="timer" aria-label="Temps avant la réunion" data-countdown-start="'+start+'">'+countdownValues(start).map(function(value,i){
    return '<span class="mt-unit"><strong data-mt-digit="'+i+'">'+value+'</strong><small>'+labels[i]+'</small></span>';
  }).join("")+'</span>';
}
function tickCard(){
  if(document.hidden)return;
  if(cardDeadline&&(!me()||Date.now()>=cardDeadline)){drawCard();}
  document.querySelectorAll("[data-countdown-start]").forEach(function(node){
    var start=Number(node.dataset.countdownStart);if(!start)return;
    countdownValues(start).forEach(function(value,i){
      var digit=node.querySelector('[data-mt-digit="'+i+'"]');
      if(!digit||digit.textContent===value)return;
      digit.textContent=value;
      if(digit.animate&&window.matchMedia&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
        digit.animate([{opacity:.55,transform:"translateY(-3px)"},{opacity:1,transform:"translateY(0)"}],{duration:200,easing:"ease-out"});
    });
  });
}
// Switch fabrics on the opacity animation's iteration boundary, when it is invisible.
function bindCardPagne(host){
  var pagne=host.querySelector&&host.querySelector(".am-card-pagne");
  if(!pagne)return;
  pagne.addEventListener("animationiteration",function(e){
    if(e.animationName!=="afMeetPagneBreathe"||e.target!==pagne)return;
    pagne.dataset.pagneLight=String((Number(pagne.dataset.pagneLight||0)+1)%3);
    pagne.dataset.pagneDark=String((Number(pagne.dataset.pagneDark||0)+1)%4);
  });
}
function drawCard(){
  var host=$("meetCard");
  if(!host){
    host=document.createElement("div");host.id="meetCard";
    var br=document.querySelector("#view-home .brand"),home=$("view-home");
    if(br)br.after(host);else if(home)home.prepend(host);else return;
  }
  cardDeadline=0;countdownStart=0;
  if(!me()){host.innerHTML="";return}
  var p=pick(),sub=loadingMeetings&&!meets.length?"Chargement des réunions…":loadError&&!p?"Réunions indisponibles pour le moment.":"Aucune réunion programmée",action=loadError&&!p?'<button type="button" class="mt-btn" id="meetRetry">Réessayer</button>':"";
  if(p){
    var start=Number(p.m.start);
    if(p.live){
      cardDeadline=start+p.m.dur*60000;
      sub='<span class="mt-dot"></span>En cours : '+esc(p.m.title)+' · '+fh(start)+' – '+fh(cardDeadline)+(atts[ATT+p.m.id+":"+me()]?' · pointage enregistré':'')+(loadError?' · actualisation indisponible':'');
      action='<a class="mt-btn'+(["visio","audio"].includes(p.m.mode)?" am-meet-join":"")+'" id="meetGo" data-meeting="'+esc(p.m.id)+'" href="?meeting='+encodeURIComponent(p.m.id)+'">'+(p.m.mode==="onsite"?"Pointer":"Rejoindre")+'</a>';
    }else{
      cardDeadline=countdownStart=start;
      sub='Prochaine réunion : '+esc(p.m.title)+' · '+fdt(start)+(loadError?' · actualisation indisponible':'');
      action=countdownMarkup(start);
    }
  }
  host.innerHTML='<div class="mt-card'+(p&&p.live?' live':'')+'"><span class="am-card-pagne" aria-hidden="true" data-pagne-light="0" data-pagne-dark="0"></span>'+MEET_ICON+'<span class="mt-txt"><b>'+esc(p?modes[p.m.mode]||modes.teams:"AfriMeet")+'</b><small>'+sub+'</small></span>'+action+'</div>';
  bindCardPagne(host);
}
// Every AfriFlow entry point uses the same authenticated, server-timed join.
// Opening an invitation never creates an attendance record.
function paintPointageAvatar(screen,account){
  var header=$("sideAvatar");
  if(!header||header.dataset.profileOwner!==account||me()!==account)return;
  var image=header.querySelector("img");
  var portrait=screen.querySelector(".af-pointage-photo"),initials=screen.querySelector(".af-pointage-initials");
  var saved=image&&(image.currentSrc||image.src);
  var src=window.AfriAvatar?(window.AfriAvatar.isTrustedSource(saved)?saved:window.AfriAvatar.fromMeeting(saved)):(typeof saved==="string"&&/^data:image\/(?:png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/i.test(saved)?saved:"");
  if(!src||portrait.getAttribute("src")===src)return;
  function reveal(){if(portrait.naturalWidth){portrait.hidden=false;initials.hidden=true;}}
  portrait.onload=reveal;
  portrait.onerror=function(){portrait.hidden=true;initials.hidden=false;};
  portrait.src=src;
  if(portrait.complete)reveal();
}
function pointageScreen(account){
  var screen=document.createElement("div");
  screen.className="af-pointage-screen";
  screen.setAttribute&&screen.setAttribute("role","dialog");screen.setAttribute&&screen.setAttribute("aria-modal","true");screen.setAttribute&&screen.setAttribute("aria-label","Pointage de la réunion");
  screen.innerHTML='<div class="af-pointage-card"><div class="af-pointage-portrait" aria-hidden="true"><span class="af-pointage-initials"></span><img class="af-pointage-photo" hidden alt="" referrerpolicy="no-referrer"></div><p role="status">Pointage en cours…</p><div class="af-pointage-stamp" hidden><span>Heure du pointage</span><time></time></div><button type="button" class="af-pointage-cancel" style="font:inherit;min-height:44px;margin-top:16px;padding:10px 16px;border:1px solid #9db8a8;border-radius:10px;background:#f4faf6;color:#184b35">Fermer l’attente</button></div>';
  screen.querySelector(".af-pointage-cancel").onclick=function(){screen.dataset&&(screen.dataset.cancelled="1");screen.remove();};
  screen.addEventListener&&screen.addEventListener("keydown",function(e){if(e.key==="Escape"){e.preventDefault();screen.dataset&&(screen.dataset.cancelled="1");screen.remove();}});
  screen.querySelector(".af-pointage-initials").textContent=(String(window.USER_NAME||account).trim().match(/\S+/g)||[]).slice(0,2).map(function(part){return part[0]}).join("").toUpperCase();
  paintPointageAvatar(screen,account);
  document.body.appendChild(screen);
  return screen;
}
async function joinMeeting(id,options){
  options=options||{};
  if(!validId(id)||!me()||!SB())return {ok:false,error:"Connectez-vous pour rejoindre cette réunion."};
  if(joining.has(id))return {ok:false,error:"Le pointage est déjà en cours. Patientez un instant."};
  var account=me(),nativeOpen=window.AfriFlowNative&&typeof window.AfriFlowNative.openTeams==="function";
  joining.add(id);
  var screen,retainError=false,pointageOk=false;
  try{
    screen=pointageScreen(account);screen.querySelector(".af-pointage-cancel")?.focus?.();
    var result=await Promise.race([mark(id,options.source||"home"),new Promise(function(_,reject){setTimeout(function(){reject(new Error("Le serveur met trop de temps à répondre. Réessayez."))},25000)})]);
    if(screen.dataset?.cancelled)return {ok:false,error:"Attente fermée. Le pointage peut déjà être enregistré."};
    if(account!==me())throw new Error("La session a changé. Reconnectez-vous avant de rejoindre la réunion.");
    drawCard();
    var target=result.meeting&&result.meeting.link;
    var mode=result.meeting.mode||"teams";
    if(!okUrl(target,mode))throw new Error("Accès à la réunion indisponible.");
    pointageOk=true;screen.querySelector("p").textContent="Pointage enregistré";
    paintPointageAvatar(screen,account);
    var at=new Date(result.record.at),time=screen.querySelector("time");
    if(Number.isFinite(at.getTime())){
      time.dateTime=at.toISOString();
      time.textContent=at.toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit",second:"2-digit"});
      screen.querySelector(".af-pointage-stamp").hidden=false;
    }
    screen.classList.add("confirmed");
    await new Promise(function(resolve){setTimeout(resolve,2100)});
    if(screen.dataset?.cancelled)return {ok:false,error:"Attente fermée. Le pointage reste enregistré."};
    if(account!==me())throw new Error("La session a changé. Reconnectez-vous avant de rejoindre la réunion.");
    if(mode==="visio"||mode==="audio"){
      screen.querySelector("p").textContent="Connexion à AfriMeet…";
      await ensureVisio();
      await window.AfriVisio.open(result,account);
    }else if(mode==="onsite"){
      toast("Pointage enregistré à "+fh(result.record.at));
    }else if(nativeOpen&&mode==="teams"){
      var opened=await window.AfriFlowNative.openTeams(target);
      if(!opened||!opened.ok)throw new Error("Pointage conservé, mais Teams n’a pas pu s’ouvrir. Réessayez.");
    }else{window.location.assign(target);}

    return {ok:true,record:result.record};
  }catch(error){
    var msg=error.message||"Pointage indisponible. Réessayez.";
    if(screen&&screen.isConnected!==false&&account===me()){
      retainError=true;screen.classList.remove("confirmed");
      var label=screen.querySelector("p");label.textContent=pointageOk?(/pointage (?:conservé|reste enregistré)/i.test(msg)?msg:"Pointage conservé. "+msg):msg;
      var cancel=screen.querySelector(".af-pointage-cancel");if(cancel&&cancel.remove)cancel.remove();
      var row=document.createElement("div");row.style.cssText="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:16px";
      var retry=document.createElement("button"),close=document.createElement("button");
      retry.type=close.type="button";retry.textContent="Réessayer";close.textContent="Fermer";
      retry.style.cssText="font:inherit;padding:10px 14px;border:0;border-radius:10px;background:#1f6b48;color:white";
      close.style.cssText="font:inherit;padding:10px 14px;border:1px solid #b1c8b9;border-radius:10px;background:#f4faf6;color:#184b35";
      retry.onclick=async function(){screen.remove();await joinMeeting(id,options);};close.onclick=function(){screen.remove();};
      row.append(retry,close);screen.querySelector(".af-pointage-card").append(row);
    }
    return {ok:false,error:msg};
  }finally{if(screen&&!retainError)screen.remove();joining.delete(id);}
}
function ensureVisio(){
  if(window.AfriVisio&&typeof window.AfriVisio.open==="function")return Promise.resolve();
  if(!visioLoading)visioLoading=new Promise(function(resolve,reject){
    var script=document.createElement("script");script.src="./modules/collaboration/visio.js?v=d71beabb50ddbae1";script.async=true;
    var done=false,timer=setTimeout(function(){finish(false)},20000);
    function finish(ok){if(done)return;done=true;clearTimeout(timer);if(ok&&window.AfriVisio&&typeof window.AfriVisio.open==="function")resolve();else{visioLoading=null;script.remove();reject(new Error("Le module AfriMeet n’a pas pu se charger. Vérifiez la connexion puis réessayez."));}}
    script.onload=function(){finish(true)};script.onerror=function(){finish(false)};document.head.append(script);
  });
  return visioLoading;
}
async function mark(id,source){
  var email=me();
  // Always ask the server, even for repeat clicks and a wrong device clock.
  var result=await SB().functions.invoke("afriflow-meeting-checkin",{body:{meetingId:id,source:source}});
  if(result.error){
    var message=result.error.message||"Pointage impossible";
    try{var details=await result.error.context.json();message=details.error||message}catch(ignore){}
    throw new Error(message);
  }
  if(!result.data||!result.data.ok||!result.data.record)throw new Error("Le pointage n’a pas été confirmé. Réessayez.");
  if(email!==me())throw new Error("La session a changé.");
  atts[ATT+id+":"+email]=result.data.record;
  return result.data;
}
document.addEventListener("click",async function(e){
  if(e.target.closest("#meetRetry")){refresh();return;}
  var button=e.target.closest("#meetGo");if(!button)return;e.preventDefault();
  var id=button.dataset.meeting;
  if(!validId(id)){toast("Aucune réunion programmée à rejoindre pour le moment.");return;}
  var result=await joinMeeting(id,{source:"home"});if(!result.ok)toast(result.error);
});
async function resolveMeeting(id){
  if(!validId(id)||!SB()||!me())throw new Error("Connectez-vous pour consulter cette invitation.");
  var email=me(),response=await SB().rpc("af_meeting_preview",{p_meeting_id:id});
  if(email!==me())throw new Error("La session a changé.");
  if(response.error)throw response.error;
  var m=response.data&&response.data.meeting;
  if(!m||m.id!==id)throw new Error("Cette réunion est indisponible ou votre compte n’est pas invité.");
  var result=Object.assign({},m,{serverNow:Number(response.data.serverNow)});
  if(email!==me())throw new Error("La session a changé.");
  if(!okUrl(result.link,result.mode))throw new Error("L’accès à cette réunion n’a pas été configuré.");
  return result;
}
async function previewMeeting(id,options){
  if(!validId(id))return false;
  if(!me()||!SB()||!window.AfriFlowAlerts||!window.AfriFlowAlerts.showMeeting){pendingMeeting=id;pendingSource=options&&options.source||"push";return false;}
  var meeting=await resolveMeeting(id);
  return window.AfriFlowAlerts.showMeeting(meeting,options||{})!==false;
}
async function consumeMeetingTap(id){
  var url=new URL(window.location.href),fragment=new URLSearchParams(url.hash.slice(1));
  var tap=fragment.get("accept"),until=Number(fragment.get("until"));
  if(url.searchParams.get("meeting")!==id || !tap || !/^[a-f0-9-]{36}$/i.test(tap))return false;
  url.hash="";
  window.history.replaceState(window.history.state,"",url.href);
  if(!window.caches || !Number.isFinite(until) || until<=Date.now())return false;
  try{
    var receipt=new URL("./",url);
    receipt.searchParams.set("meeting",id);
    receipt.searchParams.set("until",String(until));
    receipt.searchParams.set("tap",tap);
    var cache=await window.caches.open("afriflow-meeting-taps-v1");
    return await cache.delete(receipt.href);
  }catch(ignore){return false;}
}
async function flushPending(){
  if(!pendingMeeting||previewBusy||!me()||!SB()||!window.AfriFlowAlerts||!window.AfriFlowAlerts.showMeeting)return;
  var id=pendingMeeting;previewBusy=true;
  try{
    var owner=me();
    if(await consumeMeetingTap(id) && owner===me() && id===pendingMeeting){
      var joined=await joinMeeting(id,{source:"push"});
      if(joined.ok){pendingMeeting="";return;}
      toast(joined.error);
    }
    if(await previewMeeting(id,{source:pendingSource})&&pendingMeeting===id){pendingMeeting="";
    var url=new URL(window.location.href);if(url.searchParams.get("meeting")===id){url.searchParams.delete("meeting");window.history.replaceState(window.history.state,"",url.href);}
  }}catch(error){pendingMeeting="";toast(error.message||"Invitation indisponible.");}
  finally{previewBusy=false;}
}
function queuePreview(id,source){if(validId(id)){pendingMeeting=id;pendingSource=source||"push";flushPending();}}
try{pendingMeeting=new URL(window.location.href).searchParams.get("meeting")||"";if(!validId(pendingMeeting))pendingMeeting="";}catch(ignore){}
window.AfriMeetings={join:joinMeeting,preview:previewMeeting};
window.addEventListener("afriflow:meeting-request",function(event){queuePreview(event.detail&&event.detail.meetingId,event.detail&&event.detail.source);});
window.addEventListener("afriflow:workspace-ready",flushPending);
window.addEventListener("afriflow:alerts-ready",flushPending);
window.addEventListener("load",flushPending);
if(navigator.serviceWorker)navigator.serviceWorker.addEventListener("message",function(event){
  var data=event.data||{};
  if(data.type==="afriflow:meeting-request"&&validId(data.meetingId)){
    queuePreview(data.meetingId,"push");
    if(event.ports&&event.ports[0])try{event.ports[0].postMessage({accepted:true})}catch(ignore){}
  }
  else if(data.type==="afriflow:meeting-push"&&validId(data.meetingId)&&Number(data.expiresAt)>Date.now()&&window.AfriFlowAlerts&&window.AfriFlowAlerts.enabled()){
    if(data.stage==="start")previewMeeting(data.meetingId,{automatic:true,source:"push"}).catch(function(){});
  }
});

/* ---------- Réglage admin (dans la page Administration) ---------- */
function syncAdminConfig(){
  var b=$("mtAdmin"),l=$("mtLink"),c=$("mtCens"),save=$("mtASave"),err=$("mtAErr");
  if(!b||!l||!c||!save||!err)return;
  var owner=me(),ready=!!owner&&isAdmin()&&cfgFor===owner;
  if(b.dataset.configOwner!==owner){b.dataset.configOwner=owner;delete b.dataset.configDirty;l.value="";c.value="";}
  l.disabled=c.disabled=save.disabled=!ready;
  if(!ready){err.textContent="Chargement des réglages enregistrés…";return;}
  if(!b.dataset.configDirty){l.value=cfg.link||"";c.value=(cfg.censeurs||[]).join(", ");err.textContent="";}
}
function injectAdmin(){
  var ad=$("adOn");if(!isAdmin()||!ad)return;if($("mtAdmin")){syncAdminConfig();return;}
  var b=document.createElement("div");b.id="mtAdmin";b.className="mt-adm";
  b.innerHTML='<h3>Réunions</h3><button type="button" id="amHealth">Vérifier la connexion AfriMeet</button><p id="amService" role="status"></p>'
   +'<div class="mt-grid" style="grid-template-columns:1fr"><label>Lien Teams par défaut<input id="mtLink" placeholder="https://teams.microsoft.com/l/meetup-join/…" autocomplete="off"></label>'
   +'<label>Censeur(s) — adresses email séparées par des virgules<input id="mtCens" placeholder="prenom@exemple.com, autre@exemple.com" autocomplete="off"></label></div>'
   +'<div class="mt-err" id="mtAErr" role="alert"></div><button type="button" class="p" id="mtASave">Enregistrer</button>';
  ad.before(b);
  $("mtLink").oninput=$("mtCens").oninput=function(){b.dataset.configDirty="1"};syncAdminConfig();
  $("amHealth").onclick=async function(){
    var label=$("amService");this.disabled=true;
    label.textContent="Vérification de LiveKit en cours…";
    try{
      var response=await SB().functions.invoke("afriflow-meeting-checkin",{body:{action:"capabilities"}});
      label.textContent=response.error?"Vérification impossible. Vérifiez la session administrateur.":response.data?.visio?"AfriMeet · Connexion à LiveKit vérifiée.":response.data?.reason==="configuration"?"AfriMeet · Paramètres LiveKit absents ou au mauvais format." : ({signature:"AfriMeet · Signature refusée. Vérifiez le secret associé à la clé LiveKit.",key:"AfriMeet · Clé API inconnue pour ce projet LiveKit.",credentials:"AfriMeet · Identifiants refusés par LiveKit. Vérifiez la paire clé et secret.",permission:"AfriMeet · Droits LiveKit insuffisants.",clock:"AfriMeet · Horodatage refusé par LiveKit."}[response.data?.reason]||"AfriMeet · Échec de la connexion à LiveKit.");
    }catch{label.textContent="Connexion indisponible."}
    finally{this.disabled=false}
  };
  $("mtASave").onclick=async function(){
    if(!isAdmin()||!me()||cfgFor!==me()||b.dataset.configOwner!==me())return;
    var l=$("mtLink").value.trim(),c=$("mtCens").value.split(/[,;\s]+/).map(function(x){return x.trim().toLowerCase()}).filter(Boolean),er=$("mtAErr");
    if(l&&!okUrl(l)){er.textContent="Le lien doit commencer par https://";return}
    er.textContent="";
    var r=await SB().from(TB()).upsert({key:CFG,value:{link:l,censeurs:c,at:Date.now(),by:me()},updated_at:new Date().toISOString()});
    if(r.error){er.textContent="Enregistrement impossible : "+(r.error.message||r.error);return}
    cfg={link:l,censeurs:c};delete b.dataset.configDirty;syncAdminConfig();toast("Réunion en ligne enregistrée.");drawCard();inject();
  };
}

/* ---------- Page « Censeur » ---------- */
function mark2(){var nl=$("navList");if(nl)nl.querySelectorAll(".nv").forEach(function(b){b.classList.toggle("on",b.hasAttribute("data-cs-nav"))})}
window.afRelinkDropbox=async function(index){
 if(window.USER_ROLE!=="admin"){toast("Seul l'administrateur peut réassocier un fichier.");return}
 window.__afRelinkIndex=index;
 await openPage();
 browse("");
 setTimeout(function(){var b=$("dvBrowser");if(b)b.scrollIntoView({behavior:"smooth",block:"start"})},300);
};
async function openPage(options){
  options=options||{};
  if(!isCens())return;
  var home=document.querySelector('#navList .nv[data-id="home"]');if(home)home.click();
  var generation=++pageGeneration,email=me();
  active=true;$("view-home").style.display="none";$("viewHost").style.display="";
  var sc=$("scrim");if(sc&&sc.classList.contains("on"))sc.click();
  $("viewHost").innerHTML='<div class="toolbar"><b>Censeur</b></div><p style="color:var(--muted)">Chargement…</p>';
  delete $("viewHost").dataset.meetingDraft;
  mark2();if(!options.restore)window.scrollTo(0,0);if(window.AFRI)window.AFRI.page("Censeur");
  if(window.AfriNav)window.AfriNav.remember("censor");
  try{await load()}catch(e){}
  if(active&&generation===pageGeneration&&email===me()&&isCens())render(options.supportEmail);
}
window.AfriOpenCensor=function(options){
  if(!me()||!isCens())return false;
  openPage(options);return true;
};
window.addEventListener("afriflow:navigate",function(event){
  if(!event.detail||event.detail.id!=="censor"){active=false;pageGeneration++}
});
async function render(supportEmail){
  var host=$("viewHost");if(!active||!host)return;
  var generation=pageGeneration,email=me();
  var U=[],memberLoadError="";
  try{
    // Directory records can outlive membership. Use current registrations
    // as the source of truth for meeting invitations and attendance.
    var registered=window.AFRI?(await window.AFRI.listUsers()):[];
    var allowed=new Map();
    (registered||[]).forEach(function(u){
      if(u&&u.email)allowed.set(String(u.email).trim().toLowerCase(),u);
    });
    var directory=window.AFRI?(await window.AFRI.listMembers()):[];
    var seen=new Set();
    (directory||[]).forEach(function(u){
      var email=u&&u.email&&String(u.email).trim().toLowerCase();
      if(email&&allowed.has(email)&&!seen.has(email)){U.push(u);seen.add(email)}
    });
    // Include registered users who have not completed their profile yet.
    allowed.forEach(function(u,email){
      if(!seen.has(email)){U.push(u);seen.add(email)}
    });
  }catch(e){
    memberLoadError="Impossible de vérifier les comptes inscrits. Actualisez avant de programmer une réunion.";
  }
  if(!active||generation!==pageGeneration||email!==me()||!isCens())return;
  roster=memberLoadError?[]:U.map(function(u){return String(u.identity_email||u.professional_email||u.email||"").trim().toLowerCase()}).filter(Boolean);
  var zone=Intl.DateTimeFormat().resolvedOptions().timeZone||"fuseau de votre appareil";
  var d=suggestedMeetingStart(Date.now()),dd=d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
  var startHour=pad(d.getHours())+":"+pad(d.getMinutes());
  var h='<div class="toolbar"><b>Censeur</b><div class="toolbar-actions"><button type="button" data-afg-open="review">Sanctions</button><button type="button" id="csRef">Actualiser</button></div></div>'
   +'<div class="mt-box"><h3>Programmer une réunion</h3><div class="mt-grid">'
   +'<label class="full">Intitulé<input id="csT" maxlength="100" placeholder="Ex. Point hebdomadaire" autocomplete="off"></label>'
   +'<label>Date<input type="date" id="csD" min="'+dd+'" value="'+dd+'"></label><label>Heure de début<input type="time" id="csH" value="'+startHour+'"></label>'
   +'<label>Durée (min)<input type="number" id="csU" value="60" min="5" max="600"></label>'
   +'<label>Tolérance de pointage (min)<input type="number" id="csG" value="5" min="0" max="120"></label>'
   +'<label class="full">Mode de réunion<img id="csModeLogo" alt="" aria-hidden="true" width="60" height="60" src="'+MEET_ICON_URI+'" hidden style="width:60px;height:60px;object-fit:contain;vertical-align:middle;margin-left:8px;"><select id="csMode">'+Object.entries(modes).map(function(pair){return '<option value="'+pair[0]+'" '+(["audio","visio"].includes(pair[0])?"disabled":"")+'>'+pair[1]+'</option>'}).join("")+'</select><small id="csModeHelp"></small></label>'
   +'<label class="full" id="csLinkLabel">Lien de la réunion<input id="csL" placeholder="https://…" autocomplete="off"></label>'
   +'<label class="full">Destinataires<select id="csAudience"><option value="all">Tous les membres du Journal de Bord</option><option value="selected">Membres sélectionnés uniquement</option></select></label>'
   +'<div class="full" id="csPeople" hidden><p>Cocher les personnes à inviter. Seuls leurs comptes pourront pointer leur présence. <strong id="csInviteCount" role="status" aria-live="polite">0 personne sélectionnée</strong>.</p>'
   +'<div class="mt-grid" style="max-height:300px;overflow:auto;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:10px;padding:4px">'+U.filter(function(u){return u&&u.email}).map(inviteeCard).join("")+'</div></div></div>'
   +'<p class="af-att-note">Sélectionner des membres ne les appelle pas immédiatement. Après programmation, une notification peut être envoyée avant puis au début de la réunion, sur les appareils autorisés.</p>'
    +'<div class="mt-err" id="csErr" role="alert"></div><button type="button" class="p" id="csGo">Programmer les invitations</button>'
   +'<p class="af-att-note">Fuseau de votre appareil : <b>'+esc(zone)+'</b>. Saisissez votre heure locale ; chaque participant verra l’horaire dans son propre fuseau. Le pointage ouvre 15 min avant la réunion.</p></div>';
  var L=meets.slice().sort(function(a,b){return b.start-a.start});
  h+='<h3 style="color:var(--green)">Réunions et présences</h3>'+(L.length?L.map(function(m){
    var emails={},names={};U.forEach(function(u){if(u&&u.email){names[String(u.email).toLowerCase()]=u.name||u.display_name||"";var idn=String(u.identity_email||u.professional_email||"").toLowerCase();if(idn)names[idn]=u.name||u.display_name||""}});
    // New meetings freeze their roster. A historical meeting with no roster
    // cannot retrospectively assign today's members to that old meeting.
    if(Array.isArray(m.invitees))m.invitees.forEach(function(em){em=String(em).toLowerCase();emails[em]=names[em]||"";});
    Object.keys(atts).forEach(function(k){var v=atts[k];if(v&&v.meet===m.id&&v.email&&!(v.email in emails))emails[v.email]=v.name||""});
    if(attendanceData){["justifications","permissions","events"].forEach(function(group){Object.keys(attendanceData[group]||{}).forEach(function(key){if(key.indexOf(m.id+":")===0){var em=key.slice(m.id.length+1);if(!(em in emails))emails[em]=names[em]||""}})});}
    var rows=Object.keys(emails).sort().map(function(em){var rec=atts[ATT+m.id+":"+em],s=statut(m,rec,em);return {em:em,nm:emails[em],rec:rec,s:s}});
    var c={present:0,late:0,excused:0,absent:0,wait:0};rows.forEach(function(r){var category=r.s.unavailable?"wait":r.s.category||"wait";c[category]=(c[category]||0)+1;});
    var summary=[[c.present,"ok",c.present>1?"présents":"présent"],[c.late,"late",c.late>1?"retards":"retard"],[c.excused,"ok",c.excused>1?"excusés":"excusé"],[c.absent,"abs",c.absent>1?"absents":"absent"],[c.wait,"wait","en attente"]].filter(function(x){return x[0]>0}).map(function(x){return '<span class="mt-pill mt-'+x[1]+'">'+x[0]+' '+x[2]+'</span>'}).join("");
    return '<details class="mt-m"><summary><b>'+esc(m.title)+'</b><small>'+esc(modes[m.mode]||modes.teams)+' · '+fdt(m.start)+' · '+esc(durationLabel(m))+'</small>'
     +(Number(m.start)>Date.now()?countdownMarkup(Number(m.start)):'')
     +'<span class="mt-sum">'+summary+'</span></summary>'
     +'<div class="mt-body"><p class="af-att-note">Tolérance : '+(Number.isFinite(Number(m.grace))?Number(m.grace):5)+' min · Horaires locaux : '+esc(zone)+'. Les statuts tiennent compte du pointage et des décisions du censeur.</p>'
     +(!Array.isArray(m.invitees)?'<p class="af-att-note">Liste des invités non conservée pour cette ancienne réunion. Seuls les pointages et dossiers connus sont affichés.</p>':'')
     +'<div class="mt-tw mt-attendance" tabindex="0" role="region" aria-label="Présences de '+esc(m.title)+'"><table role="table"><thead><tr><th>Nom</th><th>Email</th><th>Statut</th><th>Pointage serveur</th></tr></thead><tbody>'
     +(rows.length?rows.map(function(r){return '<tr><td data-label="Nom">'+esc(r.nm||"—")+'</td><td data-label="Email">'+esc(r.em)+'</td><td data-label="Statut">'+window.AfriAttendance.statusHTML(r.s,true)+'</td><td data-label="Pointage serveur">'+(r.rec?esc(new Date(r.rec.at).toLocaleString("fr-FR",{hour:"2-digit",minute:"2-digit",second:"2-digit",timeZoneName:"short"})):"Non reçu")+'</td></tr>'}).join(""):'<tr><td colspan="4" style="color:var(--muted)">Aucun pointage ou dossier à afficher.</td></tr>')
     +'</tbody></table></div>'
     +(maySchedule()?modeSwitchHTML(m):'')
     +(["audio","visio"].includes(m.mode)&&maySchedule()?'<div class="mt-media-history" style="margin-top:12px"><button type="button" data-cs-media="'+esc(m.id)+'" data-cs-media-action="toggle">Historique AfriMeet</button><div data-cs-media-results hidden role="region" aria-label="Historique des connexions AfriMeet" style="margin-top:8px"></div></div>':'')
     +'<p style="margin:14px 0 0"><button type="button" class="danger" data-csdel="'+esc(m.id)+'">Supprimer cette réunion</button></p></div></details>';
  }).join(""):'<p style="color:var(--muted)">Aucune réunion programmée.</p>');
  if(memberLoadError||loadError)h='<p role="alert" class="mt-err">'+esc(memberLoadError||loadError)+'</p>'+h;
  // Recheck after the directory awaits: a member may have begun editing while
  // the background refresh was in flight. Keep expanded evidence readable too.
  if(hasDraft())return;
  var openMeetings=Array.from(host.querySelectorAll("details.mt-m[open]")).map(function(section){var button=section.querySelector("[data-csdel]");return button&&button.dataset.csdel;});
  host.innerHTML=h;host.onclick=onClick;
  window.AfriAttendance.decorateCensor(host,meets,atts,loadError?{unavailable:true}:attendanceData);
  host.querySelectorAll("details.mt-m").forEach(function(section){var button=section.querySelector("[data-csdel]");if(button&&openMeetings.indexOf(button.dataset.csdel)>-1)section.open=true;});
  host.oninput=function(event){if(event.target.closest(".mt-box"))host.dataset.meetingDraft="yes";};
  delete host.dataset.meetingDraft;
  var createButton=$("csGo");if(createButton&&memberLoadError)createButton.disabled=true;
  var select=$("csMode"),link=$("csL"),canSchedule=maySchedule(),changed=false;
  select.value="visio";
  function updateMode(){
    var external=["teams","meet","zoom"].includes(select.value);var mark=$("csModeLogo");if(mark)mark.hidden=external||select.value==="onsite";
    createButton.disabled=!!memberLoadError||!canSchedule||!select.value||!!select.selectedOptions?.[0]?.disabled;
    $("csLinkLabel").style.display=external?"":"none";
    link.disabled=!external;
    link.placeholder=select.value==="teams"&&cfg.link?"Lien Teams général par défaut":"https://…";
    $("csModeHelp").textContent=!canSchedule?"Choix réservé aux administrateurs et aux censeurs désignés.":select.options[0].disabled?"Visio et audio internes en attente de configuration.":"";
  }
  select.onchange=function(){changed=true;link.value="";updateMode()};
  select.disabled=!canSchedule;
  if(!canSchedule)createButton.disabled=true;
  updateMode();
  if(canSchedule)SB().functions.invoke("afriflow-meeting-checkin",{body:{action:"capabilities"}}).then(function(r){
    if(select!==$("csMode"))return;
    if(!r.data||!r.data.visio){
      if(r.data?.reason!=="configuration")$("csModeHelp").textContent="AfriMeet est indisponible. Actualisez la page ou choisissez un autre mode.";
      return;
    }
    select.options[0].disabled=select.options[1].disabled=false;
    if(!changed&&!link.value)select.value="visio";
    updateMode();
  }).catch(function(){if(select===$("csMode"))$("csModeHelp").textContent="Vérification AfriMeet impossible. Actualisez la page ou choisissez un autre mode.";});
  var audience=$("csAudience"),people=$("csPeople");
  function updateInviteCount(){
     if(!people)return;
     var count=people.querySelectorAll("[data-cs-invite]:checked").length;
     var label=$("csInviteCount");
     if(label)label.textContent=count+" personne"+(count>1?"s":"")+" sélectionnée"+(count>1?"s":"");
   }
   if(audience&&people)audience.onchange=function(){people.hidden=audience.value!=="selected";updateInviteCount()};
   host.onchange=function(event){if(event.target.matches&&event.target.matches("[data-cs-invite]"))updateInviteCount()};
   updateInviteCount();
   if(supportEmail && isAdmin()){
     const recipient=String(supportEmail).trim().toLowerCase();
     audience.value="selected";audience.disabled=true;audience.onchange();
     const checks=Array.from(people.querySelectorAll("[data-cs-invite]"));
     checks.forEach(input=>{input.checked=input.dataset.csInvite===recipient;input.disabled=true;});
     updateInviteCount();
     const found=checks.filter(i=>i.checked).length===1;
     $("csT").value="Assistance AfriFlow · Partage d’écran";
     $("csU").value="15";
     host.dataset.meetingDraft="yes";
     const note=document.createElement("p");
     note.className="af-att-note";
     note.textContent=!canSchedule?"Seul un Censeur désigné peut programmer cette assistance.":
       !found?"Ce membre ne figure pas dans la liste des invités disponibles.":
       "Invitation individuelle à vérifier avant envoi. Choisis AfriMeet vidéo si disponible. Pendant la réunion, le membre peut choisir « Partager l’écran » puis arrêter à tout moment. Cette option dépend du navigateur. Aucun contrôle à distance.";
     if(!canSchedule||!found)createButton.disabled=true;
     createButton.before(note);
   }
}

function modeSwitchHTML(m){
  var started=Date.now()>=Number(m.start);
  var options=Object.entries(modes).map(function(pair){
    return '<option value="'+pair[0]+'"'+(pair[0]===(m.mode||"teams")?' selected':'')+'>'+pair[1]+'</option>';
  }).join("");
  return '<div class="mt-mode-switch" style="margin-top:14px;padding:14px;border:1px solid var(--line,#c9d8cf);border-radius:14px">'
    +'<b>Changer le type de réunion</b>'
    +(started?'<p class="af-att-note">Verrouillé : la réunion a déjà commencé.</p>'
      :'<p class="af-att-note">Possible tant que la réunion n’a pas commencé. Le changement sera verrouillé au démarrage.</p>'
       +'<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end;margin-top:8px">'
       +'<label style="display:flex;flex-direction:column;gap:5px">Type<select data-cs-mode-select="'+esc(m.id)+'" style="min-height:44px">'+options+'</select></label>'
       +'<label style="display:flex;flex-direction:column;gap:5px;flex:1;min-width:min(100%,240px)">Lien si Teams, Meet ou Zoom<input data-cs-mode-link="'+esc(m.id)+'" value="'+esc(m.link||"")+'" placeholder="https://…" autocomplete="off" style="min-height:44px"></label>'
       +'<button type="button" data-cs-mode-save="'+esc(m.id)+'" style="min-height:44px">Changer le type</button></div>'
       +'<p class="mt-err" data-cs-mode-error="'+esc(m.id)+'" role="alert"></p>')
    +'</div>';
}
async function switchMeetingMode(id,button){
  var meeting=meets.find(function(m){return m.id===id});
  if(!meeting||!maySchedule())throw new Error("Changement réservé aux administrateurs et censeurs désignés.");
  if(Date.now()>=Number(meeting.start))throw new Error("Verrouillé : la réunion a déjà commencé.");
  var host=$("viewHost"),select=host.querySelector('[data-cs-mode-select="'+CSS.escape(id)+'"]'),linkInput=host.querySelector('[data-cs-mode-link="'+CSS.escape(id)+'"]'),error=host.querySelector('[data-cs-mode-error="'+CSS.escape(id)+'"]');
  var mode=select&&select.value,link=linkInput?linkInput.value.trim():"";
  if(!Object.prototype.hasOwnProperty.call(modes,mode))throw new Error("Type de réunion inconnu.");
  if(["visio","audio","onsite"].includes(mode))link="";
  else if(mode==="teams"&&!link)link=cfg.link||"";
  if(!okUrl(link,mode))throw new Error("Indiquez un lien "+modes[mode]+" valide.");
  if(mode===(meeting.mode||"teams")&&link===(meeting.link||"")){if(error)error.textContent="Ce type est déjà sélectionné.";return;}
  if(!confirm("Changer cette réunion en "+modes[mode]+" ?"))return;
  button.disabled=true;
  try{
    // Re-read the latest row so a concurrent edit is not overwritten blindly.
    var fresh=await SB().from(TB()).select("value").eq("key",PRE+id).maybeSingle();
    if(fresh.error)throw fresh.error;
    var current=fresh.data&&fresh.data.value;
    if(!current||current.id!==id)throw new Error("Cette réunion n’existe plus.");
    if(Date.now()>=Number(current.start))throw new Error("Verrouillé : la réunion a déjà commencé.");
    var updated=Object.assign({},current,{mode:mode,link:link,modeChangedAt:Date.now(),modeChangedBy:me()});
    var result=await SB().from(TB()).upsert({key:PRE+id,value:updated,updated_at:new Date().toISOString()});
    if(result.error)throw result.error;
    meets=meets.map(function(m){return m.id===id?updated:m});drawCard();
    toast("Type de réunion changé : "+modes[mode]+".");
    render();
  }finally{button.disabled=false;}
}
/* Media presence is separate from official attendance. Only paired, server-confirmed
   joins/leaves contribute to duration; a missing event is never fabricated. */
function mediaSummary(rows){
  const people=new Map(),eventIds=new Set();
  for(const row of rows.slice().sort((a,b)=>Date.parse(a.occurred_at)-Date.parse(b.occurred_at)||String(a.event_id).localeCompare(String(b.event_id)))){
    const at=Date.parse(row.occurred_at);
    if(!row.user_id||!row.event_id||eventIds.has(row.event_id)||!Number.isFinite(at)||!["joined","left","aborted"].includes(row.kind))continue;
    eventIds.add(row.event_id);
    if(!people.has(row.user_id))people.set(row.user_id,{name:row.display_name||"Membre",events:[],sessions:new Map(),intervals:[],incomplete:false,arrived:false});
    const p=people.get(row.user_id),key=row.room_sid+":"+row.participant_sid;
    const prior=p.sessions.get(key);
    if(row.kind==="joined"){
      if(prior!==undefined)continue;
      p.events.push({label:p.arrived?(p.sessions.size?"Connexion supplémentaire":"Reconnexion"):"Arrivée",at});
      p.arrived=true;p.sessions.set(key,at);
    }else if(row.kind==="left"){
      p.events.push({label:"Déconnexion",at});
      if(prior!==undefined&&at>=prior){p.intervals.push([prior,at]);p.sessions.delete(key);}
      else p.incomplete=true;
    }else{
      p.events.push({label:"Connexion non aboutie",at});
    }
  }
  for(const p of people.values()){
    const ordered=p.intervals.sort((a,b)=>a[0]-b[0]);let merged=[];
    for(const range of ordered){
      const last=merged[merged.length-1];
      if(last&&range[0]<=last[1])last[1]=Math.max(last[1],range[1]);else merged.push(range.slice());
    }
    p.duration=merged.reduce((n,r)=>n+r[1]-r[0],0);
    p.incomplete=p.incomplete||p.sessions.size>0;
  }
  return [...people.values()];
}
async function loadMediaHistory(button){
  if(!maySchedule())return;
  const section=button.closest(".mt-media-history"),target=section?.querySelector("[data-cs-media-results]"),email=me(),id=button.dataset.csMedia;
  if(!target||!meets.some(m=>m.id===id&&["visio","audio"].includes(m.mode)))return;
  if(section.dataset.open==="yes"&&button.dataset.csMediaAction!=="refresh"){
    section.dataset.open="no";delete section.dataset.owner;target.replaceChildren();target.hidden=true;button.textContent="Historique AfriMeet";return;
  }
  section.dataset.open="yes";section.dataset.owner=email;target.hidden=false;section.querySelector("[data-cs-media-action='toggle']").textContent="Masquer l’historique AfriMeet";
  button.disabled=true;target.textContent="Chargement de l’historique…";
  try{
    let rows=[],hasMore=false;
    for(let offset=0;offset<3000;offset+=250){
      const response=await SB().rpc("af_meeting_media_history",{p_meeting_id:id,p_offset:offset,p_limit:250});
      if(!target.isConnected||email!==me()||!maySchedule()||section.dataset.open!=="yes")return;
      if(response.error)throw new Error("Accès refusé ou historique indisponible");
      const data=response.data;if(!data||!Array.isArray(data.rows))throw new Error("Réponse indisponible");
      rows.push(...data.rows);hasMore=data.hasMore===true;if(!hasMore)break;
    }
    if(!target.isConnected||email!==me()||!maySchedule())return;
    const people=mediaSummary(rows),fmt=new Intl.DateTimeFormat("fr-FR",{hour:"2-digit",minute:"2-digit",second:"2-digit",day:"2-digit",month:"2-digit"});
    target.replaceChildren();
    function add(tag,content,parent=target){const el=document.createElement(tag);el.textContent=content;parent.append(el);return el;}
    add("p","Historique réseau disponible uniquement depuis son activation le 27 décembre 2026. Les événements manquants et les coupures réseau non signalées ne sont pas inventés; le pointage officiel reste indépendant.").className="af-att-note";
    if(hasMore)add("p","Historique partiel : limite de 3 000 événements atteinte.").className="af-att-note";
    if(!people.length)add("p","Aucun événement de connexion reçu pour cette réunion.");
    for(const p of people){
      const card=add("div","");card.style.cssText="margin:10px 0;padding:10px;border:1px solid var(--border,#89999160);border-radius:8px;overflow-wrap:anywhere";
      add("strong",p.name,card);
      const n=Math.floor(p.duration/1000);let label=p.intervals.length?"Durée confirmée : "+Math.floor(n/60)+" min "+n%60+" s":"Durée non confirmée";
      if(p.incomplete||hasMore)label+=" · Historique incomplet / fin non attestée";
      add("p",label,card).className="af-att-note";
      const list=add("ul","",card);for(const event of p.events)add("li",event.label+" · "+fmt.format(new Date(event.at)),list);
    }
    const refresh=add("button","Actualiser l’historique");refresh.type="button";refresh.dataset.csMedia=id;refresh.dataset.csMediaAction="refresh";
  }catch{if(target.isConnected&&email===me()&&maySchedule())target.textContent="Historique indisponible. Masquez puis rouvrez pour réessayer.";}
  finally{if(button.isConnected)button.disabled=false;}
}
async function onClick(e){
  var b=e.target.closest("button");if(!b)return;
  try{
    if(b.dataset.csMedia){await loadMediaHistory(b);return;}
    if(b.id==="csRef"){delete $("viewHost").dataset.meetingDraft;await load();render();return}
    if(b.id==="csGo"){
      var t=$("csT").value.trim(),d=$("csD").value,hh=$("csH").value,du=+$("csU").value,g=+$("csG").value,l=$("csL").value.trim(),er=$("csErr");
      if(!t||!d||!hh){er.textContent="Indiquez l'intitulé, la date et l'heure.";return}
      if(!(Number.isInteger(du)&&du>=5&&du<=600)){er.textContent="Indiquez une durée entre 5 et 600 minutes.";return}
      if(!(Number.isInteger(g)&&g>=0&&g<=120)){er.textContent="Indiquez une tolérance entre 0 et 120 minutes.";return}
      var mode=$("csMode").value;
      if(!maySchedule()||$("csMode").selectedOptions[0].disabled)return;
      if(!okUrl(l||(mode==="teams"?cfg.link:""),mode)){er.textContent="Indiquez un lien "+modes[mode]+" valide.";return}
      var st=new Date(d+"T"+hh).getTime();if(isNaN(st)){er.textContent="Date ou heure invalide.";return}
      if(!isFutureMeetingStart(st,Date.now())){er.textContent="Choisissez une heure de début au moins 2 minutes dans le futur. La sélection d’invités ne déclenche pas d’appel immédiat.";return}
      er.textContent="";
      var selected=$("csAudience")&&$("csAudience").value==="selected";
      var invitees=selected?Array.from($("csPeople").querySelectorAll("[data-cs-invite]:checked")).map(function(x){return x.dataset.csInvite}):roster.slice();
      if(selected&&!invitees.length){er.textContent="Sélectionnez au moins une personne invitée.";return}
      if(!invitees.length){er.textContent="Aucun membre vérifié à inviter. Actualisez les comptes.";return}
      b.disabled=true;
      if(!invitees.includes(me()))invitees.push(me());
      var m={id:uid(),mode:mode,title:t,start:st,dur:du,grace:g,link:l,invitees:invitees,by:me(),created:Date.now(),timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone};
      var r=await SB().from(TB()).upsert({key:PRE+m.id,value:m,updated_at:new Date().toISOString()});
      b.disabled=false;
      if(r.error){er.textContent="Enregistrement impossible : "+(r.error.message||r.error);return}
      meets.push(m);meets.sort(function(x,y){return x.start-y.start});delete $("viewHost").dataset.meetingDraft;toast("Réunion programmée pour "+fdt(st)+" · "+invitees.length+" invité"+(invitees.length>1?"s":"")+". Les alertes ne sont pas envoyées immédiatement.");drawCard();render();return;
    }
    if(b.dataset.csModeSave){
      try{await switchMeetingMode(b.dataset.csModeSave,b);}
      catch(x){var err=$("viewHost").querySelector('[data-cs-mode-error="'+CSS.escape(b.dataset.csModeSave)+'"]');if(err)err.textContent=x.message||String(x);else toast(x.message||String(x));}
      return;
    }
    if(b.dataset.csdel&&confirm("Supprimer cette réunion et ses présences ?")){
      var id=b.dataset.csdel;
      await SB().from(TB()).delete().eq("key",PRE+id);
      try{await SB().from(TB()).delete().like("key",ATT+id+":%")}catch(x){}
      meets=meets.filter(function(x){return x.id!==id});Object.keys(atts).forEach(function(k){if(k.indexOf(ATT+id+":")===0)delete atts[k]});
      drawCard();render();
    }
  }catch(x){if(b.id==="csGo")b.disabled=false;toast("Action impossible : "+(x&&x.message||x))}
}

/* ---------- Onglet « Censeur » dans le menu ---------- */
function inject(){
  var nl=$("navList");if(!nl||!nl.firstElementChild)return;
  var has=nl.querySelector("[data-cs-nav]");
  if(!isCens()){if(has)has.parentNode.remove();return}
  if(has)return;
  var row=document.createElement("div");row.className="nvr";
  row.innerHTML='<button type="button" class="nv" data-cs-nav="1">Censeur</button>';
  var f=nl.querySelector("[data-fdr-nav]");(f?f.parentNode:nl.firstElementChild).after(row);
  if(active)mark2();
}
var nl0=$("navList");
if(nl0){
  new MutationObserver(inject).observe(nl0,{childList:true});
  nl0.addEventListener("click",function(e){
    var b=e.target.closest("button");if(!b)return;
    if(b.hasAttribute("data-cs-nav"))openPage();else if(!b.hasAttribute("data-fdr-ren")&&b.dataset.id!=="messages")active=false;
  });
}
var vh=$("viewHost");if(vh)new MutationObserver(injectAdmin).observe(vh,{childList:true});

/* ---------- Démarrage ---------- */
function clearStaleMediaHistory(){
  var host=$("viewHost");if(!host)return;
  host.querySelectorAll('.mt-media-history[data-open="yes"]').forEach(function(section){
    if(maySchedule()&&me()===section.dataset.owner)return;
    const target=section.querySelector("[data-cs-media-results]"),button=section.querySelector("[data-cs-media-action='toggle']");
    if(target){target.replaceChildren();target.hidden=true;}if(button)button.textContent="Historique AfriMeet";
    delete section.dataset.owner;section.dataset.open="no";
  });
}
function hasDraft(){clearStaleMediaHistory();var host=$("viewHost");return !!(window.AfriAttendance.isReviewing()||host&&(host.dataset.meetingDraft==="yes"||maySchedule()&&host.querySelector('.mt-media-history[data-open="yes"]')))}
function refresh(){clearStaleMediaHistory();if(!me()){drawCard();return}load().then(function(){inject();drawCard();injectAdmin();if(active&&!hasDraft())render();flushPending();window.dispatchEvent(new Event("afriflow:navigation-ready"))}).catch(function(){if(active&&!hasDraft())render();flushPending();})}
window.addEventListener("afriflow:attendance-changed",refresh);
var prev=window.onRole;
window.onRole=function(){if(prev)prev();clearStaleMediaHistory();setTimeout(refresh,1300)};
setInterval(function(){clearStaleMediaHistory();if(me())refresh();else drawCard()},60000);
setInterval(tickCard,1000);
document.addEventListener("visibilitychange",tickCard);
if(me())setTimeout(refresh,1500);
})();

