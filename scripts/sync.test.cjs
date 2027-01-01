'use strict';
// The study record in the Google account: two devices of one owner, and nobody else.
const assert=require('node:assert/strict'),zlib=require('node:zlib'),{test}=require('node:test');
const {site,signIn,shots}=require('./ai-site.cjs');
const far=(g,uid='owner-uid')=>JSON.parse(zlib.gunzipSync(Buffer.from(g.progress.get(uid).data,'base64')));
const quiet=p=>p.waitForFunction(()=>!Sync.state().busy&&(Sync.state().at||Sync.state().trouble));
const sync=p=>p.evaluate(()=>Sync.run());
async function login(p){await signIn(p);await p.waitForFunction(()=>AiAccount.id());await quiet(p);}
const word=(p,i,q)=>p.evaluate(([i,q])=>{const id=allWords()[i].id;recordRating(id,q);return id;},[i,q]);

test('the login is all it takes: both devices hold the same record, with drafts, papers and speaking',{timeout:90000},async t=>{
  const {g,device}=await site(t),{p:a,shot}=await device(),{p:b}=await device();
  // A phone that has been used before the login, and an empty computer.
  await a.evaluate(()=>{const at=Date.now()-60000,save=(k,v)=>localStorage.setItem('hanteum_'+k,JSON.stringify(v));
    save('writing_pbt_v1',{set:0,q:51,drafts:{0:{51:['가요','와요']}},history:[{set:0,at,answers:{53:['설명이다.']},scores:{53:[7,5,10]},paper:false,exam:false,mine:'only here'}],exam:null});
    save('pbt_v1',{practice:{1:false,2:true},history:[{kind:'listening',atTime:at,answers:{1:0},flags:{1:true},plays:{},timeout:false}],active:{kind:'reading',end:at+36e5}});
    save('speaking_v1',{index:4,attempts:{2:3,4:1}});save('papers_v1',{'96th':['1'.repeat(50),'4'.repeat(50),'56']});});
  await a.reload();await a.waitForSelector('.dy-tasks');
  const ids=[await word(a,0,3),await word(a,1,1)];await a.evaluate(()=>{state.settings.dailyGoal=40;saveState();markGrammarMistake(GRAMMAR_BANK[0].id);});
  assert.equal(g.loads,0,'nothing goes to Google before the login');assert.equal(await sync(a),false);
  await a.click('#btn-settings');await a.waitForSelector('#sync-box .ai-google:enabled');if(shots)await shot('sync-out');await a.click('#sync-box .ai-google');await a.waitForSelector('#sync-box [data-sync-now]');await quiet(a);
  await a.waitForFunction(()=>/已同步/.test(document.querySelector('#sync-box').innerText));assert.match(await a.innerText('#sync-box'),/owner@example\.com/);if(shots)await shot('sync-in');await a.click('#btn-close-settings');
  await a.click('#btn-settings');assert.match(await a.innerText('#ai-settings'),/还没有加入密钥/);await a.click('#btn-close-settings');
  const sent=far(g);assert.deepEqual(Object.keys(sent.state.progress).sort(),[...ids].sort());assert.ok(!('audioEnabled' in sent.state.settings)&&!JSON.stringify(sent).includes('only here')&&!JSON.stringify(sent).includes('sk-'),'sound settings, private marks and keys stay here');

  await login(b);
  const all=()=>b.evaluate(()=>{const x=Sync.practice();return [Object.keys(state.progress).sort(),state.settings.dailyGoal,Object.keys(state.grammarMistakes).length,x.writing.drafts[0][51],x.writing.history[0].scores[53],x.exam.practice,Exam.active(),x.exam.history.length,x.papers.saved['96th'][2],x.speaking.attempts];});
  const wanted=[[...ids].sort(),40,1,['가요','와요'],[7,5,10],{1:false,2:true},'',1,'56',{2:3,4:1}];assert.deepEqual(await all(),wanted);
  await b.reload();await b.waitForFunction(()=>AiAccount.id());await quiet(b);assert.deepEqual(await all(),wanted,'and it stays');
  // Nothing new: nothing is written.
  const n=g.saves;await sync(b);await sync(a);await sync(b);assert.equal(g.saves,n);
  assert.equal(await a.evaluate(()=>JSON.parse(localStorage.getItem('hanteum_writing_pbt_v1')).history[0].mine),'only here','what only this device knows is kept');
});

