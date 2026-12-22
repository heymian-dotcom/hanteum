"""Regenerate the public, empty personal checklist. Requires Node 20+ and XlsxWriter 3.
Run python scripts/export-syllabus.py from the checkout. No user data are read.
"""
import datetime
import json
import math
import subprocess
import unicodedata
from collections import Counter
from pathlib import Path

from xlsxwriter import Workbook

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'hanteum-syllabus.xlsx'
NAV = '總覽'
CORE, EXTRA, GRAM, TEXT = '分級詞彙', '拓展與補充', '分級語法', '教材語法'
SKILLS, TOPICS, FUN, SOUNDS, CULTURE, CONTEXT = '能力目標', '主題表達', '交際功能', '發音聽辨', '文化任務', '語境閱讀'
CASES = '語境辨義'
NUM = {CORE: 10635, EXTRA: 7554, GRAM: 336, TEXT: 98, SKILLS: 120, TOPICS: 71, FUN: 52,
       SOUNDS: 41, CULTURE: 111, CONTEXT: 244, CASES: 1166}
KEYS = {'a': '常用補充', 'p': '固定詞組', 'i': '慣用語', 's': '諺語', 'r': '精讀詞句',
        'u': '課文補充', 'x': '例句拓展', 'b': '跟書學詞句'}
STATES = ['未學', '練習中', '待重溫', '已掌握']
PINE, TEAL, LIME, INK, MUTED = '#103C34', '#176954', '#B6E8CB', '#173F3C', '#536D68'
APP = 'https://heymian-dotcom.github.io/hanteum/'
NIKL = 'https://www.korean.go.kr/front/'


def read_array(filename, symbol):
    source = (ROOT / (filename + '.js')).read_text('utf-8')
    return json.JSONDecoder().raw_decode(source.split('window.' + symbol + ' = ', 1)[1])[0]


# Evaluate the static, original teaching bank with the same dependencies as the app.
snapshot = r"""
const fs=require('node:fs'),vm=require('node:vm');
const c=vm.createContext({TextEncoder}); c.window=c;
const read=f=>fs.readFileSync(f,'utf8');
for(const name of ['voice','advanced','reading-plus','course-lexicon','course-examples','course-inflect','course-grammar','book-words','curriculum']){
  vm.runInContext(read(name+'.js'),c);
}
const s=read('index.html');
const [w,g,q]=vm.runInContext(s.slice(s.indexOf('const BASE ='),s.indexOf('const IRREGULAR_GUIDES ='))
  +';[BUILTIN_VOCAB,GRAMMAR_BANK,GRAMMAR_CLOZE]',c);
if(w.length===1000)c.Curriculum.mount(w,g,q);
console.log(JSON.stringify([w.filter(x=>x.legacy&&!x.entry),g.filter(x=>!x.source),Object.fromEntries(w.map(x=>[x.id,x.ko])),
  Object.fromEntries(w.map(x=>{
    const f=c.Curriculum.inflection(x),k=f&&vm.runInContext('conjugate',c)(f.ko,f.pos,f.rule);
    return [x.entry?.[0]||x.id,[x.entry?.[24]||x.exZh||'',c.Curriculum.definition(x),k?[k.present,k.past,k.modPresent].join(' · '):'']];
  }))]));
"""
legacy, old_g, labels, study = json.loads(subprocess.check_output(['node', '-e', snapshot], cwd=ROOT))
words = read_array('course-lexicon', 'NIKL_ROWS') + read_array('book-words', 'BOOK_WORDS')
units = read_array('course-grammar', 'NIKL_GRAMMAR')
tasks = read_array('course-skills', 'NIKL_SKILLS')
texts = read_array('course-texts', 'COURSE_TEXTS')
topics = read_array('course-topics', 'COURSE_TOPICS')
functions = read_array('course-skills', 'NIKL_FUNCTIONS')
sounds = read_array('course-skills', 'NIKL_SOUNDS')
culture = read_array('course-culture', 'COURSE_CULTURE')
assert len(legacy) == 117 and len(labels) == 18189 and len(set(labels.values())) == 17603
assert [r[0] for r in words if r[1]] == ['n' + str(x) for x in range(1, 10636)]
wc = Counter(r[1] for r in words)
gc = Counter(r[0] for r in units)

