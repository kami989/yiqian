// 签文数据库与扑克叠牌逻辑 (Offline-ready)

window.FORTUNE_DATA = (function () {
  // 等级划分：'top' (上上/上吉，适合最终命中), 'mid' (中吉/中平), 'bait' (中平/下下，适合诱导重摇)
  const slips = [
    // === 上上签 / 上吉 (适合作为命中签，情绪价值拉满，观众99%开心收下) ===
    {
      tier: 'top',
      level: '上上签',
      title: '云开见月',
      poem: ['久候清风今夜来，', '拨云见月照心台。', '莫愁前路无知己，', '自有星河入梦怀。'],
      explain: '卡壳许久的事即将出现转机，今天直觉极准，顺着第一感觉走往往能撞见惊喜。',
      yi: '信任直觉、主动赴约',
      ji: '过度谦虚、临阵退缩'
    },
    {
      tier: 'top',
      level: '上上签',
      title: '锦鲤跃渊',
      poem: ['一池春水暖如烟，', '锦鲤乘风跃九天。', '万事俱全东风至，', '此时落子正当年。'],
      explain: '运势正处高点，平时不敢想的小愿望今天格外容易实现，适合大胆尝试新东西。',
      yi: '大胆开口、奖励自己',
      ji: '自我设限、犹豫不决'
    },
    {
      tier: 'top',
      level: '上上签',
      title: '鸿运当头',
      poem: ['春风得意马蹄轻，', '满目繁花处处晴。', '贵人相逢如旧识，', '一朝笑看百川平。'],
      explain: '今天的人缘和磁场出奇地好，身边可能会出现让你眼前一亮的人或灵感。',
      yi: '多和朋友聊天、微笑',
      ji: '闷头生闷气、拒绝好意'
    },
    {
      tier: 'top',
      level: '上上签',
      title: '妙手偶得',
      poem: ['有意栽花花未发，', '无心插柳柳成荫。', '莫问奇缘何处起，', '抬头恰见意中人。'],
      explain: '最好的结果往往藏在看似随意的决定里。不必刻意规划，随手一选皆是妙笔。',
      yi: '随性而为、留意巧合',
      ji: '钻牛角尖、斤斤计较'
    },
    {
      tier: 'top',
      level: '上吉',
      title: '顺水行舟',
      poem: ['轻舟已过万重山，', '两岸猿声笑语间。', '此后风平兼浪静，', '满载清欢自在还。'],
      explain: '那些烦心的小波折正在翻篇，接下来节奏会越来越顺，安心享受当下的松弛感。',
      yi: '听首老歌、吃顿好的',
      ji: '翻旧账、熬夜内耗'
    },
    {
      tier: 'top',
      level: '上吉',
      title: '心想事成',
      poem: ['念念不忘必回响，', '点点微光聚星河。', '今日所求皆有应，', '清茶一盏话风波。'],
      explain: '你心里悄悄惦记的那件事，命运已经收到订单，正在派送途中，静候佳音。',
      yi: '许个小愿、记录灵感',
      ji: '急于求成、杞人忧天'
    },
    {
      tier: 'top',
      level: '上上签',
      title: '双喜临门',
      poem: ['喜鹊枝头报晓晴，', '好风送暖入窗棂。', '旧友新知同举杯，', '今朝万事皆称心。'],
      explain: '会有意料之外的小确幸接连发生，哪怕是一杯刚好合口味的饮品或一次巧遇。',
      yi: '分享快乐、拍照留念',
      ji: '独自纠结、错过聚会'
    },
    {
      tier: 'top',
      level: '上吉',
      title: '紫气东来',
      poem: ['晨光初破晓云开，', '瑞气盈门不请来。', '但守本心行正道，', '金玉满堂自然栽。'],
      explain: '偏财运和小运气都在抬头，今天做选择题时，别想太多，选最顺眼的那个。',
      yi: '果断拍板、买杯好茶',
      ji: '反复推翻原计划'
    },
    {
      tier: 'top',
      level: '上上签',
      title: '天作之合',
      poem: ['千帆过尽皆不是，', '唯此一枝最合心。', '莫道人间多偶然，', '冥冥之中早有音。'],
      explain: '有些数字与选择看似随机，其实冥冥中早已与你对齐。今天非常适合见证一点小奇迹。',
      yi: '相信缘分、保持好奇',
      ji: '理性过度、怀疑好运'
    },
    {
      tier: 'top',
      level: '上吉',
      title: '明珠出海',
      poem: ['沧海月明珠有泪，', '蓝田日暖玉生烟。', '埋藏久矣终露芒，', '今夕风光胜去年。'],
      explain: '你的闪光点正在被看见，哪怕是很小的细节，今天也会为你赢得意想不到的好感。',
      yi: '展现真实自己、放轻松',
      ji: '过度迎合、妄自菲薄'
    },
    {
      tier: 'top',
      level: '上吉',
      title: '竹报平安',
      poem: ['清风徐来竹影摇，', '万虑俱消暑气浇。', '莫羡他人灯火盛，', '自家窗前月正高。'],
      explain: '稳稳当当的好运气，没有大起大落，只有让人嘴角上扬的舒心与安宁。',
      yi: '早点休息、散步吹风',
      ji: '盲目攀比、焦虑未来'
    },
    {
      tier: 'top',
      level: '上上签',
      title: '一鸣惊人',
      poem: ['潜龙在渊蓄势久，', '一朝风云化长虹。', '休言平淡无奇处，', '精彩全在转念中。'],
      explain: '接下来几分钟里，可能会有一个让你忍不住“哇”出声的瞬间，请拭目以待。',
      yi: '保持期待、专注当下',
      ji: '分心刷手机、敷衍了事'
    },

    // === 中吉 (日常娱乐丰富度) ===
    {
      tier: 'mid',
      level: '中吉',
      title: '微风拂面',
      poem: ['不疾不徐走一程，', '半山烟雨半山晴。', '人间至味是清欢，', '小满胜过万事全。'],
      explain: '平顺安稳的一天，不必追求满分，做到八十分就已经赢过大多数人啦。',
      yi: '点份喜欢的甜品、发呆',
      ji: '完美主义、给自己加压'
    },
    {
      tier: 'mid',
      level: '中吉',
      title: '柳暗花明',
      poem: ['山重水复疑无路，', '转角忽闻桂子香。', '换个角度看世界，', '处处皆是好风光。'],
      explain: '遇到小堵点别硬刚，换个思路或者问问旁边的人，答案往往近在眼前。',
      yi: '听听旁人建议、换条路走',
      ji: '一根筋死磕、固执己见'
    },
    {
      tier: 'mid',
      level: '中吉',
      title: '偷得浮生',
      poem: ['忙里偷闲饮一壶，', '清风明月不用租。', '世事纷繁且搁下，', '先顾眼前半日欢。'],
      explain: '今天非常适合合法摸鱼、慢下来照顾好自己的情绪，快乐比效率更重要。',
      yi: '适当摸鱼、和朋友唠嗑',
      ji: '回复扫兴消息、过度加班'
    },
    {
      tier: 'mid',
      level: '中吉',
      title: '细水长流',
      poem: ['涓涓细流汇江海，', '点滴耕耘终见收。', '不争一时风头劲，', '笑到最后方自由。'],
      explain: '慢就是快。你正在做的事情已经悄悄在积累势能，再多给它一点耐心。',
      yi: '按部就班、喝温开水',
      ji: '三分钟热度、半途而废'
    },
    {
      tier: 'mid',
      level: '中吉',
      title: '偶遇知音',
      poem: ['萍水相逢一笑间，', '胜却人间万语千。', '若问今日何处乐，', '就在身边三尺前。'],
      explain: '今天的快乐不在远方，就在此时此刻你身边这群人里，好好聊两句吧。',
      yi: '抬头看身边人、讲个笑话',
      ji: '低头冷场、假装高冷'
    },
    {
      tier: 'mid',
      level: '中吉',
      title: '小有收获',
      poem: ['春种一粟秋万颗，', '今日先尝第一鲜。', '莫嫌小利不足道，', '好运向来结伴连。'],
      explain: '会有一点小收获或好消息落袋，算是个不错的前菜，好戏还在后头。',
      yi: '记账省钱、整理桌面',
      ji: '冲动下单、忘带钥匙'
    },
    {
      tier: 'mid',
      level: '中吉',
      title: '松风听雨',
      poem: ['竹杖芒鞋轻胜马，', '一蓑烟雨任平生。', '心宽处处皆坦途，', '何须事事问输赢。'],
      explain: '心态稳了，运气自然跟着稳。今天适合做减法，把无关紧要的事通通推到明天。',
      yi: '断舍离、听白噪音',
      ji: '管闲事、替别人操心'
    },
    {
      tier: 'mid',
      level: '中吉',
      title: '春风化雨',
      poem: ['好雨知时润无声，', '误会冰释笑相迎。', '一句话暖三冬寒，', '善意从来不独行。'],
      explain: '夸奖别人一句，或者给老朋友发条问候，今天会收到双倍的温暖回弹。',
      yi: '夸夸身边人、主动破冰',
      ji: '阴阳怪气、冷战憋话'
    },

    // === 诱饵签：中平 / 小凶 / 下下 (诙谐有趣，天然引导观众笑着说“不行我重摇！”) ===
    {
      tier: 'bait',
      level: '中平',
      title: '雾里看花',
      poem: ['半卷珠帘云未散，', '茶凉一半意犹阑。', '此签似有未尽意，', '不如再摇换新天。'],
      explain: '这支签火候还差了一点点，像刚泡开半分钟的茶——不满意的话，完全可以再摇一次！',
      yi: '再摇一签、换只手试试',
      ji: '将就凑合、勉强自己'
    },
    {
      tier: 'bait',
      level: '小凶',
      title: '水逆擦肩',
      poem: ['出门险些踩水洼，', '奶茶差点忘加冰。', '小劫不过风吹袖，', '换支好签立刻晴。'],
      explain: '哎呀，刚刚有一点点水逆路过！别留着这支，甩甩手机把坏运气摇走吧。',
      yi: '立刻重摇、深呼吸',
      ji: '把小倒霉往心里去'
    },
    {
      tier: 'bait',
      level: '中平',
      title: '差强人意',
      poem: ['风平浪静无大事，', '平平淡淡又一天。', '若嫌此签太无趣，', '再摇一次看奇缘。'],
      explain: '中规中矩、不好也不坏，有点像白开水。如果你想要点更有意思的运气，不妨重来！',
      yi: '果断重摇、换个姿势',
      ji: '按部就班、敷衍过关'
    },
    {
      tier: 'bait',
      level: '下下签',
      title: '诸事微卡',
      poem: ['外卖刚好堵路口，', '绿灯偏在眼前红。', '莫叹手气暂时背，', '否极泰来下一筒。'],
      explain: '笑死，抽到今天最稀有的“摸鱼提醒签”！老规矩：下下签不算数，赶紧再摇一次转运！',
      yi: '马上重摇、笑出声来',
      ji: '当真焦虑、不信邪'
    },
    {
      tier: 'bait',
      level: '中平',
      title: '时机未到',
      poem: ['花苞初结尚未开，', '清风犹在半山徘。', '心急难吃热豆腐，', '再摇一签好运来。'],
      explain: '刚才那下摇得太客气啦，签筒还没热身呢！用力一点再摇一次，大吉正在后头排队。',
      yi: '使劲再摇、换手转运',
      ji: '轻拿轻放、半途收手'
    },
    {
      tier: 'bait',
      level: '小凶',
      title: '微有波澜',
      poem: ['衣角轻沾半点尘，', '无伤大雅莫伤神。', '旧签随手归筒去，', '下一签才是真命。'],
      explain: '有点小迷糊的签，容易忘东忘西。快把它放回签筒，换一支更顺心的吧！',
      yi: '重摇转运、喝口水',
      ji: '硬着头皮收下这签'
    },
    {
      tier: 'bait',
      level: '中平',
      title: '半糖微冰',
      poem: ['甜度刚刚差两分，', '微风吹皱半池春。', '若求今日更尽兴，', '再请灵签定乾坤。'],
      explain: '运势有点像忘了摇匀的奶茶，底下还沉着甜头呢——再摇一下就能摇出好彩头！',
      yi: '摇匀好运、再来一次',
      ji: '浅尝辄止'
    },
    {
      tier: 'bait',
      level: '下下签',
      title: '手气热身',
      poem: ['千签万签第一试，', '先把小雷全排光。', '莫道此签颜色浅，', '后头藏着满堂香。'],
      explain: '恭喜帮你把今天的坏运气提前消耗完啦！现在重新摇，剩下的全都是好签！',
      yi: '立刻重摇、迎接反转',
      ji: '原地认输'
    }
  ];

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
    const suit = SUITS.find(s => s.code === suitCode);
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

  // === 经典魔术叠牌库 ===
  // 1. Juan Tamariz Mnemonica (Dani DaOrtiz 最常用！)
  const MNEMONICA = [
    'C4','H2','D7','C3','H4','D6','SA','H5','S9','S2',
    'HQ','D3','CQ','H8','S6','S5','H9','CK','D2','HJ',
    'S3','S8','H6','C10','D5','DK','C2','H3','D8','C5',
    'SK','DJ','C8','S10','HK','CJ','S7','H10','DA','S4',
    'H7','D4','CA','C9','SJ','DQ','C7','SQ','D10','C6',
    'HA','D9'
  ];

  // 2. Simon Aronson Stack (52张精确核对版)
  const ARONSON_VERIFIED = [
    'SJ','CK','C5','H2','S9','SA','H3','C6','D8','CA',
    'S10','H5','D2','DK','D7','C8','S3','DA','S7','S5',
    'DQ','HA','S8','D3','H7','HQ','D5','C7','H4','HK',
    'D4','D10','CJ','HJ','C10','DJ','S4','H10','H6','C3',
    'S2','H9','SK','S6','C4','H8','C9','SQ','D6','CQ',
    'C2','D9'
  ];

  // 3. Si Stebbins (CHaSeD, +3, starting C A -> H 4 -> S 7 -> D 10 ...)
  const SI_STEBBINS = (function () {
    const suitOrder = ['C', 'H', 'S', 'D'];
    const arr = [];
    let val = 1;
    for (let i = 0; i < 52; i++) {
      const s = suitOrder[i % 4];
      const r = RANKS[(val - 1) % 13];
      arr.push(s + r);
      val = ((val - 1 + 3) % 13) + 1;
    }
    return arr;
  })();

  const STACKS = {
    mnemonica: { name: '莫妮卡牌序 (Mnemonica)', cards: MNEMONICA },
    aronson: { name: 'Aronson 叠牌', cards: ARONSON_VERIFIED },
    sistebbins: { name: 'Si Stebbins (+3 CHaSeD)', cards: SI_STEBBINS }
  };

  // 计算校准后的起始索引 (topIdx: 顶牌在原叠牌中的索引)
  function getTopIndex(stackKey, refCardCode, refMode) {
    const stack = STACKS[stackKey];
    if (!stack || !refCardCode) return 0;
    const idx = stack.cards.indexOf(refCardCode);
    if (idx === -1) return 0;
    if (refMode === 'top') return idx;
    // 默认 refMode === 'bottom': 底牌是 idx，则顶牌是 (idx + 1) % 52
    return (idx + 1) % 52;
  }

  // 正向：由牌查当前位置 (1-52)
  function getStackPosition(stackKey, targetCardCode, refCardCode, refMode) {
    const stack = STACKS[stackKey];
    if (!stack || !targetCardCode) return null;
    const tIdx = stack.cards.indexOf(targetCardCode);
    if (tIdx === -1) return null;
    const topIdx = getTopIndex(stackKey, refCardCode, refMode || 'bottom');
    return ((tIdx - topIdx + 52) % 52) + 1;
  }

  // 反向：由当前位置 (1-52) 查牌
  function getCardAtStackPosition(stackKey, pos, refCardCode, refMode) {
    const stack = STACKS[stackKey];
    if (!stack || !pos || pos < 1 || pos > 52) return null;
    const topIdx = getTopIndex(stackKey, refCardCode, refMode || 'bottom');
    return stack.cards[(topIdx + pos - 1) % 52];
  }

  // 获取旋转后的完整52张牌序
  function getRotatedStack(stackKey, refCardCode, refMode) {
    const stack = STACKS[stackKey];
    if (!stack) return [];
    const topIdx = getTopIndex(stackKey, refCardCode, refMode || 'bottom');
    return stack.cards.slice(topIdx).concat(stack.cards.slice(0, topIdx));
  }

  return {
    slips,
    SUITS,
    RANKS,
    STACKS,
    toChineseFormal,
    formatCard,
    randomCardCode,
    getStackPosition,
    getCardAtStackPosition,
    getRotatedStack
  };
})();
