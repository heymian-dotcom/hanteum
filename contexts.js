// Daily and library views share the same stable IDs, question keys and notes.
// T = genres and communication situations. K = cultural contexts.
// The grade is Hanteum's instructional choice within the source's range.
window.Contexts=(()=>{
  'use strict';
  const C=Curriculum, $=id=>document.getElementById(id);
  const modes={口:'口语材料',文:'书面材料',口文:'综合语境','':'文化主题'};
  const groupNames={t:'体裁与场景',k:'文化阅读'};
  const groups={t:'体裁',k:'文化'};
  const lessons=[];
  const byWord=new Map();
  const match=v=>{
    const exact=v.wordId||(v.ko==='올리다'&&v.zh==='上传发布'?'nikl_b411':CONTEXT_IDS[v.ko+'|'+v.zh]);
    if(exact)return C.byId.get(exact);
    const entries=C.bySpell.get(C.spelling(v.ko))||[];
    if(entries.length===1)return entries[0];
    const meanings=entries.filter(w=>[w.zh,w.entry?.[7],...(w.entry?.[19]||[])].some(s=>s&&s.split(/[，、；,/]/).includes(v.zh)));
    return meanings.length===1?meanings[0]:null;
  };
  for(const [id,grade,step,title,passage,zh,vocab,promptKo,options,answer,explain,tags,mode,raw] of COURSE_TEXTS){
    const type=id[0];
    const kind=type==='k'?raw.replace(/\([^()]*\)/g,'').trim():raw;
    const level=step<=3?'基础':step<=5?'进阶':'TOPIK '+[3,4,4,5,6][step-6];
    const item={id:'text_'+id,grade,step,title,passage,zh,level,band:'daily',tags,kind,type,mode,
      qRange:grade+' 级 · '+groups[type]+Number(id.slice(1)),
      vocab:vocab.map(([ko,zh])=>({ko,zh,ja:'',hanja:''})),
      questions:[{num:'1',promptKo,promptZh:'',options,answer,explain}]};
    lessons.push(item);
    DailyContent.readings.push(item);
  }
  // Analysis is a hint. Preserve every available dictionary candidate,
  // even when the prepared lesson has a preferred sense for a focus word.
  const roots=q=>Object.hasOwn(COURSE_FORMS,q)?COURSE_FORMS[q]:[];
  function choices(surface,preferred){
    return [...new Set([preferred,...roots(surface)].filter(Boolean))]
      .flatMap(k=>C.bySpell.get(C.spelling(k))||[]);
  }
  function forms(r){
    const pairs=PASSAGE_FORMS[r.id];
    if(!pairs?.length)return '';
    return `<details class="ctx-lookup cr-evidence"><summary>从原文找词 · ${pairs.length} 组</summary>
      <p class="ac-muted">按原文顺序列出原形候选。自动分析会有偏差，点开核对词义。</p>
      <div>${pairs.map(([form,ko])=>{
        const list=choices(form,ko);
        if(!list.length)return '';
        const heads=[...new Set(list.map(w=>w.ko))];
        const desc=list.length===1?list[0].zh:heads.join(' / ')+' · '+list.length+' 项';
        const k=heads.length===1&&form!==ko?' → '+ko:'';
        return `<button type="button" class="cr-line" data-ctx-form="${esc(form)}" data-ctx-base="${esc(ko)}">
          <strong lang="ko">${esc(form+k)}</strong><span>${esc(desc)}</span>${Academy.icon('next')}</button>`;
      }).join('')}</div></details>`;
  }
  function showCandidates(head,options,meaning){
    const dialog=document.createElement('dialog');
    dialog.className='cr-quiz ac-sheet ctx-options';
    dialog.setAttribute('aria-label','核对原形和词义');
    dialog.innerHTML=`<div class="ac-spread"><b>${esc(head)} · 核对词义</b><button class="ac-link">关闭</button></div>
      ${options.map(w=>`<button type="button" class="cr-line" data-cr-detail="${esc(w.id)}" data-cr-meaning="${esc(meaning||'')}">
        <b lang="ko">${esc(w.ko)}<small>${esc(C.posLabel(w))}</small></b><span>${esc(w.zh)}${C.cue(w)?`<small lang="ko">${esc(C.cue(w))}</small>`:''}</span>${Academy.icon('next')}</button>`).join('')}`;
    dialog.addEventListener('click',event=>{if(event.target.closest('button'))dialog.close()});
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    document.body.append(dialog);dialog.showModal();
  }
  function init(){
    for(const r of READING_LIBRARY)for(const v of r.vocab||[]){
      const w=match(v);
      if(!w)continue;
      if(!byWord.has(w.id))byWord.set(w.id,[]);
      byWord.get(w.id).push([r,v]);
    }
    const group=document.createElement('optgroup');
    group.label='分级课程 · 语境阅读';
    for(let n=1;n<=6;n++)group.append(new Option(n+' 级语境','n'+n));
    $('reading-level').append(group);
    for(const [key,name] of Object.entries(groupNames))for(const id of ['reading-band','drill-reading-band']){
      $(id).add(new Option(name,'context_'+key));
    }
    $('drill-reading-level').innerHTML=$('reading-level').innerHTML;
    document.addEventListener('click',e=>{
      const b=e.target.closest('button');
      if(!b)return;
      const d=b.dataset;
      if(d.ctxOpen){
        const r=Daily.reading(d.ctxOpen);
        if(!r)return;
        closeWordDetail();
        jumpToReading(r.id,r.grade);
      }else if(d.ctxList){
        const level=+d.ctxList,items=lessons.filter(r=>r.grade===level);
        const first=items.find(r=>!state.readingDone?.[r.id]?.correct)||items[0];
        if(first)jumpToReading(first.id,level);
      }else if(d.ctxAmbiguous||d.ctxForm){
        const surface=d.ctxForm||d.ctxAmbiguous;
        const items=choices(surface,d.ctxBase||d.ctxAmbiguous);
        if(items.length===1)openWordDetail(items[0].id,d.crMeaning);
        else if(items.length)showCandidates(surface,items,d.crMeaning);
        else showTinyNotice('暂时找不到该词条，试试用词典搜索。');
      }
    });
  }
  function isMatch(r,band,level){
    if(band==='exam'){
      if (r.band==='daily')return false;
    }else if(band!=='all'&&(band.startsWith('context_')?r.type!==band.slice(8):r.band!==band))return false;
    return level==='all'||(level.startsWith('n')?r.grade===Number(level[1]):r.level===level);
  }
  function chips(vocab){
    return (vocab||[]).map(v=>{
      const card=match(v);
      return `<button type="button" class="ctx-chip" ${card?'data-cr-detail="'+esc(card.id)+'"':'data-ctx-ambiguous="'+esc(v.ko)+'"'} data-cr-meaning="${esc(v.zh)}">
        <b lang="ko">${esc(v.ko)}</b> ${esc(v.zh)} ${v.ja?' · '+esc(v.ja):''}<span aria-hidden="true"> ↗</span></button>`;
    }).join('');
  }
  function related(w,meaning){
    const rows=byWord.get(w.id);
    if(!rows?.length)return '';
    const unique=[...new Set(rows.map(([,v])=>v.zh))];
    const hint=meaning&&unique.includes(meaning)?`<div class="cr-note"><b>本文义</b>　${esc(meaning)}</div>`:'';
    return hint+`<details class="cr-evidence ctx-links"><summary>在阅读中遇到 · ${rows.length} 篇</summary>
      ${rows.map(([r,v])=>`<button type="button" class="cr-line" data-ctx-open="${esc(r.id)}">
      <b>${esc(v.zh)}</b><span>${esc(r.title)}</span>${Academy.icon('next')}</button>`).join('')}</details>`;
  }
  function panel(level){
    const list=lessons.filter(r=>r.grade===level),passed=r=>!!state.readingDone?.[r.id]?.correct;
    const completed=list.filter(passed).length;
    return `<section class="ac-sheet cr-section ctx-panel">
      <div class="ac-spread"><h2>${level} 级语境阅读</h2><span class="cr-tag">${completed} / ${list.length} 篇已做对</span></div>
      <p class="ac-muted">练习中的标注词可查本文义、听读和收藏。也会按阶段出现在每日阅读里。</p>
      <button class="ac-btn" type="button" data-ctx-list="${level}">${completed===list.length?'回看本级':'读下一篇'} ${Academy.icon('next')}</button>
      ${Object.entries(groupNames).map(([key,label])=>{
        const items=list.filter(r=>r.type===key);
        if(!items.length)return '';
        return `<details><summary>${label}　<small>${items.filter(passed).length} / ${items.length}</small></summary><div class="ctx-index">
        ${items.map(r=>`<button class="cr-line" type="button" data-ctx-open="${r.id}">
        <strong>${esc(r.title)}</strong><span lang="ko">${esc(r.kind)}</span>${Academy.icon(passed(r)?'check':'next')}</button>`).join('')}
        </div></details>`;
      }).join('')}
    </section>`;
  }
  function caption(r){
    if(!r.type||!groupNames[r.type])return '';
    return `<div class="ac-spread ctx-caption"><span class="ac-muted">${modes[r.mode]} · <span lang="ko">${esc(r.kind)}</span></span>
      <button type="button" class="ac-link" data-cr-nav="n${r.grade}">${r.grade} 级课程 ${Academy.icon('next')}</button></div>`;
  }
  return {init,isMatch,match,chips,related,panel,caption,lessons,byWord,forms,roots,choices};
})();
