// Offline comparison of the recognizer's *text*. No microphone access or acoustic grading.
window.Pronunciation = (() => {
  'use strict';
  const initial = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  const medial = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
  const final = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
  function parts(ch) {
    const n = ch.charCodeAt(0) - 0xac00;
    return [initial[Math.floor(n / 588)], medial[Math.floor(n / 28) % 21], final[n % 28].trim()];
  }

  // Standalone examples only. A supplied dictionary reading always takes precedence.
  // Don't attempt general letter-to-sound conversion across word/morpheme boundaries.
  const examples = new Map(Object.entries({
    국물:'궁물', 한국말:'한궁말', 한국어:'한구거', 한국인:'한구긴', 먹는:'멍는', 먹다:'먹따',
    먹어:'머거', 먹어요:'머거요', 먹고:'먹꼬', 밥을:'바블', 밥이:'바비', 음악이:'으마기',
    발음:'바름', 발음이:'바르미', 꽃이:'꼬치', 꽃을:'꼬츨', 옷이:'오시', 옷을:'오슬',
    읽다:'익따', 읽어요:'일거요', 읽고:'일꼬', 읽어:'일거', 앉아:'안자', 앉다:'안따',
    값이:'갑씨', 같이:'가치', 굳이:'구지', 밭이:'바치', 해돋이:'해도지', 학교:'학꾜',
    학생:'학쌩', 학교에:'학꾜에', 학교에서:'학꾜에서', 감사합니다:'감사함니다',
    입니다:'임니다', 합니다:'함니다', 반갑습니다:'반갑씀니다', 안녕하세요:'안녕하세요',
    있어요:'이써요', 없어요:'업써요', 있다:'읻따', 없다:'업따', 맛있다:'마싣따/마딛따',
    맛있어요:'마시써요/마디써요', 좋아요:'조아요', 좋다:'조타', 놓고:'노코', 많이:'마니',
    축하:'추카', 축하하다:'추카하다', 설날:'설랄', 신라:'실라', 연락:'열락', 국립:'궁닙',
    독립:'동닙', 심리:'심니', 입학:'이팍', 백화점:'배콰점', 한국:'한국', 서울:'서울'
  }));
  const vowelTips = {
    ㅏ:'下巴自然放低，嘴唇放松张开', ㅓ:'口型放松，嘴比 ㅗ 张得开，双唇不要向前噘',
    ㅗ:'双唇收圆向前，舌后部抬起，开口比 ㅜ 稍大', ㅜ:'双唇收圆，开口缩小，舌后部抬高',
    ㅡ:'舌身抬高，双唇平展，不要像 ㅜ 那样收圆', ㅣ:'嘴角微向两侧展，舌前部抬高',
    ㅐ:'嘴唇不收圆，舌头靠前', ㅔ:'嘴唇不收圆，舌头靠前',
    ㅟ:'从圆唇快速滑向 ㅣ，连成一拍', ㅚ:'可以像 ㅞ 那样，从圆唇向 ㅔ 滑动',
    ㅝ:'从圆唇的 ㅜ 快速滑向 ㅓ，只占一拍', ㅘ:'从圆唇的 ㅗ 快速滑向 ㅏ，只占一拍',
    ㅙ:'从圆唇快速滑向 ㅐ，连成一拍', ㅞ:'从圆唇快速滑向 ㅔ，连成一拍',
    ㅑ:'从短促的 ㅣ 滑向 ㅏ', ㅕ:'从短促的 ㅣ 滑向 ㅓ，不要噘嘴',
    ㅛ:'从短促的 ㅣ 滑向圆唇的 ㅗ', ㅠ:'从短促的 ㅣ 滑向圆唇的 ㅜ',
    ㅒ:'从短促的 ㅣ 滑向 ㅐ', ㅖ:'从短促的 ㅣ 滑向 ㅔ',
    ㅢ:'词首 의 从 ㅡ 滑向 ㅣ，非词首或作助词时听示范确认读法'
  };
  const codaTips = {
    ㄱ:'舌后部抵住软腭收住，像粤语「百」的 -k 尾，不要再爆破',
    ㄷ:'舌尖抵上齿龈收住，像粤语「八」的 -t 尾，不要再爆破',
    ㅂ:'双唇闭合收住，像粤语「十」的 -p 尾，不要再爆破',
    ㅁ:'双唇闭合，让气流从鼻腔通过，像粤语「心」的 -m 尾',
    ㄴ:'舌尖抵上齿龈，用鼻腔收音，像粤语「新」的 -n 尾',
    ㅇ:'舌尖放松，舌后部抬起，用鼻腔收音，像粤语「星」的 -ng 尾',
    ㄹ:'舌尖抵上齿龈，让气流从舌的两侧通过，不要卷舌'
  };
  // Seven surface codas at a pause. Never apply this table blindly before a vowel.
  const pauseCoda = ' ㄱㄱㄱㄴㄴㄴㄷㄹㄱㅁㄹㄹㄹㅂㄹㅁㅂㅂㄷㄷㅇㄷㄷㄱㄷㅂㄷ';
  function atPause(ch) {
    const n = ch.charCodeAt(0);
    const j = (n - 0xac00) % 28;
    return String.fromCharCode(n - j + final.indexOf(pauseCoda[j]));
  }
  const groups = ['ㄱㅋㄲ','ㄷㅌㄸ','ㅂㅍㅃ','ㅈㅊㅉ','ㅅ ㅆ'];
  function onsetTip(sound) {
    const group = groups.find(g => g.includes(sound));
    if (group) {
      const set = group.replace(' ', '').split('').join('・');
      const cue = [
        '平音，起音放松，跟读示范，别把起音挤紧',
        '送气音，把手放到嘴前，起音时感受明显气流',
        '紧音，发音部位先绷紧再短促放开，少送气，不必加大音量'
      ][group.indexOf(sound)];
      return sound + ' 是' + cue + '。轮流读 ' + set + '，保持元音不变。';
    }
    return ({
      ㄴ:'ㄴ 起音时舌尖抵上齿龈，先让气流从鼻腔通过。',
      ㄹ:'单个 ㄹ 在元音之间通常轻触上齿龈一次，连读 ㄹㄹ 时舌尖停留久一点。',
      ㅁ:'ㅁ 起音先闭双唇，让气流从鼻腔通过，再张嘴接元音。',
      ㅇ:'音节开头的 ㅇ 不发辅音，直接发元音。',
      ㅎ:'ㅎ 起音轻轻呼气，跟着示范接后面的元音。'
    })[sound] || '';
  }

  const clean = value => typeof value === 'string'
    ? value.normalize('NFC').replace(/[\u200b-\u200f\ufeff]/g, '').trim() : '';
  const letters = s => s.replace(/[^가-힣]/g, '');
  const mixed = s => /[^가-힣\s\p{P}]/u.test(s);
  function readings(text, phonetic) {
    const supplied = clean(phonetic);
    const raw = supplied || examples.get(text.replace(/^\p{P}+|\p{P}+$/gu,''));
    if (!raw || raw.length > 4096) return [];
    return raw.split(/[/,，、]/,8).map(x => x.replace(/[\[\]\sː:]/g, ''))
      .filter(x => /^[가-힣]+$/.test(x));
  }

  // Only explain a sound change when we have a specific surface reading for it.
  function changeTip(text, sound, compact = false) {
    const word = letters(text);
    if (word === sound) return '';
    // Retain spaces in the reference, even though the alignment ignores them.
    const written = text.replace(/[^가-힣]+/g,' ').trim();
    let j = 0;
    const spoken = word.length === sound.length ? written.replace(/[가-힣]/g, () => sound[j++]) : sound;
    const label = written + ' 读 [' + spoken + ']。';
    if (word.length !== sound.length) return label + '跟着示范连读，不要逐字停顿。';
    for (let i = 1; i < sound.length; i++) {
      const tail = parts(word[i-1])[2], out = parts(sound[i-1])[2];
      const head = parts(word[i])[0], [next, vowel] = parts(sound[i]);
      if (tail === out && head === next) continue;
      if (head === 'ㅇ' && vowel === 'ㅣ' &&
          ((tail === 'ㄷ' && next === 'ㅈ') || (tail === 'ㅌ' && next === 'ㅊ')))
        return label + '腭化时 ' + tail + ' 遇 이 读成 ' + sound[i] + '，中间不要停。';
      if (out === 'ㄹ' && next === 'ㄹ')
        return label + '流音化后两个 ㄹ 连在一起，舌尖抵上齿龈，气流从舌两侧通过。';
      if (tail !== out && out && 'ㄴㅁㅇ'.includes(out) && 'ㄴㅁ'.includes(next))
        return label + '鼻音化后，前一拍用 ' + out + ' 收音。' + (compact ? '' : codaTips[out] + '。');
      if (next === 'ㄴ' && head === 'ㄹ')
        return label + '这里的 ㄹ 读鼻音 ㄴ，舌尖抵上齿龈。';
      if ('ㅋㅌㅍㅊ'.includes(next) && (head === 'ㅎ' || tail && 'ㅎㄶㅀ'.includes(tail)))
        return label + '送气化后合成一个 ' + next + '，用手背感受气流，不要另加一拍 ㅎ。';
      if (head === 'ㅇ' && tail && tail !== out && next !== 'ㅇ')
        return label + '连音时把前后两拍读成「' + sound.slice(i-1,i+1) + '」，后半拍用 ' + next + ' 起音。';
      if ('ㄲㄸㅃㅆㅉ'.includes(next) && head !== next)
        return label + '紧音化后用 ' + next + ' 起音，先收紧再短促放开，少送气。';
      if (head === 'ㅇ' && tail && tail !== out && 'ㅎㄶㅀ'.includes(tail))
        return label + '这里的 ㅎ 脱落，两拍顺着读，不另加气声。';
    }
    const coda = parts(sound[sound.length - 1])[2];
    if (coda && coda !== parts(word[word.length - 1])[2] && codaTips[coda])
      return label + '末尾用 ' + coda + ' 收音。' + codaTips[coda] + '。';
    return label + '对照示范，把读音有变化的两拍连起来练。';
  }
  function guide(ko, phonetic) {
    const text = clean(ko), word = letters(text);
    if (!word || mixed(text) || word.length > 32) return '';
    const forms = readings(text, phonetic);
    if (!forms.length && word.length === 1 && atPause(word) !== word)
      return changeTip(word,atPause(word));
    if (!forms.length) return '';
    const sound = forms[0];
    if (forms.length > 1) return '可读 ' + forms.map(x => '[' + x + ']').join(' 或 ') + '。选一种，跟示范连读。';
    const change = changeTip(text, sound);
    if (change) return change;
    const coda = parts(sound[sound.length-1])[2];
    if (codaTips[coda]) return '末尾用 ' + coda + ' 收音。' + codaTips[coda] + '。';
    for (const s of sound) {
      const [onset,vowel] = parts(s);
      if ('ㄲㄸㅃㅆㅉㅋㅌㅍㅊ'.includes(onset)) return onsetTip(onset);
      if ('ㅓㅗㅜㅡㅘㅝㅟㅚㅢ'.includes(vowel)) return s + ' 的元音 ' + vowel + '，' + vowelTips[vowel] + '。';
    }
    return '';
  }

  // Penalties guide alignment only. In a tie prefer an exact syllable match over
  // shifting the rest of the phrase. A related substitution costs less than a gap.
  function distance(a,b) {
    const changed = Number(a[0] !== b[0]) + Number(a[1] !== b[1]) + Number(a[2] !== b[2]);
    return [0,4,9,12][changed];
  }
  function align(target, heard, sound) {
    const n = target.length, m = heard.length;
    const to = Array.from(target, parts), from = Array.from(heard, parts);
    const pronunciation = sound && Array.from(sound, parts);
    const gap = 10;
    const cost = Array.from({length:n+1}, () => new Uint16Array(m+1));
    for (let i = n; i >= 0; i--) cost[i][m] = (n-i)*gap;
    for (let j = m; j >= 0; j--) cost[n][j] = (m-j)*gap;
    function replace(i,j) {
      if (target[i] === heard[j]) return 0;
      const spelling = distance(to[i], from[j]);
      return sound ? Math.min(spelling, 1 + distance(pronunciation[i], from[j])) : spelling;
    }
    for (let i = n-1; i >= 0; i--) {
      for (let j = m-1; j >= 0; j--) {
        cost[i][j] = Math.min(cost[i+1][j+1] + replace(i,j),
          cost[i+1][j] + gap, cost[i][j+1] + gap);
      }
    }
    const pairs = [];
    let i = 0, j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && cost[i][j] === cost[i+1][j+1] + replace(i,j)) {
        pairs.push({target:target[i],heard:heard[j],kind:target[i] === heard[j] ? 'match' : 'replace'});
        i++; j++;
      } else if (i < n && cost[i][j] === cost[i+1][j] + gap) {
        pairs.push({target:target[i++],heard:'',kind:'missing'});
      } else {
        pairs.push({target:'',heard:heard[j++],kind:'extra'});
      }
    }
    return {pairs, penalty:cost[0][0], sound};
  }

  function practiceTip(target, heard, index, sound) {
    const intended = sound || target;
    const atEnd = index === intended.length - 1;
    const reference = !sound && atEnd ? atPause(intended[index]) : intended[index];
    const [start, vowel, end] = parts(reference);
    const [otherStart, otherVowel, otherEnd] = parts(atEnd ? atPause(heard) : heard);
    if (reference === heard) return '';
    const prefix = '第 ' + (index+1) + ' 拍「' + target[index] + '」';
    if (vowel !== otherVowel) {
      if ('ㅐㅔ'.includes(vowel) && 'ㅐㅔ'.includes(otherVowel))
        return prefix + '涉及 ㅐ 和 ㅔ。现代首尔口语中两者常很接近，识别差异也可能来自选字。';
      if ('ㅚㅙㅞ'.includes(vowel) && 'ㅚㅙㅞ'.includes(otherVowel))
        return prefix + '涉及 ㅚ、ㅙ 或 ㅞ，实际读音可能很接近，先跟示范连读。';
      return prefix + '，留意元音 ' + vowel + '。' + vowelTips[vowel] + '。';
    }
    // Without a dictionary form, an internal consonant may cross a syllable
    // boundary or change. Avoid telling the learner to read the spelling aloud.
    if (start !== otherStart && (sound || index === 0 || !parts(target[index-1])[2]))
      return prefix + '，留意起音。' + onsetTip(start);
    if (end !== otherEnd && (sound || atEnd)) {
      if (!end) return prefix + '，元音后直接过渡到下一拍或停下，不要额外收音。';
      if (codaTips[end]) return prefix + '，留意收音 ' + end + '。' + codaTips[end] + '。';
    }
    if (atEnd && start === otherStart && end === otherEnd)
      return prefix + '的写法不同，但停顿前的收音相同，不能据此判断发音有误。';
    return prefix + '，把前后音节连起来听，先慢速模仿，再跟原速复读。';
  }

  function analyze(target, heard, phonetic) {
    const source = clean(target), speech = clean(heard);
    const expected = letters(source), recognized = letters(speech);
    if (!expected || !recognized) {
      const message = !expected ? '请选一段包含完整韩语音节的示范。'
        : '没有识别到完整韩语音节。请确认识别语言是韩语，在安静处重新读一次。';
      return {status:'empty',pairs:[],tips:[message]};
    }
    // Bound the quadratic alignment even when an imported prompt is unusually long.
    if (Math.max(expected.length, recognized.length) > 512) {
      return {status:'different',pairs:[],tips:['这段文字太长，请分成短句重新练习。']};
    }
    const forms = readings(source, phonetic);
    const candidates = forms.filter(s => s.length === expected.length);
    const fallback = !forms.length && expected.length === 1 ? atPause(expected) : '';
    const options = candidates.length ? candidates : [fallback];
    let best;
    for (const form of options) {
      const path = align(expected,recognized,form);
      if (!best || path.penalty < best.penalty) best = path;
    }
    const {pairs, penalty, sound} = best;
    if (mixed(source) || mixed(speech)) {
      return {status:'different',pairs,tips:['识别结果或原文含数字、外语或单独的字母。这里只对照完整韩语音节，请选纯韩语短句再试。']};
    }
    if (expected === recognized) {
      const tip = guide(source,phonetic);
      return {status:'match',pairs,tips:[
        '识别文字与原文一致。文字无法判断音准、语调或节奏，请回听录音对照示范。',
        tip || '先跟读一遍，再不看文字复述，留意停顿和语尾。'
      ]};
    }
    if (forms.includes(recognized) || (fallback && recognized.length === 1 && fallback === atPause(recognized))) {
      return {status:'partial',pairs,tips:[
        '识别文字与原文写法不同，但与参考读音相符。不能据此判断你读错了。',
        guide(source,phonetic) || '把自己的录音和示范交替播放，比较收音和节奏。'
      ]};
    }
    if (penalty > 6 * Math.max(expected.length,recognized.length)) {
      return {status:'different',pairs,tips:[
        '识别文字差异较大，可能有误识别。请确认选对句子，听完示范后重新录音。',
        '先练两三个音节，靠近麦克风，在安静处用自然音量慢慢读。'
      ]};
    }
    const tips = ['以下是识别文字的差异，识别也可能出错。请回听录音确认。'];
    let pos = 0;
    const changes = [];
    for (const pair of pairs) {
      if (pair.kind === 'missing') changes.push('识别文字少了第 ' + (pos+1) + ' 拍「' + pair.target + '」。轻拍节奏，先分拍再连读。');
      if (pair.kind === 'extra') changes.push('识别文字多了「' + pair.heard + '」。对照原文跟读，留意停顿和重复。');
      if (pair.kind === 'replace') {
        const tip = practiceTip(expected,pair.heard,pos,sound);
        if (tip) changes.push(tip);
      }
      if (pair.target) pos++;
    }
    if (changes.length) tips.push(changes[0]);
    if (sound && sound !== expected && candidates.length && expected.length <= 32) {
      tips.push(changeTip(source,sound,changes.length > 0));
    } else if (changes.length > 1) tips.push(changes[1]);
    if (tips.length === 1) tips.push('请回听示范，留意相邻音节之间的连读。');
    return {status:'partial',pairs,tips};
  }

  return {analyze,guide};
})();
