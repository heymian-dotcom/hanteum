"""Build the blank, public textbook companion with Node 20+ and XlsxWriter 3.
Uses the same chapter IDs, book exclusions, lexicon and reference links as the PWA.
"""
import datetime
import json
import math
import random
import re
import subprocess
import unicodedata
from pathlib import Path

from xlsxwriter import Workbook

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'hanteum-books.xlsx'
SITE = 'https://heymian-dotcom.github.io/hanteum/'
INDEX = '學習地圖'
THEMES = '跨書話題'
CONTEXT, CLOSE = '語境填空', '詞句精讀'
GAPS, READ, PATTERNS = '課內填空', '閱讀練習', '句型默寫'
NAV = 'internal:\'' + INDEX + '\'!A1'
SHELF, CHAPTERS, WORDS, GOALS = '分冊書架', '各課練習', '跟課詞彙', '階段目標'
PAGES, CLASS, SOUND = '世宗頁碼', '世宗任務', '世宗發音'
SAY, GUIDE, PRESS, STUDY, EXAM = '延世表達', '延世導讀', '出版社書目', '專題練習', '試題分析'
SERIES = dict(K='世宗', Y='新延世', C='延世經典', R='延世閱讀', G='延世短期')
ROLES = dict(main='主教材',guide='詞彙表達與語法',work='練習冊',act='補充活動',grammar='詞彙與語法',
             read='聽力與閱讀',write='口語與寫作',base='主教材',drill='活用練習',reader='閱讀',
             short='全球韓國語',short3='三週完成')
CATS = dict(exam='TOPIK II',new='新延世',old='延世經典',read='延世閱讀',short='短期課程',uni='大學韓國語',
            grammar='詞彙與語法',use='專項',teach='教師及兒童')
TARGETS = dict(words='詞卡',grammar='語法',reading='讀聽',write='表達',sound='發音',
               guide='導讀',build='拼句',**{'class':'課堂'})
COUNTS = {SHELF:114, CHAPTERS:517, WORDS:6962, GOALS:108, GAPS:673, READ:517, CONTEXT:796, CLOSE:589, PATTERNS:309, PAGES:95, CLASS:190, SOUND:48, SAY:121,
          GUIDE:60, THEMES:52, PRESS:181, STUDY:1074, EXAM:32}
