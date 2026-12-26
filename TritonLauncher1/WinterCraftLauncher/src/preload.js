const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('winter', {
  state: () => ipcRenderer.invoke('get-state'),
  saveUsername: value => ipcRenderer.invoke('save-username', value),
  launch: data => ipcRenderer.invoke('launch-game', data),
  installer: () => ipcRenderer.invoke('run-installer'),
  refresh: () => ipcRenderer.invoke('refresh'),
  folder: () => ipcRenderer.invoke('open-folder'),
  modsFolder: () => ipcRenderer.invoke('open-mods-folder'),
  pickJava: () => ipcRenderer.invoke('pick-java'),
  onProgress: cb => ipcRenderer.on('progress', (_,v)=>cb(v)),
  onLog: cb => ipcRenderer.on('log', (_,v)=>cb(v)),
  onClosed: cb => ipcRenderer.on('game-closed', (_,v)=>cb(v))
});
