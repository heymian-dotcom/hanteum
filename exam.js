// One reading passage or listening conversation may have multiple scored questions.
window.Exam = (() => {
  'use strict';
  const store='hanteum_pbt_v1';
  const labels={listening:'听力',reading:'阅读'};
  const $=id=>document.getElementById(id);
  const icon=k=>Academy.icon(k);
  const btn=(action,text,primary=false,disabled=false)=>`<button type="button" class="ac-btn${primary?' solid':''}" data-ex="${action}" ${disabled?'disabled':''}>${text}</button>`;
  let db={practice:{},history:[],active:null};
  try {const saved=JSON.parse(localStorage.getItem(store));if(saved?.practice&&Array.isArray(saved.history))db=saved}catch{}
  function save(){
    try {localStorage.setItem(store,JSON.stringify(db))}catch{showTinyNotice('本机无法保存答题记录，请检查浏览器存储空间。')}
  }
  function paper(kind){
    if(kind==='listening')return listeningBank;
    const first=new Map();
    for(const r of TOPIK_READING_BANK){
      const num=Number(r.questions[0].num);
      if((num<19 && !first.has(num)) || r.id.startsWith('rp'))first.set(num,r);
    }
    return [...first.values()].sort((a,b)=>a.questions[0].num-b.questions[0].num);
  }
  const passed=group=>group.questions.every(q=>db.practice[q.num]===true);
  const missed=group=>group.questions.some(q=>db.practice[q.num]===false);
  const misses=()=>Object.values(db.practice).filter(x=>x===false).length;
  const correct=(result,q)=>result.answers[q.num]===q.answer;
  const score=result=>paper(result.kind).flatMap(g=>g.questions).filter(q=>correct(result,q)).length*2;
  function summary(){
    const last=kind=>db.history.find(r=>r.kind===kind);
    return Object.fromEntries(Object.keys(labels).map(k=>[k,last(k)?score(last(k)):null]));
  }
  let auto=false, countdown;
  let root, mode, run, groups, filter='all', speed=1, timer, playId=0, playing=false, shown=false;
  function stop(){
    auto=false;clearInterval(countdown);playId++;playing=false;KoreanAudio.stop();
  }
  function leave(){
    stop();clearInterval(timer);if(root)root.replaceChildren();root=null;
  }
  function mount(where){
    leave();root=$(where);root.onclick=click;root.onchange=change;
  }
  function scroll(){window.scrollTo(0,0)}
  function listen(target){
    mount('panel-listening');
    filter=target==='mistakes'?'mistakes':'all';
    mode='learn';
    const list=listeningBank.filter(g=>filter==='all'||missed(g));
    groups=list.length?list:listeningBank;
    if(!list.length) filter='all';
    const at=target?groups.findIndex(g=>g.id===target):groups.findIndex(g=>!passed(g));
    const reviewing=typeof target==='object' && target?.review;
    run={kind:'listening',answers:{},at:Math.max(0,at),flags:{},plays:{}};
    if(reviewing){
      run.at=Math.max(0,groups.findIndex(g=>g.id===target.review));
      run.answers=target.answers||{};
      shown=true;draw();
    }else practice();
  }
  function practice(){
    shown=false;
    run.answers={};
    draw();
  }
  function filters(){
    const levels=[['all','全部题目'],['mistakes','听力错题 · '+misses()],...[3,4,5,6].map(n=>[n,'难度 · '+n+' 级'])];
    return `<div class="ac-spread"><h2>听力精练 <small>듣기</small></h2>${btn('intro:listening','60 分钟模考 '+icon('arrow'))}</div>
      <div class="ac-flex"><select class="ac-btn" aria-label="听力范围" id="ex-filter">${levels.map(([v,l])=>`<option value="${v}" ${String(v)===filter?'selected':''} ${v==='mistakes'&&!misses()&&filter!=='mistakes'?'disabled':''}>${l}</option>`).join('')}</select>
        <select class="ac-btn" id="ex-group" aria-label="选择听力题">${groups.map((g,i)=>`<option value="${i}" ${i===run.at?'selected':''}>${range(g)} · ${g.type} ${passed(g)?'✓':missed(g)?'×':''}</option>`).join('')}</select>
        <span class="ac-muted">已答对 ${Object.values(db.practice).filter(Boolean).length} / 50 题</span></div>`;
  }
  function open(target){
    mount('panel-exam');
    mode='lobby';
    if(db.active&&Date.now()>=db.active.end){run=db.active;finish(true);return}
    if(Number.isInteger(target?.historyIndex) && db.history[target.historyIndex]){
      run=db.history[target.historyIndex];groups=paper(run.kind);
      mode='review';draw();return;
    }
    const ws=Writing.summary();
    const active=db.active;
    const instructions='内置原创模拟题与精练共用题库。限时结束自动交卷，切换页面或刷新不会暂停。建议首次闭卷完成，再用未做过的历届卷检验水平。';
    const lead=`<div class="ac-spread"><h2>模考中心 <small>TOPIK II · PBT</small></h2>${btn('papers','历届真题 '+icon('next'))}</div>`;
    root.innerHTML=lead+
      (active?`<div class="ac-sheet ex-box ac-spread"><b>${labels[active.kind]}模考中 · ${Object.keys(active.answers).length}/50　<span id="ex-time"></span></b>${btn('resume','继续答题',true)}</div>`:'')+
      `<article class="ac-sheet ex-box"><h3>三科共 180 分钟 · 满分 300</h3>
        <p>3 级 120–149　 4 级 150–189　 5 级 190–229　 <b>6 级 230–300</b>　
        <a class="ac-link" href="https://www.niied.go.kr/web/niied/contents/niied_topik" target="_blank" rel="noopener noreferrer">NIIED 标准 ↗</a></p>
        <p>${instructions}</p>
        <div class="ex-subjects">${[['listening','听力 · 60 分钟','50 题，每题 2 分。可连续播放，1–20 限听一次，21–50 限听两次。'],['writing','写作 · 50 分钟','51–52 补句，53 图表说明，54 议论文。按分项标准自评。'],['reading','阅读 · 70 分钟','50 题，每题 2 分。先做短题，给后段的长文推断和插句留足时间。']].map(([key,title,desc])=>`<div class="ex-card"><h3>${title}</h3><p>${desc}</p>${btn(key==='writing'?'writing':'start:'+key, key==='writing'?(ws.activeExam?'继续写作':'进入写作页'):active?.kind===key?'继续答题':'开始模考',key===target,!!active&&key!=='writing'&&active.kind!==key)}</div>`).join('')}</div>
        <p class="ac-muted">分科独立计时。听力、写作、阅读各 100 分。模拟卷与听力练习仅保存在当前浏览器。</p>
        <div class="ac-flex">${btn('download','离线保存听力音频')}<span id="ex-download" class="ac-muted" role="status"></span></div>
      </article>
      ${db.history.length?`<article class="ac-sheet ex-box"><h3>最近 20 次听读模考</h3>${db.history.map((r,i)=>`<button class="ac-subject" data-ex="review:${i}">${labels[r.kind]}<span>${new Date(r.atTime).toLocaleString('zh-CN')}${r.timeout?' · 到时交卷':''}</span><b>${score(r)}/100</b>${icon('next')}</button>`).join('')}</article>`:''}
      ${PastPapers.render()}`;
    PastPapers.attach();
    if(target==='papers') $('past').scrollIntoView({block:'start'});
    if(active){run=active;clock()}
  }
  function clock(){
    clearInterval(timer);
    const tick=()=>{
      const t=Math.ceil((run.end-Date.now())/1000);
      if(t<=0){finish(true);return}
      const time=$('ex-time');
      if(time)time.textContent=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
    };
    timer=setInterval(tick,500);tick();
  }
  function start(kind){
    if(!db.active){
      db.active={kind,at:0,answers:{},flags:{},plays:{},end:Date.now()+(kind==='reading'?70:60)*60000};
      save();
    }
    mode='mock';run=db.active;groups=paper(run.kind);
    draw();scroll();clock();
  }
  function finish(timeout){
    if(!db.active)return;
    clearInterval(timer);stop();
    run=db.active;groups=paper(run.kind);
    run.timeout=timeout;run.atTime=Math.min(Date.now(),run.end);
    for(const g of groups){
      const answered=g.questions.filter(q=>run.answers[q.num]!=null);
      if(run.kind==='listening')for(const q of answered)db.practice[q.num]=correct(run,q);
      else if(answered.length){
        const ok=g.questions.every(q=>correct(run,q));
        recordReadingResult(g.id,ok);
      }
    }
    db.history.unshift(run);db.history.length=Math.min(20,db.history.length);
    db.active=null;save();report(0);
  }
  function report(index){
    clearInterval(timer);stop();mode='report';run=db.history[index];groups=paper(run.kind);
    const wrong=groups.findIndex(g=>g.questions.some(q=>!correct(run,q)));
    const rows=new Map();
    for(const g of groups){
      const type=run.kind==='listening'?g.type:TOPIK_BAND_META[g.band].short;
      if(!rows.has(type))rows.set(type,[]);
      rows.get(type).push(...g.questions);
    }
    root.innerHTML=`<div class="ac-spread"><h2>${labels[run.kind]}分析 · ${score(run)} / 100</h2>${btn('lobby','模考中心')}</div>
      <div class="ac-sheet ex-box"><p>${run.timeout?'到时交卷':'已交卷'} · 答对 ${score(run)/2} 题 · 漏答 ${50-Object.keys(run.answers).length} 题。点题号查看原文与解析。</p>
      ${grid()}<div class="ac-flex">${btn('goto:'+Math.max(0,wrong),wrong<0?'查看解析':'从首道错题复盘',true)}${wrong<0?'':AiUI.debrief(labels[run.kind]+'模考',missedQuestions)}</div></div>
      <article class="ac-sheet ex-box"><h3>按题型复盘</h3>${[...rows].sort((a,b)=>ratio(a[1])-ratio(b[1])).map(([type,qs])=>{
        const q=qs.find(q=>!correct(run,q))||qs[0];
        return `<button class="ac-subject" data-ex="goto:${groups.findIndex(g=>g.questions.includes(q))}">${type}<span>${qs.map(q=>q.num).join(' · ')}</span><b>${qs.filter(q=>correct(run,q)).length} / ${qs.length}</b>${icon('next')}</button>`;
      }).join('')}</article>`;
    scroll();
    function ratio(qs){return qs.filter(q=>correct(run,q)).length/qs.length}
  }
  const range=g=>g.questions.map(q=>q.num).join('–');
  // What the AI teacher is told about a question, or about the missed ones of a paper.
  function material(g,q){
    return AiContext.question({type:run.kind==='listening'?'listening question, the passage is what was heard':'reading question',
      passage:run.kind==='listening'?g.lines.map(([sex,t])=>(sex==='m'?'남: ':'여: ')+t).join('\n'):AiContext.passage(g),
      prompt:q.promptKo||q.prompt,options:q.options,chosen:run.answers[q.num],key:q.answer,explanation:q.explain,translation:g.zh});
  }
  function missedQuestions(){
    const missed=groups.flatMap(g=>g.questions.filter(q=>!correct(run,q)).map(q=>({number:q.num,kind:run.kind==='listening'?g.type:TOPIK_BAND_META[g.band].short,
      asked:q.promptKo||q.prompt,chose:q.options[run.answers[q.num]]||'nothing',key:q.options[q.answer],why:q.explain})));
    return {paper:'TOPIK II '+run.kind,score:score(run)+' of 100',time_ran_out:!!run.timeout,unanswered:50-Object.keys(run.answers).length,missed};
  }
  /** Results for the diagnosis of the AI teacher. */
  function record(){
    const kinds=new Map();
    for(const g of listeningBank)for(const q of g.questions){
      if(db.practice[q.num]==null)continue;
      const k=kinds.get(g.type)||{type:g.type,right:0,wrong:0};
      k[db.practice[q.num]?'right':'wrong']++;kinds.set(g.type,k);
    }
    return {listening_by_type:[...kinds.values()],papers:db.history.slice(0,6).map(r=>({kind:r.kind,date:new Date(r.atTime).toLocaleDateString('sv-SE'),score:score(r)+' of 100',time_ran_out:!!r.timeout}))};
  }
  function grid(){
    return `<div class="ex-grid">${groups.map((g,i)=>g.questions.map(q=>{
      const active=mode==='mock',answered=run.answers[q.num]!=null;
      const state=active?(answered?'chosen':''):(correct(run,q)?'right':'wrong');
      return `<button class="${state}" data-ex="goto:${i}" title="${active?(answered?'已答':'未答'):(correct(run,q)?'正确':'错漏')}">${q.num}${active?(run.flags[q.num]?'⚑':''):correct(run,q)?'✓':'×'}</button>`;
    }).join('')).join('')}</div>`;
  }
  function player(g){
    const timed=mode==='mock',limit=g.questions[0].num<=20?1:2, left=limit-(run.plays[g.id]||0);
    return `<div class="ac-flex ex-player">
      ${!auto?btn('play',playing?'■ 停止播放':'▶ 播放听力',true,timed&&!playing&&left<=0):''}
      ${timed?btn('sequence',auto?'结束连播':'连续模考播放',false,!auto&&(playing||left<=0)):''}
      ${timed?`<span>本段可听 ${left} 次</span>`:`<select class="ac-btn" aria-label="听力语速" id="ex-rate">${[.72,.88,1].map(v=>`<option value="${v}" ${speed===v?'selected':''}>${v}× ${v===1?'原速':'慢速'}</option>`).join('')}</select>`}
      <span id="ex-line" class="ac-muted" role="status"></span></div>`;
  }
  // Practice pacing, independent from the hard 60-minute deadline. Manual
  // navigation, tab switches and submission cancel pending playback.
  function waitForNext(g){
    const repeat=run.plays[g.id]<(g.questions[0].num<=20?1:2);
    if(!repeat&&run.at===groups.length-1){
      auto=false;root.querySelector('.ex-player').outerHTML=player(g);
      $('ex-line').textContent='播放结束，请检查后交卷。';return;
    }
    const until=Date.now()+(repeat?3000:g.questions.length===1?18000:35000);
    const update=()=>{
      const n=Math.ceil((until-Date.now())/1000);
      if(n>0){
        $('ex-line').textContent=n+' 秒后'+(repeat?'播放第二遍':'进入下一组');return;
      }
      clearInterval(countdown);
      if(Date.now()>=run.end){finish(true);return}
      if(!repeat){
        run.at++;save();draw();scroll();clock();
        const next=groups[run.at];
        if((run.plays[next.id]||0)>=(next.questions[0].num<=20?1:2)){waitForNext(next);return}
      }
      play();
    };
    countdown=setInterval(update,500);update();
  }
  async function play(line){
    if(playing){stop();draw();if(mode==='mock')clock();return}
    const g=groups[run.at],timed=mode==='mock';
    if(timed&&(run.plays[g.id]||0)>=(g.questions[0].num<=20?1:2))return;
    playing=true;
    const seq=++playId;
    const b=root.querySelector('[data-ex=play]');
    if(b)b.textContent='■ 停止播放';
    if(timed&&!auto) root.querySelector('[data-ex=sequence]').disabled=true;
    if(timed){run.plays[g.id]=(run.plays[g.id]||0)+1;save()}
    const ok=await KoreanAudio.play(line==null?g.lines:[g.lines[line]],{rate:timed?1:speed,natural:timed?'kept':true,onLine:i=>{
      if($('ex-line'))$('ex-line').textContent='正在播放 · '+((line??i)+1)+' / '+g.lines.length;
    }});
    if(seq!==playId)return;
    playing=false;
    if(timed&&!ok){auto=false;run.plays[g.id]--;save()}
    const el=root.querySelector('.ex-player');
    if(el)el.outerHTML=player(g);
    if($('ex-line'))$('ex-line').textContent=ok?'播放完毕':'播放中断，请重试';
    if(auto)waitForNext(g);
  }
  function transcript(g){
    return `<div class="ex-notes"><h3>听力原文 · 点句跟读</h3>${g.lines.map(([sex,t],i)=>`<div class="sp-listen-line"><button lang="ko" data-ex="line:${i}"><b>▶ ${sex==='m'?'남':'여'}</b>${esc(t)}</button>${t.length<=70?Speaking.link(t,'','',sex,g.id):''}</div>`).join('')}<p>${esc(g.zh)}</p></div>`;
  }
  function draw(){
    const g=groups[run.at],timed=mode==='mock',learn=mode==='learn',reveal=mode==='review'||learn&&shown;
    const audio=run.kind==='listening',max=groups.length-1;
    const completed=g.questions.every(q=>run.answers[q.num]!=null);
    root.innerHTML=(learn?filters():timed?`
      <div class="ac-spread ex-bar"><b>${labels[run.kind]} · 已答 ${Object.keys(run.answers).length}/50</b><strong id="ex-time"></strong>
        ${btn('submit','交卷',true)}</div>
      <details class="ac-sheet ex-box"><summary>答题卡 · ⚑ 已标记</summary>${grid()}</details>`:
      `<div class="ac-spread"><h2>${labels[run.kind]}解析</h2>${btn('report','返回分析')}</div>`)+`
      <article class="ac-sheet ex-box"><h3 lang="ko">${audio?'듣기 · '+range(g):esc(g.rubricKo||TOPIK_BAND_META[g.band].rubricKo)}</h3>
      ${audio?player(g):'<div lang="ko">'+renderTopikVisual(g)+'</div>'}
      ${g.questions.map(q=>`
        <div class="ex-question"><div class="ac-spread"><b lang="ko">${q.num}. ${esc(q.promptKo||q.prompt)}</b>
        ${timed?btn('flag:'+q.num,run.flags[q.num]?'⚑ 已标记':'标记'):''}</div>
        <div class="ex-options ${q.images?'pics':''}">${q.options.map((t,i)=>{
          const selected=run.answers[q.num]===i;
          const style=reveal?(q.answer===i?'right':selected?'wrong':''):selected?'chosen':'';
          return `<button lang="ko" aria-pressed="${selected}" class="${style}" data-ex="choose:${q.num}:${i}" ${reveal?'disabled':''}>
            <b>${CIRCLED_NUMS[i]}</b>${q.images?'<span aria-label="'+esc(t)+'" role="img">'+q.images[i]+'</span>':esc(t)}</button>`;
        }).join('')}</div>
        ${reveal?`<div class="ex-notes"><b>${correct(run,q)?'回答正确':'你的答案 '+(CIRCLED_NUMS[run.answers[q.num]]||'未作答')} · 正解 ${CIRCLED_NUMS[q.answer]}</b><p>${esc(q.explain)}</p>
          ${AiUI.why(labels[run.kind]+' · 第 '+q.num+' 题',()=>material(g,q),correct(run,q))}</div>`:''}</div>`).join('')}
        ${learn&&!shown?btn('grade','核对答案',true,!completed):''}
        ${reveal?(audio?transcript(g):`<div class="ex-notes">${esc(g.zh)}</div>${btn('read','进入逐篇精读')}`):''}
      </article>
      <div class="ac-spread">${btn('goto:'+(run.at-1),'上一组',false,run.at===0)}
        ${learn&&shown?btn('retry','重新听答'):''}
        ${run.at<max?btn('goto:'+(run.at+1),'下一组 →',true):timed?btn('submit','检查并交卷',true):learn?btn('goto:0','回到第一组'):btn('report','返回分析')}</div>`;
  }
  function change(e){
    const v=e.target.value;
    if(e.target.id==='ex-filter'){
      stop();filter=v;
      groups=listeningBank.filter(g=>v==='all'||(v==='mistakes'?missed(g):g.level===+v));
      run.at=0;practice();
    }else if(e.target.id==='ex-group'){stop();run.at=+v;practice()}
    else if(e.target.id==='ex-rate'){stop();speed=+v;draw()}
  }
  function click(e){
    const b=e.target.closest('[data-ex]');
    if(!b)return;
    const [cmd,a,x]=b.dataset.ex.split(':');
    if(mode==='mock'&&Date.now()>=run.end){finish(true);return}
    switch(cmd){
      case 'intro':switchTab('exam',a);break;
      case 'papers':$('past').scrollIntoView({block:'start'});break;
      case 'writing':switchTab('writing');break;
      case 'download':download(b);break;
      case 'lobby':open();scroll();break;
      case 'start':start(a);break;
      case 'resume':start(run.kind);break;
      case 'review':report(+a);break;
      case 'report':report(db.history.indexOf(run));break;
      case 'choose':
        run.answers[a]=+x;
        if(mode==='mock')save();
        b.parentElement.querySelectorAll('button').forEach(el=>{
          el.classList.toggle('chosen',el===b);el.setAttribute('aria-pressed',String(el===b));
        });
        if(mode==='learn'){
          root.querySelector('[data-ex=grade]').disabled=groups[run.at].questions.some(q=>run.answers[q.num]==null);
        }else{
          root.querySelector('.ex-bar b').textContent=labels[run.kind]+' · 已答 '+Object.keys(run.answers).length+'/50';
          root.querySelector('.ex-grid').outerHTML=grid();
        }
        break;
      case 'grade':
        stop();
        for(const q of groups[run.at].questions)db.practice[q.num]=correct(run,q);
        save();shown=true;draw();break;
      case 'retry':stop();practice();break;
      case 'flag':
        run.flags[a]=!run.flags[a];save();b.textContent=run.flags[a]?'⚑ 已标记':'标记';
        root.querySelector('.ex-grid').outerHTML=grid();break;
      case 'goto':
        stop();
        if(mode==='report')mode='review';
        run.at=+a;
        if(mode==='mock'){save();draw();clock()}
        else if(mode==='learn')practice();else draw();
        scroll();break;
      case 'sequence':
        if(auto){stop();draw();clock()}
        else{auto=true;draw();clock();play()}
        break;
      case 'play':play();break;
      case 'line':if(playing)stop();play(+a);break;
      case 'read':jumpToReading(groups[run.at].id);break;
      case 'submit':{
        const count=50-Object.keys(run.answers).length;
        const flagged=Object.values(run.flags).filter(Boolean).length;
        if(confirm('还剩 '+count+' 题未答，'+flagged+' 题已标记。确认交卷并查看解析？'))finish(false);
        break;
      }
    }
  }
  function download(b){
    return AudioPacks.download(b,$("ex-download"),AudioPacks.files("listening"));
  }
  const active=()=>db.active ? labels[db.active.kind] + (db.active.end<=Date.now()?'已到时':'进行中') : '';
  function returnPoint(){
    if(mode==='review')return {historyIndex:db.history.indexOf(run)};
    return mode==='learn'?{review:groups[run.at].id,answers:{...run.answers}}:null;
  }
  // Timed sessions stay on the phone where the clock started.
  function portable(data){
    const answers=(src,ok)=>Object.fromEntries(Array.from({length:50},(_,i)=>i+1)
      .filter(n=>ok(src?.[n])).map(n=>[n,src[n]]));
    const practice=answers(data?.practice,v=>typeof v==='boolean');
    const history=(Array.isArray(data?.history)?data.history:[]).slice(0,20)
      .filter(x=>['listening','reading'].includes(x?.kind)&&Number.isSafeInteger(x.atTime))
      .map(x=>({kind:x.kind,at:0,atTime:x.atTime,end:x.atTime,timeout:x.timeout===true,plays:{},
        answers:answers(x.answers,v=>Number.isInteger(v)&&v>=0&&v<4),
        flags:answers(x.flags,v=>v===true)}));
    return {practice,history};
  }
  const transfer={
    pack:()=>portable(db),
    plan(other,stage,recent){
      const x=portable(other);
      if(!x.history.length&&!Object.keys(x.practice).length)return;
      const history=recent(db.history,x.history,20,r=>r.kind+'-'+r.atTime,r=>r.atTime);
      const merged={...db,practice:{...x.practice,...db.practice},history};
      stage(store,merged,()=>{db=merged;});
    }
  };
  return {returnPoint,active,open,listen,leave,summary,record,paper,passed,misses,download,transfer};
})();
