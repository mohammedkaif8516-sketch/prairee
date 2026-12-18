// ============================================================================
// GOLDEN SHINING PHOENIX (50s Timer, 3 HP, Drops 18s Fading +12🪙 Gold Box)
// ============================================================================
const PHOENIX_INTERVAL = 50;
const PHOENIX_MAX_HP = 3;
const GOLD_BOX_DURATION = 18;
const GOLD_BOX_REWARD = 12;

function getMobilePhoenixScale() {
  if (typeof layout === 'undefined' || !layout) return 1;
  const isCompact = layout.width <= 720 || (layout.surfaceHeight || 180) <= 135;
  if (!isCompact) return 1;
  const wRatio = Math.max(0, Math.min(1, (layout.width - 300) / 420));
  return 0.58 + (0.78 - 0.58) * wRatio;
}

function spawnGoldenPhoenix() {
  if (!state || state.phoenix) return;
  const fromLeft = Math.random() < 0.5;
  state.phoenix = {
    id: Math.random(),
    x: fromLeft ? -40 : layout.width + 40,
    y: Math.max(36, layout.surfaceHeight * 0.34),
    vx: (fromLeft ? 1 : -1) * 32,
    hp: PHOENIX_MAX_HP,
    maxHp: PHOENIX_MAX_HP,
    hitFlash: 0,
    phase: Math.random() * 6,
    attacked: false
  };
  sfx.playTone(659.25, 1318.51, 0.25, 'triangle', 0.14, 0);
  sfx.playTone(987.77, 1567.98, 0.30, 'sine', 0.12, 0.12);
  addPopup('🔥 Golden Phoenix soaring! Needs 3 arrows!', layout.width * 0.5, 44, '#fde047');
}

function fireArrowAtPhoenix(fromX, fromY, color = '#fde047') {
  if (!state || !state.phoenix || state.phoenix.hp <= 0) return false;
  state.arrows = state.arrows || [];
  state.arrows.push({
    x: fromX,
    y: fromY,
    sx: fromX,
    sy: fromY,
    angle: 0,
    pid: 'phoenix',
    species: 'phoenix-hunter',
    color,
    tx: state.phoenix.x,
    ty: state.phoenix.y,
    delay: 0,
    t: 0,
    dur: 0.42,
    arc: -32,
    trail: [],
    hit: false,
    hitPhoenix: true
  });
  return true;
}

function damagePhoenix(amount = 1) {
  if (!state || !state.phoenix || state.phoenix.hp <= 0) return;
  const ph = state.phoenix;
  ph.hp = Math.max(0, ph.hp - amount);
  ph.hitFlash = 0.28;
  spawnParticles(ph.x, ph.y, ['#fde047', '#fb923c', '#ffffff'], 12, 0.85);

  if (ph.hp > 0) {
    sfx.playTone(784, 1046.5, 0.12, 'triangle', 0.12);
    addPopup(`🔥 Phoenix hit! (${ph.hp}/${ph.maxHp} HP left)`, ph.x, ph.y - 18, '#fde047');
    return;
  }

  // Killed: drop Gold Box right under the tile she was killed
  const col = Math.max(0, Math.min(COLS - 1, Math.floor((ph.x - layout.gridLeft) / layout.tileW)));
  const dropX = layout.gridLeft + (col + 0.5) * layout.tileW;
  state.goldBoxes = state.goldBoxes || [];
  state.goldBoxes.push({
    id: Math.random(),
    col,
    x: dropX,
    y: layout.surfaceHeight - 2,
    life: GOLD_BOX_DURATION,
    maxLife: GOLD_BOX_DURATION,
    dropAnim: 0
  });

  if (state.stats) state.stats.phoenixKills = (state.stats.phoenixKills || 0) + 1;
  sfx.playMilestone();
  spawnParticles(ph.x, ph.y, ['#fde047', '#f59e0b', '#fef08a', '#ffffff'], 26, 1.15);
  addPopup('📦 Gold Box dropped! Click within 18s!', dropX, layout.surfaceHeight - 36, '#fde047');
  state.phoenix = null;
}

