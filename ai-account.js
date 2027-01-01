// The owner's Google login. It carries the study record (sync.js) and the API keys of the AI
// teacher. Both lie in Cloud Firestore, where only that Google account can read them
// (firebase/firestore.rules).
// On this device the keys stand in memory only, so a new device needs the Google login and
// nothing else, and signing out takes them away.
//
// The document is encrypted, so that no key lies open in the Firebase console, a backup or
// a log. The key for that comes from the account's own id. It is not a second lock: whoever
// gets into the Google account gets the keys.
//
// Google's code is loaded only where one can log in and on a device that has logged in.
window.AiAccount=(()=>{
  'use strict';
  const C=window.HANTEUM_FIREBASE,MARK='hanteum_ai_google',STALE=10*60000;
  const fault=code=>Object.assign(Error(code),{code,ours:true});
  const enc=new TextEncoder(),dec=new TextDecoder();
  const b64=v=>btoa(String.fromCharCode(...new Uint8Array(v))),bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const marked=()=>{try{return localStorage.getItem(MARK)==='1';}catch{return false;}};
  const mark=on=>{try{if(on)localStorage.setItem(MARK,'1');else localStorage.removeItem(MARK);}catch{}};
  const listeners=new Set(),tell=()=>{for(const f of listeners)f();};

  // ---------- Google ----------
  let F=null,auth=null,db=null,starting=null,user=null,keys=null,seen=0,opening=false,failure='',asked=false;
  const sdk=()=>window.FirebaseSDK?Promise.resolve(window.FirebaseSDK):new Promise((ok,no)=>{
    const s=document.createElement('script');
    s.src='./vendor/firebase.js';s.onload=()=>ok(window.FirebaseSDK);s.onerror=()=>{s.remove();no(fault('offline'));};
    document.head.append(s);
  });
  /** Loads Google's login. It must be there before the tap, or Safari blocks the window. */
  function start(){
    return starting||=sdk().then(async sdk=>{
      const app=sdk.initializeApp({apiKey:C.apiKey,authDomain:C.authDomain,projectId:C.projectId,appId:C.appId});
      auth=sdk.initializeAuth(app,{persistence:[sdk.indexedDBLocalPersistence,sdk.browserLocalPersistence],popupRedirectResolver:sdk.browserPopupRedirectResolver});
      db=sdk.getFirestore(app,C.database);F=sdk;
      await new Promise(ok=>sdk.onAuthStateChanged(auth,u=>{follow(u);ok();}));
    }).catch(e=>{starting=null;opening=false;failure=e.code==='offline'?'offline':'google_down';tell();throw fault(failure);});
  }
  function follow(u){
    if(asked&&(u?.uid||'')===(user?.uid||''))return;
    asked=true;user=u;keys=null;failure='';
    if(u){mark(true);load().catch(()=>{});}else{opening=false;tell();}
  }
  const said=e=>{
    const c=String(e?.code||'').replace(/^(?:auth|firestore)\//,'');
    if(e?.ours)return e;
    return fault({'popup-blocked':'google_popup','popup-closed-by-user':'stopped','cancelled-popup-request':'stopped','user-cancelled':'stopped',
      'unauthorized-domain':'google_domain','operation-not-allowed':'google_setup','configuration-not-found':'google_setup','user-disabled':'google_denied',
      'network-request-failed':'offline',unavailable:'offline','permission-denied':'google_rules','not-found':'google_rules','failed-precondition':'google_rules',
      unauthenticated:'signin','user-token-expired':'signin','resource-exhausted':'google_down'}[c]||'google_down');
  };
  /** Straight from the tap: nothing may be awaited before the window opens. */
  function signIn(){
    if(!auth)return Promise.reject(fault('google_wait'));
    const google=new F.GoogleAuthProvider();
    google.setCustomParameters({prompt:'select_account'});
    return F.signInWithPopup(auth,google).then(async r=>{follow(r.user);await load();},e=>{throw said(e);});
  }
  async function signOut(){
    mark(false);
    if(auth)await F.signOut(auth).catch(()=>{});
    user=keys=null;failure='';opening=false;tell();
  }

  // ---------- The document with the keys ----------
  const place=()=>F.doc(db,'aiVaults',user.uid);
  async function cipher(uid){
    const raw=await crypto.subtle.importKey('raw',enc.encode(uid),'HKDF',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:enc.encode('hanteum-ai-vault'),info:enc.encode('v1')},raw,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  async function seal(uid,data){
    const iv=crypto.getRandomValues(new Uint8Array(12));
    return {iv:b64(iv),ct:b64(await crypto.subtle.encrypt({name:'AES-GCM',iv},await cipher(uid),enc.encode(JSON.stringify(data))))};
  }
  async function fetchKeys(uid){
    const s=await F.getDoc(place());
    if(!s.exists())return {};
    const {iv,ct}=s.data();
    try{return JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(iv)},await cipher(uid),bytes(ct))));}
    catch{throw fault('google_broken');}
  }
  let loading=null;
  /** Reads the keys. Two calls at the same time share one request. */
  function load(){
    if(!user)return Promise.reject(fault('signin'));
    if(loading?.uid===user.uid)return loading.work;
    const uid=user.uid;
    opening=!keys;failure='';if(opening)tell();
    const work=fetchKeys(uid).then(k=>{
      if(user?.uid!==uid)throw fault('signin');
      const same=JSON.stringify(k)===JSON.stringify(keys);
      keys=k;seen=Date.now();opening=false;if(!same)tell();
    }).catch(e=>{
      const x=said(e);
      // Keys that are open stay open when the line is bad.
      if(user?.uid===uid){opening=false;if(!keys){failure=x.code;tell();}}
      throw x;
    }).finally(()=>{if(loading?.work===work)loading=null;});
    loading={uid,work};
    return work;
  }
  // Changes run one after the other and start from what is stored, so that another device
  // is not undone.
  let line=Promise.resolve();
  function change(edit){
    const job=line.then(async()=>{
      const uid=user?.uid;
      if(!uid||!keys)throw fault('signin');
      try{
        const next=await fetchKeys(uid);
        edit(next);
        if(user?.uid!==uid)throw fault('signin');
        await F.setDoc(place(),{uid,v:1,...await seal(uid,next),updatedAt:F.serverTimestamp()});
        if(user?.uid!==uid)throw fault('signin');
        keys=next;seen=Date.now();
      }catch(e){throw said(e);}
      tabs?.postMessage('changed');tell();
    });
    line=job.catch(()=>{});
    return job;
  }
  /** Takes the keys out of the Google account, for every device. */
  async function wipe(){
    if(!user)throw fault('signin');
    try{await F.deleteDoc(place());}catch(e){throw said(e);}
    keys={};failure='';tabs?.postMessage('changed');tell();
  }

  /** The study record in one step: `change` gets what is stored, or null, and returns what shall be stored, or null. */
  async function progress(change){
    const uid=user?.uid;
    if(!uid)throw fault('signin');
    const at=F.doc(db,'progress',uid);
    try{
      await F.runTransaction(db,async t=>{
        const s=await t.get(at),next=await change(s.exists()?s.data().data.toUint8Array():null);
        if(next)t.set(at,{uid,v:1,data:F.Bytes.fromUint8Array(next),updatedAt:F.serverTimestamp()});
      });
    }catch(e){
      // Two devices at the same moment: the next round settles it.
      throw /^(?:firestore\/)?(?:aborted|failed-precondition)$/.test(e?.code||'')?fault('google_down'):said(e);
    }
  }

  // ---------- Coming back ----------
  // A key changed on another device or in another tab is noticed here.
  const tabs=window.BroadcastChannel?new BroadcastChannel('hanteum-ai-account'):null;
  if(tabs)tabs.onmessage=()=>{if(user)load().catch(()=>{});};
  const again=()=>{
    if(!marked()||document.hidden||navigator.onLine===false)return;
    if(!starting)start().catch(()=>{});
    else if(user&&(!keys||Date.now()-seen>STALE))load().catch(()=>{});
  };
  document.addEventListener('visibilitychange',again);addEventListener('online',again);
  // Never inside a frame: another site could lay its own page over the login.
  if(marked()&&window.top===window.self){opening=true;start().catch(()=>{});}

  return {start,signIn,signOut,change,wipe,progress,retry:()=>starting&&user?load():start(),
    /** new: never logged in here. opening: on the way. locked: the login or the line is missing. */
    state:()=>keys?'open':opening?'opening':marked()?'locked':'new',
    ready:()=>!!auth,keys:()=>keys||{},id:()=>user?.uid||'',email:()=>user?.email||'',failure:()=>failure,
    watch(f){listeners.add(f);return ()=>listeners.delete(f);}};
})();
