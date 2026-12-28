const { app, BrowserWindow, ipcMain, dialog, shell, Menu, safeStorage, clipboard } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const { spawn } = require('child_process');
const dns = require('dns').promises;
const { Client } = require('minecraft-launcher-core');

let win;
const gameRoot = path.join(app.getPath('appData'), '.wintercraft', 'minecraft');
const versionsDir = path.join(gameRoot, 'versions');
const modsDir = path.join(gameRoot, 'mods');
const settingsFile = path.join(app.getPath('userData'), 'settings.json');
const authConfigFile = path.join(app.getPath('userData'), 'auth-config.json');
const authSessionFile = path.join(app.getPath('userData'), 'auth-session.bin');

function readAuthConfig() {
  try { return JSON.parse(fs.readFileSync(authConfigFile, 'utf8')); }
  catch {
    fs.mkdirSync(path.dirname(authConfigFile), { recursive: true });
    fs.writeFileSync(authConfigFile, JSON.stringify({ url: 'https://YOUR-PROJECT.supabase.co', anonKey: 'YOUR_SUPABASE_ANON_KEY' }, null, 2));
    return { url: '', anonKey: '' };
  }
}
function authConfigReady() {
  const c = readAuthConfig();
  return /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(String(c.url || '').trim()) && String(c.anonKey || '').length > 20 && !String(c.anonKey).includes('YOUR_');
}
function readAuthSession() {
  try {
    if (!safeStorage.isEncryptionAvailable()) return null;
    const raw = safeStorage.decryptString(fs.readFileSync(authSessionFile));
    return JSON.parse(raw);
  } catch { return null; }
}
function writeAuthSession(session) {
  if (!safeStorage.isEncryptionAvailable()) throw new Error('Защищённое хранилище Windows недоступно.');
  fs.mkdirSync(path.dirname(authSessionFile), { recursive: true });
  fs.writeFileSync(authSessionFile, safeStorage.encryptString(JSON.stringify(session)));
}
function fetchWithTimeout(url, options = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
}

async function supabaseRequest(pathname, body, accessToken) {
  if (!authConfigReady()) throw new Error('Сначала настрой Supabase: открой файл auth-config.json в папке данных TriTonLauncher.');
  const config = readAuthConfig();
  const response = await fetchWithTimeout(config.url.replace(/\/$/, '') + '/auth/v1/' + pathname, {
    method: 'POST', headers: { 'Content-Type': 'application/json', apikey: config.anonKey, ...(accessToken ? { Authorization: 'Bearer ' + accessToken } : {}) },
    body: JSON.stringify(body || {})
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.msg || result.message || result.error_description || result.error || 'Ошибка сервиса аккаунтов (' + response.status + ').');
  return result;
}
async function supabaseRpc(functionName, args = {}) {
  await currentAuthUser();
  const session = readAuthSession();
  if (!session?.access_token) throw new Error('Сначала войди в аккаунт TriTon.');
  const config = readAuthConfig();
  const response = await fetchWithTimeout(config.url.replace(/\/$/, '') + '/rest/v1/rpc/' + encodeURIComponent(functionName), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: config.anonKey, Authorization: 'Bearer ' + session.access_token },
    body: JSON.stringify(args)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.message || result.details || result.hint || result.error || 'Ошибка системы друзей (' + response.status + ').');
  return result;
}

async function currentAuthUser() {
  const session = readAuthSession();
  if (!session) return null;
  if (session.expires_at && Date.now() > session.expires_at - 60000 && session.refresh_token) {
    try {
      const refreshed = await supabaseRequest('token?grant_type=refresh_token', { refresh_token: session.refresh_token });
      writeAuthSession({ ...refreshed, expires_at: Date.now() + (Number(refreshed.expires_in || 3600) * 1000) });
      return refreshed.user || session.user;
    } catch { return null; }
  }
  return session.user || null;
}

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

