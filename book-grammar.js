// The same question can be reached from a book, the handbook and a daily plan.
// Keep links separate from the grade assigned to the teaching grammar.
window.BookGrammar=(()=>{
  'use strict';
  const B=Books,$=id=>document.getElementById(id);
  const ids=new Map(),references=new Map();
  for(const [key,ref] of Object.entries(BOOK_REFERENCES)){
    const id=typeof ref==='number'?'ng'+String(ref).padStart(3,'0'):ref;
    if(!ids.has(id))ids.set(id,[]);
    ids.get(id).push(key);
    references.set(key,id);
  }
  const handbook=key=>references.has(key)?Daily.grammar(references.get(key)):null;
  const tag=g=>g.grade?'分级 #'+g.no+' · '+g.grade+' 级':'手册 · '+g.id.toUpperCase();
  function help(key){
    const g=handbook(key);
    if(!g)return '';
    const note=BOOK_COMPARISONS[key];
    return `<details class="bf-bridge">
      <summary>${note?'对照用法':'相关语法'} · ${esc(g.pattern)}</summary>
      ${note?`<p>${esc(note)}</p>`:''}
      <div class="bf-tip"><small>${tag(g)}</small><p>${esc(g.attach)}</p></div>
      <div class="ac-flex">
        ${g.grade?`<button type="button" data-cr-practice="${g.id}" class="ac-link">换两句练习</button>`:''}
        <button type="button" class="ac-link" data-cr-unit="${g.id}">打开手册 ${Academy.icon('next')}</button>
      </div></details>`;
  }
  const action=key=>`data-bf-key="${key}"`;
  function reverse(g){
    const keys=ids.get(g.id);
    if(!keys)return '';
    return `<details class="bf-reverse"><summary>回教材练习 · ${keys.length} 题</summary>
     ${keys.map(key=>{
       const item=B.grammar.get(key),u=B.units.get(item.book);
       return `<button type="button" class="cr-line" ${action(key)}>
         <span>${B.label(u)} · ${esc(u.zh)}<small>${BOOK_COMPARISONS[key]?'对照 · ':''}${esc(item.pattern)}</small></span>${Academy.icon('next')}</button>`;
     }).join('')}</details>`;
  }
  const state={what:'',series:'',volume:'',status:'',shown:24};
  let list;
  const flat=s=>foldChinese(String(s??'').toLowerCase()).replace(/[()（）\s\u00b7./—-]/gu,'').normalize('NFC');
  function index(){
    const rows=[];
    for(const [key,item] of B.grammar){
      const u=B.units.get(item.book),g=handbook(key);
      const hay=[item.pattern,item.attach,item.zh,item.examples[0].ko,B.label(u),u.id,u.ko,u.zh,
        B.series[u.s].name,B.series[u.s].name+u.t.v,B.series[u.s].ko,B.series[u.s].ko+u.t.v,g?.pattern,g?.zh,g?.id,g?.grade?'#'+g.no:''].map(flat);
      rows.push({u,key,item,g,hay});
    }
    return rows;
  }
  const opts=(key,entries)=>Object.entries(entries).map(([val,name])=>
    `<option value="${val}"${state[key]===val?' selected':''}>${esc(name)}</option>`).join('');
  function volumeOptions(){
    const volumes={'':'全册'};
    if(state.series)for(const t of B.series[state.series].tracks)volumes[t.id]=t.v;
    return opts('volume',volumes);
  }
  function page(){
    const series={'':'全系列'};
    for(const [s,m] of Object.entries(B.series))series[s]=m.short;
    return `<div class="ac-spread bk-head">
        <button type="button" data-bk-open="shelf" class="ac-link">← 书架</button>
        <button type="button" data-bf-handbook class="ac-link">语法手册 ${Academy.icon('next')}</button></div>
      <div class="ac-spread"><h2>教材填空</h2><button type="button" data-bk-open="patterns" class="ac-link">延世句型默写 ${Academy.icon('next')}</button></div><p class="bk-endnote ac-muted">按书查助词、句型、词语和字母练习。答题后有讲解，部分题另附手册链接与辨析。</p>
      <div class="bk-search"><input type="search" id="bf-search" aria-label="搜教材填空" value="${esc(state.what)}" placeholder="搜句型、课题或编号 #186" autocomplete="off"></div>
      <div class="bf-filter"><select id="bf-series" aria-label="教材系列">${opts('series',series)}</select>
        <select id="bf-volume" aria-label="分册" ${state.series?'':'disabled'}>${volumeOptions()}</select>
        <select id="bf-status" aria-label="练习状态">${opts('status',{'':'全部状态',new:'未做',wrong:'待重练',right:'已答对',note:'有辨析'})}</select></div>
      <section id="bf-result"></section>`;
  }
  function search(){
    const terms=BookUI.searchTerms(state.what).map(t=>flat(t.replace(/kcc/gu,'世宗'))).filter(Boolean);
    const rows=(list??=index()).filter(({u,key,hay,g})=>{
      if(state.series&&state.series!==u.s||state.volume&&state.volume!==u.t.id)return false;
      const done=B.answered(key);
      if(state.status==='new'&&done||state.status==='wrong'&&!(done?.pick>0)||
        state.status==='right'&&done?.pick!==0||state.status==='note'&&!BOOK_COMPARISONS[key])return false;
      return terms.every(term=>term.startsWith('#')?g?.grade&&'#'+g.no===term:
        hay.some(value=>value.includes(term)));
    });
    const left=rows.filter(({key})=>!B.answered(key)).length;
    $('bf-result').innerHTML=`<div class="ac-spread bk-tip">
      <p role="status" class="ac-muted">${rows.length} 题 · 未做 ${left}</p>
      <button type="button" class="ac-link" data-bf-reset>清除筛选</button></div>
      ${rows.length?`<div class="ac-sheet bk-list">${rows.slice(0,state.shown).map(({u,item,key,g})=>{
        const done=B.answered(key);
        return `<button type="button" class="bk-hit" ${action(key)}>
          <span><small>${B.label(u)} · ${esc(u.zh)}</small>
          <b>${esc(item.pattern)}${done?`<em>${done.pick?'重练':'已答对'}</em>`:''}</b>
          ${g?`<small>${BOOK_COMPARISONS[key]?'对照':'相关'}　${tag(g)} · ${esc(g.pattern)}</small>`:''}</span>
          ${Academy.icon('next')}</button>`;
      }).join('')}</div>`:'<p>找不到题目。可试试词干或减少筛选条件。</p>'}
      ${rows.length>state.shown?'<button type="button" class="ac-btn bp-more" data-bf-more>查看更多</button>':''}`;
  }
  function input(el){
    if(el.id==='bf-search')state.what=el.value;
    else if(el.id==='bf-series'){
      state.series=el.value;state.volume='';
      $('bf-volume').innerHTML=volumeOptions();
      $('bf-volume').disabled=!state.series;
    }else if(el.id==='bf-volume')state.volume=el.value;
    else if(el.id==='bf-status')state.status=el.value;
    else return;
    state.shown=24;search();
  }
  function click(d){
    if(d.bfKey){
      const item=B.grammar.get(d.bfKey);
      if(!item)return false;
      const u=B.units.get(item.book),last=B.current().last;
      const role=last?.id===u.id?last.role:u.s==='C'&&d.bfKey.endsWith('1')?'drill':undefined;
      switchTab('books',{id:u.id,role,part:'grammar',focus:item.id});
    }else if('bfHandbook' in d)switchTab('grammar','library');
    else if('bfReset' in d){
      Object.assign(state,{what:'',series:'',volume:'',status:'',shown:24});
      switchTab('books','forms');
    }else if('bfMore' in d){state.shown+=24;search()}
    else return false;
    return true;
  }
  return {help,reverse,page,search,input,click,handbook};
})();
