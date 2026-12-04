// ============================================================================
// WHITE FAIRY & STONE STATUE (Unlocks Witch-Locked Buildings & Moon Healing)
// ============================================================================
const FAIRY_DURATION = 28;
const FAIRY_UNLOCK_SEC = 6.0;
const FAIRY_MAX_HEALS_BEFORE_STATUE = 3; // > 3 heals (on 4th) -> turns to stone statue
const FAIRY_ENTRY_DUR = 2.4;
const MOON_CHARGE_COST = { diamonds: 4, gold: 20, food: 300 };

function getFairyNightInfo() {
  if (!state) return { isNight: false, nightFactor: 0, nightIdx: 0 };
  const cycleSec = state.time % 283;
  const nightFactor = cycleSec >= 205 ? Math.sin(((cycleSec - 205) / 78) * Math.PI) : 0;
  const isNight = !state.isStorm && nightFactor > 0.15;
  const nightIdx = Math.floor(state.time / 283);
  return { isNight, nightFactor, nightIdx };
}

function getMoonScreenPos() {
  return { x: layout.width * 0.18, y: 32 };
}

function isStatueUnderMoon(statueX) {
  const moon = getMoonScreenPos();
  return Math.abs(statueX - moon.x) <= Math.max(38, layout.tileW * 1.15);
}

