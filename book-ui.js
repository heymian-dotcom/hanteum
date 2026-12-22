// The shelf uses the same study queue, audio player, microphone and saved
// daily answers as the rest of Hanteum. No publisher page or audio is embedded.
window.BookUI=(()=>{
  'use strict';
  const B=Books,$=id=>document.getElementById(id),root=$('panel-books');
  const icon=Academy.icon,next=()=>icon('next');
  const parts={words:'单词',grammar:'语法',reading:'读听',build:'拼句',write:'表达',sound:'发音',guide:'导读',class:'课堂'};
  const defaults={work:'build',act:'class',guide:'grammar',grammar:'grammar',read:'reading',write:'write',reader:'reading',drill:'build'};
  const tips={main:'学习对话、语法和阅读，再用自己的话复述。',guide:'对照表达与接续方式，回到句子辨析。',work:'遮住原句，重组语序或听写，再对照订正。',act:'和同伴模拟场景，自己学习时可录下回答。',grammar:'先用词义和句法选答案，再试着替换关键词。',read:'先做阅读，也可以收起文字，先听再答。',write:'用本课表达完成任务，读出后再修订文字。',base:'按单元学习词句、短文及口头表达。',drill:'按同课主题拼句、听写并核对语法。',reader:'先独立作答，再对照译文找出原文依据。',short:'每周五课，先学会话，再用自己的话复述。可按手上的书在两版间切换。',short3:'对照《三周完成延世韩国语》同册课号练习。两版共用练习，已读标记独立。'};
  const links={kcc:'https://hk.korean-culture.org/hk/1073/board/745/read/147051',sejong:'https://nuri.iksi.or.kr/front/cms/contents/layout2/learningsejong2022/contentsList.do',yonsei:'https://www.yskli.com/course.php?mid=K01_01#c_7',intensive:'https://www.yskli.com/course.php?mid=K01_05',summer:'https://www.yskli.com/course.php?mid=K01_04',online:'https://www.yskli.com/course.php?mid=K01_03',resources:'https://press.yonsei.ac.kr/refer/refer.asp'};
  const routes=['C11','K2A','K2B','C21','K3B','Y31','Y41','C31','Y51','Y61'];
  const link=(url,label)=>`<a class="ac-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`;
  const act=(text,extra,cls='ac-link')=>`<button type="button" class="${cls}" ${extra}>${text}</button>`;
  const jump=(text,id,role='',part='',cls='ac-link')=>act(text,`data-bk-open="${id}" data-bk-role="${role}" data-bk-part="${part}"`,cls);
  const speak=(text,label='朗读')=>act(`<span aria-hidden="true">▶</span> ${label}`,`data-speak="${esc(text)}" aria-label="${label} ${esc(text)}"`);
  const shelf=()=>jump('← 书架','shelf');
  let current={id:'shelf'},query='',session,returnPage,searchIndex,hearing=false;
  let hideChinese=false,wordIndex;
  function senseCard(w,zh){
    if(!zh||zh===w.zh)return '';
    const ex=B.paired(w,zh);
    return `<div class="cr-note bk-sense">
      <b>本课词义　${esc(zh)}</b>${ex?`<p lang="ko">${esc(ex[1])}</p>
        <div class="ac-spread"><span>${esc(ex[2])}</span>${speak(ex[1],'听例句')}</div>`:''}
      </div>`;
  }
  function relatedWord(w,meaning){
    if(!wordIndex){
      wordIndex=new Map();
      for(const u of B.units.values()){
        for(const [key,zh] of u.words){
          const id=B.word(key).id;
          if(!wordIndex.has(id))wordIndex.set(id,[]);
          wordIndex.get(id).push([u,zh]);
        }
      }
    }
    const links=wordIndex.get(w.id);
    if(!links?.length)return '';
    const hint=meaning&&links.some(([,zh])=>zh===meaning)?senseCard(w,meaning):'';
    return hint+`<details class="cr-evidence bk-related"><summary>跟书学 · ${links.length} 课</summary>
      ${links.map(([u,zh])=>jump(`<b>${esc(zh)}</b><span>${B.label(u)} · ${esc(u.zh)}</span>${next()}`,u.id,'','words','cr-line')).join('')}</details>`;
  }
  function home(plan){
    const last=B.current().last;
    const u=B.units.get(plan.book||last?.id);
    const pos=B.current().lastTopic,p=B.press.get(plan.bookRef||(!plan.book&&pos?.at>(last?.at||0)?pos.ref:''));
    if(p){
      const i=plan.bookRef?plan.bookStep:pos.step;
      return E.topicButton(p,i,`<span class="ac-tile words">${icon('book')}</span><span><b>${plan.book?'每日教材':'继续专题'}</b><small>${esc(p.zh)} · ${esc(E.title(p,i))}</small></span>
        <span class="ac-meta">${E.label(p,i)}</span>${next()}`,'ac-sheet ac-task cr-home bk-home');
    }
    const heading=plan.book?'每日教材':u?'继续跟书学':'教材书架';
    const detail=u?StudyPlan.title(u,plan.bookRole||last?.role)+' · '+u.zh:'KCC 世宗 1A–4B · 延世全六级与短期课程';
    return jump(`<span class="ac-tile words">${icon('book')}</span><span><b>${heading}</b><small>${esc(detail)}</small></span>
      <span class="ac-meta">${u?B.roles[plan.bookRole||last.role]:'114 册'}</span>${next()}`,u?.id||'shelf',plan.bookRole||last?.role||'','','ac-sheet ac-task cr-home bk-home');
  }
  function courseLink(n){
    return `<div class="bk-course ac-sheet ac-spread"><b>教材书架</b><div class="ac-flex">
      ${n<=4?jump('世宗 '+n+'A','K'+n+'A')+jump('世宗 '+n+'B','K'+n+'B'):''}
      ${jump('新延世 '+n+'-1','Y'+n+'1')}${jump('新延世 '+n+'-2','Y'+n+'2')}${jump('全部教材 '+next(),'shelf')}</div></div>`;
  }
  function sourceInfo(){
    return `<details class="ac-sheet bk-source"><summary>教材范围与官方资源</summary>
      <h3>香港韩国文化院 · KCC</h3>
      <p>常规班 1A 至 4B 共 8 本主教材，包含 94 课及字母入门。另列 24 本同级配套书。请按校方要求带正版教材上课。世宗官方书页可查电子书或听力资源，部分功能须登录。</p>
      <div class="ac-flex">${link(links.kcc,'文化院课表与要求')}${link(links.sejong,'世宗学堂教材库')}</div>
      <h3>延世大学</h3><p>正规课程采用新延世系列，6 级 × 2 个分册 × 3 种技能书，共 36 本。另列经典版及活用练习 24 本、阅读 6 本和两版短期课程各 8 本。不同语言版本的 ISBN 可能不同，可按书名和课号核对。</p>
      <div class="ac-flex">${link(links.yonsei,'正规课程教材表')}${link(links.intensive,'三周短期班课表')}${link(links.summer,'暑期特别班课表')}${link(links.online,'在线课程教材')}${link(links.resources,'出版社资料与勘误')}</div>
      <h3>书目与索引</h3><p>延世总目收录出版社韩国语分类的 181 条书目记录，包含上述书架所列版本、语言版和合订本。按书号或课题查找，教材与记录会有重叠。中文名称用于检索。</p>
      <div class="ac-flex">${jump('查延世总目','press')}<a class="ac-link" href="./hanteum-books.xlsx" download>下载教材对照表 ↓</a></div>
      <h3>使用说明</h3><p>书架依据公开书目和目录定位，收录 514 个编号单元及 3 个字母入门单元。并行分册共用同课练习，各自保存读完记号。世宗标出课程表的语法与发音主题。延世的练习用法按主题选配。</p>
      <p>词卡、短文、题目及韩语合成示范音供课外练习。原课文、原题、插图和原版录音请使用正版教材及官方资源。教材编号和 TOPIK 级别不可直接换算。</p></details>`;
  }
  const numBooks=meta=>meta.tracks.reduce((n,t)=>n+t.books.length,0);
  const completed=meta=>meta.tracks.reduce((n,t)=>n+t.books.filter(b=>B.tally(t,b.role)===B.bookUnits(t,b.role).length).length,0);
  const tag=t=>t.s==='R'||t.s==='G'?t.v+' 册':t.v;
  function cover(s,vol=''){
    const m=B.series[s];
    return `<div aria-hidden="true" class="bk-cover" data-series="${s}"><i></i><span lang="ko">${m.ko.replace(' ','<br>')}</span><b>${vol||m.range.split(' – ')[0]}</b></div>`;
  }
  function section(s,m){
    const done=completed(m);
    return `<article class="ac-sheet bk-series" data-series="${s}">
      <div class="bk-group">${cover(s)}
        <div><span class="bk-label">${m.tag} · ${numBooks(m)} 册${done?' · 读完 '+done+' 册':''}</span>
          <h3>${m.name}</h3><p lang="ko">${m.ko}</p></div></div>
      <div class="bk-volumes" role="group" aria-label="${m.name}">${m.tracks.map(t=>{
        const seen=t.books.reduce((sum,b)=>sum+B.tally(t,b.role),0);
        const total=t.books.reduce((sum,b)=>sum+B.bookUnits(t,b.role).length,0);
        return act(`<b>${tag(t)}</b>${seen?`<span class="bk-page-meter" style="width:${100*seen/total}%"></span>`:''}`,`data-bk-open="${t.id}" aria-label="${m.name} ${tag(t)} · 已读 ${seen} / ${total} 节"`,'bk-choose');
      }).join('')}</div>
      <p class="ac-muted">${s==='K'?'8 本主教材，另有词汇语法、练习册和补充活动。':s==='Y'?'每个分册有词汇语法、听力阅读和口语写作三本书。':m.about}</p></article>`;
  }
  function banner(){
    const plan=Daily.today(),last=B.current().last,f=B.active();
    const u=B.units.get(plan.book),other=B.units.get(last?.id);
    const p=B.press.get(plan.bookRef),step=plan.bookStep;
    const resume=p&&p.id===B.current().lastTopic?.ref?'':E.resume();
    if(!u&&!other&&!f&&!resume)return '';
    const row=(u,key,role)=>jump(`<span><small>${key} · ${B.roles[role]}</small><b>${B.label(u)}　${esc(u.zh)}</b></span>${next()}`,u.id,role,'','bk-resume');
    return `<div class="bk-resumes">${p?E.topicButton(p,step,`<span><small>今日教材 · ${E.label(p,step)}</small><b>${esc(p.zh)}　${esc(E.title(p,step))}</b></span>${next()}`,'bk-resume'):u?row(u,'今日教材',plan.bookRole):f?`<div class="bk-resume">本系列已学到最后一课 ${act('返回原计划','data-bk-stop')||''}</div>`:''}
      ${other&&(u?.id!==other.id||plan.bookRole!==last.role)?row(other,'上次打开',last.role):''}${resume}</div>`;
  }
  function library(){
    return `<div class="ac-spread bk-head"><h2>教材书架</h2><div class="ac-flex">${jump('教材错题 · '+B.wrong().length,'errors')}
      ${jump('版本与来源','info')}</div></div>
      <div class="bk-search"><input id="bk-query" type="search" inputmode="search" value="${esc(query)}" aria-label="搜索教材、课题、语法或单词" placeholder="搜书号、词句或 4B 第 36 页" autocomplete="off"></div>
      <section id="bk-results" ${query?'':'hidden'}></section><div id="bk-all" ${query?'hidden':''}>${banner()}${E.intro()}
      <div class="ac-spread bk-tip"><p class="ac-muted">选分册，再选手上的书。相同单元共用练习。</p><b>5 套 · 114 册</b></div>
      <div class="bk-shelf">${Object.entries(B.series).map(([s,m])=>section(s,m)).join('')}</div>${sourceInfo()}</div>`;
  }
  const normalize=x=>foldChinese(String(x||'').normalize('NFKC').toLowerCase()).replace(/[\s·.\-—–/()（）]/gu,'');
  function searchTerms(raw){
    const small=s=>{
      const digits='零一二三四五六七八九';
      if(!s.includes('十'))return Array.from(s,c=>digits.indexOf(c)).join('');
      const [a,b]=s.split('十');
      return (a?digits.indexOf(a):1)*10+(b?digits.indexOf(b):0);
    };
    const key=foldChinese(raw.normalize('NFKC').toLowerCase()).replace(/k\s*c\s*c/gu,'kcc')
      .replace(/yonsei(?:\s+korean\b)?|芫荽/gu,'延世').replace(/sejong(?:\s+korean\b)?/gu,'世宗').replace(/topic/gu,'topik')
      .replace(/延世大学(?=韩国语|韩语|韩文|教材|\s|$)/gu,'延世').replace(/(延世|世宗|kcc)教材/gu,'$1')
      .replace(/(세종\s*한국어|세종|새\s*연세\s*한국어|연세\s*한국어)(?=\d)/gu,'$1 ')
      .replace(/제?\s*(\d+)\s*과(?=\s|$)/gu,' 第$1课').replace(/(\d+)\s*쪽/gu,' p$1 ')
      .replace(/(?:p\.?|page)\s*(\d{1,3})(?!\d)/gu,'p$1')
      .replace(/3[週周]完成/gu,'三周完成').replace(/(世宗|延世)(韩语|韩文)/gu,'$1韩国语')
      .replace(/[一二三四五六七八九十零]+(?=[课册章级页ab])/gu,small)
      .replace(/第\s*(\d+)\s*级/gu,'$1级').replace(/(\d)\s*级?\s*([上下])册/gu,(_,n,h)=>n+'-'+(h==='上'?1:2))
      .replace(/第?\s*0*(\d+)\s*课/gu,' 第$1课 ').replace(/第?\s*(\d+)\s*页/gu,' p$1 ')
      .replace(/(\d[ab]|\d[-–]\d)\s+0?(\d{1,2})$/u,'$1 第$2课')
      .replace(/(\d[ab]|\d[-–]\d)(p\.?\d+)/gu,'$1 $2').trim();
    return /^[0-9\s-]{10,24}$/u.test(key)?[normalize(key)]:key.split(/\s+/u).map(normalize).filter(Boolean);
  }
  const T=BookTopicUI({B,$,act,jump,speak,shelf,next,normalize,searchTerms});
  const Q=BookPatternUI({B,$,act,jump,speak,shelf,next,normalize,open});
  const E=BookPressUI({B,$,root,act,jump,link,shelf,next,normalize,searchTerms,open,paceBox,sound});
  function buildIndex(){
    return [...B.tracks.values()].map(t=>{
      const m=B.series[t.s],name=[m.name,m.short,m.ko,m.tag,t.v,t.id,m.name+t.v,m.short+t.v,t.s==='Y'||t.s==='C'?'延世'+t.v:'',t.s==='K'?'KCC '+t.v:''].map(normalize);
      const level=t.s==='G'?Number(t.v):t.l;
      for(const n of [level,'一二三四五六七八'[level-1]]){
        for(const source of [m.short,m.name,...(t.s==='K'?['KCC','香港韩国文化院']:['延世'])]){
          const names=[source+'第'+n+'册',source+n+'册','第'+n+'册'];
          if(t.s!=='G')names.push(source+n+'级',source+n+'级班',n+'级');
          for(const key of names)name.push(normalize(key));
        }
      }
      const books=t.books.map(b=>[b,...[b.title,B.roles[b.role],b.isbn,b.also,
        b.role==='short3'?'三周完成延世韩国语'+t.v:'',
        b.role==='short3'?'三周完成第'+t.v+'册':'',b.role==='write'?'作文':'',
        b.role==='work'?'作业本':'',b.role==='drill'?'练习册':''].map(normalize)]);
      const units=t.units.map(u=>[u,...[u.id,u.ko,u.zh,B.number(u),u.sound,u.extra,...(u.sub||[]),...(u.guides||[]).flatMap(([zh,q])=>[zh,q]),...Object.values(u.alt||{}),
        ...(u.focus||[]),...u.task.g.map(g=>g[0]),...(u.activities||[]),...u.words.flatMap(([id,zh])=>[B.word(id)?.ko,zh])].filter(Boolean).map(normalize)]);
      return {t,name,books,units};
    });
  }
  let shown=25;
  function search(){
    const input=query.trim(),on=input.length>0;
    $('bk-all').hidden=on;
    const out=$('bk-results');out.hidden=!on;
    if(!on){out.replaceChildren();return}
    const all=searchTerms(input);
    if(!all.length){out.textContent='请填写书名、课题或 ISBN。';return}
    const hits=findBooks(input);
    out.innerHTML=`<div class="ac-spread"><p class="ac-muted" role="status">找到 ${hits.length} 项${hits.length?'':'，试试分册号或韩语词干'}</p>${act('清除搜索','data-bk-clear')}</div>
      <div class="ac-sheet bk-list">${hits.slice(0,shown).map(h=>h.html).join('')}</div>
      ${hits.length>shown?act('查看更多','data-bk-more','ac-btn'):''}`;
  }
  function findBooks(input,shelfOnly=false){
    const all=searchTerms(input);
    if(!all.length)return [];
    const page=all.find(v=>/^p\d{1,3}$/u.test(v));
    const terms=all.filter(v=>v!==page);
    const hits=[];
    const match=(fields,need=terms)=>need.every(v=>fields.some(x=>
      (!/^\d{10,13}$/.test(x)||v.length>=5)&&x.includes(v)));
    for(const {t,name,books,units} of searchIndex??=buildIndex()){
      const m=B.series[t.s],rest=terms.filter(v=>!match(name,[v]));
      // A short number refers to a volume or a chapter, never part of an ISBN.
      if(rest.some(s=>/^\d{1,2}$/.test(s)))continue;
      for(const [b,...keys] of books){
        if(!match(keys,rest))continue;
        if(page){
          const result=B.atPage(t,b,+page.slice(1));
          if(result){
            const {u,part}=result;
            hits.push({score:0,t,u,role:b.role,html:jump(`<span><small>${B.label(u)} · ${B.roles[b.role]} · ${pageInfo(u,b)}</small>
              <b>${esc(u.zh)}　${esc(u.ko)}</b></span>${next()}`,u.id,b.role,part,'bk-hit')});
          }
          continue;
        }
        const score=keys.includes(normalize(input))?0:1;
        hits.push({score,t,role:b.role,html:jump(`<span><small>${m.short} ${t.v} · ${B.roles[b.role]} · ${b.isbn}</small><b lang="ko">${esc(b.title)}</b></span>${next()}`,t.id,b.role,'','bk-hit')});
      }
      if(page||!rest.length)continue;
      const partial=books.map(([b,...fields])=>({b,needed:rest.filter(q=>!match(fields,[q]))})).filter(row=>row.needed.length&&row.needed.length<rest.length);
      for(const [u,...keys] of units){
        const roleHit=partial.find(({b,needed})=>B.included(u,b.role)&&match(keys,needed));
        const need=roleHit?.needed||rest;
        if(!match(keys,need))continue;
        const role=roleHit?.b.role||Object.keys(u.alt||{}).find(r=>match([normalize(u.alt[r])],need))||B.roleOf(u);
        const hitWord=u.words.find(([key,zh])=>match([normalize(B.word(key).ko),normalize(zh)],need));
        const section=u.guides?.findIndex(([zh,q],i)=>match([zh,q,u.sub[i]].map(normalize),need))??-1;
        const score=keys.some(v=>need.includes(v))?1:2;
        hits.push({score,t,u,role,html:jump(`<span><small>${B.label(u)}${section>=0?' · 导读 '+(section+1):hitWord?' · '+esc(B.word(hitWord[0]).ko):roleHit?' · '+B.roles[role]:''}</small><b>${esc(section>=0?u.guides[section][0]:u.zh)}　<span lang="ko">${esc(section>=0?u.sub[section]:u.alt?.[role]||u.ko)}</span></b></span>${next()}`,u.id,role,section>=0?'guide':hitWord?'words':'','bk-hit')});
      }
    }
    if(shelfOnly&&!page){
      // An alternate printing may list only its publisher ISBN. Resolve it
      // to the matching edition, excluding standalone exam resources.
      const known=new Set(hits.filter(x=>!x.u).map(x=>x.t.id+'/'+x.role));
      for(const row of E.matches(terms)){
        if(row.p.study){hits.push(row);continue}
        for(const key of row.p.match){
          if(known.has(key))continue;
          const [id,role]=key.split('/');
          hits.push({score:row.score+1,t:B.tracks.get(id),role});
          known.add(key);
        }
      }
    }else if(!page){E.include(hits,terms);Q.include(hits,terms);T.include(hits,terms)}
    return hits.sort((a,b)=>a.score-b.score);
  }
  const findTopics=(input,category)=>E.matches(searchTerms(input.trim()),category).filter(row=>row.p.study);
  const pageInfo=(u,b)=>{
    const p=u.pages?.[u.t.books.indexOf(b)];
    if(!p)return '';
    return Array.isArray(p)?`词汇 p.${p[0]} · 语法 p.${p[1]}–${p[1]+1}`:`p.${p}`;
  };
  function refs(u,role,all=false){
    const books=u.t.books.filter(b=>B.included(u,b.role)&&(all||role===b.role));
    return books.map(b=>`<div class="bk-ref"><span>${link(b.url,b.title)}
        <small>${[B.roles[b.role],pageInfo(u,b),'ISBN '+b.isbn].filter(Boolean).join('　·　')}</small></span>
        ${all&&b.role!==role?jump('换用此册',u.id,b.role):''}</div>`).join('');
  }
  function roleTabs(t,role,u){
    const books=t.books.filter(b=>!u||B.included(u,b.role));
    if(books.length<2)return '';
    return `<div class="bk-roles" role="group" aria-label="配套分册">${books.map(b=>
      act(`${B.roles[b.role]}${!u?`<small>${B.tally(t,b.role)}/${B.bookUnits(t,b.role).length}</small>`:''}`,
        `aria-pressed="${role===b.role}" data-bk-open="${u?.id||t.id}" data-bk-role="${b.role}"`,'bk-role')).join('')}</div>`;
  }
  const goalScope={id:'goals'};
  const goalCount=t=>t.goals.filter((_,i)=>B.marked(goalScope,t.stage+'/'+i)).length+' / '+t.goals.length;
  function weekBlock(t,role){
    const weeks=(rows,heading)=>`<p class="bk-label">${heading}</p><div class="bk-weeks">${rows.map(([when,series,tip])=>{
      const first=series[0],last=series.at(-1),units=series.filter(u=>B.included(u,role));
      const done=units.filter(u=>B.marked(u,role)).length;
      const focus=units.find(u=>!B.marked(u,role))||units[0]||first;
      const start=first.no||'字母',range=last.no===start?B.number(first):`${start}–${last.no} 课`;
      return `<div><b>${when}</b>${jump(range,focus.id,B.roleOf(focus,role))}
        <span>${tip||''}</span><small>${done}/${units.length}</small></div>`;
    }).join('')}</div>`;
    if(t.s==='K')return `<p>香港韩国文化院 2026 秋季班为期 15 周。以下为自学建议，实际进度按老师通知。</p>`+
      weeks([0,1,2].map(i=>[`第 ${i*5+1}–${i*5+5} 周`,t.units.slice(4*i,4*i+4),i===2?'综合复习':'留一周复习']),'世宗 · 建议进度');
    if(t.s==='G'){
      const rows=summer=>B.weeks(t,summer).map((us,i)=>[`第 ${i+1} 周`,us]);
      return weeks(rows(false),'三周短期班 · 60 小时')+
        weeks(rows(true),'暑期特别班 · 校方教材表列出五周课次')+
        `<div class="ac-flex">${link(links.intensive,'三周班课表')}${link(links.summer,'暑期特别班课表')}${link(links.online,'线上课程与教材')}</div>`;
    }
    if(t.s==='Y'){
      const first=t.v.endsWith('1')?1:6;
      const rows=Array.from({length:5},(_,i)=>[`第 ${i+first} 周`,
        t.units.filter(u=>Math.max(0,Math.floor((u.no-1)/2))===first+i-1)]);
      return `<p>正规课程每级 10 周、200 小时。下面按每周两课建议自学节奏。可在同一课切换三本技能书。</p>`+
        weeks(rows,'新延世 · 本册建议进度')+
        `<div class="ac-flex">${link(links.yonsei,'延世分级目标')}${t.l>=5?jump('大学专题','academic'):''}</div>`;
    }
    return '';
  }
  function outcomes(t,role){
    if(!t.goals)return '';
    const title={K:'本册目标与 15 周建议',Y:'延世 '+t.l+' 级学习目标与进度',
      C:'经典版 '+t.l+' 级自评',R:'阅读第 '+t.v+' 册自评',G:'本册目标与两种课表'}[t.s];
    const intro={K:'按本册交际目标自评。',Y:'参考延世正规课程目标，上下册共用清单。',
      C:'按经典版上、下册的任务自评。',R:'按本册阅读练习自评。',G:'两版共用自评目标，已读记号分开保存。'}[t.s];
    return `<details class="bk-mini bk-goals">
      <summary>${title}　<span id="bk-goal-count">${goalCount(t)}</span></summary>
      <p>${intro}能在新情境独立做到再勾选。</p>
      ${t.goals.map(([text,key,part],i)=>{
        const u=B.units.get(key);
        return `<div class="bk-goal"><label><input type="checkbox" data-bk-goal="${i}" ${B.marked(goalScope,t.stage+'/'+i)?'checked':''}><span>${esc(text)}</span></label>
          ${jump('练习 '+next(),key,B.roleOf(u,role),part)}</div>`;
      }).join('')}${weekBlock(t,role)}
    </details>`;
  }
  function grade(t,role){
    const m=B.series[t.s],b=t.books.find(b=>b.role===role);
    const units=B.bookUnits(t,role),done=B.tally(t,role);
    const last=B.current().last,focus=units.find(u=>u.id===last?.id&&last.role===role&&!B.marked(u,role))||units.find(u=>!B.marked(u,role));
    const plan=Daily.today();
    return `<div class="ac-spread bk-head">${shelf()}${jump('教材错题 · '+B.wrong().length,'errors')}</div>
      <article class="ac-sheet bk-title" data-series="${t.s}">
        <div class="bk-group">${cover(t.s,t.v)}
        <div><span class="bk-label">${m.tag} · ${B.roles[role]}</span><h2>${role==='short3'?'三周完成延世韩国语':m.name} ${t.v}</h2>
          ${link(b.url,b.title)}<small>ISBN ${b.isbn}　·　${t.s==='K'?'世宗学堂':'延世大学出版社'}</small></div>
        </div>${roleTabs(t,role)}
        <p>${tips[role]}</p>${outcomes(t,role)}
        ${b.also?`<small>出版社目录的编号与书店记录有出入。本册按 ${link('https://www.aladin.co.kr/shop/wproduct.aspx?ISBN='+b.isbn,'Aladin')} 及 ${link('https://search.kyobobook.co.kr/search?keyword='+b.isbn,'教保文库')} 的书号列出。</small>`:''}
        <details class="bk-mini"><summary>版本与课号</summary><p>${m.about}</p>${t.s==='G'?link(links.intensive,'三周短期班课表'):''}${t.s==='K'?`<p>数字对应书上印刷页码。词汇语法册按课标示词汇起页和两个语法点所在页。请带正版主教材上课。${link(links.kcc,'文化院课表')}</p>`:''}</details>
        <div class="ac-spread"><label class="ac-muted">换册
          <select id="bk-select" aria-label="切换册次">${m.tracks.map(x=>`<option value="${x.id}" ${x.id===t.id?'selected':''}>${tag(x)}</option>`).join('')}</select>
        </label>${jump(focus?(done?'继续学习':'开始学习')+' '+icon('arrow'):'从头复习',focus?.id||units[0].id,role,'','ac-btn solid')}</div>
        <div class="ac-spread pl-book-actions">
          ${act('安排每日学习 '+next(),`data-pl-pick="${t.id}" data-pl-role="${role}"`)}
          ${act('整册练词 · '+StudyPlan.volume(t,role).deck.length,`data-pl-whole="${t.id}" data-pl-role="${role}"`)}
        </div>
        ${BookReview.summary(t,role,jump)}
      </article>
      <div class="ac-spread bk-head"><h3>分课目录</h3><span class="ac-muted">本册已读 ${done} / ${units.length}</span></div>
      <div class="ac-sheet bk-list">${units.map(u=>{
        const read=B.marked(u,role),tasks=B.allIds(u);
        const mistakes=tasks.filter(id=>B.answered(id)?.pick>0).length;
        const score=tasks.filter(id=>B.answered(id)?.pick===0).length;
        const details=[t.s==='G'?'三周班 · 第 '+Math.ceil(u.no/5)+' 周':'',u.pages?pageInfo(u,b):'',...(u.focus||(!u.no||role!=='drill'?[]:[u.task.g[1]?.[0]])),u.extra&&role==='drill'?u.extra:'',u.activities?'课堂 '+classDone(u)+'/2':'',u.guides?'导读 '+B.sectionsDone(u)+'/'+u.guides.length:'',score?'练习 '+score+'/'+tasks.length:'',mistakes?'待重练 '+mistakes:''].filter(Boolean);
        return jump(`<i class="bk-number ${read?'done':''}">${read?icon('check'):u.no?B.pad(u.no):'入门'}</i>
          <span><b>${read?B.number(u)+'　':''}${esc(u.zh)}${plan.book===u.id&&plan.bookRole===role?'<em>今日</em>':''}</b>
          <span lang="ko">${esc(u.alt?.[role]||u.ko)}</span>${details.length?`<small>${esc(details.join(' · '))}</small>`:''}</span>${next()}`,u.id,role,'','bk-hit');
      }).join('')}</div>
      <p class="bk-endnote ac-muted">每册独立标记读完，同一课的自编练习在配套书之间共享。${jump('版本与来源','info')}</p>`;
  }
  function words(u){
    const stats=Curriculum.stats(B.deck(u));
    return `<div class="ac-spread"><h3>本课词卡 <span>${u.words.length} 项</span></h3>${act('开始刷词 '+icon('arrow'),'data-bk-study','ac-btn solid')}</div>
      <p class="ac-muted">已学 ${stats.seen} 项 · 点词查看例句和用法，记忆进度全书架共用。</p>
      <div class="ac-spread"><label class="bk-check"><input id="bk-hide" type="checkbox" ${hideChinese?'checked':''}> 遮住中文</label>
      ${jump('去做语法题 '+next(),u.id,current.role,'grammar')}</div>
      <div class="bk-wordlist" data-hide="${hideChinese}">${u.words.map(([id,zh],i)=>{
        const w=B.word(id),p=getProg(w.id),ko=Curriculum.audio(w);
        return `<div class="bk-word">
          ${act(`<span lang="ko">${esc(w.ko)}</span><small>${esc(zh)}</small>`,`data-bk-word="${i}"`,'bk-wordtitle')}
          <span class="bk-word-state" aria-label="${p.status==='new'?'新词':p.status==='known'?'记得':'复习中'}">${p.status==='known'?icon('check'):p.status==='learning'?'复习':''}</span>
          ${speak(ko,'读词')}${Speaking.link(ko,zh,w.pron||'')}</div>`;
      }).join('')}</div>`;
  }
  function question(id,i){
    const item=B.exercise(id),isGrammar=LessonPractice.level(id)==='grammar',u=B.units.get(item.book);
    const companion=!!LessonPractice.get(id),subject=isGrammar?'grammar':'reading';
    const group=companion?LessonPractice.ids(u,subject):B.ids(u,subject);
    const index=group.length>1?' '+(i+1)+'/'+group.length:'';
    const q=isGrammar?Daily.variants(id)[0]:item.questions[0],saved=B.answered(id);
    const dayItem=Daily.lessons(Daily.today(),isGrammar?'grammar':'reading').find(t=>t.id===id);
    // A previous visit may have an answer, but a new assignment is still open.
    if(saved&&dayItem&&!dayItem.graded)session.retries.add(id);
    const pick=session.retries.has(id)?undefined:saved?.pick,graded=Number.isInteger(pick);
    const options=session.options[id]??=shuffle([0,1,2]);
    const passageHidden=!isGrammar&&!graded&&hearing;
    const full=isGrammar?item.examples[0].ko:'';
    const explain=isGrammar?q.why:q.explain;
    return `<section id="bk-${id}" class="bk-quiz">
        ${isGrammar?`<div class="ac-spread"><h3>${companion?'语境填空':u.no&&!(u.t.id==='G1'&&u.no<=3)?'语法填空':'字母练习'}${index}</h3>${dayItem&&!dayItem.graded?'<span class="bk-label">同步今日语法</span>':''}</div>
        <p class="bk-prompt" lang="ko">${formatTopikPassage(q.sentence)}</p>
        <p class="ac-muted">${esc(q.zh)}</p>`:
        `<div class="ac-spread"><h3>${passageHidden?'听后选择':companion?'同课精读':'阅读理解'}${index}</h3>
        <div class="ac-flex">${graded?'':act(passageHidden?'显示原文':'先听后读','data-bk-ear')}${speak(item.passage,'听短文')}</div></div>
        ${passageHidden?'<p class="bk-passage">点「听短文」，听完再作答。可随时显示原文。</p>':`<p class="bk-passage" lang="ko">${esc(item.passage)}</p>`}
        <p class="bk-prompt" lang="ko">${esc(q.promptKo)}</p>`}
        <div class="ex-options">${options.map((n,index)=>act(`<span lang="ko">${CIRCLED_NUMS[index]}　${esc(item.choices[n])}</span>${graded?(n===0?'✓':pick===n?'×':''):''}`,
          `data-bk-answer="${id}" data-pick="${n}" ${graded?'disabled':''} data-result="${!graded?'':n===0?'correct':pick===n?'wrong':''}" aria-pressed="${pick===n}"`,'bk-option')).join('')}</div>
        ${graded?`<div class="dy-feedback ${pick===0?'':'dy-error'}" role="status"><b>${pick===0?'答对了':'需要重练 · 正确答案 '+CIRCLED_NUMS[options.indexOf(0)]}${isGrammar?'　'+esc(item.pattern):''}</b>
           <p>${esc(explain)}</p>
           ${isGrammar?`<p lang="ko">${highlightExample(full,item.examples[0].hi)}</p>
           <div class="ac-flex">${speak(full,'读整句')}${Speaking.link(full,item.zh)}</div>${BookGrammar.help(id)}`:`<details><summary>中文翻译</summary><p>${esc(item.zh)}</p></details>${Contexts.forms(item)}`}
           ${window.ClaudeUI?.button('这题再讲讲',()=>ClaudeUI.about.question({title:isGrammar?item.pattern:'教材精读',passage:isGrammar?'':item.passage,question:isGrammar?q.sentence:q.promptKo,options:options.map(n=>item.choices[n]),answer:options.indexOf(0),pick:options.indexOf(pick),why:explain,zh:isGrammar?q.zh:item.zh}))??''}
           <div class="ac-spread">${act('再试一次',`data-bk-retry="${id}"`)}${group[i+1]?act('下一题 '+next(),`data-bk-goto="${group[i+1]}"`):jump('下一项 '+next(),u.id,current.role,isGrammar?'reading':'write')}</div>
        </div>`:''}
      </section>`;
  }
  function quiz(u,s){
    const add=LessonPractice.ids(u,s),expanded=add.includes(current.focus)||add.some(k=>session.retries.has(k))||
      $('bk-practice')?.querySelector('details[data-companion="'+u.id+s+'"]')?.open;
    return `${current.focus&&!add.includes(current.focus)?`<div class="bf-return">${jump('← 教材填空','forms')}</div>`:''}${B.ids(u,s).map(question).join('')}
      ${add.length?`<details class="pl-companion" data-companion="${u.id+s}" ${expanded?'open':''}>
        <summary>同课加练 · ${s==='grammar'?'语境填空':'精读'} ${add.length} ${s==='grammar'?'题':'篇'}</summary>
        ${add.map(question).join('')}</details>`:''}
      <p class="ac-muted">和今日同题时首次提交计入今日进度。重练可清除教材错题，保留每日首次成绩。</p>${s==='grammar'?jump('按句型找练习 '+next(),'forms'):''}`;
  }
  function shuffle(items){
    for(let i=items.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));[items[i],items[j]]=[items[j],items[i]];
    }
    return items;
  }
  const normal=s=>s.normalize('NFC').trim().replace(/\s+/g,' ').replace(/[.?!,。？！]/g,'').trim();
  function puzzle(u){
    const {example,mode}=session,g=B.grammar.get(B.ids(u,'grammar')[example]),ko=g.examples[0].ko;
    if(!session.pieces){
      const tokens=ko.split(/\s+/);
      session.pieces=shuffle(tokens);
      if(tokens.length>1&&tokens.join(' ')===ko)tokens.push(tokens.shift());
      session.used=[];
    }
    const {pieces,used,dictated,checked}=session;
    const ordered=mode==='order',attempt=ordered?used.map(i=>pieces[i]).join(' '):dictated||'';
    const good=checked&&normal(attempt)===normal(ko);
    const almost=checked&&!good&&normal(attempt).replaceAll(' ','')===normal(ko).replaceAll(' ','');
    return `<div class="ac-spread"><h3>句子练习</h3>
      <div class="ac-flex">${u.task.g.length>1?act('换一句','data-bk-swap'):''}${act(ordered?'改做听写':'改做拼句','data-bk-mode')}</div></div>
      <div class="bk-puzzle"><p>${ordered?'按词块拼出参考句。点已选的词可撤回。':'听示范句后写下来。核对时会检查韩文分词，忽略句末标点。'}</p>
      <p class="ac-muted">${esc(g.zh)}</p>
      ${ordered?`<div class="bk-sentence" aria-live="polite">${used.map((n,i)=>act(esc(pieces[n]),`data-bk-remove="${i}" lang="ko"`,'ac-btn')).join('')||'<span class="ac-muted">从下面选词</span>'}</div>
        <div class="ac-flex bk-tiles">${pieces.map((word,i)=>act(esc(word),`lang="ko" data-bk-add="${i}" ${used.includes(i)?'disabled':''}`,'ac-btn')).join('')}</div>`:
        `<div class="ac-flex">${speak(ko,'听示范句')}</div>
          <textarea id="bk-dictate" lang="ko" autocapitalize="off" autocomplete="off" spellcheck="false" rows="3" aria-label="韩文听写" placeholder="여기에 쓰세요.">${esc(attempt)}</textarea>`}
      <div class="ac-spread">${act('重新开始','data-bk-reset')}${act('核对句子',`data-bk-check ${ordered&&used.length!==pieces.length?'disabled':''}`,'ac-btn solid')}</div></div>
      ${checked?`<div role="status" class="dy-feedback ${good?'':'dy-error'}"><b>${good?'与参考句一致':almost?'字都对了，留意空格':'和下面的参考句比较一下'}</b>
          <p lang="ko">${esc(ko)}</p><p>${esc(g.attach)}</p><div class="ac-flex">${speak(ko)}${Speaking.link(ko,g.zh)}</div></div>`:''}`;
  }
  function sound(u){
    const [ko,phon,tip]=u.soundSample;
    return `<div class="ac-spread"><h3>${esc(u.sound)}</h3><span class="bk-label">发音练习</span></div>
      <div class="bk-sound"><b lang="ko">${esc(ko)}</b><p lang="ko">${esc(phon)}</p></div>
      <p>${esc(tip)}</p><div class="ac-flex">${speak(ko,'听示范')}${Speaking.link(ko,tip,phon)}</div>
      <p class="ac-muted">示范为韩语合成音。跟读可录音对比，参考文字和音高曲线自行回听。口音、语调提示不等于人工评分。</p>`;
  }
  const charCount=text=>Array.from(text.normalize('NFC').replace(/[\r\n]/g,'')).length;
  function lengthHint(u,text){
    const n=charCount(text),range=BOOK_LENGTHS[u.id];
    if(!range)return n+' / 1200';
    const [min,max]=range;
    return `${n} 字 · ${min===130?'约 150':min+'–'+max} 字 · ${n<min?'还差 '+(min-n)+' 字':n>max?'多了 '+(n-max)+' 字':'篇幅合适'}`;
  }
  function response(u){
    if(!u.response)return '';
    const [ko,zh]=u.response,[extra,more]=BOOK_EXTENDED[u.id]||[];
    const n=charCount(ko+(extra||''));
    return `<details class="bk-model bk-response"><summary>参考作答 · ${n} 字</summary>
      <p lang="ko">${esc(ko)}${extra?'\n'+esc(extra):''}</p>
      ${u.id==='Y61-04'?'<p lang="ko">추가 질문　교통비 지원을 신청하지 않은 가장 큰 이유는 무엇입니까?</p>':''}
      <div class="ac-flex">${speak(ko,extra?'听开头示范':'听参考作答')}${Speaking.link(ko,zh)}</div>
      <details class="bk-mini"><summary>中文提示</summary><p>${esc(zh)}${esc(more||'')}${u.id==='Y61-04'?'另问未申请的最主要原因，独立于上文计数。':''}</p></details>
      <small>${extra?'录音及跟读对应开头部分。':''}这是一种写法，请换成自己的例子和理由。</small></details>`;
  }
  // Reads the box at the moment of the tap, so the newest text is sent.
  const draftHelp=(id,title,task)=>window.ClaudeUI?.button('让 AI 老师批改',()=>ClaudeUI.about.draft({title,task,box:$(id)}))??'';
  function express(u){
    const prev=B.current().drafts[u.id]?.text||'';
    return `<h3>开口说，也可以写下来</h3><p class="bk-prompt">${esc(u.task.w)}</p>
      ${BookRecord.block(u.id+'/write')}
      ${u.response?`<details class="bk-mini"><summary>查看本课阅读材料</summary><p lang="ko" class="bk-passage">${esc(u.task.r[0])}</p>${speak(u.task.r[0],'听短文')}</details>`:''}
      <textarea id="bk-draft" rows="5" lang="ko" maxlength="1200" spellcheck="false" aria-label="本课韩文草稿" placeholder="여기에 써 보세요.">${esc(prev)}</textarea>
      <div class="ac-spread"><span class="ac-muted">随学习进度保存 · <span id="bk-count">${lengthHint(u,prev)}</span></span>${act('复制草稿','data-bk-copy')}</div>
      ${draftHelp('bk-draft','本课作文',u.task.w)}
      ${response(u)}
      <details class="bk-model"><summary>可借用的句型与示范</summary>
      ${u.task.g.map((_,i)=>{
        const g=B.grammar.get(B.ids(u,'grammar')[i]),{ko,hi}=g.examples[0];
        return `<div><b>${esc(g.pattern)}</b><p lang="ko">${highlightExample(ko,hi)}</p><small>${esc(g.zh)}</small>
        <div class="ac-flex">${speak(ko)}${Speaking.link(ko,g.zh)}</div></div>`;
      }).join('')}
      </details><div class="bk-rubric"><b>自查</b>${['按要求交代了人物、条件或具体例子','能用自己的词替换例句，助词和时态正确','符合对象和场合，句尾语体一致'].map(x=>`<label><input type="checkbox">${x}</label>`).join('')}</div>
      <p class="ac-muted">开放题请自行核对。跟读按钮使用上方示范句，草稿不会送到语音服务。${u.t.l>=3?act('练 TOPIK 写作 '+next(),'data-bk-writing'):''}</p>`;
  }
  const classDone=u=>Number(B.sectionRead(u,0))+Number(B.sectionRead(u,1));
  function classroom(u){
    const [goal,...tasks]=u.activities,m=u.models;
    const voice=tasks.includes('口语')||tasks.includes('拼读');
    const part=(kind,prompt,i)=>{
      const ko=m[2*i],zh=m[2*i+1];
      const note=B.current().drafts[B.sectionKey(u,i)]?.text||'';
      const source=kind==='阅读'?(u.id==='K4A-05'?link(links.sejong,'世宗学堂教材网站'):
        `<p class="bk-passage" lang="ko">${esc(u.task.r[0])}</p>`):kind==='听力'?speak(u.task.r[0],'听本课短文'):'';
      return `<section class="bk-guide">
        <div class="ac-spread"><b>${i+1}　${kind}</b>
          <label class="bk-check"><input data-bk-activity="${i}" type="checkbox" aria-label="${kind}完成" ${B.sectionRead(u,i)?'checked':''}> 已完成</label></div>
        <p class="bk-prompt">${esc(prompt)}</p>${source}
        ${i===m[4]&&voice?BookRecord.block(u.id+'/class'):''}
        <textarea data-bk-note="${i}" id="bk-note-${i}" rows="2" maxlength="300" aria-label="课堂${kind}回答" spellcheck="false" placeholder="${kind==='口语'||kind==='拼读'?'写下关键词，录音时尽量不看稿':'写下我的回答或要点'}">${esc(note)}</textarea>
        ${draftHelp('bk-note-'+i,'课堂练习',prompt+(['阅读','听力'].includes(kind)&&u.id!=='K4A-05'?'\n短文：'+u.task.r[0]:'')+'\n参考表达：'+ko)}
        <details class="bk-mini bk-answers"><summary>${['阅读','听力'].includes(kind)?'对照要点':'参考表达'}</summary>
          <p lang="ko">${esc(ko)}</p><p>${esc(zh)}</p>
          ${m[4]===i?`<div class="ac-flex">${speak(ko,'听示范')}${Speaking.link(ko,zh)}</div>`:''}
        </details></section>`;
    };
    return `<div class="ac-spread"><h3>${esc(goal)}</h3><span id="bk-activities" class="bk-label" role="status">已完成 ${classDone(u)} / 2</span></div>
      <p class="ac-muted">对照本课目标练习。参考表达可按实际情况改写，文字随进度保存。${u.id==='K1A-02'?'请用虚构资料。':''}</p>
      ${part(tasks[0],tasks[1],0)}${part(tasks[2],tasks[3],1)}
      <p class="bk-endnote ac-muted">课堂任务由 Hanteum 编写，勾选只记录本页进度。${jump('再练表达 '+next(),u.id,current.role,'write')}</p>`;
  }
  function guidedReading(u){
    return `<div class="ac-spread"><h3>对照原书</h3><span class="bk-label" id="bk-sections" role="status">已读 ${B.sectionsDone(u)} / ${u.guides.length} 篇</span></div>
      <p class="ac-muted">带着问题读正版课文。可以先听问题，把答案或主旨写成一句韩语。笔记自动保存。</p>
      ${u.guides.map(([zh,q,hint],i)=>{
        const title=u.sub[i],note=B.current().drafts[B.sectionKey(u,i)]?.text||'';
        return `<section class="bk-guide">
          <div class="ac-spread"><b>${i+1}　${esc(zh)}</b>
            <label class="bk-check"><input type="checkbox" data-bk-section="${i}" aria-label="${esc(zh)} 已读" ${B.sectionRead(u,i)?'checked':''}> 已读</label>
          </div><small lang="ko">${esc(title)}</small>
          <p lang="ko" class="bk-prompt">${esc(q)}</p>
          <div class="ac-spread">${speak(q,'听问题')}${Speaking.link(q,zh+' · 导读问题','')}</div>
          <details class="bk-mini"><summary>阅读提示</summary><p>${esc(hint)}</p></details>
          <textarea data-bk-note="${i}" maxlength="300" rows="2" aria-label="${esc(zh)} 阅读笔记" placeholder="写下我的回答或主旨">${esc(note)}</textarea>
        </section>`;
      }).join('')}<p class="ac-muted">篇目记号和本册的单元记号分别保存。${jump('做同主题阅读题 '+next(),u.id,current.role,'reading')}</p>`;
  }
  function core(u,part){
    if(part==='guide')return guidedReading(u);
    if(part==='class')return classroom(u);
    if(part==='words')return words(u);
    if(part==='sound')return sound(u);
    if(part==='build')return puzzle(u);
    if(part==='write')return express(u);
    return quiz(u,part);
  }
  function partsFor(u){
    return Object.entries(parts).filter(([k])=>k==='class'?u.activities:k==='guide'?u.guides:k!=='sound'||u.soundSample);
  }
  function paceBox(plan){
    const u=B.units.get(plan.book),p=B.press.get(plan.bookRef),mode=B.pace();
    const done=B.covered(null,plan),left=B.remaining(u,done);
    const checked=p?B.sectionRead(p,plan.bookStep):B.marked(u,plan.bookRole);
    const flag=p?'专题「已完成」':'本册「已读」';
    const ready=checked||(mode==='quick'?done.size>0:mode==='full'&&!left.terms&&!left.questions);
    const remaining=mode==='full'?`本课余 ${left.terms} 张新词、${left.questions} 道配套题。`:'';
    const msg=ready?'下个学习日往后进一项。':mode==='quick'?'交一题本课主练习就可前进。':mode==='mark'?'勾选'+flag+'后才会前进。':'词卡都学过、语法与阅读都提交后前进。';
    const labels={full:'学完本课',quick:'答过一题',mark:'手动标记'};
    return `<details class="bk-mini bk-pace" id="bk-pace">
      <summary>跟书节奏 · ${labels[mode]}</summary>
      <label>何时进入下一课
        <select id="bk-pace-mode">${Object.entries(labels).map(([key,title])=>`<option value="${key}" ${key===mode?'selected':''}>${title}</option>`).join('')}</select>
      </label>
      <p role="status">${remaining}${msg}</p>
      <small>每天最多进一项。「学完本课」和「手动标记」会分天安排还没做过的配套题，${StudyPlan.strict(plan)?'新词限本课，余下题量用关联练习补充。':'余下名额用备考内容补齐。'}勾选${flag}可直接安排下个学习日进一项。改节奏不换今天的题。</small>
    </details>`;
  }
  function followBox(u,role){
    const plan=Daily.today(),f=B.active(),active=plan.book===u.id&&plan.bookRole===role;
    const assigned=B.units.get(plan.book);
    const other=f?(assigned?StudyPlan.dayLabel(plan)+' · '+B.roles[plan.bookRole]:'本系列已到最后一课'):'按备考阶段学习';
    return `<div class="bk-follow"><div class="ac-spread">
      <b>${active?'今日正在学本课':'每日教材'}</b>
      ${active?act('停止跟书','data-bk-stop'):act(f?'改从本课开始':'设为每日教材','data-bk-follow','ac-btn')}
      </div>
      <p>${active?'单词、语法和阅读已排入今日计划。听力自选。':('当前 · '+other+'。换课保留已答题和草稿，听力自选。')}</p>
      ${active?paceBox(plan):''}
      ${active?act('看今日计划 '+next(),'data-bk-today')+act('调整教材',`data-pl-pick="${plan.bookRef?'topic':u.id}" data-pl-role="${role}"`):f?act('停止跟书','data-bk-stop'):''}</div>`;
  }
  function lesson(u,role,part){
    const t=u.t,prev=B.series[u.s].order.slice(0,u.index).reverse().find(x=>B.included(x,role));
    const nextUnit=B.nextUnit(u,role),marked=B.marked(u,role);
    const page=pageInfo(u,t.books.find(b=>b.role===role));
    const cnt=B.allIds(u).filter(id=>B.answered(id)?.pick===0).length;
    const nav=(x,txt)=>x?jump((txt==='上'?'← ':'')+txt+'一课'+(txt==='下'?' →':''),x.id,role,part):'<span></span>';
    return `<div class="bk-head ac-spread">${jump('← '+B.series[u.s].short+' '+t.v+' 目录',t.id,role)}
        <div class="ac-flex">${jump('错题 · '+B.wrong().length,'errors')}${jump('书架','shelf')}</div></div>
      ${E.direct(u)}<div class="bk-layout"><aside>
        <article class="ac-sheet bk-intro" data-series="${u.s}">
          <div class="ac-spread"><span class="bk-label">${B.label(u)}</span><small>${B.roles[role]} ${u.s==='G'?'· 三周班第 '+Math.ceil(u.no/5)+' 周':page}</small></div>
          <h2>${esc(u.zh)}</h2><p lang="ko" class="bk-original">${esc(u.alt?.[role]||u.ko)}</p>
          ${u.focus?`<p class="bk-focus">${u.focus.map(esc).join('　·　')}</p>`:''}
          ${u.extra&&role==='drill'?`<p class="bk-focus">练习册重点 · ${esc(u.extra)}</p>`:''}
          ${u.activities?jump('课堂 · '+esc(u.activities[0])+' '+next(),u.id,role,'class'):''}
          ${u.guides?jump('打开原书导读 · '+u.guides.length+' 篇 '+next(),u.id,role,'guide'):''}
          ${roleTabs(t,role,u)}
          ${T.short(u)}
          <details class="bk-mini"><summary>${u.pages?'原书页码与资源':'原书与资源'}</summary>${refs(u,role,true)}
          <p>${t.s==='K'?'词汇语法册标示本课词汇起页及两页语法。官方电子书或音频请打开对应书页。':'点书名查阅出版社资料。'}以下为配套练习。${jump('更多说明','info')}</p></details>
          <div class="bk-controls">${nav(prev,'上')}${act(marked?'✓ 本册已读':'标记本课已读',`data-bk-mark aria-pressed="${marked}"`,'ac-btn')}${nav(nextUnit,'下')}</div>
        </article>
        ${followBox(u,role)}
        <div class="bk-offline">${act('下载本课语音','data-bk-download')}<small id="bk-audio-status" role="status">含短文、例句与词卡</small></div>
      </aside>
      <section class="bk-content"><div class="bk-tabs" role="group" aria-label="本课练习">${partsFor(u).map(([p,title])=>
        act((!u.no||u.t.id==='G1'&&u.no<=3)&&p==='grammar'?'字母':title,`data-bk-part="${p}" aria-pressed="${p===part}"`,'bk-part')).join('')}</div>
        <article class="ac-sheet bk-practice" id="bk-practice">${core(u,part)}</article>
        <div class="bk-foot ac-spread"><span>本课答对 ${cnt} / ${B.allIds(u).length}　·　配套练习</span>
          ${nextUnit?jump('下一课 · '+esc(nextUnit.zh)+' '+next(),nextUnit.id,role,part):jump('回到本册',t.id,role)}</div></section></div>`;
  }
  function errors(){
    const ids=B.wrong();
    return `<div class="ac-spread bk-head">${shelf()}${returnPage?jump('继续本课 '+next(),returnPage.id,returnPage.role,returnPage.part):''}</div>
      <h2>教材错题 · ${ids.length}</h2><p class="ac-muted bk-endnote">${ids.length?'选择一道重练。答对后会自动移出，历史首次成绩不变。':'暂时没有待重练的教材题。'}</p>
      <div class="ac-sheet bk-list">${ids.map(id=>{
        const item=B.exercise(id),u=B.units.get(item.book),s=LessonPractice.level(id);
        return act(`<span><small>${B.label(u)} · ${s==='grammar'?'语法':'阅读'}</small><b>${esc(u.zh)}　${esc(item.pattern||item.questions[0].promptKo)}</b></span>${next()}`,
          `data-bk-miss="${id}"`,'bk-hit');
      }).join('')}</div>`;
  }
  function url(){
    const {id,role,part,focus}=current;
    const hash=id==='shelf'?'#books':'#books/'+[id,role,part,focus].filter(Boolean).join('/');
    if(location.hash!==hash)try{history.replaceState(history.state,'',location.pathname+location.search+hash)}catch{}
  }
  function hashTarget(){
    const [hash,id,role,part,focus]=location.hash.split('/');
    if(hash==='#books')return {id:id||'shelf',role,part,focus};
  }
  function leave(){
    BookRecord.leave();
    if(hashTarget())try{history.replaceState(history.state,'',location.pathname+location.search)}catch{}
  }
  function newSession(){
    hearing=false;
    return {example:0,mode:'order',options:{},retries:new Set()};
  }
  function changePuzzle(){
    session.pieces=null;session.checked=false;session.dictated='';
  }
  function render(anchor){
    const {id,role,part}=current;
    const u=B.units.get(id),t=B.tracks.get(id);
    const top=anchor?$(anchor)?.getBoundingClientRect().top:undefined;
    const p=B.press.get(id);
    const test=BookReview.fromRoute(id);
    root.innerHTML=test?BookReview.page(test,role,{jump,act,next,speak}):p?E.page(p,role):id==='press'?E.catalogue():id==='academic'?E.academic():id==='forms'?BookGrammar.page():id==='patterns'?Q.page(current):id==='themes'?T.page(role):u?lesson(u,role,part):t?grade(t,role):id==='info'?
      `<div class="bk-head ac-spread">${shelf()}${returnPage?jump('返回本课',returnPage.id,returnPage.role,returnPage.part):''}</div>${sourceInfo()}`:id==='errors'?errors():library();
    if(id==='info')root.querySelector('details').open=true;
    if(id==='shelf')search();
    if(id==='press')E.search();
    if(id==='forms')BookGrammar.search();
    if(id==='patterns')Q.results();
    if(id==='themes')T.search();
    BookRecord.sync();
    if(top!=null&&$(anchor))window.scrollBy(0,$(anchor).getBoundingClientRect().top-top);
    url();
  }
  function choose(target){
    const {id,role,part,focus}=typeof target==='string'?{id:target}:target;
    const u=B.units.get(id),t=B.tracks.get(id);
    if(u){
      if(!session||current.id!==id){
        session=newSession();
        if(role==='drill'&&u.task.g.length>1)session.example=1;
      }
      const selected=B.roleOf(u,role||(current.id===id?current.role:''));
      const mode=partsFor(u).some(([k])=>k===part)?part:defaults[selected]||'words';
      current={id,role:selected,part:mode};
      if((mode==='grammar'&&B.grammar.get(focus)?.book===id)||
        (LessonPractice.get(focus)?.book===id&&LessonPractice.level(focus)===mode))current.focus=focus;
      returnPage=current;
      B.remember(u,selected);
    }else if(t){
      current={id,role:t.books.find(b=>b.role===role)?.role||t.books[0].role};
    }else if(BookReview.fromRoute(id)){
      const test=BookReview.fromRoute(id);
      current={id,role:test.books.find(b=>b.role===role)?.role||test.books[0].role};
    }else if(B.press.has(id))current=E.choose(B.press.get(id),role);
    else if(id==='themes')current=T.choose(role);
    else if(id==='patterns')current=Q.choose({role,part});
    else current={id:['errors','info','press','forms','academic'].includes(id)?id:'shelf'};
  }
  function open(target){
    if(target)choose(target);
    render();
    if(target){
      window.scrollTo(0,0);
      if(current.focus)scrollToPart('bk-'+current.focus);
    }
  }
  function refresh(){
    if(BookRecord.active()||document.activeElement?.matches('#bk-draft,#bk-dictate,#bk-query,#bf-search,#bp-query,#bp-draft,#bq-entry,#bq-search,#bt-query,#bt-draft,[data-bk-note]'))return;
    render('bk-practice');
  }
  function study(u){
    PlanUI.practice(u,current.id===u.id?current.role:PlanUI.practiceRole(u));
  }
  function backLink(u){
    const div=$('book-deck-back');
    div.hidden=!u;
    div.innerHTML=u?jump('← '+StudyPlan.title(u,PlanUI.practiceRole(u))+' · '+esc(u.zh),u.id,PlanUI.practiceRole(u)||current.role,'words'):'';
  }
  function endDeck(u){
    return `<div class="ac-sheet wd-finish"><h3>本课词卡已刷完</h3><p class="ac-muted">到期后可在每日单词中复习。</p>
      <div class="ac-flex">${jump('继续做题 '+icon('arrow'),u.id,PlanUI.practiceRole(u)||current.role,'grammar','ac-btn solid')}
      ${act('再刷一遍',`data-bk-again="${u.id}"`,'ac-btn')}</div></div>`;
  }
  function scrollToPart(id='bk-practice'){
    const node=$(id);
    if(!node)return;
    const y=node.getBoundingClientRect().top-document.querySelector('header').getBoundingClientRect().height-(id==='bk-practice'?59:12);
    if(y<0||y>100)window.scrollBy(0,y);
  }
  async function click(e){
    const button=e.target.closest('button');
    if(!button||button.disabled)return;
    const d=button.dataset;
    if(BookGrammar.click(d))return;
    if(d.bkOpen){
      if(button.closest('#modal-detail'))closeWordDetail();
      if(d.bkOpen===current.id&&activeTab==='books'&&B.press.has(current.id)){
        KoreanAudio.stop();
        choose({id:d.bkOpen,role:d.bkRole});
        render();scrollToPart('bp-topic');return;
      }
      const same=d.bkOpen===current.id&&activeTab==='books'&&B.units.has(current.id);
      if(same){
        KoreanAudio.stop();
        choose({id:d.bkOpen,role:d.bkRole,part:d.bkPart});
        render('bk-practice');
        scrollToPart();
      }else switchTab('books',{id:d.bkOpen,role:d.bkRole,part:d.bkPart});
      return;
    }
    if(d.bkAgain){study(B.units.get(d.bkAgain));return}
    if(activeTab!=='books'||!root.contains(button))return;
    if(BookReview.act(button,current)){
      render();
      if(d.bv==='pick')root.querySelector('.dy-feedback')?.scrollIntoView({block:'nearest'});
      else window.scrollTo(0,0);
      return;
    }
    if(T.click(d,current)||Q.click(d,current)||E.click(d,current))return;
    if('bkMore' in d){shown+=25;search();return}
    if('bkClear' in d){query=$('bk-query').value='';search();$('bk-query').focus();return}
    if('bkStop' in d){B.follow(null);render('bk-practice');showTinyNotice('已恢复按备考阶段安排。已作答的练习保留。');return}
    if(d.bkMiss){
      const id=d.bkMiss,item=B.exercise(id);
      choose({id:item.book,role:B.current().last?.role,part:LessonPractice.level(id),focus:LessonPractice.get(id)?id:undefined});
      session.retries.add(id);render();scrollToPart('bk-'+id);return;
    }
    const {id,role}=current,u=B.units.get(id);
    if(!u)return;
    if(d.bkPart){
      KoreanAudio.stop();choose({id,role,part:d.bkPart});render('bk-practice');scrollToPart();return;
    }
    if('bkDownload' in d){AudioPacks.download(button,$('bk-audio-status'),AudioPacks.files('book:'+u.id));return}
    if('bkStudy' in d){PlanUI.practice(u,role);return}
    if('bkWord' in d){
      const [key,zh]=u.words[+d.bkWord];
      openWordDetail(B.word(key).id,zh);return;
    }
    if('bkMark' in d){B.toggle(u,role);render('bk-practice');return}
    if('bkFollow' in d){
      const plan=B.follow(u,role);
      const scheduled=['grammar','reading'].some(s=>plan[s].some(t=>B.ourQuestion(t.id)?.book===id));
      render('bk-practice');
      showTinyNotice(scheduled?'已从本课安排每日练习。':'保留今天已答的题，本课可在选做中练习。');
      return;
    }
    if('bkToday' in d){switchTab('home');return}
    if('bkWriting' in d){switchTab('writing',u.t.l>=5?54:u.t.l>=3?53:51);return}
    if('bkCopy' in d){
      const input=$('bk-draft');
      try{await navigator.clipboard.writeText(input.value);showTinyNotice('草稿已复制。')}
      catch{input.select();showTinyNotice('已选中草稿，可使用系统复制。')}
      return;
    }
    if(d.bkAnswer){
      const key=d.bkAnswer;
      if(B.exercise(key)?.book!==u.id||B.answered(key)&&!session.retries.has(key))return;
      B.submit(key,+d.pick);
      session.retries.delete(key);
      render('bk-'+key);
      $('bk-'+key)?.querySelector('.dy-feedback')?.scrollIntoView({block:'nearest'});
      return;
    }
    if(d.bkGoto){scrollToPart('bk-'+d.bkGoto);return}
    if(d.bkRetry){
      session.retries.add(d.bkRetry);delete session.options[d.bkRetry];
      render('bk-'+d.bkRetry);scrollToPart('bk-'+d.bkRetry);return;
    }
    if('bkEar' in d){hearing=!hearing;KoreanAudio.stop();render('bk-practice');return}
    if('bkReset' in d)changePuzzle();
    else if('bkSwap' in d){session.example=(session.example+1)%u.task.g.length;changePuzzle()}
    else if('bkMode' in d){session.mode=session.mode==='order'?'dictate':'order';changePuzzle()}
    else if('bkAdd' in d){session.used.push(+d.bkAdd);session.checked=false}
    else if('bkRemove' in d){session.used.splice(+d.bkRemove,1);session.checked=false}
    else if('bkCheck' in d)session.checked=true;
    else return;
    render('bk-practice');
    if(session.checked)$('bk-practice')?.querySelector('.dy-feedback')?.scrollIntoView({block:'nearest'});
  }
  function init(){
    window.addEventListener('pageshow',e=>{
      if(e.persisted||activeTab!=='books'||!current.focus)return;
      const target=current;
      requestAnimationFrame(()=>{
        if(activeTab==='books'&&current===target)scrollToPart('bk-'+target.focus);
      });
    });
    document.addEventListener('click',click);
    root.addEventListener('keydown',e=>{
      if(e.target.id==='bq-entry'&&e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){
        e.preventDefault();Q.click({bq:'check'},current);
      }
    });
    root.addEventListener('change',e=>{
      if(e.target.matches('[data-bp-mark]'))E.change(current,e.target);
      if(e.target.matches('[data-bk-goal]')){
        const t=B.tracks.get(current.id),i=e.target.dataset.bkGoal;
        if(e.target.checked!==B.marked(goalScope,t.stage+'/'+i))B.toggle(goalScope,t.stage+'/'+i);
        $('bk-goal-count').textContent=goalCount(t);
      }
      if(e.target.matches('[data-bk-activity]')){
        const u=B.units.get(current.id),i=+e.target.dataset.bkActivity;
        if(e.target.checked!==B.sectionRead(u,i))B.toggle(u,'reader/'+i);
        $('bk-activities').textContent=`已完成 ${classDone(u)} / 2`;
      }
      if(e.target.matches('[data-bk-section]')){
        const u=B.units.get(current.id),i=+e.target.dataset.bkSection;
        if(e.target.checked!==B.sectionRead(u,i))B.toggle(u,'reader/'+i);
        $('bk-sections').textContent=`已读 ${B.sectionsDone(u)} / ${u.guides.length} 篇`;
      }
      if(e.target.id==='bk-pace-mode'){
        B.setPace(e.target.value);
        $('bk-pace').outerHTML=paceBox(Daily.today());
        $('bk-pace').open=true;
        $('bk-pace-mode').focus({preventScroll:true});
      }
      if(e.target.matches('.bf-filter select'))BookGrammar.input(e.target);
      if(['bt-series','bt-only','bt-done'].includes(e.target.id))T.input(e.target,current);
      if(e.target.id==='bq-status')Q.input(e.target);
      if(e.target.id==='bk-select')open({id:e.target.value,role:current.role});
      if(e.target.id==='bk-hide'){
        hideChinese=e.target.checked;
        root.querySelector('.bk-wordlist').dataset.hide=String(hideChinese);
      }
    });
    root.addEventListener('input',e=>{
      const {id,value}=e.target;
      E.input(current,e.target);
      Q.input(e.target);
      T.input(e.target,current);
      if(id==='bf-search')BookGrammar.input(e.target);
      if(e.target.matches('[data-bk-note]'))B.draft(B.units.get(current.id),value,+e.target.dataset.bkNote);
      if(id==='bk-query'){query=value;shown=25;search()}
      if(id==='bk-dictate'){
        session.dictated=value;session.checked=false;
        $('bk-practice').querySelector('.dy-feedback')?.remove();
      }
      if(id==='bk-draft'){
        $('bk-count').textContent=lengthHint(B.units.get(current.id),value);
        B.draft(B.units.get(current.id),value);
      }
    });
  }
  function related(index){
    const t=B.tracks.get(routes[index]);
    return jump('查看相关教材 '+next(),t.id);
  }
  return {init,open,home,courseLink,searchTerms,findBooks,findTopics,topicLabel:E.label,topicCategories:E.cats,cover,pageInfo,relatedWord,senseCard,backLink,endDeck,refresh,leave,hashTarget,related};
})();
