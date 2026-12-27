// The AI teacher on screen. It appears only on a device where the owner has opened an
// account, never inside a timed paper, and its answers never change the study record.
// Its words are always shown as text: a reply can never become markup or code.
window.AiUI=(()=>{
  'use strict';
  const H=window.PhoneAI,X=AiContext,$=id=>document.getElementById(id),icon=name=>Academy.icon(name);
  const LANG={yue:'广东话',hant:'繁体书面语',hans:'简体书面语',ja:'日本語',en:'English'};
  const PAGES=[['ask','提问'],['sentence','造句'],['text','精读'],['quiz','新题'],['voice','会话'],['coach','诊断'],['history','记录']];
  const KIND={particle:'助词',ending:'词尾',word:'用词',collocation:'搭配',spelling:'拼写',spacing:'空格',order:'语序',honorific:'敬语',register:'语体',meaning:'意思'};
  const PATIENCE='最高档思考，通常要几分钟。请留在应用里。Claude 中途断线需要重新提问。';
  const root=$('panel-ai'),here={page:'ask',params:{}};
  // The record of the result on screen, so that it can be shown again after reading a sentence aloud.
  let shown=false,result='';

  // ---------- Preferences ----------
  let prefs={lang:'yue',level:'auto',minutes:30,quick:false};
  try{prefs={...prefs,...JSON.parse(localStorage.getItem('hanteum_ai_prefs')||'{}')};}catch{}
  if(!LANG[prefs.lang])prefs.lang='yue';if(!X.LEVELS[prefs.level])prefs.level='auto';prefs.quick=prefs.quick===true;
  const setPref=c=>{Object.assign(prefs,c);try{localStorage.setItem('hanteum_ai_prefs',JSON.stringify(prefs));}catch{}};
  const options=(map,now)=>Object.entries(map).map(([k,v])=>`<option value="${esc(k)}" ${k===String(now)?'selected':''}>${esc(v)}</option>`).join('');
  const field=(label,key,map)=>`<label class="ai-field">${label}<select data-pref="${key}">${options(map,prefs[key])}</select></label>`;
  const langField=()=>field('讲解语言','lang',LANG);
  const levelField=()=>field('程度','level',{auto:X.level().n+' 级 · 跟随计划',...Object.fromEntries([1,2,3,4,5,6].map(n=>[n,n+' 级']))});
  // Claude always thinks as long as it needs, by the owner's choice.
  const quickBox=()=>AI.has('gpt')?`<label class="ai-check" title="同一个模型，少想一点，快些回答${AI.has('claude')?'。Claude 一律用最高档':''}"><input type="checkbox" data-pref="quick" ${prefs.quick?'checked':''}> 快答${AI.has('claude')?'（只限 GPT）':''}</label>`:'';
  const quickly=(who=[AI.main()])=>prefs.quick&&!who.includes('claude');
  const bindPrefs=el=>el.querySelectorAll('[data-pref]').forEach(s=>{s.onchange=()=>setPref({[s.dataset.pref]:s.type==='checkbox'?s.checked:s.value});});
  const chosenLevel=()=>prefs.level==='auto'?0:+prefs.level;

  // ---------- What ends when a page or a window is closed ----------
  /** A recording, a call or an unfinished answer belongs to the page or window that began it. */
  function scope(){
    const work=new Set();
    return {uses(f){work.add(f);return ()=>work.delete(f);},end(){for(const f of [...work])try{f();}catch{}work.clear();}};
  }
  const page=scope();
  const draftKey=k=>'hanteum_ai_draft_'+(H.active()?H.scope()+'_':'')+k;
  const draft={get:k=>{try{return sessionStorage.getItem(draftKey(k))||'';}catch{return '';}},set(k,v){try{v?sessionStorage.setItem(draftKey(k),v):sessionStorage.removeItem(draftKey(k));}catch{}}};
  const toast=text=>showTinyNotice(text);
  /** AI.job, with a word when the other teacher had to step in. */
  const work=(what,data,on=()=>{},signal)=>AI.job(what,data,e=>{if(e.type==='switch')toast(`${AI.NAMES[e.from]} 暂时用不到，改由 ${AI.NAMES[e.to]} 回答。`);on(e);},signal);
  const keep=(id,type,title,data)=>AI.records.set(id,type,title,data).catch(()=>{});
  const busy=(b,on,text)=>{b.disabled=on;if(text)b.textContent=text;};
  // A second tap in place of a question.
  function twice(b,text,work){
    if(!b)return;
    const old=b.textContent;
    b.onclick=()=>{if(b.dataset.sure)return work();b.dataset.sure=1;b.textContent=text;setTimeout(()=>{if(b.isConnected){delete b.dataset.sure;b.textContent=old;}},5000);};
  }
  /** Runs one piece of work behind a button: busy state, errors that stay, and stopping when the page is left. */
  async function run(life,{button,status,wait=PATIENCE},work){
    const stop=new AbortController(),off=life.uses(()=>stop.abort()),label=button.textContent;
    let ok=false;
    busy(button,true);status.classList.remove('ai-fault');status.textContent=quickly()?'请稍等。':wait;
    try{await work(stop.signal,text=>{status.textContent=text;});ok=true;status.textContent='';}
    catch(e){status.textContent=e?.code==='stopped'?'':AI.say(e)+(e?.code==='offline'?'三十分钟内再按一次，会接回同一个工作，不会重复收费。':'');status.classList.add('ai-fault');}
    finally{off();if(button.isConnected)busy(button,false,label);}
    return ok;
  }

  // ---------- Text from the model ----------
  const HANGUL=/[가-힣ㄱ-ㅣ](?:[가-힣ㄱ-ㅣ0-9\s.,!?~·…‘’“”'"():/-]*[가-힣ㄱ-ㅣ.!?])?/g;
  /** Escaped text in which every run of Korean can be tapped to hear it. */
  function tappable(value){
    const text=String(value??'');
    let out='',at=0;
    for(const m of text.matchAll(HANGUL)){
      // Grammar labels such as -는데 are read as well, single letters are not.
      const say=m[0].trim(),plain=!/[가-힣]/.test(say);
      out+=esc(text.slice(at,m.index))+(plain?`<span lang="ko">${esc(m[0])}</span>`:`<button type="button" class="ai-ko" lang="ko" data-speak="${esc(say)}">${esc(m[0])}</button>`);
      at=m.index+m[0].length;
    }
    return out+esc(text.slice(at));
  }
  /** Paragraphs, lists, bold and https links. Nothing else is taken as a format. */
  function md(text){
    const bold=s=>s.split(/(\*\*[^*\n]+\*\*)/).map((x,i)=>i%2?`<strong>${tappable(x.slice(2,-2))}</strong>`:tappable(x)).join('');
    const line=s=>s.split(/(\[[^\]\n]{1,200}\]\(https:\/\/[^\s)]+\))/).map((x,i)=>{
      const m=i%2&&/^\[(.*)\]\((https:\/\/[^\s"'<>]+)\)$/.exec(x);
      return m?`<a href="${esc(m[2].replace(/[?&]utm_source=openai/,''))}" target="_blank" rel="noopener noreferrer">${esc(m[1])} ↗</a>`:bold(x);
    }).join('');
    let out='',open='';
    const close=()=>{if(open){out+=`</${open}>`;open='';}};
    for(const raw of String(text).replace(/\r/g,'').split('\n')){
      const s=raw.trim(),li=/^(?:[-•]|(\d{1,2})[.)、])\s+(.*)/.exec(s);
      if(li){const tag=li[1]?'ol':'ul';if(open!==tag){close();out+=`<${tag}${li[1]?` start="${+li[1]}"`:''}>`;open=tag;}out+=`<li>${line(li[2])}</li>`;}
      else{close();if(s)out+=`<p>${line(s.replace(/^#{1,4}\s+/,''))}</p>`;}
    }
    close();
    return out;
  }
  const p=(text,cls='')=>text?`<p ${cls?`class="${cls}"`:''}>${tappable(text)}</p>`:'';
  const speak=text=>`<button type="button" class="ac-link ai-say" data-speak="${esc(text)}" aria-label="朗读">▶ 朗读</button>`;
  const fixes=rows=>rows.map(f=>`<li><small>${KIND[f.kind]||''}</small><p lang="ko"><del>${esc(f.said)}</del> → <b>${esc(f.better)}</b></p>${p(f.why)}</li>`).join('');
  const list=(title,rows)=>rows.length?`<h3>${title}</h3><ul class="ai-points">${rows.join('')}</ul>`:'';

  // ---------- Pictures and dictation ----------
  function photo(file,side=1800){
    return new Promise((ok,no)=>{
      const url=URL.createObjectURL(file),img=new Image();
      img.onload=()=>{
        // Redrawing also drops the place and time that phones store in a picture.
        const k=Math.min(1,side/Math.max(img.width,img.height)),c=document.createElement('canvas');
        c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
        c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);ok(c.toDataURL('image/jpeg',0.86));
      };
      img.onerror=()=>{URL.revokeObjectURL(url);no(AI.fault('image_type'));};
      img.src=url;
    });
  }
  /** One picture beside a text box. Returns { get, set }. */
  function pictures(el,changed=()=>{}){
    const shot=el.querySelector('.ai-photo'),input=el.querySelector('[type=file]');
    let image='';
    const set=x=>{image=x;shot.hidden=!x;if(x)shot.querySelector('img').src=x;changed();};
    input.onchange=async()=>{
      const f=input.files[0];input.value='';
      if(f)try{set(await photo(f));}catch(e){toast(AI.say(e));}
    };
    shot.querySelector('button').onclick=()=>set('');
    return {get:()=>image,set};
  }
  const photoBox='<div class="ai-photo" hidden><img alt="准备发送的照片"><button type="button" class="ac-link">移除照片</button></div>';
  const photoButton='<label class="ai-tool">照片<input type="file" accept="image/*"></label>';
  /** Adds dictation to a text box. The recording is kept until its words have arrived. */
  function dictate(life,button,box,lang,heard=()=>{}){
    let r=null,off=null,watch=0,held=null;
    const idle=()=>{clearInterval(watch);off?.();r=off=null;button.setAttribute('aria-pressed','false');button.textContent=held?'再识别一次':'说话';button.disabled=false;};
    async function read(){
      busy(button,true,'识别中');
      try{
        const text=(await AI.hear(held,lang())).trim();
        held=null;
        if(box.isConnected&&text){box.value=(box.value.trim()+' '+text).trim();box.dispatchEvent(new Event('input'));heard();box.focus({preventScroll:true});}
        if(!text)toast('没有听到内容，请再说一次。');
      }catch(e){toast(AI.say(e)+(button.isConnected?'录音还在，可以再识别一次。':''));}
      idle();
    }
    button.onclick=async()=>{
      if(held)return read();
      if(r){r.stop();return;}
      KoreanAudio.stop();
      const stop=new AbortController();
      off=life.uses(()=>{stop.abort();idle();});
      button.disabled=true;
      watch=setInterval(()=>{if(!button.isConnected){stop.abort();idle();}},400);
      try{
        r=await AiTalk.record(stop.signal);button.disabled=false;button.textContent='停止';button.setAttribute('aria-pressed','true');
        const sound=await r.done;
        if(stop.signal.aborted)return;
        clearInterval(watch);held=sound;await read();
      }catch(e){if(e.code!=='stopped')toast(AI.say(e));idle();}
    };
  }

  // ---------- The other teacher ----------
  /** Under a result: the same work done afresh by the other teacher, who does not see the first answer. */
  function another(life,el,first,make,draw){
    if(!AI.pair()||!AI.NAMES[first])return;
    const next=AI.other(first),box=document.createElement('div');
    box.className='ai-second';box.innerHTML=`<button type="button" class="ac-btn">请 ${AI.NAMES[next]} 也看看</button><p class="ai-status" role="status"></p>`;
    el.append(box);
    const b=box.querySelector('button');
    b.onclick=()=>run(life,{button:b,status:box.querySelector('.ai-status')},async signal=>{
      const {data}=await make(next,signal);
      box.innerHTML=`<h3 class="ai-who">${AI.NAMES[next]} 的看法</h3><div></div>`;draw(box.lastElementChild,data);
    });
  }
  const signed=r=>r.teachers?.length?`<p class="ac-muted ai-by">由 ${r.teachers.map(t=>AI.NAMES[t]).join(' 和 ')} 回答</p>`:'';

  // ---------- Conversation ----------
  /**
   * `ref` is what the conversation is about: null for the general course, or { text } with
   * the material. `keepAs` names the draft that survives a reload, `resume` picks up an answer.
   */
  function chat(life,el,{kind='ask',ref=null,title='',messages=[],item=AI.id(),begin=false,hints=[],small=false,keepAs='',resume='',search=false,pictured=false,selectedTeacher=''}={}){
    const profile=H.scope();
    let running=null,last='';
    el.innerHTML=`<div class="ai-chat">
      ${AI.pair()?`<div class="ai-route"><span>这次请谁讲解</span><select aria-label="选择讲解老师" data-teacher><option value="">跟随设置 · ${AI.NAMES[AI.main(kind)]}</option><option value="gpt">只问 GPT</option><option value="claude">只问 Claude</option></select></div>`:''}
      <div class="ai-talk" aria-live="polite"></div>
      ${hints.length?`<div class="ai-hints">${hints.map((h,i)=>`<button type="button" data-hint="${i}">${esc(h)}</button>`).join('')}</div>`:''}
      <form class="ai-form">
        <textarea rows="${small?2:3}" aria-label="问题" placeholder="${small?'追问，或写一句韩文':'想问什么？也可以加照片或直接说话。'}"></textarea>
        ${photoBox}
        <div class="ai-tools">
          <button type="button" class="ai-tool" data-mic aria-pressed="false">说话</button>${photoButton}
          <button type="button" class="ai-tool" data-search aria-pressed="${search}" title="只搜索韩国国立国语院、TOPIK 等官方网站">查官方资料</button>${quickBox()}
          <button class="ac-btn solid" data-send>发送</button>
        </div>
      </form></div>`;
    bindPrefs(el);
    const q=s=>el.querySelector(s),talk=q('.ai-talk'),box=q('textarea'),go=q('[data-send]'),image=pictures(el);
    if(q('[data-teacher]')&&['gpt','claude'].includes(selectedTeacher))q('[data-teacher]').value=selectedTeacher;
    const bubble=(role,html)=>{const d=document.createElement('div');d.className='ai-'+role;d.innerHTML=html;talk.append(d);return d;};
    const links=l=>{const ok=(l||[]).filter(x=>/^https:\/\//.test(x.url));return ok.length?`<p class="ai-links">${ok.map(x=>`<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)} ↗</a>`).join('')}</p>`:'';};
    const show=(m,pic)=>{const d=draw(m,pic);if(m.role==='assistant')opinion(d,m);return d;};
    const draw=(m,pic)=>bubble(m.role==='user'?'me':'it',m.role==='user'?`<p>${esc(m.text)}</p>${pic?`<img src="${pic}" alt="">`:m.photo?'<p class="ai-wait">照片没有保存，要再问请重新加入。</p>':''}`:md(m.text)+links(m.links)+(m.note?`<p class="ai-wait">${esc(m.note)}</p>`:''));
    const saved=()=>profile===H.scope()&&keep(item,'chat',title||messages.find(x=>x.role==='user')?.text.slice(0,60)||'对话',{kind,ref,messages});
    /** Who answered, and what the other teacher says to the same question without seeing this answer. */
    function opinion(d,m){
      if(!AI.NAMES[m.by])return;
      d.insertAdjacentHTML('afterbegin',`<small class="ai-by">${AI.NAMES[m.by]}</small>`);
      const next=AI.other(m.by),block=(x)=>`<small class="ai-by">${AI.NAMES[x.by]}</small>${md(x.text)}${links(x.links)}`,box=document.createElement('div');
      if(m.second){box.className='ai-second';box.innerHTML=block(m.second);d.append(box);return;}
      if(!AI.pair())return;
      box.innerHTML=`<button type="button" class="ac-link">问 ${AI.NAMES[next]} 怎么看</button>`;d.append(box);
      box.firstChild.onclick=async()=>{
        const stop=new AbortController(),off=life.uses(()=>stop.abort());
        let said='',due=0;
        const paint=()=>{due=0;box.innerHTML=block({by:next,text:said});};
        box.className='ai-second';box.innerHTML=`<p class="ai-wait">${AI.NAMES[next]} 思考中</p>`;
        try{
          const before=messages.slice(0,messages.indexOf(m)).slice(-24).map(({role,text})=>({role,text}));
          const done=await work('talk',{teacher:next,only:true,kind,lang:prefs.lang,quick:prefs.quick,search,context:ref?.text||X.course(chosenLevel()),messages:before,...(last&&{image:last})},e=>{if(e.type==='text'){said+=e.text;due||=requestAnimationFrame(paint);}},stop.signal);
          cancelAnimationFrame(due);
          m.second={by:done.teacher,text:done.text,links:done.links||[]};box.innerHTML=block(m.second);saved();
        }catch(e){
          cancelAnimationFrame(due);
          box.innerHTML=e.code==='stopped'?'':`<p class="ai-fault">${esc(AI.say(e))}</p>`;
        }
        off();
      };
    }
    messages.forEach(m=>show(m));
    const grow=()=>{box.style.height='auto';box.style.height=Math.min(box.scrollHeight+2,260)+'px';if(keepAs&&profile===H.scope())draft.set(keepAs,box.value);};
    if(keepAs)box.value=draft.get(keepAs);
    box.oninput=grow;
    async function ask(text,pic=image.get(),old='',only=false){
      if(running)return;
      let mine=null,m=null;
      if(text||pic){m={role:'user',text:text||'请讲解这张图。',...(pic&&{photo:true})};messages.push(m);mine=show(m,pic);}
      if(pic)last=pic;
      const stop=new AbortController(),off=life.uses(()=>stop.abort()),out=bubble('it','<p class="ai-wait">思考中</p>'),searched=search,name=old||AI.id();
      running=stop;image.set('');box.value='';grow();go.textContent='停止';
      q('.ai-hints')?.remove();
      out.scrollIntoView({block:'nearest'});
      let said='',due=0;
      const paint=()=>{due=0;out.innerHTML=md(said);};
      // Phones may reload a page in the background. The answer is then picked up by its name.
      const selected=q('[data-teacher]')?.value;
      if(keepAs)draft.set(keepAs+'-run',JSON.stringify({name,at:Date.now(),kind,ref,title,item,messages,search,pictured:!!last,selectedTeacher:selected}));
      try{
        const done=await work('talk',{id:name,...(selected&&{teacher:selected,only:true}),...(only&&{resume:true}),kind,lang:prefs.lang,quick:prefs.quick,search,context:ref?.text||X.course(chosenLevel()),messages:messages.slice(-24).map(({role,text})=>({role,text})),...(last&&{image:last})},
          e=>{if(e.type==='switch')said='';if(e.type==='text'){said+=e.text;due||=requestAnimationFrame(paint);}},stop.signal);
        cancelAnimationFrame(due);
        const a={role:'assistant',by:done.teacher,text:done.text,...(done.links?.length&&{links:done.links}),...(searched&&!done.links?.length&&{note:'没有找到官方来源，以上内容请自行核对。'})};
        messages.push(a);out.remove();show(a);saved();
      }catch(e){
        cancelAnimationFrame(due);
        // A stopped answer stays readable, but it is not sent back as if it were complete.
        out.innerHTML=(said?md(said):'')+`<p class="ai-fault">${esc(AI.say(e)+(only&&pictured?'照片没有保留，请重新加上。':''))}</p>`;
        if(m){messages.splice(messages.indexOf(m),1);if(!said){mine.remove();if(!box.value){box.value=text;image.set(pic);grow();}}}
        const again=document.createElement('button');
        again.type='button';again.className='ac-btn';again.textContent='再试一次';
        again.onclick=()=>{out.remove();if(m){mine.remove();if(box.value===text)box.value='';}ask(text,pic,['offline','openai_down','signin'].includes(e.code)?name:'');};
        out.append(again);
      }
      if(keepAs&&profile===H.scope())draft.set(keepAs+'-run','');
      off();running=null;go.textContent='发送';
    }
    q('form').onsubmit=e=>{e.preventDefault();if(running)return running.abort();const t=box.value.trim();if(t||image.get())ask(t);};
    // While an answer is on its way, Enter waits. Only the button stops it.
    box.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&matchMedia('(hover:hover)').matches){e.preventDefault();if(!running)q('form').requestSubmit();}};
    q('[data-search]').onclick=e=>{search=!search;e.currentTarget.setAttribute('aria-pressed',search);};
    el.querySelectorAll('[data-hint]').forEach(b=>b.onclick=()=>ask(hints[+b.dataset.hint]));
    dictate(life,q('[data-mic]'),box,()=>prefs.lang);
    if(resume)ask('','',resume,true);else if(begin)ask('');
    return {ask};
  }

  // ---------- A window over any page ----------
  // Study pages draw themselves again at any time. A window of its own is not touched by that.
  function sheet(title,fill){
    const life=scope(),d=document.createElement('dialog');
    d.className='ac-sheet ai-dialog';d.setAttribute('aria-label',title);
    d.innerHTML=`<div class="ac-spread ai-dialog-head"><h2>${esc(title)}</h2><button type="button" class="ac-link" data-close>关闭</button></div><div class="ai-dialog-body"></div>`;
    document.body.append(d);
    d.querySelector('[data-close]').onclick=()=>d.close();
    d.onclose=()=>{life.end();d.remove();};
    d.showModal();
    fill(d.querySelector('.ai-dialog-body'),life,d);
    return d;
  }
  const waiting=new Map();
  let count=0;
  /**
   * A button beside a finished question. `about` returns the material when it is needed.
   * Nothing is shown to visitors, or while the account is locked.
   */
  function why(title,about,right=false){
    if(!AI.on())return '';
    const key='q'+ ++count;
    waiting.set(key,{title,about,right});
    if(waiting.size>200)waiting.delete(waiting.keys().next().value);
    return `<button type="button" class="ac-link ai-ask" data-ai-ask="${key}">${icon('message')} ${right?'问 AI':'问 AI：我为什么会选错'}</button>`;
  }
  function wordLink(id,chapter){
    const unit=chapter?` data-ai-unit="${esc(chapter.id)}"`:'';
    const ask=AI.on()||H.active(),copy=StudyTransfer.helper();
    return (ask?`<button type="button" class="ac-link ai-ask" data-ai-word="${esc(id)}"${unit}>${icon('message')} 问 AI</button>`:'')+
      (copy?`<button type="button" class="ac-link ai-ask" data-ph-prompt="${esc(id)}"${unit}>复制提问</button>`:'');
  }
  function askWord(w,about,el,life){
    if(!AI.on()&&H.active()){
      unlock(el,life,()=>{if(el.isConnected&&AI.on())askWord(w,about,el,life);},true);
      el.insertAdjacentHTML('beforeend',`<button type="button" class="ac-link" data-ph-offline>改用复制提问</button>`);
      el.querySelector('[data-ph-offline]').onclick=()=>promptWord(w,el);
      return;
    }
    if(!AI.on())return;
    chat(life,el,{kind:'word',ref:{text:JSON.stringify(about)},title:'单词 · '+w.ko,small:true,
      hints:['怎样记住这个词？','和意思相近的词怎样分？','用它造三个由浅入深的句子','它常和哪些词搭配？','出一道四选一填空，我答完再讲解']});
  }
  function promptWord(w,el){
    const prompts=['解釋最常用嘅意思、發音同自然搭配，畀兩句日常韓文例句連廣東話翻譯。','比較兩個容易混淆嘅近義詞，用例句解釋點樣揀。','出一條 TOPIK 風格四選一填充題，等我答完先逐項講解。'];
    el.innerHTML=`<div class="ph-pane"><div class="ai-hints">${['讲解和例句','辨析近义词','出题考我'].map((x,i)=>`<button type="button" data-prompt="${i}">${x}</button>`).join('')}</div>
      <label class="ai-field">准备复制的内容<textarea rows="5" readonly></textarea></label>
      <div class="ac-flex"><button class="ac-btn solid" type="button" data-ph-copy>复制问题</button>${link('https://chatgpt.com/','打开 ChatGPT')}</div>
      <p role="status" class="ac-muted">复制后请自行贴到 ChatGPT。不会自动发送，关闭后继续当前词卡。</p></div>`;
    const box=el.querySelector('textarea'),note=el.querySelector('[role=status]'),hint=note.textContent,btns=el.querySelectorAll('[data-prompt]');
    const pick=i=>{
      btns.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
      box.value=`請用繁體廣東話教我韓文詞語「${w.ko}」${w.zh?'（課本意思：'+w.zh+'）':''}。${prompts[i]}`;
      note.textContent=hint;
    };
    btns.forEach((b,i)=>b.onclick=()=>pick(i));pick(0);
    el.querySelector('[data-ph-copy]').onclick=async()=>{
      try{await navigator.clipboard.writeText(box.value);note.textContent='已复制。打开 ChatGPT 后粘贴即可。';}
      catch{box.focus();box.select();box.setSelectionRange(0,box.value.length);note.textContent='请长按上面的文字，全选并复制。';}
    };
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest?.('[data-ai-ask],[data-ai-word],[data-ph-prompt],[data-ai-go]');
    if(!b)return;
    if(b.dataset.aiGo){const [name,id]=b.dataset.aiGo.split('|');return open({page:name,...(id&&{id})});}
    KoreanAudio.stop();
    if(b.dataset.phPrompt||b.dataset.aiWord){
      const id=b.dataset.phPrompt||b.dataset.aiWord,base=X.wordOf(id);
      if(!base)return;
      const meaning=Books.meaning(Books.units.get(b.dataset.aiUnit),base);
      const w=meaning?{...base,zh:meaning}:base;
      if(b.dataset.phPrompt)return sheet(w.ko+' · 复制提问',el=>promptWord(w,el));
      const about=X.word(id);
      if(meaning)about.lesson_meaning=meaning;
      sheet(w.ko+' · 问 AI',(el,life)=>askWord(w,about,el,life));
      return;
    }
    const w=waiting.get(b.dataset.aiAsk);
    if(w)sheet(w.right?'问 AI':'为什么会选错',(el,life)=>chat(life,el,{kind:'why',ref:{text:JSON.stringify(w.about())},title:w.title,begin:!w.right,small:true,
      hints:w.right?['其他选项错在哪里？','换一个情境考我','这个语法最容易和什么混淆？']:[]}));
  });
  /** Under a report: what the mistakes have in common. */
  function debrief(title,about){
    if(!AI.on())return '';
    const key='d'+ ++count;
    waiting.set(key,{title,about});
    return `<button type="button" class="ac-btn" data-ai-debrief="${key}">${icon('message')} AI 复盘：我错在哪里</button>`;
  }
  document.addEventListener('click',e=>{
    const w=waiting.get(e.target.closest?.('[data-ai-debrief]')?.dataset.aiDebrief);
    if(w)sheet('AI 复盘',(el,life)=>chat(life,el,{kind:'debrief',ref:{text:JSON.stringify(w.about())},title:'复盘 · '+w.title,begin:true,small:true}));
  });

  // ---------- Pages ----------
  function shell(name,body){
    root.innerHTML=`<div class="ai-page"><div class="ac-spread ai-top"><h2>AI 老师</h2><button type="button" class="ac-link" data-ai-go="account">账户与用量</button></div>
      <div class="ai-tabs" role="group" aria-label="AI 老师">${PAGES.map(([k,n])=>`<button type="button" data-ai-go="${k}" aria-pressed="${k===name}">${n}</button>`).join('')}</div>
      <section class="ac-sheet ex-box ai-body">${body}</section>
      <p class="ac-muted ai-foot">AI 可能出错。和词典、教材不同时，以国立国语院词典和教材为准。</p></div>`;
    root.querySelector('.ai-tabs [aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'center'});
    const el=root.querySelector('.ai-body');
    bindPrefs(el);
    return el;
  }
  function askPage(){
    const weak=X.weakGrammar(2).map(m=>Daily.grammar(m.id).pattern),el=shell('ask',`<div class="ai-bar">${langField()}${levelField()}</div><div id="ai-chat"></div><button type="button" class="ac-link" id="ai-new">开始新对话</button>`);
    const hints=[...weak.map(g=>`我总是用错「${g}」，请讲清楚`),'은/는 和 이/가 到底怎样分？','给我一个今天学的语法的小测验'].slice(0,3),box=el.querySelector('#ai-chat');
    el.querySelector('#ai-new').onclick=()=>{page.end();draft.set('ask-run','');askPage();};
    let going=null;
    try{going=JSON.parse(draft.get('ask-run'));}catch{}
    if(going?.name&&Date.now()-going.at<18e5)chat(page,box,{...going,keepAs:'ask',resume:going.name});
    else chat(page,box,{hints,keepAs:'ask'});
  }

  // ---------- Sentences ----------
  function sentenceResult(r){
    const word={right:'这句可以',small:'差一点',wrong:'要改'}[r.verdict];
    return `<div class="ai-result"><p class="ai-verdict" data-verdict="${esc(r.verdict)}">${word}${r.used?'':' · 没有用上目标语法或单词'}</p>
      <div class="ai-model"><p lang="ko">${esc(r.corrected)}</p><p>${esc(r.meaning)}</p>${speak(r.corrected)}${Speaking.link(r.corrected.length<=90?r.corrected:'',r.meaning)}</div>
      ${list('改动',[fixes(r.fixes)].filter(Boolean))}
      ${r.natural?`<h3>更地道的说法</h3><div class="ai-model"><p lang="ko">${esc(r.natural)}</p>${speak(r.natural)}</div>`:''}
      ${p(r.note)}</div>`;
  }
  function sentencePage({id=''}){
    const points=X.points(14),known=points.some(x=>x.id===id),first=id&&!known&&X.target(id)?[{id,label:Daily.grammar(id)?.pattern||X.wordOf(id.slice(2))?.ko||id,why:'你选的'}]:[];
    const all=[...first,...points],now=id||all[0]?.id||'';
    const el=shell('sentence',`<p class="ai-lead">写一句或说一句自己的话，AI 只改真正的错，再告诉你韩国人会怎样说。</p>
      <div class="ai-bar"><label class="ai-field ai-wide">练什么<select id="ai-target">${all.map(x=>`<option value="${esc(x.id)}" ${x.id===now?'selected':''}>${esc(x.label)} · ${esc(x.why)}</option>`).join('')}<option value="" ${now?'':'selected'}>不限，写什么都可以</option></select></label>${langField()}</div>
      <div id="ai-rule"></div>
      <form class="ai-form"><textarea lang="ko" rows="3" aria-label="你的韩文句子" placeholder="여기에 한국어로 쓰세요."></textarea>
        <div class="ai-tools"><button type="button" class="ai-tool" data-mic aria-pressed="false">说话</button>${quickBox()}<button class="ac-btn solid">请 AI 改</button></div><p class="ai-status" role="status"></p></form><div id="ai-out" aria-live="polite"></div>`);
    const q=s=>el.querySelector(s),box=q('textarea'),pickTarget=q('#ai-target'),rule=q('#ai-rule');
    let spoken=false,situation='';
    const paint=()=>{
      const t=pickTarget.value&&X.target(pickTarget.value),ex=t?.examples?.[0]||t?.example;
      rule.innerHTML=(t?`<details class="dy-note" ${situation?'':'open'}><summary>${esc(t.pattern||t.word)} · ${esc(t.meaning)}</summary>${t.how_it_attaches?`<p>${esc(t.how_it_attaches)}</p>`:''}${ex?`<p lang="ko">${esc(ex.ko)}</p><p>${esc(ex.meaning)}</p>`:''}</details>`:'')+
        `<p class="ai-task"><b>情境</b>　${esc(situation||'写一件今天或最近发生在自己身上的事。')}</p>`;
    };
    paint();
    pickTarget.onchange=()=>{situation='';q('#ai-out').replaceChildren();paint();};
    box.value=draft.get('sentence');box.oninput=()=>draft.set('sentence',box.value);
    box.addEventListener('keydown',()=>{spoken=false;});
    dictate(page,q('[data-mic]'),box,()=>'ko',()=>{spoken=true;});
    q('form').onsubmit=async e=>{
      e.preventDefault();
      const sentence=box.value.trim(),target=pickTarget.value?X.target(pickTarget.value):null;
      if(!/[가-힣]/.test(sentence)){toast('先写一句韩文。');return;}
      await run(page,{button:q('.solid'),status:q('.ai-status')},async signal=>{
        const context={level:X.level(chosenLevel()).text,target,situation,sentence,spoken},ask={kind:'sentence',lang:prefs.lang,quick:prefs.quick,title:sentence.slice(0,60),note:{target:target?.pattern||target?.word||'',sentence},context},{id,data}=await work('make',ask,undefined,signal);
        result=id;
        const out=q('#ai-out');
        out.innerHTML=signed(data)+sentenceResult(data)+`<div class="ai-more"></div><div class="ai-next"><p><b>下一句</b>　${esc(data.next)}</p><button type="button" class="ac-btn">写这一句</button></div>`;
        out.querySelector('.ai-next button').onclick=()=>{situation=data.next;box.value='';draft.set('sentence','');out.replaceChildren();paint();box.focus();};
        another(page,out.querySelector('.ai-more'),data.teachers?.[0],(teacher,signal)=>work('make',{...ask,teacher,only:true,quiet:true},undefined,signal),(box,r)=>{box.innerHTML=sentenceResult(r);});
        out.scrollIntoView({block:'nearest'});
      });
    };
  }

  // ---------- A text of one's own ----------
  function textResult(el,life,r,item){
    const whole=r.sentences.map(s=>s.ko).join(' ');
    el.innerHTML=`<div class="ai-result"><p class="ai-lead">${esc(r.gist)}　<span class="ac-muted">约 TOPIK ${+r.level||'?'} 级</span></p>${speak(whole)}
      <h3>逐句看</h3><ol class="ai-lines">${r.sentences.map(s=>`<li><p lang="ko">${esc(s.ko)}</p><details><summary>译文${s.note?'与句子结构':''}</summary>${p(s.meaning)}${p(s.note,'ac-muted')}</details>${speak(s.ko)}</li>`).join('')}</ol>
      ${r.words.length?`<h3>生词</h3><ul class="ai-points ai-words">${r.words.map((w,i)=>`<li><div><b lang="ko">${esc(w.base)}</b>${w.hanja?` <small>${esc(w.hanja)}</small>`:''}<p>${esc(w.zh)}</p>${w.note?p(w.note,'ac-muted'):''}</div><button type="button" class="ac-btn" data-save="${i}"></button></li>`).join('')}</ul>
        <p class="ac-muted">收藏的词放进「我的生词本 ★」。词库里没有的，会加成自建词卡。</p>`:''}
      ${list('句型',r.grammar.map(g=>`<li><b lang="ko">${esc(g.form)}</b><p lang="ko" class="ac-muted">${esc(g.text)}</p>${p(g.meaning)}</li>`))}
      ${r.questions.length?`<h3>读懂了吗</h3><ol class="ai-lines">${r.questions.map(q=>`<li><p lang="ko">${esc(q.ask)}</p><details><summary>参考回答</summary><p lang="ko">${esc(q.answer)}</p></details></li>`).join('')}</ol>`:''}
      <h3>就这篇提问</h3><div data-more></div></div>`;
    const starred=w=>{const c=X.card(w);return !!c&&getProg(c.id).starred;};
    el.querySelectorAll('[data-save]').forEach(b=>{
      const w=r.words[+b.dataset.save],paint=()=>{const on=starred(w);b.disabled=on;b.textContent=on?'★ 已收藏':'☆ 收藏';};
      b.onclick=()=>{X.save(w,r.sentences.find(s=>s.ko.includes(w.form)));paint();toast(`「${w.base}」已放进生词本`);};
      paint();
    });
    chat(life,el.querySelector('[data-more]'),{small:true,title:'精读 · '+whole.slice(0,30),item:item+'-chat',ref:{text:JSON.stringify({text:whole,level:r.level})}});
  }
  function textPage(){
    const el=shell('text',`<p class="ai-lead">贴上任何韩文：新闻、歌词、短信、课本。或者拍一页。AI 逐句拆开讲，生词可以直接收进词库。</p>
      <div class="ai-bar">${langField()}${levelField()}</div>
      <form class="ai-form"><textarea lang="ko" rows="7" maxlength="6000" aria-label="韩文原文" placeholder="여기에 한국어 글을 붙여 넣으세요."></textarea>${photoBox}
        <div class="ai-tools">${photoButton}${quickBox()}<button class="ac-btn solid">开始精读</button></div><p class="ai-status" role="status"></p></form><div id="ai-out"></div>`);
    const q=s=>el.querySelector(s),box=q('textarea'),image=pictures(el);
    box.value=draft.get('text');box.oninput=()=>draft.set('text',box.value);
    q('form').onsubmit=async e=>{
      e.preventDefault();
      const text=box.value.trim(),pic=image.get();
      if(!pic&&(text.match(/[가-힣]/g)||[]).length<8){toast('请先贴上韩文，或加一张照片。');return;}
      await run(page,{button:q('.solid'),status:q('.ai-status')},async signal=>{
        const ask={kind:'read',lang:prefs.lang,quick:prefs.quick,title:(text||'照片').slice(0,60),context:{level:X.level(chosenLevel()).text,text:pic?'':text,...(pic&&{note_of_the_learner:text})},...(pic&&{image:pic})},{id,data}=await work('make',ask,undefined,signal);
        textResult(q('#ai-out'),page,data,id);q('#ai-out').insertAdjacentHTML('afterbegin',signed(data));
        another(page,q('#ai-out'),data.teachers?.[0],(teacher,signal)=>work('make',{...ask,teacher,only:true,quiet:true},undefined,signal),(box,r)=>textResult(box,page,r,id+'-2'));q('#ai-out').scrollIntoView({block:'start'});
      });
    };
  }

  // ---------- Fresh questions ----------
  let set=null;
  function quizPage(){
    if(set)return runQuiz(shell('quiz',''),set);
    const points=X.points(12),on=Math.max(3,Math.min(5,points.filter(x=>/答错|常忘/.test(x.why)).length));
    const el=shell('quiz',`<p class="ai-lead">按你答错和常忘的地方出全新的 TOPIK 阅读题。${AI.pair()?`${AI.NAMES[AI.main()]} 出题，再和 ${AI.NAMES[AI.other(AI.main())]} 各自独立作答，两位答案一致才留下。`:'每题写好后，再由两次独立作答核对答案。'}另外核对解析，不合格的不会给你看。不计入每日进度。</p>
      <fieldset class="ai-pick"><legend>考哪些</legend>${points.map((x,i)=>`<label><input type="checkbox" value="${esc(x.id)}" ${i<on?'checked':''}><span><b lang="ko">${esc(x.label)}</b><small>${esc(x.why)}</small></span></label>`).join('')}</fieldset>
      <div class="ai-bar"><label class="ai-field">题数<select id="ai-count">${[3,5,7,10].map(n=>`<option ${n===5?'selected':''}>${n}</option>`).join('')}</select></label>${langField()}${levelField()}</div>
      <div class="ai-tools">${quickBox()}<button type="button" class="ac-btn solid" id="ai-write">写新题</button></div><p class="ai-status" role="status"></p>`);
    const q=s=>el.querySelector(s);
    q('#ai-write').onclick=async()=>{
      const ids=[...el.querySelectorAll('.ai-pick input:checked')].map(x=>x.value);
      if(!ids.length){toast('至少选一项。');return;}
      const wanted=+q('#ai-count').value;
      await run(page,{button:q('#ai-write'),status:q('.ai-status'),wait:'正在写题。最高档思考，写题和复核可能要十分钟以上。请留在应用里。'},async(signal,tell)=>{
        const x=await work('make',{kind:'quiz',lang:prefs.lang,quick:prefs.quick,count:wanted,title:'AI 新题 '+todayStr(),context:X.targets(ids,chosenLevel())},
          e=>{const t={check:'正在独立作答复核。',more:'有些题没有通过，正在补写。'}[e.step]||(e.type==='again'?'正在重新连线。':'');if(t)tell(t);},signal);
        set={item:x.id,title:'AI 新题 '+todayStr(),questions:x.data.questions,dropped:+x.data.dropped||0,wanted,answers:[]};
        if(shown&&here.page==='quiz')runQuiz(shell('quiz',''),set);
      });
    };
  }
  const nameOf=id=>Daily.grammar(id)?.pattern||X.wordOf(String(id).slice(2))?.ko||'';
  const GAP=/\(\s*\)|（\s*）|_{2,}/;
  const stem=q=>q.kind==='similar'&&q.mark?q.stem.split(q.mark).map(esc).join(`<u>${esc(q.mark)}</u>`):q.stem.split(GAP).map(esc).join('<span class="topik-blank">(&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;)</span>');
  function runQuiz(el,s,old=false){
    const asked=i=>s.answers[i]!==undefined&&s.answers[i]!==null,first=s.questions.findIndex((_,i)=>!asked(i));
    const paint=i=>{
      const q=s.questions[i],a=s.answers[i],done=asked(i),full=q.kind==='blank'?q.stem.replace(GAP,()=>q.options[q.key]):q.kind==='passage'?q.passage:q.stem;
      el.innerHTML=`<div class="ac-spread"><span class="ac-muted">AI 新题 · ${esc(nameOf(q.target))}</span><b>${i+1} / ${s.questions.length}</b></div>
        ${q.kind==='passage'?`<p class="dy-text" lang="ko">${esc(q.passage)}</p>`:`<p class="ac-muted">${q.kind==='blank'?'选出最合适的一项填空。':'选出和划线部分意思相近的一项。'}</p>`}
        <p class="dy-prompt" lang="ko">${stem(q)}</p>
        <div class="ex-options">${q.options.map((o,j)=>`<button type="button" lang="ko" data-pick="${j}" ${done?'disabled':''} class="${done?j===q.key?'right':j===a?'wrong':'':''}"><b>${CIRCLED_NUMS[j]}</b><span>${esc(o)}</span></button>`).join('')}</div>
        ${done?`<div class="dy-feedback ${a===q.key?'':'dy-error'}" role="status"><b>${a===q.key?'答对了':'正确答案 '+CIRCLED_NUMS[q.key]}</b>${p(q.meaning)}
            <ul class="ai-points">${[...new Set([q.key,a,0,1,2,3])].map(j=>`<li><b>${CIRCLED_NUMS[j]} <span lang="ko">${esc(q.options[j])}</span></b>${p(q.why[j])}</li>`).join('')}</ul>${speak(full)}</div>
          <div class="ac-spread">${why('AI 新题 · '+nameOf(q.target),()=>X.question({type:'a fresh question written by AI',passage:q.passage,prompt:q.stem,options:q.options,chosen:a,key:q.key,explanation:q.why[q.key],translation:q.meaning,point:Daily.grammar(q.target)?q.target:''}),a===q.key)}
            <button type="button" class="ac-btn solid" data-on>${i===s.questions.length-1?'看结果':'下一题'} ${icon('arrow')}</button></div>`:''}`;
      el.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{
        s.answers[i]=+b.dataset.pick;keep(s.item,'quiz',s.title,s);
        paint(i);window.holdTaps?.('[data-on]');
      });
      const on=el.querySelector('[data-on]');
      if(on)on.onclick=()=>{i+1<s.questions.length?paint(i+1):end();window.scrollTo(0,0);};
    };
    const end=()=>{
      const right=s.questions.filter((q,i)=>s.answers[i]===q.key).length;
      el.innerHTML=`<h3>答对 ${right} / ${s.questions.length}</h3>${s.questions.length<s.wanted?`<p class="ac-muted">有 ${s.dropped} 题没有通过复核，已经丢掉。</p>`:''}
        <ul class="ai-points">${s.questions.map((q,i)=>`<li><b>${s.answers[i]===q.key?'✓':'×'} ${esc(nameOf(q.target))}</b><details><summary lang="ko">${stem(q)}</summary><p lang="ko">${CIRCLED_NUMS[q.key]} ${esc(q.options[q.key])}</p>${p(q.why[q.key])}</details>
          ${s.answers[i]===q.key?'':`<button type="button" class="ac-link" data-ai-go="sentence|${esc(q.target)}">用它造一句 ${icon('next')}</button>`}</li>`).join('')}</ul>
        ${old?'':'<button type="button" class="ac-btn solid" data-new>再出一组</button>'}`;
      const more=el.querySelector('[data-new]');
      if(more)more.onclick=()=>{set=null;quizPage();};
    };
    first<0?end():paint(first);
  }

  // ---------- Spoken practice ----------
  const MODES={scene:['情景','AI 扮演对方，你要用韩语把事情办好。'],drill:['口头操练','用今天和常错的语法，一句一句开口说。'],opinion:['谈看法','说观点、理由和例子，为写作 54 题打底。'],free:['闲聊','想到什么说什么，全程韩语。']};
  function voicePage({mode='scene'}){
    if(!AI.has('gpt')){shell('voice','<p class="ai-lead">会话要能听能说，只有 OpenAI 做得到。请先加入 OpenAI 密钥。</p><button type="button" class="ac-btn solid" data-ai-go="account">去加入</button>');return;}
    if(!MODES[mode])mode='scene';
    let call=null,off=null,lines=new Map(),order=[],lost=0,note=null;
    const el=shell('voice',`<div class="ai-modes" role="group" aria-label="会话方式">${Object.entries(MODES).map(([k,[n,t]])=>`<button type="button" data-mode="${k}" aria-pressed="${k===mode}"><b>${n}</b><small>${t}</small></button>`).join('')}</div>
      <div class="ai-bar"><label class="ai-field ai-wide" id="ai-scene-box">情景<select id="ai-scene">${X.SCENES.map(s=>`<option value="${s.id}">${s.from} 级起 · ${esc(s.title)}</option>`).join('')}</select></label>
        <label class="ai-field ai-wide" id="ai-topic-box">话题<select id="ai-topic" lang="ko">${X.TOPICS.map(t=>`<option>${esc(t)}</option>`).join('')}</select></label>${levelField()}<label class="ai-field">声音<select id="ai-voice-pick">${AiVoice.options()}</select></label></div>
      <p class="ai-task" id="ai-goal"></p>
      <div class="ac-flex"><button type="button" class="ac-btn solid" id="ai-call">开始对话</button><button type="button" class="ac-btn" id="ai-mute" hidden aria-pressed="false">静音</button><span class="ai-status" role="status"></span></div>
      <p class="ac-muted">说不出来时，可以用中文问，AI 会提示一下再回到韩语。每次最多 30 分钟。这里不储存声音，OpenAI 可能为防止滥用保留最多 30 天，请不要说个人资料。</p>
      <div class="ai-talk" id="ai-lines"></div><div id="ai-feedback"></div>`);
    const q=s=>el.querySelector(s),go=q('#ai-call'),mute=q('#ai-mute'),status=q('.ai-status'),out=q('#ai-lines'),scene=q('#ai-scene');
    const mine=X.SCENES.filter(s=>s.from<=X.level(chosenLevel()).n);
    scene.value=(mine.at(-1)||X.SCENES[0]).id;
    const paint=()=>{
      el.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
      q('#ai-scene-box').hidden=mode!=='scene';q('#ai-topic-box').hidden=mode!=='opinion';
      const s=X.SCENES.find(x=>x.id===scene.value);
      q('#ai-goal').innerHTML=mode==='scene'?`<b>你的任务</b>　${esc(s.goal)}`:mode==='drill'?`<b>会练到</b>　${X.points(6).map(x=>esc(x.label)).join('、')}`:'';
    };
    paint();scene.onchange=paint;
    q('#ai-voice-pick').onchange=e=>AiVoice.choose(e.target.value);
    el.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{if(!call){mode=b.dataset.mode;paint();}});
    const line=(who,key,text,add)=>{
      let l=lines.get(key);
      if(!l){l={who,text:'',el:document.createElement('div')};l.el.className=who==='me'?'ai-me':'ai-it';lines.set(key,l);order.push(l);out.append(l.el);}
      l.text=add?l.text+text:text||l.text;l.el.innerHTML=l.text?`<p>${tappable(l.text)}</p>`:'';l.el.scrollIntoView({block:'nearest'});
    };
    async function finished(code){
      call=null;off?.();off=null;go.textContent='再来一次';mute.hidden=true;mute.setAttribute('aria-pressed','false');mute.textContent='静音';
      status.textContent=code&&code!=='stopped'?AI.say({code}):'';
      const said=order.filter(l=>l.text),spoke=said.some(l=>l.who==='me'),item=AI.id();
      note={...note,transcript:said.map(({who,text})=>({who,text}))};
      // Saved before the feedback is asked for, also when the page is left, so the practice cannot be lost.
      const saved=spoke?keep(item,'oral',note.title,note):null;
      if(!el.isConnected)return;
      const fb=q('#ai-feedback');
      if(!spoke){if(lost)fb.innerHTML='<p class="ai-fault">没有听清你说的话，所以没有点评。请靠近麦克风再试。</p>';return;}
      await saved;
      feedback(page,fb,item,note.title,note,lost);
    }
    go.onclick=()=>{
      if(call){call.end();return;}
      KoreanAudio.stop();
      lines=new Map();order=[];lost=0;out.replaceChildren();q('#ai-feedback').replaceChildren();
      const s=X.SCENES.find(x=>x.id===scene.value),context=X.voice(mode,{scene:scene.value,topic:q('#ai-topic').value,level:chosenLevel()});
      note={mode,title:MODES[mode][0]+(mode==='scene'?' · '+s.title:mode==='opinion'?' · '+q('#ai-topic').value:''),context};
      status.textContent='连接中';go.textContent='取消';
      const now=AiTalk.converse({mode,lang:prefs.lang,voice:AiVoice.voice,level:X.level(chosenLevel()).text,context},e=>{
        if(e.type==='ready'){go.textContent='结束，看点评';mute.hidden=false;status.textContent='AI 准备说话';}
        else if(e.type==='sound')status.textContent='AI 在说话，可以随时插话';
        else if(e.type==='silent')status.textContent=now.muted?'已静音，AI 听不到你':'轮到你';
        else if(e.type==='quiet')status.textContent='在听';
        else if(e.type==='asleep')status.textContent='声音被打断了，按一下画面继续';
        else if(e.type==='tutor')line('it',e.id,e.text,true);
        else if(e.type==='learner'){if(e.lost)lost++;line('me',e.id,e.text,false);}
        else if(e.type==='end'||e.type==='error')finished(e.error);
      });
      call=now;off=page.uses(()=>now.end());
    };
    mute.onclick=()=>{if(!call)return;const m=call.mute(!call.muted);mute.setAttribute('aria-pressed',m);mute.textContent=m?'已静音':'静音';};
  }
  /** Asks for feedback on a saved conversation. A failure leaves a button to ask again. */
  async function feedback(life,el,item,title,note,lost=0){
    const stop=new AbortController(),done=life.uses(()=>stop.abort());
    el.innerHTML=`<p class="ai-wait">正在整理点评。${lost?`有 ${lost} 句没有听清，不在点评里。`:''}</p>`;
    try{
      const ask={kind:'oral',lang:prefs.lang,quick:prefs.quick,title,context:{type:note.mode,scenario:note.context,transcript:note.transcript.map(l=>(l.who==='me'?'Learner: ':'Partner: ')+l.text).join('\n')}},{id,data}=await work('make',{...ask,id:item+'-feedback'},undefined,stop.signal);
      // One record for one conversation.
      await keep(item,'oral',title,{...note,result:data});AI.records.del(id).catch(()=>{});result=item;
      if(!el.isConnected)return;
      el.innerHTML=signed(data)+spoken(data);
      another(life,el,data.teachers?.[0],(teacher,signal)=>work('make',{...ask,teacher,only:true,quiet:true},undefined,signal),(box,r)=>{box.innerHTML=spoken(r);});
    }catch(x){
      if(x.code==='stopped'||!el.isConnected)return;
      el.innerHTML=`<p class="ai-fault">${esc(AI.say(x))}</p><p class="ac-muted">对话已经存在「记录」，可以稍后再要点评。</p><button type="button" class="ac-btn">再试一次</button>`;
      el.querySelector('button').onclick=()=>feedback(life,el,item,title,note);
    }finally{done();}
  }
  const spoken=r=>`<div class="ai-result">${list('做得好',r.good.map(x=>`<li>${p(x)}</li>`))}
      ${list('可以说得更好',r.fixes.map(x=>`<li><p lang="ko"><del>${esc(x.said)}</del> → <b>${esc(x.better)}</b></p>${p(x.why)}${speak(x.better)}</li>`))}
      ${r.level?`<h3>敬语和语气</h3>${p(r.level)}`:''}
      ${list('这个情境用得上',r.phrases.map(x=>`<li><p lang="ko"><b>${esc(x.ko)}</b></p>${p(x.meaning)}${speak(x.ko)}${Speaking.link(x.ko.length<=70?x.ko:'',x.meaning)}</li>`))}
      ${r.next?`<h3>下次先练</h3>${p(r.next)}`:''}</div>`;

  // ---------- Diagnosis ----------
  const TASK={words:['背单词','study'],grammar:['今日语法','grammar'],reading:['今日阅读','reading'],listening:['听力','listening'],writing:['写作并请 AI 批改','writing'],sentence:['造句','ai:sentence'],quiz:['AI 新题','ai:quiz'],voice:['会话','ai:voice'],
    pronunciation:['跟读','speaking'],text:['精读','ai:text'],paper:['整卷模考','exam'],rest:['休息','']};
  function plan(r){
    const task=t=>{
      const [name,to]=TASK[t.type]||['',''],g=t.id&&Daily.grammar(t.id);
      const go=to.startsWith('ai:')?`data-ai-go="${to.slice(3)}${g?'|'+esc(t.id):''}"`:`data-dy-go="${to}"`;
      return name?`<li>${to?`<button type="button" class="ac-link" ${go}>${name}${g?` · <span lang="ko">${esc(g.pattern)}</span>`:''}</button>`:name}<small>${esc(t.why)}</small></li>`:'';
    };
    return `<div class="ai-result"><p class="ai-lead">${esc(r.verdict)}</p>
      ${list('原因',r.causes.map(c=>`<li><b>${esc(c.title)}</b>${p(c.evidence,'ac-muted')}${p(c.fix)}${c.ids.filter(id=>Daily.grammar(id)).map(id=>`<button type="button" class="ac-link" data-ai-go="sentence|${esc(id)}"><span lang="ko">${esc(Daily.grammar(id).pattern)}</span></button>`).join('　')}</li>`))}
      <h3>接下来七天</h3><ol class="ai-week">${r.week.map(d=>`<li><b>第 ${+d.day||''} 天</b><ul>${d.tasks.map(task).join('')}</ul></li>`).join('')}</ol>
      <p class="ac-muted">${esc(r.caution)}</p></div>`;
  }
  /** What the latest sentences, texts and talks with the AI showed. */
  async function withTeacher(){
    const items=(await AI.records.list()).filter(x=>['sentence','essay','quiz','oral'].includes(x.type)).slice(0,24),all=await Promise.all(items.map(x=>AI.records.get(x.id).catch(()=>null)));
    const errors=l=>l.slice(0,6).map(f=>`${KIND[f.kind]||''} ${f.said} → ${f.better}`.trim());
    return all.filter(Boolean).map(({type,at,data:d})=>{
      const date=X.date(at),r=d.result;
      if(type==='quiz')return {type:'AI questions',date,right:d.questions.filter((q,i)=>d.answers[i]===q.key).length+' of '+d.answers.filter(a=>a!=null).length,missed:d.questions.filter((q,i)=>d.answers[i]!=null&&d.answers[i]!==q.key).map(q=>nameOf(q.target))};
      if(!r)return null;
      if(type==='sentence')return {type:'sentence',date,target:d.target,verdict:r.verdict,errors:errors(r.fixes)};
      if(type==='essay')return {type:'writing task '+d.q,date,score:r.criteria.map(c=>c.score),errors:errors(r.fixes),next:r.next};
      return {type:'spoken practice',date,errors:errors(r.fixes),next:r.next};
    }).filter(Boolean);
  }
  async function coachPage(){
    const el=shell('coach',`<p class="ai-lead">AI 读你的学习记录，找出错误背后的原因，再排七天的做法。每星期做一次就够。只送出成绩、错题和学过的内容。</p>
      <div class="ai-bar">${langField()}${field('每天可以学','minutes',{15:'15 分钟',30:'30 分钟',45:'45 分钟',60:'1 小时',90:'1.5 小时',120:'2 小时'})}${levelField()}</div>
      <div class="ai-tools">${quickBox()}<button type="button" class="ac-btn solid" id="ai-diagnose">分析我的记录</button></div><p class="ai-status" role="status"></p><div id="ai-out"></div>`);
    const q=s=>el.querySelector(s),out=q('#ai-out');
    q('#ai-diagnose').onclick=async()=>{
      const record=X.record(+prefs.minutes||30,chosenLevel());
      if(X.empty(record)){toast('先学几天，做几道题，再来分析。');return;}
      await run(page,{button:q('#ai-diagnose'),status:q('.ai-status')},async signal=>{
        record.with_the_ai_teacher=await withTeacher().catch(()=>[]);
        const ask={kind:'coach',lang:prefs.lang,quick:prefs.quick,title:'诊断 '+todayStr(),context:record},{data}=await work('make',ask,undefined,signal);
        out.innerHTML=signed(data)+plan(data);
        another(page,out,data.teachers?.[0],(teacher,signal)=>work('make',{...ask,teacher,only:true,quiet:true},undefined,signal),(box,r)=>{box.innerHTML=plan(r);});
      });
    };
    try{
      const last=(await AI.records.list()).find(x=>x.type==='coach');
      if(last&&el.isConnected){const d=await AI.records.get(last.id);if(!out.firstChild)out.innerHTML=`<p class="ac-muted">${esc(last.title)}</p>`+plan(d.data.result);}
    }catch{}
  }

  // ---------- Records ----------
  const TYPE={chat:'对话',sentence:'造句',essay:'写作批改',read:'精读',quiz:'新题',oral:'会话',coach:'诊断'};
  async function historyPage({id=''}){
    const el=shell('history','<p class="ai-wait">载入中</p>');
    try{
      if(id){
        const x=await AI.records.get(id),d=x.data;
        if(!el.isConnected)return;
        el.innerHTML=`<div class="ac-spread"><h3>${esc(x.title)}</h3><div class="ac-flex"><button type="button" class="ac-link" data-ai-go="history">全部记录</button><button type="button" class="ac-link ai-danger" id="ai-drop">删除</button></div></div><div id="ai-one"></div>`;
        const box=el.querySelector('#ai-one');
        twice(el.querySelector('#ai-drop'),'确定删除',async()=>{try{await AI.records.del(id);open({page:'history'});}catch(e){toast(AI.say(e));}});
        if(x.type==='chat')chat(page,box,{...d,title:x.title,item:x.id});
        else if(x.type==='sentence')box.innerHTML=`<p class="ai-me" lang="ko">${esc(d.sentence)}</p>`+sentenceResult(d.result);
        else if(x.type==='essay')box.innerHTML=essayResult(d);
        else if(x.type==='read')textResult(box,page,d.result,x.id);
        else if(x.type==='quiz')runQuiz(box,{...d,item:x.id,title:x.title},true);
        else if(x.type==='coach')box.innerHTML=plan(d.result);
        else if(x.type==='oral'){
          box.innerHTML=`<div class="ai-talk">${d.transcript.map(l=>`<div class="ai-${l.who==='me'?'me':'it'}"><p>${tappable(l.text)}</p></div>`).join('')}</div><div id="ai-feedback"></div>`;
          const fb=box.querySelector('#ai-feedback');
          if(d.result)fb.innerHTML=spoken(d.result);else{fb.innerHTML='<button type="button" class="ac-btn">请 AI 点评</button>';fb.firstChild.onclick=()=>feedback(page,fb,id,x.title,d);}
        }
        return;
      }
      const items=await AI.records.list();
      if(!el.isConnected)return;
      el.innerHTML=items.length?`<ul class="ai-list">${items.map(x=>`<li><button type="button" data-ai-go="history|${esc(x.id)}"><b>${esc(x.title)}</b><small>${TYPE[x.type]||''} · ${new Date(x.at).toLocaleDateString('zh-CN',{month:'long',day:'numeric'})}</small></button></li>`).join('')}</ul><p class="ac-muted">只存在这台设备，不参与云同步和备份。</p>`:'<p class="ac-muted">还没有记录。提问、造句、精读、批改和会话都会存在这台设备，其他设备看不到。</p>';
    }catch(e){if(el.isConnected)el.innerHTML=`<p class="ai-fault">${esc(AI.say(e))}</p>`;}
  }

  // ---------- Marking on the writing page ----------
  // Records from before the second teacher hold one marking under "result".
  const marksOf=d=>d.marks||{gpt:d.result};
  const total=r=>r.criteria.reduce((n,c)=>n+c.score,0);
  const mean=l=>Math.round(l.reduce((a,b)=>a+b,0)/l.length);
  function oneMark(r,rubric){
    return `<ul class="ai-points">${r.criteria.map((c,i)=>`<li><b>${esc(rubric[i].name)}　${c.score} / ${rubric[i].maximum}</b>${p(c.reason)}</li>`).join('')}</ul>
      ${list('题目要求',r.task.map(t=>`<li><b>${t.done?'✓':'×'} ${esc(t.point)}</b>${p(t.note)}</li>`))}
      ${list('做得好',r.good.map(x=>`<li>${p(x)}</li>`))}
      ${r.fixes.length?`<h3>要改的 ${r.fixes.length} 处</h3><ul class="ai-points">${fixes(r.fixes)}</ul>`:''}
      ${list('可以升级的表达',r.upgrade.map(f=>`<li><p lang="ko">${esc(f.said)} → <b>${esc(f.better)}</b></p>${p(f.why)}</li>`))}
      <h3>改好的版本</h3><p class="ai-revised" lang="ko">${esc(r.revised)}</p>${speak(r.revised.replace(/[㉠㉡]/g,''))}
      ${r.next?`<h3>下一步</h3>${p(r.next)}`:''}`;
  }
  /** One marking as it is. Two markings side by side: where they agree, and where the learner should look closer. */
  function essayResult({rubric,marks:_,...d}){
    const marks=marksOf({marks:_,...d}),who=['gpt','claude'].filter(t=>marks[t]),most=rubric.reduce((n,c)=>n+c.maximum,0),note='<span class="ac-muted">AI 估分，不是正式成绩</span>';
    if(who.length===1)return `<div class="ai-result"><p class="ai-score"><b>${total(marks[who[0]])}</b> / ${most} ${note}</p><p class="ac-muted ai-by">由 ${AI.NAMES[who[0]]} 批改</p>${oneMark(marks[who[0]],rubric)}</div>`;
    const [a,b]=who.map(t=>marks[t]),gap=Math.abs(total(a)-total(b)),near=gap<=Math.max(1,most*0.1);
    // The same words quoted by both, whatever each would put in their place.
    const shared=a.fixes.map(f=>[f,b.fixes.find(g=>AiTeach.within(f.said,g.said)||AiTeach.within(g.said,f.said))]).filter(x=>x[1]);
    return `<div class="ai-result"><p class="ai-score"><b>${mean([total(a),total(b)])}</b> / ${most} <span class="ac-muted">两位老师平均</span> ${note}</p>
      <p class="ai-verdict" data-verdict="${near?'right':'small'}">${near?`两位看法接近，相差 ${gap} 分`:`两位相差 ${gap} 分，分数只当参考，先看分歧在哪里`}</p>
      <table class="ai-table"><thead><tr><th></th>${who.map(t=>`<th>${AI.NAMES[t]}</th>`).join('')}</tr></thead><tbody>${rubric.map((c,i)=>`<tr class="${Math.abs(a.criteria[i].score-b.criteria[i].score)>Math.max(1,c.maximum*0.2)?'ai-apart':''}"><th>${esc(c.name)}<small> / ${c.maximum}</small></th><td>${a.criteria[i].score}</td><td>${b.criteria[i].score}</td></tr>`).join('')}<tr><th>合计</th><td>${total(a)}</td><td>${total(b)}</td></tr></tbody></table>
      ${list('两位都指出，先改这些',shared.map(([f,g])=>`<li><small>${KIND[f.kind]||''}</small><p lang="ko"><del>${esc(f.said)}</del> → <b>${esc(f.better)}</b>${AiTeach.within(f.better,g.better)&&AiTeach.within(g.better,f.better)?'':`　或　<b>${esc(g.better)}</b>`}</p>${p(f.why)}</li>`))}
      ${who.map(t=>`<details class="ai-mark"><summary>${AI.NAMES[t]} 的完整批改 · ${total(marks[t])} / ${most}</summary>${oneMark(marks[t],rubric)}</details>`).join('')}</div>`;
  }
  // Marking goes on while the learner looks at another page, and is found again on return.
  const marking=new Map();
  /** Puts the AI marking into `el`. `task` holds the prompt, the rubric and the answer; `use` takes over the scores. */
  async function essay(el,task,use){
    if(!AI.on())return;
    // An answer that was typed from a photo again is another answer.
    const id='essay-'+task.at+'-'+task.q+(task.scan?'-'+task.scan:''),name=t=>AI.NAMES[t];
    async function mark(teachers,anew){
      const old=anew?null:await AI.records.get(id).catch(()=>null),marks=old?{...marksOf(old.data)}:{},faults={};
      await Promise.all(teachers.map(async teacher=>{
        try{
          const {data}=await work('make',{id:id+'-'+teacher,kind:'essay',teacher,only:teachers.length>1||!!old,quiet:true,lang:prefs.lang,quick:prefs.quick,
            context:{task:task.q,prompt:task.prompt,rubric:task.rubric,characters_counted:task.count,answer:task.answer,model_answer:task.model}});
          marks[data.teachers[0]]=data;
        }catch(e){faults[teacher]=e.code||'server';}
      }));
      const first=marks[AI.main()]||Object.values(marks)[0];
      if(!first)throw AI.fault(Object.values(faults)[0]);
      await AI.records.set(id,'essay','写作 '+task.q+' 题 · '+task.title,{q:task.q,rubric:task.rubric,answer:task.answer,marks,faults,result:first});
    }
    const show=async()=>{
      const x=await AI.records.get(id).catch(()=>null);
      if(!x||!el.isConnected)return false;
      const d=x.data,marks=marksOf(d),missing=AI.pair()&&['gpt','claude'].find(t=>!marks[t]);
      el.innerHTML=`<h3>AI 批改</h3>${essayResult(d)}${missing?`<p class="${d.faults?.[missing]?'ai-fault':'ac-muted'}">${d.faults?.[missing]?`${name(missing)} 这次没有批改。${esc(AI.say({code:d.faults[missing]}))}`:`想多一个意见，可以请 ${name(missing)} 独立批改一次。`}</p>`:''}
        <div class="ac-flex">${missing?`<button type="button" class="ac-btn solid" data-add>请 ${name(missing)} 也批改</button>`:''}<button type="button" class="ac-btn" data-use>把分数填进自评</button><button type="button" class="ac-btn" data-talk>追问这次批改</button><button type="button" class="ac-link" data-again>重新批改</button></div>`;
      const all=Object.values(marks);
      el.querySelector('[data-use]').onclick=()=>use(d.rubric.map((_,i)=>mean(all.map(r=>r.criteria[i].score))));
      el.querySelector('[data-talk]').onclick=()=>sheet('追问批改',(box,life)=>chat(life,box,{kind:'essay',small:true,title:'写作 '+task.q+' 题',ref:{text:JSON.stringify({task:task.prompt,answer:task.answer,feedback:all.length>1?{gpt:marks.gpt,claude:marks.claude}:all[0]})},hints:[all.length>1?'两位老师的分歧，谁说得对？':'我最该先改哪一点？','帮我列这一题的写作提纲','给我三个可以直接用的句型']}));
      el.querySelector('[data-again]').onclick=()=>start(teachers(),true);
      const add=el.querySelector('[data-add]');
      if(add)add.onclick=()=>start([missing]);
      return true;
    };
    const teachers=()=>AI.pair()&&AI.choice().both?['gpt','claude']:[AI.main('essay')];
    async function start(who,anew=false){
      el.innerHTML='<h3>AI 批改</h3><p class="ai-status" role="status"></p>';
      el.querySelector('.ai-status').textContent=(who.length>1?'GPT 和 Claude 正在各自独立批改，互相看不到对方的答案。':`${name(who[0])} 正在逐句批改。`)+(quickly(who)?'请稍等。':'最高档思考，通常要几分钟。可以先去别的页面，但不要关掉应用或锁屏。');
      if(!marking.has(id))marking.set(id,mark(who,anew).then(()=>null,e=>e).finally(()=>marking.delete(id)));
      const fault=await marking.get(id);
      if(!el.isConnected)return;
      if(fault)button(AI.say(fault));else if(!await show())button(AI.say({code:'storage'}));
    }
    function button(fault=''){
      const who=teachers();
      el.innerHTML=`<div class="ac-spread ai-offer"><div><b>AI 批改</b><p class="ac-muted">${who.length>1?'GPT 和 Claude 各自独立评分改错，再对照哪里一致、哪里有分歧。':'按 TOPIK 评分项估分，逐句改错，再给改好的版本。'}</p></div><div class="ac-flex">${quickBox()}<button type="button" class="ac-btn solid">请 AI 批改</button></div></div>${fault?`<p class="ai-fault" role="alert">${esc(fault)}</p>`:''}`;
      bindPrefs(el);el.querySelector('.solid').onclick=()=>start(teachers());
    }
    if(marking.has(id))return start(teachers());
    if(!await show()&&el.isConnected)button();
  }
  /** A handwritten answer from photos. The learner checks the words before anything is marked. */
  function scan(el,{blanks,fill}){
    if(!AI.on())return;
    const life=scope(),watch=setInterval(()=>{if(!el.isConnected){clearInterval(watch);life.end();}},500);
    let shots=[];
    el.innerHTML=`<div class="ac-spread ai-offer"><div><b>手写稿</b><p class="ac-muted">拍下原稿纸，AI 照原样认字，连错字也保留。你核对后再批改。</p></div><label class="ac-btn ai-tool">拍照或选图<input type="file" accept="image/*" multiple></label></div>
      <div class="ai-shots" hidden></div><p class="ai-status" role="status"></p><div data-check></div>`;
    const q=s=>el.querySelector(s),tray=q('.ai-shots'),input=q('[type=file]');
    const paint=()=>{
      tray.hidden=!shots.length;
      tray.innerHTML=shots.map((x,i)=>`<button type="button" data-drop="${i}" aria-label="移除第 ${i+1} 张"><img src="${x}" alt="手写稿第 ${i+1} 张"><span>移除</span></button>`).join('')+'<button type="button" class="ac-btn solid" data-go>开始认字</button>';
      tray.querySelectorAll('[data-drop]').forEach(b=>b.onclick=()=>{shots.splice(+b.dataset.drop,1);paint();});
      const go=tray.querySelector('[data-go]');
      go.onclick=()=>run(life,{button:go,status:q('.ai-status')},async signal=>{
        const {data}=await work('make',{kind:'scan',lang:prefs.lang,images:shots,context:{blanks}},undefined,signal),out=q('[data-check]');
        out.innerHTML=`<p>请和手写稿逐字核对，认错的在这里改。<b>你自己写错的不要改</b>，留给批改。${data.parts.some(x=>x.includes('□'))?'□ 是认不出的字。':''}</p>${data.unsure.length?`<p class="ac-muted">不太确定的　<span lang="ko">${data.unsure.map(esc).join('、')}</span></p>`:''}
          ${data.parts.map((x,i)=>`<label class="ai-field">${blanks>1?['㉠','㉡'][i]:'认出的文字'}<textarea lang="ko" rows="${blanks>1?2:9}" spellcheck="false">${esc(x)}</textarea></label>`).join('')}<button type="button" class="ac-btn solid">核对好了，用这份作答</button>`;
        out.querySelector('.solid').onclick=()=>fill([...out.querySelectorAll('textarea')].map(x=>x.value));
        out.scrollIntoView({block:'nearest'});
      });
    };
    input.onchange=async()=>{
      const files=[...input.files];input.value='';
      try{for(const f of files){if(shots.length>=4){toast('最多四张。');break;}shots.push(await photo(f,2200));}}catch(e){toast(AI.say(e));}
      paint();
    };
  }

  // ---------- Listening to a recording on the pronunciation page ----------
  /** A small mono WAV of the recording, as a data address. */
  async function wav(buffer){
    const rate=16000,ctx=new OfflineAudioContext(1,Math.max(1,Math.ceil(buffer.duration*rate)),rate),src=ctx.createBufferSource();
    src.buffer=buffer;src.connect(ctx.destination);src.start();
    const bytes=new Uint8Array(KoreanRecorder.wav(await ctx.startRendering()));
    let s='';
    for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return 'data:audio/wav;base64,'+btoa(s);
  }
  const speechResult=r=>`<div class="ai-result"><p class="ai-verdict" data-verdict="${{clear:'right',mostly:'small',hard:'wrong'}[r.clarity]||''}">${{clear:'韩国人一听就懂',mostly:'大致听得懂',hard:'比较难听懂'}[r.clarity]||''}</p>
      <p>听到的　<b lang="ko">${esc(r.heard)}</b></p>${p(r.good)}
      ${list('先改这几处',r.points.map(x=>`<li><p lang="ko"><b>${esc(x.part)}</b>　听起来像 ${esc(x.heard_as)}</p>${p(x.issue)}${p(x.how)}</li>`))}
      ${r.rhythm?`<h3>节奏与语调</h3>${p(r.rhythm)}`:''}${r.drill?`<h3>再练这个</h3><p>${tappable(r.drill)}</p>`:''}</div>`;
  function speech(el,{buffer,target,pron,meaning}){
    if(!AI.has('gpt'))return;
    const life=scope(),stopped=setInterval(()=>{if(!el.isConnected){clearInterval(stopped);life.end();}},500);
    el.innerHTML=`<div class="ac-spread ai-offer"><div><b>请 AI 听评</b><p class="ac-muted">把这段录音送到 OpenAI，指出最影响听懂的几个音。这里不保存录音和结果。</p></div><div class="ac-flex">${quickBox()}<button type="button" class="ac-btn">请 AI 听</button></div></div><p class="ai-status" role="status"></p><div data-out></div>`;
    bindPrefs(el);
    const b=el.querySelector('.ac-btn');
    b.onclick=()=>run(life,{button:b,status:el.querySelector('.ai-status')},async signal=>{
      const {data}=await work('make',{kind:'speech',lang:prefs.lang,quick:prefs.quick,sound:await wav(buffer),context:{target,standard_pronunciation:pron||'',meaning:meaning||''}},undefined,signal);
      el.querySelector('[data-out]').innerHTML=speechResult(data);
    });
  }

  // ---------- The account ----------
  const NOTICE='<p class="ac-muted">OpenAI 只支持部分国家和地区，香港不在名单上。在名单以外使用，账户有可能被停用。<a class="ac-link" href="https://help.openai.com/zh-hant/articles/7947663-chatgpt-and-openai-api-supported-countries-and-territories" target="_blank" rel="noopener noreferrer">查看支持名单 ↗</a></p>';
  const secret=(id,label,more='')=>`<label class="ai-field">${label}<input type="password" id="${id}" autocomplete="off" autocapitalize="none" spellcheck="false" required ${more}></label>`;
  const link=(href,text)=>`<a class="ac-link" href="${href}" target="_blank" rel="noopener noreferrer">${text} ↗</a>`;
  // The passkey made in step one of a registration, until step two has used it.
  let made=null;
  /** Registration, also used to change the password. `done` runs once the new login works. */
  function registration(el,done){
    const L=AI.lock;
    if(!L.fits()){el.innerHTML='<p class="ai-fault">这个浏览器不能使用 passkey。请用新版的 Safari、Chrome 或 Edge 打开正式网址。</p>';return;}
    el.innerHTML=made?`<form class="ai-login">${made.moves?'<p>passkey 已经建立。再确认一次，就完成。</p>':'<p class="ai-fault">这个 passkey 只能留在这台设备，不能带到 iPhone。</p><p>想两边共用一个账户，请先在 iPhone 注册，再用登录码登录这台。只在这台用，才继续。</p>'}<button class="ac-btn solid">用 passkey 确认</button><p class="ai-fault" role="alert"></p><button type="button" class="ac-link" data-back>重新开始</button></form>`:
      `<form class="ai-login">${secret('ai-pass',`自定密码（至少 ${L.SHORTEST} 个字符）`,`minlength="${L.SHORTEST}"`)}${secret('ai-again','再输入一次')}<button class="ac-btn solid">建立 passkey</button><p class="ai-fault" role="alert"></p>
        ${L.mobile()?'':'<p class="ac-muted">也会用 iPhone 的话，请先在 iPhone 注册，再回到这里用登录码登录。</p>'}<p class="ac-muted">忘记密码就打不开，没有人可以代你找回。不要让手机或浏览器记住它，否则知道手机解锁码的人，会同时有 passkey 和密码。</p></form>`;
    const form=el.querySelector('form'),go=form.querySelector('.solid'),fault=form.querySelector('[role=alert]'),label=go.textContent,back=form.querySelector('[data-back]');
    if(back)back.onclick=()=>{made=null;registration(el,done);};
    form.onsubmit=async e=>{
      e.preventDefault();fault.textContent='';
      const pass=form.querySelector('#ai-pass')?.value;
      if(!made&&pass!==form.querySelector('#ai-again').value){fault.textContent='两次输入的密码不同。';return;}
      // No waiting before these calls: Safari shows its sheet only for the tap itself.
      const work=made?L.finish(made):L.make(pass);
      busy(go,true,'请用 passkey 确认');
      try{
        const x=await work;
        if(made){made=null;await done();}else{made=x;registration(el,done);}
      }catch(x){if(fault.isConnected){fault.textContent=AI.say(x);busy(go,false,label);}}
    };
  }
  function signIn(el,start,done){
    const go=el.querySelector('.solid'),fault=el.querySelector('[role=alert]'),label=go.textContent;
    el.querySelector('form').onsubmit=async e=>{
      e.preventDefault();fault.textContent='';
      const work=start();
      busy(go,true,'请用 passkey 确认');
      try{done(await work);}catch(x){if(fault.isConnected){fault.textContent=AI.say(x);busy(go,false,label);}}
    };
  }
  const CLAUDE_NOTICE=`<p class="ac-muted">Anthropic 只支持部分国家和地区，香港不在名单上。请先核对账户的模型权限和内容保留设置。${link('https://platform.claude.com/docs/en/api/supported-regions','查看支持名单')}</p>`;
  const modelLabel=(claude,id)=>{
    const x=AI.choice(),options=claude?[['main','Claude Opus 5.6'],['sonnet','Claude Sonnet 4.6']]:[['main','GPT-6.3 Astra'],['mini','GPT-5 mini']];
    const selected=claude?x.sonnet:x.mini;
    return `<label class="ai-field">${claude?'Claude':'GPT'} 文字模型<select id="${id}">${options.map(([v,t],i)=>`<option value="${v}" ${i===Number(selected)?'selected':''}>${t}</option>`).join('')}</select></label>`;
  };
  function keyForm(el,done,claude=false,life=page,remove=false){
    const id=claude?'ai-key-claude':'ai-key',steps=claude?`<ol class="ai-steps"><li>到 Anthropic ${link('https://platform.claude.com/settings/billing','Console')} 确认有余额。Claude 月费不包括这个。</li><li>可以为한틈单独开一个 Workspace，设每月上限。</li><li>${link('https://platform.claude.com/settings/keys','建立密钥')}，复制后贴在上面。</li></ol>${CLAUDE_NOTICE}`:`
      <ol class="ai-steps"><li>到 OpenAI ${link('https://platform.openai.com/settings/organization/billing/overview','充值')}。ChatGPT 月费不包括这个。</li><li>为한틈单独开一个项目，在 Limits 设每月上限，并打开 Enforce a hard limit。</li><li>在这个项目${link('https://platform.openai.com/api-keys','建立密钥')}，按需设置权限，复制后贴在上面。</li></ol>${NOTICE}`;
    const local=H.active(),service=claude?'Claude':'OpenAI',label=remove?'确认移除':'检查并保存';
    el.innerHTML=`<form class="ai-login">
      ${local?phoneUser+phoneField('ph-current','当前本机密码',false):''}
      ${remove?`<p>只移除这台手机的 ${service} 密钥。学习进度和另一位老师会保留。</p>`:secret(id,service+' 密钥',`placeholder="${claude?'sk-ant-…':'sk-proj-…'}"`)}
      ${remove?'':modelLabel(claude,claude?'ph-replace-claude':'ph-replace')}
      ${!remove&&AI.on()?'<p class="ac-muted">两家分别计费。启用后，双评作文和交叉核题会发送给两家，平时按分工提问。可在「账户与用量」调整。</p>':''}
      <button class="ac-btn solid">${label}</button><p class="ai-fault" role="alert"></p></form>${remove?'':steps}`;
    const form=el.querySelector('form'),go=form.querySelector('.solid'),fault=form.querySelector('[role=alert]'),box=form.querySelector('#'+id),pass=form.querySelector('#ph-current');
    const clear=()=>form.querySelectorAll('input[type=password]').forEach(x=>x.value='');
    life.uses(clear);
    form.onsubmit=async e=>{
      e.preventDefault();if(go.disabled)return;
      fault.textContent='';
      const stop=new AbortController(),off=life.uses(()=>stop.abort());
      busy(go,true,remove?'正在移除':claude?'正在向 Anthropic 查证':'正在向 OpenAI 查证');
      try{
        const model=form.querySelector('select')?.value;
        if(local)await AI.editPhone(pass.value,claude?'claude':'gpt',remove?null:box.value,stop.signal,model==='mini',model==='sonnet');
        else if(claude)await AI.connectClaude(box.value,stop.signal,model==='sonnet');
        else await AI.connect(box.value,stop.signal,model==='mini');
        clear();off();await done();
      }catch(x){off();if(fault.isConnected){fault.textContent=AI.say(x);busy(go,false,label);}}
    };
  }
  const phoneButton=()=>`<button type="button" class="ac-btn solid" data-ai-go="phone">${H.exists()?'切回本机 AI':'设置本机 AI'}</button>`;
  const moveAction='<button type="button" class="ac-btn" data-device-move>AI 和进度一起搬</button>';
  const otherChoice=(showMove=true)=>`${showMove?moveAction:''}<div class="ph-option"><b>不方便用 passkey？</b><p class="ac-muted">这台手机可用独立密码和自己的 API 密钥。原账户保留。</p>${phoneButton()} <button type="button" class="ac-link" data-copy-mode>用 ChatGPT 背词</button></div>`;
  const phoneField=(id,label,create)=>`<label class="ai-field">${label}<input type="password" id="${id}" autocomplete="${create?'new':'current'}-password" autocapitalize="none" spellcheck="false" required></label>`;
  const phoneUser='<input type="text" value="한틈 · 本机 AI" autocomplete="username" hidden>';
  function phoneForm(el,life,done,mode='new'){
    const change=mode!=='new',key=mode!=='pass';
    el.innerHTML=`<form class="ai-login ph-form">${phoneUser}
      ${phoneField('ph-pass',(change?'新':'')+'本机密码（至少 10 个字符）',true)}
      ${phoneField('ph-repeat','确认本机密码',true)}
      ${key?'<label class="ai-field">先连接一位老师<select id="ph-teacher"><option value="gpt">OpenAI</option><option value="claude">Claude</option></select></label>':''}
      ${key?secret('ph-key','自己的 API 密钥','placeholder="sk-…"'):''}
      ${key?`<details class="ph-model"><summary>文字模型 · ${AI.textModel()}</summary>
        ${modelLabel(false,'ph-model')}<p class="ac-muted">按项目权限选择。语音功能需要另外的模型权限。</p></details>
        <div class="ph-claude" hidden>${modelLabel(true,'ph-sonnet')}</div>`:''}
      ${!change?'<label class="ai-check"><input type="checkbox" id="ph-first" checked>以后从这台手机打开先背词</label>':''}
      <p class="ai-fault" role="alert"></p>
      <button class="ac-btn solid" id="ph-enable">${key?change?'检查并更换':'检查并开启':'保存新密码'}</button>
    </form>`;
    const form=el.querySelector('form'),go=form.querySelector('.solid'),fault=form.querySelector('[role=alert]'),label=go.textContent;
    const model=form.querySelector('#ph-model');
    const teacher=form.querySelector('#ph-teacher');
    if(teacher)teacher.onchange=()=>{
      const c=teacher.value==='claude';
      form.querySelector('.ph-model').hidden=c;
      form.querySelector('.ph-claude').hidden=!c;
      if($('ph-policy'))$('ph-policy').innerHTML=c?CLAUDE_NOTICE:NOTICE;
      const k=form.querySelector('#ph-key');k.value='';k.placeholder=c?'sk-ant-…':'sk-proj-…';
    };
    if(model)model.onchange=()=>form.querySelector('summary').textContent='文字模型 · '+(model.value==='mini'?'gpt-5-mini':'gpt-6.3-astra');
    const fields=[...form.querySelectorAll('input[type=password]')],clear=()=>fields.forEach(x=>x.value='');
    life.uses(clear);
    form.onsubmit=async e=>{
      e.preventDefault();if(go.disabled)return;
      const pass=fields[0].value,value=fields[2]?.value.trim(),first=form.querySelector('#ph-first')?.checked;
      const bad=AI.lock.tooWeak(pass);
      if(bad){fault.textContent=AI.say(new AI.lock.LockError(bad));return;}
      if(pass!==fields[1].value){fault.textContent='两次输入的本机密码不同。';return;}
      if(key&&/^HANTEUM/i.test(value)){fault.textContent='这里不能用登录码或同步码。请贴上所选服务的 API 密钥。';return;}
      if(pass===value){fault.textContent='请另外设置本机密码。';return;}
      if(key&&navigator.onLine===false){fault.textContent='检查密钥需要联网，背词可以离线进行。';return;}
      const stop=new AbortController(),off=life.uses(()=>stop.abort());
      fault.textContent='';busy(go,true,key?'正在检查密钥':'正在保存');
      try{
        if(key)await AI.setupPhone(pass,value,stop.signal,model.value==='mini',teacher.value,form.querySelector('#ph-sonnet').value==='sonnet');
        else await H.setup(pass,async()=>H.current(),stop.signal);
        clear();off();
        if(!change){
          if(AI.lock.state()==='open')AI.lock.shut();
          StudyTransfer.setFirst(first);
        }
        done();
      }catch(x){
        off();if(!fault.isConnected)return;
        if(model&&['phone_model','openai_model','openai_hidden'].includes(x.code))form.querySelector('details').open=true;
        fault.textContent=AI.say(x);busy(go,false,label);
      }
    };
  }
  const switchBack=()=>`<button type="button" class="ac-link" data-back-legacy>${AI.lock.state()!=='new'?'切回原账户':'原账户登录'}</button>`;
  const forgetNote='本机密码无法找回。移除后要用自己的 API 密钥重新开启，原本机 AI 记录不会再显示。学习进度和原 passkey 账户会保留。';
  function unlock(el,life,done,small=false){
    const damaged=H.info()?.damaged;
    el.innerHTML=`${damaged?'<p class="ai-fault">本机密钥无法读取。</p>':`<form class="ai-login ph-form">${phoneUser}
        ${phoneField('ph-unlock','本机密码',false)}
        <p class="ai-fault" role="alert"></p>
        <button class="ac-btn solid">解锁本机 AI</button></form>`}
      ${small?'':`<div class="ph-links"><button type="button" class="ac-link" data-ph-study>继续背词</button>
        ${damaged?'':switchBack()}</div>
        <details><summary>忘记密码或移除本机 AI</summary><p>${forgetNote}</p>
        <button type="button" class="ac-btn ai-danger" id="ph-remove">移除本机 AI</button></details>`}`;
    twice(el.querySelector('#ph-remove'),'确定移除本机 AI',()=>{AI.removePhone();open('ask');});
    if(damaged)return;
    const form=el.querySelector('form'),box=form.querySelector('input[type=password]'),b=form.querySelector('button'),error=form.querySelector('[role=alert]');
    const stop=new AbortController();life.uses(()=>{box.value='';stop.abort();});
    form.onsubmit=async e=>{
      e.preventDefault();if(b.disabled)return;
      busy(b,true,'正在解锁');error.textContent='';
      try{await H.open(box.value,stop.signal);box.value='';done();}
      catch(x){box.value='';error.textContent=AI.say(x);busy(b,false,'解锁本机 AI');}
    };
  }
  function phonePage(){
    root.innerHTML=`<div class="ai-page"><div class="ac-spread"><h2>本机 AI</h2><button type="button" class="ac-link" data-ph-study>去背词</button></div><section class="ac-sheet ex-box ai-body ph-pane"></section></div>`;
    const el=root.querySelector('section');
    if(!AI.possible){el.textContent='请直接从主屏幕图标或 Safari 打开正式网址。';return;}
    if(H.exists()){
      if(!H.active()){
        el.innerHTML='<p>这台手机已设置本机 AI。切换后用本机密码解锁，原账户会保留。</p><button type="button" class="ac-btn solid" id="ph-switch">切换到本机 AI</button>';
        el.querySelector('button').onclick=()=>{H.select(true);if(AI.lock.state()==='open')AI.lock.shut();};
      }else if(AI.on()){here.page='account';address();accountPage();}
      else {
        el.innerHTML='<p>本机 AI 已上锁。只要这台手机的密码，背词随时可以继续。</p><div id="ph-login"></div>';
        unlock($('ph-login'),page,()=>{});
      }
      return;
    }
    el.innerHTML=`<div class="ac-spread"><b>旧手机已有 AI？</b>${moveAction}</div><h3>只用这台手机</h3>
      <p>自定密码，密钥加密保存在这里。以后用本机密码解锁，无需登录码、passkey 或另一台手机。原账户和学习进度会保留。</p>
      <p class="ac-muted">检查会向选中的服务发一条简短请求，API 按量另收费。第二条密钥可在「账户与用量」加入。<br>${link('https://platform.openai.com/api-keys','OpenAI 密钥')}　${link('https://platform.claude.com/settings/keys','Claude 密钥')}</p>
      <div id="ph-form"></div>
      <p class="ac-muted">闲置 2 小时自动上锁，可在「账户与用量」修改。仅供私人设备使用。忘记密码或清除网站数据后要重新设置。</p>
      <div class="ph-links"><button type="button" class="ac-link" data-copy-mode>没有密钥？复制问题给 ChatGPT</button><button type="button" class="ac-link" data-ai-go="ask">返回</button></div><div id="ph-policy">${NOTICE}</div>`;
    phoneForm($('ph-form'),page,()=>{switchTab('study');toast('本机 AI 已开启。点词卡上的「问 AI」就可以提问。');});
  }
  document.addEventListener('click',e=>{
    if(e.target.closest?.('[data-ph-study]'))switchTab('study');
    if(e.target.closest?.('[data-ph-move]'))StudyTransfer.show();
    if(e.target.closest?.('[data-back-legacy]')){H.select(false);open('ask');}
    if(e.target.closest?.('[data-copy-mode]')){
      if(!StudyTransfer.setHelper(true))return;
      switchTab('study');renderFlashcard();toast('点词卡上的「复制提问」，再把问题贴到 ChatGPT。');
    }
  });


  // Opening the account draws the page that was asked for, see AI.onChange below.
  function lockPage(name){
    const L=AI.lock,frame=(lead,html)=>{root.innerHTML=`<div class="ai-page"><h2>AI 老师</h2><section class="ac-sheet ex-box ai-body"><p class="ai-lead">${lead}</p>${html}</section></div>`;return root.querySelector('.ai-body');};
    if(!AI.possible){frame('这个浏览器或打开方式不能使用 AI。请用 Safari、Chrome 或 Edge 直接打开正式网址。','');return;}
    if(H.active())return phonePage();
    const state=L.state();
    if(state==='open'){
      const el=frame('第 2 步，共 2 步：贴上你自己的 OpenAI 密钥。只贴这一次，加密后存在你的账户里。Claude 密钥之后可以再加。','<div id="ai-keybox"></div><details><summary>只有 Claude 密钥</summary><p class="ac-muted">文字和图片功能都能用。朗读、会话和听评发音要等加入 OpenAI 密钥。</p><div id="ai-keybox-claude"></div></details><button type="button" class="ac-link" id="ai-shut">上锁</button>'),done=()=>{toast('密钥可以用，已加密保存。');open({page:'account'});};
      el.insertAdjacentHTML('beforeend',otherChoice());
      keyForm(el.querySelector('#ai-keybox'),done);keyForm(el.querySelector('#ai-keybox-claude'),done,true);
      el.querySelector('#ai-shut').onclick=()=>L.shut();
      return;
    }
    if(name==='code'){
      const el=frame('用在另一台设备注册好的账户。登录码只在第一次需要。',`<form class="ai-login"><label class="ai-field">登录码<textarea id="ai-code" rows="4" autocomplete="off" autocapitalize="none" spellcheck="false" required placeholder="HANTEUM-AI-1.…"></textarea></label>
        ${secret('ai-pass','同一个密码')}<button class="ac-btn solid">用 passkey 登录</button><p class="ai-fault" role="alert"></p></form>
        <p class="ac-muted">在原来的设备：AI 老师 → 账户与用量 → 加到另一台设备。</p><button type="button" class="ac-link" data-ai-go="ask">返回</button>`);
      el.insertAdjacentHTML('beforeend',otherChoice());
      return signIn(el,()=>AI.join(el.querySelector('#ai-code').value,el.querySelector('#ai-pass').value),x=>{toast(x==='synced'?'已登录，学习进度也已接上云同步。':x==='sync_failed'?'已登录。云同步没有接上，请到设置里看看。':'已登录。');});
    }
    if(state==='new'&&name!=='new'){
      frame('私人功能 · 选择这台手机的使用方式',`<div class="ph-pane">
        <div>${moveAction}<p>旧手机已有密钥？先配对，新手机不用重填或建立 passkey。</p></div>
        <div class="ph-option"><b>本机 AI</b><p>背词时直接问老师，造句、批改和会话也能用。使用本机密码及自己的 OpenAI 或 Claude API 密钥。</p>${phoneButton()}</div>
        <div><b>不用 API 密钥</b><p>在词卡生成广东话问题，自行复制到 ChatGPT。</p>
        <button type="button" class="ac-btn" data-copy-mode>用 ChatGPT 背词</button></div>
        <div><b>原来的 passkey 账户</b><p>要原密码和 passkey。AI 登录码与学习进度分开。</p>
        <div class="ac-flex"><button type="button" class="ac-link" data-ai-go="code">用登录码登录</button><button type="button" class="ac-link" data-ai-go="new">注册</button></div></div>
        <button type="button" class="ac-link" data-ph-move>只想换手机？合并学习进度</button></div>`);
      return;
    }
    if(state==='new'){
      const el=frame('第 1 步，共 2 步：定一个密码，再建立 passkey。','<div id="ai-reg"></div><button type="button" class="ac-link" data-ai-go="ask">返回</button>');
      el.insertAdjacentHTML('beforeend',otherChoice());
      registration(el.querySelector('#ai-reg'),async()=>toast('账户已建立。'));
      return;
    }
    const el=frame('已上锁。要密码和 passkey 两样，才打得开。',`<form class="ai-login">${secret('ai-pass','密码')}<button class="ac-btn solid">用 passkey 登录</button><p class="ai-fault" role="alert"></p></form>
      <button type="button" class="ac-link" data-ai-go="code">有新的登录码</button><details><summary>忘记密码</summary><p>密码不能找回。如果另一台设备还在登录状态，在那里更改密码，再用新的登录码登录这台。没有的话，只能删除账户，重新注册并贴上密钥。学习进度和 AI 记录不受影响。</p><button type="button" class="ac-btn ai-danger" id="ai-drop-account">从这台设备删除账户</button></details>`);
    el.querySelector('form').insertAdjacentHTML('afterend',otherChoice());
    twice(el.querySelector('#ai-drop-account'),'确定删除账户',()=>{L.drop();open({page:'ask'});});
    signIn(el,()=>L.open(el.querySelector('#ai-pass').value),()=>toast('已登录。'));
  }
  async function accountPage(){
    const el=shell('','<p class="ai-wait">载入中</p>'),local=H.active(),L=local?H:AI.lock,about=(await AI.records.get('profile').catch(()=>null))?.data?.text||'';
    if(!el.isConnected||!AI.on())return;
    const usd=n=>'US$'+n.toFixed(2),s=AI.spend.totals(),info=L.info();
    const pair=AI.pair(),pick=AI.choice(),row=(t,title,does)=>`<li><b>${title}</b>　${AI.has(t)?'已加入':'未加入'}<p class="ac-muted">${does}</p><div class="ac-flex"><button type="button" class="ac-btn" data-key="${t}">${AI.has(t)?'更换密钥':'加入密钥'}</button>${AI.has(t)&&pair?`<button type="button" class="ac-link ai-danger" data-forget="${t}">移除</button>`:''}</div></li>`;
    el.innerHTML=`<section><h3>两位老师</h3><ul class="ai-points">${row('gpt','GPT · OpenAI','全部功能，包括朗读、会话和听评发音。')}${row('claude','Claude · Anthropic','文字和图片。加入后，作文由两位各自批改，新题互相核对，答案旁边可以问另一位。')}</ul>
        <details class="ph-model"><summary>文字模型 · ${[AI.has('gpt')&&AI.textModel(),AI.has('claude')&&(pick.sonnet?'Sonnet 4.6':'Opus 5.6')].filter(Boolean).join(' ＋ ')}</summary>
          ${AI.has('gpt')?modelLabel(false,'ai-gpt-model'):''}${AI.has('claude')?modelLabel(true,'ai-claude-model'):''}
          <p class="ac-muted">选择后下次提问生效，无需重填密钥。型号权限及价格以各自账户为准。语音模型不受影响。</p>
        </details>
        ${pair?`<label class="ai-field">平时由谁回答<select id="ai-main">${['auto','gpt','claude'].map(t=>`<option value="${t}" ${pick.main===t?'selected':''}>${AI.NAMES[t]}</option>`).join('')}</select></label><label class="ai-check"><input type="checkbox" id="ai-both" ${pick.both?'checked':''}> 作文每次都请两位批改</label><label class="ai-check"><input type="checkbox" id="ai-substitute" ${pick.substitute?'checked':''}> 余额不足或服务忙时请另一位回答</label><p class="ac-muted">智能分工用 GPT 背词、造句和练口语，用 Claude 精读、讲错题和做诊断。作文双评和新题核对会分别计费。关闭代答后，普通问题只发给选定的一家。</p>`:''}</section>
      <section>${moveAction}${local?`<h3>本机 AI · 已解锁</h3><p>本机密码只在这台手机使用。换手机时可以一起搬 AI 和进度，也可以单独搬进度。</p>
      <div class="ac-flex ph-account"><button type="button" class="ac-btn solid" data-ph-study>去背词</button>${switchBack()}</div>`:
      `<h3>加到另一台设备</h3>
        ${info.moves?`<p>在这里复制登录码，到另一台设备贴上，再用同一个密码和 passkey 登录。只做一次，不用再贴密钥。</p><button type="button" class="ac-btn" id="ai-share">复制登录码</button><div id="ai-shared" role="status"></div>
        <details><summary>在另一台设备怎样做</summary><ol class="ai-steps"><li>打开한틈。用主屏幕图标的话，就由图标打开。</li><li>右上角设置 → AI 老师 → 用登录码登录。</li><li>贴上登录码，输入同一个密码，按「用 passkey 登录」。</li><li>iPhone 要登入同一个 Apple 账户，并开启 iCloud 密码同步。Windows 请选「iPhone、iPad 或 Android 设备」，再用手机扫描。</li></ol></details>`:
        '<p>这个账户的 passkey 只留在这台设备，登录码在别处打不开。要在另一台私人设备使用，可以选择上面的「AI 和进度一起搬」。</p>'}${otherChoice(false)}`}</section>
      <section><h3>用量</h3><p>今天 <b>${usd(s.today)}</b> · 本月 <b>${usd(s.month)}</b></p>${s.claudeEver?`<p>其中 Claude 本月 <b>${usd(s.claudeMonth)}</b>，这台设备累计 <b>${usd(s.claudeEver)}</b></p>`:''}
        <label class="ai-field">每天最多用<select id="ai-limit">${AI.LIMITS.map(n=>`<option value="${n}" ${n===s.dayLimit?'selected':''}>US$${n}</option>`).join('')}</select></label>
        <p class="ac-muted">只计这台设备，按两家的公开价估算。到了每日上限，或本月到 ${usd(s.monthLimit)}，会自动停止。真正的上限请在 OpenAI 和 Anthropic 设定。</p>
        <button type="button" class="ac-btn" id="ai-check">检查全部模型</button><div id="ai-checked" role="status"></div></section>
      <section><h3>关于我</h3><p>写下背景，AI 会用来挑例子和深浅。存在这台设备，提问时送给回答的那一家。不要写姓名、证件号或其他个人资料。</p>
        <textarea id="ai-about" rows="3" maxlength="1500" aria-label="关于我" placeholder="例如：会日语，想用日语对比来学。目标明年考过 6 级。">${esc(about)}</textarea><button type="button" class="ac-btn" id="ai-about-save">保存</button></section>
      <section><h3>安全</h3><p>${local?'密钥用本机密码加密。请在私人设备上使用。':'密钥用密码和 passkey 一起加密，少一样都打不开。这个账户只属于한틈，和你其他学习网站的账户分开。'}</p>
        <label class="ai-field">多久没有操作就上锁<select id="ai-minutes">${L.MINUTES.map(n=>`<option value="${n}" ${n===info.minutes?'selected':''}>${n<60?n+' 分钟':n/60+' 小时'}</option>`).join('')}</select></label>
        <div class="ac-flex"><button type="button" class="ac-btn" id="ai-shut">现在上锁</button><button type="button" class="ac-btn" id="ai-pass-new">更改密码</button><button type="button" class="ac-btn ai-danger" id="ai-drop-account">${local?'移除本机 AI':'从这台设备删除账户'}</button></div>
        <p class="ac-muted">${local?forgetNote:'更改密码或密钥后，其他设备仍用旧的。要一起更新，就在那里先上锁，再按「有新的登录码」。'}</p>
        <details><summary>要知道的事</summary><ul class="ai-points"><li>AI 记录存在这台设备，不会同步，也不在 JSON 备份里。</li><li>内容会送到回答的那一家，OpenAI 或 Anthropic。请先核对服务商的资料保留条款与个人项目设置。</li><li>遗失设备：立即到 OpenAI 和 Anthropic 删除密钥，再在其他设备更换。</li>
          <li>同一个网址下的其他学习网站，和这里共用浏览器的存储空间。登录期间，它们如果被人改动，有可能读到密钥。所以请在两家都设每月上限。</li></ul></details></section>`;
    const q=x=>el.querySelector(x);
    if(info.moves){
      // Made ready before the tap, because Safari lets a page copy only at once.
      let ready=null,bad=null;
      AI.loginCode().then(x=>{ready=x;},e=>{bad=e;});
      q('#ai-share').onclick=async()=>{
        const note=q('#ai-shared');
        if(!ready){note.textContent=bad?AI.say(bad):'正在准备，请再按一次。';return;}
        const ok=await (navigator.clipboard?.writeText(ready.code)||Promise.reject()).then(()=>true,()=>false);
        note.innerHTML=`<p>${ok?'已复制。':'请长按下面的文字，全选后复制。'}${ready.sync?'云同步的设置也一起带过去。':''}登录后请删除传送用的那条讯息。</p><textarea readonly rows="3" aria-label="登录码"></textarea>`;
        note.querySelector('textarea').value=ready.code;
      };
    }
    q('#ai-limit').onchange=e=>{AI.spend.limit(+e.target.value);accountPage();};
    q('#ai-about-save').onclick=async()=>{try{await AI.records.set('profile','profile','',{text:q('#ai-about').value});toast('已保存。');}catch(e){toast(AI.say(e));}};
    q('#ai-check').onclick=async()=>{
      const names={text:'主力模型',schema:'结构化回答',search:'官方资料搜索',listen:'听写',read:'自然朗读',voice:'实时会话',claude:'Claude'},out=q('#ai-checked'),b=q('#ai-check'),stop=new AbortController(),off=page.uses(()=>stop.abort());
      b.disabled=true;out.textContent='检查中';
      try{
        const {results}=await work('check',{},e=>{if(e.type==='step')out.textContent='正在检查'+(names[e.step]||'');},stop.signal);
        out.innerHTML=`<ul class="ai-points">${results.map(r=>`<li class="${r.ok?'':'ai-bad'}"><b>${names[r.name]}</b><p>${r.ok?'正常':esc(AI.say({code:r.error}))} · ${esc(r.model)} · ${(r.ms/1000).toFixed(1)} 秒</p></li>`).join('')}</ul>`;
      }catch(e){out.textContent=e.code==='stopped'?'':AI.say(e);}
      off();b.disabled=false;
    };
    q('#ai-minutes').onchange=e=>{L.setMinutes(+e.target.value);toast('已保存。');};
    q('#ai-shut').onclick=()=>L.shut();
    const keyBox=(teacher,remove=false)=>sheet(AI.NAMES[teacher]+' 密钥',(x,life,d)=>keyForm(x,()=>{
      d.close();toast(remove?'已移除。':'已验证并加密保存。');accountPage();
    },teacher==='claude',life,remove));
    el.querySelectorAll('[data-key]').forEach(b=>b.onclick=()=>keyBox(b.dataset.key));
    el.querySelectorAll('[data-forget]').forEach(b=>{
      if(local)b.onclick=()=>keyBox(b.dataset.forget,true);
      else twice(b,'确定移除',()=>AI.forget(b.dataset.forget).then(accountPage,e=>toast(AI.say(e))));
    });
    for(const [id,field] of [['#ai-gpt-model','mini'],['#ai-claude-model','sonnet']]){
      const select=q(id);if(!select)continue;
      select.onchange=()=>{
        AI.choose({[field]:select.value===field});
        const names=['#ai-gpt-model','#ai-claude-model'].map(k=>q(k)?.selectedOptions[0]?.text).filter(Boolean);
        select.closest('details').querySelector('summary').textContent='文字模型 · '+names.join(' ＋ ');
        toast('已选择，下次提问使用。');
      };
    }
    if(pair){
      q('#ai-main').onchange=e=>AI.choose({main:e.target.value});
      q('#ai-both').onchange=e=>AI.choose({both:e.target.checked});
      q('#ai-substitute').onchange=e=>AI.choose({substitute:e.target.checked});
    }
    if(local){
      q('#ai-pass-new').onclick=()=>sheet('更改本机密码',(x,life,d)=>phoneForm(x,life,()=>{d.close();toast('已加密保存。');accountPage();},'pass'));
      twice(q('#ai-drop-account'),'确定移除本机 AI',()=>{AI.removePhone();open('ask');});
      return;
    }
    q('#ai-pass-new').onclick=()=>{made=null;sheet('更改密码',(x,_,d)=>registration(x,()=>{d.close();toast('已更改。旧的 passkey 可以在系统设置里删除。');accountPage();}));};
    twice(q('#ai-drop-account'),'确定删除账户',()=>L.drop());
  }

  // ---------- Opening and leaving ----------
  const ROUTES={ask:askPage,sentence:sentencePage,text:textPage,quiz:quizPage,voice:voicePage,coach:coachPage,history:historyPage,account:accountPage};
  const address=()=>{try{history.replaceState(history.state,'',location.pathname+location.search+(shown?'#ai/'+here.page:''));}catch{}};
  function render(){
    page.end();result='';
    if(here.page==='phone')return phonePage();
    if(!AI.on())return lockPage(here.page);
    if(!ROUTES[here.page]){here.page='ask';address();}
    ROUTES[here.page](here.params);
  }
  /** Shows a page of the AI teacher, from anywhere in the app. */
  function open(target){
    const {page:name,...params}=typeof target==='string'?{page:target}:target||{page:hashTarget()||'ask'};
    here.page=ROUTES[name]||name==='new'||name==='code'||name==='phone'?name:'ask';here.params=params;
    if(activeTab!=='ai')return switchTab('ai',{page:here.page,...params});
    shown=true;address();render();window.scrollTo(0,0);
  }
  function leave(){
    if(!shown)return;
    page.end();shown=false;root.replaceChildren();
    if(/^#ai\b/.test(location.hash))address();
  }
  /** Where to come back to after the pronunciation page. */
  const returnPoint=()=>!shown?null:result?{page:'history',id:result}:{page:here.page,...here.params};
  function hashTarget(){const m=/^#ai(?:\/(\w+))?$/.exec(location.hash);return m?m[1]||'ask':'';}
  /** The way in from the settings, for owner and visitor alike. */
  function settings(){
    const el=$('ai-settings');
    if(!el)return;
    const state=!AI.possible?'':AI.on()?'已登录':AI.known()?'已上锁':'未开启';
    el.innerHTML=`<div><strong>AI 老师</strong><p>${AI.possible?`${AI.on()?(AI.pair()?'OpenAI ＋ Claude':AI.NAMES[AI.main()])+' · '+state:(H.active()?'本机密码':'OpenAI / Claude')+' · '+state}`:'请用 Safari、Chrome 或 Edge 直接打开正式网址。'}</p></div>${AI.possible?`<button type="button" class="ac-btn" id="ai-enter">${AI.on()?'打开':AI.known()?'解锁':'开启'}</button>`:''}`;
    if(AI.possible&&!H.active()&&AI.known()){
      el.insertAdjacentHTML('beforeend',`<button type="button" id="ph-direct" class="ac-link">${H.exists()?'切回本机 AI':'设置本机 AI'} · 无需 passkey</button>`);
      $('ph-direct').onclick=()=>{$('btn-close-settings').click();open('phone');};
    }
    const b=$('ai-enter');
    if(b)b.onclick=()=>{$('btn-close-settings').click();open({page:'ask'});};
  }
  const tab=()=>{const b=$('tab-ai');if(b)b.hidden=!AI.known();};
  document.addEventListener('hanteum:settings',settings);
  tab();
  // Only opening and locking change what a page may show. Anything else, such as a setting
  // made in another tab, must not disturb work that is running.
  const identity=()=>H.scope()+AI.status()+AI.on();
  let stood=identity(),profile=H.scope();
  AI.onChange(()=>{
    tab();settings();
    const now=identity();
    if(now===stood)return;
    stood=now;
    if(profile!==H.scope()||!AI.on()&&H.active()){
      profile=H.scope();waiting.clear();
      document.querySelectorAll('dialog.ai-dialog[open]').forEach(d=>d.close());
    }
    // A window that is open keeps its text, its next request asks for the login.
    if(shown)render();
    // Leave no button behind that works only while the account is open.
    else if(typeof refresh==='function')refresh();
  });
  /** Draws a study page again, so that its AI buttons come and go with the account. */
  function refresh(){
    if(activeTab==='home')Academy.home();
    else if(activeTab==='grammar'||activeTab==='reading')DailyUI.refresh();
    else if(activeTab==='study')renderFlashcard();
  }
  return {open,leave,returnPoint,hashTarget,why,wordLink,debrief,essay,scan,speech,md,tappable};
})();
