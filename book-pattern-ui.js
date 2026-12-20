// Sentence production uses its own self-ratings. It never changes a student's
// SRS interval, test result, daily quota or original textbook completion mark.
'use strict';
window.BookPatternUI=({B,$,act,jump,speak,shelf,next,normalize,open})=>{
  const labels={B:'初级',M:'中级',A:'高级'};
  const books={B:[1693,1736],M:[1691,1737],A:[1686,1738]};
  const rows=Object.entries(BOOK_PATTERNS).flatMap(([level,items])=>items.map(([initial,form,use,ko,zh],i)=>{
    const code=level+'/'+(i+1),no=String(i+1).padStart(3,'0');
    const [before,answer,after]=ko.split(/[\[\]]/);
    const text=before+answer+after;
    // Accept both the bare ending in older indexes and today's stem notation.
    const alias=form.replaceAll('(으)ㄹ','을').replaceAll('(으)ㄴ','은').replaceAll('(으)ㅁ','음')
      .replaceAll('(으)ㅂ','읍').replaceAll('(으)','으').replaceAll('아/어','어').replaceAll('았/었','었');
    return {initial,form,use,zh,before,answer,after,text,level,code,no,n:i+1,
      fields:[form,alias,use,text,zh,initial,labels[level],level+no].map(normalize)};
  }));
  const map=new Map(rows.map(q=>[q.code,q]));
  const get=({role,part})=>map.get(role+'/'+part);
  const mark=q=>Math.sign(B.current().marks['patterns/'+q.code]||0);
  const ref=q=>(q.level==='M'?'自编 M':'编号 ')+q.no;
  const unit=q=>q?jump(labels[q.level]+' '+ref(q),'patterns',q.level,String(q.n)):'';
  const normal=s=>s.normalize('NFC').replace(/[\s\p{P}]+/gu,'');
  const initial=s=>Array.from(s,c=>c===' '?c:'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'[Math.floor((c.charCodeAt(0)-44032)/588)]).join('');
  let what='',status='',shown=28,round={},indexLevel='';
  function choose({role,part}){
    const row=get({role,part});
    if(row){
      if(indexLevel&&indexLevel!==role||!matches([row],keywords()).length||!byStatus(row)){
        what=status='';indexLevel=role;
      }
      round={code:row.code,value:''};
      return {id:'patterns',role:row.level,part:String(row.n)};
    }
    const level=Object.hasOwn(labels,role)?role:'';
    if(indexLevel!==level)what=status='';
    indexLevel=level;
    return {id:'patterns',role:level};
  }
  function pick(q){
    const m=mark(q);
    return jump(`<span><small>${labels[q.level]} · ${ref(q)} · ${esc(q.initial)}${m===1?' · 已掌握':m===-1?' · 待重练':''}</small>
      <b><span lang="ko">${esc(q.form)}</span>　${esc(q.use)}</b></span>${next()}`,'patterns',q.level,String(q.n),'bk-hit');
  }
  function source(level){
    if(!level)return '按教材编号、用法或韩文词句查找。初级和高级按公开目录编号，中级为九组补充题。例句、释义和用法提示均由 Hanteum 编写。';
    return (level==='M'?'中级的分组依据出版社九组索引。M 编号仅用于这里的补充题。':'按公开目录的句型编号排列，同形的不同用法分开练习。')+
      '英、日文版共用本页的自编例句和练习记录。';
  }
  function byStatus(q){
    return !status||mark(q)===Number(status);
  }
  function matches(list,terms){
    return list.filter(q=>terms.every(t=>/^#?\d{1,3}$/u.test(t)?Number(t.replace('#',''))===q.n:
      q.fields.some(field=>field.includes(t))));
  }
  const series=k=>rows.filter(q=>!k||q.level===k);
  function include(hits,terms){
    if(!terms.length||terms.every(t=>/^\d+$/u.test(t)))return;
    const specified=terms.some(t=>/默写|默書|句型|句式|延世语法/u.test(t));
    const words=terms.map(t=>t.replace(/(?:延世)?(?:语法|句型|句式)?(?:默写|默書|默书|练习)|延世语法|句型|句式/gu,'')).filter(Boolean);
    if(!specified&&!words.some(t=>/[가-힣ㄱ-ㅎ]/u.test(t)))return;
    if(!words.length){
      hits.push({score:0,html:jump('<span><b>延世句型默写</b><small>初级 · 中级 · 高级</small></span>'+next(),'patterns','','','bk-hit')});return;
    }
    for(const q of matches(rows,words)){
      hits.push({score:specified?0:terms.some(t=>q.fields[0]===t)?1:3,html:pick(q)});
    }
  }
  const keywords=()=>what.split(/\s+/u).map(normalize).filter(Boolean);
  function results(){
    const target=$('bq-results');
    if(!target)return;
    const matched=matches(series(indexLevel).filter(byStatus),keywords());
    const review=matched.filter(q=>mark(q)<0);
    const first=review[0]||matched.find(q=>!mark(q))||matched[0];
    target.innerHTML=`<div class="ac-spread"><p role="status" class="bk-endnote ac-muted">${matched.length} 项 · 待重练 ${review.length}</p>
      ${first?jump((review.length?'重练错项':'开始练习')+' '+next(),'patterns',first.level,String(first.n)):act('清空筛选','data-bq="clear"')}</div>
      <div class="ac-sheet bk-list">${matched.slice(0,shown).map(pick).join('')}</div>
      ${matched.length>shown?act('查看更多','data-bq="more"','ac-btn bp-more'):''}`;
  }
  function list(level){
    const list=series(level);
    const tally=list.filter(x=>mark(x)>0).length;
    const ids=books[level];
    return `<div class="ac-spread bk-head">${shelf()}${jump('教材填空 '+next(),'forms')}</div>
      <div class="ac-spread"><h2>延世句型默写</h2><span class="bk-label">已掌握 ${tally} / ${list.length}</span></div>
      <p class="ac-muted bk-endnote">${source(level)}</p>
      <div class="bp-cats bq-cats">${Object.entries({'':'全部',...labels}).map(([k,title])=>act(title,`aria-pressed="${level===k}" data-bk-open="patterns" data-bk-role="${k}"`,'bp-cat')).join('')}</div>
      ${ids?`<div class="ac-flex bq-refs">${jump('英文版目录','pub'+ids[0])}${jump('日文版目录','pub'+ids[1])}</div>`:''}
      <div class="bk-search bq-select"><input id="bq-search" type="search" value="${esc(what)}" placeholder="句型或编号" aria-label="查找句型" autocomplete="off">
      <select id="bq-status" aria-label="默写进度">${[['','全部状态'],['0','未作答'],['-1','待重练'],['1','已掌握']].map(([k,s])=>`<option value="${k}" ${status===k?'selected':''}>${s}</option>`).join('')}</select></div>
      <section id="bq-results"></section>`;
  }
  function page(cur){
    const q=get(cur);
    if(!q)return list(cur.role||'');
    if(round.code!==q.code)round={code:q.code,value:''};
    const seq=series(q.level),rating=mark(q);
    const order=[...seq.slice(q.n),...seq.slice(0,q.n-1)];
    const another=order.find(x=>mark(x)<0)||order.find(x=>!mark(x));
    const match=round.result==='right',empty=round.result==='show',done=!!round.result;
    const step=(idx,label)=>seq[idx]?jump(label,'patterns',q.level,String(idx+1)):'<span></span>';
    const guide=books[q.level].map(n=>{
      const p=B.press.get('pub'+n);
      return jump(n===books[q.level][0]?'英文版':'日文版',p.id,String(1+p.study.findIndex(([name])=>name.startsWith(q.initial))));
    });
    return `<div class="ac-spread bk-head">${jump('← 句型目录','patterns',indexLevel)}${shelf()}</div>
      <article class="ac-sheet bk-practice bq-question" id="bq-card">
      <div class="ac-spread"><span class="bk-label">${labels[q.level]} · ${ref(q)}　/ ${seq.length}</span>
        <span class="ac-muted">${rating===1?'已掌握':rating===-1?'待重练':'未作答'}</span></div>
      <h2 lang="ko">${esc(q.form)}</h2>
      <p class="ac-muted">${esc(q.use)}</p>
      <p lang="ko" class="bq-line">${esc(q.before)}<mark>${done?esc(q.answer):'　　　　'}</mark>${esc(q.after)}</p>
      <p>${esc(q.zh)}</p>
      ${done?`<div class="bq-out" role="status"><b>${match?'✓ 与参考答案一致':empty?'参考写法':'和参考写法不同'}</b>
        ${empty?'':`<p>你的答案　<span lang="ko">${esc(round.value)}</span></p>`}
        <p>目标部分　<strong lang="ko">${esc(q.answer)}</strong></p>
        <small>${match?'再核对空格和标点。':empty?'先回想自己说的句子，再判断掌握程度。':'可以有其他说法。请核对词干、语尾和语境，再选择下方的掌握程度。'}</small>
        <div class="ac-flex">${speak(q.text,'听整句')}${Speaking.link(q.text,q.zh)}</div></div>
        <div class="ac-flex bq-actions">${act('再写一次','data-bq="retry"')}${act('待重练','data-bq="review"','ac-btn')}${act('已掌握','data-bq="ok"','ac-btn solid')}</div>`:
      `<label class="bq-input">填入整段韩文 · ${q.answer.replace(/\s/g,'').length} 个音节
        <input id="bq-entry" placeholder="在这里输入韩文" type="text" inputmode="text" enterkeyhint="done" maxlength="60" value="${esc(round.value)}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></label>
      <details class="bk-mini"><summary>看首辅音提示</summary><p lang="ko">${initial(q.answer)}</p></details>
      <div class="ac-spread">${act('口头答完，揭晓','data-bq="show"')}${act('核对答案','data-bq="check"','ac-btn solid')}</div>
      <small class="ac-muted" id="bq-tip" role="status">自动核对只比较目标文字，忽略空格和标点。</small>`}
      <div class="ac-spread bp-nav">${step(q.n-2,'← 上一题')}${jump('本级目录','patterns',q.level)}${step(q.n,'下一题 →')}</div></article>
      ${another?`<div class="ac-spread"><span class="ac-muted">${mark(another)<0?'重练此级错项':'下一项未作答'}</span>${unit(another)}</div>`:''}
      <p class="ac-muted bk-endnote">${source(q.level)}</p>
      <div class="ac-flex bq-refs">本组书目 · ${q.initial}　${guide.join('')}</div>`;
  }
  function click(d,cur){
    if(!d.bq||cur.id!=='patterns')return false;
    const q=get(cur);
    if(!q){
      if(d.bq==='more'){shown+=28;results()}
      if(d.bq==='clear'){status=what='';shown=28;open()}
      return true;
    }
    switch(d.bq){
      case 'check':{
        round.value=$('bq-entry').value.trim();
        if(!normal(round.value)){$('bq-tip').textContent='请先输入韩文，或选「口头答完，揭晓」。';$('bq-entry').focus();return true}
        const right=normal(round.value)===normal(q.answer);
        round.result=right?'right':'other';
        B.ratePattern(q.code,right?1:-1);break;
      }
      case 'show':round.result='show';break;
      case 'retry':round={code:q.code,value:''};break;
      case 'ok':case 'review':{
        B.ratePattern(q.code,d.bq==='ok'?1:-1);
        const following=matches(series(q.level).slice(q.n).filter(byStatus),keywords())[0];
        if(following)open({id:'patterns',role:q.level,part:String(following.n)});
        else open({id:'patterns',role:q.level});
        return true;
      }
      default:return false;
    }
    open();
    if(d.bq==='retry')$('bq-entry')?.focus();
    return true;
  }
  function input(node){
    if(node.id==='bq-entry'){round.value=node.value;return}
    if(node.id==='bq-search')what=node.value;
    else if(node.id==='bq-status')status=node.value;
    else return;
    shown=28;results();
  }
  return {choose,page,results,input,click,include};
};
