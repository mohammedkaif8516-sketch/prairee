// ============================================================================
// WHITE FAIRY & STONE STATUE (Unlocks Witch-Locked Buildings & Moon Healing)
// ============================================================================
const FAIRY_DURATION = 28;
const FAIRY_UNLOCK_SEC = 6.0;
const FAIRY_MAX_HEALS_BEFORE_STATUE = 3; // > 3 heals (on 4th) -> turns to stone statue
const FAIRY_ENTRY_DUR = 2.4;
const MOON_CHARGE_COST = { diamonds: 4, gold: 20, food: 300 };

function getMobileFairyScale(sf = 1) {
  if (typeof layout === 'undefined' || !layout) return sf;
  const isCompact = layout.width <= 720 || (layout.surfaceHeight || 180) <= 135;
  if (!isCompact) return sf;
  const wRatio = Math.max(0, Math.min(1, (layout.width - 300) / 420));
  const mob = 0.58 + (0.78 - 0.58) * wRatio;
  return Math.min(sf, mob);
}

function getMoonChargeCost() {
  const mult = typeof getCaladriusMoonCostMult === 'function' ? getCaladriusMoonCostMult() : 1;
  return {
    diamonds: Math.max(1, Math.round(MOON_CHARGE_COST.diamonds * mult)),
    gold: Math.max(1, Math.round(MOON_CHARGE_COST.gold * mult)),
    food: Math.max(1, Math.round(MOON_CHARGE_COST.food * mult)),
    discounted: mult < 0.999
  };
}

function getFairyNightInfo() {
  if (!state) return { isNight: false, nightFactor: 0, nightIdx: 0 };
  const st = typeof getSkyTime === 'function' ? getSkyTime() : state.time;
  const cycleSec = st % 283;
  const nightFactor = cycleSec >= 205 ? Math.sin(((cycleSec - 205) / 78) * Math.PI) : 0;
  const isNight = !state.isStorm && nightFactor > 0.15;
  const nightIdx = Math.floor(st / 283);
  return { isNight, nightFactor, nightIdx };
}

function getMoonScreenPos() {
  return { x: layout.width * 0.18, y: 32 };
}

function isStatueUnderMoon(statueX) {
  const moon = getMoonScreenPos();
  return Math.abs(statueX - moon.x) <= Math.max(42, layout.tileW * 1.25);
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
  if (typeof sfx !== 'undefined' && sfx.playSanctuaryStart) if (typeof sfx !== 'undefined' && (sfx.playFairyArrive || sfx.playSanctuaryStart)) (sfx.playFairyArrive || sfx.playSanctuaryStart)();
  addPopup('🧚‍♀️ White Fairy glides in from the East!', layout.width - 130, 48, '#f8fafc');
  toast('🧚‍♀️ A White Fairy arrived from the right! She unlocks Witch-locked buildings (6s each). Right-click her for details.', 2500);
}

