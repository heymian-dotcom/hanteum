// Run with Node.js, Playwright Chromium and the Noto CJK fonts installed.
// This file uses only the public curriculum. No user progress is needed.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const path=require('node:path');
const output=path.resolve(__dirname,'..','hanteum-guide.pdf');
global.window=global;
require('../book-catalog.js');require('../book-topics.js');
const base='https://heymian-dotcom.github.io/hanteum/',home=base+'#books';
const link=(href,inner,cls='')=>`<a class="${cls}" href="${href}">${inner}</a>`;
const go=(key,title,cls)=>link(key?home+'/'+key:home,title,cls);
const checked=new Set(),pages=[];
function volume(key,role,title){
 const m=BOOK_CATALOG.find(t=>t.id===key).books.find(b=>b.role===role);
 assert.ok(m && m.isbn, key+'/'+role);
 assert.ok(!checked.has(m.isbn), 'Repeated ISBN '+m.isbn);
 checked.add(m.isbn);
 return go(key+'/'+role,title,'cell');
}
const list=(key,name,meta)=>go(key,`<span><b>${name}</b><small>${meta}</small></span><strong>›</strong>`,'row');
const card=(title,desc)=>`<div class="card"><h3>${title}</h3><p>${desc}</p></div>`;
const nav=(i,k,s)=>link('#page'+i,`<span>${k}</span><b>${s}</b><strong>›</strong>`,'local');
const cols=(values,klass)=>`<div class="table ${klass}">${values.flat().join('')}</div>`;
const th=(...cells)=>cells.map(x=>`<span class="th">${x}</span>`);
const idx=x=>`<b class="idx">${x}</b>`;
function page(tag,head,sub,body){
 const n=pages.length+1;
 pages.push(`<section id="page${n}"><header><div class="logo"><em lang="ko">한</em><b>한틈</b>　韓語　/　v17</div><span>${tag}</span></header>
  <main><h1>${head}</h1><p>${sub}</p>${body}</main>
  <footer>${n===1?link(base+'hanteum-books.xlsx','下載練習表 ↗'):link('#page1','回索引')}${go('','開啟教材書架 ↗')}<span>${String(n).padStart(2,'0')}　/　11</span></footer></section>`);
}
page('手機速查','韓語教材索引','喺首頁或「单词」撳「选教材」，揀分冊同課次，再撳「设为每日教材」。已經跟緊書就撳「换教材」。',
  `<div class="toc">${nav(2,'02','世宗 1A 至 4B') }${nav(3,'03','新延世 1 至 3 級')}${nav(4,'04','新延世 4 至 6 級')}${nav(5,'05','延世經典版與閱讀')}${nav(6,'06','延世短期課程')}${nav(7,'07','生活話題 01 至 26')}${nav(8,'08','進階話題 27 至 52')}${nav(9,'09','睇圖設定每日學習　·　三步跟書學')}</div>`+
  `<div class="call">${go('themes','按話題搵課 ↗')}${go('press','按書號搵書 ↗')}</div>`+
  card('沿用 iPhone 主畫面圖示','連網開啟，見到「新版已准备好」就撳「刷新更新」。請用返原本個 App 接住舊進度，PDF 連結可能會另開 Safari。')+
  `<p class="fine">114 冊教材　·　517 個單元　·　77 項專項教材</p>`);
const kcc='https://hk.korean-culture.org/hk/1073/board/745/read/147051';
page('KCC HONG KONG','世宗韓國語','香港韓國文化院 2026 年秋季常規班用 8 本主教材。另有 24 本同級配套供選用。撳表格就可以開啟對應教材。',cols([
  th('班別','主教材','詞彙語法','練習冊','活動冊'),
  ...BOOK_CATALOG.filter(t=>t.id[0]==='K').map(t=>[idx(t.v),...t.books.map((b,i)=>volume(t.id,b.role,['主書','詞語','練習','活動'][i]))])],'k')+
  list('K4B-09/guide/grammar','試讀 4B 第 9 課','社會變化與圖表　·　詞彙第 14 頁，語法第 36–37 頁')+
  card('跟住課程逐日學','預設新詞、語法同閱讀跟本課，另有全詞庫到期複習。評完本課詞卡、交齊主練習，下一個學習日先進一課。聽力自選。')+
  `<p class="fine">${link(kcc,'文化院課程及購書要求 ↗')}　上堂請按校方要求帶正版教材。</p>`);