snapshot = r"""
const fs=require('node:fs'), vm=require('node:vm');
const c=vm.createContext({TextEncoder});c.window=c;
const read=file=>fs.readFileSync(file,'utf8');
for(const name of ['voice','advanced','reading-plus','course-lexicon','course-grammar',
    'book-words','course-inflect','curriculum','book-catalog','book-lessons','book-activities','book-output',
    'book-goals','book-references','book-resources','book-patterns','book-topics','book-topik','books','study-companions','study-exercises'])vm.runInContext(read(name+'.js'),c);
const s=read('index.html');
const [w,g,q]=vm.runInContext(s.slice(s.indexOf('const BASE ='),s.indexOf('const IRREGULAR_GUIDES ='))
  +';[BUILTIN_VOCAB,GRAMMAR_BANK,GRAMMAR_CLOZE]',c);
if(w.length===1000)c.Curriculum.mount(w,g,q);
const B=c.Books;
const tracks=[...B.tracks.values()].map(t=>({
  id:t.id,s:t.s,v:t.v,summer:t.s==='G'?B.weeks(t,true).map(l=>l[0].no):null,books:t.books.map(b=>({...b,count:B.bookUnits(t,b.role).length})),
  units:t.units.map(u=>({
    id:u.id,no:u.no,ko:u.ko,zh:u.zh,role:B.roleOf(u),extra:u.extra,sub:u.sub,pages:u.pages,
    alt:u.alt,focus:u.focus,grammar:u.task.g.map(g=>g[0]),prompt:u.task.w,activities:u.activities,
    models:u.models,sound:u.sound,example:u.soundSample,guides:u.guides,response:u.response,
    close:c.LessonPractice.ids(u,'reading').map(id=>c.LessonPractice.reading.get(id)),
    contextual:c.LessonPractice.ids(u,'grammar').map(key=>c.LessonPractice.variants.get(key)[0]),
    extended:c.BOOK_EXTENDED[u.id],lengths:c.BOOK_LENGTHS[u.id],reading:u.task.r,
    clozes:u.task.g.map((row,i)=>{
      const key=u.id+'g'+i,ref=c.BOOK_REFERENCES[key];
      const entry=g.find(v=>typeof ref==='number'?v.no===ref:ref&&v.id===ref);
      const label=entry?(entry.grade?'#'+entry.no:entry.id.toUpperCase())+' '+entry.pattern:'';
      return {row,key,label,hint:c.BOOK_COMPARISONS[key]};
    }),
    words:u.words.map(([key,hint])=>{
      const word=B.word(key);
      return [word.ko,hint,c.Curriculum.posLabel(word),word.grade||'',word.id];
    })
  }))
}));
console.log(JSON.stringify({tracks,press:[...B.press.values()],goals:c.BOOK_GOALS,patterns:c.BOOK_PATTERNS,themes:c.BOOK_TOPICS}));
"""
data = json.loads(subprocess.check_output(['node','-e',snapshot], cwd=ROOT))
tracks, records = data['tracks'], data['press']
units = {u['id']:u for t in tracks for u in t['units']}
assert len(units) == COUNTS[CHAPTERS] and len({w[-1] for u in units.values() for w in u['words']}) == 2805
assert len({b['isbn'] for t in tracks for b in t['books']}) == COUNTS[SHELF]
assert len({row[2] for p in records for row in p.get('study',[])}) == 773
book = Workbook(OUT, {'strings_to_formulas': False, 'strings_to_urls': False})
book.set_properties({'title':'한틈  /  世宗與延世韓語教材對照表','author':'한틈',
                     'comments':'配套練習由 한틈 編寫。資料來源見學習地圖。',
                     'created':datetime.datetime(2026,12,20)})
PINE, TEAL, SEA, PALE, MINT = '#103C34', '#166B58', '#167D73', '#EFF7F3', '#B7EDCF'
INK, DIM, BLUE, AMBER = '#193F3B', '#4D6866', '#285E85', '#AC5A22'


def style(**kwargs):
    return book.add_format({'font_name':'Microsoft JhengHei', 'font_size':10, 'font_color':INK,
                            'valign':'vcenter', **kwargs})


hero = style(bg_color=PINE, font_color='white', font_size=17, bold=True, indent=1)
sub = style(bg_color=TEAL, font_color='white', font_size=11, bold=True, indent=1)
note = style(bg_color=PALE, font_color=DIM, text_wrap=True, indent=1)
head = style(bg_color=TEAL, font_color='white', bold=True, text_wrap=True, align='center')
home = style(bg_color=MINT, font_color=PINE, bold=True, underline=True, align='center')
types = {'L':dict(underline=True, font_color=TEAL, bold=True, align='center'),
         'T':dict(indent=1), 'V':dict(bold=True, font_color=TEAL, align='center'),
         'C':dict(align='center'), 'N':dict(align='center',font_color=DIM),
         'K':dict(font_name='Malgun Gothic',indent=1), 'M':dict(align='center',font_color=DIM),
         'I':dict(align='center',num_format='@'),'P':dict(align='center',font_color=TEAL,bold=True,num_format='0%')}
fmt = {(r,k): style(bg_color=['#FFFFFF','#F3F8F5'][r], text_wrap=True, **options)
       for k,options in types.items() for r in range(2)}
states = ['未開始','練習中','待重溫','已完成']
results = [style(bg_color=c, font_color=f, bold=True) for c,f in
           [('#E4F1FC',BLUE),('#FCEEDE',AMBER),('#D3F0E0',TEAL)]]
overview = book.add_worksheet(INDEX)
tables = []


def link(text, url):
    return (str(text),url)


def visit(text, key='', role='', part=''):
    path = '/'.join(s for s in ['#books',key,role,part] if s)
    return link(text, SITE+path)


def train(key,part,role='',text=None):
    return visit(text or TARGETS[part]+' ›',key,role or units[key]['role'],part)


def label(t):
    return SERIES[t['s']]+' '+t['v']


