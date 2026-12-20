// Calendar-day plans share the existing local/backup/sync state. Only store
// curriculum IDs and choices, never HTML, answer keys or a copy of the material.
window.Daily = (() => {
  'use strict';
  const subjects=['grammar','reading'];
  const integer=(n,max,fallback=0)=>Number.isSafeInteger(n)&&n>=0&&n<=max?n:fallback;
  const stamp=n=>integer(n,Number.MAX_SAFE_INTEGER);
  const dayNum=key=>Math.floor(Date.parse(key+'T00:00:00Z')/86400000);
  const previous=(key,n=1)=>new Date((dayNum(key)-n)*86400000).toISOString().slice(0,10);
  const limit=(s,settings=state.settings)=>s==='grammar'
    ?integer(settings.dailyGrammar,3)||2:integer(settings.dailyReading,2)||1;
  let byGrammar,byReading,byVariant;
  const grammar=id=>(byGrammar??=new Map(GRAMMAR_BANK.map(g=>[g.id,g]))).get(id);
  const reading=id=>(byReading??=new Map(READING_LIBRARY.map(r=>[r.id,r]))).get(id);
  function variants(id){
    if(!byVariant){
      byVariant=new Map();
      for(const q of GRAMMAR_PRACTICE){
        if(!byVariant.has(q.gid))byVariant.set(q.gid,[]);
        byVariant.get(q.gid).push(q);
      }
    }
    return byVariant.get(id)||[];
  }
  function sequence(stage){
    // Keep the textbook's first lesson, then alternate with the graded course.
    const all=GRAMMAR_BANK.filter(g=>Academy.inStage(stage,g.id));
    const track=all.filter(g=>!g.grade), extra=all.filter(g=>g.grade);
    const result=track.splice(0,3);
    while(track.length||extra.length)result.push(...extra.splice(0,2),...track.splice(0,2));
    return result.map(g=>g.id);
  }
  const started=item=>item.graded || item.answers.some(Number.isInteger);
  function questions(s,item){
    if(s==='reading')return reading(item.id).questions;
    const q=variants(item.id)[item.v];
    const options=[...q.distractors];
    options.splice(item.position,0,q.answer);
    return [{...q,options,answer:item.position,full:q.sentence.replace('___',q.answer)}];
  }
  const correct=(s,item)=>questions(s,item).filter((q,i)=>q.answer===item.answers[i]).length;
  const passed=(s,item)=>Boolean(item.graded)&&correct(s,item)===questions(s,item).length;
  function cleanItem(s,row){
    if(!row||typeof row.id!=='string')return null;
    const {id}=row;
    if(s==='grammar'){
      if(!grammar(id)||!Number.isInteger(row.v)||!variants(id)[row.v])return null;
    }else if(!reading(id))return null;
    const item={id,reason:['review','mistake','resume'].includes(row.reason)?row.reason:'new',
      v:integer(row.v,50),position:integer(row.position,3),at:stamp(row.at),answers:[]};
    const qs=questions(s,item);
    item.answers=qs.map((q,i)=>integer(row.answers?.[i],q.options.length-1,null));
    if(row.graded&&item.answers.every(Number.isInteger))item.graded=stamp(row.graded);
    return item;
  }
  // The previous version kept just the last day's counters. Do not infer
  // past assignments from word timestamps, which also change on starring.
  function migrate(st){
    const days=st?.daily||{}, key=st?.stats?.lastDate;
    const words=integer(st?.stats?.todayCount,100000);
    if(!words||days[key]||!/^\d{4}-\d\d-\d\d$/.test(key)||key>=todayStr())return days;
    return {...days,[key]:{legacy:true,words,goal:integer(st.settings?.dailyGoal,10000),grammar:[],reading:[]}};
  }
  function cleanDay(plan){
    if(plan?.legacy&&integer(plan.words,100000)){
      return {legacy:true,words:plan.words,goal:integer(plan.goal,10000),grammar:[],reading:[]};
    }
    if(!plan||!STAGE_ORDER.includes(plan.stage))return null;
    const out={stage:plan.stage,path:STAGE_ORDER.includes(plan.path)?plan.path:0,
      at:stamp(plan.at),words:integer(plan.words,100000),goal:integer(plan.goal,10000)};
    for(const s of subjects){
      if(!Array.isArray(plan[s]))return null;
      const seen=new Set();
      out[s]=[];
      for(const row of plan[s].slice(0,10)){
        const item=cleanItem(s,row);
        if(!item||seen.has(item.id))continue;
        seen.add(item.id);
        out[s].push(item);
      }
      if(!out[s].length)return null;
    }
    return out;
  }
  // Prefer graded work to a draft. Merge partial answers for the same passage
  // by question. Never transplant a choice into a different cloze variant.
  function mergeDay(a,b){
    if(!a)return b;
    if(!b)return a;
    if(a.legacy&&b.legacy)return a.words>=b.words?a:b;
    if(a.legacy||b.legacy)return a.legacy?b:a;
    const [newer,other]=a.at>=b.at?[a,b]:[b,a];
    const out={...newer};
    for(const s of subjects){
      const items=new Map(newer[s].map(t=>[t.id,t]));
      for(const t of other[s]){
        if(!started(t))continue;
        const u=items.get(t.id);
        if(!u||!started(u)){items.set(t.id,t);continue}
        if(u.graded||t.graded){
          if(!u.graded||(t.graded&&t.graded<u.graded))items.set(t.id,t);
          continue;
        }
        const best=u.at>=t.at?u:t;
        const answers=best.answers.map((v,i)=>v??u.answers[i]??t.answers[i]??null);
        items.set(t.id,s==='reading'?{...best,answers}:best);
      }
      const list=Array.from(items.values());
      let free=Math.max(0,newer[s].length-list.filter(started).length);
      out[s]=list.filter(t=>{
        if(started(t))return true;
        if(!free)return false;
        free--;
        return true;
      });
    }
    return out;
  }
  function merge(left={},right={}){
    const result={};
    const dates=Array.from(new Set([...Object.keys(left||{}),...Object.keys(right||{})]))
      .filter(d=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(dayNum(d))).sort().slice(-365);
    for(const key of dates){
      const plan=mergeDay(cleanDay(left?.[key]),cleanDay(right?.[key]));
      if(plan)result[key]=plan;
    }
    return result;
  }
  function issued(s,day){
    const log=new Map();
    // Older app versions tracked mastery or the last result, without daily plans.
    const index=s==='grammar'?state.grammarDone:state.readingDone;
    const errors=s==='grammar'?state.grammarMistakes:state.readingMistakes;
    for(const [id,value] of Object.entries(index||{})){
      const ok=s==='grammar'?!!value:!!value?.correct;
      if(ok)log.set(id,{ok,level:1,ago:60,v:-1});
    }
    const seen=new Map();
    for(const key of Object.keys(state.daily).filter(d=>d<day).sort()){
      const p=state.daily[key];
      if(!p[s])continue;
      const ago=dayNum(day)-dayNum(key);
      for(const item of p[s]){
        seen.set(item.id,ago);
        if(!item.graded)continue;
        const ok=passed(s,item), old=log.get(item.id);
        log.set(item.id,{ok,level:ok?(old?.level||0)+1:0,ago,v:item.v,at:item.graded});
      }
    }
    for(const [id,err] of Object.entries(errors||{})){
      const old=log.get(id);
      if(!old||err.lastWrong>(old.at||0))log.set(id,{...old,ok:false,level:0,ago:old?.ago??60,v:old?.v??-1});
    }
    return {log,seen};
  }
  function fresh(s,day,stage,held,quantity){
    const {log,seen}=issued(s,day);
    const ids=s==='grammar'?sequence(stage):Academy.readingsFor(stage).map(r=>r.id);
    const pool=ids.filter(id=>!held.some(item=>item.id===id));
    const unseen=pool.filter(id=>!log.has(id)).sort((a,b)=>(seen.get(b)??9999)-(seen.get(a)??9999));
    const old=pool.filter(id=>log.has(id));
    const age=id=>Math.min(log.get(id).ago,seen.get(id)??9999);
    const due=id=>age(id)-(log.get(id).ok?[0,3,7,14,30][Math.min(log.get(id).level,4)]:(s==='reading'||quantity===1?2:1));
    // Reserve room for new material. One overdue error can replace one item
    // in the daily quota. A single reading never repeats on consecutive days.
    const error=old.filter(id=>!log.get(id).ok&&due(id)>=0).sort((a,b)=>age(b)-age(a))[0];
    const poolOrder=[...(error?[error]:[]),...unseen,...old.sort((a,b)=>age(b)-age(a)||due(b)-due(a))];
    for(const id of new Set(poolOrder)){
      if(held.length>=quantity)break;
      const entry=log.get(id);
      const v=s==='grammar'?((entry?.v??-1)+1)%variants(id).length:0;
      // The option position is stable through reloads, sync, and schedule changes.
      const position=s==='grammar'?Math.floor(Math.random()*4):0;
      held.push({id,v,position,reason:!entry?'new':entry.ok?'review':'mistake',at:0,
        answers:Array(s==='grammar'?1:reading(id).questions.length).fill(null)});
    }
    return held;
  }
  function remainingWords(){
    const now=Date.now();
    let due=0,fresh=0;
    for(const word of allWords()){
      const p=getProg(word.id);
      if(p.status==='new')fresh++;
      else if(isWordDue(p,now))due++;
    }
    return {due,fresh:Math.min(fresh,Math.max(0,(state.settings.dailyNew||10)+(state.stats.extraNewToday||0)-(state.stats.todayNewCount||0)))};
  }
  function wordGoal(){
    const {due,fresh}=remainingWords();
    return Math.min(state.settings.dailyGoal||15,(state.stats.todayCount||0)+due+fresh);
  }
  function today(){
    const key=todayStr();
    rolloverDailyStatsIfNeeded(state);
    const path=state.settings.path||0;
    const prev=state.daily[key];
    const stage=prev&&prev.path===path?prev.stage:Academy.stage();
    const change=prev&&stage!==prev.stage;
    const words=state.stats.todayCount||0;
    if(prev&&!prev.legacy&&prev.path===path&&subjects.every(s=>prev[s].length===Math.max(limit(s),prev[s].filter(started).length))){
      prev.words=words;
      return prev;
    }
    const plan={stage,path,at:Date.now(),words,goal:prev?.goal??wordGoal()};
    for(const s of subjects){
      const n=limit(s);
      let keep=(prev?.[s]||[]).filter(started);
      if(!prev&&s==='reading'){
        // Resume drafts even after a day off, without adding any backlog.
        const last=Object.keys(state.daily).filter(d=>d<key).sort().pop();
        const ids=new Set(Academy.readingsFor(stage).map(r=>r.id));
        const drafts=(state.daily[last]?.reading||[]).filter(t=>started(t)&&!t.graded&&ids.has(t.id));
        if(drafts.length>n)drafts.sort((a,b)=>b.at-a.at);
        keep=drafts.slice(0,n).map(t=>({...t,answers:[...t.answers],reason:'resume'}));
      }
      if(prev&&!change){
        let spare=n-keep.length;
        keep=prev[s].filter(t=>{
          if(started(t))return true;
          if(spare<=0)return false;
          spare--;
          return true;
        });
      }
      plan[s]=fresh(s,key,stage,keep,n);
    }
    state.daily[key]=plan;
    for(const old of Object.keys(state.daily).sort().slice(0,-365))delete state.daily[old];
    // Creating a calendar plan alone must not make this device's preferences
    // newer than a real, pending edit from another device.
    persistLocalState(JSON.stringify(state));
    return plan;
  }
  function noteWords(resize=false){
    const plan=today();
    plan.words=state.stats.todayCount||0;
    plan.at=Date.now();
    if(resize)plan.goal=wordGoal();
  }
  function progress(plan){
    if(!plan)return {study:0,grammar:0,reading:0,complete:0,active:false};
    if(plan.legacy)return {study:plan.words,grammar:0,reading:0,complete:Number(plan.goal>0&&plan.words>=plan.goal),active:true};
    const count=s=>plan[s].filter(t=>t.graded).length;
    const study=plan.words, g=count('grammar'),r=count('reading');
    const complete=Number(study>=plan.goal)+Number(g>=plan.grammar.length)+Number(r>=plan.reading.length);
    const active=!!(study||subjects.some(s=>plan[s].some(started)));
    return {study,grammar:g,reading:r,complete,active};
  }
  function next(except){
    const p=today(), done=progress(p);
    if(except!=='reading'&&p.reading.some(t=>!t.graded&&started(t)))return 'reading';
    return ['study',...subjects].find(s=>s!==except&&done[s]<(s==='study'?p.goal:p[s].length))||'home';
  }
  function answer(s,item,qi,choice){
    if(item.graded||!today()[s].includes(item))return;
    const qs=questions(s,item);
    if(!qs[qi]||!Number.isInteger(choice)||!qs[qi].options[choice])return;
    item.answers[qi]=choice;
    item.at=today().at=Date.now();
    if(s==='grammar')grade(s,item);
    else saveState();
  }
  function grade(s,item){
    if(item.graded||!today()[s].includes(item)||!item.answers.every(Number.isInteger))return;
    item.graded=item.at=today().at=Date.now();
    const ok=passed(s,item);
    if(s==='reading')recordReadingResult(item.id,ok);
    else if(!ok)markGrammarMistake(item.id);
    else {
      state.grammarDone[item.id]=true;
      ensureSyncMeta(state).grammarDoneAt[item.id]=item.at;
      saveState();
    }
    updateHeaderStats();
  }
  return {merge,migrate,today,progress,previous,remainingWords,noteWords,next,grammar,reading,variants,questions,started,correct,passed,answer,grade};
})();