const ytags=['入門、自我介紹、日常作息','電話、問路、交通與旅行','住房、購物、邀約與請求','公共服務、健康、興趣與計劃','校園、烹飪、就醫與道歉','新體驗、工作、婉拒與聚會','語言學習、職涯與資訊社會','環境、社會變遷與韓國節慶','科學、家庭、學習與教育','職場、經濟、媒體與歷史','語言、經濟、政策與政治','氣候、社會、文學與科技'];
for(let high=0;high<2;high++){
 const tracks=BOOK_CATALOG.filter(t=>t.id[0]==='Y').slice(high*6,high*6+6);
 page('새 연세한국어   /   '+(high?'下':'上'),'新延世 '+(high?'4 至 6 級':'1 至 3 級'),'每級有上下兩部分。上冊第 1–10 課，下冊第 11–20 課。每部分分三本技能書，同一課可以切換技能。',tracks.map((t,i)=>`<div class="yt"><div><b>${t.v}</b><span>${ytags[high*6+i]}</span></div>
 <div class="actions">${t.books.map((b,k)=>volume(t.id,b.role,['詞彙與語法','聽力與閱讀','口語與寫作'][k])).join('')}</div></div>`).join('')+
 (high?list('Y62-20/write/write','第 6 級下冊 · 科學與未來','按 TOPIK II 第 54 題練習 600–700 字論述'):list('patterns/B','初級句型默寫','從 137 個編號揀一項，試寫或口答，再核對示範。'))+
 `<p class="fine">${link('https://www.yskli.com/course.php?mid=K01_01#c_7','查延世正規課程 ↗')}　正規課程共 6 級，每級 10 周、200 小時。</p>`);
}
page('연세 한국어','經典版與閱讀專冊','經典版每級分上下冊，各有主書和活用練習冊。右邊「閱讀」係另一套獨立教材，每級一本。',
 cols([th('級別','上冊','下冊','上冊','下冊','閱讀'),...Array.from({length:6},(_,i)=>[idx(i+1),volume('C'+(i+1)+'1','base','主書'),volume('C'+(i+1)+'2','base','主書'),volume('C'+(i+1)+'1','drill','練習'),volume('C'+(i+1)+'2','drill','練習'),volume('R'+(i+1),'reader','閱讀')])],'c')+
 card('唔肯定係邊個版本？','新延世每級有 20 課，經典版每級有 10 課。手上係合訂本，就按級別同課號對照。亦可以用封底 ISBN 去「教材」搜尋。')+
 list('R4-10/reader/guide','試讀閱讀第 4 冊導讀','第 3、4 冊每課三篇導讀，可逐篇儲存筆記。')+
 list('patterns','延世句型默寫','初級 137 項、中級補充 72 項、高級 100 項。'));
page('연세 글로벌 한국어','短期課程與專項','兩個版本各有 8 冊，每冊 15 課。短期課程有自己的分級，冊號同 TOPIK 級數唔可以直接換算。',
 cols([th('冊次','全球韓國語','三周完成韓國語'),...Array.from({length:8},(_,i)=>[idx(i+1),volume('G'+(i+1),'short','全球 '+(i+1)),volume('G'+(i+1),'short3','三周 '+(i+1))])],'g')+
 `<div class="pair">${go('pub1559','發音五章 ↗')}${go('academic','大學韓國語 ↗')}${go('pub1794','TOPIK II 閱讀 ↗')}${go('pub1793','TOPIK II 聽力 ↗')}</div>`+
 card('查版本與原書','延世總目有 181 筆出版紀錄，當中包括書架已有嘅版本。App 提供自編練習、合成示範音及原站入口。原書內容請配合正版教材。')+
 `<p class="fine">${go('press','延世總目 ↗')}　　　${link('https://www.yskli.com/course.php?mid=K01_05','延世短期班課程 ↗')}</p>`);
