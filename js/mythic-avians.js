// ============================================================================
// 4-FLOOR BIRD ROOST, GLOWING NEST INCUBATORS, 4 MYTHICAL BIRDS & FUSION
// ============================================================================
(function installMythicAvians() {
  const MAX_INCUBATORS = 4;
  const FUSION_WRAP_SEC = 9.0;

  const EGG_SPECS = {
    silver: {
      key: "silver",
      name: "Silver Egg",
      birdName: "Alicanto",
      costDiamonds: 20,
      hatchSec: 18,
      targetSpecies: "coyote",
      floor: 0,
      shellFill: "#e2e8f0",
      shellStroke: "#94a3b8",
      glow: "#f8fafc",
      badge: "🥈",
    },
    gold: {
      key: "gold",
      name: "Gold Egg",
      birdName: "Caladrius",
      costDiamonds: 60,
      hatchSec: 36,
      targetSpecies: "hawk",
      floor: 1,
      shellFill: "#facc15",
      shellStroke: "#ca8a04",
      glow: "#fef08a",
      badge: "🥇",
    },
    diamond: {
      key: "diamond",
      name: "Diamond Egg",
      birdName: "Huma",
      costDiamonds: 80,
      hatchSec: 66,
      targetSpecies: "human",
      floor: 2,
      shellFill: "#bae6fd",
      shellStroke: "#38bdf8",
      glow: "#e0f2fe",
      badge: "💎",
    },
    mythic: {
      key: "mythic",
      name: "Mythic Egg",
      birdName: "Zhar-ptitsa",
      costDiamonds: 100,
      hatchSec: 120,
      targetSpecies: "owl",
      floor: 3,
      shellFill: "#f97316",
      shellStroke: "#ef4444",
      glow: "#fde047",
      badge: "🔥",
    },
  };

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  function ensureAvianState() {
    if (!state) return null;
    if (!state.avianSystem) {
      state.avianSystem = {
        clock: 0,
        roostCol: 2,
        incubators: [], // { id, r, c, eggType, progress, hatchedBird }
        birds: [],      // { type, name, targetSpecies, floor, x, y, vx, dir, attackCd, state, wrapAngle }
        fusion: null,   // { active, timer, dur, phase } // "approach" | "wrapping"
        selectedEggType: "silver",
      };
    }
    if (!Array.isArray(state.avianSystem.incubators)) state.avianSystem.incubators = [];
    if (!Array.isArray(state.avianSystem.birds)) state.avianSystem.birds = [];
    if (!state.avianSystem.selectedEggType) state.avianSystem.selectedEggType = "silver";
    return state.avianSystem;
  }

  function getRoostBounds() {
    const av = ensureAvianState();
    const col = clamp(av ? av.roostCol : 2, 0, COLS - 1);
    const draggingPx = av && av.roostDrag ? av.roostDrag.px : null;
    const x = typeof draggingPx === "number"
      ? draggingPx
      : layout.gridLeft + (col + 0.5) * layout.tileW;
    const baseY = layout.surfaceHeight - 2;
    const floorH = Math.max(14, Math.min(20, layout.tileH * 0.44));
    const totalH = floorH * 4;
    const width = Math.max(44, layout.tileW * 1.45);
    return { x, baseY, floorH, totalH, width, col };
  }

  function roostValidCol(col) {
    if (col < 0 || col >= COLS) return "Out of bounds";
    if (state.grid && state.grid[0] && state.grid[0][col] === 1) {
      return "Cannot place roost over a burrow hole";
    }
    if (Array.isArray(state.entrances) && state.entrances.some((e) => Math.abs(e.col - col) <= 1)) {
      return "Keep at least 2 cols from burrow holes";
    }
    const center = col + 0.5;
    if (Array.isArray(state.trees) && state.trees.some((t) => Math.abs(t.x - center) < 1.8)) {
      return "Too close to a Magical Tree";
    }
    if (Array.isArray(state.spires) && state.spires.some((s) => Math.abs(s.x - center) < 1.8)) {
      return "Too close to a Lookout Spire";
    }
    if (Array.isArray(state.condensers) && state.condensers.some((c) => Math.abs(c.x - center) < 1.6)) {
      return "Too close to Starlight Condenser";
    }
    if (Array.isArray(state.sundials) && state.sundials.some((d) => Math.abs(d.x - center) < 1.6)) {
      return "Too close to Sun-Dial Beacon";
    }
    return null;
  }

  function getFloorAnchor(floorIndex) {
    const rb = getRoostBounds();
    const idx = clamp(floorIndex, 0, 3);
    // Floor 0 is bottom floor, Floor 3 is top floor
    const y = rb.baseY - (idx + 0.5) * rb.floorH;
    return { x: rb.x, y, floorH: rb.floorH, width: rb.width };
  }

  // True when ALL attacking structures (Trees & Spires) are drained or locked (witch/owl)
  function areAllAttackingStructuresUnavailable() {
    const trees = Array.isArray(state.trees) ? state.trees : [];
    const spires = Array.isArray(state.spires) ? state.spires : [];
    const all = [...trees, ...spires];
    if (all.length === 0) return true;

    return all.every((obj) => {
      if (!obj) return true;
      const locked = !!(obj.witchLocked || obj.owlLocked);
      const drained =
        (typeof obj.magicPower === "number" && obj.magicPower <= 0) ||
        (typeof obj.energy === "number" && obj.energy <= 0);
      return locked || drained;
    });
  }

  function hasAllFourBirds() {
    const av = ensureAvianState();
    if (!av) return false;
    const present = new Set(av.birds.map((b) => b.type));
    return ["silver", "gold", "diamond", "mythic"].every((k) => present.has(k));
  }

  function spawnBirdFromEgg(av, eggType, fromX, fromY) {
    const spec = EGG_SPECS[eggType];
    if (!spec) return;
    if (av.birds.some((b) => b.type === eggType)) return;

    const anchor = getFloorAnchor(spec.floor);
    av.birds.push({
      type: spec.key,
      name: spec.birdName,
      targetSpecies: spec.targetSpecies,
      floor: spec.floor,
      x: fromX ?? anchor.x,
      y: fromY ?? anchor.y,
      vx: 0,
      dir: 1,
      attackCd: 0,
      status: "roosting", // "roosting" | "attacking" | "fusing"
      targetObj: null,
      wingPhase: Math.random() * Math.PI * 2,
    });

    if (typeof sfx !== "undefined" && sfx.playMilestone) sfx.playMilestone();
    if (typeof spawnParticles === "function") {
      spawnParticles(anchor.x, anchor.y, [spec.glow, spec.shellFill, "#ffffff"], 22, 0.95);
    }
    if (typeof addPopup === "function") {
      addPopup(`${spec.badge} ${spec.birdName} hatched!`, anchor.x, anchor.y - 16, spec.glow);
    }
    if (typeof toast === "function") {
      toast(`${spec.badge} ${spec.birdName} hatched and took its floor in the 4-floor Bird Roost!`, 4000);
    }
    if (typeof updateHUD === "function") updateHUD();
  }

  function placeIncubatorAndEgg(row, col, eggType = null) {
    const av = ensureAvianState();
    if (!av || !state || !state.running || state.paused) return false;
    const typeKey = eggType || av.selectedEggType || "silver";
    const spec = EGG_SPECS[typeKey] || EGG_SPECS.silver;

    if (row < 1 || row >= ROWS || col < 0 || col >= COLS) {
      addPopup("Incubator must be underground!", layout.width * 0.5, layout.gridTop + 20, "#fca5a5");
      return false;
    }
    if (state.grid[row][col] !== 1 || state.rooms[row][col]) {
      addPopup("Dig an empty tunnel tile first!", layout.gridLeft + (col + 0.5) * layout.tileW, layout.gridTop + (row + 0.5) * layout.tileH, "#fca5a5");
      return false;
    }
    if (av.incubators.some((inc) => inc.r === row && inc.c === col)) {
      addPopup("Nest already here!", layout.gridLeft + (col + 0.5) * layout.tileW, layout.gridTop + (row + 0.5) * layout.tileH, "#fca5a5");
      return false;
    }
    const alreadyOwned =
      av.incubators.some((inc) => inc.eggType === spec.key) ||
      av.birds.some((b) => b.type === spec.key);
    if (alreadyOwned) {
      addPopup(`${spec.birdName} already owned or incubating!`, layout.gridLeft + (col + 0.5) * layout.tileW, layout.gridTop + (row + 0.5) * layout.tileH, "#fca5a5");
      return false;
    }
    if (av.incubators.length >= MAX_INCUBATORS) {
      addPopup(`Max ${MAX_INCUBATORS} Incubators!`, layout.gridLeft + (col + 0.5) * layout.tileW, layout.gridTop + (row + 0.5) * layout.tileH, "#fca5a5");
      return false;
    }
    if ((state.diamonds || 0) < spec.costDiamonds) {
      addPopup(`Need ${spec.costDiamonds}💎 for ${spec.name}!`, layout.gridLeft + (col + 0.5) * layout.tileW, layout.gridTop + (row + 0.5) * layout.tileH, "#fca5a5");
      return false;
    }

    state.diamonds -= spec.costDiamonds;
    av.incubators.push({
      id: Date.now() + Math.random(),
      r: row,
      c: col,
      eggType: spec.key,
      elapsed: 0,
      hatchSec: spec.hatchSec,
      hatched: false,
    });

    // Advance selection to the next egg type not yet incubated/hatched
    const nextAvailable = ["silver", "gold", "diamond", "mythic"].find(
      (k) => !av.incubators.some((inc) => inc.eggType === k) && !av.birds.some((b) => b.type === k)
    );
    av.selectedEggType = nextAvailable || null;
    if (typeof syncEggButtonsUI === "function") syncEggButtonsUI();
    if (typeof saveAvianState === "function") saveAvianState();

    const px = layout.gridLeft + (col + 0.5) * layout.tileW;
    const py = layout.gridTop + (row + 0.5) * layout.tileH;
    if (typeof sfx !== "undefined" && sfx.playBuild) sfx.playBuild();
    if (typeof spawnParticles === "function") {
      spawnParticles(px, py, [spec.glow, spec.shellFill, "#fde047"], 18, 0.85);
    }
    if (typeof addPopup === "function") {
      addPopup(`🪺 ${spec.name} (-${spec.costDiamonds}💎 · ${spec.hatchSec}s)`, px, py - 14, spec.glow);
    }
    if (typeof updateHUD === "function") updateHUD();
    return true;
  }

  function findTargetForBird(bird) {
    if (!bird || !state) return null;
    const targetKind = (EGG_SPECS[bird.type] && EGG_SPECS[bird.type].targetSpecies) || bird.targetSpecies;
    if (targetKind === "coyote") {
      return (state.predators || []).find((p) => p && !p.scared && p.species === "coyote") || null;
    }
    if (targetKind === "hawk") {
      return (state.predators || []).find((p) => p && !p.scared && p.species === "hawk") || null;
    }
    if (targetKind === "human") {
      return (state.predators || []).find((p) => p && !p.scared && p.species === "human") || null;
    }
    if (bird.targetSpecies === "owl") {
      const oc = state.barnOwlCycle;
      if (oc && oc.active && oc.owl && oc.owl.hp > 0) {
        return { isOwl: true, x: oc.owl.x, y: oc.owl.y, owl: oc.owl };
      }
      return null;
    }
    return null;
  }

  function applyBirdStrike(bird, target) {
    if (!bird || !target) return;
    if (target.isOwl && typeof damageBarnOwl === "function") {
      damageBarnOwl(2, target.x, target.y);
      return;
    }
    target.scared = true;
    target.alarmed = true;
    target.vx = -(target.vx || 24) * 2.1;
    if (typeof spawnParticles === "function") {
      spawnParticles(target.x, target.y, ["#fde047", "#ffffff", "#fb923c"], 14, 0.8);
    }
    if (typeof addPopup === "function") {
      addPopup(`⚡ ${bird.name} struck ${bird.targetSpecies}!`, target.x, Math.min(target.y - 10, layout.surfaceHeight - 28), "#fde047");
    }
  }

  function finishWitchSkyByFusion() {
    const wc = state && state.witchCycle;
    if (!wc || !wc.active) return;

    const wx = wc.witch ? wc.witch.x : layout.width * 0.5;
    const wy = wc.witch ? wc.witch.y : 50;

    wc.active = false;
    wc.timeLeft = 0;
    wc.witch = null;
    wc.ghosts = [];
    wc.ghostSummoned = false;
    wc.lockTarget = null;
    wc.summon = null;
    wc.summonDone = false;
    wc.cycleDeaths = 0;
    wc.pendingTimer = 0;
    wc.warned10s = false;
    wc.witchEndAt = state.time || 0;

    if (state.stats) state.stats.witchKills = (state.stats.witchKills || 0) + 1;
    if (typeof sfx !== "undefined" && sfx.playMilestone) sfx.playMilestone();
    if (typeof spawnParticles === "function") {
      spawnParticles(wx, wy, ["#fde047", "#67e8f9", "#fb923c", "#ffffff"], 34, 1.25);
    }
    if (typeof addPopup === "function") {
      addPopup("✨ 4 Mythical Birds Vanquished the Witch!", wx, wy - 18, "#fde047");
    }
    if (typeof toast === "function") {
      toast("✨ Alicanto, Caladrius, Huma & Zhar-ptitsa united for 9s, vanquished the Witch, and ended her sky!", 5000);
    }
    if (typeof updateHUD === "function") updateHUD();
  }

  function updateIncubators(dt, av) {
    av.incubators.forEach((inc) => {
      if (inc.hatched) return;
      inc.elapsed += dt;
      if (inc.elapsed >= inc.hatchSec) {
        inc.hatched = true;
        const px = layout.gridLeft + (inc.c + 0.5) * layout.tileW;
        const py = layout.gridTop + (inc.r + 0.5) * layout.tileH;
        spawnBirdFromEgg(av, inc.eggType, px, py);
      }
    });
  }

  function updateFusion(dt, av) {
    const wc = state && state.witchCycle;
    const witchReadyForFusion = !!(
      wc &&
      wc.active &&
      wc.witch &&
      wc.witch.hp > 0 &&
      Array.isArray(wc.ghosts) &&
      wc.ghosts.length >= 1
    );

    if (!witchReadyForFusion) {
      if (av.fusion) av.fusion = null;
      return;
    }

    if (!hasAllFourBirds()) return;

    if (!av.fusion) {
      av.fusion = {
        active: true,
        phase: "approach", // "approach" | "wrapping"
        timer: 0,
        wrapDur: FUSION_WRAP_SEC,
        wrapAngle: 0,
      };
      if (typeof toast === "function") {
        toast("✨ All 4 Mythical Birds unite to wrap around the Witch for 9s!", 4200);
      }
    }

    const fus = av.fusion;
    const wx = wc.witch.x;
    const wy = wc.witch.y;

    if (fus.phase === "approach") {
      let allArrived = true;
      av.birds.forEach((b, idx) => {
        b.status = "fusing";
        const ang = (idx * Math.PI) / 2;
        const tx = wx + Math.cos(ang) * 26;
        const ty = wy + Math.sin(ang) * 18;
        const dx = tx - b.x;
        const dy = ty - b.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 6) {
          allArrived = false;
          const step = Math.min(dist, 140 * dt);
          b.x += (dx / dist) * step;
          b.y += (dy / dist) * step;
          if (Math.abs(dx) > 1) b.dir = dx >= 0 ? 1 : -1;
        } else {
          b.x = tx;
          b.y = ty;
        }
        b.wingPhase += dt * 11;
      });

      if (allArrived) {
        fus.phase = "wrapping";
        fus.timer = 0;
      }
    } else if (fus.phase === "wrapping") {
      fus.timer += dt;
      fus.wrapAngle += dt * 4.4;

      av.birds.forEach((b, idx) => {
        b.status = "fusing";
        const a = fus.wrapAngle + (idx * Math.PI) / 2;
        const rx = 28 + Math.sin(fus.timer * 3 + idx) * 3;
        const ry = 18 + Math.cos(fus.timer * 2.5 + idx) * 2.5;
        const nx = wx + Math.cos(a) * rx;
        const ny = wy + Math.sin(a) * ry;
        b.dir = Math.cos(a + Math.PI / 2) >= 0 ? 1 : -1;
        b.x = nx;
        b.y = ny;
        b.wingPhase += dt * 13;
      });

      if (Math.random() < dt * 14) {
        if (typeof spawnParticles === "function") {
          spawnParticles(wx + (Math.random() - 0.5) * 30, wy + (Math.random() - 0.5) * 20, ["#fde047", "#67e8f9", "#f97316", "#ffffff"], 2, 0.7);
        }
      }

      if (fus.timer >= fus.wrapDur) {
        av.fusion = null;
        av.birds.forEach((b) => {
          b.status = "roosting";
        });
        finishWitchSkyByFusion();
      }
    }
  }

  function updateBirds(dt, av) {
    if (av.fusion && av.fusion.active) return;

    const allAttackingUnavailable = areAllAttackingStructuresUnavailable();

    av.birds.forEach((bird) => {
      bird.wingPhase += dt * 5.5;
      bird.attackCd = Math.max(0, (bird.attackCd || 0) - dt);
      const anchor = getFloorAnchor(bird.floor);

      if (!allAttackingUnavailable) {
        // Chill on their assigned floor in the 4-floor roost
        bird.status = "roosting";
        bird.targetObj = null;
        const dx = anchor.x - bird.x;
        const dy = anchor.y - bird.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1) {
          const step = Math.min(dist, 95 * dt);
          bird.x += (dx / dist) * step;
          bird.y += (dy / dist) * step;
          if (Math.abs(dx) > 1) bird.dir = dx >= 0 ? 1 : -1;
        } else {
          bird.x = anchor.x;
          bird.y = anchor.y + Math.sin(av.clock * 2.4 + bird.floor) * 1.2;
          bird.dir = 1;
        }
        return;
      }

      // All attacking structures are drained or locked -> hunt only assigned target
      const target = findTargetForBird(bird);
      if (!target) {
        bird.status = "roosting";
        const dx = anchor.x - bird.x;
        const dy = anchor.y - bird.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1) {
          const step = Math.min(dist, 95 * dt);
          bird.x += (dx / dist) * step;
          bird.y += (dy / dist) * step;
        } else {
          bird.x = anchor.x;
          bird.y = anchor.y;
        }
        return;
      }

      bird.status = "attacking";
      const targetKind = (EGG_SPECS[bird.type] && EGG_SPECS[bird.type].targetSpecies) || bird.targetSpecies;
      const tx = target.x;
      const ty =
        targetKind === "hawk" || targetKind === "owl"
          ? (typeof target.y === "number" ? target.y : layout.surfaceHeight * 0.28)
          : layout.surfaceHeight - 14;
      const dx = tx - bird.x;
      const dy = ty - bird.y;
      const dist = Math.hypot(dx, dy);
      if (Math.abs(dx) > 2) bird.dir = dx >= 0 ? 1 : -1;

      if (dist > 18) {
        const step = Math.min(dist, 165 * dt);
        bird.x += (dx / dist) * step;
        bird.y += (dy / dist) * step;
      } else if (bird.attackCd <= 0) {
        bird.attackCd = 2.4;
        applyBirdStrike(bird, target);
      }
    });
  }

  function updateMythicAvians(dt) {
    if (!state || !state.running || state.paused) return;
    const av = ensureAvianState();
    if (!av) return;
    dt = Math.min(dt, 0.1);
    av.clock += dt;

    updateIncubators(dt, av);
    updateFusion(dt, av);
    updateBirds(dt, av);
  }

  // ---------- Drawing: 4-Floor Bird Roost ----------
  function drawFourFloorRoost() {
    const av = ensureAvianState();
    const dragging = !!(av && av.roostDrag);
    const rb = getRoostBounds();
    const { x, baseY, floorH, totalH, width } = rb;
    const left = x - width * 0.5;
    const top = baseY - totalH;

    ctx.save();
    if (dragging) {
      ctx.globalAlpha = 0.85;
      const hoverCol = clamp(Math.floor((x - layout.gridLeft) / layout.tileW), 0, COLS - 1);
      const valid = !roostValidCol(hoverCol);
      const snapX = layout.gridLeft + (hoverCol + 0.5) * layout.tileW;
      ctx.strokeStyle = valid ? "rgba(110, 231, 183, 0.85)" : "rgba(248, 113, 113, 0.85)";
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 2;
      ctx.strokeRect(snapX - width * 0.5, top, width, totalH);
      ctx.setLineDash([]);
    }
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Building shell (4 distinct floors, peaceful roost)
    const wallGrad = ctx.createLinearGradient(left, top, left + width, baseY);
    wallGrad.addColorStop(0, "#44403c");
    wallGrad.addColorStop(0.5, "#57534e");
    wallGrad.addColorStop(1, "#292524");
    ctx.fillStyle = wallGrad;
    ctx.strokeStyle = "#fde68a";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(left, top, width, totalH, 4);
    ctx.fill();
    ctx.stroke();

    // Pitched roost roof
    ctx.fillStyle = "#92400e";
    ctx.beginPath();
    ctx.moveTo(left - 5, top);
    ctx.lineTo(x, top - 11);
    ctx.lineTo(left + width + 5, top);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 4 Floors & perch bars
    for (let f = 0; f < 4; f++) {
      const fy = baseY - (f + 1) * floorH;
      if (f > 0) {
        ctx.strokeStyle = "rgba(253, 230, 138, 0.35)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(left + 2, fy);
        ctx.lineTo(left + width - 2, fy);
        ctx.stroke();
      }
      // Perch inside each floor
      const perchY = baseY - (f + 0.25) * floorH;
      ctx.strokeStyle = "#d97706";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(left + 6, perchY);
      ctx.lineTo(left + width - 6, perchY);
      ctx.stroke();
    }

    ctx.restore();
  }

  // ---------- Drawing: Glowing Nest Incubators ----------
  function drawIncubators(av) {
    if (!Array.isArray(av.incubators) || av.incubators.length === 0) return;
    const t = av.clock;

    av.incubators.forEach((inc) => {
      if (inc.hatched) return;
      const spec = EGG_SPECS[inc.eggType] || EGG_SPECS.silver;
      const cx = layout.gridLeft + (inc.c + 0.5) * layout.tileW;
      const cy = layout.gridTop + (inc.r + 0.5) * layout.tileH;
      const pulse = 0.85 + 0.15 * Math.sin(t * 3.5 + inc.id);
      const prog = clamp(inc.elapsed / Math.max(1, inc.hatchSec), 0, 1);

      ctx.save();
      ctx.translate(cx, cy);

      // Glowing nest aura
      const glowR = Math.min(layout.tileW, layout.tileH) * 0.52 * pulse;
      const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, glowR);
      glow.addColorStop(0, spec.glow + "aa");
      glow.addColorStop(0.6, spec.shellStroke + "44");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, glowR, 0, Math.PI * 2);
      ctx.fill();

      // Woven glowing nest bowl
      ctx.fillStyle = "#78350f";
      ctx.strokeStyle = spec.glow;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(0, 4, 11, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Magical egg
      ctx.fillStyle = spec.shellFill;
      ctx.strokeStyle = spec.shellStroke;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(0, -1, 5.5, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Hatch progress arc
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, -1, 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
      ctx.stroke();

      ctx.restore();
    });
  }

  // ---------- Drawing: Distinct Mythical Birds ----------
  function drawSingleMythicalBird(bird, t) {
    const flap = Math.sin(bird.wingPhase || t * 5) * 0.45;
    const dir = bird.dir || 1;

    ctx.save();
    ctx.translate(bird.x, bird.y);
    ctx.scale(dir, 1);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (bird.type === "silver") {
      // Alicanto: glowing metallic plumage, hooked beak, long legs, wide-spread wings
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-2, 5); ctx.lineTo(-3, 11);
      ctx.moveTo(2, 5); ctx.lineTo(3, 11);
      ctx.stroke();

      const wg = ctx.createLinearGradient(0, -4, -18, 4);
      wg.addColorStop(0, "#f8fafc");
      wg.addColorStop(0.6, "#94a3b8");
      wg.addColorStop(1, "#475569");
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-10, -10 - flap * 10, -18, -2 - flap * 8);
      ctx.quadraticCurveTo(-10, 6, 0, 2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.ellipse(0, 1, 7.5, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#f1f5f9";
      ctx.beginPath();
      ctx.arc(6.5, -2.5, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.moveTo(9.8, -3.5); ctx.lineTo(13, -1.5); ctx.lineTo(9.8, -0.5);
      ctx.closePath();
      ctx.fill();
    } else if (bird.type === "gold") {
      // Caladrius: spotless snow-white, slender neck, delicate poised posture
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.ellipse(0, 1, 6.8, 4.4, -0.1, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(4, -1); ctx.quadraticCurveTo(6.5, -6, 6.5, -8.5);
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3.2; ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(6.8, -9, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.moveTo(9.8, -9.5); ctx.lineTo(12.5, -8.5); ctx.lineTo(9.8, -7.8);
      ctx.closePath();
      ctx.fill();
    } else if (bird.type === "diamond") {
      // Huma: kaleidoscopic sky-teal/gold plumage, flowing tail plumes, airborne
      const tailGrad = ctx.createLinearGradient(-5, 1, -22, 4);
      tailGrad.addColorStop(0, "#38bdf8");
      tailGrad.addColorStop(0.5, "#34d399");
      tailGrad.addColorStop(1, "#fbbf24");
      ctx.strokeStyle = tailGrad;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-5, 0);
      ctx.quadraticCurveTo(-14, -4 + flap * 5, -22, 2 - flap * 4);
      ctx.stroke();

      const bodyG = ctx.createLinearGradient(0, -6, 0, 6);
      bodyG.addColorStop(0, "#38bdf8");
      bodyG.addColorStop(0.5, "#10b981");
      bodyG.addColorStop(1, "#f59e0b");
      ctx.fillStyle = bodyG;
      ctx.beginPath();
      ctx.ellipse(0, 0, 7.5, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#67e8f9";
      ctx.beginPath();
      ctx.arc(6.5, -2.5, 3.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Zhar-ptitsa / Firebird: glowing ember plumage, crown crest, fiery eye-spot tail
      const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, 16);
      aura.addColorStop(0, "rgba(253, 224, 71, 0.55)");
      aura.addColorStop(0.6, "rgba(239, 68, 68, 0.25)");
      aura.addColorStop(1, "rgba(239, 68, 68, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#f97316";
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-5, 1); ctx.quadraticCurveTo(-15, 5 + flap * 4, -21, 0);
      ctx.stroke();
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(-21, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();

      const fg = ctx.createLinearGradient(0, -7, 0, 6);
      fg.addColorStop(0, "#fde047");
      fg.addColorStop(0.55, "#f97316");
      fg.addColorStop(1, "#dc2626");
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.ellipse(0, 0, 7.8, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crest
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(5.5, -5.5); ctx.lineTo(4.5, -9.5);
      ctx.moveTo(6.5, -5.5); ctx.lineTo(7.5, -10);
      ctx.stroke();

      ctx.fillStyle = "#ffedd5";
      ctx.beginPath();
      ctx.arc(6.8, -2.5, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawMythicAvians() {
    if (!state || state.view !== "burrow") return;
    const av = ensureAvianState();
    if (!av) return;

    drawFourFloorRoost();
    drawIncubators(av);

    av.birds.forEach((bird) => {
      drawSingleMythicalBird(bird, av.clock);
    });
  }

  // Click on an empty dug tunnel while holding 'incubator' tool to place nest + selected egg
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (!state || !state.running || state.paused || state.view !== "burrow") return;
      if (typeof canvas === "undefined" || e.target !== canvas || e.button > 0) return;
      if (state.tool !== "incubator" && state.mode !== "incubator") return;
      if (typeof burrowCellAt !== "function") return;

      const cell = burrowCellAt(e.clientX, e.clientY);
      if (!cell) return;

      e.preventDefault();
      e.stopImmediatePropagation();
      const av = ensureAvianState();
      placeIncubatorAndEgg(cell.row, cell.col, av ? av.selectedEggType : "silver");
    },
    true
  );

  const AVIAN_SAVE_KEY = "prairieWatch_avianSystem_v1";

  function serializeAvianState() {
    const av = ensureAvianState();
    if (!av) return null;
    return {
      clock: av.clock || 0,
      roostCol: av.roostCol ?? 2,
      selectedEggType: av.selectedEggType || "silver",
      incubators: (av.incubators || []).map((inc) => ({
        id: inc.id,
        r: inc.r,
        c: inc.c,
        eggType: inc.eggType,
        elapsed: inc.elapsed || 0,
        hatchSec: inc.hatchSec,
        hatched: !!inc.hatched,
      })),
      birds: (av.birds || []).map((b) => ({
        type: b.type,
        name: b.name,
        targetSpecies: b.targetSpecies,
        floor: b.floor,
        x: b.x,
        y: b.y,
        vx: b.vx || 0,
        dir: b.dir || 1,
        attackCd: b.attackCd || 0,
        status: b.status || "roosting",
      })),
    };
  }

  function saveAvianState() {
    if (!state || !state.running) return;
    try {
      const snap = serializeAvianState();
      if (snap) window.localStorage.setItem(AVIAN_SAVE_KEY, JSON.stringify(snap));
    } catch (e) { /* ignore storage errors */ }
  }

  function restoreAvianState() {
    if (!state) return;
    try {
      const raw = window.localStorage.getItem(AVIAN_SAVE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return;
      const av = ensureAvianState();
      av.clock = typeof parsed.clock === "number" ? parsed.clock : 0;
      av.roostCol = typeof parsed.roostCol === "number" ? parsed.roostCol : 2;
      av.selectedEggType = EGG_SPECS[parsed.selectedEggType] ? parsed.selectedEggType : "silver";
      av.incubators = Array.isArray(parsed.incubators) ? parsed.incubators : [];
      const seenTypes = new Set();
      av.birds = (Array.isArray(parsed.birds) ? parsed.birds : []).filter((b) => {
        if (!b || !EGG_SPECS[b.type] || seenTypes.has(b.type)) return false;
        seenTypes.add(b.type);
        b.targetSpecies = EGG_SPECS[b.type].targetSpecies;
        b.name = EGG_SPECS[b.type].birdName;
        b.floor = EGG_SPECS[b.type].floor;
        return true;
      });
      av.fusion = null;
      syncEggButtonsUI();
    } catch (e) { /* ignore parse errors */ }
  }

  function isEggTypeUsed(eggKey) {
    const av = ensureAvianState();
    if (!av) return false;
    return (
      av.incubators.some((inc) => inc.eggType === eggKey) ||
      av.birds.some((b) => b.type === eggKey)
    );
  }

  function syncEggButtonsUI() {
    const av = ensureAvianState();
    if (!av || typeof document === "undefined") return;

    if (av.selectedEggType && isEggTypeUsed(av.selectedEggType)) {
      const nextOpen = ["silver", "gold", "diamond", "mythic"].find((k) => !isEggTypeUsed(k));
      av.selectedEggType = nextOpen || null;
    }

    document.querySelectorAll(".egg-pick-btn").forEach((btn) => {
      const key = btn.dataset.egg;
      const used = isEggTypeUsed(key);
      btn.disabled = used;
      btn.style.opacity = used ? "0.45" : "";
      btn.style.pointerEvents = used ? "none" : "";
      btn.classList.toggle("active", !used && av.selectedEggType === key);
    });
  }

  function incubatorAtClient(clientX, clientY) {
    const av = ensureAvianState();
    if (!av || !state || state.view !== "burrow" || typeof burrowCellAt !== "function") return null;
    const cell = burrowCellAt(clientX, clientY);
    if (!cell) return null;
    return av.incubators.find((inc) => inc.r === cell.row && inc.c === cell.col) || null;
  }

  function removeIncubator(inc) {
    if (typeof closeRoomMenu === "function") closeRoomMenu();
    const av = ensureAvianState();
    if (!av || !inc || !state || !state.running || state.paused) return;
    const idx = av.incubators.indexOf(inc);
    if (idx === -1) return;

    const spec = EGG_SPECS[inc.eggType] || EGG_SPECS.silver;
    const refundDia = inc.hatched ? 0 : Math.floor((spec.costDiamonds || 0) / 2);
    av.incubators.splice(idx, 1);
    if (refundDia > 0) {
      state.diamonds = (state.diamonds || 0) + refundDia;
    }
    if (!av.selectedEggType && !isEggTypeUsed(spec.key)) {
      av.selectedEggType = spec.key;
    }
    syncEggButtonsUI();
    saveAvianState();

    const px = layout.gridLeft + (inc.c + 0.5) * layout.tileW;
    const py = layout.gridTop + (inc.r + 0.5) * layout.tileH;
    if (typeof sfx !== "undefined" && sfx.playBuild) sfx.playBuild();
    if (typeof spawnParticles === "function") {
      spawnParticles(px, py, [spec.glow, "#94a3b8", "#ffffff"], 14, 0.8);
    }
    if (typeof addPopup === "function") {
      addPopup(
        refundDia > 0 ? `Removed Incubator (+${refundDia}💎)` : "Removed Incubator",
        px,
        py,
        "#fde68a"
      );
    }
    if (typeof updateHUD === "function") updateHUD();
  }

  function openIncubatorMenu(clientX, clientY, inc) {
    if (!state || !state.running || state.paused || !inc) return false;
    const menu = document.getElementById("room-menu");
    if (!menu) return false;
    if (typeof closeRoomMenu === "function") closeRoomMenu();

    const spec = EGG_SPECS[inc.eggType] || EGG_SPECS.silver;
    const rem = Math.max(0, (inc.hatchSec || spec.hatchSec) - (inc.elapsed || 0));
    const pct = Math.min(100, Math.round(((inc.elapsed || 0) / Math.max(1, inc.hatchSec || spec.hatchSec)) * 100));
    const refundDia = inc.hatched ? 0 : Math.floor((spec.costDiamonds || 0) / 2);

    const statusLine = inc.hatched
      ? `Hatched into <b>${spec.birdName}</b> (${spec.targetSpecies} hunter).`
      : `Incubating <b>${spec.name}</b> → <b>${spec.birdName}</b> (${pct}% · ${Math.ceil(rem)}s left). Targets <b>${spec.targetSpecies}s</b> only when attacking structures are down.`;

    menu.innerHTML = `<div class="rm-title">${spec.badge} Nest Incubator</div>
      <div class="rm-sub">${statusLine}</div>
      <button type="button" class="rm-cancel" id="rm-remove">🗑️ Remove Incubator${refundDia > 0 ? ` (+${refundDia}💎)` : ""}</button>
      <button type="button" class="rm-cancel" id="rm-cancel">Close</button>`;
    menu.classList.add("show");

    const mw = menu.offsetWidth, mh = menu.offsetHeight;
    menu.style.left = Math.max(8, Math.min(window.innerWidth - mw - 8, clientX - mw / 2)) + "px";
    menu.style.top = Math.max(8, Math.min(window.innerHeight - mh - 8, clientY - mh - 12 < 8 ? clientY + 12 : clientY - mh - 12)) + "px";

    document.getElementById("rm-cancel")?.addEventListener("click", () => {
      if (typeof closeRoomMenu === "function") closeRoomMenu();
    });

    const rmBtn = document.getElementById("rm-remove");
    let armed = false;
    rmBtn?.addEventListener("click", () => {
      if (!armed) {
        armed = true;
        rmBtn.textContent = "⚠️ Tap again to confirm removal";
        rmBtn.style.borderColor = "#ef4444";
        rmBtn.style.color = "#fecaca";
        return;
      }
      removeIncubator(inc);
    });
    return true;
  }

  function roostFloorAtClient(clientX, clientY) {
    if (!state || state.view !== "burrow" || typeof canvas === "undefined" || !canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const { x, baseY, floorH, totalH, width } = getRoostBounds();
    const padX = 8;
    const left = x - width * 0.5 - padX;
    const right = x + width * 0.5 + padX;
    const top = baseY - totalH - 12;

    if (mx < left || mx > right || my < top || my > baseY + 4) return null;
    const clampedY = clamp(my, baseY - totalH, baseY - 1);
    return clamp(Math.floor((baseY - clampedY) / floorH), 0, 3);
  }

  function birdOnFloor(floorIndex) {
    const av = ensureAvianState();
    if (!av || !Array.isArray(av.birds)) return null;
    return av.birds.find((b) => b && b.floor === floorIndex) || null;
  }

  function removeBirdOnFloor(floorIndex) {
    if (typeof closeRoomMenu === "function") closeRoomMenu();
    const av = ensureAvianState();
    if (!av || !state || !state.running || state.paused) return false;

    const bird = birdOnFloor(floorIndex);
    if (!bird) return false;

    av.birds = av.birds.filter((b) => b !== bird);
    av.incubators = av.incubators.filter((inc) => !(inc.eggType === bird.type && inc.hatched));

    if (!av.selectedEggType && !isEggTypeUsed(bird.type)) {
      av.selectedEggType = bird.type;
    }
    if (typeof syncEggButtonsUI === "function") syncEggButtonsUI();
    saveAvianState();

    const anchor = getFloorAnchor(floorIndex);
    if (typeof sfx !== "undefined" && sfx.playBuild) sfx.playBuild();
    if (typeof spawnParticles === "function") {
      spawnParticles(anchor.x, anchor.y, ["#fde68a", "#94a3b8", "#ffffff"], 14, 0.8);
    }
    if (typeof addPopup === "function") {
      addPopup(`Removed ${bird.name} (Floor ${floorIndex + 1})`, anchor.x, anchor.y - 12, "#fde68a");
    }
    if (typeof updateHUD === "function") updateHUD();
    return true;
  }

  function openRoostFloorMenu(clientX, clientY, floorIndex) {
    if (!state || !state.running || state.paused || floorIndex === null || floorIndex === undefined) return false;
    const menu = document.getElementById("room-menu");
    if (!menu) return false;
    if (typeof closeRoomMenu === "function") closeRoomMenu();

    const bird = birdOnFloor(floorIndex);
    const spec = bird ? EGG_SPECS[bird.type] : null;
    const floorNum = floorIndex + 1;

    const subText = bird
      ? `Floor ${floorNum} · <b>${bird.name}</b> (${spec ? spec.badge + " " + spec.name : bird.type}) · Targets <b>${bird.targetSpecies}s</b> when attacking structures are down.`
      : `Floor ${floorNum} of the 4-Floor Bird Roost is empty.`;

    menu.innerHTML = `<div class="rm-title">🪶 Roost Floor ${floorNum}</div>
      <div class="rm-sub">${subText}</div>
      ${bird ? `<button type="button" class="rm-cancel" id="rm-remove-bird">🗑️ Remove ${bird.name}</button>` : ""}
      <button type="button" class="rm-cancel" id="rm-cancel">Close</button>`;
    menu.classList.add("show");

    const mw = menu.offsetWidth || 200;
    const mh = menu.offsetHeight || 120;
    menu.style.left = Math.max(8, Math.min(window.innerWidth - mw - 8, clientX - mw / 2)) + "px";
    menu.style.top = Math.max(8, Math.min(window.innerHeight - mh - 8, clientY - mh - 12 < 8 ? clientY + 12 : clientY - mh - 12)) + "px";

    document.getElementById("rm-cancel")?.addEventListener("click", () => {
      if (typeof closeRoomMenu === "function") closeRoomMenu();
    });

    const remBtn = document.getElementById("rm-remove-bird");
    let armed = false;
    remBtn?.addEventListener("click", () => {
      if (!armed) {
        armed = true;
        remBtn.textContent = "⚠️ Tap again to confirm removal";
        remBtn.style.borderColor = "#ef4444";
        remBtn.style.color = "#fecaca";
        return;
      }
      removeBirdOnFloor(floorIndex);
    });
    return true;
  }

  (function installIncubatorAndRoostMenuInput() {
    let lpTimer = null;
    const clearLP = () => {
      if (lpTimer) {
        clearTimeout(lpTimer);
        lpTimer = null;
      }
    };

    document.addEventListener(
      "contextmenu",
      (e) => {
        if (!state || state.view !== "burrow") return;
        const inc = incubatorAtClient(e.clientX, e.clientY);
        if (inc) {
          e.preventDefault();
          e.stopPropagation();
          if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
          openIncubatorMenu(e.clientX, e.clientY, inc);
          return;
        }
        const floorIdx = roostFloorAtClient(e.clientX, e.clientY);
        if (floorIdx !== null) {
          e.preventDefault();
          e.stopPropagation();
          if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
          openRoostFloorMenu(e.clientX, e.clientY, floorIdx);
        }
      },
      true
    );

    document.addEventListener(
      "pointerdown",
      (e) => {
        clearLP();
        if (!state || !state.running || state.paused || state.view !== "burrow") return;

        // Right-click (button 2) directly on roost floor or incubator
        if (e.pointerType === "mouse" && e.button === 2) {
          const inc = incubatorAtClient(e.clientX, e.clientY);
          if (inc) {
            e.preventDefault();
            e.stopPropagation();
            if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
            openIncubatorMenu(e.clientX, e.clientY, inc);
            return;
          }
          const floorIdx = roostFloorAtClient(e.clientX, e.clientY);
          if (floorIdx !== null) {
            e.preventDefault();
            e.stopPropagation();
            if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
            openRoostFloorMenu(e.clientX, e.clientY, floorIdx);
          }
          return;
        }

        // Left-click or touch down on the 4-Floor Bird Roost: support drag-and-drop (+ touch long-press)
        if (e.button === 0) {
          const inc = incubatorAtClient(e.clientX, e.clientY);
          const floorIdx = inc ? null : roostFloorAtClient(e.clientX, e.clientY);

          if (floorIdx !== null) {
            const av = ensureAvianState();
            const dragState = {
              pointerId: e.pointerId,
              sx: e.clientX,
              sy: e.clientY,
              dragging: false,
              longPressed: false,
            };
            av._roostPtr = dragState;

            if (e.pointerType !== "mouse") {
              const lx = e.clientX, ly = e.clientY;
              lpTimer = setTimeout(() => {
                lpTimer = null;
                if (av._roostPtr && !av._roostPtr.dragging) {
                  av._roostPtr.longPressed = true;
                  openRoostFloorMenu(lx, ly, floorIdx);
                }
              }, 550);
            }
            return;
          }

          if (inc && e.pointerType !== "mouse") {
            const lx = e.clientX, ly = e.clientY;
            lpTimer = setTimeout(() => {
              lpTimer = null;
              openIncubatorMenu(lx, ly, inc);
            }, 550);
          }
        }
      },
      true
    );

    document.addEventListener(
      "pointermove",
      (e) => {
        const av = ensureAvianState();
        const ptr = av && av._roostPtr;
        if (!ptr || ptr.pointerId !== e.pointerId || ptr.longPressed) return;
        if (typeof canvas === "undefined" || !canvas) return;

        const thresh = e.pointerType === "mouse" ? 7 : 12;
        if (!ptr.dragging && Math.hypot(e.clientX - ptr.sx, e.clientY - ptr.sy) > thresh) {
          clearLP();
          ptr.dragging = true;
          canvas.style.cursor = "grabbing";
          const rect = canvas.getBoundingClientRect();
          addPopup("Drag along surface to move 4-Floor Roost", e.clientX - rect.left, Math.max(28, e.clientY - rect.top - 24), "#fde68a");
        }

        if (ptr.dragging) {
          e.preventDefault();
          e.stopPropagation();
          const rect = canvas.getBoundingClientRect();
          const minX = layout.gridLeft + 0.5 * layout.tileW;
          const maxX = layout.gridLeft + (COLS - 0.5) * layout.tileW;
          av.roostDrag = {
            px: clamp(e.clientX - rect.left, minX, maxX),
          };
        }
      },
      true
    );

    const endRoostDrag = (e, cancelled) => {
      clearLP();
      const av = ensureAvianState();
      const ptr = av && av._roostPtr;
      if (!ptr || (e && ptr.pointerId !== e.pointerId)) return;

      av._roostPtr = null;
      const wasDragging = ptr.dragging;
      const dragInfo = av.roostDrag;
      av.roostDrag = null;
      if (typeof canvas !== "undefined" && canvas) canvas.style.cursor = "";

      if (cancelled || !wasDragging || !dragInfo) return;

      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();

      const targetCol = clamp(Math.floor((dragInfo.px - layout.gridLeft) / layout.tileW), 0, COLS - 1);
      const err = roostValidCol(targetCol);
      const dropX = layout.gridLeft + (targetCol + 0.5) * layout.tileW;
      const dropY = layout.surfaceHeight - 36;

      if (err) {
        addPopup(err, dropX, dropY, "#fca5a5");
        return;
      }

      if (targetCol !== av.roostCol) {
        av.roostCol = targetCol;
        // Snap roosting birds smoothly to their updated floor X
        av.birds.forEach((b) => {
          if (b && b.status === "roosting") {
            b.x = dropX;
          }
        });
        saveAvianState();
        if (typeof sfx !== "undefined" && sfx.playBuild) sfx.playBuild();
        if (typeof spawnParticles === "function") {
          spawnParticles(dropX, layout.surfaceHeight - 12, ["#fde68a", "#fbbf24", "#ffffff"], 14, 0.85);
        }
        addPopup("🪶 4-Floor Bird Roost moved", dropX, dropY, "#6ee7b7");
      }
    };

    document.addEventListener("pointerup", (e) => endRoostDrag(e, false), true);
    document.addEventListener("pointercancel", (e) => endRoostDrag(e, true), true);
  })();

  // Keep state synced across page reloads & resets
  window.addEventListener("DOMContentLoaded", () => {
    setTimeout(restoreAvianState, 80);
    setInterval(() => {
      if (state && !state.running) {
        try { window.localStorage.removeItem(AVIAN_SAVE_KEY); } catch (e) {}
      } else {
        saveAvianState();
      }
    }, 1500);
  });
  window.addEventListener("beforeunload", saveAvianState);
  window.addEventListener("pagehide", saveAvianState);

  window.updateMythicAvians = updateMythicAvians;
  window.drawMythicAvians = drawMythicAvians;
  window.placeIncubatorAndEgg = placeIncubatorAndEgg;
  window.saveAvianState = saveAvianState;
  window.restoreAvianState = restoreAvianState;
  window.syncEggButtonsUI = syncEggButtonsUI;
  window.setSelectedMagicalEgg = (eggType) => {
    const av = ensureAvianState();
    if (av && EGG_SPECS[eggType] && !isEggTypeUsed(eggType)) {
      av.selectedEggType = eggType;
      syncEggButtonsUI();
      saveAvianState();
    }
  };
})();