/* Local-only visual indicator for an explicitly selected and published screen.
   No screenshots, screen reading, keyboard input, or remote control. */
const path=require('node:path');const {randomUUID}=require('node:crypto');const os=require('node:os');
module.exports=function createShareIndicator(target,{BrowserWindow,ipcMain,screen,powerMonitor,app,Menu,parseSafeUrl,now=Date.now,uuid=randomUUID,supported=process.platform==='win32'&&Number(os.release().split('.')[2])>=19041}){
 const web=target.webContents;let lease=null,overlay=null,badge=null,active=false,disposed=false;
 const signal='afriflow:share-indicator:state',grantChannel='afriflow:share-indicator:grant',menuChannel='afriflow:share-indicator:menu',stopChannel='afriflow:share-indicator:stop';
 function destroy(){const old=overlay,oldBadge=badge;overlay=null;badge=null;active=false;if(old&&!old.isDestroyed())old.destroy();if(oldBadge&&!oldBadge.isDestroyed())oldBadge.destroy();}
 function clear(){lease=null;destroy();}
 function matchingDisplay(id){return id&&screen.getAllDisplays().find(d=>String(d.id)===id);}
 function fresh(){return lease&&now()-lease.started<=43200000&&now()-lease.last<=(lease.confirmed?6000:15000);}
 // On Windows a transparent hidden HWND may reject display affinity until it is mapped.
 // Map an empty, fully invisible, click-through HWND first; never load the HUD before protection succeeds.
 function prepareProtected(w){
  w.setContentProtection(true);if(w.isContentProtected())return false;
  if(typeof w.setOpacity!=='function'||typeof w.getOpacity!=='function')return null;
  w.setOpacity(0);w.setIgnoreMouseEvents(true);if(w.getOpacity()!==0)return null;
  w.showInactive();w.setContentProtection(true);return w.isContentProtected()?true:null;
 }
 function revealProtected(w,staged,clickable){
  if(!w.isContentProtected())return false;
  if(staged){w.setOpacity(1);if(!w.isContentProtected())return false;if(clickable)w.setIgnoreMouseEvents(false);}
  else w.showInactive();
  return true;
 }
 function present(){
  if(overlay||!lease||!active||!supported||lease.unavailable)return;
  const d=matchingDisplay(lease.displayId);if(!d){clear();return;}
  let w;const capturedLease=lease;
  function failed(){if(lease===capturedLease){lease.unavailable=true;destroy();}}
  try{
   w=new BrowserWindow({...d.bounds,show:false,frame:false,transparent:true,resizable:false,movable:false,focusable:false,skipTaskbar:true,hasShadow:false,alwaysOnTop:true,fullscreenable:false,minimizable:false,maximizable:false,webPreferences:{contextIsolation:true,sandbox:true,nodeIntegration:false,partition:'afriflow-share-indicator'}});
   overlay=w;w.setIgnoreMouseEvents(true);const staged=prepareProtected(w);if(staged===null){failed();return;}
   w.setAlwaysOnTop(true,'screen-saver');w.webContents.setWindowOpenHandler(()=>({action:'deny'}));w.webContents.on('will-navigate',e=>e.preventDefault());w.webContents.on('render-process-gone',failed);
   w.once('closed',()=>{if(overlay===w){overlay=null;active=false;}});
   const showRim=()=>{if(overlay===w&&active&&fresh()&&!w.isDestroyed()&&!revealProtected(w,staged,false))failed();};
   if(!staged)w.once('ready-to-show',showRim);
   w.loadFile(path.join(__dirname,'share-indicator.html')).then(()=>{if(staged)showRim();}).catch(failed);
   // Separate small clickable surface. The full-screen rim never receives input.
   const width=244,height=65;const b=new BrowserWindow({x:Math.round(d.bounds.x+(d.bounds.width-width)/2),y:d.bounds.y+d.bounds.height-height-18,width,height,show:false,frame:false,transparent:true,resizable:false,movable:false,focusable:true,skipTaskbar:true,hasShadow:false,alwaysOnTop:true,fullscreenable:false,minimizable:false,maximizable:false,webPreferences:{preload:path.join(__dirname,'share-indicator-badge-preload.js'),contextIsolation:true,sandbox:true,nodeIntegration:false,partition:'afriflow-share-indicator'}});
   badge=b;const badgeStaged=prepareProtected(b);if(badgeStaged===null){failed();return;}
   b.setAlwaysOnTop(true,'screen-saver');b.webContents.setWindowOpenHandler(()=>({action:'deny'}));b.webContents.on('will-navigate',e=>e.preventDefault());b.webContents.on('render-process-gone',failed);
   b.once('closed',()=>{if(badge===b)failed();});const showBadge=()=>{if(badge===b&&active&&fresh()&&!b.isDestroyed()&&!revealProtected(b,badgeStaged,true))failed();};
   if(!badgeStaged)b.once('ready-to-show',showBadge);
   b.loadFile(path.join(__dirname,'share-indicator-badge.html')).then(()=>{if(badgeStaged)showBadge();}).catch(failed);
  }catch{if(w&&!w.isDestroyed())w.destroy();failed();}
 }
 function grant(source,frame){
  clear();if(disposed||frame!==web.mainFrame||!parseSafeUrl(web.getURL()))return;
  const id=String(source?.display_id||'');const displayId=source?.id?.startsWith('screen:')&&matchingDisplay(id)&&supported?id:'';
  const stamp=now();lease={id:uuid(),frame,displayId,started:stamp,last:stamp,confirmed:false,unavailable:false};web.send(grantChannel,{id:lease.id,mode:displayId?'screen':'window'});
 }
 function receive(event,p){
  if(disposed||!lease||!p||typeof p.active!=='boolean'||p.id!==lease.id||event.sender!==web||event.senderFrame!==web.mainFrame||event.senderFrame!==lease.frame||!parseSafeUrl(event.senderFrame.url)||!parseSafeUrl(web.getURL()))return;
  if(!fresh()){clear();return;}if(p.end===true){clear();return;}
  lease.last=now();lease.confirmed=true;if(!p.active||!lease.displayId){destroy();return;}active=true;present();
 }
 function validMenu(event){return !disposed&&active&&fresh()&&badge&&!badge.isDestroyed()&&event.sender===badge.webContents&&event.senderFrame===badge.webContents.mainFrame&&event.senderFrame.url===require('node:url').pathToFileURL(path.join(__dirname,'share-indicator-badge.html')).href;}
 function reveal(){if(target.isDestroyed())return;target.show();if(target.isMinimized())target.restore();target.focus();}
 function menu(event){if(!validMenu(event)||!Menu)return;const id=lease.id;const still=()=>lease&&active&&fresh()&&lease.id===id&&!web.isDestroyed()&&web.mainFrame===lease.frame&&parseSafeUrl(web.getURL());
   Menu.buildFromTemplate([{label:'Revenir sur AfriMeet',click:()=>{if(still())reveal();}},{label:'Arrêter le partage',click:()=>{if(still())web.send(stopChannel,{id});}}]).popup({window:badge});
 }
 ipcMain.on(menuChannel,menu);ipcMain.on(signal,receive);const timer=setInterval(()=>{if(lease&&!fresh())clear();},1000);timer.unref?.();
 function navigation(_e,url,inPlace,main){if(url&&typeof url==='object'){if(url.isMainFrame&&!url.isSameDocument)clear();}else if(!inPlace&&main)clear();}
 function dispose(){if(disposed)return;disposed=true;clear();clearInterval(timer);ipcMain.removeListener(signal,receive);ipcMain.removeListener(menuChannel,menu);screen.removeListener('display-removed',clear);screen.removeListener('display-added',clear);screen.removeListener('display-metrics-changed',clear);powerMonitor.removeListener('suspend',clear);app.removeListener('before-quit',dispose);}
 web.on('did-start-navigation',navigation);web.on('render-process-gone',clear);web.once('destroyed',dispose);target.once('closed',dispose);screen.on('display-removed',clear);screen.on('display-added',clear);screen.on('display-metrics-changed',clear);powerMonitor.on('suspend',clear);app.once('before-quit',dispose);
 return{grant,clear,dispose};
};
