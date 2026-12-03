function isRowSubmerged(r) {
  if (!state || state.floodLevel <= 2) return false;
  return (r + 0.6) >= (ROWS - (state.floodLevel / 100) * ROWS);
}

function hasAdjacentRoomOfType(r, c, roomType) {
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  return dirs.some(([dr, dc]) => {
    const nr = r + dr, nc = c + dc;
    return nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && state.rooms[nr][nc] === roomType;
  });
}

function getRoomEfficiency(r, c) {
  const room = state.rooms[r][c];
  if (!room) return 1;
  if (room === 'toilet' && (hasAdjacentRoomOfType(r, c, 'nursery') || hasAdjacentRoomOfType(r, c, 'hospital'))) return 0.5;
  return 1;
}

function getRoomCounts(includeFlooded = false) {
  let nursery = 0, toilet = 0, listen = 0, hospital = 0;
  let nurseryEff = 0, toiletEff = 0, listenEff = 0, hospitalEff = 0;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const room = state.rooms[r][c];
      if (!room) continue;
      if (!includeFlooded && isRowSubmerged(r)) continue;
      const eff = getRoomEfficiency(r, c);
      if (room === 'nursery') { nursery++; nurseryEff += eff; }
      if (room === 'toilet') { toilet++; toiletEff += eff; }
      if (room === 'listen') { listen++; listenEff += eff; }
      if (room === 'hospital') { hospital++; hospitalEff += eff; }
    }
  }
  return { nursery, toilet, listen, hospital, nurseryEff, toiletEff, listenEff, hospitalEff };
}

function getSumpCount() {
  let sumps = 0;
  for (let r = 6; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (state.grid[r][c] === 1 && !state.rooms[r][c]) sumps++;
    }
  }
  return sumps;
}

function getDryTunnelTiles() {
  const tiles = [];
  for (let r = 1; r < ROWS; r++) {
    if (isRowSubmerged(r)) continue;
    for (let c = 0; c < COLS; c++) {
      if (state.grid[r][c] === 1 && !state.rooms[r][c]) {
        tiles.push({ r, c, x: c + 0.5, y: r + 0.5, load: 0 });
      }
    }
  }
  return tiles;
}

function getTunnelShelterCapacity() {
  return getDryTunnelTiles().length * TILE_PUP_CAP;
}

function hasAdjacentTunnel(r, c) {
  return [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dr, dc]) => {
    const nr = r + dr, nc = c + dc;
    return nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && state.grid[nr][nc] === 1;
  });
}

function findTunnelPathToNursery(startCol, targetR, targetC) {
  if (!state || state.grid[0][startCol] !== 1) return null;
  const queue = [{ r: 0, c: startCol, path: [{ r: 0, c: startCol }] }];
  const visited = new Set([`0,${startCol}`]);
  const dirs = [[1, 0], [0, -1], [0, 1], [-1, 0]];
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.r === targetR && cur.c === targetC) return cur.path;
    for (const [dr, dc] of dirs) {
      const nr = cur.r + dr, nc = cur.c + dc;
      const key = `${nr},${nc}`;
      if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS || visited.has(key)) continue;
      if (state.grid[nr][nc] !== 1) continue;
      const room = state.rooms[nr][nc];
      if (room && !(nr === targetR && nc === targetC)) continue;
      visited.add(key);
      queue.push({ r: nr, c: nc, path: [...cur.path, { r: nr, c: nc }] });
    }
  }
  return null;
}

function getNurseryTargets() {
  const list = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (state.rooms[r][c] === 'nursery') list.push({ r, c });
    }
  }
  return list;
}

function isWitchSuppressingStructure(worldX) {
  const wc = state && state.witchCycle;
  if (!wc || !wc.active || !wc.witch || wc.witch.hp <= 0) return false;
  const witchCol = Math.floor((wc.witch.x - layout.gridLeft) / layout.tileW);
  const structCol = Math.floor((worldX - layout.gridLeft) / layout.tileW);
  return Math.abs(structCol - witchCol) <= WITCH_RANGE_COLS;
}

