// ============================================================================
// BARN OWL (Every 100s for 36s: 9 HP, Dark Espresso/Umber, Hunts 2 Pups,
// Then Locks Attacking Structures in 9s Each; Good Fairy Brother Unlocks in
// 6.5s Per Structure After All Gifts Are Dropped)
// ============================================================================
(function installBarnOwl() {
  const OWL_INTERVAL = 180;
  const OWL_DURATION = 24;
  const OWL_MAX_HP = 6;
  const MAX_HUNT_BY_OWL = 2;

  // Deliberate pacing & delays so each step feels weighty and readable
  const HUNT_START_DELAY = 1.5;
  const OWL_PERCH_WINDUP_SEC = 1.3;
  const OWL_LOCK_SEC = 9.0;
  const POST_LOCK_PAUSE_SEC = 1.2;
  const BROTHER_APPROACH_DELAY = 1.1;
  const BROTHER_REMOVE_SEC = 6.5;
  const BROTHER_UNLOCK_SETTLE_SEC = 1.3;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  };

  function getMobileOwlScale() {
    if (typeof layout === "undefined" || !layout) return 1;
    const isCompact = layout.width <= 720 || (layout.surfaceHeight || 180) <= 135;
    if (!isCompact) return 1;
    const wRatio = clamp((layout.width - 300) / 420, 0, 1);
    return lerp(0.58, 0.78, wRatio);
  }

  function ensureOwlState() {
    if (!state) return null;
    if (!state.barnOwlCycle) {
      state.barnOwlCycle = {
        active: false,
        nextTriggerAt: OWL_INTERVAL,
        timeLeft: 0,
        owl: null,
        clock: 0,
        activeUnlock: null,
      };
    }
    if (typeof state.barnOwlCycle.clock !== "number") state.barnOwlCycle.clock = 0;
    return state.barnOwlCycle;
  }

  function getAttackingStructures() {
    if (!state) return [];
    const list = [];
    (state.trees || []).forEach((obj) => {
      if (obj) list.push({ type: "tree", label: "Magical Tree", obj, yOff: 44 });
    });
    (state.spires || []).forEach((obj) => {
      if (obj) list.push({ type: "spire", label: "Lookout Spire", obj, yOff: 54 });
    });
    return list;
  }

  function findGroundPupNear(fromX) {
    if (!state || !Array.isArray(state.dogs)) return null;
    const candidates = state.dogs.filter((d) => {
      if (!d || d.role === "sentinel" || d.dead) return false;
      if (typeof d.life === "number" && d.life <= 0) return false;
      const onGround = d.state !== "hiding" && (d.y === undefined || d.y <= 0.25);
      return onGround;
    });
    if (candidates.length === 0) return null;
    candidates.sort((a, b) => {
      const ax = layout.gridLeft + (a.x || 0) * layout.tileW;
      const bx = layout.gridLeft + (b.x || 0) * layout.tileW;
      return Math.abs(ax - fromX) - Math.abs(bx - fromX);
    });
    return candidates[0];
  }

  function eliminateGroundPupByOwl(owl, pup) {
    if (!pup || pup.dead) return;
    pup.life = 0;
    pup.dead = true;
    if (typeof pup.onDeath === "function") pup.onDeath("owl");
    if (typeof recordPupDeath === "function") recordPupDeath();
    else if (state.stats) state.stats.deaths = (state.stats.deaths || 0) + 1;

    const px = layout.gridLeft + (pup.x || 0) * layout.tileW;
    const py = layout.surfaceHeight - 10;

    if (Array.isArray(state.dogs)) {
      state.dogs = state.dogs.filter((d) => d !== pup && d.id !== pup.id);
    }

    if (typeof sfx !== "undefined" && sfx.playDanger) sfx.playDanger();
    if (typeof spawnParticles === "function") {
      spawnParticles(px, py, ["#3b1608", "#7f1d1d", "#f59e0b", "#fef08a"], 20, 0.85);
    }
    if (typeof addPopup === "function") {
      addPopup("🦉 Hunted by Barn Owl!", px, py - 18, "#fb923c");
    }

    owl.hunted = (owl.hunted || 0) + 1;
    owl.targetPup = null;
    owl.postActionPause = 0.85;
  }

  function pickNextUnlockableStructure(owl) {
    const candidates = getAttackingStructures().filter(
      (b) => !b.obj.owlLocked && !b.obj.witchLocked
    );
    if (candidates.length === 0) return null;
    candidates.sort((a, b) => {
      const ax = layout.gridLeft + a.obj.x * layout.tileW;
      const bx = layout.gridLeft + b.obj.x * layout.tileW;
      return Math.abs(ax - owl.x) - Math.abs(bx - owl.x);
    });
    return candidates[0];
  }

  function startBarnOwl() {
    const oc = ensureOwlState();
    if (!oc || !state) return;

    const startX = (typeof layout !== "undefined" && layout.width ? layout.width : 900) + 65;
    const startY = Math.max(
      34,
      (typeof layout !== "undefined" && layout.surfaceHeight ? layout.surfaceHeight : 220) * 0.30
    );

    oc.active = true;
    oc.timeLeft = OWL_DURATION;
    oc.nextTriggerAt = (state.time || 0) + OWL_INTERVAL;
    oc.owl = {
      x: startX,
      y: startY,
      baseY: startY,
      vx: 0,
      dir: -1,
      face: -1,
      hp: OWL_MAX_HP,
      maxHp: OWL_MAX_HP,
      hunted: 0,
      targetPup: null,
      mode: "intro_glide", // "intro_glide" | "hunting" | "flying_to_structure" | "perching_lock" | "departing"
      introTimer: 0,
      postActionPause: 0,
      targetStruct: null,
      lockTimer: 0,
      wingPhase: 0,
      hitFlash: 0,
    };

    if (typeof sfx !== "undefined") {
      try {
        if (typeof sfx.playWitchSkyStart === "function") sfx.playWitchSkyStart();
        else if (typeof sfx.playDanger === "function") sfx.playDanger();
      } catch (_) {}
    }
    if (typeof toast === "function") {
      toast(
        "🦉 A brooding Barn Owl glides in! She hunts up to 2 ground pups, then wraps attacking structures in feathers.",
        4200
      );
    }
    if (typeof addPopup === "function") {
      addPopup("🦉 Barn Owl Stalks the Sky!", layout.width * 0.65, 42, "#fb923c");
    }
    if (typeof updateHUD === "function") updateHUD();
  }

  function damageBarnOwl(amount = 1, hitX, hitY) {
    const oc = ensureOwlState();
    if (!oc || !oc.active || !oc.owl || oc.owl.hp <= 0) return false;
    const owl = oc.owl;
    owl.hp = Math.max(0, owl.hp - amount);
    owl.hitFlash = 0.28;

    if (typeof spawnParticles === "function") {
      spawnParticles(
        hitX ?? owl.x,
        hitY ?? owl.y,
        ["#4a1e0c", "#9a3412", "#fbbf24", "#ffffff"],
        14,
        0.75
      );
    }

    if (owl.hp <= 0) {
      if (typeof addPopup === "function") addPopup("🦉 Barn Owl Driven Off!", owl.x, owl.y - 24, "#fde68a");
      if (typeof toast === "function") toast("🦉 The Barn Owl was driven off before locking more structures!", 3400);
      oc.active = false;
      oc.owl = null;
      return true;
    }
    return false;
  }

  function updateFairyBrotherOwlUnlock(dt, oc) {
    const bs = state && state.brotherSky;
    // Good (beneficial) Fairy Brother only removes owl feathers AFTER dropping all 4 gifts
    const goodBrotherReady = !!(
      bs &&
      bs.active &&
      bs.mode === "beneficial" &&
      bs.brother &&
      !bs.brother.departing &&
      bs.giftRun &&
      bs.giftRun.dropIndex >= 4
    );

    if (!goodBrotherReady) {
      oc.activeUnlock = null;
      return;
    }

    const lockedStructs = getAttackingStructures().filter((b) => b.obj.owlLocked);
    if (lockedStructs.length === 0) {
      oc.activeUnlock = null;
      return;
    }

    if (!oc.activeUnlock || !lockedStructs.some((b) => b.obj === oc.activeUnlock.obj)) {
      lockedStructs.sort((a, b) => {
        const ax = layout.gridLeft + a.obj.x * layout.tileW;
        const bx = layout.gridLeft + b.obj.x * layout.tileW;
        return Math.abs(ax - bs.brother.x) - Math.abs(bx - bs.brother.x);
      });
      oc.activeUnlock = {
        type: lockedStructs[0].type,
        label: lockedStructs[0].label,
        obj: lockedStructs[0].obj,
        yOff: lockedStructs[0].yOff,
        approachTimer: 0,
        timer: 0,
        dur: BROTHER_REMOVE_SEC,
        settleTimer: 0,
        completed: false,
      };
    }

    const au = oc.activeUnlock;
    const sf = typeof treeScale === "function" ? treeScale() : 1;
    const tx = layout.gridLeft + au.obj.x * layout.tileW;
    const ty = layout.surfaceHeight - au.yOff * sf;

    // Slow, steady drift above the locked structure
    bs.brother.x += (tx - bs.brother.x) * Math.min(1, dt * 1.15);
    const hoverTargetY = Math.max(36, ty - 28 * sf);
    bs.brother.y += (hoverTargetY - bs.brother.y) * Math.min(1, dt * 1.2);
    bs.brother.castAnim = Math.max(bs.brother.castAnim || 0, 0.85);

    if (!au.completed) {
      au.approachTimer = (au.approachTimer || 0) + dt;
      if (au.approachTimer < BROTHER_APPROACH_DELAY) {
        return;
      }

      au.timer += dt;
      if (Math.random() < dt * 4) {
        if (typeof spawnParticles === "function") {
          spawnParticles(
            tx + (Math.random() - 0.5) * 26 * sf,
            ty + (Math.random() - 0.5) * 28 * sf,
            ["#fef08a", "#6ee7b7", "#d97706"],
            1,
            0.45
          );
        }
      }

      if (au.timer >= au.dur) {
        au.timer = au.dur;
        au.obj.owlLocked = false;
        au.completed = true;
        au.settleTimer = 0;
        if (typeof sfx !== "undefined" && sfx.playMilestone) sfx.playMilestone();
        if (typeof spawnParticles === "function") {
          spawnParticles(tx, ty, ["#fde047", "#6ee7b7", "#ffffff", "#b45309"], 26, 0.95);
        }
        if (typeof addPopup === "function") {
          addPopup(`✨ Owl feathers purified! ${au.label} freed`, tx, ty - 28, "#6ee7b7");
        }
      }
    } else {
      au.settleTimer = (au.settleTimer || 0) + dt;
      if (au.settleTimer >= BROTHER_UNLOCK_SETTLE_SEC) {
        oc.activeUnlock = null;
      }
    }
  }

  function updateBarnOwl(dt) {
    if (!state || !state.running || state.paused) return;
    const oc = ensureOwlState();
    if (!oc) return;

    dt = Math.min(dt, 0.1);
    oc.clock += dt;

    const now = state.time || 0;
    if (!oc.active && !oc.owl && now >= oc.nextTriggerAt) {
      startBarnOwl();
    }

    // Fairy Brother good-form feather removal (after dropping all 4 gifts)
    updateFairyBrotherOwlUnlock(dt, oc);

    if (!oc.active || !oc.owl) {
      if (oc.owl) {
        oc.owl.x += 95 * dt;
        if (oc.owl.x > (layout.width || 900) + 85) oc.owl = null;
      }
      return;
    }

    const owl = oc.owl;
    // Track horizontal velocity so the owl banks into its turns
    const ivx = owl.lastX === undefined ? 0 : (owl.x - owl.lastX) / Math.max(dt, 0.001);
    owl.lastX = owl.x;
    owl.vxSmooth = lerp(owl.vxSmooth || 0, ivx, Math.min(1, dt * 4));
    owl.roll = clamp(owl.vxSmooth / 420, -0.24, 0.24);
    oc.timeLeft = Math.max(0, oc.timeLeft - dt);
    owl.wingPhase += dt * (owl.mode === "perching_lock" ? 1.8 : 5.2);
    owl.hitFlash = Math.max(0, (owl.hitFlash || 0) - dt);

    if (oc.timeLeft <= 0 && owl.mode !== "departing") {
      owl.mode = "departing";
      owl.targetStruct = null;
      owl.targetPup = null;
    }

    const groundY = layout.surfaceHeight - 10;
    const sf = typeof treeScale === "function" ? treeScale() : 1;

    if (owl.mode === "intro_glide") {
      owl.introTimer = (owl.introTimer || 0) + dt;
      const perchX = layout.gridLeft + COLS * layout.tileW * 0.68;
      const perchY = Math.max(36, layout.surfaceHeight * 0.32);
      owl.dir = -1;
      owl.face += (owl.dir - owl.face) * Math.min(1, dt * 4);
      owl.x += (perchX - owl.x) * Math.min(1, dt * 1.45);
      owl.y += (perchY + Math.sin(owl.wingPhase * 0.6) * 4 - owl.y) * Math.min(1, dt * 1.6);

      if (owl.introTimer >= HUNT_START_DELAY) {
        owl.mode = "hunting";
      }
    } else if (owl.mode === "hunting") {
      if ((owl.postActionPause || 0) > 0) {
        owl.postActionPause = Math.max(0, owl.postActionPause - dt);
        owl.y += (owl.baseY + Math.sin(owl.wingPhase * 0.6) * 3 - owl.y) * Math.min(1, dt * 2.5);
        return;
      }

      if (owl.hunted >= MAX_HUNT_BY_OWL) {
        owl.mode = "flying_to_structure";
        owl.targetPup = null;
        owl.targetStruct = pickNextUnlockableStructure(owl);
        if (!owl.targetStruct) owl.mode = "departing";
        return;
      }

      if (
        !owl.targetPup ||
        owl.targetPup.dead ||
        (typeof owl.targetPup.life === "number" && owl.targetPup.life <= 0) ||
        owl.targetPup.state === "hiding" ||
        owl.targetPup.y > 0.25
      ) {
        owl.targetPup = findGroundPupNear(owl.x);
      }

      if (!owl.targetPup) {
        owl.mode = "flying_to_structure";
        owl.targetStruct = pickNextUnlockableStructure(owl);
        if (!owl.targetStruct) owl.mode = "departing";
        return;
      }

      const gx = layout.gridLeft + (owl.targetPup.x || 0) * layout.tileW;
      const gy = groundY;
      const dx = gx - owl.x;
      const dy = gy - owl.y;
      const dist = Math.hypot(dx, dy);

      if (Math.abs(dx) > 2) owl.dir = dx >= 0 ? 1 : -1;
      owl.face += (owl.dir - owl.face) * Math.min(1, dt * 5.5);

      const speed = 82;
      if (dist > 1) {
        const step = Math.min(dist, speed * dt);
        owl.x += (dx / dist) * step;
        owl.y += (dy / dist) * step;
      }

      if (dist < 14) {
        eliminateGroundPupByOwl(owl, owl.targetPup);
        if (owl.hunted >= MAX_HUNT_BY_OWL) {
          owl.mode = "flying_to_structure";
          owl.targetStruct = pickNextUnlockableStructure(owl);
          if (!owl.targetStruct) owl.mode = "departing";
        }
      }
    } else if (owl.mode === "flying_to_structure") {
      if ((owl.postActionPause || 0) > 0) {
        owl.postActionPause = Math.max(0, owl.postActionPause - dt);
        return;
      }

      if (!owl.targetStruct || owl.targetStruct.obj.owlLocked || owl.targetStruct.obj.witchLocked) {
        owl.targetStruct = pickNextUnlockableStructure(owl);
        if (!owl.targetStruct) {
          owl.mode = "departing";
          return;
        }
      }

      const sx = layout.gridLeft + owl.targetStruct.obj.x * layout.tileW;
      const sy = layout.surfaceHeight - owl.targetStruct.yOff * sf - 14 * sf;
      const dx = sx - owl.x;
      const dy = sy - owl.y;
      const dist = Math.hypot(dx, dy);

      if (Math.abs(dx) > 2) owl.dir = dx >= 0 ? 1 : -1;
      owl.face += (owl.dir - owl.face) * Math.min(1, dt * 5);

      const speed = 78;
      if (dist > 2) {
        const step = Math.min(dist, speed * dt);
        owl.x += (dx / dist) * step;
        owl.y += (dy / dist) * step;
      } else {
        owl.x = sx;
        owl.y = sy;
        owl.mode = "perching_lock";
        owl.lockTimer = 0;
        if (typeof addPopup === "function") {
          addPopup(`🦉 Owl settles on ${owl.targetStruct.label}...`, sx, sy - 22, "#fb923c");
        }
      }
    } else if (owl.mode === "perching_lock") {
      if (!owl.targetStruct || owl.targetStruct.obj.witchLocked) {
        owl.mode = "flying_to_structure";
        owl.targetStruct = pickNextUnlockableStructure(owl);
        if (!owl.targetStruct) owl.mode = "departing";
        return;
      }

      const sx = layout.gridLeft + owl.targetStruct.obj.x * layout.tileW;
      const sy = layout.surfaceHeight - owl.targetStruct.yOff * sf - 14 * sf;
      owl.x = sx;
      owl.y = sy + Math.sin(owl.wingPhase * 0.65) * 1.4;

      owl.lockTimer += dt;
      const lockProgress = clamp(
        (owl.lockTimer - OWL_PERCH_WINDUP_SEC) / Math.max(0.1, OWL_LOCK_SEC - OWL_PERCH_WINDUP_SEC),
        0,
        1
      );

      if (Math.random() < dt * (4.5 + lockProgress * 6)) {
        if (typeof spawnParticles === "function") {
          spawnParticles(
            sx + (Math.random() - 0.5) * 22 * sf,
            sy + 10 * sf,
            ["#3b1608", "#78350f", "#d97706", "#ef4444"],
            1,
            0.5
          );
        }
      }

      if (owl.lockTimer >= OWL_LOCK_SEC) {
        owl.targetStruct.obj.owlLocked = true;
        if (typeof sfx !== "undefined" && sfx.playDarkStrike) sfx.playDarkStrike();
        if (typeof spawnParticles === "function") {
          spawnParticles(sx, sy + 12 * sf, ["#2c1006", "#78350f", "#d97706", "#fde047"], 24, 0.9);
        }
        if (typeof addPopup === "function") {
          addPopup(`🔒 Owl-Locked ${owl.targetStruct.label}!`, sx, sy - 24, "#f59e0b");
        }
        owl.targetStruct = null;
        owl.lockTimer = 0;
        owl.postActionPause = POST_LOCK_PAUSE_SEC;
        const nextStruct = pickNextUnlockableStructure(owl);
        if (nextStruct) {
          owl.targetStruct = nextStruct;
          owl.mode = "flying_to_structure";
        } else {
          owl.mode = "departing";
        }
      }
    } else if (owl.mode === "departing") {
      const exitX = (layout.width || 900) + 85;
      const exitY = 24;
      owl.dir = 1;
      owl.face += (1 - owl.face) * Math.min(1, dt * 4);
      owl.x += (exitX - owl.x) * Math.min(1, dt * 1.65);
      owl.y += (exitY - owl.y) * Math.min(1, dt * 1.45);
      if (owl.x > (layout.width || 900) + 55) {
        oc.active = false;
        oc.owl = null;
      }
    }
  }

  // ==========================================================================
  // OWL ART — palette, feather primitive, character, plumage, badge
  // ==========================================================================
  const OWL_COL = {
    ink: "#120502",
    deep: "#1c0a04",
    espresso: "#2d1106",
    umber: "#4a1e0c",
    chestnut: "#6b2d12",
    tawny: "#9a5a26",
    buff: "#c89a64",
    cream: "#ecd9b0",
    rim: "#b45309",
  };
  const FLASH = "#fff7e0";
  const tone = (hit, c) => (hit ? FLASH : c);

  // Deterministic pseudo-random so speckles stay put instead of shimmering
  function seeded(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  }

  // A single barbed feather, drawn along +x from the local origin.
  function owlFeather(len, w, fill, edge, tip, barbs) {
    ctx.beginPath();
    ctx.moveTo(0, -w * 0.45);
    ctx.bezierCurveTo(len * 0.35, -w * 0.78, len * 0.82, -w * 0.62, len, -w * 0.05);
    ctx.bezierCurveTo(len * 0.84, w * 0.66, len * 0.36, w * 0.8, 0, w * 0.45);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (tip) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = tip;
      ctx.fillRect(len * 0.74, -w, len * 0.4, w * 2);
      ctx.restore();
    }
    ctx.strokeStyle = edge;
    ctx.lineWidth = 0.55;
    ctx.stroke();

    ctx.strokeStyle = "rgba(236, 217, 176, 0.5)";
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.moveTo(len * 0.04, 0);
    ctx.lineTo(len * 0.96, -w * 0.04);
    ctx.stroke();

    if (barbs) {
      ctx.strokeStyle = "rgba(236, 217, 176, 0.2)";
      ctx.lineWidth = 0.35;
      ctx.beginPath();
      for (let i = 1; i <= 4; i++) {
        const bx = len * (0.14 + i * 0.17);
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx + len * 0.1, -w * 0.42);
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx + len * 0.1, w * 0.42);
      }
      ctx.stroke();
    }
  }

  // One wing, built from layered coverts, secondaries and a fan of primaries.
  function drawOwlWing(side, ang, spread, hit, flap, perching) {
    const C = OWL_COL;
    ctx.save();
    ctx.translate(side * 5.5, -3.5);
    ctx.scale(side, 1);
    ctx.rotate(ang);
    ctx.scale(spread, spread);

    // Secondaries (inner trailing edge)
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.translate(1.5 + i * 2.7, 5.2 - i * 0.25);
      ctx.rotate(1.2 - i * 0.1 + flap * 0.04 * i);
      owlFeather(11.2 - i * 0.6, 3.7, tone(hit, i % 2 ? C.umber : C.chestnut), C.deep, tone(hit, C.ink), false);
      ctx.restore();
    }

    // Primaries (outer fan) — outermost drawn last so it sits on top
    const lens = [14.8, 15.8, 15.2, 14.0, 12.4, 10.6];
    for (let i = 5; i >= 0; i--) {
      ctx.save();
      ctx.translate(12 + i * 0.35, -2.8 + i * 1.55);
      const fan = perching ? i * 0.08 : i * 0.115;
      ctx.rotate(-0.1 + fan + (-flap * 0.07 * (1 - i / 6)));
      owlFeather(lens[i], 3.3, tone(hit, i % 2 ? C.espresso : C.umber), C.deep, tone(hit, C.ink), true);
      ctx.restore();
    }

    // Covert rows (scalloped shoulder feathers)
    for (let r = 0; r < 3; r++) {
      const count = 5 - r;
      for (let k = 0; k < count; k++) {
        ctx.save();
        ctx.translate(2.2 + k * 2.65 + r * 0.7, -3.4 + r * 3.1);
        ctx.rotate(0.85 + r * 0.06);
        const shade = r === 0 ? C.tawny : r === 1 ? C.chestnut : C.umber;
        owlFeather(5.9 - r * 0.5, 3.5, tone(hit, shade), C.deep, null, false);
        ctx.restore();
      }
    }

    // Buff speckles dusting the wing
    ctx.fillStyle = hit ? "rgba(255,255,255,0.7)" : "rgba(236, 217, 176, 0.55)";
    for (let i = 0; i < 9; i++) {
      const px = 3 + seeded(i + side * 9) * 15;
      const py = -3 + seeded(i * 2 + 4) * 9;
      ctx.beginPath();
      ctx.arc(px, py, 0.5 + seeded(i + 21) * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }

    // Leading edge (arm) rim light
    ctx.strokeStyle = hit ? FLASH : "rgba(251, 191, 36, 0.55)";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(0, -3.9);
    ctx.quadraticCurveTo(10, -7.4, 17.5, -4.6);
    ctx.stroke();

    ctx.restore();
  }

  function drawBarnOwlCharacter(owl, t) {
    if (!owl) return;
    const C = OWL_COL;
    const hit = (owl.hitFlash || 0) > 0;
    const flap = Math.sin(owl.wingPhase);
    const perching = owl.mode === "perching_lock";
    const hunting = owl.mode === "hunting";
    const scale = 1.54 * getMobileOwlScale();
    const breath = 1 + Math.sin(t * 2.1) * 0.014;

    ctx.save();
    ctx.translate(owl.x, owl.y);

    const auraR = (perching ? 24 : 28) * scale;
    const aura = ctx.createRadialGradient(0, 0, 3, 0, 0, auraR);
    aura.addColorStop(0, hit ? "rgba(255,247,224,0.38)" : "rgba(127, 29, 29, 0.18)");
    aura.addColorStop(0.55, "rgba(59, 22, 8, 0.10)");
    aura.addColorStop(1, "rgba(20, 8, 3, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Bank into the direction of travel, then face left/right
    ctx.rotate(perching ? 0 : clamp(owl.roll || 0, -0.24, 0.24));
    ctx.scale((owl.face || owl.dir || 1) * scale, scale);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // ---------- Wings (behind body) ----------
    const wingSpread = perching ? 0.8 : 1.0;
    [-1, 1].forEach((side) => {
      const ang = perching ? 0.52 + Math.sin(t * 2.2) * 0.025 : -0.32 + flap * 0.48;
      drawOwlWing(side, ang, wingSpread, hit, flap, perching);
    });

    // ---------- Tail fan ----------
    for (let i = -2; i <= 2; i++) {
      ctx.save();
      ctx.translate(i * 1.9, 9.5);
      ctx.rotate(Math.PI / 2 + i * 0.15 + Math.sin(t * 1.6 + i) * 0.025);
      owlFeather(9.4 - Math.abs(i) * 0.7, 3.5, tone(hit, i % 2 ? C.espresso : C.umber), C.deep, tone(hit, C.ink), false);
      // pale tail bars
      ctx.strokeStyle = "rgba(200, 154, 100, 0.4)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(3.4, -1.4);
      ctx.lineTo(3.4, 1.4);
      ctx.moveTo(6.0, -1.2);
      ctx.lineTo(6.0, 1.2);
      ctx.stroke();
      ctx.restore();
    }

    // ---------- Feathered legs & talons ----------
    const reach = perching ? 1.0 : hunting ? 1.0 : 0.45;
    [-1, 1].forEach((side) => {
      const lx = side * 3.5;
      // Leg "trousers"
      const lg = ctx.createLinearGradient(lx, 8, lx, 14);
      lg.addColorStop(0, tone(hit, C.buff));
      lg.addColorStop(1, tone(hit, C.tawny));
      ctx.fillStyle = lg;
      ctx.strokeStyle = C.deep;
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.roundRect(lx - 1.7, 8, 3.4, 5.2 + reach * 1.8, 1.6);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "rgba(92, 36, 14, 0.55)";
      ctx.lineWidth = 0.4;
      ctx.beginPath();
      for (let k = 0; k < 3; k++) {
        ctx.moveTo(lx - 1.2, 9.6 + k * 1.5);
        ctx.lineTo(lx + 1.2, 10.3 + k * 1.5);
      }
      ctx.stroke();

      // Three curled toes with dark hooked claws
      const ty = 13.2 + reach * 1.8;
      const spreadT = 0.5 + reach * 0.5;
      [-1, 0, 1].forEach((toe) => {
        const ex = lx + toe * 2.2 * spreadT;
        const ey = ty + 2.6 + (toe === 0 ? 0.5 : 0);
        ctx.strokeStyle = tone(hit, "#d6a75f");
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(lx, ty);
        ctx.quadraticCurveTo(lx + toe * 1.4 * spreadT, ty + 1.8, ex, ey);
        ctx.stroke();
        ctx.strokeStyle = tone(hit, C.ink);
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.quadraticCurveTo(ex + toe * 0.5, ey + 1.4, ex - toe * 0.4, ey + 2.2);
        ctx.stroke();
      });
    });

    // ---------- Body ----------
    const bodyGrad = ctx.createLinearGradient(0, -12, 0, 13);
    bodyGrad.addColorStop(0, tone(hit, C.umber));
    bodyGrad.addColorStop(0.5, tone(hit, "#3a1708"));
    bodyGrad.addColorStop(1, tone(hit, C.deep));
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = tone(hit, C.rim);
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.ellipse(0, 1.5, 9.6 * breath, 11.8 * breath, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Chest: buff chevron scallops + speckles
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 1.5, 9.1 * breath, 11.3 * breath, 0, 0, Math.PI * 2);
    ctx.clip();
    const chest = ctx.createRadialGradient(0, 4, 1, 0, 4, 10);
    chest.addColorStop(0, hit ? "rgba(255,255,255,0.5)" : "rgba(200, 154, 100, 0.34)");
    chest.addColorStop(1, "rgba(200, 154, 100, 0)");
    ctx.fillStyle = chest;
    ctx.fillRect(-10, -4, 20, 18);
    ctx.strokeStyle = hit ? "rgba(255,255,255,0.65)" : "rgba(214, 167, 95, 0.55)";
    ctx.lineWidth = 0.6;
    for (let r = 0; r < 5; r++) {
      const y = 3 + r * 2.5;
      const rel = Math.min(1, Math.abs((y - 1.5) / 11.5));
      const halfW = 9.2 * Math.sqrt(Math.max(0.05, 1 - rel * rel));
      const n = Math.max(2, Math.floor((halfW * 2) / 3.3));
      for (let k = 0; k < n; k++) {
        const x = -halfW + (k + 0.5 + (r % 2) * 0.5) * ((halfW * 2) / n);
        ctx.beginPath();
        ctx.arc(x, y, 1.5, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
    }
    ctx.fillStyle = "rgba(20, 6, 2, 0.5)";
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      ctx.arc(-6 + seeded(i + 3) * 12, 2 + seeded(i + 40) * 11, 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // ---------- Head & heart-shaped facial disc ----------
    const headTilt = perching ? Math.sin(t * 0.9) * 0.05 : Math.sin(t * 1.3) * 0.02;
    ctx.save();
    ctx.translate(0, -5.5);
    ctx.rotate(headTilt);
    ctx.translate(0, 5.5);

    // Skull cap (flows into the body)
    const headGrad = ctx.createLinearGradient(0, -14, 0, -2);
    headGrad.addColorStop(0, tone(hit, C.chestnut));
    headGrad.addColorStop(1, tone(hit, C.umber));
    ctx.fillStyle = headGrad;
    ctx.strokeStyle = tone(hit, C.rim);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(0, -6.4, 9.4, 7.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Facial disc (heart shape)
    const discPath = () => {
      ctx.beginPath();
      ctx.arc(-3.5, -5.6, 4.8, 0, Math.PI * 2);
      ctx.arc(3.5, -5.6, 4.8, 0, Math.PI * 2);
      ctx.moveTo(-6.4, -2.6);
      ctx.quadraticCurveTo(-3.4, 1.4, 0, 2.4);
      ctx.quadraticCurveTo(3.4, 1.4, 6.4, -2.6);
      ctx.closePath();
    };
    const disc = ctx.createRadialGradient(0, -5.2, 0.8, 0, -4.6, 9);
    disc.addColorStop(0, tone(hit, "#f0dcb4"));
    disc.addColorStop(0.65, tone(hit, "#d2a874"));
    disc.addColorStop(1, tone(hit, "#a8794a"));
    ctx.fillStyle = disc;
    discPath();
    ctx.fill();

    // Dark facial ruff outline + radiating ruff feathers
    ctx.strokeStyle = tone(hit, "#4e1f0c");
    ctx.lineWidth = 1.25;
    discPath();
    ctx.stroke();
    ctx.strokeStyle = hit ? "rgba(255,255,255,0.7)" : "rgba(78, 31, 12, 0.55)";
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = Math.PI * (0.02 + (i / 15) * 0.96);
      const cxL = a < Math.PI / 2 ? 3.5 : -3.5;
      const aa = a < Math.PI / 2 ? a * 2 : (a - Math.PI / 2) * 2;
      const ax = cxL + Math.cos(Math.PI + aa * 0.5 + (cxL > 0 ? 0 : Math.PI * 0.5)) * 4.8;
      const ay = -5.6 + Math.sin(Math.PI + aa * 0.5 + (cxL > 0 ? 0 : Math.PI * 0.5)) * 4.8;
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax + (ax > 0 ? 0.9 : -0.9), ay - 0.8);
    }
    ctx.stroke();

    // Dark eye patches
    ctx.fillStyle = "rgba(40, 14, 5, 0.62)";
    ctx.beginPath();
    ctx.ellipse(-3.0, -5.6, 3.0, 3.3, -0.25, 0, Math.PI * 2);
    ctx.ellipse(3.0, -5.6, 3.0, 3.3, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Eyes: glowing amber-to-crimson iris, round pupil, catch-light, blink
    const bp = (t + 1.3) % 4.8;
    const blink = bp < 0.16 ? Math.sin((bp / 0.16) * Math.PI) : 0;
    [-1, 1].forEach((side) => {
      const ex = side * 3.0;
      const ey = -5.6;
      const iris = ctx.createRadialGradient(ex, ey, 0.2, ex, ey, 2.3);
      iris.addColorStop(0, "#fde047");
      iris.addColorStop(0.55, "#f97316");
      iris.addColorStop(1, "#7f1d1d");
      ctx.fillStyle = hit ? "#ffffff" : iris;
      ctx.beginPath();
      ctx.arc(ex, ey, 2.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#070203";
      ctx.beginPath();
      ctx.arc(ex + side * 0.1, ey, 1.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255, 255, 240, 0.95)";
      ctx.beginPath();
      ctx.arc(ex - 0.65, ey - 0.75, 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255, 255, 240, 0.5)";
      ctx.beginPath();
      ctx.arc(ex + 0.7, ey + 0.65, 0.25, 0, Math.PI * 2);
      ctx.fill();
      if (blink > 0.02) {
        ctx.fillStyle = "#3a1708";
        ctx.beginPath();
        ctx.ellipse(ex, ey, 2.4, 2.4 * blink, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Heavy furrowed brow
      ctx.strokeStyle = "#2b0a05";
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(side * 6.3, -8.7);
      ctx.quadraticCurveTo(side * 3.6, -8.6, side * 1.0, -6.9);
      ctx.stroke();
      ctx.strokeStyle = hit ? "rgba(255,255,255,0.7)" : "rgba(200, 154, 100, 0.45)";
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(side * 6.0, -9.3);
      ctx.quadraticCurveTo(side * 3.6, -9.2, side * 1.4, -7.7);
      ctx.stroke();
    });

    // Hooked beak (horn gradient, nostrils, cutting edge)
    const beak = ctx.createLinearGradient(0, -4.4, 0, 0);
    beak.addColorStop(0, tone(hit, "#f3d9a1"));
    beak.addColorStop(1, tone(hit, "#a8793a"));
    ctx.fillStyle = beak;
    ctx.strokeStyle = "#451a03";
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(-1.9, -4.3);
    ctx.lineTo(1.9, -4.3);
    ctx.quadraticCurveTo(1.5, -1.2, 0.3, 0.3);
    ctx.quadraticCurveTo(-0.2, 0.55, -0.45, -0.1);
    ctx.quadraticCurveTo(-1.5, -1.4, -1.9, -4.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(40, 14, 5, 0.75)";
    ctx.beginPath();
    ctx.arc(-0.7, -3.3, 0.28, 0, Math.PI * 2);
    ctx.arc(0.7, -3.3, 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore(); // head tilt

    // ---------- HP pips ----------
    const pipW = 3.0;
    const gap = 0.6;
    const total = owl.maxHp * pipW + (owl.maxHp - 1) * gap;
    const x0 = -total / 2;
    ctx.fillStyle = "rgba(18, 7, 3, 0.9)";
    ctx.beginPath();
    ctx.roundRect(x0 - 1.5, -23.6, total + 3, 5.4, 2.7);
    ctx.fill();
    ctx.strokeStyle = "rgba(180, 83, 9, 0.7)";
    ctx.lineWidth = 0.5;
    ctx.stroke();
    for (let i = 0; i < owl.maxHp; i++) {
      const full = i < owl.hp;
      ctx.fillStyle = full ? (owl.hp <= 3 ? "#ef4444" : "#ea580c") : "rgba(120, 53, 15, 0.35)";
      ctx.beginPath();
      ctx.roundRect(x0 + i * (pipW + gap), -22.7, pipW, 3.6, 1.2);
      ctx.fill();
    }

    ctx.restore();
  }

  // Overlapping feather mantle wrapped top-to-bottom around a locked structure
  function drawFeatherPlumageOnStructure(cx, topY, bottomY, wingSpread, prog, unlocking, t, sf) {
    const C = OWL_COL;
    const height = Math.max(22, bottomY - topY);
    const rows = 9;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Shroud behind the mantle
    const shroudGrad = ctx.createLinearGradient(cx, topY, cx, bottomY);
    shroudGrad.addColorStop(0, "rgba(28, 10, 4, 0.6)");
    shroudGrad.addColorStop(0.6, "rgba(69, 26, 3, 0.38)");
    shroudGrad.addColorStop(1, "rgba(18, 6, 2, 0.7)");
    ctx.fillStyle = shroudGrad;
    ctx.beginPath();
    ctx.roundRect(cx - wingSpread * 0.72, topY, wingSpread * 1.44, height, 8 * sf);
    ctx.fill();

    // Purifying glow while the Fairy Brother works
    if (unlocking) {
      const glow = ctx.createRadialGradient(cx, topY + height * 0.45, 2, cx, topY + height * 0.45, wingSpread * 1.6);
      glow.addColorStop(0, `rgba(110, 231, 183, ${0.28 * prog + 0.1})`);
      glow.addColorStop(1, "rgba(110, 231, 183, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(cx - wingSpread * 1.7, topY - 10 * sf, wingSpread * 3.4, height + 20 * sf);
    }

    [-1, 1].forEach((side) => {
      const spanX = side * wingSpread;

      // Mantle sheath
      const wg = ctx.createLinearGradient(cx, topY, cx + spanX, bottomY);
      wg.addColorStop(0, "#3d180a");
      wg.addColorStop(0.5, "#6b2d12");
      wg.addColorStop(1, "#220c04");
      ctx.fillStyle = wg;
      ctx.strokeStyle = unlocking ? "#6ee7b7" : "#b45309";
      ctx.lineWidth = 1.4 * sf;
      ctx.beginPath();
      ctx.moveTo(cx + side * 2, topY);
      ctx.bezierCurveTo(cx + spanX * 0.72, topY - 3 * sf, cx + spanX * 1.04, topY + height * 0.45, cx + spanX * 0.86, bottomY);
      ctx.quadraticCurveTo(cx + spanX * 0.35, bottomY + 3 * sf, cx + side * 2, bottomY - 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Two staggered layers of feathers: back layer darker, front layer brighter
      for (let layer = 0; layer < 2; layer++) {
        for (let r = 0; r < rows; r++) {
          const u = r / (rows - 1);
          const fy = lerp(topY + 3 * sf, bottomY - 5 * sf, u) + (layer ? (height / rows) * 0.45 : 0);
          if (fy > bottomY - 2 * sf) continue;
          const rowReach = (0.42 + Math.sin(u * Math.PI * 0.85 + 0.25) * 0.52) * spanX * (layer ? 0.94 : 1);
          const featherLen = Math.abs(rowReach) * 0.8;
          const featherW = Math.max(4.8 * sf, (height / rows) * 0.62);
          const flutter = Math.sin(t * 2.4 + r * 1.15 + side + layer * 0.9) * 1.6 * sf;
          const peel = unlocking ? prog : 0;

          const fxStart = cx + side * (3 * sf + peel * 14 * sf);
          const fxEnd = fxStart + side * featherLen * (1 - peel * 0.35);
          const fyEnd = fy + featherW * 0.9 + flutter - peel * 6 * sf;
          const dx = fxEnd - fxStart;
          const dy = fyEnd - fy;
          const len = Math.hypot(dx, dy);

          ctx.save();
          if (unlocking) ctx.globalAlpha = Math.max(0.15, 1 - prog * 0.82);
          ctx.translate(fxStart, fy);
          ctx.rotate(Math.atan2(dy, dx));

          const fg = ctx.createLinearGradient(0, 0, len, 0);
          if (layer === 0) {
            fg.addColorStop(0, "#2e1006");
            fg.addColorStop(0.7, "#4a1e0c");
            fg.addColorStop(1, "#7c3213");
          } else {
            fg.addColorStop(0, r % 2 === 0 ? "#5c240e" : "#7c3213");
            fg.addColorStop(0.7, "#3b1507");
            fg.addColorStop(1, "#d97706");
          }
          owlFeather(
            len,
            featherW * (layer ? 1.0 : 1.15),
            fg,
            unlocking ? "rgba(167, 243, 208, 0.75)" : "rgba(251, 191, 36, 0.5)",
            null,
            layer === 1
          );
          ctx.restore();
        }
      }

      // Buff speckles dusted across the mantle
      ctx.fillStyle = unlocking ? "rgba(209, 250, 229, 0.45)" : "rgba(236, 217, 176, 0.4)";
      for (let i = 0; i < 14; i++) {
        const px = cx + side * (3 * sf + seeded(i + side * 31) * wingSpread * 0.8);
        const py = topY + 4 * sf + seeded(i * 3 + 7) * (height - 8 * sf);
        ctx.beginPath();
        ctx.arc(px, py, (0.6 + seeded(i + 90) * 0.5) * sf, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // Crown tuft at the top
    for (let k = -2; k <= 2; k++) {
      ctx.save();
      ctx.translate(cx + k * 2.2 * sf, topY + 3 * sf);
      ctx.rotate(-Math.PI / 2 + k * 0.28 + Math.sin(t * 2 + k) * 0.05);
      if (unlocking) ctx.globalAlpha = Math.max(0.15, 1 - prog * 0.82);
      owlFeather((9 - Math.abs(k) * 1.3) * sf, 4 * sf, k % 2 ? "#5c240e" : "#7c3213", "rgba(251, 191, 36, 0.5)", "#1c0a04", false);
      ctx.restore();
    }

    // Progress ring above the structure
    if (prog > 0 && prog < 1) {
      const rx = cx;
      const ry = topY - 12 * sf;
      ctx.lineWidth = 2.6 * sf;
      ctx.strokeStyle = "rgba(18, 7, 3, 0.65)";
      ctx.beginPath();
      ctx.arc(rx, ry, 8.5 * sf, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = unlocking ? "#6ee7b7" : "#fb923c";
      ctx.lineWidth = 2.2 * sf;
      ctx.beginPath();
      ctx.arc(rx, ry, 8.5 * sf, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawBarnOwlTimerBadge(owl, timeLeft) {
    if (!owl || typeof timeLeft !== "number") return;
    const secs = Math.max(0, Math.ceil(timeLeft));
    const label = `${secs}s`;
    const urgent = secs <= 6;

    const ms = getMobileOwlScale();
    const badgeScale = Math.max(0.76, ms);
    ctx.save();
    const bx = owl.x + 36 * ms;
    const by = owl.y - 4 * ms;
    ctx.translate(bx, by);
    ctx.scale(badgeScale, badgeScale);
    const pillW = secs >= 100 ? 36 : 30;
    const pillH = 17;

    const pg = ctx.createLinearGradient(0, -pillH / 2, 0, pillH / 2);
    pg.addColorStop(0, "rgba(40, 16, 6, 0.95)");
    pg.addColorStop(1, "rgba(14, 5, 2, 0.95)");
    ctx.fillStyle = pg;
    ctx.strokeStyle = urgent ? "#f87171" : "#f59e0b";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.roundRect(-pillW / 2, -pillH / 2, pillW, pillH, 6);
    ctx.fill();
    ctx.stroke();

    ctx.font = "900 10px Nunito, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = urgent ? "#fca5a5" : "#fef08a";
    ctx.fillText(label, 0, 0.5);
    ctx.restore();
  }

  function drawBarnOwl() {
    if (!state || state.view !== "burrow") return;
    const oc = ensureOwlState();
    if (!oc) return;

    const t = oc.clock;
    const sf = typeof treeScale === "function" ? treeScale() : 1;
    const base = layout.surfaceHeight - 2;

    // Draw top-to-bottom feathers on every owl-locked structure
    getAttackingStructures().forEach((b) => {
      if (!b.obj.owlLocked) return;
      const cx = layout.gridLeft + b.obj.x * layout.tileW;
      const topY = base - (b.yOff + 16) * sf;
      const bottomY = base + 2;
      const isUnlocking = !!(oc.activeUnlock && oc.activeUnlock.obj === b.obj);
      const unlockProg = isUnlocking
        ? clamp(oc.activeUnlock.timer / oc.activeUnlock.dur, 0, 1)
        : 0;
      const spread =
        (23 + Math.sin(t * 2.2 + b.obj.x) * 1.4) *
        sf *
        (isUnlocking ? 1 - unlockProg * 0.45 : 1);

      drawFeatherPlumageOnStructure(cx, topY, bottomY, spread, unlockProg, isUnlocking, t, sf);
    });

    // If owl is currently perching & locking a structure, draw feathers building on the structure
    if (oc.active && oc.owl && oc.owl.mode === "perching_lock" && oc.owl.targetStruct) {
      const b = oc.owl.targetStruct;
      const cx = layout.gridLeft + b.obj.x * layout.tileW;
      const topY = base - (b.yOff + 16) * sf;
      const bottomY = base + 2;
      const p = clamp(
        (oc.owl.lockTimer - OWL_PERCH_WINDUP_SEC) /
          Math.max(0.1, OWL_LOCK_SEC - OWL_PERCH_WINDUP_SEC),
        0,
        1
      );
      if (p > 0) {
        drawFeatherPlumageOnStructure(cx, topY, bottomY, (8 + p * 15) * sf, p, false, t, sf);
      }
    }

    // Soft ground shadow that shrinks and fades with altitude
    if (oc.owl && oc.owl.mode !== "perching_lock") {
      const gy = layout.surfaceHeight - 3;
      const alt = clamp((gy - oc.owl.y) / Math.max(60, layout.surfaceHeight), 0, 1);
      const owlScale = getMobileOwlScale();
      const sw = (24 - alt * 10) * owlScale;
      ctx.save();
      ctx.fillStyle = `rgba(10, 4, 2, ${0.3 * (1 - alt * 0.7)})`;
      ctx.beginPath();
      ctx.ellipse(oc.owl.x, gy, sw, 3.2 * owlScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Draw Barn Owl character + right-side remaining seconds timer
    if (oc.owl) {
      drawBarnOwlCharacter(oc.owl, t);
      if (oc.active) {
        drawBarnOwlTimerBadge(oc.owl, oc.timeLeft);
      }
    }
  }

  // Click/tap near the Barn Owl with Dig tool to strike her
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (!state || !state.running || state.paused || state.view !== "burrow") return;
      const oc = state.barnOwlCycle;
      if (!oc || !oc.active || !oc.owl || oc.owl.hp <= 0) return;
      if (typeof canvas === "undefined" || e.target !== canvas || e.button > 0) return;
      if (state.tool !== "dig" && state.mode !== "dig") return;

      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      if (Math.hypot(mx - oc.owl.x, my - oc.owl.y) <= 28) {
        e.preventDefault();
        e.stopImmediatePropagation();
        damageBarnOwl(1, mx, my);
      }
    },
    true
  );

  function getActiveBarnOwl() {
    const oc = state && state.barnOwlCycle;
    if (!oc || !oc.active || !oc.owl || oc.owl.hp <= 0) return null;
    return oc.owl;
  }

  function shooBarnOwl(pushDist = 110, dmg = 1) {
    const oc = ensureOwlState();
    const owl = getActiveBarnOwl();
    if (!oc || !owl) return false;

    owl.hp = Math.max(0, owl.hp - dmg);
    owl.hitFlash = 0.3;
    owl.targetPup = null;
    owl.targetStruct = null;
    owl.lockTimer = 0;

    const awayDir = owl.x < layout.width * 0.5 ? -1 : 1;
    owl.dir = awayDir;
    owl.face = awayDir;
    owl.x = clamp(owl.x + awayDir * pushDist, -50, (layout.width || 900) + 50);
    owl.y = Math.max(26, owl.y - 22);
    owl.postActionPause = 1.4;

    if (typeof sfx !== "undefined" && (sfx.playShoo || sfx.playAlarm)) {
      (sfx.playShoo || (() => sfx.playAlarm("hawk", false)))();
    }
    if (typeof spawnParticles === "function") {
      spawnParticles(owl.x, owl.y, ["#67e8f9", "#fde047", "#f5d0fe", "#ffffff"], 18, 0.95);
    }
    if (typeof addPopup === "function") {
      addPopup("🔮 Prism Shooed Owl!", owl.x, owl.y - 22, "#67e8f9");
    }

    if (owl.hp <= 0) {
      if (typeof addPopup === "function") addPopup("🦉 Barn Owl Driven Off!", owl.x, owl.y - 34, "#fde68a");
      if (typeof toast === "function") toast("🦉 The Barn Owl was driven off!", 3200);
      oc.active = false;
      oc.owl = null;
      return true;
    }
    return false;
  }

  window.updateBarnOwl = updateBarnOwl;
  window.drawBarnOwl = drawBarnOwl;
  window.startBarnOwl = startBarnOwl;
  window.damageBarnOwl = damageBarnOwl;
  window.getActiveBarnOwl = getActiveBarnOwl;
  window.shooBarnOwl = shooBarnOwl;
})();