const {test}=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const fs=require('node:fs'),path=require('node:path');
const main=fs.readFileSync(path.join(__dirname,'main.js'),'utf8');
const src=main.slice(main.indexOf('function chooseScreenSource(target'),main.indexOf('function createWindow()'));
const get=new Function('BrowserWindow','ipcMain','desktopCapturer','path','__dirname','require','parseSafeUrl',src+'; return configureScreenShare;');
function fixture(){
 const frame={},origin='https://afriflow.pages.dev';let handler,picker,closed=false;
 const handlers=new Map(),listener=new EventEmitter(),calls=[],sourceScreen={id:'screen:1',name:'Écran 1'},sourceWindow={id:'window:1',name:'Notes'},other={id:'window:picker',name:'Picker'};
 const ipcMain={handle:(ch,fn)=>handlers.set(ch,fn),removeHandler:ch=>handlers.delete(ch),on:(ch,fn)=>listener.on(ch,fn),removeListener:(ch,fn)=>listener.removeListener(ch,fn)};
 class Picker extends EventEmitter{
  constructor(opts){super();picker=this;this.opts=opts;this.webContents=new EventEmitter();this.webContents.setWindowOpenHandler=()=>{};this.webContents.mainFrame={url:require('node:url').pathToFileURL(path.join(__dirname,'share-picker.html')).href};}
  loadFile(){return Promise.resolve()}
  getMediaSourceId(){return 'window:picker'}
  isDestroyed(){return !!this.dead}destroy(){this.dead=true;this.emit('closed')}
  show(){}focus(){}
 }
 const target={isDestroyed:()=>closed,webContents:{isDestroyed:()=>closed,mainFrame:frame,getURL:()=>origin,session:{setDisplayMediaRequestHandler(fn){handler=fn}}}};
 get(Picker,ipcMain,{getSources:async(opts)=>{calls.push(opts);return opts.types[0]==='screen'?[sourceScreen]:[sourceWindow,other]}},path,__dirname,require,u=>u===origin)(target);
 const run=(extra={})=>new Promise(resolve=>handler({frame,userGesture:true,videoRequested:true,securityOrigin:origin,...extra},resolve));
 const event=()=>({sender:picker.webContents,senderFrame:picker.webContents.mainFrame});
 return {run,event:()=>event(),handlers,listener,calls,sourceScreen,sourceWindow,frame,get picker(){return picker},close(){closed=true}};
}
const list='afriflow:share-picker:list',choose='afriflow:share-picker:choose',cancel='afriflow:share-picker:cancel';
test('rejects unauthorized origin, frame, gesture or audio-only requests before showing picker',async()=>{
 for(const extra of [{userGesture:false},{securityOrigin:'https://example.test'},{frame:{}},{videoRequested:false}]){
  const f=fixture();assert.deepEqual(await f.run(extra),{});assert.equal(f.picker,undefined);
 }
});
test('local sandboxed dialog requires a valid list and final selection, ignores spoofed IPC and excludes its own window',async()=>{
 const f=fixture(),pending=f.run();assert(f.picker.opts.modal);assert(f.picker.opts.webPreferences.sandbox&&f.picker.opts.webPreferences.contextIsolation);
 const e=f.event();assert.equal(f.handlers.get(choose)(e,'screen','screen:1'),false);
 assert.deepEqual(await f.handlers.get(list)({sender:{},senderFrame:{}},'screen'),[]);
 assert.deepEqual(await f.handlers.get(list)(e,'window'),[{id:'window:1',name:'Notes'}]);
 assert.deepEqual(f.calls[0].thumbnailSize,{width:0,height:0});
 assert.equal(f.handlers.get(choose)(e,'screen','screen:1'),false);
 assert.equal(f.handlers.get(choose)({sender:{},senderFrame:{}},'window','window:1'),false);
 assert.equal(f.handlers.get(choose)(e,'window','window:1'),true);
 assert.deepEqual(await pending,{video:f.sourceWindow});assert.equal(f.handlers.size,0);
});
test('cancel and stale original frame never capture, and handlers are cleaned',async()=>{
 const f=fixture(),p=f.run(),e=f.event();await f.handlers.get(list)(e,'screen');f.listener.emit(cancel,e);assert.deepEqual(await p,{});assert.equal(f.handlers.size,0);
 const g=fixture(),q=g.run(),ev=g.event();await g.handlers.get(list)(ev,'screen');g.close();assert.equal(g.handlers.get(choose)(ev,'screen','screen:1'),false);g.listener.emit(cancel,ev);assert.deepEqual(await q,{});
});
