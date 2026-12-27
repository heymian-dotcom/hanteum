// TOPIK II PBT · original practice materials. Essays stay on this browser.
(() => {
  'use strict';
  const papers = [
    {
      name:'社区生活',
      tasks:[
        {
          title:'申请改期', heading:'면접 시간 변경 문의',
          body:'안녕하세요? 통역 봉사자 모집에 지원한 김민지입니다.\n이번 주 수요일 오후 두 시에 면접을 보기로 했습니다. 그런데 그날 오후에는 학교 시험이 있어서 약속한 시간에 ( ㉠ ). 혹시 같은 날 오전으로 면접 시간을 ( ㉡ )?\n갑자기 부탁드려서 죄송합니다. 답장 기다리겠습니다.',
          model:['참석하기 어렵습니다','변경해 주실 수 있을까요'],
          why:['시험이 있어서 引出无法出席的原因。也可用 참석할 수 없습니다，保持正式语气。','后面已有问号。用 -아/어 주실 수 있을까요 委婉请求对方帮忙改期，避免直接命令对方。'],
          hint:'先交代无法履约，再提出具体请求。留意题面已经给出的标点。'
        },
        {
          title:'解释现象',
          body:'사람들은 보통 도서관이 조용하면 조용할수록 독서에 더 잘 집중할 수 있다고 생각한다. 그러나 주변이 지나치게 조용하면 작은 소리에도 신경이 쓰여 오히려 독서에 ( ㉠ ). 이런 사람들에게는 소리가 전혀 없는 곳보다 잔잔한 음악이 ( ㉡ ) 곳이 더 나을 수 있다.',
          model:['집중하기 어려워진다','흐르는'],
          why:['그러나 和 오히려 让结论反转。注意前面的 독서에 要和 집중하다 搭配，句末用书面语。','后面是地点名词 곳。音乐轻轻响起可以写 음악이 흐르는 或 음악이 들리는，用现在时定语形。'],
          hint:'先找出一般看法和实际效果的反差，再判断空格后面有没有名词。'
        },
        {
          title:'公共自行车', heading:'인주시 공공 자전거 이용 현황',
          source:'인주시 교통연구소 조사', unit:'만 건', metric:'연간 대여 건수',
          groups:['전체'], values:[['2019년',12],['2021년',18],['2023년',36]],
          details:[['증가 원인','지하철역 주변 대여소 확대 · 모바일 결제 도입'],['향후 계획','2025년까지 외곽 지역에 대여소 50곳 추가 설치']],
          model:'인주시 교통연구소에서 공공 자전거 이용 현황을 조사하였다. 조사 결과 연간 대여 건수는 2019년 12만 건에서 2021년 18만 건으로 늘었으며 2023년에는 36만 건에 이르렀다. 이는 4년 전의 세 배에 달하는 수치이다. 이처럼 대여 건수가 증가한 것은 지하철역 주변에 대여소가 늘고 모바일 결제가 도입되었기 때문이다. 인주시는 2025년까지 외곽 지역에 대여소 50곳을 추가로 설치할 계획이다.',
          why:'从 12 万次升至 36 万次，是原来的三倍。用 세 배에 달하다，避免把「增幅」写成三倍。最后一句用 -(으)ㄹ 계획이다 区分计划与事实。',
          hint:'按调查对象 → 三年数据 → 两个原因 → 未来计划写。单位是租借次数，不是用户数。'
        },
        {
          title:'公共空间', heading:'공공 공간에서의 갈등과 해결 방안',
          body:'공원이나 도서관과 같은 공공 공간을 이용하는 목적은 사람마다 다르다. 이 때문에 같은 공간을 함께 쓰는 사람들 사이에 갈등이 생기기도 한다.',
          bullets:['공공 공간에서는 어떤 갈등이 생길 수 있는가?', '모든 이용자에게 동일한 규칙을 적용하는 데에는 어떤 한계가 있는가?', '여러 사람이 만족할 수 있는 공간을 만들려면 어떻게 해야 하는가?'],
          model:'공공 공간은 누구에게나 열려 있지만 그 안에서 누리고자 하는 것은 사람마다 다르다. 가령 동네 공원에서 공을 차며 뛰어놀고 싶은 아이들에게 넓은 잔디밭은 훌륭한 놀이터이다. 반면 조용히 책을 읽으려고 공원을 찾은 주민에게는 아이들이 떠드는 소리뿐 아니라 수시로 날아오는 공도 신경이 쓰인다. 한쪽이 원하는 대로 행동하면 다른 쪽은 그 공간을 이용하기 어려워지는 것이다.\n이럴 때 공원 전체에서 공놀이를 금지하면 당장 민원은 줄어들 수 있다. 그러나 집 근처에 운동장이 없는 아이들은 갈 곳을 잃게 된다. 모든 사람에게 똑같이 적용되는 규칙이라도 그로 인해 감수해야 하는 불편의 크기까지 같은 것은 아니다. 더구나 이용객이 거의 없는 시간에도 같은 규칙을 적용한다면 넓은 공간을 제대로 활용하지 못하는 셈이다.\n따라서 관리자는 우선 시간대별로 누가 어떤 목적으로 시설을 찾는지 조사해야 한다. 그 결과에 따라 사람이 많은 오후에는 잔디밭의 일부를 공놀이 구역으로 정하고, 한산한 아침에는 그 구역을 산책하는 사람들에게도 개방할 수 있다. 이때 이용자들이 직접 구역과 시간을 정하는 과정에 참여하도록 하는 것이 바람직하다. 한 달 정도 시범 운영을 한 뒤에도 불편이 계속된다면 그 이유를 함께 검토해 경계를 조정하면 된다. 이처럼 서로의 필요를 확인하고 규칙을 고쳐 나갈 때 공공 공간은 비로소 모두의 것이 될 수 있다.',
          why:'用公园的同一个场景贯穿三问，先写两方需求，再用「禁球」说明规则一致也会有不平等的影响，最后让分区、时段、居民参与和试行反馈一一回应问题。',
          hint:'写出冲突双方的具体需要。中段检验一条看似公平的规定，再提出可执行的调整方法。'
        }
      ]
    },
    {
      name:'数字社会',
      tasks:[
        {
          title:'征集照片', heading:'졸업 사진전 안내',
          body:'안녕하십니까? 한국어학당 학생회입니다.\n졸업을 기념하여 사진전을 열려고 합니다. 전시할 사진이 아직 부족합니다. 학당에서 찍은 사진이 있으시면 이번 금요일까지 학생회 이메일로 ( ㉠ ). 보내실 때는 사진의 제목도 함께 적어 주십시오. 제목이 없는 사진은 전시할 수 없으니 잊지 말고 꼭 ( ㉡ ).',
          model:['보내 주시기 바랍니다','제목을 적어 주십시오'],
          why:['이메일로 表示发送途径。通知用 보내 주시기 바랍니다，或 보내 주십시오。','标题缺失会导致无法参展。末句再提醒一次，写清对象 제목，保持敬语。'],
          hint:'学生会面向全校发通知。前后分别是什么动作？两句的语气要一致。'
        },
        {
          title:'辨析因果',
          body:'휴대 전화 화면이 밝을수록 글자를 읽기에 좋다고 여기는 사람이 많다. 하지만 어두운 곳에서 화면이 너무 밝으면 주변과 화면의 밝기 차이가 커져 눈이 쉽게 ( ㉠ ). 따라서 밤에 불을 끈 방에서 휴대 전화를 사용할 때에는 낮에 야외에서 사용할 때보다 화면의 밝기를 ( ㉡ ).',
          model:['피로해진다','낮추는 것이 좋다'],
          why:['눈이 是主语。피로해진다 表示眼睛进入疲劳状态，也可写 피곤해진다。','따라서 表示建议来自上文。밝기를 带宾语助词，要用及物动词 낮추다，勿用 낮아지다。'],
          hint:'找 하지만 和 따라서。结尾一句是对照白天条件提出的建议。'
        },
        {
          title:'电子书借阅', heading:'미래시 도서관 전자책 이용률 변화',
          source:'미래시 도서관 회원 조사', unit:'%', metric:'연령대별 전자책 이용률',
          groups:['2020년','2024년'], values:[['20대',42,60],['40대',30,52],['60대',10,40]],
          details:[['이용률의 의미','전체 회원 중 해당 연도에 전자책을 빌린 회원의 비율 (연령대별)'],['60대 증가 원인','스마트폰 교육 확대 · 큰 글씨 기능 도입']],
          model:'미래시 도서관이 회원을 대상으로 조사한 결과 2020년부터 2024년까지 세 연령대 모두 전자책 이용률이 상승했다. 20대의 이용률은 42%에서 60%로, 40대의 이용률은 30%에서 52%로 높아졌다. 같은 기간 60대의 이용률은 10%에서 40%로 30%포인트 올라 세 집단 중 상승 폭이 가장 컸다. 60대의 이용률이 크게 높아진 이유는 스마트폰 교육이 확대되고 전자책에 큰 글씨 기능이 도입되었기 때문이다.',
          why:'60 多岁组的使用率最低，升幅却最大。10% 到 40% 增加 30 个百分点，用 30%포인트。两个原因只解释 60대，不能扩大到所有年龄组。',
          hint:'分别比较使用率和上升幅度。最后交代原因针对哪个年龄组。'
        },
        {
          title:'算法推荐', heading:'맞춤형 추천 서비스의 영향과 이용 방안',
          body:'인터넷에서 이용자의 과거 기록을 바탕으로 그가 좋아할 만한 정보를 골라 주는 맞춤형 추천 서비스가 널리 쓰이고 있다.',
          bullets:['맞춤형 추천 서비스는 이용자에게 어떤 도움을 주는가?', '추천된 정보에만 의존하면 어떤 문제가 생길 수 있는가?', '이러한 문제를 줄이기 위해 이용자와 서비스 제공자는 각각 어떻게 해야 하는가?'],
          model:'온라인 서점에서 책을 살 때 제목이나 저자를 정확히 알지 못하면 원하는 책을 찾기 어렵다. 이때 이전에 구입한 책을 바탕으로 비슷한 책을 골라 주는 서비스가 있으면 검색에 들이는 시간을 줄일 수 있다. 아직 잘 알려지지 않은 신인 작가의 작품이라도 자신의 취향과 맞으면 추천 목록을 통해 만날 수 있다는 점도 매력적이다.\n그런데 이용자가 이 목록에만 의존할 경우 선택의 폭은 오히려 좁아질 수 있다. 예를 들어 한 가지 관점에서 환경 문제를 다룬 책을 몇 권 읽었다고 하자. 서점이 이런 기록을 근거로 같은 주장을 담은 책만 계속 소개한다면 독자는 다른 의견이 있다는 사실조차 모를 수 있다. 결국 판매를 위해 선별된 정보의 일부를 사회 전체의 의견으로 오해하게 되는 것이다.\n이를 막으려면 이용자는 가끔 추천 목록에서 벗어나 주제별로 직접 책을 찾아볼 필요가 있다. 특히 논란이 많은 사안일수록 반대 입장에 있는 사람의 글까지 읽어 보는 습관을 들이는 것이 좋다. 한편 서비스 제공자는 어떤 기록이 추천 결과에 영향을 미쳤는지 이용자가 확인할 수 있도록 해야 한다. 선물용으로 산 책처럼 취향과 무관한 기록을 쉽게 제외할 수 있게 하는 것도 한 방법이다. 이처럼 추천 기준을 이해하고 스스로 조절할 수 있을 때 이용자는 선택의 주도권을 잃지 않으면서 기술이 주는 편리함을 누릴 수 있다.',
          why:'以网上书店为例，解释节省时间的机制，再把「只看到部分信息」推到「误以为是社会共识」。末段分别写用户的主动检索和平台的推荐控制功能。',
          hint:'最后一问有两个主体。给双方各提出一项具体行动，并说明怎样缓解第二问的问题。'
        }
      ]
    },
    {
      name:'学习与成长',
      tasks:[
        {
          title:'寻物启事', heading:'파란색 수첩을 찾습니다',
          body:'어제 오후 다섯 시쯤 학생 식당에서 파란색 수첩을 ( ㉠ ). 겉표지에 제 이름이 적혀 있습니다. 중요한 메모가 많아서 꼭 찾고 싶습니다. 혹시 제 수첩을 보신 분은 아래 전화번호로 ( ㉡ ).\n연락처  010-0000-0000',
          model:['잃어버렸습니다','연락해 주십시오'],
          why:['어제 说明已发生。丢失物品要用过去式 잃어버렸습니다，注意与 잊어버리다（忘记）区别。','보신 분은 是潜在的拾获者。用 연락해 주시면 감사하겠습니다 也能礼貌请求对方联系。'],
          hint:'由标题判断是失物者还是拾获者发的帖。注意 어제 和 보신 분은。'
        },
        {
          title:'解释方法',
          body:'새로 배운 내용을 혼자 읽을 때에는 다 이해한 것처럼 느껴진다. 그러나 막상 그 내용을 친구에게 설명하려고 하면 말문이 막히는 경우가 있다. 이는 눈으로 여러 번 읽어 익숙해진 내용을 완전히 이해했다고 ( ㉠ ) 때문이다. 따라서 공부를 마친 후에는 책을 덮고 배운 내용을 자신의 말로 직접 ( ㉡ ).',
          model:['착각하기','설명해 보는 것이 좋다'],
          why:['题面保留了 때문이다，空格需以 -기 结尾。착각하기 때문이다 指出把熟悉误当成了理解。','따라서 引出学习建议。用 -아/어 보다 表示尝试，用 -는 것이 좋다 收束。'],
          hint:'㉠ 后面还有 때문이다，注意名词化。㉡ 要用建议的口吻。'
        },
        {
          title:'讲座参与', heading:'한빛시 평생학습관 강좌 참여자 수 변화',
          source:'한빛시 평생학습관 통계', unit:'명', metric:'수업 방식별 참여자 수',
          groups:['대면','온라인'], values:[['2021년',800,200],['2024년',600,900]],
          details:[['온라인 참여 증가 원인','녹화 강의 제공 · 강좌 종류 확대'],['대면 강좌 활성화 대책','실습 중심 강좌 신설 예정']],
          model:'한빛시 평생학습관 통계에 따르면 대면 강좌 참여자 수는 2021년 800명에서 2024년 600명으로 감소하였다. 반면 온라인 강좌 참여자 수는 같은 기간 200명에서 900명으로 늘어나 대면 강좌 참여자 수를 넘어섰다. 이러한 변화는 녹화 강의를 제공하고 온라인 강좌의 종류를 늘려 선택의 폭을 넓힌 데 따른 것이다. 한편 학습관은 대면 강좌 참여를 늘리기 위해 실습 중심의 강좌를 새로 개설할 예정이다.',
          why:'先写线下减少，再以 반면 对照线上增加及反超。原因对应线上，措施对应线下。새로 개설할 예정이다 表示尚未实施。',
          hint:'要体现两组趋势方向相反。留意增长的原因跟未来的措施各属于哪种授课方式。'
        },
        {
          title:'团队评价', heading:'공동 과제에서의 공정한 평가',
          body:'학교나 직장에서 여러 사람이 하나의 과제를 함께 수행하는 경우가 많다. 과제를 마친 후 구성원들을 어떻게 평가할 것인지를 두고 다양한 의견이 있다.',
          bullets:['여러 사람이 과제를 함께 수행하면 어떤 장점이 있는가?', '공동 과제의 최종 결과만으로 구성원을 평가하면 어떤 문제가 생기는가?', '구성원을 공정하게 평가하기 위해 어떤 방법을 활용할 수 있는가?'],
          model:'혼자서는 해결하기 어려운 문제도 서로 다른 경험을 가진 사람들이 모이면 의외로 쉽게 풀리곤 한다. 예를 들어 학생들이 관광 안내 지도를 만든다고 하자. 지역 사정에 밝은 학생이 여행 코스를 짜고 그림을 잘 그리는 학생이 그 길을 알기 쉽게 표시하면 짧은 시간 안에 유용한 지도를 완성할 수 있다. 또 서로의 작업을 검토하는 과정에서 혼자라면 놓쳤을 오류도 발견할 수 있다.\n그러나 완성된 지도만 보고 모든 학생에게 같은 점수를 준다면 정작 애써 자료를 모은 학생은 불만을 품게 될 것이다. 맡은 일을 하지 않아도 좋은 점수를 받을 수 있다는 사실을 알게 된 학생은 다음에도 동료에게 일을 미룰 가능성이 크다. 그렇다고 결과물에 각자의 이름을 붙여 따로 점수를 매기면 친구의 실수를 바로잡아 주는 등 눈에 잘 띄지 않는 기여를 놓치게 된다.\n따라서 과제를 시작하기 전에 결과의 완성도뿐 아니라 역할을 다한 정도와 협력 과정도 평가한다는 점을 분명히 알려야 한다. 과제 수행 중에는 구성원들이 돌아가며 회의 내용을 짧게 기록하도록 하면 좋다. 교사는 이 기록을 토대로 각자 어떤 어려움을 겪었고 누가 이를 해결하는 데 도움을 주었는지 확인할 수 있다. 마지막으로 기록에서 빠진 부분이 없는지 당사자에게 설명할 기회를 준다면 공동의 성과를 인정하면서도 개인의 노력을 공정하게 평가할 수 있을 것이다.',
          why:'每段都围绕制作地图，举证团队分工的好处、只评成品的弊端和过程评价的操作方法。追加「只按署名评分也有盲点」，让转折有深度。',
          hint:'思考个人贡献和合作成果怎样分别体现。用具体例子说明为什么只评成品会有问题。'
        }
      ]
    }
  ];

  const numbers = [51,52,53,54];
  const formats = {
    51:{label:'实用文填空', mins:4, points:10},
    52:{label:'说明文填空', mins:4, points:10},
    53:{label:'图表说明', mins:12, points:30, min:200, max:300},
    54:{label:'议论文', mins:30, points:50, min:600, max:700}
  };
  const key = 'hanteum_writing_pbt_v1';
  const duration = 50 * 60000;
  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(key));
      if (data && papers[data.set] && numbers.includes(data.q) && data.drafts && Array.isArray(data.history)) return data;
    } catch {}
    return {set:0, q:51, drafts:{}, history:[], exam:null};
  }
  const book = load();
  let root, timer, review, historyOpen = false, saved = true;
  const qTask = (set, q) => papers[set].tasks[q - 51];
  const blank = q => q < 53 ? ['',''] : [''];
  const practice = () => book.drafts[book.set] || (book.drafts[book.set] = {});
  const current = () => book.exam || review || {set:book.set, answers:practice()};
  const present = a => !!a?.some(s => s.trim());
  const complete = a => !!a?.every(s => s.trim());
  const count = text => Array.from(text.normalize('NFC').replace(/[\r\n]/g, '')).length;
  const minutes = ms => {
    const s = Math.max(0, Math.ceil(ms/1000));
    return [Math.floor(s/60), s%60].map(n => String(n).padStart(2,'0')).join(':');
  };
  const date = stamp => new Date(stamp).toLocaleString('zh-CN',{month:'numeric', day:'numeric', hour:'2-digit',minute:'2-digit',hour12:false});
  const button = (action,text,cls='',args='') => `<button type="button" class="wr-btn ${cls}" data-wr="${action}" ${args}>${text}</button>`;
  function save() {
    const before = saved;
    try {
      localStorage.setItem(key, JSON.stringify(book));
      saved = true;
    } catch {
      saved = false;
      if (before) showTinyNotice('本机保存失败，请先复制你的作答。');
    }
    const note = root?.querySelector('#wr-save');
    if (note) note.textContent = saveNote();
  }
  function saveNote() {
    return saved ? '仅自动保存至此浏览器，不参与云同步' : '未能保存，请复制作答后再离开';
  }
  function rubric(q) {
    if (q < 53) return ['㉠','㉡'].map(mark=>[mark,5,'意思符合语境，接续、敬语和拼写恰当']);
    return [
      ['内容与任务', q === 53 ? 7 : 12, q === 53 ? '趋势、数字、单位和补充信息齐全，无主观评价' : '回应全部三问，论据具体，观点清楚'],
      ['篇章结构', q === 53 ? 7 : 12, q === 53 ? '先交代调查背景，再比较数据并说明原因' : '分段合理，因果、转折、结论衔接自然'],
      ['语言运用', q === 53 ? 16 : 26, '使用书面语，词汇和句型多样，助词、空格与拼写准确']
    ];
  }
  function subtotal(item, questions = Object.keys(item.answers).map(Number)) {
    let total = 0;
    for (const q of questions) {
      const values = item.scores[q] || [];
      for (const [i,[,max]] of rubric(q).entries()) {
        if (!Number.isInteger(values[i]) || values[i]<0 || values[i]>max) return null;
        total += values[i];
      }
    }
    return total;
  }
  function summary() {
    const tasks = new Set();
    for (const item of book.history) {
      for (const [q,values] of Object.entries(item.answers)) {
        if (complete(values) || (item.paper && subtotal(item,[Number(q)])!==null)) tasks.add(item.set + '-' + q);
      }
    }
    const latest = book.history.find(item=>item.exam && subtotal(item)!==null);
    return {completed:tasks.size,total:papers.length*4,activeExam:!!book.exam && book.exam.end > Date.now(), latestScore:latest ? subtotal(latest) : null};
  }

  // Heights are relative to a common zero baseline, including for grouped bars.
  function chart(t) {
    const highest = t.unit==='%' ? 100 : Math.max(...t.values.flatMap(v=>v.slice(1)));
    return `<figure class="wr-chart">
      <figcaption><strong>${t.heading}</strong><small>${t.source} · 단위 ${t.unit}</small></figcaption>
      <div>${t.metric}</div>
      ${t.groups.length>1 ? `<div class="wr-key">${t.groups.map((g,i)=>`<span><i class="wr-color${i}"></i>${g}</span>`).join('')}</div>` : ''}
      <div class="wr-plot">${t.values.map(([label,...values])=>`<div>
        <div class="wr-bars">${values.map((v,i)=>`<div class="wr-color${i}" style="height:${100*v/highest}%"><b>${v}${t.unit==='%'?'%':''}</b></div>`).join('')}</div>
        <strong>${label}</strong></div>`).join('')}</div>
      <dl>${t.details.map(([name,value])=>`<div><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl>
    </figure>`;
  }
  function prompt(set,q) {
    const t = qTask(set,q);
    const instruction = q<53 ? '㉠과 ㉡에 들어갈 말을 각각 한 문장으로 쓰십시오.' :
      q===53 ? '다음 자료를 참고하여 200~300자로 글을 쓰십시오. 단, 글의 제목을 쓰지 마십시오.' :
      `다음을 읽고 ‘${t.heading}’에 대해 자신의 생각을 600~700자로 쓰십시오. 단, 문제를 그대로 옮겨 쓰지 마십시오.`;
    return `<div lang="ko" class="wr-task">
      <p class="wr-instruction">${q}. ${instruction} (${formats[q].points}점)</p>
      ${q===53 ? chart(t) : `<div class="wr-passage">
        ${q===51?`<h4>${t.heading}</h4>`:''}
        <p>${t.body.replace(/\( (㉠|㉡) \)/g,'<span class="wr-hole">(　$1　)</span>')}</p>
        ${q===54?`<ul>${t.bullets.map(b=>`<li>${b}</li>`).join('')}</ul>`:''}
      </div>`}
    </div>`;
  }

  function printPaper() {
    const set = book.set;
    const node = document.createElement('div');
    node.id = 'wr-print';
    const sheet = q => {
      const type = formats[q];
      const lines = q<53 ? ['㉠','㉡'].map(mark=>`<p class="wr-print-blank">${mark}</p>`).join('')
        : `<div class="wr-grid">${Array.from({length:type.max},(_,i)=>`<div>${(i+1)%100===0?`<span>${i+1}</span>`:''}</div>`).join('')}</div>`;
      return `<article>${prompt(set,q)}${lines}</article>`;
    };
    node.innerHTML = [[51,52],[53],[54]].map((qs,i)=>`<section>
      <div class="wr-print-title">한틈　TOPIK II 쓰기 · 모의 연습 ${'ABC'[set]}　${i+1} / 3<span>50분 · 100점　　 이름 __________________</span></div>
      ${qs.map(sheet).join('')}
      ${i===0?'<aside class="wr-plan">54번 개요 작성용 메모 · 채점 대상 아님<div></div><div></div><div></div><div></div><div></div></aside>':''}
    </section>`).join('');
    document.getElementById('wr-print')?.remove();
    document.body.append(node);
    window.addEventListener('afterprint',()=>node.remove(),{once:true});
    window.print();
  }

  function field(q,values) {
    return `<div class="wr-fields">${values.map((value,i)=>`<label>
      <span>${q<53 ? ['㉠','㉡'][i] : '韩文作答'}</span>
      <textarea lang="ko" rows="${q<53?2:q===53?8:12}" data-wr-answer="${i}" spellcheck="false" autocapitalize="off" autocomplete="off"
        placeholder="${q<53?'只写需要补充的内容':'여기에 답안을 쓰십시오.'}">${esc(value)}</textarea>
    </label>`).join('')}</div>`;
  }
  function meter(q,values) {
    if (q<53) return `已填写 ${values.filter(v=>v.trim()).length} / 2 空`;
    const {min,max} = formats[q], n = count(values[0]);
    const label = n<min ? `还差 ${min-n} 字` : n>max ? `超出 ${n-max} 字` : '字数达标';
    return `<div class="wr-meter"><strong>${n} 字</strong> · ${min}–${max} 字<span class="${n>max?'wr-alert':''}">${label}</span></div>
      <progress aria-label="作答字数" max="${max}" value="${n}"></progress>
      <small>含空格和标点，不计换行。纸笔考试以实际占格为准。</small>`;
  }
  function feedback(q,t,values) {
    const findings = [];
    const normalized = s=>s.normalize('NFC').trim().replace(/[.!?。？！]+$/,'');
    if (q<53) {
      values.forEach((value,i)=>{
        const mark=['㉠','㉡'][i];
        const text=value.trim();
        const tip=!text ? '此空未作答。' : !/[가-힣]/.test(text) ? '请使用韩文作答。' :
          normalized(text)===normalized(t.model[i]) ? '与示例用语一致。' :
          '措辞与示例不同。其他答案也可能成立，请结合上下文核对。';
        findings.push(mark+' '+tip);
      });
    } else {
      const text=values[0].trim(), {min,max}=formats[q], n=count(values[0]);
      if (!text) return ['此题未作答。先按下面的结构列出提纲，再限时重写。'];
      findings.push(`作答 ${n} 字，${n<min?'还差 '+(min-n)+' 字，检查有无漏答。':n>max?'多了 '+(n-max)+' 字，请删去重复表述。':'在题目要求的字数范围内。'}`);
      if (!/[가-힣]/.test(text)) findings.push('未检测到韩文，请用韩文完整作答。');
      if (/(?:요|습니다|입니다|합니다|됩니다)(?:[.?!。]|$)/m.test(text)) findings.push('发现可能的敬体句尾。请检查是否应改为书面语，例如 증가했습니다 → 증가했다。');
      if (q===53) {
        const numbersSeen = text.match(/\d+/g) || [];
        const missing = t.values.flatMap(row=>row.slice(1)).filter(v=>!numbersSeen.includes(String(v)));
        if (missing.length) findings.push(`未找到这些图表数字 ${missing.join('、')}。如用了概括或韩文数字，请核对趋势与单位。`);
      } else if (!/\n/.test(text)) findings.push('尚未分段。可让每段回应一个问题，段间用 연결 표현 衔接。');
    }
    return findings;
  }
  function reviewTask(q,values) {
    const t=qTask(review.set,q), scores=review.scores[q] || [];
    const model = q<53 ? t.model : [t.model];
    return `<div class="wr-paper">
      ${review.paper&&!present(values)?'<p class="wr-muted">请对照纸上的作答逐项自评。</p>':`<h3>${review.paper?'手写稿':'我的作答'}</h3>
      ${values.map((v,i)=>`<p class="wr-answer" lang="ko">${q<53?['㉠　','㉡　'][i]:''}${esc(v) || '—'}</p>`).join('')}
      <ul class="wr-feedback">${feedback(q,t,values).map(line=>`<li>${line}</li>`).join('')}</ul>`}
      <h3>参考写法${q>=53?' · '+count(t.model)+' 字':''}</h3>
      ${q<53?button('listen','▶ 听完整例文'):''}
      ${model.map((m,i)=>`<p class="wr-model" lang="ko">${q<53?['㉠　','㉡　'][i]:''}${m}</p>
          <p class="wr-explain">${q<53?t.why[i]:t.why}</p>`).join('')}
      <h3>对照自评 <span id="wr-subtotal">${subtotal(review,[q]) ?? '—'} / ${formats[q].points}</span></h3>
      <p class="wr-muted">按每项上限填入整数，未作答计 0 分。文字检查只作提示，分数由你或老师评定。</p>
      ${rubric(q).map(([label,max,desc],i)=>`<label class="wr-score">
        <span><b>${label}</b><small>${desc}</small></span>
        <input type="number" data-wr-score="${i}" aria-label="${label}自评" inputmode="numeric" min="0" step="1" max="${max}" placeholder="—" value="${Number.isInteger(scores[i])?scores[i]:''}" ${review.paper||values[q<53?i:0].trim()?'':'disabled'}> / ${max}
      </label>`).join('')}
      <div id="wr-ai" class="wr-ai"></div>
      ${review.paper&&present(values)?button('rescan','重新拍手写稿'):''}
      <div class="wr-actions">
        ${button('rewrite','重新练习')}
        ${review.exam && q<54 ? button('next','下一题自评 →','wr-primary') : button('history','查看记录','wr-primary')}
      </div>
    </div>`;
  }

  function history() {
    return `<div class="wr-paper">
      <div class="wr-row"><h3>写作记录</h3>${button('practice','返回练习')}</div>
      <p class="wr-muted">本机保留最近 60 次提交。点击记录可查看原稿、范文及修改自评分。</p>
      ${book.history.length ? book.history.map((item,i)=>`<button type="button" class="wr-record" data-wr="review" data-index="${i}">
        <span><b>${'ABC'[item.set]} 卷 · ${item.exam ? '整卷模考' : Object.keys(item.answers)[0]+' 题 · '+qTask(item.set,Number(Object.keys(item.answers)[0])).title}</b>
        <small>${date(item.at)}${item.paper?' · 手写卷':item.exam?' · '+minutes(item.elapsed)+(item.timedOut?' 到时交卷':''):''}</small></span>
        <span>${subtotal(item) === null?'待自评':'自评 '+subtotal(item)+' / '+(item.exam?100:formats[Object.keys(item.answers)[0]].points)}　›</span>
      </button>`).join('') : '<p class="wr-empty">提交练习或模考后，可在这里回顾。</p>'}
    </div>`;
  }

  function top() {
    const {set}=current();
    const label = `${'ABC'[set]} 卷 · ${papers[set].name}`;
    if (book.exam) return `<div class="wr-row wr-timed">
      <b>${label}</b>
      <div class="wr-actions"><strong id="wr-time" role="timer">${minutes(book.exam.end-Date.now())}</strong>${button('submit','交卷','wr-primary')}</div>
    </div>`;
    if (review) return `<div class="wr-row">
      <div><h3>${label} · ${review.exam?'模考复盘':'单题复盘'}</h3>
      <small>${date(review.at)}${review.paper?' · 手写卷':review.exam?' · 用时 '+minutes(review.elapsed)+(review.timedOut?' · 已到时交卷':''):''} · 自评 <b id="wr-total">${subtotal(review) ?? '—'} / ${review.exam?100:formats[book.q].points}</b></small></div>
      <div class="wr-actions">${button('history','记录')}${button('practice','返回练习')}</div>
    </div>`;
    return `<div class="wr-row">
      <div class="wr-actions">
        <select id="wr-set" aria-label="选择写作模拟卷">${papers.map((p,i)=>`<option value="${i}" ${i===set?'selected':''}>${'ABC'[i]} 卷 · ${p.name}</option>`).join('')}</select>
        ${button('history','记录')}
      </div>
      <div class="wr-actions">${button('print','打印手写卷')}${button('paper','手写自评')}${button('start','50 分钟模考','wr-primary')}</div>
    </div>`;
  }
  function nav() {
    const {answers}=current();
    const qs=review?numbers.filter(q=>review.answers[q]):numbers;
    return qs.length===1 ? '' : `<div class="wr-nav">${qs.map(q=>
      `<button type="button" data-wr="go" data-q="${q}" aria-pressed="${book.q===q}">
        <b>${q}</b> ${formats[q].label}<i id="wr-indicator-${q}">${indicator(q,answers[q])}</i>
      </button>`).join('')}</div>`;
  }
  function indicator(q,answers) {
    if (review) return subtotal(review,[q])!==null?'✓':'';
    return complete(answers)?'✓':present(answers)?'•':'';
  }

  function render(scroll=false) {
    const {set,answers}=current(), q=book.q;
    root.style.setProperty('--wr-offset',(document.querySelector('header')?.offsetHeight || 0)+'px');
    const values=answers[q] || blank(q);
    const t=qTask(set,q), format=formats[q];
    const editor = `<div class="wr-paper">
      <div class="wr-row"><h3>答题区</h3>${!book.exam ? '<span class="wr-muted">建议 '+format.mins+' 分钟</span>':''}</div>
      ${field(q,values)}
      <div id="wr-count">${meter(q,values)}</div>
      <div class="wr-actions wr-end">
        ${book.exam ? (q>51?button('prev','上一题'):'') + (q<54?button('next','下一题 →','wr-primary'):button('submit','交卷','wr-primary')) :
          button('submit','提交并对照范文','wr-primary')}
      </div>
      ${book.exam?'':'<div id="wr-scan" class="wr-ai"></div>'}
    </div>`;
    root.innerHTML = `<div class="wr-wrap">
      ${historyOpen ? history() : `
      ${top()}
      ${!review ? `<p class="wr-muted">${book.exam?'写作模考中，离开本页仍会计时，到时自动交卷。':'TOPIK II 纸笔写作 · 原创模拟题 · 4 题共 100 分'}</p>` : ''}
      ${nav()}
      <div class="wr-columns">
        <div class="wr-paper">
          <div class="wr-row"><h3>${book.exam ? format.label : t.title}</h3><strong class="wr-points">${format.points} 分</strong></div>
          ${prompt(set,q)}
          ${book.exam || review ? '' : `<details><summary>解题提示</summary><p>${t.hint}</p></details>`}
        </div>
        ${review ? reviewTask(q,values) : editor}
      </div>`}
      <small id="wr-save">${saveNote()}</small>
    </div>`;
    if (scroll) root.scrollIntoView({behavior:'instant',block:'start'});
    offerAI();
  }

  // The AI teacher marks what was written here. Its scores are only a proposal: the
  // learner takes them over with a button, or not at all.
  function offerAI() {
    const photo=root.querySelector('#wr-scan'), el=root.querySelector('#wr-ai'), number=book.q;
    // Practice on paper: the typed-out photo becomes the draft, and is handed in like any other.
    if (photo) AiUI.scan(photo,{blanks:blank(number).length,fill(parts){
      if (present(practice()[number]) && !confirm('用手写稿取代现在打好的作答？')) return;
      practice()[number]=parts;save();render();root.querySelector('textarea').focus();}});
    if (!el || !review) return;
    const item=review, q=book.q, t=qTask(item.set,q), answer=item.answers[q];
    if (!present(answer)) {
      // A whole paper written by hand has no text yet, so its photo comes first.
      if (item.paper) AiUI.scan(el,{blanks:blank(q).length,fill(parts){
        item.answers[q]=parts;(item.scan??={})[q]=Date.now();
        save();if (review===item && book.q===q) render();
      }});
      return;
    }
    const chart=q===53 ? {heading:t.heading,source:t.source,unit:t.unit,measure:t.metric,groups:t.groups,values:t.values,details:t.details} : null;
    AiUI.essay(el,{
      at:item.at, q, scan:item.scan?.[q], title:t.title, answer, model:t.model, count:answer.map(count),
      prompt:chart ? {task:'Report the data in 200 to 300 characters',chart} : {heading:t.heading||'',text:t.body,questions:t.bullets||[]},
      rubric:rubric(q).map(([name,maximum,wants])=>({name,maximum,wants}))
    },scores=>{
      item.scores[q]=rubric(q).map((_,i)=>answer[q<53?i:0].trim() ? scores[i] : 0);
      save();
      if (review===item && book.q===q) render();
    });
  }
  function record() {
    return book.history.slice(0,12).flatMap(item=>Object.keys(item.answers).map(Number).map(q=>({
      task:q, date:new Date(item.at).toLocaleDateString('sv-SE'), own_score:subtotal(item,[q]), of:formats[q].points,
      ...(q>52&&!item.paper&&{characters:count(item.answers[q][0])})
    }))).slice(0,16);
  }

  let visible = false;
  function archive(timedOut=false,paper=false) {
    const {set,answers} = current();
    const now=Date.now(), exam=book.exam;
    const qs = exam || paper ? numbers : [book.q];
    review = {
      at:exam ? Math.min(now,exam.end) : now,
      elapsed:exam ? Math.min(duration,Math.max(0,now-exam.start)) : 0,
      exam:!!exam || paper, paper, set, timedOut,
      answers:Object.fromEntries(qs.map(q=>[q,paper ? blank(q) : (answers[q] || blank(q)).slice()])),
      scores:{}
    };
    for (const q of qs) {
      review.scores[q]=rubric(q).map((_,i)=>paper || review.answers[q][q<53?i:0].trim() ? null : 0);
    }
    book.history.unshift(review);
    book.history.length=Math.min(book.history.length,60);
    book.exam=null;
    clearInterval(timer);
    if (exam || paper) book.q=51;
    save();
    if (visible) render(true);
  }
  // Calculate against an absolute deadline, even after a refresh or backgrounding.
  function expire() {
    if (!book.exam || Date.now()<book.exam.end) return false;
    archive(true);
    return true;
  }
  function schedule() {
    clearInterval(timer);
    if (!book.exam || expire()) return;
    timer=setInterval(()=>{
      if (expire() || !visible) return;
      const el=root.querySelector('#wr-time');
      if (el && book.exam) {
        const left=book.exam.end-Date.now();
        el.textContent=minutes(left);
        el.classList.toggle('wr-alert',left<=5*60000);
      }
    },1000);
  }
  function submit() {
    if (book.exam) {
      const pending=numbers.filter(q=>!complete(book.exam.answers[q]));
      const agreed=confirm((pending.length?'第 '+pending.join('、')+' 题还未写完。':'')+'交卷后原稿将锁定，确定交卷吗？');
      if (!expire() && agreed) archive();
    } else {
      const values=practice()[book.q];
      if (!present(values)) {
        showTinyNotice('先写下你的答案，再对照范文。');
        root.querySelector('textarea').focus();
        return;
      }
      if (!complete(values) && !confirm('还有空格未填写，仍要提交吗？')) return;
      archive();
    }
  }
  function click(e) {
    const el=e.target.closest('[data-wr]');
    if (!el || expire()) return;
    const action=el.dataset.wr;
    if (review && action!=='listen') window.KoreanAudio?.stop();
    switch (action) {
      case 'start': {
        if (!confirm('开始 '+ 'ABC'[book.set]+' 卷 50 分钟写作模考？将使用空白答卷，保留平时草稿。计时无法暂停，到时自动交卷。')) return;
        const start=Date.now();
        book.q=51;
        book.exam={set:book.set,start,end:start+duration,answers:{}};
        schedule();
        break;
      }
      case 'print': return printPaper();
      case 'paper':
        if (confirm('已在纸上完成 '+ 'ABC'[book.set]+' 卷？将打开四题范文并新增手写自评记录。')) archive(false,true);
        return;
      case 'listen': {
        if (el.getAttribute('aria-pressed')==='true') {
          window.KoreanAudio?.stop();
          return;
        }
        const t=qTask(review.set,book.q);
        const text=t.body.replace('( ㉠ )',t.model[0]).replace('( ㉡ )',t.model[1])
          .split('연락처')[0].replace(/\s+/g,' ').trim();
        el.setAttribute('aria-pressed','true');
        el.textContent='■ 停止朗读';
        return Promise.resolve(speakKorean(text,true)).finally(()=>{
          el.setAttribute('aria-pressed','false');
          el.textContent='▶ 听完整例文';
        });
      }
      case 'submit': return submit();
      case 'go': book.q=Number(el.dataset.q); break;
      case 'prev': book.q--; break;
      case 'next': book.q++; break;
      case 'history': historyOpen=true; review=null; break;
      case 'review':
        historyOpen=false;
        review=book.history[Number(el.dataset.index)];
        book.q=Number(Object.keys(review.answers)[0]);
        break;
      case 'rewrite':
        if (present(book.drafts[review.set]?.[book.q]) && !confirm('清空本题草稿以便重写？已提交的原稿仍会保留在记录中。')) return;
        book.set=review.set;
        delete practice()[book.q];
        review=null;
        break;
      case 'rescan': review.answers[book.q]=blank(book.q); break;
      case 'practice': historyOpen=false; review=null; break;
      default:return;
    }
    save();
    render(true);
  }
  function input(e) {
    if (expire()) return;
    const el=e.target, q=book.q;
    if (el.matches('[data-wr-answer]')) {
      const {answers}=current(), values=answers[q] || (answers[q]=blank(q));
      values[Number(el.dataset.wrAnswer)]=el.value;
      root.querySelector('#wr-count').innerHTML=meter(q,values);
      root.querySelector('#wr-indicator-'+q).textContent=indicator(q,values);
    } else if (review && el.matches('[data-wr-score]')) {
      const scores=review.scores[q] || (review.scores[q]=[]);
      scores[Number(el.dataset.wrScore)]=el.validity.valid && el.value!=='' ? el.valueAsNumber : null;
      root.querySelector('#wr-subtotal').textContent=(subtotal(review,[q]) ?? '—')+' / '+formats[q].points;
      root.querySelector('#wr-total').textContent=(subtotal(review) ?? '—')+' / '+(review.exam?100:formats[q].points);
      const mark=root.querySelector('#wr-indicator-'+q);
      if (mark) mark.textContent=indicator(q);
    } else return;
    save();
  }

  function open(q) {
    if (!root) {
      root=document.getElementById('panel-writing');
      root.addEventListener('click',click);
      root.addEventListener('input',input);
      root.addEventListener('change',e=>{
        if (e.target.id==='wr-set') {
          book.set=Number(e.target.value);
          save();
          render();
        }
      });
    }
    const ended=expire();
    visible=true;
    if (!book.exam && !ended && numbers.includes(Number(q))) {
      review=null;
      historyOpen=false;
      book.q=Number(q);
      save();
    }
    render();
  }
  // Whitelist submitted answers, self-assessments and practice drafts. Never
  // include photos, AI feedback or an in-progress timed exam.
  function portable(data){
    const copy=src=>Object.fromEntries(numbers.flatMap(q=>{
      const a=src?.[q];
      return Array.isArray(a)&&a.length===blank(q).length&&a.every(x=>typeof x==='string')?[[q,a.slice()]]:[];
    }));
    const drafts={};
    for(let i=0;i<papers.length;i++){
      const part=copy(data?.drafts?.[i]);
      for(const q of numbers)if(!present(part[q]))delete part[q];
      if(Object.keys(part).length)drafts[i]=part;
    }
    const history=[];
    for(const r of (Array.isArray(data?.history)?data.history:[]).slice(0,60)){
      if(!Number.isSafeInteger(r?.at)||!Number.isInteger(r.set)||!papers[r.set])continue;
      const answers=copy(r.answers),qs=Object.keys(answers).map(Number);
      if(!qs.length||r.exam&&qs.length!==4)continue;
      const scores={},scan={};
      for(const q of qs){
        scores[q]=rubric(q).map(([,max],i)=>{
          const n=r.scores?.[q]?.[i];return Number.isInteger(n)&&n>=0&&n<=max?n:null;
        });
        if(Number.isSafeInteger(r.scan?.[q]))scan[q]=r.scan[q];
      }
      history.push({at:r.at,set:r.set,exam:!!r.exam,paper:!!r.paper,timedOut:!!r.timedOut,
        elapsed:Number.isFinite(r.elapsed)?Math.max(0,Math.min(duration,r.elapsed)):0,answers,scores,scan});
    }
    return {drafts,history};
  }
  const transfer={
    pack:()=>portable(book),
    plan(other,stage,recent){
      const x=portable(other);
      if(!x.history.length&&!Object.keys(x.drafts).length)return;
      const drafts=structuredClone(book.drafts);
      for(const [set,part] of Object.entries(x.drafts)){
        drafts[set]??={};
        for(const [q,a] of Object.entries(part))if(!present(drafts[set][q]))drafts[set][q]=a;
      }
      const history=recent(book.history,x.history,60,r=>r.set+'-'+r.at,r=>r.at);
      stage(key,{...book,drafts,history},()=>{book.drafts=drafts;book.history=history;});
    }
  };
  window.Writing={open,leave(){visible=false;},summary,record,transfer};
  document.addEventListener('visibilitychange',()=>{ if (!document.hidden) expire(); });
  schedule();
})();
