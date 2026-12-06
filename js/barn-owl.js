// ============================================================================
// BARN OWL (Every 100s for 32s: 9 HP, Coffee-Brown/Chocolate, Hunts 2 Pups,
// Then Locks Attacking Structures in 7s Each; Good Fairy Brother Unlocks in 3.5s
// Per Structure After All Gifts Are Dropped)
// ============================================================================
(function installBarnOwl() {
  const OWL_INTERVAL = 100;
  const OWL_DURATION = 32;
  const OWL_MAX_HP = 9;
  const MAX_HUNT_BY_OWL = 2;
  const OWL_LOCK_SEC = 7.0;
  const BROTHER_REMOVE_SEC = 3.5;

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
        unlockQueue: [],
        activeUnlock: null,
      };
    }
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
      spawnParticles(px, py, ["#5c3317", "#7c3f1d", "#fde68a", "#ef4444"], 18, 0.9);
    }
    if (typeof addPopup === "function") {
      addPopup("🦉 Hunted by Barn Owl!", px, py - 18, "#d97706");
    }

    owl.hunted = (owl.hunted || 0) + 1;
    owl.targetPup = null;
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

    const startX = (typeof layout !== "undefined" && layout.width ? layout.width : 900) + 60;
    const startY = Math.max(32, (typeof layout !== "undefined" && layout.surfaceHeight ? layout.surfaceHeight : 220) * 0.34);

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
      mode: "hunting", // "hunting" | "flying_to_structure" | "perching_lock" | "departing"
      targetStruct: null,
      lockTimer: 0,
      wingPhase: 0,
      hitFlash: 0,
    };

    if (typeof sfx !== "undefined" && (sfx.playWitchSkyStart || sfx.playDanger)) {
      (sfx.playWitchSkyStart || sfx.playDanger)();
    }
    if (typeof toast === "function") {
      toast("🦉 A large coffee-brown Barn Owl glides in! She hunts up to 2 ground pups, then locks attacking structures.", 3800);
    }
    if (typeof addPopup === "function") {
      addPopup("🦉 Barn Owl Arrived!", layout.width * 0.65, 42, "#d97706");
    }
    if (typeof updateHUD === "function") updateHUD();
  }

  function damageBarnOwl(amount = 1, hitX, hitY) {
    const oc = ensureOwlState();
    if (!oc || !oc.active || !oc.owl || oc.owl.hp <= 0) return false;
    const owl = oc.owl;
    owl.hp = Math.max(0, owl.hp - amount);
    owl.hitFlash = 0.25;

    if (typeof spawnParticles === "function") {
      spawnParticles(
        hitX ?? owl.x,
        hitY ?? owl.y,
        ["#6f3b1e", "#a1623b", "#fde68a", "#ffffff"],
        12,
        0.75
      );
    }

    if (owl.hp <= 0) {
      if (typeof addPopup === "function") addPopup("🦉 Barn Owl Driven Off!", owl.x, owl.y - 24, "#fde68a");
      if (typeof toast === "function") toast("🦉 The Barn Owl was defeated before locking more structures!", 3200);
      oc.active = false;
      oc.owl = null;
      return true;
    }
    return false;
  }

  function updateFairyBrotherOwlUnlock(dt, oc) {
    const bs = state && state.brotherSky;
    // Good (beneficial) Fairy Brother only removes owl feathers AFTER dropping all gifts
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
        timer: 0,
        dur: BROTHER_REMOVE_SEC,
      };
    }

    const au = oc.activeUnlock;
    const tx = layout.gridLeft + au.obj.x * layout.tileW;
    const ty = layout.surfaceHeight - au.yOff * (typeof treeScale === "function" ? treeScale() : 1);

    // Gently guide Fairy Brother near the structure while removing owl feathers
    bs.brother.x += (tx - bs.brother.x) * Math.min(1, dt * 1.8);
    bs.brother.castAnim = 1;

    au.timer += dt;
    if (Math.random() < dt * 12) {
      if (typeof spawnParticles === "function") {
        spawnParticles(tx + (Math.random() - 0.5) * 24, ty + (Math.random() - 0.5) * 24, ["#fef08a", "#a7f3d0", "#ffffff", "#854d0e"], 2, 0.65);
      }
    }

    if (au.timer >= au.dur) {
      au.obj.owlLocked = false;
      if (typeof sfx !== "undefined" && sfx.playMilestone) sfx.playMilestone();
      if (typeof spawnParticles === "function") {
        spawnParticles(tx, ty, ["#fde047", "#6ee7b7", "#ffffff", "#78350f"], 24, 1.0);
      }
      if (typeof addPopup === "function") {
        addPopup(`✨ Owl feathers removed! ${au.label} unlocked`, tx, ty - 28, "#6ee7b7");
      }
      oc.activeUnlock = null;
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

    // Fairy Brother good-form feather removal (after dropping all gifts)
    updateFairyBrotherOwlUnlock(dt, oc);

    if (!oc.active || !oc.owl) {
      if (oc.owl) {
        oc.owl.x += 120 * dt;
        if (oc.owl.x > (layout.width || 900) + 80) oc.owl = null;
      }
      return;
    }

    const owl = oc.owl;
    oc.timeLeft = Math.max(0, oc.timeLeft - dt);
    owl.wingPhase += dt * (owl.mode === "perching_lock" ? 2.2 : 6.5);
    owl.hitFlash = Math.max(0, (owl.hitFlash || 0) - dt);

    if (oc.timeLeft <= 0 && owl.mode !== "departing") {
      owl.mode = "departing";
      owl.targetStruct = null;
      owl.targetPup = null;
    }

    const groundY = layout.surfaceHeight - 10;

    if (owl.mode === "hunting") {
      if (owl.hunted >= MAX_HUNT_BY_OWL) {
        owl.mode = "flying_to_structure";
        owl.targetPup = null;
        owl.targetStruct = pickNextUnlockableStructure(owl);
        if (!owl.targetStruct) owl.mode = "departing";
        return;
      }

      if (!owl.targetPup || owl.targetPup.dead || (typeof owl.targetPup.life === "number" && owl.targetPup.life <= 0) || owl.targetPup.state === "hiding" || owl.targetPup.y > 0.25) {
        owl.targetPup = findGroundPupNear(owl.x);
      }

      if (!owl.targetPup) {
        // No pups on ground -> switch to attacking/locking structures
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
      owl.face += (owl.dir - owl.face) * Math.min(1, dt * 8);

      const speed = 115;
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
      if (!owl.targetStruct || owl.targetStruct.obj.owlLocked || owl.targetStruct.obj.witchLocked) {
        owl.targetStruct = pickNextUnlockableStructure(owl);
        if (!owl.targetStruct) {
          owl.mode = "departing";
          return;
        }
      }

      const sf = typeof treeScale === "function" ? treeScale() : 1;
      const sx = layout.gridLeft + owl.targetStruct.obj.x * layout.tileW;
      const sy = layout.surfaceHeight - owl.targetStruct.yOff * sf - 14 * sf;
      const dx = sx - owl.x;
      const dy = sy - owl.y;
      const dist = Math.hypot(dx, dy);

      if (Math.abs(dx) > 2) owl.dir = dx >= 0 ? 1 : -1;
      owl.face += (owl.dir - owl.face) * Math.min(1, dt * 7);

      const speed = 110;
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
          addPopup(`🦉 Owl perching on ${owl.targetStruct.label}...`, sx, sy - 22, "#fbbf24");
        }
      }
    } else if (owl.mode === "perching_lock") {
      if (!owl.targetStruct || owl.targetStruct.obj.witchLocked) {
        owl.mode = "flying_to_structure";
        owl.targetStruct = pickNextUnlockableStructure(owl);
        if (!owl.targetStruct) owl.mode = "departing";
        return;
      }

      const sf = typeof treeScale === "function" ? treeScale() : 1;
      const sx = layout.gridLeft + owl.targetStruct.obj.x * layout.tileW;
      const sy = layout.surfaceHeight - owl.targetStruct.yOff * sf - 14 * sf;
      owl.x = sx;
      owl.y = sy + Math.sin(owl.wingPhase * 0.7) * 1.5;

      owl.lockTimer += dt;
      if (Math.random() < dt * 7) {
        if (typeof spawnParticles === "function") {
          spawnParticles(sx + (Math.random() - 0.5) * 20, sy + 10, ["#6f3b1e", "#92400e", "#d97706"], 1, 0.55);
        }
      }

      if (owl.lockTimer >= OWL_LOCK_SEC) {
        owl.targetStruct.obj.owlLocked = true;
        if (typeof sfx !== "undefined" && sfx.playDarkStrike) sfx.playDarkStrike();
        if (typeof spawnParticles === "function") {
          spawnParticles(sx, sy + 12, ["#5c3317", "#78350f", "#d97706", "#fef08a"], 22, 0.95);
        }
        if (typeof addPopup === "function") {
          addPopup(`🔒 Owl-Locked ${owl.targetStruct.label}!`, sx, sy - 24, "#f59e0b");
        }
        owl.targetStruct = null;
        owl.lockTimer = 0;
        const nextStruct = pickNextUnlockableStructure(owl);
        if (nextStruct) {
          owl.targetStruct = nextStruct;
          owl.mode = "flying_to_structure";
        } else {
          owl.mode = "departing";
        }
      }
    } else if (owl.mode === "departing") {
      const exitX = (layout.width || 900) + 80;
      const exitY = 28;
      owl.dir = 1;
      owl.face += (1 - owl.face) * Math.min(1, dt * 6);
      owl.x += (exitX - owl.x) * Math.min(1, dt * 2.4);
      owl.y += (exitY - owl.y) * Math.min(1, dt * 2.0);
      if (owl.x > (layout.width || 900) + 55) {
        oc.active = false;
        oc.owl = null;
      }
    }
  }

  function drawOwlWingPairOnStructure(cx, topY, bottomY, wingSpread, prog, t) {
    const height = Math.max(18, bottomY - topY);
    const midY = topY + height * 0.42;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    [-1, 1].forEach((side) => {
      const spanX = side * wingSpread;
      const wg = ctx.createLinearGradient(cx, topY, cx + spanX, bottomY);
      wg.addColorStop(0, "#6f3b1e");
      wg.addColorStop(0.55, "#4a2511");
      wg.addColorStop(1, "#2d1508");

      ctx.fillStyle = wg;
      ctx.strokeStyle = "#d97706";
      ctx.lineWidth = 1.4;

      ctx.beginPath();
      ctx.moveTo(cx + side * 3, topY);
      ctx.bezierCurveTo(
        cx + spanX * 0.75,
        topY - 4,
        cx + spanX * 1.05,
        midY,
        cx + spanX * 0.85,
        bottomY
      );
      ctx.quadraticCurveTo(cx + spanX * 0.35, bottomY + 3, cx + side * 2, bottomY - 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Feather layer lines from top to bottom
      ctx.strokeStyle = "rgba(251, 191, 36, 0.32)";
      ctx.lineWidth = 0.9;
      for (let i = 1; i <= 4; i++) {
        const u = i / 5;
        const fy = lerp(topY + 4, bottomY - 4, u);
        const fx = cx + spanX * (0.35 + Math.sin(u * Math.PI) * 0.45);
        ctx.beginPath();
        ctx.moveTo(cx + side * 2, fy - 3);
        ctx.quadraticCurveTo(fx, fy + Math.sin(t * 3 + i) * 1.2, cx + spanX * 0.78, fy + 3);
        ctx.stroke();
      }
    });

    if (prog > 0 && prog < 1) {
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(cx, topY - 12, 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawBarnOwlCharacter(owl, t) {
    if (!owl) return;
    const hit = (owl.hitFlash || 0) > 0;
    const flap = Math.sin(owl.wingPhase);
    const perching = owl.mode === "perching_lock";
    const scale = 1.48; // large coffee-brown / chocolate barn owl

    ctx.save();
    ctx.translate(owl.x, owl.y);
    ctx.scale((owl.face || owl.dir || 1) * scale, scale);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Large coffee-brown / chocolate wings
    [-1, 1].forEach((side) => {
      const wingAng = perching
        ? side * (0.28 + Math.sin(t * 3) * 0.04)
        : side * (-0.35 + flap * 0.55);
      ctx.save();
      ctx.translate(side * 5, -3);
      ctx.rotate(wingAng);

      const wg = ctx.createLinearGradient(0, 0, side * 22, 12);
      wg.addColorStop(0, hit ? "#ffffff" : "#6f3b1e");
      wg.addColorStop(0.6, hit ? "#fde68a" : "#4b2612");
      wg.addColorStop(1, "#2b1409");

      ctx.fillStyle = wg;
      ctx.strokeStyle = "#b45309";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(side * 14, -8, side * 23, 2);
      ctx.quadraticCurveTo(side * 16, 13, 0, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });

    // Tail feathers
    ctx.fillStyle = "#3b1d0e";
    ctx.beginPath();
    ctx.moveTo(-4, 8);
    ctx.lineTo(-7, 16);
    ctx.lineTo(0, 14);
    ctx.lineTo(7, 16);
    ctx.lineTo(4, 8);
    ctx.closePath();
    ctx.fill();

    // Chocolate & warm coffee-brown body
    const bodyGrad = ctx.createLinearGradient(0, -12, 0, 11);
    bodyGrad.addColorStop(0, hit ? "#ffffff" : "#6f3b1e");
    bodyGrad.addColorStop(0.55, hit ? "#fef3c7" : "#532b15");
    bodyGrad.addColorStop(1, "#361a0c");
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = "#92400e";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9.5, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Heart-shaped lighter coffee-cream facial disc
    ctx.fillStyle = hit ? "#ffffff" : "#d6a87c";
    ctx.beginPath();
    ctx.arc(-3.2, -5.5, 4.4, 0, Math.PI * 2);
    ctx.arc(3.2, -5.5, 4.4, 0, Math.PI * 2);
    ctx.lineTo(0, 0.5);
    ctx.closePath();
    ctx.fill();

    // Large dark eyes & hooked beak
    ctx.fillStyle = "#1c0a04";
    ctx.beginPath();
    ctx.arc(-3.0, -5.8, 1.9, 0, Math.PI * 2);
    ctx.arc(3.0, -5.8, 1.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(-2.5, -6.3, 0.65, 0, Math.PI * 2);
    ctx.arc(3.5, -6.3, 0.65, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.moveTo(-1.8, -4.2);
    ctx.lineTo(1.8, -4.2);
    ctx.lineTo(0, -1.2);
    ctx.closePath();
    ctx.fill();

    // HP bar above Barn Owl
    const bw = 28;
    ctx.fillStyle = "rgba(20, 10, 5, 0.85)";
    ctx.beginPath();
    ctx.roundRect(-bw / 2 - 1, -21, bw + 2, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = "#d97706";
    ctx.beginPath();
    ctx.roundRect(-bw / 2, -20.2, bw * Math.max(0, owl.hp / owl.maxHp), 3.4, 1.7);
    ctx.fill();

    ctx.restore();
  }

  function drawBarnOwl() {
    if (!state || state.view !== "burrow") return;
    const oc = ensureOwlState();
    if (!oc) return;

    const t = oc.clock;
    const sf = typeof treeScale === "function" ? treeScale() : 1;
    const base = layout.surfaceHeight - 2;

    // Draw top-to-bottom two brown wings on every owl-locked structure
    getAttackingStructures().forEach((b) => {
      if (!b.obj.owlLocked) return;
      const cx = layout.gridLeft + b.obj.x * layout.tileW;
      const topY = base - (b.yOff + 16) * sf;
      const bottomY = base + 2;
      const unlockProg = oc.activeUnlock && oc.activeUnlock.obj === b.obj
        ? clamp(oc.activeUnlock.timer / oc.activeUnlock.dur, 0, 1)
        : 0;
      const spread = (22 + Math.sin(t * 2.5 + b.obj.x) * 1.5) * sf * (1 - unlockProg * 0.45);
      drawOwlWingPairOnStructure(cx, topY, bottomY, spread, unlockProg, t);
    });

    // If owl is currently perching & locking a structure, draw its progress feathers
    if (oc.active && oc.owl && oc.owl.mode === "perching_lock" && oc.owl.targetStruct) {
      const b = oc.owl.targetStruct;
      const cx = layout.gridLeft + b.obj.x * layout.tileW;
      const topY = base - (b.yOff + 16) * sf;
      const bottomY = base + 2;
      const p = clamp(oc.owl.lockTimer / OWL_LOCK_SEC, 0, 1);
      drawOwlWingPairOnStructure(cx, topY, bottomY, (10 + p * 12) * sf, p, t);
    }

    // Draw Barn Owl character
    if (oc.owl) {
      drawBarnOwlCharacter(oc.owl, t);
    }
  }

  // Allow structure projectiles / arrows to hit the Barn Owl if aimed near her
  window.addEventListener("pointerdown", (e) => {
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
  }, true);

  window.updateBarnOwl = updateBarnOwl;
  window.drawBarnOwl = drawBarnOwl;
  window.startBarnOwl = startBarnOwl;
  window.damageBarnOwl = damageBarnOwl;
})();