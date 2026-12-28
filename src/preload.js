const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('winter', {
  state: () => ipcRenderer.invoke('get-state'),
  accountState: () => ipcRenderer.invoke('account-state'),
  accountRegister: data => ipcRenderer.invoke('account-register', data),
  accountLogin: data => ipcRenderer.invoke('account-login', data),
  accountLogout: () => ipcRenderer.invoke('account-logout'),
  accountChangePassword: data => ipcRenderer.invoke('account-change-password', data),
  saveUsername: value => ipcRenderer.invoke('save-username', value),
  launch: data => ipcRenderer.invoke('launch-game', data),
  servers: () => ipcRenderer.invoke('server-list'),
  addServer: data => ipcRenderer.invoke('server-add', data),
  removeServer: id => ipcRenderer.invoke('server-remove', id),
  installer: () => ipcRenderer.invoke('run-installer'),
  refresh: () => ipcRenderer.invoke('refresh'),
  folder: () => ipcRenderer.invoke('open-folder'),
  modsFolder: () => ipcRenderer.invoke('open-mods-folder'),
  pickJava: () => ipcRenderer.invoke('pick-java'),
  onProgress: cb => ipcRenderer.on('progress', (_,v)=>cb(v)),
  onLog: cb => ipcRenderer.on('log', (_,v)=>cb(v)),
  onClosed: cb => ipcRenderer.on('game-closed', (_,v)=>cb(v))
});
