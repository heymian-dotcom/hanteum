// The short volume check has its own answers. It never advances a daily plan,
// changes SRS ratings, or marks a book read just for finishing a test.
window.BookReview=(()=>{
  'use strict';
  const B=Books,C=Curriculum;
  const key=(t,role)=>t.id+'/'+role;
  const fromRoute=id=>typeof id==='string'&&id.startsWith('test')?B.tracks.get(id.slice(4)):null;
  const get=(t,role)=>B.current().checks?.[key(t,role)];
  const hasAnswer=q=>Number.isInteger(q.pick);
  const score=list=>list.filter(q=>q.pick===0).length;
  const choose=a=>a[Math.floor(Math.random()*a.length)];
  const shuffle=list=>{
    const a=[...list];
    for(let n=a.length-1;n>0;n--){const i=Math.floor(Math.random()*(n+1));[a[i],a[n]]=[a[n],a[i]]}
    return a;
  };
  function make(t,role){
    const lessons=B.bookUnits(t,role),queue=shuffle(lessons);
    const pool=lessons.flatMap(B.deck),seen=new Set();
    const take=()=>{if(!queue.length)queue.push(...shuffle(lessons));return queue.pop()};
    const items=[];
    for(const part of ['w','w','w','w','g','g','g','r','r','r']){
      const u=take();
      if(part==='w'){
        const words=B.deck(u),w=shuffle(words).find(w=>!seen.has(w.ko))||choose(words);
        const distractors=CourseUI.choices(w,pool,B.meaning(u,w)).others.slice(0,3);
        seen.add(w.ko);
        items.push({lesson:u.id,words:[w,...distractors].map(x=>x.id),order:shuffle([0,1,2,3])});
      }else{
        const all=B.ids(u,part==='r'?'reading':'grammar'),left=all.filter(k=>!seen.has(k)),opts=left.length?left:all;
        const id=choose(opts.filter(k=>B.answered(k)?.pick>0))||choose(opts);
        seen.add(id);
        items.push({id,order:shuffle([0,1,2])});
      }
    }
    return {items,index:0};
  }
  function save(t,role,run){
    const checks=B.current().checks??={},id=key(t,role);
    run.at=Math.max(Date.now(),(checks[id]?.at||0)+1);
    checks[id]=run;
    saveState();
  }
  function validate(id,data){
    if(!Number.isSafeInteger(data?.at)||data.at<=0||!Number.isInteger(data.index)||!Array.isArray(data.items))return;
    const [track,role]=id.split('/'),t=B.tracks.get(track);
    if(!t||id!==key(t,role)||!t.books.some(b=>b.role===role))return;
    const items=[],index=data.index;
    if(!data.items.length||data.items.length>10||index<0||index>data.items.length)return;
    for(const q of data.items){
      const answer=B.ourQuestion(q?.id),u=B.units.get(answer?.book||q?.lesson);
      if(!u||u.t!==t||!B.included(u,role))return;
      const n=answer?3:4;
      if(!Array.isArray(q.order)||q.order.length!==n||new Set(q.order).size!==n||q.order.some(k=>!Number.isInteger(k)||k<0||k>=n))return;
      const row={order:[...q.order]};
      if(answer)row.id=answer.id;
      else{
        if(!Array.isArray(q.words)||q.words.length!==4||new Set(q.words).size!==4||!q.words.every(k=>C.byId.has(k)))return;
        if(!B.deck(u).some(w=>w.id===q.words[0]))return;
        row.lesson=u.id;row.words=[...q.words];
      }
      if(q.pick!==undefined){
        if(!hasAnswer(q)||q.pick<0||q.pick>=n||items.length>index)return;
        row.pick=q.pick;
      }else if(items.length<index)return;
      items.push(row);
    }
    const previous=data.previous;
    return {at:data.at,index,items,...(Number.isInteger(previous)&&previous>=0&&previous<=10?{previous}:{})};
  }
  function merge(out,src){
    for(const [id,test] of Object.entries(src.checks||{})){
      if(out.checks?.[id]?.at>=test?.at)continue;
      const valid=validate(id,test);
      if(valid)(out.checks??={})[id]=valid;
    }
  }
  function question(q){
    if(q.words){
      const [w,...rest]=q.words.map(id=>C.byId.get(id));
      const u=B.units.get(q.lesson),zh=B.meaning(u,w)||w.zh,extra=B.paired(w,zh);
      const line=extra?extra.slice(1):[w.exKo,w.exZh];
      return {type:'词义 · '+u.zh,part:'words',u,text:w.ko,hint:extra?extra[1]:C.cue(w),
        choices:[zh,...rest.map(x=>x.zh)],why:line.filter(Boolean).join('　'),clip:C.audio(w)};
    }
    const item=B.ourQuestion(q.id),u=B.units.get(item.book),choices=item.choices;
    if(B.grammar.has(q.id)){
      const g=B.variants.get(q.id)[0],sentence=item.examples[0].ko;
      return {u,choices,type:'语法',part:'grammar',text:g.sentence,hint:g.zh,why:sentence+'　'+g.why,clip:sentence};
    }
    const r=item.questions[0];
    return {u,choices,type:'阅读',part:'reading',passage:item.passage,text:r.promptKo,why:r.explain,clip:item.passage};
  }
  function summary(t,role,jump){
    const run=get(t,role),items=run?.items,over=items&&items.length===run.index;
    const status=!items?'词义 4 题 · 语法 3 题 · 阅读 3 题':over?
      (run.previous!=null?'首轮 '+run.previous+'/10 · 重练 ':'答对 ')+score(items)+'/'+items.length:
      '已答 '+items.filter(hasAnswer).length+' / '+items.length+' 题';
    return `<div class="bk-checkpoint ac-spread"><small>${status}</small>
      ${jump(items?over?'查看自测':'继续自测':'本册自测','test'+t.id,role,'','ac-btn')}</div>`;
  }
  function page(t,role,{jump,act,next,speak}){
    let run=get(t,role);
    if(!run){run=make(t,role);save(t,role,run)}
    const {items,index,previous}=run;
    const title=B.series[t.s].short+' '+t.v+' · '+B.roles[role];
    const header=`<div class="ac-spread bk-head">${jump('← 本册目录',t.id,role)}${jump('教材书架','shelf')}</div>
      <div class="bk-label">${esc(title)}</div>`;
    const item=items[index];
    if(!item){
      const missed=items.filter(q=>q.pick!==0);
      return header+`<article class="ac-sheet bk-practice bv-main">
        <span class="bk-label">${previous!=null?'首轮 '+previous+' / 10 · 错题重练':'本册自测'}</span>
        <h2>答对 ${score(items)} / ${items.length}</h2>
        <p class="bk-endnote ac-muted">本次为书内抽样练习，不折算 TOPIK 或学校成绩。${missed.length?'可先重练错题，再选一课复习。':'试着合上提示复述一段本册的内容。'}</p>
        <div class="ac-flex">${missed.length?act('重练 '+missed.length+' 题','data-bv="retry"','ac-btn solid'):''}
          ${act('重新抽 10 题','data-bv="new"','ac-btn')}${jump('回到本册',t.id,role)}</div>
      </article><h3 class="bk-head">本轮记录</h3>
      <div class="ac-sheet bk-list">${items.map((row,i)=>{
        const q=question(row);
        return jump(`<i class="bk-number ${row.pick===0?'done':''}">${row.pick===0?'✓':'×'}</i>
        <span><small>${i+1} · ${B.number(q.u)} · ${q.type}</small><b>${esc(q.passage?q.u.zh:q.text)}</b>
          <small>${row.pick===0?'':'所选 '+esc(q.choices[row.pick])+'　'}正确 · ${esc(q.choices[0])}</small></span>${next()}`,q.u.id,role,q.part,'bk-hit');
      }).join('')}</div>`;
    }
    const q=question(item),done=hasAnswer(item),correct=done&&item.pick===0;
    return header+`<article class="ac-sheet bk-practice bv-main">
      <div class="ac-spread"><h2>${previous!=null?'错题重练':'本册自测'}</h2><b>${index+1} / ${items.length}</b></div>
      <progress max="${items.length}" value="${index+Number(done)}" aria-label="本轮进度"></progress>
      <span class="bk-label">${q.type}</span>
      ${q.passage?`<p class="bk-passage" lang="ko">${esc(q.passage)}</p>`:''}
      <p class="bk-prompt" lang="ko">${esc(q.text)}</p>
      ${q.hint?`<p class="ac-muted">${esc(q.hint)}</p>`:''}
      <div class="ex-options">${item.order.map((n,i)=>act(`<span>${CIRCLED_NUMS[i]}　${esc(q.choices[n])}</span>${done?(n===0?'✓':item.pick===n?'×':''):''}`,
        `data-bv="pick" data-value="${n}" ${done?'disabled':''} data-result="${!done?'':n===0?'correct':item.pick===n?'wrong':''}"`,'bk-option')).join('')}</div>
      ${done?`<div class="dy-feedback ${correct?'':'dy-error'}" role="status">
        <b>${correct?'答对了':'正确答案 · '+esc(q.choices[0])}</b><p>${esc(q.why||q.choices[0])}</p>
        ${window.ClaudeUI?.button('这题再讲讲',()=>ClaudeUI.about.question({title:'本册自测',passage:q.passage,question:[q.text,q.hint].filter(Boolean).join('\n'),options:item.order.map(n=>q.choices[n]),answer:item.order.indexOf(0),pick:item.order.indexOf(item.pick),why:q.why}))??''}
        <div class="ac-spread">${speak(q.clip,'听示范')}
          ${act((index+1===items.length?'查看结果':'下一题')+' '+next(),'data-bv="next"','ac-btn solid')}</div>
        </div>`:''}
      <p class="bk-endnote ac-muted">答题进度自动保存。自测与每日任务、词卡记忆和已读标记分别记录。</p></article>`;
  }
  function act(b,current){
    const t=fromRoute(current.id),role=current.role,k=b.dataset.bv;
    if(!t||!k)return false;
    let run=get(t,role);
    // The page can still show a round that a reset or an import has replaced.
    if(!run)return true;
    const item=run.items[run.index];
    if(k==='pick'&&item&&!hasAnswer(item)&&item.order.includes(+b.dataset.value))item.pick=+b.dataset.value;
    else if(k==='next'&&item&&hasAnswer(item)){run.index++;window.holdTaps?.('[data-bv=pick],[data-bv=new],[data-bv=retry],[data-bk-open]')}
    else if(k==='new'&&!item)run=make(t,role);
    else if(k==='retry'&&!item&&run.items.some(q=>q.pick>0))run={previous:run.previous??score(run.items),index:0,
      items:run.items.filter(q=>q.pick>0).map(({pick,...q})=>({...q,order:shuffle(q.order)}))};
    else return true;
    save(t,role,run);
    KoreanAudio.stop();
    return true;
  }
  return {fromRoute,merge,summary,page,act,get,make,question,validate};
})();
