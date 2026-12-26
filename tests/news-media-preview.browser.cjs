const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
// This runs the actual carousel IIFE against explicit simulated RPCs; no live account.
const source=fs.readFileSync('afriflow-profile.js','utf8').split('// Shared member announcements')[1];
(async()=>{
 execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','color=c=green:s=320x200:d=1','-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart','-y','/tmp/af-news-video.mp4']);
 execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','anullsrc=r=44100:cl=mono','-t','1','-c:a','libmp3lame','-y','/tmp/af-news-audio.mp3']);
 execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','testsrc2=s=160x100:r=5:d=1','-y','/tmp/af-news-image.gif']);
 execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','color=c=orange:s=640x400:d=1','-frames:v','1','-threads','1','-y','/tmp/af-news-image.png']);
 execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','color=c=darkgreen:s=640x400:d=1','-frames:v','1','-threads','1','-y','/tmp/af-news-link-thumb.jpg']);
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
 try{
 for(const [role,width] of [['admin',1000],['member',390]]){
  const page=await browser.newPage({viewport:{width,height:750}});
  const mediaId='22c09340-f73c-4c2b-9a9c-9f4b7f994001';
  const audioId='22c09340-f73c-4c2b-9a9c-9f4b7f994002';
  const gifId='22c09340-f73c-4c2b-9a9c-9f4b7f994003';
  const video=fs.readFileSync('/tmp/af-news-video.mp4'), audio=fs.readFileSync('/tmp/af-news-audio.mp3'),gif=fs.readFileSync('/tmp/af-news-image.gif');
  const photo=fs.readFileSync(process.env.LINK_DEMO_THUMB||'/tmp/af-news-link-thumb.jpg');
  await page.route('**/*',route=>route.abort()); // no network access at all
  await page.setContent('<style>#side{width:315px}#afvSidePromo,#afMemberEntry{width:300px;height:190px;background:#ddd;border-radius:20px;position:relative;display:block}</style><aside id="side" class="on"><button id="'+(role==='admin'?'afvSidePromo':'afMemberEntry')+'" data-card-mini><div>Carte membre</div></button></aside>');
  await page.evaluate(({role,mediaId,audioId,gifId,video,audio,gif,photo})=>{
    window.USER_ROLE=role==='admin'?'admin':'user';window.loggedUserEmail='test@example.invalid';
    window.afriMarketSession={access_mode:'shareholder_approved',user_id:'example'};
    let revision=1;
    const items=[{title:'Vidéo de test',body:'Annonce',media:{id:mediaId,mime:'video/mp4',size:video.length}},
      {title:'Audio de test',body:'Message',media:{id:audioId,mime:'audio/mpeg',size:audio.length}},
      {title:'Ancienne annonce',body:'Image inchangée',image:'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'},
      {title:'GIF Dropbox',body:'Animé',media:{id:gifId,mime:'image/gif',size:gif.length}},{title:'Lien utile',body:'Découvrir une ressource',external_url:'https://example.com/resource',media:{id:'22c09340-f73c-4c2b-9a9c-9f4b7f994010',mime:'image/jpeg',size:photo.length}}];
    window.calls=[];
    window.__sb={rpc:async(name,args)=>{
      if(name==='af_member_news_since')return {data:args.p_revision===revision?{revision}:{revision,items}};
      if(name==='af_save_member_news'){window.calls.push(['save',args]);items.splice(0,items.length,...args.p_items);return {data:++revision}}
      return {data:true};
    },auth:{getSession:async()=>({data:{session:{user:{id:'example'}}}})},functions:{invoke:async(name,args)=>{
      window.calls.push([name,args.headers?.['x-af-media-action']||args.body.action,args.body.id||args.headers?.['x-af-media-mime']]);
      if(args.body?.action==='link-preview')return {data:{title:'Présentation de Noël',author:'AfriFlow Démo'}};
      if(args.body?.action==='link-thumbnail')return {data:new Blob([Uint8Array.from(photo)])};
      if(args.body?.action==='status')return {data:{connected:true,privateFolder:'private',used:1,allocated:1000000000,requiredScopes:true}};
      if(args.headers?.['x-af-media-action']==='upload'){
        if(!(args.body instanceof ArrayBuffer)||('Content-Type' in args.headers))throw Error('Incorrect SDK transport');
        if(args.headers['x-af-media-mime']==='image/gif'){
          const received=Array.from(new Uint8Array(args.body));
          if(received.length!==gif.length||received.some((v,i)=>v!==gif[i]))throw Error('GIF modified');
        }
        return {data:{media:{id:'22c09340-f73c-4c2b-9a9c-'+String(1000+window.calls.length).padStart(12,'0'),mime:args.headers['x-af-media-mime'],size:args.body.byteLength}}}
      }
      const data=args.body.id===mediaId?video:args.body.id===gifId?gif:args.body.id==='22c09340-f73c-4c2b-9a9c-9f4b7f994010'?photo:audio;
      return {data:new Blob([Uint8Array.from(data)])}
    }}};
  },{role,mediaId,audioId,gifId,video:Array.from(video),audio:Array.from(audio),gif:Array.from(gif),photo:Array.from(photo)});
  await page.addScriptTag({content:source});
  await page.getByRole('button',{name:'Suivant'}).click();
  await page.getByText('Vidéo de test',{exact:true}).click();
  assert.equal(await page.evaluate(()=>window.calls.length),0,'opening detail does not download');
  await page.getByRole('button',{name:'Charger • Vidéo'}).click();
  const player=page.locator('#afNewsEditor video');
  await player.waitFor({state:'visible'});
  await page.waitForFunction(()=>document.querySelector('#afNewsEditor video')?.readyState>=1);
  assert.equal(await player.evaluate(el=>el.muted),true);
  assert.equal(await player.evaluate(el=>el.controls),true);
  await page.waitForTimeout(100);
  await page.getByRole('button',{name:'Fermer',exact:true}).click();
  await page.getByRole('button',{name:'Suivant'}).click();
  await page.getByText('Audio de test',{exact:true}).click();
  await page.getByRole('button',{name:'Charger • Message audio'}).click();
  await page.locator('#afNewsEditor audio').waitFor({state:'visible'});
  await page.waitForFunction(()=>document.querySelector('#afNewsEditor audio')?.readyState>=1);
  await page.getByRole('button',{name:'Fermer',exact:true}).click();
  await page.getByRole('button',{name:'Suivant'}).click();
  assert.equal(await page.locator('.af-story img').count(),1);
  await page.getByRole('button',{name:'Suivant'}).click();
  await page.waitForFunction(()=>document.querySelector('.af-story img')?.naturalWidth>0);
  assert.equal(await page.evaluate(()=>window.calls.filter(x=>x[2]==='22c09340-f73c-4c2b-9a9c-9f4b7f994003').length),1);
  await page.getByText('GIF Dropbox',{exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#afNewsEditor img')?.naturalWidth>0);
  assert.equal(await page.evaluate(()=>window.calls.filter(x=>x[2]==='22c09340-f73c-4c2b-9a9c-9f4b7f994003').length),1);
  await page.getByRole('button',{name:'Fermer',exact:true}).click();
  if(role==='admin'){
    await page.getByRole('button',{name:'Gérer le carrousel'}).click();
    await page.getByLabel('Titre facultatif (55 caractères)').fill('Nouveau message');
    await page.locator('#afNewsEditor input[type=file]').setInputFiles('/tmp/af-news-audio.mp3');
    await page.locator('#afNewsEditor audio').waitFor({state:'visible'});
    await page.screenshot({path:'/tmp/carrousel-media-preview-admin.png'});
    await page.getByRole('button',{name:'Publier',exact:true}).click();
    await page.getByText('Carrousel mis à jour pour les actionnaires approuvés.').waitFor();
    const save=await page.evaluate(()=>window.calls.find(x=>x[0]==='save')[1]);
    assert.equal(save.p_items[0].media.mime,'audio/mpeg');
    assert.equal(save.p_items[3].image.startsWith('data:image/gif'),true);
    assert.equal(Object.keys(save.p_items[0].media).sort().join(','),'id,mime,size');
    await page.getByLabel('Titre facultatif (55 caractères)').fill('Nouveau GIF');
    await page.locator('#afNewsEditor input[type=file]').setInputFiles('/tmp/af-news-image.gif');
    await page.waitForFunction(()=>document.querySelector('#afNewsEditor form img')?.naturalWidth>0&&!document.querySelector('#afNewsEditor form img').hidden);
    await page.getByRole('button',{name:'Publier',exact:true}).click();
    await page.getByText('Carrousel mis à jour pour les actionnaires approuvés.').waitFor();
    await page.waitForFunction(()=>window.calls.filter(x=>x[0]==='save').length===2);
    const gifSave=await page.evaluate(()=>window.calls.filter(x=>x[0]==='save').at(-1)[1]);
    assert.deepEqual(Object.keys(gifSave.p_items[0].media).sort(),['id','mime','size']);
    assert.equal(gifSave.p_items[0].media.mime,'image/gif');assert.equal(gifSave.p_items[0].media.size,gif.length);
    assert.equal(gifSave.p_items[0].image,undefined);
    await page.getByLabel('Titre facultatif (55 caractères)').fill('Nouvelle photo');
    await page.locator('#afNewsEditor input[type=file]').setInputFiles('/tmp/af-news-image.png');
    await page.locator('#afNewsEditor form canvas').waitFor({state:'visible'});
    await page.getByRole('button',{name:'Publier',exact:true}).click();
    await page.getByText('Carrousel mis à jour pour les actionnaires approuvés.').waitFor();
    await page.waitForFunction(()=>window.calls.filter(x=>x[0]==='save').length===3);
    const photoSave=await page.evaluate(()=>window.calls.filter(x=>x[0]==='save').at(-1)[1]);
    assert.equal(photoSave.p_items[0].media.mime,'image/jpeg');
    assert.equal(photoSave.p_items[0].image,undefined);
    assert.equal(photoSave.p_items[5].image.startsWith('data:image/gif'),true);
    await page.locator('#afNewsEditor article').filter({hasText:'Lien utile'}).getByRole('button',{name:'Modifier'}).click();
    await page.getByRole('button',{name:'Enlever le fichier'}).click();
    await page.getByLabel('Titre facultatif (55 caractères)').fill('');
    await page.getByLabel('Message facultatif (180 caractères)').fill('');
    await page.getByLabel('Lien externe HTTPS facultatif').fill('https://youtube.com/shorts/9TPfYKji-BM');
    await page.getByRole('button',{name:'Prévisualiser YouTube'}).click();
    await page.getByText('Aperçu importé localement.').waitFor();
    assert.equal(await page.getByLabel('Titre facultatif (55 caractères)').inputValue(),'Présentation de Noël');
    assert.equal(await page.evaluate(()=>window.calls.filter(x=>x[1]==='upload').length),3);
    await page.locator('#afNewsEditor form canvas').scrollIntoViewIfNeeded();
    await page.screenshot({path:'/tmp/carrousel-links-preview-admin.png',fullPage:true});
    await page.getByRole('button',{name:'Enregistrer',exact:true}).click();
    await page.waitForFunction(()=>window.calls.filter(x=>x[0]==='save').length===4);
    const linkSave=await page.evaluate(()=>window.calls.filter(x=>x[0]==='save').at(-1)[1]);
    assert.equal(linkSave.p_items.at(-1).external_url,'https://youtube.com/shorts/9TPfYKji-BM');
    assert.equal(linkSave.p_items.at(-1).media.mime,'image/jpeg');assert.equal(linkSave.p_items.at(-1).image,undefined);
    assert.equal(await page.evaluate(()=>window.calls.filter(x=>x[1]==='upload').length),4);
  }else{
    assert.equal(await page.getByRole('button',{name:'Gérer le carrousel'}).count(),0);
    await page.getByRole('button',{name:'Suivant'}).click();
    await page.getByText('Lien utile',{exact:true}).click();
    const external=page.getByRole('link',{name:'Ouvrir le lien externe ↗ example.com'});
    assert.equal(await external.getAttribute('href'),'https://example.com/resource');
    assert.equal(await external.getAttribute('rel'),'noopener noreferrer');
    assert.equal(await external.getAttribute('target'),'_blank');
    await page.waitForFunction(()=>document.querySelector('#afNewsEditor img')?.naturalWidth>0);
    await page.screenshot({path:'/tmp/carrousel-links-preview-member.png',fullPage:true});
    assert.equal(await page.evaluate(()=>window.calls.filter(x=>x[1]==='link-preview'||x[1]==='link-thumbnail').length),0);
  }
  await page.close();
  console.log('PASS actual carousel IIFE',role,width,'with simulated server and local silent media');
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
