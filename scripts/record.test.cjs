// A stored learning record has to survive a page that cannot read it. This happens when an update
// is only half in the browser's cache. Needs Playwright and Chromium.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {setup}=require('./study-context.cjs');
const KEY='hanteum_kcc_yonsei_v2';

async function seeded(t){
  const p=await setup(t);
  await p.evaluate(()=>{
    for(const [i,w] of allWords().slice(0,400).entries())state.progress[w.id]={status:i%2?'known':'learning',reps:3,interval:5,ease:2.3,nextReview:i,starred:i%7===0,updatedAt:1};
    state.customWords.push({id:'dict_9',ref:9,sense:0,ko:'달갑다',pos:'other',zh:'满意',rule:'verified',isCustom:true,collocations:[],
      entry:['ref9',0,'달갑다','','형용사','',9,'满意','','','','','','',2,'',[],[],[],[]]});
    state.stats.streak=37;
    saveState();
  });
  return p;
}
const stored=p=>p.evaluate(k=>localStorage.getItem(k),KEY);
const study=p=>p.evaluate(()=>{switchTab('study');rateCurrentCard(3);saveState()});

test('an older cached curriculum.js still loads and extends the record',async t=>{
  const p=await seeded(t);
  // Older files do not have settleSaved.
  await p.addInitScript(()=>{
    let value;
    Object.defineProperty(window,'Curriculum',{get:()=>value,set:x=>{delete x.settleSaved;value=x}});
  });
  await p.reload();await p.waitForSelector('.dy-tasks');
  assert.deepEqual(await p.evaluate(()=>[typeof Curriculum.settleSaved,Object.keys(state.progress).length,state.stats.streak,state.customWords[0].rule]),
    ['undefined',400,37,'verified']);
  await study(p);
  const record=JSON.parse(await stored(p));
  assert.ok(Object.keys(record.progress).length>=400);
  assert.equal(record.customWords.length,1);
});

test('a record that cannot be loaded is never saved over, synced or lost from the backup',async t=>{
  const p=await seeded(t),before=await stored(p);
  await p.addInitScript(()=>{
    let value;
    Object.defineProperty(window,'Curriculum',{configurable:true,get:()=>value,set:x=>{x.mergeChecks=()=>{throw new Error('old file')};value=x}});
  });
  await p.reload();await p.waitForSelector('.dy-tasks');
  await study(p);
  assert.equal(await stored(p),before);
  assert.match(await p.locator('#cr-save-warning').innerText(),/原记录仍完整保存在本机/);
  assert.equal(await p.evaluate(()=>{
    saveCloudCfg({...defaultCloudCfg(),provider:'gist',gistToken:'x',gistId:'x'});
    window.fetch=()=>{throw new Error('must not sync')};
    return syncWithCloud({silent:true});
  }),false);
  const backup=await p.evaluate(async()=>{
    // The content security policy lets no script read a blob: address, so the file itself is taken.
    const link=HTMLAnchorElement.prototype.click,make=URL.createObjectURL;let file,url,saved;
    URL.createObjectURL=x=>{file=x;return url=make.call(URL,x)};
    HTMLAnchorElement.prototype.click=function(){saved=this.href===url&&this.download};
    document.getElementById('btn-export-json').click();
    HTMLAnchorElement.prototype.click=link;URL.createObjectURL=make;
    return /\.json$/.test(saved)?file.text():'';
  });
  assert.equal(Object.keys(JSON.parse(backup).progress).length,400);
});

test('a damaged record is kept beside the new one',async t=>{
  const p=await seeded(t),cut=(await stored(p)).slice(0,900);
  await p.addInitScript(([k,v])=>{if(!sessionStorage.cut){sessionStorage.cut='1';localStorage.setItem(k,v)}},[KEY,cut]);
  await p.reload();await p.waitForSelector('.dy-tasks');
  await study(p);
  assert.equal(await p.evaluate(k=>localStorage.getItem(k+'_unreadable'),KEY),cut);
  assert.ok(JSON.parse(await stored(p)).progress);
});
