// Published books share topic sequences, but each printed volume keeps its own
// checkmarks. Authored exercises have one ID across the shelf and daily plans.
window.Books=(()=>{
  'use strict';
  const tracks=new Map(), units=new Map(), grammar=new Map(), reading=new Map(), variants=new Map();
  const series={
    K:{name:'世宗韩国语',short:'世宗',tag:'KCC 香港',range:'1A – 4B',ko:'세종한국어',about:'按香港韩国文化院 2026 年秋季常规韩语班和世宗 2022 年版编排。每级以主教材为主，词汇语法、练习册和补充活动供选用。'},
    Y:{name:'新延世韩国语',short:'新延世',tag:'延世正规课程',range:'1-1 – 6-2',ko:'새 연세한국어',about:'每级分上下两部分，各有词汇语法、听力阅读、口语写作三条线。上册第 1–10 课，下册第 11–20 课。'},
    C:{name:'延世韩国语',short:'延世经典',tag:'经典版',range:'1-1 – 6-2',ko:'연세 한국어',about:'经典版每级 10 个单元。按韩文版上下册列出主教材与活用练习。若手上是合订本，按级别和课号找对应单元。'},
    R:{name:'延世韩国语阅读',short:'延世阅读',tag:'阅读专册',range:'1 – 6',ko:'연세 한국어 읽기',about:'第 1、2 册各有 40 课，第 3–6 册各有 10 个主题。第 3、4 册另有 60 篇导读，可对照手上的书逐篇记笔记。'},
    G:{name:'延世全球韩国语',short:'延世短期',tag:'短期课程 · 两版',range:'1 – 8',ko:'연세 글로벌 한국어',about:'《延世全球韩国语》和《三周完成延世韩国语》各 8 册，每册 15 课。两版主题对应，目录默认标出三周班进度，可对照暑期特别班。短期和线上课程有 8 个级别。延世正规课程和 TOPIK 均到 6 级。'}
  };
  const roles={main:'主教材',guide:'词汇表达与语法',work:'练习册',act:'补充活动',grammar:'词汇与语法',read:'听力与阅读',write:'口语与写作',base:'主教材',drill:'活用练习',reader:'阅读',short:'全球韩国语',short3:'三周完成'};
  const pad=n=>String(n).padStart(2,'0');
  const number=u=>u.no?'第 '+u.no+' 课':'字母入门';
  const label=u=>series[u.s].short+' '+u.t.v+' · '+number(u);
  const included=(u,role)=>u.t.books.some(b=>b.role===role)&&(!u.only||role===u.only)&&
    (!u.pages||u.pages[u.t.books.findIndex(b=>b.role===role)]!=null);
  const roleOf=(u,role)=>included(u,role)?role:u.t.books.find(b=>included(u,b.role)).role;
  const bookUnits=(t,role)=>t.units.filter(u=>included(u,role));
  // Printed Sejong pages, including the separate vocabulary and grammar
  // sequences bound into one volume. Do not treat an appendix as a lesson.
  function atPage(t,b,page){
    if(t.s!=='K'||!Number.isInteger(page)||page<1)return;
    const rank=t.books.indexOf(b),rows=bookUnits(t,b.role);
    for(let i=0;i<rows.length;i++){
      const u=rows[i],start=u.pages[rank],next=rows[i+1]?.pages[rank];
      if(Array.isArray(start)){
        if(page>=start[1]&&page<start[1]+2)return {u,part:'grammar'};
        const lastPage=[28,24,21,23,22,23,17,17][2*(t.l-1)+Number(t.v.endsWith('B'))];
        if(page>=start[0]&&page<(next?.[0]||lastPage+1))return {u,part:'words'};
      }else{
        const extent=b.role==='main'?8:b.role==='work'||t.l>=3?6:4;
        if(page>=start&&page<(next||start+extent))return {u,part:''};
      }
    }
  }
  const ourQuestion=id=>grammar.get(id)||reading.get(id);
  const exercise=id=>ourQuestion(id)||window.LessonPractice?.get(id);
  const word=id=>Curriculum.byCourse.get(id)||Curriculum.byId.get(id);
  const deck=u=>u.words.map(([id])=>word(id));
  function meaning(u,w){
    return u?.words.find(([k])=>word(k).id===w.id)?.[1];
  }
  function paired(w,zh){
    const row=BOOK_EXAMPLES[w.entry?.[0]];
    if(!row||!zh)return;
    const other={n804:'修理',n1129:'明亮',n1165:'柔软',n1662:'冰凉',n626:'房子，窝，巢'};
    return zh!==other[w.entry[0]]?row:null;
  }
  const ids=(u,s)=>s==='reading'?[u.id+'r']:u.task.g.map((_,i)=>u.id+'g'+i);
  const allIds=u=>[...ids(u,'grammar'),...ids(u,'reading')];
  // First lesson in each of the five teaching blocks in YSKLI's summer
  // special programme. The three-week schedule covers five lessons per week.
  const summerStarts={G1:[1,4,8,11,14],G2:[1,3,7,11,14],G3:[1,3,7,10,13],G4:[1,4,8,11,14],
    G5:[1,3,7,11,14],G6:[1,4,7,10,14],G7:[1,4,8,11,14],G8:[1,4,8,11,14]};
  const weeks=(t,summer=false)=>(summer?summerStarts[t.id]:[1,6,11]).map((start,i,arr)=>
    t.units.slice(start-1,arr[i+1]?arr[i+1]-1:t.units.length));
  const sectionKeys=new Set();
  const sectionKey=(u,i)=>u.id+'/reader/'+i;
  const press=new Map();
  const themes={id:'themes',guides:BOOK_TOPICS};
  const topicByLesson=new Map();
  const topicValid=(p,i)=>Number.isInteger(i)&&!!p?.guides?.[i];
  const topicMatch=(ref,step,id)=>topicValid(press.get(ref),step)&&press.get(ref).study?.[step][1]===id;
  const topicFields=(ref,step,id)=>topicMatch(ref,step,id)?{bookRef:ref,bookStep:step}:{};
  function build(){
    for(const [key,goals] of Object.entries(BOOK_GOALS)){
      goals.forEach((_,i)=>sectionKeys.add('goals/'+key+'/'+i));
    }
    themes.guides.forEach(([,members],i)=>{
      sectionKeys.add(sectionKey(themes,i));
      for(const k of members)topicByLesson.set(k,i);
    });
    for(const [level,rows] of Object.entries(BOOK_PATTERNS)){
      rows.forEach((_,i)=>sectionKeys.add('patterns/'+level+'/'+(i+1)));
    }
    for(const record of BOOK_PRESS){
      const id='pub'+record.idx,exam=BOOK_TOPIK[record.idx],guides=record.study||exam?.blocks;
      const p={...record,id,exam,guides,url:'https://press.yonsei.ac.kr/info/search_detail.asp?idx='+record.idx};
      press.set(id,p);
      guides?.forEach((_,i)=>sectionKeys.add(sectionKey(p,i)));
    }
    for(const track of BOOK_CATALOG){
      const s=track.id[0],meta=series[s];
      const stage=s==='Y'||s==='C'?s+track.l:track.id;
      const t={...track,s,units:[],stage,goals:BOOK_GOALS[stage]};
      tracks.set(t.id,t);
      const order=meta.order??=[];
      (meta.tracks??=[]).push(t);
      for(const item of track.units){
        const id=t.id+'-'+pad(item.no),task=BOOK_TASKS[id];
        const u={...item,id,s,t,task,words:BOOK_DECKS[id],guides:BOOK_GUIDES[id],soundSample:BOOK_SOUNDS[id],activities:BOOK_ACTIVITIES[id],models:BOOK_MODELS[id],response:BOOK_RESPONSES[id],index:order.length};
        if(u.activities)for(const i of [0,1])sectionKeys.add(sectionKey(u,i));
        u.guides?.forEach((_,i)=>sectionKeys.add(sectionKey(u,i)));
        order.push(u);t.units.push(u);units.set(id,u);
        const [passage,zh,promptKo,a,b,c,explain]=task.r;
        // Stable presentation across devices and reloads for saved partial answers.
        const key=id+'r', answer=(u.index*17+id.charCodeAt(0)+t.l)%3;
        const options=[b,c];options.splice(answer,0,a);
        reading.set(key,{id:key,book:id,band:'daily',level:label(u),title:u.zh,passage,zh,
          choices:[a,b,c],questions:[{promptKo,promptZh:'根据短文选择最合适的一项。',options,answer,explain}]});
        task.g.forEach(([pattern,text,trans,w1,w2,why],i)=>{
          const gid=id+'g'+i,ans=text.match(/\[(.+?)\]/)[1],ko=text.replace(/[\[\]]/g,'');
          grammar.set(gid,{id:gid,book:id,pattern,zh:trans,attach:why,examples:[{ko,hi:ans,zh:trans}],choices:[ans,w1,w2]});
          variants.set(gid,[{gid,sentence:text.replace('['+ans+']','___'),answer:ans,distractors:[w1,w2],zh:trans,why}]);
        });
      }
    }
  }
  build();
  const stamp=n=>Number.isSafeInteger(n)&&n>0?n:0;
  const valid=(u,role)=>!!u?.t&&included(u,role);
  function empty(){return {marks:{},answers:{},drafts:{}}}
  const paces=['quick','full','mark'];
  function merge(...sources){
    const out=empty();
    for(const src of sources){
      if(!src||typeof src!=='object')continue;
      BookReview.merge(out,src);
      if(['lesson','mix'].includes(src.mode?.key)&&stamp(src.mode.at)&&src.mode.at>(out.mode?.at||0)){
        out.mode={key:src.mode.key,at:src.mode.at};
      }
      for(const [key,place] of Object.entries(src.places||{})){
        const [track,role]=key.split('/'),u=units.get(place?.id);
        if(!stamp(place?.at)||!u)continue;
        const topic=topicMatch(key,place.step,u.id);
        if(!topic&&(key!==track+'/'+role||u.t.id!==track||!valid(u,role)))continue;
        if((out.places?.[key]?.at||0)<place.at)(out.places??={})[key]={id:u.id,at:place.at,...(topic?{step:place.step}:{}),
          ...(stamp(place.since)&&place.since<=place.at?{since:place.since}:{})};
      }
      if(paces.includes(src.pace?.mode)&&stamp(src.pace.at)&&src.pace.at>(out.pace?.at||0)){
        out.pace={mode:src.pace.mode,at:src.pace.at};
      }
      const from=src.lastTopic;
      if(stamp(from?.at)&&(!out.lastTopic||out.lastTopic.at<from.at)&&topicValid(press.get(from.ref),from.step)){
        out.lastTopic={ref:from.ref,step:from.step,at:from.at};
      }
      for(const key of ['last','follow']){
        const pos=src[key];
        if(!stamp(pos?.at)||out[key]?.at>=pos.at)continue;
        if(key==='follow'&&pos.id==='')out[key]={id:'',at:pos.at};
        else if(valid(units.get(pos.id),pos.role)){
          out[key]={id:pos.id,role:pos.role,at:pos.at};
          if(key==='follow'){
            Object.assign(out[key],topicFields(pos.bookRef,pos.bookStep,pos.id));
            if(stamp(pos.since)&&pos.since<=pos.at)out[key].since=pos.since;
          }
        }
      }
      for(const [key,n] of Object.entries(src.marks||{})){
        const [uid,role,extra]=key.split('/');
        if(!stamp(Math.abs(n))||!Number.isInteger(n))continue;
        if(!sectionKeys.has(key)&&(extra!==undefined||!valid(units.get(uid),role)))continue;
        if(!out.marks[key]||Math.abs(out.marks[key])<Math.abs(n))out.marks[key]=n;
      }
      for(const [key,row] of Object.entries(src.answers||{})){
        if(!exercise(key)||!stamp(row?.at)||![0,1,2].includes(row.pick))continue;
        if(!out.answers[key]||row.at>out.answers[key].at)out.answers[key]={pick:row.pick,at:row.at};
      }
      for(const [key,row] of Object.entries(src.drafts||{})){
        if(!(units.has(key)||sectionKeys.has(key))||!stamp(row?.at)||typeof row.text!=='string')continue;
        if(!out.drafts[key]||row.at>out.drafts[key].at)out.drafts[key]={text:row.text.slice(0,units.has(key)?1200:300),at:row.at};
      }
    }
    return out;
  }
  const current=()=>state.bookStudy;
  const marked=(u,role)=>current().marks[u.id+'/'+role]>0;
  const sectionRead=(u,i)=>current().marks[sectionKey(u,i)]>0;
  const sectionsDone=u=>u.guides?.filter((_,i)=>sectionRead(u,i)).length||0;
  const tally=(t,role)=>bookUnits(t,role).filter(u=>marked(u,role)).length;
  const answered=id=>current().answers[id];
  const wrong=()=>Object.keys(current().answers).filter(id=>answered(id).pick>0).sort((a,b)=>answered(b).at-answered(a).at);
  const nextStamp=n=>Math.max(Date.now(),(n||0)+1);
  function rememberTopic(p,step){
    const prev=current().lastTopic;
    if(!topicValid(p,step)||prev?.ref===p.id&&prev.step===step)return;
    current().lastTopic={ref:p.id,step,at:nextStamp(prev?.at)};
    saveState();
  }
  function remember(u,role){
    const last=current().last;
    if(last?.id===u.id&&last.role===role)return;
    current().last={id:u.id,role,at:nextStamp(last?.at)};
    saveState();
  }
  function ratePattern(code,status){
    const key='patterns/'+code;
    if(!sectionKeys.has(key)||![1,-1].includes(status))return;
    current().marks[key]=status*nextStamp(Math.abs(current().marks[key]||0));
    saveState();
  }
  function toggle(u,role){
    const key=u.id+'/'+role;
    if(!valid(u,role)&&!sectionKeys.has(key))return;
    current().marks[key]=nextStamp(Math.abs(current().marks[key]||0))*(marked(u,role)?-1:1);
    saveState();
  }
  function draft(u,text,section){
    const key=section===undefined?u.id:sectionKey(u,section);
    if(key!==u.id&&!sectionKeys.has(key))return;
    const d=current().drafts,prev=d[key];
    if((prev?.text||'')===text)return;
    d[key]={text:text.slice(0,key===u.id?1200:300),at:nextStamp(prev?.at)};
    saveState();
  }
  function record(id,pick){
    if(!exercise(id)||![0,1,2].includes(pick))return;
    current().answers[id]={pick,at:nextStamp(answered(id)?.at)};
    saveState();
  }
  // Map the randomized daily option back to the content identity. A retry in
  // the shelf can clear the mistake, without altering the day's first score.
  function recordDaily(item,q){
    const source=exercise(item.id);
    if(source)record(item.id,source.choices.indexOf(q.options[item.answers[0]]));
  }
  function submit(id,pick){
    const item=exercise(id),s=LessonPractice.level(id);
    if(!item||![0,1,2].includes(pick))return;
    const today=Daily.today(),assigned=Daily.lessons(today,s).find(x=>x.id===id);
    if(assigned&&!assigned.graded){
      const q=Daily.questions(s,assigned)[0],answer=q.options.indexOf(item.choices[pick]);
      Daily.answer(s,assigned,0,answer);
      if(!assigned.graded)Daily.grade(s,assigned);
    }else record(id,pick);
  }
  const active=()=>current().follow?.id?current().follow:null;
  const nextUnit=(u,role)=>series[u.s].order.find(x=>x.index>u.index&&included(x,role));
  const activeSince=plan=>plan.bookSince||plan.bookAt;
  function dayFields(plan){
    const u=units.get(plan?.book);
    if(!valid(u,plan?.bookRole)||!stamp(plan?.bookAt))return {};
    return {book:u.id,bookRole:plan.bookRole,bookAt:plan.bookAt,
      ...(stamp(plan.bookSince)&&plan.bookSince<=plan.bookAt?{bookSince:plan.bookSince}:{}),
      ...(['lesson','mix'].includes(plan.bookMode)?{bookMode:plan.bookMode}:{}),...topicFields(plan.bookRef,plan.bookStep,u.id)};
  }
  const pace=()=>current().pace?.mode||'full';
  function setPace(mode){
    if(mode===pace()||!paces.includes(mode))return;
    current().pace={mode,at:nextStamp(current().pace?.at)};
    saveState();
  }
  function covered(before,plan){
    // A series can include the same exercise more than once. Only count
    // completed work in this occurrence, after the user chose this starting point.
    const done=new Set();
    if(!plan?.book)return done;
    for(const [date,d] of Object.entries(state.daily)){
      if((before?date>=before:date>todayStr())||activeSince(d)!==activeSince(plan)||d.book!==plan.book||d.bookStep!==plan.bookStep||d.bookRef!==plan.bookRef)continue;
      for(const s of ['grammar','reading']){
        for(const item of Daily.lessons(d,s))if(item.graded&&ourQuestion(item.id)?.book===d.book)done.add(item.id);
      }
    }
    return done;
  }
  function remaining(u,done){
    return {terms:deck(u).filter(Curriculum.isFresh).length,questions:allIds(u).filter(id=>!done.has(id)).length};
  }
  function assigned(u,s,day,plan){
    const list=ids(u,s);
    if(pace()==='quick')return list;
    const done=covered(day,plan);
    return list.filter(id=>!done.has(id));
  }
  function suggested(key,prev){
    const f=active();
    if(!f)return {};
    if(prev?.bookAt===f.at&&prev.book)return {...dayFields(prev),bookMode:mode()};
    let u=units.get(f.id),role=f.role,step=f.bookStep;
    const p=press.get(f.bookRef);
    const last=Object.keys(state.daily).filter(d=>d<key&&state.daily[d]?.bookAt===f.at).sort().pop();
    const prior=state.daily[last];
    if(prior?.book&&units.has(prior.book)){
      u=units.get(prior.book);
      if(p&&prior.bookRef===p.id)step=prior.bookStep;
      // No jump after missed days or just opening the app. A completed day
      // that predated the change cannot consume a new book lesson.
      const done=covered(key,prior),mode=pace();
      const ready=mode==='quick'?done.size>0:mode==='full'?Object.values(remaining(u,done)).every(n=>n===0):false;
      if(p){
        if(ready||sectionRead(p,step))step++;
        u=units.get(p.study[step]?.[1]);
        if(u)role=roleOf(u);
      }else if(ready||marked(u,f.role))u=nextUnit(u,f.role);
    }
    return u?{book:u.id,bookRole:role,bookAt:f.at,bookMode:mode(),...(f.since&&u.id===f.id?{bookSince:f.since}:{}),...topicFields(p?.id,step,u.id)}:{};
  }
  const mode=()=>current().mode?.key==='mix'?'mix':'lesson';
  function follow(u,role,ref,step,style=mode()){
    const prev=state.daily[todayStr()];
    if(u&&!valid(u,role))return Daily.today();
    if(['lesson','mix'].includes(style)&&mode()!==style){
      current().mode={key:style,at:nextStamp(current().mode?.at)};
    }
    const same=prev?.book===u?.id&&prev?.bookRole===role&&prev?.bookRef===ref&&prev?.bookStep===step;
    if(!u||!same||!active()){
      StudyPlan.remember(prev);
      const at=nextStamp(Math.max(current().follow?.at||0,...Object.values(current().places||{}).map(x=>x.at)));
      // Parallel editions have the same exercises. Switching the skill
      // book preserves this occurrence's completed questions and drafts.
      const preserve=u&&prev?.book===u.id&&!ref&&!prev.bookRef;
      current().follow=u?{id:u.id,role,at,...topicFields(ref,step,u.id)}:{id:'',at};
      const place=u&&current().places?.[ref||StudyPlan.volumeKey(u.t,role)];
      if(preserve)current().follow.since=activeSince(prev);
      else if(place?.id===u?.id&&place?.step===step&&place?.since)current().follow.since=place.since;
    }
    const p=Daily.today();
    saveState();
    document.getElementById('study-deck-select').value='daily_srs';
    buildStudyQueue(false);
    updateHeaderStats();
    return p;
  }
  function wordPriority(plan,limit){
    const u=units.get(plan?.book);
    if(!u||!limit)return [];
    // Today's lesson first. Fill remaining places with previously offered,
    // not-yet-studied cards, never borrowing from a future chapter.
    const seen=new Set(),found=[];
    function take(unit){
      for(const w of deck(unit)){
        if(seen.has(w.id)||!Curriculum.isFresh(w))continue;
        seen.add(w.id);found.push(w);
        if(found.length>=limit)return true;
      }
    }
    if(!take(u)){
      for(const date of Object.keys(state.daily).sort()){
        const d=state.daily[date],past=units.get(d.book);
        if(d.bookAt!==plan.bookAt||!past)continue;
        if(plan.bookRef?d.bookStep>=plan.bookStep:past.index>=u.index)continue;
        if(take(past))break;
      }
    }
    return found;
  }
  return {tracks,units,press,themes,topicByLesson,ratePattern,weeks,topicValid,rememberTopic,series,roles,number,pad,label,bookUnits,atPage,roleOf,included,word,deck,meaning,paired,grammar,reading,variants,ourQuestion,exercise,ids,allIds,
    empty,merge,current,pace,setPace,mode,remaining,assigned,covered,marked,sectionKey,sectionRead,sectionsDone,tally,answered,wrong,remember,toggle,draft,recordDaily,submit,active,nextUnit,dayFields,suggested,follow,wordPriority};
})();
