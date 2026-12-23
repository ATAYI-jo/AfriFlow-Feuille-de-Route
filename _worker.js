// Pages serves only the exact public paths listed as exclusions in _routes.json.
// Every other request ends here, without looking up repository assets.
const publicRoutes = new Set([
  "/market-store.css",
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
  "/afriflow-intro-white.mp4",
  "/afriflow-market-hero.css",
  "/afriflow-order-cards.css",
  "/afriflow-overlay-isolation.css",
  "/afriflow-payment-simulation.js",
  "/afriflow-profile.js",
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
