// The study record in the owner's Google account. Whoever is logged in has the same record
// on every device, without doing anything for it. Nothing is sent before a login.
//
// Words, grammar, reading, textbooks and settings are merged by mergeStates, entry by entry
// and newest first. Drafts, papers and speaking carry no times of their own. For them this
// device remembers what both sides had last, and so knows which side has changed since.
window.Sync=(()=>{
  'use strict';
  const MARK='hanteum_sync_v1',OLD='hanteum_cloud_cfg_v1',QUIET=8000,REST=60000,MOST=950000;
  const $=id=>document.getElementById(id),G=window.AiAccount;
  const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
  const read=k=>{try{const x=JSON.parse(localStorage.getItem(k));return object(x)?x:{};}catch{return {};}};
  const write=(k,v)=>{try{if(v)localStorage.setItem(k,JSON.stringify(v));else localStorage.removeItem(k);return true;}catch{return false;}};
  const fault=code=>Object.assign(Error(code),{code,ours:true});

  // ---------- What is sent ----------
  const fields=['progress','daily','courseChecks','bookStudy','grammarDone','grammarMistakes','readingDone','readingMistakes','customWords','syncMeta','settings','stats'];
  const sections=()=>({writing:Writing.transfer,exam:Exam.transfer,papers:PastPapers.transfer,speaking:Speaking.transfer});
  const practice=()=>Object.fromEntries(Object.entries(sections()).map(([name,s])=>[name,s.pack()]));
  /** Only what belongs to the study record. Sound and the chosen voice stay with each device. */
  function study(st){
    const data=Object.fromEntries(fields.map(k=>[k,st[k]])),{audioEnabled,ttsVoiceURI,vocabView,deskMode,...settings}=st.settings||{};
    return {...data,settings};
  }
  const text=()=>JSON.stringify({v:1,epoch:read(MARK).epoch||0,state:study(state),practice:practice()});
  const pipe=async(data,by)=>new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(by)).arrayBuffer());
  const pack=t=>pipe(t,new CompressionStream('gzip'));
  async function unpack(bytes){
    let x;
    try{x=JSON.parse(new TextDecoder().decode(await pipe(bytes,new DecompressionStream('gzip'))));}catch{throw fault('sync_broken');}
    if(x?.v!==1)throw fault(x?.v>1?'sync_newer':'sync_broken');
    if(!object(x.state)||!object(x.state.progress))throw fault('sync_broken');
    return x;
  }

  // ---------- Drafts, papers and speaking ----------
  // As one flat table, so that every draft and every sheet is looked at by itself.
  const flat=p=>{
    const out={},each=(o,f)=>{for(const [k,v] of Object.entries(object(o)?o:{}))f(k,v);};
    each(p?.writing?.drafts,(set,part)=>each(part,(q,a)=>{out[`wd/${set}/${q}`]=a;}));
    for(const r of p?.writing?.history||[])out[`wh/${r.set}-${r.at}`]=r;
    each(p?.exam?.practice,(n,v)=>{out['ep/'+n]=v;});
    for(const r of p?.exam?.history||[])out[`eh/${r.kind}-${r.atTime}`]=r;
    each(p?.papers?.saved,(k,v)=>{out['ps/'+k]=v;});each(p?.papers?.drafts,(k,v)=>{out['pd/'+k]=v;});
    each(p?.speaking?.attempts,(k,v)=>{out['sa/'+k]=v;});
    return out;
  };
  function unflat(t){
    const p={writing:{drafts:{},history:[]},exam:{practice:{},history:[]},papers:{saved:{},drafts:{}},speaking:{attempts:{}}};
    for(const [key,v] of Object.entries(t)){
      const [kind,a,b]=key.split('/');
      if(kind==='wd')(p.writing.drafts[a]??={})[b]=v;
      else if(kind==='wh')p.writing.history.push(v);else if(kind==='ep')p.exam.practice[a]=v;else if(kind==='eh')p.exam.history.push(v);
      else if(kind==='ps')p.papers.saved[a]=v;else if(kind==='pd')p.papers.drafts[a]=v;else if(kind==='sa')p.speaking.attempts[a]=v;
    }
    p.writing.history=p.writing.history.sort((x,y)=>y.at-x.at).slice(0,60);p.exam.history=p.exam.history.sort((x,y)=>y.atTime-x.atTime).slice(0,20);
    return p;
  }
  // A short mark for each entry is enough to see whether it has changed.
  const sum=v=>{let h=2166136261;for(const c of canonicalJSON(v))h=Math.imul(h^c.codePointAt(0),16777619);return h>>>0;};
  const marks=t=>Object.fromEntries(Object.entries(t).map(([k,v])=>[k,sum(v)]));
  /** `base` holds the marks of what both sides had after the last time. */
  function settle(base,mine,theirs){
    const out={};
    for(const k of new Set([...Object.keys(mine),...Object.keys(theirs)])){
      const a=mine[k],b=theirs[k],was=base[k],ma=a===undefined?undefined:sum(a),mb=b===undefined?undefined:sum(b);
      let v;
      if(ma===mb||mb===was)v=a;            // the same, or changed only here
      else if(ma===was)v=b;                // changed only there, which may mean removed
      else if(a===undefined||b===undefined)v=a??b;
      else if(k.startsWith('sa/'))v=Math.max(a,b);
      else if(k.startsWith('wd/'))v=JSON.stringify(b).length>JSON.stringify(a).length?b:a; // both wrote: the longer text
      else v=a;
      if(v!==undefined)out[k]=v;
    }
    return out;
  }
  function settlePractice(theirs,base){
    const merged=unflat(settle(base,flat(practice()),flat(theirs)));
    for(const [name,s] of Object.entries(sections()))s.put(merged[name]);
  }

  // ---------- One round ----------
  const same=(a,b)=>canonicalJSON(a)===canonicalJSON(b);
  /** Takes in what the account has. Returns whether the account lacks something. */
  function take(far,source){
    const mark=read(MARK),epoch=mark.epoch||0,other=far.epoch||0;
    // Emptied on purpose: what is older than that does not come back from either side. A device
    // that joins for the first time brings along what it has.
    const mine=other>epoch&&mark.uid?emptied(state):state,theirs=other<epoch?emptied({...defaultState(),...far.state}):far.state;
    if(other>epoch)write(MARK,{...mark,epoch:other});
    const merged=mergeStates(mine,theirs);rolloverDailyStatsIfNeeded(merged);
    if(stateSyncDigest(state)!==stateSyncDigest(merged))adopt(merged,source);
    settlePractice(far.practice,mark.base||{});
    return other<epoch||stateSyncDigest(state)!==stateSyncDigest({...defaultState(),...far.state})||!same(flat(practice()),flat(far.practice));
  }
  /** Shows a merged record without moving the card that is being learnt. */
  function adopt(next,source){
    state=next;savedSettings=null;saveState(true);updateHeaderStats();
    const untouched=source==='start'&&!studySessionTouched&&studyIndex===0&&!cardRevealed&&!cardHintLevel&&!cardConjExpanded;
    buildStudyQueue(false,studyQueue.length&&!untouched?{preserveCurrent:true}:undefined);
    if(activeTab==='grammar')renderGrammarList();
    if(activeTab==='reading')renderReadingTab();
    if(activeTab==='vocab')renderVocabList(false);
    if(activeTab==='books')BookUI.refresh();
  }
  let running=null,again=false,timer=0,trouble='',failed=0;
  /** '' ready, 'out' no login, 'other' the record of this device belongs to another account. */
  const barrier=()=>{const uid=G.id(),mine=read(MARK).uid;return !uid?'out':mine&&mine!==uid?'other':'';};
  function run(source='hand'){
    clearTimeout(timer);timer=0;
    if(lockedRecord||barrier())return Promise.resolve(false);
    if(running){again=true;return running;}
    const uid=G.id(),begun=resets;
    draw();
    running=(async()=>{
      await bringOld();
      await G.progress(async bytes=>{
        const far=bytes?await unpack(bytes):null;
        if(G.id()!==uid)throw fault('signin');
        // The learner emptied this device while the other copy was on its way.
        if(resets!==begun){again=true;if(!read(MARK).epoch)throw fault('stopped');}
        if(far&&!take(far,source))return null;
        const data=await pack(text());
        if(data.length>MOST)throw fault('sync_large');
        return data;
      });
      if(G.id()!==uid)throw fault('signin');
      write(MARK,{...read(MARK),uid,at:Date.now(),base:marks(flat(practice()))});
      await dropOld();
      trouble='';failed=0;
      return true;
    })().catch(e=>{
      if(e?.code!=='stopped'){trouble=e?.code||'server';failed=Date.now();}
      return false;
    }).finally(()=>{running=null;draw();if(again){again=false;soon();}});
    draw();
    return running;
  }
  /** Called after every change. One round follows once it is quiet, later if the last one failed. */
  function soon(){
    if(barrier()||timer)return;
    timer=setTimeout(()=>run('change'),Math.max(QUIET,failed?REST-(Date.now()-failed):0));
  }

  // ---------- The sync from before ----------
  // Until v27 the record lay in a Gist or in Supabase, with a token on every device. It is
  // read once more, and then the token is removed.
  let handled=false;
  function oldPlace(){
    const ok=c=>c.provider==='gist'?c.gistToken&&c.gistId:c.provider==='supabase'&&c.sbUrl&&c.sbKey&&c.sbId;
    const here=read(OLD);
    if(ok(here)||here.provider&&here.provider!=='none')return here;
    try{const c=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(String(G.keys().sync||'').replace('HANTEUM_CFG:','')),x=>x.charCodeAt(0))));return ok(c)?c:null;}catch{return null;}
  }
  async function fetchOld(c){
    const json=async(url,headers)=>{const r=await fetch(url,{headers});if(r.status>=500||r.status===429)throw fault('offline');return r.ok?r.json():null;};
    if(c.provider==='supabase')return (await json(`${c.sbUrl.trim().replace(/\/+$/,'')}/rest/v1/hanteum_sync?id=eq.${encodeURIComponent(c.sbId.trim())}&select=payload`,{apikey:c.sbKey.trim(),Authorization:'Bearer '+c.sbKey.trim()}))?.[0]?.payload;
    const id=c.gistId.trim(),file=(await json('https://api.github.com/gists/'+encodeURIComponent(id),{Authorization:'Bearer '+c.gistToken.trim(),Accept:'application/vnd.github+json'}))?.files?.['hanteum_sync.json'];
    if(!file?.truncated)return file?.content?JSON.parse(file.content):null;
    // GitHub shortens larger files. The rest is fetched without the token.
    const raw=new URL(file.raw_url),parts=raw.pathname.split('/');
    if(raw.origin!=='https://gist.githubusercontent.com'||parts[2]!==id||parts[3]!=='raw'||parts.at(-1)!=='hanteum_sync.json')return null;
    const r=await fetch(raw.href,{credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer'});
    if(!r.ok)throw fault('offline');
    return r.json();
  }
  async function bringOld(){
    const c=!handled&&oldPlace();
    if(!c)return;
    let far;
    // Switched off there: what lies in the old place is not wanted back.
    try{far=c.autoSync===false||c.provider==='gist'&&!c.gistId?null:await fetchOld(c);}catch(e){if(e instanceof SyntaxError)far=null;else return;} // Not reachable now: tried again next time.
    handled=true;
    if(object(far)&&object(far.progress)){const merged=mergeStates(state,far);if(stateSyncDigest(merged)!==stateSyncDigest(state))adopt(merged,'start');}
  }
  async function dropOld(){
    if(!handled)return;
    write(OLD,null);
    if(G.keys().sync)await G.change(k=>{delete k.sync;}).catch(()=>{});
  }

  // ---------- Starting over, and the file ----------
  /** After the record was emptied here: with a login it is emptied everywhere. */
  function emptiedHere(){
    if(barrier())return false;
    write(MARK,{...read(MARK),epoch:Date.now()});
    run('reset');
    return true;
  }
  /** A backup with everything that the account has as well. */
  const backup=()=>lockedRecord||{...state,practice:practice()};
  const restore=data=>{if(object(data.practice))settlePractice(data.practice,{});};

  // ---------- In the settings ----------
  const WORDS={offline:'现在没有网络，连上后会自动同步。',google_rules:'Firebase 的规则还没有更新，进度暂时只存在这台设备。请按 docs/google-login.md 发布规则。',signin:'登录过期了，请重新登录。',
    sync_large:'学习记录太大，没有同步。请先导出备份。',sync_broken:'账户里的进度读不出来，这台设备的进度没有改动。',sync_newer:'另一台设备用的是新版。请先在这里更新应用。'};
  const when=at=>{const m=Math.floor((Date.now()-at)/60000);return m<1?'刚刚':m<60?m+' 分钟前':new Date(at).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});};
  let gate=[],shown='';
  function draw(){
    const el=$('sync-box');
    if(!el||$('modal-settings').classList.contains('hidden'))return;
    const wall=barrier(),mark=read(MARK),now=wall+G.id()+!!running+trouble+mark.at;
    if(now===shown&&el.childElementCount)return;
    shown=now;for(const f of gate.splice(0))f();
    if(wall==='out'){
      el.innerHTML='<b>登录 Google，自动同步</b><p>手机、平板和电脑登录同一个账户，进度就会一样。不用再设定，也不用复制。</p><div></div>';
      AiUI.gate(el.lastElementChild,{uses:f=>gate.push(f)},()=>{shown='';draw();},()=>!!G.id());
      return;
    }
    const head=`<div class="sy-head"><b>${esc(G.email())}</b><button type="button" class="ac-link" data-sync-out>退出登录</button></div>`;
    el.innerHTML=wall==='other'?head+'<p>这台设备的进度属于另一个 Google 账户，所以没有同步。</p><button type="button" class="ac-btn" data-sync-join>合并到现在的账户</button>':
      head+`<p class="${trouble&&!running?'sy-bad':''}" role="status">${running?'正在同步':trouble?WORDS[trouble]||'没有同步成功，稍后会自动再试。':mark.at?'已同步 · '+when(mark.at):'准备同步'}</p><button type="button" class="ac-btn" data-sync-now ${running?'disabled':''}>立即同步</button>`;
    el.querySelector('[data-sync-out]').onclick=async()=>{if(running)await running;await G.signOut();};
    const go=el.querySelector('[data-sync-now]'),join=el.querySelector('[data-sync-join]');
    if(go)go.onclick=()=>run('hand');
    if(join)join.onclick=()=>{write(MARK,null);run('hand');};
  }

  function init(){
    // Logged in, back on the screen, back on the network: each time the other side may have moved on.
    let who='';
    G.watch(()=>{const uid=G.id();if(uid!==who){who=uid;trouble='';failed=0;if(uid)run('start');}draw();});
    if(G.id()){who=G.id();run('start');}
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden){if(Date.now()-(read(MARK).at||0)>15000||trouble)run('back');}
      else if(timer)run('leave');
    });
    addEventListener('online',()=>run('back'));
    document.addEventListener('hanteum:settings',()=>{shown='';setTimeout(draw);});
  }
  return {init,run,soon,text,pack,unpack,practice,emptiedHere,backup,restore,settle,flat,unflat,state:()=>({wall:barrier(),busy:!!running,trouble,...read(MARK)})};
})();