ipcMain.handle('account-state', async () => ({ configured: authConfigReady(), user: await currentAuthUser(), configPath: authConfigFile }));
ipcMain.handle('account-register', async (_event, data) => {
  const email = String(data.email || '').trim().toLowerCase();
  const password = String(data.password || '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Введи корректную электронную почту.');
  if (password.length < 8) throw new Error('Пароль должен содержать не менее 8 символов.');
  const result = await supabaseRequest('signup', { email, password });
  if (result.access_token && result.user) writeAuthSession({ ...result, expires_at: Date.now() + (Number(result.expires_in || 3600) * 1000) });
  let friendId = null;
  if (result.access_token && result.user) {
    try {
      const profile = await supabaseRpc('triton_my_profile');
      friendId = Array.isArray(profile) ? profile[0]?.friend_id || null : profile?.friend_id || null;
    } catch {}
  }
  return { ok: true, needsEmailConfirmation: !result.access_token, friendId, message: result.access_token ? 'Аккаунт создан. Ты вошёл в TriTon.' : 'Проверь почту и подтверди регистрацию, затем войди.' , user: result.user ? { email: result.user.email } : null };
});
ipcMain.handle('account-login', async (_event, data) => {
  const email = String(data.email || '').trim().toLowerCase();
  const password = String(data.password || '');
  if (!email || !password) throw new Error('Введи почту и пароль.');
  const result = await supabaseRequest('token?grant_type=password', { email, password });
  if (!result.access_token || !result.user) throw new Error('Не удалось получить сессию аккаунта.');
  writeAuthSession({ ...result, expires_at: Date.now() + (Number(result.expires_in || 3600) * 1000) });
  return { ok: true, user: { email: result.user.email } };
});
ipcMain.handle('friends-my-profile', async () => {
  const rows = await supabaseRpc('triton_my_profile');
  return Array.isArray(rows) ? (rows[0] || null) : rows;
});
ipcMain.handle('friends-find-user', async (_event, friendId) => {
  const id = String(friendId || '').trim();
  if (!/^\d{8}$/.test(id)) throw new Error('ID должен состоять из 8 цифр.');
  const rows = await supabaseRpc('triton_find_user', { p_friend_id: id });
  return Array.isArray(rows) ? (rows[0] || null) : rows;
});
ipcMain.handle('friends-send-request', async (_event, friendId) => {
  const id = String(friendId || '').trim();
  if (!/^\d{8}$/.test(id)) throw new Error('ID должен состоять из 8 цифр.');
  return supabaseRpc('triton_send_friend_request', { p_friend_id: id });
});
ipcMain.handle('friends-requests', async () => supabaseRpc('triton_friend_requests'));
ipcMain.handle('friends-list', async () => supabaseRpc('triton_friends'));
ipcMain.handle('friends-respond', async (_event, data) => {
  if (!data || !/^[0-9a-f-]{36}$/i.test(String(data.requestId || ''))) throw new Error('Некорректная заявка.');
  return supabaseRpc('triton_respond_friend_request', { p_request_id: data.requestId, p_accept: !!data.accept });
});
ipcMain.handle('friends-remove', async (_event, friendId) => {
  const id = String(friendId || '').trim();
  if (!/^\d{8}$/.test(id)) throw new Error('Некорректный ID друга.');
  return supabaseRpc('triton_remove_friend', { p_friend_id: id });
});

