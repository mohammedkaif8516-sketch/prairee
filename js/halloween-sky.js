// ============================================================================
// ALL HALLOWS' SKY (Every 320s for 55s — Temporary Good & Bad Modifiers)
// Good : Trick-or-Treat Pumpkins, 2x alarm rewards, 1.5x forage, no hunger, 2x egg hatch
// Bad  : Haunted predators (+28% speed, +30% spawn), Graveyard Fog O2 penalty,
//        Mischief Will-o'-Wisps draining Tree/Spire power (+50%) until popped (+3🪙)
// ============================================================================
(function installHalloweenSky() {
  const HALLOWEEN_FIRST = 395;
  const HALLOWEEN_INTERVAL = 380;
  const HALLOWEEN_DURATION = 55;
  const PUMPKIN_INTERVAL = 11.0;
  const PUMPKIN_LIFETIME = 12.5;
  const WISP_INTERVAL = 14.0;
  const MAX_PUMPKINS = 2;
  const MAX_WISPS = 3;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);

  function ensureHalloweenState() {
    if (!state) return null;
    if (!state.halloweenSky) {
      state.halloweenSky = {
        active: false,
        nextTriggerAt: HALLOWEEN_FIRST,
        timeLeft: 0,
        skyAlpha: 0,
        clock: 0,
        pumpkinTimer: 3.5,
        wispTimer: 5.0,
        pumpkins: [],
        wisps: [],
        bats: [],
        leaves: [],
      };
    }
    const hs = state.halloweenSky;
    if (!Array.isArray(hs.pumpkins)) hs.pumpkins = [];
    if (!Array.isArray(hs.wisps)) hs.wisps = [];
    if (!Array.isArray(hs.bats)) hs.bats = [];
    if (!Array.isArray(hs.leaves)) hs.leaves = [];
    return hs;
  }

  function isHalloweenSkyActive() {
    return !!(state && state.halloweenSky && state.halloweenSky.active);
  }

  function canStartHalloweenNow() {
    if (!state || !state.running) return false;
    if (state.isStorm) return false;
    if (typeof isNightLockedPhase === "function" && isNightLockedPhase()) return false;
    if (typeof witchEraBusy === "function" && witchEraBusy()) return false;
    if (state.sanctuary && state.sanctuary.left > 0) return false;
    if (state.brotherSky && state.brotherSky.active) return false;
    if (typeof isWinterSkyActive === "function" && isWinterSkyActive()) return false;
    if (typeof isStarfallSkyActive === "function" && isStarfallSkyActive()) return false;
    return true;
  }

  // ---------- Temporary Modifiers (Revert to neutral 1.0 / false immediately when ended) ----------
  function getHalloweenPredatorSpeedMult() {
    return isHalloweenSkyActive() ? (typeof getSkyScaled === "function" ? getSkyScaled("halloween", "predSpeed", 1.28) : 1.28) : 1.0;
  }

  function getHalloweenPredatorSpawnMult() {
    return isHalloweenSkyActive() ? 1.3 : 1.0;
  }

  function getHalloweenFoodMult() {
    return isHalloweenSkyActive() ? (typeof getSkyScaled === "function" ? getSkyScaled("halloween", "foodMult", 1.5) : 1.5) : 1.0;
  }

  function getHalloweenAlarmRewardMult() {
    return isHalloweenSkyActive() ? (typeof getSkyScaled === "function" ? getSkyScaled("halloween", "alarmMult", 2.0) : 2.0) : 1.0;
  }

  function getHalloweenO2GainMult() {
    return isHalloweenSkyActive() ? 0.6 : 1.0; // -40% Bernoulli O2 refill in graveyard fog
  }

  function getHalloweenO2DrainMult() {
    return isHalloweenSkyActive() ? (typeof getSkyScaled === "function" ? getSkyScaled("halloween", "o2Drain", 1.35) : 1.35) : 1.0;
  }

  function getHalloweenIncubatorSpeedMult() {
    return isHalloweenSkyActive() ? (typeof getSkyScaled === "function" ? getSkyScaled("halloween", "hatchMult", 2.0) : 2.0) : 1.0;
  }

  function getHalloweenStructureDrainMult(structObj) {
    if (!isHalloweenSkyActive()) return 1.0;
    const hs = state.halloweenSky;
    if (structObj && hs && Array.isArray(hs.wisps)) {
      const haunted = hs.wisps.some((w) => !w.popped && w.targetObj === structObj);
      if (haunted) return 1.5; // +50% drain while a Will-o'-Wisp haunts this structure
    }
    return 1.0;
  }

  // ---------- Spawn & Cleanup ----------
  function seedAmbientBatsAndLeaves(hs) {
    const w = (typeof layout !== "undefined" && layout.width) || 900;
    const sh = (typeof layout !== "undefined" && layout.surfaceHeight) || 220;

    hs.bats = Array.from({ length: 7 }, (_, i) => ({
      x: rand(0, w),
      y: rand(14, Math.max(30, sh * 0.56)),
      vx: (i % 2 === 0 ? 1 : -1) * rand(22, 42),
      flapPhase: rand(0, Math.PI * 2),
      size: rand(0.7, 1.15),
    }));

    const leafCols = ["#f97316", "#ea580c", "#fbbf24", "#dc2626", "#c084fc"];
    hs.leaves = Array.from({ length: 16 }, (_, i) => ({
      x: rand(0, w),
      y: rand(0, sh),
      vx: rand(-18, -7),
      vy: rand(10, 22),
      rot: rand(0, Math.PI * 2),
      vrot: rand(-2.4, 2.4),
      size: rand(2.2, 3.8),
      col: leafCols[i % leafCols.length],
    }));
  }

  function startHalloweenSky() {
    const hs = ensureHalloweenState();
    if (!hs || !state) return false;
    hs.active = true;
    hs.timeLeft = HALLOWEEN_DURATION;
    hs.nextTriggerAt = (state.time || 0) + HALLOWEEN_INTERVAL;
    hs.pumpkinTimer = 3.2;
    hs.wispTimer = 4.5;
    hs.pumpkins = [];
    hs.wisps = [];
    seedAmbientBatsAndLeaves(hs);

    // Prevent other special skies from colliding and leave a 15s breather afterward
    const now = state.time || 0;
    if (state.sanctuary && state.sanctuary.left <= 0 && state.sanctuary.nextAt < now + HALLOWEEN_DURATION + 15) {
      state.sanctuary.nextAt = now + HALLOWEEN_DURATION + 15;
    }
    if (state.brotherSky && !state.brotherSky.active && state.brotherSky.nextTriggerAt < now + HALLOWEEN_DURATION + 15) {
      state.brotherSky.nextTriggerAt = now + HALLOWEEN_DURATION + 15;
    }
    if (state.winterSky && !state.winterSky.active && state.winterSky.nextTriggerAt < now + HALLOWEEN_DURATION + 18) {
      state.winterSky.nextTriggerAt = now + HALLOWEEN_DURATION + 18;
    }
    if (state.starfallSky && !state.starfallSky.active && state.starfallSky.nextTriggerAt < now + HALLOWEEN_DURATION + 15) {
      state.starfallSky.nextTriggerAt = now + HALLOWEEN_DURATION + 15;
    }

    if (typeof sfx !== "undefined" && (sfx.playHalloweenStart || sfx.playWitchSkyStart)) {
      (sfx.playHalloweenStart || sfx.playWitchSkyStart)();
    }
    if (typeof addPopup === "function") {
      addPopup("🎃 ALL HALLOWS' SKY!", layout.width * 0.5, 42, "#fb923c");
    }
    if (typeof toast === "function") {
      toast(
        "🎃 All Hallows' Sky (55s)! Tap glowing pumpkins for Treats, pop Wisps (+3🪙), enjoy 2× alarms & 2× egg hatch—watch out for faster Haunted predators & foggy O₂!",
        7500
      );
    }
    if (typeof updateHUD === "function") updateHUD();
    return true;
  }

  function endHalloweenSky(silent = false) {
    const hs = ensureHalloweenState();
    if (!hs || !hs.active) return;
    hs.active = false;
    hs.timeLeft = 0;
    hs.pumpkins = [];
    hs.wisps = [];
    if (!silent) {
      if (typeof recordSkyCycleComplete === "function") recordSkyCycleComplete("halloween");
      if (typeof toast === "function") {
        toast("🌅 All Hallows' Sky fades! Normal sky returns and all temporary spooky effects end.", 5500);
      }
      if (typeof addPopup === "function") {
        addPopup("🌅 Halloween Sky ended", layout.width * 0.5, 44, "#fde68a");
      }
    }
    if (typeof updateHUD === "function") updateHUD();
  }

  function spawnHalloweenPumpkin() {
    const hs = ensureHalloweenState();
    if (!hs || hs.pumpkins.length >= MAX_PUMPKINS) return null;

    const validCols = [];
    const clearCols = [];
    const occupiedByBuilding = (c) => {
      const center = c + 0.5;
      return (
        (state.trees || []).some((t) => t && Math.abs(t.x - center) < 1.2) ||
        (state.spires || []).some((s) => s && Math.abs(s.x - center) < 1.2) ||
        (state.condensers || []).some((cn) => cn && Math.abs(cn.x - center) < 1.25) ||
        (state.sundials || []).some((d) => d && Math.abs(d.x - center) < 1.25)
      );
    };
    for (let c = 1; c < COLS - 1; c++) {
      if (state.grid?.[0]?.[c] === 1) continue;
      if ((state.entrances || []).some((e) => e.col === c)) continue;
      const px = layout.gridLeft + (c + 0.5) * layout.tileW;
      if (hs.pumpkins.some((p) => Math.abs(p.x - px) < layout.tileW * 1.6)) continue;
      validCols.push(c);
      if (!occupiedByBuilding(c)) clearCols.push(c);
    }
    const pool = clearCols.length ? clearCols : validCols;
    if (!pool.length) return null;

    const col = pool[Math.floor(Math.random() * pool.length)];
    const px = layout.gridLeft + (col + 0.5) * layout.tileW;
    const py = layout.surfaceHeight - 10;
    const pumpkin = {
      id: Date.now() + Math.random(),
      col,
      x: px,
      y: py,
      age: 0,
      maxAge: PUMPKIN_LIFETIME * (typeof hasDecree === "function" && hasDecree("star_touched") ? 1.5 : 1),
      clicked: false,
      seed: Math.random() * 10,
    };
    hs.pumpkins.push(pumpkin);
    if (typeof spawnParticles === "function") {
      spawnParticles(px, py, ["#f97316", "#fde047", "#a855f7"], 12, 0.75);
    }
    if (typeof addPopup === "function") {
      addPopup("🎃 Trick-or-Treat!", px, py - 24, "#fdba74");
    }
    return pumpkin;
  }

  function spawnHalloweenWisp() {
    const hs = ensureHalloweenState();
    if (!hs || hs.wisps.length >= MAX_WISPS) return null;

    const targets = [];
    (state.trees || []).forEach((t) => {
      if (t && !t.witchLocked && !t.owlLocked) targets.push({ obj: t, yOff: 56 });
    });
    (state.spires || []).forEach((s) => {
      if (s && !s.witchLocked && !s.owlLocked) targets.push({ obj: s, yOff: 74 });
    });
    const freeTargets = targets.filter(
      (cand) => !hs.wisps.some((w) => !w.popped && w.targetObj === cand.obj)
    );
    if (!freeTargets.length) return null;

    const pick = freeTargets[Math.floor(Math.random() * freeTargets.length)];
    const tx = layout.gridLeft + pick.obj.x * layout.tileW;
    const ty = layout.surfaceHeight - pick.yOff * (typeof treeScale === "function" ? treeScale() : 1);
    const wisp = {
      id: Date.now() + Math.random(),
      targetObj: pick.obj,
      yOff: pick.yOff,
      x: tx,
      y: ty,
      phase: rand(0, Math.PI * 2),
      popped: false,
    };
    hs.wisps.push(wisp);
    if (typeof addPopup === "function") {
      addPopup("👻 Wisp draining power! Click to pop", tx, ty - 22, "#5eead4");
    }
    return wisp;
  }

  function resolvePumpkinClick(pumpkin) {
    if (!pumpkin || pumpkin.clicked) return;
    pumpkin.clicked = true;

    const isTrick = Math.random() < 0.25;
    if (isTrick) {
      // Spooky Trick-Treat: still pays gold, but adds a mini scare
      const goldBonus = typeof applyAlicantoGoldBonus === "function" ? applyAlicantoGoldBonus(8) : 8;
      state.gold = (state.gold || 0) + goldBonus;
      if (Math.random() < 0.5) {
        state.oxygen = Math.max(15, (state.oxygen || 100) - 9);
        addPopup(`🎃 TRICK! Spooky fog (-9% O₂) +${goldBonus}🪙`, pumpkin.x, pumpkin.y - 18, "#c084fc");
      } else {
        if (typeof spawnPredator === "function") spawnPredator();
        addPopup(`🎃 TRICK! Haunted Predator +${goldBonus}🪙`, pumpkin.x, pumpkin.y - 18, "#fb923c");
      }
      if (typeof sfx !== "undefined" && (sfx.playPumpkinPop || sfx.playWitchHex)) {
        (sfx.playPumpkinPop || sfx.playWitchHex)();
      }
      if (typeof spawnParticles === "function") {
        spawnParticles(pumpkin.x, pumpkin.y, ["#a855f7", "#4ade80", "#f97316", "#fde047"], 20, 0.9);
      }
    } else {
      // Pure Treat
      const roll = Math.random();
      if (roll < 0.34) {
        const foodGain = typeof scaledFood === "function" ? scaledFood(24) : 24;
        const goldGain = typeof applyAlicantoGoldBonus === "function" ? applyAlicantoGoldBonus(5) : 5;
        state.food = (state.food || 0) + foodGain;
        state.gold = (state.gold || 0) + goldGain;
        addPopup(`🍬 TREAT! +${foodGain}🌾 +${goldGain}🪙`, pumpkin.x, pumpkin.y - 18, "#fde047");
      } else if (roll < 0.62) {
        const goldGain = typeof applyAlicantoGoldBonus === "function" ? applyAlicantoGoldBonus(10) : 10;
        state.gold = (state.gold || 0) + goldGain;
        addPopup(`🍬 TREAT! +${goldGain}🪙`, pumpkin.x, pumpkin.y - 18, "#fde047");
      } else if (roll < 0.84) {
        const dirtGain = typeof scaled === "function" ? scaled(14) : 14;
        state.dirt = (state.dirt || 0) + dirtGain;
        addPopup(`🍬 TREAT! +${dirtGain}🧱`, pumpkin.x, pumpkin.y - 18, "#fdba74");
      } else {
        state.diamonds = (state.diamonds || 0) + 2;
        addPopup("🍬 SWEET TREAT! +2💎", pumpkin.x, pumpkin.y - 18, "#67e8f9");
      }
      if (typeof sfx !== "undefined" && (sfx.playPumpkinPop || sfx.playMilestone)) {
        (sfx.playPumpkinPop || sfx.playMilestone)();
      }
      if (typeof spawnParticles === "function") {
        spawnParticles(pumpkin.x, pumpkin.y, ["#fde047", "#f97316", "#67e8f9", "#ffffff"], 20, 0.95);
      }
    }

    if (typeof updateHUD === "function") updateHUD();
  }

  function resolveWispPop(wisp) {
    if (!wisp || wisp.popped) return;
    wisp.popped = true;
    const goldGain = typeof applyAlicantoGoldBonus === "function" ? applyAlicantoGoldBonus(3) : 3;
    state.gold = (state.gold || 0) + goldGain;
    if (typeof sfx !== "undefined" && (sfx.playWispPop || sfx.playPop || sfx.playBuild)) {
      (sfx.playWispPop || sfx.playPop || sfx.playBuild)();
    }
    if (typeof spawnParticles === "function") {
      spawnParticles(wisp.x, wisp.y, ["#5eead4", "#c084fc", "#fde047", "#ffffff"], 18, 0.85);
    }
    if (typeof addPopup === "function") {
      addPopup(`✨ Wisp Banished! +${goldGain}🪙`, wisp.x, wisp.y - 14, "#5eead4");
    }
    if (typeof updateHUD === "function") updateHUD();
  }

  // ---------- Main Update ----------
  function updateHalloweenSky(dt) {
    if (!state || !state.running || state.paused) return;
    if (state.tutorial && state.tutorial.active) return;
    const hs = ensureHalloweenState();
    if (!hs) return;
    dt = Math.min(dt, 0.1);
    hs.clock += dt;

    hs.skyAlpha = clamp(hs.skyAlpha + (hs.active ? dt * 0.75 : -dt * 0.75), 0, 1);

    const now = state.time || 0;
    if (!hs.active) {
      if (now >= hs.nextTriggerAt) {
        if (canStartHalloweenNow()) {
          startHalloweenSky();
        } else {
          hs.nextTriggerAt = now + 5; // retry cleanly after blocking sky finishes
        }
      }
      return;
    }

    // End early if Dark Witch Sky overrides the sky
    if (typeof witchEraBusy === "function" && witchEraBusy()) {
      endHalloweenSky(true);
      return;
    }

    hs.timeLeft -= dt;
    if (hs.timeLeft <= 0) {
      endHalloweenSky(false);
      return;
    }

    // Update pumpkins
    hs.pumpkinTimer -= dt;
    if (hs.pumpkinTimer <= 0) {
      hs.pumpkinTimer = PUMPKIN_INTERVAL;
      spawnHalloweenPumpkin();
    }
    hs.pumpkins = hs.pumpkins.filter((p) => {
      if (p.clicked) return false;
      p.age += dt;
      return p.age < p.maxAge;
    });

    // Update Mischief Will-o'-Wisps
    hs.wispTimer -= dt;
    if (hs.wispTimer <= 0) {
      hs.wispTimer = WISP_INTERVAL;
      spawnHalloweenWisp();
    }
    const sf = typeof treeScale === "function" ? treeScale() : 1;
    hs.wisps = hs.wisps.filter((w) => {
      if (w.popped) return false;
      const alive =
        (state.trees || []).includes(w.targetObj) || (state.spires || []).includes(w.targetObj);
      if (!alive || w.targetObj.witchLocked || w.targetObj.owlLocked) return false;
      w.phase += dt * 3.4;
      const anchorX = layout.gridLeft + w.targetObj.x * layout.tileW;
      const anchorY = layout.surfaceHeight - w.yOff * sf;
      w.x = anchorX + Math.cos(w.phase) * 18 * sf;
      w.y = anchorY + Math.sin(w.phase * 1.6) * 9 * sf;
      return true;
    });

    // Update bats & autumn leaves
    const W = layout.width || 900;
    const sh = layout.surfaceHeight || 220;
    hs.bats.forEach((b) => {
      b.x += b.vx * dt;
      b.flapPhase += dt * 11;
      b.y += Math.sin(b.flapPhase * 0.35) * 8 * dt;
      if (b.vx > 0 && b.x > W + 30) b.x = -30;
      if (b.vx < 0 && b.x < -30) b.x = W + 30;
    });
    hs.leaves.forEach((lf) => {
      lf.x += (lf.vx + Math.sin(hs.clock * 2 + lf.rot) * 10) * dt;
      lf.y += lf.vy * dt;
      lf.rot += lf.vrot * dt;
      if (lf.y > sh + 6) {
        lf.y = -6;
        lf.x = rand(0, W);
      }
      if (lf.x < -12) lf.x = W + 10;
    });
  }

  // ---------- Rendering: Sky Backdrop (Behind Hills) ----------
  function drawHalloweenSkyBackdrop() {
    if (!state || state.view !== "burrow") return;
    const hs = state.halloweenSky;
    if (!hs || hs.skyAlpha <= 0.01) return;

    const W = layout.width;
    const sh = layout.surfaceHeight;
    const a = hs.skyAlpha;
    const t = hs.clock || 0;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, sh);
    ctx.clip();
    ctx.globalAlpha = a;

    // 1. Midnight-Indigo to Glowing Pumpkin-Orange Horizon
    const sg = ctx.createLinearGradient(0, 0, 0, sh);
    sg.addColorStop(0, "rgba(11, 7, 26, 0.94)");
    sg.addColorStop(0.42, "rgba(49, 16, 66, 0.86)");
    sg.addColorStop(0.78, "rgba(154, 52, 18, 0.78)");
    sg.addColorStop(1, "rgba(249, 115, 22, 0.72)");
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, W, sh);

    // 2. Giant Harvest Blood-Orange Full Moon
    const mx = W * 0.76;
    const my = Math.max(34, sh * 0.34);
    const mr = Math.max(18, Math.min(28, sh * 0.19));

    const moonHalo = ctx.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 3.1);
    moonHalo.addColorStop(0, "rgba(251, 146, 60, 0.45)");
    moonHalo.addColorStop(0.48, "rgba(234, 88, 12, 0.18)");
    moonHalo.addColorStop(1, "rgba(234, 88, 12, 0)");
    ctx.fillStyle = moonHalo;
    ctx.beginPath();
    ctx.arc(mx, my, mr * 3.1, 0, Math.PI * 2);
    ctx.fill();

    const moonBody = ctx.createRadialGradient(mx - mr * 0.25, my - mr * 0.25, 2, mx, my, mr);
    moonBody.addColorStop(0, "#fef3c7");
    moonBody.addColorStop(0.5, "#fb923c");
    moonBody.addColorStop(1, "#c2410c");
    ctx.fillStyle = moonBody;
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();

    // Subtle moon craters
    ctx.fillStyle = "rgba(124, 45, 18, 0.24)";
    ctx.beginPath();
    ctx.arc(mx - mr * 0.32, my - mr * 0.12, mr * 0.22, 0, Math.PI * 2);
    ctx.arc(mx + mr * 0.28, my + mr * 0.24, mr * 0.17, 0, Math.PI * 2);
    ctx.arc(mx + mr * 0.14, my - mr * 0.34, mr * 0.12, 0, Math.PI * 2);
    ctx.fill();

    // 3. Twinkling Amber & Violet Stars
    for (let i = 0; i < 18; i++) {
      const sx = ((i * 67 + 23) % 100) / 100 * W;
      const sy = 8 + ((i * 37 + 11) % 100) / 100 * (sh * 0.46);
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.6 + i * 1.4));
      ctx.fillStyle = i % 3 === 0 ? `rgba(216, 180, 254, ${tw * 0.8})` : `rgba(254, 240, 138, ${tw * 0.8})`;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 4 === 0 ? 1.5 : 1.0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Silhouetted Bats Flapping Across the Sky
    ctx.fillStyle = "#14091f";
    hs.bats.forEach((b) => {
      const wing = Math.sin(b.flapPhase) * 4.5 * b.size;
      const s = b.size;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-5 * s, -4 * s - wing, -10 * s, -1 * s - wing * 0.7);
      ctx.quadraticCurveTo(-5 * s, 2 * s, 0, 1.8 * s);
      ctx.quadraticCurveTo(5 * s, 2 * s, 10 * s, -1 * s - wing * 0.7);
      ctx.quadraticCurveTo(5 * s, -4 * s - wing, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });

    ctx.restore();
  }

  // ---------- Rendering: Pumpkins, Wisps, Fog & Leaves (In Front) ----------
  function drawHalloweenSkyEntities() {
    if (!state || state.view !== "burrow") return;
    const hs = state.halloweenSky;
    if (!hs || hs.skyAlpha <= 0.01) return;

    const W = layout.width;
    const sh = layout.surfaceHeight;
    const a = hs.skyAlpha;
    const t = hs.clock || 0;

    ctx.save();
    ctx.globalAlpha = a;

    // 1. Swirling Autumn Leaves
    hs.leaves.forEach((lf) => {
      ctx.save();
      ctx.translate(lf.x, lf.y);
      ctx.rotate(lf.rot);
      ctx.fillStyle = lf.col;
      ctx.beginPath();
      ctx.ellipse(0, 0, lf.size, lf.size * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // 2. Creeping Graveyard Ground Mist + Subtle Underground Fog Tint
    for (let i = 0; i < 4; i++) {
      const fx = ((i * W * 0.32 + t * (10 + i * 3)) % (W + 220)) - 110;
      const fy = sh - 4;
      const fg = ctx.createRadialGradient(fx, fy, 4, fx, fy, 115);
      fg.addColorStop(0, i % 2 === 0 ? "rgba(168, 85, 247, 0.18)" : "rgba(52, 211, 153, 0.12)");
      fg.addColorStop(1, "rgba(15, 23, 42, 0)");
      ctx.fillStyle = fg;
      ctx.fillRect(fx - 115, fy - 34, 230, 56);
    }

    // Faint graveyard fog veil across upper burrow tunnels
    const burFog = ctx.createLinearGradient(0, layout.gridTop, 0, layout.gridTop + layout.gridHeight * 0.55);
    burFog.addColorStop(0, "rgba(45, 212, 191, 0.08)");
    burFog.addColorStop(1, "rgba(45, 212, 191, 0)");
    ctx.fillStyle = burFog;
    ctx.fillRect(layout.gridLeft, layout.gridTop, layout.gridWidth, layout.gridHeight * 0.55);

    // 3. Clickable Trick-or-Treat Jack-o'-Lantern Pumpkins
    hs.pumpkins.forEach((p) => {
      if (p.clicked) return;
      const rem = Math.max(0, p.maxAge - p.age);
      const blink = rem < 3 ? 0.45 + 0.55 * Math.abs(Math.sin(t * 7)) : 1;
      const popIn = Math.min(1, p.age / 0.35);
      const bob = Math.sin(t * 3.5 + p.seed) * 1.5;

      ctx.save();
      ctx.globalAlpha = a * blink;
      ctx.translate(p.x, p.y + bob);
      ctx.scale(popIn, popIn);

      // Warm lantern aura
      const aura = ctx.createRadialGradient(0, -2, 2, 0, -2, 24);
      aura.addColorStop(0, "rgba(253, 224, 71, 0.55)");
      aura.addColorStop(0.5, "rgba(249, 115, 22, 0.25)");
      aura.addColorStop(1, "rgba(249, 115, 22, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -2, 24, 0, Math.PI * 2);
      ctx.fill();

      // Green curved stem
      ctx.strokeStyle = "#4d7c0f";
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.quadraticCurveTo(2, -15, 5, -14);
      ctx.stroke();

      // Ribbed pumpkin body
      const pg = ctx.createRadialGradient(-3, -4, 2, 0, -1, 13);
      pg.addColorStop(0, "#fb923c");
      pg.addColorStop(0.65, "#ea580c");
      pg.addColorStop(1, "#9a3412");
      ctx.fillStyle = pg;
      ctx.strokeStyle = "#7c2d12";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(-5.5, -1, 6.2, 9.2, -0.08, 0, Math.PI * 2);
      ctx.ellipse(5.5, -1, 6.2, 9.2, 0.08, 0, Math.PI * 2);
      ctx.ellipse(0, -1, 7.2, 9.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing carved Jack-o'-Lantern eyes & toothy grin
      const flicker = 0.8 + 0.2 * Math.sin(t * 16 + p.seed);
      ctx.fillStyle = `rgba(254, 240, 138, ${flicker})`;
      // Left & right triangle eyes
      ctx.beginPath();
      ctx.moveTo(-6, -3); ctx.lineTo(-2.2, -3); ctx.lineTo(-4.1, -6.5); ctx.closePath();
      ctx.moveTo(2.2, -3); ctx.lineTo(6, -3); ctx.lineTo(4.1, -6.5); ctx.closePath();
      ctx.fill();

      // Grin
      ctx.beginPath();
      ctx.moveTo(-6.2, 1.2);
      ctx.lineTo(-3.2, 3.8);
      ctx.lineTo(-1, 2.2);
      ctx.lineTo(1, 2.2);
      ctx.lineTo(3.2, 3.8);
      ctx.lineTo(6.2, 1.2);
      ctx.lineTo(3.8, 5.2);
      ctx.lineTo(-3.8, 5.2);
      ctx.closePath();
      ctx.fill();

      // Countdown ring
      ctx.strokeStyle = "rgba(254, 240, 138, 0.85)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, -1, 14.5, -Math.PI / 2, -Math.PI / 2 + (rem / p.maxAge) * Math.PI * 2);
      ctx.stroke();

      ctx.font = "900 7.5px Nunito, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fef08a";
      ctx.fillText("CLICK!", 0, -19);

      ctx.restore();
    });

    // 4. Clickable Mischief Will-o'-Wisps (haunting Trees & Spire)
    hs.wisps.forEach((w) => {
      if (w.popped) return;
      const pulse = 0.82 + 0.18 * Math.sin(t * 8 + w.phase);

      ctx.save();
      ctx.translate(w.x, w.y);

      // Eerie tether beam to the haunted building
      const bx = layout.gridLeft + w.targetObj.x * layout.tileW - w.x;
      const by = layout.surfaceHeight - w.yOff * (typeof treeScale === "function" ? treeScale() : 1) - w.y;
      ctx.strokeStyle = "rgba(94, 234, 212, 0.45)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.setLineDash([]);

      // Wisp glow
      const wg = ctx.createRadialGradient(0, 0, 1, 0, 0, 16 * pulse);
      wg.addColorStop(0, "rgba(255, 255, 255, 0.92)");
      wg.addColorStop(0.4, "rgba(94, 234, 212, 0.65)");
      wg.addColorStop(0.75, "rgba(168, 85, 247, 0.28)");
      wg.addColorStop(1, "rgba(168, 85, 247, 0)");
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(0, 0, 16 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Wisp flame silhouette + mischievous eyes
      ctx.fillStyle = "#ccfbf1";
      ctx.beginPath();
      ctx.moveTo(-5.5, 2);
      ctx.quadraticCurveTo(-6, -6, 0, -10.5 * pulse);
      ctx.quadraticCurveTo(6, -6, 5.5, 2);
      ctx.quadraticCurveTo(0, 6.5, -5.5, 2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#1e1b4b";
      ctx.beginPath();
      ctx.arc(-2, -1.5, 1.15, 0, Math.PI * 2);
      ctx.arc(2, -1.5, 1.15, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = "900 7.5px Nunito, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#5eead4";
      ctx.fillText("POP +3🪙", 0, -14);

      ctx.restore();
    });

    // 5. Eerie Haunted Eye-Glow Overlay on Active Predators
    if (hs.active && Array.isArray(state.predators)) {
      state.predators.forEach((p) => {
        if (!p || p.scared) return;
        const py = p.species === "hawk" ? p.y : layout.surfaceHeight - 18;
        const halo = ctx.createRadialGradient(p.x, py, 2, p.x, py, 22);
        halo.addColorStop(0, "rgba(249, 115, 22, 0.26)");
        halo.addColorStop(1, "rgba(168, 85, 247, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(p.x, py, 22, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    ctx.restore();
  }

  // ---------- Priority Tap & Swipe Input for Pumpkins & Wisps ----------
  function tryPopHalloweenAt(e, stopEvent) {
    if (!state || !state.running || state.paused || state.view !== "burrow") return false;
    if (typeof canvas === "undefined" || e.target !== canvas) return false;
    const hs = state.halloweenSky;
    if (!hs || !hs.active) return false;

    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const touch = e.pointerType === "touch" || (typeof isTouchDevice === "function" && isTouchDevice());
    const wispR = touch ? 36 : 26;
    const pX = touch ? 38 : 26;
    const pTop = touch ? 42 : 28;
    const pBot = touch ? 26 : 20;

    // 1. Check Mischief Will-o'-Wisps first
    for (const w of hs.wisps) {
      if (w.popped) continue;
      if (Math.hypot(mx - w.x, my - w.y) <= wispR) {
        if (stopEvent) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
        resolveWispPop(w);
        return true;
      }
    }

    // 2. Check Trick-or-Treat Pumpkins (including the "CLICK!" label above it)
    for (const p of hs.pumpkins) {
      if (p.clicked) continue;
      if (Math.abs(mx - p.x) <= pX && my >= p.y - pTop && my <= p.y + pBot) {
        if (stopEvent) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
        resolvePumpkinClick(p);
        return true;
      }
    }
    return false;
  }

  window.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button > 0) return;
      tryPopHalloweenAt(e, true);
    },
    true
  );

  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "touch" && !(e.buttons & 1)) return;
      if (state && (state.condenserDrag || state.sundialDrag || state.treeDrag || state.spireDrag || state.fairyStatueDrag)) return;
      tryPopHalloweenAt(e, false);
    },
    true
  );

  window.ensureHalloweenState = ensureHalloweenState;
  window.isHalloweenSkyActive = isHalloweenSkyActive;
  window.startHalloweenSky = startHalloweenSky;
  window.endHalloweenSky = endHalloweenSky;
  window.spawnHalloweenPumpkin = spawnHalloweenPumpkin;
  window.spawnHalloweenWisp = spawnHalloweenWisp;
  window.getHalloweenPredatorSpeedMult = getHalloweenPredatorSpeedMult;
  window.getHalloweenPredatorSpawnMult = getHalloweenPredatorSpawnMult;
  window.getHalloweenFoodMult = getHalloweenFoodMult;
  window.getHalloweenAlarmRewardMult = getHalloweenAlarmRewardMult;
  window.getHalloweenO2GainMult = getHalloweenO2GainMult;
  window.getHalloweenO2DrainMult = getHalloweenO2DrainMult;
  window.getHalloweenIncubatorSpeedMult = getHalloweenIncubatorSpeedMult;
  window.getHalloweenStructureDrainMult = getHalloweenStructureDrainMult;
  window.updateHalloweenSky = updateHalloweenSky;
  window.drawHalloweenSkyBackdrop = drawHalloweenSkyBackdrop;
  window.drawHalloweenSkyEntities = drawHalloweenSkyEntities;
})();