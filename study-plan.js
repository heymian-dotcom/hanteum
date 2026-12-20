// One source of truth for a day's vocabulary and for per-book counts.
// Word IDs (not spellings or shelf slots) are what the spaced review system tracks.
window.StudyPlan=(()=>{
  'use strict';
  const B=Books,C=Curriculum;
  const volumes=new Map();
  const volumeKey=(t,role)=>t.id+'/'+role;
  const volumeName=(t,role)=>(role==='short3'?'三周完成':t.s==='G'?'全球韩国语':B.series[t.s].short)+' '+t.v+(['G','R'].includes(t.s)?' 册':'');
  const title=(u,role)=>volumeName(u.t,role)+' · '+B.number(u);
  function volume(t,role){
    const key=volumeKey(t,role);
    if(!volumes.has(key)){
      const list=B.bookUnits(t,role),byId=new Map();
      for(const u of list)for(const w of B.deck(u)){
        if(!byId.has(w.id))byId.set(w.id,{w,units:[]});
        byId.get(w.id).units.push(u);
      }
      volumes.set(key,{key,t,role,list,byId,deck:Array.from(byId.values(),v=>v.w)});
    }
    return volumes.get(key);
  }
  function fromMode(mode){
    if(!mode.startsWith('volume:'))return;
    const [track,role]=mode.slice(7).split('/'),t=B.tracks.get(track);
    return t?.books.some(b=>b.role===role)?volume(t,role):undefined;
  }
  function course(plan){
    const u=B.units.get(plan?.book);
    return u?volume(u.t,plan.bookRole):null;
  }
  function position(t,role,plan){
    const {list}=volume(t,role),same=k=>list.some(u=>u.id===k);
    const previous=B.current().places?.[volumeKey(t,role)],recent=B.current().last;
    if(plan?.bookRole===role&&same(plan.book))return plan.book;
    if(same(previous?.id))return previous.id;
    if(same(recent?.id)&&recent.role===role)return recent.id;
    if(same(plan?.book))return plan.book;
    return (list.find(u=>!B.marked(u,role))||list[0])?.id;
  }
  function topicPosition(p,plan){
    if(plan.bookRef===p.id)return plan.bookStep;
    const previous=B.current().places?.[p.id],last=B.current().lastTopic;
    if(B.topicValid(p,previous?.step))return previous.step;
    if(last?.ref===p.id&&B.topicValid(p,last.step))return last.step;
    return Math.max(0,p.study.findIndex((_,i)=>!B.sectionRead(p,i)));
  }
  function remember(plan){
    const u=B.units.get(plan?.book);
    if(!u||!B.included(u,plan.bookRole))return;
    const key=plan.bookRef||volumeKey(u.t,plan.bookRole),places=B.current().places??={};
    // Keep the last active edition as well as its position. Switching back
    // to the same chapter also counts as a visit, opening a preview does not.
    const previous=places[key];
    if(previous?.id===u.id&&previous.step===plan.bookStep&&previous.at>=plan.bookAt)return;
    const latest=Math.max(0,...Object.values(places).map(x=>x.at));
    places[key]={id:u.id,at:Math.max(Date.now(),plan.bookAt,latest+1),since:plan.bookSince||plan.bookAt,
      ...(plan.bookRef?{step:plan.bookStep}:{})};
  }
  function stats(u){
    const ids=B.allIds(u),done=ids.filter(id=>B.answered(id));
    return {...C.stats(B.deck(u)),tried:done.length,correct:done.filter(id=>B.answered(id).pick===0).length,exercises:ids.length};
  }
  const strict=plan=>!!plan?.book&&plan.bookMode!=='mix';
  const quota=()=>Math.max(0,(state.settings.dailyNew||10)+(state.stats.extraNewToday||0)-(state.stats.todayNewCount||0));
  function fresh(plan,limit=quota()){
    if(limit<=0)return [];
    const u=B.units.get(plan?.book);
    if(strict(plan)&&u)return B.deck(u).filter(C.isFresh).slice(0,limit);
    return C.newWords(plan?.stage||Academy.stage(),limit,state.customWords,B.wordPriority(plan,limit));
  }
  function due(){
    const now=Date.now();
    return allWords().filter(w=>isWordDue(getProg(w.id),now))
      .sort((a,b)=>(getProg(a.id).nextReview||0)-(getProg(b.id).nextReview||0));
  }
  function queue(plan){
    return [...due(),...fresh(plan)];
  }
  function room(plan){
    if(strict(plan))return Math.max(0,C.stats(B.deck(B.units.get(plan.book))).left-quota());
    const n=quota();
    return Math.max(0,fresh(plan,n+5).length-n);
  }
  // A chapter and the global daily counter are separate. A review from
  // another course counts towards today's work but not a new chapter word.
  function status(plan){
    const u=B.units.get(plan.book);
    if(!u)return null;
    const p=B.press.get(plan.bookRef),role=plan.bookRole,step=plan.bookStep;
    const done=B.covered(null,plan),left=B.remaining(u,done);
    const marked=p?B.sectionRead(p,step):B.marked(u,role);
    const ready=marked||(B.pace()==='quick'?done.size>0:B.pace()==='full'&&!left.terms&&!left.questions);
    const next=p?B.units.get(p.study[step+1]?.[1]):B.nextUnit(u,role);
    return {u,p,step,role,done,left,marked,ready,next,total:B.allIds(u).length};
  }
  function dayLabel(plan){
    const u=B.units.get(plan?.book);
    if(!u)return '';
    const p=B.press.get(plan.bookRef);
    return p?p.zh+' · '+BookUI.topicLabel(p,plan.bookStep):title(u,plan.bookRole);
  }
  // Never infer a book from an old stage number. Only actual membership in
  // the current lesson (or the explicitly selected free deck) can do that.
  function source(mode,w,plan){
    const vol=fromMode(mode),current=B.units.get(plan.book);
    const active=['daily_srs','new_today','due'].includes(mode)?current:mode.startsWith('book:')?B.units.get(mode.slice(5)):null;
    const spot=vol?.byId.get(w.id)?.units;
    if(spot?.length)return spot.includes(current)?current:spot[0];
    if(active&&B.meaning(active,w))return active;
    return null;
  }
  function caption(mode,w,plan,u,role){
    const vol=fromMode(mode);
    if(u)return title(u,vol?.role||role||plan.bookRole);
    if(mode==='due'||mode==='daily_srs'&&!C.isFresh(w))return '到期复习 · 全部词库';
    if((mode==='daily_srs'||mode==='new_today')&&plan.book)return '备考补充 · '+C.label(w);
    if(C.decks.has(mode))return C.labels[mode];
    if(mode.startsWith('stage'))return '备考阶段 '+B.pad(STAGE_ORDER.indexOf(+mode.slice(5))+1);
    if(mode==='daily_srs'||mode==='new_today')return '备考新词 · '+C.label(w);
    return ({filtered:'词库筛选',custom:'自建词包',starred:'我的生词本',irregular:'不规则变化',loan:'外来词',hanja:'汉字词',native:'固有词'})[mode]||C.label(w);
  }
  return {volume,volumeKey,volumeName,title,course,fromMode,position,topicPosition,remember,stats,strict,quota,fresh,due,queue,room,status,dayLabel,source,caption};
})();
