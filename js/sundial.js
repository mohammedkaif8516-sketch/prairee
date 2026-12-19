// ============================================================================
// SUN-DIAL BEACON (Surface Structure — Daytime Food/Speed + Storm Umbrella)
// ============================================================================
const MAX_SUNDIALS = 1;
const SUNDIAL_COST = { food: cc(120), dirt: cc(25) };
const SUNDIAL_FOOD_INTERVAL = 15;
const SUNDIAL_FOOD_GAIN = 3;
const SUNDIAL_BOOST_COLS = 3.0;
const SUNDIAL_UMBRELLA_COLS = 1.5;

function getSundialDayPhase() {
  if (!state) return { isDay: false, isNight: false, dayProg: 0.5 };
  const st = typeof getSkyTime === 'function' ? getSkyTime() : state.time;
  const cycleSec = st % 283;
  const isDay = !state.isStorm && cycleSec >= 60 && cycleSec < 140;
  const isNight = !state.isStorm && cycleSec >= 205;
  const dayProg = isDay ? (cycleSec - 60) / 80 : 0.5;
  return { isDay, isNight, dayProg };
}

function isNearSundialBoost(dogPx) {
  if (!state || !state.sundials || !state.sundials.length) return false;
  if (!getSundialDayPhase().isDay) return false;
  const r = layout.tileW * SUNDIAL_BOOST_COLS;
  return state.sundials.some(s => !s.witchLocked && (s.buildAnim ?? 1) >= 1 && Math.abs(dogPx - (layout.gridLeft + s.x * layout.tileW)) <= r);
}

function isUnderSundialUmbrella(dogPx) {
  if (!state || !state.isStorm || !state.sundials || !state.sundials.length) return false;
  const r = layout.tileW * SUNDIAL_UMBRELLA_COLS;
  return state.sundials.some(s => !s.witchLocked && (s.buildAnim ?? 1) >= 1 && Math.abs(dogPx - (layout.gridLeft + s.x * layout.tileW)) <= r);
}

function getSundialFloodMult() {
  if (!state || !state.isStorm || !state.sundials || !state.sundials.length) return 1;
  const active = state.sundials.some(s => !s.witchLocked && (s.buildAnim ?? 1) >= 1);
  return active ? 0.85 : 1; // collects rainwater, cutting flood rise by 15%
}

function sundialValidCol(col, ignoreDial) {
  if (col < 0 || col >= COLS) return 'Out of bounds';
  if (state.grid[0][col] === 1 || state.entrances.some(e => Math.abs(e.col - col) <= 1)) {
    return 'Need at least 2 cols from burrow holes';
  }
  if ((state.trees || []).some(t => Math.abs(t.x - (col + 0.5)) < 1.6)) return 'Too close to a Magical Tree';
  if ((state.spires || []).some(s => Math.abs(s.x - (col + 0.5)) < 1.6)) return 'Too close to a Lookout Spire';
  if ((state.condensers || []).some(c => Math.abs(c.x - (col + 0.5)) < 1.6)) return 'Too close to a Condenser';
  if ((state.sundials || []).some(d => d !== ignoreDial && Math.abs(d.x - (col + 0.5)) < 1.6)) return 'Too close to another Sun-Dial';
  return null;
}

function placeSundialAt(col, x, y) {
  if (!state.sundials) state.sundials = [];
        if (!state.goldBoxes) state.goldBoxes = [];
  if (state.sundials.length >= MAX_SUNDIALS) {
    addPopup('Max 1 Sun-Dial Beacon! Drag it to move', x, y, '#fca5a5');
    return;
  }
  const bad = sundialValidCol(col, null);
  if (bad) { addPopup(bad, x, y, '#fca5a5'); return; }
  if (state.food < SUNDIAL_COST.food || state.dirt < SUNDIAL_COST.dirt) {
    addPopup(`Need ${SUNDIAL_COST.food}🌾 & ${SUNDIAL_COST.dirt}🧱!`, x, y, '#fca5a5');
    return;
  }
  state.food -= SUNDIAL_COST.food;
  state.dirt -= SUNDIAL_COST.dirt;
  state.sundials.push({
    id: Math.random(),
    x: col + 0.5,
    timer: 0,
    buildAnim: 0,
    harvestFlash: 0
  });
  sfx.playMilestone();
  spawnParticles(x, layout.surfaceHeight - 8, ['#f59e0b', '#ea580c', '#fde047', '#ffffff'], 20, 1.0);
  addPopup('☀️ Sun-Dial Beacon erected!', x, y - 10, '#fde047');
  toast('☀️ Sun-Dial Beacon built! Generates +3🌾/15s & +10% forager speed by day; shields pups (1.5 cols) & slows flooding in storms.', 7500);
}

