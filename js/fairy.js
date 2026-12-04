// ============================================================================
// WHITE FAIRY & STONE STATUE (Unlocks Witch-Locked Buildings & Moon Healing)
// ============================================================================
const FAIRY_DURATION = 28;
const FAIRY_UNLOCK_SEC = 6.0;
const FAIRY_MAX_HEALS_BEFORE_STATUE = 3; // > 3 heals (on 4th) -> turns to stone statue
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

function spawnWhiteFairy() {
  if (!state || state.fairy || state.fairyStatue) return;
  const locked = typeof getSurfaceBuildings === 'function'
    ? getSurfaceBuildings().filter(b => b.obj.witchLocked)
    : [];
  if (!locked.length) return;

  state.fairy = {
    x: layout.width * 0.5,
    y: 26,
    timeLeft: FAIRY_DURATION,
    heals: 0,
    target: null,
    channelTimer: 0,
    phase: 0,
    descending: false,
    fx: []
  };
  if (typeof sfx !== 'undefined' && sfx.playSanctuaryStart) sfx.playSanctuaryStart();
  addPopup('🧚‍♀️ White Fairy arrived to unlock buildings!', layout.width * 0.5, 48, '#f8fafc');
  toast('🧚‍♀️ A White Fairy has appeared during the Purple Dome! She will unlock Witch-locked buildings (6s each).', 2500);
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
    f.phase += dt * 4.0;
    f.fx = (f.fx || []).filter(fx => {
      fx.t += dt;
      return fx.t < fx.dur;
    });

    // Descending to ground after exceeding 3 heals
    if (f.descending) {
      const groundY = layout.surfaceHeight - 16;
      f.y += (groundY - f.y) * Math.min(1, dt * 3.2);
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
        spawnParticles(layout.gridLeft + (col + 0.5) * layout.tileW, layout.surfaceHeight - 12, ['#cbd5e1', '#94a3b8', '#ffffff'], 22, 0.9);
        addPopup('🗿 Fairy lost her powers & turned to Stone!', layout.gridLeft + (col + 0.5) * layout.tileW, layout.surfaceHeight - 44, '#e2e8f0');
        toast('🗿 Fairy turned to a Stone Statue! Drag her under the Moon & tap the Moon (4💎, 20🪙, 300🌾) for 2 nights to heal her.', 2500);
      }
      return;
    }

    f.timeLeft -= dt;
    if (f.timeLeft <= 0 || !domeActive) {
      spawnParticles(f.x, f.y, ['#ffffff', '#e0f2fe', '#f5d0fe'], 18, 0.9);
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
      const goalX = tx + (f.x >= tx ? 24 : -24);
      const goalY = Math.max(30, layout.surfaceHeight - 66 + Math.sin(f.phase * 0.7) * 5);
      f.x += (goalX - f.x) * Math.min(1, dt * 3.0);
      f.y += (goalY - f.y) * Math.min(1, dt * 3.0);

      f.channelTimer += dt;
      if (f.channelTimer >= FAIRY_UNLOCK_SEC) {
        f.target.obj.witchLocked = false;
        f.heals += 1;
        const ty = layout.surfaceHeight - f.target.yOff * treeScale();
        f.fx.push({ x: tx, y: ty, t: 0, dur: 0.9 });
        if (typeof sfx !== 'undefined' && sfx.playMilestone) sfx.playMilestone();
        spawnParticles(tx, ty, ['#ffffff', '#e0f2fe', '#fef08a'], 24, 1.05);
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
      f.x += (layout.width * 0.5 + Math.sin(f.phase * 0.4) * 60 - f.x) * Math.min(1, dt * 1.5);
      f.y += (42 + Math.sin(f.phase * 0.9) * 6 - f.y) * Math.min(1, dt * 2.0);
    }
  }

  // 3. Stone Statue Moon Rejuvenation (2 nights under charged Moon -> 100%)
  if (state.fairyStatue) {
    const st = state.fairyStatue;
    if (st.ascending) {
      st.ascendY -= dt * 62;
      if (!state.paused && Math.random() < dt * 24) {
        const sx = layout.gridLeft + st.x * layout.tileW;
        spawnParticles(sx, st.ascendY, ['#ffffff', '#e0f2fe', '#fef08a'], 2, 0.6);
      }
      if (st.ascendY < -35) {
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
      // Heals up to 50% per charged night (~38s of active night = full 50% for that night)
      if (st.nightGain < 50) {
        const step = Math.min(50 - st.nightGain, dt * 1.35);
        st.nightGain += step;
        st.healProgress = Math.min(100, (st.healProgress || 0) + step);
        if (!state.paused && Math.random() < dt * 8) {
          spawnParticles(sx + (Math.random() - 0.5) * 16, layout.surfaceHeight - 16, ['#e0f2fe', '#ffffff', '#67e8f9'], 1, 0.45);
        }
      }
      if (st.healProgress >= 99.9) {
        st.healProgress = 100;
        st.ascending = true;
        st.ascendY = layout.surfaceHeight - 16;
        if (typeof sfx !== 'undefined' && sfx.playMilestone) sfx.playMilestone();
        spawnParticles(sx, layout.surfaceHeight - 20, ['#ffffff', '#fef08a', '#67e8f9'], 30, 1.2);
        addPopup('🧚‍♀️ Fairy 100% Healed! Flying back!', sx, layout.surfaceHeight - 52, '#ffffff');
      }
    }
  }
}

