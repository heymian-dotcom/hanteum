// A phone enrolment is separate from the legacy password + passkey account.
// Enrol with explicitly supplied keys or a transfer approved on the source phone.
window.PhoneAI=(()=>{
  'use strict';
  const STORE='hanteum_phone_ai_v1',TAB='hanteum_phone_tab_v1',ROUNDS=600000;
  const MINUTES=[10,30,120,480],SHORTEST=10,enc=new TextEncoder(),dec=new TextDecoder();
  const random=n=>crypto.getRandomValues(new Uint8Array(n));
  const b64=x=>btoa(String.fromCharCode(...new Uint8Array(x)));
  const bytes=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0));
  const id=()=>b64(random(18)).replace(/\+/g,'-').replace(/\//g,'_');
  const goodId=t=>typeof t==='string'&&/^[a-zA-Z0-9_-]{24}$/.test(t);
  const fail=code=>Object.assign(Error(code),{code});
  const read=()=>{try{return localStorage.getItem(STORE)}catch{return null}};
  function parse(value){
    if(!value)return null;
    try{
      const r=JSON.parse(value);
      if(r.v===1&&goodId(r.id)&&goodId(r.rev)&&r.salt?.length===24&&r.iv?.length===16&&
          typeof r.ct==='string'&&r.ct.length>32&&r.ct.length<3500&&MINUTES.includes(r.minutes))return r;
    }catch{}
    return {damaged:true};
  }
  const record=()=>parse(read());
  const active=()=>{const r=record();return !!r&&!r.paused;};
  const exists=()=>!!read();
  const info=()=>{const r=record();return r&&{minutes:r.minutes,damaged:!!r.damaged};};
  const scope=()=>active()?'phone-'+(record()?.id||'locked'):'legacy';
  function save(before,r){
    if(read()!==before)throw fail('phone_changed');
    try{
      const next=r?JSON.stringify(r):null;
      if(r)localStorage.setItem(STORE,next);else localStorage.removeItem(STORE);
      if(read()!==next)throw 0;
    }catch{throw fail('phone_space');}
  }
  const passwordError=p=>AiLock.tooWeak(p);
  async function passwordKey(pass,salt){
    const input=await crypto.subtle.importKey('raw',enc.encode(pass.normalize('NFKC')),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:ROUNDS,hash:'SHA-256'},input,
      {name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  async function seal(key,data,label){
    const iv=random(12),ct=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(label)},key,enc.encode(JSON.stringify(data)));
    return {iv:b64(iv),ct:b64(ct)};
  }
  async function unseal(key,box,label){
    const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(box.iv),additionalData:enc.encode(label)},key,bytes(box.ct));
    return JSON.parse(dec.decode(raw));
  }
  const name=r=>'hanteum-phone-ai:v1:'+r.id;
  const matches=(s,r)=>!!s&&!!r&&!r.paused&&s.rev===r.rev&&s.until>Date.now()&&s.until-Date.now()<=r.minutes*60000+2000;
  let live=null,epoch=0,lastSave=0;
  const listeners=new Set(),emit=()=>{for(const f of listeners)f();};
  const watch=f=>listeners.add(f);
  const clearTab=()=>{try{sessionStorage.removeItem(TAB)}catch{}};
  function close(){
    live=null;epoch++;lastSave=0;clearTab();
  }
  function check(){
    if(live&&!matches(live,record())){close();emit();}
    return !!live;
  }
  const current=()=>check()?live.key:null;
  const provider=(k,claude)=>/^sk-[a-zA-Z0-9_-]{20,400}$/.test(k?.key)&&/^sk-ant-/.test(k.key)===claude&&Number.isFinite(k.at);
  // Keep the v24 OpenAI shape so an upgrade never needs a second key entry.
  const validKey=k=>!!(k?.key||k?.claude)&&(!k.key||provider(k,false))&&(!k.claude||provider(k.claude,true));
  // iOS can evict the page while keeping its tab. Only a short-lived encrypted
  // ticket is kept in that tab. Its separate, non-exportable browser key never
  // unlocks the permanent record. Browsers without CryptoKey cloning simply
  // prompt for the local password after a reload.
  async function ticketKey(){
    const db=await new Promise((ok,no)=>{
      const q=indexedDB.open('hanteum-phone-tab',1);
      q.onupgradeneeded=()=>q.result.createObjectStore('key');
      q.onsuccess=()=>ok(q.result);q.onerror=q.onblocked=()=>no(Error('storage'));
    });
    try{
      const fresh=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
      return await new Promise((ok,no)=>{
        const tx=db.transaction('key','readwrite'),s=tx.objectStore('key'),q=s.get('local');
        q.onsuccess=()=>{if(!q.result)s.add(fresh,'local');};
        tx.oncomplete=()=>ok(q.result||fresh);tx.onabort=()=>no(tx.error);
      });
    }finally{db.close();}
  }
  let deviceKey;
  const tabKey=()=>deviceKey||=ticketKey().catch(e=>{deviceKey=null;throw e;});
  async function keep(){
    if(!live||!AiLock.mobile())return;
    const s=live,at=lastSave=Date.now();
    try{
      const sealed=await seal(await tabKey(),s,'hanteum-phone-tab:v1:'+s.rev);
      if(live===s&&lastSave===at&&matches(s,record()))sessionStorage.setItem(TAB,JSON.stringify(sealed));
    }catch{} // Refuse plaintext fallback.
  }
  async function resume(){
    const r=record(),start=epoch;
    if(!r||r.paused||r.damaged||!AiLock.mobile()||live)return;
    try{
      const box=JSON.parse(sessionStorage.getItem(TAB));
      if(!box)return;
      const s=await unseal(await tabKey(),box,'hanteum-phone-tab:v1:'+r.rev);
      if(epoch!==start||live)return;
      if(!matches(s,record())||!validKey(s.key)){clearTab();return;}
      live=s;lastSave=Date.now();emit();
    }catch{if(epoch===start)clearTab();}
  }
  function touch(){
    if(!check())return;
    live.until=Date.now()+record().minutes*60000;
    if(Date.now()-lastSave>20000)keep();
  }
  async function enter(r,key){
    close();
    live={rev:r.rev,until:Date.now()+r.minutes*60000,key};
    keep();
    if(check())emit();
  }
  async function open(pass,signal){
    const before=read(),r=parse(before),start=epoch;
    if(!r||r.paused||r.damaged)throw fail('phone_broken');
    let key;
    try{key=await unseal(await passwordKey(pass,bytes(r.salt)),r,name(r));}
    catch{throw fail('phone_password');}
    if(!validKey(key))throw fail('phone_broken');
    if(signal?.aborted)throw fail('stopped');
    if(epoch!==start||read()!==before)throw fail('phone_changed');
    await enter(r,key);
  }
  // A failed validation, storage error, closed view or competing tab cannot
  // replace a working enrolment. Changes require this local account to be open.
  async function setup(pass,validate,signal,commitStudy,reserve){
    const bad=passwordError(pass);
    if(bad)throw new AiLock.LockError(bad);
    const before=read(),old=parse(before),start=epoch;
    if(commitStudy&&old)throw fail('phone_changed');
    const ensure=()=>{
      if(signal?.aborted)throw fail('stopped');
      if(epoch!==start||before!==read()||(old&&!check()))throw fail('phone_changed');
    };
    ensure();
    const salt=random(16),pw=await passwordKey(pass,salt);
    ensure();
    const key=await validate();
    ensure();
    if(!validKey(key))throw fail('bad_key');
    const r={v:1,id:old?.id||id(),rev:id(),salt:b64(salt),minutes:old?.minutes||120};
    Object.assign(r,await seal(pw,key,name(r)));
    const back=await unseal(pw,r,name(r));
    if(JSON.stringify(back)!==JSON.stringify(key))throw fail('phone_broken');
    ensure();
    if(reserve){await reserve();ensure();}
    save(before,r);
    // Synchronous commit, before announcing or activating the new account.
    // A failed progress write leaves the previously empty slot empty.
    if(commitStudy){
      try{commitStudy();}catch(e){save(JSON.stringify(r),null);throw e;}
    }
    await enter(r,key);
  }
  function shut(){
    const before=read(),r=parse(before);
    close();
    try{if(r&&!r.damaged)save(before,{...r,rev:id()});}
    finally{emit();}
  }
  function select(on){
    const before=read(),r=parse(before);
    if(!r||r.damaged)throw fail('phone_broken');
    if(active()===on)return;
    save(before,{...r,rev:id(),paused:!on});close();emit();
  }
  function drop(){save(read(),null);close();emit();}
  function setMinutes(n){
    if(!check()||!MINUTES.includes(n))return;
    const before=read(),r=parse(before);
    save(before,{...r,minutes:n});
    live.until=Date.now()+n*60000;keep();
  }
  addEventListener('storage',e=>{
    if(e.key!==STORE&&e.key!==null)return;
    if(!matches(live,record()))close();
    emit();
  });
  for(const name of ['pointerdown','keydown'])document.addEventListener(name,touch,{capture:true,passive:true});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check();else if(check())keep();});
  addEventListener('pageshow',check);setInterval(check,15000);
  return {open,shut,select,setup,validKey,drop,setMinutes,exists,active,scope,info,current,check,touch,watch,resume,MINUTES,SHORTEST};
})();
