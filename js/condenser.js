// ============================================================================
// STARLIGHT CONDENSER (Surface Structure — Night & Purple Dome Diamond Miner)
// ============================================================================
const MAX_CONDENSERS = 1;
const CONDENSER_COST = { food: cc(150), dirt: cc(35) };
const CONDENSER_NIGHT_SEC = 30;   // ~2💎 per full 78s night (nightFactor > 0.35 lasts ~60s)
const CONDENSER_DOME_SEC = 16.5;  // ~3💎 per 50s Purple Dome when inside a Tree's dome

function getNightFactor() {
  if (!state) return 0;
  const st = typeof getSkyTime === 'function' ? getSkyTime() : state.time;
  const cycleSec = st % 283;
  return cycleSec >= 205 ? Math.sin(((cycleSec - 205) / 78) * Math.PI) : 0;
}

function condenserValidCol(col, ignoreCondenser) {
  if (col < 0 || col >= COLS) return 'Out of bounds';
  if (state.grid[0][col] === 1 || state.entrances.some(e => Math.abs(e.col - col) <= 1)) {
    return 'Need at least 2 cols from burrow holes';
  }
  if ((state.trees || []).some(t => Math.abs(t.x - (col + 0.5)) < 1.6)) {
    return 'Too close to a Magical Tree';
  }
  if ((state.spires || []).some(s => Math.abs(s.x - (col + 0.5)) < 1.6)) {
    return 'Too close to a Lookout Spire';
  }
  if ((state.condensers || []).some(c => c !== ignoreCondenser && Math.abs(c.x - (col + 0.5)) < 1.6)) {
    return 'Too close to another Condenser';
  }
  return null;
}

function placeCondenserAt(col, x, y) {
  if (!state.condensers) state.condensers = [];
        if (!state.sundials) state.sundials = [];
        if (!state.goldBoxes) state.goldBoxes = [];
  if (state.condensers.length >= MAX_CONDENSERS) {
    addPopup('Max 1 Starlight Condenser! Drag it to move', x, y, '#fca5a5');
    return;
  }
  const bad = condenserValidCol(col, null);
  if (bad) { addPopup(bad, x, y, '#fca5a5'); return; }
  if (state.food < CONDENSER_COST.food || state.dirt < CONDENSER_COST.dirt) {
    addPopup(`Need ${CONDENSER_COST.food}🌾 & ${CONDENSER_COST.dirt}🧱!`, x, y, '#fca5a5');
    return;
  }
  state.food -= CONDENSER_COST.food;
  state.dirt -= CONDENSER_COST.dirt;
  state.condensers.push({
    id: Math.random(),
    x: col + 0.5,
    progress: 0,
    buildAnim: 0,
    harvestFlash: 0,
    mode: 'idle',
    inDome: false
  });
  sfx.playMilestone();
  spawnParticles(x, layout.surfaceHeight - 8, ['#67e8f9', '#e2e8f0', '#c084fc', '#ffffff'], 20, 1.0);
  addPopup('🔭 Starlight Condenser built!', x, y - 10, '#67e8f9');
  toast('🔭 Starlight Condenser ready! Condenses +2💎 per night and +3💎 inside a Magical Tree\'s Purple Dome (pauses during storms).', 7000);
}

