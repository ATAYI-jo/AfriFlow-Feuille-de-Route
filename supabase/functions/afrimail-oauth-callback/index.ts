import {Backend,PORTAL,enabled} from "../_shared/afrimail.ts";
const env=(k:string)=>Deno.env.get(k);
Deno.serve(async(req)=>{let result="error";try{if(req.method==="GET"&&enabled(env)){const q=new URL(req.url).searchParams;if(!q.get("error")){await new Backend(env).callback(q.get("state")||"",q.get("code")||"");result="connected"}}}catch{}return new Response(null,{status:303,headers:{Location:PORTAL+"?afrimail="+result,"Cache-Control":"no-store","Referrer-Policy":"no-referrer"}})});
