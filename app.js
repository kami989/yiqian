// 《一签》核心交互、加速度摇签、莫妮卡叠牌联动、暗门遥控与签文生图引擎

(function () {
  const DATA = window.FORTUNE_DATA;
  const AUDIO = window.BAMBOO_AUDIO;
  const STORAGE_KEY = 'yiqian_state_v1';
  const HISTORY_KEY = 'yiqian_history_v1';

  // === DOM 引用 ===
  const $ = (id) => document.getElementById(id);
  const sealBtn = $('sealBtn');
  const sealDot = $('sealDot');
  const dateLine = $('dateLine');
  const muteBtn = $('muteBtn');
  const historyBtn = $('historyBtn');
  const stagePrompt = $('stagePrompt');
  const cylinderStage = $('cylinderStage');
  const flyingStick = $('flyingStick');
  const flyingStickText = $('flyingStickText');
  const shakeMeterFill = $('shakeMeterFill');
  const shakeBtn = $('shakeBtn');
  const enableMotionBtn = $('enableMotionBtn');
  const hintText = $('hintText');
  const footerMotto = $('footerMotto');
  const stealthCorner = $('stealthCorner');

  // 签文弹窗
  const slipModal = $('slipModal');
  const slipNo = $('slipNo');
  const slipTitle = $('slipTitle');
  const slipBadge = $('slipBadge');
  const slipPoem = $('slipPoem');
  const slipExplain = $('slipExplain');
  const almanacBasis = $('almanacBasis');
  const slipYi = $('slipYi');
  const slipJi = $('slipJi');
  const luckyBar = $('luckyBar');
  const luckyNumChip = $('luckyNumChip');
  const luckyCardChip = $('luckyCardChip');
  const slipLuckyNum = $('slipLuckyNum');
  const slipLuckyCard = $('slipLuckyCard');
  const redrawBtn = $('redrawBtn');
  const saveCardBtn = $('saveCardBtn');

  // 历史弹窗
  const historyModal = $('historyModal');
  const closeHistoryBtn = $('closeHistoryBtn');
  const historyList = $('historyList');

  // 魔术暗门面板
  const magicModal = $('magicModal');
  const closeMagicBtn = $('closeMagicBtn');
  const magicStatusTag = $('magicStatusTag');
  const modeSeg = $('modeSeg');
  const nthConfigRow = $('nthConfigRow');
  const hitOnNthInput = $('hitOnNth');
  const stealthTipRow = $('stealthTipRow');
  const refModeSelect = $('refModeSelect');
  const refSuit = $('refSuit');
  const refRank = $('refRank');
  const stackCardSuit = $('stackCardSuit');
  const stackCardRank = $('stackCardRank');
  const applyStackBtn = $('applyStackBtn');
  const stackResultBox = $('stackResultBox');
  const toggleStackTableBtn = $('toggleStackTableBtn');
  const stackMiniGrid = $('stackMiniGrid');
  const targetNumberInput = $('targetNumber');
  const targetSuit = $('targetSuit');
  const targetRank = $('targetRank');
  const displayModeSelect = $('displayMode');
  const autoResetChk = $('autoResetChk');
  const copyMagicUrlBtn = $('copyMagicUrlBtn');
  const resetFairBtn = $('resetFairBtn');
  const saveMagicBtn = $('saveMagicBtn');
  const toastEl = $('toast');

  // === 状态 ===
  let magicState = {
    mode: 'fair',       // 'fair' | 'nth' | 'stealth'
    hitOnNth: 2,
    attemptCount: 0,
    stealthArmed: false,
    targetNumber: null, // 1..52 or null
    targetCard: null,   // e.g. 'H8' or null
    displayMode: 'both',// 'both' | 'num' | 'card'
    autoReset: true,
    refMode: 'bottom',
    refCard: ''         // '' = 原序
  };

  let lastSlipTitle = '';
  let lastLuckyNum = null;
  let currentResult = null;
  let isDrawing = false;
  let shakeEnergy = 0;
  let lastShakeSample = null;
  let lastRattleSoundTs = 0;
  let decayTimer = null;
  let motionListening = false;
  let toastTimer = null;

  // === 工具函数 ===
  function showToast(msg, ms) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('show');
    }, ms || 2000);
  }

  function formatTodayHeader() {
    const d = new Date();
    const m = d.getMonth() + 1;
    const day = d.getDate();
    const alm = DATA.getTodayAlmanac(d);
    dateLine.textContent = `${m}月${day}日 · ${alm.dayGZ}日 · ${alm.jianChu}`;
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(magicState));
    } catch (_) {}
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        magicState = Object.assign(magicState, parsed);
      }
    } catch (_) {}
  }

  function getHistory() {
    try {
      return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    } catch (_) {
      return [];
    }
  }

  function pushHistory(result) {
    const list = getHistory();
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    list.unshift({
      time: `${hh}:${mm}`,
      title: result.slip.title,
      level: result.slip.level,
      luckyNum: result.luckyNum,
      cardLabel: result.card ? result.card.label : '',
      displayMode: result.displayMode
    });
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 24)));
    } catch (_) {}
  }

  // === URL 暗码编解码（供观众在自己手机上打开） ===
  function encodeMagicPayload(obj) {
    const str = JSON.stringify(obj);
    let xored = '';
    const key = 73;
    for (let i = 0; i < str.length; i++) {
      xored += String.fromCharCode(str.charCodeAt(i) ^ key);
    }
    return btoa(xored).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decodeMagicPayload(token) {
    try {
      let b64 = token.replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      const xored = atob(b64);
      let str = '';
      const key = 73;
      for (let i = 0; i < xored.length; i++) {
        str += String.fromCharCode(xored.charCodeAt(i) ^ key);
      }
      return JSON.parse(str);
    } catch (_) {
      return null;
    }
  }

  function checkIncomingCipherUrl() {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('k');
    if (!token) return;
    const decoded = decodeMagicPayload(token);
    if (decoded && typeof decoded === 'object') {
      magicState.mode = decoded.m === 'nth' ? 'nth' : 'nth';
      magicState.hitOnNth = Math.max(1, Math.min(10, Number(decoded.n) || 2));
      magicState.attemptCount = 0;
      magicState.stealthArmed = false;
      magicState.targetNumber = decoded.tn ? Number(decoded.tn) : null;
      magicState.targetCard = decoded.tc || null;
      magicState.displayMode = decoded.dm || 'both';
      magicState.autoReset = true;
      saveState();
    }
    // 立刻抹除地址栏暗码，保持网址干干净净
    try {
      const cleanUrl = window.location.pathname + window.location.hash;
      window.history.replaceState(null, '', cleanUrl);
    } catch (_) {}
  }

  // === 印章微点暗记更新 ===
  function updateStealthIndicator() {
    const isArmed =
      (magicState.mode === 'stealth' && magicState.stealthArmed) ||
      (magicState.mode === 'nth' && magicState.attemptCount + 1 === magicState.hitOnNth);
    sealDot.classList.toggle('armed', !!isArmed);
  }

  // === 核心抽签引擎（兼顾日常 100% 公平 + Dani 自由重摇暗门） ===
  function pickSlipFromPool(pool) {
    const candidates = pool.filter((s) => s.title !== lastSlipTitle);
    const list = candidates.length ? candidates : pool;
    const chosen = list[Math.floor(Math.random() * list.length)];
    lastSlipTitle = chosen.title;
    return chosen;
  }

  function randomInt(min, max, avoid) {
    let val = Math.floor(Math.random() * (max - min + 1)) + min;
    if (avoid && val === avoid) {
      val = (val % max) + 1;
    }
    return val;
  }

  function randomCardAvoiding(avoidCode) {
    let code = DATA.randomCardCode();
    let guard = 0;
    while (avoidCode && code === avoidCode && guard < 12) {
      code = DATA.randomCardCode();
      guard++;
    }
    return code;
  }

  function drawFortune() {
    let isHit = false;
    let useBait = false;

    if (magicState.mode === 'nth') {
      magicState.attemptCount += 1;
      if (magicState.attemptCount < magicState.hitOnNth) {
        useBait = true;
      } else if (magicState.attemptCount === magicState.hitOnNth) {
        isHit = true;
      } else if (!magicState.autoReset) {
        // 如果魔术师关闭了自动复位，第 N 次之后也保持命中
        isHit = true;
      }
    } else if (magicState.mode === 'stealth') {
      if (magicState.stealthArmed) {
        isHit = true;
      }
    }

    let slip;
    let luckyNum;
    let cardCode;
    const refCard = magicState.refCard || '';
    const refMode = magicState.refMode || 'bottom';

    if (isHit) {
      const topPool = DATA.slips.filter((s) => s.tier === 'top');
      slip = pickSlipFromPool(topPool);
      if (magicState.targetNumber && magicState.targetCard) {
        luckyNum = Number(magicState.targetNumber);
        cardCode = magicState.targetCard;
      } else if (magicState.targetNumber) {
        luckyNum = Number(magicState.targetNumber);
        cardCode = DATA.getMnemonicaCardAt(luckyNum, refCard, refMode);
      } else if (magicState.targetCard) {
        cardCode = magicState.targetCard;
        luckyNum = DATA.getMnemonicaPosition(cardCode, refCard, refMode);
      } else {
        luckyNum = randomInt(1, 52, lastLuckyNum);
        cardCode = DATA.getMnemonicaCardAt(luckyNum, refCard, refMode);
      }

      // 命中后处理自动复位
      magicState.stealthArmed = false;
      if (magicState.autoReset) {
        magicState.mode = 'fair';
        magicState.attemptCount = 0;
      }
      saveState();
    } else if (useBait) {
      const baitPool = DATA.slips.filter((s) => s.tier === 'bait');
      slip = pickSlipFromPool(baitPool);
      luckyNum = randomInt(1, 52, magicState.targetNumber || lastLuckyNum);
      cardCode = DATA.getMnemonicaCardAt(luckyNum, refCard, refMode);
      saveState();
    } else {
      // 默认随机模式：吉数完全随机，守护牌自动严格对应当前 Mnemonica 该位置的牌
      slip = pickSlipFromPool(DATA.slips);
      const avoidNum = magicState.mode === 'stealth' ? (magicState.targetNumber || lastLuckyNum) : lastLuckyNum;
      luckyNum = randomInt(1, 52, avoidNum);
      cardCode = DATA.getMnemonicaCardAt(luckyNum, refCard, refMode);
    }

    lastLuckyNum = luckyNum;
    updateStealthIndicator();

    return {
      slip,
      almanac: DATA.getTodayAlmanac(new Date()),
      luckyNum,
      card: DATA.formatCard(cardCode),
      displayMode: magicState.displayMode || 'both'
    };
  }

  // === 展示签文弹窗 ===
  function renderSlipModal(result) {
    currentResult = result;
    const { slip, almanac, luckyNum, card, displayMode } = result;

    slipNo.textContent = `第 ${DATA.toChineseFormal(luckyNum)} 签`;
    slipTitle.textContent = slip.title;
    slipBadge.textContent = slip.level;
    slipBadge.className = 'slip-badge ' + (slip.tier === 'top' ? 'top' : slip.tier === 'bait' ? 'bait' : '');
    slipPoem.innerHTML = slip.poem.map((line) => `<div>${line}</div>`).join('');
    slipExplain.textContent = slip.explain;
    almanacBasis.textContent = `黄历依据 · ${almanac.basisLabel}`;
    slipYi.textContent = almanac.yi;
    slipJi.textContent = almanac.ji;

    slipLuckyNum.textContent = String(luckyNum);
    if (card) {
      slipLuckyCard.textContent = card.label;
      slipLuckyCard.className = 'lucky-val' + (card.color === 'red' ? ' red' : '');
    }

    luckyNumChip.classList.toggle('hidden', displayMode === 'card');
    luckyCardChip.classList.toggle('hidden', displayMode === 'num');

    pushHistory(result);
    slipModal.classList.add('open');
    AUDIO.playChime();
  }

  // === 摇签动画与物理反馈 ===
  function setMeter(val) {
    shakeEnergy = Math.max(0, Math.min(100, val));
    shakeMeterFill.style.width = shakeEnergy + '%';
  }

  function triggerVibrate(pattern) {
    if (navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch (_) {}
    }
  }

  function completeDraw() {
    if (isDrawing) return;
    isDrawing = true;
    cylinderStage.classList.remove('shaking');
    setMeter(100);

    const result = drawFortune();
    flyingStickText.textContent = result.slip.level.slice(0, 2);
    flyingStick.classList.remove('eject');
    void flyingStick.offsetWidth; // reflow
    flyingStick.classList.add('eject');

    AUDIO.playStickDrop();
    triggerVibrate([30, 45, 20]);
    stagePrompt.textContent = '灵签已落，展开一观';

    setTimeout(() => {
      renderSlipModal(result);
      setMeter(0);
      isDrawing = false;
      stagePrompt.textContent = '默念心中所问，轻摇竹筒';
    }, 680);
  }

  // 点击按钮/签筒时的模拟摇晃流程（桌面与手机通用）
  function startAnimatedShake() {
    if (isDrawing || slipModal.classList.contains('open') || magicModal.classList.contains('open')) return;
    AUDIO.unlock();
    requestMotionIfNeededSilently();

    isDrawing = true;
    cylinderStage.classList.add('shaking');
    stagePrompt.textContent = '竹签轻响，心诚则灵…';

    const startTs = performance.now();
    const duration = 880;
    let lastBurst = 0;

    function tick(now) {
      const elapsed = now - startTs;
      const pct = Math.min(100, (elapsed / duration) * 100);
      setMeter(pct);

      if (now - lastBurst > 150) {
        AUDIO.playRattleBurst(0.65 + (pct / 100) * 0.3);
        triggerVibrate(18);
        lastBurst = now;
      }

      if (elapsed < duration) {
        requestAnimationFrame(tick);
      } else {
        isDrawing = false;
        completeDraw();
      }
    }

    requestAnimationFrame(tick);
  }

  // === 手机真实加速度传感器摇一摇 ===
  function handleDeviceMotion(e) {
    if (isDrawing || slipModal.classList.contains('open') || magicModal.classList.contains('open') || historyModal.classList.contains('open')) {
      return;
    }
    const acc = e.accelerationIncludingGravity || e.acceleration;
    if (!acc || (acc.x == null && acc.y == null && acc.z == null)) return;

    const x = acc.x || 0;
    const y = acc.y || 0;
    const z = acc.z || 0;

    if (!lastShakeSample) {
      lastShakeSample = { x, y, z };
      return;
    }

    const delta = Math.abs(x - lastShakeSample.x) + Math.abs(y - lastShakeSample.y) + Math.abs(z - lastShakeSample.z);
    lastShakeSample = { x, y, z };

    if (delta > 11.5) {
      AUDIO.unlock();
      cylinderStage.classList.add('shaking');
      stagePrompt.textContent = '继续摇晃，即将落签…';
      const gain = Math.min(34, (delta - 9) * 1.45);
      setMeter(shakeEnergy + gain);

      const now = performance.now();
      if (now - lastRattleSoundTs > 130) {
        AUDIO.playRattleBurst(Math.min(1, delta / 26));
        triggerVibrate(20);
        lastRattleSoundTs = now;
      }

      clearTimeout(decayTimer);
      if (shakeEnergy >= 100) {
        completeDraw();
      } else {
        decayTimer = setTimeout(() => {
          cylinderStage.classList.remove('shaking');
          if (!isDrawing) {
            stagePrompt.textContent = '默念心中所问，轻摇竹筒';
            const fade = setInterval(() => {
              if (shakeEnergy <= 0 || isDrawing) {
                clearInterval(fade);
              } else {
                setMeter(shakeEnergy - 8);
              }
            }, 60);
          }
        }, 380);
      }
    }
  }

  function attachMotionListener() {
    if (motionListening) return;
    window.addEventListener('devicemotion', handleDeviceMotion);
    motionListening = true;
    enableMotionBtn.classList.add('hidden');
    hintText.textContent = '已开启体感感应：直接摇晃手机，或点按签筒求签';
  }

  let askedIosOnce = false;
  function requestMotionIfNeededSilently() {
    if (motionListening || askedIosOnce) return;
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      askedIosOnce = true;
      DeviceMotionEvent.requestPermission()
        .then((res) => {
          if (res === 'granted') {
            attachMotionListener();
          }
        })
        .catch(() => {});
    }
  }

  function initMotionSupport() {
    if (typeof DeviceMotionEvent === 'undefined') return;
    if (typeof DeviceMotionEvent.requestPermission === 'function') {
      // iOS 13+ 需要一次显式用户点击授权
      enableMotionBtn.classList.remove('hidden');
      enableMotionBtn.addEventListener('click', () => {
        AUDIO.unlock();
        DeviceMotionEvent.requestPermission()
          .then((res) => {
            if (res === 'granted') {
              attachMotionListener();
              showToast('已开启摇一摇感应，晃动手机试试！');
            } else {
              showToast('未获得感应权限，可继续点击签筒求签');
            }
          })
          .catch(() => {
            showToast('需在 HTTPS 环境下启用手机摇一摇');
          });
      });
    } else {
      // Android 及桌面浏览器直接挂载
      attachMotionListener();
      hintText.textContent = '摇晃手机或点按签筒，不满意可随时重摇';
    }
  }

  // === 魔术师暗门入口（1. 长按印章 1.2s / 2. 连点底部文字 5 下） ===
  function setupSecretEntry() {
    let pressTimer = null;
    const startPress = () => {
      clearTimeout(pressTimer);
      pressTimer = setTimeout(() => {
        triggerVibrate(35);
        openMagicPanel();
      }, 1150);
    };
    const cancelPress = () => clearTimeout(pressTimer);

    sealBtn.addEventListener('pointerdown', startPress);
    sealBtn.addEventListener('pointerup', cancelPress);
    sealBtn.addEventListener('pointerleave', cancelPress);
    sealBtn.addEventListener('pointercancel', cancelPress);
    sealBtn.addEventListener('contextmenu', (e) => e.preventDefault());

    // 底部文字连点 5 下
    let tapCount = 0;
    let tapResetTimer = null;
    footerMotto.addEventListener('click', () => {
      tapCount++;
      clearTimeout(tapResetTimer);
      if (tapCount >= 5) {
        tapCount = 0;
        openMagicPanel();
      } else {
        tapResetTimer = setTimeout(() => { tapCount = 0; }, 1600);
      }
    });

    // 右下角隐形暗点：仅在「暗角遥控」模式下生效，无任何弹窗，只在印章角亮起极微金点
    stealthCorner.addEventListener('click', () => {
      if (magicState.mode !== 'stealth') return;
      magicState.stealthArmed = !magicState.stealthArmed;
      saveState();
      updateStealthIndicator();
      triggerVibrate(magicState.stealthArmed ? 20 : [10, 30, 10]);
    });
  }

  // === 魔术暗门面板 + 莫妮卡叠牌双向计算 ===
  function populateRankSelects() {
    [refRank, stackCardRank, targetRank].forEach((sel) => {
      sel.innerHTML = '';
      DATA.RANKS.forEach((r) => {
        const opt = document.createElement('option');
        opt.value = r;
        opt.textContent = r;
        sel.appendChild(opt);
      });
    });
    stackCardSuit.value = 'H';
    stackCardRank.value = '8';
  }

  function getRefCardCode() {
    return refSuit.value ? refSuit.value + refRank.value : '';
  }

  function updateStackPreview() {
    const refMode = refModeSelect.value;
    const refCode = getRefCardCode();
    const chosenCardCode = stackCardSuit.value + stackCardRank.value;

    const pos = DATA.getMnemonicaPosition(chosenCardCode, refCode, refMode);
    const rotated = DATA.getRotatedMnemonica(refCode, refMode);
    const cardInfo = DATA.formatCard(chosenCardCode);

    let html = '';
    if (pos && cardInfo) {
      const prevCard = DATA.formatCard(rotated[(pos - 2 + 52) % 52]);
      const nextCard = DATA.formatCard(rotated[pos % 52]);
      const refDesc = refCode
        ? `${refMode === 'bottom' ? '底牌' : '顶牌'} ${DATA.formatCard(refCode).label}`
        : '原序（顶牌 ' + DATA.formatCard(rotated[0]).label + '）';
      html += `<div><b>${cardInfo.label}</b> 在当前 Mnemonica 为第 <b style="color:#ffdf85;font-size:15px;">${pos}</b> 位</div>`;
      html += `<div style="opacity:0.85;font-size:11.5px;margin-top:2px;">校准：${refDesc} · 上邻 ${prevCard.label} / 下邻 ${nextCard.label}</div>`;
    }

    // 同时反向显示当前目标吉数对应的牌（若已填数字）
    const numVal = parseInt(targetNumberInput.value, 10);
    if (numVal >= 1 && numVal <= 52) {
      const revCode = DATA.getMnemonicaCardAt(numVal, refCode, refMode);
      const revInfo = DATA.formatCard(revCode);
      if (revInfo) {
        html += `<div style="margin-top:5px;padding-top:5px;border-top:1px dashed rgba(215,186,125,0.28);">反推：当前第 <b>${numVal}</b> 位是 <b>${revInfo.label}</b></div>`;
      }
    }

    stackResultBox.innerHTML = html;

    // 更新 52 张速查网格（如果已展开）
    if (!stackMiniGrid.classList.contains('hidden')) {
      renderStackGrid(rotated, pos);
    }
  }

  function renderStackGrid(rotated, highlightPos) {
    stackMiniGrid.innerHTML = '';
    rotated.forEach((code, idx) => {
      const p = idx + 1;
      const info = DATA.formatCard(code);
      const cell = document.createElement('div');
      cell.className = 'stack-cell' + (p === highlightPos ? ' highlight' : '');
      cell.innerHTML = `<span style="opacity:0.65;">${p}</span><span style="color:${info.color === 'red' ? '#ff8b80' : '#f2ebe1'};">${info.label}</span>`;
      cell.addEventListener('click', () => {
        // 点任意一格直接双向锁定该位置与该牌
        stackCardSuit.value = code[0];
        stackCardRank.value = code.slice(1);
        targetNumberInput.value = String(p);
        targetSuit.value = code[0];
        targetRank.value = code.slice(1);
        updateStackPreview();
        showToast(`已锁定：第 ${p} 位 · ${info.label}`);
      });
      stackMiniGrid.appendChild(cell);
    });
  }

  function syncModeUI(mode) {
    modeSeg.querySelectorAll('.seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === mode);
    });
    nthConfigRow.classList.toggle('hidden', mode !== 'nth');
    stealthTipRow.classList.toggle('hidden', mode !== 'stealth');
    magicStatusTag.textContent =
      mode === 'fair' ? '公平日常' : mode === 'nth' ? `第 ${hitOnNthInput.value} 摇必中` : '暗角遥控待命';
    magicStatusTag.style.color = mode === 'fair' ? '#8cd790' : '#ffcf70';
  }

  function openMagicPanel() {
    // 填充当前状态
    syncModeUI(magicState.mode);
    hitOnNthInput.value = magicState.hitOnNth || 2;
    refModeSelect.value = magicState.refMode || 'bottom';
    if (magicState.refCard) {
      refSuit.value = magicState.refCard[0];
      refRank.value = magicState.refCard.slice(1);
    } else {
      refSuit.value = '';
    }
    targetNumberInput.value = magicState.targetNumber || '';
    if (magicState.targetCard) {
      targetSuit.value = magicState.targetCard[0];
      targetRank.value = magicState.targetCard.slice(1);
    } else {
      targetSuit.value = '';
    }
    displayModeSelect.value = magicState.displayMode || 'both';
    autoResetChk.checked = magicState.autoReset !== false;

    updateStackPreview();
    magicModal.classList.add('open');
  }

  function collectMagicForm() {
    const activeBtn = modeSeg.querySelector('.seg-btn.active');
    const mode = activeBtn ? activeBtn.dataset.mode : 'fair';
    const numVal = parseInt(targetNumberInput.value, 10);

    magicState.mode = mode;
    magicState.hitOnNth = Math.max(1, Math.min(10, parseInt(hitOnNthInput.value, 10) || 2));
    magicState.attemptCount = 0;
    magicState.stealthArmed = false;
    magicState.targetNumber = numVal >= 1 && numVal <= 52 ? numVal : null;
    magicState.targetCard = targetSuit.value ? targetSuit.value + targetRank.value : null;
    magicState.displayMode = displayModeSelect.value;
    magicState.autoReset = autoResetChk.checked;
    magicState.refMode = refModeSelect.value;
    magicState.refCard = getRefCardCode();
    saveState();
    updateStealthIndicator();
  }

  function setupMagicPanelEvents() {
    modeSeg.addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      syncModeUI(btn.dataset.mode);
    });

    hitOnNthInput.addEventListener('input', () => {
      const active = modeSeg.querySelector('.seg-btn.active');
      if (active) syncModeUI(active.dataset.mode);
    });

    [refModeSelect, refSuit, refRank, stackCardSuit, stackCardRank, targetNumberInput].forEach((el) => {
      el.addEventListener('change', updateStackPreview);
      el.addEventListener('input', updateStackPreview);
    });

    applyStackBtn.addEventListener('click', () => {
      const refCode = getRefCardCode();
      const cardCode = stackCardSuit.value + stackCardRank.value;
      const pos = DATA.getMnemonicaPosition(cardCode, refCode, refModeSelect.value);
      if (pos) {
        targetNumberInput.value = String(pos);
        targetSuit.value = cardCode[0];
        targetRank.value = cardCode.slice(1);
        const active = modeSeg.querySelector('.seg-btn.active');
        if (active && active.dataset.mode === 'fair') {
          syncModeUI('nth');
        }
        updateStackPreview();
        showToast(`Mnemonica 已锁定：第 ${pos} 位 (${DATA.formatCard(cardCode).label})`);
      }
    });

    toggleStackTableBtn.addEventListener('click', () => {
      const hidden = stackMiniGrid.classList.toggle('hidden');
      toggleStackTableBtn.textContent = hidden ? '展开 52 张速查 ▾' : '收起速查表 ▴';
      if (!hidden) updateStackPreview();
    });

    saveMagicBtn.addEventListener('click', () => {
      collectMagicForm();
      magicModal.classList.remove('open');
      showToast(magicState.mode === 'fair' ? '已切回日常公平模式' : '已静默就绪');
    });

    resetFairBtn.addEventListener('click', () => {
      magicState.mode = 'fair';
      magicState.attemptCount = 0;
      magicState.stealthArmed = false;
      magicState.targetNumber = null;
      magicState.targetCard = null;
      magicState.displayMode = 'both';
      saveState();
      updateStealthIndicator();
      magicModal.classList.remove('open');
      showToast('已还原为 100% 公平模式');
    });

    closeMagicBtn.addEventListener('click', () => {
      magicModal.classList.remove('open');
    });

    copyMagicUrlBtn.addEventListener('click', () => {
      collectMagicForm();
      const payload = {
        m: 'nth',
        n: magicState.hitOnNth || 2,
        tn: magicState.targetNumber,
        tc: magicState.targetCard,
        dm: magicState.displayMode
      };
      const token = encodeMagicPayload(payload);
      const base = window.location.origin === 'null' || window.location.protocol === 'file:'
        ? window.location.href.split('?')[0]
        : window.location.origin + window.location.pathname;
      const url = `${base}?k=${token}`;

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(() => {
          showToast(window.location.protocol === 'file:' ? '已复制（部署到公网后即可发给观众）' : '已复制观众专属加密链接！', 2600);
        }).catch(() => {
          window.prompt('请复制下方链接发给观众：', url);
        });
      } else {
        window.prompt('请复制下方链接发给观众：', url);
      }
    });
  }

  // === 生成高清宣纸签文纪念图 (Canvas) ===
  function exportSlipImage() {
    if (!currentResult) return;
    const { slip, almanac, luckyNum, card, displayMode } = currentResult;

    const canvas = document.createElement('canvas');
    const W = 750;
    const H = 1080;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // 1. 宣纸底色
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#FAF5EC');
    grad.addColorStop(1, '#EFE5D5');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // 2. 双层烫金内框
    ctx.strokeStyle = 'rgba(184, 145, 73, 0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 36, W - 72, H - 72);
    ctx.strokeStyle = 'rgba(184, 145, 73, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(50, 50, W - 100, H - 100);

    // 3. 顶部落款与签号
    ctx.fillStyle = '#938577';
    ctx.font = '26px "Songti SC", "Noto Serif SC", serif';
    ctx.fillText(`一签 · 第 ${DATA.toChineseFormal(luckyNum)} 签`, 88, 126);

    // 标题
    ctx.fillStyle = '#231D19';
    ctx.font = 'bold 58px "Songti SC", "Noto Serif SC", serif';
    ctx.fillText(slip.title, 88, 206);

    // 朱砂签等印章
    const badgeColor = slip.tier === 'bait' ? '#6D6157' : '#B9362C';
    ctx.fillStyle = badgeColor;
    roundRect(ctx, W - 224, 102, 136, 58, 12);
    ctx.fill();
    ctx.fillStyle = '#FAF5EC';
    ctx.font = 'bold 30px "Songti SC", "Noto Serif SC", serif';
    ctx.textAlign = 'center';
    ctx.fillText(slip.level, W - 156, 141);
    ctx.textAlign = 'left';

    // 分割线
    ctx.strokeStyle = 'rgba(111, 76, 43, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(88, 246);
    ctx.lineTo(W - 88, 246);
    ctx.stroke();

    // 4. 签诗框
    ctx.fillStyle = 'rgba(232, 222, 204, 0.55)';
    roundRect(ctx, 88, 282, W - 176, 268, 18);
    ctx.fill();

    ctx.fillStyle = '#231D19';
    ctx.font = '34px "Songti SC", "Noto Serif SC", serif';
    ctx.textAlign = 'center';
    slip.poem.forEach((line, i) => {
      ctx.fillText(line, W / 2, 348 + i * 56);
    });
    ctx.textAlign = 'left';

    // 5. 白话解签（自动换行）
    ctx.fillStyle = '#5C5147';
    ctx.font = '27px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    wrapText(ctx, slip.explain, 92, 608, W - 184, 44);

    // 6. 今日黄历依据与宜忌
    ctx.fillStyle = '#938577';
    ctx.font = '20px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText(`黄历 · ${almanac.basisLabel}`, 92, 718);

    ctx.fillStyle = '#3F7A58';
    ctx.font = 'bold 24px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText('宜', 92, 766);
    ctx.fillStyle = '#4A4038';
    ctx.font = '24px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText(almanac.yi, 134, 766);

    ctx.fillStyle = '#9B4B43';
    ctx.font = 'bold 24px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText('忌', 92, 812);
    ctx.fillStyle = '#4A4038';
    ctx.font = '24px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText(almanac.ji, 134, 812);

    // 7. 底部吉数 & 守护牌卡片
    ctx.fillStyle = '#F6ECDC';
    ctx.strokeStyle = 'rgba(184, 145, 73, 0.45)';
    ctx.lineWidth = 2;
    roundRect(ctx, 88, 862, W - 176, 112, 16);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    if (displayMode === 'both') {
      ctx.fillStyle = '#8F8173';
      ctx.font = '22px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText('今日吉数', W * 0.32, 904);
      ctx.fillText('守护牌', W * 0.68, 904);

      ctx.fillStyle = '#231D19';
      ctx.font = 'bold 42px "Songti SC", serif';
      ctx.fillText(String(luckyNum), W * 0.32, 954);

      ctx.fillStyle = card && card.color === 'red' ? '#B9362C' : '#231D19';
      ctx.fillText(card ? card.label : '', W * 0.68, 954);
    } else if (displayMode === 'num') {
      ctx.fillStyle = '#8F8173';
      ctx.font = '22px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText('今日吉数', W / 2, 904);
      ctx.fillStyle = '#231D19';
      ctx.font = 'bold 44px "Songti SC", serif';
      ctx.fillText(String(luckyNum), W / 2, 954);
    } else {
      ctx.fillStyle = '#8F8173';
      ctx.font = '22px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText('今日守护牌', W / 2, 904);
      ctx.fillStyle = card && card.color === 'red' ? '#B9362C' : '#231D19';
      ctx.font = 'bold 44px "Songti SC", serif';
      ctx.fillText(card ? card.label : '', W / 2, 954);
    }

    // 底部日期
    const d = new Date();
    ctx.fillStyle = '#A19385';
    ctx.font = '20px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText(`一签 · ${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`, W / 2, 1020);

    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `一签_${slip.title}_${luckyNum}.png`;
    a.click();
    showToast('已保存签文纪念图');
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapText(ctx, text, x, y, maxW, lineH) {
    let line = '';
    let cy = y;
    for (let i = 0; i < text.length; i++) {
      const test = line + text[i];
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, cy);
        line = text[i];
        cy += lineH;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, cy);
  }

  // === 历史签簿 ===
  function openHistoryModal() {
    const list = getHistory();
    if (!list.length) {
      historyList.innerHTML = '<div style="text-align:center;color:#938577;padding:28px 0;font-size:13px;">今日尚未求签，轻摇竹筒试一试吧</div>';
    } else {
      historyList.innerHTML = list.map((item) => {
        const extra =
          item.displayMode === 'num'
            ? `吉数 ${item.luckyNum}`
            : item.displayMode === 'card'
            ? `守护牌 ${item.cardLabel}`
            : `吉数 ${item.luckyNum} · ${item.cardLabel}`;
        return `
          <div class="history-item">
            <div>
              <div style="font-weight:600;color:#231d19;">${item.title} <span style="font-size:12px;color:#b9362c;margin-left:4px;">${item.level}</span></div>
              <div class="history-meta">${item.time} · ${extra}</div>
            </div>
            <div style="font-size:18px;font-weight:700;color:#6f4c2b;">${item.displayMode === 'card' ? item.cardLabel : item.luckyNum}</div>
          </div>
        `;
      }).join('');
    }
    historyModal.classList.add('open');
  }

  // === 注册离线 Service Worker ===
  function registerSW() {
    if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  // === 初始化 ===
  function init() {
    formatTodayHeader();
    loadState();
    checkIncomingCipherUrl();
    populateRankSelects();
    updateStealthIndicator();
    initMotionSupport();
    setupSecretEntry();
    setupMagicPanelEvents();
    registerSW();

    shakeBtn.addEventListener('click', startAnimatedShake);
    cylinderStage.addEventListener('click', startAnimatedShake);

    muteBtn.addEventListener('click', () => {
      const next = !AUDIO.isMuted();
      AUDIO.setMuted(next);
      muteBtn.textContent = next ? '🔇 静' : '🔊 声';
      if (!next) {
        AUDIO.unlock();
        AUDIO.playRattleBurst(0.45);
      }
    });

    historyBtn.addEventListener('click', openHistoryModal);
    closeHistoryBtn.addEventListener('click', () => historyModal.classList.remove('open'));
    historyModal.addEventListener('click', (e) => {
      if (e.target === historyModal) historyModal.classList.remove('open');
    });

    redrawBtn.addEventListener('click', () => {
      slipModal.classList.remove('open');
      setTimeout(startAnimatedShake, 220);
    });

    saveCardBtn.addEventListener('click', exportSlipImage);

    slipModal.addEventListener('click', (e) => {
      if (e.target === slipModal) slipModal.classList.remove('open');
    });

    magicModal.addEventListener('click', (e) => {
      if (e.target === magicModal) magicModal.classList.remove('open');
    });
  }

  init();
})();