function drawFourPointStar(cx, cy, rOuter, rInner, rot = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = (i * Math.PI) / 4;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function spawnWhiteFairy() {
  if (!state || state.fairy || state.fairyStatue) return;
  const locked = typeof getSurfaceBuildings === 'function'
    ? getSurfaceBuildings().filter(b => b.obj.witchLocked)
    : [];
  if (!locked.length) return;

  const startX = layout.width + 64;
  const startY = 24;
  state.fairy = {
    x: startX,
    y: startY,
    startX,
    startY,
    entryT: 0,
    dir: -1,
    tilt: 0,
    timeLeft: FAIRY_DURATION,
    heals: 0,
    target: null,
    channelTimer: 0,
    phase: 0,
    descending: false,
    fx: [],
    stardust: []
  };
  if (typeof sfx !== 'undefined' && sfx.playSanctuaryStart) sfx.playSanctuaryStart();
  addPopup('🧚‍♀️ White Fairy glides in from the East!', layout.width - 130, 48, '#f8fafc');
  toast('🧚‍♀️ A White Fairy arrived from the right! She unlocks Witch-locked buildings (6s each). Right-click her for details.', 2500);
}

function updateFairyAndStatue(dt) {
  if (!state) return;

  // 1. Trigger Fairy when Purple Dome is active & at least 1 building is Witch-locked
  const sc = state.sanctuary;
  const domeActive = !!(sc && sc.left > 0 && !(typeof witchEraBusy === 'function' && witchEraBusy()));
  if (!domeActive) {
    state.fairySpawnedThisDome = false;
  } else if (!state.fairy && !state.fairyStatue && !state.fairySpawnedThisDome) {
    const hasLocked = typeof getSurfaceBuildings === 'function' && getSurfaceBuildings().some(b => b.obj.witchLocked);
    if (hasLocked) {
      state.fairySpawnedThisDome = true;
      spawnWhiteFairy();
    }
  }

  // 2. Active White Fairy logic
  if (state.fairy) {
    const f = state.fairy;
    f.phase += dt * 4.2;
    f.fx = (f.fx || []).filter(fx => {
      fx.t += dt;
      return fx.t < fx.dur;
    });
    f.stardust = (f.stardust || []).filter(sd => {
      sd.t += dt;
      sd.x += sd.vx * dt;
      sd.y += sd.vy * dt;
      return sd.t < sd.dur;
    });

    // Gentle ethereal stardust trail
    if (!state.paused && Math.random() < dt * (f.entryT < 1 ? 26 : 14)) {
      f.stardust.push({
        x: f.x - f.dir * 8 + (Math.random() - 0.5) * 10,
        y: f.y + 4 + (Math.random() - 0.5) * 10,
        vx: -f.dir * (6 + Math.random() * 14),
        vy: 5 + Math.random() * 10,
        r: 1.2 + Math.random() * 1.8,
        t: 0,
        dur: 0.75 + Math.random() * 0.45,
        gold: Math.random() < 0.35
      });
    }

    // Descending to ground after exceeding 3 heals
    if (f.descending) {
      const groundY = layout.surfaceHeight - 16;
      f.y += (groundY - f.y) * Math.min(1, dt * 2.8);
      f.tilt *= Math.max(0, 1 - dt * 4);
      if (Math.abs(f.y - groundY) < 3) {
        const col = Math.max(1, Math.min(COLS - 2, Math.floor((f.x - layout.gridLeft) / layout.tileW)));
        state.fairyStatue = {
          id: Math.random(),
          x: col + 0.5,
          healProgress: 0, // 0 to 100 (50 per charged night)
          lastNightIdx: -1,
          nightGain: 0,
          ascending: false,
          ascendY: layout.surfaceHeight - 2
        };
        state.fairy = null;
        const sx = layout.gridLeft + (col + 0.5) * layout.tileW;
        spawnParticles(sx, layout.surfaceHeight - 12, ['#cbd5e1', '#94a3b8', '#e0f2fe', '#ffffff'], 26, 0.95);
        addPopup('🗿 Fairy turned to Stone! Right-click for help', sx, layout.surfaceHeight - 46, '#e2e8f0');
        toast('🗿 Fairy exhausted her powers & turned to Stone! Right-click her for rejuvenation steps.', 2500);
      }
      return;
    }

    // Graceful glide-in from the rightmost side
    const prevX = f.x;
    if (f.entryT < 1) {
      f.entryT = Math.min(1, f.entryT + dt / FAIRY_ENTRY_DUR);
      const e = 1 - Math.pow(1 - f.entryT, 3);
      const arriveX = Math.max(layout.width * 0.68, layout.width - 120);
      const arriveY = Math.max(34, layout.surfaceHeight - 66);
      f.x = f.startX + (arriveX - f.startX) * e;
      f.y = f.startY + (arriveY - f.startY) * e - Math.sin(e * Math.PI) * 14;
      f.dir = -1;
      f.tilt = -0.14 * (1 - f.entryT);
      return;
    }

    f.timeLeft -= dt;
    if (f.timeLeft <= 0 || !domeActive) {
      spawnParticles(f.x, f.y, ['#ffffff', '#e0f2fe', '#fef08a', '#f5d0fe'], 22, 0.95);
      addPopup('✨ White Fairy departs...', f.x, f.y - 16, '#f8fafc');
      state.fairy = null;
      return;
    }

    // Pick next locked building one by one
    const lockedList = typeof getSurfaceBuildings === 'function'
      ? getSurfaceBuildings().filter(b => b.obj.witchLocked)
      : [];

    if (!f.target || !lockedList.some(b => b.obj === f.target.obj)) {
      if (lockedList.length > 0) {
        lockedList.sort((a, b) => {
          const ax = layout.gridLeft + a.obj.x * layout.tileW;
          const bx = layout.gridLeft + b.obj.x * layout.tileW;
          return Math.abs(ax - f.x) - Math.abs(bx - f.x);
        });
        f.target = lockedList[0];
        f.channelTimer = 0;
      } else {
        f.target = null;
      }
    }

    if (f.target) {
      const tx = layout.gridLeft + f.target.obj.x * layout.tileW;
      const goalX = tx + (f.x >= tx ? 26 : -26);
      const goalY = Math.max(30, layout.surfaceHeight - 68 + Math.sin(f.phase * 0.7) * 5);
      f.x += (goalX - f.x) * Math.min(1, dt * 3.0);
      f.y += (goalY - f.y) * Math.min(1, dt * 3.0);

      f.channelTimer += dt;
      if (f.channelTimer >= FAIRY_UNLOCK_SEC) {
        f.target.obj.witchLocked = false;
        f.heals += 1;
        const ty = layout.surfaceHeight - f.target.yOff * treeScale();
        f.fx.push({ x: tx, y: ty, t: 0, dur: 1.0 });
        if (typeof sfx !== 'undefined' && sfx.playMilestone) sfx.playMilestone();
        spawnParticles(tx, ty, ['#ffffff', '#e0f2fe', '#fef08a', '#67e8f9'], 28, 1.1);
        addPopup(`✨ ${f.target.label} UNLOCKED!`, tx, ty - 26, '#ffffff');
        f.target = null;
        f.channelTimer = 0;

        if (f.heals > FAIRY_MAX_HEALS_BEFORE_STATUE) {
          f.descending = true;
          addPopup('💫 Fairy exhausted all her powers!', f.x, f.y - 20, '#e2e8f0');
        }
      }
    } else {
      // Gentle hover if all buildings are unlocked
      f.x += (layout.width * 0.62 + Math.sin(f.phase * 0.4) * 55 - f.x) * Math.min(1, dt * 1.4);
      f.y += (42 + Math.sin(f.phase * 0.9) * 6 - f.y) * Math.min(1, dt * 2.0);
    }

    const vx = (f.x - prevX) / Math.max(dt, 0.001);
    if (Math.abs(vx) > 4) f.dir = vx >= 0 ? 1 : -1;
    f.tilt += (Math.max(-0.2, Math.min(0.2, vx / 180)) - f.tilt) * Math.min(1, dt * 4);
  }

  // 3. Stone Statue Moon Rejuvenation (2 nights under charged Moon -> 100%)
  if (state.fairyStatue) {
    const st = state.fairyStatue;
    if (st.ascending) {
      st.ascendY -= dt * 58;
      if (!state.paused && Math.random() < dt * 28) {
        const sx = layout.gridLeft + st.x * layout.tileW;
        spawnParticles(sx + (Math.random() - 0.5) * 14, st.ascendY + 6, ['#ffffff', '#e0f2fe', '#fef08a', '#67e8f9'], 2, 0.65);
      }
      if (st.ascendY < -38) {
        state.fairyStatue = null;
        toast('🧚‍♀️ The White Fairy is fully healed and has flown back to the skies!', 2500);
      }
      return;
    }

    const { isNight, nightIdx } = getFairyNightInfo();
    const moonCharged = state.moonChargedNight === nightIdx;
    const sx = layout.gridLeft + st.x * layout.tileW;

    if (isNight && moonCharged && isStatueUnderMoon(sx)) {
      if (st.lastNightIdx !== nightIdx) {
        st.lastNightIdx = nightIdx;
        st.nightGain = 0;
      }
      // Heals up to 50% per charged night
      if (st.nightGain < 50) {
        const step = Math.min(50 - st.nightGain, dt * 1.35);
        st.nightGain += step;
        st.healProgress = Math.min(100, (st.healProgress || 0) + step);
        if (!state.paused && Math.random() < dt * 10) {
          spawnParticles(sx + (Math.random() - 0.5) * 18, layout.surfaceHeight - 16, ['#e0f2fe', '#ffffff', '#67e8f9'], 1, 0.45);
        }
      }
      if (st.healProgress >= 99.9) {
        st.healProgress = 100;
        st.ascending = true;
        st.ascendY = layout.surfaceHeight - 16;
        if (typeof sfx !== 'undefined' && sfx.playMilestone) sfx.playMilestone();
        spawnParticles(sx, layout.surfaceHeight - 20, ['#ffffff', '#fef08a', '#67e8f9'], 32, 1.25);
        addPopup('🧚‍♀️ Fairy 100% Healed! Flying back!', sx, layout.surfaceHeight - 52, '#ffffff');
      }
    }
  }
}

function drawWhiteFairyBody(x, y, sf, phase, casting = false, alpha = 1, dir = -1, tilt = 0) {
  const t = state.time;
  const wingFlap = Math.sin(phase * 3.4) * 0.38;
  const pulse = 0.88 + 0.12 * Math.sin(t * 5);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(tilt);

  // 1. Multi-layered Pearlescent Radiant Aura
  const auraR = (34 + (casting ? 10 : 0)) * sf * pulse;
  const aura = ctx.createRadialGradient(0, -2 * sf, 2, 0, -2 * sf, auraR);
  aura.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
  aura.addColorStop(0.35, 'rgba(224, 242, 254, 0.48)');
  aura.addColorStop(0.7, 'rgba(196, 181, 253, 0.18)');
  aura.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -2 * sf, auraR, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.scale(dir, 1);

  // 2. Iridescent Gossamer Wings (double-layered with delicate veins)
  [-1, 1].forEach((side, idx) => {
    ctx.save();
    ctx.translate(-2 * sf, -4 * sf);
    ctx.rotate(side * (0.18 + wingFlap * (idx === 0 ? 1 : 0.75)));

    // Upper gossamer wing
    const wGrad = ctx.createRadialGradient(8 * sf, -6 * sf, 1, 10 * sf, -6 * sf, 16 * sf);
    wGrad.addColorStop(0, 'rgba(255, 255, 255, 0.88)');
    wGrad.addColorStop(0.55, 'rgba(186, 230, 253, 0.52)');
    wGrad.addColorStop(1, 'rgba(245, 208, 254, 0.35)');
    ctx.fillStyle = wGrad;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 1.0 * sf;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-12 * sf, -14 * sf, -24 * sf, -10 * sf, -20 * sf, -1 * sf);
    ctx.bezierCurveTo(-16 * sf, 4 * sf, -6 * sf, 2 * sf, 0, 1 * sf);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner wing vein shimmer
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 0.65 * sf;
    ctx.beginPath();
    ctx.moveTo(-2 * sf, -1 * sf);
    ctx.quadraticCurveTo(-11 * sf, -7 * sf, -17 * sf, -4 * sf);
    ctx.stroke();

    // Lower delicate wing
    ctx.beginPath();
    ctx.moveTo(0, 1 * sf);
    ctx.bezierCurveTo(-10 * sf, 2 * sf, -16 * sf, 10 * sf, -9 * sf, 12 * sf);
    ctx.bezierCurveTo(-4 * sf, 12 * sf, -1 * sf, 6 * sf, 0, 2 * sf);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });

  // 3. Flowing Silk Ribbon Sash trailing behind
  const ribbonWave = Math.sin(t * 6.5) * 3.5 * sf;
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
  ctx.lineWidth = 2.0 * sf;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2 * sf, 2 * sf);
  ctx.quadraticCurveTo(-10 * sf, 6 * sf + ribbonWave, -17 * sf, 12 * sf - ribbonWave * 0.6);
  ctx.stroke();

  // 4. Layered White-and-Ice-Blue Silk Gown
  const hemSway = Math.sin(t * 5.2) * 1.8 * sf;
  const dressG = ctx.createLinearGradient(0, -5 * sf, 0, 16 * sf);
  dressG.addColorStop(0, '#ffffff');
  dressG.addColorStop(0.55, '#e0f2fe');
  dressG.addColorStop(1, '#bae6fd');
  ctx.fillStyle = dressG;
  ctx.beginPath();
  ctx.moveTo(-3.5 * sf, -5 * sf);
  ctx.lineTo(3.5 * sf, -5 * sf);
  ctx.quadraticCurveTo(6.5 * sf, 5 * sf, 8.5 * sf + hemSway, 14 * sf);
  ctx.quadraticCurveTo(0, 17 * sf, -8.5 * sf + hemSway, 14 * sf);
  ctx.quadraticCurveTo(-6.5 * sf, 5 * sf, -3.5 * sf, -5 * sf);
  ctx.closePath();
  ctx.fill();

  // Golden waist ribbon
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1.4 * sf;
  ctx.beginPath();
  ctx.moveTo(-3.6 * sf, 0.5 * sf);
  ctx.quadraticCurveTo(0, 2 * sf, 3.6 * sf, 0.5 * sf);
  ctx.stroke();

  // 5. Flowing Silver-White Hair, Head & Golden Halo
  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.ellipse(-2.5 * sf, -8.5 * sf, 4.8 * sf, 5.4 * sf, 0.25, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0.5 * sf, -9.5 * sf, 4.3 * sf, 0, Math.PI * 2);
  ctx.fill();

  // Floating glowing golden-white halo
  ctx.save();
  ctx.strokeStyle = '#fef08a';
  ctx.shadowColor = '#fde047';
  ctx.shadowBlur = 6;
  ctx.lineWidth = 1.5 * sf;
  ctx.beginPath();
  ctx.ellipse(0, -16 * sf, 5.8 * sf, 1.8 * sf, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 6. Slender Golden Wand with Rotating 4-Point Star Burst
  const wandTilt = casting ? -0.15 + Math.sin(phase * 2.8) * 0.24 : 0.08;
  ctx.save();
  ctx.translate(4.5 * sf, -3.5 * sf);
  ctx.rotate(wandTilt);

  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1.6 * sf;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(7.5 * sf, -13 * sf);
  ctx.stroke();

  // Star tip glow + 4-point star
  const tipX = 7.5 * sf, tipY = -13 * sf;
  const starGlow = ctx.createRadialGradient(tipX, tipY, 0.5, tipX, tipY, (casting ? 10 : 6) * sf);
  starGlow.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  starGlow.addColorStop(0.5, 'rgba(254, 240, 138, 0.55)');
  starGlow.addColorStop(1, 'rgba(254, 240, 138, 0)');
  ctx.fillStyle = starGlow;
  ctx.beginPath();
  ctx.arc(tipX, tipY, (casting ? 10 : 6) * sf, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  drawFourPointStar(tipX, tipY, (casting ? 5.2 : 3.4) * sf, (casting ? 1.8 : 1.2) * sf, t * 2.5);
  ctx.restore();

  ctx.restore(); // end dir scale

  // 7. Orbiting Tiny Starlight Motes
  for (let i = 0; i < 4; i++) {
    const a = t * 1.9 + i * (Math.PI / 2);
    const rx = Math.cos(a) * 19 * sf;
    const ry = -2 * sf + Math.sin(a) * 11 * sf;
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#fef08a';
    ctx.globalAlpha = alpha * (0.45 + 0.55 * Math.sin(t * 6 + i));
    drawFourPointStar(rx, ry, 2.3 * sf, 0.8 * sf, t * 2);
  }

  ctx.restore();
}

function drawFairyAndStatue() {
  if (!state || state.view !== 'burrow') return;
  const sf = treeScale();
  const t = state.time;

  // --- 1. Charged Moon Aura & Rejuvenating Moonbeam ---
  const { isNight, nightFactor, nightIdx } = getFairyNightInfo();
  const moonCharged = state.moonChargedNight === nightIdx;
  const moon = getMoonScreenPos();

  if (isNight && state.fairyStatue && !state.fairyStatue.ascending) {
    ctx.save();
    if (moonCharged) {
      const mg = ctx.createRadialGradient(moon.x, moon.y, 4, moon.x, moon.y, 44);
      mg.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      mg.addColorStop(0.4, 'rgba(103, 232, 249, 0.48)');
      mg.addColorStop(1, 'rgba(103, 232, 249, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(moon.x, moon.y, 44, 0, Math.PI * 2);
      ctx.fill();

      // Cascading silver-cyan moonbeam
      const beam = ctx.createLinearGradient(0, moon.y + 8, 0, layout.surfaceHeight);
      beam.addColorStop(0, 'rgba(224, 242, 254, 0.42)');
      beam.addColorStop(0.55, 'rgba(103, 232, 249, 0.20)');
      beam.addColorStop(1, 'rgba(255, 255, 255, 0.36)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(moon.x - 14, moon.y + 8);
      ctx.lineTo(moon.x + 14, moon.y + 8);
      ctx.lineTo(moon.x + 40, layout.surfaceHeight);
      ctx.lineTo(moon.x - 40, layout.surfaceHeight);
      ctx.closePath();
      ctx.fill();

      // Gently descending lunar motes inside the moonbeam
      for (let i = 0; i < 8; i++) {
        const u = (t * 0.35 + i * 0.13) % 1;
        const mx = moon.x + Math.sin(t * 2 + i * 1.9) * (10 + u * 18);
        const my = moon.y + 12 + u * (layout.surfaceHeight - moon.y - 16);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.85)' : 'rgba(165,243,252,0.75)';
        ctx.beginPath();
        ctx.arc(mx, my, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const p = 0.55 + 0.45 * Math.sin(t * 4);
      ctx.strokeStyle = `rgba(254, 240, 138, ${0.88 * p * nightFactor})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(moon.x, moon.y, 19, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '800 8.5px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fef08a';
      ctx.fillText('TAP MOON (4💎·20🪙·300🌾)', moon.x, moon.y + 27);
    }
    ctx.restore();
  }

  // --- 2. Active White Fairy, Stardust Trail & Sky-to-Building Healing Light ---
  if (state.fairy) {
    const f = state.fairy;

    // Draw ethereal stardust trail
    (f.stardust || []).forEach(sd => {
      const p = sd.t / sd.dur;
      ctx.save();
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.85;
      ctx.fillStyle = sd.gold ? '#fef08a' : '#e0f2fe';
      drawFourPointStar(sd.x, sd.y, sd.r * (1.2 - p * 0.4), sd.r * 0.38, t * 3);
      ctx.restore();
    });

    if (f.target && !f.descending && f.entryT >= 1) {
      const tx = layout.gridLeft + f.target.obj.x * layout.tileW;
      const ty = layout.surfaceHeight - f.target.yOff * sf;
      const prog = Math.min(1, f.channelTimer / FAIRY_UNLOCK_SEC);
      const wandTipX = f.x + f.dir * 12 * sf;
      const wandTipY = f.y - 16 * sf;

      ctx.save();
      // Shimmering wand-to-sky ribbon
      const wBeam = ctx.createLinearGradient(wandTipX, wandTipY, wandTipX, 0);
      wBeam.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      wBeam.addColorStop(0.5, 'rgba(224, 242, 254, 0.5)');
      wBeam.addColorStop(1, 'rgba(224, 242, 254, 0)');
      ctx.strokeStyle = wBeam;
      ctx.lineWidth = (2.2 + prog * 1.4) * sf;
      ctx.beginPath();
      ctx.moveTo(wandTipX, wandTipY);
      ctx.quadraticCurveTo(wandTipX + Math.sin(t * 7) * 8, wandTipY * 0.5, wandTipX, 0);
      ctx.stroke();

      // Cascading pearlescent healing pillar from sky onto locked building
      const pillar = ctx.createLinearGradient(tx, 0, tx, ty + 16 * sf);
      pillar.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
      pillar.addColorStop(0.45, `rgba(224, 242, 254, ${0.30 + prog * 0.32})`);
      pillar.addColorStop(1, `rgba(255, 255, 255, ${0.70 + prog * 0.28})`);
      ctx.fillStyle = pillar;
      const pw = (11 + prog * 9) * sf;
      ctx.fillRect(tx - pw, 0, pw * 2, ty + 16 * sf);

      // Inner bright core ray
      ctx.fillStyle = `rgba(255, 255, 255, ${0.35 + prog * 0.35})`;
      ctx.fillRect(tx - 2.5 * sf, 0, 5 * sf, ty + 12 * sf);

      // Rising purification motes inside the pillar
      for (let i = 0; i < 6; i++) {
        const u = (t * 0.8 + i * 0.17) % 1;
        const mx = tx + Math.sin(t * 4 + i * 2) * (pw * 0.65);
        const my = ty + 10 * sf - u * (ty + 10 * sf);
        ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#fef08a';
        ctx.globalAlpha = Math.sin(u * Math.PI) * 0.9;
        ctx.beginPath();
        ctx.arc(mx, my, 1.8 * sf, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Unlock progress ring on target building
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(tx, ty, 20 * sf, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(tx, ty, 20 * sf, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
      ctx.stroke();
      ctx.restore();
    }

    // Unlock burst rings
    (f.fx || []).forEach(fx => {
      const p = fx.t / fx.dur;
      ctx.save();
      ctx.globalAlpha = 1 - p;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3 * (1 - p);
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, 12 + p * 48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    drawWhiteFairyBody(f.x, f.y, sf, f.phase, !!f.target && !f.descending && f.entryT >= 1, 1, f.dir, f.tilt);

    if (!f.descending && f.entryT >= 0.8) {
      ctx.save();
      ctx.font = '900 8.5px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(`🧚‍♀️ ${Math.ceil(f.timeLeft)}s · Healed ${f.heals}`, f.x, f.y - 24 * sf);
      ctx.restore();
    }
  }

  // --- 3. Sculpted Stone Fairy Statue ---
  if (state.fairyStatue) {
    const st = state.fairyStatue;
    const dragging = state.fairyStatueDrag && state.fairyStatueDrag.statue === st;
    const sx = dragging ? state.fairyStatueDrag.px : layout.gridLeft + st.x * layout.tileW;
    const base = layout.surfaceHeight - 2;

    if (st.ascending) {
      drawWhiteFairyBody(sx, st.ascendY, sf, t * 5, true, 1, -1, 0);
      return;
    }

    const p = Math.max(0, Math.min(1, (st.healProgress || 0) / 100));
    const underMoon = isStatueUnderMoon(sx);
    const activelyHealing = isNight && moonCharged && underMoon;

    ctx.save();
    ctx.globalAlpha = dragging ? 0.8 : 1;
    ctx.translate(sx, base);

    // Shadow & Lunar Ground Halo when healing
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 17 * sf, 4 * sf, 0, 0, Math.PI * 2);
    ctx.fill();

    if (activelyHealing) {
      const gh = ctx.createRadialGradient(0, -4 * sf, 2, 0, -4 * sf, 26 * sf);
      gh.addColorStop(0, 'rgba(103, 232, 249, 0.45)');
      gh.addColorStop(1, 'rgba(103, 232, 249, 0)');
      ctx.fillStyle = gh;
      ctx.beginPath();
      ctx.ellipse(0, -2 * sf, 26 * sf, 7 * sf, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tiered Marble Pedestal
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(-15 * sf, -5 * sf, 30 * sf, 5 * sf, 2 * sf);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.roundRect(-11.5 * sf, -10 * sf, 23 * sf, 5.5 * sf, 1.5 * sf);
    ctx.fill();
    ctx.stroke();

    // Sculpted Folded Stone Wings
    const wingG = ctx.createLinearGradient(-12 * sf, -30 * sf, 12 * sf, -10 * sf);
    wingG.addColorStop(0, p > 0.5 ? '#e2e8f0' : '#cbd5e1');
    wingG.addColorStop(1, '#64748b');
    ctx.fillStyle = wingG;
    [-1, 1].forEach(side => {
      ctx.beginPath();
      ctx.moveTo(side * 2 * sf, -24 * sf);
      ctx.bezierCurveTo(side * 13 * sf, -31 * sf, side * 14 * sf, -15 * sf, side * 6 * sf, -11 * sf);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });

    // Draped Stone Robe
    const stGrad = ctx.createLinearGradient(-9 * sf, -32 * sf, 9 * sf, -10 * sf);
    stGrad.addColorStop(0, p > 0.5 ? '#f1f5f9' : '#cbd5e1');
    stGrad.addColorStop(0.55, '#94a3b8');
    stGrad.addColorStop(1, '#475569');
    ctx.fillStyle = stGrad;
    ctx.beginPath();
    ctx.moveTo(-5.5 * sf, -25 * sf);
    ctx.lineTo(5.5 * sf, -25 * sf);
    ctx.quadraticCurveTo(8 * sf, -16 * sf, 10 * sf, -10 * sf);
    ctx.lineTo(-10 * sf, -10 * sf);
    ctx.quadraticCurveTo(-8 * sf, -16 * sf, -5.5 * sf, -25 * sf);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bowed Head & Carved Stone Halo
    ctx.beginPath();
    ctx.arc(0, -30 * sf, 4.8 * sf, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = p > 0.2 ? `rgba(103, 232, 249, ${0.4 + p * 0.6})` : '#94a3b8';
    ctx.lineWidth = 1.4 * sf;
    ctx.beginPath();
    ctx.ellipse(0, -36.5 * sf, 5.4 * sf, 1.6 * sf, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Luminous Rejuvenation Veins growing brighter with healProgress
    if (p > 0.02) {
      const pulseGlow = 0.75 + 0.25 * Math.sin(t * 4);
      const glow = ctx.createRadialGradient(0, -21 * sf, 2, 0, -21 * sf, 24 * sf);
      glow.addColorStop(0, `rgba(165, 243, 252, ${0.55 * p * pulseGlow})`);
      glow.addColorStop(1, 'rgba(103, 232, 249, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -21 * sf, 24 * sf, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(224, 242, 254, ${0.9 * p * pulseGlow})`;
      ctx.lineWidth = 1.2 * sf;
      ctx.beginPath();
      ctx.moveTo(0, -25 * sf);
      ctx.lineTo(-2.5 * sf, -18 * sf);
      ctx.lineTo(1.5 * sf, -12 * sf);
      ctx.stroke();
    }

    // Status label above statue
    ctx.font = '900 8.5px Nunito, sans-serif';
    ctx.textAlign = 'center';
    if (activelyHealing) {
      ctx.fillStyle = '#67e8f9';
      ctx.fillText(`✨ HEALING ${Math.round(st.healProgress)}%`, 0, -43 * sf);
    } else if (!underMoon) {
      ctx.fillStyle = '#fde68a';
      ctx.fillText(`🗿 ${Math.round(st.healProgress)}% · DRAG UNDER MOON`, 0, -43 * sf);
    } else {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(`🗿 ${Math.round(st.healProgress)}% · UNDER MOON`, 0, -43 * sf);
    }

    ctx.restore();
  }
}

// ---- Hit-Testing & Right-Click / Long-Press Info Menus ----
function fairyAtClient(clientX, clientY) {
  if (!state || state.view !== 'burrow' || !state.fairy) return null;
  const rect = canvas.getBoundingClientRect();
  const x = clientX - rect.left, y = clientY - rect.top;
  const sf = treeScale();
  return Math.hypot(x - state.fairy.x, y - state.fairy.y) <= 30 * sf ? state.fairy : null;
}

function statueAtClient(clientX, clientY) {
  if (!state || state.view !== 'burrow' || !state.fairyStatue || state.fairyStatue.ascending) return null;
  const rect = canvas.getBoundingClientRect();
  const x = clientX - rect.left, y = clientY - rect.top;
  const sf = treeScale();
  const sx = layout.gridLeft + state.fairyStatue.x * layout.tileW;
  return (Math.abs(x - sx) < 26 * sf && y > layout.surfaceHeight - 48 * sf && y < layout.surfaceHeight + 12)
    ? state.fairyStatue
    : null;
}

function openFairyInfoMenu(clientX, clientY, isStatue) {
  if (!state || !state.running || state.paused || state.view !== 'burrow') return false;
  const menu = document.getElementById('room-menu');
  if (!menu) return false;
  menuCtx = null;

  if (isStatue && state.fairyStatue) {
    const st = state.fairyStatue;
    const pct = Math.round(st.healProgress || 0);
    const sx = layout.gridLeft + st.x * layout.tileW;
    const underMoon = isStatueUnderMoon(sx);
    const { isNight, nightIdx } = getFairyNightInfo();
    const moonCharged = state.moonChargedNight === nightIdx;

    menu.innerHTML = `<div class="rm-title">🗿 Petrified Fairy Statue (${pct}%)</div>
      <div class="rm-sub"><b>What happened:</b> The White Fairy healed more than 3 Witch-locked buildings, exhausting all her powers and turning to stone.<br><br>
      <b>How to heal her (2 nights):</b><br>
      1. ${underMoon ? '✅' : '⬜'} Drag the statue directly under the <b>Moon</b>.<br>
      2. ${moonCharged ? '✅' : '⬜'} At <b>Night</b>${isNight ? ' (active now!)' : ''}, tap the <b>Moon</b> and spend <b>${MOON_CHARGE_COST.diamonds}💎, ${MOON_CHARGE_COST.gold}🪙 &amp; ${MOON_CHARGE_COST.food}🌾</b> to fill it with magic.<br>
      3. Repeat for <b>2 nights</b> (50% per charged night) until she reaches 100% and flies back!</div>
      <button type="button" class="rm-cancel" id="rm-cancel">Close</button>`;
  } else if (state.fairy) {
    const f = state.fairy;
    menu.innerHTML = `<div class="rm-title">🧚‍♀️ White Fairy (${Math.ceil(f.timeLeft)}s left)</div>
      <div class="rm-sub"><b>Mission:</b> Appears during the Purple Dome to unlock Witch-locked surface buildings one by one (6s each).<br><br>
      <b>Buildings unlocked:</b> ${f.heals} / ${FAIRY_MAX_HEALS_BEFORE_STATUE}<br>
      ⚠️ If she heals more than 3 buildings, she will lose all her powers and turn into a <b>Stone Statue</b> that must be rejuvenated under a charged Moon for 2 nights.</div>
      <button type="button" class="rm-cancel" id="rm-cancel">Close</button>`;
  } else {
    return false;
  }

  menu.classList.add('show');
  const mw = menu.offsetWidth, mh = menu.offsetHeight;
  menu.style.left = Math.max(8, Math.min(window.innerWidth - mw - 8, clientX - mw / 2)) + 'px';
  menu.style.top = Math.max(8, Math.min(window.innerHeight - mh - 8, clientY - mh - 12 < 8 ? clientY + 12 : clientY - mh - 12)) + 'px';
  document.getElementById('rm-cancel')?.addEventListener('click', closeRoomMenu);
  return true;
}

// ---- Self-contained Input: Moon Charge, Statue Drag & Right-Click / Long-Press ----
(function installFairyInput() {
  let pending = null;
  const isCanvas = e => typeof canvas !== 'undefined' && e.target === canvas;
  const clearPending = () => { if (pending && pending.timer) clearTimeout(pending.timer); pending = null; };

  window.addEventListener('pointerdown', e => {
    if (!isCanvas(e) || e.button > 0 || !state || !state.running || state.paused || state.view !== 'burrow') return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // 1. Check Moon Tap (charge moon for 4💎, 20🪙, 300🌾 when statue exists)
    if (state.fairyStatue && !state.fairyStatue.ascending) {
      const { isNight, nightIdx } = getFairyNightInfo();
      const moon = getMoonScreenPos();
      if (isNight && Math.hypot(x - moon.x, y - moon.y) <= 28) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (state.moonChargedNight === nightIdx) {
          addPopup('🌙 Moon is already charged tonight!', moon.x, moon.y + 24, '#67e8f9');
          return;
        }
        if ((state.diamonds || 0) < MOON_CHARGE_COST.diamonds || (state.gold || 0) < MOON_CHARGE_COST.gold || state.food < MOON_CHARGE_COST.food) {
          addPopup(`Need ${MOON_CHARGE_COST.diamonds}💎, ${MOON_CHARGE_COST.gold}🪙 & ${MOON_CHARGE_COST.food}🌾!`, moon.x, moon.y + 24, '#fca5a5');
          return;
        }
        state.diamonds -= MOON_CHARGE_COST.diamonds;
        state.gold -= MOON_CHARGE_COST.gold;
        state.food -= MOON_CHARGE_COST.food;
        state.moonChargedNight = nightIdx;
        if (typeof sfx !== 'undefined' && sfx.playSanctuaryStart) sfx.playSanctuaryStart();
        spawnParticles(moon.x, moon.y, ['#ffffff', '#67e8f9', '#fef08a'], 24, 1.0);
        addPopup('🌙 Moon filled with magic power!', moon.x, moon.y + 24, '#67e8f9');
        toast('🌙 Moon charged! Place the Stone Statue directly under the moonbeam to rejuvenate her.', 2500);
        updateHUD();
        return;
      }

      // 2. Check Stone Statue Drag (and touch long-press for menu)
      const st = statueAtClient(e.clientX, e.clientY);
      if (st) {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeRoomMenu();
        pending = { statue: st, sx: e.clientX, sy: e.clientY, id: e.pointerId };
        if (e.pointerType === 'touch') {
          pending.timer = setTimeout(() => {
            if (pending && !state.fairyStatueDrag) {
              const p = pending;
              pending = null;
              openFairyInfoMenu(p.sx, p.sy, true);
            }
          }, 500);
        }
      }
    }
  }, true);

  window.addEventListener('pointermove', e => {
    if (!pending || e.pointerId !== pending.id) return;
    const rect = canvas.getBoundingClientRect();
    if (!state.fairyStatueDrag) {
      if (Math.hypot(e.clientX - pending.sx, e.clientY - pending.sy) < 6) return;
      clearTimeout(pending.timer);
      state.fairyStatueDrag = { statue: pending.statue, px: 0 };
      canvas.style.cursor = 'grabbing';
    }
    state.fairyStatueDrag.px = Math.max(layout.gridLeft + 12, Math.min(layout.gridLeft + COLS * layout.tileW - 12, e.clientX - rect.left));
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);

  window.addEventListener('pointerup', e => {
    if (!pending || e.pointerId !== pending.id) return;
    const d = state.fairyStatueDrag;
    const p = pending;
    clearPending();
    canvas.style.cursor = '';
    if (!d) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    state.fairyStatueDrag = null;
    const rect = canvas.getBoundingClientRect();
    const tx = e.clientX - rect.left;
    const col = Math.max(0, Math.min(COLS - 1, Math.floor((tx - layout.gridLeft) / layout.tileW)));
    p.statue.x = col + 0.5;
    if (typeof sfx !== 'undefined' && sfx.playBuild) sfx.playBuild();
    const under = isStatueUnderMoon(layout.gridLeft + p.statue.x * layout.tileW);
    addPopup(under ? '🗿 Placed under the Moon!' : '🗿 Statue moved', layout.gridLeft + p.statue.x * layout.tileW, layout.surfaceHeight - 44, under ? '#67e8f9' : '#e2e8f0');
  }, true);

  window.addEventListener('pointercancel', () => {
    clearPending();
    if (state) state.fairyStatueDrag = null;
    if (typeof canvas !== 'undefined' && canvas) canvas.style.cursor = '';
  }, true);

  // Right-click on either the Stone Statue or the flying White Fairy
  window.addEventListener('contextmenu', e => {
    if (!isCanvas(e)) return;
    if (statueAtClient(e.clientX, e.clientY)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      openFairyInfoMenu(e.clientX, e.clientY, true);
    } else if (fairyAtClient(e.clientX, e.clientY)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      openFairyInfoMenu(e.clientX, e.clientY, false);
    }
  }, true);
})();