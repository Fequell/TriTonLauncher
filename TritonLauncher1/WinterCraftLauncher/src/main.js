const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { Client } = require('minecraft-launcher-core');

let win;
const gameRoot = path.join(app.getPath('appData'), '.wintercraft', 'minecraft');
const versionsDir = path.join(gameRoot, 'versions');
const modsDir = path.join(gameRoot, 'mods');
const settingsFile = path.join(app.getPath('userData'), 'settings.json');

function readSettings() {
  try {
    const value = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
    return value && typeof value === 'object' ? value : {};
  } catch {
    return {};
  }
}
function saveSettings(patch) {
  const current = readSettings();
  const next = { ...current, ...patch };
  fs.mkdirSync(path.dirname(settingsFile), { recursive: true });
  fs.writeFileSync(settingsFile, JSON.stringify(next, null, 2), 'utf8');
  return next;
}
function offlineUuid(name) {
  const hex = crypto.createHash('md5').update('OfflinePlayer:' + name).digest('hex').split('');
  hex[12] = '3';
  hex[16] = ((parseInt(hex[16], 16) & 3) | 8).toString(16);
  const s = hex.join('');
  return `${s.slice(0,8)}-${s.slice(8,12)}-${s.slice(12,16)}-${s.slice(16,20)}-${s.slice(20)}`;
}
function createWindow() {
  Menu.setApplicationMenu(null);
  win = new BrowserWindow({
    width: 1450, height: 900, minWidth: 1050, minHeight: 700,
    autoHideMenuBar: true,
    backgroundColor: '#090711', title: 'TriTonLauncher',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  win.setMenuBarVisibility(false);
  win.setAutoHideMenuBar(true);
  win.loadFile(path.join(__dirname, 'index.html'));
}
app.whenReady().then(createWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

ipcMain.handle('get-state', async () => {
  fs.mkdirSync(versionsDir, {recursive:true});
  let installed = [];
  try { installed = fs.readdirSync(versionsDir).filter(x => fs.existsSync(path.join(versionsDir,x,x+'.json'))); } catch {}
  let latest = 'не удалось определить';
  try {
    const r = await fetch('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json');
    if (!r.ok) throw new Error('manifest unavailable');
    const m = await r.json(); latest = m.latest.release;
  } catch {}
  const settings = readSettings();
  return { installed, latest, gameRoot, username: settings.username || 'WinterPlayer', java: process.env.JAVA_HOME || 'Java будет найдена через PATH' };
});
ipcMain.handle('save-username', async (_event, value) => {
  const username = String(value || '').trim();
  if (username && !/^[A-Za-z0-9_]{3,16}$/.test(username)) {
    throw new Error('Ник должен содержать 3–16 латинских букв, цифр или _.');
  }
  saveSettings({ username: username || 'WinterPlayer' });
  return { ok: true, username: username || 'WinterPlayer' };
});

function offlineAuth(name) {
  const uuid = offlineUuid(name);
  return { access_token:'0', client_token:uuid, uuid, name, user_properties:'{}',
    meta:{type:'mojang', demo:false} };
}
ipcMain.handle('launch-game', async (event, data) => {
  const name = String(data.username || 'WinterPlayer').trim();
  if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) throw new Error('Ник должен содержать 3–16 латинских букв, цифр или _.');
  saveSettings({ username: name });
  const profile = String(data.profile || '').trim();
  const baseVersion = String(data.baseVersion || '');
  const kind = String(data.kind || 'vanilla');
  if (!/^\d+\.\d+(?:\.\d+)?$/.test(baseVersion)) throw new Error('Не удалось определить версию Minecraft.');
  if (kind !== 'vanilla') {
    throw new Error('Этот профиль требует установленного Forge или OptiFine. Сначала установи соответствующий .jar через кнопку «Установить Forge / OptiFine», затем обнови список профилей.');
  }
  fs.mkdirSync(versionsDir, {recursive:true});
  const versionJson = path.join(versionsDir, baseVersion, baseVersion + '.json');
  const launcher = new Client();
  const opts = {
    authorization: offlineAuth(name),
    root: gameRoot,
    version: { number: baseVersion, type: 'release' },
    memory: { max: data.ram || '4G', min:'1G' },
    overrides: { detached: false }
  };
  launcher.on('progress', p => win?.webContents.send('progress', p));
  launcher.on('debug', d => win?.webContents.send('log', String(d)));
  launcher.on('data', d => win?.webContents.send('log', String(d)));
  launcher.on('close', code => win?.webContents.send('game-closed', code));
  win?.webContents.send('progress', {type:'Подготовка файлов Minecraft...'});
  const child = await launcher.launch(opts);
  if (!child) throw new Error('Процесс Minecraft не был создан. Проверь Java и журнал запуска.');
  child.on('error', e => win?.webContents.send('log', 'Ошибка процесса: ' + e.message));
  return { ok:true, pid: child.pid, versionJsonExists: fs.existsSync(versionJson) };
});
ipcMain.handle('run-installer', async () => {
  const result = await dialog.showOpenDialog(win, {properties:['openFile'], filters:[{name:'Java installer',extensions:['jar']}]});
  if (result.canceled || !result.filePaths[0]) return {canceled:true};
  const jar = result.filePaths[0];
  const java = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME,'bin','java.exe') : 'java';
  const child = spawn(java, ['-jar', jar], { detached:true, stdio:'ignore' });
  child.unref();
  return {ok:true, message:'Установщик открыт. После установки обнови список профилей.'};
});
ipcMain.handle('refresh', async () => {
  let installed = [];
  try { installed = fs.readdirSync(versionsDir).filter(x => fs.existsSync(path.join(versionsDir,x,x+'.json'))); } catch {}
  return installed;
});
ipcMain.handle('open-folder', async () => { fs.mkdirSync(gameRoot,{recursive:true}); await shell.openPath(gameRoot); });
ipcMain.handle('open-mods-folder', async () => { fs.mkdirSync(modsDir,{recursive:true}); const error = await shell.openPath(modsDir); if (error) throw new Error(error); return { ok:true, path:modsDir }; });
ipcMain.handle('pick-java', async () => {
  const r = await dialog.showOpenDialog(win,{properties:['openFile'],filters:[{name:'Java',extensions:['exe']}]});
  return r.canceled ? null : r.filePaths[0];
});
