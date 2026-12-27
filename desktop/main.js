const { app, BrowserWindow, shell, Tray, Menu, Notification, ipcMain, nativeImage, powerMonitor, dialog, desktopCapturer, screen } = require('electron');
let autoUpdater = null;
try { ({ autoUpdater } = require('electron-updater')); }
catch (error) { console.warn('AfriFlow: updater unavailable; manual installation remains possible:', error?.code || error?.name || 'error'); }
const path = require('path');
const fs = require('fs');
const createShareIndicator = require('./share-indicator');
const HOME = 'https://afriflow.pages.dev/';
const allowed = new Set(['afriflow.pages.dev','atayi-jo.github.io']);
const teamsHosts = new Set(['teams.microsoft.com','teams.live.com','teams.microsoft.us']);
const single = app.requestSingleInstanceLock();
let win, tray, quitting = false;
let startAtLogin = true;
let lastRecovery = 0;
let updateReady = false;
function messageTarget(args) {
  for (const arg of args) {
    if (typeof arg !== 'string' || !arg.startsWith('afriflow://')) continue;
    try {
      const url = new URL(arg);
      if (url.protocol !== 'afriflow:') continue;
      const kind = url.host === 'meeting' ? 'meeting' : url.host === 'message' ? 'message' : '';
      const id = kind && url.searchParams.get(kind);
      if (!id || !(kind === 'meeting' ? /^m[a-z0-9]{5,35}$/ : /^[0-9]{10,17}:[a-z0-9]{1,16}$/).test(id)) continue;
      const dest = new URL(HOME);
      dest.searchParams.set(kind, id);
      return dest.href;
    } catch (_) {}
  }
  return '';
}
let pendingMessageUrl = messageTarget(process.argv);
function openLinkedMessage(args) {
  const target = messageTarget(args);
  if (!target) return false;
  if (win && !win.isDestroyed()) {
    const id = new URL(target).searchParams.get('meeting');
    if (id) previewMeeting({meetingId:id});
    else { win.loadURL(target).catch(err => console.warn('AfriFlow linked message:', err.message)); reveal(); }
  } else {
    pendingMessageUrl = target;
    if (app.isReady()) reveal();
  }
  return true;
}
// Keep the same installation and userData directory; do not uninstall to update.
function installDownloadedUpdate() {
  if (!autoUpdater || !updateReady) return;
  quitting = true;
  autoUpdater.quitAndInstall(false, true);
}
function checkForUpdates() {
  if (!autoUpdater || process.platform !== 'win32' || !app.isPackaged) return;
  autoUpdater.checkForUpdates().catch(err => console.warn('AfriFlow update check:', err.message));
}
function configureUpdates() {
  if (!autoUpdater || process.platform !== 'win32' || !app.isPackaged) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;
  autoUpdater.on('error', err => console.warn('AfriFlow update:', err.message));
  autoUpdater.on('update-downloaded', info => {
    updateReady = true;
    const choice = dialog.showMessageBoxSync({
      type: 'info', title: 'Mise à jour AfriFlow',
      message: `La version ${info.version} est prête. Installer maintenant ?`,
      detail: 'Vos documents et vos paramètres sont conservés. La mise à jour remplace l’application sans désinstallation.',
      buttons: ['Installer maintenant', 'Plus tard'], defaultId: 0, cancelId: 1
    });
    if (choice === 0) installDownloadedUpdate();
  });
  setTimeout(checkForUpdates, 30_000);
  setInterval(checkForUpdates, 6 * 60 * 60 * 1000);
}
function preferencesPath(){return path.join(app.getPath('userData'),'desktop-preferences.json');}
function readPreferences(){
  try {
    const saved=JSON.parse(fs.readFileSync(preferencesPath(),'utf8'));
    if(typeof saved.startAtLogin==='boolean')startAtLogin=saved.startAtLogin;
  }catch(_){}
}
function savePreferences(){
  try{fs.mkdirSync(app.getPath('userData'),{recursive:true});fs.writeFileSync(preferencesPath(),JSON.stringify({startAtLogin}));}
  catch(err){console.warn('AfriFlow settings could not be saved:',err.message);}
}
function configureStartup(){
  if(process.platform!=='win32'||!app.isPackaged)return;
  try{app.setLoginItemSettings({openAtLogin:startAtLogin,path:process.execPath,args:['--hidden'],name:'AfriFlow'});}
  catch(err){console.warn('AfriFlow startup registration failed:',err.message);}
}
function recover(reason){
  if(quitting||!win||win.isDestroyed()||Date.now()-lastRecovery<12000)return;
  lastRecovery=Date.now();
  console.warn('AfriFlow background recovery:',reason);
  win.webContents.loadURL(HOME).catch(err=>console.warn('AfriFlow reload failed:',err.message));
}