function hasClickableSurfaceDropAt(clientX, clientY) {
  if (!state || state.view !== 'burrow' || typeof canvas === 'undefined') return false;
  const rect = canvas.getBoundingClientRect();
  const x = clientX - rect.left;
  const y = clientY - rect.top;
  const touch = typeof isTouchDevice === 'function' && isTouchDevice();

  if (state.halloweenSky && state.halloweenSky.active) {
    const wR = touch ? 36 : 26;
    if ((state.halloweenSky.wisps || []).some(w => w && !w.popped && Math.hypot(x - w.x, y - w.y) <= wR)) return true;
    const pX = touch ? 38 : 26, pTop = touch ? 42 : 28, pBot = touch ? 26 : 20;
    if ((state.halloweenSky.pumpkins || []).some(p => p && !p.clicked && Math.abs(x - p.x) <= pX && y >= p.y - pTop && y <= p.y + pBot)) return true;
  }
  if (state.starfallSky && state.starfallSky.active) {
    const mR = touch ? 40 : 30, tR = touch ? 32 : 24;
    if ((state.starfallSky.rogueMeteors || []).some(m => m && !m.resolved && (Math.hypot(x - m.x, y - m.y) <= mR || Math.hypot(x - m.targetX, y - m.targetY) <= tR))) return true;
    const sX = touch ? 40 : 28, sTop = touch ? 44 : 30, sBot = touch ? 28 : 22;
    if ((state.starfallSky.shards || []).some(s => s && !s.collected && Math.abs(x - s.x) <= sX && y >= s.y - sTop && y <= s.y + sBot)) return true;
  }
  if (state.winterSky && state.winterSky.active) {
    const gR = touch ? 36 : 26;
    if ((state.winterSky.gifts || []).some(g => g && !g.collected && Math.abs(x - g.x) <= gR && Math.abs(y - g.y) <= gR)) return true;
  }
  if (state.brotherSky && Array.isArray(state.brotherSky.gifts)) {
    const bR = touch ? 32 : 24;
    if (state.brotherSky.gifts.some(g => g && !g.collected && Math.abs(x - g.x) <= bR && Math.abs(y - g.y) <= bR)) return true;
  }
  if (Array.isArray(state.goldBoxes)) {
    const gbR = touch ? 32 : 24;
    if (state.goldBoxes.some(b => b && Math.abs(x - b.x) <= gbR && Math.abs(y - b.y) <= gbR)) return true;
  }
  return false;
}

let _lastGrassTrimSfxAt = 0;
function trimSurfaceGrassCol(col, minHeight = 0.16) {
  if (!state || !Array.isArray(state.grass) || col < 0 || col >= COLS) return false;
  const g = state.grass[col];
  if (!g || g.height <= minHeight) return false;
  const cut = g.height - 0.1;
  g.height = 0.1;
  const px = layout.gridLeft + (col + 0.5) * layout.tileW;
  const gain = typeof scaledFood === 'function' ? scaledFood(cut > 0.45 ? 2 : 1) : (cut > 0.45 ? 2 : 1);
  state.food = (state.food || 0) + gain;
  const now = performance.now();
  if (now - _lastGrassTrimSfxAt > 85) {
    _lastGrassTrimSfxAt = now;
    if (typeof sfx !== 'undefined' && (sfx.playChew || sfx.playPop || sfx.playDig)) {
      (sfx.playChew || sfx.playPop || sfx.playDig)();
    }
  }
  if (typeof spawnParticles === 'function') {
    spawnParticles(px, layout.surfaceHeight - 10, ['#84cc16', '#65a30d', '#eab308'], 8, 0.65);
  }
  if (typeof addPopup === 'function') {
    addPopup(`🌿 +${gain}🌾`, px, layout.surfaceHeight - 24, '#a3e635');
  }
  if (typeof updateHUD === 'function') updateHUD();
  return true;
}

function trimGrassBehindBuilding(clientX, buildingCol) {
  if (typeof canvas === 'undefined' || !layout) return false;
  const rect = canvas.getBoundingClientRect();
  const tapCol = Math.floor((clientX - rect.left - layout.gridLeft) / layout.tileW);
  let trimmed = false;
  if (trimSurfaceGrassCol(tapCol)) trimmed = true;
  if (typeof buildingCol === 'number' && buildingCol !== tapCol && trimSurfaceGrassCol(buildingCol)) trimmed = true;
  return trimmed;
}

window.hasClickableSurfaceDropAt = hasClickableSurfaceDropAt;
window.trimSurfaceGrassCol = trimSurfaceGrassCol;
window.trimGrassBehindBuilding = trimGrassBehindBuilding;

function condenserAtClient(clientX, clientY) {
  if (!state || state.view !== 'burrow' || !state.condensers || !state.condensers.length) return null;
  const rect = canvas.getBoundingClientRect();
  const x = clientX - rect.left, y = clientY - rect.top;
  const sf = treeScale();
  return state.condensers.find(c => {
    const cx = layout.gridLeft + c.x * layout.tileW;
    const hitR = (isTouchDevice() ? 26 : 22) * sf;
    return Math.abs(x - cx) < hitR && y > layout.surfaceHeight - 86 * sf && y < layout.surfaceHeight + 4;
  }) || null;
}

