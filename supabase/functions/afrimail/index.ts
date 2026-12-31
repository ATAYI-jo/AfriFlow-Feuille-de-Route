import {Backend,Failure,enabled,response,isAllowedOrigin} from "../_shared/afrimail.ts";
const env=(k:string)=>Deno.env.get(k);
Deno.serve(async(req)=>{
 if(req.headers.get("origin")&&!isAllowedOrigin(req.headers.get("origin")))return response(req,{error:"origin_denied"},403);
 if(req.method==="OPTIONS")return response(req,{});
 if(req.method!=="POST")return response(req,{error:"method_not_allowed"},405);
 try{const b=new Backend(env);const user=await b.user(req);if(!enabled(env))return response(req,{status:"unavailable"});
 const len=Number(req.headers.get("content-length")||0);if(len>150000)throw new Failure(413,"request_too_large");const reader=req.body?.getReader();if(!reader)throw new Failure(400,"invalid_request");const dec=new TextDecoder();let raw="",size=0;try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>150000){await reader.cancel();throw new Failure(413,"request_too_large")}raw+=dec.decode(value,{stream:true})}raw+=dec.decode()}finally{reader.releaseLock()}let body;try{body=JSON.parse(raw)}catch{throw new Failure(400,"invalid_request")}return response(req,await b.actions(req,body,user.id));}catch(e){return response(req,{error:e instanceof Failure?e.code:"unavailable"},e instanceof Failure?e.status:503)}
});
