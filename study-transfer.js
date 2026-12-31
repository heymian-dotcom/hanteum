// These preferences stay on this browser. A progress file never moves an account.
window.StudyTransfer=(()=>{
  'use strict';
  const START='hanteum_study_first',HELP='hanteum_word_helper';
  const get=k=>{try{return localStorage.getItem(k)==='1';}catch{return false;}};
  function set(k,v){
    try{localStorage.setItem(k,v?'1':'0');return true;}
    catch{showTinyNotice('浏览器未能保存本机偏好。');return false;}
  }
  const first=()=>get(START),helper=()=>get(HELP),setFirst=v=>set(START,v),setHelper=v=>set(HELP,v);
  const $=id=>document.getElementById(id);
  const fields=['progress','daily','courseChecks','bookStudy','grammarDone','grammarMistakes','readingDone','readingMistakes','customWords','syncMeta','settings','stats'];
  function payload(st){
    const data=Object.fromEntries(fields.map(k=>[k,st[k]]));
    data.settings=Object.fromEntries([...Object.keys(defaultState().settings),'path','startStage','ttsVoiceURI'].filter(k=>k in st.settings).map(k=>[k,st.settings[k]]));
    return data;
  }
  const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
  const size=x=>Object.keys(x||{}).length;
  const note=t=>$('move-note').textContent=t;
  const fileName=()=>`hanteum-${todayStr()}.json`;
  function file(){
    if(lockedRecord)throw Error('这台手机的进度未能载入。请先用「导出 JSON」备份。');
    return new File([JSON.stringify({...payload(state),practice:practice()})],fileName(),{type:'application/json'});
  }
  function download(f){
    const a=document.createElement('a'),url=URL.createObjectURL(f);
    a.href=url;a.download=f.name;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    note('请在新手机打开同一应用，选择「接收进度」并选取刚保存的文件。');
  }
  async function send(share){
    try{
      const f=file();
      if(share&&navigator.share&&navigator.canShare?.({files:[f]})){
        await navigator.share({files:[f]});
        note('请在新手机保存文件，再到「接收进度」选取它。');
      }else download(f);
    }catch(e){note(e.name==='AbortError'?'已取消分享。':lockedRecord?e.message:'未能分享，请改用「保存文件」。');}
  }
  function candidate(st){
    if(!object(st)||!object(st.progress)||Object.values(st.progress).some(p=>!object(p))||
      !object(st.settings)||!Array.isArray(st.customWords)||st.customWords.some(w=>!object(w)||typeof w.ko!=='string'||typeof w.zh!=='string'))throw Error('invalid');
    return payload(st);
  }
  function merge(st){
    if(lockedRecord)throw Error('locked');
    const next=mergeStates(structuredClone(state),structuredClone(candidate(st)));
    rolloverDailyStatsIfNeeded(next);
    return next;
  }
  // Drafts and papers go along only in the file for one's own new phone. Keep them out
  // of ordinary JSON, sync codes and the cloud.
  const sections=()=>({writing:Writing.transfer,exam:Exam.transfer,papers:PastPapers.transfer,speaking:Speaking.transfer});
  const practice=()=>Object.fromEntries(Object.entries(sections()).map(([name,s])=>[name,s.pack()]));
  function recent(local,other,limit,id,time){
    const found=new Map(local.map(row=>[id(row),row]));
    for(const row of other)if(!found.has(id(row)))found.set(id(row),row);
    return [...found.values()].sort((a,b)=>time(b)-time(a)).slice(0,limit);
  }
  // Prepare all changes before writing. On a quota error, undo the auxiliary writes.
  function persist(st,extra){
    const next=merge(st),changes=[],written=[];
    const stage=(key,data,accept)=>{
      const before=localStorage.getItem(key),value=JSON.stringify(data);
      if(value!==before)changes.push({key,before,value,accept});
    };
    if(object(extra))for(const [name,s] of Object.entries(sections()))if(object(extra[name]))s.plan(extra[name],stage,recent);
    try{
      for(const c of changes){localStorage.setItem(c.key,c.value);written.push(c);}
      if(!persistLocalState(JSON.stringify(next)))throw Error('space');
    }catch(e){
      for(const c of written.reverse()){
        if(c.before===null)localStorage.removeItem(c.key);else localStorage.setItem(c.key,c.before);
      }
      throw e;
    }
    for(const c of changes)c.accept();
    state=next;savedSettings=null;
  }
  function finish(){
    saveState();updateHeaderStats();applyAudioUI();applyDeskModeUI();buildStudyQueue(false);
    renderVocabList(true);$('btn-close-settings').click();switchTab('study');
  }
  let incoming=null,extra=null,seq=0;
  function reset(){
    seq++;incoming=extra=null;$('move-preview').hidden=true;
    $('move-code').value='';$('move-file').value='';note('');
  }
  function preview(raw){
    reset();
    const text=raw.trim();
    if(/^HANTEUM-(PAIR|MOVE)-/i.test(text))return note('配对搬机已停用。AI 登录 Google 账户就有，进度请用文件。');
    if(/^HANTEUM-AI-/i.test(text))return note('AI 登录码已停用，登录 Google 账户就有。这里只搬学习进度，请用进度文件或 HANTEUM2 同步码。');
    if(/^HANTEUM_CFG:/i.test(text))return note('这是云同步配置码。请在下方「云同步」区域导入。');
    if(lockedRecord)return note('本机进度未能载入，暂时不能合并。');
    try{
      if(text.length>32000000)throw Error();
      const whole=text.startsWith('HANTEUM2:')?null:JSON.parse(text);
      if(whole&&!object(whole.progress))throw Error();
      const st=decodeSyncCode(text);
      if(st.progressFormat==='tuples1')st.progress=restoreWordProgress(st.progress);
      const record=candidate(st);
      const merged=merge(record);
      const known=x=>Object.values(x.progress).filter(p=>p.status==='known').length;
      $('move-count').textContent=`本机 ${size(state.progress)} 条词卡记录，收到 ${size(st.progress)} 条。合并后共 ${size(merged.progress)} 条，记得 ${known(merged)} 词，自建词 ${merged.customWords.length} 个。`;
      incoming=record;extra=whole?.practice||null;$('move-preview').hidden=false;
    }catch{note('无法读取这份进度。请选择 한틈 导出的 JSON 文件或完整的 HANTEUM2 同步码。');}
  }
  function init(fill){
    const area=$('phone-tools'),start=$('phone-first'),help=$('phone-helper');
    document.addEventListener('hanteum:settings',()=>{
      start.checked=first();help.checked=helper();area.open=false;reset();
    });
    start.onchange=()=>{setFirst(start.checked);start.checked=first();};
    help.onchange=()=>{setHelper(help.checked);help.checked=helper();if(activeTab==='study')renderFlashcard();};
    $('btn-close-settings').addEventListener('click',reset);
    $('move-share').onclick=()=>send(true);
    $('move-save').onclick=()=>send(false);
    $('move-open').onclick=()=>$('move-file').click();
    $('move-file').onchange=async e=>{
      const f=e.target.files[0];if(!f)return;
      reset();const id=seq;
      try{if(f.size>32000000)throw Error();const raw=await f.text();if(id===seq)preview(raw);}
      catch{if(id===seq)note('文件太大或无法读取。请选取 한틈 的进度文件。');}
    };
    $('move-read').onclick=()=>preview($('move-code').value);
    $('move-cancel').onclick=reset;
    $('move-confirm').onclick=()=>{
      if(!incoming||lockedRecord)return;
      try{persist(incoming,extra);}
      catch(e){return note(e.message==='space'?'本机空间不足，未合并。请腾出空间后再试。':'未能合并，请检查文件。本机进度未改动。');}
      reset();fill();finish();showTinyNotice('进度已合并。');
    };
  }
  return {init,first,helper,setFirst,setHelper,practice,persist};
})();
