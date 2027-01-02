// Pages serves only the exact public paths listed as exclusions in _routes.json.
// Every other request ends here, without looking up repository assets.
const publicRoutes = new Set([
  "/vendor/dicebear-10.7.2/afriflow-avatar.js",
  "/vendor/dicebear-10.7.2/DICEBEAR-LICENSE.txt",
  "/vendor/dicebear-10.7.2/DICEBEAR-NOTICE.txt",
  "/assets/email/afriflow-logo-9c833ba7.png",
  "/assets/afrimail/symbol-e3fb1189a9bbb83c.webp",
  "/assets/afrimail/animation-2fc6edf0743d1ef6.mp4",
  "/assets/afrimail/animation-793b848d7b884804.webm",
  "/assets/afrimail/ribbon-c5a777b27504fd38.mp4",
  "/assets/afrimail/ribbon-18f925cc3f0067f7.webm",
  "/assets/afrimail/ribbon-74970f5604b5d06c.webp",
  "/assets/afrimail/ribbon-symbol-d302ad86ed2e9b07.png",
  "/assets/afrimail/guide-liaison-332ee870b3425b8f.mp4",
  "/modules/admin/shareholder-governance.js",
  "/modules/admin/shareholder-governance.css",
  "/modules/messaging/afrimail.js",
  "/modules/messaging/afrimail.css",
  "/assets/afrimeet/emoji/NOTICE.txt",
  "/assets/afrimeet/emoji/clap-29a4195264af.webp",
  "/assets/afrimeet/emoji/clap-2f6812de6dee.webp",
  "/assets/afrimeet/emoji/hand-22fa6e9a01d5.webp",
  "/assets/afrimeet/emoji/laugh-d9d401ad6a79.webp",
  "/assets/afrimeet/emoji/like-c4ddea0129b2.webp",
  "/assets/afrimeet/emoji/love-9a2c3f277d15.webp",
  "/assets/afrimeet/emoji/party-998ce271c578.webp",
  "/assets/afrimeet/emoji/wow-5904f44149db.webp",
  "/market-store.css",
  "/assets/storefront/mamie-bf0da77f96923e5b.webm",
  "/assets/storefront/mamie-e1d9937d78cc6bbd.webm",
  "/assets/storefront/mamie-20bb457275ff2016.webm",
  "/assets/storefront/mamie-b2c1c09ddb298a46.webm",
  "/assets/storefront/mamie-26beb0697af3d140.webp",
  "/assets/storefront/mamie-f4851313323fb2b2.webp",
  "/assets/storefront/pagne-1d42983d05fc5fba.svg",
  "/assets/storefront/pagne-60a7d18b75b43958.svg",
  "/assets/storefront/pagne-f17c616ce378f1b1.webp",
  "/assets/storefront/pagne-b0a3d7253c24628c.webp",
  "/assets/storefront/pagne-010a02575755160a.webp",
  "/assets/storefront/pagne-161b087da574f1de.webp",
  "/assets/storefront/pagne-dfb3d0eb0226c9c0.webp",
  "/assets/storefront/pagne-b762e9fdcbe59ef2.webp",
  "/assets/storefront/pagne-9f34a973a909a93d.webp",
  "/assets/storefront/ananas.webp",
  "/assets/storefront/baobab.webp",
  "/assets/storefront/benin.webp",
  "/assets/storefront/cacao-pays.webp",
  "/assets/storefront/cacao.webp",
  "/assets/storefront/cafe.webp",
  "/assets/storefront/cajou.webp",
  "/assets/storefront/dattes.webp",
  "/assets/storefront/hero.webp",
  "/assets/storefront/hibiscus.webp",
  "/assets/storefront/karite.webp",
  "/assets/storefront/kenya.webp",
  "/assets/storefront/mango.webp",
  "/assets/storefront/mascotte.webp",
  "/assets/storefront/miel.webp",
  "/assets/storefront/moringa.webp",
  "/assets/storefront/panier.webp",
  "/assets/storefront/senegal.webp",
  "/assets/storefront/wax.webp",
  "/",
  "/af-integrity.js",
  "/afriflow-accueil-anime.webp",
  "/afriflow-accueil-mobile-fluide.webp",
  "/afriflow-accueil-mobile-hd.webp",
  "/afriflow-admin-dashboard.css",
  "/afriflow-admin-profile.css",
  "/afriflow-admin-profile.js",
  "/afriflow-alerts.css",
  "/afriflow-alerts.js",
  "/afriflow-cadeaux-photo.svg",
  "/afriflow-catalog-experience.css",
  "/afriflow-cod.js",
  "/afriflow-contrast-fix.css",
  "/afriflow-core.css",
  "/afriflow-core.js",
  "/afriflow-doc-viewer.css",
  "/afriflow-doc-viewer.js",
  "/afriflow-admin-market.css",
  "/afriflow-admin-market.js",
  "/afriflow-admin-market-img.js",
  "/afriflow-countries.js",
  "/afriflow-first-use.css",
  "/afriflow-first-use.js",
  "/afriflow-glass-restore.css",
  "/afriflow-home-animation.js",
  "/afriflow-simple-glass.js",
  "/afriflow-simple-glass.css",
  "/vendor/af-vision-0.10.18/LICENSE",
  "/vendor/af-vision-0.10.18/NOTICE.txt",
  "/vendor/af-vision-0.10.18/vision_bundle.mjs",
  "/vendor/af-vision-0.10.18/vision_wasm_internal.js",
  "/vendor/af-vision-0.10.18/vision_wasm_internal.wasm",
  "/vendor/simple-liquid-glass/web-component.esm.js",
  "/vendor/simple-liquid-glass/LICENSE",
  "/vendor/simple-liquid-glass/THIRD_PARTY_NOTICES.md",
  "/afriflow-glass-hq.js",
  "/afriflow-glass-hq.css",
  "/vendor/glass-hq/index.js",
  "/vendor/glass-hq/engine-zniq-GV3.js",
  "/vendor/glass-hq/LICENSE",
  "/afriflow-snow.js",
  "/afriflow-pull-refresh.js",
  "/afriflow-eye-history.js",
  "/afriflow-intro-white.mp4",
  "/afriflow-intro-mobile-540.mp4",
  "/afriflow-market-hero.css",
  "/afriflow-order-cards.css",
  "/afriflow-overlay-isolation.css",
  "/afriflow-payment-simulation.js",
  "/afriflow-profile.js",
  "/afriflow-perf-rum.js",
  "/afriflow-push.js",
  "/afriflow-theme-favorites.css",
  "/afriflow-ux-polish.css",
  "/afriflow-workspace.js",
  "/avatar-3d",
  "/avatar-3d/",
  "/avatar-3d/admin-intro-preview.js",
  "/avatar-3d/avatar-controller.js",
  "/avatar-3d/avatar.js",
  "/avatar-3d/conversation-states.js",
  "/avatar-3d/index.html",
  "/avatar-3d/intro-assistant.js",
  "/avatar-3d/model-viewer.js",
  "/avatar-3d/models/afriflow-assistante.glb",
  "/avatar-3d/style.css",
  "/avatar.jpg",
  "/document-excel-editor.js",
  "/document-permissions.js",
  "/document-urgency.js",
  "/icons/apple-touch-icon-adaptive.png",
  "/icons/icon-192-v3.png",
  "/icons/icon-512-v3.png",
  "/icons/icon-512-maskable-v3.png",
  "/icons/apple-touch-icon-v3.png",
  "/icons/apple-touch-icon-v2.png",
  "/icons/icon-192-v2.png",
  "/icons/icon-512-maskable-v2.png",
  "/icons/icon-512-v2.png",
  "/index.html",
  "/logo.png",
  "/logo.svg",
  "/manifest.webmanifest",
  "/market-country-logo.js",
  "/market.css",
  "/market.js",
  "/modules/admin/access-controls.js",
  "/modules/assistant/chat-ui.js",
  "/modules/assistant/math-rendering.js",
  "/modules/auth/account-management.js",
  "/modules/auth/admin-mfa.js",
  "/modules/auth/oauth-icons.js",
  "/modules/collaboration/attendance.css",
  "/modules/collaboration/attendance.js",
  "/modules/collaboration/meetings.js",
  "/modules/collaboration/notification-settings.css",
  "/modules/collaboration/notification-settings.js",
  "/modules/collaboration/visio.js",
  "/modules/documents/document-viewer.js",
  "/modules/documents/dropbox-browser.js",
  "/modules/documents/office-editor.css",
  "/modules/documents/word-editor-loader.js",
  "/modules/documents/word-editor.js",
  "/modules/messaging/app-link.js",
  "/modules/messaging/internal-messaging.js",
  "/modules/roadmap/timeline.js",
  "/modules/ui/animated-background.js",
  "/modules/ui/safe-html.js",
  "/modules/ui/startup.css",
  "/modules/ui/startup.js",
  "/style.css",
  "/sw.js",
  "/updates.js",
  "/vendor/DOMPurify-LICENSE.txt",
  "/vendor/purify.min.js",
  "/verify-certificate",
  "/verify-certificate.html",
  "/afriflow-member-card.css",
  "/afriflow-member-card.js",
  "/afriflow-holder-card.css",
  "/afriflow-holder-card.js",
  "/afriflow-card-session.js",
  "/verifier-carte-membre",
  "/verifier-carte-membre.html",
  "/verifier-carte-membre.js"
]);
export default {
  async fetch(request, env) {
    if(new URL(request.url).pathname==="/api/member-card-verify")return memberCardVerify({request,env});
    if(new URL(request.url).pathname==="/api/performance")return collectPerformance(request,env);
    // The same list applies if a Pages environment routes a static path here.
    if (publicRoutes.has(new URL(request.url).pathname)) return env.ASSETS.fetch(request);
    return new Response('Introuvable', {
      status: 404,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'"
      }
    });
  }
};

