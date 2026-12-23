// Offline recordings first. Keep system speech local, and never use a non-Korean default.
function audioHashKey(text) {
  const norm = String(text || '').replace(/\s+/g, ' ').trim();
  if (!norm) return '';
  const bytes = new TextEncoder().encode(norm);
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < bytes.length; i++) {
    h1 = Math.imul(h1 ^ bytes[i], 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (bytes[i] + (i & 0xff)), 0x85ebca6b) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0').slice(0, 4);
}

window.KoreanAudio = (() => {
  'use strict';
  let player, utterance, cancelCurrent, session = 0;

  function url(text, gender = 'f') {
    const key = audioHashKey(text);
    const male = gender === 'm';
    const keys = male ? window.HANTEUM_MALE_KEYS : window.HANTEUM_AUDIO_KEYS;
    if (!keys?.has(key)) return null;
    return './audio/' + (male ? 'm/' : '') + key.slice(0, 2) + '/' + key + '.mp3';
  }

  function voices() {
    try {
      return (window.speechSynthesis?.getVoices() || []).filter(v =>
        /^ko(?:[-_]kr)?$/i.test(v.lang) && v.localService === true
      );
    } catch { return []; }
  }
  voices(); // Some browsers populate their list asynchronously on the first call.

  function stop() {
    ++session;
    cancelCurrent?.(false);
    if (player) player.pause();
    if (utterance) {
      try { window.speechSynthesis.cancel(); } catch {}
      utterance = null;
    }
  }

  // Retain the audio element between lines so the first tap unlocks the dialogue on iOS.
  function recording(src, rate) {
    return new Promise(resolve => {
      const el = player ||= new Audio();
      let timer, settled = false;
      const finish = success => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        el.onended = el.onerror = el.onplaying = el.onloadedmetadata = el.onwaiting = null;
        cancelCurrent = null;
        if (!success) el.pause();
        resolve(success);
      };
      const timeout = () => {
        clearTimeout(timer);
        timer = setTimeout(() => finish(false), 15000);
      };
      const applyRate = () => {
        el.preservesPitch = el.webkitPreservesPitch = true;
        el.playbackRate = rate;
      };
      cancelCurrent = finish;
      el.onended = () => finish(true);
      el.onerror = () => finish(false);
      el.onloadedmetadata = applyRate;
      el.onwaiting = timeout;
      el.onplaying = () => { clearTimeout(timer); applyRate(); };
      try {
        if (el.getAttribute('src') === src && el.readyState >= 2) el.currentTime = 0;
        else el.src = src;
        applyRate();
        timeout();
        el.play()?.catch(() => finish(false));
      } catch { finish(false); }
    });
  }

  function systemVoice(text, gender, rate, isRecording) {
    const available = voices();
    const preferred = state.settings.ttsVoiceURI;
    const match = gender === 'm' ? /injoon|hyunsu|minho|\bmale\b/i : /sunhi|yuna|sora|heami|\bfemale\b/i;
    const voice = available.find(v => preferred && v.voiceURI === preferred)
      || available.find(v => match.test(v.name)) || available[0];
    if (!voice || typeof SpeechSynthesisUtterance === 'undefined') {
      showTinyNotice(isRecording
        ? '录音暂时无法播放。请联网重试，或在系统设置中安装韩语（韩国）语音。'
        : '这段文字没有内置录音，请在系统设置中安装韩语（韩国）语音。');
      return false;
    }
    return new Promise(resolve => {
      const u = utterance = new SpeechSynthesisUtterance(text);
      u.lang = 'ko-KR';
      u.voice = voice;
      u.rate = rate;
      const finish = ok => {
        u.onend = u.onerror = null;
        cancelCurrent = null;
        resolve(ok);
      };
      cancelCurrent = finish;
      u.onend = () => { utterance = null; finish(true); };
      u.onerror = () => {
        utterance = null;
        showTinyNotice('韩语语音暂时不可用，请再次点按播放。');
        finish(false);
      };
      try { window.speechSynthesis.speak(u); } catch { u.onerror(); }
    });
  }

  // Natural speech made with the learner's own account, see ai-voice.js. Without an account
  // there is none, and everything below plays the built-in recordings.
  let source = null, unlocked = false;
  const connect = value => { source = value; };
  /** Waits for something that takes time. stop() ends the wait at once. */
  function held(promise, limit = 15000) {
    return new Promise(resolve => {
      const timer = setTimeout(() => finish(null), limit);
      const slow = setTimeout(() => showTinyNotice('正在准备自然语音…'), 900);
      const finish = value => {
        clearTimeout(timer); clearTimeout(slow);
        if (cancelCurrent === stopped) cancelCurrent = null;
        resolve(value);
      };
      const stopped = () => finish(null);
      cancelCurrent = stopped;
      promise.then(finish, stopped);
    });
  }
  // iOS lets a page play later only through an element that has played inside a tap.
  function unlock() {
    if (unlocked || typeof Audio === 'undefined') return;
    const wav = new Uint8Array(844), view = new DataView(wav.buffer), label = (at, text) => { for (let i = 0; i < 4; i++) wav[at + i] = text.charCodeAt(i); };
    label(0, 'RIFF'); view.setUint32(4, 836, true); label(8, 'WAVE'); label(12, 'fmt '); view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, 8000, true); view.setUint32(28, 16000, true);
    view.setUint16(32, 2, true); view.setUint16(34, 16, true); label(36, 'data'); view.setUint32(40, 800, true);
    player ||= new Audio();
    player.src = URL.createObjectURL(new Blob([wav], {type:'audio/wav'}));
    player.play()?.then(() => { unlocked = true; }, () => {});
  }
  /** One line in the natural voice. 'none' means that the built-in recording should play instead. */
  async function natural(text, gender, speed, next, current) {
    const parts = source.parts(text);
    if (!parts.length) return 'none';
    for (const [i, part] of parts.entries()) {
      const blob = await held(source.clip(part, gender));
      if (current !== session) return 'stopped';
      if (!blob) {
        if (!i) return 'none';
        // The beginning has been heard already, so only the rest is left to the device.
        for (const left of parts.slice(i)) if (!await systemVoice(left, gender, speed, false) || current !== session) return 'stopped';
        return 'done';
      }
      if (parts[i + 1]) source.warm(parts[i + 1], gender); else next?.();
      const src = URL.createObjectURL(blob), ok = await recording(src, speed);
      URL.revokeObjectURL(src);
      if (current !== session) return 'stopped';
      if (!ok) return i ? 'stopped' : 'none';
    }
    return 'done';
  }

  /** natural: false for the built-in recordings, 'kept' for natural speech only if nothing has to be made. */
  async function play(lines, {rate = state.settings.ttsRate, onLine, natural: wanted = true} = {}) {
    stop();
    const current = session;
    const speed = Math.max(0.5, Math.min(1.5, Number(rate) || 1));
    if (!lines?.length) return false;
    let own = !!wanted && !!source?.on();
    if (own) {
      unlock();
      own = !!await held(source.ready(lines, wanted === 'kept'));
      if (current !== session) return false;
    }
    for (let index = 0; index < lines.length; index++) {
      const [gender, text, spoken = text] = lines[index];
      if (!text?.trim()) return false;
      onLine?.(index);
      if (current !== session) return false;
      if (own) {
        const next = lines[index + 1];
        const result = await natural(text, gender, speed, next && (() => source.warm(next[1], next[0])), current);
        if (result === 'stopped') return false;
        if (result === 'done') continue;
        // One voice to the end of a dialogue, not a mixture.
        own = false;
      }
      const src = url(text, gender);
      let ok = false;
      if (src && typeof Audio !== 'undefined') ok = await recording(src, speed);
      if (current !== session) return false;
      if (!ok) {
        // Split long passages at sentence boundaries for mobile speech engines.
        for (const sentence of spoken.trim().replace(/([.!?])\s+/g, '$1\n').split(/\n+/)) {
          ok = await systemVoice(sentence, gender, speed, !!src);
          if (!ok || current !== session) return false;
        }
      }
      if (!ok || current !== session) return false;
    }
    return true;
  }

  // Reference data only: 국립국어원 한국어기초사전 via hunspell-dict-ko.
  // https://github.com/spellcheck-ko/hunspell-dict-ko/tree/606164264399ca037325bd41750f9c108ed4c290/data
  // Adapted headword IDs and phonetic spellings (length marks omitted).
  // CC BY-SA 4.0 https://creativecommons.org/licenses/by-sa/4.0/
  const pronunciation = {
    일하다:"일하다", 전화하다:"전화하다", 출발하다:"출발하다", 선물하다:"선물하다", 환불하다:"환불하다",
    진찰하다:"진찰하다", 친절하다:"친절하다", 성실하다:"성실하다", 꼼꼼하다:"꼼꼼하다", 활발하다:"활발하다",
    부지런하다:"부지런하다", 거절하다:"거절하다", 편하다:"편하다", 불편하다:"불편하다", 해결하다:"해결하다",
    제출하다:"제출하다", 전달하다:"전달하다", 의견:"의견", 부담스럽다:"부담스럽따", 자연스럽다:"자연스럽따",
    서운하다:"서운하다", 충분하다:"충분하다", 간단하다:"간단하다", 특별하다:"특뼐하다", 확실하다:"확씰하다",
    안전하다:"안전하다", 위험하다:"위험하다", 심하다:"심하다", 맞추다:"맏추다", 놓치다:"녿치다",
    꾸준히:"꾸준히", 억울하다:"어굴하다", 개발하다:"개발하다", 포함하다:"포함하다", 연결하다:"연결하다",
    구분하다:"구분하다", 긍정적:"긍정적", 부정적:"부정적", 구체적:"구체적", 결국:"결국",
    전혀:"전혀", 보완하다:"보완하다", 제한하다:"제한하다", 완화하다:"완화하다", 심화되다:"심화되다/심화뒈다",
    유발하다:"유발하다", 의존하다:"의존하다", 범위:"버뮈", 뒷받침하다:"뒤빧침하다/뒫빧침하다", 막연하다:"마견하다",
    원활하다:"원활하다", 단순하다:"단순하다", 적절하다:"적쩔하다", 객관적:"객꽌적", 주관적:"주관적",
    보편적:"보편적", 필수적:"필쑤적", 합리적:"함니적", 친근하다:"친근하다", 배신하다:"배신하다",
    허전하다:"허전하다", 후련하다:"후련하다", 고민하다:"고민하다", 수월하다:"수월하다", 우울하다:"우울하다",
    개운하다:"개운하다", 나른하다:"나른하다", 영수증:"영수증", 기껏:"기껃", 고스란히:"고스란히",
    뻔히:"뻔히", 서비스:"서비스"
  };
  const entryId = {
    마시다:64682, 읽다:68752, 자다:69511, 일어나다:71696, 만나다:66591,
    사다:49419, 배우다:62088, 가르치다:62255, 일하다:57309, 공부하다:23394,
    놀다:88353, 내리다:73353, 앉다:71463, 서다:68756, 기다리다:62264,
    찾다:57320, 보내다:66375, 전화하다:70847, 운동하다:69522, 산책하다:61811,
    이야기하다:17179, 질문하다:71550, 대답하다:85938, 시작하다:66567, 끝나다:34734,
    들어가다:67877, 나오다:62233, 작다:69513, 많다:69295, 비싸다:66318,
    맛있다:70811, 맛없다:29721, 재미있다:71212, 재미없다:57315, 춥다:72146,
    덥다:44484, 따뜻하다:57297, 시원하다:71281, 어렵다:62232, 쉽다:66314,
    아프다:62239, 예쁘다:89697, 깨끗하다:60323, 피곤하다:60291, 가깝다:65200,
    넓다:64511, 짧다:71363, 높다:64523, 주말:19548, 아침:27368,
    점심:70868, 저녁:71220, 날씨:60630, 계절:22537, 봄:20219,
    여름:67701, 가을:32204, 겨울:64367, 학교:73276, 회사:31668,
    병원:62271, 식당:36693, 도서관:40295, 지하철:71490, 공항:25620,
    가족:44487, 부모님:62272, 친구:29742, 선생님:62818, 음식:71114,
    매우:61510, 많이:66030, 자주:71199, 항상:83162, 가끔:65204,
    같이:26799, 계획하다:62500, 생각하다:66376, 구경하다:62355, 여행하다:30209,
    주무시다:62597, 말씀하다:17200, 건너다:53853, 돌아가다:74103, 지나가다:60216,
    올라가다:89867, 내려가다:63723, 들어오다:74105, 신다:17192, 닫히다:62364,
    주문하다:91768, 계산하다:62498, 닦다:60316, 모시다:64703, 걸어가다:32042,
    수영하다:64613, 등산하다:48802, 춤추다:72145, 빠르다:68755, 느리다:23143,
    낮다:58155, 두껍다:48277, 얇다:89859, 맵다:74131, 시다:66285,
    맑다:66031, 쌀쌀하다:66104, 무덥다:15322, 즐겁다:62101, 기쁘다:40078,
    슬프다:65103, 화나다:87582, 행복하다:72481, 외롭다:67854, 무섭다:55637,
    귀엽다:38323, 멋있다:15989, 시끄럽다:15961, 한가하다:84082, 계획:23324,
    휴가:73251, 방학:20207, 생일:63220, 선물:36685, 사진:28030,
    음악:71115, 노래:20195, 운동:69521, 교차로:32426, 횡단보도:73246,
    신호등:66279, 정류장:62519, 출구:72138, 감기:28635, 기침:38465,
    약국:28647, 치과:72153, 바지:66249, 치마:57331, 신발:30213,
    안경:31484, 우산:71103, 지갑:31502, 가방:18259, 금방:34764,
    아직:71254, 이미:71159, 갑자기:26797, 천천히:26902, 빨리:57305,
    빨래하다:61003, 설거지하다:62247, 분리수거하다:59457, 운전하다:69313, 주차하다:25990,
    환전하다:87067, 안내하다:72522, 소개하다:84999, 인사하다:17178, 축하하다:63664,
    이해하다:69534, 복습하다:14547, 예습하다:14152, 통역하다:86012, 결석하다:15968,
    출근하다:62368, 퇴근하다:82103, 외출하다:22162, 약속하다:71584, 용서하다:26638,
    놀라다:61607, 화내다:87954, 실망하다:14090, 변하다:58881, 닮다:73354,
    모자라다:46143, 남다:64552, 출석하다:27818, 보관하다:62341, 사용하다:61643,
    편리하다:71329, 더럽다:47384, 어둡다:89860, 약하다:71619, 부드럽다:59372,
    딱딱하다:15087, 신선하다:65343, 친하다:80614, 반갑다:70861, 고맙다:20041,
    미안하다:67883, 죄송하다:91763, 괜찮다:60097, 똑똑하다:15186, 착하다:71732,
    솔직하다:85310, 훌륭하다:73249, 신나다:66189, 불안하다:60397, 집안일:37042,
    쓰레기:29590, 세탁기:77632, 냉장고:31524, 거실:66304, 부엌:62273,
    화장실:30211, 현관:73070, 예절:70091, 규칙:35269, 금연:60641,
    노약자석:42881, 명절:55441, 추석:69061, 설날:69055, 한복:48061,
    비행기:15679, 숙소:65002, 기념품:32488, 좌석:91762, 계좌:22565,
    현금:73071, 대중교통:47546, 택배:80833, 너무:28183, 별로:58301,
    따로:49672, 다시:62539, 돕다:17203, 무겁다:58159, 가볍다:26788,
    눕다:62063, 어지럽다:14588, 부끄럽다:60125, 뜨겁다:66027, 차갑다:71730,
    싱겁다:16472, 미끄럽다:15757, 입다:17174, 잡다:70378, 좁다:75801,
    싣다:58173, 닫다:57289, 믿다:69478, 얻다:73863, 모르다:29712,
    다르다:26824, 기르다:62242, 자르다:17787, 서두르다:62311, 바쁘다:66248,
    들르다:67876, 모으다:74137, 끄다:73443, 짓다:66585, 젓다:75774,
    웃다:71461, 씻다:17191, 벗다:58494, 그렇다:61178, 어떻다:70482,
    하얗다:73274, 좋다:79033, 넣다:64509, 만들다:60317, 살다:69579,
    알다:89445, 열다:66574, 팔다:71482, 풀다:29761, 갈아타다:15437,
    도착하다:70745, 출발하다:72141, 예약하다:14154, 준비하다:86437, 초대하다:17163,
    방문하다:61516, 선물하다:63131, 이사하다:71139, 청소하다:32790, 정리하다:75784,
    고치다:18381, 교환하다:24078, 환불하다:89113, 어울리다:67048, 입원하다:62373,
    진찰하다:76142, 증상:91880, 처방전:78726, 다치다:73400, 넘어지다:62363,
    건강하다:17317, 성격:62821, 외모:22154, 친절하다:72157, 성실하다:49067,
    꼼꼼하다:37863, 활발하다:73240, 조용하다:58167, 부지런하다:26500, 게으르다:15948,
    취미:72149, 약속:36695, 연락하다:62362, 설명하다:65117, 부탁하다:61517,
    거절하다:15847, 사과하다:62377, 칭찬하다:28143, 걱정하다:60091, 기억하다:62319,
    잊어버리다:89801, 외우다:67856, 끓이다:59474, 볶다:59753, 삶다:62802,
    빌리다:17824, 돌려주다:66267, 찾아보다:29758, 알아보다:16080, 지나다:82142,
    지내다:17173, 편하다:71334, 불편하다:71049, 미리:56292, 깜빡:32556,
    벌써:58977, 확인하다:73237, 결정하다:54908, 해결하다:72471, 신청하다:14075,
    취소하다:72151, 집중하다:37047, 비교하다:63522, 선택하다:65115, 제출하다:63604,
    참석하다:62321, 참가하다:71788, 진행하다:62339, 담당하다:62337, 보고하다:14485,
    검토하다:30086, 공유하다:85036, 전달하다:62335, 경험:26087, 의견:71118,
    책임:37609, 목표:69467, 업무:62461, 마감:51504, 야근:90303,
    출장:72144, 연차:20823, 동료:14802, 부서:26317, 미루다:15760,
    챙기다:29778, 맡기다:64685, 마치다:61135, 익숙하다:24991, 분위기:65855,
    태도:62414, 표현하다:72391, 오해하다:68245, 기대하다:62300, 존중하다:24616,
    양보하다:66570, 배려하다:58817, 실수하다:14092, 추천하다:27804, 아쉽다:14687,
    부럽다:59509, 그립다:37070, 두렵다:14925, 부담스럽다:60139, 자연스럽다:69512,
    답답하다:49437, 서운하다:62892, 뿌듯하다:62065, 후회하다:62367, 안심하다:16008,
    긴장하다:62359, 견디다:64366, 참다:29772, 습관:65105, 적응하다:25052,
    포기하다:71344, 노력하다:64375, 도전하다:48145, 성공하다:71126, 실패하다:71283,
    절약하다:70864, 낭비하다:41257, 저축하다:74650, 소비하다:49239, 할인하다:84248,
    결제하다:32140, 배송하다:59146, 부족하다:59849, 충분하다:72147, 필요하다:46945,
    중요하다:91873, 복잡하다:66274, 간단하다:70702, 다양하다:40558, 특별하다:71297,
    비슷하다:65864, 정확하다:70894, 확실하다:73234, 가능하다:62658, 유명하다:29716,
    안전하다:71374, 위험하다:69909, 심하다:65046, 지키다:29754, 맞추다:74127,
    어기다:14330, 놓치다:62824, 저장하다:74625, 검색하다:25210, 꾸준히:36592,
    수시로:15635, 어차피:67132, 막상:15766, 깨닫다:32559, 흐르다:29757,
    오르다:69518, 잇다:24748, 놀랍다:88324, 안타깝다:71499, 까다롭다:45185,
    줄이다:62102, 늘리다:61338, 바뀌다:61179, 바꾸다:17198, 쌓이다:65098,
    줄다:82138, 늘다:64492, 남기다:64371, 떨어지다:89796, 사라지다:66643,
    나타나다:62286, 드러나다:15034, 이어지다:24880, 이루다:66315, 따지다:50534,
    살피다:16746, 비우다:15631, 꺼내다:62265, 뛰어나다:14445, 귀찮다:37050,
    억울하다:15095, 영향:14102, 변화:83169, 원인:70268, 결과:60093,
    효과:62405, 장점:71209, 단점:41912, 차이:62404, 특징:71299,
    상황:16582, 조건:91749, 기준:61091, 방식:15893, 목적:69465,
    유지하다:27108, 증가하다:27744, 감소하다:15986, 향상하다:85090, 발전하다:56083,
    해결책:86442, 문화:71460, 전통:70841, 역사:62515, 인구:62590,
    환경:49093, 오염:21874, 재활용:24985, 기후:32535, 보호하다:14539,
    예방하다:14139, 교육:55289, 연구:62879, 조사하다:57318, 발표하다:66270,
    토론하다:49284, 설득하다:44997, 주장하다:77010, 찬성하다:24812, 반대하다:64745,
    동의하다:14815, 지적하다:28427, 비판하다:65865, 평가하다:88053, 판단하다:80716,
    인정하다:25097, 파악하다:82410, 예상하다:14147, 추측하다:79814, 발견하다:57303,
    개발하다:62257, 생산하다:16240, 제공하다:62651, 이용하다:70751, 활용하다:60171,
    포함하다:71352, 제외하다:31801, 유지되다:27110, 연결하다:67633, 해석하다:85821,
    번역하다:14444, 구분하다:24499, 공통점:25284, 책임감:24923, 성취감:85194,
    오히려:22037, 점점:70871, 드디어:15026, 워낙:26711, 차라리:37237,
    비록:60894, 전혀:75769, 그나마:37071, 하필:83987, 문득:15409,
    겨우:62262, 함부로:72466, 설마:62863, 반영하다:15848, 축소하다:82258,
    도입하다:48122, 시행하다:65756, 추진하다:27800, 극복하다:37155, 보완하다:14518,
    대체하다:46838, 강조하다:29762, 제시하다:31796, 요구하다:66578, 허용하다:73068,
    제한하다:31813, 금지하다:61089, 보장하다:14524, 확보하다:87347, 대응하다:14346,
    해소하다:85830, 완화하다:68595, 심화되다:91916, 유발하다:27099, 초래하다:80516,
    기여하다:32518, 의존하다:24098, 경쟁하다:30596, 협력하다:90560, 타협하다:80242,
    갈등:16223, 논란:40742, 위기:26727, 기회:73494, 한계:84093,
    가능성:62399, 문제점:59244, 대책:14354, 정책:75623, 규정:37055,
    권리:36867, 의무:24066, 가치:15090, 신뢰:65729, 공감:19506,
    편견:81998, 창의력:82797, 경쟁력:25686, 균형:37056, 비율:15723,
    수준:15767, 규모:37054, 범위:14454, 분야:21113, 단계:28363,
    추세:80403, 전망:25256, 근거:37163, 핵심:84939, 역할:62396,
    부작용:59734, 혜택:86397, 손해:15608, 이익:62482, 투자:81615,
    취업:27856, 이직:72829, 창업:82791, 은퇴:71191, 복지:59613,
    고령화:19924, 저출산:74652, 일으키다:71697, 겪다:15956, 거치다:15853,
    이끌다:17971, 놓이다:61388, 어우러지다:67047, 뒷받침하다:67393, 되돌아보다:14913,
    부딪히다:26309, 무너지다:15517, 퍼지다:81118, 치우치다:79575, 드물다:15040,
    뚜렷하다:53133, 철저하다:25312, 막연하다:50024, 원활하다:69587, 시급하다:65849,
    지혜롭다:83772, 날카롭다:16556, 해롭다:85169, 이롭다:24822, 단순하다:42213,
    명확하다:16133, 적절하다:25053, 불가피하다:21134, 과연:23961, 미처:15763,
    일부러:25159, 비로소:15759, 상당히:16218, 불과:21141, 마치:56092,
    호감:86404, 눈치:41644, 어색하다:67014, 서먹하다:63134, 친근하다:80660,
    다정하다:28353, 무뚝뚝하다:57821, 위로하다:26732, 격려하다:28802, 응원하다:71422,
    화해하다:86924, 다투다:28357, 배신하다:59158, 섭섭하다:49056, 허전하다:87927,
    후련하다:88066, 망설이다:15921, 고민하다:19229, 알아차리다:66781, 헷갈리다:87035,
    어긋나다:67264, 엇갈리다:15192, 마주하다:56102, 월세:26723, 보증금:59677,
    관리비:30359, 부동산:65843, 교통편:36005, 소음:49251, 이웃:31487,
    쾌적하다:81564, 한적하다:88981, 번잡하다:59214, 아늑하다:90526, 가꾸다:28757,
    갖추다:15709, 머무르다:62324, 거주하다:20492, 공연:62459, 전시회:31692,
    작품:24837, 감상하다:59945, 감동하다:18922, 여운:67765, 줄거리:26005,
    주인공:62472, 매력:52056, 몰입하다:57471, 독특하다:14400, 세련되다:49222,
    촌스럽다:25483, 다루다:28346, 떠올리다:62315, 들여다보다:64546, 수월하다:65562,
    영양:14083, 식단:90716, 소화:15298, 면역력:54873, 피로:73271,
    불면증:60302, 우울하다:26654, 상쾌하다:16227, 개운하다:26673, 나른하다:38830,
    과식하다:19875, 섭취하다:63024, 관리하다:23987, 버티다:14497, 기울이다:32521,
    서투르다:29043, 이력서:24807, 면접:16121, 합격:72467, 경력:25705,
    승진:15953, 연봉:67549, 퇴사:82117, 계약:17755, 예산:14145,
    영수증:68406, 적금:74548, 대출:14359, 환율:89164, 보안:14517,
    댓글:93374, 여론:15209, 소통:64054, 번거롭다:14499, 따라가다:61105,
    뒤처지다:67022, 넘어가다:65551, 다가가다:64527, 다가오다:73864, 물어뜯다:56115,
    털어놓다:80103, 마침:56109, 어느새:67274, 가까스로:28055, 뜻밖에:15234,
    도무지:47105, 기껏:38778, 새삼:63349, 고스란히:18006, 어렴풋이:70486,
    차근차근:88860, 뻔히:61987, 저절로:25019, 통계:49302, 비중:15914,
    응답자:71762, 항목:85362, 절반:70850, 격차:33064, 증감:77401,
    평균:88169, 분포:60257, 차지하다:78236, 기록하다:61090, 차츰:37250,
    고용:18798, 채용:77926, 인력:72882, 소득:49234, 지출:28941,
    생계:62559, 주거:24651, 육아:71009, 부담:25696, 수요:15638,
    공급:25384, 시설:65121, 접근성:75743, 확충하다:87261, 촉진하다:83773,
    도모하다:47104, 절실하다:81800, 자원:24793, 폐기물:83065, 생태계:62686,
    서식지:62745, 보존하다:14530, 보전하다:59595, 훼손하다:87755, 친환경:80642,
    실천하다:14122, 지속하다:77442, 전제:74529, 변수:58970, 표본:88629,
    편향:88034, 상관관계:62204, 요인:68856, 맥락:55232, 취지:78996,
    모순:55975, 타당하다:79460, 일관성:72291, 추론하다:80373, 검증하다:30069,
    입증하다:73466, 반박하다:56156, 간과하다:35623, 배제하다:58334, 시사하다:85244,
    함축하다:85610, 유추하다:70210, 섣불리:63208, 실효성:66256, 형평성:86393,
    당위성:18479, 정당성:76047, 공공성:19853, 자율성:73141, 이해관계:24967,
    쟁점:74057, 관점:23999, 합의:84631, 규제:35264, 파급:82722,
    의의:71856, 수렴하다:64785, 조율하다:75403, 상충하다:62988, 병행하다:59664,
    지양하다:76849, 불과하다:21149, 현저하다:86882, 여전히:15218
  };

  function dictionaryUrl(word) {
    const base = 'https://krdict.korean.go.kr/chn/';
    const id = entryId[word];
    if (Number.isInteger(id)) return base + 'dicSearch/SearchView?ParaWordNo=' + id;
    return base + 'dicMarinerSearch/search?nation=chn&nationCode=11&mainSearchWord=' + encodeURIComponent(word);
  }

  function correct(w) {
    const standard = pronunciation[w.ko];
    if (typeof standard !== 'string') return w;
    const pron = '[' + standard + ']';
    const bridge = w.ko === '일하다'
      ? '标准读音保留 ㅎ，口语中有时较弱。일해요 / 일했어요。'
      : w.bridge.replaceAll(w.pron, pron);
    return {...w, pron, bridge};
  }

  function passage(item, filled = false) {
    const text = item.passage.replace(/\[\[|\]\]/g, '');
    if (!filled || !text.includes('___')) return text.replace(/___/g, ' ');
    const blank = item.questions.find(q => q.promptKo.includes('들어갈')) || item.questions[0];
    return text.replace(/___/g, blank.options[blank.answer]);
  }

  /** The same recording that play() would use, for the comparison on the pronunciation page.
   * That page gives up after seven seconds, so a slow answer leaves time for the built-in one. */
  async function file(text, gender = 'any', signal) {
    const own = source?.on() && source.parts(text).length === 1 ?
      await Promise.race([source.clip(text, gender).catch(() => null), new Promise(done => setTimeout(done, 4500))]) : null;
    if (own) return own.arrayBuffer();
    const src = url(text, gender);
    if (!src) return null;
    const res = await fetch(src, {signal});
    if (!res.ok) throw new Error('demo');
    return res.arrayBuffer();
  }

  return {correct, dictionaryUrl, passage, url, has:(text, gender) => !!url(text, gender), voices, stop, play, connect, file};
})();

function speakKorean(text, force = false) {
  if (!state.settings.audioEnabled && !force) {
    showTinyNotice('已关闭自动朗读，按 M 可重新开启。');
    return;
  }
  // 'any': no part of a dialogue, so the learner's own choice of voice. Recorded clips use the female one.
  return window.KoreanAudio.play([['any', String(text || '')]]);
}
