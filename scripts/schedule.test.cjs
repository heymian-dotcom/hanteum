// Review dates, streak and what survives a merge between devices.
const test=require('node:test');
const assert=require('node:assert/strict');
const {setup}=require('./study-context.cjs');

test('extra practice keeps the review date, whole-day intervals end at the start of the day',async t=>{
  const p=await setup(t);
  const r=await p.evaluate(()=>{
    const id=BUILTIN_VOCAB[5].id,DAY=86400000,now=Date.now();
    const look=()=>{const w=state.progress[id];return [w.status,w.reps,w.interval]};
    const out=[];
    for(let i=0;i<4;i++){recordRating(id,3);out.push(look())}
    state.progress[id].nextReview=now;
    recordRating(id,3);out.push(look());
    recordRating(id,1);out.push(look());
    const evening=new Date(now).setHours(21,30,0,0),due=(interval,nextReview)=>isWordDue({status:'learning',interval,nextReview},now);
    return {out,count:state.stats.todayCount,due:[due(1,evening),due(1,evening+DAY),due(0,now+60000),due(0,now)]};
  });
  assert.deepEqual(r.out,[['known',1,1],['known',1,1],['known',1,1],['known',1,1],['known',2,3],['learning',0,0]]);
  assert.equal(r.count,6,'every rating still counts for the day');
  assert.deepEqual(r.due,[true,false,false,true]);
});

test('a day of grammar or reading alone keeps the streak',async t=>{
  const p=await setup(t);
  const r=await p.evaluate(()=>{
    const plan=JSON.parse(JSON.stringify(Daily.today()));plan.words=0;
    const next=(todayCount,done)=>{
      const day=JSON.parse(JSON.stringify(plan));
      if(done)Object.assign(day.grammar[0],{graded:1,answers:day.grammar[0].answers.map(()=>0)});
      const st={stats:{lastDate:'2026-12-20',todayCount,streak:5},daily:{'2026-12-20':day}};
      rolloverDailyStatsIfNeeded(st);return st.stats.streak;
    };
    return [next(3,false),next(0,true),next(0,false)];
  });
  assert.deepEqual(r,[6,6,1]);
});

test('merging keeps deletions, own homographs, chosen settings and the streak',async t=>{
  const p=await setup(t);
  const r=await p.evaluate(()=>{
    const copy=x=>JSON.parse(JSON.stringify(x)),word=(id,ko,zh,addedAt)=>({id,ko,zh,pos:'noun',rule:'noun',isCustom:true,addedAt});
    const out={};
    state.customWords=[word('custom_1','가래','痰',1),word('custom_2','가래','铁锹',2)];
    out.homographs=mergeStates(state,copy(state)).customWords.length;
    const cloud=copy(state);cloud.progress.custom_1={status:'known',reps:1,interval:1,nextReview:9,updatedAt:5};
    state.customWords=state.customWords.filter(w=>w.id!=='custom_1');state.syncMeta.wordDeletedAt={custom_1:100};
    let m=mergeStates(state,cloud);out.deleted=[m.customWords.map(w=>w.id),m.progress.custom_1];
    m=mergeStates(state,cloud,{restore:true});out.restored=[m.customWords.map(w=>w.id).sort(),!!m.progress.custom_1];
    out.stays=mergeStates(m,copy({...state,syncMeta:{...state.syncMeta,wordDeletedAt:{custom_1:100}}})).customWords.length;
    // Rating a card later must not carry this device's older settings over the other's choice.
    const phone=copy(state);state.settings.dailyNew=30;saveState();const chosen=copy(state);
    phone.syncMeta.updatedAt=Date.now()+1e6;
    out.settings=[mergeStates(phone,chosen).settings.dailyNew,mergeStates(chosen,phone).settings.dailyNew];
    // Records from before settingsAt: untouched defaults give way.
    const old=copy(chosen);delete old.syncMeta.settingsAt;delete phone.syncMeta.settingsAt;
    out.legacy=mergeStates(phone,old).settings.dailyNew;
    const today=copy(state),before=copy(state);
    Object.assign(today.stats,{lastDate:'2026-12-21',todayCount:0,streak:1});
    Object.assign(before.stats,{lastDate:'2026-12-20',todayCount:4,streak:9});
    out.streak=[mergeStates(today,before).stats.streak,mergeStates(before,today).stats.streak];
    before.stats.todayCount=0;before.daily={};out.idle=mergeStates(today,before).stats.streak;
    const plan=copy(Daily.today());delete plan.reading;before.daily={'2026-12-20':plan};
    out.damaged=mergeStates(today,before).stats.streak;
    // The same list imported on two devices: other ID, same word.
    const twin=copy(state);twin.customWords=[word('batch_b','감자','土豆',50)];
    state.customWords=[word('batch_a','감자','土豆',40)];openWordDetail('batch_a');document.getElementById('detail-delete-btn').click();
    out.twin=mergeStates(state,twin).customWords.length;
    return out;
  });
  assert.equal(r.homographs,2);
  assert.deepEqual(r.deleted[0],['custom_2']);
  assert.equal(r.deleted[1],undefined,'progress of a deleted word goes with it');
  assert.deepEqual(r.restored,[['custom_1','custom_2'],true]);
  assert.equal(r.stays,2,'a restored word outlives the old deletion mark');
  assert.deepEqual(r.settings,[30,30]);
  assert.equal(r.legacy,30);
  assert.deepEqual([r.streak,r.idle,r.damaged],[[10,10],1,1]);
  assert.equal(r.twin,0);
});