const headers={"Cache-Control":"no-store","Content-Type":"application/json; charset=utf-8","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"};
const answer=(data,status)=>new Response(JSON.stringify(data),{status,headers});
async function memberCardVerify({request,env},fetchUpstream=fetch){
  if(request.method!=="POST")return answer({error:"Méthode non autorisée."},405);
  const origin=new URL(request.url).origin;
  if(request.headers.get("origin")&&request.headers.get("origin")!==origin)return answer({error:"Origine non autorisée."},403);
  const endpoint=env.AF_CARD_VERIFY_ENDPOINT || (origin==="https://afriflow.pages.dev"
    ? "https://jgvwdpzevghfavmpjbqp.supabase.co/functions/v1/afriflow-member-card" : "");
  if(typeof endpoint!=="string"||!/^https:\/\/[a-z0-9]+\.supabase\.co\/functions\/v1\/afriflow-member-card$/.test(endpoint))return answer({error:"Vérification indisponible."},503);
  // Forward only scans; the upstream validates the bearer independently.
  const authorization=request.headers.get("authorization")||"";
  if(!/^Bearer [^\s]+$/i.test(authorization))return answer({error:"Connexion AfriFlow requise."},401);
  const reader=request.body?.getReader();
  if(!reader)return answer({error:"Demande invalide."},400);
  const decoder=new TextDecoder();
  let raw="",size=0;
  try{
    while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;
      if(size>256){await reader.cancel();return answer({error:"Demande trop longue."},413);}
      raw+=decoder.decode(value,{stream:true});
    }
    raw+=decoder.decode();
    const payload=JSON.parse(raw);
    if(payload?.action!=="verify"||typeof payload.token!=="string"||!/^([a-f0-9]{48})$/.test(payload.token))return answer({error:"Lien invalide."},404);
    const upstream=await fetchUpstream(endpoint,{method:"POST",redirect:"error",headers:{origin,authorization,"Content-Type":"application/json"},
      body:JSON.stringify({action:"verify",token:payload.token}),signal:AbortSignal.timeout(6000)});
    if(upstream.status===401)return answer({error:"Connexion AfriFlow requise."},401);
    if(upstream.status===403)return answer({error:"Réservé aux actionnaires approuvés."},403);
    if(upstream.status===404)return answer({error:"Lien invalide ou expiré."},404);
    if(upstream.status===429)return new Response('{"error":"Réessaie dans une minute."}',{status:429,headers:{...headers,"Retry-After":"60"}});
    if(!upstream.ok)return answer({error:"Vérification indisponible."},503);
    const {name,status}=await upstream.json();
    return answer({name,status},200);
  }catch{return answer({error:"Vérification indisponible."},503);}
}