function updateCondensers(dt) {
  if (!state.condensers) state.condensers = [];
        if (!state.sundials) state.sundials = [];
        if (!state.goldBoxes) state.goldBoxes = [];
  if (!state.condensers.length) return;

  const nightF = getNightFactor();
  const sanctOn = sanctuaryProtecting();

  state.condensers.forEach(c => {
    if (c.witchLocked) {
      c.mode = 'locked';
      return;
    }
    if (c.buildAnim !== undefined && c.buildAnim < 1) {
      c.buildAnim = Math.min(1, c.buildAnim + dt / 1.3);
    }
    if (c.harvestFlash > 0) {
      c.harvestFlash = Math.max(0, c.harvestFlash - dt * 1.6);
    }

    const cx = layout.gridLeft + c.x * layout.tileW;
    const insideDome = sanctOn && sanctuaryZoneHit(cx);
    c.inDome = insideDome;

    if (state.isStorm) {
      c.mode = 'storm';
      return;
    }

    const eqMult = typeof getEquinoxCondenserRateMult === 'function' ? getEquinoxCondenserRateMult() : 0;
    const winMult = typeof getWinterCondenserRateMult === 'function' ? getWinterCondenserRateMult() : 0;
    const sfMult = typeof getStarfallCondenserRateMult === 'function' ? getStarfallCondenserRateMult() : 0;
    let rate = 0;
    if (insideDome) {
      c.mode = 'dome';
      rate = 1 / (typeof getSkyScaled === 'function' ? getSkyScaled('purple', 'condenserSec', CONDENSER_DOME_SEC) : CONDENSER_DOME_SEC);
    } else if (sfMult > 0) {
      c.mode = 'starfall';
      rate = sfMult / CONDENSER_NIGHT_SEC;
    } else if (nightF > 0.35) {
      c.mode = 'night';
      rate = 1 / CONDENSER_NIGHT_SEC;
    } else if (winMult > 0) {
      c.mode = 'winter';
      rate = winMult / CONDENSER_NIGHT_SEC;
    } else if (eqMult > 0) {
      c.mode = 'equinox';
      rate = eqMult / CONDENSER_NIGHT_SEC;
    } else {
      c.mode = 'idle';
      return;
    }

    if (c.buildAnim < 1) return;
    c.progress = (c.progress || 0) + dt * rate * (c.lv >= 2 ? 1.15 : 1);

    if (c.progress >= 1) {
      c.progress -= 1;
      c.harvestFlash = 1.0;
      state.diamonds = (state.diamonds || 0) + 1;
      if (sfx.playCondenserHarvest) sfx.playCondenserHarvest();
      else sfx.playTone(784, 1174.66, 0.28, 'sine', 0.14);
      const sf = treeScale();
      spawnParticles(cx, layout.surfaceHeight - 54 * sf, ['#67e8f9', '#ffffff', '#e0f2fe', '#c084fc'], 20, 0.95);
      addPopup('💎 +1 Diamond condensed!', cx, layout.surfaceHeight - 72 * sf, '#67e8f9');
      updateHUD();
    }
  });
}

