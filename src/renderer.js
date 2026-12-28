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
   o.value=item.id;
   const latestVersion=window.winterState?.latest;
   o.textContent=item.base==='latest' && latestVersion
     ? 'Minecraft '+latestVersion+' — '+(item.kind==='vanilla'?'Vanilla':item.kind==='forge'?'Forge':'OptiFine')
     : item.label;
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
async function launchSelectedGame(server=null){
 try{
  clearTimeout(usernameSaveTimer);
  const saved=await window.winter.saveUsername($('username').value);
  $('username').value=saved.username;
  const p=selectedProfile();
  if(p.kind!=='vanilla') throw new Error('Для прямого подключения выбери Vanilla-профиль. Forge/OptiFine в этой сборке автоматически не устанавливаются.');
  status(server?'Запуск Minecraft и подключение к '+server.name+'...':'Запуск и проверка файлов Minecraft...');
  $('progress').textContent='Подготовка';
  let copiedAddress='';
  if(server){
   const copied=await window.winter.copyServerAddress(server);
   copiedAddress=copied.address;
  }
  const r=await window.winter.launch({username:$('username').value,profile:p.id,baseVersion:p.base,kind:p.kind,ram:$('ram').value,server:server?{name:server.name,host:server.host,port:server.port}:null});
  status(server?'Minecraft запущен. Подключение к '+server.name+' выполняется.':'Minecraft запущен');
  $('progress').textContent=r.pid?'PID '+r.pid:'';
  log(server?'Передан адрес сервера '+copiedAddress+'. Если сервер разрешает офлайн-вход, Minecraft подключится автоматически.':'Создан процесс Minecraft.');
 }catch(e){status('Ошибка запуска');$('progress').textContent='';log(e.message)}
}
$('play').onclick=()=>launchSelectedGame();
$('installer').onclick=async()=>{try{const r=await window.winter.installer();status(r.canceled?'Отменено':r.message||'Установщик запущен');}catch(e){status('Не удалось открыть установщик');log(e.message)}};
$('refresh').onclick=async()=>{const v=await window.winter.refresh();setProfiles(v);status('Список профилей обновлён')};
$('openfolder').onclick=()=>window.winter.folder();
$('install1165').onclick=()=>{const p=selectedProfile();if(p.kind!=='vanilla'){status('Выбери Vanilla для автоматической загрузки.');return;}status('Нажми «Играть»: лаунчер скачает недостающие файлы и запустит Minecraft '+p.base+'.');$('play').focus()};
$('settings').onclick=()=>status('Настройки: ник, RAM и папка игры доступны на главной.');
$('profiles').onclick=()=>status('Профили загружаются из папки versions.');
$('mods').onclick=async()=>{try{const result=await window.winter.modsFolder();status('Открыта папка модов: '+result.path)}catch(e){status('Не удалось открыть папку модов');log(e.message)}};
$('friends').onclick=()=>{
 $('friendsView').hidden=false;
 document.querySelector('main').classList.remove('servers-open');
 document.querySelector('main').classList.add('friends-open');
 loadFriends();
};
$('friendsBack').onclick=()=>{
 document.querySelector('main').classList.remove('friends-open');
 $('friendsView').hidden=true;
};