function updateFairyAndStatue(dt) {
  if (!state) return;

  state.moonFx = (state.moonFx || []).filter(fx => {
    fx.t += dt;
    return fx.t < fx.dur;
  });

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

    // Light ethereal stardust trail
    if (!state.paused && Math.random() < dt * (f.entryT < 1 ? 8 : 5)) {
      f.stardust.push({
        x: f.x - f.dir * 8 + (Math.random() - 0.5) * 10,
        y: f.y + 4 + (Math.random() - 0.5) * 10,
        vx: -f.dir * (6 + Math.random() * 12),
        vy: 5 + Math.random() * 8,
        r: 1.1 + Math.random() * 1.1,
        t: 0,
        dur: 0.65 + Math.random() * 0.35,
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
          milestoneReached: 0,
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
      const standOff = layout.tileW * 1.5;
      const preferRight = f.x >= tx;
      let goalX = tx + (preferRight ? standOff : -standOff);
      // Flip side if 1.5 tiles would push her off the canvas edge
      if (goalX > layout.width - 28) goalX = tx - standOff;
      if (goalX < 28) goalX = tx + standOff;
      const goalY = Math.max(30, layout.surfaceHeight - 70 + Math.sin(f.phase * 0.7) * 5);
      f.x += (goalX - f.x) * Math.min(1, dt * 3.0);
      f.y += (goalY - f.y) * Math.min(1, dt * 3.0);

      // Face the building once near standoff range so her wand aims at the seal
      if (Math.abs(goalX - f.x) < 18) f.dir = tx >= f.x ? 1 : -1;

      f.channelTimer += dt;
      if (!state.paused && Math.random() < dt * (3 + (f.channelTimer / FAIRY_UNLOCK_SEC) * 4)) {
        const ty = layout.surfaceHeight - f.target.yOff * treeScale();
        spawnParticles(tx + (Math.random() - 0.5) * 18, ty + (Math.random() - 0.5) * 14, ['#fef08a', '#67e8f9', '#e0f2fe'], 1, 0.45);
      }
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
      st.ascendY -= dt * 62;
      if (!state.paused && Math.random() < dt * 10) {
        const sx = layout.gridLeft + st.x * layout.tileW;
        spawnParticles(sx + (Math.random() - 0.5) * 16, st.ascendY + 6, ['#e0f2fe', '#fef08a', '#67e8f9'], 1, 0.55);
      }
      if (st.ascendY < -38) {
        state.fairyStatue = null;
        state.moonChargedNight = -1;
        toast('🧚‍♀️ The White Fairy is 100% rejuvenated and has flown back into the sky!', 2500);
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
        addPopup('🌙 Lunar healing begins for tonight!', sx, layout.surfaceHeight - 54, '#67e8f9');
      }
      // Heals up to 50% per charged night
      if (st.nightGain < 50) {
        const step = Math.min(50 - st.nightGain, dt * 1.35);
        st.nightGain += step;
        st.healProgress = Math.min(100, (st.healProgress || 0) + step);

        if (!state.paused && Math.random() < dt * 14) {
          spawnParticles(sx + (Math.random() - 0.5) * 20, layout.surfaceHeight - 14, ['#e0f2fe', '#ffffff', '#67e8f9'], 1, 0.55);
        }
      }
    }

    // Milestone celebrations at 25%, 50%, 75% (works for both Moon & Caladrius blessing)
    const bucket = Math.floor((st.healProgress || 0) / 25);
    if (bucket > (st.milestoneReached || 0) && bucket < 4) {
      st.milestoneReached = bucket;
      spawnParticles(sx, layout.surfaceHeight - 22, ['#e0f2fe', '#ffffff', '#67e8f9', '#fef08a'], 16, 0.85);
      addPopup(`✨ Moon Rejuvenation ${bucket * 25}%`, sx, layout.surfaceHeight - 50, '#a5f3fc');
      if (typeof sfx !== 'undefined' && sfx.playPop) sfx.playPop();
    }

    if ((st.healProgress || 0) >= 99.9) {
      st.healProgress = 100;
      st.caladriusChanneling = false;
      st.ascending = true;
      st.ascendY = layout.surfaceHeight - 16;
      if (typeof sfx !== 'undefined' && sfx.playMilestone) sfx.playMilestone();
      if (typeof sfx !== 'undefined' && sfx.playFairyAscend) sfx.playFairyAscend();
      spawnParticles(sx, layout.surfaceHeight - 22, ['#ffffff', '#fef08a', '#67e8f9', '#e0f2fe'], 36, 1.3);
      addPopup('🧚‍♀️ Fairy 100% Healed! Rising to the sky!', sx, layout.surfaceHeight - 54, '#ffffff');
    }
  }
}



function drawMoonChargeBursts(moon) {
  (state.moonFx || []).forEach(fx => {
    const p = Math.min(1, fx.t / fx.dur);
    const fade = 1 - p;
    ctx.save();
    ctx.globalAlpha = fade;

    // Expanding celestial shockwave rings
    [1, 0.68].forEach((scale, idx) => {
      ctx.strokeStyle = idx === 0 ? '#67e8f9' : '#ffffff';
      ctx.lineWidth = (2.8 - idx) * fade;
      ctx.beginPath();
      ctx.arc(moon.x, moon.y, (14 + p * 54) * scale, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Orbiting star sparkles around the Moon
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + p * Math.PI * 1.4;
      const dist = 16 + p * 34;
      ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#fef08a';
      drawFourPointStar(moon.x + Math.cos(a) * dist, moon.y + Math.sin(a) * dist, 3.6 * fade, 1.2 * fade, p * 5);
    }

    ctx.restore();
  });
}

function drawFairyAndStatue() {
  if (!state || state.view !== 'burrow') return;
  const sf = treeScale();
  const fSf = getMobileFairyScale(sf);
  const t = state.time;

  // --- 1. Charged Moon Aura, Charge Bursts & Rejuvenating Moonbeam ---
  const { isNight, nightFactor, nightIdx } = getFairyNightInfo();
  const moonCharged = state.moonChargedNight === nightIdx;
  const moon = getMoonScreenPos();

  drawMoonChargeBursts(moon);

  if (isNight && state.fairyStatue && !state.fairyStatue.ascending) {
    ctx.save();
    if (moonCharged) {
      const pulse = 0.92 + 0.08 * Math.sin(t * 3.5);
      const mg = ctx.createRadialGradient(moon.x, moon.y, 4, moon.x, moon.y, 42 * pulse);
      mg.addColorStop(0, 'rgba(224, 242, 254, 0.45)');
      mg.addColorStop(0.4, 'rgba(103, 232, 249, 0.24)');
      mg.addColorStop(0.75, 'rgba(196, 181, 253, 0.10)');
      mg.addColorStop(1, 'rgba(103, 232, 249, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(moon.x, moon.y, 48 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Rotating arcane halo around charged Moon
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
      ctx.lineWidth = 1.3;
      ctx.setLineDash([5, 5]);
      ctx.lineDashOffset = -t * 20;
      ctx.beginPath();
      ctx.arc(moon.x, moon.y, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Cascading silver-cyan moonbeam
      const beam = ctx.createLinearGradient(0, moon.y + 8, 0, layout.surfaceHeight);
      beam.addColorStop(0, 'rgba(224, 242, 254, 0.46)');
      beam.addColorStop(0.55, 'rgba(103, 232, 249, 0.22)');
      beam.addColorStop(1, 'rgba(255, 255, 255, 0.42)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(moon.x - 15, moon.y + 8);
      ctx.lineTo(moon.x + 15, moon.y + 8);
      ctx.lineTo(moon.x + 44, layout.surfaceHeight);
      ctx.lineTo(moon.x - 44, layout.surfaceHeight);
      ctx.closePath();
      ctx.fill();

      // Bright central lunar core ray
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.beginPath();
      ctx.moveTo(moon.x - 5, moon.y + 8);
      ctx.lineTo(moon.x + 5, moon.y + 8);
      ctx.lineTo(moon.x + 14, layout.surfaceHeight);
      ctx.lineTo(moon.x - 14, layout.surfaceHeight);
      ctx.closePath();
      ctx.fill();

      // Ground lunar pool where the moonbeam lands
      const poolG = ctx.createRadialGradient(moon.x, layout.surfaceHeight, 2, moon.x, layout.surfaceHeight, 46);
      poolG.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
      poolG.addColorStop(0.55, 'rgba(103, 232, 249, 0.28)');
      poolG.addColorStop(1, 'rgba(103, 232, 249, 0)');
      ctx.fillStyle = poolG;
      ctx.beginPath();
      ctx.ellipse(moon.x, layout.surfaceHeight, 46, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Gently descending lunar motes & tiny stars inside the moonbeam
      for (let i = 0; i < 10; i++) {
        const u = (t * 0.36 + i * 0.1) % 1;
        const mx = moon.x + Math.sin(t * 2.2 + i * 1.9) * (10 + u * 22);
        const my = moon.y + 12 + u * (layout.surfaceHeight - moon.y - 14);
        ctx.globalAlpha = Math.sin(u * Math.PI) * 0.9;
        if (i % 3 === 0) {
          ctx.fillStyle = '#fef08a';
          drawFourPointStar(mx, my, 2.8, 0.9, t * 3 + i);
        } else {
          ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#a5f3fc';
          ctx.beginPath();
          ctx.arc(mx, my, 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    } else {
      const p = 0.55 + 0.45 * Math.sin(t * 4);
      ctx.strokeStyle = `rgba(254, 240, 138, ${0.9 * p * nightFactor})`;
      ctx.lineWidth = 1.7;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(moon.x, moon.y, 19, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      const mc = getMoonChargeCost();
      ctx.font = '800 8.5px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = mc.discounted ? '#a7f3d0' : '#fef08a';
      ctx.fillText(
        `TAP MOON (${mc.diamonds}💎·${mc.gold}🪙·${mc.food}🌾${mc.discounted ? ' · -25%' : ''})`,
        moon.x,
        moon.y + 27
      );
    }
    ctx.restore();
  }

  // --- 2. Active White Fairy, Stardust Trail & Sky-to-Building Healing Light ---
  if (state.fairy) {
    const f = state.fairy;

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
      const rawProg = Math.min(1, f.channelTimer / FAIRY_UNLOCK_SEC);
      const prog = rawProg * rawProg * (3 - 2 * rawProg);
      const raise = 1 - Math.pow(1 - Math.min(1, f.channelTimer / 0.65), 3);
      const pulse = 0.86 + 0.14 * Math.sin(t * 5.2);
      const swayWave = Math.sin(t * 3.4) * 2.5 * sf;
      const d = f.dir;

      const handX = f.x + d * 7 * fSf;
      const handY = f.y - 9 * fSf;
      const tipX = f.x + d * (12.5 - 2.2 * raise) * fSf + swayWave * 0.35;
      const tipY = f.y - (16 + 21 * raise) * fSf + Math.cos(t * 3.8) * 1.6 * fSf;

      const apX = tipX + (tx - tipX) * 0.34;
      const apY = Math.max(6, Math.min(11 * sf, tipY - 22 * sf));
      const plus = (x, y, s) => {
        ctx.beginPath();
        ctx.moveTo(x - s, y); ctx.lineTo(x + s, y);
        ctx.moveTo(x, y - s); ctx.lineTo(x, y + s);
        ctx.stroke();
      };

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // 1. Sculpted golden-ivory wand with glowing tip
      ctx.strokeStyle = 'rgba(120, 53, 15, 0.55)';
      ctx.lineWidth = 3.4 * sf;
      ctx.beginPath(); ctx.moveTo(handX, handY); ctx.lineTo(tipX, tipY); ctx.stroke();
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 1.7 * sf;
      ctx.beginPath(); ctx.moveTo(handX, handY); ctx.lineTo(tipX, tipY); ctx.stroke();

      const tipR = (9 + prog * 6) * sf * pulse;
      const tg = ctx.createRadialGradient(tipX, tipY, 0, tipX, tipY, tipR);
      tg.addColorStop(0, `rgba(255, 255, 255, ${0.82 * raise})`);
      tg.addColorStop(0.45, `rgba(254, 240, 138, ${0.42 * raise})`);
      tg.addColorStop(0.8, `rgba(192, 132, 252, ${0.18 * raise})`);
      tg.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = tg;
      ctx.beginPath(); ctx.arc(tipX, tipY, tipR, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      drawFourPointStar(tipX, tipY, (3.4 + prog * 1.2) * sf * raise, 1.1 * sf * raise, t * 2.2);

      // 2. Smooth dual-arc starlight conduit from wand to sky aperture
      const bCx1 = tipX + Math.sin(t * 3.6) * 6 * sf;
      const bCy1 = (tipY + apY) * 0.5 - 3 * sf;
      const bCx2 = tipX + Math.cos(t * 3.1) * 9 * sf;
      const bCy2 = (tipY + apY) * 0.5 + 3 * sf;

      ctx.globalAlpha = 0.22 * raise;
      ctx.strokeStyle = '#f5d0fe';
      ctx.lineWidth = (5.5 + prog * 2.5) * sf;
      ctx.beginPath(); ctx.moveTo(tipX, tipY); ctx.quadraticCurveTo(bCx2, bCy2, apX, apY); ctx.stroke();

      ctx.globalAlpha = 0.34 * raise;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = (3.6 + prog * 2) * sf;
      ctx.beginPath(); ctx.moveTo(tipX, tipY); ctx.quadraticCurveTo(bCx1, bCy1, apX, apY); ctx.stroke();

      ctx.globalAlpha = 0.85 * raise;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.25 * sf;
      ctx.beginPath(); ctx.moveTo(tipX, tipY); ctx.quadraticCurveTo(bCx1, bCy1, apX, apY); ctx.stroke();

      for (let k = 0; k < 5; k++) {
        const u = (t * 0.85 + k / 5) % 1;
        const iu = 1 - u;
        const useAlt = k % 2 === 1;
        const cxA = useAlt ? bCx2 : bCx1;
        const cyA = useAlt ? bCy2 : bCy1;
        const ox = iu * iu * tipX + 2 * iu * u * cxA + u * u * apX;
        const oy = iu * iu * tipY + 2 * iu * u * cyA + u * u * apY;
        ctx.globalAlpha = Math.sin(u * Math.PI) * 0.9 * raise;
        ctx.fillStyle = k % 3 === 0 ? '#ffffff' : k % 3 === 1 ? '#fef08a' : '#e9d5ff';
        ctx.beginPath(); ctx.arc(ox, oy, (1.4 + prog * 0.6) * sf, 0, Math.PI * 2); ctx.fill();
      }

      // 3. Celestial sky aperture: layered halo, counter-rotating rings, star
      ctx.globalAlpha = raise;
      const apR = (18 + prog * 12) * sf * pulse;
      const ag = ctx.createRadialGradient(apX, apY, 1, apX, apY, apR);
      ag.addColorStop(0, `rgba(255, 255, 255, ${0.65 + prog * 0.25})`);
      ag.addColorStop(0.45, `rgba(187, 247, 208, ${0.28 + prog * 0.14})`);
      ag.addColorStop(0.78, 'rgba(165, 243, 252, 0.18)');
      ag.addColorStop(1, 'rgba(165, 243, 252, 0)');
      ctx.fillStyle = ag;
      ctx.beginPath(); ctx.arc(apX, apY, apR, 0, Math.PI * 2); ctx.fill();

      ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
      ctx.lineWidth = 1.1 * sf;
      ctx.setLineDash([3.5, 4]);
      ctx.lineDashOffset = -t * 16;
      ctx.beginPath(); ctx.arc(apX, apY, (11 + prog * 2) * sf, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
      ctx.lineWidth = 0.8 * sf;
      ctx.beginPath(); ctx.arc(apX, apY, (7 + prog * 1.5) * sf, t * 1.2, t * 1.2 + Math.PI * 1.5); ctx.stroke();

      ctx.fillStyle = '#ffffff';
      drawFourPointStar(apX, apY, (4.2 + prog * 2.2) * sf, 1.35 * sf, -t * 1.4);

      // 4. Sweeping starlight bridge from aperture to the top of the healing shaft
      const cX = (apX + tx) * 0.5;
      const cY = Math.max(3, apY + 8 * sf + Math.sin(t * 2.8) * 3 * sf);
      ctx.globalAlpha = 0.24 + prog * 0.14;
      ctx.strokeStyle = '#dcfce7';
      ctx.lineWidth = 1.2 * sf;
      ctx.beginPath(); ctx.moveTo(apX, apY); ctx.quadraticCurveTo(cX, cY, tx, 2); ctx.stroke();

      for (let k = 0; k < 5; k++) {
        const u = (t * 0.72 + k * 0.2) % 1;
        const iu = 1 - u;
        const px = iu * iu * apX + 2 * iu * u * cX + u * u * tx;
        const py = iu * iu * apY + 2 * iu * u * cY + u * u * 2;
        ctx.globalAlpha = Math.sin(u * Math.PI) * 0.92;
        ctx.fillStyle = k % 3 === 0 ? '#ffffff' : k % 3 === 1 ? '#fef08a' : '#bbf7d0';
        drawFourPointStar(px, py, 2.5 * sf, 0.85 * sf, t * 2.5 + k);
      }

      // 5. Soft tapered healing-light column + vertical shimmer rays
      const colTop = (7 + prog * 2) * sf;
      const colBot = (12 + prog * 10) * sf;
      const colBase = ty + 12 * sf;
      const cg = ctx.createLinearGradient(tx, 0, tx, colBase);
      cg.addColorStop(0, 'rgba(224, 242, 254, 0)');
      cg.addColorStop(0.4, `rgba(224, 242, 254, ${0.10 + prog * 0.12})`);
      cg.addColorStop(0.8, `rgba(187, 247, 208, ${0.18 + prog * 0.18})`);
      cg.addColorStop(1, `rgba(254, 249, 195, ${0.24 + prog * 0.22})`);
      ctx.globalAlpha = 1;
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.moveTo(tx - colTop, 0); ctx.lineTo(tx + colTop, 0);
      ctx.lineTo(tx + colBot, colBase); ctx.lineTo(tx - colBot, colBase);
      ctx.closePath(); ctx.fill();

      // Inner shimmering light streaks inside the column
      for (let r = -1; r <= 1; r++) {
        const swayR = Math.sin(t * 3.2 + r * 1.7) * 3.5 * sf;
        const sg = ctx.createLinearGradient(0, 0, 0, colBase);
        sg.addColorStop(0, 'rgba(255, 255, 255, 0)');
        sg.addColorStop(0.65, `rgba(255, 255, 255, ${(0.08 + prog * 0.12) * pulse})`);
        sg.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.strokeStyle = sg;
        ctx.lineWidth = (1.1 + prog * 0.7) * sf;
        ctx.beginPath();
        ctx.moveTo(tx + r * 3.5 * sf, 0);
        ctx.quadraticCurveTo(tx + r * 5.5 * sf + swayR, colBase * 0.5, tx + r * 7.5 * sf, colBase);
        ctx.stroke();
      }

      // Soft falling healing motes
      const SP = 10;
      for (let i = 0; i < SP; i++) {
        const u = (t * (0.42 + prog * 0.28) + i / SP + ((i * 0.37) % 1)) % 1;
        const spread = (colTop + (colBot - colTop) * u) * 0.88;
        const sx = tx + Math.sin(t * 2.2 + i * 1.9) * spread;
        const sy = u * colBase;
        const edgeFade = Math.min(1, u * 6) * (u > 0.9 ? (1 - u) / 0.1 : 1);
        const a = edgeFade * (0.65 + 0.3 * prog);
        const col = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#fef08a' : '#bbf7d0';
        ctx.globalAlpha = a;
        if (i % 4 === 0) {
          ctx.strokeStyle = '#bbf7d0';
          ctx.lineWidth = 1.25 * sf;
          plus(sx, sy, (2.2 + prog * 0.7) * sf);
        } else if (i % 2 === 0) {
          ctx.fillStyle = col;
          drawFourPointStar(sx, sy, (2.1 + (i % 3) * 0.55) * sf, 0.75 * sf, t * 2.6 + i);
        } else {
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(sx, sy, (1.2 + prog * 0.4) * sf, 0, Math.PI * 2); ctx.fill();
        }
      }

      // 6. Warm healing bloom on the building + dissolving violet curse shards
      ctx.globalAlpha = 1;
      const bloomR = (18 + prog * 22) * sf * pulse;
      const bloom = ctx.createRadialGradient(tx, ty, 2, tx, ty, bloomR);
      bloom.addColorStop(0, `rgba(255, 255, 255, ${0.28 + prog * 0.42})`);
      bloom.addColorStop(0.45, `rgba(187, 247, 208, ${0.18 + prog * 0.28})`);
      bloom.addColorStop(0.78, `rgba(165, 243, 252, ${0.10 + prog * 0.14})`);
      bloom.addColorStop(1, 'rgba(103, 232, 249, 0)');
      ctx.fillStyle = bloom;
      ctx.beginPath(); ctx.arc(tx, ty, bloomR, 0, Math.PI * 2); ctx.fill();

      const shardA = Math.sin(rawProg * Math.PI) * (0.68 - prog * 0.25);
      for (let i = 0; i < 10; i++) {
        const ang = (i * Math.PI * 2) / 10 + t * 0.55;
        const rr = (14 + prog * 30 + (i % 2) * 4) * sf;
        const sx = tx + Math.cos(ang) * rr;
        const sy = ty + Math.sin(ang) * rr * 0.82 - prog * 9 * sf;
        ctx.globalAlpha = Math.max(0, shardA * (1 - prog * 0.4));
        ctx.fillStyle = i % 2 === 0 ? '#c084fc' : '#f5d0fe';
        ctx.beginPath();
        ctx.moveTo(sx, sy - 2.3 * sf); ctx.lineTo(sx + 1.3 * sf, sy);
        ctx.lineTo(sx, sy + 2.3 * sf); ctx.lineTo(sx - 1.3 * sf, sy);
        ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 7. Outer dotted rune ring, inner gold/cyan progress arc, and subtle glow
      ctx.strokeStyle = `rgba(187, 247, 208, ${0.55 + prog * 0.35})`;
      ctx.lineWidth = 1.2 * sf;
      ctx.setLineDash([4, 4]);
      ctx.lineDashOffset = -t * 22;
      ctx.beginPath(); ctx.arc(tx, ty, (25 + prog * 3) * sf, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 2.6 * sf;
      ctx.beginPath(); ctx.arc(tx, ty, 20 * sf, 0, Math.PI * 2); ctx.stroke();

      ctx.save();
      ctx.strokeStyle = prog > 0.72 ? '#fef08a' : '#e0f2fe';
      ctx.lineWidth = 2.6 * sf;
      ctx.beginPath();
      ctx.arc(tx, ty, 20 * sf, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    }

    // Unlock burst: soft rings, sparkle spray, rising + marks, fading light column
    (f.fx || []).forEach(fx => {
      const p = fx.t / fx.dur;
      const fade = 1 - p;
      ctx.save();

      const beamW = (8 + (1 - p) * 8) * sf;
      const bg = ctx.createLinearGradient(fx.x, 0, fx.x, fx.y);
      bg.addColorStop(0, 'rgba(224, 242, 254, 0)');
      bg.addColorStop(1, `rgba(187, 247, 208, ${0.4 * fade})`);
      ctx.fillStyle = bg;
      ctx.fillRect(fx.x - beamW, 0, beamW * 2, fx.y);

      ctx.globalAlpha = fade * 0.85;
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2.6 * fade;
      ctx.beginPath(); ctx.arc(fx.x, fx.y, 12 + p * 54, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.8 * fade;
      ctx.beginPath(); ctx.arc(fx.x, fx.y, 6 + p * 36, 0, Math.PI * 2); ctx.stroke();

      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + p * 1.2;
        const dist = 10 + p * 42;
        ctx.globalAlpha = fade;
        ctx.fillStyle = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#fef08a' : '#bbf7d0';
        drawFourPointStar(fx.x + Math.cos(a) * dist, fx.y + Math.sin(a) * dist, 3.8 * fade, 1.3 * fade, p * 4);
      }

      ctx.strokeStyle = '#bbf7d0';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 5; i++) {
        const px = fx.x + (i - 2) * 9 * sf + Math.sin(p * 6 + i) * 3;
        const py = fx.y - 4 - p * (30 + i * 5) * sf;
        ctx.globalAlpha = fade * 0.9;
        ctx.beginPath();
        ctx.moveTo(px - 3, py); ctx.lineTo(px + 3, py);
        ctx.moveTo(px, py - 3); ctx.lineTo(px, py + 3);
        ctx.stroke();
      }
      ctx.restore();
    });

    drawWhiteFairyBody(f.x, f.y, fSf, f.phase, !!f.target && !f.descending && f.entryT >= 1, 1, f.dir, f.tilt);

    if (!f.descending && f.entryT >= 0.8) {
      ctx.save();
      ctx.font = `900 ${Math.max(7.5, +(8.5 * Math.max(0.85, fSf)).toFixed(1))}px Nunito, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(`🧚‍♀️ ${Math.ceil(f.timeLeft)}s · Healed ${f.heals}`, f.x, f.y - 24 * fSf);
      ctx.restore();
    }
  }

  // --- 3. Sculpted Stone Fairy Statue & Rejuvenation Effects ---
  if (state.fairyStatue) {
    const sf = fSf;
    const st = state.fairyStatue;
    const dragging = state.fairyStatueDrag && state.fairyStatueDrag.statue === st;
    const sx = dragging ? state.fairyStatueDrag.px : layout.gridLeft + st.x * layout.tileW;
    const base = layout.surfaceHeight - 2;

    if (st.ascending) {
      // Shimmering spirit aura rising from the statue shell
      ctx.save();
      const ascGlow = ctx.createRadialGradient(sx, st.ascendY, 2, sx, st.ascendY, 34 * sf);
      ascGlow.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
      ascGlow.addColorStop(0.5, 'rgba(103, 232, 249, 0.45)');
      ascGlow.addColorStop(1, 'rgba(103, 232, 249, 0)');
      ctx.fillStyle = ascGlow;
      ctx.beginPath();
      ctx.arc(sx, st.ascendY, 34 * sf, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      drawWhiteFairyBody(sx, st.ascendY, sf, t * 5.5, true, 1, -1, -0.06);
      return;
    }

    const p = Math.max(0, Math.min(1, (st.healProgress || 0) / 100));
    const underMoon = isStatueUnderMoon(sx);
    const activelyHealing = isNight && moonCharged && underMoon && (st.lastNightIdx !== nightIdx || (st.nightGain || 0) < 50);

    ctx.save();
    ctx.globalAlpha = dragging ? 0.82 : 1;
    ctx.translate(sx, base);

    // Shadow & Lunar Ground Halo + Rising Healing Wisps
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 17 * sf, 4 * sf, 0, 0, Math.PI * 2);
    ctx.fill();

    if (activelyHealing) {
      const gh = ctx.createRadialGradient(0, -4 * sf, 2, 0, -4 * sf, 32 * sf);
      gh.addColorStop(0, 'rgba(103, 232, 249, 0.55)');
      gh.addColorStop(0.6, 'rgba(224, 242, 254, 0.22)');
      gh.addColorStop(1, 'rgba(103, 232, 249, 0)');
      ctx.fillStyle = gh;
      ctx.beginPath();
      ctx.ellipse(0, -2 * sf, 32 * sf, 8.5 * sf, 0, 0, Math.PI * 2);
      ctx.fill();

      // Revolving lunar ring around the statue base
      ctx.strokeStyle = 'rgba(165, 243, 252, 0.78)';
      ctx.lineWidth = 1.4 * sf;
      ctx.beginPath();
      ctx.ellipse(0, -2 * sf, 22 * sf, 5.5 * sf, 0, t * 2.2, t * 2.2 + Math.PI * 1.45);
      ctx.stroke();

      // Rising healing wisps curling up into the statue
      for (let i = 0; i < 5; i++) {
        const u = (t * 0.75 + i * 0.2) % 1;
        const wx = Math.sin(t * 4.5 + i * 2.1) * (11 * (1 - u * 0.5)) * sf;
        const wy = -2 * sf - u * 36 * sf;
        ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#67e8f9';
        ctx.globalAlpha = Math.sin(u * Math.PI) * 0.9;
        ctx.beginPath();
        ctx.arc(wx, wy, 1.8 * sf, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = dragging ? 0.82 : 1;
    } else if (isNight && moonCharged && !underMoon) {
      // Gentle cyan beacon pointing toward the Moonbeam when charged at night
      const bob = Math.sin(t * 5) * 3 * sf;
      ctx.fillStyle = 'rgba(103, 232, 249, 0.85)';
      drawFourPointStar(0, -48 * sf + bob, 3.8 * sf, 1.3 * sf, t * 2);
    }

    // Tiered Marble Pedestal
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(-15 * sf, -5 * sf, 30 * sf, 5 * sf, 2 * sf);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = p > 0.5 ? '#78889e' : '#64748b';
    ctx.beginPath();
    ctx.roundRect(-11.5 * sf, -10 * sf, 23 * sf, 5.5 * sf, 1.5 * sf);
    ctx.fill();
    ctx.stroke();

    // Sculpted Folded Stone Wings
    const wingG = ctx.createLinearGradient(-12 * sf, -30 * sf, 12 * sf, -10 * sf);
    wingG.addColorStop(0, p > 0.5 ? '#f0f9ff' : '#cbd5e1');
    wingG.addColorStop(1, p > 0.25 ? '#7dd3fc' : '#64748b');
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
    stGrad.addColorStop(0, p > 0.5 ? '#ffffff' : '#cbd5e1');
    stGrad.addColorStop(0.55, p > 0.25 ? '#bae6fd' : '#94a3b8');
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

    ctx.strokeStyle = p > 0.1 ? `rgba(103, 232, 249, ${0.45 + p * 0.55})` : '#94a3b8';
    ctx.lineWidth = 1.4 * sf;
    ctx.beginPath();
    ctx.ellipse(0, -36.5 * sf, 5.4 * sf, 1.6 * sf, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Luminous Rejuvenation Veins & Progress Ring
    if (p > 0.02) {
      const pulseGlow = 0.78 + 0.22 * Math.sin(t * 4.5);
      const glow = ctx.createRadialGradient(0, -21 * sf, 2, 0, -21 * sf, 26 * sf);
      glow.addColorStop(0, `rgba(165, 243, 252, ${0.62 * p * pulseGlow})`);
      glow.addColorStop(1, 'rgba(103, 232, 249, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -21 * sf, 26 * sf, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(224, 242, 254, ${0.95 * p * pulseGlow})`;
      ctx.lineWidth = 1.3 * sf;
      ctx.beginPath();
      ctx.moveTo(0, -25 * sf);
      ctx.lineTo(-2.5 * sf, -18 * sf);
      ctx.lineTo(1.5 * sf, -12 * sf);
      ctx.moveTo(0, -21 * sf);
      ctx.lineTo(3 * sf, -16 * sf);
      ctx.stroke();
    }

    // Status label above statue
    ctx.font = '900 8.5px Nunito, sans-serif';
    ctx.textAlign = 'center';
    if (st.caladriusChanneling) {
      ctx.fillStyle = '#fef3c7';
      ctx.fillText(`🥇 LUNAR CHARGE ${Math.round(st.healProgress)}%`, 0, -44 * sf);
    } else if (activelyHealing) {
      ctx.fillStyle = '#67e8f9';
      ctx.fillText(`✨ HEALING ${Math.round(st.healProgress)}%`, 0, -44 * sf);
    } else if (!underMoon) {
      ctx.fillStyle = '#fde68a';
      ctx.fillText(`🗿 ${Math.round(st.healProgress)}% · DRAG UNDER MOON`, 0, -44 * sf);
    } else {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(`🗿 ${Math.round(st.healProgress)}% · UNDER MOON`, 0, -44 * sf);
    }

    ctx.restore();
  }
}
// ============================================================================
// WHITE FAIRY BODY (v2) - drop-in replacement for drawWhiteFairyBody
// Signature unchanged: (x, y, sf, phase, casting, alpha, dir, tilt)
//  - casting=true  : front hand is raised at (7, -9) to hold the wand that the
//                    channel code draws, so the wand stays attached to her hand.
//  - casting=false : she holds a small wand at her side.
// ============================================================================
function drawWhiteFairyBody(x, y, sf, phase, casting, alpha, dir, tilt) {
  const t = (typeof state !== "undefined" && state && state.time) || 0;
  const A = alpha == null ? 1 : alpha;
  const d = dir || 1;
  const ph = phase || 0;
  const cast = !!casting;

  // Horizontal wing beat: sweeps/foreshortens horizontally while keeping natural vertical span
  const flap = Math.sin(ph * 3.1);
  const flapAbs = Math.abs(flap);
  const sway = Math.sin(ph * 1.15);
  const bob = Math.sin(ph * 0.75) * 1.25;
  const sw = sway * 1.7;
  const pulse = 0.85 + 0.15 * Math.sin(t * 4.4);

  const SKIN = "#ffece2";
  const SKIN_SHADE = "#f1c3b0";
  const star = (px, py, o, i, rot) => {
    if (typeof drawFourPointStar === "function") drawFourPointStar(px, py, o, i, rot);
  };

  ctx.save();
  ctx.globalAlpha = A;
  ctx.translate(x, y + bob * sf);
  ctx.rotate(tilt || 0);
  ctx.scale(d * sf, sf); // raw units, facing +x
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // ---- Soft violet-cyan fairy aura ---------------------------------------
  const auR = (cast ? 34 : 27) * (0.94 + 0.06 * pulse);
  const au = ctx.createRadialGradient(0, -6, 2, 0, -6, auR);
  au.addColorStop(0, `rgba(233,213,255,${cast ? 0.34 : 0.24})`);
  au.addColorStop(0.55, `rgba(192,132,252,${cast ? 0.2 : 0.13})`);
  au.addColorStop(1, "rgba(168,85,247,0)");
  ctx.fillStyle = au;
  ctx.beginPath();
  ctx.arc(0, -6, auR, 0, Math.PI * 2);
  ctx.fill();

  // ---- Horizontal-flapping wings with purple-glowing feathers ------------
  // horizSweep > 0 extends wings further out horizontally; < 0 folds inward horizontally
  const drawWing = (upper, aMul, horizSweep, yOffset, featherShift) => {
    const hScale = Math.max(0.28, 0.72 + horizSweep * 0.34);
    const xShift = horizSweep * (upper ? -4.2 : -2.8) + featherShift;

    ctx.save();
    ctx.translate(-1.4 + xShift * 0.35, (upper ? -6.4 : -4.6) + yOffset);
    ctx.scale(hScale, 1);

    // Soft violet tint along wing & feather tips
    const tx = upper ? -17.5 : -13.5;
    const ty = upper ? -27.5 : 17.5;
    const wingGlow = ctx.createRadialGradient(tx * 0.65, ty * 0.65, 1, tx * 0.65, ty * 0.65, 14);
    wingGlow.addColorStop(0, `rgba(216,180,254,${0.26 * aMul * pulse})`);
    wingGlow.addColorStop(0.6, `rgba(168,85,247,${0.12 * aMul * pulse})`);
    wingGlow.addColorStop(1, "rgba(147,51,234,0)");
    ctx.fillStyle = wingGlow;
    ctx.beginPath();
    ctx.arc(tx * 0.65, ty * 0.65, 16, 0, Math.PI * 2);
    ctx.fill();

    // Wing membrane
    ctx.beginPath();
    if (upper) {
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-9, -4.5, -21.5, -14.5, -17.5, -27.5);
      ctx.bezierCurveTo(-8.5, -26.5, -0.5, -14.5, 0, 0);
    } else {
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-8, 3.5, -18.5, 9.5, -13.5, 17.5);
      ctx.bezierCurveTo(-6.5, 14.5, -1, 6.5, 0, 0);
    }
    ctx.closePath();

    const g = ctx.createLinearGradient(0, 0, tx, ty);
    g.addColorStop(0, `rgba(255,255,255,${0.86 * aMul})`);
    g.addColorStop(0.5, `rgba(216,180,254,${0.56 * aMul})`);
    g.addColorStop(1, `rgba(192,132,252,${0.44 * aMul})`);
    ctx.fillStyle = g;
    ctx.fill();

    ctx.strokeStyle = `rgba(243,232,255,${0.92 * aMul})`;
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Glowing purple feather barbs / veins fanning along the wing
    const barbs = upper
      ? [
          [tx * 0.98, ty * 0.96, 1.05],
          [tx * 1.02, ty * 0.68, 0.95],
          [tx * 0.88, ty * 0.42, 0.85],
          [tx * 0.62, ty * 0.86, 0.8],
        ]
      : [
          [tx * 0.96, ty * 0.95, 1.0],
          [tx * 1.0, ty * 0.58, 0.9],
          [tx * 0.65, ty * 0.85, 0.8],
        ];

    barbs.forEach(([bx, by, bStrength], idx) => {
      const barbGrad = ctx.createLinearGradient(0, 0, bx, by);
      barbGrad.addColorStop(0, `rgba(255,255,255,${0.55 * aMul})`);
      barbGrad.addColorStop(0.55, `rgba(192,132,252,${0.78 * aMul * bStrength})`);
      barbGrad.addColorStop(1, `rgba(232,121,249,${0.95 * aMul * bStrength})`);
      ctx.strokeStyle = barbGrad;
      ctx.lineWidth = idx === 0 ? 0.95 : 0.7;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(bx * 0.55, by * 0.52 - 1.2, bx, by);
      ctx.stroke();

      // Feather-tip purple glow bead
      const fg = ctx.createRadialGradient(bx, by, 0.2, bx, by, 3.4);
      fg.addColorStop(0, `rgba(255,255,255,${0.95 * aMul})`);
      fg.addColorStop(0.45, `rgba(192,132,252,${0.75 * aMul * pulse})`);
      fg.addColorStop(1, "rgba(168,85,247,0)");
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(bx, by, 3.4, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
  };

  // Back & front wings sweep horizontally in opposite/layered phase
  const backSweep = -flap * 0.85 - 0.15;
  const frontSweep = flap * 0.95 + 0.15;
  drawWing(true, 0.56, backSweep, -0.7, -1.2);
  drawWing(false, 0.56, backSweep * 0.85, 0.6, -0.8);
  drawWing(true, 0.98, frontSweep, 0, 0.6);
  drawWing(false, 0.98, frontSweep * 0.85, 0, 0.4);

  // ---- Flowing hair behind the body ----------------------------------------
  const hairBack = ctx.createLinearGradient(2, -18, -11, 2);
  hairBack.addColorStop(0, "#ffffff");
  hairBack.addColorStop(0.55, "#e0e7ff");
  hairBack.addColorStop(1, "#c4b5fd");
  ctx.fillStyle = hairBack;
  ctx.strokeStyle = "rgba(167,139,250,0.6)";
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(3, -17);
  ctx.bezierCurveTo(-4, -19.5, -9, -14, -8.5 - sw * 0.6, -7);
  ctx.bezierCurveTo(-8 - sw, -4, -11 - sw * 1.4, -2, -10.5 - sw * 1.6, 1.5);
  ctx.bezierCurveTo(-6 - sw * 0.8, -1, -3.5, -4, -2.8, -8.5);
  ctx.bezierCurveTo(-2, -11, -1.6, -13, 1, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = "rgba(255,255,255,0.78)";
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(-1, -16);
  ctx.bezierCurveTo(-6, -14, -7.5 - sw * 0.5, -8, -7.5 - sw, -3);
  ctx.moveTo(-3, -15.2);
  ctx.bezierCurveTo(-6.5, -11, -6 - sw * 0.5, -6, -8.5 - sw * 1.2, -1);
  ctx.stroke();

  // ---- Back arm ------------------------------------------------------------
  ctx.strokeStyle = SKIN_SHADE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-0.6, -6.2);
  const baX = cast ? -5.5 : -3.2;
  const baY = cast ? -9.5 : -1.2;
  ctx.quadraticCurveTo(cast ? -3.2 : -3, cast ? -6.5 : -4.5, baX, baY);
  ctx.stroke();
  ctx.fillStyle = SKIN_SHADE;
  ctx.beginPath();
  ctx.arc(baX, baY, 1.2, 0, Math.PI * 2);
  ctx.fill();

  // ---- Legs + slippers -----------------------------------------------------
  ctx.strokeStyle = SKIN;
  ctx.lineWidth = 1.5;
  const legs = [
    [-1.0, 9.5, -2.6 + sway, 14.2],
    [1.4, 9.5, 2.2 - sway, 13.6],
  ];
  legs.forEach(([lx, ly, fx, fy]) => {
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(fx, fy);
    ctx.stroke();
  });
  ctx.fillStyle = "#fcd34d";
  legs.forEach(([, , fx, fy]) => {
    ctx.beginPath();
    ctx.ellipse(fx + 0.6, fy + 0.2, 1.9, 1.0, 0.2, 0, Math.PI * 2);
    ctx.fill();
  });

  // ---- Skirt: lilac under-layer + white petal layer ------------------------
  ctx.fillStyle = "rgba(196,181,253,0.85)";
  ctx.beginPath();
  ctx.moveTo(-2.5, 0);
  ctx.quadraticCurveTo(-10.5 - sw * 1.2, 3, -11.2 - sw * 1.5, 10.6);
  ctx.quadraticCurveTo(-8 - sw, 12.5, -5.2, 10.6);
  ctx.quadraticCurveTo(-3, 11.6, -1, 10.2);
  ctx.lineTo(2.4, 0);
  ctx.closePath();
  ctx.fill();

  const skirtG = ctx.createLinearGradient(0, 0, -2, 12);
  skirtG.addColorStop(0, "#ffffff");
  skirtG.addColorStop(0.6, "#f3e8ff");
  skirtG.addColorStop(1, "#ddd6fe");
  ctx.fillStyle = skirtG;
  ctx.strokeStyle = "rgba(148,163,184,0.55)";
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(-2.5, 0);
  ctx.quadraticCurveTo(-8.5 - sw, 3, -9.5 - sw, 9.5);
  ctx.quadraticCurveTo(-7.2 - sw * 0.6, 12, -4.6, 9.6);
  ctx.quadraticCurveTo(-2.4, 12.4, 0, 9.8);
  ctx.quadraticCurveTo(2.6, 12.2, 4.8, 9.2);
  ctx.quadraticCurveTo(6.5, 4, 2.6, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = "rgba(167,139,250,0.35)";
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(-0.5, 1); ctx.lineTo(-2.4, 10);
  ctx.moveTo(1.2, 1); ctx.lineTo(2.2, 10);
  ctx.moveTo(-1.6, 1); ctx.lineTo(-6 - sw * 0.6, 9);
  ctx.stroke();

  // ---- Bodice, gold trim, sash ---------------------------------------------
  const bodG = ctx.createLinearGradient(-2.6, -7, 2.6, 0);
  bodG.addColorStop(0, "#ffffff");
  bodG.addColorStop(1, "#e9d5ff");
  ctx.fillStyle = bodG;
  ctx.strokeStyle = "rgba(148,163,184,0.55)";
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(-2.6, -7);
  ctx.quadraticCurveTo(-3.1, -3, -2.3, 0.4);
  ctx.lineTo(2.5, 0.4);
  ctx.quadraticCurveTo(3.1, -3, 2.5, -7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = "#fbbf24";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-2.4, -7);
  ctx.quadraticCurveTo(0, -5.6, 2.4, -7);
  ctx.stroke();

  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(-2.5, -0.8, 5.1, 1.5);
  ctx.beginPath();
  ctx.ellipse(-3.6, -0.2, 1.7, 1.0, -0.4, 0, Math.PI * 2);
  ctx.ellipse(-3.9, 1.6, 1.5, 0.8, 0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#d8b4fe";
  star(0.1, -3.4, 1.8, 0.65, t * 1.3);

  // ---- Front arm + sleeve + wand ------------------------------------------
  const faX = cast ? 7 : 5.6;
  const faY = cast ? -9 : -2.6;
  ctx.strokeStyle = SKIN;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0.8, -6.3);
  ctx.quadraticCurveTo(cast ? 4.2 : 4.0, cast ? -6.0 : -4.2, faX, faY);
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "rgba(148,163,184,0.5)";
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.arc(0.9, -6.4, 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.arc(faX, faY, 1.35, 0, Math.PI * 2);
  ctx.fill();

  if (!cast) {
    ctx.strokeStyle = "rgba(120,53,15,0.7)";
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(faX, faY);
    ctx.lineTo(faX + 4, faY - 7.6);
    ctx.stroke();
    ctx.strokeStyle = "#fef3c7";
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(faX, faY);
    ctx.lineTo(faX + 4, faY - 7.6);
    ctx.stroke();
    ctx.fillStyle = "#fef08a";
    star(faX + 4, faY - 7.6, 2.9, 0.95, t * 2);
  }

  // ---- Head ----------------------------------------------------------------
  const HX = 1.6;
  const HY = -12.5;
  ctx.fillStyle = SKIN_SHADE;
  ctx.fillRect(-0.4, -9, 1.8, 2.4);

  const headG = ctx.createRadialGradient(HX + 1, HY - 1, 0.5, HX, HY, 5);
  headG.addColorStop(0, "#fff5ee");
  headG.addColorStop(1, SKIN);
  ctx.fillStyle = headG;
  ctx.beginPath();
  ctx.arc(HX, HY, 4.7, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.arc(6.4, -11.3, 0.55, 0, Math.PI * 2);
  ctx.fill();

  const bl = ctx.createRadialGradient(3.6, -10.5, 0, 3.6, -10.5, 1.9);
  bl.addColorStop(0, "rgba(251,146,160,0.42)");
  bl.addColorStop(1, "rgba(251,146,160,0)");
  ctx.fillStyle = bl;
  ctx.beginPath();
  ctx.arc(3.6, -10.5, 1.9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#312e81";
  ctx.beginPath();
  ctx.ellipse(3.9, -12.3, 1.15, 1.55, 0.05, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = cast ? "#d8b4fe" : "#818cf8";
  ctx.beginPath();
  ctx.ellipse(4.0, -12.0, 0.8, 1.05, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(4.35, -12.7, 0.42, 0, Math.PI * 2);
  ctx.arc(3.7, -11.5, 0.22, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#4c1d95";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.arc(3.95, -12.5, 1.35, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();

  ctx.strokeStyle = "#e07a8c";
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.arc(5.0, -10.4, 1.0, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();

  // ---- Hair cap + fringe + ear ---------------------------------------------
  const capG = ctx.createLinearGradient(-3, -18, 6, -9);
  capG.addColorStop(0, "#e9d5ff");
  capG.addColorStop(0.5, "#ffffff");
  capG.addColorStop(1, "#ddd6fe");
  ctx.fillStyle = capG;
  ctx.strokeStyle = "rgba(167,139,250,0.55)";
  ctx.lineWidth = 0.5;
  const sx0 = HX + 5 * Math.cos(-0.7);
  const sy0 = HY + 5 * Math.sin(-0.7);
  ctx.beginPath();
  ctx.moveTo(sx0, sy0);
  ctx.arc(HX, HY, 5, -0.7, 2.6, true);
  ctx.quadraticCurveTo(-0.5, -10, 2.6, -13.2);
  ctx.quadraticCurveTo(4.6, -14.6, sx0, sy0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.moveTo(-0.3, -13.2);
  ctx.lineTo(-3.8, -15.2);
  ctx.lineTo(-0.7, -11.3);
  ctx.closePath();
  ctx.fill();

  // ---- Circlet + star gem + blossom ----------------------------------------
  ctx.strokeStyle = "#fbbf24";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-1.6, -16.7);
  ctx.quadraticCurveTo(2.2, -18.6, 5.3, -15.2);
  ctx.stroke();
  ctx.fillStyle = "#fef08a";
  star(5.0, -16.0, 2.2, 0.78, t * 1.5);

  ctx.fillStyle = "#f5d0fe";
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 + 0.3;
    ctx.beginPath();
    ctx.arc(-2.2 + Math.cos(a) * 1.1, -16.2 + Math.sin(a) * 1.1, 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#fde68a";
  ctx.beginPath();
  ctx.arc(-2.2, -16.2, 0.55, 0, Math.PI * 2);
  ctx.fill();

  // ---- Orbiting violet & gold sparkles -----------------------------------
  for (let k = 0; k < 4; k++) {
    const a = t * 2.1 + k * (Math.PI / 2);
    const ox = Math.cos(a) * 17.5;
    const oy = -5 + Math.sin(a) * 9.5;
    ctx.globalAlpha = A * (0.45 + 0.45 * Math.sin(t * 6 + k));
    ctx.fillStyle = k % 2 ? "#e9d5ff" : "#fef08a";
    star(ox, oy, 2.2, 0.72, t * 3 + k);
  }

  ctx.restore();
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
    const mc = getMoonChargeCost();
    const discNote = mc.discounted ? ' <b>(🥇 Caladrius -25% discount active!)</b>' : '';
    const birdDone = (st.caladriusGain || 0) >= 50;
    const birdNote = birdDone
      ? '<br><br>✅ <b>🥇 Caladrius</b> already moon-charged this statue by +50%.'
      : (typeof isRoostAuraActive === 'function' && isRoostAuraActive('gold'))
        ? '<br><br>🥇 <b>Caladrius</b> will fly over and moon-charge her by +50% even without the Moon.'
        : '';

    menu.innerHTML = `<div class="rm-title">🗿 Petrified Fairy Statue (${pct}%)</div>
      <div class="rm-sub"><b>What happened:</b> The White Fairy healed more than 3 Witch-locked buildings, exhausting all her powers and turning to stone.<br><br>
      <b>How to heal her:</b><br>
      1. ${underMoon ? '✅' : '⬜'} Drag the statue directly under the <b>Moon</b>.<br>
      2. ${moonCharged ? '✅' : '⬜'} At <b>Night</b>${isNight ? ' (active now!)' : ''}, tap the <b>Moon</b> and spend <b>${mc.diamonds}💎, ${mc.gold}🪙 &amp; ${mc.food}🌾</b>${discNote} to fill it with magic.<br>
      3. Each charged night restores <b>+50%</b> (and perched 🥇 Caladrius can infuse +50% anytime) until she reaches 100% and flies back!${birdNote}</div>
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
          state.moonFx = state.moonFx || [];
          state.moonFx.push({ t: 0, dur: 0.7 });
          addPopup('🌙 Moon is already charged tonight!', moon.x, moon.y + 24, '#67e8f9');
          return;
        }
        const mc = getMoonChargeCost();
        if ((state.diamonds || 0) < mc.diamonds || (state.gold || 0) < mc.gold || state.food < mc.food) {
          addPopup(`Need ${mc.diamonds}💎, ${mc.gold}🪙 & ${mc.food}🌾!`, moon.x, moon.y + 24, '#fca5a5');
          return;
        }
        state.diamonds -= mc.diamonds;
        state.gold -= mc.gold;
        state.food -= mc.food;
        state.moonChargedNight = nightIdx;
        state.moonFx = state.moonFx || [];
        state.moonFx.push({ t: 0, dur: 1.35 });
        if (typeof sfx !== 'undefined' && (sfx.playMoonCharge || sfx.playSanctuaryStart)) (sfx.playMoonCharge || sfx.playSanctuaryStart)();
        if (typeof sfx !== 'undefined' && sfx.playMilestone) sfx.playMilestone();
        spawnParticles(moon.x, moon.y, ['#ffffff', '#67e8f9', '#fef08a', '#e0f2fe'], 30, 1.15);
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
    const destX = layout.gridLeft + p.statue.x * layout.tileW;
    const under = isStatueUnderMoon(destX);
    spawnParticles(destX, layout.surfaceHeight - 10, under ? ['#67e8f9', '#ffffff', '#e0f2fe'] : ['#cbd5e1', '#94a3b8'], 14, 0.75);
    addPopup(under ? '🗿 Placed under the Moon!' : '🗿 Statue moved', destX, layout.surfaceHeight - 44, under ? '#67e8f9' : '#e2e8f0');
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