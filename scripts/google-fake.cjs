'use strict';
// A stand-in for the Google login and Firestore. The page gets this in place of
// vendor/firebase.js, with the same functions as ai-account.js uses. The documents lie on
// the test's side, so that they outlive a page and are shared by several devices.
//
// next: whom the Google window returns, {uid,email} or {error}. docs: uid -> document.
// progress: uid -> {data,rev}, the study records. refuse: a Firestore error for every request,
// refuseProgress: only for the study records, as before new rules are published. loads: how often Google's code was asked for.
function google(){return {next:{uid:'owner-uid',email:'owner@example.com'},docs:new Map(),progress:new Map(),refuse:'',refuseProgress:'',saves:0,loads:0,reads:0,writes:[]};}
const page=()=>{
  const KEY='fake_google_session',heard=new Set(),fail=code=>{throw Object.assign(Error(code),{code});};
  const ask=async(path,body)=>{let r;try{r=await fetch('/__google/'+path,{method:'POST',body:JSON.stringify(body||{})});}catch{fail('unavailable');}const x=await r.json();if(x.error)fail(x.error);return x;};
  const auth={currentUser:JSON.parse(localStorage.getItem(KEY)||'null')},set=u=>{auth.currentUser=u;if(u)localStorage.setItem(KEY,JSON.stringify(u));else localStorage.removeItem(KEY);for(const f of heard)f(u);};
  addEventListener('storage',e=>{if(e.key===KEY||e.key===null){auth.currentUser=JSON.parse(localStorage.getItem(KEY)||'null');for(const f of heard)f(auth.currentUser);}});
  window.FirebaseSDK={
    initializeApp:o=>o,initializeAuth(app,o){if(!o.popupRedirectResolver||!app.authDomain||!app.apiKey)throw Error('setup');return auth;},getFirestore:(app,database)=>({database}),
    indexedDBLocalPersistence:1,browserLocalPersistence:1,browserPopupRedirectResolver:1,
    GoogleAuthProvider:class{setCustomParameters(x){this.x=x;}},
    onAuthStateChanged(a,f){heard.add(f);setTimeout(()=>f(a.currentUser),5);return ()=>heard.delete(f);},
    // The real one opens a window, which needs the tap itself.
    async signInWithPopup(){if(!navigator.userActivation.isActive)fail('auth/popup-blocked');const u=await ask('pick');set(u);return {user:u};},
    async signOut(){set(null);},
    doc:(db,name,uid)=>({database:db.database,name,uid}),serverTimestamp:()=>'now',
    async getDoc(d){const x=await ask('get',{...d,by:auth.currentUser?.uid});return {exists:()=>!!x.data,data:()=>x.data};},
    async setDoc(d,data){await ask('set',{...d,by:auth.currentUser?.uid,data});},
    Bytes:{fromUint8Array:u=>({u,toUint8Array:()=>u})},
    // As in the real one: what was read must still stand when it is written, or it starts again.
    async runTransaction(db,work){
      for(let n=0;n<5;n++){
        let put=null,rev=0;
        const t={async get(d){const x=await ask('get',{...d,by:auth.currentUser?.uid});rev=x.rev||0;const data=x.data&&{...x.data,data:{toUint8Array:()=>Uint8Array.from(atob(x.data.data),c=>c.charCodeAt(0))}};return {exists:()=>!!data,data:()=>data};},
          set(d,v){let s='';for(const c of v.data.u)s+=String.fromCharCode(c);put={...d,by:auth.currentUser?.uid,rev,data:{...v,data:btoa(s)}};}};
        await work(t);
        if(!put)return;
        if(!(await ask('set',put)).stale)return;
      }
      fail('aborted');
    },
    async deleteDoc(d){await ask('del',{...d,by:auth.currentUser?.uid});},
  };
};
/** Answers the requests of the page. Returns false for anything else. */
async function serve(g,req,res){
  const path=new URL(req.url,'http://x').pathname;
  if(path.endsWith('/vendor/firebase.js')){g.loads++;res.writeHead(200,{'Content-Type':'text/javascript'});res.end('('+page+')()');return true;}
  if(!path.startsWith('/__google/'))return false;
  const parts=[];for await(const d of req)parts.push(d);
  const b=JSON.parse(Buffer.concat(parts)),send=x=>{res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(x));};
  const what=path.split('/').pop();
  if(what==='pick')return send(g.next),true;
  // The rules of firebase/firestore.rules, as far as the page can meet them.
  if(g.refuse)return send({error:g.refuse}),true;
  if(b.name==='progress'&&b.database==='hanteum-db'&&b.by&&b.by===b.uid){
    if(g.refuseProgress)return send({error:g.refuseProgress}),true;
    const old=g.progress.get(b.uid),d=b.data;
    if(what==='get')return send({data:old&&{uid:b.uid,v:1,data:old.data},rev:old?.rev||0}),true;
    if(Object.keys(d).sort().join()!=='data,uid,updatedAt,v'||d.uid!==b.uid||d.v!==1||!d.data||d.data.length>1333336)return send({error:'permission-denied'}),true;
    if((old?.rev||0)!==b.rev)return send({stale:true}),true;
    g.saves++;g.progress.set(b.uid,{data:d.data,rev:b.rev+1});return send({}),true;
  }
  if(b.database!=='hanteum-db'||b.name!=='aiVaults'||!b.by||b.by!==b.uid)return send({error:'permission-denied'}),true;
  if(what==='get'){g.reads++;return send({data:g.docs.get(b.uid)}),true;}
  if(what==='del'){g.docs.delete(b.uid);return send({}),true;}
  const d=b.data;
  if(Object.keys(d).sort().join()!=='ct,iv,uid,updatedAt,v'||d.uid!==b.uid||d.v!==1||!/^[A-Za-z0-9+/]{16}$/.test(d.iv)||!/^[A-Za-z0-9+/]+={0,2}$/.test(d.ct)||d.ct.length>8000)return send({error:'permission-denied'}),true;
  g.writes.push(d);g.docs.set(b.uid,d);send({});return true;
}
module.exports={google,serve};