def number(u):
    return str(u['no']).zfill(2) if u['no'] else '入門'


def sheet_setup(ws, tab, freeze=2):
    ws.set_tab_color(tab)
    ws.hide_gridlines(2)
    ws.set_landscape()
    ws.set_paper(9)
    ws.set_margins(0.32,0.32,0.42,0.46)
    ws.fit_to_pages(1,0)
    ws.set_footer('&L한틈   /   '+ws.name+'&R&P  /  &N')
    ws.repeat_rows(0,2)
    ws.freeze_panes(3, freeze)
    ws.set_zoom(90)


def lines(value,width):
    def size(text):
        return sum(2 if unicodedata.east_asian_width(c) in 'WFA' else 1 for c in text)
    return sum(max(1,math.ceil(size(x)/max(2,(width-2)*0.88))) for x in str(value).split('\n'))


def formula_text(s):
    # Excel limits a literal embedded in a formula to 255 characters.
    quotes = [s[i:i+110].replace('"', '""') for i in range(0,len(s),110)]
    return '&'.join('"'+chunk+'"' for chunk in quotes)


def table(name, desc, brief, headers, widths, typeset, rows, tab=SEA, freeze=2):
    headers = ['我的進度', *headers]
    widths = [13,*widths]
    typeset = 'M'+typeset
    n, right = len(rows), len(widths)-1
    assert len(headers)==len(widths)==len(typeset) and n==COUNTS[name], (name,n)
    ws = book.add_worksheet(name)
    sheet_setup(ws,tab,freeze)
    for j,width in enumerate(widths):
        ws.set_column(j,j,width)
    ws.set_row(0,37)
    ws.set_row(1,32)
    ws.set_row(2,28)
    ws.write_url(0,0,NAV,home,'‹ 學習地圖')
    ws.merge_range(0,1,0,right,'한틈    /    '+name+f'      {n:,}',hero)
    ws.merge_range(1,0,1,right,desc,note)
    ws.write_row(2,0,headers,head)
    ws.autofilter(2,0,n+2,right)
    exercise = name in (GAPS, READ, CONTEXT, CLOSE, PATTERNS)
    if name == PATTERNS:
        ws.data_validation(3,6,n+2,6,{'validate':'length','criteria':'<=','value':60,
                           'input_title':'韓文默寫','input_message':'填寫空格所需的整段韓文。清除內容可重新作答。'})
    elif exercise:
        ws.data_validation(3,6,n+2,6,{'validate':'list','source':['A','B','C'],
                           'input_title':'選答案','input_message':'輸入 A、B 或 C，或使用選單。刪除選項可重新作答。'})
    else:
        ws.data_validation(3,0,n+2,0,{'validate':'list','source':states,'error_title':'請從清單選擇',
                                     'error_message':'可選擇未開始、練習中、待重溫或已完成。'})
    for state,style0 in zip(states[1:],results):
        ws.conditional_format(3,0,n+2,0,{'type':'cell','criteria':'==','value':'"'+state+'"','format':style0})
    for i,row in enumerate(rows,3):
        assert len(row)==right,(name,row)
        height = 1
        for j,(item,typ) in enumerate(zip([states[0]]+row,typeset)):
            if exercise and j in (0,7,8,9):
                source, answer = f'$G{i+1}', row[6]
                text = item or ''
                if j == 0:
                    match = f'{source}="{answer}"'
                    if name == PATTERNS:
                        entered = source
                        for char in ' .?,!。？！，':
                            entered = f'SUBSTITUTE({entered},"{char}","")'
                        match = f'{entered}="{answer.replace(" ","")}"'
                    value = f'=IF({source}="","未開始",IF({match},"已完成","待重溫"))'
                else:
                    value = f'=IF({source}="","",{formula_text(text)})'
                ws.write_formula(i,j,value,fmt[i%2,typ],text if not j else '')
            elif isinstance(item,tuple):
                text,url = item
                assert ws.write_url(i,j,url,fmt[i%2,'L'],text)==0, url
            else:
                text = item or ''
                ws.write(i,j,text,fmt[i%2,typ])
            height = max(height,lines(text,widths[j]))
        ws.set_row(i,min(406,max(25,6+height*16)))
    tables.append((name,n,brief))
    return ws