function parseSafeUrl(raw) {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && allowed.has(u.hostname);
  } catch { return false; }
}
function teamsUrl(raw) {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && teamsHosts.has(u.hostname) ? u.href : '';
  } catch { return ''; }
}
if (!single) {
  app.quit();
} else {
  app.on('second-instance', (_event, argv) => { if (!openLinkedMessage(argv)) reveal(); });
}
function reveal() {
  if (!win || win.isDestroyed()) { createWindow(); return; }
  win.show();
  if (win.isMinimized()) win.restore();
  win.focus();
}
function meetingDetails(details) {
  if (!details || !/^m[a-z0-9]{5,35}$/.test(String(details.meetingId || ''))) return null;
  const start = Number(details.start), duration = Number(details.dur), end = Number(details.end) || start + duration * 60000;
  const expiresAt = Math.min(Number(details.expiresAt) || end, end);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || !Number.isFinite(expiresAt) || expiresAt <= Date.now()) return null;
  return {meetingId:String(details.meetingId),meetingTitle:String(details.meetingTitle || 'Réunion AfriFlow').slice(0,160),
    start,dur:(end-start)/60000,end,stage:details.stage==='soon'?'soon':'start',expiresAt};
}
function previewMeeting(details) {
  if (!details || !/^m[a-z0-9]{5,35}$/.test(String(details.meetingId || ''))) return;
  // The user's tap goes through the authenticated server preview, which uses
  // server time even if this device clock changed after notification delivery.
  reveal();
  const target = win;
  function deliver() {
    if (!target || target.isDestroyed() || !parseSafeUrl(target.webContents.getURL())) return;
    target.webContents.send('afriflow:incoming-meeting', details);
  }
  if (target && target.webContents.isLoading()) target.webContents.once('did-finish-load',deliver);
  else deliver();
}
const meetingNotices = new Map();
function notifyMeeting(details) {
  const meeting = meetingDetails(details); if (!meeting) return;
  const key = meeting.meetingId + ':' + meeting.start + ':' + meeting.stage;
  if (meetingNotices.has(key)) return;
  const notification = new Notification({
    title:meeting.stage==='soon'?'AfriFlow · Réunion à venir':'AfriFlow · Réunion à rejoindre',
    body:meeting.meetingTitle + ' · ' + new Date(meeting.start).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'}),
    icon:path.join(__dirname,'assets','icon.png'),silent:false
  });
  meetingNotices.set(key,notification);
  notification.on('click',()=>{ notification.close(); previewMeeting(meeting); });
  const timer=setTimeout(()=>{notification.close();meetingNotices.delete(key);},Math.min(meeting.expiresAt-Date.now(),2147483647));
  if (timer.unref) timer.unref();
  notification.show();
}
function notifyFromRenderer(event, details) {
  // A compromised website outside AfriFlow must never invoke privileged APIs.
  if (!event.sender || !parseSafeUrl(event.sender.getURL())) return;
  if (!details || typeof details !== 'object') return;
  if (details.meetingId) { notifyMeeting(details); return; }
  const title = String(details.title || 'AfriFlow').slice(0, 120);
  const body = String(details.body || '').slice(0, 350);
  const notification = new Notification({
    title, body, icon: path.join(__dirname,'assets','icon.png'),
    silent: false
  });
  notification.on('click', () => {
    reveal();
  });
  notification.show();
}
ipcMain.on('afriflow:notify',notifyFromRenderer);
function presentIncomingMeeting(event, details) {
  // A scheduled invitation is a notification, never an automatic Teams launch.
  if (!event.sender || !parseSafeUrl(event.sender.getURL())) return;
  notifyMeeting(details);
}
ipcMain.on('afriflow:present-incoming-meeting',presentIncomingMeeting);
// A first-party, validated Teams link can be opened after the server check-in.
// Do not depend on a temporary popup: Electron denies such windows by design.
ipcMain.handle('afriflow:open-teams', async (event, rawUrl) => {
  if (!event.sender || !parseSafeUrl(event.sender.getURL())) return {ok:false,reason:'unauthorized'};
  const url = teamsUrl(String(rawUrl || ''));
  if (!url) return {ok:false,reason:'invalid_teams_url'};
  try {
    await shell.openExternal(url);
    return {ok:true};
  } catch (error) {
    console.warn('AfriFlow could not open Teams:', error.message);
    return {ok:false,reason:'open_failed'};
  }
});
/* A trusted, local and sandboxed chooser. The captured media source is returned
   only after the user explicitly selects it and presses Partager. */