function drawWhiteFairyBody(x, y, sf, phase, casting = false, alpha = 1) {
  const wingFlap = Math.sin(phase * 3.2) * 0.35;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);

  // Pure white radiant aura
  const auraR = (28 + (casting ? 8 : 0)) * sf;
  const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, auraR);
  aura.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  aura.addColorStop(0.5, 'rgba(224, 242, 254, 0.38)');
  aura.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, auraR, 0, Math.PI * 2);
  ctx.fill();

  // Translucent shimmering fairy wings
  [-1, 1].forEach(side => {
    ctx.save();
    ctx.scale(side, 1);
    ctx.rotate(wingFlap);
    ctx.fillStyle = 'rgba(240, 249, 255, 0.72)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.lineWidth = 1.1 * sf;
    // Upper wing
    ctx.beginPath();
    ctx.ellipse(10 * sf, -5 * sf, 10 * sf, 5.2 * sf, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Lower wing
    ctx.beginPath();
    ctx.ellipse(7 * sf, 3 * sf, 6.5 * sf, 3.6 * sf, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });

  // Flowing white gown
  const dressG = ctx.createLinearGradient(0, -4 * sf, 0, 14 * sf);
  dressG.addColorStop(0, '#ffffff');
  dressG.addColorStop(1, '#bae6fd');
  ctx.fillStyle = dressG;
  ctx.beginPath();
  ctx.moveTo(-4 * sf, -4 * sf);
  ctx.lineTo(4 * sf, -4 * sf);
  ctx.lineTo(7 * sf, 12 * sf);
  ctx.quadraticCurveTo(0, 15 * sf, -7 * sf, 12 * sf);
  ctx.closePath();
  ctx.fill();

  // Head & golden-white halo
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, -9 * sf, 4.2 * sf, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 1.3 * sf;
  ctx.beginPath();
  ctx.ellipse(0, -15 * sf, 5.2 * sf, 1.7 * sf, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Wand waved toward the sky
  const wandTilt = casting ? Math.sin(phase * 2.5) * 0.25 : 0.1;
  ctx.save();
  ctx.translate(5 * sf, -3 * sf);
  ctx.rotate(wandTilt);
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 1.6 * sf;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(6 * sf, -12 * sf);
  ctx.stroke();

  // Glowing star tip
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(6 * sf, -12 * sf, (casting ? 3.2 : 2.1) * sf, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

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
      // Magical charged moon halo
      const mg = ctx.createRadialGradient(moon.x, moon.y, 4, moon.x, moon.y, 38);
      mg.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      mg.addColorStop(0.45, 'rgba(103, 232, 249, 0.45)');
      mg.addColorStop(1, 'rgba(103, 232, 249, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(moon.x, moon.y, 38, 0, Math.PI * 2);
      ctx.fill();

      // Vertical moonbeam down to the ground
      const beam = ctx.createLinearGradient(0, moon.y + 8, 0, layout.surfaceHeight);
      beam.addColorStop(0, 'rgba(224, 242, 254, 0.36)');
      beam.addColorStop(0.6, 'rgba(103, 232, 249, 0.18)');
      beam.addColorStop(1, 'rgba(255, 255, 255, 0.32)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(moon.x - 14, moon.y + 8);
      ctx.lineTo(moon.x + 14, moon.y + 8);
      ctx.lineTo(moon.x + 36, layout.surfaceHeight);
      ctx.lineTo(moon.x - 36, layout.surfaceHeight);
      ctx.closePath();
      ctx.fill();
    } else {
      // Subtle pulsing ring prompting player to tap the Moon
      const p = 0.55 + 0.45 * Math.sin(t * 4);
      ctx.strokeStyle = `rgba(254, 240, 138, ${0.85 * p * nightFactor})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(moon.x, moon.y, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '800 8.5px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fef08a';
      ctx.fillText('TAP MOON (4💎·20🪙·300🌾)', moon.x, moon.y + 26);
    }
    ctx.restore();
  }

  // --- 2. Active White Fairy & Sky-to-Building Healing Light ---
  if (state.fairy) {
    const f = state.fairy;
    if (f.target && !f.descending) {
      const tx = layout.gridLeft + f.target.obj.x * layout.tileW;
      const ty = layout.surfaceHeight - f.target.yOff * sf;
      const prog = Math.min(1, f.channelTimer / FAIRY_UNLOCK_SEC);

      ctx.save();
      // Wand beam up to the sky
      const wBeam = ctx.createLinearGradient(f.x + 10 * sf, f.y - 14 * sf, f.x + 12 * sf, 0);
      wBeam.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
      wBeam.addColorStop(1, 'rgba(224, 242, 254, 0)');
      ctx.strokeStyle = wBeam;
      ctx.lineWidth = 2.2 * sf;
      ctx.beginPath();
      ctx.moveTo(f.x + 10 * sf, f.y - 14 * sf);
      ctx.lineTo(f.x + 12 * sf, 0);
      ctx.stroke();

      // White healing pillar descending from sky onto locked building
      const pillar = ctx.createLinearGradient(tx, 0, tx, ty + 14 * sf);
      pillar.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
      pillar.addColorStop(0.5, `rgba(240, 249, 255, ${0.32 + prog * 0.3})`);
      pillar.addColorStop(1, `rgba(255, 255, 255, ${0.65 + prog * 0.3})`);
      ctx.fillStyle = pillar;
      const pw = (10 + prog * 8) * sf;
      ctx.fillRect(tx - pw, 0, pw * 2, ty + 14 * sf);

      // Unlock progress ring on target
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(tx, ty, 19 * sf, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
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
      ctx.arc(fx.x, fx.y, 12 + p * 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    drawWhiteFairyBody(f.x, f.y, sf, f.phase, !!f.target && !f.descending, 1);

    if (!f.descending) {
      ctx.save();
      ctx.font = '900 8.5px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(`🧚‍♀️ ${Math.ceil(f.timeLeft)}s · Healed ${f.heals}`, f.x, f.y - 22 * sf);
      ctx.restore();
    }
  }

  // --- 3. Stone Fairy Statue ---
  if (state.fairyStatue) {
    const st = state.fairyStatue;
    const dragging = state.fairyStatueDrag && state.fairyStatueDrag.statue === st;
    const sx = dragging ? state.fairyStatueDrag.px : layout.gridLeft + st.x * layout.tileW;
    const base = layout.surfaceHeight - 2;

    if (st.ascending) {
      drawWhiteFairyBody(sx, st.ascendY, sf, t * 5, true, 1);
      return;
    }

    const p = Math.max(0, Math.min(1, (st.healProgress || 0) / 100));
    const underMoon = isStatueUnderMoon(sx);

    ctx.save();
    ctx.globalAlpha = dragging ? 0.8 : 1;
    ctx.translate(sx, base);

    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 16 * sf, 3.8 * sf, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stone pedestal
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-13 * sf, -8 * sf, 26 * sf, 8 * sf, 2 * sf);
    ctx.fill();
    ctx.stroke();

    // Stone folded wings
    ctx.fillStyle = '#94a3b8';
    [-1, 1].forEach(side => {
      ctx.beginPath();
      ctx.ellipse(side * 7 * sf, -20 * sf, 5.5 * sf, 9 * sf, side * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    // Stone statue robe & bowed head
    const stGrad = ctx.createLinearGradient(-8 * sf, -30 * sf, 8 * sf, -8 * sf);
    stGrad.addColorStop(0, p > 0.5 ? '#e2e8f0' : '#cbd5e1');
    stGrad.addColorStop(1, '#475569');
    ctx.fillStyle = stGrad;
    ctx.beginPath();
    ctx.moveTo(-6 * sf, -24 * sf);
    ctx.lineTo(6 * sf, -24 * sf);
    ctx.lineTo(9 * sf, -8 * sf);
    ctx.lineTo(-9 * sf, -8 * sf);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -29 * sf, 4.8 * sf, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing rejuvenation veins as she heals
    if (p > 0.02) {
      const glow = ctx.createRadialGradient(0, -20 * sf, 2, 0, -20 * sf, 22 * sf);
      glow.addColorStop(0, `rgba(103, 232, 249, ${0.45 * p})`);
      glow.addColorStop(1, 'rgba(103, 232, 249, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -20 * sf, 22 * sf, 0, Math.PI * 2);
      ctx.fill();
    }

    // Status label above statue
    ctx.font = '900 8.5px Nunito, sans-serif';
    ctx.textAlign = 'center';
    if (isNight && moonCharged && underMoon) {
      ctx.fillStyle = '#67e8f9';
      ctx.fillText(`✨ HEALING ${Math.round(st.healProgress)}%`, 0, -40 * sf);
    } else if (!underMoon) {
      ctx.fillStyle = '#fde68a';
      ctx.fillText(`🗿 ${Math.round(st.healProgress)}% · DRAG UNDER MOON`, 0, -40 * sf);
    } else {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(`🗿 ${Math.round(st.healProgress)}% · UNDER MOON`, 0, -40 * sf);
    }

    ctx.restore();
  }
}

// ---- Self-contained Input: Tap Moon to Charge + Drag Statue on Ground ----
(function installFairyInput() {
  let pending = null;
  const isCanvas = e => typeof canvas !== 'undefined' && e.target === canvas;

  window.addEventListener('pointerdown', e => {
    if (!isCanvas(e) || e.button > 0 || !state || !state.running || state.paused || state.view !== 'burrow') return;
    if (!state.fairyStatue || state.fairyStatue.ascending) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // 1. Check Moon Tap (charge moon for 4💎, 20🪙, 300🌾)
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

    // 2. Check Stone Statue Drag
    const sx = layout.gridLeft + state.fairyStatue.x * layout.tileW;
    const sf = treeScale();
    if (Math.abs(x - sx) < 26 * sf && y > layout.surfaceHeight - 46 * sf && y < layout.surfaceHeight + 12) {
      e.preventDefault();
      e.stopImmediatePropagation();
      pending = { statue: state.fairyStatue, sx: e.clientX, sy: e.clientY, id: e.pointerId };
    }
  }, true);

  window.addEventListener('pointermove', e => {
    if (!pending || e.pointerId !== pending.id) return;
    const rect = canvas.getBoundingClientRect();
    if (!state.fairyStatueDrag) {
      if (Math.hypot(e.clientX - pending.sx, e.clientY - pending.sy) < 6) return;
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
    pending = null;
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
    pending = null;
    if (state) state.fairyStatueDrag = null;
    if (typeof canvas !== 'undefined' && canvas) canvas.style.cursor = '';
  }, true);
})();