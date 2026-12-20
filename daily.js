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
  // In course mode the learner may request more exercises than exist
  // for a single lesson. The day's target must always be attainable.
  function target(s,plan){
    if(!StudyPlan.strict(plan))return limit(s);
    const u=Books.units.get(plan.book);
    return Math.min(limit(s),Books.ids(u,s).length+LessonPractice.related(u,s).length);
  }
  let byGrammar,byReading,byVariant;
  const grammar=id=>Books.grammar.get(id)||LessonPractice.grammar.get(id)||(byGrammar??=new Map(GRAMMAR_BANK.map(g=>[g.id,g]))).get(id);
  const reading=id=>Books.reading.get(id)||LessonPractice.reading.get(id)||(byReading??=new Map(READING_LIBRARY.map(r=>[r.id,r]))).get(id);
  function variants(id){
    if(Books.variants.has(id))return Books.variants.get(id);
    if(LessonPractice.variants.has(id))return LessonPractice.variants.get(id);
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
  // Optional reviews share answer handling and sync, but never add to a quota.
  const lessons=(plan,s)=>plan.extra?.[s]?.length?[...plan[s],...plan.extra[s]]:plan[s];
  function setExtra(plan,s,list){
    if(list.length)(plan.extra??={})[s]=list;
  }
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
    const item={id,reason:['review','mistake','resume','lesson'].includes(row.reason)?row.reason:'new',
      v:integer(row.v,50),position:integer(row.position,s==='grammar'?variants(id)[row.v].distractors.length:0),at:stamp(row.at),answers:[]};
    const linked=Books.units.get(row.link);
    let u=Books.units.get(LessonPractice.key(id));
    if(!u&&s==='grammar'&&linked&&LessonPractice.link(linked,id)){
      u=linked;
      item.link=u.id;
    }
    if(u&&Books.included(u,row.role))item.role=row.role;
    if(!u&&STAGE_ORDER.includes(row.fromStage))item.fromStage=row.fromStage;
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
  // The local date can move back when crossing a time zone. Keep the word
  // counters with that day's lessons so revisiting it restores the quota.
  function counters(stats){
    return {todayNewCount:integer(stats.todayNewCount,100000),extraNewToday:integer(stats.extraNewToday,100000),
      streak:integer(stats.streak,100000,1),lastRatingAt:stamp(stats.lastRatingAt),undoAt:stamp(stats.undoAt)};
  }
  function cleanDay(plan){
    if(plan?.legacy&&integer(plan.words,100000)){
      return {legacy:true,words:plan.words,goal:integer(plan.goal,10000),grammar:[],reading:[]};
    }
    if(!plan||!STAGE_ORDER.includes(plan.stage))return null;
    const out={...Books.dayFields(plan),stage:plan.stage,path:STAGE_ORDER.includes(plan.path)?plan.path:0,
      at:stamp(plan.at),words:integer(plan.words,100000),goal:integer(plan.goal,10000)};
    if(plan.counters&&typeof plan.counters==='object')out.counters=counters(plan.counters);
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
      if(Array.isArray(plan.extra?.[s])){
        const extra=[];
        for(const row of plan.extra[s].slice(0,10)){
          const item=cleanItem(s,row);
          if(!item||seen.has(item.id))continue;
          seen.add(item.id);
          extra.push(item);
        }
        setExtra(out,s,extra);
      }
    }
    return out;
  }
  // Prefer graded work to a draft. Merge partial answers for the same passage
  // by question. Never transplant a choice into a different cloze variant.
  function combined(s,u,t){
    if(!u||!started(u))return t;
    if(!started(t))return u;
    if(u.graded||t.graded)return !u.graded||(t.graded&&t.graded<u.graded)?t:u;
    const best=u.at>=t.at?u:t;
    const answers=best.answers.map((v,i)=>v??u.answers[i]??t.answers[i]??null);
    return s==='reading'?{...best,answers}:best;
  }
  function mergeDay(a,b){
    if(!a)return b;
    if(!b)return a;
    if(a.legacy&&b.legacy)return a.words>=b.words?a:b;
    if(a.legacy||b.legacy)return a.legacy?b:a;
    const [newer,other]=a.at>=b.at?[a,b]:[b,a];
    const out={...newer};
    delete out.extra;
    // A more recent grammar submission on a second device must not erase
    // today's last rating or restore a rating which the learner undid.
    const ratedAt=day=>Math.max(day.counters?.lastRatingAt||0,day.counters?.undoAt||0);
    if(ratedAt(other)>ratedAt(newer)){
      out.words=other.words;
      out.counters=other.counters;
    }
    for(const s of subjects){
      const items=new Map(newer[s].map(t=>[t.id,t]));
      for(const t of other[s])if(started(t))items.set(t.id,combined(s,items.get(t.id),t));
      const list=Array.from(items.values());
      let free=Math.max(0,newer[s].length-list.filter(started).length);
      out[s]=list.filter(t=>{
        if(started(t))return true;
        if(!free)return false;
        free--;
        return true;
      });
      const extra=new Map((newer.extra?.[s]||[]).map(t=>[t.id,t]));
      for(const t of other.extra?.[s]||[])if(started(t))extra.set(t.id,combined(s,extra.get(t.id),t));
      // A change in quota can make the same review required on another device.
      out[s]=out[s].map(t=>{
        const opt=extra.get(t.id);
        if(!opt)return t;
        extra.delete(t.id);
        return combined(s,t,opt);
      });
      const reviews=Array.from(extra.values());
      // Keep each open task from the current chapter, including a core
      // question displaced from the quota by another device's submission.
      for(const t of list)if(!out[s].includes(t)&&!out[s].some(x=>x.id===t.id)&&!extra.has(t.id)
          &&out.book&&Books.ourQuestion(t.id)?.book===out.book){
        reviews.push({...t,reason:'lesson'});
      }
      setExtra(out,s,reviews.some(started)?reviews.filter(t=>started(t)||
        t.reason==='lesson'&&out.book&&Books.ourQuestion(t.id)?.book===out.book):reviews);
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
    const seen=new Map(),offered=new Map();
    for(const key of Object.keys(state.daily).filter(d=>d<day).sort()){
      const p=state.daily[key];
      if(!p[s])continue;
      const ago=dayNum(day)-dayNum(key);
      for(const item of lessons(p,s)){
        // Rotate unused suggestions without treating them as attempts.
        if(!p[s].includes(item)&&!started(item)){offered.set(item.id,ago);continue}
        seen.set(item.id,ago);
        if(!item.graded)continue;
        const ok=passed(s,item), old=log.get(item.id);
        log.set(item.id,{ok,level:ok?(old?.at?old.level+1:1):0,ago,v:item.v,at:item.graded});
      }
    }
    for(const [id,err] of Object.entries(errors||{})){
      const old=log.get(id);
      if(!old||err.lastWrong>(old.at||0))log.set(id,{...old,ok:false,level:0,ago:old?.ago??60,v:old?.v??-1});
    }
    return {log,seen,offered};
  }
  function fresh(s,day,stage,held,quantity,extra,plan){
    const {log,seen,offered}=issued(s,day);
    const ids=StudyPlan.strict(plan)?[]:s==='grammar'?sequence(stage):Academy.readingsFor(stage).map(r=>r.id);
    const reserved=new Set([...held,...extra].map(t=>t.id));
    const pool=ids.filter(id=>!reserved.has(id));
    const unseen=pool.filter(id=>!log.has(id)).sort((a,b)=>(seen.get(b)??9999)-(seen.get(a)??9999));
    const old=pool.filter(id=>log.has(id));
    const age=id=>Math.min(log.get(id).ago,seen.get(id)??9999);
    const gap=id=>log.get(id).ok?[0,3,7,14,30][Math.min(log.get(id).level,4)]:(s==='reading'||quantity===1?2:1);
    const due=id=>age(id)-gap(id);
    // Once the stage is covered, rank by time overdue. A stubborn mistake
    // cannot permanently crowd out older material. Avoid back-to-back readings.
    const recent=id=>Number(age(id)<(s==='reading'||quantity===1?2:1));
    old.sort((a,b)=>recent(a)-recent(b)||due(b)-due(a)||age(b)-age(a));
    const errors=old.filter(id=>!log.get(id).ok&&due(id)>=0);
    const error=errors[0];
    const u=Books.units.get(plan.book);
    function assignment(id){
      const entry=log.get(id);
      const v=s==='grammar'?((entry?.v??-1)+1)%variants(id).length:0;
      const position=s==='grammar'?Math.floor(Math.random()*(variants(id)[v].distractors.length+1)):0;
      // Origin belongs to the assignment, even after switching courses.
      const source=plan.book&&LessonPractice.key(id)===plan.book?{role:plan.bookRole}:
        StudyPlan.strict(plan)&&s==='grammar'&&LessonPractice.link(u,id)?
          {link:plan.book,role:plan.bookRole}:{fromStage:stage};
      return {id,v,position,...source,reason:!entry?'new':entry.ok?'review':'mistake',at:0,
        answers:Array(s==='grammar'?1:reading(id).questions.length).fill(null)};
    }
    if(u?.task){
      for(const id of Books.assigned(u,s,day,plan)){
        if(reserved.has(id))continue;
        if(held.length<quantity)held.push(assignment(id));
        else if(extra.length<10)extra.push({...assignment(id),reason:'lesson'});
      }
    }
    if(StudyPlan.strict(plan))return LessonPractice.fill(u,s,held,extra,quantity,assignment,log,seen);
    // Always leave room for an unseen lesson. With a single slot, offer
    // the overdue error separately after the main exercise is complete.
    if(unseen.length&&error&&!extra.length&&!held.some(t=>t.reason==='mistake')){
      if(quantity-held.length>1||held.length<quantity&&held.some(t=>t.reason==='new'))held.push(assignment(error));
      else if(held.length<quantity){
        const offeredAge=id=>offered.get(id)??9999;
        errors.sort((a,b)=>offeredAge(b)-offeredAge(a));
        extra.push(assignment(errors[0]));
      }
    }
    for(const id of [...unseen,...old]){
      if(held.length>=quantity)break;
      if(!held.some(t=>t.id===id))held.push(assignment(id));
    }
    return held;
  }
  function remainingWords(plan=today()){
    const now=Date.now();
    let due=0;
    for(const w of allWords())if(isWordDue(getProg(w.id),now))due++;
    return {due,fresh:StudyPlan.fresh(plan).length};
  }
  function wordGoal(plan){
    const {due,fresh}=remainingWords(plan);
    return Math.min(state.settings.dailyGoal||15,(state.stats.todayCount||0)+due+fresh);
  }
  function today(){
    const key=todayStr();
    rolloverDailyStatsIfNeeded(state);
    const path=state.settings.path||0;
    const prev=state.daily[key];
    const stage=prev&&prev.path===path?prev.stage:Academy.stage();
    const fields=Books.suggested(key,prev);
    const change=prev&&(stage!==prev.stage||prev.bookMode!==fields.bookMode||prev.bookRole!==fields.bookRole||prev.bookAt!==fields.bookAt||prev.book!==fields.book||prev.bookRef!==fields.bookRef||prev.bookStep!==fields.bookStep);
    const words=state.stats.todayCount||0;
    if(prev&&!change&&!prev.legacy&&prev.path===path&&subjects.every(s=>prev[s].length===Math.max(target(s,prev),prev[s].filter(started).length))){
      prev.words=words;
      return prev;
    }
    const plan={...fields,stage,path,at:Math.max(Date.now(),(prev?.at||0)+1),words};
    plan.goal=prev&&!change?prev.goal:wordGoal(plan);
    if(prev?.counters)plan.counters=counters(state.stats);
    for(const s of subjects){
      const n=target(s,plan);
      if(prev&&!change&&!prev.legacy&&prev[s].length===Math.max(n,prev[s].filter(started).length)){
        plan[s]=prev[s];
        setExtra(plan,s,prev.extra?.[s]||[]);
        continue;
      }
      let keep=(prev?.[s]||[]).filter(started);
      let extra=(prev?.extra?.[s]||[]).filter(started);
      if(!prev&&s==='reading'){
        // Resume drafts even after a day off, without adding any backlog.
        const last=Object.keys(state.daily).filter(d=>d<key).sort().pop();
        const ids=new Set(Academy.readingsFor(stage).map(r=>r.id));
        for(const t of state.daily[last]?.reading?lessons(state.daily[last],'reading'):[])if(Books.reading.has(t.id)||LessonPractice.reading.has(t.id))ids.add(t.id);
        const drafts=(state.daily[last]?.reading||[]).filter(t=>started(t)&&!t.graded&&ids.has(t.id));
        if(drafts.length>n)drafts.sort((a,b)=>b.at-a.at);
        const resume=t=>({...t,answers:[...t.answers],reason:'resume'});
        keep=drafts.slice(0,n).map(resume);
        extra=(state.daily[last]?.extra?.[s]||[]).filter(t=>started(t)&&!t.graded&&ids.has(t.id)).map(resume);
      }
      if(prev&&!change&&!fields.book){
        // If the learner switches from two items to one before starting,
        // retain the new item and offer yesterday's mistake after it.
        const spare=Math.max(0,n-keep.length);
        const candidates=prev[s].filter(t=>!started(t));
        if(candidates.length>spare)candidates.sort((a,b)=>Number(b.reason==='new')-Number(a.reason==='new'));
        const chosen=new Set(candidates.slice(0,spare));
        keep=prev[s].filter(t=>started(t)||chosen.has(t));
        if(!extra.length&&keep.length===n&&keep.some(t=>t.reason==='new')&&!keep.some(t=>t.reason==='mistake')){
          const review=candidates.find(t=>!chosen.has(t)&&t.reason==='mistake');
          if(review)extra.push(review);
        }
      }
      if(prev&&!change&&fields.book){
        // Keep already seen question positions on quota adjustments.
        const rank=t=>Number(Books.ourQuestion(t.id)?.book===fields.book);
        const idle=prev[s].filter(t=>!started(t)).sort((a,b)=>rank(b)-rank(a));
        keep.push(...idle.slice(0,Math.max(0,n-keep.length)));
      }
      plan[s]=fresh(s,key,stage,keep,n,extra,plan);
      setExtra(plan,s,extra);
    }
    state.daily[key]=plan;
    StudyPlan.remember(plan);
    for(const old of Object.keys(state.daily).sort().slice(0,-365))delete state.daily[old];
    // Creating a calendar plan alone must not make this device's preferences
    // newer than a real, pending edit from another device.
    persistLocalState(JSON.stringify(state));
    return plan;
  }
  function noteWords(resize=false){
    const plan=today();
    plan.words=state.stats.todayCount||0;
    plan.counters=counters(state.stats);
    plan.at=Math.max(Date.now(),plan.at+1);
    if(resize)plan.goal=wordGoal(plan);
  }
  function progress(plan){
    if(!plan)return {study:0,grammar:0,reading:0,complete:0,active:false};
    if(plan.legacy)return {study:plan.words,grammar:0,reading:0,complete:Number(plan.goal>0&&plan.words>=plan.goal),active:true};
    const count=s=>plan[s].filter(t=>t.graded).length;
    const study=plan.words, g=count('grammar'),r=count('reading');
    const complete=Number(study>=plan.goal)+Number(g>=plan.grammar.length)+Number(r>=plan.reading.length);
    const active=!!(study||subjects.some(s=>plan[s].some(started)||plan.extra?.[s]?.some(t=>t.graded)));
    return {study,grammar:g,reading:r,complete,active};
  }
  function next(except){
    const p=today(), done=progress(p);
    if(except!=='reading'&&p.reading.some(t=>!t.graded&&started(t)))return 'reading';
    return ['study',...subjects].find(s=>s!==except&&done[s]<(s==='study'?p.goal:p[s].length))||'home';
  }
  function answer(s,item,qi,choice){
    if(item.graded||!lessons(today(),s).includes(item))return;
    const qs=questions(s,item);
    if(!qs[qi]||!Number.isInteger(choice)||!qs[qi].options[choice])return;
    item.answers[qi]=choice;
    const day=today();
    item.at=day.at=Math.max(Date.now(),day.at+1);
    if(s==='grammar')grade(s,item);
    else saveState();
  }
  function grade(s,item){
    if(item.graded||!lessons(today(),s).includes(item)||!item.answers.every(Number.isInteger))return;
    const day=today();
    item.graded=item.at=day.at=Math.max(Date.now(),day.at+1);
    const ok=passed(s,item);
    if(Books.exercise(item.id))Books.recordDaily(item,questions(s,item)[0]);
    else if(s==='reading')recordReadingResult(item.id,ok);
    else if(!ok)markGrammarMistake(item.id);
    else {
      state.grammarDone[item.id]=true;
      ensureSyncMeta(state).grammarDoneAt[item.id]=item.at;
      saveState();
    }
    updateHeaderStats();
  }
  return {merge,migrate,target,today,lessons,counters,progress,previous,remainingWords,noteWords,next,grammar,reading,variants,questions,started,correct,passed,answer,grade};
})();
