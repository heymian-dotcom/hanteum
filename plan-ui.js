// Shared daily source chooser. Selecting a preview is deliberately separate
// from following a course, and from a one-off vocabulary session.
window.PlanUI=(()=>{
  'use strict';
  const $=id=>document.getElementById(id),B=Books,P=StudyPlan,C=Curriculum;
  const icon=Academy.icon,next=()=>icon('next');
  const paceNames={full:'学完本课',quick:'答过一题',mark:'手动标记'};
  const select=()=>$('study-deck-select');
  const action=(text,attrs,cls='ac-link')=>`<button type="button" class="${cls}" ${attrs}>${text}</button>`;
  const change=(text='换教材',attrs='')=>action(icon('swap')+' '+text,'data-pl-pick '+attrs,'ac-link pl-change');
  const openBook=(text,id,role,part='',cls='ac-link')=>action(text,`data-bk-open="${id}" data-bk-role="${role||''}" data-bk-part="${part}"`,cls);
  const meter=(n,total)=>`<span class="pl-meter" aria-hidden="true"><i style="width:${total?100*n/total:0}%"></i></span>`;
  const tagText=(s,cls='')=>`<span class="pl-label ${cls}">${esc(s)}</span>`;
  const prepLabels=['生活入门','计划出行','校园礼仪','动作与因果','转述观点','段落衔接','比较分析','新闻语体','论据解读','学术写作'];
  const topics=[...B.press.values()].filter(p=>p.study);
  const categories=['all',...new Set(topics.map(p=>p.cat))];
  const examTitle=i=>'备考 '+B.pad(i+1)+' · '+prepLabels[i];
  const cover=t=>`<span class="pl-cover" data-series="${t.s}">${BookUI.cover(t.s,t.v)}</span>`;
  const plainIcon=(key='goal')=>`<span class="pl-emblem">${icon(key)}</span>`;
  const current=()=>Daily.today();
  const vocabMode=(u)=>'book:'+u.id;
  const wholeMode=(t,role)=>'volume:'+P.volumeKey(t,role);
  const consumes=mode=>['daily_srs','due','new_today'].includes(mode)||mode.startsWith('book:')||mode.startsWith('volume:');
  const scope=mode=>['daily_srs','due','new_today'].includes(mode);
  let roleChoice,practiceId,dialog,view;
  function practiceRole(u){
    return u&&B.roleOf(u,u.id===practiceId?roleChoice:current().bookRole);
  }
  function options(plan,unit,volume){
    const selected=select().value;
    const list=new Map();
    function add(u,role){
      list.set(vocabMode(u),'本课 · '+P.title(u,role));
      list.set(wholeMode(u.t,role),'整册 · '+P.volumeName(u.t,role)+' · '+B.roles[role]);
    }
    if(plan.book)add(B.units.get(plan.book),plan.bookRole);
    if(unit)add(unit,practiceRole(unit));
    if(volume)list.set(wholeMode(volume.t,volume.role),'整册 · '+P.volumeName(volume.t,volume.role)+' · '+B.roles[volume.role]);
    const group=$('pl-word-books');
    const key=JSON.stringify([...list]);
    if(group.dataset.items!==key){
      group.dataset.items=key;
      group.hidden=!list.size;
      group.replaceChildren(...Array.from(list,([v,name])=>new Option(name,v)));
      if(selected)select().value=selected;
    }
  }
  function use(mode){
    select().value=mode;
    if(!select().value)select().value='daily_srs';
    if(activeTab!=='study')switchTab('study');
    else KoreanAudio.stop();
    buildStudyQueue(false);
    window.scrollTo(0,0);
  }
  function practice(u,role){
    roleChoice=B.roleOf(u,role);practiceId=u.id;
    options(current(),u);
    use(vocabMode(u));
  }
  function whole(t,role){
    options(current(),null,P.volume(t,role));
    use(wholeMode(t,role));
  }
  const unitFor=mode=>mode.startsWith('book:')?B.units.get(mode.slice(5)):null;
  function extra(){
    const plan=current(),increase=Math.min(5,P.room(plan));
    if(increase<1)return;
    // New words learned in other decks count toward today, so the extra ones start from there.
    state.stats.extraNewToday=Math.max(state.stats.extraNewToday||0,(state.stats.todayNewCount||0)-(state.settings.dailyNew||10))+increase;
    Daily.noteWords();saveState();use('daily_srs');
    showTinyNotice('今日再加 '+increase+' 个'+(P.strict(plan)?'本课':'')+'新词');
  }
  function tag(mode,w,plan,chapter){
    if(!scope(mode)&&!chapter)return stageBadge(w);
    if(mode==='due'||mode==='daily_srs'&&!C.isFresh(w))return tagText(chapter?'本课复习':'到期复习','review');
    if(chapter)return tagText(scope(mode)?'本课新词':mode.startsWith('book:')?'本课':B.number(chapter));
    if(plan.book)return tagText('备考补充','review');
    return w.entry?stageBadge(w):tagText(C.label(w));
  }
  function end(mode){
    const day=current(),u=B.units.get(day.book);
    if(mode==='daily_srs'||mode==='new_today'){
      const leftover=u&&P.strict(day)?C.stats(B.deck(u)).left:0;
      const detail=leftover?'本课还有 '+leftover+' 个新词。可以今天加学，也可以下次继续。':u&&P.strict(day)?'本课每张卡都已学过。':'';
      return {heading:mode==='daily_srs'?'这轮单词已完成':'今日新词已学完',
        note:`今天学了 ${state.stats.todayNewCount} 个新词，共刷词 ${state.stats.todayCount} 次。${detail}`,
        action:action('回今日计划','data-pl-deck="daily_srs"','ac-btn solid')};
    }
    const volume=P.fromMode(mode);
    return {heading:mode==='due'?'暂时没有到期词':volume?'本册词卡已刷完':'当前分组暂无词条',
      note:mode==='due'?'到期时会自动加入每日复习。':volume?'同一张卡在各册共用复习进度。':'可以换个词包，或到词库添加自己的单词。',
      action:action('回到每日背词','data-pl-deck="daily_srs"','ac-btn solid')};
  }
  function description(mode,day){
    const u=unitFor(mode),vol=P.fromMode(mode),v=B.units.get(day.book);
    const session=u||vol;
    if(session){
      const role=u?practiceRole(u):vol.role,t=u?u.t:vol.t;
      const stats=C.stats(u?B.deck(u):vol.deck);
      return {t,role,kicker:'自由练习 · '+(u?'本课':'整册'),heading:u?P.title(u,role):P.volumeName(t,role),sub:u?u.zh:B.roles[role],
        progress:'记得 '+stats.known+' / '+stats.total+' 词',seen:stats.known,total:stats.total,source:u?.id||t.id};
    }
    if(!scope(mode)){
      const key=select().selectedOptions[0]?.textContent;
      return {kicker:'自由练习',heading:key||'自选词包',sub:day.book?'每日教材 · '+P.dayLabel(day):'今日计划仍按备考阶段安排'};
    }
    if(v){
      const st=P.stats(v),pub=B.press.get(day.bookRef);
      return {t:v.t,kicker:(pub?'每日专题':P.strict(day)?'每日教材':'教材与备考')+' · '+B.roles[day.bookRole],
        heading:P.dayLabel(day),
        sub:pub?pub.study[day.bookStep][0]:v.zh,
        progress:'本课学过 '+st.seen+' / '+st.total+' 词',seen:st.seen,total:st.total,
        source:pub?.id||v.id,role:pub?day.bookStep+1:day.bookRole};
    }
    const stage=day.stage,st=C.stats(C.stageMap.get(stage)),i=STAGE_ORDER.indexOf(stage);
    return {kicker:'每日计划 · TOPIK 备考',heading:examTitle(i),
      sub:B.active()?'本系列已学完，可换一本教材':'可跟随世宗、延世等 114 册教材',
      seen:st.known,total:st.total,progress:'阶段记得 '+st.known+' / '+st.total+' 词'};
  }
  function summary(info,plan){
    const {t,kicker,heading,sub,source,role,seen,total,progress}=info;
    return `<div class="pl-heading">
      ${t?cover(t):plainIcon()}
      <div class="pl-identity"><span>${esc(kicker)}</span><strong>${esc(heading)}</strong></div>
      ${change(plan.book?'换教材':'选教材')}</div>
      <div class="pl-caption">${source?openBook(esc(sub)+' '+next(),source,role,'','ac-link pl-to-book'):`<span>${esc(sub)}</span>`}
       ${progress?`<span class="pl-numeric">${esc(progress)}</span>`:''}</div>
      ${total?meter(seen,total):''}`;
  }
  function nextLabel(plan){
    const st=P.status(plan);
    if(!st)return '';
    const {ready,left,next:u,p,role,step}=st;
    if(ready)return u?'下次 · '+(p?'专题 '+(step+2):P.title(u,role)):'系列已学完，下次回到备考计划';
    if(B.pace()==='quick')return '交一题本课主练习，下个学习日进一课';
    if(B.pace()==='mark')return p?'标记专题完成，下个学习日再前进':'标记本册已读，下个学习日再前进';
    return '本课还剩 '+[left.terms?left.terms+' 个新词':'',left.questions?left.questions+' 道主练习':''].filter(Boolean).join('、');
  }
  function shortcuts(plan,mode){
    const st=P.status(plan);
    const free=unitFor(mode),vol=P.fromMode(mode);
    if((free||vol)&&!scope(mode)){
      const role=free?practiceRole(free):vol.role,t=free?.t||vol.t;
      return `<div class="pl-cross"><span class="pl-study-note">自由练习计入今日刷词，不会切换每日教材。</span>
        ${openBook('打开教材 '+next(),free?.id||t.id,role,'words')}
        ${action('加入每日计划 '+next(),`data-pl-pick="${free?.id||t.id}" data-pl-role="${role}"`)}</div>`;
    }
    if(!st)return '';
    const {u,role}=st,stat=C.stats(P.course(plan).deck);
    return `<div class="pl-cross"><b>${esc(nextLabel(plan))}</b>
      <div>${openBook(st.p?'配套书目录':'本课目录',u.t.id,role)}${action('整册练词 '+stat.known+'/'+stat.total,`data-pl-whole="${u.t.id}" data-pl-role="${role}"`)}
      ${action('语法 '+icon('next'),'data-dy-go="grammar"')}${action('阅读 '+icon('next'),'data-dy-go="reading"')}</div></div>`;
  }
  function render(mode=select().value,remaining=studyQueue.length){
    const plan=current(),u=B.units.get(plan.book),temp=unitFor(mode);
    if(!temp){practiceId=undefined;roleChoice=undefined}
    options(plan,temp,P.fromMode(mode));
    const d=description(mode,plan);
    $('plan-source').innerHTML=summary(d,plan);
    const chapter=$('pl-chapter'),tabs=$('plan-modes');
    const words=Daily.remainingWords(plan);
    chapter.textContent=u?'本课 '+u.words.length:'新词 '+words.fresh;
    chapter.dataset.plDeck=u?'lesson':'new_today';
    tabs.querySelector('[data-pl-deck=due]').textContent='复习 '+words.due;
    const today=tabs.querySelector('[data-pl-deck=daily_srs]');
    const pending=mode==='daily_srs'?remaining:words.fresh+words.due;
    today.textContent=(scope(mode)?'今日 ':'回今日 ')+pending;
    today.setAttribute('aria-label','今日计划，待学 '+pending+' 张');
    const selected=temp&&temp.id===plan.book&&practiceRole(temp)===plan.bookRole?'lesson':mode;
    for(const b of tabs.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.plDeck===selected));
    tabs.querySelector('label').classList.toggle('pl-on',!scope(mode)&&selected!=='lesson');
    $('btn-shuffle-session').disabled=remaining<2;
    const more=Math.min(5,P.room(plan)),button=$('btn-more-new');
    button.hidden=mode!=='daily_srs'&&mode!=='new_today'||!more||!remaining;
    button.textContent='+ 加学 '+more+' 词';
    $('pl-related').innerHTML=shortcuts(plan,mode);
  }
  function enter(){
    const mode=select().value;
    // Words may have been added, starred or filtered on another tab.
    if(['starred','custom','filtered'].includes(mode)||!studyQueue.length&&['daily_srs','due'].includes(mode)&&P.due().length)
      buildStudyQueue(false,{preserveCurrent:true,keepOrder:true});
    else renderFlashcard();
  }
  function settings(){
    const d=current(),u=B.units.get(d.book);
    $('pl-settings').innerHTML=`<div class="ac-spread"><b>${u?esc(P.dayLabel(d)):'每日计划 · TOPIK 备考'}</b>
      ${change(u?'换教材':'选教材')}</div>
      <p>${u?(P.strict(d)?'新词只学本课，语法和阅读按课安排。':'本课优先，余量用备考内容补足。'):'选择一本教材，让单词、语法和阅读跟着课次走。'}</p>`;
    $('setting-track').disabled=P.strict(d);
  }
  function homeLine(day){
    const u=B.units.get(day.book);
    if(!u)return '';
    const left=P.status(day);
    return `<div class="pl-schedule"><span>${esc(nextLabel(day))}</span>
      ${openBook((left.ready?'查看本课':'进入本课')+' '+next(),day.bookRef||u.id,day.bookRef?day.bookStep+1:day.bookRole)}</div>`;
  }

  function choose(t,role,id){
    const day=current();
    role=t.books.find(b=>b.role===role)?.role||preferred(t,day);
    const u=B.units.get(id);
    id=u?.t===t&&B.included(u,role)?id:P.position(t,role,day);
    view.section='course';view.track=t.id;view.role=role;view.id=id;
    view.ref=undefined;view.step=undefined;
    draw();
  }
  function preferred(t,d){
    if(B.units.get(d.book)?.t===t)return d.bookRole;
    const places=B.current().places;
    const latest=t.books.filter(b=>places?.[P.volumeKey(t,b.role)])
      .sort((a,b)=>places[P.volumeKey(t,b.role)].at-places[P.volumeKey(t,a.role)].at)[0];
    const recent=B.current().last;
    const opened=B.units.get(recent?.id)?.t===t?recent.role:null;
    return latest?.role||opened||t.books[0].role;
  }
  function resumeCard(u,role,heading){
    return action(`${cover(u.t)}<span><small>${heading} · ${B.roles[role]}</small>
      <b>${esc(P.title(u,role))}　${esc(u.zh)}</b></span>${next()}`,
      `data-pl-open="${u.id}" data-pl-role="${role}"`,'pl-resume');
  }
  function seriesRow(m,day){
    const t=m.tracks[0],count=m.tracks.reduce((sum,x)=>sum+x.books.length,0);
    return `<section class="pl-group" data-series="${t.s}">
      <div class="pl-heading">${cover(t)}<div class="pl-identity"><strong>${m.name}</strong>
        <span>${m.tag} · ${count} 册</span></div>
        <span class="pl-level">${m.range}</span></div>
      <div class="pl-volumes">${m.tracks.map(x=>{
        const r=preferred(x,day),v=P.volume(x,r),stats=C.stats(v.deck);
        const active=B.units.get(day.book)?.t===x;
        return action(`<b>${x.v}${x.s==='R'||x.s==='G'?' 册':''}</b>
          <small>${stats.known} / ${stats.total}</small>${meter(stats.known,stats.total)}`,
          `data-pl-open="${x.id}" aria-label="${m.name} ${x.v}，记得 ${stats.known} / ${stats.total} 词" ${active?'aria-current="true"':''}`,'pl-volume');
      }).join('')}</div></section>`;
  }
  function library(day){
    const last=B.current().last,prev=B.units.get(last?.id),u=B.units.get(day.book);
    return `<div class="bk-search"><input id="pl-query" type="search" aria-label="搜索教材或课次" autocomplete="off" placeholder="搜 4B 第9课、新延世 6-2 或书号"></div>
      <div id="pl-results" class="pl-results" hidden></div>
      <div id="pl-browse">
        ${day.bookRef?topicResume(day):u?resumeCard(u,day.bookRole,'今日教材'):''}
        ${prev&&(prev!==u||last.role!==day.bookRole)?resumeCard(prev,last.role,'上次打开'):''}
        <p class="pl-explain">选册次，再选分册和课次。数字是每册记得的词卡数，跨课重复只算一次。只背词不会更换每日教材。</p>
        ${Object.values(B.series).map(m=>seriesRow(m,day)).join('')}
        ${action('延世总目与专项教材 '+next(),'data-pl-nav="press"','pl-resume pl-more')}
        <p class="pl-explain">也可以到教材的专题页，点「设为每日教材」。</p></div>`;
  }
  function topicResume(d){
    const p=B.press.get(d.bookRef);
    return action(`${plainIcon('book')}<span><small>每日专题 · ${esc(p.zh)}</small>
      <b>${esc(p.study[d.bookStep][0])}</b></span>${next()}`,
      'data-pl-topic','pl-resume');
  }
  function special(){
    return `<div class="bk-search"><input id="pl-query" type="search" aria-label="搜索专题教材" autocomplete="off" placeholder="搜 商务、时事、大学韩语 或书号"></div>
      <div class="pl-cats">${categories.map(cat=>action(BookUI.topicCategories[cat],
        `data-pl-cat="${cat}" aria-pressed="${view.cat===cat}"`,'pl-role')).join('')}</div>
      <p class="pl-explain">按出版目录选专题，配合书架里内容相近的词卡、语法与阅读。听力仍可自选。</p>
      <div id="pl-results" class="pl-results"></div>`;
  }
  function topicHit({p,step}){
    const d=current(),pos=step??P.topicPosition(p,d),active=d.bookRef===p.id;
    return action(`${plainIcon('book')}<span>
      <small>${BookUI.topicCategories[p.cat]} · ${p.study.length} 项${active?' · 今日教材':''}</small>
      <b>${esc(p.zh)}</b><small>${esc(BookUI.topicLabel(p,pos))}　${esc(p.study[pos][0])}</small></span>${next()}`,
      `data-pl-topic="${p.id}" data-pl-step="${pos}"`,'pl-result');
  }
  function search(){
    const text=$('pl-query').value.trim(),out=$('pl-results');
    const special=view.section==='special';
    if(!special){
      out.hidden=!text;$('pl-browse').hidden=!!text;
      if(!text){out.innerHTML='';return}
    }
    const hits=special?BookUI.findTopics(text,view.cat):BookUI.findBooks(text,true);
    out.innerHTML=`<div class="ac-spread"><p role="status">${hits.length?'找到 '+hits.length+' 项':'未找到，试试书名或课号'}</p>
     ${text||special&&view.cat!=='all'?action('清除','data-pl-clear'):''}</div>
     ${hits.slice(0,view.shown).map(row=>{
       if(row.p)return topicHit(row);
       const {t,u,role}=row;
       const book=t.books.find(b=>b.role===role);
       return action(`${cover(t)}<span><small>${esc(P.volumeName(t,role))} · ${B.roles[role]}${u?' · '+B.number(u):''}</small>
         <b>${esc(u?u.zh:book.title)}</b><small>${esc(u?u.alt?.[role]||u.ko:book.isbn)}</small></span>${next()}`,
         `data-pl-open="${u?.id||t.id}" data-pl-role="${role}"`,'pl-result');
     }).join('')}
     ${hits.length>view.shown?action('更多结果','data-pl-more','ac-btn'):''}
     ${action('也可查延世总目 '+next(),'data-pl-nav="press"','ac-link pl-more')}`;
  }
  function modes(){
    const opts=(from,val)=>Object.entries(from).map(([k,name])=>`<option value="${k}" ${val===k?'selected':''}>${name}</option>`).join('');
    return `<div class="pl-policy">
      <label>练习范围<select id="pl-mode">${opts({lesson:'跟着本课',mix:'备考补足'},view.mode)}</select></label>
      <label>进下一课<select id="pl-pace">${opts(paceNames,view.pace)}</select></label></div>
      <p id="pl-description" class="pl-explain">${descriptionOfMode()}</p>`;
  }
  function descriptionOfMode(){
    const advance=view.pace==='mark'?'手动标记后前进。':view.pace==='quick'?'交一题本课主练习就可前进。':'学过本课词卡，交齐主练习再前进。';
    return (view.mode==='lesson'?'新词只学本课，保留全库到期复习。':'优先学本课，再用备考内容补足。')+advance;
  }
  function bookPage(d){
    const t=B.tracks.get(view.track),v=P.volume(t,view.role),m=B.series[t.s];
    const stats=C.stats(v.deck),b=t.books.find(b=>b.role===view.role);
    return `<div class="pl-detail" data-series="${t.s}">
      <div class="pl-heading">${cover(t)}
        <div class="pl-identity"><strong>${esc(P.volumeName(t,view.role))}</strong>
          <span>记得 ${stats.known} / ${stats.total} 词 · 已读 ${B.tally(t,view.role)} / ${v.list.length} 课</span></div>
        ${action('整册练词','data-pl-volume','ac-link pl-change')}</div>
      <div class="pl-roles" role="group" aria-label="选择分册">
        ${t.books.map(x=>action(B.roles[x.role],`data-pl-edition="${x.role}" aria-pressed="${view.role===x.role}"`,'pl-role')).join('')}</div>
      ${m.tracks.length>1?`<div class="pl-booknav"><label>册次 <select id="pl-volume" aria-label="切换册次">${m.tracks.map(x=>`<option value="${x.id}" ${t===x?'selected':''}>${x.v}</option>`).join('')}</select></label>
        <span>ISBN ${b.isbn}</span></div>`:''}
      ${modes()}
      <div class="ac-spread pl-subheading"><h3>选择起点</h3><span>学过 / 本课词卡</span></div>
      <div class="pl-lessons">${v.list.map(u=>{
        const n=P.stats(u),now=u.id===d.book&&d.bookRole===view.role;
        return action(`<span class="pl-no">${u.no?B.pad(u.no):'入门'}</span>
          <span><b>${esc(u.zh)}${now?'<em>今日</em>':B.marked(u,view.role)?'<em>已读</em>':''}</b>
          <small lang="ko">${esc(u.alt?.[view.role]||u.ko)}</small></span>
          <span class="pl-mini">${n.seen}/${n.total}${meter(n.seen,n.total)}</span>`,
          `data-pl-lesson="${u.id}" aria-pressed="${u.id===view.id}"`,'pl-pick-row');
      }).join('')}</div>
      </div>`;
  }
  function topicPage(){
    const p=B.press.get(view.ref);
    return `<div class="pl-heading">${plainIcon('book')}<div class="pl-identity">
       <strong>${esc(p.zh)}</strong><span>${esc(p.title)}</span></div></div>
       <p class="pl-explain">按专题顺序学配套课。下方列出对应的书架单元和词卡进度。</p>${modes()}
       <div class="pl-lessons">${p.study.map(([title,id],i)=>{
         const u=B.units.get(id),n=P.stats(u);
         return action(`<span class="pl-no">${B.pad(i+1)}</span><span><b>${esc(title)}${B.sectionRead(p,i)?'<em>已读</em>':''}</b><small>${B.label(u)} · ${esc(u.zh)}</small></span>
           <span class="pl-mini">${n.seen}/${n.total}${meter(n.seen,n.total)}</span>`,
           `data-pl-step="${i}" aria-pressed="${view.step===i}"`,'pl-pick-row');
       }).join('')}</div>`;
  }
  function selectFoot(){
    const u=B.units.get(view.id),word=C.stats(B.deck(u)),p=B.press.get(view.ref),d=current();
    const t=u.t,b=t.books.find(x=>x.role===view.role),page=BookUI.pageInfo(u,b);
    const here=d.book===view.id&&d.bookRole===view.role&&d.bookRef===view.ref&&d.bookStep===view.step;
    const note=here?'更新每日计划':'设为每日教材';
    const title=p?BookUI.topicLabel(p,view.step)+'　'+p.study[view.step][0]:B.number(u)+'　'+u.zh;
    return `<div class="pl-chosen" aria-live="polite">
      <div><strong>${esc(title)}</strong>${!p&&page?`<span>${esc(page)}</span>`:''}</div>
      <small>${p?'配套 '+B.label(u)+' · ':''}${word.left} 个未学词${p?'':' · 主练习 '+u.task.g.length+' 道语法、1 篇阅读 · 另有加练'}</small></div>
      <div class="pl-actions">${action('只背本课','data-pl-single','ac-btn')}
        ${action(note+' '+icon('arrow'),'data-pl-apply','ac-btn solid')}</div>`;
  }
  function pathPage(d){
    return `<p class="pl-explain">按备考阶段练单词、语法和阅读。切换后暂停跟书，保留教材记录和当天已答的题。</p>
     <div class="pl-lessons">${STAGE_ORDER.map((n,i)=>{
       const stats=C.stats(C.stageMap.get(n));
       return action(`<span class="pl-no">${B.pad(i+1)}</span><span><b>${prepLabels[i]}</b><small>${esc(STAGE_META[n].desc)}</small></span>
        <span class="pl-mini">${stats.known}/${stats.total}${meter(stats.known,stats.total)}</span>`,
        `data-pl-stage="${n}" aria-pressed="${view.path===n}"`,'pl-pick-row');
     }).join('')}</div>`;
  }
  function heading(){
    const t=B.tracks.get(view.track);
    const name=view.ref?B.press.get(view.ref).zh:
      P.volumeName(t,view.role)+(t.s==='G'||t.s==='R'?'':' · '+B.roles[view.role]);
    const pace=view.mode==='lesson'?'跟着本课':'备考补足';
    return `<button type="button" data-pl-config aria-label="${esc(name)}，调整分册和每日安排">
      <b>${esc(name)}</b><small>${pace} · ${paceNames[view.pace]}　调整 ↑</small></button>`;
  }
  function draw(){
    const day=current(),root=['library','special','path'].includes(view.section);
    const tabs=root?`<div class="pl-tabs">${action('教材 114 册',`data-pl-tab="library" aria-pressed="${view.section==='library'}"`,'')}
      ${action('专项 '+topics.length,`data-pl-tab="special" aria-pressed="${view.section==='special'}"`,'')}
      ${action('TOPIK 备考',`data-pl-tab="path" aria-pressed="${view.section==='path'}"`,'')}</div>`:'';
    dialog.innerHTML=`<div class="pl-dialog-head">
      <div class="ac-spread">${root?'<span></span>':action('‹ 返回','data-pl-back')}
        <h2 id="pl-dialog-title" tabindex="-1" autofocus>${root?'每日学习来源':heading()}</h2>${action('关闭','data-pl-close')}</div>${tabs}</div>
      <div class="pl-window" id="pl-scroll">
       ${view.section==='library'?library(day):view.section==='special'?special():view.section==='path'?pathPage(day):view.section==='course'?bookPage(day):topicPage()}</div>
      ${root&&view.section!=='path'?'':`<div class="pl-dialog-foot">${view.section==='path'?action('按选定阶段备考 '+icon('arrow'),'data-pl-use-stage','ac-btn solid'):selectFoot()}</div>`}`;
    const box=$('pl-scroll');
    if(dialog.open)$('pl-dialog-title').focus({preventScroll:true});
    if(view.section==='library'&&view.query||view.section==='special'){
      $('pl-query').value=view.query;search();
    }
    box.scrollTop=root?view.offset:0;
    const last=dialog.querySelector('.pl-pick-row[aria-pressed=true]');
    if(last&&view.section!=='library'){
      const a=last.getBoundingClientRect(),r=box.getBoundingClientRect();
      if(a.top>r.bottom-15)box.scrollTop+=Math.max(0,a.top-r.top-r.height*.6);
    }
  }
  function picked(u,role,i){
    view.id=u.id;view.role=role;view.step=i;
    for(const b of dialog.querySelectorAll('.pl-pick-row')){
      b.setAttribute('aria-pressed',String(i!=null?+b.dataset.plStep===i:b.dataset.plLesson===view.id));
    }
    dialog.querySelector('.pl-dialog-foot').innerHTML=selectFoot();
  }

  function open(id,role,stage){
    if(dialog?.open)return;
    const d=current();
    view={section:'library',parent:'library',cat:'all',mode:B.mode(),pace:B.pace(),path:stage||d.stage,shown:24,offset:0,query:''};
    if(!$('modal-settings').classList.contains('hidden'))$('btn-close-settings').click();
    KoreanAudio.stop();
    dialog=document.createElement('dialog');
    dialog.id='plan-picker';
    dialog.setAttribute('aria-labelledby','pl-dialog-title');
    document.body.append(dialog);
    const self=dialog;
    self.onclose=()=>{
      self.remove();
      if(dialog===self){dialog=null;document.documentElement.classList.remove('pl-lock')}
    };
    self.onclick=handle;
    self.onchange=e=>{
      const field=e.target;
      if(field.id==='pl-pace'||field.id==='pl-mode'){
        view[field.id==='pl-pace'?'pace':'mode']=field.value;
        $('pl-description').textContent=descriptionOfMode();
        $('pl-dialog-title').innerHTML=heading();
      }else if(field.id==='pl-volume')choose(B.tracks.get(field.value),view.role);
    };
    self.oninput=e=>{
      if(e.target.id==='pl-query'){view.shown=24;view.query=e.target.value;search()}
    };
    document.documentElement.classList.add('pl-lock');
    const u=B.units.get(id),t=u?.t||B.tracks.get(id);
    if(t)choose(t,role,u?.id);
    else if(id==='topic'&&d.bookRef)showTopic(d.bookRef,d.bookStep);
    else if(B.press.get(id)?.study){view.parent='special';showTopic(id,+role-1)}
    else {if(id==='path')view.section='path';draw()}
    self.showModal();
    if(view.section!=='library')draw();
  }
  function showTopic(ref,step){
    const p=B.press.get(ref);
    if(!B.topicValid(p,step))step=P.topicPosition(p,current());
    const u=B.units.get(p.study[step][1]);
    Object.assign(view,{section:'topic',id:u.id,role:B.roleOf(u),step,ref});
    draw();
  }
  function apply(){
    const stage=view.section==='path',u=B.units.get(view.id),source=activeTab;
    dialog.close();
    if(stage){
      state.settings.path=view.path;
      B.follow(null);
    }else{
      B.setPace(view.pace);
      B.follow(u,view.role,view.ref,view.step,view.mode);
    }
    if(source==='books'||source==='course')switchTab('home');
    else if(source==='grammar'||source==='reading')DailyUI.open(source);
    else if(source==='home')Academy.home();
    window.scrollTo(0,0);
    showTinyNotice(stage?'已按备考阶段安排，教材进度已保留':'今日计划已更新 · '+P.dayLabel(current()));
  }
  function handle(e){
    const button=e.target.closest('button');
    if(!button){
      if(e.target===dialog){
        const r=dialog.getBoundingClientRect();
        if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
      }
      return;
    }
    e.stopPropagation();
    const q=button.dataset;
    if('plClose' in q)dialog.close();
    else if('plConfig' in q){
      $('pl-scroll').scrollTop=0;
      const active=dialog.querySelector('.pl-role[aria-pressed=true]')||$('pl-mode');
      if(!e.detail)active?.focus({preventScroll:true});
    }
    else if('plBack' in q){view.section=view.parent;draw()}
    else if(q.plTab){
      Object.assign(view,{parent:q.plTab,section:q.plTab,shown:24,offset:0,query:'',cat:'all'});
      draw();
    }
    else if('plClear' in q||q.plCat){
      if('plClear' in q)$('pl-query').value=view.query='';
      view.cat=q.plCat||'all';view.shown=24;
      for(const b of dialog.querySelectorAll('[data-pl-cat]'))b.setAttribute('aria-pressed',String(b.dataset.plCat===view.cat));
      search();
    }
    else if('plMore' in q){view.shown+=24;search()}
    else if(q.plNav){dialog.close();switchTab('books',q.plNav)}
    else if(q.plOpen){
      view.offset=$('pl-scroll').scrollTop;
      const u=B.units.get(q.plOpen);
      choose(u?.t||B.tracks.get(q.plOpen),q.plRole,u?.id);
    }else if('plTopic' in q){
      view.offset=$('pl-scroll').scrollTop;
      const d=current();
      showTopic(q.plTopic||d.bookRef,q.plTopic?+q.plStep:d.bookStep);
    }
    else if(q.plEdition){
      const t=B.tracks.get(view.track),u=B.units.get(view.id);
      const saved=B.current().places?.[P.volumeKey(t,q.plEdition)];
      choose(t,q.plEdition,saved?.id||(B.included(u,q.plEdition)?u.id:undefined));
    }else if(q.plStage){
      view.path=+q.plStage;
      for(const b of dialog.querySelectorAll('[data-pl-stage]'))b.setAttribute('aria-pressed',String(button===b));
    }else if(q.plLesson)picked(B.units.get(q.plLesson),view.role);
    else if('plStep' in q){
      const step=+q.plStep,p=B.press.get(view.ref),u=B.units.get(p.study[step][1]);
      picked(u,B.roleOf(u),step);
    }else if('plUseStage' in q||'plApply' in q)apply();
    else if('plSingle' in q){dialog.close();practice(B.units.get(view.id),view.role)}
    else if('plVolume' in q){dialog.close();whole(B.tracks.get(view.track),view.role)}
  }
  function init(){
    document.addEventListener('click',e=>{
      const b=e.target.closest('button');
      if(!b||b.disabled)return;
      const q=b.dataset;
      if('plPick' in q)open(q.plPick,q.plRole);
      else if('plAmount' in q)$('btn-settings').click();
      else if(q.plWhole)whole(B.tracks.get(q.plWhole),q.plRole);
      else if(q.plDeck){
        const d=current();
        if(q.plDeck==='lesson'&&d.book)practice(B.units.get(d.book),d.bookRole);
        else use(q.plDeck);
      }
    });
  }
  return {init,render,enter,settings,practice,practiceRole,change,extra,tag,end,homeLine,nextLabel,consumes,open,examTitle,prepLabels};
})();