volumes, chapters, words, goals, pages, tasks, sounds, essays, articles, press, topics, exam = ([] for _ in range(12))
gaps, readings, context, close = [], [], [], []
daily_rng = random.Random(171220)
rng = random.Random(161211)


def shuffle(a,b,c,generator=rng):
    order = [a,b,c]
    generator.shuffle(order)
    return '\n'.join(chr(65+i)+'    '+s for i,s in enumerate(order)), chr(65+order.index(a))


theme_rows, cross = [], {}
for n,(title,ids,skill,ko,zh,task,hint) in enumerate(data['themes'],1):
    no = str(n).zfill(2)
    exam_id = ('閱讀 ' if skill[0]=='r' else '聆聽 ')+skill[1:]
    theme_rows.append([no,title,' · '.join(ids),ko,zh,task,hint,exam_id,visit('問答 ›','themes',no)])
    for uid in ids:
        assert uid in units and uid not in cross
        cross[uid]=visit(no+' '+title,'themes',no)
assert set(cross)==set(units)

for t in tracks:
    k, group = t['id'],label(t)
    for b in t['books']:
        role = b['role']
        volumes.append([group,ROLES[role],b['title'],b['isbn'],b['count'],
                        visit('目錄 ›',k,role),visit('自測 ›','test'+k,role),link('查原書 ↗',b['url'])])
    for u in t['units']:
        uid,no = u['id'],number(u)
        row = [group,no,uid]
        extra = '、'.join([str(u.get('extra',''))] if u.get('extra') else
                          [ROLES[role]+'　'+title for role,title in u.get('alt',{}).items()])
        if t['s']=='G':
            week = sum(n<=u['no'] for n in t['summer'])
            extra = f"三週班第 {(u['no']+4)//5} 週 · 暑期第 {week} 週"
        chapters.append(row+[u['zh'],u['ko']+('\n'+extra if extra else ''),' · '.join(u['grammar']),u['prompt'],
                             train(uid,'words'),train(uid,'grammar'),train(uid,'reading','read' if t['s']=='Y' else ''),
                             train(uid,'write','write' if t['s']=='Y' else ''),cross[uid]])
        for i,cloze in enumerate(u['clozes']):
            form, ko, zh, b, c, why = cloze['row']
            ans = re.search(r'\[(.+?)\]', ko).group(1)
            choices, letter = shuffle(ans,b,c)
            full = ko.replace('['+ans+']',ans)
            tip = '\n'.join(filter(None,[form,cloze['label'],cloze.get('hint')]))
            route = 'drill' if t['s']=='C' and i else u['role']
            jump = visit('練習 ›',uid,route,'grammar/'+cloze['key'])
            gaps.append([group,no,ko.replace('['+ans+']','（      ）'),zh,choices,'',letter,full+'\n'+why,tip,jump])
        text, zh, question, ans, b, c, why = u['reading']
        choices,letter = shuffle(ans,b,c)
        jump = train(uid,'reading','read' if t['s']=='Y' else '')
        readings.append([group,no,text,question,choices,'',letter,why,zh,jump])
        for extra in u['close']:
            question = extra['questions'][0]
            choices,letter = shuffle(*extra['choices'],generator=daily_rng)
            jump = visit('精讀 ›',uid,'read' if t['s']=='Y' else u['role'],'reading/'+extra['id'])
            close.append([group,no,extra['passage'],question['promptKo'],choices,'',letter,question['explain'],extra['zh'],jump])
        for drill in u['contextual']:
            choices,letter = shuffle(drill['answer'],*drill['distractors'],generator=daily_rng)
            jump = visit('練習 ›',uid,u['role'],'grammar/'+drill['gid'])
            full = drill['sentence'].replace('___',drill['answer'])
            assert full in [text, *(r['passage'] for r in u['close'])]
            context.append([group,no,drill['sentence'].replace('___','（      ）'),drill['zh'],choices,'',
                            letter,full,drill['why'],jump])
        for seq,(ko,zh,pos,lvl,card) in enumerate(u['words'],1):
            words.append(row+[seq,ko,zh,pos,lvl,card,train(uid,'words')])
        if 'pages' in u:
            m,guide,work,act = u['pages']
            vocab,gg = guide or ('','')
            pages.append(row+[u['zh'],m,vocab,f'{gg}–{gg+1}' if gg else '',work,act,' · '.join(u['focus']),train(uid,'class')])
            name,a,prompt,b,other = u['activities']
            for j,(kind,q) in enumerate([(a,prompt),(b,other)]):
                tasks.append(row+[name,kind,q,u['models'][j*2],u['models'][j*2+1],train(uid,'class')])
        if 'example' in u:
            sounds.append(row+[u['sound'],*u['example'],train(uid,'sound')])
        if 'response' in u:
            ko,zh = u['response']
            more,hint = u.get('extended',['',''])
            span = '–'.join(map(str,u.get('lengths',[])))
            essays.append(row+[u['zh'],u['prompt'],span,ko+(' …' if more else ''),zh,train(uid,'write','write')])
        for i,(zh,question,hint) in enumerate(u.get('guides',[])):
            articles.append(row+[i+1,u['sub'][i],zh,question,hint,train(uid,'guide')])