const tt='字母與音節|見面與自我介紹|物件與位置|日期、時間與數字|家人與朋友|家鄉與景點|校園生活|作息與習慣|周末與休假|改約時間|生日與禮物|電話與轉達|問路與到達|交通與城市|天氣與氣候|點餐與訂位|口味與烹飪|傳統飲食與營養|市場與計價|購物與優惠|服裝與潮流|退換貨與維修|租屋與搬遷|家務與分工|公共服務與規則|邀請與做客|聚會、婚禮與節日|求助與婉拒|失誤與道歉|壓力與就醫|運動與健康|興趣與社團|旅行與體驗|韓語與留學|回顧與道別|心情與抉擇|性格與第一印象|求職與職場|人生規劃與成就|電影與大眾文化|語言與溝通|禮儀與文化傳承|社會變化與圖表|義工與社群|經濟與企業責任|教育與終身學習|網絡與傳媒|科技與未來|建築與環境|歷史與政治|個人與制度|詩歌與小說'.split('|');
assert.equal(tt.length,52);
assert.equal(BOOK_TOPICS.length,tt.length);
assert.equal(new Set(BOOK_TOPICS.flatMap(t=>t[1])).size,517);
for(const k of [0,26])page('跨書練習　/　'+(k?'27–52':'01–26'),k?'進階話題':'生活話題','撳一個話題，先試答韓文問題。按「看对应课次」就有相關課次。右邊細數字係可對照嘅課數。',
  `<div class="topic">${tt.slice(k,k+26).map((v,j)=>{let i=k+j,no=String(i+1).padStart(2,'0');return go('themes/'+no,`<s>${no}</s><b>${v}</b><small>${BOOK_TOPICS[i][1].length}</small>`)}).join('')}</div>`+
  (k?list('Y62/write','挑戰進階寫作','按主題練習。六級以 TOPIK II 實際考試總分為準。'):list('themes','搜尋全部話題','可以按教材系列、關鍵字同完成狀態篩選。')));
