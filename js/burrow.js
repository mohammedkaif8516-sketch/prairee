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
  spawnParticles(wc.witch.x, wc.witch.y, ['#fde047', '#c084fc', '#ffffff'], 10, 0.8);
  if (wc.witch.hp <= 0) {
    wc.active = false;
    wc.timeLeft = 0;
    wc.ghosts = [];
    wc.cycleDeaths = 0;
    wc.pendingTimer = 0;
    wc.warned10s = false;
    state.diamonds = (state.diamonds || 0) + 25;
    state.stats.witchKills = (state.stats.witchKills || 0) + 1;
    spawnParticles(wc.witch.x, wc.witch.y, ['#67e8f9', '#fde047', '#f0abfc', '#ffffff'], 28, 1.2);
    addPopup('💎 Witch Defeated! +25 Diamonds! Deaths reset to 0', wc.witch.x, wc.witch.y - 16, '#67e8f9');
    toast('💎 The Witch is defeated! +25 Diamonds earned and death counter reset to 0.', 7500);
    updateHUD();
  }
}

function updateWitchCycle(dt) {
  if (!state.witchCycle) {
    state.witchCycle = { cycleDeaths: 0, pendingTimer: 0, warned10s: false, active: false, timeLeft: 0, witch: null, ghosts: [], ghostSummoned: false };
  }
  const wc = state.witchCycle;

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
        y: Math.max(36, layout.surfaceHeight - 54),
        hp: WITCH_MAX_HP,
        maxHp: WITCH_MAX_HP,
        attackCd: 1.5,
        phase: 0
      };
      toast('🧙‍♀️ Dark Witch Sky (30s)! A Witch enters on her broom and summons up to 4 Ghost Pups toward Nurseries!', 8000);
      addPopup('🧙‍♀️ DARK WITCH SKY!', layout.width * 0.5, 42, '#c084fc');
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
  const spanW = Math.max(120, layout.gridWidth - layout.tileW * 1.5);
  w.x = layout.gridLeft + layout.tileW * 0.75 + ((Math.sin(state.time * 0.45) + 1) * 0.5) * spanW;
  w.y = Math.max(34, layout.surfaceHeight - 54 + Math.sin(w.phase * 0.8) * 7);

  if (!wc.ghostSummoned) {
    wc.ghostSummoned = true;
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
          wc.ghosts.push({
            id: Math.random(),
            x: layout.gridLeft + (randCol + 0.5) * layout.tileW,
            y: Math.max(24, layout.surfaceHeight - 26 - Math.random() * 24),
            path,
            stepIdx: 0,
            targetNursery: target,
            speed: 2.3 + Math.random() * 0.7
          });
        }
      }
      if (wc.ghosts.length > 0) {
        addPopup(`👻 Witch summoned ${wc.ghosts.length} Ghost Pups!`, w.x, w.y - 20, '#a5f3fc');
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
      const victim = exposedPups[0];
      const vx = layout.gridLeft + victim.x * layout.tileW;
      const vy = layout.surfaceHeight - 10;
      spawnParticles(vx, vy, ['#c084fc', '#ef4444', '#ffffff'], 14, 0.9);
      addPopup('⚡ Witch cursed an exposed pup!', vx, vy - 18, '#f87171');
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
        spawnParticles(g.x, g.y, ['#fde047', '#67e8f9', '#c084fc', '#ffffff'], 20, 1.0);
        addPopup('📕 Talisman engulfed Ghost! Both destroyed!', g.x, g.y - 12, '#fde047');
        return;
      }

      if (node.r === g.targetNursery.r && node.c === g.targetNursery.c) {
        if (state.rooms[node.r][node.c] === 'nursery') {
          state.rooms[node.r][node.c] = null;
          spawnParticles(g.x, g.y, ['#a855f7', '#78350f', '#fca5a5'], 18, 0.95);
          addPopup('👻 Ghost Pup destroyed a Nursery!', g.x, g.y - 12, '#f87171');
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
    const rangePx = layout.tileW * (WITCH_RANGE_COLS + 0.5);
    ctx.save();
    ctx.fillStyle = 'rgba(168, 85, 247, 0.14)';
    ctx.fillRect(w.x - rangePx, 0, rangePx * 2, layout.surfaceHeight);

    ctx.translate(w.x, w.y);
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-22, 10);
    ctx.lineTo(18, 6);
    ctx.stroke();
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.moveTo(-22, 10);
    ctx.lineTo(-29, 7);
    ctx.lineTo(-27, 13);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#581c87';
    ctx.beginPath();
    ctx.ellipse(0, 1, 8, 10, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f3e8ff';
    ctx.beginPath();
    ctx.arc(2, -9, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#3b0764';
    ctx.beginPath();
    ctx.moveTo(-8, -12);
    ctx.lineTo(10, -12);
    ctx.lineTo(2, -26);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(-5, -14, 14, 2);

    const bw = 38;
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(-bw / 2 - 1, -35, bw + 2, 6);
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(-bw / 2, -34, bw * (w.hp / w.maxHp), 4);

    ctx.fillStyle = '#f5d0fe';
    ctx.font = '800 9px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`🧙‍♀️ WITCH ${w.hp}/${w.maxHp} · ${Math.ceil(wc.timeLeft)}s`, 0, -40);
    ctx.restore();
  }

  (wc.ghosts || []).forEach(g => {
    ctx.save();
    ctx.globalAlpha = 0.78 + 0.15 * Math.sin(state.time * 9 + g.id);
    ctx.translate(g.x, g.y);
    ctx.fillStyle = 'rgba(103, 232, 249, 0.25)';
    ctx.beginPath();
    ctx.arc(0, -5, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(0, -6, 7.5, Math.PI, 0);
    ctx.lineTo(7.5, 3);
    ctx.lineTo(3, 0);
    ctx.lineTo(0, 4);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-7.5, 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-2.5, -7, 1.4, 0, Math.PI * 2);
    ctx.arc(2.5, -7, 1.4, 0, Math.PI * 2);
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
      ctx.save();
      ctx.fillStyle = 'rgba(253, 224, 71, 0.22)';
      ctx.beginPath();
      ctx.arc(tx, ty, Math.min(layout.tileW, layout.tileH) * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = `${Math.max(12, Math.floor(layout.tileH * 0.45))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('📕', tx, ty);
      ctx.restore();
    }
  }
}