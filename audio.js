// 纯 Web Audio API 合成逼真竹签碰撞声、单签弹出木击声与古罄余韵（零外部音频依赖，完全离线）

window.BAMBOO_AUDIO = (function () {
  let ctx = null;
  let noiseBuffer = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (!noiseBuffer && ctx) {
      const length = Math.floor(ctx.sampleRate * 0.12);
      noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.02));
      }
    }
    return ctx;
  }

  function unlock() {
    ensureContext();
  }

  function setMuted(val) {
    muted = !!val;
  }

  function isMuted() {
    return muted;
  }

  // 单次竹签互相敲击（短促中高频共鸣 + 木质噪声瞬态）
  function triggerClick(timeOffset, intensity) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + (timeOffset || 0);
    const amp = Math.min(1, Math.max(0.15, intensity || 0.6));

    // 1. 竹节共振主峰（两段随机谐振频率）
    const baseFreq = 920 + Math.random() * 1450;
    const osc = c.createOscillator();
    const oscGain = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.62, now + 0.028);

    oscGain.gain.setValueAtTime(0.0001, now);
    oscGain.gain.linearRampToValueAtTime(0.16 * amp, now + 0.002);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032 + Math.random() * 0.015);

    osc.connect(oscGain);
    oscGain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.055);

    // 2. 脆响噪声瞬态（带通滤波模拟干竹摩擦碰撞）
    if (noiseBuffer) {
      const src = c.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1700 + Math.random() * 2100, now);
      filter.Q.setValueAtTime(3.2 + Math.random() * 2.5, now);

      const nGain = c.createGain();
      nGain.gain.setValueAtTime(0.0001, now);
      nGain.gain.linearRampToValueAtTime(0.24 * amp, now + 0.0015);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.025 + Math.random() * 0.018);

      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(c.destination);
      src.start(now);
      src.stop(now + 0.05);
    }
  }

  // 一阵摇晃（触发 3~6 次错落有致的竹签碰撞）
  function playRattleBurst(intensity) {
    const count = 3 + Math.floor(Math.random() * 4);
    for (let i = 0; i < count; i++) {
      const delay = i * (0.022 + Math.random() * 0.025);
      const v = (intensity || 0.7) * (0.55 + Math.random() * 0.45);
      triggerClick(delay, v);
    }
  }

  // 单支签滑出落地（清脆的三连跳落桌声）
  function playStickDrop() {
    triggerClick(0.0, 0.95);
    triggerClick(0.085, 0.65);
    triggerClick(0.155, 0.35);
    triggerClick(0.205, 0.18);
  }

  // 展签时的柔润古罄声
  function playChime() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + 0.04;
    const freqs = [528, 1056, 1588];
    freqs.forEach((f, idx) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);

      const peak = idx === 0 ? 0.09 : idx === 1 ? 0.035 : 0.012;
      const decay = idx === 0 ? 1.45 : idx === 1 ? 0.9 : 0.55;

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + decay);

      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + decay + 0.05);
    });
  }

  return {
    unlock,
    setMuted,
    isMuted,
    playRattleBurst,
    playStickDrop,
    playChime
  };
})();
