const {contextBridge,ipcRenderer}=require('electron');contextBridge.exposeInMainWorld('AfriShareBadge',Object.freeze({openMenu:()=>ipcRenderer.send('afriflow:share-indicator:menu')}));