function drawStarlightCondenser(x, base, sf, progress, alpha, id, buildAnim = 1, mode = 'idle', harvestFlash = 0) {
  const t = state.time;
  const ba = Math.max(0, Math.min(1, buildAnim));
  const ease = 1 - Math.pow(1 - ba, 3);
  const rise = (1 - ease) * 26 * sf;
  const isDome = mode === 'dome';
  const isEquinox = mode === 'equinox';
  const isWinter = mode === 'winter';
  const isStarfall = mode === 'starfall';
  const active = mode === 'night' || isDome || isEquinox || isWinter || isStarfall;
  const isStorm = mode === 'storm';

  ctx.save();
  ctx.globalAlpha = alpha * Math.min(1, 0.3 + ba * 0.85);
  ctx.translate(x, base + rise);

  // 1. Descending Starlight / Violet Light Threads (when active)
  if (active && ba >= 1) {
    const skyTop = -128 * sf;
    const dishY = -44 * sf;
    const beamColor = isDome ? 'rgba(192, 132, 252, ' : isStarfall ? 'rgba(129, 140, 248, ' : isWinter ? 'rgba(52, 211, 153, ' : isEquinox ? 'rgba(251, 191, 36, ' : 'rgba(125, 211, 252, ';
    const coreColor = isDome ? '#f0abfc' : isStarfall ? '#c7d2fe' : isWinter ? '#a7f3d0' : isEquinox ? '#fde68a' : '#e0f2fe';

    // Soft ambient funnel glow
    const funnel = ctx.createLinearGradient(0, skyTop, 0, dishY + 6 * sf);
    funnel.addColorStop(0, beamColor + '0)');
    funnel.addColorStop(0.55, beamColor + '0.12)');
    funnel.addColorStop(1, beamColor + '0.26)');
    ctx.fillStyle = funnel;
    ctx.beginPath();
    ctx.moveTo(-26 * sf, skyTop);
    ctx.lineTo(26 * sf, skyTop);
    ctx.lineTo(15 * sf, dishY);
    ctx.lineTo(-15 * sf, dishY);
    ctx.closePath();
    ctx.fill();

    // 5 delicate vertical light threads with descending motes
    [-16, -8, 0, 8, 16].forEach((ox, idx) => {
      const topX = ox * sf;
      const botX = ox * 0.45 * sf;
      const shimmer = 0.45 + 0.55 * Math.sin(t * 3.2 + idx * 1.4 + id * 5);
      const tg = ctx.createLinearGradient(topX, skyTop, botX, dishY);
      tg.addColorStop(0, beamColor + '0)');
      tg.addColorStop(0.5, beamColor + (0.45 * shimmer) + ')');
      tg.addColorStop(1, beamColor + (0.85 * shimmer) + ')');
      ctx.strokeStyle = tg;
      ctx.lineWidth = (idx === 2 ? 1.8 : 1.1) * sf;
      ctx.beginPath();
      ctx.moveTo(topX, skyTop);
      ctx.lineTo(botX, dishY);
      ctx.stroke();

      // Descending light mote
      const u = (t * 0.75 + idx * 0.23 + id) % 1;
      const mx = topX + (botX - topX) * u;
      const my = skyTop + (dishY - skyTop) * u;
      ctx.fillStyle = idx % 2 === 0 ? '#ffffff' : coreColor;
      ctx.beginPath();
      ctx.arc(mx, my, 1.5 * sf, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // 2. Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 21 * sf, 4.2 * sf, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3. Sleek Dark-Stone Tripod
  // Back center leg
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4.0 * sf;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -30 * sf);
  ctx.lineTo(0, -3 * sf);
  ctx.stroke();

  // Left & right angled dark-stone legs
  [-1, 1].forEach(side => {
    const lg = ctx.createLinearGradient(0, -30 * sf, side * 16 * sf, 0);
    lg.addColorStop(0, '#475569');
    lg.addColorStop(1, '#1e293b');
    ctx.strokeStyle = lg;
    ctx.lineWidth = 4.6 * sf;
    ctx.beginPath();
    ctx.moveTo(side * 2 * sf, -30 * sf);
    ctx.lineTo(side * 15.5 * sf, -1.5 * sf);
    ctx.stroke();

    // Subtle silver bevel highlight on outer edge
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.lineWidth = 1.1 * sf;
    ctx.beginPath();
    ctx.moveTo(side * 3 * sf, -29 * sf);
    ctx.lineTo(side * 14.5 * sf, -3 * sf);
    ctx.stroke();

    // Stone foot pad
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.ellipse(side * 15.5 * sf, -1 * sf, 4.2 * sf, 2.0 * sf, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // Central pedestal collar
  const collarGrad = ctx.createLinearGradient(-8 * sf, -34 * sf, 8 * sf, -28 * sf);
  collarGrad.addColorStop(0, '#94a3b8');
  collarGrad.addColorStop(0.5, '#e2e8f0');
  collarGrad.addColorStop(1, '#475569');
  ctx.fillStyle = collarGrad;
  ctx.beginPath();
  ctx.roundRect(-7 * sf, -35 * sf, 14 * sf, 6 * sf, 2.5 * sf);
  ctx.fill();

  // 4. Wide Curved Silver-and-Glass Dish (angled up at the sky)
  const dishY = -43 * sf;
  // Outer parabolic silver underside
  const outerGrad = ctx.createLinearGradient(-22 * sf, dishY, 22 * sf, dishY + 12 * sf);
  outerGrad.addColorStop(0, '#64748b');
  outerGrad.addColorStop(0.5, '#cbd5e1');
  outerGrad.addColorStop(1, '#334155');
  ctx.fillStyle = outerGrad;
  ctx.beginPath();
  ctx.moveTo(-22 * sf, dishY);
  ctx.quadraticCurveTo(0, dishY + 18 * sf, 22 * sf, dishY);
  ctx.closePath();
  ctx.fill();

  // Inner curved reflective glass bowl
  const glassGrad = ctx.createRadialGradient(0, dishY + 2 * sf, 2 * sf, 0, dishY, 22 * sf);
  if (isDome) {
    glassGrad.addColorStop(0, '#f5d0fe');
    glassGrad.addColorStop(0.45, '#7e22ce');
    glassGrad.addColorStop(1, '#1e1b4b');
  } else if (isStarfall) {
    glassGrad.addColorStop(0, '#e0e7ff');
    glassGrad.addColorStop(0.45, '#4f46e5');
    glassGrad.addColorStop(1, '#0f172a');
  } else if (isWinter) {
    glassGrad.addColorStop(0, '#d1fae5');
    glassGrad.addColorStop(0.45, '#0ea5e9');
    glassGrad.addColorStop(1, '#082f49');
  } else if (isEquinox) {
    glassGrad.addColorStop(0, '#fef08a');
    glassGrad.addColorStop(0.45, '#0284c7');
    glassGrad.addColorStop(1, '#1e1b4b');
  } else if (active) {
    glassGrad.addColorStop(0, '#cffafe');
    glassGrad.addColorStop(0.45, '#0284c7');
    glassGrad.addColorStop(1, '#0f172a');
  } else if (isStorm) {
    glassGrad.addColorStop(0, '#64748b');
    glassGrad.addColorStop(1, '#1e293b');
  } else {
    glassGrad.addColorStop(0, '#e2e8f0');
    glassGrad.addColorStop(0.55, '#64748b');
    glassGrad.addColorStop(1, '#334155');
  }
  ctx.fillStyle = glassGrad;
  ctx.beginPath();
  ctx.ellipse(0, dishY, 21.5 * sf, 6.2 * sf, 0, 0, Math.PI * 2);
  ctx.fill();

  // Metallic silver rim
  ctx.strokeStyle = active ? '#e0f2fe' : '#cbd5e1';
  ctx.lineWidth = 1.8 * sf;
  ctx.beginPath();
  ctx.ellipse(0, dishY, 21.5 * sf, 6.2 * sf, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Specular glass glint
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1.1 * sf;
  ctx.beginPath();
  ctx.ellipse(-6 * sf, dishY - 1 * sf, 9 * sf, 2.2 * sf, -0.08, Math.PI * 1.1, Math.PI * 1.85);
  ctx.stroke();

  // 5. Floating, Rotating Cyan Diamond (grows with progress)
  const diaY = dishY - 14 * sf + Math.sin(t * 2.8 + id * 4) * 2.5 * sf;
  const p = Math.max(0, Math.min(1, progress));
  const diaScale = (0.34 + 0.66 * p) * sf;
  const spin = Math.cos(t * (active ? 2.6 : 0.9) + id * 5);
  const wHalf = Math.max(2.2 * sf, (4.5 + Math.abs(spin) * 4.5) * diaScale);
  const hHalf = 10.5 * diaScale;

  // Soft aura behind diamond
  if (active || p > 0.05 || harvestFlash > 0) {
    const auraR = (14 + p * 8 + harvestFlash * 10) * sf;
    const aura = ctx.createRadialGradient(0, diaY, 1, 0, diaY, auraR);
    aura.addColorStop(0, harvestFlash > 0 ? 'rgba(224, 242, 254, 0.42)' : 'rgba(103, 232, 249, 0.28)');
    aura.addColorStop(0.55, isDome ? 'rgba(192, 132, 252, 0.16)' : 'rgba(56, 189, 248, 0.14)');
    aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, diaY, auraR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Diamond body
  const diaGrad = ctx.createLinearGradient(-wHalf, diaY - hHalf, wHalf, diaY + hHalf);
  diaGrad.addColorStop(0, '#ffffff');
  diaGrad.addColorStop(0.4, '#67e8f9');
  diaGrad.addColorStop(1, isDome ? '#a855f7' : '#0284c7');
  ctx.fillStyle = diaGrad;
  ctx.beginPath();
  ctx.moveTo(0, diaY - hHalf);
  ctx.lineTo(wHalf, diaY);
  ctx.lineTo(0, diaY + hHalf);
  ctx.lineTo(-wHalf, diaY);
  ctx.closePath();
  ctx.fill();

  // Subtle inner facet lines
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)';
  ctx.lineWidth = 0.85 * sf;
  ctx.beginPath();
  ctx.moveTo(0, diaY - hHalf);
  ctx.lineTo(spin * wHalf * 0.45, diaY);
  ctx.lineTo(0, diaY + hHalf);
  ctx.moveTo(-wHalf, diaY);
  ctx.lineTo(wHalf, diaY);
  ctx.stroke();

  // Soft harvest ring
  if (harvestFlash > 0) {
    ctx.save();
    ctx.globalAlpha = alpha * harvestFlash * 0.55;
    ctx.strokeStyle = '#a5f3fc';
    ctx.lineWidth = 1.8 * sf;
    ctx.beginPath();
    ctx.arc(0, diaY, (12 + (1 - harvestFlash) * 20) * sf, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 6. Progress Arc around focal point
  if (ba >= 1) {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, diaY, 15 * sf, 0, Math.PI * 2);
    ctx.stroke();

    if (p > 0.01) {
      ctx.strokeStyle = isDome ? '#e879f9' : isStarfall ? '#818cf8' : isWinter ? '#34d399' : isEquinox ? '#fbbf24' : '#67e8f9';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, diaY, 15 * sf, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p);
      ctx.stroke();
    }

    // Status tag
    ctx.font = '900 8.5px Nunito, sans-serif';
    ctx.textAlign = 'center';
    if (isStorm) {
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('⛈️ PAUSED', 0, diaY - 20 * sf);
    } else if (isDome) {
      ctx.fillStyle = '#f0abfc';
      ctx.fillText(`🔮 ${Math.round(p * 100)}% (+3💎)`, 0, diaY - 20 * sf);
    } else if (isStarfall) {
      ctx.fillStyle = '#c7d2fe';
      ctx.fillText(`☄️ ${Math.round(p * 100)}% (1.5×)`, 0, diaY - 20 * sf);
    } else if (isWinter) {
      ctx.fillStyle = '#a7f3d0';
      ctx.fillText(`❄️ ${Math.round(p * 100)}%`, 0, diaY - 20 * sf);
    } else if (isEquinox) {
      ctx.fillStyle = '#fde68a';
      ctx.fillText(`🌅 ${Math.round(p * 100)}%`, 0, diaY - 20 * sf);
    } else if (mode === 'night') {
      ctx.fillStyle = '#67e8f9';
      ctx.fillText(`✨ ${Math.round(p * 100)}%`, 0, diaY - 20 * sf);
    }
  }

  ctx.restore();
}

function drawCondensers() {
  if (!state || state.view !== 'burrow') return;
  const base = layout.surfaceHeight - 2;
  const sf = treeScale();

  (state.condensers || []).forEach(c => {
    const dragging = state.condenserDrag && state.condenserDrag.condenser === c;
    const x = dragging ? state.condenserDrag.px : layout.gridLeft + c.x * layout.tileW;
    drawStarlightCondenser(x, base, sf, c.progress || 0, dragging ? 0.8 : 1, c.id, c.buildAnim ?? 1, c.mode || 'idle', c.harvestFlash || 0);
  });

  if (state.tool === 'condenser' && (state.condensers || []).length < MAX_CONDENSERS && state.hoverPos && state.hoverPos.y < layout.surfaceHeight + 12) {
    const col = Math.floor((state.hoverPos.x - layout.gridLeft) / layout.tileW);
    if (col >= 0 && col < COLS) {
      const ok = !condenserValidCol(col, null);
      const gx = layout.gridLeft + (col + 0.5) * layout.tileW;
      drawStarlightCondenser(gx, base, sf, 0.5, ok ? 0.5 : 0.18, 0.4, 1, 'night', 0);
    }
  }
}

function openCondenserMenu(clientX, clientY, condenser) {
  if (!state || !state.running || state.paused || state.view !== 'burrow' || !condenser) return false;
  const menu = document.getElementById('room-menu');
  if (!menu) return false;
  menuCtx = null;
  const rf = Math.floor(CONDENSER_COST.food / 2), rd = Math.floor(CONDENSER_COST.dirt / 2);
  const pct = Math.round((condenser.progress || 0) * 100);
  const eqPaired = typeof isEquinoxBridgePaired === 'function' && isEquinoxBridgePaired();
  const status = condenser.mode === 'storm' ? '⛈️ Paused (storm clouds)'
    : condenser.mode === 'dome' ? '🔮 Condensing in Purple Dome (+3💎/dome)'
    : condenser.mode === 'starfall' ? '☄️ Starfall Overdrive active (1.5× Night speed)'
    : condenser.mode === 'winter' ? '❄️ Winter Aurora active (50% Night speed)'
    : condenser.mode === 'equinox' ? '🌅 Equinox Bridge active (35% speed + 1🪙/20s)'
    : condenser.mode === 'night' ? '🌙 Condensing Starlight (+2💎/night)'
    : '☀️ Idle during daytime';
  const eqNote = eqPaired
    ? ' <b>🌅 Equinox Bridge linked</b> with Sun-Dial (Dawn &amp; Sunset).'
    : ' Place within 3 cols of a ☀️ Sun-Dial for Equinox Bridge.';
  menu.innerHTML = `<div class="rm-title">🔭 Starlight Condenser (${pct}%)</div>
    <div class="rm-sub">${status}.${eqNote} Condenses +2💎 per night and +3💎 inside a Magical Tree's Purple Dome. Pauses during storms. Drag to move.</div>
    ${(condenser.lv || 1) < 2 && typeof formatUpgradeBtnLabel === 'function' ? `<button type="button" id="rm-upgrade">${formatUpgradeBtnLabel('condenser')}</button>` : '<div class="rm-sub" style="color:#fde047">⭐ Max Level (Lv.2)</div>'}
    <button type="button" class="rm-cancel" id="rm-remove">🗑️ Dismantle (+${rf}🌾 +${rd}🧱)</button>
    <button type="button" class="rm-cancel" id="rm-cancel">Close</button>`;
  menu.classList.add('show');
  const mw = menu.offsetWidth, mh = menu.offsetHeight;
  menu.style.left = Math.max(8, Math.min(window.innerWidth - mw - 8, clientX - mw / 2)) + 'px';
  menu.style.top = Math.max(8, Math.min(window.innerHeight - mh - 8, clientY - mh - 12 < 8 ? clientY + 12 : clientY - mh - 12)) + 'px';
  document.getElementById('rm-upgrade')?.addEventListener('click', () => {
    if (typeof upgradeObjectBuilding === 'function') upgradeObjectBuilding(condenser, 'condenser', 'Starlight Condenser', layout.gridLeft + condenser.x * layout.tileW, layout.surfaceHeight - 48);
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
    state.condensers = state.condensers.filter(c => c !== condenser);
    state.food += rf; state.dirt += rd;
    addPopup(`Removed 🔭 (+${rf}🌾 +${rd}🧱)`, layout.gridLeft + condenser.x * layout.tileW, layout.surfaceHeight - 30, '#fde68a');
    sfx.playBuild();
    updateHUD();
  });
  return true;
}

// ---- Self-contained Drag & Drop, Right-Click, Long-Press, Grass Cut & Hotkey (Y) ----
(function installCondenserInput() {
  let pending = null;
  let grassSwipeId = null;
  const isCanvas = e => typeof canvas !== 'undefined' && e.target === canvas;
  const clearPending = () => { if (pending && pending.timer) clearTimeout(pending.timer); pending = null; };
  const anyBuildingDragging = () => !!(
    state && (
      state.condenserDrag || state.sundialDrag || state.treeDrag ||
      state.spireDrag || state.fairyStatueDrag || state.drag ||
      (state.avianSystem && state.avianSystem.roostDrag)
    )
  );

  window.addEventListener('pointerdown', e => {
    if (!isCanvas(e) || e.button > 0 || !state || !state.running || state.paused || state.view !== 'burrow') return;
    if (hasClickableSurfaceDropAt(e.clientX, e.clientY)) return;

    const cond = condenserAtClient(e.clientX, e.clientY);
    if (!cond) {
      // Allow effortless horizontal swipe across the surface grass strip (even behind buildings)
      const rect = canvas.getBoundingClientRect();
      const y = e.clientY - rect.top;
      if (y >= layout.surfaceHeight - 40 && y <= layout.surfaceHeight + 6) {
        grassSwipeId = e.pointerId;
      }
      return;
    }

    e.preventDefault();
    e.stopImmediatePropagation();
    closeRoomMenu();
    pending = { cond, sx: e.clientX, sy: e.clientY, id: e.pointerId, longPressed: false };
    if (e.pointerType === 'touch') {
      pending.timer = setTimeout(() => {
        if (pending && !state.condenserDrag) {
          pending.longPressed = true;
          const p = pending; pending = null;
          openCondenserMenu(p.sx, p.sy, p.cond);
        }
      }, 500);
    }
  }, true);

  window.addEventListener('pointermove', e => {
    if (grassSwipeId === e.pointerId && !pending && !anyBuildingDragging() && state && state.running && !state.paused && state.view === 'burrow') {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (y >= layout.surfaceHeight - 44 && y <= layout.surfaceHeight + 8 && !hasClickableSurfaceDropAt(e.clientX, e.clientY)) {
        const col = Math.floor((x - layout.gridLeft) / layout.tileW);
        trimSurfaceGrassCol(col, 0.22);
      }
    }

    if (!pending || e.pointerId !== pending.id) return;
    const rect = canvas.getBoundingClientRect();
    const thresh = e.pointerType === 'touch' ? 12 : 8;
    if (!state.condenserDrag) {
      if (Math.hypot(e.clientX - pending.sx, e.clientY - pending.sy) < thresh) return;
      clearTimeout(pending.timer);
      state.condenserDrag = { condenser: pending.cond, px: 0 };
      canvas.style.cursor = 'grabbing';
    }
    state.condenserDrag.px = Math.max(layout.gridLeft, Math.min(layout.gridLeft + COLS * layout.tileW, e.clientX - rect.left));
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);

  window.addEventListener('pointerup', e => {
    if (grassSwipeId === e.pointerId) grassSwipeId = null;
    if (!pending || e.pointerId !== pending.id) return;
    const d = state.condenserDrag;
    const p = pending;
    clearPending();
    canvas.style.cursor = '';
    if (!d) {
      if (!p.longPressed) trimGrassBehindBuilding(e.clientX, Math.floor(p.cond.x));
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    state.condenserDrag = null;
    const rect = canvas.getBoundingClientRect();
    const tx = e.clientX - rect.left, ty = e.clientY - rect.top;
    const col = Math.floor((tx - layout.gridLeft) / layout.tileW);
    const bad = condenserValidCol(col, p.cond);
    if (bad) {
      addPopup(bad, tx, Math.min(ty, layout.surfaceHeight - 20), '#fca5a5');
      return;
    }
    p.cond.x = col + 0.5;
    sfx.playBuild();
    spawnParticles(layout.gridLeft + p.cond.x * layout.tileW, layout.surfaceHeight - 20, ['#67e8f9', '#e2e8f0', '#ffffff'], 12, 0.9);
    addPopup('🔭 Condenser moved', layout.gridLeft + p.cond.x * layout.tileW, layout.surfaceHeight - 60, '#67e8f9');
  }, true);

  window.addEventListener('pointercancel', () => {
    grassSwipeId = null;
    clearPending();
    if (state) state.condenserDrag = null;
    if (typeof canvas !== 'undefined' && canvas) canvas.style.cursor = '';
  }, true);

  window.addEventListener('contextmenu', e => {
    if (!isCanvas(e)) return;
    const cond = condenserAtClient(e.clientX, e.clientY);
    if (!cond) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    openCondenserMenu(e.clientX, e.clientY, cond);
  }, true);

  window.addEventListener('keydown', e => {
    if (!state || state.paused || e.ctrlKey || e.metaKey || e.altKey) return;
    if (typeof codexOpen !== 'undefined' && codexOpen) return;
    if (e.key.toLowerCase() === 'y') selectTool('condenser');
  });
})();