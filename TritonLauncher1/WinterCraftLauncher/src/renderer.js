const $=id=>document.getElementById(id);
function status(s){$('status').textContent=s}
function log(s){$('log').textContent=String(s).slice(-700)}
const catalog = [
 {id:'1.16.5', label:'Minecraft 1.16.5 — Vanilla', base:'1.16.5', kind:'vanilla'},
 {id:'1.16.5-forge', label:'Minecraft 1.16.5 — Forge', base:'1.16.5', kind:'forge'},
 {id:'1.16.5-optifine', label:'Minecraft 1.16.5 — OptiFine', base:'1.16.5', kind:'optifine'},
 {id:'1.12.2', label:'Minecraft 1.12.2 — Vanilla', base:'1.12.2', kind:'vanilla'},
 {id:'1.12.2-forge', label:'Minecraft 1.12.2 — Forge', base:'1.12.2', kind:'forge'},
 {id:'1.12.2-optifine', label:'Minecraft 1.12.2 — OptiFine', base:'1.12.2', kind:'optifine'},
 {id:'latest', label:'Minecraft — Latest release (Vanilla)', base:'latest', kind:'vanilla'},
 {id:'latest-forge', label:'Minecraft — Latest release (Forge)', base:'latest', kind:'forge'},
 {id:'latest-optifine', label:'Minecraft — Latest release (OptiFine)', base:'latest', kind:'optifine'}
];
let usernameSaveTimer;
function saveUsername(){
 const value=$('username').value.trim();
 clearTimeout(usernameSaveTimer);
 usernameSaveTimer=setTimeout(async()=>{
  try{await window.winter.saveUsername(value)}catch(e){status(e.message)}
 },250);
}
$('username').addEventListener('input', saveUsername);
function setProfiles(list){
 const sel=$('profile'), old=sel.value; sel.innerHTML='';
 for(const item of catalog){
   const o=document.createElement('option');
   o.value=item.id;o.textContent=item.label;
   const installed = item.kind==='vanilla' && list.includes(item.base==='latest'?(window.winterState?.latest||''):item.base);
   if(item.kind!=='vanilla') o.textContent += ' — установщик нужен';
   else if(installed) o.textContent += ' ✓';
   sel.appendChild(o);
 }
 if([...sel.options].some(o=>o.value===old))sel.value=old;
}
function selectedProfile(){
 const id=$('profile').value;
 const item=catalog.find(x=>x.id===id)||catalog[0];
 return {...item, base:item.base==='latest'?(window.winterState?.latest||''):item.base};
}
async function refresh(){
 try{const s=await window.winter.state();window.winterState=s;$('latest').textContent=s.latest;$('progress').textContent='';$('username').value=s.username||'WinterPlayer';setProfiles(s.installed);status('Папка игры: '+s.gameRoot)}
 catch(e){status('Ошибка чтения папки игры');log(e.message)}
}
$('play').onclick=async()=>{
 try{
  clearTimeout(usernameSaveTimer);
  const saved=await window.winter.saveUsername($('username').value);
  $('username').value=saved.username;
  const p=selectedProfile();
  if(p.kind!=='vanilla') throw new Error('Forge/OptiFine пока нельзя установить автоматически в этой сборке. Используй официальный .jar установщик, затем обнови список профилей.');
  status('Запуск и проверка файлов Minecraft...');
  $('progress').textContent='Подготовка';
  const r=await window.winter.launch({username:$('username').value,profile:p.id,baseVersion:p.base,kind:p.kind,ram:$('ram').value});
  status('Minecraft запущен');$('progress').textContent=r.pid?'PID '+r.pid:'';log('Создан процесс Minecraft.');
 }catch(e){status('Ошибка запуска');$('progress').textContent='';log(e.message)}
};
$('installer').onclick=async()=>{try{const r=await window.winter.installer();status(r.canceled?'Отменено':r.message||'Установщик запущен');}catch(e){status('Не удалось открыть установщик');log(e.message)}};
$('refresh').onclick=async()=>{const v=await window.winter.refresh();setProfiles(v);status('Список профилей обновлён')};
$('openfolder').onclick=()=>window.winter.folder();
$('install1165').onclick=()=>{const p=selectedProfile();if(p.kind!=='vanilla'){status('Выбери Vanilla для автоматической загрузки.');return;}status('Нажми «Играть»: лаунчер скачает недостающие файлы и запустит Minecraft '+p.base+'.');$('play').focus()};
$('settings').onclick=()=>status('Настройки: ник, RAM и папка игры доступны на главной.');
$('profiles').onclick=()=>status('Профили загружаются из папки versions.');
$('mods').onclick=async()=>{try{const result=await window.winter.modsFolder();status('Открыта папка модов: '+result.path)}catch(e){status('Не удалось открыть папку модов');log(e.message)}};
$('min').onclick=()=>{};$('close').onclick=()=>window.close();
window.winter.onProgress(p=>{$('progress').textContent=p?.type||p?.task||'Загрузка файлов...'});
window.winter.onLog(log);window.winter.onClosed(c=>{status('Игра закрыта (код '+c+')');$('progress').textContent=''});
refresh();