for stage,items in data['goals'].items():
    title = SERIES[stage[0]]+' '+stage[1:]+(' 級' if stage[0] in 'YC' else '')
    for i,(goal,key,part) in enumerate(items,1):
        goals.append([title,i,goal,key,units[key]['zh'],train(key,part),''])
for p in records:
    key, name, mode = p['id'],p['zh'],p.get('mode','unit')
    scope = ('書架分冊' if p['match'] else '題型配對' if p.get('exam') else
             {'guide':'補充練習','initial':'索引練習','phonics':'章節發音','grade':'分冊配對'}.get(mode,'目錄主題'))
    ref = '、'.join(p['match']) or str(len(p['guides']))+' 項'
    press.append([CATS[p['cat']],name,p['title'],p['year'],'\n'.join(p['nums']),scope,ref,
                  visit('開啟 ›',key),link('出版社 ↗',p['url'])])
    for i,(title,target,prompt) in enumerate(p.get('study',[]),1):
        if 'chapters' in p:
            chapter = sum(i>=first for first,_,_ in p['chapters'])
            title = f"第 {chapter} 章 · {p['chapters'][chapter-1][1]}　{title}"
        if mode=='grade':
            title += '　ISBN ' + p['nums'][i]
        topics.append([name,scope,i+p.get('start',1)-1,title,prompt,target,units[target]['zh'],visit('任務 ›',key,str(i)),train(target,p['part'])])
    for i,(a,b,title,tip) in enumerate(p.get('exam',{}).get('blocks',[]),1):
        exam.append(['閱讀' if p['exam']['kind']=='reading' else '聆聽',i,f'{a}–{b}',title,tip,visit('練習 ›',key,str(i)),''])


prefix = ['系列及冊次','課次','課號']
first = [17,9,13]
table(SHELF,'用手上版本的韓文書名及書號核對分冊。世宗 8 本主教材外另有 24 本選用配套。共用同課練習的書仍可分別標記已讀。',
      '書號、每冊課數、書架、自測及原書連結',
      ['系列及冊次','分冊用途','韓文書名','ISBN-13','單元數','書架','本冊自測','出版資料'],
      [17,21,44,20,10,11,14,14],'VCKINLLL',volumes)
table(CHAPTERS,'按課號或主題篩選。世宗依教材列出語法，延世各課由 한틈 選配用法。課次「入門」表示字母練習。延世短期另列三週班及暑期特別班課次。',
      '514 個編號單元及 3 個字母入門單元',
      prefix+['主題','韓文課題及附項','語法或拼讀','口語或寫作任務','詞彙','語法','讀聽','表達','跨書話題'],
      first+[22,31,28,43,11,11,11,11,23],'VCCTKKTL'+'LLLL',chapters,freeze=4)
