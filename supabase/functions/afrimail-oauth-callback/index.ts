import {Backend,PORTAL,enabled,callbackPortal} from "../_shared/afrimail-callback.ts";
const env=(k:string)=>Deno.env.get(k);
Deno.serve(async(req)=>{let result="error",portal=PORTAL;try{if(req.method==="GET"&&enabled(env)){const q=new URL(req.url).searchParams;const state=q.get("state")||"";portal=callbackPortal(state);if(!q.get("error")){await new Backend(env).callback(state,q.get("code")||"");result="connected"}}}catch{}return new Response(null,{status:303,headers:{Location:portal+"?afrimail="+result,"Cache-Control":"no-store","Referrer-Policy":"no-referrer"}})});