test('each device learns by itself, and the newer entry counts on both',{timeout:60000},async t=>{
  const {g,device}=await site(t),{p:a}=await device(),{p:b}=await device();await login(a);await login(b);
  // The same word twice, other words, a draft changed on one side, one taken away on the other.
  const draft=(p,q,text)=>p.evaluate(([q,text])=>{const d=Sync.practice().writing;text?(d.drafts[0]??={})[q]=text:delete d.drafts[0][q];Writing.transfer.put(d);},[q,text]);
  await draft(a,51,['하나','둘']);await draft(a,54,['긴 글입니다.']);await sync(a);await sync(b);assert.deepEqual(await b.evaluate(()=>Sync.practice().writing.drafts[0]),{51:['하나','둘'],54:['긴 글입니다.']});
  const id=await word(a,0,1);await b.waitForTimeout(5);await word(b,0,3);const only=[await word(a,1,3),await word(b,2,3)];
  await draft(a,51,['고침','둘']);await draft(b,54,null);await draft(b,53,['새 글']);
  await sync(a);await sync(b);await sync(a);
  for(const p of [a,b]){assert.deepEqual(await p.evaluate(ids=>ids.map(x=>state.progress[x]?.status),[id,...only]),['known','known','known']);assert.deepEqual(await p.evaluate(()=>Sync.practice().writing.drafts[0]),{51:['고침','둘'],53:['새 글']});}
  // Both at the same moment: neither is lost.
  await word(a,3,3);await word(b,4,3);await Promise.all([sync(a),sync(b)]);await sync(a);await sync(b);
  assert.deepEqual(await Promise.all([a,b].map(p=>p.evaluate(()=>[3,4].map(i=>!!state.progress[allWords()[i].id])))),[[true,true],[true,true]]);assert.equal(Object.keys(far(g).state.progress).length,5);
  // Both wrote the same draft since: the longer one stays, on both.
  await draft(a,53,['짧다']);await draft(b,53,['훨씬 더 긴 글이다']);await sync(a);await sync(b);await sync(a);for(const p of [a,b])assert.deepEqual(await p.evaluate(()=>Sync.practice().writing.drafts[0][53]),['훨씬 더 긴 글이다']);
});

test('it goes by itself: after learning, when leaving, when coming back, and after a time without network',{timeout:60000},async t=>{
  const {g,device}=await site(t),{p}=await device();await login(p);await p.clock.install();const n=()=>g.saves;let was=n();
  const until=async c=>{for(let i=0;i<60&&!c();i++)await new Promise(r=>setTimeout(r,50));assert.ok(c());};
  await p.evaluate(()=>{switchTab('study');});await p.click('[data-rate="3"]');await p.clock.runFor(5000);assert.equal(n(),was,'not with every card');await p.clock.runFor(4000);await until(()=>n()>was);
  // A paper counts as learning too.
  was=n();await p.evaluate(()=>switchTab('writing'));await p.fill('[data-wr-answer="0"]','참석하기 어렵습니다');await p.clock.runFor(9000);await until(()=>n()>was);assert.deepEqual(far(g).practice.writing.drafts[0][51],['참석하기 어렵습니다','']);
  was=n();await word(p,20,3);await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});await until(()=>n()>was);
  // No network: said plainly, tried again by itself, and nothing is lost.
  await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:false});});g.refuseProgress='unavailable';was=n();const id=await word(p,21,3);await p.clock.runFor(9000);await p.waitForFunction(()=>Sync.state().trouble==='offline');
  await p.click('#btn-settings');await p.waitForFunction(()=>/没有网络/.test(document.querySelector('#sync-box').innerText));g.refuseProgress='';await p.evaluate(()=>dispatchEvent(new Event('online')));await until(()=>n()>was);assert.ok(far(g).state.progress[id]);await p.waitForFunction(()=>/已同步/.test(document.querySelector('#sync-box').innerText));
});

test('rules that are not published yet, a damaged record and another account are told apart',{timeout:60000},async t=>{
  const {g,device}=await site(t),{p}=await device();const id=await word(p,0,3),note=re=>p.waitForFunction(x=>new RegExp(x).test(document.querySelector('#sync-box').innerText),re);
  g.refuseProgress='permission-denied';await login(p);await p.click('#btn-settings');await note('google-login\\.md');assert.ok(await p.evaluate(id=>!!state.progress[id],id));
  g.refuseProgress='';await p.click('[data-sync-now]');await note('已同步');
  // What cannot be read is never written over.
  const good=g.progress.get('owner-uid');g.progress.set('owner-uid',{...good,data:'AAAA'});await p.click('[data-sync-now]');await note('读不出来');assert.equal(g.progress.get('owner-uid').data,'AAAA');assert.ok(await p.evaluate(id=>!!state.progress[id],id));g.progress.set('owner-uid',good);
  // Another Google account on the same device gets nothing of it, unless that is wanted.
  await p.click('[data-sync-out]');await p.waitForSelector('#sync-box .ai-google:enabled');g.next={uid:'second',email:'second@example.com'};await p.click('#sync-box .ai-google');await note('另一个 Google 账户');assert.equal(g.progress.has('second'),false);assert.equal(await sync(p),false);
  await p.click('[data-sync-join]');await note('已同步');assert.ok(far(g,'second').state.progress[id]);assert.ok(far(g).state.progress[id],'the first account keeps its own');
});