function fireStructureArrowAtWitch(fromX, fromY, color = '#fde047') {
  const wc = state && state.witchCycle;
  if (!wc || !wc.active || !wc.witch || wc.witch.hp <= 0) return;
  state.arrows = state.arrows || [];
  state.arrows.push({
    x: fromX, y: fromY, sx: fromX, sy: fromY, angle: 0,
    pid: 'witch', species: 'witch-hunter', color,
    tx: wc.witch.x, ty: wc.witch.y,
    delay: 0, t: 0, dur: 0.45,
    arc: -28, trail: [], hit: false, hitWitch: true
  });
}

function damageWitch(amount = 1) {
  const wc = state && state.witchCycle;
  if (!wc || !wc.active || !wc.witch || wc.witch.hp <= 0) return;
  wc.witch.hp = Math.max(0, wc.witch.hp - amount);
  wc.witch.hitFlash = 0.24;
  spawnParticles(wc.witch.x, wc.witch.y, ['#fde047', '#c084fc', '#e879f9', '#ffffff'], 12, 0.85);
  if (wc.witch.hp <= 0) {
    wc.active = false;
    wc.timeLeft = 0;
    wc.ghosts = [];
    wc.cycleDeaths = 0;
    wc.pendingTimer = 0;
    wc.warned10s = false;
    state.diamonds = (state.diamonds || 0) + 25;
    state.stats.witchKills = (state.stats.witchKills || 0) + 1;
    spawnParticles(wc.witch.x, wc.witch.y, ['#67e8f9', '#fde047', '#f0abfc', '#ffffff'], 32, 1.25);
    addPopup('💎 Witch Banished! +25 Diamonds · Deaths reset to 0', wc.witch.x, wc.witch.y - 18, '#67e8f9');
    toast('💎 The Witch is defeated! +25 Diamonds earned and death counter reset to 0.', 7500);
    updateHUD();
  }
}

