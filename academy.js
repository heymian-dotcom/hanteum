// Learning paths connect the existing SRS, grammar and reading IDs with PBT practice.
window.Academy = (() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const paths = [
    ['延世 1 册','日常生活与基础表达','用助词分清地点和方向，用过去式写一句昨天做过的事。',[49,50,51,52,53,54,55,56,57,58,59,60,61,62],1,3,5,8,51,'写一句礼貌的请求，注意句尾。'],
    ['世宗 2A','约定时间与出行计划','听清约定变更，区分计划、条件和禁止。',[63,64,65,66,67,68,69,70],4,8,9,10,51,'用 -(으)려고 합니다 交代写信目的。'],
    ['世宗 2B','校园、职场与礼仪','核对通知里的日期和例外条件，分辨请求与许可。',[71,72,73,74,75,76,77,78],9,12,11,12,51,'看清收信人身份，保持敬语一致。'],
    ['延世 2 册','动作、状态与因果','比较意外原因和事前担忧，复述发生的先后顺序。',[1,2,3,4,5,6,7,8,9,10,11,12],13,16,1,2,52,'判断空格承接的是原因还是结果。'],
    ['KCC 3B','转述与观点辨析','辨认发话者和听话者，保留引语中的语气。',[13,14,15,16,17,18,19,20,21,22,23],17,20,3,4,52,'先补全谓语，再检查前后逻辑。'],
    ['TOPIK 3 级','信息衔接与段落排序','找出指代和时间线，用一句话概括段意。',[35,36,37,38,39,40,41],21,24,13,18,53,'练习从图表提取年份、单位和变化量。'],
    ['TOPIK 4 级','社会现象与比较分析','区分让步和对立，用比较句报告变化趋势。',[24,25,26,27,28,29,30,31,32,33,34],25,30,19,24,53,'比较两组数据，写清变化的幅度。'],
    ['延世 3 册','新闻语体与态度推断','还原新闻标题中省略的成分，判断说话者的立场。',[42,43,44,45,46,47,48],31,34,25,31,53,'用书面体完成 200–300 字说明。'],
    ['TOPIK 5 级','数据解读与政策分析','核对调查范围、证据和结论，注意作者保留的条件。',[79,80,81,82,83,84,85,86,87,88],35,40,32,41,54,'把三个设问分别改写成段落中心句。'],
    ['TOPIK 6 级','学术推理与论证写作','从长篇访谈和专栏归纳论据，排除过度推论。',[89,90,91,92,93,94,95,96,97,98],41,50,42,50,54,'写 600–700 字，回应全部设问并论证可行性。']
  ];
  const strokes = {
    book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    words:'M6 16H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v2M9 9h11q2 0 2 2v8q0 2-2 2H9q-2 0-2-2v-8q0-2 2-2Zm3 9 2.5-6 2.5 6m-4-2h3',
    pen:'M14 5l5 5M3 21l5-1L21 7q1-1 0-2l-2-2q-1-1-2 0L4 16zM13 21h8',
    ear:'M3 14v-3a9 9 0 0 1 18 0v3M3 13h4v7H5q-2 0-2-2zm18 0h-4v7h2q2 0 2-2z',
    mic:'M8 6a4 4 0 0 1 8 0v5a4 4 0 0 1-8 0ZM4 11a8 8 0 0 0 16 0m-8 8v3m-4 0h8',
    message:'M9 17H5q-2 0-2-2V5q0-2 2-2h14q2 0 2 2v10q0 2-2 2h-4l-6 5Zm-1-9h8m-8 4h5',
    arrow:'M4 12h16m-6-6 6 6-6 6',next:'M9 6l6 6-6 6',swap:'M3 8h17l-4-4M21 16H4l4 4',
    clock:'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
    flag:'M5 22V3c4-3 10 3 15 0v10c-5 3-11-3-15 0',
    goal:'M21 12a9 9 0 1 1-9-9M17 12a5 5 0 1 1-5-5m0 5 9-9m-1 1h-4l-1 5 5-1z',
    check:'M4 12l5 5L20 6'
  };
  function icon(name) {
    return '<svg aria-hidden="true" class="ac-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+strokes[name]+'"/></svg>';
  }
  function stage() {
    if (STAGE_ORDER.includes(state.settings.path)) return state.settings.path;
    const floor=Math.max(0,STAGE_ORDER.indexOf(state.settings.startStage));
    return STAGE_ORDER.slice(floor).find(s=>Curriculum.stageMap.get(s).some(w=>getProg(w.id).status!=='known'))||10;
  }
  function init(){
    for (const n of [9,10]) {
      for (const id of ['filter-stage','drill-stage-filter','study-deck-select']){
        const select=$(id), prev=select.querySelector('option[value="'+(id==='study-deck-select'?'stage':'')+(n-1===8?5:n-1)+'"]');
        prev.after(new Option(STAGE_META[n].name,(id==='study-deck-select'?'stage':'')+n));
      }
      $('grammar-cat').add(new Option(paths[n-1][0],'topik'+(n-4)));
      $('reading-level').add(new Option(paths[n-1][0],'TOPIK '+(n-4)));
    }
    for(const id of ['reading-band','drill-reading-band']){
      const extra=$(id).querySelector('[value=q19_31]');
      for(const [key,b] of Object.entries(readingPlus.bands)) extra.before(new Option(b.label,key));
      $(id).add(new Option('分级短文','daily'));
      extra.textContent='综合加练 · 中长篇';
    }
    $('panel-home').addEventListener('click', click);
    document.addEventListener('hanteum:settings', voices);
    window.speechSynthesis?.addEventListener?.('voiceschanged', voices);
    document.querySelector('header').addEventListener('click',e=>{if(e.target.closest('#app-title,#brand-mark')) switchTab('home')});
  }
  function voices(){
    const voices=KoreanAudio.voices();
    $('voice-settings').innerHTML=`<label>韩语系统语音（无内置音频时）<select id="tts-fallback" class="ac-btn"><option value="">${voices.length?'自动选择韩语':'本机未检测到韩语语音'}</option></select></label>
      <p class="ac-muted">优先播放内置 ko-KR 合成音。自建词等需要设备安装韩语语音。手动播放不受自动朗读开关影响。</p>
      <button class="ac-link" data-speak="한국어를 공부해요.">▶ 试听内置语音</button>`;
    for (const v of voices) $('tts-fallback').add(new Option(v.name,v.voiceURI));
    $('tts-fallback').value=voices.some(v=>v.voiceURI===state.settings.ttsVoiceURI)?state.settings.ttsVoiceURI:'';
    $('tts-fallback').onchange=e=>{state.settings.ttsVoiceURI=e.target.value;saveState()};
  }
  const pad=n=>String(n).padStart(2,'0');
  // One anchor per step. This is a study recommendation, never a TOPIK score.
  const checkpoints = [
    ['어제 친구와 도서관(  ) 같이 공부했어요.', ['으로','에서','에게','까지'],1,'动作发生在图书馆，用 에서。에게 接表示对象的人或动物。'],
    ['여기서는 사진을 찍을 수 없습니다. 사진을 (  ).',['찍어 보세요','찍어도 돼요','찍고 싶어요','찍지 마세요'],3,'前一句已经说明禁止拍摄，应接否定命令 -지 마세요。'],
    ['저는 한국에 가 본 적은 없지만 제주도에 관한 책을 (  ).',['읽은 적이 있어요','읽을 줄 몰라요','읽어 드릴까요','읽으면 안 돼요'],0,'-지만 把没去过韩国与有过的间接经验对照，用 -은 적이 있다。'],
    ['버스를 놓치는 바람에 약속 시간에 늦었다. 왜 늦었습니까?',['길을 잘못 들어서','약속을 잊어버려서','버스를 못 타서','버스가 일찍 도착해서'],2,'놓치다 表示错过，-는 바람에 后接意料之外的不利结果。'],
    ['민수 씨가 제게 “내일 같이 점심을 먹읍시다.”라고 했습니다. 민수 씨가 저에게 같이 점심을 (  ).',['먹냐고 했습니다','먹자고 했습니다','먹으라고 했습니다','먹는다고 했습니다'],1,'共同行动的提议 -읍시다 转述为 -자고 하다，命令才用 -(으)라고 하다。'],
    ['작년부터 수영을 배우기 시작했다. 지금까지 꼭 일 년이 지났다. 수영을 (  ) 일 년이 되었다.',['배우자마자','배우는 동안','배우기 전에','배우기 시작한 지'],3,'从起点算经过的时间用 -(으)ㄴ 지，지 要分写。'],
    ['통학 시간이 짧아진 반면에 교통비는 늘었다. 내용과 같은 것은?', ['학교까지 더 오래 걸린다.','교통비도 함께 줄었다.','학교에 빨리 가지만 돈은 더 든다.','통학 시간은 그대로이다.'],2,'반면에 对比两种相反变化。时间缩短，费用增加。'],
    ['관객이 몰려 매진 임박… 공연 하루 연장. 이 제목이 뜻하는 것은?', ['표가 거의 다 팔려 공연 기간을 늘린다.','관객이 적어 공연을 하루 미룬다.','표가 모두 팔려 공연을 취소한다.','공연 시간을 한 시간 줄인다.'],0,'임박 是即将发生，不能推成已经售罄。연장 是延长。'],
    ['이용률이 20%에서 30%로 상승했다. 변화에 대한 설명으로 알맞은 것은?', ['두 배로 늘었다.','10%포인트 올랐다.','이전보다 10% 늘었다.','30%포인트 올랐다.'],1,'比率相差 10 个百分点，相对增幅为 (30−20)÷20＝50%。'],
    ['공공 도서관을 찾는 사람이 줄었다고 해서 독서에 대한 관심이 약해졌다고 단정할 수는 없다. 전자책 대출이 같은 기간 두 배로 늘었기 때문이다. 필자가 경계하는 것은?', ['전자책 대출 절차의 간소화','도서관 운영 시간의 단축','독서 자료의 다양화','일부 지표에만 근거한 해석'],3,'-다고 해서 … 단정할 수는 없다 限制推论。作者用电子书借阅反例，反对单凭到馆人数下结论。']
  ];
  function diagnose(){
    const dialog=document.createElement('dialog');
    dialog.className='ac-sheet ex-box ac-quiz';
    dialog.setAttribute('aria-label','学习起点自测');
    document.body.append(dialog);
    dialog.onclose=()=>dialog.remove();
    const answers=[];
    function draw(){
      const i=answers.length;
      dialog.innerHTML='<div class="ac-spread"><h3>学习起点自测</h3><button class="ac-link" data-close>关闭</button></div>';
      if(i<checkpoints.length){
        const [prompt,opts]=checkpoints[i];
        dialog.insertAdjacentHTML('beforeend',`<p class="ac-muted">第 ${i+1} / 10 题 · 只用于选择学习阶段，不估算考级成绩。</p>
          <b lang="ko">${prompt}</b><div class="ex-options">${opts.map((v,j)=>`<button lang="ko" data-choice="${j}">${CIRCLED_NUMS[j]} ${v}</button>`).join('')}</div>
          <div class="ac-spread"><button class="ac-link" data-back ${i?'':'disabled'}>上一题</button><button class="ac-btn" data-choice="-1">暂时不会</button></div>`);
      }else{
        const gaps=answers.flatMap((a,j)=>a===checkpoints[j][2]?[]:[j]);
        const first=gaps[0]??9;
        dialog.insertAdjacentHTML('beforeend',`<h3>答对 ${10-gaps.length} / 10 · 建议从${PlanUI.examTitle(first)}开始</h3>
        <p>${gaps.length?'建议先补最早出现的薄弱点，再复习后面的错题。':'语法与短文基础良好，建议进一步用整卷检验听力、长文与写作。'}</p>
        <button class="ac-btn solid" data-apply="${first}">切换至阶段 ${pad(first+1)}</button>
        ${gaps.map(j=>{const [q,opts,key,why]=checkpoints[j];return `<section class="ex-notes"><b>${j+1}. ${PlanUI.prepLabels[j]}</b><p lang="ko">${q}</p>
          <p>你的答案　${opts[answers[j]]||'未选'}<br>正确答案　${opts[key]}</p><p>${why}</p></section>`}).join('')}`);
      }
      dialog.scrollTop=0;
    }
    dialog.onclick=e=>{
      const b=e.target.closest('button');
      if(!b)return;
      if('close' in b.dataset)dialog.close();
      else if('apply' in b.dataset){dialog.close();$('panel-home').querySelector('[data-step="'+b.dataset.apply+'"]').click()}
      else{
        if('back' in b.dataset)answers.pop();
        else answers.push(Number(b.dataset.choice));
        draw();dialog.querySelector('[data-close]').focus();
      }
    };
    draw();dialog.showModal();
  }
  function readingsFor(s){
    const index=STAGE_ORDER.indexOf(s),[,,,,,,lo,hi]=paths[index];
    const core=TOPIK_READING_BANK.filter(r=>+r.questions[0].num>=lo&&+r.questions[0].num<=hi);
    const added=DailyContent.readings.filter(r=>r.step===index+1);
    const original=added.filter(r=>!r.type);
    const prior=index<5?[...original,...core]:[...core,...original];
    const genres=added.filter(r=>r.type==='t'),culture=added.filter(r=>r.type==='k');
    const rotation=prior.splice(0,2);
    while(prior.length||genres.length||culture.length){
      rotation.push(...genres.splice(0,1),...culture.splice(0,1),...prior.splice(0,1));
    }
    return rotation;
  }
  function lesson(){
    const index=STAGE_ORDER.indexOf(Daily.today().stage);
    const [book,title,objective,,lo,hi,,,writing,tip]=paths[index];
    const listens=listeningBank.filter(l=>l.questions[0].num>=lo&&l.questions[0].num<=hi);
    const listening=listens.find(l=>!Exam.passed(l))||listens[0];
    return {index,book,title,objective,listening,writing,tip,lo,hi};
  }
  function home(){
    const {index,title,objective,listening,writing,tip,lo,hi}=lesson();
    const plan=Daily.today(), progress=Daily.progress(plan);
    const u=Books.units.get(plan.book),topic=Books.press.get(plan.bookRef);
    const topicName=topic?.study[plan.bookStep][0];
    const start={study:'daily',grammar:'grammar',reading:'read',home:'history'}[Daily.next()];
    const action=progress.complete===3?'查看学习记录':progress.active?'继续学习':'开始学习';
    const tasks=[
      ['ear','listen','听力精练',listening.type,`第 ${lo}–${hi} 题`],
      ['mic','speaking','发音纠正',Speaking.summary().label,Speaking.summary().count],
      ['pen','write','写作训练',tip,'第 '+writing+' 题'],
      ...(AI.known()?[['message','ai','AI 老师','写作批改 · 造句 · 会话 · 精读',AI.on()?'':'已上锁']]:[])
    ];
    const summary=Exam.summary(), ws=Writing.summary();
    const scores=[summary.listening,ws.latestScore,summary.reading];
    const total=scores.every(n=>Number.isFinite(n))?scores.reduce((a,b)=>a+b):null;
    const mistakes=grammarMistakeCount()+readingMistakeCount()+Exam.misses();
    $('panel-home').innerHTML=`
      ${Exam.active()||ws.activeExam?`<div class="ac-sheet ac-spread ex-box ac-resume"><b>限时模考 · ${Exam.active()||'写作'}</b><button class="ac-btn solid" data-act="${Exam.active()?'exam':'writing'}">返回试卷 ${icon('arrow')}</button></div>`:''}
      <article class="ac-hero">
        <div class="ac-kicker">${u?`<span>${topic?'每日专题':Books.roles[plan.bookRole]}</span> ${esc(StudyPlan.dayLabel(plan))}`:`<span>TOPIK 备考</span> 阶段 ${pad(index+1)} / 10`}</div>
        <h2>${esc(topicName||u?.zh||title)}</h2>
        ${topic?`<p>配套练习 · ${Books.label(u)}　${esc(u.zh)}</p>`:u?`<p lang="ko">${esc(u.alt?.[plan.bookRole]||u.ko)}</p>`:`<p>${objective}</p>`}
        <div class="ac-flex"><button class="ac-btn solid" data-act="${start}">${action} ${icon('arrow')}</button>
          ${PlanUI.change(u?'换教材':'选教材')}</div>
      </article>
      <div class="ac-columns">
        <div>
          ${DailyUI.overview(plan)}
          ${BookUI.home(plan)}
          ${CourseUI.home(plan)}
          <div class="ac-heading"><h2>自由练习</h2><button class="ac-link" data-act="mistakes">错题复习 · ${mistakes} ${icon('next')}</button></div>
          <div class="ac-sheet ac-tasks ac-free">${tasks.map(([symbol,act,label,detail,tag])=>`
            <button class="ac-task" data-act="${act}"><span class="ac-tile ${symbol}">${icon(symbol)}</span>
              <span><b>${label}</b><small>${esc(detail)}</small></span><span class="ac-meta">${tag}</span>${icon('next')}</button>`).join('')}
          </div>
        </div>
        <div>
          ${DailyUI.week()}
          <div class="ac-heading"><h2>六级目标</h2><button class="ac-link" data-act="papers">历届真题 ${icon('next')}</button></div>
          <div class="ac-sheet ac-target">
            <div class="ac-flex">${icon('goal')} TOPIK II · 纸笔试</div>
            <div class="ac-score"><strong>${total??'—'}</strong> / 300 <span>六级 ≥ 230</span></div>
            <div class="ac-meter"><div style="width:${(total||0)/3}%"></div><i></i></div>
            <p class="ac-muted">${total==null?'完成三科模考及写作自评后显示合计。':`各科最近一次，含写作自评。${total>=230?'已达目标线。':'距目标还差 '+(230-total)+' 分。'}`}</p>
            ${['听力','写作','阅读'].map((name,i)=>`<button class="ac-subject" data-act="${['listening','writing','reading'][i]}">${icon(['ear','pen','book'][i])}${name}<span>${[60,50,70][i]} 分钟</span><b>${scores[i]??'未测'}</b>${icon('next')}</button>`).join('')}
            <button class="ac-btn" data-act="exam">进入模考中心 ${icon('arrow')}</button>
          </div>
        </div>
      </div>
      <div class="ac-heading"><h2>TOPIK 备考阶段</h2><div class="ac-flex">${BookUI.related(index)}<button class="ac-link" data-act="diagnose">10 题测起点 ${icon('next')}</button></div></div>
      <div class="ac-route" id="path-selector">${paths.map(([text,t,desc],i)=>{
        const deck=Curriculum.stageMap.get(STAGE_ORDER[i]);
        const count=deck.filter(w=>getProg(w.id).status==='known').length;
        return `<button data-step="${i}" class="ac-sheet" aria-pressed="${index===i}" title="${desc}">
         <small>${pad(i+1)}${index===i?' · 当前':''}</small><b>${PlanUI.prepLabels[i]}</b><span>${t}</span>
         <div class="ac-meter"><div style="width:${100*count/deck.length}%"></div></div><small>${count} / ${deck.length} 词</small></button>`;
      }).join('')}</div>
      <p class="ac-muted ac-foot">${u?'选定阶段后，可切换至备考计划。教材进度会保留。':'可按阶段备考，或在页首选教材，按册次和课次学习。'}到期复习涵盖全部词卡。</p>
      <div id="ac-review" class="ac-sheet" hidden></div>`;
  }
  function click(e){
    const b=e.target.closest('button');
    if(!b) return;
    if(b.dataset.step){
      if(Daily.today().book){PlanUI.open('path',null,STAGE_ORDER[+b.dataset.step]);return}
      state.settings.path=STAGE_ORDER[+b.dataset.step];Daily.today();saveState();updateHeaderStats();window.scrollTo(0,0);
      $('study-deck-select').value='daily_srs';buildStudyQueue();return;
    }
    const {listening,writing}=lesson();
    switch(b.dataset.act){
      case 'diagnose': diagnose();break;
      case 'daily': $('study-deck-select').value='daily_srs';switchTab('study');buildStudyQueue();break;
      case 'path': $('path-selector').scrollIntoView({block:'center'});$('path-selector').querySelector('[aria-pressed=true]').focus({preventScroll:true});break;
      case 'grammar': switchTab('grammar');break;
      case 'read': switchTab('reading');break;
      case 'history': DailyUI.history(b.dataset.date);break;
      case 'settings': $('btn-settings').click();break;
      case 'write': switchTab('writing',writing);break;
      case 'speaking': switchTab('speaking');break;
      case 'listen': switchTab('listening',listening.id);break;
      case 'exam': switchTab('exam');break;
      case 'ai': AiUI.open('ask');break;
      case 'writing': switchTab('writing');break;
      case 'reading': case 'listening': case 'papers': switchTab('exam',b.dataset.act);break;
      case 'mistakes': {
        const rev=$('ac-review');
        rev.hidden=false;
        rev.innerHTML=`<h2>错题复习</h2><div class="ac-flex">${[['g','语法',grammarMistakeCount()],['r','阅读',readingMistakeCount()],['l','听力',Exam.misses()]].map(([a,t,n])=>`<button class="ac-btn" data-act="${a}" ${n?'':'disabled'}>${t} · ${n}</button>`).join('')}</div><p class="ac-muted">听力按题、阅读按篇、语法按考点收集。做题后在这里复习。</p>`;
        rev.scrollIntoView({block:'center'});break;
      }
      case 'g': case 'r': {
        const gram=b.dataset.act==='g';
        $(gram?'grammar-mastery':'reading-status').value='all';
        switchTab(gram?'grammar':'reading','library');
        $(gram?'btn-grammar-mistake-chip':'btn-reading-mistake-chip').click();break;
      }
      case 'l': switchTab('listening','mistakes');break;
    }
  }
  const inStage=(s,gid)=>Curriculum.grammarById.has(gid)?Curriculum.grammarById.get(gid).stage===s:paths[STAGE_ORDER.indexOf(s)]?.[3].includes(Number(gid?.slice(1)));
  return {init,home,icon,stage,inStage,readingsFor};
})();
