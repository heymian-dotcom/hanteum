// Getting around. Five places stand at the bottom of a phone (in the bar at the top on a
// wide screen). Every other page lies behind one of them and has a way back.
window.Nav=(()=>{
  'use strict';
  const $=id=>document.getElementById(id);
  const ROOTS={home:'今日',study:'单词',ai:'AI 老师',practice:'练习',library:'资料'};
  const PAGES={
    listening:['听力','practice'],reading:['阅读','practice'],grammar:['语法','practice'],writing:['写作','practice'],
    speaking:['发音','practice'],drill:['专项','practice'],exam:['模考','practice'],
    books:['教材书架','library'],course:['分级课程','library'],vocab:['词库','library'],conjugator:['动词变形','library'],
  };
  // These begin with a large heading of their own. The small one appears once that is out of sight.
  const HEADED=new Set(['books','course','speaking','listening','exam','grammar','reading']);
  const name=tab=>ROOTS[tab]||PAGES[tab]?.[0]||'';
  let trail=[],here='',inner=null;
  /** Called by switchTab. The page before is where the way back leads. */
  function enter(tab,from){
    inner=null;
    if(ROOTS[tab])trail=[];
    else if(tab!==from){
      const at=trail.indexOf(tab);
      if(at>=0)trail.length=at;
      else if(from)trail.push(from);
      if(!trail.length)trail=[PAGES[tab]?.[1]||'home'];
      if(!ROOTS[trail[0]])trail.unshift(PAGES[trail[0]]?.[1]||'home');
    }
    here=tab;draw();
  }
  /** A page inside a page, such as the tools of the AI teacher: {title, parent, back}. */
  function within(x){inner=x;draw();}
  function draw(){
    const root=trail[0]||here,to=inner?inner.parent:name(trail.at(-1)),back=$('nav-back');
    document.querySelectorAll('.nav-tab').forEach(b=>b.setAttribute('aria-current',b.dataset.tab===root?'page':'false'));
    back.hidden=!to;if(to){back.querySelector('span').textContent=to;back.setAttribute('aria-label','返回'+to);}
    $('brand-mark').hidden=!!to||here!=='home';
    $('app-title').textContent=inner?.title||(here==='home'?'한틈':name(here));
    const head=document.querySelector('header');
    head.classList.toggle('nv-inside',!!to);head.classList.toggle('nv-headed',!!to&&!inner&&HEADED.has(here));
    shade();
  }
  const shade=()=>document.querySelector('header').classList.toggle('nv-scrolled',scrollY>44);
  function back(){
    if(inner)return inner.back();
    const to=trail.at(-1)||'home',rest=trail.slice(0,-1);
    switchTab(to);
    // switchTab took the page that was left for the way back. It leads one step further.
    if(!ROOTS[to]){trail=rest.length?rest:[PAGES[to]?.[1]||'home'];draw();}
  }

  // ---------- The two collections ----------
  const icon=n=>Academy.icon(n),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const tile=(tab,mark,note,more='')=>`<button type="button" class="ac-sheet nv-tile" data-tab="${tab}"${more}><span class="ac-tile ${mark}">${icon(mark)}</span><b>${PAGES[tab][0]}</b><small>${esc(note)}</small></button>`;
  function practice(){
    const plan=Daily.today(),done=Daily.progress(plan),wrong=grammarMistakeCount()+readingMistakeCount()+Exam.misses(),running=Exam.active()||Writing.summary().activeExam;
    $('panel-practice').innerHTML=`<div class="nv-page">
      ${running?`<button type="button" class="ac-sheet nv-row nv-now" data-tab="${Exam.active()?'exam':'writing'}"><b>限时模考进行中</b><span>返回试卷 ${icon('next')}</span></button>`:''}
      <div class="nv-grid">
        ${tile('listening','ear',`答对 ${Exam.solved()} / 50 题`)}
        ${tile('reading','book',`今日 ${done.reading} / ${plan.reading.length} 篇`)}
        ${tile('grammar','message',`今日 ${done.grammar} / ${plan.grammar.length} 题`)}
        ${tile('writing','pen','51–54 题')}
        ${tile('speaking','mic',`已练 ${Speaking.summary().count}`)}
        ${tile('drill','goal','填空 · 变形 · 词义')}
      </div>
      <button type="button" class="ac-sheet nv-row" data-tab="exam"><span class="ac-tile flag">${icon('flag')}</span><span><b>模考与历届真题</b><small>听力 60 · 写作 50 · 阅读 70 分钟</small></span>${icon('next')}</button>
      <div class="ac-heading"><h2>错题复习</h2><span class="ac-muted">${wrong?wrong+' 题':'没有错题'}</span></div>
      <div class="nv-chips">${[['g','语法',grammarMistakeCount()],['r','阅读',readingMistakeCount()],['l','听力',Exam.misses()]].map(([act,t,n])=>`<button type="button" class="ac-btn" data-act="${act}" ${n?'':'disabled'}>${t} · ${n}</button>`).join('')}</div></div>`;
  }
  function library(){
    const plan=Daily.today();
    $('panel-library').innerHTML=`<div class="nv-page">
      <form class="nv-search" role="search"><input type="search" id="nv-find" aria-label="查词" placeholder="查词：韩文、中文、日文都可以" enterkeyhint="search" autocomplete="off"><button class="ac-btn solid">查</button></form>
      ${BookUI.home(plan)}${CourseUI.home(plan)}
      <div class="nv-grid">
        ${tile('vocab','words',`${allWords().length.toLocaleString('en')} 词 · 收藏 · 自建`)}
        ${tile('conjugator','swap','输入原形，看全部变形')}
      </div></div>`;
    $('panel-library').querySelector('form').onsubmit=e=>{
      e.preventDefault();
      const box=$('vocab-search'),text=$('nv-find').value.trim();
      switchTab('vocab');
      if(text){box.value=text;box.dispatchEvent(new Event('input',{bubbles:true}));}
    };
  }
  function init(){
    document.addEventListener('click',e=>{
      const b=e.target.closest?.('[data-tab]');
      if(!b)return;
      // The place one is in already: back to its front page.
      if(b.dataset.tab===here&&here==='ai')AiUI.open('ask');else switchTab(b.dataset.tab);
      if(b.closest('nav'))window.scrollTo(0,0);
    });
    $('panel-practice').addEventListener('click',Academy.click);
    const box=$('phone-first');
    document.addEventListener('hanteum:settings',()=>{box.checked=first();});
    box.onchange=()=>{try{localStorage.setItem(FIRST,box.checked?'1':'0');}catch{box.checked=first();}};
    $('nav-back').onclick=back;$('brand-mark').onclick=()=>window.scrollTo({top:0,behavior:'smooth'});
    addEventListener('scroll',shade,{passive:true});
    // Safari enlarges the page on two quick taps or two fingers. The page always fits the
    // screen, and nav.css already forbids it. This is for the versions that ask first.
    for(const n of ['gesturestart','gesturechange'])document.addEventListener(n,e=>e.preventDefault(),{passive:false});
  }
  // Whether this device opens on the word cards.
  const FIRST='hanteum_study_first',first=()=>{try{return localStorage.getItem(FIRST)==='1';}catch{return false;}};
  return {init,enter,within,practice,library,back,first,ROOTS,PAGES};
})();