function updateWitchCycle(dt) {
  if (!state.witchCycle) {
    state.witchCycle = { cycleDeaths: 0, pendingTimer: 0, warned10s: false, active: false, timeLeft: 0, witch: null, ghosts: [], ghostSummoned: false, skyFade: 0 };
  }
  const wc = state.witchCycle;

  // Smoothly blend dark witch sky aura in and out
  const targetFade = wc.active ? 1 : 0;
  wc.skyFade = (wc.skyFade || 0) + (targetFade - (wc.skyFade || 0)) * Math.min(1, dt * 3.2);

  if (wc.pendingTimer > 0 && !wc.active) {
    wc.pendingTimer = Math.max(0, wc.pendingTimer - dt);
    if (!wc.warned10s && wc.pendingTimer <= WITCH_WARN_BEFORE) {
      wc.warned10s = true;
      toast('⚠️ SHELTER ALL PUPS UNDERGROUND! Dark Witch Sky & Witch arrive in 10s—pups outside will be killed!', 8000);
      addPopup('⚠️ SHELTER ALL PUPS UNDERGROUND!', layout.width * 0.5, 48, '#f87171');
    }
    if (wc.pendingTimer <= 0) {
      wc.active = true;
      wc.timeLeft = WITCH_SKY_DURATION;
      wc.ghostSummoned = false;
      wc.ghosts = [];
      wc.witch = {
        x: layout.gridLeft + layout.tileW * 0.6,
        y: Math.max(38, layout.surfaceHeight - 56),
        hp: WITCH_MAX_HP,
        maxHp: WITCH_MAX_HP,
        attackCd: 1.5,
        phase: 0,
        hitFlash: 0,
        castAnim: 0
      };
      toast('🧙‍♀️ Dark Witch Sky (30s)! A Witch glides in on her broom and summons up to 4 Ghost Pups toward Nurseries!', 8000);
      addPopup('🧙‍♀️ DARK WITCH SKY!', layout.width * 0.5, 42, '#e879f9');
    }
    return;
  }

  if (!wc.active) return;

  wc.timeLeft = Math.max(0, wc.timeLeft - dt);
  if (wc.timeLeft <= 0 || !wc.witch || wc.witch.hp <= 0) {
    if (wc.active && (!wc.witch || wc.witch.hp > 0)) {
      wc.cycleDeaths = 0;
      wc.pendingTimer = 0;
      wc.warned10s = false;
      toast('🌅 Dark Witch Sky ended (30s). Normal sky returns and death count resets to 0.', 6500);
      addPopup('🌅 Normal sky · Deaths reset to 0', layout.width * 0.5, 44, '#fde68a');
    }
    wc.active = false;
    wc.witch = null;
    wc.ghosts = [];
    return;
  }

  const w = wc.witch;
  w.phase += dt * 4.5;
  w.hitFlash = Math.max(0, (w.hitFlash || 0) - dt);
  w.castAnim = Math.max(0, (w.castAnim || 0) - dt);

  const prevX = w.x;
  const spanW = Math.max(120, layout.gridWidth - layout.tileW * 1.5);
  w.x = layout.gridLeft + layout.tileW * 0.75 + ((Math.sin(state.time * 0.45) + 1) * 0.5) * spanW;
  w.y = Math.max(36, layout.surfaceHeight - 56 + Math.sin(w.phase * 0.75) * 7);
  w.dir = (w.x - prevX) >= -0.05 ? 1 : -1;

  // Trail violet-emerald dust from broom tip
  if (!state.paused && Math.random() < 0.55) {
    state.particles.push({
      x: w.x - w.dir * 24,
      y: w.y + 9 + (Math.random() - 0.5) * 4,
      vx: -w.dir * (14 + Math.random() * 16),
      vy: 12 + Math.random() * 18,
      size: 1.8 + Math.random() * 1.8,
      color: Math.random() < 0.6 ? '#c084fc' : '#67e8f9',
      life: 0.42,
      maxLife: 0.42
    });
  }

  if (!wc.ghostSummoned) {
    wc.ghostSummoned = true;
    w.castAnim = 1.1;
    const nurseries = getNurseryTargets();
    const openEntrances = state.entrances.filter(e => !e.plugged);
    if (nurseries.length > 0 && openEntrances.length > 0) {
      const count = Math.min(MAX_GHOST_PUPS, nurseries.length);
      for (let i = 0; i < count; i++) {
        const target = nurseries[i % nurseries.length];
        const closestEnt = [...openEntrances].sort((a, b) => Math.abs(a.col - target.c) - Math.abs(b.col - target.c))[0];
        const path = findTunnelPathToNursery(closestEnt.col, target.r, target.c);
        if (path && path.length > 0) {
          const randCol = Math.max(1, Math.min(COLS - 2, Math.floor(Math.random() * COLS)));
          const gx = layout.gridLeft + (randCol + 0.5) * layout.tileW;
          const gy = Math.max(24, layout.surfaceHeight - 28 - Math.random() * 20);
          spawnParticles(gx, gy, ['#67e8f9', '#e0f2fe', '#c084fc'], 12, 0.75);
          wc.ghosts.push({
            id: Math.random(),
            x: gx,
            y: gy,
            path,
            stepIdx: 0,
            targetNursery: target,
            speed: 2.3 + Math.random() * 0.7,
            bobPhase: Math.random() * Math.PI * 2
          });
        }
      }
      if (wc.ghosts.length > 0) {
        addPopup(`👻 Witch summoned ${wc.ghosts.length} Ghost Pups!`, w.x, w.y - 22, '#a5f3fc');
      }
    }
  }

  w.attackCd = Math.max(0, (w.attackCd || 0) - dt);
  if (w.attackCd <= 0) {
    const witchCol = Math.floor((w.x - layout.gridLeft) / layout.tileW);
    const exposedPups = state.dogs.filter(d => {
      if (d.role !== 'forager' || d.state === 'hiding' || d.y > 0.2) return false;
      const dCol = Math.floor((layout.gridLeft + d.x * layout.tileW - layout.gridLeft) / layout.tileW);
      return Math.abs(dCol - witchCol) <= WITCH_RANGE_COLS;
    });
    if (exposedPups.length > 0) {
      w.attackCd = 1.6;
      w.castAnim = 0.65;
      const victim = exposedPups[0];
      const vx = layout.gridLeft + victim.x * layout.tileW;
      const vy = layout.surfaceHeight - 10;

      // Hex lightning bolt from Witch to exposed pup
      ctx.save();
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(w.x, w.y + 4);
      ctx.lineTo((w.x + vx) * 0.5 + 8, (w.y + vy) * 0.5 - 6);
      ctx.lineTo(vx, vy - 8);
      ctx.stroke();
      ctx.restore();

      spawnParticles(vx, vy, ['#c084fc', '#ef4444', '#ffffff'], 14, 0.9);
      addPopup('⚡ Witch hexed an exposed pup!', vx, vy - 18, '#f87171');
      state.dogs = state.dogs.filter(d => d.id !== victim.id);
      recordPupDeath();
    }
  }

  // Trees & Stone Lookout Spire outside Witch's 3-left/3-right tile range attack her (alarm sentinel never attacks Witch)
  (state.trees || []).forEach(t => {
    const tx = layout.gridLeft + t.x * layout.tileW;
    if (isWitchSuppressingStructure(tx)) return;
    t.witchCd = Math.max(0, (t.witchCd || 0) - dt);
    if (t.witchCd <= 0 && (t.magicPower === undefined || t.magicPower > 0)) {
      t.witchCd = 2.4;
      fireStructureArrowAtWitch(tx, layout.surfaceHeight - 54, '#c4b5fd');
    }
  });

  (state.spires || []).forEach(s => {
    const sx = layout.gridLeft + s.x * layout.tileW;
    if (isWitchSuppressingStructure(sx)) return;
    s.witchCd = Math.max(0, (s.witchCd || 0) - dt);
    if (s.witchCd <= 0 && (s.energy === undefined || s.energy > 0)) {
      s.witchCd = 2.2;
      fireStructureArrowAtWitch(sx, layout.surfaceHeight - 74, '#fbbf24');
    }
  });

  const survivingGhosts = [];
  wc.ghosts.forEach(g => {
    g.bobPhase = (g.bobPhase || 0) + dt * 5.2;
    const node = g.path[g.stepIdx];
    if (!node) return;
    const goalX = layout.gridLeft + (node.c + 0.5) * layout.tileW;
    const goalY = node.r === 0 && g.stepIdx === 0 && Math.abs(g.x - goalX) > layout.tileW * 0.6
      ? Math.max(24, layout.surfaceHeight - 24)
      : (node.r === 0 ? layout.surfaceHeight + 4 : layout.gridTop + (node.r + 0.5) * layout.tileH);

    const dx = goalX - g.x;
    const dy = goalY - g.y;
    const dist = Math.hypot(dx, dy);
    const moveStep = g.speed * layout.tileW * dt;

    if (dist <= Math.max(4, moveStep)) {
      g.x = goalX;
      g.y = goalY;

      if (state.talismans && state.talismans[node.r] && state.talismans[node.r][node.c]) {
        state.talismans[node.r][node.c] = false;
        spawnParticles(g.x, g.y, ['#fde047', '#67e8f9', '#f59e0b', '#ffffff'], 22, 1.05);
        addPopup('📕 Talisman sealed Ghost! Both vanish', g.x, g.y - 12, '#fde047');
        return;
      }

      if (node.r === g.targetNursery.r && node.c === g.targetNursery.c) {
        if (state.rooms[node.r][node.c] === 'nursery') {
          state.rooms[node.r][node.c] = null;
          spawnParticles(g.x, g.y, ['#a855f7', '#78350f', '#fca5a5'], 18, 0.95);
          addPopup('👻 Ghost Pup collapsed a Nursery!', g.x, g.y - 12, '#f87171');
          toast('👻 A Ghost Pup reached and destroyed a Nursery! Place a 📕 Talisman (U) in a tunnel before Nurseries to stop them.', 6500);
        }
        return;
      }

      g.stepIdx = Math.min(g.path.length - 1, g.stepIdx + 1);
    } else {
      g.x += (dx / dist) * moveStep;
      g.y += (dy / dist) * moveStep;
    }

    survivingGhosts.push(g);
  });
  wc.ghosts = survivingGhosts;
}