ipcMain.handle('account-change-password', async (_event, data) => {
  const currentPassword = String(data.currentPassword || '');
  const newPassword = String(data.newPassword || '');
  if (!currentPassword || !newPassword) throw new Error('Заполни все поля пароля.');
  if (newPassword.length < 8) throw new Error('Новый пароль должен содержать не менее 8 символов.');

  await currentAuthUser();
  const savedSession = readAuthSession();
  const email = String(savedSession?.user?.email || '').trim().toLowerCase();
  if (!email || !savedSession?.access_token) throw new Error('Сначала войди в аккаунт TriTon.');

  // Verify the current password with Supabase before allowing a password change.
  const verified = await supabaseRequest('token?grant_type=password', { email, password: currentPassword });
  if (!verified.access_token) throw new Error('Не удалось проверить текущий пароль.');

  const config = readAuthConfig();
  const response = await fetchWithTimeout(config.url.replace(/\/$/, '') + '/auth/v1/user', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      apikey: config.anonKey,
      Authorization: 'Bearer ' + verified.access_token
    },
    body: JSON.stringify({ password: newPassword })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.msg || result.message || result.error_description || result.error || 'Не удалось изменить пароль (' + response.status + ').');

  writeAuthSession({
    ...savedSession,
    access_token: verified.access_token,
    refresh_token: verified.refresh_token || savedSession.refresh_token,
    user: result,
    expires_at: Date.now() + (Number(verified.expires_in || 3600) * 1000)
  });
  return { ok: true };
});
ipcMain.handle('account-logout', async () => {
  const session = readAuthSession();
  if (session?.access_token && authConfigReady()) {
    try { await supabaseRequest('logout', {}, session.access_token); } catch {}
  }
  try { fs.rmSync(authSessionFile, { force: true }); } catch {}
  return { ok: true };
});
ipcMain.handle('get-state', async () => {
  fs.mkdirSync(versionsDir, {recursive:true});
  let installed = [];
  try { installed = fs.readdirSync(versionsDir).filter(x => fs.existsSync(path.join(versionsDir,x,x+'.json'))); } catch {}
  let latest = 'не удалось определить';
  try {
    const r = await fetchWithTimeout('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json', {}, 8000);
    if (!r.ok) throw new Error('manifest unavailable');
    const m = await r.json(); latest = m.latest.release;
  } catch {}
  const settings = readSettings();
  return { installed, latest, gameRoot, username: settings.username || 'WinterPlayer', java: process.env.JAVA_HOME || 'Java будет найдена через PATH' };
});
function normalizeServer(input) {
  const name = String(input.name || '').trim().slice(0, 40);
  const host = String(input.host || '').trim().replace(/^\[|\]$/g, '').toLowerCase();
  const port = Number(input.port || 25565);
  const validHost = host.length <= 253 && (
    require('net').isIP(host) !== 0 ||
    host === 'localhost' ||
    /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(?:\.(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?))*$/i.test(host)
  );
  if (!name) throw new Error('Введи название сервера.');
  if (!validHost) throw new Error('Введи корректный IP-адрес или домен без порта.');
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Порт должен быть числом от 1 до 65535.');
  return { id: String(input.id || crypto.randomUUID()), name, host, port };
}
ipcMain.handle('server-list', async () => {
  const servers = readSettings().servers;
  return Array.isArray(servers) ? servers.filter(s => s && s.id && s.name && s.host).map(s => ({ id:String(s.id), name:String(s.name), host:String(s.host), port:Number(s.port) || 25565 })) : [];
});
ipcMain.handle('server-add', async (_event, input) => {
  const server = normalizeServer(input || {});
  const settings = readSettings();
  const servers = Array.isArray(settings.servers) ? settings.servers : [];
  if (servers.some(s => String(s.host).toLowerCase() === server.host && Number(s.port) === server.port)) {
    throw new Error('Этот адрес уже добавлен.');
  }
  saveSettings({ servers: [...servers, server] });
  return server;
});
ipcMain.handle('server-check', async (_event, input) => {
  const server = await resolveMinecraftServer(normalizeServer(input || {}));
  const net = require('net');
  const started = Date.now();
  return new Promise(resolve => {
    const socket = net.createConnection({ host: server.host, port: server.port });
    let settled = false;
    const finish = result => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve({ ...result, host: server.host, port: server.port, srvResolved: !!server.srvResolved });
    };
    socket.setTimeout(4500);
    socket.once('connect', () => finish({ online: true, latency: Date.now() - started, label: 'Порт доступен' }));
    socket.once('timeout', () => finish({ online: false, latency: null, label: 'Тайм-аут' }));
    socket.once('error', error => finish({ online: false, latency: null, label: error.code === 'ECONNREFUSED' ? 'Сервер не принимает соединения' : 'Недоступен' }));
  });
});
ipcMain.handle('server-copy-address', async (_event, input) => {
  const server = normalizeServer(input || {});
  const address = server.port === 25565 ? server.host : server.host + ':' + server.port;
  clipboard.writeText(address);
  return { ok: true, address };
});
ipcMain.handle('server-remove', async (_event, id) => {
  const settings = readSettings();
  const servers = Array.isArray(settings.servers) ? settings.servers : [];
  saveSettings({ servers: servers.filter(s => String(s.id) !== String(id)) });
  return { ok:true };
});

ipcMain.handle('save-username', async (_event, value) => {
  const username = String(value || '').trim();
  if (username && !/^[A-Za-z0-9_]{3,16}$/.test(username)) {
    throw new Error('Ник должен содержать 3–16 латинских букв, цифр или _.');
  }
  saveSettings({ username: username || 'WinterPlayer' });
  return { ok: true, username: username || 'WinterPlayer' };
});

async function resolveMinecraftServer(server) {
  // Resolve Java Edition SRV records for domains using the default port.
  if (!server || server.port !== 25565 || require('net').isIP(server.host) || server.host === 'localhost') return server;
  let timer;
  try {
    const records = await Promise.race([
      dns.resolveSrv('_minecraft._tcp.' + server.host),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('SRV lookup timeout')), 3500); })
    ]);
    const valid = records
      .filter(record => record && record.name && Number.isInteger(record.port) && record.port > 0 && record.port <= 65535)
      .sort((a, b) => a.priority - b.priority || b.weight - a.weight);
    if (!valid.length) return server;
    const selected = valid[0];
    return { ...server, host: selected.name.replace(/\.$/, ''), port: selected.port, srvResolved: true };
  } catch {
    return server;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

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
  let server = null;
  if (data.server) {
    server = normalizeServer({ name: data.server.name || 'Server', host: data.server.host, port: data.server.port });
    server = await resolveMinecraftServer(server);
    win?.webContents.send('log', server.srvResolved
      ? 'Найден DNS SRV адрес сервера: ' + server.host + ':' + server.port
      : 'Подключение к адресу сервера: ' + server.host + ':' + server.port);
  }
  const launcher = new Client();
  const opts = {
    authorization: offlineAuth(name),
    root: gameRoot,
    version: { number: baseVersion, type: 'release' },
    memory: { max: data.ram || '4G', min:'1G' },
    ...(server ? { server: { host: server.host, port: server.port } } : {}),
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