table(WORDS,'同一詞卡可用於不同課次。以下 6,962 次配對共用 2,805 張詞卡。等級取自國立國語院分級附表，空白表示補充詞句。請保留學習地圖所列的來源及授權。',
      '每課韓文詞句、課內意思和共用詞卡編號',
      prefix+['次序','韓文詞句','本課意思','詞性','分級','詞卡編號','詞卡練習'],
      first+[9,27,32,16,9,16,14],'VCCNKTCNCL',words,freeze=4)
for title,desc,brief,hs,items in [
    (GAPS,'另可在應用程式跳到本題，# 為分級表編號，G 為原有手冊編號。','673 題選詞填空及句型辨析，可直接作答',
     ['填空題','中文提示','答案及解說','用法及手冊對照'],gaps),
    (READ,'在應用程式可重聽及查詞。','517 篇短文、選擇題及譯文，可直接作答',
     ['短文','問題','原文依據','中文翻譯'],readings),
    (CONTEXT,'可按冊次和課號篩選，與應用程式的本課加練對照。','796 道同課加練，按語境選出正確用法',
     ['填空題','語境提示','完整句子','用法及解說'],context),
    (CLOSE,'選用當課示範句或配套詞卡例句。回到課文可重聽韓語。','589 道同課精讀題，附解說及中譯',
     ['原文','問題','原文依據','中文提示或翻譯'],close)]:
    table(title,'G 欄選 A、B 或 C，進度、正解及解析會自動顯示。清空 G 欄可重做。'+desc,
          brief,['系列及冊次','課次',*hs[:2],'選項','作答','正解',*hs[2:],'回到課文'],
          [17,8,52 if title in (READ,CLOSE,CONTEXT) else 36,25,32,10,8,36,34,12],'VCKTKVCTTL',items,AMBER,3)

prompts = []
for level,items in data['patterns'].items():
    grade = dict(B='初級',M='中級',A='高級')[level]
    for i,(initial,form,tip,korean,chinese) in enumerate(items,1):
        left, rest = korean.split('[')
        word, right = rest.split(']')
        code = ('M' if level=='M' else '')+f'{i:03d}'
        prompts.append([grade+' '+initial,code,form,left+'______'+right,chinese,'',
                        word,left+word+right,tip,visit('聽讀 ›','patterns',level,str(i))])
table(PATTERNS,'在 G 欄輸入整段韓文，核對時忽略一般空格及常用標點。其他寫法可聽例句再自行比較。初、高級按公開編號，M 為自編中級題。各版本共用。',
      '309 題韓文默寫，可練習後再聽例句',
      ['級別及索引','編號','句型','補完整句','中文提示','我的答案','參考答案','例句','用法提示','示範音'],
      [14,9,20,36,30,20,20,39,23,13],'VIKKTKKKTL',prompts,AMBER,3)

table(GOALS,'學完一冊或一級後，合上提示，在另一個情境完成同一任務。能獨立做到才勾選「已完成」。',
      '世宗和四套延世系列的學習目標與自評',
      ['階段','項次','我能否獨立做到','練習課號','配對主題','應用練習','下次重溫重點'],
      [18,9,48,14,22,14,28],'VNTCTL'+'T',goals)
table(PAGES,'世宗韓國語 2022 年版各課的印刷起頁。詞彙與語法同冊，語法兩個重點各佔一頁。電子閱讀器頁碼或有偏移。空白表示沒有獨立的對應課次。',
      '主教材、詞彙語法、練習冊與活動冊起頁',
      prefix+['主題','主教材','詞彙篇','語法篇','練習冊','補充活動','學習重點','課堂任務'],
      first+[24,11,11,11,11,14,35,14],'VCCTVNNNNKL',pages,TEAL,4)
table(CLASS,'每課兩項課堂任務。先完成任務，再對照參考表達或答案要點。按「課堂」可開啟同課示範、文字筆記及練習。',
      '逐課兩項實用任務、韓文參考和中文解說',
      prefix+['溝通目標','技能','任務','參考表達或答案要點','中文提示','練習'],
      first+[21,10,40,45,36,12],'VCCTCTKTL',tasks,TEAL,4)
