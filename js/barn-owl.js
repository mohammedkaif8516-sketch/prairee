// ============================================================================
// BARN OWL (Every 100s for 36s: 9 HP, Dark Espresso/Umber, Hunts 2 Pups,
// Then Locks Attacking Structures in 9s Each; Good Fairy Brother Unlocks in
// 6.5s Per Structure After All Gifts Are Dropped)
// ============================================================================
(function installBarnOwl() {
  const OWL_INTERVAL = 100;
  const OWL_DURATION = 36;
  const OWL_MAX_HP = 9;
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

    if (typeof sfx !== "undefined" && (sfx.playWitchSkyStart || sfx.playDanger)) {
      (sfx.playWitchSkyStart || sfx.playDanger)();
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
      if (Math.random() < dt * 9) {
        if (typeof spawnParticles === "function") {
          spawnParticles(
            tx + (Math.random() - 0.5) * 26 * sf,
            ty + (Math.random() - 0.5) * 28 * sf,
            ["#fef08a", "#6ee7b7", "#ffffff", "#d97706"],
            2,
            0.55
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

  // Draws rich overlapping feathers wrapping the structure from top to bottom
  function drawFeatherPlumageOnStructure(cx, topY, bottomY, wingSpread, prog, unlocking, t, sf) {
    const height = Math.max(22, bottomY - topY);
    const rows = 7;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Subtle dark shroud behind the feather mantle
    const shroudGrad = ctx.createLinearGradient(cx, topY, cx, bottomY);
    shroudGrad.addColorStop(0, "rgba(28, 10, 4, 0.55)");
    shroudGrad.addColorStop(0.6, "rgba(69, 26, 3, 0.35)");
    shroudGrad.addColorStop(1, "rgba(18, 6, 2, 0.65)");
    ctx.fillStyle = shroudGrad;
    ctx.beginPath();
    ctx.roundRect(cx - wingSpread * 0.72, topY, wingSpread * 1.44, height, 8 * sf);
    ctx.fill();

    [-1, 1].forEach((side) => {
      const spanX = side * wingSpread;

      // Outer mantle wing-sheath
      const wg = ctx.createLinearGradient(cx, topY, cx + spanX, bottomY);
      wg.addColorStop(0, "#3d180a");
      wg.addColorStop(0.5, "#6b2d12");
      wg.addColorStop(1, "#220c04");

      ctx.fillStyle = wg;
      ctx.strokeStyle = unlocking ? "#6ee7b7" : "#b45309";
      ctx.lineWidth = 1.4 * sf;

      ctx.beginPath();
      ctx.moveTo(cx + side * 2, topY);
      ctx.bezierCurveTo(
        cx + spanX * 0.72,
        topY - 3 * sf,
        cx + spanX * 1.04,
        topY + height * 0.45,
        cx + spanX * 0.86,
        bottomY
      );
      ctx.quadraticCurveTo(cx + spanX * 0.35, bottomY + 3 * sf, cx + side * 2, bottomY - 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Individual overlapping feathers cascading down the structure
      for (let r = 0; r < rows; r++) {
        const u = r / (rows - 1);
        const fy = lerp(topY + 3 * sf, bottomY - 5 * sf, u);
        const rowReach = (0.42 + Math.sin(u * Math.PI * 0.85 + 0.25) * 0.52) * spanX;
        const featherLen = Math.abs(rowReach) * 0.78;
        const featherW = Math.max(4.5 * sf, (height / rows) * 0.52);
        const flutter = Math.sin(t * 2.4 + r * 1.15 + side) * 1.6 * sf;

        // If unlocking, peel feathers outward & fade them smoothly
        const peel = unlocking ? prog : 0;
        const fxStart = cx + side * (3 * sf + peel * 14 * sf);
        const fxEnd = fxStart + side * featherLen * (1 - peel * 0.35);
        const fyEnd = fy + featherW * 0.85 + flutter - peel * 6 * sf;

        ctx.save();
        if (unlocking) ctx.globalAlpha = Math.max(0.15, 1 - prog * 0.82);

        const fg = ctx.createLinearGradient(fxStart, fy, fxEnd, fyEnd);
        fg.addColorStop(0, r % 2 === 0 ? "#5c240e" : "#7c3213");
        fg.addColorStop(0.7, "#3b1507");
        fg.addColorStop(1, "#d97706");

        ctx.fillStyle = fg;
        ctx.strokeStyle = unlocking ? "rgba(167, 243, 208, 0.7)" : "rgba(251, 191, 36, 0.48)";
        ctx.lineWidth = 0.85 * sf;

        ctx.beginPath();
        ctx.moveTo(fxStart, fy - featherW * 0.35);
        ctx.quadraticCurveTo(
          (fxStart + fxEnd) * 0.5,
          fy - featherW * 0.75 + flutter * 0.5,
          fxEnd,
          fyEnd
        );
        ctx.quadraticCurveTo(
          (fxStart + fxEnd) * 0.52,
          fy + featherW * 0.65,
          fxStart,
          fy + featherW * 0.35
        );
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Central feather shaft (rachis)
        ctx.strokeStyle = unlocking ? "rgba(254, 249, 195, 0.75)" : "rgba(253, 230, 138, 0.45)";
        ctx.lineWidth = 0.7 * sf;
        ctx.beginPath();
        ctx.moveTo(fxStart, fy);
        ctx.lineTo(fxEnd - side * 2 * sf, fyEnd - 1 * sf);
        ctx.stroke();

        ctx.restore();
      }
    });

    // Progress ring above the structure while locking or unlocking
    if (prog > 0 && prog < 1) {
      ctx.strokeStyle = unlocking ? "#6ee7b7" : "#fb923c";
      ctx.lineWidth = 2.2 * sf;
      ctx.beginPath();
      ctx.arc(cx, topY - 12 * sf, 8.5 * sf, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawBarnOwlCharacter(owl, t) {
    if (!owl) return;
    const hit = (owl.hitFlash || 0) > 0;
    const flap = Math.sin(owl.wingPhase);
    const perching = owl.mode === "perching_lock";
    const scale = 1.54;

    ctx.save();
    ctx.translate(owl.x, owl.y);

    // Menacing dark aura beneath/around the Barn Owl
    const auraR = (perching ? 26 : 32) * scale;
    const aura = ctx.createRadialGradient(0, 0, 3, 0, 0, auraR);
    aura.addColorStop(0, hit ? "rgba(255,255,255,0.65)" : "rgba(127, 29, 29, 0.34)");
    aura.addColorStop(0.55, "rgba(59, 22, 8, 0.18)");
    aura.addColorStop(1, "rgba(20, 8, 3, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, auraR, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale((owl.face || owl.dir || 1) * scale, scale);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Dark espresso & umber wings
    [-1, 1].forEach((side) => {
      const wingAng = perching
        ? side * (0.48 + Math.sin(t * 2.2) * 0.03)
        : side * (-0.32 + flap * 0.48);
      const wingScale = perching ? 0.78 : 1.0;

      ctx.save();
      ctx.translate(side * 5, -3);
      ctx.rotate(wingAng);
      ctx.scale(wingScale, wingScale);

      const wg = ctx.createLinearGradient(0, 0, side * 23, 12);
      wg.addColorStop(0, hit ? "#ffffff" : "#4a1e0c");
      wg.addColorStop(0.55, hit ? "#fde68a" : "#2d1106");
      wg.addColorStop(1, "#140602");

      ctx.fillStyle = wg;
      ctx.strokeStyle = "#9a3412";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(side * 14, -9, side * 24, 2);
      ctx.quadraticCurveTo(side * 16, 13.5, 0, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Primary feather tips
      ctx.strokeStyle = "rgba(217, 119, 6, 0.45)";
      ctx.lineWidth = 0.8;
      for (let f = 1; f <= 3; f++) {
        const fy = f * 2.5;
        ctx.beginPath();
        ctx.moveTo(side * 7, fy);
        ctx.lineTo(side * 20, fy + 2);
        ctx.stroke();
      }
      ctx.restore();
    });

    // Tail feathers
    ctx.fillStyle = "#220c04";
    ctx.strokeStyle = "#7c2d12";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-4, 8);
    ctx.lineTo(-7.5, 16.5);
    ctx.lineTo(0, 14.5);
    ctx.lineTo(7.5, 16.5);
    ctx.lineTo(4, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Talons / claws
    ctx.strokeStyle = "#fde68a";
    ctx.lineWidth = 1.1;
    [-3.2, 3.2].forEach((tx) => {
      ctx.beginPath();
      ctx.moveTo(tx, 10.5);
      ctx.lineTo(tx - 1.5, 14);
      ctx.moveTo(tx, 10.5);
      ctx.lineTo(tx + 1.5, 14);
      ctx.stroke();
    });

    // Deep coffee-brown / chocolate body
    const bodyGrad = ctx.createLinearGradient(0, -12, 0, 11);
    bodyGrad.addColorStop(0, hit ? "#ffffff" : "#4a1e0c");
    bodyGrad.addColorStop(0.55, hit ? "#fef3c7" : "#311206");
    bodyGrad.addColorStop(1, "#180803");
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = "#9a3412";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9.5, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Heart-shaped lighter coffee-cream facial disc
    ctx.fillStyle = hit ? "#ffffff" : "#caa075";
    ctx.strokeStyle = "#5c240e";
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.arc(-3.2, -5.5, 4.4, 0, Math.PI * 2);
    ctx.arc(3.2, -5.5, 4.4, 0, Math.PI * 2);
    ctx.lineTo(0, 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Scary furrowed brow & piercing predator eyes
    ctx.strokeStyle = "#2b0a05";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(-5.8, -8.4);
    ctx.lineTo(-1.2, -6.9);
    ctx.moveTo(5.8, -8.4);
    ctx.lineTo(1.2, -6.9);
    ctx.stroke();

    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(-3.0, -5.6, 2.15, 0, Math.PI * 2);
    ctx.arc(3.0, -5.6, 2.15, 0, Math.PI * 2);
    ctx.fill();

    // Vertical slit pupils
    ctx.fillStyle = "#090204";
    ctx.beginPath();
    ctx.ellipse(-3.0, -5.6, 0.55, 1.7, 0, 0, Math.PI * 2);
    ctx.ellipse(3.0, -5.6, 0.55, 1.7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(-2.5, -6.2, 0.65, 0, Math.PI * 2);
    ctx.arc(3.5, -6.2, 0.65, 0, Math.PI * 2);
    ctx.fill();

    // Hooked predatory beak
    ctx.fillStyle = "#f59e0b";
    ctx.strokeStyle = "#451a03";
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(-2.0, -4.2);
    ctx.lineTo(2.0, -4.2);
    ctx.quadraticCurveTo(1.4, -0.5, -0.4, -0.3);
    ctx.quadraticCurveTo(-1.5, -1.5, -2.0, -4.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // HP bar above Barn Owl
    const bw = 28;
    ctx.fillStyle = "rgba(18, 7, 3, 0.88)";
    ctx.beginPath();
    ctx.roundRect(-bw / 2 - 1, -21, bw + 2, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = "#ea580c";
    ctx.beginPath();
    ctx.roundRect(-bw / 2, -20.2, bw * Math.max(0, owl.hp / owl.maxHp), 3.4, 1.7);
    ctx.fill();

    ctx.restore();
  }

  function drawBarnOwlTimerBadge(owl, timeLeft) {
    if (!owl || typeof timeLeft !== "number") return;
    const secs = Math.max(0, Math.ceil(timeLeft));
    const label = `${secs}s`;

    ctx.save();
    // Position on the visual right side of the owl regardless of horizontal flip
    const bx = owl.x + 34;
    const by = owl.y - 4;
    const pillW = secs >= 100 ? 34 : 28;
    const pillH = 16;

    ctx.fillStyle = "rgba(18, 7, 3, 0.9)";
    ctx.strokeStyle = secs <= 6 ? "#f87171" : "#f59e0b";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.roundRect(bx - pillW / 2, by - pillH / 2, pillW, pillH, 5);
    ctx.fill();
    ctx.stroke();

    ctx.font = "900 10px Nunito, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = secs <= 6 ? "#fca5a5" : "#fef08a";
    ctx.fillText(label, bx, by + 0.5);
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

  window.updateBarnOwl = updateBarnOwl;
  window.drawBarnOwl = drawBarnOwl;
  window.startBarnOwl = startBarnOwl;
  window.damageBarnOwl = damageBarnOwl;
})();