function updatePhoenixAndBoxes(dt) {
  if (!state) return;
  if (state.phoenixTimer === undefined) state.phoenixTimer = PHOENIX_INTERVAL;
  if (!state.goldBoxes) state.goldBoxes = [];

  // 1. Spawn once every 50s regardless of any sky phase
  state.phoenixTimer -= dt;
  if (state.phoenixTimer <= 0) {
    state.phoenixTimer = PHOENIX_INTERVAL;
    spawnGoldenPhoenix();
  }

  // 2. Update active Phoenix
  if (state.phoenix) {
    const ph = state.phoenix;
    ph.phase += dt * 4.5;
    ph.hitFlash = Math.max(0, ph.hitFlash - dt);
    ph.x += ph.vx * dt;

    // Subtle golden ember trail
    if (!state.paused && Math.random() < dt * 7) {
      state.particles.push({
        x: ph.x - Math.sign(ph.vx) * 16 + (Math.random() - 0.5) * 8,
        y: ph.y + (Math.random() - 0.5) * 6,
        vx: -Math.sign(ph.vx) * (10 + Math.random() * 14),
        vy: 10 + Math.random() * 12,
        size: 1.4 + Math.random() * 1.2,
        color: Math.random() < 0.6 ? '#fde047' : '#fb923c',
        life: 0.45,
        maxLife: 0.45
      });
    }

    // Swoop threat against exposed foragers if not killed
    if (!ph.attacked) {
      state.dogs.forEach(dog => {
        if (dog.role === 'forager' && dog.state !== 'hiding' && dog.y < 0.2) {
          const dogPx = layout.gridLeft + dog.x * layout.tileW;
          if (Math.abs(dogPx - ph.x) < 18) {
            ph.attacked = true;
            sfx.playDanger();
            state.streak = 0;
            if (state.dogs.length > 2) {
              state.dogs = state.dogs.filter(d => d.id !== dog.id);
              recordPupDeath();
              addPopup('🔥 Phoenix snatched an exposed pup!', dogPx, layout.surfaceHeight - 26, '#f87171');
            } else {
              state.food = Math.max(0, state.food - 6);
              addPopup('🔥 Phoenix scorched food (-6🌾)!', dogPx, layout.surfaceHeight - 26, '#f87171');
            }
          }
        }
      });
    }

    // Magical Trees & Stone Lookout Spire auto-target the Phoenix in range
    const sf = treeScale();
    (state.trees || []).forEach(t => {
      if (t.witchLocked || (t.sprout ?? 1) < 1) return;
      if (t.magicPower !== undefined && t.magicPower <= 0) return;
      const tx = layout.gridLeft + t.x * layout.tileW;
      if (Math.abs(ph.x - tx) > layout.tileW * TREE_RANGE_COLS) return;
      t.phoenixCd = Math.max(0, (t.phoenixCd || 0) - dt);
      if (t.phoenixCd <= 0) {
        t.phoenixCd = 2.6;
        if (t.magicPower !== undefined) t.magicPower = Math.max(0, t.magicPower - 4);
        fireArrowAtPhoenix(tx, layout.surfaceHeight - 54 * sf, '#c4b5fd');
      }
    });

    (state.spires || []).forEach(s => {
      if (s.witchLocked || (s.buildAnim ?? 1) < 1) return;
      if (s.energy !== undefined && s.energy <= 0) return;
      const sx = layout.gridLeft + s.x * layout.tileW;
      const pCol = Math.floor((ph.x - layout.gridLeft) / layout.tileW);
      if (Math.abs(pCol - Math.floor(s.x)) > getSpireRadarRangeCols(s)) return;
      s.phoenixCd = Math.max(0, (s.phoenixCd || 0) - dt);
      if (s.phoenixCd <= 0) {
        s.phoenixCd = 2.4;
        s.radarPulse = 1.0;
        if (s.energy !== undefined) s.energy = Math.max(0, s.energy - 4);
        fireArrowAtPhoenix(sx, layout.surfaceHeight - 74 * sf, '#fbbf24');
      }
    });

    // Remove if she flies off-screen
    if (ph.x < -75 || ph.x > layout.width + 75) {
      state.phoenix = null;
    }
  }

  // 3. Update Gold Boxes (18s countdown, then fade away)
  state.goldBoxes.forEach(box => {
    box.x = layout.gridLeft + (box.col + 0.5) * layout.tileW;
    box.y = layout.surfaceHeight - 2;
    box.dropAnim = Math.min(1, (box.dropAnim || 0) + dt * 3.2);
    box.life -= dt;
  });
  state.goldBoxes = state.goldBoxes.filter(box => box.life > 0);
}