table(SOUND,'按教材所列主題配對示範詞句。先看韓文猜讀，再聽合成示範音並錄音比較。遇到音變可放慢速度重聽。',
      '世宗發音主題、示例與錄音比較入口',
      prefix+['發音重點','韓文示例','發音提示','練習方法','示範及跟讀'],
      first+[24,21,20,55,15],'VCCTKKTL',sounds,TEAL,4)
table(SAY,'按新延世主題編寫。帶省略號的示例只節錄開頭，按「表達」可讀全文。字數為本練習建議，計標點和空格，不計換行。',
      '新延世每課口語與寫作，含進階長文',
      prefix+['主題','任務','建議字數','示例或開頭','中文提示','全文及練習'],
      first+[18,40,15,44,39,15],'VCCTTCKTL',essays,BLUE,4)
table(GUIDE,'配合《延世韓國語閱讀》第 3、4 冊。閱讀原書各篇時，找出回答問題的句子，再用自己的話寫筆記。',
      '延世閱讀第 3、4 冊的逐篇導讀',
      prefix+['篇次','原書篇目','主題','導讀問題','閱讀提示','導讀及筆記'],
      first+[9,33,26,41,39,14],'VCCNKTKTL',articles,BLUE,4)
table(THEMES,'每個課號對應一個話題。從「各課練習」查課號，另選一套對照，口答後按提示自查。題號指自編 TOPIK II 紙筆卷的題組首題。各課程等級獨立。',
      '按 52 個話題串連全部 517 課和試題',
      ['編號','話題','相關課號','韓文提問','中文提示','練習任務','自查重點','自編題組','聽讀錄音'],
      [8,20,34,36,28,31,33,13,12],'ICTKTTTCL',theme_rows,PINE,3)
table(PRESS,'依延世大學出版社韓國語分類整理。包含書架已有分冊、合訂本、多語版本及舊版，各條可含多個書號。書目和分冊數量有重疊。',
      '書名、版本、語種、書號及對應分冊',
      ['類別','檢索名稱','韓文書名','年份','書號及套書號','使用方式','書架對照或項數','教材','出版資料'],
      [17,36,44,11,21,16,26,12,14],'VTKNICCLL',press,BLUE)
table(STUDY,'從出版社總目進入的專題。語言版本和同系列技能冊可共用任務。補充練習及索引練習的序號只代表本表順序，其餘按公開主題編排。',
      '1,074 次專題配對，合共 773 項不同任務',
      ['檢索名稱','類型','項次','主題','練習任務','配對課號','配對主題','專題筆記','課內練習'],
      [32,16,8,24,48,13,24,14,14],'TCNTTCTLL',topics,BLUE)
table(EXAM,'按延世 TOPIK II 兩冊的相近技能配對到 한틈 自編紙筆模擬卷。題號指應用程式內的試卷。各組題目可分開練習，寫作第 51–54 題另在寫作頁。',
      'TOPIK II 紙筆閱讀 50 題與聆聽 50 題',
      ['科目','項次','題號','練習方向','解題方法','題組練習','我的錯因及對策'],
      [13,9,12,30,54,14,36],'VNCTTLT',exam,BLUE)

ws = overview
sheet_setup(ws,PINE,0)
for j,w in enumerate([19,12,12,11,12,21,20,25]):
    ws.set_column(j,j,w)
ws.fit_to_pages(1,1)
ws.set_portrait()
ws.freeze_panes(3,0)


def strip(i, text, appearance, height):
    ws.set_row(i,height)
    ws.merge_range(i,0,i,7,text,appearance)


def block(i,a,b,content,appearance):
    if a<b:
        ws.merge_range(i,a,i,b,'',appearance)
    if isinstance(content,tuple):
        text,url=content
        assert ws.write_url(i,a,url,appearance,text)==0
    else:
        ws.write(i,a,content,appearance)


