// Keep a working installation until its replacement is ready. An explicit
// update check can also repair a partial cache without erasing progress.
(() => {
  'use strict';
  const status=document.getElementById('offline-status');
  const button=document.getElementById('check-updates');
  const version=document.getElementById('app-version').textContent.split(' ').pop();
  function show(text,ready=false){
    status.textContent=text;
    status.closest('section').dataset.ready=String(ready);
  }
  if(!('serviceWorker' in navigator)||!window.isSecureContext||location.protocol==='file:'){
    show('请用 HTTPS 网页打开以保存离线教材。');
    button.hidden=true;
    return;
  }
  const sw=navigator.serviceWorker;
  const script=new URL('./sw.js',location.href).href;
  const scope=new URL('./',location.href).href;
  const observed=new WeakSet();
  let registration,checking=null,lastCheck=0,request=0;
  const visible=()=>!document.getElementById('modal-settings').classList.contains('hidden');
  function offer(reg){
    const waiting=reg.waiting;
    if(!waiting||!reg.active||waiting===reg.active||waiting.state!=='installed'||!sw.controller)return false;
    if(!document.getElementById('app-update')){
      const banner=document.createElement('div');
      banner.id='app-update';
      banner.className='ac-sheet ac-flex';
      banner.innerHTML='新版已准备好<button type="button" class="ac-btn solid">刷新更新</button><button type="button" class="ac-link">稍后</button>';
      banner.firstElementChild.onclick=()=>{
        if(!reg.waiting){location.reload();return}
        sw.addEventListener('controllerchange',()=>location.reload(),{once:true});
        reg.waiting.postMessage({type:'SKIP_WAITING'});
      };
      banner.lastElementChild.onclick=()=>banner.remove();
      waiting.addEventListener('statechange',()=>{if(waiting.state!=='installed')banner.remove()});
      document.body.append(banner);
    }
    show('新版已准备好，点「刷新更新」即可切换。');
    return true;
  }
  function watch(reg){
    if(observed.has(reg))return;
    observed.add(reg);
    const observe=()=>{
      const worker=reg.installing;
      if(!worker||observed.has(worker))return;
      observed.add(worker);
      show('正在下载新版教材，请保持页面打开。');
      worker.addEventListener('statechange',()=>{
        if(worker.state==='installed')offer(reg);
        if(worker.state==='activated'&&visible())inspect();
        if(worker.state==='redundant'&&!reg.waiting)show('下载未完成，请联网后重试。');
      });
    };
    reg.addEventListener('updatefound',observe);
    observe();
  }
  async function connect(){
    const existing=await sw.getRegistration(scope);
    // Do not re-register an installed worker on every offline navigation.
    const own=existing?.scope===scope&&[existing.active,existing.waiting,existing.installing].some(w=>w?.scriptURL===script);
    if(!own&&!navigator.onLine)return;
    const reg=own?existing:await sw.register(script);
    registration=reg;
    watch(reg);
    if(!own)lastCheck=Date.now();
    return reg;
  }
  function report(worker,repair){
    return new Promise(resolve=>{
      const channel=new MessageChannel();
      const finish=data=>{clearTimeout(timer);channel.port1.close();resolve(data)};
      const timer=setTimeout(()=>finish(null),repair?30000:4500);
      channel.port1.onmessage=event=>finish(event.data);
      try{worker.postMessage({type:'CHECK_SHELL',repair},[channel.port2])}
      catch{finish(null)}
    });
  }
  async function inspect(manual=false){
    const id=++request;
    const reg=registration;
    if(!reg?.active){
      show(reg?.installing?'正在保存离线教材，请保持页面打开。':'暂未确认离线教材，请联网检查更新。');
      return;
    }
    if(reg.waiting){if(manual)offer(reg);else show('新版已准备好，点「检查更新」可切换。');return}
    if(reg.installing){show('正在下载新版教材，请保持页面打开。');return}
    const data=await report(reg.active,manual&&navigator.onLine);
    if(id!==request||reg.waiting||reg.installing)return;
    if(!data||data.error){show('未能确认离线教材，请联网后重试。');return}
    if(!sw.controller||data.version!==version){show('请完全关闭应用后重新打开，载入已保存的版本。');return}
    if(data.remaining){show('离线教材缺少 '+data.remaining+' 个文件。请联网点「检查更新」补齐。');return}
    const detail=data.repaired?'已补齐教材':manual&&navigator.onLine?'已检查更新':'';
    show((detail?detail+' · ':'')+'文字教材可离线使用。语音另存。',true);
  }
  async function check(manual=false){
    if(checking)return checking;
    if(manual){button.disabled=true;show('正在检查版本与离线教材…')}
    checking=(async()=>{
      try{
        const reg=await connect();
        if(!reg){await inspect();return}
        if(offer(reg))return;
        if(reg.active&&!reg.installing&&navigator.onLine&&(manual||Date.now()-lastCheck>15*60*1000)){
          lastCheck=Date.now();
          await reg.update();
          if(offer(reg))return;
        }
        if(manual||visible())await inspect(manual);
      }catch{
        if(manual||visible()){
          await inspect();
          if(manual)show('未能联网检查。'+status.textContent,status.closest('section').dataset.ready==='true');
        }
      }
    })().finally(()=>{checking=null;button.disabled=false});
    return checking;
  }
  button.addEventListener('click',()=>check(true));
  document.addEventListener('hanteum:settings',()=>{if(!checking)inspect()});
  sw.addEventListener('controllerchange',()=>{if(visible())inspect()});
  window.addEventListener('load',()=>check(),{once:true});
  window.addEventListener('online',()=>{lastCheck=0;check()});
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&Date.now()-lastCheck>15*60*1000)check();
  });
})();
