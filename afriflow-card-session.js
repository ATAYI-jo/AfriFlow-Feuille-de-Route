(function(){
  "use strict";
  if(!window.supabase)return;
  var SUPABASE_URL = 'https://jgvwdpzevghfavmpjbqp.supabase.co';
var SUPABASE_ANON_KEY = 'sb_publishable_thG-VR-mBxbbYIUGw4x2rA_nnFgwyBo';
  const client=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{
    auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:"afriflow.auth.v1"}
  });
  window.afCardReadSession=async()=>{
    const result=await client.auth.getSession();
    return result.error?null:result.data.session?.access_token||null;
  };
  window.afCardOnSessionChange=callback=>client.auth.onAuthStateChange(event=>{
    if(event==="SIGNED_OUT"||event==="SIGNED_IN")setTimeout(callback,0);
  });
})();