function friendEmpty(container, message){
 container.replaceChildren();
 const p=document.createElement('p');p.className='friendEmpty';p.textContent=message;container.appendChild(p);
}
function friendItem(name,id){
 const row=document.createElement('div');row.className='friendItem';
 const avatar=document.createElement('div');avatar.className='friendAvatar';avatar.textContent='♧';
 const info=document.createElement('div');info.className='friendItemInfo';
 const title=document.createElement('strong');title.textContent=name||'Игрок';
 const sub=document.createElement('small');sub.textContent='ID: '+id;
 info.append(title,sub);row.append(avatar,info);return {row,info};
}
async function loadFriends(){
 $('friendsStatus').textContent='Загружаю профиль и списки...';
 try{
  const profile=await window.winter.friendsMyProfile();
  if(!profile){
   $('myFriendId').textContent='Нет ID';
   $('myFriendName').textContent='Профиль не найден. Проверь настройку базы Supabase.';
   friendEmpty($('friendRequests'),'Заявки появятся здесь.');
   friendEmpty($('friendsList'),'Список друзей пуст.');
   $('friendsStatus').textContent='Профиль TriTon не найден. Убедись, что SQL-файл supabase/friends.sql выполнен в Supabase.';
   return;
  }
  $('myFriendId').textContent=profile.friend_id;
  $('myFriendName').textContent=profile.display_name||'Профиль TriTon';
  const [requests,friends]=await Promise.all([window.winter.friendsRequests(),window.winter.friendsList()]);
  const reqBox=$('friendRequests');reqBox.replaceChildren();
  if(!requests.length) friendEmpty(reqBox,'Новых заявок пока нет.');
  for(const request of requests){
   const item=friendItem(request.display_name,request.friend_id);
   if(request.direction==='incoming'){
    const accept=document.createElement('button');accept.className='accept';accept.textContent='Принять';
    accept.onclick=async()=>{try{await window.winter.friendsRespond({requestId:request.request_id,accept:true});await loadFriends();}catch(e){$('friendsStatus').textContent=e.message;}};
    const decline=document.createElement('button');decline.textContent='Отклонить';
    decline.onclick=async()=>{try{await window.winter.friendsRespond({requestId:request.request_id,accept:false});await loadFriends();}catch(e){$('friendsStatus').textContent=e.message;}};
    item.row.append(accept,decline);
   }else{
    const pending=document.createElement('small');pending.textContent='Ожидает ответа';item.row.append(pending);
   }
   reqBox.appendChild(item.row);
  }
  const friendsBox=$('friendsList');friendsBox.replaceChildren();
  if(!friends.length) friendEmpty(friendsBox,'Пока никого нет. Найди друга по ID!');
  for(const friend of friends){
   const item=friendItem(friend.display_name,friend.friend_id);
   const remove=document.createElement('button');remove.textContent='Удалить';
   remove.onclick=async()=>{try{await window.winter.friendsRemove(friend.friend_id);await loadFriends();}catch(e){$('friendsStatus').textContent=e.message;}};
   item.row.appendChild(remove);friendsBox.appendChild(item.row);
  }
  $('friendsStatus').textContent='Система друзей подключена.';
 }catch(e){
  $('friendsStatus').textContent=e.message+' Если SQL ещё не настроен, выполни supabase/friends.sql в Supabase SQL Editor.';
 }
}
$('copyFriendId').onclick=async()=>{
 const id=$('myFriendId').textContent;
 if(!/^\d{8}$/.test(id)){ $('friendsStatus').textContent='Сначала войди в аккаунт и загрузи свой ID.';return; }
 try{await navigator.clipboard.writeText(id);$('friendsStatus').textContent='Твой ID скопирован.';}
 catch{$('friendsStatus').textContent='Не удалось скопировать. Выдели ID мышью и нажми Ctrl+C.';}
};
$('friendSearchForm').addEventListener('submit',async event=>{
 event.preventDefault();
 const id=$('friendIdInput').value.trim();
 const resultBox=$('friendSearchResult');
 resultBox.textContent='Ищу игрока...';
 try{
  const found=await window.winter.friendsFindUser(id);
  resultBox.replaceChildren();
  if(!found){resultBox.textContent='Игрок с таким ID не найден.';return;}
  const label=document.createElement('span');label.textContent=found.display_name+' · ID '+found.friend_id+' ';
  const add=document.createElement('button');add.className='serverConnect';add.textContent='＋ Отправить заявку';
  add.onclick=async()=>{try{const result=await window.winter.friendsSendRequest(found.friend_id);$('friendsStatus').textContent=typeof result==='string'?result:'Заявка отправлена.';add.disabled=true;add.textContent='Заявка отправлена';await loadFriends();}catch(e){$('friendsStatus').textContent=e.message;}};
  resultBox.append(label,add);
 }catch(e){resultBox.textContent=e.message;}
});
$('serversNav').onclick=()=>{
 $('serverBrowserView').hidden=false;
 document.querySelector('main').classList.remove('friends-open');
 document.querySelector('main').classList.add('servers-open');
 loadServers();
};
$('serversBack').onclick=()=>{
 document.querySelector('main').classList.remove('servers-open');
 $('serverBrowserView').hidden=true;
};
$('serverSearch').addEventListener('input',()=>renderServers(cachedServers));
$('serversRefresh').onclick=()=>checkAllServers();
let cachedServers=[];
const serverChecks=new Map();
function renderServers(items){
 cachedServers=items||[];
 const query=($('serverSearch')?.value||'').trim().toLowerCase();
 const filtered=cachedServers.filter(s=>(s.name+' '+s.host+':'+s.port).toLowerCase().includes(query));
 const list=$('serversList');
 list.replaceChildren();
 $('serverCount').textContent=filtered.length+' из '+cachedServers.length+' серверов';
 if(!filtered.length){const empty=document.createElement('p');empty.className='serversEmpty';empty.textContent=query?'Ничего не найдено.':'Серверов пока нет. Добавь первый сервер выше.';list.appendChild(empty);return;}
 for(const server of filtered){
  const row=document.createElement('div');row.className='serverRow';
  const mark=document.createElement('div');mark.className='serverMark';mark.textContent='◎';
  const info=document.createElement('div');info.className='serverInfo';
  const name=document.createElement('strong');name.textContent=server.name;
  const address=document.createElement('small');address.textContent=server.host+(server.port===25565?'':':'+server.port);
  const check=document.createElement('small');check.className='serverCheck '+(serverChecks.get(server.id)?.online?'isOnline':serverChecks.has(server.id)?'isOffline':'');
  const result=serverChecks.get(server.id);
  check.textContent=result?(result.label+(result.latency!==null?' · '+result.latency+' мс':'')):'Статус не проверен';
  info.append(name,address,check);
  const ping=document.createElement('button');ping.className='serverRemove';ping.textContent='Проверить';
  ping.onclick=async()=>{ping.disabled=true;check.textContent='Проверяю...';try{const result=await window.winter.checkServer(server);serverChecks.set(server.id,result);renderServers(cachedServers);}catch(e){check.textContent='Ошибка проверки';}finally{ping.disabled=false;}};
  const connect=document.createElement('button');connect.className='serverConnect';connect.textContent='Играть';
  connect.onclick=()=>launchSelectedGame(server);
  const remove=document.createElement('button');remove.className='serverRemove';remove.textContent='Удалить';
  remove.onclick=async()=>{try{await window.winter.removeServer(server.id);serverChecks.delete(server.id);await loadServers();status('Сервер удалён');}catch(e){status('Не удалось удалить сервер');log(e.message)}};
  row.append(mark,info,ping,connect,remove);list.appendChild(row);
 }
}
async function checkAllServers(){
 const items=cachedServers.slice();
 $('serversRefresh').disabled=true;
 try{await Promise.all(items.map(async server=>{try{serverChecks.set(server.id,await window.winter.checkServer(server));}catch{serverChecks.set(server.id,{online:false,label:'Ошибка проверки',latency:null});}}));renderServers(cachedServers);}
 finally{$('serversRefresh').disabled=false;}
}
async function loadServers(){
 try{renderServers(await window.winter.servers());}
 catch(e){$('serversList').textContent='Не удалось загрузить список серверов.';log(e.message)}
}
$('serverForm').addEventListener('submit',async event=>{
 event.preventDefault();
 const data={name:$('serverName').value,host:$('serverHost').value,port:$('serverPort').value};
 try{
  $('serverForm').querySelector('button[type="submit"]').disabled=true;
  await window.winter.addServer(data);
  $('serverName').value='';$('serverHost').value='';$('serverPort').value='25565';
  await loadServers();status('Сервер добавлен');
 }catch(e){status('Не удалось добавить сервер');log(e.message);}
 finally{$('serverForm').querySelector('button[type="submit"]').disabled=false;}
});
loadServers();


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
function showAccountScreen(screen){
  $('accountSignedIn').hidden = screen !== 'signedIn';
  $('accountAuthForm').hidden = screen !== 'auth';
  $('accountPasswordView').hidden = screen !== 'password';
}
function maskEmail(email){
  const value=String(email||'');
  const at=value.indexOf('@');
  if(at<1) return '••••••';
  const name=value.slice(0,at), domain=value.slice(at+1);
  const visible=name.length>2?name.slice(0,1)+'•••'+name.slice(-1):name.slice(0,1)+'•';
  return visible+'@'+domain.replace(/^[^.]+/, part => part.length>2?part.slice(0,1)+'•••':part.slice(0,1)+'•');
}
let accountEmailVisible=false;
async function updateAccountState(){
 try {
  const s=await window.winter.accountState();
  $('accountConfigHint').textContent = !s.configured ? 'Нужен проект Supabase. Файл настроек: '+s.configPath : '';
  if(s.user){
    $('accountSignedInStatus').textContent='Вход в аккаунт выполнен!';
    $('accountCurrentEmail').textContent=accountEmailVisible?s.user.email:maskEmail(s.user.email);
    $('accountEmailToggle').textContent=accountEmailVisible?'Скрыть':'Показать';
    $('accountLogout').hidden=false;
    showAccountScreen('signedIn');
  } else {
    $('accountAuthStatus').textContent='Ты не вошёл в аккаунт TriTon.';
    $('accountLogout').hidden=true;
    showAccountScreen('auth');
  }
 } catch(e){ $('accountAuthStatus').textContent=e.message; }
}
$('account').onclick=()=>{showAccountPanel();updateAccountState()};
$('accountClose').onclick=hideAccountPanel;
$('accountMode').onclick=()=>{
 const reg=$('accountMode').dataset.mode!=='register';
 $('accountMode').dataset.mode=reg?'register':'login';
 $('accountMode').textContent=reg?'Уже есть аккаунт? Войти':'Нет аккаунта? Зарегистрироваться';
 $('accountSubmit').textContent=reg?'Зарегистрироваться':'Войти';
 $('accountPassword').autocomplete=reg?'new-password':'current-password';
};
$('accountSubmit').onclick=async()=>{
 const email=$('accountEmail').value.trim(), password=$('accountPassword').value;
 try {
  $('accountSubmit').disabled=true;
  if($('accountMode').dataset.mode==='register'){
   const result=await window.winter.accountRegister({email,password});
   $('accountAuthStatus').textContent=result.message+(result.friendId?' Твой ID: '+result.friendId+'. Он также доступен во вкладке «Друзья».':result.needsEmailConfirmation?' После подтверждения почты войди и открой вкладку «Друзья», чтобы увидеть свой ID.':'');
   if(result.user){$('accountEmail').value=result.user.email;$('accountPassword').value='';}
  } else {
   await window.winter.accountLogin({email,password});
   $('accountPassword').value='';
   accountEmailVisible=false;
   await updateAccountState();
  }
 } catch(e){$('accountAuthStatus').textContent=e.message;}
 finally{$('accountSubmit').disabled=false;}
};
$('accountEmailToggle').onclick=()=>{accountEmailVisible=!accountEmailVisible;updateAccountState();};
$('accountChangePasswordOpen').onclick=()=>{
 $('accountPasswordStatus').textContent='';
 $('accountCurrentPassword').value='';
 $('accountNewPassword').value='';
 $('accountRepeatPassword').value='';
 showAccountScreen('password');
};
$('accountPasswordBack').onclick=()=>showAccountScreen('signedIn');
$('accountPasswordSave').onclick=async()=>{
 const currentPassword=$('accountCurrentPassword').value;
 const newPassword=$('accountNewPassword').value;
 const repeatPassword=$('accountRepeatPassword').value;
 if(!currentPassword||!newPassword||!repeatPassword){$('accountPasswordStatus').textContent='Заполни все три поля.';return;}
 if(newPassword.length<8){$('accountPasswordStatus').textContent='Новый пароль должен содержать не менее 8 символов.';return;}
 if(newPassword!==repeatPassword){$('accountPasswordStatus').textContent='Новые пароли не совпадают.';return;}
 try{
  $('accountPasswordSave').disabled=true;
  await window.winter.accountChangePassword({currentPassword,newPassword});
  $('accountCurrentPassword').value='';
  $('accountNewPassword').value='';
  $('accountRepeatPassword').value='';
  $('accountPasswordStatus').textContent='Пароль успешно изменён!';
  showAccountScreen('signedIn');
  $('accountSignedInStatus').textContent='Вход в аккаунт выполнен!';
 }catch(e){$('accountPasswordStatus').textContent=e.message;}
 finally{$('accountPasswordSave').disabled=false;}
};
$('accountLogout').onclick=async()=>{
 try{await window.winter.accountLogout();accountEmailVisible=false;await updateAccountState();status('Выход из аккаунта выполнен');}
 catch(e){$('accountSignedInStatus').textContent=e.message;}
};
updateAccountState();