function drawWitchAndGhosts() {
  const wc = state && state.witchCycle;
  if (!wc || !wc.active) return;

  if (wc.witch && wc.witch.hp > 0) {
    const w = wc.witch;
    const dir = w.dir || 1;
    const rangePx = layout.tileW * (WITCH_RANGE_COLS + 0.5);
    const pulse = 0.88 + 0.12 * Math.sin(state.time * 5);

    ctx.save();
    // 1. Hex-Curse Zone Column Curtain (3 tiles left & 3 tiles right)
    const zoneGrad = ctx.createLinearGradient(0, 0, 0, layout.surfaceHeight);
    zoneGrad.addColorStop(0, 'rgba(147, 51, 234, 0.24)');
    zoneGrad.addColorStop(0.75, 'rgba(217, 70, 239, 0.12)');
    zoneGrad.addColorStop(1, 'rgba(239, 68, 68, 0.22)');
    ctx.fillStyle = zoneGrad;
    ctx.fillRect(w.x - rangePx, 0, rangePx * 2, layout.surfaceHeight);

    ctx.strokeStyle = 'rgba(232, 121, 249, 0.45)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(w.x - rangePx, 8);
    ctx.lineTo(w.x - rangePx, layout.surfaceHeight);
    ctx.moveTo(w.x + rangePx, 8);
    ctx.lineTo(w.x + rangePx, layout.surfaceHeight);
    ctx.stroke();
    ctx.setLineDash([]);

    // 2. Witch Aura & Broom Flight
    ctx.translate(w.x, w.y);

    const aura = ctx.createRadialGradient(0, -4, 3, 0, -4, 32 * pulse);
    aura.addColorStop(0, w.hitFlash > 0 ? 'rgba(255, 255, 255, 0.75)' : 'rgba(192, 132, 252, 0.42)');
    aura.addColorStop(0.6, 'rgba(107, 33, 168, 0.16)');
    aura.addColorStop(1, 'rgba(59, 7, 100, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -4, 32 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(dir, 1);

    // Carved wooden broom handle with gold binding
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-22, 10);
    ctx.lineTo(19, 6);
    ctx.stroke();

    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-19, 8.2, 2.2, 3.4);

    // Golden-amber broom bristles fanning behind
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(-21, 10);
    ctx.lineTo(-31, 5.5);
    ctx.lineTo(-28, 10.5);
    ctx.lineTo(-32, 14.5);
    ctx.lineTo(-21, 11.5);
    ctx.closePath();
    ctx.fill();

    // Flowing midnight-violet witch cloak
    const cloakGrad = ctx.createLinearGradient(0, -6, -6, 10);
    cloakGrad.addColorStop(0, w.hitFlash > 0 ? '#ffffff' : '#6b21a8');
    cloakGrad.addColorStop(1, '#2e1065');
    ctx.fillStyle = cloakGrad;
    ctx.beginPath();
    ctx.moveTo(-5, -5);
    ctx.quadraticCurveTo(-11, 4, -8, 10);
    ctx.lineTo(6, 9);
    ctx.quadraticCurveTo(7, 1, 4, -5);
    ctx.closePath();
    ctx.fill();

    // Casting staff / wand raised when summoning ghosts or hexing
    const wandLift = (w.castAnim || 0) > 0 ? -6 : 0;
    ctx.strokeStyle = '#f5d0fe';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(4, -2);
    ctx.lineTo(13, -11 + wandLift);
    ctx.stroke();
    ctx.fillStyle = '#67e8f9';
    ctx.beginPath();
    ctx.arc(14, -12 + wandLift, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Pale lavender-ivory face & glowing eyes
    ctx.fillStyle = w.hitFlash > 0 ? '#ffffff' : '#f3e8ff';
    ctx.beginPath();
    ctx.arc(2, -9.5, 4.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(4.2, -9.8, 1.35, 0, Math.PI * 2);
    ctx.fill();

    // Tall pointed witch hat with buckled band
    ctx.fillStyle = '#2e1065';
    ctx.beginPath();
    ctx.ellipse(1, -13, 10.5, 2.4, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-6, -13);
    ctx.quadraticCurveTo(-2, -23, 1, -29);
    ctx.quadraticCurveTo(5, -21, 7.5, -13);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#c084fc';
    ctx.fillRect(-5.2, -15.2, 12.2, 2.2);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.1;
    ctx.strokeRect(1.5, -15.5, 3, 2.8);

    ctx.scale(dir, 1);

    // 3. Crisp Health Bar & Timer Pill Above Witch
    const bw = 42;
    ctx.fillStyle = 'rgba(15, 7, 28, 0.85)';
    ctx.beginPath();
    ctx.roundRect(-bw / 2 - 2, -37, bw + 4, 7, 3.5);
    ctx.fill();

    const hpGrad = ctx.createLinearGradient(-bw / 2, 0, bw / 2, 0);
    hpGrad.addColorStop(0, '#c084fc');
    hpGrad.addColorStop(1, '#f472b6');
    ctx.fillStyle = hpGrad;
    ctx.beginPath();
    ctx.roundRect(-bw / 2, -35.8, bw * Math.max(0, w.hp / w.maxHp), 4.6, 2.3);
    ctx.fill();

    ctx.fillStyle = '#f5d0fe';
    ctx.font = '900 9px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`🧙‍♀️ ${w.hp}/${w.maxHp} · ${Math.ceil(wc.timeLeft)}s`, 0, -42);
    ctx.restore();
  }

  // 4. Spectral Ghost Pups (translucent cyan-violet wisp pups with floating ears)
  (wc.ghosts || []).forEach(g => {
    const bob = Math.sin(g.bobPhase || state.time * 5) * 3;
    const wave = Math.sin((g.bobPhase || state.time * 6) * 1.4) * 1.6;
    ctx.save();
    ctx.globalAlpha = 0.84;
    ctx.translate(g.x, g.y + bob);

    const wispGlow = ctx.createRadialGradient(0, -3, 1, 0, -3, 15);
    wispGlow.addColorStop(0, 'rgba(165, 243, 252, 0.55)');
    wispGlow.addColorStop(0.55, 'rgba(168, 85, 247, 0.24)');
    wispGlow.addColorStop(1, 'rgba(103, 232, 249, 0)');
    ctx.fillStyle = wispGlow;
    ctx.beginPath();
    ctx.arc(0, -3, 15, 0, Math.PI * 2);
    ctx.fill();

    // Spectral prairie-dog silhouette & tattered ectoplasm tail
    const bodyGrad = ctx.createLinearGradient(0, -12, 0, 6);
    bodyGrad.addColorStop(0, '#e0f2fe');
    bodyGrad.addColorStop(0.65, '#bae6fd');
    bodyGrad.addColorStop(1, 'rgba(192, 132, 252, 0.2)');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(0, -5, 7.5, Math.PI, 0);
    ctx.lineTo(7.5, 2);
    ctx.quadraticCurveTo(5 + wave, 6, 3.5, 2.5);
    ctx.quadraticCurveTo(1.5 - wave, 7, 0, 3);
    ctx.quadraticCurveTo(-2 + wave, 7, -3.5, 2.5);
    ctx.quadraticCurveTo(-5.5 - wave, 6, -7.5, 2);
    ctx.closePath();
    ctx.fill();

    // Ghost ears
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.ellipse(-4.5, -11.5, 1.8, 2.6, -0.25, 0, Math.PI * 2);
    ctx.ellipse(2.5, -11.5, 1.8, 2.6, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Hollow dark eyes with glowing pinpoints
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-2, -6, 1.8, 0, Math.PI * 2);
    ctx.arc(3.2, -6, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#67e8f9';
    ctx.beginPath();
    ctx.arc(-1.7, -6.3, 0.65, 0, Math.PI * 2);
    ctx.arc(3.5, -6.3, 0.65, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  });
}

function drawTalismans() {
  if (!state || state.view !== 'burrow' || !state.talismans) return;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (!state.talismans[r][c]) continue;
      const tx = layout.gridLeft + (c + 0.5) * layout.tileW;
      const ty = layout.gridTop + (r + 0.5) * layout.tileH;
      const pulse = 0.85 + 0.15 * Math.sin(state.time * 4 + r * 3 + c);
      const bw = Math.max(12, Math.min(20, layout.tileW * 0.44));
      const bh = Math.max(14, Math.min(22, layout.tileH * 0.52));

      ctx.save();
      ctx.translate(tx, ty);

      // Golden ward aura inside the tunnel tile
      const wardGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, Math.min(layout.tileW, layout.tileH) * 0.48 * pulse);
      wardGlow.addColorStop(0, 'rgba(253, 224, 71, 0.42)');
      wardGlow.addColorStop(0.65, 'rgba(245, 158, 11, 0.16)');
      wardGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = wardGlow;
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(layout.tileW, layout.tileH) * 0.48 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Leather-bound Talisman Tome with gold clasp & crimson seal
      ctx.fillStyle = '#7f1d1d';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-bw * 0.5, -bh * 0.5, bw, bh, 2.5);
      ctx.fill();
      ctx.stroke();

      // Cream pages edge on right
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(bw * 0.5 - 2.4, -bh * 0.5 + 1.5, 1.5, bh - 3);

      // Glowing gold sigil star on cover
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(-0.8, 0, 2.4 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }
}