assert.equal(pages.length,8);
assert.equal(checked.size,114);
assert.equal(BOOK_CATALOG.flatMap(t=>t.books).length,checked.size);
const css=`@page{size:440px 850px;margin:0}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{padding:0;margin:0;font:15px/1.52 "Noto Sans CJK HK",sans-serif;color:#173832}
section{position:relative;background:#fcfdfb;break-after:page;width:440px;height:850px;padding:23px 25px 5px;border-top:6px solid #167362}
a{color:#0b6757;text-decoration:none;font-weight:700}
header,footer,.row,.yt>div:first-child,.local,.call,.topic a{display:flex;align-items:center}
header,footer,.row,.call{justify-content:space-between}
header{padding-bottom:14px;border-bottom:1px solid #d9e5df;margin-bottom:17px;font-size:13px;color:#466860}
.logo em{font-family:"Noto Sans CJK KR";font-weight:700;display:inline-flex;background:#0c6855;color:white;border-radius:9px;font-size:20px;font-style:normal;width:33px;height:33px;align-items:center;justify-content:center;margin-right:9px}
.logo b{font-size:18px;color:#104b42}
h1,h3,p{margin:0}h1{font-size:27px;letter-spacing:-.035em;line-height:1.37;margin-bottom:6px}
p{color:#49685f}h3{font-size:16px;margin-bottom:3px}
main>p:first-of-type{margin-bottom:13px}
.toc{margin:14px 0;display:grid;gap:4px}
.local{min-height:41px;border-bottom:1px solid #dce7e1}
.local span{color:#98723d;font:700 14px Arial;width:40px}
.local b,.topic b{flex:auto}
strong{font:400 24px Arial;line-height:1;color:#167362}
.row{margin-top:12px;padding:11px 14px;background:#edf5f0;border-radius:12px}
small,.fine{font-size:12px;color:#536f67;line-height:1.55;font-weight:400;display:block}
.row small{margin-top:3px}
.call,.pair{margin-top:15px;gap:9px}
.call a,.pair a{background:#116b59;color:#fff;flex:1;text-align:center;padding:10px 0;border-radius:9px}
.card{font-size:14px;line-height:1.58;border-left:3px solid #e6ab67;padding:5px 0 5px 14px;margin-top:17px}
.fine{margin-top:15px}
footer{border-top:1px solid #d6e2db;position:absolute;bottom:18px;left:25px;right:25px;padding-top:12px;font-size:13px}
footer span{font-size:12px;letter-spacing:.03em;color:#68847b}
.table{display:grid;gap:5px 4px;align-items:stretch;font-size:14px}
.k{grid-template-columns:48px repeat(4,1fr)}
.c{grid-template-columns:40px repeat(5,1fr)}
.g{grid-template-columns:48px 1fr 1fr}
.table>*{display:flex;align-items:center;justify-content:center}
.th{height:25px;font-size:12px;color:#627870}
.idx{color:white;background:#166555;border-radius:8px}
.cell{background:#e5f1eb;color:#0a604f;border-radius:8px;min-height:34px;display:flex;align-items:center;justify-content:center}
.c .cell{min-height:42px}.g .cell{min-height:31px}
.actions,.pair,.topic{display:grid;gap:5px}
.actions{grid-template-columns:repeat(3,1fr);margin-top:5px}
.yt{padding-top:4px;margin:3px 0 6px}.yt .cell{font-size:13px;min-height:31px}
.yt>div b{font:700 18px/22px Arial;width:43px;color:#115748}
.yt>div span{font-size:14px;color:#263f3d}
.pair,.topic{grid-template-columns:repeat(2,1fr);gap:6px}
.pair a{font-size:14px;padding:8px 0}
.topic{gap:5px 8px}
.topic a{background:#edf5f0;border-radius:8px;font-size:13px;padding:0 10px;height:33px}
.topic s{font:600 12px Arial;color:#95723d;width:24px;text-decoration:none}
.topic small{font:400 11px Arial}
.topic+.row{background:#fff4e4}
#page1 .toc{gap:2px;margin-block:8px}
.toc .local:last-child{color:#116b59;border-bottom:0}
.shot{display:block;max-width:100%;margin:10px auto;border-radius:11px}
#page9 .shot{max-width:92%;margin-block:7px}
.step{font-size:15px;margin-top:12px}
.step span{display:inline-block;font:700 14px Arial;color:#9f6a34;min-width:28px}
.demo{border-radius:15px;margin-top:15px;padding:3px 10px;background:#ecf3ee}
.demo .shot{margin:5px auto}
#page11 .demo .shot{max-width:83%}
#page10 .demo .shot{max-width:82%}
`;
const documentMarkup=()=>`<!DOCTYPE html><html lang="zh-HK"><meta charset="UTF-8"><title>한틈　韓語教材索引　/　香港世宗與延世</title><style>${css}</style><body>${pages.join('')}</body></html>`;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)});
 try{
  const p=await browser.newPage({viewport:{width:440,height:850}});
  await walkthrough(browser);
  assert.equal(pages.length,11);
  await p.setContent(documentMarkup());
  await p.evaluate(()=>document.fonts.ready);
  const dims=await p.evaluate(()=>[...document.querySelectorAll('section')].map(section=>{const h=q=>section.querySelector(q).getBoundingClientRect();return [Math.round(h('footer').top-h('main').bottom),section.scrollWidth]}));
  console.log('Footer gaps',dims.map(r=>r[0]).join(', '));
  dims.forEach(([gap,width],i)=>assert.ok(gap>=8&&width===440,'Check page '+(i+1)+' and CJK fonts before export. Gap and width '+gap+', '+width));
  await p.pdf({path:output,printBackground:true,preferCSSPageSize:true,tagged:true,outline:true});
  console.log(output, pages.length+' pages', checked.size+' books', tt.length+' topics');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})

