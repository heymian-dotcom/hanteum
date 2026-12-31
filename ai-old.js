// The accounts from before the Google login (up to v25). They are only opened once, to bring
// their keys into the Google account, or cleared away. Nothing new is made here.
//
// "passkey": hanteum_ai_lock_v1, opened by a password and a passkey together.
// "phone":   hanteum_phone_ai_v1, opened by a password of that one device.
window.AiOld=(()=>{
  'use strict';
  const LOCK='hanteum_ai_lock_v1',PHONE='hanteum_phone_ai_v1';
  const fault=code=>Object.assign(Error(code),{code});
  const enc=new TextEncoder(),bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const read=k=>{try{return JSON.parse(localStorage.getItem(k));}catch{return null;}};
  const there=k=>{try{return localStorage.getItem(k)!==null;}catch{return false;}};
  const kinds=()=>[there(LOCK)&&'passkey',there(PHONE)&&'phone'].filter(Boolean);
  const secret=(password,name,use)=>crypto.subtle.importKey('raw',enc.encode(password.normalize('NFKC')),name,false,use);
  async function unseal(key,box,label){
    const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(box.iv),additionalData:enc.encode(label)},key,bytes(box.ct));
    return new Uint8Array(raw);
  }
  const parse=raw=>JSON.parse(new TextDecoder().decode(raw));

  async function passkey(password,r,asked){
    let c;
    try{c=await asked;}catch(e){throw fault(e?.name==='NotAllowedError'||e?.name==='AbortError'?'stopped':'old_passkey');}
    const v=c.getClientExtensionResults?.().prf?.results?.first;
    if(!v)throw fault('old_passkey');
    const prf=ArrayBuffer.isView(v)?new Uint8Array(v.buffer,v.byteOffset,v.byteLength):new Uint8Array(v);
    const slow=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:bytes(r.salt),iterations:r.rounds},await secret(password,'PBKDF2',['deriveBits']),256));
    const both=new Uint8Array(slow.length+prf.length);both.set(slow);both.set(prf,slow.length);
    const key=await crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:bytes(r.salt),info:enc.encode('hanteum-ai-lock v1 '+r.mode)},
      await crypto.subtle.importKey('raw',both,'HKDF',false,['deriveKey']),{name:'AES-GCM',length:256},false,['decrypt']);
    let dek;
    try{dek=await unseal(key,r.wrap,'hanteum-ai-lock v1 wrap '+r.tag);}catch{throw fault('old_password');}
    const {openai,claude,sync}=parse(await unseal(await crypto.subtle.importKey('raw',dek,'AES-GCM',false,['decrypt']),r.box,'hanteum-ai-lock v1 box '+r.tag));
    return {openai,claude,sync};
  }
  async function phone(password,r){
    const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:bytes(r.salt),iterations:600000,hash:'SHA-256'},await secret(password,'PBKDF2',['deriveKey']),{name:'AES-GCM',length:256},false,['decrypt']);
    let k;
    try{k=parse(await unseal(key,r,'hanteum-phone-ai:v1:'+r.id));}catch{throw fault('old_password');}
    return {openai:k.key?{key:k.key,at:k.at}:undefined,claude:k.claude};
  }
  /** The keys of an old account. Safari shows the passkey only for the tap itself, so it is asked for first. */
  function open(kind,password){
    const r=read(kind==='phone'?PHONE:LOCK);
    let asked;
    try{
      if(kind!=='phone')asked=navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),timeout:120000,userVerification:'required',
        allowCredentials:[{type:'public-key',id:bytes(r.id),...(r.transports?.length?{transports:r.transports}:{})}],extensions:{prf:{eval:{first:bytes(r.prf)}}}}});
    }catch{return Promise.reject(fault(r?.id?'old_passkey':'old_broken'));}
    return (kind==='phone'?phone(password,r||{}):passkey(password,r,asked)).catch(e=>{throw e.code&&typeof e.code==='string'?e:fault('old_broken');});
  }
  /** The name of the separate records of the phone account. */
  const phoneId=()=>{const id=read(PHONE)?.id;return typeof id==='string'&&/^[\w-]{24}$/.test(id)?id:'';};
  function clear(kind){
    try{
      if(kind==='phone'){
        const id=phoneId();
        localStorage.removeItem(PHONE);sessionStorage.removeItem('hanteum_phone_tab_v1');
        for(const store of [localStorage,sessionStorage])for(const k of Object.keys(store))if(id&&k.startsWith('hanteum_')&&k.includes('phone-'+id))store.removeItem(k);
      }else{localStorage.removeItem(LOCK);sessionStorage.removeItem('hanteum_ai_open_v1');}
      // What the pairing of two phones left behind.
      for(const n of ['hanteum-phone-tab','hanteum-device-pair-v1'])if(!there(PHONE))indexedDB.deleteDatabase(n);
    }catch{}
  }
  return {kinds,open,clear,phoneId};
})();
