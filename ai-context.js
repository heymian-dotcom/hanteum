// What the AI is told about the study material and the learner's record. Only study
// content and results go out: no custom notes, no sync settings, nothing of the account.
window.AiContext=(()=>{
  'use strict';
  const clip=(s,n)=>String(s??'').slice(0,n);
  const date=at=>at?new Date(at).toLocaleDateString('sv-SE'):'';
  const LEVELS={1:'TOPIK level 1, a beginner',2:'TOPIK level 2, an upper beginner',3:'TOPIK level 3, a lower intermediate learner',4:'TOPIK level 4, an upper intermediate learner',5:'TOPIK level 5, an advanced learner',6:'TOPIK level 6, a very advanced learner'};
  /** The level chosen for AI practice, or the one that belongs to today's plan. */
  function level(chosen){
    const n=+chosen||Curriculum.gradeOf(Daily.today().stage);
    return {n:LEVELS[n]?n:3,text:LEVELS[n]||LEVELS[3]};
  }

  // ---------- Single things ----------
  function grammar(id){
    const g=Daily.grammar(id);
    return g?{id,pattern:g.pattern,meaning:g.zh,how_it_attaches:clip(g.attach,400),compare:clip(g.compare,400),
      examples:(g.examples||[]).slice(0,3).map(e=>({ko:e.ko,meaning:e.zh}))}:null;
  }
  const wordOf=id=>Curriculum.byId.get(id)||state.customWords.find(w=>w.id===id);
  function word(id){
    const w=wordOf(id);
    if(!w)return null;
    const p=getProg(id),twins=(Curriculum.bySpell.get(Curriculum.spelling(w.ko))||[]).filter(x=>x.id!==id).slice(0,4);
    return {word:w.ko,part_of_speech:Curriculum.posLabel(w),meaning:w.zh,japanese:w.ja==='—'?'':w.ja,hanja:w.hanja||'',pronunciation:w.pron||'',
      definition:Curriculum.definition(w),example:w.exKo?{ko:w.exKo,meaning:w.exZh}:null,
      same_spelling:twins.map(x=>({word:x.ko,meaning:x.zh})),learner:{status:p.status,reviews_in_a_row:p.reps||0,hard:hard(p)}};
  }
  /** The text of a reading item as it stands in the paper, with posters and charts as data. */
  const passage=item=>item.passage+(item.visual?'\n'+JSON.stringify(item.visual):'');
  /** A question with the learner's answer. Texts may be long, so they are cut. */
  function question({type,passage='',prompt,options=[],chosen,key,explanation='',translation='',point}){
    return {type,...(point&&{point:grammar(point)}),...(passage&&{passage:clip(passage,4000)}),question:prompt,...(/___|\[\[/.test(passage+prompt)&&{marks:'___ is the gap, [[ ]] marks the underlined part'}),
      options:options.map((o,i)=>`${i+1}. ${o}`),learner_chose:Number.isInteger(chosen)?`${chosen+1}. ${options[chosen]}`:chosen||'nothing',
      key:Number.isInteger(key)?`${key+1}. ${options[key]}`:key,explanation_in_the_app:clip(explanation,1500),translation:clip(translation,2000)};
  }

  // ---------- Where the learner stands ----------
  // Every failure lowers the ease of a card, every success raises it a little.
  const hard=p=>p.status!=='new'&&(p.ease||2.5)<=2.2;
  const hardWords=n=>Object.entries(state.progress).filter(([id,p])=>hard(p)&&wordOf(id)).sort((a,b)=>(a[1].ease-b[1].ease)||(b[1].updatedAt||0)-(a[1].updatedAt||0)).slice(0,n).map(([id])=>id);
  /** Words that slipped away today first, then those that never stay, then today's new ones. */
  const today=p=>p.updatedAt&&date(p.updatedAt)===todayStr();
  const forgotToday=()=>Object.entries(state.progress).filter(([id,p])=>today(p)&&(p.status==='learning'&&!(p.interval>0)||hard(p))&&wordOf(id)).sort((a,b)=>b[1].updatedAt-a[1].updatedAt).map(([id])=>id);
  function storyWords(n=8,skip=0){
    const fresh=Object.entries(state.progress).filter(([id,p])=>p.status!=='new'&&wordOf(id)).sort((a,b)=>(b[1].updatedAt||0)-(a[1].updatedAt||0)).slice(0,60).map(([id])=>id);
    const all=[...new Set([...forgotToday(),...hardWords(24),...fresh])],from=all.length>n?skip*n%all.length:0;
    return [...all.slice(from),...all.slice(0,from)].slice(0,n);
  }
  const story=(form,ids,chosen)=>({form,level:level(chosen).text,words:ids.map(id=>{const w=wordOf(id);return {id,word:w.ko,part_of_speech:Curriculum.posLabel(w),meaning:w.zh};}),
    grammar:todayGrammar().slice(0,2).map(id=>{const g=Daily.grammar(id);return {pattern:g.pattern,meaning:g.zh};})});
  function weakGrammar(n){
    const seen=new Map();
    for(const [id,m] of Object.entries(state.grammarMistakes||{}))seen.set(id,{id,count:m.count||1,at:m.lastWrong||0});
    // Gaps from the textbooks are linked with a pattern of the same handbook where there is one.
    for(const id of Books.wrong())if(!seen.has(id)&&Books.grammar.has(id))seen.set(id,{id,count:1,at:Books.answered(id).at||0});
    return [...seen.values()].filter(m=>Daily.grammar(m.id)).sort((a,b)=>b.count-a.count||b.at-a.at).slice(0,n);
  }
  const todayGrammar=()=>Daily.today().grammar.map(t=>t.id).filter(id=>Daily.grammar(id));
  function lesson(){
    const plan=Daily.today(),u=Books.units.get(plan.book);
    return u?{textbook:StudyPlan.dayLabel(plan),title_ko:u.ko,title:u.zh}:{plan:PlanUI.examTitle(STAGE_ORDER.indexOf(plan.stage))};
  }
  function course(chosen){
    return {level:level(chosen).text,now_studying:lesson(),grammar_today:todayGrammar().map(id=>Daily.grammar(id).pattern),
      often_wrong:weakGrammar(8).map(m=>Daily.grammar(m.id).pattern),hard_words:hardWords(12).map(id=>wordOf(id).ko)};
  }

  // ---------- Practice ----------
  /** Points for fresh questions and drills. Words carry a prefix so that ids cannot clash. */
  function points(n=12){
    const out=[],add=(id,label,why)=>{if(out.length<n&&!out.some(x=>x.id===id))out.push({id,label,why});};
    for(const m of weakGrammar(6))add(m.id,Daily.grammar(m.id).pattern,`答错 ${m.count} 次`);
    for(const id of todayGrammar())add(id,Daily.grammar(id).pattern,'今天的语法');
    for(const id of hardWords(4))add('w:'+id,wordOf(id).ko+' · '+wordOf(id).zh,'常忘的词');
    for(const id of recentGrammar(8))add(id,Daily.grammar(id).pattern,'最近学过');
    return out;
  }
  function recentGrammar(n){
    const ids=new Set();
    for(const day of Object.keys(state.daily).sort().reverse())for(const t of state.daily[day].grammar||[])if(t.graded&&Daily.grammar(t.id)&&ids.size<n)ids.add(t.id);
    return [...ids];
  }
  const target=id=>id.startsWith('w:')?{id,...word(id.slice(2))}:grammar(id);
  const targets=(ids,chosen)=>({level:level(chosen).text,targets:ids.map(target).filter(Boolean)});
  const drill=chosen=>({level:level(chosen).text,...targets(points(6).map(p=>p.id),chosen)});

  // Role plays. `role` is told only to the AI, the learner sees the title and the goal.
  const SCENES=[
    ['cafe','咖啡店点单','点两杯饮料，改甜度，问有没有座位，再打包一份蛋糕。','A café clerk who uses polite formal service language. One of the drinks is sold out.',1],
    ['way','问路和搭车','问怎样去景福宫，坐几号线，在哪里换车。','A friendly passer-by, polite -요 style. One subway exit is closed today.',1],
    ['shop','退换衣服','昨天买的外套尺码不对，想换大一码，没有的话就退款。','A shop assistant with formal service language. The larger size exists only in another colour, and a receipt is needed.',2],
    ['clinic','看医生','说清楚哪里不舒服、从什么时候开始，问药怎样吃。','A doctor in a small clinic, polite and quick, who asks about symptoms, fever and allergies.',2],
    ['friend','和朋友约周末','用半语约韩国朋友看电影，时间对不上，要另外商量。','A close Korean friend of the same age who speaks only 반말 and expects 반말 back. Saturday does not work.',2],
    ['room','租房子','问保证金、月租、管理费和入住日期，试着谈价钱。','A real estate agent, polite. The flat is noisy at night, which you admit only when asked.',3],
    ['office','向上司请假','向组长请两天假，说明原因，交代手上的工作由谁接。','The learner\'s team leader at a Korean company, kind but busy, who expects 존댓말 with -습니다 or -요 and wonders about a deadline.',3],
    ['complain','快递出问题','打客服电话，说明包裹弄丢了，要求处理方法和期限。','A customer service agent with very formal language who first offers only an apology and needs the tracking number.',4],
    ['interview','求职面试','自我介绍，说明应聘原因和优缺点，回答追问。','An interviewer at a Korean company, formal -습니다 style, who asks one critical question about each answer.',4],
    ['meeting','会议上反对方案','说明为什么不同意提前推出产品，再提出替代方案。','A colleague who proposes an early launch in a formal meeting and defends it with sales figures.',5],
  ].map(([id,title,goal,role,from])=>({id,title,goal,role,from}));
  const TOPICS=['재택근무의 장점과 단점','외국어를 배우는 가장 좋은 방법','일회용품 사용을 줄이는 방법','스마트폰이 인간관계에 미치는 영향','혼자 사는 사람이 늘어나는 이유','대학 교육이 꼭 필요한가','인공 지능이 일자리에 미치는 영향','전통문화를 지켜야 하는 이유'];
  function voice(mode,{scene,topic,level:chosen}={}){
    if(mode==='drill')return drill(chosen);
    if(mode==='opinion')return {topic:TOPICS.includes(topic)?topic:TOPICS[0]};
    const s=SCENES.find(x=>x.id===scene)||SCENES[0];
    return mode==='scene'?{you_are:s.role,goal_of_the_learner:s.goal}:null;
  }

  // ---------- The record for the diagnosis ----------
  function record(minutes,chosen){
    const plan=Daily.today(),days=Array.from({length:14},(_,i)=>Daily.previous(todayStr(),13-i)),now=Date.now();
    const seen=Object.values(state.progress).filter(p=>p.status!=='new'),bands=new Map();
    for(const r of READING_LIBRARY){
      const wrong=state.readingMistakes[r.id],done=state.readingDone[r.id];
      if(!wrong&&!done)continue;
      const b=bands.get(r.band)||{type:TOPIK_BAND_META[r.band].short,read:0,still_wrong:0};
      b.read++;if(wrong)b.still_wrong++;
      bands.set(r.band,b);
    }
    return {today:todayStr(),minutes_per_day:minutes,level:level(chosen).text,now_studying:lesson(),
      last_14_days:days.map(d=>{const p=Daily.progress(state.daily[d]);return {date:d,words:p.study,grammar:p.grammar,reading:p.reading};}).filter(d=>d.words||d.grammar||d.reading),
      words:{seen:seen.length,known:seen.filter(p=>p.status==='known').length,due_now:seen.filter(p=>isWordDue(p,now)).length,new_per_day:state.settings.dailyNew,
        forgotten_again_and_again:hardWords(25).map(id=>({word:wordOf(id).ko,meaning:wordOf(id).zh}))},
      grammar_wrong:weakGrammar(20).map(m=>({id:m.id,pattern:Daily.grammar(m.id).pattern,times:m.count,last:date(m.at)})),
      grammar_today:todayGrammar().map(id=>({id,pattern:Daily.grammar(id).pattern})),
      reading_by_type:[...bands.values()],...Exam.record(),writing:Writing.record(),daily_goal_words:plan.goal};
  }
  const empty=r=>!r.words.seen&&!r.grammar_wrong.length&&!r.reading_by_type.length&&!r.papers.length&&!r.writing.length;

  // ---------- Words found in a text ----------
  /** The card of the library for a word, chosen by part of speech when several are spelt alike. */
  function card({base,pos}){
    const key=Curriculum.spelling(base),all=[...(Curriculum.bySpell.get(key)||[]),...state.customWords.filter(w=>Curriculum.spelling(w.ko)===key)];
    return all.find(w=>w.pos===pos)||all[0]||null;
  }
  /** Stars the card of a word, or adds a card of one's own when the library has none. Returns its id. */
  function save(w,example){
    const old=card(w);
    if(old){if(!getProg(old.id).starred)toggleStar(old.id);return old.id;}
    const pos=['noun','verb','adj','adv'].includes(w.pos)?w.pos:'noun',id='custom_'+Date.now()+'_'+Math.random().toString(36).slice(2,6);
    state.customWords.unshift({id,ko:w.base,pron:'',pos,origin:w.hanja?'hanja':'native',hanja:w.hanja||null,stage:0,
      rule:pos==='noun'||pos==='adv'?pos:detectRule(w.base,pos),trapRegular:false,zh:w.zh,ja:'—',en:'—',bridge:clip(w.note,300),
      exKo:example?.ko||'',exHighlight:'',exZh:example?.meaning||'',exJa:'',collocations:[],isCustom:true,addedAt:Date.now()});
    state.progress[id]={...getProg(id),starred:true,updatedAt:Date.now()};
    saveState();updateHeaderStats();
    return id;
  }
  return {LEVELS,SCENES,TOPICS,forgotToday,storyWords,story,level,grammar,word,wordOf,passage,question,course,lesson,points,target,targets,todayGrammar,weakGrammar,hardWords,voice,record,empty,card,save,date};
})();