// Render the tutorial from the same UI that ships with this release. The
// disposable page has no saved profile, network connections or personal data.
async function walkthrough(browser){
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'light',serviceWorkers:'block'});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const origin='http://handbook.test/';
 await p.route('**/*',route=>{
  const url=route.request().url();
  const file=url.slice(origin.length)||'index.html';
  if(!url.startsWith(origin)||!/^(audio\/)?[a-z0-9.-]+\.(js|css|html|png|svg|webmanifest)$/.test(file))return route.abort();
  return route.fulfill({path:path.resolve(__dirname,'..',file)});
 });
 await p.goto(origin);
 const step=(n,t)=>`<h3 class="step"><span>0${n}</span>${t}</h3>`;
 const shot=async(selector,alt)=>{
  const image=await p.locator(selector).screenshot({animations:'disabled',timeout:9500});
  return `<img class="shot" alt="${alt}" src="data:image/png;base64,${image.toString('base64')}">`;
 };
 const tab=name=>p.tap('[data-tab='+name+']');
 await tab('study');
 const before=await shot('#plan-source','單詞頁頂部嘅選教材掣');
 await p.tap('#plan-source [data-pl-pick]');
 await p.fill('#pl-query','世宗 4B 詞彙 第36頁');
 const found='[data-pl-open="K4B-09"][data-pl-role=guide]';
 const search=await shot('#plan-picker .bk-search','用書名、分冊同頁碼搜尋');
 const hit=await shot(found,'世宗 4B 詞彙表達與語法，第九課');
 await p.tap(found);
 const confirm=await shot('.pl-dialog-foot','核對課次同頁碼，再設為每日教材');
 page('跟書學　/　1 • 3','由手上嗰頁開始','以世宗 4B 詞彙表達與語法第 36 頁做例子。喺原本個 App 操作，唔使重新加入主畫面。',
  step(1,'撳「单词」頁頂部嘅「选教材」')+before+
  step(2,'打書名同頁碼，撳符合嘅結果')+search+hit+
  step(3,'核對書名、課次，再撳「设为每日教材」')+confirm+
  card('只想試背一課？','撳「只背本课」就可以試背，原有每日教材唔會改。已經跟緊書就由「换教材」入去。'));
 await p.tap('[data-pl-apply]');
 await p.evaluate(()=>{
  const day=Daily.today(),u=Books.units.get(day.book);
  const ids=new Set(Books.deck(u).map(w=>w.id));
  const other=Curriculum.stageMap.get(6).filter(w=>!ids.has(w.id));
  const now=Date.now();
  for(const [i,w] of other.slice(0,24).entries()){
   state.progress[w.id]={status:i<16?'learning':'known',reps:i<16?0:2,ease:2.4,interval:i<16?0:3,
    updatedAt:now-3600000-i*12000,nextReview:now+(i<16?-300000:86400000)};
  }
  Object.assign(state.settings,{dailyGoal:40,dailyNew:50});
  Object.assign(state.stats,{todayCount:24,todayNewCount:15});
  Daily.noteWords(true);
  buildStudyQueue(false);updateHeaderStats();
 });
 assert.deepEqual(await p.evaluate(()=>Daily.remainingWords(Daily.today())),{due:16,fresh:13});
 await tab('home');
 const hero=await shot('.ac-hero','首頁顯示世宗 4B 第九課，社會變化與圖表');
 const list=await shot('.dy-tasks','今日計劃有單詞、語法同閱讀');
 const info=await shot('.pl-schedule','本課完成條件同進入本課嘅按鈕');
 page('跟書學　/　2 • 3','每日三項跟返同一課','首頁撳「继续学习」接住做，亦可以直接揀單詞、語法、閱讀。聽力自選。',
  `<div class="demo">${hero}${list}${info}</div>`+
  card('點解聽日仲係同一課？','預設要評過本課每張詞卡，再交齊語法同閱讀主練習，下一個學習日先進一課。漏咗幾日都唔會自動跳過幾課。')+
  '<p class="fine">示範進度　·　換書會保留當日已答嘅題同未交嘅閱讀。</p>');
 await tab('study');
 assert.equal(await p.innerText('#header-today-count'),'24/40');
 const header=await shot('header>div:first-child','單詞頁嘅進度同設定');
 const source=await shot('#plan-source','已選世宗 4B，第九課有十三個詞');
 const modes=await shot('#plan-modes','今日二十九張、本課十三張、到期複習十六張');
 const flash=await shot('#flashcard-stage .wd-card>div:nth-child(2)','直接撳記得或唔記得，毋須先揭答案');
 page('跟書學　/　3 • 3','點睇今日要背幾多？','呢個例子有 16 張到期複習，加 13 個本課新詞，合共 29 張。「本课」會打開全課詞卡，連學過嘅都可以溫。' ,
  `<div class="demo">${header}${source}${modes}${flash}</div>`+
  card('識就直接撳「记得」','唔使揭答案。右上角嘅 24/40 代表今日刷咗 24 次，目標係 40 次。加學唔會提高今日嘅達標門檻。'));
 assert.deepEqual(errors,[]);
 await p.close();
}