function sundialAtClient(clientX, clientY) {
  if (!state || state.view !== 'burrow' || !state.sundials || !state.sundials.length) return null;
  const rect = canvas.getBoundingClientRect();
  const x = clientX - rect.left, y = clientY - rect.top;
  const sf = treeScale();
  return state.sundials.find(s => {
    const sx = layout.gridLeft + s.x * layout.tileW;
    const hitR = (isTouchDevice() ? 26 : 22) * sf;
    return Math.abs(x - sx) < hitR && y > layout.surfaceHeight - 84 * sf && y < layout.surfaceHeight + 4;
  }) || null;
}

function updateSundials(dt) {
  if (!state.sundials) state.sundials = [];
        if (!state.goldBoxes) state.goldBoxes = [];
  if (!state.sundials.length) return;
  const { isDay } = getSundialDayPhase();

  state.sundials.forEach(s => {
    if (s.witchLocked) return;
    if (s.buildAnim !== undefined && s.buildAnim < 1) {
      s.buildAnim = Math.min(1, s.buildAnim + dt / 1.3);
    }
    if (s.harvestFlash > 0) s.harvestFlash = Math.max(0, s.harvestFlash - dt * 1.8);
    if (s.buildAnim < 1 || !isDay) return;

    s.timer = (s.timer || 0) + dt;
    if (s.timer >= SUNDIAL_FOOD_INTERVAL) {
      s.timer -= SUNDIAL_FOOD_INTERVAL;
      s.harvestFlash = 1.0;
      const gainFood = scaledFood(s.lv >= 2 ? 4 : SUNDIAL_FOOD_GAIN);
      state.food += gainFood;
      if (sfx.playSundialChime) sfx.playSundialChime();
      const sx = layout.gridLeft + s.x * layout.tileW;
      spawnParticles(sx, layout.surfaceHeight - 46 * treeScale(), ['#fde047', '#f59e0b', '#fef3c7'], 12, 0.8);
      addPopup(`☀️ +${gainFood}🌾`, sx, layout.surfaceHeight - 64 * treeScale(), '#fde047');
      updateHUD();
    }
  });
}