book = Workbook(OUT, {'strings_to_formulas': False, 'strings_to_urls': False})
book.set_properties({'title': '한틈  /  1–6 級韓語學習清單', 'author': '한틈',
                     'comments': '參考來源及授權見總覽。', 'created': datetime.datetime(2026, 12, 20)})


def style(**kwargs):
    return book.add_format({'font_name': 'Microsoft JhengHei', 'font_size': 10, 'font_color': INK,
                            'valign': 'vcenter', **kwargs})


title = style(font_color='white', font_size=17, bold=True, bg_color=PINE, indent=1)
back = style(font_color=LIME, bold=True, bg_color=PINE, align='center', underline=True)
head = style(font_color='white', bold=True, bg_color=TEAL, align='center', text_wrap=True)
note = style(bg_color='#E5F2EB', font_color=PINE, text_wrap=True, indent=1)
expl = style(font_color=MUTED, text_wrap=True, indent=1)
minor = style(font_color=TEAL, bg_color='#E5F2EB', bold=True, text_wrap=True, indent=1)
link = style(font_color=TEAL, bold=True, underline=True, text_wrap=True, indent=1)
done = style(font_color=PINE, bg_color=LIME, bold=True)
retry = style(font_color='#874219', bg_color='#FDE6CC', bold=True)
cells = {}
for j, bg in enumerate(['#FFFFFF', '#F0F6F4']):
    for kind, props in {
            't': {}, 'c': {'align': 'center'}, 'k': {'font_name': 'Malgun Gothic', 'font_size': 11},
            'b': {'bold': True, 'font_name': 'Malgun Gothic', 'font_size': 11, 'font_color': TEAL},
            's': {'align': 'center', 'bg_color': ['#FDF9ED', '#F9F4E4'][j]},
            'n': {'align': 'center', 'num_format': '#,##0'},
            'v': {'align': 'center', 'num_format': '#,##0', 'bold': True, 'font_color': TEAL}
    }.items():
        cells[j, kind] = style(**{'bg_color': bg, 'text_wrap': True, **props})
tabs = {name: book.add_worksheet(name) for name in [NAV, *NUM]}


def page(ws, color):
    ws.hide_gridlines(2)
    ws.set_tab_color(color)
    ws.set_landscape()
    ws.set_paper(9)
    ws.set_margins(left=.28, right=.28, top=.5, bottom=.54)
    ws.set_footer('&L한틈   /   &A&R&P   /   &N')
    ws.set_zoom(90)


def line_count(text, width):
    # CJK characters occupy roughly two half-width cells. Allow for wrapping long examples.
    return sum(max(1, math.ceil(sum(2 if unicodedata.east_asian_width(c) in ('W', 'F') else 1
                                    for c in part) / (width * .83))) for part in str(text).split('\n'))