test('turning sync off during a sync holds, and a reset does not come back from the cloud',async t=>{
  const p=await setup(t);
  await p.evaluate(()=>{
    window.calls=[];let store=JSON.stringify(state);const real=fetch;
    window.fetch=async(url,opt={})=>{
      if(!String(url).startsWith('https://api.github.com/'))return real(url,opt);
      calls.push(opt.method||'GET');await new Promise(r=>setTimeout(r,60));
      if(opt.method==='PATCH'){store=JSON.parse(opt.body).files['hanteum_sync.json'].content;return new Response('{}')}
      return new Response(JSON.stringify({files:{'hanteum_sync.json':{content:store}}}));
    };
    saveCloudCfg({...defaultCloudCfg(),provider:'gist',gistToken:'t',gistId:'g'});
  });
  const off=await p.evaluate(async()=>{
    recordRating(BUILTIN_VOCAB[0].id,3);clearTimeout(cloudSyncTimer);
    const run=syncWithCloud({silent:true});
    saveCloudCfg({...loadCloudCfg(),provider:'none'});
    await run;return [loadCloudCfg().provider,calls.join()];
  });
  assert.deepEqual(off,['none','GET'],'nothing is uploaded after switching off');
  // The first choice after opening the app counts as the latest one.
  const chosen=await p.evaluate(async()=>{
    saveCloudCfg({...loadCloudCfg(),provider:'gist'});
    state.settings.dailyNew=20;savedSettings=null;saveState(true);state.syncMeta.settingsAt=0;await syncWithCloud({silent:true});
    persistLocalState(JSON.stringify(state));return state.settings.dailyNew;
  });
  assert.equal(chosen,20);
  await p.evaluate(async()=>{const s=document.getElementById('setting-daily-new');s.value='10';s.dispatchEvent(new Event('change'));clearTimeout(cloudSyncTimer);await syncWithCloud({silent:true})});
  assert.equal(await p.evaluate(()=>state.settings.dailyNew),10);
  // Reset while a download is on its way.
  await p.tap('#btn-settings');
  await p.evaluate(()=>{window.running=syncWithCloud({silent:true})});
  await p.evaluate(async()=>{const b=document.getElementById('btn-reset-progress');b.click();b.click();await running});
  const reset=await p.evaluate(async()=>{
    document.dispatchEvent(new Event('visibilitychange'));await new Promise(r=>setTimeout(r,300));
    return [Object.keys(state.progress).length,loadCloudCfg().autoSync,document.getElementById('cloud-status-text').textContent.includes('云端仍保留')];
  });
  assert.deepEqual(reset,[0,false,true]);
});

test('two open windows keep each other\'s answers',async t=>{
  const p=await setup(t);
  const [q]=await Promise.all([p.waitForEvent('popup'),p.evaluate(()=>{window.open(location.href)})]);
  await q.waitForSelector('.dy-tasks');
  const ids=await p.evaluate(()=>BUILTIN_VOCAB.slice(0,8).map(w=>w.id));
  await q.evaluate(ids=>{for(const id of ids.slice(0,4))recordRating(id,3)},ids);
  await p.waitForFunction(id=>state.progress[id]?.status==='known',ids[3]);
  await p.clock.setFixedTime(new Date('2026-12-21T09:05:00+08:00'));
  await p.evaluate(ids=>{recordRating(ids[4],1);toggleStar(ids[0]);state.customWords.unshift({id:'custom_9',ko:'새말',zh:'新词',pos:'noun',rule:'noun',isCustom:true,addedAt:Date.now()});saveState()},ids);
  await q.waitForFunction(()=>state.customWords.length===1);
  await q.evaluate(ids=>recordRating(ids[5],2),ids);
  const kept=await q.evaluate(ids=>{const s=JSON.parse(localStorage.getItem(STORAGE_KEY));return [ids.map(id=>s.progress[id]?.status||''),s.progress[ids[0]].starred,s.customWords.length]},ids);
  assert.deepEqual(kept,[['known','known','known','known','learning','learning','',''],true,1]);
  // A setting put back to its default counts as a choice.
  const daily=(w,v)=>w.evaluate(v=>{const s=document.getElementById('setting-daily-new');s.value=v;s.dispatchEvent(new Event('change',{bubbles:true}))},v);
  await p.clock.setFixedTime(new Date('2026-12-21T09:06:00+08:00'));await daily(p,'20');
  await q.waitForFunction(()=>state.settings.dailyNew===20);
  await q.evaluate(()=>{const now=Date.now;Date.now=()=>now()+36e5});await daily(q,'10');
  await p.waitForFunction(()=>state.settings.dailyNew===10);
  // Emptying the record holds in both windows.
  await p.evaluate(()=>{const b=document.getElementById('btn-reset-progress');b.click();b.click()});
  await q.waitForFunction(()=>!Object.keys(state.progress).length);
  await q.evaluate(ids=>recordRating(ids[6],3),ids);
  await p.waitForFunction(()=>Object.keys(state.progress).length===1);
  assert.equal(await p.evaluate(()=>state.customWords.length),1,'own words stay');
});
