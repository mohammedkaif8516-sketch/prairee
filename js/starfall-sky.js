// ============================================================================
// STARFALL / METEOR SHOWER SKY (Every 380s for 45s — Temporary Good & Bad)
// Good : Clickable Fallen Star-Shards (💎, 🪙, or +40% Tree/Spire charge),
//        1.5x Night speed on Starlight Condenser
// Bad  : Rogue micro-meteors target surface mounds (Lv.1+) with 3s warning;
//        click to deflect (+4🧱 +3🪙) or they chip the mound down by 1 level
// ============================================================================
(function installStarfallSky() {
  const STARFALL_FIRST = 115;
  const STARFALL_INTERVAL = 260;
  const STARFALL_DURATION = 45;
  const SHARD_INTERVAL = 10.0;
  const SHARD_LIFETIME = 13.0;
  const METEOR_INTERVAL = 14.0;
  const METEOR_FALL_SEC = 3.0;
  const MAX_SHARDS = 2;
  const PURPLE_SHARD_FIRST_SEC = 7.5;
  const PURPLE_SHARD_INTERVAL = 18.5;
  const PURPLE_SHARD_FALL_SEC = 5.0;
  const PURPLE_SHARD_CHARGE = 60;
  const UNLOCK_SHARD_FIRST_SEC = 11.5;
  const UNLOCK_SHARD_FALL_SEC = 5.2;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);

  function ensureStarfallState() {
    if (!state) return null;
    if (!state.starfallSky) {
      state.starfallSky = {
        active: false,
        nextTriggerAt: STARFALL_FIRST,
        timeLeft: 0,
        skyAlpha: 0,
        clock: 0,
        shardTimer: 3.5,
        meteorTimer: 6.0,
        purpleShardTimer: PURPLE_SHARD_FIRST_SEC,
        unlockShardTimer: UNLOCK_SHARD_FIRST_SEC,
        unlockShardSpawned: false,
        streakTimer: 0.4,
        shards: [],
        purpleShards: [],
        purpleImpacts: [],
        unlockShards: [],
        unlockImpacts: [],
        rogueMeteors: [],
        streaks: [],
      };
    }
    const sf = state.starfallSky;
    if (!Array.isArray(sf.shards)) sf.shards = [];
    if (!Array.isArray(sf.purpleShards)) sf.purpleShards = [];
    if (!Array.isArray(sf.purpleImpacts)) sf.purpleImpacts = [];
    if (!Array.isArray(sf.unlockShards)) sf.unlockShards = [];
    if (!Array.isArray(sf.unlockImpacts)) sf.unlockImpacts = [];
    if (!Array.isArray(sf.rogueMeteors)) sf.rogueMeteors = [];
    if (!Array.isArray(sf.streaks)) sf.streaks = [];
    if (typeof sf.purpleShardTimer !== "number") sf.purpleShardTimer = PURPLE_SHARD_FIRST_SEC;
    if (typeof sf.unlockShardTimer !== "number") sf.unlockShardTimer = UNLOCK_SHARD_FIRST_SEC;
    if (typeof sf.unlockShardSpawned !== "boolean") sf.unlockShardSpawned = false;
    return sf;
  }

  function isStarfallSkyActive() {
    return !!(state && state.starfallSky && state.starfallSky.active);
  }

  function canStartStarfallNow() {
    if (!state || !state.running) return false;
    if (state.isStorm) return false;
    if (typeof isNightLockedPhase === "function" && isNightLockedPhase()) return false;
    if (typeof witchEraBusy === "function" && witchEraBusy()) return false;
    if (state.sanctuary && state.sanctuary.left > 0) return false;
    if (state.brotherSky && state.brotherSky.active) return false;
    if (typeof isHalloweenSkyActive === "function" && isHalloweenSkyActive()) return false;
    if (typeof isWinterSkyActive === "function" && isWinterSkyActive()) return false;
    return true;
  }

  // ---------- Temporary Modifier (Reverts to 0 when ended) ----------
  function getStarfallCondenserRateMult() {
    return isStarfallSkyActive() ? (typeof getSkyScaled === "function" ? getSkyScaled("starfall", "condenserMult", 1.5) : 1.5) : 0;
  }

  // ---------- Start / End ----------
  function startStarfallSky() {
    const sf = ensureStarfallState();
    if (!sf || !state) return false;
    sf.active = true;
    sf.timeLeft = STARFALL_DURATION;
    sf.nextTriggerAt = (state.time || 0) + STARFALL_INTERVAL;
    sf.shardTimer = 3.2;
    sf.meteorTimer = 6.0;
    sf.purpleShardTimer = PURPLE_SHARD_FIRST_SEC;
    sf.unlockShardTimer = UNLOCK_SHARD_FIRST_SEC;
    sf.unlockShardSpawned = false;
    sf.streakTimer = 0.2;
    sf.shards = [];
    sf.purpleShards = [];
    sf.purpleImpacts = [];
    sf.unlockShards = [];
    sf.unlockImpacts = [];
    sf.rogueMeteors = [];
    sf.streaks = [];

    // Defer other special skies so there is normal sky breathing room afterward
    const now = state.time || 0;
    if (state.sanctuary && state.sanctuary.left <= 0 && state.sanctuary.nextAt < now + STARFALL_DURATION + 15) {
      state.sanctuary.nextAt = now + STARFALL_DURATION + 15;
    }
    if (state.brotherSky && !state.brotherSky.active && state.brotherSky.nextTriggerAt < now + STARFALL_DURATION + 12) {
      state.brotherSky.nextTriggerAt = now + STARFALL_DURATION + 12;
    }
    if (state.halloweenSky && !state.halloweenSky.active && state.halloweenSky.nextTriggerAt < now + STARFALL_DURATION + 10) {
      state.halloweenSky.nextTriggerAt = now + STARFALL_DURATION + 10;
    }
    if (state.winterSky && !state.winterSky.active && state.winterSky.nextTriggerAt < now + STARFALL_DURATION + 15) {
      state.winterSky.nextTriggerAt = now + STARFALL_DURATION + 15;
    }

    if (typeof sfx !== "undefined" && (sfx.playStarfallStart || sfx.playSanctuaryStart)) {
      (sfx.playStarfallStart || sfx.playSanctuaryStart)();
    }
    if (typeof addPopup === "function") {
      addPopup("☄️ STARFALL METEOR SHOWER!", layout.width * 0.5, 42, "#a5b4fc");
    }
    if (typeof toast === "function") {
      toast(
        "☄️ Starfall Sky (45s)! Tap Star-Shards, watch Purple Shards slowly descend to recharge your lowest-power Tree/Spire (+60%), enjoy 1.5× Condenser speed, and deflect rogue meteors!",
        8000
      );
    }
    if (typeof updateHUD === "function") updateHUD();
    return true;
  }

  function endStarfallSky(silent = false) {
    const sf = ensureStarfallState();
    if (!sf || !sf.active) return;
    sf.active = false;
    sf.timeLeft = 0;
    sf.shards = [];
    sf.purpleShards = [];
    sf.unlockShards = [];
    sf.rogueMeteors = [];
    if (!silent) {
      if (typeof recordSkyCycleComplete === "function") recordSkyCycleComplete("starfall");
      if (typeof toast === "function") {
        toast("🌌 The Starfall Meteor Shower clears! Normal skies return.", 5000);
      }
      if (typeof addPopup === "function") {
        addPopup("🌌 Starfall ended", layout.width * 0.5, 44, "#c7d2fe");
      }
    }
    if (typeof updateHUD === "function") updateHUD();
  }

  // ---------- Spawners ----------
  function spawnBgMeteorStreak(sf) {
    const W = (typeof layout !== "undefined" && layout.width) || 900;
    const sh = (typeof layout !== "undefined" && layout.surfaceHeight) || 220;
    const startX = rand(W * 0.12, W * 1.05);
    const startY = rand(-10, sh * 0.25);
    const speed = rand(210, 340);
    const ang = rand(2.35, 2.72); // streaking diagonally down-left
    const palette = ["#e0e7ff", "#67e8f9", "#fde047", "#c4b5fd"];
    sf.streaks.push({
      x: startX,
      y: startY,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      len: rand(26, 54),
      life: 0,
      maxLife: rand(0.45, 0.85),
      col: palette[Math.floor(Math.random() * palette.length)],
    });
  }

  function spawnStarShard() {
    const sf = ensureStarfallState();
    if (!sf || sf.shards.length >= MAX_SHARDS) return null;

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
      if (sf.shards.some((s) => !s.collected && Math.abs(s.x - px) < layout.tileW * 1.6)) continue;
      validCols.push(c);
      if (!occupiedByBuilding(c)) clearCols.push(c);
    }
    const pool = clearCols.length ? clearCols : validCols;
    if (!pool.length) return null;

    const col = pool[Math.floor(Math.random() * pool.length)];
    const targetX = layout.gridLeft + (col + 0.5) * layout.tileW;
    const targetY = layout.surfaceHeight - 10;
    const shard = {
      id: Date.now() + Math.random(),
      col,
      startX: targetX + 75,
      startY: -12,
      x: targetX + 75,
      y: -12,
      targetX,
      targetY,
      fallT: 0,
      fallDur: 0.75,
      landed: false,
      age: 0,
      maxAge: SHARD_LIFETIME * (typeof hasDecree === "function" && hasDecree("star_touched") ? 1.5 : 1),
      collected: false,
      seed: Math.random() * 10,
    };
    sf.shards.push(shard);
    return shard;
  }

  function spawnRogueMicroMeteor() {
    const sf = ensureStarfallState();
    if (!sf || sf.rogueMeteors.length >= 1) return null;
    const targets = (state.entrances || []).filter((e) => e && e.level >= 1);
    if (!targets.length) return null;

    const pick = targets[Math.floor(Math.random() * targets.length)];
    const tx = layout.gridLeft + (pick.col + 0.5) * layout.tileW;
    const ty = layout.surfaceHeight - pick.level * 11;
    const meteor = {
      id: Date.now() + Math.random(),
      col: pick.col,
      startX: tx + 115,
      startY: -16,
      x: tx + 115,
      y: -16,
      targetX: tx,
      targetY: ty,
      elapsed: 0,
      dur: typeof getSkyScaled === "function" ? getSkyScaled("starfall", "meteorSec", METEOR_FALL_SEC) : METEOR_FALL_SEC,
      resolved: false,
    };
    sf.rogueMeteors.push(meteor);
    if (typeof addPopup === "function") {
      addPopup("☄️ Micro-Meteor Incoming! Tap to deflect!", tx, Math.max(26, ty - 34), "#fb923c");
    }
    return meteor;
  }

  // ---------- Interactions ----------
  function collectStarShard(shard) {
    if (!shard || shard.collected) return;
    shard.collected = true;

    // Find nearest Tree or Spire below 95% charge
    const chargeables = [];
    (state.trees || []).forEach((t) => {
      if (t && !t.witchLocked && !t.owlLocked && (t.magicPower ?? 100) < 95) {
        chargeables.push({ obj: t, kind: "tree", px: layout.gridLeft + t.x * layout.tileW });
      }
    });
    (state.spires || []).forEach((s) => {
      if (s && !s.witchLocked && !s.owlLocked && (s.energy ?? 100) < 95) {
        chargeables.push({ obj: s, kind: "spire", px: layout.gridLeft + s.x * layout.tileW });
      }
    });
    chargeables.sort((a, b) => Math.abs(a.px - shard.x) - Math.abs(b.px - shard.x));

    const roll = Math.random();
    if (chargeables.length > 0 && roll < 0.36) {
      const target = chargeables[0];
      if (target.kind === "tree") {
        target.obj.magicPower = Math.min(100, (target.obj.magicPower ?? 0) + 40);
      } else {
        target.obj.energy = Math.min(100, (target.obj.energy ?? 0) + 40);
      }
      const label = target.kind === "tree" ? "Magical Tree" : "Lookout Spire";
      if (typeof spawnParticles === "function") {
        spawnParticles(target.px, layout.surfaceHeight - 48, ["#67e8f9", "#fde047", "#c4b5fd", "#ffffff"], 22, 0.95);
      }
      addPopup(`🌠 Star-Shard Overcharge! +40% ${label}`, shard.x, shard.y - 18, "#67e8f9");
    } else if (roll < 0.72) {
      const diaAmt = Math.random() < 0.35 ? 3 : 2;
      state.diamonds = (state.diamonds || 0) + diaAmt;
      addPopup(`🌠 Star-Shard! +${diaAmt}💎`, shard.x, shard.y - 18, "#67e8f9");
    } else {
      const goldAmt = typeof applyAlicantoGoldBonus === "function" ? applyAlicantoGoldBonus(10) : 10;
      state.gold = (state.gold || 0) + goldAmt;
      addPopup(`🌠 Star-Shard! +${goldAmt}🪙`, shard.x, shard.y - 18, "#fde047");
    }

    if (typeof sfx !== "undefined" && (sfx.playStarShard || sfx.playCondenserHarvest || sfx.playMilestone)) {
      (sfx.playStarShard || sfx.playCondenserHarvest || sfx.playMilestone)();
    }
    if (typeof spawnParticles === "function") {
      spawnParticles(shard.x, shard.y, ["#67e8f9", "#e0e7ff", "#fde047", "#ffffff"], 22, 0.95);
    }
    if (typeof updateHUD === "function") updateHUD();
  }

  function deflectRogueMeteor(meteor) {
    if (!meteor || meteor.resolved) return;
    meteor.resolved = true;
    const dirtGain = typeof scaled === "function" ? scaled(4) : 4;
    const goldGain = typeof applyAlicantoGoldBonus === "function" ? applyAlicantoGoldBonus(3) : 3;
    state.dirt = (state.dirt || 0) + dirtGain;
    state.gold = (state.gold || 0) + goldGain;

    if (typeof sfx !== "undefined" && (sfx.playStarShard || sfx.playBuild)) {
      (sfx.playStarShard || sfx.playBuild)();
    }
    if (typeof spawnParticles === "function") {
      spawnParticles(meteor.x, meteor.y, ["#fde047", "#67e8f9", "#fb923c", "#ffffff"], 20, 0.9);
    }
    addPopup(`🛡️ Meteor Deflected! +${dirtGain}🧱 +${goldGain}🪙`, meteor.x, Math.max(24, meteor.y - 12), "#6ee7b7");
    if (typeof updateHUD === "function") updateHUD();
  }

  function getLowestPowerAttackingStructure(sf) {
    const candidates = [];
    const scale = typeof treeScale === "function" ? treeScale() : 1;

    (state.trees || []).forEach((t) => {
      if (!t || t.witchLocked || t.owlLocked) return;
      if ((t.sprout ?? 1) < 1) return;
      const pct = typeof t.magicPower === "number" ? t.magicPower : 100;
      if (pct >= 99.5) return;
      if (sf && (sf.purpleShards || []).some((ps) => !ps.resolved && ps.targetObj === t)) return;
      candidates.push({
        obj: t,
        kind: "tree",
        label: "Magical Tree",
        pct,
        yOff: 46,
        x: layout.gridLeft + t.x * layout.tileW,
        y: layout.surfaceHeight - 46 * scale,
      });
    });

    (state.spires || []).forEach((s) => {
      if (!s || s.witchLocked || s.owlLocked) return;
      if ((s.buildAnim ?? 1) < 1) return;
      const pct = typeof s.energy === "number" ? s.energy : 100;
      if (pct >= 99.5) return;
      if (sf && (sf.purpleShards || []).some((ps) => !ps.resolved && ps.targetObj === s)) return;
      candidates.push({
        obj: s,
        kind: "spire",
        label: "Lookout Spire",
        pct,
        yOff: 66,
        x: layout.gridLeft + s.x * layout.tileW,
        y: layout.surfaceHeight - 66 * scale,
      });
    });

    if (!candidates.length) return null;
    candidates.sort((a, b) => a.pct - b.pct);
    return candidates[0];
  }

  function spawnPurpleChargeShard() {
    const sf = ensureStarfallState();
    if (!sf || sf.purpleShards.length >= 1) return null;
    const target = getLowestPowerAttackingStructure(sf);
    if (!target) return null;

    const driftDir = target.x > layout.width * 0.5 ? -1 : 1;
    const startX = clamp(target.x + driftDir * 28, layout.gridLeft + 18, layout.width - 18);
    const startY = -18;
    const shard = {
      id: Date.now() + Math.random(),
      targetObj: target.obj,
      kind: target.kind,
      label: target.label,
      yOff: target.yOff,
      startX,
      startY,
      x: startX,
      y: startY,
      targetX: target.x,
      targetY: target.y,
      elapsed: 0,
      dur: PURPLE_SHARD_FALL_SEC,
      resolved: false,
      trail: [],
      seed: Math.random() * 10,
    };
    sf.purpleShards.push(shard);
    if (typeof addPopup === "function") {
      addPopup(`🔮 Purple Shard descending on ${target.label}...`, target.x, Math.max(26, target.y - 26), "#d8b4fe");
    }
    return shard;
  }

  function impactPurpleChargeShard(ps) {
    if (!ps || ps.resolved) return;
    ps.resolved = true;
    const sf = ensureStarfallState();
    const obj = ps.targetObj;
    const alive =
      ps.kind === "tree"
        ? (state.trees || []).includes(obj)
        : (state.spires || []).includes(obj);

    if (!alive || obj.witchLocked || obj.owlLocked) return;

    const prev = ps.kind === "tree" ? (obj.magicPower ?? 0) : (obj.energy ?? 0);
    const pCharge = typeof getSkyScaled === "function" ? getSkyScaled("starfall", "purpleCharge", PURPLE_SHARD_CHARGE) : PURPLE_SHARD_CHARGE;
    const next = Math.min(100, prev + pCharge);
    if (ps.kind === "tree") obj.magicPower = next;
    else obj.energy = next;

    const gained = Math.max(0, Math.round(next - prev));
    if (sf) {
      sf.purpleImpacts.push({
        x: ps.targetX,
        y: ps.targetY,
        t: 0,
        dur: 1.15,
      });
    }

    if (typeof sfx !== "undefined" && (sfx.playStarShard || sfx.playCondenserHarvest || sfx.playMilestone)) {
      (sfx.playStarShard || sfx.playCondenserHarvest || sfx.playMilestone)();
    }
    if (typeof spawnParticles === "function") {
      spawnParticles(ps.targetX, ps.targetY, ["#a855f7", "#d8b4fe", "#7e22ce", "#fde68a"], 20, 0.9);
    }
    if (typeof addPopup === "function") {
      addPopup(
        `🔮 Purple Shard! +${gained || PURPLE_SHARD_CHARGE}% ${ps.label}`,
        ps.targetX,
        Math.max(24, ps.targetY - 22),
        "#d8b4fe"
      );
    }
    if (typeof updateHUD === "function") updateHUD();
  }

  function getLockedSurfaceStructure(sf) {
    const candidates = [];
    const scale = typeof treeScale === "function" ? treeScale() : 1;

    const pushIfLocked = (list, kind, label, yOff) => {
      (list || []).forEach((obj) => {
        if (!obj || (!obj.witchLocked && !obj.owlLocked)) return;
        if (sf && (sf.unlockShards || []).some((us) => !us.resolved && us.targetObj === obj)) return;
        candidates.push({
          obj,
          kind,
          label,
          yOff,
          x: layout.gridLeft + obj.x * layout.tileW,
          y: layout.surfaceHeight - yOff * scale,
        });
      });
    };

    pushIfLocked(state.trees, "tree", "Magical Tree", 46);
    pushIfLocked(state.spires, "spire", "Lookout Spire", 66);
    pushIfLocked(state.condensers, "condenser", "Starlight Condenser", 40);
    pushIfLocked(state.sundials, "sundial", "Sun-Dial Beacon", 38);

    if (!candidates.length) return null;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  function spawnUnlockStarShard(force = false) {
    const sf = ensureStarfallState();
    if (!sf) return null;
    if (!force && (sf.unlockShardSpawned || sf.unlockShards.length >= 1)) return null;

    const target = getLockedSurfaceStructure(sf);
    if (!target) return null;

    sf.unlockShardSpawned = true;
    const driftDir = target.x > layout.width * 0.5 ? -1 : 1;
    const startX = clamp(target.x + driftDir * 24, layout.gridLeft + 18, layout.width - 18);
    const startY = -18;
    const shard = {
      id: Date.now() + Math.random(),
      targetObj: target.obj,
      kind: target.kind,
      label: target.label,
      yOff: target.yOff,
      startX,
      startY,
      x: startX,
      y: startY,
      targetX: target.x,
      targetY: target.y,
      elapsed: 0,
      dur: UNLOCK_SHARD_FALL_SEC,
      resolved: false,
      trail: [],
      seed: Math.random() * 10,
    };
    sf.unlockShards.push(shard);
    if (typeof addPopup === "function") {
      addPopup(`✨ Cleansing Shard descending on ${target.label}...`, target.x, Math.max(26, target.y - 26), "#fef08a");
    }
    return shard;
  }

  function impactUnlockStarShard(us) {
    if (!us || us.resolved) return;
    us.resolved = true;
    const sf = ensureStarfallState();
    const obj = us.targetObj;
    const listMap = {
      tree: state.trees,
      spire: state.spires,
      condenser: state.condensers,
      sundial: state.sundials,
    };
    const alive = (listMap[us.kind] || []).includes(obj);
    if (!alive || (!obj.witchLocked && !obj.owlLocked)) return;

    const wasWitch = !!obj.witchLocked;
    const wasOwl = !!obj.owlLocked;
    obj.witchLocked = false;
    obj.owlLocked = false;

    if (state.barnOwlCycle && state.barnOwlCycle.activeUnlock && state.barnOwlCycle.activeUnlock.obj === obj) {
      state.barnOwlCycle.activeUnlock = null;
    }

    if (sf) {
      sf.unlockImpacts.push({
        x: us.targetX,
        y: us.targetY,
        wasWitch,
        wasOwl,
        t: 0,
        dur: 1.25,
      });
    }

    if (typeof sfx !== "undefined" && (sfx.playCrownDiamond || sfx.playStarShard || sfx.playMilestone)) {
      (sfx.playCrownDiamond || sfx.playStarShard || sfx.playMilestone)();
    }
    if (typeof spawnParticles === "function") {
      spawnParticles(
        us.targetX,
        us.targetY,
        ["#fef08a", "#34d399", wasWitch ? "#a855f7" : "#92400e", "#ffffff"],
        24,
        0.95
      );
    }
    const lockTag = wasWitch && wasOwl ? "Witch & Owl locks" : wasWitch ? "Witch lock" : "Owl lock";
    if (typeof addPopup === "function") {
      addPopup(`🔓 Star-Shard cleared ${lockTag} on ${us.label}!`, us.targetX, Math.max(24, us.targetY - 24), "#fef08a");
    }
    if (typeof toast === "function") {
      toast(`🔓 A Golden Cleansing Shard landed on your ${us.label} and broke the ${lockTag}!`, 4800);
    }
    if (typeof updateHUD === "function") updateHUD();
  }

  function impactRogueMeteor(meteor) {
    if (!meteor || meteor.resolved) return;
    meteor.resolved = true;
    const ent = (state.entrances || []).find((e) => e && e.col === meteor.col);
    if (ent && ent.level > 0) {
      ent.level = Math.max(0, ent.level - 1);
      if (typeof recalculateAirflow === "function") recalculateAirflow();
      if (typeof sfx !== "undefined" && (sfx.playMeteorImpact || sfx.playDanger)) {
        (sfx.playMeteorImpact || sfx.playDanger)();
      }
      if (typeof spawnParticles === "function") {
        spawnParticles(meteor.targetX, meteor.targetY, ["#f97316", "#ef4444", "#a8a29e", "#fde047"], 26, 1.05);
      }
      addPopup(`☄️ Meteor chipped mound to Lv.${ent.level}!`, meteor.targetX, meteor.targetY - 20, "#fca5a5");
      if (typeof toast === "function") {
        toast(`☄️ A micro-meteor chipped your mound at col ${ent.col + 1} down to Lv.${ent.level}! Repack it before the next storm.`, 5000);
      }
      if (typeof updateHUD === "function") updateHUD();
    }
  }

  // ---------- Main Update ----------
  function updateStarfallSky(dt) {
    if (!state || !state.running || state.paused) return;
    if (state.tutorial && state.tutorial.active) return;
    const sf = ensureStarfallState();
    if (!sf) return;
    dt = Math.min(dt, 0.1);
    sf.clock += dt;

    sf.skyAlpha = clamp(sf.skyAlpha + (sf.active ? dt * 0.8 : -dt * 0.8), 0, 1);

    // Step fading background streaks & purple crystal absorption waves
    sf.streaks = sf.streaks.filter((st) => {
      st.life += dt;
      st.x += st.vx * dt;
      st.y += st.vy * dt;
      return st.life < st.maxLife;
    });
    sf.purpleImpacts = sf.purpleImpacts.filter((imp) => {
      imp.t += dt;
      return imp.t < imp.dur;
    });
    sf.unlockImpacts = sf.unlockImpacts.filter((imp) => {
      imp.t += dt;
      return imp.t < imp.dur;
    });

    const now = state.time || 0;
    if (!sf.active) {
      if (now >= sf.nextTriggerAt) {
        if (canStartStarfallNow()) {
          startStarfallSky();
        } else {
          sf.nextTriggerAt = now + 5;
        }
      }
      return;
    }

    if (typeof witchEraBusy === "function" && witchEraBusy()) {
      endStarfallSky(true);
      return;
    }

    sf.timeLeft -= dt;
    if (sf.timeLeft <= 0) {
      endStarfallSky(false);
      return;
    }

    // Background streaking meteors
    sf.streakTimer -= dt;
    if (sf.streakTimer <= 0) {
      sf.streakTimer = rand(0.32, 0.78);
      spawnBgMeteorStreak(sf);
    }

    // Fallen Star-Shards
    sf.shardTimer -= dt;
    if (sf.shardTimer <= 0) {
      sf.shardTimer = SHARD_INTERVAL;
      spawnStarShard();
    }
    sf.shards = sf.shards.filter((s) => {
      if (s.collected) return false;
      if (!s.landed) {
        s.fallT += dt;
        const u = clamp(s.fallT / s.fallDur, 0, 1);
        const ease = 1 - Math.pow(1 - u, 2.2);
        s.x = s.startX + (s.targetX - s.startX) * ease;
        s.y = s.startY + (s.targetY - s.startY) * ease;
        if (u >= 1) {
          s.landed = true;
          s.x = s.targetX;
          s.y = s.targetY;
          if (typeof spawnParticles === "function") {
            spawnParticles(s.x, s.y, ["#67e8f9", "#fde047", "#ffffff"], 14, 0.8);
          }
          if (typeof addPopup === "function") {
            addPopup("🌠 Star-Shard landed!", s.x, s.y - 22, "#67e8f9");
          }
        }
      } else {
        s.age += dt;
        if (s.age >= s.maxAge) return false;
      }
      return true;
    });

    // Slow, steady Purple Charged Star-Shards targeting lowest-power Tree/Spire (+60%)
    sf.purpleShardTimer -= dt;
    if (sf.purpleShardTimer <= 0) {
      const spawned = spawnPurpleChargeShard();
      sf.purpleShardTimer = spawned ? PURPLE_SHARD_INTERVAL : 3.5;
    }
    const scale = typeof treeScale === "function" ? treeScale() : 1;
    sf.purpleShards = sf.purpleShards.filter((ps) => {
      if (ps.resolved) return false;
      const alive =
        ps.kind === "tree"
          ? (state.trees || []).includes(ps.targetObj)
          : (state.spires || []).includes(ps.targetObj);
      if (!alive || ps.targetObj.witchLocked || ps.targetObj.owlLocked) return false;

      // Track live structure position in case the player drags the Tree/Spire while descending
      const draggingTree = state.treeDrag && state.treeDrag.tree === ps.targetObj;
      const draggingSpire = state.spireDrag && state.spireDrag.spire === ps.targetObj;
      ps.targetX = draggingTree
        ? state.treeDrag.px
        : draggingSpire
        ? state.spireDrag.px
        : layout.gridLeft + ps.targetObj.x * layout.tileW;
      ps.targetY = layout.surfaceHeight - ps.yOff * scale;

      ps.elapsed += dt;
      const u = clamp(ps.elapsed / ps.dur, 0, 1);
      // Steady pace with gentle ease-in-out at start & touchdown
      const steady = u * 0.72 + (u * u * (3 - 2 * u)) * 0.28;
      const sway = Math.sin(u * Math.PI * 2 + ps.seed) * 4.5 * (1 - u);
      ps.x = ps.startX + (ps.targetX - ps.startX) * steady + sway;
      ps.y = ps.startY + (ps.targetY - ps.startY) * steady;

      ps.trail.push({ x: ps.x, y: ps.y });
      if (ps.trail.length > 20) ps.trail.shift();

      if (u >= 1) {
        impactPurpleChargeShard(ps);
        return false;
      }
      return true;
    });

    // Golden Cleansing Star-Shard (max 1 per cycle) -> unlocks 1 Owl-locked or Witch-locked building
    if (!sf.unlockShardSpawned) {
      sf.unlockShardTimer -= dt;
      if (sf.unlockShardTimer <= 0) {
        const spawned = spawnUnlockStarShard(false);
        if (!spawned) sf.unlockShardTimer = 2.5;
      }
    }
    sf.unlockShards = sf.unlockShards.filter((us) => {
      if (us.resolved) return false;
      const listMap = {
        tree: state.trees,
        spire: state.spires,
        condenser: state.condensers,
        sundial: state.sundials,
      };
      const alive = (listMap[us.kind] || []).includes(us.targetObj);
      if (!alive || (!us.targetObj.witchLocked && !us.targetObj.owlLocked)) return false;

      const dragPx =
        state.treeDrag && state.treeDrag.tree === us.targetObj
          ? state.treeDrag.px
          : state.spireDrag && state.spireDrag.spire === us.targetObj
          ? state.spireDrag.px
          : state.condenserDrag && state.condenserDrag.condenser === us.targetObj
          ? state.condenserDrag.px
          : state.sundialDrag && state.sundialDrag.sundial === us.targetObj
          ? state.sundialDrag.px
          : null;
      us.targetX = typeof dragPx === "number" ? dragPx : layout.gridLeft + us.targetObj.x * layout.tileW;
      us.targetY = layout.surfaceHeight - us.yOff * scale;

      us.elapsed += dt;
      const u = clamp(us.elapsed / us.dur, 0, 1);
      const steady = u * 0.72 + (u * u * (3 - 2 * u)) * 0.28;
      const sway = Math.sin(u * Math.PI * 2 + us.seed) * 4.0 * (1 - u);
      us.x = us.startX + (us.targetX - us.startX) * steady + sway;
      us.y = us.startY + (us.targetY - us.startY) * steady;

      us.trail.push({ x: us.x, y: us.y });
      if (us.trail.length > 20) us.trail.shift();

      if (u >= 1) {
        impactUnlockStarShard(us);
        return false;
      }
      return true;
    });

    // Rogue Micro-Meteors targeting mounds
    sf.meteorTimer -= dt;
    if (sf.meteorTimer <= 0) {
      sf.meteorTimer = METEOR_INTERVAL;
      spawnRogueMicroMeteor();
    }
    sf.rogueMeteors = sf.rogueMeteors.filter((m) => {
      if (m.resolved) return false;
      const ent = (state.entrances || []).find((e) => e && e.col === m.col);
      if (!ent || ent.level <= 0) return false;
      m.targetX = layout.gridLeft + (ent.col + 0.5) * layout.tileW;
      m.targetY = layout.surfaceHeight - ent.level * 11;
      m.elapsed += dt;
      const u = clamp(m.elapsed / m.dur, 0, 1);
      m.x = m.startX + (m.targetX - m.startX) * u;
      m.y = m.startY + (m.targetY - m.startY) * u;
      if (u >= 1) {
        impactRogueMeteor(m);
        return false;
      }
      return true;
    });
  }

  // ---------- Rendering: Deep Indigo Sky & Streaking Meteors ----------
  function drawStarfallSkyBackdrop() {
    if (!state || state.view !== "burrow") return;
    const sf = state.starfallSky;
    const hasPostFx =
      (sf && sf.purpleImpacts && sf.purpleImpacts.length > 0) ||
      (sf && sf.unlockImpacts && sf.unlockImpacts.length > 0);
    if (!sf || (sf.skyAlpha <= 0.01 && !hasPostFx)) return;

    const W = layout.width;
    const sh = layout.surfaceHeight;
    const a = sf.skyAlpha;
    const t = sf.clock || 0;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, sh);
    ctx.clip();
    ctx.globalAlpha = a;

    // 1. Deep Cosmic Indigo Gradient
    const sg = ctx.createLinearGradient(0, 0, 0, sh);
    sg.addColorStop(0, "rgba(5, 7, 26, 0.96)");
    sg.addColorStop(0.52, "rgba(23, 25, 78, 0.90)");
    sg.addColorStop(1, "rgba(55, 48, 138, 0.80)");
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, W, sh);

    // 2. Subtle Milky-Way Nebula Diagonal Band
    const neb = ctx.createLinearGradient(0, sh * 0.1, W, sh * 0.85);
    neb.addColorStop(0, "rgba(99, 102, 241, 0)");
    neb.addColorStop(0.35, "rgba(129, 140, 248, 0.16)");
    neb.addColorStop(0.65, "rgba(56, 189, 248, 0.14)");
    neb.addColorStop(1, "rgba(168, 85, 247, 0)");
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, W, sh);

    // 3. Dense Twinkling Starfield
    for (let i = 0; i < 34; i++) {
      const sx = ((i * 59 + 13) % 100) / 100 * W;
      const sy = 6 + ((i * 31 + 9) % 100) / 100 * (sh * 0.72);
      const tw = 0.3 + 0.7 * Math.abs(Math.sin(t * 3.1 + i * 1.6));
      ctx.fillStyle = i % 3 === 0 ? `rgba(165, 243, 252, ${tw})` : `rgba(224, 231, 255, ${tw})`;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 5 === 0 ? 1.5 : 1.0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Streaking Background Meteors
    ctx.lineCap = "round";
    sf.streaks.forEach((st) => {
      const p = st.life / st.maxLife;
      const fade = Math.sin(p * Math.PI);
      const mag = Math.hypot(st.vx, st.vy) || 1;
      const tailX = st.x - (st.vx / mag) * st.len;
      const tailY = st.y - (st.vy / mag) * st.len;

      const mg = ctx.createLinearGradient(st.x, st.y, tailX, tailY);
      mg.addColorStop(0, "#ffffff");
      mg.addColorStop(0.35, st.col);
      mg.addColorStop(1, "rgba(99, 102, 241, 0)");
      ctx.globalAlpha = a * fade * 0.92;
      ctx.strokeStyle = mg;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(st.x, st.y);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(st.x, st.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
  }

  // ---------- Rendering: Fallen Star-Shards & Rogue Micro-Meteors ----------
  function drawStarfallSkyEntities() {
    if (!state || state.view !== "burrow") return;
    const sf = state.starfallSky;
    const hasPostFx =
      (sf && sf.purpleImpacts && sf.purpleImpacts.length > 0) ||
      (sf && sf.unlockImpacts && sf.unlockImpacts.length > 0);
    if (!sf || (sf.skyAlpha <= 0.01 && !hasPostFx)) return;

    const a = sf.skyAlpha;
    const t = sf.clock || 0;

    ctx.save();
    ctx.globalAlpha = a;

    // 1. Fallen Star-Shards
    sf.shards.forEach((s) => {
      if (s.collected) return;
      const rem = Math.max(0, s.maxAge - s.age);
      const blink = s.landed && rem < 3 ? 0.45 + 0.55 * Math.abs(Math.sin(t * 7)) : 1;

      ctx.save();
      ctx.globalAlpha = a * blink;

      if (!s.landed) {
        // Falling meteor tail
        const tg = ctx.createLinearGradient(s.x, s.y, s.x + 34, s.y - 34);
        tg.addColorStop(0, "rgba(255, 255, 255, 0.95)");
        tg.addColorStop(0.4, "rgba(103, 232, 249, 0.7)");
        tg.addColorStop(1, "rgba(99, 102, 241, 0)");
        ctx.strokeStyle = tg;
        ctx.lineWidth = 4.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x + 34, s.y - 34);
        ctx.stroke();
      }

      ctx.translate(s.x, s.y + (s.landed ? Math.sin(t * 4 + s.seed) * 1.4 : 0));

      const aura = ctx.createRadialGradient(0, -2, 2, 0, -2, 24);
      aura.addColorStop(0, "rgba(255, 255, 255, 0.85)");
      aura.addColorStop(0.45, "rgba(103, 232, 249, 0.45)");
      aura.addColorStop(1, "rgba(99, 102, 241, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -2, 24, 0, Math.PI * 2);
      ctx.fill();

      // Faceted cyan-gold crystal shard
      const cg = ctx.createLinearGradient(-7, -11, 7, 8);
      cg.addColorStop(0, "#ffffff");
      cg.addColorStop(0.45, "#67e8f9");
      cg.addColorStop(1, "#6366f1");
      ctx.fillStyle = cg;
      ctx.strokeStyle = "#e0f2fe";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(7.5, -2);
      ctx.lineTo(3.5, 8);
      ctx.lineTo(-4.5, 8);
      ctx.lineTo(-7.5, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (s.landed) {
        ctx.strokeStyle = "rgba(165, 243, 252, 0.9)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, -1, 15, -Math.PI / 2, -Math.PI / 2 + (rem / s.maxAge) * Math.PI * 2);
        ctx.stroke();

        ctx.font = "900 7.5px Nunito, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#e0f2fe";
        ctx.fillText("SHARD!", 0, -19);
      }

      ctx.restore();
    });

    // 1b. Slow, Steady Purple Charged Star-Shards (+60% Tree/Spire recharge)
    (sf.purpleShards || []).forEach((ps) => {
      if (ps.resolved) return;
      const u = clamp(ps.elapsed / ps.dur, 0, 1);
      const pulse = 0.85 + 0.15 * Math.sin(t * 5 + ps.seed);

      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Subtle dashed guidance thread from crystal to target building crown
      ctx.strokeStyle = "rgba(192, 132, 252, 0.36)";
      ctx.lineWidth = 1.15;
      ctx.setLineDash([4, 5]);
      ctx.lineDashOffset = -t * 16;
      ctx.beginPath();
      ctx.moveTo(ps.x, ps.y + 10);
      ctx.lineTo(ps.targetX, ps.targetY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Soft landing ring around the target building's power core
      const ringR = 16 - u * 4;
      ctx.strokeStyle = "rgba(216, 180, 254, 0.65)";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(ps.targetX, ps.targetY, ringR * pulse, 0, Math.PI * 2);
      ctx.stroke();

      // Delicate twin violet-and-gold descending ribbon trail
      for (let i = 1; i < ps.trail.length; i++) {
        const p0 = ps.trail[i - 1];
        const p1 = ps.trail[i];
        const ratio = i / ps.trail.length;
        ctx.globalAlpha = a * ratio * 0.62;
        ctx.strokeStyle = i % 3 === 0 ? "#fde68a" : "#a855f7";
        ctx.lineWidth = 1.1 + ratio * 2.8;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      ctx.globalAlpha = a;

      // Detailed multi-faceted royal-amethyst crystal shard
      ctx.save();
      ctx.translate(ps.x, ps.y);

      // Gentle matte amethyst aura (visible, not blinding)
      const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, 22 * pulse);
      aura.addColorStop(0, "rgba(192, 132, 252, 0.34)");
      aura.addColorStop(0.55, "rgba(126, 34, 206, 0.18)");
      aura.addColorStop(1, "rgba(88, 28, 135, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 22 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Thin rotating engraved amethyst orbit ring + 2 tiny orbiting crystal flecks
      ctx.save();
      ctx.rotate(t * 1.4 + ps.seed);
      ctx.strokeStyle = "rgba(233, 213, 255, 0.58)";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12.5, 5.2, 0.3, 0, Math.PI * 2);
      ctx.stroke();
      [0, Math.PI].forEach((ang, idx) => {
        ctx.fillStyle = idx === 0 ? "#fde68a" : "#d8b4fe";
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * 12.5, Math.sin(ang) * 5.2, 1.4, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();

      // Sculpted crystal body with distinct left/right/center facets
      const rot = Math.sin(t * 2.2 + ps.seed) * 0.12;
      ctx.rotate(rot);

      // Base body silhouette
      ctx.fillStyle = "#7e22ce";
      ctx.strokeStyle = "#1e1b4b";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(7.2, -3.5);
      ctx.lineTo(4.6, 8.5);
      ctx.lineTo(0, 13.5);
      ctx.lineTo(-4.6, 8.5);
      ctx.lineTo(-7.2, -3.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Upper-left sunlit lavender facet
      ctx.fillStyle = "#e9d5ff";
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(0, -2.5);
      ctx.lineTo(-7.2, -3.5);
      ctx.closePath();
      ctx.fill();

      // Upper-right royal violet facet
      ctx.fillStyle = "#a855f7";
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(7.2, -3.5);
      ctx.lineTo(0, -2.5);
      ctx.closePath();
      ctx.fill();

      // Lower-left mid-amethyst facet
      ctx.fillStyle = "#9333ea";
      ctx.beginPath();
      ctx.moveTo(-7.2, -3.5);
      ctx.lineTo(0, -2.5);
      ctx.lineTo(0, 13.5);
      ctx.lineTo(-4.6, 8.5);
      ctx.closePath();
      ctx.fill();

      // Lower-right deep plum shadow facet
      ctx.fillStyle = "#581c87";
      ctx.beginPath();
      ctx.moveTo(7.2, -3.5);
      ctx.lineTo(4.6, 8.5);
      ctx.lineTo(0, 13.5);
      ctx.lineTo(0, -2.5);
      ctx.closePath();
      ctx.fill();

      // Crisp inner facet ridge lines
      ctx.strokeStyle = "rgba(243, 232, 255, 0.72)";
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(0, 13.5);
      ctx.moveTo(-7.2, -3.5);
      ctx.lineTo(0, -2.5);
      ctx.lineTo(7.2, -3.5);
      ctx.stroke();

      // Clear +60% tag floating above the shard
      ctx.rotate(-rot);
      ctx.font = "900 8px Nunito, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#e9d5ff";
      ctx.fillText("🔮 +60%", 0, -18);

      ctx.restore();
      ctx.restore();
    });

    // 1c. Amethyst absorption wave when a Purple Shard lands on a Tree/Spire
    (sf.purpleImpacts || []).forEach((imp) => {
      const p = clamp(imp.t / imp.dur, 0, 1);
      const fade = 1 - p;
      ctx.save();
      ctx.translate(imp.x, imp.y);
      ctx.globalAlpha = fade * 0.9;
      ctx.lineCap = "round";

      // Twin expanding diamond-and-circle charge rings
      ctx.strokeStyle = "#c084fc";
      ctx.lineWidth = 2.2 * fade + 0.4;
      ctx.beginPath();
      ctx.arc(0, 0, 10 + p * 32, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 1.2 * fade + 0.3;
      const dr = 8 + p * 22;
      ctx.beginPath();
      ctx.moveTo(0, -dr);
      ctx.lineTo(dr * 0.8, 0);
      ctx.lineTo(0, dr);
      ctx.lineTo(-dr * 0.8, 0);
      ctx.closePath();
      ctx.stroke();

      // Three rising charge chevrons
      ctx.strokeStyle = "#e9d5ff";
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 3; i++) {
        const cy = -4 - i * 6 - p * 18;
        ctx.beginPath();
        ctx.moveTo(-5, cy + 3);
        ctx.lineTo(0, cy - 1.5);
        ctx.lineTo(5, cy + 3);
        ctx.stroke();
      }
      ctx.restore();
    });

    // 1d. Golden Cleansing Star-Shard (1 per cycle — unlocks Owl/Witch lock)
    (sf.unlockShards || []).forEach((us) => {
      if (us.resolved) return;
      const u = clamp(us.elapsed / us.dur, 0, 1);
      const pulse = 0.86 + 0.14 * Math.sin(t * 4.8 + us.seed);

      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Crisp dashed golden guide line down to the locked building
      ctx.strokeStyle = "rgba(253, 224, 71, 0.42)";
      ctx.lineWidth = 1.15;
      ctx.setLineDash([4, 5]);
      ctx.lineDashOffset = -t * 16;
      ctx.beginPath();
      ctx.moveTo(us.x, us.y + 10);
      ctx.lineTo(us.targetX, us.targetY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Target cleansing ring on the locked building
      const ringR = 17 - u * 4;
      ctx.strokeStyle = "rgba(254, 240, 138, 0.72)";
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.arc(us.targetX, us.targetY, ringR * pulse, 0, Math.PI * 2);
      ctx.stroke();

      // Twin ivory-gold & emerald ribbon wake
      for (let i = 1; i < us.trail.length; i++) {
        const p0 = us.trail[i - 1];
        const p1 = us.trail[i];
        const ratio = i / us.trail.length;
        ctx.globalAlpha = a * ratio * 0.65;
        ctx.strokeStyle = i % 3 === 0 ? "#34d399" : "#eab308";
        ctx.lineWidth = 1.1 + ratio * 2.6;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      ctx.globalAlpha = a;

      ctx.save();
      ctx.translate(us.x, us.y);

      // Subtle warm halo (non-glare)
      const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, 21 * pulse);
      aura.addColorStop(0, "rgba(254, 243, 199, 0.34)");
      aura.addColorStop(0.55, "rgba(52, 211, 153, 0.16)");
      aura.addColorStop(1, "rgba(16, 185, 129, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 21 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Rotating brass key-ring halo with two emerald beads
      ctx.save();
      ctx.rotate(-t * 1.5 + us.seed);
      ctx.strokeStyle = "rgba(234, 179, 8, 0.72)";
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.ellipse(0, 0, 13, 5.4, -0.25, 0, Math.PI * 2);
      ctx.stroke();
      [0, Math.PI].forEach((ang, idx) => {
        ctx.fillStyle = idx === 0 ? "#34d399" : "#fef3c7";
        ctx.strokeStyle = "#451a03";
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * 13, Math.sin(ang) * 5.4, 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      ctx.restore();

      // Sculpted ivory-gold & emerald prism crystal
      const rot = Math.sin(t * 2.1 + us.seed) * 0.1;
      ctx.rotate(rot);

      ctx.fillStyle = "#d97706";
      ctx.strokeStyle = "#451a03";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, -14.5);
      ctx.lineTo(7.4, -3);
      ctx.lineTo(4.6, 8.5);
      ctx.lineTo(0, 13.5);
      ctx.lineTo(-4.6, 8.5);
      ctx.lineTo(-7.4, -3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Sunlit ivory-cream top-left facet
      ctx.fillStyle = "#fffbeb";
      ctx.beginPath();
      ctx.moveTo(0, -14.5);
      ctx.lineTo(0, -2.5);
      ctx.lineTo(-7.4, -3);
      ctx.closePath();
      ctx.fill();

      // Antique gold top-right facet
      ctx.fillStyle = "#facc15";
      ctx.beginPath();
      ctx.moveTo(0, -14.5);
      ctx.lineTo(7.4, -3);
      ctx.lineTo(0, -2.5);
      ctx.closePath();
      ctx.fill();

      // Emerald-jade lower-left facet
      ctx.fillStyle = "#10b981";
      ctx.beginPath();
      ctx.moveTo(-7.4, -3);
      ctx.lineTo(0, -2.5);
      ctx.lineTo(0, 13.5);
      ctx.lineTo(-4.6, 8.5);
      ctx.closePath();
      ctx.fill();

      // Warm bronze-amber lower-right facet
      ctx.fillStyle = "#b45309";
      ctx.beginPath();
      ctx.moveTo(7.4, -3);
      ctx.lineTo(4.6, 8.5);
      ctx.lineTo(0, 13.5);
      ctx.lineTo(0, -2.5);
      ctx.closePath();
      ctx.fill();

      // Crisp inner facet lines + tiny central keyhole sigil
      ctx.strokeStyle = "rgba(255, 251, 235, 0.8)";
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(0, -14.5);
      ctx.lineTo(0, 13.5);
      ctx.moveTo(-7.4, -3);
      ctx.lineTo(0, -2.5);
      ctx.lineTo(7.4, -3);
      ctx.stroke();

      ctx.fillStyle = "#451a03";
      ctx.beginPath();
      ctx.arc(0, -3.5, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-0.9, -2.5);
      ctx.lineTo(0.9, -2.5);
      ctx.lineTo(1.2, 1.4);
      ctx.lineTo(-1.2, 1.4);
      ctx.closePath();
      ctx.fill();

      ctx.rotate(-rot);
      ctx.font = "900 8px Nunito, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fef08a";
      ctx.fillText("🔓 UNLOCK", 0, -18.5);

      ctx.restore();
      ctx.restore();
    });

    // 1e. Lock-shatter & golden cleansing wave on unlock touchdown
    (sf.unlockImpacts || []).forEach((imp) => {
      const p = clamp(imp.t / imp.dur, 0, 1);
      const fade = 1 - p;
      ctx.save();
      ctx.translate(imp.x, imp.y);
      ctx.globalAlpha = fade * 0.92;
      ctx.lineCap = "round";

      // Expanding gold & emerald purification rings
      ctx.strokeStyle = "#eab308";
      ctx.lineWidth = 2.2 * fade + 0.5;
      ctx.beginPath();
      ctx.arc(0, 0, 10 + p * 36, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 1.4 * fade + 0.3;
      ctx.beginPath();
      ctx.arc(0, 0, 6 + p * 26, 0, Math.PI * 2);
      ctx.stroke();

      // 6 snapping lock-curse / owl-feather shards flying outward
      const shardCol = imp.wasWitch ? "#9333ea" : "#92400e";
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + p * 0.9;
        const dist = 8 + p * 30;
        const sx = Math.cos(ang) * dist;
        const sy = Math.sin(ang) * dist;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(ang + p * 4);
        ctx.fillStyle = i % 2 === 0 ? shardCol : "#1e1b4b";
        ctx.strokeStyle = "#fde68a";
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(-3.2, 0);
        ctx.lineTo(0, -1.8);
        ctx.lineTo(3.2, 0);
        ctx.lineTo(0, 1.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    });

    // 2. Rogue Micro-Meteors + Mound Target Reticle
    sf.rogueMeteors.forEach((m) => {
      if (m.resolved) return;
      const u = clamp(m.elapsed / m.dur, 0, 1);
      const pulse = 0.75 + 0.25 * Math.sin(t * 14);

      ctx.save();

      // Dashed trajectory line & pulsing warning reticle on target mound
      ctx.strokeStyle = "rgba(251, 146, 60, 0.55)";
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(m.targetX, m.targetY);
      ctx.stroke();
      ctx.setLineDash([]);

      const retR = (18 - u * 7) * pulse;
      ctx.strokeStyle = "#f97316";
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(m.targetX, m.targetY, Math.max(7, retR), 0, Math.PI * 2);
      ctx.stroke();

      // Fiery meteor tail & rock core
      const tailX = m.x + 28;
      const tailY = m.y - 26;
      const fg = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
      fg.addColorStop(0, "#fef08a");
      fg.addColorStop(0.45, "#f97316");
      fg.addColorStop(1, "rgba(239, 68, 68, 0)");
      ctx.strokeStyle = fg;
      ctx.lineWidth = 8;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();

      ctx.fillStyle = "#451a03";
      ctx.strokeStyle = "#fb923c";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(m.x - 1.5, m.y + 1.5, 2.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = "900 8px Nunito, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fde047";
      ctx.fillText("TAP TO DEFLECT!", m.x, m.y - 13);

      ctx.restore();
    });

    ctx.restore();
  }

  // ---------- Priority Tap & Swipe Input for Shards & Rogue Meteors ----------
  function tryCollectStarfallAt(e, stopEvent) {
    if (!state || !state.running || state.paused || state.view !== "burrow") return false;
    if (typeof canvas === "undefined" || e.target !== canvas) return false;
    const sf = state.starfallSky;
    if (!sf || !sf.active) return false;

    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const touch = e.pointerType === "touch" || (typeof isTouchDevice === "function" && isTouchDevice());
    const metR = touch ? 40 : 30;
    const retR = touch ? 32 : 24;
    const sX = touch ? 40 : 28;
    const sTop = touch ? 44 : 30;
    const sBot = touch ? 28 : 22;

    // 1. Deflect incoming Rogue Micro-Meteor (generous hitbox on meteor OR target reticle)
    for (const m of sf.rogueMeteors) {
      if (m.resolved) continue;
      if (
        Math.hypot(mx - m.x, my - m.y) <= metR ||
        Math.hypot(mx - m.targetX, my - m.targetY) <= retR
      ) {
        if (stopEvent) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
        deflectRogueMeteor(m);
        return true;
      }
    }

    // 2. Collect Fallen Star-Shards (covers crystal, glow & "SHARD!" label)
    for (const s of sf.shards) {
      if (s.collected) continue;
      if (Math.abs(mx - s.x) <= sX && my >= s.y - sTop && my <= s.y + sBot) {
        if (stopEvent) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
        collectStarShard(s);
        return true;
      }
    }
    return false;
  }

  window.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button > 0) return;
      tryCollectStarfallAt(e, true);
    },
    true
  );

  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "touch" && !(e.buttons & 1)) return;
      if (state && (state.condenserDrag || state.sundialDrag || state.treeDrag || state.spireDrag || state.fairyStatueDrag)) return;
      tryCollectStarfallAt(e, false);
    },
    true
  );

  window.ensureStarfallState = ensureStarfallState;
  window.isStarfallSkyActive = isStarfallSkyActive;
  window.startStarfallSky = startStarfallSky;
  window.endStarfallSky = endStarfallSky;
  window.spawnStarShard = spawnStarShard;
  window.spawnPurpleChargeShard = spawnPurpleChargeShard;
  window.spawnUnlockStarShard = spawnUnlockStarShard;
  window.spawnRogueMicroMeteor = spawnRogueMicroMeteor;
  window.getStarfallCondenserRateMult = getStarfallCondenserRateMult;
  window.updateStarfallSky = updateStarfallSky;
  window.drawStarfallSkyBackdrop = drawStarfallSkyBackdrop;
  window.drawStarfallSkyEntities = drawStarfallSkyEntities;
})();