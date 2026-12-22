// One anchor for every lesson, independent of the selected book edition.
// Topic membership is for revision and does not convert anyone's course level.
'use strict';
window.BookTopicUI=({B,$,act,jump,speak,shelf,next,normalize,searchTerms})=>{
  const scope=B.themes;
  const labels={K:'世宗',Y:'新延世',C:'经典版',R:'阅读',G:'短期'};
  const rows=scope.guides.map(([title,ids,skill,ko,zh,ask,tip],i)=>{
    const units=ids.map(k=>B.units.get(k)),no=B.pad(i+1),read=skill[0]==='r';
    const series=[...new Set(ids.map(k=>k[0]))];
    return {title,ko,zh,ask,tip,units,no,i,read,series,num:Number(skill.slice(1))};
  });
  const entry=role=>rows.find(t=>t.no===role)||rows[Number(role)-1];
  const choose=role=>({id:'themes',role:entry(role)?.no});
  const done=t=>B.sectionRead(scope,t.i);
  const memo=t=>B.current().drafts[B.sectionKey(scope,t.i)]?.text||'';
  const progress=t=>t.units.filter(u=>u.t.books.some(b=>B.marked(u,b.role))).length;
  let what='',series='',only=false;
  function item(t){
    return jump(`<i class="bk-number ${done(t)?'done':''}">${done(t)?'✓':t.no}</i>
      <span><b>${esc(t.title)}</b><small>${t.series.map(k=>labels[k]).join(' · ')}</small>
      <small>已读 ${progress(t)} / ${t.units.length} 课${memo(t)?'　有笔记':''}</small></span>${next()}`,'themes',t.no,'','bk-hit');
  }
  function short(u){
    const t=rows[B.topicByLesson.get(u.id)];
    return jump(`<span>同话题 · ${esc(t.title)}</span>${next()}`,'themes',t.no,'','ac-link bt-short');
  }
  function matches(t,terms){
    const fields=t.fields??=[t.title,t.ko,t.zh,t.ask,t.tip,t.no,...t.series.map(k=>labels[k]),...t.units.flatMap(u=>[u.id,u.t.v,u.zh,u.ko,B.label(u),u.s==='K'?'KCC':'延世'])].map(normalize);
    return terms.every(k=>fields.some(f=>f.includes(k)));
  }
  function include(hits,terms){
    if(!terms.some(t=>t.includes('话题')||t.includes('主题')||t.includes('跨书')))return;
    const words=terms.map(k=>k.replace(/跨书|主题|话题/gu,'')).filter(Boolean);
    if(!words.length){
      hits.push({score:0,html:jump('<span><b>按话题找课</b><small>跨书练习 · 52 个话题</small></span>'+next(),'themes','','','bk-hit')});return;
    }
    for(const t of rows)if(matches(t,words))hits.push({score:0,html:item(t)});
  }
  function list(){
    return `<div class="ac-spread bk-head">${shelf()}${jump('教材填空','forms')}</div>
      <div class="ac-spread"><h2>按话题找课</h2><span class="bk-label">已练 ${B.sectionsDone(scope)} / ${rows.length}</span></div>
      <p class="ac-muted bk-endnote">记得话题就能找到对应课次。选两套书对照，再挑战一次实际对话或写作。话题顺序供复习使用，各课程级别独立。</p>
      <div class="bk-search"><input id="bt-query" aria-label="搜索跨书话题" placeholder="搜退换货、图表、면접…" type="search" autocomplete="off" value="${esc(what)}"></div>
      <div class="ac-spread bt-toolbar"><select id="bt-series" aria-label="话题所属系列">${Object.entries({'':'全部教材',...labels}).map(([k,title])=>`<option value="${k}" ${k===series?'selected':''}>${title}</option>`).join('')}</select>
      <label class="bk-check"><input id="bt-only" type="checkbox" ${only?'checked':''}> 只看未完成</label></div>
      <section id="bt-results"></section>`;
  }
  function search(){
    const box=$('bt-results');
    if(!box)return;
    const words=searchTerms(what);
    const selected=rows.filter(t=>(!series||t.series.includes(series))&&(!only||!done(t))&&matches(t,words));
    box.innerHTML=`<div class="ac-spread"><p role="status" class="ac-muted bk-endnote">${selected.length} 个话题 · ${selected.reduce((n,t)=>n+t.units.length,0)} 课</p>
      ${what||only||series?act('显示全部','data-bt-reset'):''}</div><div class="ac-sheet bk-list">${selected.map(item).join('')}</div>`;
  }
  function lessons(t){
    return t.series.map(k=>{
      const members=t.units.filter(u=>u.s===k).sort((a,b)=>a.index-b.index);
      return `<h3 class="bt-sub">${B.series[k].name} <span>${members.length} 课</span></h3>
        <div class="ac-sheet bk-list">${members.map(u=>{
          const passed=u.t.books.some(b=>B.marked(u,b.role));
          const active=B.current().last?.id===u.id;
          const role=B.roleOf(u,active?B.current().last.role:null);
          return jump(`<span><small>${B.label(u)}${passed?' · 已读':''}${active?' · 上次学习':''}</small>
          <b>${esc(u.zh)}</b><span lang="ko">${esc(u.ko)}</span></span>${next()}`,u.id,role,'','bk-hit');
        }).join('')}</div>`;
    }).join('');
  }
  function paper(t){
    const group=Exam.paper(t.read?'reading':'listening').find(g=>Number(g.questions[0].num)===t.num);
    const right=t.read?state.readingDone?.[group.id]?.correct:Exam.passed(group);
    const key=t.read?1794:1793;
    const step=BOOK_TOPIK[key].blocks.findIndex(([start,end])=>t.num>=start&&t.num<=end)+1;
    const range=t.num+(group.questions.length>1?'–'+group.questions.at(-1).num:'');
    return `<div class="bt-paper"><small>TOPIK II 纸笔训练 · 自编卷 · 按技能配题</small>
      <div class="ac-spread"><b>${t.read?'阅读':'选练听力'} ${range} · ${esc(group.title||group.type)}${right?' ✓':''}</b></div>
      <div class="ac-flex">${act('做这组题 '+next(),`data-bt-ex="${group.id}"`)}${jump('看题型提示','pub'+key,String(step))}</div></div>`;
  }
  function page(role){
    const t=entry(role);
    if(!t)return list();
    const nav=(i,label)=>rows[i]?jump(label,'themes',rows[i].no):'<span></span>';
    return `<div class="ac-spread bk-head">${jump('← 全部话题','themes')}${shelf()}</div>
      <div class="ac-spread"><span class="bk-label">跨书练习 ${t.no} / ${rows.length}</span>
        <label class="bk-check"><input type="checkbox" id="bt-done" ${done(t)?'checked':''}> 已完成</label></div>
      <h2 class="bt-title">${esc(t.title)}</h2>
      <div class="ac-spread bk-head"><p class="ac-muted">${t.series.length} 套 · 已读 ${progress(t)} / ${t.units.length} 课</p>${act('看对应课次 '+next(),'data-bt-lessons')}</div>
      <article class="ac-sheet bk-practice" id="bt-task">
        <h3 lang="ko">${esc(t.ko)}</h3><p>${esc(t.zh)}</p>
        <div class="ac-flex">${speak(t.ko,'听问题')}${Speaking.link(t.ko,t.zh)}</div>
        <p class="bk-prompt">${esc(t.ask)}</p>
        ${BookRecord.block('theme/'+t.no)}
        <details class="bk-mini" ${memo(t)?'open':''}><summary>回答要点 · 自动保存</summary>
        <textarea id="bt-draft" maxlength="300" rows="4" spellcheck="false" aria-label="话题要点" placeholder="限 300 字，可先记下韩文关键词">${esc(memo(t))}</textarea>
        ${window.ClaudeUI?.button('让 AI 老师批改',()=>ClaudeUI.about.draft({title:t.title,task:t.ko+'\n'+t.ask,box:$('bt-draft')}))??''}</details>
        <details class="bk-mini"><summary>答完再自查</summary><p>${esc(t.tip)}</p></details>
        ${paper(t)}
        <div class="ac-spread bp-nav">${nav(t.i-1,'← 上一题')}${jump('话题目录','themes')}${nav(t.i+1,'下一题 →')}</div>
      </article>
      <div id="bt-lessons"><h2>对应课次</h2><p class="ac-muted bk-endnote">按教材选一课。各书选题相近，课号与难度不必相同。课内按「同话题」可回到这里。</p>${lessons(t)}</div>`;
  }
  function click(d,cur){
    if(cur.id!=='themes')return false;
    if('btReset' in d){what=series='';only=false;$('bt-query').value=$('bt-series').value='';$('bt-only').checked=false;search()}
    else if('btLessons' in d)$('bt-lessons').scrollIntoView({block:'start'});
    else if(d.btEx){
      if(entry(cur.role)?.read)jumpToReading(d.btEx);
      else switchTab('listening',d.btEx);
    }else return false;
    return true;
  }
  function input(node,cur){
    if(cur.id!=='themes')return;
    const t=entry(cur.role);
    if(node.id==='bt-query'){what=node.value;search()}
    if(node.id==='bt-series'){series=node.value;search()}
    if(node.id==='bt-only'){only=node.checked;search()}
    if(node.id==='bt-done'&&t&&node.checked!==done(t))B.toggle(scope,'reader/'+t.i);
    if(node.id==='bt-draft'&&t)B.draft(scope,node.value,t.i);
  }
  return {choose,page,input,click,search,include,short};
};