test('starting over reaches every device, words of one’s own and papers stay',{timeout:60000},async t=>{
  const {g,device}=await site(t),{p:a}=await device(),{p:b}=await device();
  await a.evaluate(()=>{state.customWords.push({id:'custom_1',ko:'르완다',pron:'',pos:'noun',origin:'native',stage:0,rule:'noun',zh:'卢旺达',ja:'—',en:'—',isCustom:true,addedAt:Date.now()});saveState();});await word(a,0,3);await login(a);await login(b);await word(b,1,3);await sync(b);await sync(a);
  await a.click('#btn-settings');await a.click('#st-backup>summary');await a.click('#btn-reset-progress');await a.click('#btn-reset-progress');await a.waitForFunction(()=>!Sync.state().busy);await sync(a);
  await word(b,2,3);await sync(b);await sync(a);
  for(const p of [a,b])assert.deepEqual(await p.evaluate(()=>[Object.keys(state.progress).length,state.customWords.length]),[0,1]);
  const id=await word(b,3,3);await sync(b);await sync(a);assert.deepEqual(await a.evaluate(()=>Object.keys(state.progress)),[id],'and it goes on from there');
  // A device that joins later brings along what it has.
  const {p:c}=await device(),old=await word(c,5,3);await login(c);assert.ok(await c.evaluate(([x,y])=>!!state.progress[x]&&!!state.progress[y],[id,old]));assert.ok(far(g).state.progress[old]);
});

test('the record from the old Gist comes along once, then its token is removed',{timeout:60000},async t=>{
  const {g,device}=await site(t),{p}=await device(),asked=[];
  const old=await p.evaluate(()=>{const s=structuredClone(state);s.progress[allWords()[7].id]={...UNSEEN_WORD,status:'known',reps:4,updatedAt:Date.now()-1000};return [JSON.stringify(s),allWords()[7].id];});
  await p.route(/^https:\/\/(api\.github\.com|gist\.githubusercontent\.com)\//,r=>{asked.push([r.request().method(),new URL(r.request().url()).hostname,!!r.request().headers().authorization]);const h={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
    return r.fulfill({status:200,headers:h,contentType:'application/json',body:/api\./.test(r.request().url())?JSON.stringify({files:{'hanteum_sync.json':{content:old[0].slice(0,50),truncated:true,raw_url:'https://gist.githubusercontent.com/me/abc123/raw/def/hanteum_sync.json'}}}):old[0]});});
  await p.evaluate(()=>localStorage.setItem('hanteum_cloud_cfg_v1',JSON.stringify({provider:'gist',gistToken:'token-for-test',gistId:'abc123',autoSync:true})));
  await login(p);assert.ok(await p.evaluate(id=>state.progress[id]?.reps===4,old[1]));assert.ok(far(g).state.progress[old[1]]);
  assert.deepEqual(asked.filter(x=>x[0]==='GET'),[['GET','api.github.com',true],['GET','gist.githubusercontent.com',false]],'read once, and the token goes only to GitHub itself');
  assert.equal(await p.evaluate(()=>localStorage.getItem('hanteum_cloud_cfg_v1')),null);const n=asked.length;await sync(p);assert.equal(asked.length,n);
  // Nothing in the page offers the old ways any more.
  await p.click('#btn-settings');assert.ok(!/GitHub|Gist|Supabase|同步码|配置码|复制/.test(await p.evaluate(()=>document.querySelector('#modal-settings').textContent)));
});

test('a backup file holds everything and brings it back',{timeout:60000},async t=>{
  const {device}=await site(t),{p:a}=await device(),{p:b}=await device(),id=await word(a,0,3);
  await a.evaluate(()=>{const d=Sync.practice();d.writing.drafts={0:{51:['가요','와요']}};d.speaking.attempts={3:2};Writing.transfer.put(d.writing);Speaking.transfer.put(d.speaking);});
  await a.click('#btn-settings');await a.click('#st-backup>summary');const [file]=await Promise.all([a.waitForEvent('download'),a.click('#btn-export-json')]);
  await b.click('#btn-settings');await b.click('#st-backup>summary');await b.setInputFiles('#input-import-json',await file.path());await b.waitForFunction(id=>!!state.progress[id],id);
  assert.deepEqual(await b.evaluate(()=>[Sync.practice().writing.drafts[0][51],Sync.practice().speaking.attempts]),[['가요','와요'],{3:2}]);
});
