// 《一签》核心交互、加速度摇签、莫妮卡叠牌联动、暗门遥控与签文生图引擎

(function () {
  const DATA = window.FORTUNE_DATA;
  const AUDIO = window.BAMBOO_AUDIO;
  const SCENE3D = window.FORTUNE_3D;
  const STORAGE_KEY = 'yiqian_state_v1';
  const HISTORY_KEY = 'yiqian_history_v1';

  // === DOM 引用 ===
  const $ = (id) => document.getElementById(id);
  const stageCanvas = $('stageCanvas');
  const sealBtn = $('sealBtn');
  const sealDot = $('sealDot');
  const dateLine = $('dateLine');
  const almanacSubline = $('almanacSubline');
  const muteBtn = $('muteBtn');
  const iconSoundOn = $('iconSoundOn');
  const iconSoundOff = $('iconSoundOff');
  const muteLabel = $('muteLabel');
  const historyBtn = $('historyBtn');
  const stagePrompt = $('stagePrompt');
  const cylinderStage = $('cylinderStage');
  const shakeMeterWrap = $('shakeMeterWrap');
  const shakeMeterFill = $('shakeMeterFill');
  const shakeBtn = $('shakeBtn');
  const enableMotionBtn = $('enableMotionBtn');
  const hintText = $('hintText');
  const footerMotto = $('footerMotto');
  const stealthCorner = $('stealthCorner');

  // 签文结果（直接展开为精美高清签卡）
  const slipModal = $('slipModal');
  const posterThemePills = $('posterThemePills');
  const closeSlipBtn = $('closeSlipBtn');
  const posterPreviewImg = $('posterPreviewImg');
  const redrawBtn = $('redrawBtn');
  const sharePosterBtn = $('sharePosterBtn');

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
  let currentPosterTheme = 'ink';
  let currentPosterDataUrl = '';
  let currentPosterBlob = null;
  let isDrawing = false;
  let shakeEnergy = 0;
  let lastShakeSample = null;
  let lastRattleSoundTs = 0;
  let decayTimer = null;
  let motionListening = false;
  let toastTimer = null;
  let lastFocusedEl = null;

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function closeModal(modalEl) {
    if (!modalEl || !modalEl.classList.contains('open')) return;
    modalEl.classList.remove('open');
    if (modalEl === slipModal && SCENE3D) {
      SCENE3D.resetEject();
    }
    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      try { lastFocusedEl.focus(); } catch (_) {}
      lastFocusedEl = null;
    }
  }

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
    dateLine.textContent = `${m}月${day}日 · ${alm.jianChu}`;
    if (almanacSubline) {
      const topYi = alm.yi.split('、').slice(0, 2).join('、');
      almanacSubline.textContent = `${alm.ganZhiFull} · ${alm.godName}${alm.godType} · 宜${topYi}`;
    }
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
      cardCode: result.card ? result.card.code : '',
      cardLabel: result.card ? result.card.label : '',
      displayMode: result.displayMode,
      almanac: result.almanac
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

  // === 直接展开为精美高清签卡 ===
  function renderSlipModal(result, skipHistory) {
    lastFocusedEl = document.activeElement;
    currentResult = result;
    updatePosterPreview();
    if (!skipHistory) {
      pushHistory(result);
    }
    slipModal.classList.add('open');
    closeSlipBtn.focus({ preventScroll: true });
    AUDIO.playChime();
  }

  // === 摇签动画与 3D 物理反馈 ===
  function setMeter(val) {
    shakeEnergy = Math.max(0, Math.min(100, val));
    shakeMeterFill.style.width = shakeEnergy + '%';
    if (shakeMeterWrap) {
      shakeMeterWrap.classList.toggle('active', shakeEnergy > 1);
    }
  }

  function triggerVibrate(pattern) {
    if (navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch (_) {}
    }
  }

  function completeDraw() {
    if (isDrawing) return;
    isDrawing = true;
    setMeter(100);

    const result = drawFortune();
    const reduced = prefersReducedMotion();
    if (SCENE3D) {
      SCENE3D.setShaking(false, 0);
      SCENE3D.triggerEject(result.slip.level.slice(0, 2));
    }

    AUDIO.playStickDrop();
    triggerVibrate([30, 45, 20]);
    stagePrompt.textContent = '灵签已落，展开一观';

    setTimeout(() => {
      renderSlipModal(result);
      setMeter(0);
      isDrawing = false;
      stagePrompt.textContent = '默念心中所问，轻摇竹筒';
    }, reduced ? 160 : 720);
  }

  // 点击按钮/签筒时的 3D 模拟摇晃流程（桌面与手机通用）
  function startAnimatedShake() {
    if (isDrawing || slipModal.classList.contains('open') || magicModal.classList.contains('open')) return;
    AUDIO.unlock();
    requestMotionIfNeededSilently();
    if (SCENE3D) SCENE3D.resetEject();

    if (prefersReducedMotion()) {
      AUDIO.playRattleBurst(0.7);
      completeDraw();
      return;
    }

    isDrawing = true;
    if (SCENE3D) SCENE3D.setShaking(true, 0.75);
    stagePrompt.textContent = '竹签轻响，心诚则灵…';

    const startTs = performance.now();
    const duration = 900;
    let lastBurst = 0;

    function tick(now) {
      const elapsed = now - startTs;
      const pct = Math.min(100, (elapsed / duration) * 100);
      setMeter(pct);
      if (SCENE3D) SCENE3D.setShaking(true, 0.55 + (pct / 100) * 0.45);

      if (now - lastBurst > 145) {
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
      if (SCENE3D) SCENE3D.pulseShake(Math.min(1, delta / 24));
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
          if (SCENE3D) SCENE3D.setShaking(false, 0);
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
    hintText.textContent = '摇晃手机或轻触竹筒，不满意可随时重摇';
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

  // === 藏品级高清竖版签卡渲染引擎 (1080x1620，双主题：洒金宣纸 / 玄墨鎏金) ===
  function renderPosterCanvas(result, theme) {
    const { slip, almanac, luckyNum, card, displayMode } = result;
    const isDark = theme === 'ink';

    const canvas = document.createElement('canvas');
    const W = 1080;
    const H = 1620;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    const C = isDark
      ? {
          bgTop: '#191512',
          bgMid: '#13100E',
          bgBot: '#0D0B0A',
          glowA: 'rgba(214, 178, 108, 0.10)',
          glowB: 'rgba(185, 54, 44, 0.08)',
          frameOuter: 'rgba(218, 185, 118, 0.56)',
          frameInner: 'rgba(218, 185, 118, 0.24)',
          corner: 'rgba(229, 198, 134, 0.88)',
          moonFill: 'rgba(218, 185, 118, 0.055)',
          moonStroke: 'rgba(218, 185, 118, 0.16)',
          bamboo: 'rgba(218, 185, 118, 0.09)',
          inkMain: '#F5ECDD',
          inkSoft: '#C6BAA9',
          inkMuted: '#8E8274',
          gold: '#D9B671',
          red: '#CE453A',
          poemBg: 'rgba(255, 248, 232, 0.045)',
          poemBorder: 'rgba(218, 185, 118, 0.22)',
          almanacBg: 'rgba(255, 248, 232, 0.04)',
          almanacBorder: 'rgba(218, 185, 118, 0.18)',
          yiTag: '#4B8E67',
          jiTag: '#B8544A',
          tokenBgTop: '#211C18',
          tokenBgBot: '#171310',
          tokenBorder: 'rgba(218, 185, 118, 0.36)',
          miniCardBg: '#FAF5EB',
          miniCardBorder: '#D5B87B',
          miniBlack: '#1E1916',
          miniRed: '#B9362C',
          fleckA: 'rgba(224, 193, 128, 0.16)',
          fleckB: 'rgba(255, 245, 224, 0.045)'
        }
      : {
          bgTop: '#FCF8F0',
          bgMid: '#F6EFE2',
          bgBot: '#ECE1CE',
          glowA: 'rgba(206, 169, 102, 0.14)',
          glowB: 'rgba(185, 54, 44, 0.06)',
          frameOuter: 'rgba(176, 136, 68, 0.56)',
          frameInner: 'rgba(176, 136, 68, 0.24)',
          corner: 'rgba(166, 124, 56, 0.85)',
          moonFill: 'rgba(255, 253, 247, 0.72)',
          moonStroke: 'rgba(184, 145, 73, 0.22)',
          bamboo: 'rgba(107, 84, 58, 0.075)',
          inkMain: '#221C18',
          inkSoft: '#52473E',
          inkMuted: '#8D7F71',
          gold: '#A8803B',
          red: '#B8342A',
          poemBg: 'rgba(255, 252, 245, 0.76)',
          poemBorder: 'rgba(184, 145, 73, 0.30)',
          almanacBg: 'rgba(237, 226, 206, 0.48)',
          almanacBorder: 'rgba(166, 128, 66, 0.22)',
          yiTag: '#3E7A57',
          jiTag: '#A2483F',
          tokenBgTop: '#FBF6EC',
          tokenBgBot: '#EFE3CE',
          tokenBorder: 'rgba(184, 145, 73, 0.46)',
          miniCardBg: '#FFFDF8',
          miniCardBorder: '#C7A464',
          miniBlack: '#221C18',
          miniRed: '#B8342A',
          fleckA: 'rgba(196, 156, 82, 0.22)',
          fleckB: 'rgba(116, 88, 56, 0.045)'
        };

    // 1. 宣纸 / 玄墨渐变底色
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, C.bgTop);
    bgGrad.addColorStop(0.55, C.bgMid);
    bgGrad.addColorStop(1, C.bgBot);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 柔和晕染光晕
    const radA = ctx.createRadialGradient(W * 0.22, H * 0.16, 20, W * 0.22, H * 0.16, 520);
    radA.addColorStop(0, C.glowA);
    radA.addColorStop(1, 'transparent');
    ctx.fillStyle = radA;
    ctx.fillRect(0, 0, W, H);

    const radB = ctx.createRadialGradient(W * 0.82, H * 0.82, 20, W * 0.82, H * 0.82, 480);
    radB.addColorStop(0, C.glowB);
    radB.addColorStop(1, 'transparent');
    ctx.fillStyle = radB;
    ctx.fillRect(0, 0, W, H);

    // 2. 确定性伪随机撒金宣纸纤维与金箔星点（保证两套风格都具手工纸质感）
    let seed = luckyNum * 997 + (isDark ? 313 : 107);
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 240; i++) {
      const fx = rand() * W;
      const fy = rand() * H;
      const len = 4 + rand() * 14;
      const ang = rand() * Math.PI * 2;
      ctx.strokeStyle = C.fleckB;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
      ctx.stroke();
    }
    // 撒金碎箔
    for (let i = 0; i < 65; i++) {
      const gx = 64 + rand() * (W - 128);
      const gy = 64 + rand() * (H - 128);
      const sz = 1.6 + rand() * 4.2;
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(rand() * Math.PI);
      ctx.fillStyle = C.fleckA;
      ctx.fillRect(-sz / 2, -sz / 2, sz, sz * (0.6 + rand() * 0.7));
      ctx.restore();
    }

    // 3. 水墨圆月与右上角写意竹叶剪影
    ctx.save();
    ctx.beginPath();
    ctx.arc(W / 2, 540, 260, 0, Math.PI * 2);
    ctx.fillStyle = C.moonFill;
    ctx.fill();
    ctx.strokeStyle = C.moonStroke;
    ctx.lineWidth = 2;
    ctx.stroke();

    // 写意竹枝与竹叶（右上隅）
    ctx.strokeStyle = C.bamboo;
    ctx.fillStyle = C.bamboo;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(W - 68, 92);
    ctx.quadraticCurveTo(W - 180, 230, W - 265, 385);
    ctx.stroke();

    const drawLeaf = (lx, ly, rot, len, wid) => {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(len * 0.45, -wid, len, 0);
      ctx.quadraticCurveTo(len * 0.45, wid, 0, 0);
      ctx.fill();
      ctx.restore();
    };
    drawLeaf(W - 140, 178, 2.35, 115, 15);
    drawLeaf(W - 142, 182, 2.82, 95, 12);
    drawLeaf(W - 196, 260, 2.15, 125, 16);
    drawLeaf(W - 200, 265, 2.65, 102, 13);
    drawLeaf(W - 242, 340, 2.48, 86, 11);
    ctx.restore();

    // 4. 宋式双金线边框与四角云纹折角
    ctx.strokeStyle = C.frameOuter;
    ctx.lineWidth = 3;
    ctx.strokeRect(46, 46, W - 92, H - 92);
    ctx.strokeStyle = C.frameInner;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(64, 64, W - 128, H - 128);

    const drawCorner = (cx, cy, sx, sy) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(sx, sy);
      ctx.strokeStyle = C.corner;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(0, 34);
      ctx.lineTo(0, 0);
      ctx.lineTo(34, 0);
      ctx.moveTo(10, 26);
      ctx.lineTo(10, 10);
      ctx.lineTo(26, 10);
      ctx.stroke();
      ctx.restore();
    };
    drawCorner(56, 56, 1, 1);
    drawCorner(W - 56, 56, -1, 1);
    drawCorner(56, H - 56, 1, -1);
    drawCorner(W - 56, H - 56, -1, -1);

    // 5. 顶部策展抬头：左为岁次干支，右为朱砂签等方印
    ctx.fillStyle = C.gold;
    ctx.font = '600 28px "Songti SC", "Noto Serif SC", "STSong", serif';
    ctx.textAlign = 'left';
    ctx.fillText('一 签  ·  每 日 灵 签', 110, 142);

    ctx.fillStyle = C.inkMuted;
    ctx.font = '24px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(`岁次 ${almanac.ganZhiFull}`, 110, 184);

    // 签等朱砂方印（吉用朱砂红、平用古铜金、凶用沉稳玄灰）
    const isXiong = slip.level === '小凶' || slip.level === '下下签';
    const isPing = slip.level === '中平';
    const sealColor = isXiong ? '#5F564F' : isPing ? '#9A7844' : C.red;
    const sealX = W - 266;
    const sealY = 104;
    const sealW = 156;
    const sealH = 74;

    ctx.fillStyle = sealColor;
    roundRect(ctx, sealX, sealY, sealW, sealH, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(252, 246, 236, 0.42)';
    ctx.lineWidth = 2;
    roundRect(ctx, sealX + 7, sealY + 7, sealW - 14, sealH - 14, 7);
    ctx.stroke();

    ctx.fillStyle = '#FCF7EE';
    ctx.font = 'bold 34px "Songti SC", "Noto Serif SC", "STSong", serif';
    ctx.textAlign = 'center';
    ctx.fillText(slip.level, sealX + sealW / 2, sealY + 50);

    // 细金分隔线
    ctx.strokeStyle = C.frameInner;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(110, 224);
    ctx.lineTo(W - 110, 224);
    ctx.stroke();

    // 6. 签号与大气宋体签题
    ctx.textAlign = 'center';
    ctx.fillStyle = C.gold;
    ctx.font = '28px "Songti SC", "Noto Serif SC", serif';
    ctx.fillText(`—  第 ${DATA.toChineseFormal(luckyNum)} 签  —`, W / 2, 294);

    ctx.fillStyle = C.inkMain;
    ctx.font = 'bold 84px "Songti SC", "Noto Serif SC", "STSong", serif';
    const spacedTitle = slip.title.split('').join(' ');
    ctx.fillText(spacedTitle, W / 2, 398);

    // 标题下菱形金饰线
    ctx.strokeStyle = C.frameOuter;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 170, 434);
    ctx.lineTo(W / 2 - 18, 434);
    ctx.moveTo(W / 2 + 18, 434);
    ctx.lineTo(W / 2 + 170, 434);
    ctx.stroke();
    ctx.fillStyle = C.gold;
    ctx.save();
    ctx.translate(W / 2, 434);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();

    // 7. 中央雅致签诗匾额
    const poemX = 118;
    const poemY = 478;
    const poemW = W - 236;
    const poemH = 342;
    ctx.fillStyle = C.poemBg;
    ctx.strokeStyle = C.poemBorder;
    ctx.lineWidth = 2;
    roundRect(ctx, poemX, poemY, poemW, poemH, 20);
    ctx.fill();
    ctx.stroke();

    // 诗框内左右极细竖装饰线
    ctx.strokeStyle = C.frameInner;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(poemX + 26, poemY + 34);
    ctx.lineTo(poemX + 26, poemY + poemH - 34);
    ctx.moveTo(poemX + poemW - 26, poemY + 34);
    ctx.lineTo(poemX + poemW - 26, poemY + poemH - 34);
    ctx.stroke();

    ctx.fillStyle = C.inkMain;
    ctx.font = '44px "Songti SC", "Noto Serif SC", "STSong", serif';
    ctx.textAlign = 'center';
    slip.poem.forEach((line, idx) => {
      ctx.fillText(line, W / 2, poemY + 86 + idx * 66);
    });

    // 8. 现代散文风白话解签
    ctx.textAlign = 'left';
    ctx.fillStyle = C.inkSoft;
    ctx.font = '32px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    wrapText(ctx, slip.explain, 124, 888, W - 248, 52);

    // 9. 真实老黄历卡区（干支依据 + 宜/忌）
    const almX = 118;
    const almY = 1030;
    const almW = W - 236;
    const almH = 188;
    ctx.fillStyle = C.almanacBg;
    ctx.strokeStyle = C.almanacBorder;
    ctx.lineWidth = 1.6;
    roundRect(ctx, almX, almY, almW, almH, 16);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = C.inkMuted;
    ctx.font = '23px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(`老黄历依据 · ${almanac.basisLabel}`, W / 2, almY + 42);

    // 宜
    ctx.textAlign = 'left';
    ctx.fillStyle = C.yiTag;
    roundRect(ctx, almX + 34, almY + 66, 42, 40, 9);
    ctx.fill();
    ctx.fillStyle = '#FFF';
    ctx.font = 'bold 24px -apple-system, "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('宜', almX + 55, almY + 95);

    ctx.textAlign = 'left';
    ctx.fillStyle = C.inkMain;
    ctx.font = '27px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(almanac.yi, almX + 94, almY + 96);

    // 忌
    ctx.fillStyle = C.jiTag;
    roundRect(ctx, almX + 34, almY + 122, 42, 40, 9);
    ctx.fill();
    ctx.fillStyle = '#FFF';
    ctx.font = 'bold 24px -apple-system, "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('忌', almX + 55, almY + 151);

    ctx.textAlign = 'left';
    ctx.fillStyle = C.inkMain;
    ctx.font = '27px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(almanac.ji, almX + 94, almY + 152);

    // 10. 底部藏品级「今日吉数 + 微缩扑克守护牌」双印章卡槽
    const tokY = 1254;
    const tokH = 196;
    const gap = 28;
    const fullW = W - 236;

    const drawTokenBox = (bx, bw) => {
      const tg = ctx.createLinearGradient(bx, tokY, bx, tokY + tokH);
      tg.addColorStop(0, C.tokenBgTop);
      tg.addColorStop(1, C.tokenBgBot);
      ctx.fillStyle = tg;
      ctx.strokeStyle = C.tokenBorder;
      ctx.lineWidth = 2;
      roundRect(ctx, bx, tokY, bw, tokH, 20);
      ctx.fill();
      ctx.stroke();
    };

    const drawNumContent = (bx, bw) => {
      ctx.textAlign = 'center';
      ctx.fillStyle = C.inkMuted;
      ctx.font = '25px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText('今日吉数', bx + bw / 2, tokY + 54);

      ctx.fillStyle = C.inkMain;
      ctx.font = 'bold 82px "Songti SC", "Noto Serif SC", Georgia, serif';
      ctx.fillText(String(luckyNum), bx + bw / 2, tokY + 148);
    };

    const drawCardContent = (bx, bw) => {
      if (!card) return;
      ctx.textAlign = 'center';
      ctx.fillStyle = C.inkMuted;
      ctx.font = '25px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText('今日守护牌', bx + bw / 2, tokY + 46);

      // 绘制微缩精致复古扑克牌徽章（整体视觉居中）
      const cw = 80;
      const ch = 110;
      const cx = bx + bw / 2 - 122;
      const cy = tokY + 64;

      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.22)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 5;
      ctx.fillStyle = C.miniCardBg;
      roundRect(ctx, cx, cy, cw, ch, 10);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = C.miniCardBorder;
      ctx.lineWidth = 2;
      roundRect(ctx, cx, cy, cw, ch, 10);
      ctx.stroke();

      const cardColor = card.color === 'red' ? C.miniRed : C.miniBlack;
      ctx.fillStyle = cardColor;
      ctx.textAlign = 'left';
      ctx.font = 'bold 21px Georgia, serif';
      ctx.fillText(card.rank, cx + 9, cy + 27);
      ctx.font = '19px Georgia, serif';
      ctx.fillText(card.suit, cx + 10, cy + 47);

      ctx.textAlign = 'center';
      ctx.font = '38px Georgia, serif';
      ctx.fillText(card.suit, cx + cw / 2 + 4, cy + 86);

      // 徽章右侧大号牌名
      ctx.textAlign = 'left';
      ctx.fillStyle = card.color === 'red' ? C.red : C.inkMain;
      ctx.font = 'bold 42px "Songti SC", "Noto Serif SC", Georgia, serif';
      ctx.fillText(card.cnLabel, cx + cw + 20, tokY + 132);
    };

    if (displayMode === 'both') {
      const halfW = (fullW - gap) / 2;
      drawTokenBox(118, halfW);
      drawNumContent(118, halfW);
      drawTokenBox(118 + halfW + gap, halfW);
      drawCardContent(118 + halfW + gap, halfW);
    } else if (displayMode === 'num') {
      drawTokenBox(118, fullW);
      drawNumContent(118, fullW);
    } else {
      drawTokenBox(118, fullW);
      drawCardContent(118, fullW);
    }

    // 11. 底部落款 + 微小朱砂闲章
    const d = new Date();
    const dateStr = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = C.inkMuted;
    ctx.font = '24px "Songti SC", "Noto Serif SC", serif';
    ctx.fillText(`一 签  ·  心 诚 则 灵  ·  ${dateStr}`, W / 2 - 22, 1522);

    // 落款末尾一枚精致朱砂小圆印
    ctx.fillStyle = C.red;
    ctx.beginPath();
    ctx.arc(W / 2 + 206, 1513, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FCF7EE';
    ctx.font = 'bold 20px "Songti SC", serif';
    ctx.fillText('签', W / 2 + 206, 1520);

    return canvas;
  }

  function dataUrlToBlob(dataUrl) {
    const parts = dataUrl.split(',');
    const mime = parts[0].match(/:(.*?);/)[1];
    const bin = atob(parts[1]);
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return new Blob([u8], { type: mime });
  }

  function updatePosterPreview() {
    if (!currentResult) return;
    const canvas = renderPosterCanvas(currentResult, currentPosterTheme);
    currentPosterDataUrl = canvas.toDataURL('image/png');
    posterPreviewImg.src = currentPosterDataUrl;
    currentPosterBlob = dataUrlToBlob(currentPosterDataUrl);
  }

  async function shareOrDownloadPoster() {
    if (!currentResult || !currentPosterDataUrl) return;
    const filename = `一签_${currentResult.slip.title}_${currentResult.luckyNum}.png`;
    const blob = currentPosterBlob || dataUrlToBlob(currentPosterDataUrl);

    // 1. 优先调用手机系统原生分享面板（iPhone/Android 可直接点「存储图像」或 AirDrop 给观众）
    if (navigator.share) {
      try {
        const file = new File([blob], filename, { type: 'image/png' });
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: `一签 · ${currentResult.slip.title}`
          });
          return;
        }
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }

    // 2. 桌面与支持下载的浏览器使用 Blob URL 触发下载
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
    showToast('若手机未弹出下载，直接长按上方签卡即可保存相册', 3200);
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

  // === 历史签簿（点击任意历史记录可重新展开精美签卡） ===
  function openHistoryModal() {
    lastFocusedEl = document.activeElement;
    const list = getHistory();
    if (!list.length) {
      historyList.innerHTML = '<div style="text-align:center;color:#9f9181;padding:28px 0;font-size:13px;">今日尚未求签，轻摇竹筒试一试吧</div>';
    } else {
      historyList.innerHTML = list.map((item, idx) => {
        const extra =
          item.displayMode === 'num'
            ? `吉数 ${item.luckyNum}`
            : item.displayMode === 'card'
            ? `守护牌 ${item.cardLabel}`
            : `吉数 ${item.luckyNum} · ${item.cardLabel}`;
        const badgeColor = item.level === '小凶' || item.level === '下下签'
          ? '#a99d91'
          : item.level === '中平'
          ? '#d6b26c'
          : '#e25c4e';
        return `
          <button type="button" class="history-item" data-idx="${idx}">
            <div>
              <div style="font-weight:600;color:#f6efe3;font-size:15px;">${item.title} <span style="font-size:12px;color:${badgeColor};margin-left:6px;">${item.level}</span></div>
              <div class="history-meta">${item.time} · ${extra}</div>
            </div>
            <div style="font-size:19px;font-weight:700;color:#d6b26c;font-family:Georgia,serif;font-variant-numeric:tabular-nums;">${item.displayMode === 'card' ? item.cardLabel : item.luckyNum}</div>
          </button>
        `;
      }).join('');
    }
    historyModal.classList.add('open');
    closeHistoryBtn.focus({ preventScroll: true });
  }

  function reopenHistoryItem(idx) {
    const list = getHistory();
    const item = list[idx];
    if (!item) return;
    const slip = DATA.slips.find((s) => s.title === item.title) || DATA.slips[0];
    const cardCode = item.cardCode || DATA.getMnemonicaCardAt(item.luckyNum || 1);
    const almanac = item.almanac || DATA.getTodayAlmanac(new Date());
    historyModal.classList.remove('open');
    renderSlipModal({
      slip,
      almanac,
      luckyNum: item.luckyNum || 1,
      card: DATA.formatCard(cardCode),
      displayMode: item.displayMode || 'both'
    }, true);
  }

  // === 注册离线 Service Worker ===
  function registerSW() {
    if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  // === 初始化 ===
  function init() {
    if (SCENE3D && stageCanvas) {
      SCENE3D.init(stageCanvas);
    }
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

    // 3D 签筒支持轻点求签，也支持按住左右拖拽真实摇晃
    let dragActive = false;
    let dragMoved = 0;
    let lastDragX = 0;
    let lastDragY = 0;

    cylinderStage.addEventListener('pointerdown', (e) => {
      if (isDrawing || slipModal.classList.contains('open') || magicModal.classList.contains('open')) return;
      AUDIO.unlock();
      dragActive = true;
      dragMoved = 0;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
    });

    window.addEventListener('pointermove', (e) => {
      if (!dragActive || isDrawing) return;
      const dist = Math.hypot(e.clientX - lastDragX, e.clientY - lastDragY);
      lastDragX = e.clientX;
      lastDragY = e.clientY;
      dragMoved += dist;
      if (dist > 6) {
        if (SCENE3D) SCENE3D.pulseShake(Math.min(1, dist / 24));
        setMeter(shakeEnergy + Math.min(14, dist * 0.42));
        stagePrompt.textContent = '继续摇晃，即将落签…';
        const now = performance.now();
        if (now - lastRattleSoundTs > 135) {
          AUDIO.playRattleBurst(Math.min(1, 0.45 + dist / 35));
          lastRattleSoundTs = now;
        }
        if (shakeEnergy >= 100) {
          dragActive = false;
          completeDraw();
        }
      }
    });

    window.addEventListener('pointerup', () => {
      if (!dragActive) return;
      dragActive = false;
      if (dragMoved < 14) {
        startAnimatedShake();
      } else if (!isDrawing) {
        if (SCENE3D) SCENE3D.setShaking(false, 0);
        if (shakeEnergy >= 55) {
          completeDraw();
        } else {
          setMeter(0);
          stagePrompt.textContent = '默念心中所问，轻摇竹筒';
        }
      }
    });

    cylinderStage.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        startAnimatedShake();
      }
    });

    muteBtn.addEventListener('click', () => {
      const next = !AUDIO.isMuted();
      AUDIO.setMuted(next);
      iconSoundOn.classList.toggle('hidden', next);
      iconSoundOff.classList.toggle('hidden', !next);
      muteLabel.textContent = next ? '静音' : '声效';
      muteBtn.setAttribute('aria-pressed', String(next));
      if (!next) {
        AUDIO.unlock();
        AUDIO.playRattleBurst(0.45);
      }
    });

    historyBtn.addEventListener('click', openHistoryModal);
    closeHistoryBtn.addEventListener('click', () => closeModal(historyModal));
    historyModal.addEventListener('click', (e) => {
      if (e.target === historyModal) closeModal(historyModal);
    });
    historyList.addEventListener('click', (e) => {
      const row = e.target.closest('.history-item[data-idx]');
      if (!row) return;
      reopenHistoryItem(Number(row.dataset.idx));
    });

    redrawBtn.addEventListener('click', () => {
      slipModal.classList.remove('open');
      if (SCENE3D) SCENE3D.resetEject();
      setTimeout(startAnimatedShake, 200);
    });

    posterThemePills.addEventListener('click', (e) => {
      const btn = e.target.closest('.theme-pill');
      if (!btn) return;
      currentPosterTheme = btn.dataset.theme;
      posterThemePills.querySelectorAll('.theme-pill').forEach((p) => {
        const active = p === btn;
        p.classList.toggle('active', active);
        p.setAttribute('aria-selected', String(active));
      });
      updatePosterPreview();
    });

    closeSlipBtn.addEventListener('click', () => closeModal(slipModal));
    sharePosterBtn.addEventListener('click', shareOrDownloadPoster);

    slipModal.addEventListener('click', (e) => {
      if (e.target === slipModal) closeModal(slipModal);
    });

    magicModal.addEventListener('click', (e) => {
      if (e.target === magicModal) closeModal(magicModal);
    });

    // Escape 键优雅关闭当前弹窗并归还焦点
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (magicModal.classList.contains('open')) closeModal(magicModal);
      else if (slipModal.classList.contains('open')) closeModal(slipModal);
      else if (historyModal.classList.contains('open')) closeModal(historyModal);
    });
  }

  init();
})();