def table(name, description, fields, rows, color=TEAL, fixed=3):
    assert len(rows) == NUM[name], (name, len(rows))
    ws = tabs[name]
    page(ws, color)
    rowsize, end = len(rows), len(fields)
    ws.freeze_panes(3, fixed)
    ws.repeat_rows(0, 2)
    ws.repeat_columns(0, fixed - 1)
    ws.set_row(0, 36)
    ws.set_row(1, 32)
    ws.set_row(2, 30)
    ws.merge_range('A1:B1', '', back)
    ws.write_url('A1', 'internal:總覽!A1', back, '‹  返回總覽')
    span = next(i for i in range(3, end+1) if sum(f[1] for f in fields[:i]) >= 86 or i == end)
    ws.merge_range(0, 2, 0, span, f'{name}    /    {rowsize:,} 項', title)
    ws.merge_range(1, 0, 1, span, description, note)
    ws.set_column(0, 0, 15)
    ws.write(2, 0, '自評', head)
    for idx, (field, width, kind) in enumerate(fields, 1):
        ws.set_column(idx, idx, width)
        ws.write(2, idx, field, head)
    ws.autofilter(2, 0, rowsize + 2, end)
    ws.data_validation(3, 0, rowsize + 2, 0, {'validate': 'list', 'source': STATES,
                       'input_title': '自評', 'input_message': '選擇目前狀態，空白表示未評。'})
    for name_, fmt in [('已掌握', done), ('待重溫', retry)]:
        ws.conditional_format(3, 0, rowsize + 2, 0, {'type': 'cell', 'criteria': '==',
                              'value': '"' + name_ + '"', 'format': fmt})
    for i, vals in enumerate(rows, 3):
        assert len(vals) == end, (name, i, vals)
        ws.write_blank(i, 0, None, cells[i % 2, 's'])
        lines = 1
        for k, (value, (_, width, fmt)) in enumerate(zip(vals, fields), 1):
            lines = max(lines, line_count(value or '', width))
            ws.write(i, k, value, cells[i % 2, fmt])
        ws.set_row(i, min(401, 19*lines+11))
    ws.fit_to_pages(1 if sum(col[1] for col in fields) < 200 else 2, 0)
    ws.print_area(0, 0, rowsize+2, end)


def vrow(raw):
    r = raw + [''] * (25-len(raw))
    zh, definition, forms = study[r[0]]
    return [r[1] or KEYS[r[0][0]], r[2], r[7], definition, r[4], r[8], forms, r[3] or r[2], r[5],
            ' · '.join(r[16] or []), r[13], zh, r[0], r[6] or '']


def original(w):
    pos = {'noun': '명사', 'verb': '동사', 'adj': '형용사', 'adv': '부사'}
    zh, definition, forms = study[w['id']]
    return ['原版補充', w['ko'], w['zh'], definition, pos.get(w['pos'], w['pos']), w['pron'].strip('[]'),
            forms, w['ko'], '', ' · '.join(w.get('collocations', [])), w['exKo'], zh, w['id'], '']


vfields = [('韓文', 32, 'b'), ('中文釋義', 34, 't'), ('韓文釋義', 48, 'k'), ('詞類', 17, 'c'), ('標音', 30, 'k'),
           ('現在 · 過去 · 定語', 40, 'k'), ('原詞目', 33, 'k'), ('辨義提示', 39, 'k'), ('常見搭配', 55, 'k'),
           ('韓文例句或用例', 81, 'k'), ('例句中譯', 60, 't'), ('編號', 14, 'c'), ('詞典編號', 16, 'c')]
table(CORE, '國立國語院修訂附表。原詞目後的數字用於區分同形詞。級別是教學分級，詞項編號 n 對應原表行號。',
      [('級別', 12, 'c'), *vfields], [vrow(r) for r in words if r[1]])
table(EXTRA, '按來源篩選。包含 6,853 項原有拓展、584 張跟書學詞卡及 117 張原版補充卡。空白表示未收錄該欄資料。',
      [('來源', 17, 'c'), *vfields], [vrow(r) for r in words if not r[1]] + [original(w) for w in legacy])

examples = [('例句一', 48, 'k'), ('中譯一', 33, 't'), ('例句二', 48, 'k'), ('中譯二', 33, 't')]
table(GRAM, '國立國語院分級語法原序。[ ] 標示每句的練習位置。每項有兩道填空，可在應用程式作答。',
      [('級別', 12, 'c'), ('代表形', 26, 'b'), ('用法', 33, 't'), ('類別', 20, 'c'),
       ('相關形式', 34, 'k'), ('原表註記', 25, 'k'), ('接續及辨析', 63, 't'), *examples, ('原表編號', 14, 'c')],
      [[grade, form, title_, typ, variants, label, usage, *ex1[:2], *ex2[:2], i]
       for i, (grade, typ, form, variants, label, title_, usage, ex1, ex2) in enumerate(units, 1)])