function drawSundialBeacon(x, base, sf, progress, alpha, id, buildAnim = 1, harvestFlash = 0) {
  const t = state.time;
  const ba = Math.max(0, Math.min(1, buildAnim));
  const ease = 1 - Math.pow(1 - ba, 3);
  const rise = (1 - ease) * 24 * sf;
  const { isDay, isNight, dayProg } = getSundialDayPhase();
  const isStorm = !!state.isStorm;

  ctx.save();
  ctx.globalAlpha = alpha * Math.min(1, 0.3 + ba * 0.85);
  ctx.translate(x, base + rise);

  // 1. Storm Umbrella Safe Zone (soft translucent canopy arc)
  if (isStorm && ba >= 1) {
    const umbR = layout.tileW * SUNDIAL_UMBRELLA_COLS;
    const umbGrad = ctx.createRadialGradient(0, -32 * sf, 4, 0, -24 * sf, umbR);
    umbGrad.addColorStop(0, 'rgba(147, 197, 253, 0.16)');
    umbGrad.addColorStop(0.75, 'rgba(56, 189, 248, 0.08)');
    umbGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = umbGrad;
    ctx.beginPath();
    ctx.arc(0, -14 * sf, umbR, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
  }

  // 2. Ground Shadow + Sweeping Sundial Shadow during Daytime
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 20 * sf, 4.2 * sf, 0, 0, Math.PI * 2);
  ctx.fill();

  if (isDay && ba >= 1) {
    // Tiny shadow sweeping smoothly from left to right across the base
    const shadowX = (-14 + dayProg * 28) * sf;
    ctx.fillStyle = 'rgba(28, 20, 13, 0.55)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(shadowX - 3 * sf, 2.5 * sf);
    ctx.lineTo(shadowX + 3 * sf, 2.5 * sf);
    ctx.closePath();
    ctx.fill();
  }

  // 3. Stone Tripod Base
  ctx.strokeStyle = '#57534e';
  ctx.lineWidth = 4.2 * sf;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -28 * sf);
  ctx.lineTo(0, -2 * sf);
  ctx.stroke();

  [-1, 1].forEach(side => {
    const sg = ctx.createLinearGradient(0, -28 * sf, side * 15 * sf, 0);
    sg.addColorStop(0, '#a8a29e');
    sg.addColorStop(1, '#57534e');
    ctx.strokeStyle = sg;
    ctx.lineWidth = 4.5 * sf;
    ctx.beginPath();
    ctx.moveTo(side * 2 * sf, -28 * sf);
    ctx.lineTo(side * 14.5 * sf, -1.5 * sf);
    ctx.stroke();

    ctx.fillStyle = '#44403c';
    ctx.beginPath();
    ctx.ellipse(side * 14.5 * sf, -1 * sf, 4 * sf, 1.9 * sf, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // Copper collar mount
  ctx.fillStyle = isNight ? '#78350f' : '#b45309';
  ctx.beginPath();
  ctx.roundRect(-6.5 * sf, -33 * sf, 13 * sf, 5.5 * sf, 2 * sf);
  ctx.fill();

  // 4. Curved Terracotta-and-Copper Dish (angled toward the sun)
  const dishY = -41 * sf;
  const tiltAngle = isDay ? (-0.18 + dayProg * 0.36) : 0.14;
  ctx.save();
  ctx.translate(0, dishY);
  ctx.rotate(tiltAngle);

  // Terracotta underside
  const terraGrad = ctx.createLinearGradient(-22 * sf, 0, 22 * sf, 14 * sf);
  terraGrad.addColorStop(0, isNight ? '#7c2d12' : '#c2410c');
  terraGrad.addColorStop(0.55, isNight ? '#9a3412' : '#ea580c');
  terraGrad.addColorStop(1, '#431407');
  ctx.fillStyle = terraGrad;
  ctx.beginPath();
  ctx.moveTo(-22 * sf, 0);
  ctx.quadraticCurveTo(0, 16 * sf, 22 * sf, 0);
  ctx.closePath();
  ctx.fill();

  // Inner copper reflective dish
  const copperGrad = ctx.createRadialGradient(-4 * sf, -1 * sf, 2 * sf, 0, 0, 22 * sf);
  if (isDay) {
    copperGrad.addColorStop(0, '#fef08a');
    copperGrad.addColorStop(0.45, '#f59e0b');
    copperGrad.addColorStop(1, '#9a3412');
  } else if (isNight) {
    copperGrad.addColorStop(0, '#78716c');
    copperGrad.addColorStop(0.5, '#573620');
    copperGrad.addColorStop(1, '#292524');
  } else {
    copperGrad.addColorStop(0, '#fdba74');
    copperGrad.addColorStop(0.55, '#c2410c');
    copperGrad.addColorStop(1, '#7c2d12');
  }
  ctx.fillStyle = copperGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, 21.5 * sf, 6.2 * sf, 0, 0, Math.PI * 2);
  ctx.fill();

  // Copper rim
  ctx.strokeStyle = isDay ? '#fde047' : isNight ? '#78716c' : '#fb923c';
  ctx.lineWidth = 1.8 * sf;
  ctx.beginPath();
  ctx.ellipse(0, 0, 21.5 * sf, 6.2 * sf, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Central Gnomon (sundial pointer fin)
  ctx.fillStyle = isNight ? '#57534e' : '#d97706';
  ctx.beginPath();
  ctx.moveTo(-2 * sf, 0);
  ctx.lineTo(0, -14 * sf);
  ctx.lineTo(5 * sf, 0);
  ctx.closePath();
  ctx.fill();

  // Soft warm sheen across the dish during Daytime
  if (isDay && ba >= 1) {
    const glintX = Math.sin(t * 1.8 + id * 3) * 9 * sf;
    const glintGlow = ctx.createRadialGradient(glintX, -1 * sf, 1, glintX, -1 * sf, 10 * sf);
    glintGlow.addColorStop(0, 'rgba(254, 249, 195, 0.36)');
    glintGlow.addColorStop(0.5, 'rgba(253, 224, 71, 0.18)');
    glintGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = glintGlow;
    ctx.beginPath();
    ctx.arc(glintX, -1 * sf, 10 * sf, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft rainwater droplets splashing off the rim during Storms
  if (isStorm && ba >= 1) {
    for (let i = 0; i < 4; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const u = (t * 2.0 + i * 0.37 + id) % 1;
      const rx = side * (19 + u * 8) * sf;
      const ry = (-2 + u * u * 16 - u * 5) * sf;
      ctx.fillStyle = `rgba(186, 230, 253, ${(1 - u) * 0.45})`;
      ctx.beginPath();
      ctx.arc(rx, ry, (1.5 - u * 0.6) * sf, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();

  // 5. Harvest Flash & Progress Ring (daytime)
  if (harvestFlash > 0) {
    ctx.save();
    ctx.globalAlpha = alpha * harvestFlash;
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.4 * sf;
    ctx.beginPath();
    ctx.arc(0, dishY, (16 + (1 - harvestFlash) * 22) * sf, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (ba >= 1) {
    ctx.font = '900 8.5px Nunito, sans-serif';
    ctx.textAlign = 'center';
    if (isStorm) {
      ctx.fillStyle = '#93c5fd';
      ctx.fillText('☂️ SHIELDING', 0, dishY - 22 * sf);
    } else if (isDay) {
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, dishY - 12 * sf, 6.5 * sf, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, progress));
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawSundials() {
  if (!state || state.view !== 'burrow') return;
  const base = layout.surfaceHeight - 2;
  const sf = treeScale();

  (state.sundials || []).forEach(s => {
    const dragging = state.sundialDrag && state.sundialDrag.sundial === s;
    const x = dragging ? state.sundialDrag.px : layout.gridLeft + s.x * layout.tileW;
    const prog = (s.timer || 0) / SUNDIAL_FOOD_INTERVAL;
    drawSundialBeacon(x, base, sf, prog, dragging ? 0.8 : 1, s.id, s.buildAnim ?? 1, s.harvestFlash || 0);
  });

  if (state.tool === 'sundial' && (state.sundials || []).length < MAX_SUNDIALS && state.hoverPos && state.hoverPos.y < layout.surfaceHeight + 12) {
    const col = Math.floor((state.hoverPos.x - layout.gridLeft) / layout.tileW);
    if (col >= 0 && col < COLS) {
      const ok = !sundialValidCol(col, null);
      const gx = layout.gridLeft + (col + 0.5) * layout.tileW;
      drawSundialBeacon(gx, base, sf, 0.5, ok ? 0.5 : 0.18, 0.4, 1, 0);
    }
  }
}

function openSundialMenu(clientX, clientY, sundial) {
  if (!state || !state.running || state.paused || state.view !== 'burrow' || !sundial) return false;
  const menu = document.getElementById('room-menu');
  if (!menu) return false;
  menuCtx = null;
  const rf = Math.floor(SUNDIAL_COST.food / 2), rd = Math.floor(SUNDIAL_COST.dirt / 2);
  const { isDay } = getSundialDayPhase();
  const eqActive = typeof isEquinoxBridgeActive === 'function' && isEquinoxBridgeActive();
  const eqPaired = typeof isEquinoxBridgePaired === 'function' && isEquinoxBridgePaired();
  const status = state.isStorm ? '☂️ Storm mode: shielding pups (1.5 cols) & slowing flood (-15%)'
    : isDay ? `☀️ Daytime: +${SUNDIAL_FOOD_GAIN}🌾 every ${SUNDIAL_FOOD_INTERVAL}s & +10% forager speed nearby`
    : eqActive ? '🌅 Equinox Bridge active (35% Condenser speed + 1🪙/20s)'
    : '🌙 Resting until daytime';
  const eqNote = eqPaired
    ? ' <b>🌅 Equinox Bridge linked</b> with Condenser (Dawn &amp; Sunset).'
    : ' Place within 3 cols of a 🔭 Condenser for Equinox Bridge.';
  menu.innerHTML = `<div class="rm-title">☀️ Sun-Dial Beacon</div>
    <div class="rm-sub">${status}.${eqNote} Drag to move.</div>
    ${(sundial.lv || 1) < 2 && typeof formatUpgradeBtnLabel === 'function' ? `<button type="button" id="rm-upgrade">${formatUpgradeBtnLabel('sundial')}</button>` : '<div class="rm-sub" style="color:#fde047">⭐ Max Level (Lv.2)</div>'}
    <button type="button" class="rm-cancel" id="rm-remove">🗑️ Dismantle (+${rf}🌾 +${rd}🧱)</button>
    <button type="button" class="rm-cancel" id="rm-cancel">Close</button>`;
  menu.classList.add('show');
  const mw = menu.offsetWidth, mh = menu.offsetHeight;
  menu.style.left = Math.max(8, Math.min(window.innerWidth - mw - 8, clientX - mw / 2)) + 'px';
  menu.style.top = Math.max(8, Math.min(window.innerHeight - mh - 8, clientY - mh - 12 < 8 ? clientY + 12 : clientY - mh - 12)) + 'px';
  document.getElementById('rm-upgrade')?.addEventListener('click', () => {
    if (typeof upgradeObjectBuilding === 'function') upgradeObjectBuilding(sundial, 'sundial', 'Sun-Dial Beacon', layout.gridLeft + sundial.x * layout.tileW, layout.surfaceHeight - 44);
  });
  document.getElementById('rm-cancel')?.addEventListener('click', closeRoomMenu);
  const rmBtn = document.getElementById('rm-remove');
  let armed = false;
  rmBtn?.addEventListener('click', () => {
    if (!armed) {
      armed = true;
      rmBtn.textContent = '⚠️ Tap again to confirm removal';
      rmBtn.style.borderColor = '#ef4444'; rmBtn.style.color = '#fecaca';
      return;
    }
    closeRoomMenu();
    state.sundials = state.sundials.filter(s => s !== sundial);
    state.food += rf; state.dirt += rd;
    addPopup(`Removed ☀️ (+${rf}🌾 +${rd}🧱)`, layout.gridLeft + sundial.x * layout.tileW, layout.surfaceHeight - 30, '#fde68a');
    sfx.playBuild();
    updateHUD();
  });
  return true;
}

// ---- Self-contained Drag & Drop, Right-Click, Long-Press & Hotkey (X) ----
(function installSundialInput() {
  let pending = null;
  const isCanvas = e => typeof canvas !== 'undefined' && e.target === canvas;
  const clearPending = () => { if (pending && pending.timer) clearTimeout(pending.timer); pending = null; };

  window.addEventListener('pointerdown', e => {
    if (!isCanvas(e) || e.button > 0 || !state || !state.running || state.paused || state.view !== 'burrow') return;
    if (typeof hasClickableSurfaceDropAt === 'function' && hasClickableSurfaceDropAt(e.clientX, e.clientY)) return;
    const dial = sundialAtClient(e.clientX, e.clientY);
    if (!dial) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    closeRoomMenu();
    pending = { dial, sx: e.clientX, sy: e.clientY, id: e.pointerId, longPressed: false };
    if (e.pointerType === 'touch') {
      pending.timer = setTimeout(() => {
        if (pending && !state.sundialDrag) {
          pending.longPressed = true;
          const p = pending; pending = null;
          openSundialMenu(p.sx, p.sy, p.dial);
        }
      }, 500);
    }
  }, true);

  window.addEventListener('pointermove', e => {
    if (!pending || e.pointerId !== pending.id) return;
    const rect = canvas.getBoundingClientRect();
    const thresh = e.pointerType === 'touch' ? 12 : 8;
    if (!state.sundialDrag) {
      if (Math.hypot(e.clientX - pending.sx, e.clientY - pending.sy) < thresh) return;
      clearTimeout(pending.timer);
      state.sundialDrag = { sundial: pending.dial, px: 0 };
      canvas.style.cursor = 'grabbing';
    }
    state.sundialDrag.px = Math.max(layout.gridLeft, Math.min(layout.gridLeft + COLS * layout.tileW, e.clientX - rect.left));
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);

  window.addEventListener('pointerup', e => {
    if (!pending || e.pointerId !== pending.id) return;
    const d = state.sundialDrag;
    const p = pending;
    clearPending();
    canvas.style.cursor = '';
    if (!d) {
      if (!p.longPressed && typeof trimGrassBehindBuilding === 'function') {
        trimGrassBehindBuilding(e.clientX, Math.floor(p.dial.x));
      }
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    state.sundialDrag = null;
    const rect = canvas.getBoundingClientRect();
    const tx = e.clientX - rect.left, ty = e.clientY - rect.top;
    const col = Math.floor((tx - layout.gridLeft) / layout.tileW);
    const bad = sundialValidCol(col, p.dial);
    if (bad) {
      addPopup(bad, tx, Math.min(ty, layout.surfaceHeight - 20), '#fca5a5');
      return;
    }
    p.dial.x = col + 0.5;
    sfx.playBuild();
    spawnParticles(layout.gridLeft + p.dial.x * layout.tileW, layout.surfaceHeight - 20, ['#f59e0b', '#fde047', '#ffffff'], 12, 0.9);
    addPopup('☀️ Sun-Dial moved', layout.gridLeft + p.dial.x * layout.tileW, layout.surfaceHeight - 60, '#fde047');
  }, true);

  window.addEventListener('pointercancel', () => {
    clearPending();
    if (state) state.sundialDrag = null;
    if (typeof canvas !== 'undefined' && canvas) canvas.style.cursor = '';
  }, true);

  window.addEventListener('contextmenu', e => {
    if (!isCanvas(e)) return;
    const dial = sundialAtClient(e.clientX, e.clientY);
    if (!dial) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    openSundialMenu(e.clientX, e.clientY, dial);
  }, true);

  window.addEventListener('keydown', e => {
    if (!state || state.paused || e.ctrlKey || e.metaKey || e.altKey) return;
    if (typeof codexOpen !== 'undefined' && codexOpen) return;
    if (e.key.toLowerCase() === 'x') selectTool('sundial');
  });
})();