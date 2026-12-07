// 《一签》全屏高刷 3D 透视签筒渲染引擎（纯 Canvas 离线零依赖，支持陀螺仪/指针 3D 视差、物理摇晃、严格筒口 Z-Sorting 遮挡与弹签动画）

window.FORTUNE_3D = (function () {
  let canvas = null;
  let ctx = null;
  let W = 0;
  let H = 0;
  let DPR = 1;
  let rafId = null;
  let lastTs = 0;
  let reducedMotion = false;

  // 相机/视角与物理摇晃状态
  const state = {
    targetTiltX: 0,      // [-0.24, 0.24] 水平视角微移
    targetTiltY: 0.34,   // [0.24, 0.44] 俯视角度（清晰看见立体筒口内腔）
    tiltX: 0,
    tiltY: 0.34,

    // 摇晃物理
    shaking: false,
    shakeIntensity: 0,   // 0..1
    shakePhase: 0,
    shakeRot: 0,
    shakeOffX: 0,
    shakeOffY: 0,

    // 流苏单摆物理
    tasselAngle: 0.04,
    tasselVel: 0,

    // 弹签动画
    ejecting: false,
    ejectProgress: 0,    // 0..1
    ejectLabel: '上签',
    ejectStickIdx: 12,

    // 筒身交互热区（屏幕坐标，供点击/拖拽检测）
    hitBox: { x: 0, y: 0, r: 120 }
  };

  // 生成 24 支严格约束在筒口内腔（r <= 0.76）的 3D 竹签
  const sticks = (function buildSticks() {
    const arr = [];
    const rings = [
      { count: 11, rMin: 0.56, rMax: 0.74, leanBase: 0.14 },
      { count: 8,  rMin: 0.30, rMax: 0.50, leanBase: 0.08 },
      { count: 5,  rMin: 0.06, rMax: 0.24, leanBase: 0.03 }
    ];
    let seed = 4207;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // 24 支严格约束在筒口内腔的真实 3D 扁平竹片（带各自偏转角 yaw，呈现宽正面 + 薄侧棱）
    const stickChars = ['壹','贰','叁','肆','伍','陆','柒','捌','玖','拾','甲','乙','丙','丁','戊','己','庚','辛','壬','癸','乾','坤','福','吉'];
    let charIdx = 0;

    rings.forEach((ring, rIdx) => {
      for (let i = 0; i < ring.count; i++) {
        const baseAngle = (i / ring.count) * Math.PI * 2 + rIdx * 0.41 + (rand() - 0.5) * 0.22;
        const r = ring.rMin + rand() * (ring.rMax - ring.rMin);
        const nx = Math.cos(baseAngle) * r; // 归一化椭圆内 X (-0.74..0.74)
        const nz = Math.sin(baseAngle) * r; // 归一化深度 Z (-0.74 后壁 .. +0.74 前壁)
        arr.push({
          nx,
          nz,
          lean: nx * (ring.leanBase + rand() * 0.055),
          length: 112 + rand() * 24 - (nz > 0 ? 4 : 0),
          width: 11.5 + rand() * 1.6,        // 扁竹片正面更宽
          yaw: (rand() - 0.5) * 0.85,        // 每片竹签绕自身竖轴微转，露出一侧薄厚度棱边
          label: stickChars[charIdx++ % stickChars.length],
          phase: rand() * Math.PI * 2,
          tone: rand(),
          bounce: 0,
          bounceVel: 0
        });
      }
    });
    return arr;
  })();

  // 香火金色微尘粒子（3D 纵深层次）
  const motes = (function buildMotes() {
    const list = [];
    for (let i = 0; i < 34; i++) {
      list.push({
        x: Math.random(),
        y: Math.random(),
        z: 0.3 + Math.random() * 0.9,
        size: 0.8 + Math.random() * 2.1,
        speedY: 0.008 + Math.random() * 0.016,
        driftPhase: Math.random() * Math.PI * 2,
        alpha: 0.14 + Math.random() * 0.42
      });
    }
    return list;
  })();

  // 预生成离屏细微紫檀木纹噪声条（避免每帧重复 random）
  const woodGrains = (function buildWoodGrains() {
    const list = [];
    let s = 1337;
    const r = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
    for (let i = 0; i < 42; i++) {
      list.push({
        u: -0.96 + (i / 41) * 1.92 + (r() - 0.5) * 0.03,
        w: 0.7 + r() * 1.8,
        a: 0.04 + r() * 0.08,
        light: r() > 0.65
      });
    }
    return list;
  })();

  function resize() {
    if (!canvas) return;
    DPR = Math.min(window.devicePixelRatio || 1, 2.5);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function easeOutBack(t) {
    const c1 = 1.45;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  // === 核心渲染循环 ===
  function renderFrame(ts) {
    rafId = requestAnimationFrame(renderFrame);
    const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
    lastTs = ts;
    const timeSec = ts * 0.001;

    // 1. 平滑视角插值
    state.tiltX += (state.targetTiltX - state.tiltX) * Math.min(1, dt * 6.5);
    state.tiltY += (state.targetTiltY - state.tiltY) * Math.min(1, dt * 6.5);

    // 2. 摇晃动力学与竹签跳动物理
    if (state.shaking && !reducedMotion) {
      state.shakePhase += dt * 26;
      const amp = 0.45 + state.shakeIntensity * 0.55;
      state.shakeRot = Math.sin(state.shakePhase) * 0.145 * amp + Math.sin(state.shakePhase * 1.9) * 0.035 * amp;
      state.shakeOffX = Math.sin(state.shakePhase * 1.05) * 9 * amp;
      state.shakeOffY = Math.abs(Math.cos(state.shakePhase * 1.1)) * -8 * amp;
    } else {
      state.shakeRot *= Math.pow(0.001, dt);
      state.shakeOffX *= Math.pow(0.001, dt);
      state.shakeOffY *= Math.pow(0.001, dt);
      state.shakeIntensity *= Math.pow(0.04, dt);
    }

    // 3. 更新 24 支竹签弹簧跳动
    sticks.forEach((st, idx) => {
      if (state.ejecting && idx === state.ejectStickIdx) return;
      if (state.shaking && !reducedMotion) {
        const kick = Math.max(0, Math.sin(state.shakePhase * 1.15 + st.phase)) * (11 + state.shakeIntensity * 16);
        st.bounce += (kick - st.bounce) * Math.min(1, dt * 16);
      } else {
        st.bounce *= Math.pow(0.002, dt);
      }
    });

    // 4. 弹签进度推进
    if (state.ejecting) {
      state.ejectProgress = Math.min(1, state.ejectProgress + dt * (reducedMotion ? 5.5 : 1.55));
    }

    // 5. 流苏真实单摆惯性物理
    const targetTassel = -state.shakeRot * 1.45 - state.tiltX * 0.55 + (reducedMotion ? 0 : Math.sin(timeSec * 1.4) * 0.025);
    const accel = (targetTassel - state.tasselAngle) * 32 - state.tasselVel * 5.2;
    state.tasselVel += accel * dt;
    state.tasselAngle += state.tasselVel * dt;

    // === 开始绘制 ===
    ctx.clearRect(0, 0, W, H);
    drawAtmosphere(timeSec);

    // 计算签筒在当前屏幕的最佳 3D 尺度与中心位置
    const isShort = H < 700;
    const unit = Math.min(W * 0.88, H * (isShort ? 0.62 : 0.54), 390) / 340;
    const cx = W * 0.5 + state.shakeOffX;
    const cy = H * (isShort ? 0.49 : 0.475) + state.shakeOffY;

    state.hitBox = { x: cx, y: cy, r: 128 * unit };

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(unit, unit);

    // 桌面石案反光与接触阴影（不受签筒轻微倾斜拖偏太远，保持地面真实锚定）
    drawAltarBase(timeSec);

    // 应用签筒 3D 摇摆旋转（绕筒底枢轴自然晃动）
    ctx.save();
    ctx.translate(0, 96);
    ctx.rotate(state.shakeRot + state.tiltX * 0.09);
    ctx.translate(0, -96);

    draw3DCylinderAssembly(timeSec);

    ctx.restore();
    ctx.restore();

    // 前景微弱漂浮金尘
    drawForegroundMotes(timeSec, dt);
  }

  // === 背景：深夜古刹烛光体积光与暖金氛围 ===
  function drawAtmosphere(timeSec) {
    // 1. 深玄黑檀渐变底色
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.36, 10, W * 0.5, H * 0.52, Math.max(W, H) * 0.85);
    bg.addColorStop(0, '#221710');
    bg.addColorStop(0.42, '#130D0A');
    bg.addColorStop(1, '#080605');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // 2. 左上方柔和烛火体积光束（随视角轻微移动，强化空间感）
    const lightX = W * (0.44 - state.tiltX * 0.25);
    const lightY = H * 0.28;
    const pulse = reducedMotion ? 1 : 0.96 + Math.sin(timeSec * 1.7) * 0.04;
    const beam = ctx.createRadialGradient(lightX, lightY, 12, W * 0.5, H * 0.44, Math.min(W, H) * 0.68);
    beam.addColorStop(0, `rgba(229, 178, 96, ${0.15 * pulse})`);
    beam.addColorStop(0.45, `rgba(186, 118, 52, ${0.055 * pulse})`);
    beam.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, W, H);

    // 3. 签筒背后极细腻的月相星轨微光环（极克制，烘托仪式感）
    const cx = W * 0.5 - state.tiltX * 16;
    const cy = H * 0.445;
    const ringR = Math.min(W * 0.36, H * 0.21, 168);
    ctx.save();
    ctx.strokeStyle = 'rgba(214, 178, 108, 0.11)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(214, 178, 108, 0.055)';
    ctx.beginPath();
    ctx.arc(cx, cy, ringR * 1.18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // === 暗石香案平面与筒底柔光投影 ===
  function drawAltarBase() {
    const tableY = 104;
    // 柔和石案地平线辉光
    const plane = ctx.createRadialGradient(0, tableY + 12, 16, 0, tableY + 26, 220);
    plane.addColorStop(0, 'rgba(196, 145, 76, 0.14)');
    plane.addColorStop(0.55, 'rgba(92, 62, 34, 0.05)');
    plane.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = plane;
    ctx.beginPath();
    ctx.ellipse(0, tableY + 16, 215, 48, 0, 0, Math.PI * 2);
    ctx.fill();

    // 紧贴筒底的深色环境光遮蔽（Contact AO）
    const ao = ctx.createRadialGradient(4, tableY + 4, 8, 6, tableY + 6, 94);
    ao.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
    ao.addColorStop(0.55, 'rgba(0, 0, 0, 0.48)');
    ao.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = ao;
    ctx.beginPath();
    ctx.ellipse(6 - state.tiltX * 14, tableY + 6, 92, 26, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // === 3D 签筒主体与 24 支竹签（严格按真实 3D 深度分层遮挡） ===
  function draw3DCylinderAssembly(timeSec) {
    const topY = -66;
    const botY = 102;
    const topR = 72;
    const botR = 62;
    const pitchSin = Math.sin(state.tiltY); // ~0.33
    const topRy = topR * pitchSin;
    const botRy = botR * pitchSin;
    const rimThick = 6.5;

    // ---------------------------------------------------------
    // LAYER 1: 完整 360° 筒口外沿基底与深邃暗影内腔（消除左右接缝台阶）
    // ---------------------------------------------------------
    ctx.save();
    // 完整筒口外圈暗底
    ctx.beginPath();
    ctx.ellipse(0, topY, topR, topRy, 0, 0, Math.PI * 2);
    const fullLipGrad = ctx.createLinearGradient(-topR, topY, topR, topY);
    fullLipGrad.addColorStop(0.00, '#2F190C');
    fullLipGrad.addColorStop(0.28, '#9A693D');
    fullLipGrad.addColorStop(0.55, '#684020');
    fullLipGrad.addColorStop(0.88, '#281409');
    fullLipGrad.addColorStop(1.00, '#4A2C17');
    ctx.fillStyle = fullLipGrad;
    ctx.fill();

    // 筒口内部深邃阴影空腔（严格同心，无偏移台阶）
    ctx.beginPath();
    ctx.ellipse(0, topY, topR - rimThick, topRy * 0.81, 0, 0, Math.PI * 2);
    const cavityGrad = ctx.createRadialGradient(-14, topY - 4, 4, 0, topY + 2, topR);
    cavityGrad.addColorStop(0, '#24140A');
    cavityGrad.addColorStop(0.45, '#120904');
    cavityGrad.addColorStop(1, '#060301');
    ctx.fillStyle = cavityGrad;
    ctx.fill();
    ctx.restore();

    // ---------------------------------------------------------
    // LAYER 2: 24 支 3D 竹签（按 Z 深度从后往前严格排序，底端深埋筒内）
    // ---------------------------------------------------------
    const innerRx = topR - rimThick - 4;
    const innerRy = topRy * 0.78;
    const sortedIndices = sticks
      .map((s, idx) => ({ idx, z: s.nz }))
      .sort((a, b) => a.z - b.z);

    sortedIndices.forEach(({ idx }) => {
      const st = sticks[idx];
      const isHero = state.ejecting && idx === state.ejectStickIdx;
      if (isHero) return; // 弹出的主角签放到稍后绘制以带光晕与透视放大
      drawSingleBambooStick(st, topY, innerRx, innerRy, false, 0);
    });

    // 如果正在弹签，在筒前壁遮挡之前（起飞初期）或之后（完全飞出后）平滑过渡
    if (state.ejecting && state.ejectProgress < 0.45) {
      drawSingleBambooStick(sticks[state.ejectStickIdx], topY, innerRx, innerRy, true, state.ejectProgress);
    }

    // ---------------------------------------------------------
    // LAYER 3: 不透明 3D 紫檀雕漆前筒身（天然完美遮挡所有竹签下半段！）
    // ---------------------------------------------------------
    ctx.save();
    ctx.beginPath();
    // 沿筒口前半椭圆弧从右到左 -> 下至筒底弧 -> 回到右上
    ctx.ellipse(0, topY, topR, topRy, 0, 0, Math.PI, false);
    ctx.lineTo(-botR, botY);
    ctx.ellipse(0, botY, botR, botRy, 0, Math.PI, 0, true);
    ctx.closePath();

    // 柱面真实 3D 光照渐变（随水平视角微移高光柱！）
    const keyShift = -0.32 - state.tiltX * 0.45;
    const bodyGrad = ctx.createLinearGradient(-topR, 0, topR, 0);
    bodyGrad.addColorStop(0.00, '#1B0E07');
    bodyGrad.addColorStop(0.10, '#3C2111');
    bodyGrad.addColorStop(Math.max(0.16, Math.min(0.45, 0.5 + keyShift - 0.14)), '#6C3E1F');
    bodyGrad.addColorStop(Math.max(0.24, Math.min(0.56, 0.5 + keyShift)), '#9A6136'); // 主烛光高光带
    bodyGrad.addColorStop(Math.max(0.42, Math.min(0.72, 0.5 + keyShift + 0.18)), '#5F3419');
    bodyGrad.addColorStop(0.78, '#2C160B');
    bodyGrad.addColorStop(0.92, '#1A0D06');
    bodyGrad.addColorStop(1.00, '#3D2414'); // 右侧微弱暖金环境反射边光
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    // 裁剪到筒身区域内绘制细腻木纹、垂直高光、黄铜腰箍与浮雕牌匾
    ctx.clip();

    // 3a. 纵向紫檀木纹（两侧受圆柱曲率自然压缩）
    woodGrains.forEach((g) => {
      const gxTop = g.u * topR;
      const gxBot = g.u * botR;
      ctx.strokeStyle = g.light
        ? `rgba(232, 184, 122, ${g.a * 0.7})`
        : `rgba(12, 5, 2, ${g.a * 1.5})`;
      ctx.lineWidth = g.w;
      ctx.beginPath();
      ctx.moveTo(gxTop, topY - 2);
      ctx.lineTo(gxBot, botY + botRy + 2);
      ctx.stroke();
    });

    // 3b. 上下柔和纵向明暗（顶部略亮、底部承托深沉）
    const vertShade = ctx.createLinearGradient(0, topY, 0, botY + botRy);
    vertShade.addColorStop(0, 'rgba(255, 224, 172, 0.08)');
    vertShade.addColorStop(0.25, 'rgba(0, 0, 0, 0)');
    vertShade.addColorStop(0.82, 'rgba(0, 0, 0, 0.22)');
    vertShade.addColorStop(1, 'rgba(0, 0, 0, 0.45)');
    ctx.fillStyle = vertShade;
    ctx.fillRect(-topR - 5, topY - 5, (topR + 5) * 2, botY - topY + botRy + 12);

    // 3c. 上下两道做旧黄铜金属腰箍（贴合 3D 透视椭圆）
    drawBrassBand(topY + 34, 9.5, topR, botR, topY, botY, pitchSin, keyShift);
    drawBrassBand(botY - 26, 9.5, topR, botR, topY, botY, pitchSin, keyShift);

    // 3d. 中央浮雕朱砂牌匾（随 tiltX 产生真实圆柱旋转位移与透视压缩）
    drawCurvedPlaque(topY, botY, keyShift);

    ctx.restore();

    // ---------------------------------------------------------
    // LAYER 4: 筒口前壁厚木沿高光（与后沿 100% 严丝合缝）
    // ---------------------------------------------------------
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, topY, topR, topRy, 0, 0, Math.PI, false);
    ctx.ellipse(0, topY, topR - rimThick, topRy * 0.81, 0, Math.PI, 0, true);
    ctx.closePath();
    const frontLipGrad = ctx.createLinearGradient(-topR, topY, topR, topY);
    frontLipGrad.addColorStop(0.00, '#2F190C');
    frontLipGrad.addColorStop(0.24, '#B8834E');
    frontLipGrad.addColorStop(0.42, '#DFB57A');
    frontLipGrad.addColorStop(0.70, '#724623');
    frontLipGrad.addColorStop(0.90, '#281409');
    frontLipGrad.addColorStop(1.00, '#4A2C17');
    ctx.fillStyle = frontLipGrad;
    ctx.fill();

    // 筒口前缘极细温润反光丝
    ctx.strokeStyle = 'rgba(246, 214, 152, 0.32)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, topY, topR - 0.8, topRy - 0.3, 0, 0.04, Math.PI - 0.04);
    ctx.stroke();
    ctx.restore();

    // ---------------------------------------------------------
    // LAYER 5: 右侧黄铜扣环与物理摆动红丝流苏
    // ---------------------------------------------------------
    drawSilkTassel(topY + 38, topR - 2.5, pitchSin);

    // ---------------------------------------------------------
    // LAYER 6: 弹飞出筒的主角签（高飞阶段带柔和暖金光晕与竖排篆书字）
    // ---------------------------------------------------------
    if (state.ejecting && state.ejectProgress >= 0.45) {
      drawSingleBambooStick(sticks[state.ejectStickIdx], topY, innerRx, innerRy, true, state.ejectProgress);
    }
  }

  // === 绘制单支真实 3D 扁平庙宇竹签（宽正面 + 薄侧棱 + 斜切老竹顶 + 竖排古字签号） ===
  function drawSingleBambooStick(st, topY, innerRx, innerRy, isHero, heroProg) {
    const baseX = st.nx * innerRx;
    const baseY = topY + st.nz * innerRy;

    const depthFactor = (st.nz + 0.75) / 1.5; // 0 (后) .. 1 (前)
    let lift = st.bounce;
    let rot = st.lean + (state.shaking && !reducedMotion ? Math.sin(state.shakePhase * 1.4 + st.phase) * 0.032 : 0);
    let scaleHero = 1;
    let extraX = 0;

    if (isHero) {
      const p = easeOutBack(Math.min(1, heroProg));
      lift = 18 + p * 116;
      rot = st.lean * (1 - heroProg) + 0.1 * easeOutCubic(heroProg);
      scaleHero = 1 + 0.25 * easeOutCubic(heroProg);
      extraX = -baseX * 0.45 * easeOutCubic(heroProg);
    }

    ctx.save();
    ctx.translate(baseX + extraX, baseY - lift);
    ctx.rotate(rot);
    ctx.scale(scaleHero, scaleHero);

    // 根据每片竹签绕自身竖轴的偏转角 yaw 计算正面可见宽度与薄侧面棱厚
    const effectiveYaw = isHero ? 0.12 : (st.yaw + state.tiltX * 0.6);
    const faceW = Math.max(5.5, st.width * Math.cos(effectiveYaw * 0.72));
    const sideW = Math.max(1.8, Math.abs(Math.sin(effectiveYaw)) * 3.8 + 1.4);
    const sideOnRight = effectiveYaw >= 0;

    const h = st.length;
    const yTop = -h + 44;
    const yBot = 58;
    const chamfer = 3.2; // 传统削竹签顶端微微斜切的切角（彻底告别圆头火柴！）

    const shade = (0.58 + depthFactor * 0.42) * (0.94 + st.tone * 0.1);
    const halfF = faceW / 2;

    // 1. 侧面薄竹棱边（赋予扁平竹片真实的 3D 厚度感！）
    ctx.beginPath();
    if (sideOnRight) {
      ctx.moveTo(halfF, yTop + chamfer);
      ctx.lineTo(halfF + sideW, yTop + chamfer + 1.2);
      ctx.lineTo(halfF + sideW, yBot);
      ctx.lineTo(halfF, yBot);
    } else {
      ctx.moveTo(-halfF, yTop + chamfer);
      ctx.lineTo(-halfF - sideW, yTop + chamfer + 1.2);
      ctx.lineTo(-halfF - sideW, yBot);
      ctx.lineTo(-halfF, yBot);
    }
    ctx.closePath();
    ctx.fillStyle = shadeColor('#6E4C24', shade);
    ctx.fill();

    // 2. 扁竹片正面主体（微斜切屋脊式/古法平削竹顶）
    if (isHero) {
      ctx.shadowColor = 'rgba(244, 200, 114, 0.62)';
      ctx.shadowBlur = 22 * heroProg;
    }

    ctx.beginPath();
    ctx.moveTo(-halfF + chamfer * 0.65, yTop);
    ctx.lineTo(halfF - chamfer * 0.65, yTop);
    ctx.lineTo(halfF, yTop + chamfer);
    ctx.lineTo(halfF, yBot);
    ctx.lineTo(-halfF, yBot);
    ctx.lineTo(-halfF, yTop + chamfer);
    ctx.closePath();

    // 平直老竹片受光面（平缓微渐变，不做圆柱反光，彻底区别于火柴棍）
    const fg = ctx.createLinearGradient(-halfF, yTop, halfF, yTop);
    if (isHero) {
      fg.addColorStop(0, '#F5DFB0');
      fg.addColorStop(0.55, '#EBD09B');
      fg.addColorStop(1, '#CCA568');
    } else {
      fg.addColorStop(0, shadeColor('#ECD3A1', shade));
      fg.addColorStop(0.65, shadeColor('#D7B67E', shade));
      fg.addColorStop(1, shadeColor('#B99259', shade));
    }
    ctx.fillStyle = fg;
    ctx.fill();
    ctx.shadowBlur = 0;

    // 极细暗边勾勒片与片之间的投影缝隙
    ctx.strokeStyle = 'rgba(24, 13, 5, 0.42)';
    ctx.lineWidth = 0.65;
    ctx.stroke();

    // 3. 顶端切口高光棱（削竹端面微亮，展现真实竹片厚度）
    ctx.strokeStyle = `rgba(255, 244, 218, ${0.46 * shade})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-halfF + chamfer * 0.65, yTop + 0.6);
    ctx.lineTo(halfF - chamfer * 0.65, yTop + 0.6);
    ctx.stroke();

    // 4. 细腻纵向老竹丝纹（2 条微弱竖纹）
    ctx.strokeStyle = `rgba(110, 74, 34, ${0.18 * shade})`;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(-halfF * 0.35, yTop + 4);
    ctx.lineTo(-halfF * 0.35, yBot - 10);
    ctx.moveTo(halfF * 0.3, yTop + 6);
    ctx.lineTo(halfF * 0.3, yBot - 10);
    ctx.stroke();

    // 5. 古法细朱砂腰线（仅 2px 极克制的一道细红圈，绝非红头火柴！）
    ctx.fillStyle = `rgba(176, 46, 36, ${0.82 * shade})`;
    ctx.fillRect(-halfF + 0.4, yTop + 7.5, faceW - 0.8, 2.2);

    // 6. 签面竖排小楷签号（真实庙宇竹签的灵魂辨识度！）
    if (faceW >= 7.2) {
      ctx.textAlign = 'center';
      if (isHero && heroProg > 0.2) {
        ctx.fillStyle = `rgba(138, 30, 22, ${Math.min(1, 0.5 + heroProg * 0.8)})`;
        ctx.font = 'bold 8.5px "Songti SC", "Noto Serif SC", serif';
        const chars = (state.ejectLabel || '灵签').split('');
        chars.forEach((ch, ci) => {
          ctx.fillText(ch, 0, yTop + 21 + ci * 11.5);
        });
      } else if (depthFactor > 0.28) {
        // 普通竹签正面微现细小焦墨/朱砂古字签号（前排清晰、后排淡隐）
        const textAlpha = Math.min(0.68, (depthFactor - 0.2) * 0.85);
        ctx.fillStyle = `rgba(82, 44, 20, ${textAlpha})`;
        ctx.font = '600 7.2px "Songti SC", "Noto Serif SC", serif';
        ctx.fillText('第', 0, yTop + 19);
        ctx.fillText(st.label, 0, yTop + 28.5);
        ctx.fillText('签', 0, yTop + 38);
      }
    }

    ctx.restore();
  }

  // === 做旧黄铜金属腰箍 ===
  function drawBrassBand(yPos, bandH, topR, botR, topY, botY, pitchSin, keyShift) {
    const t = (yPos - topY) / (botY - topY);
    const r = topR + (botR - topR) * t;
    const ry = r * pitchSin;

    ctx.save();
    // 箍下环境阴影
    ctx.beginPath();
    ctx.ellipse(0, yPos + bandH + 2.5, r + 1, ry, 0, 0, Math.PI, false);
    ctx.ellipse(0, yPos + bandH - 1, r + 1, ry, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.fill();

    // 铜箍主体
    ctx.beginPath();
    ctx.ellipse(0, yPos, r + 1, ry, 0, 0, Math.PI, false);
    ctx.ellipse(0, yPos + bandH, r + 1, ry, 0, Math.PI, 0, true);
    ctx.closePath();

    const mg = ctx.createLinearGradient(-r, 0, r, 0);
    mg.addColorStop(0.00, '#3C280E');
    mg.addColorStop(0.14, '#8A642B');
    mg.addColorStop(Math.max(0.22, Math.min(0.55, 0.5 + keyShift)), '#F7E1A3'); // 金属高光峰
    mg.addColorStop(Math.max(0.36, Math.min(0.72, 0.5 + keyShift + 0.15)), '#BA8E45');
    mg.addColorStop(0.78, '#533814');
    mg.addColorStop(0.92, '#2B1B08');
    mg.addColorStop(1.00, '#785625');
    ctx.fillStyle = mg;
    ctx.fill();

    // 上下棱线微高光
    ctx.strokeStyle = 'rgba(255, 241, 198, 0.45)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(0, yPos + 0.8, r, ry, 0, 0.05, Math.PI - 0.05);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(25, 14, 4, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, yPos + bandH - 0.4, r, ry, 0, 0.05, Math.PI - 0.05);
    ctx.stroke();
    ctx.restore();
  }

  // === 曲面浮雕朱砂牌匾 ===
  function drawCurvedPlaque(topY, botY, keyShift) {
    const midY = (topY + botY) * 0.5 + 16;
    const shiftX = state.tiltX * 22;
    const scaleX = Math.cos(state.tiltX * 0.7);
    const pw = 50;
    const ph = 66;

    ctx.save();
    ctx.translate(shiftX, midY);
    ctx.scale(scaleX, 1);

    // 牌匾暗影
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 4;

    // 牌匾朱漆本体
    const pg = ctx.createLinearGradient(-pw / 2, -ph / 2, pw / 2, ph / 2);
    pg.addColorStop(0, '#D44437');
    pg.addColorStop(0.45, '#AC2B22');
    pg.addColorStop(1, '#6E1610');
    roundRectPath(ctx, -pw / 2, -ph / 2, pw, ph, 9);
    ctx.fillStyle = pg;
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;

    // 牌匾金属鎏金外框
    ctx.strokeStyle = '#E6C580';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 细金内框
    roundRectPath(ctx, -pw / 2 + 4.5, -ph / 2 + 4.5, pw - 9, ph - 9, 5.5);
    ctx.strokeStyle = 'rgba(248, 226, 174, 0.45)';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // 牌匾左上方斜向高光玻璃光泽
    const gloss = ctx.createLinearGradient(-pw / 2, -ph / 2, pw / 2, ph / 2);
    gloss.addColorStop(0, 'rgba(255, 240, 214, 0.22)');
    gloss.addColorStop(0.45, 'rgba(255, 240, 214, 0)');
    roundRectPath(ctx, -pw / 2 + 1, -ph / 2 + 1, pw - 2, ph - 2, 8);
    ctx.fillStyle = gloss;
    ctx.fill();

    // 烫金浮雕文字
    ctx.fillStyle = '#FDF4E3';
    ctx.font = 'bold 26px "Songti SC", "Noto Serif SC", "STSong", serif';
    ctx.textAlign = 'center';
    ctx.fillText('靈', 0, 4);

    ctx.fillStyle = '#F0D090';
    ctx.font = '600 10px "Songti SC", "Noto Serif SC", serif';
    ctx.fillText('一  簽', 0, 22);

    ctx.restore();
  }

  // === 右侧黄铜环与物理摆动红丝流苏 ===
  function drawSilkTassel(anchorY, anchorX, pitchSin) {
    ctx.save();
    // 铜环底座
    const ax = anchorX + state.tiltX * 5;
    const ay = anchorY + anchorX * pitchSin * 0.1;

    ctx.strokeStyle = '#D9B468';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(ax + 3, ay, 4.5, -0.8, Math.PI * 1.3);
    ctx.stroke();

    ctx.translate(ax + 5, ay + 2);
    ctx.rotate(state.tasselAngle);

    // 丝绳
    ctx.strokeStyle = '#B83328';
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(9, 14, 8, 34);
    ctx.stroke();

    // 鎏金流苏结珠
    const bead = ctx.createRadialGradient(6.5, 36, 1, 8, 38, 5.5);
    bead.addColorStop(0, '#FBE6AF');
    bead.addColorStop(0.55, '#C49444');
    bead.addColorStop(1, '#5D3D15');
    ctx.fillStyle = bead;
    ctx.beginPath();
    ctx.arc(8, 38, 5, 0, Math.PI * 2);
    ctx.fill();

    // 5 缕顺滑红丝流苏（随摆角自然扇开）
    const strands = [-4.2, -2.1, 0, 2.1, 4.2];
    strands.forEach((dx, i) => {
      const len = 36 + (i === 2 ? 5 : i === 1 || i === 3 ? 2 : 0);
      ctx.strokeStyle = i === 2 ? '#D94336' : i % 2 === 0 ? '#A1261E' : '#C2362B';
      ctx.lineWidth = 1.65;
      ctx.beginPath();
      ctx.moveTo(8 + dx * 0.35, 42);
      ctx.quadraticCurveTo(8 + dx * 0.9 - state.tasselVel * 1.4, 42 + len * 0.55, 8 + dx * 1.25 - state.tasselVel * 2.4, 42 + len);
      ctx.stroke();
    });

    ctx.restore();
  }

  // === 前景漂浮香火暖金微尘 ===
  function drawForegroundMotes(timeSec, dt) {
    if (reducedMotion) return;
    ctx.save();
    motes.forEach((m) => {
      m.y -= m.speedY * dt;
      if (m.y < -0.04) {
        m.y = 1.04;
        m.x = Math.random();
      }
      const px = (m.x + Math.sin(timeSec * 0.6 + m.driftPhase) * 0.015 - state.tiltX * 0.06 * m.z) * W;
      const py = m.y * H;
      const flicker = 0.65 + Math.sin(timeSec * 2.2 + m.driftPhase) * 0.35;
      ctx.fillStyle = `rgba(242, 206, 134, ${m.alpha * flicker})`;
      ctx.beginPath();
      ctx.arc(px, py, m.size * m.z, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function roundRectPath(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function shadeColor(hex, factor) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.min(255, Math.round(((n >> 16) & 255) * factor));
    const g = Math.min(255, Math.round(((n >> 8) & 255) * factor));
    const b = Math.min(255, Math.round((n & 255) * factor));
    return `rgb(${r},${g},${b})`;
  }

  // === 对外控制接口 ===
  function init(canvasEl) {
    canvas = canvasEl;
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    resize();
    window.addEventListener('resize', resize);

    // 桌面鼠标微视差（克制自然，增强3D立体感）
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const nx = (e.clientX / Math.max(1, W)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, H)) * 2 - 1;
      state.targetTiltX = nx * 0.2;
      state.targetTiltY = 0.34 + ny * 0.08;
    });

    // 手机陀螺仪微视差（若支持）
    window.addEventListener('deviceorientation', (e) => {
      if (e.gamma == null || e.beta == null) return;
      const gx = Math.max(-28, Math.min(28, e.gamma)) / 28;
      const gy = Math.max(-25, Math.min(35, e.beta - 45)) / 30;
      state.targetTiltX = gx * 0.22;
      state.targetTiltY = 0.34 + gy * 0.09;
    });

    if (!rafId) {
      rafId = requestAnimationFrame(renderFrame);
    }
  }

  function setShaking(isShaking, intensity) {
    state.shaking = !!isShaking;
    if (typeof intensity === 'number') {
      state.shakeIntensity = Math.max(0, Math.min(1, intensity));
    }
  }

  function pulseShake(intensity) {
    state.shaking = true;
    state.shakeIntensity = Math.max(state.shakeIntensity, Math.min(1, intensity || 0.7));
  }

  function triggerEject(label) {
    state.shaking = false;
    state.ejecting = true;
    state.ejectProgress = 0;
    state.ejectLabel = label || '灵签';
    // 挑选靠前中央的一支签作为弹出主角签
    let bestIdx = 0;
    let bestScore = Infinity;
    sticks.forEach((s, i) => {
      const score = Math.abs(s.nx) * 2 + Math.abs(s.nz - 0.15);
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    });
    state.ejectStickIdx = bestIdx;
  }

  function resetEject() {
    state.ejecting = false;
    state.ejectProgress = 0;
    state.shaking = false;
  }

  function isPointOnCylinder(clientX, clientY) {
    const dx = clientX - state.hitBox.x;
    const dy = clientY - state.hitBox.y;
    return Math.hypot(dx, dy) <= state.hitBox.r;
  }

  return {
    init,
    setShaking,
    pulseShake,
    triggerEject,
    resetEject,
    isPointOnCylinder
  };
})();
