"""Rebuild optional word lookup for the authored book readings.
Uses the local app, Node 20+, Python 3.11+ and kiwipiepy 0.26.0. No requests.
"""
import json
import re
import subprocess
from pathlib import Path

from kiwipiepy import Kiwi, Match

root = Path(__file__).resolve().parents[1]
snapshot = """
const fs=require('node:fs'),vm=require('node:vm');
const c=vm.createContext({TextEncoder});c.window=c;
for(const name of ['voice','advanced','reading-plus','course-lexicon','course-grammar','book-words','book-lessons','course-inflect','curriculum']){
  vm.runInContext(fs.readFileSync(name+'.js','utf8'),c);
}
const s=fs.readFileSync('index.html','utf8');
const w=vm.runInContext(s.slice(s.indexOf('const BASE ='),s.indexOf('const IRREGULAR_GUIDES ='))
  +';BUILTIN_VOCAB',c);
if(w.length===1000)c.Curriculum.mount(w,[],[]);
console.log(JSON.stringify([w.map(x=>x.ko),Object.entries(c.BOOK_TASKS).map(([k,t])=>[k+'r',t.r[0]])]));
"""
words, records = json.loads(subprocess.check_output(['node','-e',snapshot], cwd=root))
entries = set(words)
skip = set('있다 없다 하다 되다 아니다 이다 그렇다 수 있다 같다 그거 저거 합의 매일하다'.split())
short = set('밥 입 새 힘 길 산 집 차 물 단 때 글 옷 돈 몸 손 눈 비 꽃 꿈 빛 책 날 일 말 땀 병 땅 폭 역 강 방 문 약 피 배 빵 귀 코 밤 낮 값 원 귀 밭 돌 빗 별 형 딸 손 발 앞 뒤 술 국 표 목 반 춤 떡 키 살 끝 창 맛 소 짐 색'.split())
particle = re.compile(r'^(?:들|님|씩|마다|조차|까지|로서|에서부터|에서|으로부터|으로써|으로서|으로|로|에게서|에게|께서|께|한테|와|과|이라도|이나|나|만큼|만|은|는|이|가|을|를|에는|에도|에|의|도|보다|처럼|이?라[고며]|뿐|뿐만|마저|이었[다던]|였[다던]|인|입니다|입니까|이다|이[었라걸면고며지만기에므로].*)*$')
kiwi = Kiwi(num_workers=2, model_type='cong')
mode = Match.ALL | Match.JOIN_NOUN_PREFIX | Match.JOIN_VERB_SUFFIX | Match.JOIN_ADJ_SUFFIX | Match.JOIN_ADV_SUFFIX
data = {}
for (key, text), tokens in zip(records, kiwi.tokenize([r[1] for r in records], match_options=mode), strict=True):
    selected = {}
    for tok in tokens:
        if not tok.tag.startswith(('VV','VA','NNG','NNP','MAG')) or not tok.len:
            continue
        verb = tok.tag.startswith('V')
        base = tok.form + ('다' if verb else '')
        if key == 'K1A-00r' and tok.start < text.index('문'):
            continue  # Spoken syllables in the Hangul chart, not conjugated verbs.
        if base not in entries or base in skip or base in selected:
            continue
        if tok.start and '가' <= text[tok.start-1] <= '힣':
            continue
        m = re.match('[가-힣]+', text[tok.start:])
        if not m:
            continue
        term = m[0]
        if verb:
            if len(base) >= 3 and not term.startswith(base[0]) and base[1] != '다':
                continue
        elif (len(base) < 2 and base not in short or not term.startswith(base)
              or not particle.fullmatch(term[len(base):])):
            continue
        selected[base] = term
    if not selected:
        raise ValueError((key, text))
    data[key] = [[term,base] for base,term in selected.items()]

def dump(value):
    return json.dumps(value,ensure_ascii=False,separators=(',',':'))

with (root/'book-forms.js').open('w',encoding='utf8') as out:
    out.write('// Lemma candidates for original passages. Rebuild with scripts/index-book-passages.py.\n')
    out.write('Object.assign(window.PASSAGE_FORMS, {\n')
    out.write(',\n'.join(dump(key)+':'+dump(v) for key,v in data.items()))
    out.write('\n});\n')
print(len(data),'readings,',sum(map(len, data.values())),'lookup groups')