strip(0,'한틈    /    世宗與延世韓語    ·    教材學習地圖',hero,39)
strip(1,'先選分冊，再用課號找練習。點按連結可開啟分頁或網上教材。填空、閱讀和默寫會按作答更新進度。其餘可自選，跟應用程式紀錄分開。',note,34)
block(2,0,1,'學習清單',head)
ws.write_row(2,2,['總項數','已完成','完成率'],head)
block(2,5,7,'這頁可以查甚麼',head)
ws.set_row(2,26)
for i,(name,n,brief) in enumerate(tables,3):
    even = i%2
    ws.set_row(i,27)
    block(i,0,1,link(name+'   ›',f"internal:'{name}'!A1"),fmt[even,'L'])
    ws.write(i,2,n,fmt[even,'C'])
    ws.write_formula(i,3,f"""=COUNTIF('{name}'!$A$4:$A${n+3},"已完成")""",fmt[even,'V'],0)
    ws.write_formula(i,4,f'=D{i+1}/C{i+1}',fmt[even,'P'],0)
    block(i,5,7,brief,fmt[even,'T'])
end = len(tables)+3
strip(end,'01     選書與課程     /     點選左欄開啟原站',sub,27)
refs = [
    (visit('跟書學   ↗'),'114 冊按 46 組課次編排。並行分冊共用主題和練習。181 條出版社書目包括重疊版本，請勿相加。'),
    (link('香港韓國文化院   ↗','https://hk.korean-culture.org/hk/1073/board/745/read/147051'),
     '2026 年秋季常規班 1A 至 4B 共 8 本指定主教材，94 課加一次字母入門。請依校方規定使用正版教材。'),
    (link('世宗學堂   ↗','https://nuri.iksi.or.kr/front/cms/contents/layout2/learningsejong2022/contentsList.do'),
     '세종한국어 2022 年版。另列詞彙表達與語法、練習冊、補充活動共 24 冊，按需要選用。'),
    (link('延世正規課程   ↗','https://www.yskli.com/course.php?mid=K01_01#c_7'),
     '新延世 1 至 6 級，每級上下兩冊，各含三種技能書，共 36 冊。另有延世經典版與活用練習 24 冊、閱讀 6 冊。'),
    (link('延世短期課程   ↗','https://www.yskli.com/course.php?mid=K01_05'),
     '全球韓國語及三週完成兩版各 8 冊。短期課程書號、正規班級別和 TOPIK 成績各有不同。'),
    (link('延世大學出版社   ↗','https://press.yonsei.ac.kr/refer/refer.asp'),
     '原書課文、試題和音檔請配合正版教材使用。錄音申請及勘誤可查出版社公告。中文檢索名稱及課內提示沿用程式的簡體中文。')]
for i,(title,txt) in enumerate(refs,end+1):
    ws.set_row(i,39)
    block(i,0,1,title,fmt[i%2,'L'])
    block(i,2,7,txt,fmt[i%2,'T'])
strip(end+7,'02     備考與資料來源     /     2026 年 12 月',sub,27)
refs = [
    (link('TOPIK 官方說明   ↗','https://www.niied.go.kr/web/niied/contents/niied_topik'),
     'TOPIK II 六級紙筆試須達 230 分，網考須達 431 分。請用完整限時試卷及獨立批改評估，完成教材清單不保證取得等級。'),
    (link('分級學習清單   ↗',SITE+'hanteum-syllabus.xlsx'),
     '國立國語院 2017 年課程研究（2020 年修訂附表），按 KOGL 第 1 類署名。分級詞項和語法可在另一份清單查閱。'),
    (link('CC BY-SA 2.0 KR   ↗','https://creativecommons.org/licenses/by-sa/2.0/kr/'),
     '韓國國立國語院《한국어기초사전》詞目、釋義及例句經整理及翻譯。詞典文本和改編內容請保留署名及相同授權。'),
    (link('來源、範圍及修訂   ↗','https://github.com/heymian-dotcom/hanteum/blob/main/SOURCES.md'),
     '書名、書號及課次來自世宗學堂財團、延世大學韓國語學堂及出版社等公開資料。配套任務及示例由 한틈 編寫。')]
for i,(title,txt) in enumerate(refs,end+8):
    ws.set_row(i,39)
    block(i,0,1,title,fmt[i%2,'L'])
    block(i,2,7,txt,fmt[i%2,'T'])
assert len(tables)==len(COUNTS)
ws.activate()
book.close()
print(OUT.name, OUT.stat().st_size,'bytes',len(tables)+1,'sheets')