// Lightweight animated snowfall overlay (no external assets required).
(()=>{
 const canvas=document.getElementById('snow'); if(!canvas) return;
 const ctx=canvas.getContext('2d'); let w=0,h=0,flakes=[];
 function resize(){const r=canvas.getBoundingClientRect();const d=Math.min(devicePixelRatio||1,2);w=r.width;h=r.height;canvas.width=Math.floor(w*d);canvas.height=Math.floor(h*d);ctx.setTransform(d,0,0,d,0,0);flakes=Array.from({length:95},()=>({x:Math.random()*w,y:Math.random()*h,r:1+Math.random()*2.2,v:.35+Math.random()*1.1,dr:(Math.random()-.5)*.45,a:.25+Math.random()*.55}))}
 function frame(){ctx.clearRect(0,0,w,h);for(const f of flakes){f.y+=f.v;f.x+=f.dr;if(f.y>h+5){f.y=-5;f.x=Math.random()*w}if(f.x>w+5)f.x=-5;if(f.x<-5)f.x=w+5;ctx.beginPath();ctx.arc(f.x,f.y,f.r,0,Math.PI*2);ctx.fillStyle=`rgba(235,220,255,${f.a})`;ctx.fill()}requestAnimationFrame(frame)}
 window.addEventListener('resize',resize);resize();frame();
})();


// TriTon account panel: credentials stay in the main process.
function showAccountPanel(){ $('accountPanel').classList.add('visible'); $('accountPanel').setAttribute('aria-hidden','false'); }
function hideAccountPanel(){ $('accountPanel').classList.remove('visible'); $('accountPanel').setAttribute('aria-hidden','true'); }
async function updateAccountState(){
 try {
  const s=await window.winter.accountState();
  $('accountStatus').textContent = !s.configured ? 'Сервис аккаунтов ещё не настроен.' : s.user ? 'Вход выполнен: '+s.user.email : 'Ты не вошёл в аккаунт TriTon.';
  $('accountConfigHint').textContent = !s.configured ? 'Нужен проект Supabase. Файл настроек: '+s.configPath : '';
  $('accountLogout').hidden = !s.user;
  $('accountSubmit').hidden = !!s.user;
  $('accountEmail').disabled = !!s.user; $('accountPassword').disabled = !!s.user;
 } catch(e){ $('accountStatus').textContent=e.message; }
}
$('account').onclick=()=>{showAccountPanel();updateAccountState()};
$('accountClose').onclick=hideAccountPanel;
$('accountMode').onclick=()=>{const reg=$('accountMode').dataset.mode!=='register';$('accountMode').dataset.mode=reg?'register':'login';$('accountMode').textContent=reg?'Уже есть аккаунт? Войти':'Нет аккаунта? Зарегистрироваться';$('accountSubmit').textContent=reg?'Зарегистрироваться':'Войти';$('accountPassword').autocomplete=reg?'new-password':'current-password';};
$('accountSubmit').onclick=async()=>{
 const email=$('accountEmail').value.trim(), password=$('accountPassword').value;
 try {
  $('accountSubmit').disabled=true;
  if($('accountMode').dataset.mode==='register'){
   const result=await window.winter.accountRegister({email,password});
   $('accountStatus').textContent=result.message;
   if(result.user){$('accountEmail').value=result.user.email;$('accountPassword').value='';}
  } else {
   const result=await window.winter.accountLogin({email,password});
   $('accountPassword').value='';$('accountStatus').textContent='Вход выполнен: '+result.user.email;
   await updateAccountState();hideAccountPanel();status('Аккаунт TriTon подключён');
  }
 } catch(e){$('accountStatus').textContent=e.message;}
 finally{$('accountSubmit').disabled=false;}
};
$('accountLogout').onclick=async()=>{try{await window.winter.accountLogout();await updateAccountState();status('Выход из аккаунта выполнен');}catch(e){$('accountStatus').textContent=e.message;}};
updateAccountState();