function drawPhoenixAndBoxes() {
  if (!state || state.view !== 'burrow') return;
  const t = state.time;

  // --- 1. Draw Gold Boxes ---
  (state.goldBoxes || []).forEach(box => {
    const fadeAlpha = box.life < 4 ? Math.max(0, box.life / 4) : 1;
    const bounce = box.dropAnim < 1 ? Math.abs(Math.sin(box.dropAnim * Math.PI)) * -18 : 0;
    const pulse = 0.85 + 0.15 * Math.sin(t * 6 + box.id * 5);

    ctx.save();
    ctx.globalAlpha = fadeAlpha;
    ctx.translate(box.x, box.y + bounce);

    // Soft golden ground glow
    const glow = ctx.createRadialGradient(0, -10, 2, 0, -10, 20 * pulse);
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.28)');
    glow.addColorStop(0.55, 'rgba(245, 158, 11, 0.14)');
    glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -10, 24 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Chest body
    const cg = ctx.createLinearGradient(-11, -18, 11, 0);
    cg.addColorStop(0, '#fef08a');
    cg.addColorStop(0.5, '#f59e0b');
    cg.addColorStop(1, '#b45309');
    ctx.fillStyle = cg;
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-11, -18, 22, 17, 3);
    ctx.fill();
    ctx.stroke();

    // Lid seam & golden clasp
    ctx.strokeStyle = '#78350f';
    ctx.beginPath();
    ctx.moveTo(-11, -11);
    ctx.lineTo(11, -11);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(-2.5, -13, 5, 4.5, 1);
    ctx.fill();

    // Countdown label
    ctx.font = '900 9px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = box.life <= 5 ? '#fca5a5' : '#fef08a';
    ctx.fillText(`🪙 ${Math.ceil(box.life)}s`, 0, -23);

    ctx.restore();
  });

  // --- 2. Draw Golden Shining Phoenix ---
  if (!state.phoenix) return;
  const ph = state.phoenix;
  const dir = ph.vx >= 0 ? 1 : -1;
  const flap = Math.sin(ph.phase * 2.2);
  const ps = getMobilePhoenixScale();
  const hoverY = ph.y + Math.sin(ph.phase) * 4.5 * ps;

  ctx.save();
  ctx.translate(ph.x, hoverY);
  ctx.scale(ps, ps);

  // Soft golden solar aura
  const auraR = 28 + Math.sin(t * 5) * 3;
  const aura = ctx.createRadialGradient(0, 0, 3, 0, 0, auraR);
  aura.addColorStop(0, ph.hitFlash > 0 ? 'rgba(254,249,195,0.55)' : 'rgba(254, 249, 195, 0.34)');
  aura.addColorStop(0.45, 'rgba(251, 191, 36, 0.18)');
  aura.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, auraR, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.scale(dir, 1);

  // Flowing golden tail plumes
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  [-1, 0, 1].forEach(i => {
    const wave = Math.sin(t * 9 + i * 1.4) * 4;
    ctx.beginPath();
    ctx.moveTo(-12, 1 + i * 2);
    ctx.quadraticCurveTo(-24, i * 5 + wave, -36, i * 7 - wave * 0.6);
    ctx.stroke();
  });

  // Back wing
  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.moveTo(-2, -2);
  ctx.quadraticCurveTo(-16, -24 + flap * 14, -30, -16 + flap * 18);
  ctx.quadraticCurveTo(-14, -4 + flap * 7, 2, 1);
  ctx.closePath();
  ctx.fill();

  // Radiant golden body
  const bodyG = ctx.createLinearGradient(0, -8, 0, 8);
  bodyG.addColorStop(0, ph.hitFlash > 0 ? '#ffffff' : '#fef9c3');
  bodyG.addColorStop(0.5, '#fbbf24');
  bodyG.addColorStop(1, '#ea580c');
  ctx.fillStyle = bodyG;
  ctx.beginPath();
  ctx.ellipse(0, 0, 15, 6.2, -0.06, 0, Math.PI * 2);
  ctx.fill();

  // Head, crest & beak
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(14, -2, 5, 0, Math.PI * 2);
  ctx.fill();

  // Golden crown crest
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(12, -6); ctx.lineTo(7, -13);
  ctx.moveTo(14, -6); ctx.lineTo(11, -14);
  ctx.stroke();

  // Beak & eye
  ctx.fillStyle = '#ea580c';
  ctx.beginPath();
  ctx.moveTo(18.5, -3); ctx.lineTo(24, -1); ctx.lineTo(18.5, 1.2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(15.5, -2.5, 1.3, 0, Math.PI * 2);
  ctx.fill();

  // Front wing
  const wingG = ctx.createLinearGradient(0, -18, -24, 4);
  wingG.addColorStop(0, '#fef08a');
  wingG.addColorStop(0.55, '#fbbf24');
  wingG.addColorStop(1, '#ea580c');
  ctx.fillStyle = wingG;
  ctx.beginPath();
  ctx.moveTo(2, 0);
  ctx.quadraticCurveTo(-12, -18 - flap * 16, -28, -10 - flap * 20);
  ctx.quadraticCurveTo(-12, 3 - flap * 8, 5, 3);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  // 3 HP pips above Phoenix
  for (let i = 0; i < ph.maxHp; i++) {
    const px = (i - 1) * 9;
    ctx.fillStyle = i < ph.hp ? '#fde047' : 'rgba(15, 23, 42, 0.7)';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(px, -22, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

// ---- Self-contained Click Handler for Gold Box (+12🪙) & Direct Phoenix Shot ----
(function installPhoenixClickInput() {
  window.addEventListener('pointerdown', e => {
    if (typeof canvas === 'undefined' || e.target !== canvas) return;
    if (e.button > 0 || !state || !state.running || state.paused || state.view !== 'burrow') return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // 1. Check Gold Box click (open for +12 gold; not movable)
    const boxIdx = (state.goldBoxes || []).findIndex(b => Math.abs(x - b.x) < 22 && y > b.y - 32 && y < b.y + 10);
    if (boxIdx !== -1) {
      e.preventDefault();
      e.stopImmediatePropagation();
      const box = state.goldBoxes.splice(boxIdx, 1)[0];
      state.gold = (state.gold || 0) + GOLD_BOX_REWARD;
      sfx.playMilestone();
      spawnParticles(box.x, box.y - 10, ['#fde047', '#f59e0b', '#ffffff'], 20, 1.0);
      addPopup(`🪙 +${GOLD_BOX_REWARD} Gold!`, box.x, box.y - 24, '#fde047');
      updateHUD();
      return;
    }

    // 2. Clicking directly on the Phoenix fires 1 sentinel arrow at her
    if (state.phoenix && Math.hypot(x - state.phoenix.x, y - state.phoenix.y) < 34) {
      e.preventDefault();
      e.stopImmediatePropagation();
      const src = sentinelScreenPos();
      fireArrowAtPhoenix(src.x, src.y, '#fde047');
      sfx.playAlarm('hawk', false);
    }
  }, true);
})();