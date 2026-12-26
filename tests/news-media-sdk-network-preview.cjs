const {createHash}=require('node:crypto'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs');
const {chromium}=require('playwright');
// Test the exact SRI-pinned UMD script used by production, on a localhost TCP endpoint.
const bundle=fs.readFileSync(process.env.SUPABASE_BUNDLE);
assert.equal('sha384-'+createHash('sha384').update(bundle).digest('base64'),'sha384-EEWG1PYA07wEJ6H4elS8joZ3gkqvl6aCK2/C7303O5v/px9//3rW+W9xtVMvqVpZ');
(async()=>{
 const seen=[];
 const server=http.createServer((req,res)=>{
  if(req.url==='/'){res.setHeader('content-type','text/html');return res.end('<!doctype html><script src="/sdk.js"></script>')}
  if(req.url==='/sdk.js'){res.setHeader('content-type','application/javascript');return res.end(bundle)}
  if(req.url!=='/functions/v1/afriflow-news-media'){res.statusCode=404;return res.end()}
  const chunks=[];req.on('data',c=>chunks.push(c));req.on('end',()=>{
   const bytes=Buffer.concat(chunks);seen.push({length:bytes.length,hex:bytes.toString('hex'),contentType:req.headers['content-type'],mime:req.headers['x-af-media-mime'],action:req.headers['x-af-media-action']});
   res.setHeader('content-type','application/json');res.statusCode=bytes.length?201:400;res.end(JSON.stringify({received:bytes.length}));
  })
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await page.goto('http://127.0.0.1:'+server.address().port);
  const responses=await page.evaluate(async()=>{
    const sb=supabase.createClient(location.origin,'fake-test-key',{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
    const file=new File([Uint8Array.of(0xff,0xd8,0xff,1,2,3,4,0xff,0xd9)],'test.jpg',{type:'image/jpeg'});
    const bad=await sb.functions.invoke('afriflow-news-media',{body:file,headers:{'Content-Type':file.type,'x-af-media-action':'upload'}});
    const rows=[];
    for(const mime of ['image/jpeg','image/gif','video/mp4','audio/mpeg','audio/mp4']){
      const f=new File([await file.arrayBuffer()],'test',{type:mime});
      const result=await sb.functions.invoke('afriflow-news-media',{body:await f.arrayBuffer(),headers:{'x-af-media-mime':f.type,'x-af-media-action':'upload'}});
      rows.push({data:result.data,error:!!result.error});
    }
    return {bad:!!bad.error,rows};
  });
  assert.equal(seen.length,6);assert.equal(seen[0].length,0);assert.equal(responses.bad,true);
  for(const [i,entry]of seen.slice(1).entries()){assert.equal(entry.length,9);assert.equal(entry.hex,'ffd8ff01020304ffd9');assert.equal(entry.contentType,'application/octet-stream');assert.equal(entry.action,'upload');assert.equal(entry.mime,['image/jpeg','image/gif','video/mp4','audio/mpeg','audio/mp4'][i]);assert.deepEqual(responses.rows[i],{data:{received:9},error:false});}
  console.log('PASS production SRI-matched SDK via real Chromium/local TCP: old request payload length 0, corrected request all 5 MIME payloads exactly 9 bytes (byte-perfect).');
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
})().catch(e=>{console.error(e);process.exit(1)});
