    // ============================================================================
    // 4. BURROW PHYSICS, ROOMS, TILE CAPACITY & PURPOSE RULES
    // ============================================================================
    function isRowSubmerged(r) {
      if (!state || state.floodLevel <= 2) return false;
      const waterRowStart = ROWS - (state.floodLevel / 100) * ROWS;
      return (r + 0.6) >= waterRowStart;
    }

    function hasAdjacentRoomOfType(r, c, roomType) {
      const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      return dirs.some(([dr, dc]) => {
        const nr = r + dr;
        const nc = c + dc;
        return nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && state.rooms[nr][nc] === roomType;
      });
    }

    // Toilet odor penalty if placed directly adjacent to a Nursery or Hospital
    function getRoomEfficiency(r, c) {
      const room = state.rooms[r][c];
      if (!room) return 1;
      if (room === 'toilet' && (hasAdjacentRoomOfType(r, c, 'nursery') || hasAdjacentRoomOfType(r, c, 'hospital'))) {
        return 0.5;
      }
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
          if (state.grid[r][c] === 1 && !state.rooms[r][c]) {
            sumps++;
          }
        }
      }
      return sumps;
    }

    // Empty dry underground tunnel tiles (rows 1..7, excluding flooded tiles) can each hold up to 10 pups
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

    function getActiveListenersNearPredator(pred) {
      if (!pred) return [];
      const predCol = Math.floor((pred.x - layout.gridLeft) / layout.tileW);
      const listeners = [];
      for (let r = 0; r < ROWS; r++) {
        if (isRowSubmerged(r)) continue;
        for (let c = 0; c < COLS; c++) {
          if (state.rooms[r][c] === 'listen' && Math.abs(c - predCol) <= LISTENER_RANGE_COLS) {
            listeners.push({ r, c, col: c, dir: predCol < c ? 'WEST' : 'EAST' });
          }
        }
      }
      return listeners;
    }

    function getSpireRadarRangeCols(spire) {
      if (!spire) return 99;
      const baseCol = Math.max(0, Math.min(COLS - 1, Math.floor(spire.x)));
      const leftGrass = baseCol > 0 ? state.grass[baseCol - 1].height : 0;
      const rightGrass = baseCol < COLS - 1 ? state.grass[baseCol + 1].height : 0;
      const overgrown = leftGrass > 0.8 || rightGrass > 0.8;
      return overgrown ? 7 : 12; // tall grass near the spire trims its radar reach
    }

    const BASE_CAPACITY = 8;
    const NURSERY_CAPACITY = 9;
    const MAX_COTERIE = 80;
    function getMaxCoterieCapacity() {
      const { nursery } = getRoomCounts(true);
      return Math.min(MAX_COTERIE, BASE_CAPACITY + nursery * NURSERY_CAPACITY);
    }

    function syncEntrances() {
      const newEntrances = [];
      for (let c = 0; c < COLS; c++) {
        if (state.grid[0][c] === 1) {
          const existing = state.entrances.find(e => e.col === c);
          newEntrances.push({
            col: c,
            level: existing ? existing.level : 0,
            plugged: existing ? !!existing.plugged : false
          });
        }
      }
      state.entrances = newEntrances;
      recalculateAirflow();
    }

    function recalculateAirflow() {
      const openEntrances = state.entrances.filter(e => !e.plugged);
      let hasBernoulli = false;
      for (let i = 0; i < openEntrances.length; i++) {
        for (let j = i + 1; j < openEntrances.length; j++) {
          if (Math.abs(openEntrances[i].level - openEntrances[j].level) >= 2) {
            hasBernoulli = true;
            break;
          }
        }
      }
      state.bernoulliActive = hasBernoulli;
    }

    function hasAdjacentTunnel(r, c) {
      const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      return dirs.some(([dr, dc]) => {
        const nr = r + dr;
        const nc = c + dc;
        return nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && state.grid[nr][nc] === 1;
      });
    }

    function spawnPredator(forcedSpecies = null, isPractice = false) {
      const speciesList = ['hawk', 'coyote', 'human'];
      const species = forcedSpecies || speciesList[Math.floor(Math.random() * speciesList.length)];
      const fromLeft = isPractice ? true : Math.random() < 0.5;
      const traits = species === 'hawk'
        ? ['FAST', 'LOW', 'LARGE']
        : species === 'coyote'
        ? ['SNEAKING', 'FAST', 'PACK']
        : ['HIKER', 'SURVEYOR', 'DOG-WALKER'];

      const baseSpeed = (species === 'hawk' ? 36 : species === 'coyote' ? 28 : 24) * (1 + Math.min(0.9, ((state.day || 1) - 1) * 0.012 + ((state.era || 1) - 1) * 0.05));
      const startX = isPractice
        ? Math.max(85, layout.width * 0.22)
        : fromLeft ? -45 : layout.width + 45;

      const pred = {
        id: Math.random(),
        species,
        trait: traits[Math.floor(Math.random() * traits.length)],
        x: startX,
        y: species === 'hawk' ? 42 : layout.surfaceHeight - 16,
        vx: (fromLeft ? 1 : -1) * baseSpeed,
        scared: false,
        alarmed: false,
        attacked: false,
        walkPhase: Math.random() * 6
      };
      state.predators.push(pred);

      const listeners = getActiveListenersNearPredator(pred);
      if (listeners.length > 0 && !isPractice) {
        const dirTag = listeners[0].dir === 'WEST' ? '⬅️ WEST' : '➡️ EAST';
        addPopup(`👂 ${species.toUpperCase()} (${dirTag}) in listening range!`, layout.width * 0.5, 42, '#7dd3fc');
      }
    }

    // ---- Magical Trees (unlocked by 3+ hospitals or 3+ nurseries) ----
    const MAX_TREES = 2;
    const TREE_COST = { food: 25, dirt: 12 };
    const TREE_INTERVAL = 12;
    const TREE_RANGE_COLS = 5;
    const TREE_COLOR = '#c4b5fd';
    const SANCT_PERIOD = 180, SANCT_DURATION = 50, SANCT_RADIUS_COLS = 3.6;

    function getMaxTrees() {
      const rc = getRoomCounts(true);
      if (rc.hospital >= 3 && rc.nursery >= 3) return 2;
      if (rc.hospital >= 3 || rc.nursery >= 3) return 1;
      return 0;
    }
    function treeScale() { return Math.max(0.75, Math.min(1.15, layout.tileW / 34)); }
    function treeValidCol(col, ignoreTree) {
      if (col < 0 || col >= COLS) return 'Out of bounds';
      if (state.grid[0][col] === 1 || state.entrances.some(e => Math.abs(e.col - col) <= 1)) {
        return 'Need at least 2 cols from burrow holes';
      }
      if (state.trees.some(t => t !== ignoreTree && Math.abs(t.x - (col + 0.5)) < 3.6)) {
        return 'Keep trees at least 4 cols apart';
      }
      return null;
    }
    const TREE_SPROUT_DUR = 3.0;
    function createTreeObj(col) {
      return { id: Math.random(), x: col + 0.5, cd: TREE_INTERVAL, sprout: 0, sproutDur: TREE_SPROUT_DUR, sparkTimer: 0, magicPower: 100 };
    }
    function placeTreeAt(col, x, y) {
      const maxTrees = getMaxTrees();
      if (!state.treeUnlocked || maxTrees === 0) { addPopup('🌳 Build 3 hospitals or 3 nurseries first', x, y, '#fca5a5'); return; }
      if (state.trees.length >= maxTrees) {
        addPopup(
          maxTrees === 1
            ? 'Max 1 tree with only one set of 3! Build 3 hospitals AND 3 nurseries for 2'
            : 'Max 2 trees! Drag one to move it',
          x, y, '#fca5a5'
        );
        return;
      }
      const bad = treeValidCol(col, null);
      if (bad) { addPopup(bad, x, y, '#fca5a5'); return; }
      if (state.food < TREE_COST.food || state.dirt < TREE_COST.dirt) { addPopup(`Need ${TREE_COST.food}🌾 & ${TREE_COST.dirt}🧱!`, x, y, '#fca5a5'); return; }
      state.food -= TREE_COST.food;
      state.dirt -= TREE_COST.dirt;
      state.trees.push(createTreeObj(col));
      sfx.playBuild();
      spawnParticles(x, layout.surfaceHeight - 4, ['#c4b5fd', '#6ee7b7', '#f5d0fe', '#ffffff'], 16, 0.85);
      addPopup('✨ Tree rising from the earth...', x, y, '#c4b5fd');
    }
    function autoPlaceFirstTree() {
      const ents = state.entrances.map(e => e.col);
      let best = null, bestScore = Infinity;
      for (let c = 1; c < COLS - 1; c++) {
        if (treeValidCol(c, null)) continue;
        const dist = ents.length ? Math.min(...ents.map(e => Math.abs(e - c))) : 9;
        if (dist < 2) continue;
        const score = Math.abs(c - COLS / 2);
        if (score < bestScore) { bestScore = score; best = c; }
      }
      if (best === null) return false;
      state.trees.push(createTreeObj(best));
      const px = layout.gridLeft + (best + 0.5) * layout.tileW;
      spawnParticles(px, layout.surfaceHeight - 4, ['#c4b5fd', '#6ee7b7', '#f5d0fe', '#ffffff'], 18, 0.9);
      return true;
    }
    function treeAtClient(clientX, clientY) {
      if (!state || state.view !== 'burrow' || !state.trees.length) return null;
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left, y = clientY - rect.top;
      const sf = treeScale();
      return state.trees.find(t => {
        const tx = layout.gridLeft + t.x * layout.tileW;
        const hitR = (isTouchDevice() ? 36 : 24) * sf;
        return Math.abs(x - tx) < hitR && y > layout.surfaceHeight - 92 * sf && y < layout.surfaceHeight + 14;
      }) || null;
    }
    function fireTreeBolt(tree, target) {
      const sf = treeScale();
      const sx = layout.gridLeft + tree.x * layout.tileW, sy = layout.surfaceHeight - 60 * sf;
      state.arrows = state.arrows || [];
      for (let i = 0; i < 3; i++) {
        state.arrows.push({
          x: sx, y: sy, sx, sy, angle: 0,
          pid: target.id, species: 'magic', color: i === 1 ? '#6ee7b7' : TREE_COLOR,
          tx: target.x, ty: target.species === 'hawk' ? target.y : layout.surfaceHeight - 22,
          delay: i * 0.08, t: 0, dur: 0.6 + Math.random() * 0.08,
          arc: -34 + (Math.random() - 0.5) * 16, trail: [], hit: false, scare: i === 0
        });
      }
      addPopup('🌳 Zap!', sx, sy - 14, TREE_COLOR);
    }
    function sanctuaryFactor() {
      const sc = state && state.sanctuary;
      if (!sc || !(sc.left > 0)) return 0;
      const k = Math.max(0, Math.min(1, (SANCT_DURATION - sc.left) / 2.5, sc.left / 3));
      return k * k * (3 - 2 * k);
    }
    function sanctuaryProtecting() {
      const sc = state && state.sanctuary;
      return !!(sc && sc.left > 0 && state.trees && state.trees.length > 0);
    }
    function sanctuaryZoneHit(px) {
      const r = layout.tileW * SANCT_RADIUS_COLS;
      return state.trees.some(t => Math.abs(px - (layout.gridLeft + t.x * layout.tileW)) <= r);
    }
    function banishPredator(p) {
      if (p.scared) return;
      p.scared = true;
      p.alarmed = true;
      p.zapped = true;
      p.purpleBurn = true;
      if (state.stats) state.stats.burns = (state.stats.burns || 0) + 1;
      p.vx = -Math.sign(p.vx || 1) * Math.max(Math.abs(p.vx), 24) * 0.42;
      spawnParticles(p.x, p.y, ['#a855f7', '#e879f9', '#f5d0fe', '#ffffff'], 16, 0.85);
      addPopup(`🔥 Purple fire drains ${p.species}'s energy!`, p.x, Math.min(p.y - 8, layout.surfaceHeight - 34), '#f0abfc');
      sfx.playPurpleFire();
    }
    function updateSanctuary(dt) {
      let sc = state.sanctuary;
      if (!sc) sc = state.sanctuary = { nextAt: (Math.floor(state.time / SANCT_PERIOD) + 1) * SANCT_PERIOD, left: 0 };
      if (sc.left > 0) {
        sc.warnedSec = null;
        const protectedNow = sanctuaryProtecting();
        sc.left = Math.max(0, sc.left - dt);
        if (protectedNow && state.view === 'burrow') {
          sc.chimeCd = (sc.chimeCd || 0) - dt;
          if (sc.chimeCd <= 0) {
            sc.chimeCd = 3.6 + Math.random() * 1.8;
            sfx.playSanctuaryAmbient();
          }
        }
        if (sc.left === 0) {
          if (protectedNow) sfx.playSanctuaryEnd();
          toast(protectedNow
            ? '🌙 The purple glow fades. The prairie returns to its normal sky cycle and predators can roam again.'
            : '🌙 The purple sky fades back to the normal cycle.', 6500);
        }
      } else if (state.time >= sc.nextAt) {
        sc.left = SANCT_DURATION;
        sc.warnedSec = null;
        sc.chimeCd = 3.2;
        while (sc.nextAt <= state.time) sc.nextAt += SANCT_PERIOD;
        if (state.trees.length) {
          sfx.playSanctuaryStart();
          state.predators.forEach(pr => {
            if (!pr.scared && sanctuaryZoneHit(pr.x)) banishPredator(pr);
          });
          toast('🔮 Magic Sanctuary! The purple dome is active for 50 seconds—predators catch purple fire and slow down when touching the dome!', 10000);
          addPopup('🔮 Purple dome active!', layout.width * 0.5, 44, '#e9d5ff');
        } else {
          sfx.playTone(392, 523.25, 0.35, 'sine', 0.1);
          toast('🔮 The sky turns purple, but you have no Magical Tree to channel it, so the land is NOT protected. Unlock a tree (3 hospitals or 3 nurseries) and plant it to be safe at the next purple sky in 3 minutes.', 9000);
          addPopup('🔮 Purple sky: no tree, no protection', layout.width * 0.5, 44, '#fca5a5');
        }
      } else {
        const rem = Math.ceil(sc.nextAt - state.time);
        if (rem >= 1 && rem <= 3 && sc.warnedSec !== rem) {
          sc.warnedSec = rem;
          addPopup(`🔮 Purple sky arriving in ${rem}...`, layout.width * 0.5, 58, '#e9d5ff');
          sfx.playTone(540 + (4 - rem) * 140, 720 + (4 - rem) * 140, 0.14, 'sine', 0.12);
        }
      }
    }
    function drawSanctuaryDome(x, base, id, f) {
      const rx = layout.tileW * SANCT_RADIUS_COLS;
      const ry = Math.min(rx * 0.64, base - 6);
      const t = state.time;
      const pulse = 0.975 + 0.025 * Math.sin(t * 2.0 + id * 5);
      const curRx = rx * pulse;
      const curRy = ry * pulse;

      ctx.save();
      ctx.globalAlpha = f;
      ctx.beginPath();
      ctx.rect(0, 0, layout.width, base + 8);
      ctx.clip();

      ctx.save();
      ctx.translate(x, base);
      ctx.scale(1, curRy / curRx);
      const halo = ctx.createRadialGradient(0, 0, curRx * 0.85, 0, 0, curRx * 1.18);
      halo.addColorStop(0, 'rgba(192, 132, 252, 0.24)');
      halo.addColorStop(0.55, 'rgba(147, 51, 234, 0.10)');
      halo.addColorStop(1, 'rgba(88, 28, 135, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, curRx * 1.18, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();

      const g = ctx.createRadialGradient(0, -curRx * 0.12, curRx * 0.05, 0, 0, curRx);
      g.addColorStop(0, 'rgba(250, 245, 255, 0.36)');
      g.addColorStop(0.38, 'rgba(216, 180, 254, 0.18)');
      g.addColorStop(0.75, 'rgba(147, 51, 234, 0.24)');
      g.addColorStop(0.94, 'rgba(107, 33, 168, 0.44)');
      g.addColorStop(1, 'rgba(245, 208, 254, 0.62)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, curRx, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.ellipse(x, base, curRx, curRy, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.clip();

      ctx.strokeStyle = 'rgba(243, 232, 255, 0.22)';
      ctx.lineWidth = 1.2;
      [-0.65, -0.32, 0, 0.32, 0.65].forEach(offset => {
        ctx.beginPath();
        ctx.ellipse(x, base, Math.max(4, Math.abs(offset) * curRx), curRy, 0, Math.PI, Math.PI * 2);
        ctx.stroke();
      });

      const sweepX = x + Math.sin(t * 0.85 + id) * curRx * 0.75;
      const shimmer = ctx.createLinearGradient(sweepX - curRx * 0.35, base - curRy, sweepX + curRx * 0.35, base);
      shimmer.addColorStop(0, 'rgba(255, 255, 255, 0)');
      shimmer.addColorStop(0.5, 'rgba(250, 232, 255, 0.22)');
      shimmer.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = shimmer;
      ctx.fillRect(x - curRx, base - curRy, curRx * 2, curRy);
      ctx.restore();

      ctx.save();
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.65)';
      ctx.lineWidth = 4.5;
      ctx.shadowColor = 'rgba(168, 85, 247, 0.95)';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.ellipse(x, base, curRx, curRy, 0, Math.PI, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(253, 244, 255, 0.96)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(x, base, curRx, curRy, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.strokeStyle = 'rgba(245, 208, 254, 0.88)';
      ctx.setLineDash([10, 6, 2, 6]);
      ctx.lineDashOffset = -t * 18;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(x, base, curRx, 5.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
      ctx.setLineDash([4, 10]);
      ctx.lineDashOffset = t * 12;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(x, base, curRx * 0.86, 3.8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      for (let i = 0; i < 24; i++) {
        const seed = i * 0.6180339;
        const angle = Math.PI + ((seed + t * 0.04) % 1) * Math.PI;
        const rise = (t * 0.22 + i * 0.29) % 1;
        const radialSpread = 0.25 + ((i * 37) % 75) / 100;
        const drift = Math.sin(t * 2.4 + i * 1.9) * 5;
        const px = x + Math.cos(angle) * curRx * radialSpread + drift;
        const py = base + Math.sin(angle) * curRy * (0.2 + 0.76 * rise);
        const alpha = f * Math.sin(rise * Math.PI) * 0.9;
        const radius = (i % 3 === 0) ? 2.3 : 1.5;

        ctx.save();
        ctx.globalAlpha = alpha * 0.45;
        ctx.fillStyle = i % 3 === 0 ? '#fde047' : '#d8b4fe';
        ctx.beginPath();
        ctx.arc(px, py, radius * 2.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = alpha;
        ctx.fillStyle = i % 3 === 0 ? '#fef9c3' : '#ffffff';
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    }

    function updateTrees(dt) {
      const maxTrees = getMaxTrees();
      if (!state.treeUnlocked && maxTrees >= 1) {
        state.treeUnlocked = true;
        const placed = state.trees.length === 0 ? autoPlaceFirstTree() : false;
        toast(placed
          ? '🌳 A Magical Tree has grown on the surface! Every 12s it zaps one predator in range and recharges from the purple sky.'
          : '🌳 Magical Tree unlocked! Pick the 🌳 Tree tool (T) and click open ground.', 9000);
      }
      if (maxTrees === 2 && !state.twoTreesAnnounced) {
        state.twoTreesAnnounced = true;
        toast('🌳 Both 3 hospitals and 3 nurseries built! You can now have up to 2 Magical Trees (use 🌳 Tree tool T).', 7000);
      }
      if (!state.trees.length) return;
      state.trees.forEach(t => {
        if (t.magicPower === undefined) t.magicPower = 100;
        if (t.sprout !== undefined && t.sprout < 1) {
          const dur = t.sproutDur || TREE_SPROUT_DUR;
          t.sprout = Math.min(1, t.sprout + dt / dur);
          t.sparkTimer = (t.sparkTimer || 0) - dt;
          if (t.sparkTimer <= 0) {
            t.sparkTimer = 0.14;
            const tx = layout.gridLeft + t.x * layout.tileW + (Math.random() - 0.5) * 34;
            const ty = layout.surfaceHeight - 4 - t.sprout * 36;
            spawnParticles(tx, ty, ['#e9d5ff', '#6ee7b7', '#fef08a', '#ffffff'], 3, 0.55);
          }
          if (t.sprout >= 1) {
            const tx = layout.gridLeft + t.x * layout.tileW;
            spawnParticles(tx, layout.surfaceHeight - 16, ['#c4b5fd', '#6ee7b7', '#ffffff'], 14, 0.85);
            addPopup('🌳 Magical Tree rooted!', tx, layout.surfaceHeight - 54, '#c4b5fd');
          }
          return;
        }

        if (sanctuaryProtecting()) {
          t.magicPower = Math.min(100, t.magicPower + dt * 4.5);
          return;
        }

        t.magicPower = Math.max(0, t.magicPower - dt * 0.85);
        if (t.magicPower <= 0) return;

        t.cd = Math.max(0, (t.cd === undefined ? TREE_INTERVAL : t.cd) - dt);
        if (t.cd > 0) return;
        const tx = layout.gridLeft + t.x * layout.tileW;
        const range = layout.tileW * TREE_RANGE_COLS;
        const cands = state.predators
          .filter(p => !p.scared && !p.zapped && Math.abs(p.x - tx) <= range)
          .sort((a, b) => Math.abs(a.x - tx) - Math.abs(b.x - tx));
        if (!cands.length) return;
        cands[0].zapped = true;
        fireTreeBolt(t, cands[0]);
        t.magicPower = Math.max(0, t.magicPower - 6);
        t.cd = TREE_INTERVAL;
      });
    }

    function drawMagicTree(x, base, sf, charge, alpha, id, sprout = 1, magicPower = 100, charging = false) {
      const t = state.time;
      const sp = Math.max(0, Math.min(1, sprout));
      const easeOutCubic = 1 - Math.pow(1 - sp, 3);
      const settleBounce = sp < 1 ? Math.sin(sp * Math.PI) * 0.08 : 0;
      const heightScale = easeOutCubic + settleBounce;
      const leafSpread = sp < 1
        ? 0.45 + 0.65 * Math.pow(sp, 1.35) - 0.1 * Math.sin(sp * Math.PI * 2) * (1 - sp)
        : 1;
      const riseOffset = (1 - easeOutCubic) * 26 * sf;
      const powerFrac = Math.max(0, Math.min(1, magicPower / 100));
      const ready = charge >= 1 && sp >= 1 && powerFrac > 0;
      const cy = base - 44 * sf * Math.max(0.25, heightScale) + riseOffset;
      ctx.save();
      ctx.globalAlpha = alpha * Math.min(1, 0.25 + sp * 0.9);
      const pulse = 0.86 + 0.14 * Math.sin(t * 2.4 + id * 7);
      const auraScale = sp < 1 ? (0.45 + sp * 0.85) : 1;
      const ar = (52 + (ready ? 10 : 0) + sanctuaryFactor() * 38) * sf * pulse * auraScale;
      const g = ctx.createRadialGradient(x, cy, 4, x, cy, ar);
      g.addColorStop(0, ready ? 'rgba(233, 213, 255, 0.75)' : 'rgba(196, 181, 253, 0.54)');
      g.addColorStop(0.5, 'rgba(110, 231, 183, 0.28)');
      g.addColorStop(1, 'rgba(110, 231, 183, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, cy, ar, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(167, 139, 250, 0.32)';
      ctx.beginPath(); ctx.ellipse(x, base, 26 * sf * pulse * auraScale, 5 * sf * auraScale, 0, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.moveTo(x - 6 * sf * leafSpread, base + riseOffset);
      ctx.quadraticCurveTo(x - 3 * sf, base - 16 * sf * heightScale + riseOffset, x - 3.5 * sf, base - 34 * sf * heightScale + riseOffset);
      ctx.lineTo(x + 3.5 * sf, base - 34 * sf * heightScale + riseOffset);
      ctx.quadraticCurveTo(x + 3 * sf, base - 16 * sf * heightScale + riseOffset, x + 6 * sf * leafSpread, base + riseOffset);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#451a03'; ctx.lineWidth = 1; ctx.stroke();

      const blobs = [[-11, -4, 13], [11, -4, 13], [0, -13, 15], [0, 2, 12]];
      blobs.forEach(([ox, oy, r]) => {
        const bx = x + ox * sf * leafSpread;
        const by = cy + oy * sf * Math.max(0.4, heightScale);
        const br = r * sf * (0.45 + 0.55 * leafSpread);
        const cg = ctx.createRadialGradient(bx - 3 * sf, by - 4 * sf, 1, bx, by, br);
        cg.addColorStop(0, '#a7f3d0'); cg.addColorStop(0.6, '#34d399'); cg.addColorStop(1, '#047857');
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
      });
      ctx.strokeStyle = 'rgba(221, 214, 254, 0.75)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(x, cy - 3 * sf, 21 * sf, 0, Math.PI * 2); ctx.stroke();

      for (let i = 0; i < 6; i++) {
        const a = t * 0.9 + i * (Math.PI * 2 / 6) + id * 3;
        const rr = (27 + 4 * Math.sin(t * 2 + i)) * sf;
        const px = x + Math.cos(a) * rr, py = cy - 3 * sf + Math.sin(a) * rr * 0.75;
        ctx.globalAlpha = alpha * (0.55 + 0.45 * Math.sin(t * 5 + i * 2));
        ctx.fillStyle = i % 2 ? '#fef08a' : '#e9d5ff';
        ctx.beginPath(); ctx.arc(px, py, 1.7 * sf, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = alpha;

      if (ready) {
        ctx.fillStyle = '#f5f3ff';
        ctx.strokeStyle = '#a78bfa'; ctx.lineWidth = 1.2;
        const gy = cy - 28 * sf + Math.sin(t * 4 + id) * 1.5;
        ctx.beginPath();
        ctx.moveTo(x, gy - 6 * sf); ctx.lineTo(x + 4 * sf, gy); ctx.lineTo(x, gy + 6 * sf); ctx.lineTo(x - 4 * sf, gy);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }

      // Outer Magic Power Reserve Arc
      ctx.strokeStyle = powerFrac > 0.25 ? '#c084fc' : '#f87171';
      ctx.lineWidth = 3.0;
      ctx.lineCap = 'round';
      ctx.globalAlpha = alpha * 0.92;
      ctx.beginPath();
      ctx.arc(x, cy - 3 * sf, 27 * sf, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * powerFrac);
      ctx.stroke();

      // Inner Shot Cooldown Ring
      ctx.strokeStyle = ready ? '#e9d5ff' : 'rgba(167, 243, 208, 0.55)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(x, cy - 3 * sf, 22.5 * sf, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, charge));
      ctx.stroke();

      // Celestial Sky-to-Canopy Light Recharge Animation during Purple Dome
      if (charging && sp >= 1) {
        const crownY = cy - 16 * sf;
        const skyTopY = Math.max(4, crownY - 62 * sf);
        const beamPulse = 0.72 + 0.28 * Math.sin(t * 4.2 + id * 3);

        ctx.save();
        const coneGrad = ctx.createLinearGradient(0, skyTopY, 0, crownY + 14 * sf);
        coneGrad.addColorStop(0, 'rgba(245, 208, 254, 0)');
        coneGrad.addColorStop(0.45, `rgba(216, 180, 254, ${0.22 * beamPulse})`);
        coneGrad.addColorStop(1, `rgba(254, 240, 138, ${0.32 * beamPulse})`);
        ctx.fillStyle = coneGrad;
        ctx.beginPath();
        ctx.moveTo(x - 36 * sf, skyTopY);
        ctx.lineTo(x + 36 * sf, skyTopY);
        ctx.lineTo(x + 16 * sf, crownY + 10 * sf);
        ctx.lineTo(x - 16 * sf, crownY + 10 * sf);
        ctx.closePath();
        ctx.fill();

        const rays = [-28, -14, 0, 14, 28];
        rays.forEach((rxOff, rIdx) => {
          const sx = x + rxOff * sf;
          const sy = skyTopY + Math.abs(rxOff) * 0.25 * sf;
          const ex = x + (rxOff * 0.35) * sf;
          const ey = crownY + 4 * sf;

          const rayGrad = ctx.createLinearGradient(sx, sy, ex, ey);
          rayGrad.addColorStop(0, 'rgba(192, 132, 252, 0)');
          rayGrad.addColorStop(0.55, rIdx % 2 === 0 ? 'rgba(245, 208, 254, 0.55)' : 'rgba(110, 231, 183, 0.5)');
          rayGrad.addColorStop(1, 'rgba(254, 249, 195, 0.85)');

          ctx.strokeStyle = rayGrad;
          ctx.lineWidth = (rIdx === 2 ? 2.4 : 1.5) * sf;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo((sx + ex) * 0.5 + Math.sin(t * 3 + rIdx) * 4 * sf, (sy + ey) * 0.5, ex, ey);
          ctx.stroke();

          const u = (t * 1.15 + rIdx * 0.21 + id) % 1;
          const inv = 1 - u;
          const ctrlX = (sx + ex) * 0.5 + Math.sin(t * 3 + rIdx) * 4 * sf;
          const ctrlY = (sy + ey) * 0.5;
          const px = inv * inv * sx + 2 * inv * u * ctrlX + u * u * ex;
          const py = inv * inv * sy + 2 * inv * u * ctrlY + u * u * ey;

          ctx.fillStyle = rIdx % 2 === 0 ? '#ffffff' : '#fde047';
          ctx.beginPath();
          ctx.arc(px, py, 2.2 * sf, 0, Math.PI * 2);
          ctx.fill();
        });

        const crownGlow = ctx.createRadialGradient(x, crownY, 1, x, crownY, 19 * sf);
        crownGlow.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
        crownGlow.addColorStop(0.5, 'rgba(245, 208, 254, 0.45)');
        crownGlow.addColorStop(1, 'rgba(168, 85, 247, 0)');
        ctx.fillStyle = crownGlow;
        ctx.beginPath();
        ctx.arc(x, crownY, 19 * sf, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const fillH = 34 * sf * powerFrac;
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, cy - 3 * sf, 20 * sf, 0, Math.PI * 2);
        ctx.clip();
        const fillGrad = ctx.createLinearGradient(0, cy - 20 * sf, 0, cy + 16 * sf);
        fillGrad.addColorStop(0, 'rgba(245, 208, 254, 0.55)');
        fillGrad.addColorStop(1, 'rgba(110, 231, 183, 0.45)');
        ctx.fillStyle = fillGrad;
        ctx.fillRect(x - 22 * sf, cy + 16 * sf - fillH, 44 * sf, fillH);
        ctx.restore();

        ctx.globalAlpha = alpha;
        ctx.font = '900 9px Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f5d0fe';
        ctx.fillText(magicPower >= 99.5 ? '✨ 100% CHARGED' : `✨ ${Math.round(magicPower)}%`, x, cy - 33 * sf);
      } else if (powerFrac <= 0 && sp >= 1) {
        ctx.globalAlpha = alpha;
        ctx.font = '800 8px Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fca5a5';
        ctx.fillText('DRAINED (0%)', x, cy - 31 * sf);
      }

      ctx.restore();
    }

    function drawTrees() {
      if (!state || state.view !== 'burrow') return;
      const base = layout.surfaceHeight - 2;
      const sf = treeScale();
      const sanctF = sanctuaryFactor();
      if (sanctF > 0) {
        state.trees.forEach(tree => {
          const dr = state.treeDrag && state.treeDrag.tree === tree;
          drawSanctuaryDome(dr ? state.treeDrag.px : layout.gridLeft + tree.x * layout.tileW, base, tree.id, sanctF);
        });
      }
      state.trees.forEach(tree => {
        const dragging = state.treeDrag && state.treeDrag.tree === tree;
        const x = dragging ? state.treeDrag.px : layout.gridLeft + tree.x * layout.tileW;
        const charge = 1 - Math.min(1, (tree.cd === undefined ? TREE_INTERVAL : tree.cd) / TREE_INTERVAL);
        if (dragging) {
          const range = layout.tileW * TREE_RANGE_COLS;
          ctx.save();
          ctx.strokeStyle = 'rgba(196, 181, 253, 0.6)';
          ctx.setLineDash([6, 5]); ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(x - range, base - 4); ctx.lineTo(x + range, base - 4); ctx.stroke();
          ctx.restore();
        }
        const mp = tree.magicPower === undefined ? 100 : tree.magicPower;
        drawMagicTree(x, base, sf, charge, dragging ? 0.8 : 1, tree.id, tree.sprout ?? 1, mp, sanctF > 0.15);
      });
      if (state.tool === 'tree' && state.treeUnlocked && state.trees.length < getMaxTrees() && state.hoverPos && state.hoverPos.y < layout.surfaceHeight + 12) {
        const col = Math.floor((state.hoverPos.x - layout.gridLeft) / layout.tileW);
        if (col >= 0 && col < COLS) {
          const ok = !treeValidCol(col, null);
          ctx.save();
          drawMagicTree(layout.gridLeft + (col + 0.5) * layout.tileW, base, sf, 1, ok ? 0.45 : 0.18, 0.5);
          ctx.restore();
        }
      }
    }

    function openTreeMenu(clientX, clientY, tree) {
      if (!state || !state.running || state.paused || state.view !== 'burrow' || !tree) return false;
      const menu = document.getElementById('room-menu');
      if (!menu) return false;
      menuCtx = null;
      const rf = Math.floor(TREE_COST.food / 2), rd = Math.floor(TREE_COST.dirt / 2);
      const cd = tree.cd === undefined ? 0 : tree.cd;
      const mp = Math.round(tree.magicPower === undefined ? 100 : tree.magicPower);
      menu.innerHTML = `<div class="rm-title">🌳 Magical Tree (Magic: ${mp}%)</div>
        <div class="rm-sub">Zaps one predator every ${TREE_INTERVAL}s within about ${TREE_RANGE_COLS} columns, speeds nearby grass 2×, and recharges from the purple sky. ${mp <= 0 ? 'Dormant—needs purple sky!' : cd > 0 ? `Shot cooldown: ${Math.ceil(cd)}s.` : 'Ready.'} Keep 2+ cols from holes &amp; 4+ cols apart.</div>
        <button type="button" class="rm-cancel" id="rm-remove">🗑️ Remove tree (+${rf}🌾 +${rd}🧱)</button>
        <button type="button" class="rm-cancel" id="rm-cancel">Close</button>`;
      menu.classList.add('show');
      const mw = menu.offsetWidth, mh = menu.offsetHeight;
      menu.style.left = Math.max(8, Math.min(window.innerWidth - mw - 8, clientX - mw / 2)) + 'px';
      menu.style.top = Math.max(8, Math.min(window.innerHeight - mh - 8, clientY - mh - 12 < 8 ? clientY + 12 : clientY - mh - 12)) + 'px';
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
        state.trees = state.trees.filter(t => t !== tree);
        state.food += rf; state.dirt += rd;
        addPopup(`Removed 🌳 (+${rf}🌾 +${rd}🧱)`, layout.gridLeft + tree.x * layout.tileW, layout.surfaceHeight - 30, '#fde68a');
        sfx.playBuild();
        updateHUD();
      });
      return true;
    }

    // ---- Stone Lookout Spire (1000🌾, 50🧱 — Automated Alarm & Radar) ----
    const MAX_SPIRES = 1;
    const SPIRE_COST = { food: 1000, dirt: 50 };
    const SPIRE_INTERVAL = 10;
    const SPIRE_COLOR = '#fbbf24';

    function spireValidCol(col, ignoreSpire) {
      if (col < 0 || col >= COLS) return 'Out of bounds';
      if (state.grid[0][col] === 1 || state.entrances.some(e => Math.abs(e.col - col) <= 1)) {
        return 'Need at least 2 cols from burrow holes';
      }
      if (state.trees.some(t => Math.abs(t.x - (col + 0.5)) < 1.6)) return 'Too close to a Magical Tree';
      if (state.spires.some(s => s !== ignoreSpire && Math.abs(s.x - (col + 0.5)) < 1.6)) return 'Too close to another Spire';
      return null;
    }

    function placeSpireAt(col, x, y) {
      if (state.spires.length >= MAX_SPIRES) {
        addPopup('Max 1 Stone Lookout Spire! Drag it to move', x, y, '#fca5a5');
        return;
      }
      const bad = spireValidCol(col, null);
      if (bad) { addPopup(bad, x, y, '#fca5a5'); return; }
      if (state.food < SPIRE_COST.food || state.dirt < SPIRE_COST.dirt) {
        addPopup(`Need ${SPIRE_COST.food}🌾 & ${SPIRE_COST.dirt}🧱!`, x, y, '#fca5a5');
        return;
      }
      state.food -= SPIRE_COST.food;
      state.dirt -= SPIRE_COST.dirt;
      state.spires.push({ id: Math.random(), x: col + 0.5, cd: 0, buildAnim: 0, radarPulse: 1, energy: 100, inDome: false });
      sfx.playMilestone();
      spawnParticles(x, layout.surfaceHeight - 8, ['#fbbf24', '#d97706', '#e7e5e4', '#ffffff'], 22, 1.05);
      addPopup('🗼 Stone Lookout Spire erected!', x, y - 10, '#fde047');
      toast('🗼 Stone Lookout Spire built! Place it inside a tree dome to recharge during purple sky; trim nearby grass >80% for full radar range.', 7500);
    }

    function spireAtClient(clientX, clientY) {
      if (!state || state.view !== 'burrow' || !state.spires || !state.spires.length) return null;
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left, y = clientY - rect.top;
      const sf = treeScale();
      return state.spires.find(s => {
        const sx = layout.gridLeft + s.x * layout.tileW;
        const hitR = (isTouchDevice() ? 36 : 24) * sf;
        return Math.abs(x - sx) < hitR && y > layout.surfaceHeight - 106 * sf && y < layout.surfaceHeight + 14;
      }) || null;
    }

    function triggerSpireAutoAlarm(spire, target) {
      const species = target.species;
      const sx = layout.gridLeft + spire.x * layout.tileW;
      const sy = layout.surfaceHeight - 74 * treeScale();

      state.sonarRings.push({ x: sx, y: sy, radius: 10, maxRadius: 270, color: '#fbbf24', alpha: 0.95 });
      spire.radarPulse = 1.0;

      const sentinel = state.dogs.find(d => d.role === 'sentinel') || state.dogs[0];
      const sentX = sentinel ? layout.gridLeft + sentinel.x * layout.tileW : sx;
      state.sonarRings.push({ x: sentX, y: layout.surfaceHeight - 14, radius: 8, maxRadius: 175, color: ALARM_COLORS[species] || '#fbbf24', alpha: 0.85 });

      const matching = state.predators.filter(p => !p.scared && p.species === species);
      if (!matching.length) return;

      sfx.playAlarm(species, false);
      fireShooArrows(species, matching, false);

      const { listen } = getRoomCounts(false);
      const hideDuration = listen > 0 ? 3.2 : 5.5;
      state.dogs.forEach(d => {
        if (d.role === 'forager') {
          if (state.sealed) { if (d.lock === 'in') d.hideTimer = 9999; return; }
          d.state = 'hiding';
          d.hideTimer = hideDuration;
        }
      });

      matching.forEach(p => {
        p.alarmed = true;
        p.scared = true;
        p.vx = -p.vx * 2.0;
      });

      state.streak += 1;
      if (state.stats) state.stats.alarms = (state.stats.alarms || 0) + 1;
      gain(5, 1);
      const foodBonus = scaled(2);
      state.food += foodBonus;
      state.townPopulation += 5;

      addPopup(`🗼 RADAR ALARM: ${species.toUpperCase()}! +${foodBonus}🌾`, sx, sy - 18, '#fde047');
    }

    function updateSpires(dt) {
      if (!state.spires) state.spires = [];
      if (!state.spireUnlocked && (state.food >= 600 || state.spires.length > 0)) {
        state.spireUnlocked = true;
        toast('🗼 Stone Lookout Spire unlocked in toolbar (1000🌾, 50🧱)! Automates predator alarms & radar.', 6500);
      }
      state.spires.forEach(s => {
        if (s.energy === undefined) s.energy = 100;
        if (s.buildAnim !== undefined && s.buildAnim < 1) {
          s.buildAnim = Math.min(1, s.buildAnim + dt / 1.4);
        }
        if (s.radarPulse > 0) s.radarPulse = Math.max(0, s.radarPulse - dt * 1.4);
        s.cd = Math.max(0, (s.cd || 0) - dt);

        const spirePx = layout.gridLeft + s.x * layout.tileW;
        const insideDome = sanctuaryProtecting() && sanctuaryZoneHit(spirePx);
        s.inDome = insideDome;

        if (sanctuaryProtecting()) {
          if (insideDome) {
            s.energy = Math.min(100, s.energy + dt * 5.0);
          } else {
            s.energy = Math.max(0, s.energy - dt * 0.85);
            if (!s.outOfRangeWarned) {
              s.outOfRangeWarned = true;
              toast('⚠️ Your Stone Lookout Spire is outside the purple dome range! Drag it closer to a Magical Tree to recharge it.', 6500);
            }
          }
          return;
        }

        s.outOfRangeWarned = false;
        s.energy = Math.max(0, s.energy - dt * 0.85);
        if (s.energy <= 0 || s.cd > 0) return;

        const rangeCols = getSpireRadarRangeCols(s);
        const cands = state.predators
          .filter(p => {
            if (p.scared || p.x <= 12 || p.x >= layout.width - 12) return false;
            const pCol = Math.floor((p.x - layout.gridLeft) / layout.tileW);
            return Math.abs(pCol - Math.floor(s.x)) <= rangeCols;
          })
          .sort((a, b) => Math.abs(a.x - spirePx) - Math.abs(b.x - spirePx));
        if (!cands.length) return;

        triggerSpireAutoAlarm(s, cands[0]);
        s.energy = Math.max(0, s.energy - 8);
        s.cd = SPIRE_INTERVAL;
      });
    }

    function drawLookoutSpire(x, base, sf, charge, alpha, id, buildAnim = 1, radarPulse = 0, energy = 100, charging = false, outOfDome = false) {
      const t = state.time;
      const ba = Math.max(0, Math.min(1, buildAnim));
      const ease = 1 - Math.pow(1 - ba, 3);
      const rise = (1 - ease) * 32 * sf;
      const hasPower = energy > 0;
      const ready = charge >= 1 && ba >= 1 && hasPower;

      ctx.save();
      ctx.globalAlpha = alpha * Math.min(1, 0.3 + ba * 0.85);
      ctx.translate(x, base + rise);

      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 1, 22 * sf, 4.5 * sf, 0, 0, Math.PI * 2);
      ctx.fill();

      const stones = [
        { y: -6, w: 34, h: 11, c1: '#78716c', c2: '#44403c', tilt: -0.02 },
        { y: -16, w: 30, h: 10, c1: '#a8a29e', c2: '#57534e', tilt: 0.03 },
        { y: -25, w: 26, h: 9.5, c1: '#78716c', c2: '#44403c', tilt: -0.025 },
        { y: -34, w: 23, h: 9, c1: '#d6d3d1', c2: '#78716c', tilt: 0.02 },
        { y: -42, w: 20, h: 8.5, c1: '#a8a29e', c2: '#57534e', tilt: -0.015 },
        { y: -50, w: 17, h: 8, c1: '#78716c', c2: '#44403c', tilt: 0.02 },
        { y: -57, w: 15, h: 7.5, c1: '#a8a29e', c2: '#57534e', tilt: 0 }
      ];

      stones.forEach((st, idx) => {
        ctx.save();
        ctx.translate(0, st.y * sf);
        ctx.rotate(st.tilt);
        const sw = st.w * sf;
        const sh = st.h * sf;
        const sg = ctx.createLinearGradient(-sw * 0.5, -sh * 0.5, sw * 0.5, sh * 0.5);
        sg.addColorStop(0, st.c1);
        sg.addColorStop(1, st.c2);
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.roundRect(-sw * 0.5, -sh * 0.5, sw, sh, 4 * sf);
        ctx.fill();

        ctx.strokeStyle = 'rgba(254, 243, 199, 0.25)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-sw * 0.4, -sh * 0.42);
        ctx.lineTo(sw * 0.4, -sh * 0.42);
        ctx.stroke();

        if (idx <= 2) {
          ctx.fillStyle = idx === 0 ? '#4d7c0f' : '#65a30d';
          ctx.beginPath();
          ctx.ellipse((idx % 2 === 0 ? -0.28 : 0.26) * sw, sh * 0.25, 4.2 * sf, 1.8 * sf, 0.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });

      [-21, -46].forEach(cy => {
        ctx.fillStyle = '#b45309';
        ctx.fillRect(-12 * sf, cy * sf, 24 * sf, 2.4 * sf);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(-12 * sf, cy * sf, 24 * sf, 0.9 * sf);
      });

      const lanternY = -69 * sf;
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.roundRect(-9.5 * sf, -62 * sf, 19 * sf, 3.2 * sf, 1.5 * sf);
      ctx.fill();

      if (ready || radarPulse > 0) {
        const sweepDir = Math.sin(t * 1.9 + id * 4);
        const beamLen = (68 + radarPulse * 35) * sf;
        ctx.save();
        ctx.translate(0, lanternY);
        const beamGrad = ctx.createLinearGradient(0, 0, sweepDir * beamLen, -10 * sf);
        beamGrad.addColorStop(0, `rgba(253, 224, 71, ${0.34 + radarPulse * 0.25})`);
        beamGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(sweepDir * beamLen, -22 * sf);
        ctx.lineTo(sweepDir * beamLen, 14 * sf);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      const glowPulse = 0.88 + 0.12 * Math.sin(t * 4.5 + id * 6);
      const auraR = (ready ? 32 : 18) * sf * glowPulse;
      const lg = ctx.createRadialGradient(0, lanternY, 2, 0, lanternY, auraR);
      lg.addColorStop(0, ready ? 'rgba(254, 249, 195, 0.95)' : 'rgba(251, 191, 36, 0.55)');
      lg.addColorStop(0.45, ready ? 'rgba(245, 158, 11, 0.42)' : 'rgba(217, 119, 6, 0.18)');
      lg.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(0, lanternY, auraR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = ready ? '#fef08a' : '#d97706';
      ctx.beginPath();
      ctx.roundRect(-5.5 * sf, -75 * sf, 11 * sf, 12 * sf, 2.5 * sf);
      ctx.fill();
      if (ready) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, lanternY, 2.8 * sf * glowPulse, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.3 * sf;
      ctx.strokeRect(-5.5 * sf, -75 * sf, 11 * sf, 12 * sf);
      ctx.beginPath();
      ctx.moveTo(-2 * sf, -75 * sf); ctx.lineTo(-2 * sf, -63 * sf);
      ctx.moveTo(2 * sf, -75 * sf); ctx.lineTo(2 * sf, -63 * sf);
      ctx.stroke();

      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.moveTo(-11 * sf, -75 * sf);
      ctx.quadraticCurveTo(-4 * sf, -79 * sf, 0, -83 * sf);
      ctx.quadraticCurveTo(4 * sf, -79 * sf, 11 * sf, -75 * sf);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 0.9;
      ctx.stroke();

      const mastTop = -96 * sf;
      ctx.strokeStyle = '#fcd34d';
      ctx.lineWidth = 1.6 * sf;
      ctx.beginPath();
      ctx.moveTo(0, -83 * sf);
      ctx.lineTo(0, mastTop);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(254, 243, 199, 0.75)';
      ctx.lineWidth = 1.1 * sf;
      ctx.beginPath();
      ctx.moveTo(-6 * sf, -88 * sf);
      ctx.lineTo(6 * sf, -88 * sf);
      ctx.stroke();

      const vaneAngle = t * (state.isStorm ? 6.5 : 2.2) + id * 3;
      const vaneSpan = Math.cos(vaneAngle) * 12 * sf;
      const vaneY = -93 * sf;
      ctx.strokeStyle = '#fbbf24';
      ctx.fillStyle = '#fde047';
      ctx.lineWidth = 1.8 * sf;
      ctx.beginPath();
      ctx.moveTo(-vaneSpan, vaneY);
      ctx.lineTo(vaneSpan, vaneY);
      ctx.stroke();

      const tipDir = vaneSpan >= 0 ? 1 : -1;
      if (Math.abs(vaneSpan) > 2.5 * sf) {
        ctx.beginPath();
        ctx.moveTo(vaneSpan + tipDir * 3 * sf, vaneY);
        ctx.lineTo(vaneSpan - tipDir * 2.5 * sf, vaneY - 2.5 * sf);
        ctx.lineTo(vaneSpan - tipDir * 2.5 * sf, vaneY + 2.5 * sf);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.moveTo(-vaneSpan, vaneY);
        ctx.lineTo(-vaneSpan - tipDir * 4 * sf, vaneY - 3 * sf);
        ctx.lineTo(-vaneSpan - tipDir * 3 * sf, vaneY + 2 * sf);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, mastTop, 2.1 * sf, 0, Math.PI * 2);
      ctx.fill();

      const energyFrac = Math.max(0, Math.min(1, energy / 100));
      if (ba >= 1 && energyFrac > 0) {
        const barH = 48 * sf * energyFrac;
        const coreGrad = ctx.createLinearGradient(0, -8 * sf, 0, -56 * sf);
        coreGrad.addColorStop(0, charging ? 'rgba(192, 132, 252, 0.55)' : 'rgba(245, 158, 11, 0.35)');
        coreGrad.addColorStop(1, charging ? 'rgba(245, 208, 254, 0.85)' : 'rgba(253, 224, 71, 0.65)');
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.roundRect(-2.2 * sf, -8 * sf - barH, 4.4 * sf, barH, 2 * sf);
        ctx.fill();
      }

      ctx.strokeStyle = charging ? '#e879f9' : energyFrac > 0.25 ? '#fbbf24' : '#f87171';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, lanternY, 17 * sf, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * energyFrac);
      ctx.stroke();

      ctx.strokeStyle = ready ? '#fde047' : 'rgba(251, 191, 36, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, lanternY, 13 * sf, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, charge));
      ctx.stroke();

      if (charging && ba >= 1) {
        const climb = (t * 0.95 + id) % 1;
        const ringY = (-6 - climb * 64) * sf;
        const ringW = (17 - climb * 9) * sf;
        ctx.save();
        ctx.strokeStyle = `rgba(245, 208, 254, ${Math.sin(climb * Math.PI) * 0.85})`;
        ctx.lineWidth = 2.0 * sf;
        ctx.beginPath();
        ctx.ellipse(0, ringY, ringW, 3.2 * sf, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        for (let i = 0; i < 8; i++) {
          const prog = (t * 1.3 + i * 0.125 + id) % 1;
          const swirlAngle = prog * Math.PI * 4 + i * 0.785;
          const rDist = (1 - prog * 0.65) * 26 * sf;
          const px = Math.cos(swirlAngle) * rDist;
          const py = lanternY + Math.sin(swirlAngle) * rDist * 0.45;
          ctx.globalAlpha = alpha * Math.sin(prog * Math.PI) * 0.95;
          ctx.fillStyle = i % 2 === 0 ? '#f0abfc' : '#fde047';
          ctx.beginPath();
          ctx.arc(px, py, 2.1 * sf, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = alpha;
        ctx.font = '900 9px Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f5d0fe';
        ctx.fillText(energy >= 99.5 ? '⚡ 100% CHARGED' : `🔮 ${Math.round(energy)}%`, 0, -104 * sf);
      } else if (outOfDome && ba >= 1) {
        ctx.globalAlpha = alpha;
        ctx.font = '800 8.5px Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fca5a5';
        ctx.fillText(`⚠️ OUT OF DOME (${Math.round(energy)}%)`, 0, -104 * sf);
      } else if (!hasPower && ba >= 1) {
        ctx.globalAlpha = alpha;
        ctx.font = '800 8.5px Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fca5a5';
        ctx.fillText('LOW ENERGY (0%)', 0, -104 * sf);
      }

      ctx.restore();
    }

    function drawSpires() {
      if (!state || state.view !== 'burrow') return;
      const base = layout.surfaceHeight - 2;
      const sf = treeScale();
      const sanctF = sanctuaryFactor();

      (state.spires || []).forEach(spire => {
        const dragging = state.spireDrag && state.spireDrag.spire === spire;
        const x = dragging ? state.spireDrag.px : layout.gridLeft + spire.x * layout.tileW;
        const charge = 1 - Math.min(1, (spire.cd || 0) / SPIRE_INTERVAL);
        const en = spire.energy === undefined ? 100 : spire.energy;
        const inside = sanctF > 0.15 && sanctuaryZoneHit(x);
        const outOfDome = sanctF > 0.15 && !inside && state.trees.length > 0;

        if (inside && state.trees.length) {
          const nearestTree = state.trees.reduce((best, tr) => {
            const tx = layout.gridLeft + tr.x * layout.tileW;
            return Math.abs(tx - x) < Math.abs((layout.gridLeft + best.x * layout.tileW) - x) ? tr : best;
          }, state.trees[0]);
          const tx = layout.gridLeft + nearestTree.x * layout.tileW;
          const ty = base - 46 * sf;
          const sy = base - 69 * sf;
          const cx = (tx + x) * 0.5;
          const cy = Math.min(ty, sy) - 26 * sf;

          ctx.save();
          ctx.globalAlpha = sanctF * 0.92;

          ctx.strokeStyle = 'rgba(192, 132, 252, 0.28)';
          ctx.lineWidth = 8 * sf;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.quadraticCurveTo(cx, cy, x, sy);
          ctx.stroke();

          const steps = 28;
          for (let strand = 0; strand < 2; strand++) {
            ctx.beginPath();
            for (let sIdx = 0; sIdx <= steps; sIdx++) {
              const u = sIdx / steps;
              const bx = (1 - u) * (1 - u) * tx + 2 * (1 - u) * u * cx + u * u * x;
              const by = (1 - u) * (1 - u) * ty + 2 * (1 - u) * u * cy + u * u * sy;
              const env = Math.sin(u * Math.PI);
              const wave = Math.sin(u * 14 - state.time * 6 + strand * Math.PI) * 5.5 * sf * env;
              if (sIdx === 0) ctx.moveTo(bx, by + wave);
              else ctx.lineTo(bx, by + wave);
            }
            ctx.strokeStyle = strand === 0 ? 'rgba(245, 208, 254, 0.9)' : 'rgba(253, 224, 71, 0.85)';
            ctx.lineWidth = 1.7 * sf;
            ctx.stroke();
          }

          for (let p = 0; p < 4; p++) {
            const u = (state.time * 0.85 + p * 0.25) % 1;
            const bx = (1 - u) * (1 - u) * tx + 2 * (1 - u) * u * cx + u * u * x;
            const by = (1 - u) * (1 - u) * ty + 2 * (1 - u) * u * cy + u * u * sy;

            ctx.fillStyle = 'rgba(232, 121, 249, 0.45)';
            ctx.beginPath();
            ctx.arc(bx, by, 5.2 * sf, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(bx, by, 2.2 * sf, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.restore();
        }

        drawLookoutSpire(x, base, sf, charge, dragging ? 0.8 : 1, spire.id, spire.buildAnim ?? 1, spire.radarPulse || 0, en, inside, outOfDome);
      });

      if (state.tool === 'spire' && (state.spires || []).length < MAX_SPIRES && state.hoverPos && state.hoverPos.y < layout.surfaceHeight + 12) {
        const col = Math.floor((state.hoverPos.x - layout.gridLeft) / layout.tileW);
        if (col >= 0 && col < COLS) {
          const ok = !spireValidCol(col, null);
          const gx = layout.gridLeft + (col + 0.5) * layout.tileW;
          const inRange = state.trees.length > 0 && sanctuaryZoneHit(gx);
          drawLookoutSpire(gx, base, sf, 1, ok ? 0.48 : 0.18, 0.3, 1, 0, 100, ok && inRange, ok && !inRange);
        }
      }
    }

    function openSpireMenu(clientX, clientY, spire) {
      if (!state || !state.running || state.paused || state.view !== 'burrow' || !spire) return false;
      const menu = document.getElementById('room-menu');
      if (!menu) return false;
      menuCtx = null;
      const rf = Math.floor(SPIRE_COST.food / 2), rd = Math.floor(SPIRE_COST.dirt / 2);
      const cd = spire.cd || 0;
      const en = Math.round(spire.energy === undefined ? 100 : spire.energy);
      const sx = layout.gridLeft + spire.x * layout.tileW;
      const inRange = state.trees.length > 0 && sanctuaryZoneHit(sx);
      const rCols = getSpireRadarRangeCols(spire);
      menu.innerHTML = `<div class="rm-title">🗼 Stone Lookout Spire (Energy: ${en}%)</div>
        <div class="rm-sub">Auto-alarms predators within ${rCols} cols. Recharges during purple sky <b>only inside a tree dome</b> (${inRange ? '✅ in dome' : '⚠️ outside dome'}). ${en <= 0 ? 'Out of energy!' : cd > 0 ? `Cooldown: ${Math.ceil(cd)}s.` : 'Armed.'}</div>
        <button type="button" class="rm-cancel" id="rm-remove">🗑️ Dismantle spire (+${rf}🌾 +${rd}🧱)</button>
        <button type="button" class="rm-cancel" id="rm-cancel">Close</button>`;
      menu.classList.add('show');
      const mw = menu.offsetWidth, mh = menu.offsetHeight;
      menu.style.left = Math.max(8, Math.min(window.innerWidth - mw - 8, clientX - mw / 2)) + 'px';
      menu.style.top = Math.max(8, Math.min(window.innerHeight - mh - 8, clientY - mh - 12 < 8 ? clientY + 12 : clientY - mh - 12)) + 'px';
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
        state.spires = state.spires.filter(s => s !== spire);
        state.food += rf; state.dirt += rd;
        addPopup(`Removed 🗼 (+${rf}🌾 +${rd}🧱)`, layout.gridLeft + spire.x * layout.tileW, layout.surfaceHeight - 30, '#fde68a');
        sfx.playBuild();
        updateHUD();
      });
      return true;
    }

    // ---- Sentinel "shoo" arrows: one colour per predator type ----
    const ALARM_COLORS = { hawk: '#fbbf24', coyote: '#fb923c', human: '#38bdf8' };
    const ALARM_ICONS = { hawk: '🦅', coyote: '🐺', human: '🧍' };
    function sentinelScreenPos() {
      const sn = state.dogs.find(d => d.role === 'sentinel');
      if (!sn) return { x: layout.width * 0.5, y: layout.surfaceHeight - 40 };
      const x = layout.gridLeft + sn.x * layout.tileW;
      const y = (sn.y < 0 ? layout.surfaceHeight + sn.y * 55 : layout.gridTop + sn.y * layout.tileH) - 22;
      return { x, y };
    }
    function fireShooArrows(species, targets, isDouble) {
      if (!targets.length) return;
      const src = sentinelScreenPos();
      const color = ALARM_COLORS[species] || '#ffffff';
      const per = isDouble ? 5 : 3;
      state.arrows = state.arrows || [];
      targets.forEach((p, ti) => {
        for (let i = 0; i < per; i++) {
          state.arrows.push({
            x: src.x, y: src.y, sx: src.x, sy: src.y, angle: 0,
            pid: p.id, species, color,
            tx: p.x, ty: p.species === 'hawk' ? p.y : layout.surfaceHeight - 22,
            delay: i * 0.09 + ti * 0.04,
            t: 0, dur: 0.5 + Math.random() * 0.12,
            arc: (species === 'hawk' ? -38 : species === 'coyote' ? -12 : -26) + (Math.random() - 0.5) * 14,
            trail: [], hit: false
          });
        }
      });
      state.shoo = { t: 0.95, max: 0.95, color, dir: targets[0].x >= src.x ? 1 : -1, species };
      addPopup(`${ALARM_ICONS[species] || ''} SHOO!`, src.x, src.y - 18, color);
    }
    function updateArrows(dt) {
      if (!state) return;
      if (state.shoo && state.shoo.t > 0) state.shoo.t = Math.max(0, state.shoo.t - dt);
      if (!state.arrows || !state.arrows.length) return;
      state.arrows.forEach(a => {
        if (a.delay > 0) { a.delay -= dt; return; }
        const pred = state.predators.find(p => p.id === a.pid);
        if (pred) { a.tx = pred.x; a.ty = pred.species === 'hawk' ? pred.y : layout.surfaceHeight - 22; }
        a.t += dt / a.dur;
        const t = Math.min(1, a.t);
        const nx = a.sx + (a.tx - a.sx) * t;
        const ny = a.sy + (a.ty - a.sy) * t + Math.sin(t * Math.PI) * a.arc;
        if (Math.hypot(nx - a.x, ny - a.y) > 0.5) a.angle = Math.atan2(ny - a.y, nx - a.x);
        a.trail.push({ x: a.x, y: a.y });
        if (a.trail.length > 6) a.trail.shift();
        a.x = nx; a.y = ny;
        if (a.hitWitch && state.witchCycle && state.witchCycle.witch) {
          a.tx = state.witchCycle.witch.x;
          a.ty = state.witchCycle.witch.y;
        }
        if (a.t >= 1 && !a.hit) {
          a.hit = true;
          spawnParticles(a.x, a.y, [a.color, '#ffffff'], a.scare ? 14 : 6, 0.7);
          if (a.hitWitch) damageWitch(1);
          if (a.scare) {
            const pr = state.predators.find(p => p.id === a.pid);
            if (pr && !pr.scared) {
              pr.scared = true;
              pr.alarmed = true;
              pr.vx = -pr.vx * 2.2;
              addPopup('✨ Predator banished!', a.x, Math.min(a.y, layout.surfaceHeight - 30), TREE_COLOR);
              gain(3, 0);
            }
          }
        }
      });
      state.arrows = state.arrows.filter(a => !a.hit);
    }
    function drawShooArrows() {
      if (!state.arrows) return;
      state.arrows.forEach(a => {
        if (a.delay > 0) return;
        ctx.save();
        a.trail.forEach((pt, i) => {
          ctx.globalAlpha = ((i + 1) / (a.trail.length + 1)) * 0.5;
          ctx.fillStyle = a.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 1.2 + i * 0.35, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.globalAlpha = 1;
        ctx.translate(a.x, a.y);
        ctx.rotate(a.angle);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (const pass of [0, 1]) {
          ctx.strokeStyle = pass === 0 ? 'rgba(0,0,0,0.65)' : a.color;
          ctx.fillStyle = pass === 0 ? 'rgba(0,0,0,0.65)' : a.color;
          ctx.lineWidth = pass === 0 ? 4 : 2.2;
          ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(2, 0); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(-17, -3.5); ctx.moveTo(-13, 0); ctx.lineTo(-17, 3.5); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(1, -4.5); ctx.lineTo(1, 4.5); ctx.closePath();
          if (pass === 0) ctx.stroke(); else ctx.fill();
        }
        ctx.restore();
      });
    }

    function triggerAlarm(species) {
      if (!state || !state.running || state.paused) return;
      const now = performance.now();
      const isDoubleTap = state.lastAlarm.type === species && (now - state.lastAlarm.time) < 950;
      state.lastAlarm = { type: species, time: now };

      const sentinel = state.dogs.find(d => d.role === 'sentinel') || state.dogs[0];
      const sx = sentinel ? layout.gridLeft + sentinel.x * layout.tileW : layout.width * 0.5;
      const sy = layout.surfaceHeight - 14;

      const ringColor = species === 'hawk' ? '#fbbf24' : species === 'coyote' ? '#fb923c' : '#38bdf8';
      state.sonarRings.push({ x: sx, y: sy, radius: 8, maxRadius: isDoubleTap ? 240 : 165, color: ringColor, alpha: 0.95 });

      const activePreds = state.predators.filter(p => !p.scared);
      const matching = activePreds.filter(p => p.species === species);

      if (matching.length > 0) {
        sfx.playAlarm(species, isDoubleTap);
        fireShooArrows(species, matching, isDoubleTap);
        const { listen } = getRoomCounts(false);
        const hideDuration = listen > 0 ? 3.2 : 5.5;

        state.dogs.forEach(d => {
          if (d.role === 'forager') {
            if (state.sealed) { if (d.lock === 'in') d.hideTimer = 9999; return; }
            d.state = 'hiding';
            d.hideTimer = hideDuration;
          }
        });

        matching.forEach(p => {
          p.alarmed = true;
          p.scared = true;
          p.vx = -p.vx * (isDoubleTap ? 2.6 : 1.9);
        });

        state.streak += 1;
        if (state.stats) state.stats.alarms = (state.stats.alarms || 0) + 1;
        gain(isDoubleTap ? 10 : 5, isDoubleTap ? 2 : 1);
        if (state.tutorial) state.tutorial.alarmedCount += 1;
        const foodBonus = scaled(isDoubleTap ? 5 : 2);
        state.food += foodBonus;
        state.townPopulation += isDoubleTap ? 14 : 5;

        const label = isDoubleTap
          ? `🎯 CRITICAL CALL: ${species.toUpperCase()} (${matching[0].trait})! +${foodBonus}🌾`
          : `📣 ${species.toUpperCase()}! Pups dive to burrow! +${foodBonus}🌾`;
        addPopup(label, sx, sy - 22, isDoubleTap ? '#fde047' : '#86efac');
      } else {
        sfx.playAlarm(species, false);
        state.streak = 0;
        const wrongPred = activePreds[0];
        const hint = wrongPred
          ? `⚠️ Wrong Call! That's a ${wrongPred.species.toUpperCase()}!`
          : '⚠️ False Alarm! No predator spotted';
        addPopup(hint, sx, sy - 22, '#fca5a5');
      }

      updateHUD();
      checkTutorialProgress();
    }

    // ---- Dark Witch Sky, Witch Boss, Ghost Pups & Talisman Books ----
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
      if (typeof sfx !== 'undefined' && sfx.playWitchHit) sfx.playWitchHit();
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
        if (typeof sfx !== 'undefined' && sfx.playMilestone) sfx.playMilestone();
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
          if (typeof sfx !== 'undefined' && sfx.playWitchSkyStart) sfx.playWitchSkyStart();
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
            if (typeof sfx !== 'undefined' && sfx.playGhostSummon) sfx.playGhostSummon();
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
          ctx.save();
          ctx.strokeStyle = '#e879f9';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(w.x, w.y + 4);
          ctx.lineTo((w.x + vx) * 0.5 + 8, (w.y + vy) * 0.5 - 6);
          ctx.lineTo(vx, vy - 8);
          ctx.stroke();
          ctx.restore();
          if (typeof sfx !== 'undefined' && sfx.playWitchHex) sfx.playWitchHex();
          spawnParticles(vx, vy, ['#c084fc', '#ef4444', '#ffffff'], 14, 0.9);
          addPopup('⚡ Witch hexed an exposed pup!', vx, vy - 18, '#f87171');
          state.dogs = state.dogs.filter(d => d.id !== victim.id);
          recordPupDeath();
          state.streak = 0;
        }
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

        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 3.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-22, 10);
        ctx.lineTo(19, 6);
        ctx.stroke();

        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(-19, 8.2, 2.2, 3.4);

        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.moveTo(-21, 10);
        ctx.lineTo(-31, 5.5);
        ctx.lineTo(-28, 10.5);
        ctx.lineTo(-32, 14.5);
        ctx.lineTo(-21, 11.5);
        ctx.closePath();
        ctx.fill();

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

        ctx.fillStyle = w.hitFlash > 0 ? '#ffffff' : '#f3e8ff';
        ctx.beginPath();
        ctx.arc(2, -9.5, 4.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(4.2, -9.8, 1.35, 0, Math.PI * 2);
        ctx.fill();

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

        ctx.fillStyle = '#bae6fd';
        ctx.beginPath();
        ctx.ellipse(-4.5, -11.5, 1.8, 2.6, -0.25, 0, Math.PI * 2);
        ctx.ellipse(2.5, -11.5, 1.8, 2.6, 0.25, 0, Math.PI * 2);
        ctx.fill();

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
    window.drawWitchAndGhosts = drawWitchAndGhosts;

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

          const wardGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, Math.min(layout.tileW, layout.tileH) * 0.48 * pulse);
          wardGlow.addColorStop(0, 'rgba(253, 224, 71, 0.42)');
          wardGlow.addColorStop(0.65, 'rgba(245, 158, 11, 0.16)');
          wardGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
          ctx.fillStyle = wardGlow;
          ctx.beginPath();
          ctx.arc(0, 0, Math.min(layout.tileW, layout.tileH) * 0.48 * pulse, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#7f1d1d';
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.roundRect(-bw * 0.5, -bh * 0.5, bw, bh, 2.5);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#fef3c7';
          ctx.fillRect(bw * 0.5 - 2.4, -bh * 0.5 + 1.5, 1.5, bh - 3);

          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(-0.8, 0, 2.4 * pulse, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
        }
      }
    }
  window.drawTalismans = drawTalismans;

  }