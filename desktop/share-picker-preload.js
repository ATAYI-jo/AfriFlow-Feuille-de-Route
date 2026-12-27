'use strict';
const {contextBridge,ipcRenderer}=require('electron');
// Expose only the dedicated screen chooser transport; no generic IPC or files.
contextBridge.exposeInMainWorld('AfriSharePicker',Object.freeze({
 list:kind=>ipcRenderer.invoke('afriflow:share-picker:list',kind==='window'?'window':'screen'),
 choose:(kind,id)=>ipcRenderer.invoke('afriflow:share-picker:choose',kind==='window'?'window':'screen',String(id||'').slice(0,180)),
 cancel:()=>ipcRenderer.send('afriflow:share-picker:cancel')
}));
