// Objective response keys transcribed from the answer PDFs linked below.
// Keep past-paper answers separate from the original practice-bank results.
window.PastPapers = (() => {
  const keys = {
    '102nd':['21324 31142 41413 24414 31232 23423 34112 31442 23123 32144',
      '11441 32124 21121 23114 33142 23432 41343 34432 42321 32443'],
    '96th':['12231 24342 42324 43141 42421 12312 43311 43243 32144 33341',
      '41142 41132 44231 13142 23213 34424 33123 43113 23124 22344'],
    '91st':['21311 22311 34413 14112 23432 44144 32421 22323 44143 34323',
      '44142 31142 32232 13131 34141 31123 34224 41413 32134 22424']
  };
  const store='hanteum_papers_v1';
  let saved={}, drafts={}, selected='102nd';
  try{saved=JSON.parse(localStorage.getItem(store))||{}}catch{}
  try{drafts=JSON.parse(localStorage.getItem(store+'_draft'))||{}}catch{}
  // An unfinished sheet comes back as typed. A checked one shows its last saved answers.
  const sheet=i=>drafts[selected]?.[i]??saved[selected]?.[i]??'';
  function keep(values){
    if(values)drafts[selected]=values;else delete drafts[selected];
    try{localStorage.setItem(store+'_draft',JSON.stringify(drafts))}catch{}
  }
  const part=['Listening','Reading','Writing'];
  const link=(url,t)=>`<a class="ac-link" target="_blank" rel="noopener noreferrer" href="${url}">${t} ↗</a>`;
  function render(){
    const n=parseInt(selected);
    const pdf=(s,type)=>'https://files.topikguide.com/test-papers/'+selected+'-TOPIK-II-'+part[s]+'-'+type+'.pdf';
    return `<article class="ac-sheet ex-box" id="past">
      <div class="ac-spread"><h2>历届真题 · 答题卡</h2>
        <select class="ac-btn" id="round" aria-label="真题届数">${Object.keys(keys).map(r=>`<option value="${r}" ${r===selected?'selected':''}>第 ${parseInt(r)} 届</option>`).join('')}</select></div>
      <p>打开试卷和原声，按听力 60、写作 50、阅读 70 分钟独立完成，再在下方核分。外部文件需联网，由 ${link('https://www.topikguide.com/download-'+selected+'-topik-test-papers/','TOPIK GUIDE')} 收录。</p>
      ${[0,2,1].map(i=>`<div class="ac-flex"><b>${['听力','阅读','写作'][i]}</b>
        ${link(pdf(i,'Test-Paper'),'试卷')}${i===0?link('https://files.topikguide.com/listening/'+n+'-TOPIK-II-Listening-Audio-File.mp3','音频')+link(pdf(i,'Transcript'),'原文'):''}
        ${link(pdf(i,'Answers'),'参考答案')}</div>`).join('')}
      <form id="past-score"><p class="ac-muted">听读每题 2 分。按题号顺序填 50 个选项数字（1–4），漏答填 0，可加空格。写作请对照答案自评或请老师批改。</p>
        ${keys[selected].map((_,i)=>`<label>${i?'阅读':'听力'} 1–50 <textarea required rows="2" inputmode="numeric" name="sheet${i}" placeholder="每 5 题一组，如 13204 23114 …">${esc(sheet(i))}</textarea></label>`).join('')}
        <div class="ac-flex"><label>写作分数 <input type="number" name="writing" min="0" max="100" placeholder="选填" value="${esc(sheet(2))}"></label><button class="ac-btn solid">核对并保存</button></div>
      </form><div aria-live="polite" id="past-out"></div>
      <p class="ac-muted">每届保留最近一次核分记录，仅存本机，与模拟题分开统计。</p></article>`;
  }
  function attach(){
    const root=document.getElementById('past');
    root.querySelector('select').onchange=e=>{
      selected=e.target.value;root.outerHTML=render();attach();
    };
    const form=root.querySelector('form');
    const out=root.querySelector('#past-out');
    function check(e){
      e?.preventDefault();
      const data=Array.from(new FormData(form).values(),v=>v.replace(/\s/g,''));
      if(!data.slice(0,2).every(v=>/^[01234]{50}$/.test(v))){
        out.textContent='听力和阅读各填 50 个数字（0–4）。当前分别为 '+data[0].length+'、'+data[1].length+' 个。';return;
      }
      const mistakes=keys[selected].map((key,i)=>[...key.replaceAll(' ','')].flatMap((v,j)=>data[i][j]===v?[]:[(j+1)+'→'+v]));
      const points=mistakes.map(m=>100-2*m.length);
      const sum=points[0]+points[1]+Number(data[2]);
      out.innerHTML=`<b>第 ${parseInt(selected)} 届 · 听力 ${points[0]}　阅读 ${points[1]}</b><p>${data[2]===''?'冲六级，写作至少需要 '+(230-sum)+' 分。'+(sum<130?'需先提升听读成绩。':''):'含写作合计 '+sum+' / 300，'+(sum>=230?'达到六级分数线。':'距六级还差 '+(230-sum)+' 分。')}</p>`+
        mistakes.map((m,i)=>`<p>${i?'阅读':'听力'}错漏（题号 → 正解）<br>${m.join('　')||'全部正确'}</p>`).join('');
      if(e){
        saved[selected]=data;keep();
        try{localStorage.setItem(store,JSON.stringify(saved))}catch{showTinyNotice('无法保存真题记录。')}
      }
    }
    form.onsubmit=check;
    form.oninput=()=>{out.textContent='';keep(Array.from(new FormData(form).values()))};
    if(saved[selected]&&!drafts[selected])check();
  }
  const sheets=src=>Object.fromEntries(Object.keys(keys).flatMap(id=>{
    const row=src?.[id];
    return Array.isArray(row)&&row.length===3&&row.every(x=>typeof x==='string')?[[id,row.slice()]]:[];
  }));
  const transfer={
    pack:()=>({saved:sheets(saved),drafts:sheets(drafts)}),
    plan(other,stage){
      const checked=sheets(other?.saved),pending=sheets(other?.drafts);
      for(const id of Object.keys(saved))delete pending[id];
      if(Object.keys(checked).length){
        const merged={...checked,...saved};stage(store,merged,()=>{saved=merged;});
      }
      if(Object.keys(pending).length){
        const merged={...pending,...drafts};stage(store+'_draft',merged,()=>{drafts=merged;});
      }
    }
  };
  return {render,attach,transfer};
})();
