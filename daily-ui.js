window.DailyUI=(()=>{
  'use strict';
  const $=id=>document.getElementById(id);
  const icon=name=>Academy.icon(name);
  const names={study:'单词',grammar:'语法',reading:'阅读'};
  const unit={study:'次',grammar:'题',reading:'篇'};
  const tabs=Object.keys(names);
  const quota=(day,s)=>s==='study'?day.goal:day[s].length;
  const lessonRoot=s=>$('today-'+s);
  const view={grammar:{},reading:{}};
  let calendar,alarm;
  function header(){
    const day=Daily.today(), progress=Daily.progress(day), words=activeTab==='study';
    const done=words?progress.study:progress.complete, goal=words?day.goal:3;
    const label=words?'今日刷词':'今日计划';
    const chip=$('btn-goal-chip');
    chip.title=label+' · 点按调整每日份量';
    chip.setAttribute('aria-label',label+' '+done+'/'+goal+'，调整每日份量');
    $('header-today-count').textContent=goal?done+'/'+goal:'完成';
    $('header-progress-fill').style.width=(goal?Math.min(100,Math.round(done/goal*100)):100)+'%';
  }
  const resume=rows=>rows.find(t=>!t.graded&&Daily.started(t))||rows.find(t=>!t.graded);
  function title(r,show=false){
    // Do not give away the answer to the subject of an advert, slogan or headline.
    return !show && r.band!=='daily' ? TOPIK_BAND_META[r.band].short : r.title;
  }
  function origin(s,item,day){
    const u=Books.units.get(item.link||LessonPractice.key(item.id));
    const same=u&&u.id===day.book;
    const p=same&&Books.press.get(day.bookRef);
    const role=u&&Books.roleOf(u,same?day.bookRole:item.role);
    const core=Books.ourQuestion(item.id);
    const bridge=item.link&&LessonPractice.link(u,item.id);
    const old=u||Daily.started(item)&&(StudyPlan.strict(day)||item.fromStage&&item.fromStage!==day.stage);
    const label=same?(bridge?(bridge.note?'对照语法':'关联语法'):core?'本课主练习':'本课加练'):
      old?(item.graded?'换课前已答':'保留草稿'):day.book?'备考补充':'TOPIK 备考';
    const title=u?(p?StudyPlan.dayLabel(day):StudyPlan.title(u,role)):
      PlanUI.examTitle(STAGE_ORDER.indexOf(item.fromStage||day.stage));
    return {u,same,p,role,core,label,title,bridge};
  }
  function source(s,item,day,archive){
    const {u,p,role,label,title,bridge}=origin(s,item,day);
    const linked=u?`<button type="button" class="ac-link bk-dy" data-bk-open="${p?.id||u.id}" data-bk-role="${p?day.bookStep+1:role}">${icon('book')} ${esc(title)} ${icon('next')}</button>`:
      `<b>${esc(title)}</b>`;
    const detail=u?label+' · '+(p?p.study[day.bookStep][0]:u.zh):label;
    return `<div class="pl-subject"><div>${linked}<small>${esc(detail)}</small></div>
      ${archive?'':PlanUI.change(day.book?'换教材':'选教材')}</div>
      ${bridge?.note?`<p class="pl-contrast">${esc(bridge.note)}</p>`:''}`;
  }
  function overview(day){
    const done=Daily.progress(day), {due,fresh}=Daily.remainingWords(day);
    const pending=s=>resume(day[s]);
    const g=pending('grammar'), r=pending('reading');
    const detail=(s,t,txt)=>{
      if(!day.book)return txt;
      const {label,same,core}=origin(s,t,day);
      return same&&core?txt:label+' · '+txt;
    };
    const finished=(s,txt)=>day.extra?.[s]?.some(t=>t.reason==='lesson'&&!t.graded)?'本课另有选做练习':txt;
    const info=[
      ['study','words','daily',due+fresh?`复习 ${due} · ${StudyPlan.strict(day)?'本课新词':'新词'} ${fresh}`:day.book?'暂无待学词 · 可重温本课':'已达目标 · 可自由加练'],
      ['grammar','message','grammar',g?detail('grammar',g,LessonPractice.get(g.id)?'语境填空':Daily.grammar(g.id).pattern):finished('grammar','回看例句与解析')],
      ['reading','book','read',r?detail('reading',r,Daily.started(r)?'继续作答 · 已选 '+r.answers.filter(Number.isInteger).length+'/'+r.answers.length+' 题':title(Daily.reading(r.id))):finished('reading','回看原文与解析')]
    ];
    return `<div class="ac-heading dy-heading"><h2>今日计划 <span>${done.complete} / 3</span></h2>
        <button type="button" class="ac-link" data-act="settings">调整份量 ${icon('next')}</button></div>
      <div class="ac-sheet ac-tasks dy-tasks">${info.map(([s,mark,act,detail])=>{
        const n=quota(day,s), reached=done[s]>=n;
        return `<button type="button" class="ac-task" data-act="${act}" data-complete="${reached}">
          <span class="ac-tile ${mark}">${icon(reached?'check':mark)}</span>
          <span><b>${names[s]}</b><small>${esc(detail)}</small></span>
          <span class="dy-count">${n?(reached?'已完成 · ':'')+done[s]+'/'+n+' '+unit[s]:'暂无任务'}</span>${icon('next')}
          </button>`;
      }).join('')}</div>${PlanUI.homeLine(day)}`;
  }
  function week(){
    const key=todayStr();
    const rows=Array.from({length:7},(_,i)=>{
      const date=Daily.previous(key,6-i);
      const p=Daily.progress(state.daily[date]);
      const label=`${date} · ${state.daily[date]?.legacy?'旧版刷词 '+p.study+' 次':p.active?p.complete+' 项完成':'无练习记录'}`;
      return `<button data-act="history" data-date="${date}" aria-label="${label}" title="${label}" ${i===6?'aria-current="date"':''}>
        <span>${i===6?'今':+date.slice(-2)}</span><i class="dy-day" style="--amount:${p.complete*120}deg">${p.complete===3?icon('check'):p.active?p.complete:''}</i></button>`;
    });
    const dates=Object.keys(state.daily).filter(d=>d>=Daily.previous(key,6)&&d<=key);
    const attended=dates.filter(d=>Daily.progress(state.daily[d]).active).length;
    const complete=dates.filter(d=>Daily.progress(state.daily[d]).complete===3).length;
    return `<div class="ac-heading dy-week-heading"><h2>近七天</h2><button class="ac-link" data-act="history">学习记录 ${icon('next')}</button></div>
      <div class="ac-sheet dy-week"><div>${rows.join('')}</div>
      <p>已学 <b>${attended}</b> 天　·　三项全完成 <b>${complete}</b> 天</p></div>`;
  }
  function history(date=todayStr()){
    const dialog=document.createElement('dialog');
    dialog.className='ac-sheet dy-history';
    dialog.setAttribute('aria-label','学习记录');
    document.body.append(dialog);
    dialog.onclose=()=>dialog.remove();
    function draw(){
      const day=state.daily[date],done=Daily.progress(day);
      const now=todayStr(),oldest=Object.keys(state.daily).sort()[0]||now;
      dialog.innerHTML=`<div class="ac-spread"><h2>学习记录</h2><button type="button" data-close class="ac-link">关闭</button></div>
        <div class="ac-spread dy-dates"><button class="ac-btn" data-days="1" ${date<=oldest?'disabled':''}>前一天</button>
        <b>${date}</b><button class="ac-btn" data-days="-1" ${date>=now?'disabled':''}>后一天</button></div>
        ${!day?'<p class="ac-muted">当天没有每日计划记录。</p>':day.legacy?`
          <section class="dy-sum"><section><b>单词</b>${day.words} 次</section></section>
          <p>旧版只保留了这一天的刷词次数，当时没有每日语法和阅读记录。</p>`:`<div class="pl-origin"><b>${day.book?esc(StudyPlan.dayLabel(day)):PlanUI.examTitle(STAGE_ORDER.indexOf(day.stage))}</b>
            ${day.book?`<small>${Books.roles[day.bookRole]} · ${esc(Books.units.get(day.book).zh)}</small>`:''}
          </div><div class="dy-sum">${tabs.map(s=>
          `<section><b>${names[s]}</b> ${done[s]}/${quota(day,s)} ${unit[s]}</section>`).join('')}</div>
          ${['grammar','reading'].map(s=>`<section><h3>${names[s]}</h3>
            ${Daily.lessons(day,s).map((t,i)=>{
              const optional=i>=day[s].length;
              if(optional&&!Daily.started(t))return '';
              const name=s==='grammar'?(!t.graded&&LessonPractice.get(t.id)?'语境填空':Daily.grammar(t.id).pattern):title(Daily.reading(t.id),t.graded);
              const src=origin(s,t,day);
              const result=t.graded?'答对 '+Daily.correct(s,t)+'/'+t.answers.length:Daily.started(t)?'进行中':'未作答';
              return `<button class="dy-log" data-log="${s}" data-index="${i}" ${date!==now&&!t.graded?'disabled':''}>
                <span>${optional?'选做 · ':''}${esc(name)}${src.u||day.book?`<small>${src.label}${src.title?' · '+esc(src.title):''}</small>`:''}</span><b>${result} ${date===now||t.graded?icon('next'):''}</b></button>`;
            }).join('')}</section>`).join('')}`}
        <p class="ac-muted">按本地日期统计。答对数按首次提交计算，选做不计入每日份量。</p>`;
    }
    dialog.onclick=e=>{
      const b=e.target.closest('button');
      if(!b)return;
      if(b.dataset.days){date=Daily.previous(date,+b.dataset.days);draw();return}
      dialog.close();
      if(b.dataset.log)switchTab(b.dataset.log,{date,index:+b.dataset.index});
    };
    draw();dialog.showModal();
  }
  function nextButton(except){
    const next=Daily.next(except);
    return `<button type="button" class="ac-btn solid" data-dy-go="${next}">${next==='home'?'回到今日计划':'继续学'+names[next]} ${icon('arrow')}</button>`;
  }
  function returnPoint(){
    if(!view[activeTab])return null;
    const {library,index,date}=view[activeTab];
    return library?'library':{date,index};
  }
  function open(s,target){
    const panel=$('panel-'+s), lib=target==='library';
    const date=state.daily[target?.date]?target.date:todayStr();
    const day=date===todayStr()?Daily.today():state.daily[date];
    const rows=Daily.lessons(day,s);
    const pending=day[s].indexOf(resume(day[s]));
    const draft=rows.findIndex((t,i)=>i>=day[s].length&&Daily.started(t)&&!t.graded);
    const practice=rows.findIndex((t,i)=>i>=day[s].length&&t.reason==='lesson'&&!t.graded);
    const index=rows[target?.index]?target.index:pending>=0?pending:draft>=0?draft:Math.max(0,practice);
    view[s]={library:lib,date,index};
    panel.querySelectorAll('[data-scope]').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.scope==='library')===lib)));
    lessonRoot(s).hidden=lib;
    panel.querySelector('.dy-library').hidden=!lib;
    if(lib){
      lessonRoot(s).replaceChildren();
      if(s==='reading')renderReadingTab();else renderGrammarList();
    }else draw(s);
  }
  function refresh(){
    const v=view[activeTab];
    if(!v||v.library)return;
    const day=state.daily[v.date];
    if(!day?.[activeTab]||!Daily.lessons(day,activeTab)[v.index])open(activeTab);
    else draw(activeTab);
  }
  const listen=text=>`<button type="button" data-speak="${esc(text)}" class="ac-link dy-audio">▶ 朗读</button>`;
  function note(item,q){
    const g=Daily.grammar(item.id);
    if(g.book)return `<p class="dy-label">${item.graded?'本课用法 · '+esc(g.pattern):'按中文语境完成韩语句子'}</p>`;
    const ex=g.examples.find(e=>e.ko!==q.full)||g.examples[0];
    return `<details class="dy-note" ${item.reason==='new'||item.graded?'open':''}>
        <summary>${item.reason==='new'?'今天的用法':'回顾用法'}</summary>
        <h3>${esc(g.pattern)}</h3><p>${esc(g.zh)}</p><p>${esc(g.attach)}</p>
        <div class="dy-example"><b lang="ko">${highlightExample(ex.ko,ex.hi)}</b>
          <p>${esc(ex.zh)}</p><div class="ac-flex">${listen(ex.ko)}${Speaking.link(ex.ko,ex.zh)}</div>
        </div></details>`;
  }
  function askAI(s,t,q,a){
    const g=s==='grammar',r=g?null:Daily.reading(t.id),name=g?Daily.grammar(t.id).pattern:title(r,true);
    return AiUI.why((g?'语法 · ':'阅读 · ')+name,()=>AiContext.question({type:g?'grammar gap':'reading question',passage:r?AiContext.passage(r):'',
      prompt:g?q.sentence:q.promptKo,options:q.options,chosen:a,key:q.answer,explanation:g?q.why||q.cueMeaning:q.explain,translation:g?q.zh:r.zh,point:g?t.id:''}),a===q.answer);
  }
  function choices(s,t,q,i){
    const a=t.answers[i], checked=!!t.graded, selected=Number.isInteger(a);
    return `<div class="dy-question">
      ${s==='grammar'?`<h3>选出合适的表达</h3><p class="dy-prompt" lang="ko">${formatTopikPassage(q.sentence)}</p><p class="ac-muted">${esc(q.zh)}</p>`:
        `<p class="dy-prompt" lang="ko">${i+1}. ${esc(q.promptKo)}</p>${$('reading-exam-mode').checked?'':`<span class="ac-muted">${esc(q.promptZh)}</span>`}`}
      <div class="ex-options">${q.options.map((opt,j)=>{
        const good=checked&&q.answer===j,bad=checked&&a===j&&!good;
        return `<button type="button" data-answer="${j}" data-question="${i}" class="${good?'right':bad?'wrong':a===j?'chosen':''}"
          aria-pressed="${a===j}" ${checked?'disabled':''}><span lang="ko">${CIRCLED_NUMS[j]}　${esc(opt)}</span>${good?'✓':bad?'×':''}</button>`;
      }).join('')}</div>
      ${checked&&selected?`<div class="dy-feedback ${a===q.answer?'':'dy-error'}" role="status">
        <b>${a===q.answer?'答对了':'你选了 '+CIRCLED_NUMS[a]+' · 正确答案 '+CIRCLED_NUMS[q.answer]}</b>
        <p>${esc(s==='grammar'?(q.why||q.cueMeaning+'。'+Daily.grammar(t.id).attach):q.explain)}</p>
        ${s==='grammar'?`<p lang="ko">${esc(q.full)}</p><div class="ac-flex">${listen(q.full)}${Speaking.link(q.full,q.zh)}</div>${BookGrammar.help(t.id)}`:''}
        ${askAI(s,t,q,a)}
      </div>`:''}</div>`;
  }
  function draw(s){
    const {date,index,retry}=view[s];
    const root=lessonRoot(s),isGrammar=s==='grammar',archive=date!==todayStr();
    const plan=state.daily[date], rows=Daily.lessons(plan,s),required=plan[s].length;
    const optional=index>=required;
    const item=rows[index],t=retry||item,qs=Daily.questions(s,t),done=Daily.progress(plan)[s];
    const reading=isGrammar?null:Daily.reading(item.id);
    const book=Books.units.get(LessonPractice.key(item.id));
    const addition=item.reason==='lesson'&&book?.id===plan.book;
    if(reading)activeReadingId=item.id;
    const reason=retry?'重练':optional?(addition?'选做 · 本课主练习':book?'选做 · 保留练习':'选做 · 错题重温'):({review:'间隔复习',mistake:'错题重温',resume:'接着上次',new:isGrammar?'新用法':'新文章'})[t.reason];
    const pending=plan[s].indexOf(resume(plan[s]));
    const review=rows.findIndex((row,i)=>i>=required&&!row.graded);
    const exam=$('reading-exam-mode').checked;
    const extra=reading&&t.graded?`<details class="dy-translation">
        <summary>中文翻译与精读</summary><p>${esc(reading.zh)}</p>
        ${Contexts.caption(reading)}
        ${reading.vocab?.length?`<div class="ac-flex">${Contexts.chips(reading.vocab)}</div>`:''}
        ${Contexts.forms(reading)}
        <button type="button" data-more="reading" class="ac-link">${book?'返回教材与词表':'查看全文与笔记'} ${icon('next')}</button>
      </details>`:'';
    root.innerHTML=`
      <div class="ac-spread dy-title"><h2>${archive?date+' · ':''}${archive?'':'今日'}${names[s]} <small>${done} / ${required} ${unit[s]}</small></h2>
        ${archive?'<button class="ac-link" data-today>回到今天</button>':'<button class="ac-link" data-settings>调整份量</button>'}</div>
      <div class="dy-pager">${rows.map((row,i)=>{
        const review=i>=required;
        if(review&&!Daily.started(row)&&(archive||pending>=0&&row.reason!=='lesson'))return '';
        const label=review?(row.reason==='lesson'&&LessonPractice.key(row.id)===plan.book?'选做 · 本课':'选做 · 重温')+(rows.length>required+1?' '+(i-required+1):''):'第 '+(i+1)+(isGrammar?' 题':' 篇');
        return `<button data-lesson="${i}" type="button" aria-pressed="${index===i}" ${archive&&!row.graded?'disabled':''}>
          ${label} ${row.graded?icon('check'):''}</button>`;
      }).join('')}</div>
      ${source(s,item,plan,archive)}
      <article class="ac-sheet ex-box dy-main">
        <div class="ac-spread"><span class="dy-label">${reason}</span>
          <span class="ac-muted">${optional?'不计入每日份量':isGrammar?'学一个用法 · 做一道题':(book?'精读':esc(reading.level))+' · 共 '+qs.length+' 题'}</span></div>
        ${isGrammar?note(t,qs[0]):`
          <div class="ac-spread">${exam?'':`<h3>${esc(title(reading,t.graded))}</h3>`}
            ${listen(KoreanAudio.passage(reading,!!t.graded))}</div>
          ${reading.rubricKo?`<p lang="ko">${esc(reading.rubricKo)}</p>`:''}
          <div class="dy-text" lang="ko">${renderTopikVisual(reading)}</div>`}
        ${qs.map((q,i)=>choices(s,t,q,i)).join('')}
        ${!isGrammar&&!t.graded?`<div class="ac-spread"><span class="ac-muted" role="status">已选 ${t.answers.filter(Number.isInteger).length} / ${qs.length} ${retry?'':'· 自动保存'}</span>
          <button type="button" class="ac-btn solid" data-submit ${t.answers.every(Number.isInteger)?'':'disabled'}>提交本篇</button></div>`:''}
        ${extra}
        ${t.graded?`<div class="dy-footer">
          <p>${archive?'历史记录':retry?'重练不改变首次成绩':optional?'选做已完成 · 今日进度不变':pending<0?'今日'+names[s]+'已完成':'已保存本题进度'}${!Daily.passed(s,t)&&!retry&&!archive?(book?' · 已收进教材错题':' · 已收进错题本'):''}</p>
          <div class="ac-spread">
            <div class="ac-flex">
              ${!archive?'<button type="button" class="ac-link" data-again>再练一次</button>':''}
              ${isGrammar?`<button type="button" class="ac-link" data-more="grammar">${book?'返回教材':'查看语法手册'}</button>`:''}
            </div>
            ${archive?'<button class="ac-btn" data-today>回到今天</button>':pending<0?nextButton(s):`<button type="button" class="ac-btn solid" data-lesson="${pending}">继续第 ${pending+1} ${isGrammar?'题':'篇'} ${icon('arrow')}</button>`}
          </div>
          ${!archive&&pending<0&&review>=0?`<div class="dy-review">
            <div><b>${rows[review].reason==='lesson'&&LessonPractice.key(rows[review].id)===plan.book?'本课主练习':Daily.started(rows[review])?'继续作答':'错题重温'} · 选做</b>
            <p class="ac-muted">${Daily.started(rows[review])?'已保存上次作答。':rows[review].reason==='lesson'?'补做今日教材的配套题。':isGrammar?'换个句子再试一次。':'再读一篇之前答错的文章。'}不影响今日进度。</p></div>
            <button type="button" class="ac-btn" data-lesson="${review}">${Daily.started(rows[review])?'接着做':rows[review].reason==='lesson'?'开始练习':'开始重温'}</button>
          </div>`:''}
        </div>`:''}
      </article>
      <div class="dy-home-link"><button type="button" class="ac-link" data-dy-go="home">← 今日计划</button></div>`;
  }
  function interact(s,e){
    const b=e.target.closest('button');
    if(!b||b.disabled||activeTab!==s)return;
    if(b.dataset.scope){KoreanAudio.stop();open(s,b.dataset.scope);window.scrollTo(0,0);return}
    if(!lessonRoot(s).contains(b)||checkDate())return;
    const v=view[s], real=Daily.lessons(state.daily[v.date],s)[v.index], t=v.retry||real;
    if(b.hasAttribute('data-settings')){$('btn-settings').click();return}
    if(b.hasAttribute('data-today')){open(s);window.scrollTo(0,0);return}
    if(b.dataset.more){
      const unit=LessonPractice.key(real.id);
      if(unit){switchTab('books',{id:unit,role:origin(s,real,state.daily[v.date]).role,part:s,
        focus:LessonPractice.get(real.id)?real.id:undefined});return}
      if(s==='grammar')jumpToGrammar(real.id);else jumpToReading(real.id);
      return;
    }
    if('lesson' in b.dataset){
      KoreanAudio.stop();
      open(s,{date:v.date,index:+b.dataset.lesson});window.scrollTo(0,0);return;
    }
    if(v.date!==todayStr())return;
    if('again' in b.dataset){
      v.retry={...real,answers:real.answers.map(()=>null),graded:0,reason:'review'};
      KoreanAudio.stop();draw(s);window.scrollTo(0,0);return;
    }
    if(t.graded)return;
    if('answer' in b.dataset){
      const i=+b.dataset.question,j=+b.dataset.answer;
      if(v.retry){
        t.answers[i]=j;
        if(s==='grammar')t.graded=Date.now();
      }else Daily.answer(s,t,i,j);
    }else if('submit' in b.dataset){
      if(v.retry)t.graded=Date.now();else Daily.grade(s,t);
    }else return;
    draw(s);
    if(t.graded){
      window.holdTaps?.('.dy-footer button, [data-dy-go], [data-lesson]');
      if(v.retry&&Books.exercise(t.id))Books.recordDaily(t,Daily.questions(s,t)[0]);
      const result=lessonRoot(s).querySelector('.dy-feedback');
      const footer=lessonRoot(s).querySelector('.dy-footer');
      const fits=footer&&result&&footer.getBoundingClientRect().bottom-result.getBoundingClientRect().top<innerHeight-160;
      (fits?footer:result)?.scrollIntoView({block:'nearest'});
    }
  }
  function arm(){
    clearTimeout(alarm);
    const next=new Date(); next.setHours(24,0,0,100);
    alarm=setTimeout(()=>{if(!document.hidden)checkDate();arm()},Math.max(50,next-Date.now()));
  }
  function checkDate(){
    const now=todayStr();
    if(!calendar||calendar===now)return false;
    calendar=now;
    rolloverDailyStatsIfNeeded(state);
    Daily.today();
    if(view[activeTab]&&!view[activeTab].library)open(activeTab);
    if(activeTab==='books')BookUI.refresh();
    buildStudyQueue(false);
    updateHeaderStats();
    arm();
    return true;
  }
  function init(){
    calendar=todayStr();
    for(const s of ['grammar','reading'])$('panel-'+s).addEventListener('click',e=>interact(s,e));
    document.addEventListener('click',e=>{
      const b=e.target.closest('[data-dy-go]');
      if(!b||checkDate())return;
      const tab=b.dataset.dyGo;
      if(tab==='study')$('study-deck-select').value='daily_srs';
      switchTab(tab);
      if(tab==='study')buildStudyQueue();
    });
    window.addEventListener('pageshow',checkDate);
    window.addEventListener('focus',checkDate);
    arm();
  }
  return {init,checkDate,header,overview,week,history,nextButton,open,refresh,returnPoint};
})();
