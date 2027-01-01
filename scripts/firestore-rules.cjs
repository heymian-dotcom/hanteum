'use strict';
// Tries firebase/firestore.rules against Google's own emulators. Not part of the usual
// tests, because it needs Java and the Firebase tools:
//
//   npx firebase-tools emulators:exec --project demo-hanteum --only auth,firestore "node scripts/firestore-rules.cjs"
//
// Run it after every change of the rules, before they are published.
const assert=require('node:assert/strict'),{test}=require('node:test');
const AUTH=process.env.FIREBASE_AUTH_EMULATOR_HOST||'127.0.0.1:9099',STORE=process.env.FIRESTORE_EMULATOR_HOST||'127.0.0.1:8080',PROJECT='demo-hanteum';
const root=`http://${STORE}/v1/projects/${PROJECT}/databases/hanteum-db/documents`;
const post=async(url,body,token,method='POST')=>{
  const r=await fetch(url,{method,headers:{'content-type':'application/json',...(token&&{authorization:'Bearer '+token})},...(body&&{body:JSON.stringify(body)})});
  return {status:r.status,body:await r.json().catch(()=>null)};
};
const google=async sub=>(await post(`http://${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=x`,{requestUri:'http://localhost',returnSecureToken:true,
  postBody:'providerId=google.com&id_token='+encodeURIComponent(JSON.stringify({sub,email:sub+'@example.com',email_verified:true}))})).body;
const other=async()=>(await post(`http://${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x`,{returnSecureToken:true,email:'p'+Date.now()+'@example.com',password:'password1'})).body;
/** What ai-account.js writes, with `change` to break it. */
function write(uid,token,change={},at=uid){
  const fields={uid:{stringValue:uid},v:{integerValue:'1'},iv:{stringValue:'AAAAAAAAAAAAAAAA'},ct:{stringValue:'QUJDREVGR0g='},...change};
  for(const k of Object.keys(fields))if(!fields[k])delete fields[k];
  return post(root+':commit',{writes:[{update:{name:`projects/${PROJECT}/databases/hanteum-db/documents/aiVaults/${at}`,fields},...(!('updatedAt' in change)&&{updateTransforms:[{fieldPath:'updatedAt',setToServerValue:'REQUEST_TIME'}]})}]},token);
}
const get=(uid,token)=>post(`${root}/aiVaults/${uid}`,null,token,'GET');

test('an account reads, changes and deletes only its own document',async()=>{
  const me=await google('owner'),stranger=await google('stranger');
  assert.equal((await write(me.localId,me.idToken)).status,200);assert.equal((await get(me.localId,me.idToken)).status,200);
  assert.equal((await write(me.localId,me.idToken,{ct:{stringValue:'SUpLTA=='}})).status,200);
  assert.equal((await get(me.localId,stranger.idToken)).status,403);assert.equal((await get(me.localId)).status,403);
  assert.equal((await write(me.localId,stranger.idToken)).status,403,'nor write over it');assert.equal((await write(stranger.localId,stranger.idToken,{},me.localId)).status,403);
  assert.equal((await post(`${root}/aiVaults/${me.localId}`,null,stranger.idToken,'DELETE')).status,403);
  assert.equal((await post(`${root}/aiVaults`,null,me.idToken,'GET')).status,403,'nobody may list');
  assert.equal((await post(`${root}:runQuery`,{structuredQuery:{from:[{collectionId:'aiVaults'}]}},me.idToken)).status,403);
  assert.equal((await post(`${root}/aiVaults/${me.localId}`,null,me.idToken,'DELETE')).status,200);assert.equal((await get(me.localId,me.idToken)).status,404);
});
test('only ciphertext of the right shape is taken, and only from a Google login',async()=>{
  const me=await google('shape'),bad=async change=>assert.equal((await write(me.localId,me.idToken,change)).status,403,JSON.stringify(change));
  await bad({ct:{stringValue:'sk-proj-readable_key'}});await bad({ct:{stringValue:''}});await bad({ct:{stringValue:'A'.repeat(8004)}});await bad({iv:{stringValue:'short'}});
  await bad({v:{integerValue:'2'}});await bad({uid:{stringValue:'someone'}});await bad({iv:null});await bad({extra:{stringValue:'x'}});await bad({updatedAt:{timestampValue:'2020-01-01T00:00:00Z'}});await bad({updatedAt:null});
  assert.equal((await post(root+':commit',{writes:[{update:{name:`projects/${PROJECT}/databases/hanteum-db/documents/other/x`,fields:{}}}]},me.idToken)).status,403,'there is no other place');
  const mail=await other();assert.equal((await write(mail.localId,mail.idToken)).status,403,'a login by e-mail is not enough');
});
test('the study record is open to its own account alone, and only in the right shape',async()=>{
  const me=await google('learner'),stranger=await google('other'),name=uid=>`projects/${PROJECT}/databases/hanteum-db/documents/progress/${uid}`;
  const put=(at,token,change={},stamp=true)=>{const fields={uid:{stringValue:at},v:{integerValue:'1'},data:{bytesValue:'H4sIAAAA'},...change};for(const k of Object.keys(fields))if(!fields[k])delete fields[k];
    return post(root+':commit',{writes:[{update:{name:name(at),fields},...(stamp&&{updateTransforms:[{fieldPath:'updatedAt',setToServerValue:'REQUEST_TIME'}]})}]},token);};
  const read=(uid,token)=>post(`${root}/progress/${uid}`,null,token,'GET');
  assert.equal((await put(me.localId,me.idToken)).status,200);assert.equal((await read(me.localId,me.idToken)).status,200);assert.equal((await put(me.localId,me.idToken,{data:{bytesValue:Buffer.alloc(900000,7).toString('base64')}})).status,200,'a large record fits');
  for(const t of [stranger.idToken,undefined])assert.equal((await read(me.localId,t)).status,403);assert.equal((await put(me.localId,stranger.idToken)).status,403);assert.equal((await post(`${root}/progress`,null,me.idToken,'GET')).status,403);
  for(const change of [{data:{stringValue:'text'}},{data:{bytesValue:''}},{data:{bytesValue:Buffer.alloc(1000001,7).toString('base64')}},{v:{integerValue:'2'}},{uid:{stringValue:'x'}},{more:{stringValue:'x'}},{data:null}])assert.equal((await put(me.localId,me.idToken,change)).status,403,JSON.stringify(change).slice(0,60));
  assert.equal((await put(me.localId,me.idToken,{},false)).status,403);assert.equal((await post(`${root}/progress/${me.localId}`,null,stranger.idToken,'DELETE')).status,403);assert.equal((await post(`${root}/progress/${me.localId}`,null,me.idToken,'DELETE')).status,200);
});