function chooseScreenSource(target, eligible) {
  return new Promise(resolve=>{
    let picker, finished=false, revision=0, kind='', sources=new Map(), ready=false;
    const channel={list:'afriflow:share-picker:list',choose:'afriflow:share-picker:choose',cancel:'afriflow:share-picker:cancel'};
    let listBound=false,chooseBound=false,cancelBound=false;
    const expectedUrl=require('node:url').pathToFileURL(path.join(__dirname,'share-picker.html')).href;
    function finish(source){
      if(finished)return;finished=true;revision++;sources.clear();
      if(listBound)ipcMain.removeHandler(channel.list);
      if(chooseBound)ipcMain.removeHandler(channel.choose);
      if(cancelBound)ipcMain.removeListener(channel.cancel,cancel);
      if(picker&&!picker.isDestroyed())picker.destroy();
      resolve(source||null);
    }
    function pickerSender(event){
      return !finished&&ready&&picker&&!picker.isDestroyed()
        &&event.sender===picker.webContents&&event.senderFrame===picker.webContents.mainFrame
        &&event.senderFrame.url===expectedUrl;
    }
    function authorized(event){return pickerSender(event)&&eligible();}
    async function list(event,type){
      if(!authorized(event)||!['screen','window'].includes(type))return [];
      const run=++revision;kind=type;sources.clear();
      // Never capture thumbnails or window icons; source names remain in this
      // local trusted dialog and do not leave the computer.
      const items=await desktopCapturer.getSources({types:[type],thumbnailSize:{width:0,height:0},fetchWindowIcons:false});
      if(!authorized(event)||run!==revision)return [];
      for(const src of items){
        if(!src||typeof src.id!=='string'||!src.id||src.id.length>180)continue;
        if(type==='window'&&src.id===picker.getMediaSourceId?.())continue;
        sources.set(src.id,src);
      }
      return [...sources.values()].map((src,i)=>({id:src.id,name:String(src.name||('Source '+(i+1))).replace(/[\r\n]/g,' ').slice(0,160)}));
    }
    function choose(event,type,id){
      if(!authorized(event)||type!==kind||typeof id!=='string'||!sources.has(id))return false;
      const source=sources.get(id);
      // Capture occurs only after the final explicit click in the local UI.
      finish(source);return true;
    }
    function cancel(event){if(pickerSender(event))finish(null);}
    try{
      picker=new BrowserWindow({parent:target,modal:true,width:730,height:560,minWidth:530,minHeight:440,
        show:false,frame:false,resizable:true,minimizable:false,maximizable:false,fullscreenable:false,
        title:'AfriMeet · Partage d’écran',backgroundColor:'#edf3ef',
        webPreferences:{preload:path.join(__dirname,'share-picker-preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true,partition:'afriflow-share-picker',spellcheck:false}});
      picker.webContents.setWindowOpenHandler(()=>({action:'deny'}));
      picker.webContents.on('will-navigate',event=>event.preventDefault());
      picker.webContents.on('render-process-gone',()=>finish(null));
      picker.once('closed',()=>finish(null));
      picker.once('ready-to-show',()=>{if(!eligible()){finish(null);return;}picker.show();picker.focus();});
      ipcMain.handle(channel.list,list);listBound=true;
      ipcMain.handle(channel.choose,choose);chooseBound=true;
      ipcMain.on(channel.cancel,cancel);cancelBound=true;
      // The exact URL and sender checks still apply to IPC while loading.
      ready=true;
      picker.loadFile(path.join(__dirname,'share-picker.html')).catch(()=>finish(null));
    }catch(error){console.warn('AfriMeet screen picker:',error?.name||'error');finish(null);}
  });
}
function configureScreenShare(target, indicator=null) {
  let selecting=false;
  const web=target.webContents;
  function eligible(request){
    return !target.isDestroyed()&&!web.isDestroyed()&&!!request.userGesture&&request.videoRequested===true
      &&request.frame===web.mainFrame&&parseSafeUrl(request.securityOrigin)&&parseSafeUrl(web.getURL());
  }
  web.session.setDisplayMediaRequestHandler(async(request,callback)=>{
    if(selecting||!eligible(request)){callback({});return;}
    selecting=true;let result={};
    try{
      const source=await chooseScreenSource(target,()=>eligible(request));
      if(source&&eligible(request))result={video:source};
    }catch(error){console.warn('AfriMeet screen selection:',error?.name||'error');}
    finally{selecting=false;try{if(eligible(request)&&result.video){try{indicator?.grant(result.video,request.frame);}catch{indicator?.clear();}}callback(eligible(request)?result:{});}catch{indicator?.clear();}}
  },{useSystemPicker:false});
}
function createWindow() {
  win = new BrowserWindow({
    width:1200, height:840, minWidth:360, minHeight:540,
    title:'AfriFlow',autoHideMenuBar:true,
    show:false,
    icon:path.join(__dirname,'assets','icon.png'),
    webPreferences:{
      preload:path.join(__dirname,'preload.js'),
      nodeIntegration:false,contextIsolation:true,sandbox:true,
      backgroundThrottling:false
    }
  });
  configureScreenShare(win,createShareIndicator(win,{BrowserWindow,ipcMain,screen,powerMonitor,app,Menu,parseSafeUrl}));
  win.webContents.setWindowOpenHandler(({url}) => {
    if (/^https:\/\//i.test(url)) shell.openExternal(url).catch(()=>{});
    return {action:'deny'};
  });
  win.webContents.on('did-finish-load',()=>{
    if(!win.isDestroyed())win.webContents.send('afriflow:window-visibility',!win.isVisible());
  });
  win.webContents.on('render-process-gone',(_event,details)=>recover('renderer: '+details.reason));
  win.webContents.on('did-fail-load',(_event,code,description,validatedURL,isMainFrame)=>{
    if(isMainFrame&&code!==-3)console.warn('AfriFlow page not loaded:',description,validatedURL);
  });
  win.webContents.on('will-navigate',(event,url)=>{
    if(!parseSafeUrl(url)){
      event.preventDefault();
      if(/^https:\/\//i.test(url))shell.openExternal(url).catch(()=>{});
    }
  });
  win.on('hide',()=>{
    if(!win.isDestroyed())win.webContents.send('afriflow:window-visibility',true);
  });
  win.on('show',()=>{
    if(!win.isDestroyed())win.webContents.send('afriflow:window-visibility',false);
  });
  win.on('close',(event)=>{
    if(!quitting){
      event.preventDefault();
      win.hide(); // Keep the authenticated session and notification polling alive.
    }
  });
  win.once('ready-to-show',()=>{
    if(!process.argv.includes('--hidden'))reveal();
  });
  const initialUrl = pendingMessageUrl || HOME;
  pendingMessageUrl = '';
  win.loadURL(initialUrl);
}
function createTray() {
  const file=path.join(__dirname,'assets','icon.png');
  const icon=nativeImage.createFromPath(file).resize({width:20,height:20});
  tray=new Tray(icon);
  tray.setToolTip('AfriFlow — actif en arrière-plan');
  function updateMenu(){
    tray.setContextMenu(Menu.buildFromTemplate([
      {label:'Ouvrir AfriFlow',click:reveal},
      {label:'Lancer au démarrage de Windows',type:'checkbox',checked:startAtLogin,
        click:(item)=>{startAtLogin=item.checked;savePreferences();configureStartup();updateMenu();}},
      {label:'Tester une notification Windows',click:()=>{
        if(!Notification.isSupported()){
          console.warn('Notifications système Windows non prises en charge sur cet ordinateur');
          reveal();
          return;
        }
        const test=new Notification({
          title:'AfriFlow — test de notification',
          body:'Les alertes Windows fonctionnent. AfriFlow continue en arrière-plan.',
          icon:path.join(__dirname,'assets','icon.png'),
          silent:false
        });
        test.on('click',reveal);
        test.show();
      }},
      {type:'separator'},
      {label:'Vérifier les mises à jour',click:checkForUpdates},
      {label:'Installer la mise à jour téléchargée',enabled:updateReady,click:installDownloadedUpdate},
      {type:'separator'},
      {label:'Quitter complètement',click:()=>{quitting=true;app.quit();}}
    ]));
  }
  updateMenu();
  tray.on('double-click',reveal);
}
app.whenReady().then(()=>{
  if(!single)return;
  if(process.platform==='win32') {
    app.setAppUserModelId('africa.afriflow.desktop');
    if (app.isPackaged) app.setAsDefaultProtocolClient('afriflow');
  }
  readPreferences();
  // Enable background launch by default on the first run, but honor manual opt-out.
  configureStartup();
  configureUpdates();
  createTray();
  createWindow();
  powerMonitor.on('resume',()=>{
    if(win&&!win.isDestroyed())win.webContents.send('afriflow:refresh');
  });
});
app.on('window-all-closed',()=>{ /* Stay in tray until explicit Quit */ });
app.on('activate',reveal);
app.on('before-quit',()=>{quitting=true});

