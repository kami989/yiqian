// 《一签》签文库、真实离线黄历推算（干支 / 建除十二神 / 冲煞）与 Mnemonica 莫妮卡牌序引擎

window.FORTUNE_DATA = (function () {
  // 等级划分：'top' (上上/上吉), 'mid' (中吉), 'bait' (中平/小凶/下下，适合诱导重摇)
  const slips = [
    // === 上上签 / 上吉 ===
    {
      tier: 'top',
      level: '上上签',
      title: '云开见月',
      poem: ['久候清风今夜来，', '拨云见月照心台。', '莫愁前路无知己，', '自有星河入梦怀。'],
      explain: '卡壳许久的事即将出现转机，今天直觉极准，顺着第一感觉走往往能撞见惊喜。'
    },
    {
      tier: 'top',
      level: '上上签',
      title: '锦鲤跃渊',
      poem: ['一池春水暖如烟，', '锦鲤乘风跃九天。', '万事俱全东风至，', '此时落子正当年。'],
      explain: '运势正处高点，平时不敢想的小愿望今天格外容易实现，适合大胆尝试新东西。'
    },
    {
      tier: 'top',
      level: '上上签',
      title: '鸿运当头',
      poem: ['春风得意马蹄轻，', '满目繁花处处晴。', '贵人相逢如旧识，', '一朝笑看百川平。'],
      explain: '今天的人缘和磁场出奇地好，身边可能会出现让你眼前一亮的人或灵感。'
    },
    {
      tier: 'top',
      level: '上上签',
      title: '妙手偶得',
      poem: ['有意栽花花未发，', '无心插柳柳成荫。', '莫问奇缘何处起，', '抬头恰见意中人。'],
      explain: '最好的结果往往藏在看似随意的决定里。不必刻意规划，随手一选皆是妙笔。'
    },
    {
      tier: 'top',
      level: '上吉',
      title: '顺水行舟',
      poem: ['轻舟已过万重山，', '两岸猿声笑语间。', '此后风平兼浪静，', '满载清欢自在还。'],
      explain: '那些烦心的小波折正在翻篇，接下来节奏会越来越顺，安心享受当下的松弛感。'
    },
    {
      tier: 'top',
      level: '上吉',
      title: '心想事成',
      poem: ['念念不忘必回响，', '点点微光聚星河。', '今日所求皆有应，', '清茶一盏话风波。'],
      explain: '你心里悄悄惦记的那件事，命运已经收到订单，正在派送途中，静候佳音。'
    },
    {
      tier: 'top',
      level: '上上签',
      title: '双喜临门',
      poem: ['喜鹊枝头报晓晴，', '好风送暖入窗棂。', '旧友新知同举杯，', '今朝万事皆称心。'],
      explain: '会有意料之外的小确幸接连发生，哪怕是一杯刚好合口味的饮品或一次巧遇。'
    },
    {
      tier: 'top',
      level: '上吉',
      title: '紫气东来',
      poem: ['晨光初破晓云开，', '瑞气盈门不请来。', '但守本心行正道，', '金玉满堂自然栽。'],
      explain: '偏财运和小运气都在抬头，今天做选择题时，别想太多，选最顺眼的那个。'
    },
    {
      tier: 'top',
      level: '上上签',
      title: '天作之合',
      poem: ['千帆过尽皆不是，', '唯此一枝最合心。', '莫道人间多偶然，', '冥冥之中早有音。'],
      explain: '有些数字与选择看似随机，其实冥冥中早已与你对齐。今天非常适合见证一点小奇迹。'
    },
    {
      tier: 'top',
      level: '上吉',
      title: '明珠出海',
      poem: ['沧海月明珠有泪，', '蓝田日暖玉生烟。', '埋藏久矣终露芒，', '今夕风光胜去年。'],
      explain: '你的闪光点正在被看见，哪怕是很小的细节，今天也会为你赢得意想不到的好感。'
    },
    {
      tier: 'top',
      level: '上吉',
      title: '竹报平安',
      poem: ['清风徐来竹影摇，', '万虑俱消暑气浇。', '莫羡他人灯火盛，', '自家窗前月正高。'],
      explain: '稳稳当当的好运气，没有大起大落，只有让人嘴角上扬的舒心与安宁。'
    },
    {
      tier: 'top',
      level: '上上签',
      title: '一鸣惊人',
      poem: ['潜龙在渊蓄势久，', '一朝风云化长虹。', '休言平淡无奇处，', '精彩全在转念中。'],
      explain: '接下来几分钟里，可能会有一个让你忍不住“哇”出声的瞬间，请拭目以待。'
    },

    // === 中吉 ===
    {
      tier: 'mid',
      level: '中吉',
      title: '微风拂面',
      poem: ['不疾不徐走一程，', '半山烟雨半山晴。', '人间至味是清欢，', '小满胜过万事全。'],
      explain: '平顺安稳的一天，不必追求满分，做到八十分就已经赢过大多数人啦。'
    },
    {
      tier: 'mid',
      level: '中吉',
      title: '柳暗花明',
      poem: ['山重水复疑无路，', '转角忽闻桂子香。', '换个角度看世界，', '处处皆是好风光。'],
      explain: '遇到小堵点别硬刚，换个思路或者问问旁边的人，答案往往近在眼前。'
    },
    {
      tier: 'mid',
      level: '中吉',
      title: '偷得浮生',
      poem: ['忙里偷闲饮一壶，', '清风明月不用租。', '世事纷繁且搁下，', '先顾眼前半日欢。'],
      explain: '今天非常适合慢下来照顾好自己的情绪，松弛感比焦虑更能带来好运。'
    },
    {
      tier: 'mid',
      level: '中吉',
      title: '细水长流',
      poem: ['涓涓细流汇江海，', '点滴耕耘终见收。', '不争一时风头劲，', '笑到最后方自由。'],
      explain: '慢就是快。你正在做的事情已经悄悄在积累势能，再多给它一点耐心。'
    },
    {
      tier: 'mid',
      level: '中吉',
      title: '偶遇知音',
      poem: ['萍水相逢一笑间，', '胜却人间万语千。', '若问今日何处乐，', '就在身边三尺前。'],
      explain: '今天的快乐不在远方，就在此时此刻你身边这群人里，好好聊两句吧。'
    },
    {
      tier: 'mid',
      level: '中吉',
      title: '小有收获',
      poem: ['春种一粟秋万颗，', '今日先尝第一鲜。', '莫嫌小利不足道，', '好运向来结伴连。'],
      explain: '会有一点小收获或好消息落袋，算是个不错的前菜，好戏还在后头。'
    },
    {
      tier: 'mid',
      level: '中吉',
      title: '松风听雨',
      poem: ['竹杖芒鞋轻胜马，', '一蓑烟雨任平生。', '心宽处处皆坦途，', '何须事事问输赢。'],
      explain: '心态稳了，运气自然跟着稳。今天适合做减法，把无关紧要的事通通放一放。'
    },
    {
      tier: 'mid',
      level: '中吉',
      title: '春风化雨',
      poem: ['好雨知时润无声，', '误会冰释笑相迎。', '一句话暖三冬寒，', '善意从来不独行。'],
      explain: '夸奖别人一句，或者给老朋友发条问候，今天会收到双倍的温暖回弹。'
    },

    // === 诱饵签：中平 / 小凶 / 下下 ===
    {
      tier: 'bait',
      level: '中平',
      title: '雾里看花',
      poem: ['半卷珠帘云未散，', '茶凉一半意犹阑。', '此签似有未尽意，', '不如再摇换新天。'],
      explain: '这支签火候还差了一点点，像刚泡开半分钟的茶——不满意的话，完全可以再摇一次！'
    },
    {
      tier: 'bait',
      level: '小凶',
      title: '水逆擦肩',
      poem: ['出门险些踩水洼，', '奶茶差点忘加冰。', '小劫不过风吹袖，', '换支好签立刻晴。'],
      explain: '哎呀，刚刚有一点点水逆路过！别留着这支，甩甩手机把坏运气摇走吧。'
    },
    {
      tier: 'bait',
      level: '中平',
      title: '差强人意',
      poem: ['风平浪静无大事，', '平平淡淡又一天。', '若嫌此签太无趣，', '再摇一次看奇缘。'],
      explain: '中规中矩、不好也不坏，有点像白开水。如果你想要点更有意思的运气，不妨重来！'
    },
    {
      tier: 'bait',
      level: '下下签',
      title: '诸事微卡',
      poem: ['外卖刚好堵路口，', '绿灯偏在眼前红。', '莫叹手气暂时背，', '否极泰来下一筒。'],
      explain: '抽到今天最稀有的“转运热身签”！老规矩：下下签不算数，赶紧再摇一次转运！'
    },
    {
      tier: 'bait',
      level: '中平',
      title: '时机未到',
      poem: ['花苞初结尚未开，', '清风犹在半山徘。', '心急难吃热豆腐，', '再摇一签好运来。'],
      explain: '刚才那下摇得太客气啦，签筒还没热身呢！用力一点再摇一次，大吉正在后头排队。'
    },
    {
      tier: 'bait',
      level: '小凶',
      title: '微有波澜',
      poem: ['衣角轻沾半点尘，', '无伤大雅莫伤神。', '旧签随手归筒去，', '下一签才是真命。'],
      explain: '有点小迷糊的签，容易忘东忘西。快把它放回签筒，换一支更顺心的吧！'
    },
    {
      tier: 'bait',
      level: '中平',
      title: '半糖微冰',
      poem: ['甜度刚刚差两分，', '微风吹皱半池春。', '若求今日更尽兴，', '再请灵签定乾坤。'],
      explain: '运势有点像忘了摇匀的奶茶，底下还沉着甜头呢——再摇一下就能摇出好彩头！'
    },
    {
      tier: 'bait',
      level: '下下签',
      title: '手气热身',
      poem: ['千签万签第一试，', '先把小雷全排光。', '莫道此签颜色浅，', '后头藏着满堂香。'],
      explain: '恭喜帮你把今天的坏运气提前消耗完啦！现在重新摇，剩下的全都是好签！'
    }
  ];

  // =========================================================================
  // 真实传统老黄历推算模块（依据《协纪辨方书》干支历、节气月建、建除十二神、十二值神）
  // =========================================================================
  const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  const ZODIACS = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];

  // 21世纪（2000-2099）十二节（小寒~大雪）寿星公式常数 C，用于精确界定干支月建
  // 索引 0=1月(小寒,起丑月1) ... 11=12月(大雪,起子月0)
  const JIE_C_21C = [
    5.4055, // 1月 小寒 -> 丑(1)
    3.87,   // 2月 立春 -> 寅(2)
    5.63,   // 3月 惊蛰 -> 卯(3)
    4.81,   // 4月 清明 -> 辰(4)
    5.52,   // 5月 立夏 -> 巳(5)
    5.678,  // 6月 芒种 -> 午(6)
    7.108,  // 7月 小暑 -> 未(7)
    7.5,    // 8月 立秋 -> 申(8)
    7.646,  // 9月 白露 -> 酉(9)
    8.318,  // 10月 寒露 -> 戌(10)
    7.438,  // 11月 立冬 -> 亥(11)
    7.18    // 12月 大雪 -> 子(0)
  ];

  // 建除十二神（十二直）及《协纪辨方书》传统宜忌
  const JIANCHU = [
    { name: '建日', yi: '出行、祈福、赴任、会友', ji: '动土、开仓、破土' },
    { name: '除日', yi: '除旧布新、沐浴、疗病、扫舍', ji: '远行、赴任、开市' },
    { name: '满日', yi: '祈福、开市、宴饮、纳财', ji: '动土、求医、栽种' },
    { name: '平日', yi: '修饰、涂泥、平治道途', ji: '祈福、破土、嫁娶' },
    { name: '定日', yi: '签约、订盟、宴客、裁衣', ji: '诉讼、远行、移徙' },
    { name: '执日', yi: '守成、签约、建构、捕获', ji: '开市、移徙、远行' },
    { name: '破日', yi: '破旧立新、求医、拆解、坏垣', ji: '嫁娶、签约、开市' },
    { name: '危日', yi: '祈福、安床、谨慎行事', ji: '登高、涉险、行船' },
    { name: '成日', yi: '开业、交易、赴约、成事', ji: '词讼、争执、兴讼' },
    { name: '收日', yi: '纳财、签约、收账、蓄势', ji: '动土、安葬、远行' },
    { name: '开日', yi: '开市、出行、会友、启新局', ji: '破土、安葬、诉讼' },
    { name: '闭日', yi: '休养生息、修造、静思收敛', ji: '开市、出行、求医' }
  ];

  // 黄道/黑道十二值神
  const TWELVE_GODS = [
    { name: '青龙', good: true },
    { name: '明堂', good: true },
    { name: '天刑', good: false },
    { name: '朱雀', good: false },
    { name: '金匮', good: true },
    { name: '天德', good: true },
    { name: '白虎', good: false },
    { name: '玉堂', good: true },
    { name: '天牢', good: false },
    { name: '玄武', good: false },
    { name: '司命', good: true },
    { name: '勾陈', good: false }
  ];

  // 子午月起申(8), 丑未起戌(10), 寅申起子(0), 卯酉起寅(2), 辰戌起辰(4), 巳亥起午(6)
  const QINGLONG_START_BY_MONTH_BRANCH = [8, 10, 0, 2, 4, 6, 8, 10, 0, 2, 4, 6];

  // 煞方：申子辰煞南，寅午戌煞北，亥卯未煞西，巳酉丑煞东
  const SHA_BY_BRANCH = ['南', '东', '北', '西', '南', '东', '北', '西', '南', '东', '北', '西'];

  function getJieDay(year, monthIndex0) {
    const y = year % 100;
    const leap = monthIndex0 <= 1 ? Math.floor((y - 1) / 4) : Math.floor(y / 4);
    return Math.floor(y * 0.2422 + JIE_C_21C[monthIndex0]) - leap;
  }

  function getTodayAlmanac(dateObj) {
    const d = dateObj || new Date();
    const year = d.getFullYear();
    const month = d.getMonth(); // 0..11
    const day = d.getDate();

    // 1. 精确日干支：锚定 2026-12-04 = 壬子日 (干8, 支0 -> 六十甲子序号 48)
    const utcTarget = Date.UTC(year, month, day);
    const utcAnchor = Date.UTC(2026, 11, 4);
    const diffDays = Math.round((utcTarget - utcAnchor) / 86400000);
    const dayCycle = ((48 + diffDays) % 60 + 60) % 60;
    const dayStemIdx = dayCycle % 10;
    const dayBranchIdx = dayCycle % 12;
    const dayGZ = STEMS[dayStemIdx] + BRANCHES[dayBranchIdx];

    // 2. 节气年柱（以立春为界）
    const lichunDay = getJieDay(year, 1);
    const ganZhiYear = (month < 1 || (month === 1 && day < lichunDay)) ? year - 1 : year;
    const yearCycle = ((ganZhiYear - 4) % 60 + 60) % 60;
    const yearStemIdx = yearCycle % 10;
    const yearBranchIdx = yearCycle % 12;
    const yearGZ = STEMS[yearStemIdx] + BRANCHES[yearBranchIdx];

    // 3. 节气月建（以每月“节”为界）
    const jieDayThisMonth = getJieDay(year, month);
    const solarMonthIndex = day >= jieDayThisMonth ? month : (month + 11) % 12;
    // 1月小寒后为丑月(1)，2月立春后为寅月(2) ... 12月大雪后为子月(0)
    const monthBranchIdx = (solarMonthIndex + 1) % 12;
    // 五虎遁推月干：甲己丙作首(2)，乙庚戊为头(4)，丙辛寻庚上(6)，丁壬壬位流(8)，戊癸甲寅求(0)
    const yinMonthStemIdx = ((yearStemIdx % 5) * 2 + 2) % 10;
    const monthsFromYin = (monthBranchIdx - 2 + 12) % 12;
    const monthStemIdx = (yinMonthStemIdx + monthsFromYin) % 10;
    const monthGZ = STEMS[monthStemIdx] + BRANCHES[monthBranchIdx];

    // 4. 建除十二神：(日支 - 月建 + 12) % 12
    const jianChuIdx = (dayBranchIdx - monthBranchIdx + 12) % 12;
    const jianChu = JIANCHU[jianChuIdx];

    // 5. 黄道/黑道十二值神
    const qingLongStart = QINGLONG_START_BY_MONTH_BRANCH[monthBranchIdx];
    const godIdx = (dayBranchIdx - qingLongStart + 12) % 12;
    const god = TWELVE_GODS[godIdx];

    // 6. 冲煞
    const clashBranchIdx = (dayBranchIdx + 6) % 12;
    const clashText = `冲${ZODIACS[clashBranchIdx]}煞${SHA_BY_BRANCH[dayBranchIdx]}`;

    // 7. 结合岁破/月破提示（若日支冲年支或冲月支，于忌中补充慎行提示）
    let yi = jianChu.yi;
    let ji = jianChu.ji;
    if (dayBranchIdx === (yearBranchIdx + 6) % 12 && !ji.includes('大事')) {
      ji = ji + '、大事宜慎';
    }

    return {
      yearGZ,
      monthGZ,
      dayGZ,
      ganZhiFull: `${yearGZ}年 ${monthGZ}月 ${dayGZ}日`,
      jianChu: jianChu.name,
      godName: god.name,
      godType: god.good ? '黄道' : '黑道',
      clashText,
      yi,
      ji,
      basisLabel: `${dayGZ}日 · ${jianChu.name} · ${god.name}${god.good ? '黄道' : '黑道'} · ${clashText}`
    };
  }

  // 中文大写数字 (1-52)
  const CN_NUMS = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖', '拾'];
  function toChineseFormal(n) {
    if (n <= 10) return CN_NUMS[n];
    if (n < 20) return '拾' + CN_NUMS[n - 10];
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    return CN_NUMS[tens] + '拾' + (ones === 0 ? '' : CN_NUMS[ones]);
  }

  // 扑克牌定义
  const SUITS = [
    { code: 'S', symbol: '♠', name: '黑桃', color: 'black' },
    { code: 'H', symbol: '♥', name: '红心', color: 'red' },
    { code: 'C', symbol: '♣', name: '梅花', color: 'black' },
    { code: 'D', symbol: '♦', name: '方块', color: 'red' }
  ];
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

  function formatCard(cardCode) {
    if (!cardCode || cardCode.length < 2) return null;
    const suitCode = cardCode[0].toUpperCase();
    const rank = cardCode.slice(1).toUpperCase();
    const suit = SUITS.find((s) => s.code === suitCode);
    if (!suit || !RANKS.includes(rank)) return null;
    return {
      code: suit.code + rank,
      suit: suit.symbol,
      suitName: suit.name,
      rank: rank,
      color: suit.color,
      label: suit.symbol + ' ' + rank,
      cnLabel: suit.name + rank
    };
  }

  function randomCardCode() {
    const s = SUITS[Math.floor(Math.random() * SUITS.length)].code;
    const r = RANKS[Math.floor(Math.random() * RANKS.length)];
    return s + r;
  }

  // =========================================================================
  // 仅使用 Juan Tamariz Mnemonica（莫妮卡牌序，1号 ♣4 ~ 52号 ♦9）
  // =========================================================================
  const MNEMONICA = [
    'C4','H2','D7','C3','H4','D6','SA','H5','S9','S2',
    'HQ','D3','CQ','H8','S6','S5','H9','CK','D2','HJ',
    'S3','S8','H6','C10','D5','DK','C2','H3','D8','C5',
    'SK','DJ','C8','S10','HK','CJ','S7','H10','DA','S4',
    'H7','D4','CA','C9','SJ','DQ','C7','SQ','D10','C6',
    'HA','D9'
  ];

  function getTopIndex(refCardCode, refMode) {
    if (!refCardCode) return 0;
    const idx = MNEMONICA.indexOf(refCardCode);
    if (idx === -1) return 0;
    if (refMode === 'top') return idx;
    return (idx + 1) % 52;
  }

  function getMnemonicaPosition(targetCardCode, refCardCode, refMode) {
    if (!targetCardCode) return null;
    const tIdx = MNEMONICA.indexOf(targetCardCode);
    if (tIdx === -1) return null;
    const topIdx = getTopIndex(refCardCode, refMode || 'bottom');
    return ((tIdx - topIdx + 52) % 52) + 1;
  }

  function getMnemonicaCardAt(pos, refCardCode, refMode) {
    if (!pos || pos < 1 || pos > 52) return null;
    const topIdx = getTopIndex(refCardCode, refMode || 'bottom');
    return MNEMONICA[(topIdx + pos - 1) % 52];
  }

  function getRotatedMnemonica(refCardCode, refMode) {
    const topIdx = getTopIndex(refCardCode, refMode || 'bottom');
    return MNEMONICA.slice(topIdx).concat(MNEMONICA.slice(0, topIdx));
  }

  return {
    slips,
    SUITS,
    RANKS,
    MNEMONICA,
    getTodayAlmanac,
    toChineseFormal,
    formatCard,
    randomCardCode,
    getMnemonicaPosition,
    getMnemonicaCardAt,
    getRotatedMnemonica
  };
})();