table(TEXT, '原版教材另設 98 個單元。部分與分級語法重疊，請按用法和語境比較。',
      [('原有階段', 20, 'c'), ('語法', 42, 'b'), ('用法', 45, 't'), ('接續', 56, 't'),
       ('比較及提示', 60, 't'), *examples, ('編號', 12, 'c')],
      [[g['level'], g['pattern'], g['zh'], g['attach'], g.get('compare', ''),
        *[ex.get(k, '') for ex in (g['examples'] + [{}, {}])[:2] for k in ('ko', 'zh')], g['id']]
       for g in old_g])
indigo = '#426388'
model = [('參考韓文', 56, 'k'), ('中文參考', 45, 't')]
table(SKILLS, '文化體育觀光部 2020-54 號表 3–6。每個技能每級有五項能力目標，共用一道自評任務。',
      [('級別', 12, 'c'), ('技能', 13, 'c'), ('能力目標原文', 64, 'k'), ('學習提示', 42, 't'),
       ('自評任務', 50, 't'), *model],
      [[i % 6 + 1, ['聆聽', '口語', '閱讀', '寫作'][i // 6], ko, zh, prompt, answer, hint]
       for i, (criteria, prompt, answer, hint) in enumerate(tasks) for ko, zh in criteria], indigo)
table(TOPICS, '主題範圍參考研究表 13。請先用右方六個詞語練習，再自行組織答案。',
      [('級別', 12, 'c'), ('主題', 27, 'b'), ('中文', 19, 't'), ('範圍', 43, 't'),
       ('練習', 45, 't'), ('主題詞彙', 48, 'k'), *model],
      [[n, ko, zh, span, exercise, ' · '.join(labels[w] for w in ids), ex, trans]
       for n, zh, ko, span, exercise, ex, trans, ids in topics], indigo)
table(FUN, '研究表 25 的交際功能。起始級別表示開始練習的階段。嘗試將同一種表達套用到新情景。',
      [('起始級別', 16, 'c'), ('功能', 26, 'b'), ('中文', 25, 't'), ('練習', 54, 't'), *model],
      [[n, ko, zh, task, ex, trans] for n, zh, ko, ex, trans, task in functions], indigo)
table(SOUNDS, '參考研究表 54、56。用應用程式播放、錄音、重聽，逐項比較示範和自己的讀法。',
      [('類別', 19, 'c'), ('練習', 24, 't'), ('示範素材', 42, 'k'), ('聽辨重點', 42, 'k'),
       ('提示', 66, 't')], sounds, '#98612A')
table(CULTURE, '研究表 90、91。包含 34 項生活與文化體驗及 77 項比較任務。先作答再看參考表達。',
      [('起始階段', 16, 'c'), ('韓文主題', 46, 'b'), ('練習', 52, 't'), *model, ('原表編號', 15, 'c')],
      [[['', '初級', '中級', '高級'][band], subject, task, ko, zh, ident]
       for ident, _, band, subject, task, ko, zh in culture], '#98612A')
table(CONTEXT, '研究表 81、89。144 項體裁與場景及 100 項文化知識各有一篇新編練習。完整文章及題目見應用程式。',
      [('級別', 12, 'c'), ('課題', 32, 't'), ('類型', 15, 'c'), ('韓文標目', 49, 'k'),
       ('精讀詞句', 62, 't'), ('思考題', 55, 'k'), ('編號', 12, 'c')],
      [[r[1], r[3], '文化' if r[0][0] == 'k' else '體裁與場景', r[-1],
        '　'.join(w[0]+' · '+w[1] for w in r[6]), r[7], r[0]] for r in texts], '#98612A')


# The two earliest rows unlock together. Later meanings join at their own grade.
contrast = []
for family in read_array('course-contrasts', 'COURSE_CONTRASTS'):
    minimum = words[family[1][0]-1][1]
    for number, answer, ko, zh, *spoken in family:
        if spoken:
            ko += '  讀作 ' + spoken[0]
        row = words[number-1]
        grade = max(row[1], minimum)
        others = ' ／ '.join(a[1] for a in family if a[0] != number and words[a[0]-1][1] <= grade)
        contrast.append([grade, row[2], ko, '同形詞', answer, zh, others, row[0], row[1]])
for r in words:
    if len(r) > 25 and r[25] and r[25][0]:
        other, sample, translation = r[25]
        contrast.append([r[1], r[2], r[13], '比較用法', r[7], r[24], other, r[0], r[1]])
        contrast.append([r[1], r[2], sample, '比較用法', other, translation, r[7], r[0], r[1]])
assert len(set(x[2] for x in contrast)) == len(contrast)
table(CASES, '先看例句選詞義，再向右核對。練習級別取決於何時學到可比較的意思。詞卡編號與原分級詞彙相同。',
      [('練習級別', 15, 'c'), ('詞目', 19, 'b'), ('韓文例句', 62, 'k'), ('題型', 16, 'c'),
       ('本句詞義', 33, 't'), ('例句翻譯', 48, 't'), ('可對照的其他意思', 46, 't'),
       ('詞卡編號', 16, 'c'), ('原表級別', 16, 'c')],
      sorted(contrast, key=lambda item: (item[0], item[1])), '#98612A')

ws = tabs[NAV]
page(ws, PINE)
ws.fit_to_pages(1, 1)
ws.freeze_panes(2, 0)
ws.set_paper(8)
ws.set_portrait()
for i, width in enumerate([16, 16, 16, 17, 17, 16, 16]):
    ws.set_column(i, i, width)


def banner(row, message, fmt=note, height=28):
    ws.set_row(row, height)
    ws.merge_range(row, 0, row, 6, message, fmt)


banner(0, '한틈    /    1–6 級韓語學習清單                                      TOPIK  II', title, 44)
banner(1, '點選下方分頁名稱查閱清單。可按級別篩選，在「自評」欄標記進度。此檔案與應用程式分開儲存。')
banner(2, '01     分級範圍與個人進度     /     國立國語院修訂附表', minor)
ws.set_row(3, 26)
ws.write_row(3, 0, ['教學級別', '本級詞項', '累計詞項', '本級語法', '累計語法', '已掌握詞項', '已掌握語法'], head)


def counted(sheet, grade_row=None):
    end = str(NUM[sheet]+3)
    r = f"'{sheet}'!$A$4:$A$"+end
    if grade_row:
        return f'=COUNTIFS(\'{sheet}\'!$B$4:$B$'+end+f',A{grade_row},{r},"已掌握")'
    return f'=COUNTIF({r},"已掌握")'


for n in range(1, 7):
    j = n + 3
    ws.set_row(j, 25)
    for col, value in enumerate([n, wc[n], sum(wc[x] for x in range(1,n+1)), gc[n],
                                  sum(gc[x] for x in range(1,n+1))]):
        ws.write(j, col, value, cells[n % 2, 'v' if col in [0,2,4] else 'n'])
    for col, t in [(5, CORE), (6, GRAM)]:
        ws.write_formula(j, col, counted(t, j+1), cells[n % 2, 'n'], 0)
banner(10, '詞項按原表編號計算，包含同形異義、不同詞性及詞綴。分級表有 10,074 種寫法，全套詞卡有 17,603 種寫法。', expl, 31)
banner(11, '02     學習清單     /     點選名稱開啟分頁', minor)
ws.set_row(12, 26)
ws.merge_range('A13:B13', '學習清單', head)
ws.write_row('C13', ['總項數', '已掌握'], head)
ws.merge_range('E13:G13', '涵蓋範圍', head)
notes = ['分級詞彙原序，含變形、例句及中譯', '7,437 項拓展及 117 張原教材卡',
         '保留原表次序，每項配兩個例句', '保留舊版課程單元，與分級表有交叉',
         '聽、說、讀、寫各 30 個學習目標', '每組含六個可用詞語與參考答案',
         '說明、建議、表態、情緒及禮儀', '從音節、音變到語調與口語聽辨',
         '生活體驗與跨文化比較', '新編語境練習目錄，不包含原版閱讀',
         '同形詞與多義詞，連同原句、譯文及對照詞義']
for i, ((name, count), message) in enumerate(zip(NUM.items(), notes), 13):
    ws.set_row(i, 25)
    ws.merge_range(i, 0, i, 1, '', link)
    ws.write_url(i, 0, f"internal:'{name}'!A1", link, name+'   ›')
    ws.write(i, 2, count, cells[i % 2, 'n'])
    ws.write_formula(i, 3, counted(name), cells[i % 2, 'v'], 0)
    ws.merge_range(i, 4, i, 6, message, cells[i % 2, 't'])
banner(24, '03     考試與來源     /     點選左欄查看原文', minor)
refs = [
    ('NIIED    /    TOPIK II', 'https://www.niied.go.kr/web/niied/contents/niied_topik',
     '六級分數為紙筆試 230–300 分、網考 431–600 分。聆聽、寫作及閱讀計入總分。口語另考。'),
    ('國立國語院    /    2017', NIKL+'reportData/reportDataView.do?mn_id=207&report_seq=932',
     '김중섭 외 13명《국제 통용 한국어 표준 교육과정 적용 연구(4단계)》及 2020 年 11 月修訂附表。'),
    ('文化體育觀光部    /    2020', NIKL+'etcData/etcDataView.do?mn_id=208&etc_seq=657',
     '제2020-54호《한국어 표준 교육과정》表 3–6。韓文為能力目標原文，中文提示及練習由 한틈 編寫。'),
    ('國立國語院    /    2003', NIKL+'etcData/etcDataView.do?mn_id=208&etc_seq=71',
     '《한국어 학습용 어휘 목록》用於補充及安排常用寫法的次序，並非考試詞頻。'),
    ('KOGL    /    第 1 類', 'https://www.kogl.or.kr/info/licenseType1.do',
     '以上課程及詞表公共資料按第 1 類授權署名使用。有關詞彙、語法及分類經整理、節錄及加註。'),
    ('國立國語院    /    基礎詞典', 'https://krdict.korean.go.kr/kor/kboardPolicy/copyRightTermsInfo',
     '《한국어기초사전》2026-12-19 詞典文本。摘錄及整理詞目、標音、搭配、釋義及用例。部分釋義經補寫。'),
    ('CC BY-SA 2.0 KR', 'https://creativecommons.org/licenses/by-sa/2.0/kr/',
     '詞典文本及其改編內容依此授權共享。轉載時請保留署名、來源與相同授權。'),
    ('詳細資料及修訂', 'https://github.com/heymian-dotcom/hanteum/blob/main/SOURCES.md',
     '中文解說與應用程式相同，主要使用簡體中文。詞典編號指原站詞條，部分慣用語和諺語共用宿主詞編號。'),
    ('跟書學    /    分冊與課次表', APP+'hanteum-books.xlsx',
     '世宗及延世共 114 冊，517 個單元。另附延世出版社總目，點選課次可開啟同主題練習。'),
    ('開啟 한틈 韓語', APP+'#course',
     '分級清單供學習規劃，並非考試指定範圍。請用未做過的限時試卷及獨立寫作批改評估備考進度。')]
for i, (name, url, message) in enumerate(refs, 25):
    ws.set_row(i, 39)
    ws.merge_range(i, 0, i, 1, '', link)
    ws.write_url(i, 0, url, link, name)
    ws.merge_range(i, 2, i, 6, message, cells[i % 2, 't'])
ws.activate()
book.close()
print(OUT, OUT.stat().st_size, 'bytes', len(tabs), 'sheets')