// Disabled by default; no identity or raw navigation information reaches storage.
// Never add an authentication/user lookup here. Inputs are untrusted estimates.
async function collectPerformance(request,env){
  const done=status=>new Response(null,{status,headers:{
    "Cache-Control":"no-store","Referrer-Policy":"no-referrer",
    "X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow"
  }});
  if(env?.AF_PERF_ENABLED!=="1"||typeof env?.AF_PERF?.writeDataPoint!=="function"||
     !/^[a-z0-9-]{1,32}$/.test(env?.AF_PERF_RELEASE||""))return done(404);
  if(request.method!=="POST")return done(405);
  const url=new URL(request.url);
  if(url.search||request.headers.get("origin")!==url.origin||
     (request.headers.has("sec-fetch-site")&&request.headers.get("sec-fetch-site")!=="same-origin"))return done(403);
  if(request.headers.get("sec-gpc")==="1"||request.headers.get("dnt")==="1")return done(204);
  if(request.headers.has("authorization")||request.headers.has("cookie")||
     request.headers.has("referer"))return done(400);
  if(!/^application\/json(?:;\s*charset=utf-8)?$/i.test(request.headers.get("content-type")||""))return done(415);
  if(Number(request.headers.get("content-length"))>128)return done(413);
  const reader=request.body?.getReader();
  if(!reader)return done(400);
  let raw="",size=0;
  try{
    const decoder=new TextDecoder();
    while(true){
      const {done:finished,value}=await reader.read();
      if(finished)break;
      size+=value.length;
      if(size>128){await reader.cancel();return done(413);}
      raw+=decoder.decode(value,{stream:true});
    }
    raw+=decoder.decode();
    const p=JSON.parse(raw);
    if(!p||Array.isArray(p)||Object.keys(p).sort().join(",")!=="bucket,metric,release,v"||
       p.v!==1||p.release!==env.AF_PERF_RELEASE)return done(400);
    const rules={LCP:[100,600],INP:[25,400],CLS:[0.01,100]};
    if(typeof p.metric!=="string"||!Object.prototype.hasOwnProperty.call(rules,p.metric))return done(400);
    const [step,max]=rules[p.metric];
    if(!Number.isInteger(p.bucket)||p.bucket<0||p.bucket>max)return done(400);
    // Country comes from Cloudflare edge metadata, never a browser location API.
    // Only three coarse country groups and Other; no IP stored in this dataset.
    const country=["BF","TG","FR"].includes(request.cf?.country)?request.cf.country:"OTHER";
    env.AF_PERF.writeDataPoint({
      indexes:[p.metric],
      blobs:[p.metric,country,env.AF_PERF_RELEASE],
      doubles:[p.bucket*step]
    });
    return done(204);
  }catch{return done(400);}
}
