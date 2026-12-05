// ============================================================================
// FAIRY BROTHER SKY (Every 280s for 48s: Deadly Serpent Hunt vs. Gift Drops)
// ============================================================================
(function installFairyBrotherSky() {
  const BROTHER_INTERVAL = 280;
  const BROTHER_DURATION = 48;
  const WAND_TRANSFORM_SEC = 2.5;
  const MAX_ELIMINATED_BY_SNAKE = 3;
  const GIFT_DROP_INTERVAL = 3.0;
  const GIFT_LIFETIME_SEC = 18.0;

  const GIFT_BOXES = [
    { kind: "diamonds", label: "+3💎", amount: 3,   fill: "#f8fafc", stroke: "#cbd5e1", glow: "#ffffff", textCol: "#0f172a" },
    { kind: "gold",     label: "+10🪙", amount: 10,  fill: "#facc15", stroke: "#fef08a", glow: "#fde047", textCol: "#451a03" },
    { kind: "dirt",     label: "+18🧱", amount: 18,  fill: "#92400e", stroke: "#d97706", glow: "#b45309", textCol: "#fef3c7" },
    { kind: "food",     label: "+224🌾", amount: 224, fill: "#fb923c", stroke: "#fed7aa", glow: "#fdba74", textCol: "#431407" },
  ];

  function hasStatuedSister() {
    return !!(state && state.fairyStatue && !state.fairyStatue.ascending);
  }

  function ensureCycleState() {
    if (!state) return null;
    if (!state.brotherSky) {
      state.brotherSky = {
        active: false,
        nextTriggerAt: BROTHER_INTERVAL,
        timeLeft: 0,
        mode: null, // "deadly" | "beneficial"
        brother: null,
        snakeRun: {
          triggered: false,
          phase: "idle", // "idle" | "wand_out" | "hunting" | "wand_back" | "done"
          timer: 0,
          wandX: 0,
          wandY: 0,
          snakeX: 0,
          snakeY: 0,
          targetPup: null,
          eliminated: 0,
        },
        giftRun: {
          dropIndex: 0,
          dropTimer: 1.1, // first drop shortly after arriving
        },
        gifts: [],
      };
    }
    return state.brotherSky;
  }

  function createBrother(mode) {
    const startX = (typeof layout !== "undefined" && layout.width ? layout.width : 900) + 45;
    const groundY = typeof layout !== "undefined" && layout.surfaceHeight ? layout.surfaceHeight - 10 : 240;
    return {
      x: startX,
      y: groundY - 46,
      baseY: groundY - 46,
      dir: -1,
      phase: 0,
      castAnim: 0,
      departing: false,
      mode,
    };
  }

  function startBrotherSky() {
    const bs = ensureCycleState();
    if (!bs || !state) return;

    const deadly = hasStatuedSister();
    bs.active = true;
    bs.timeLeft = BROTHER_DURATION;
    bs.mode = deadly ? "deadly" : "beneficial";
    bs.brother = createBrother(bs.mode);
    bs.snakeRun = {
      triggered: false,
      phase: "idle",
      timer: 0,
      wandX: 0,
      wandY: 0,
      snakeX: 0,
      snakeY: 0,
      targetPup: null,
      eliminated: 0,
    };
    bs.giftRun = {
      dropIndex: 0,
      dropTimer: 1.0,
    };

    if (deadly) {
      if (typeof toast === "function") {
        toast("🐍 Wrath Sky! The Fairy's brother sees his stone sister and hurls his wand as a serpent!", 3800);
      }
      if (typeof sfx !== "undefined" && (sfx.playDarkStrike || sfx.playWitchHex)) {
        (sfx.playDarkStrike || sfx.playWitchHex)();
      }
    } else {
      if (typeof toast === "function") {
        toast("✨ Grace Sky! The Fairy's brother arrives with 4 gift boxes (3💎, 10🪙, 18🧱, 224🌾)!", 3600);
      }
      if (typeof sfx !== "undefined" && (sfx.playFairyArrive || sfx.playSanctuaryStart)) {
        (sfx.playFairyArrive || sfx.playSanctuaryStart)();
      }
    }
    if (typeof updateHUD === "function") updateHUD();
  }

  function findEntryHoleCenter() {
    const groundY = layout.surfaceHeight - 6;
    if (Array.isArray(state.holes) && state.holes.length > 0) {
      const h = state.holes[0];
      const hx = typeof h.x === "number"
        ? (h.x > COLS ? h.x : layout.gridLeft + (h.x + 0.5) * layout.tileW)
        : layout.gridLeft + ((h.c || 2) + 0.5) * layout.tileW;
      return { x: hx, y: groundY };
    }
    return { x: layout.gridLeft + 2.5 * layout.tileW, y: groundY };
  }

  function pupCell(pup) {
    const c = Math.max(0, Math.min(COLS - 1, Math.floor((pup.x - layout.gridLeft) / layout.tileW)));
    const r = Math.max(0, Math.min(ROWS - 1, Math.floor((pup.y - layout.gridTop) / layout.tileH)));
    return { r, c };
  }

  function eatTalismanAt(r, c) {
    if (!state || !Array.isArray(state.talismans)) return false;
    // Matrix style [r][c]
    if (Array.isArray(state.talismans[r]) && state.talismans[r][c]) {
      state.talismans[r][c] = null;
      const px = layout.gridLeft + (c + 0.5) * layout.tileW;
      const py = layout.gridTop + (r + 0.5) * layout.tileH;
      if (typeof spawnParticles === "function") spawnParticles(px, py, ["#ef4444", "#991b1b", "#fde047"], 14, 0.7);
      if (typeof addPopup === "function") addPopup("🐍 Devoured Talisman!", px, py - 10, "#f87171");
      return true;
    }
    // Array of {r, c} objects fallback
    const idx = state.talismans.findIndex((t) => t && t.r === r && t.c === c);
    if (idx !== -1) {
      state.talismans.splice(idx, 1);
      const px = layout.gridLeft + (c + 0.5) * layout.tileW;
      const py = layout.gridTop + (r + 0.5) * layout.tileH;
      if (typeof spawnParticles === "function") spawnParticles(px, py, ["#ef4444", "#991b1b", "#fde047"], 14, 0.7);
      if (typeof addPopup === "function") addPopup("🐍 Devoured Talisman!", px, py - 10, "#f87171");
      return true;
    }
    return false;
  }

  function findNextShelteredPup(fromX, fromY) {
    // Only sheltered underground pups (strictly underground and not outside/surface)
    const candidates = (state.dogs || []).filter((d) => {
      if (!d || d.role === "sentinel" || (typeof d.life === "number" && d.life <= 0)) return false;
      const underground = d.y > 1.05 || (typeof layout !== "undefined" && d.py > layout.surfaceHeight + 8);
      const sheltered = d.sheltered === true || d.inside === true || d.isSheltered === true || underground;
      return underground && sheltered;
    });
    if (candidates.length === 0) return null;
    candidates.sort((a, b) => Math.hypot(a.x - fromX, a.y - fromY) - Math.hypot(b.x - fromX, b.y - fromY));
    return candidates[0];
  }

  function eliminatePup(pup) {
    if (!pup) return;
    pup.life = 0;
    pup.dead = true;
    if (typeof pup.onDeath === "function") pup.onDeath("snake");
    if (state.stats) {
      state.stats.deaths = (state.stats.deaths || 0) + 1;
      state.stats.snakeKills = (state.stats.snakeKills || 0) + 1;
    }
    const px = layout.gridLeft + pup.x * layout.tileW;
    const py = layout.gridTop + pup.y * layout.tileH;
    if (typeof spawnParticles === "function") spawnParticles(px, py, ["#dc2626", "#1f2937", "#fca5a5"], 18, 0.85);
    if (typeof addPopup === "function") addPopup("🐍 Eliminated by Serpent!", px, py - 12, "#f87171");
  }

  function spawnGiftBox(bs) {
    const spec = GIFT_BOXES[bs.giftRun.dropIndex];
    if (!spec) return;
    bs.giftRun.dropIndex++;

    const leftBound = layout.gridLeft + 36;
    const rightBound = layout.gridLeft + COLS * layout.tileW - 36;
    const bx = leftBound + ((bs.giftRun.dropIndex * 0.21 + Math.random() * 0.14) % 0.85) * (rightBound - leftBound);
    const groundY = layout.surfaceHeight - 10;

    bs.gifts.push({
      id: Date.now() + Math.random(),
      ...spec,
      x: bx,
      y: Math.max(44, (bs.brother ? bs.brother.y : 60)),
      groundY,
      age: 0,
      maxAge: GIFT_LIFETIME_SEC,
      collected: false,
    });

    if (bs.brother) bs.brother.castAnim = 1;
    if (typeof spawnParticles === "function") {
      spawnParticles(bx, groundY - 8, [spec.fill, spec.glow, "#ffffff"], 12, 0.75);
    }
    if (typeof addPopup === "function") {
      addPopup(`✨ Dropped ${spec.label} box!`, bx, groundY - 32, spec.glow);
    }
  }

  function updateGifts(dt, bs) {
    if (!bs || !Array.isArray(bs.gifts)) return;
    bs.gifts = bs.gifts.filter((g) => {
      if (g.collected) return false;
      g.age += dt;
      if (g.age >= g.maxAge) return false;
      if (g.y < g.groundY) {
        g.y = Math.min(g.groundY, g.y + dt * 165);
      }
      return true;
    });
  }

  function updateDeadlySequence(dt, bs) {
    const sr = bs.snakeRun;
    const br = bs.brother;
    const groundY = layout.surfaceHeight - 8;

    // Move Fairy Brother across the upper ground edge
    if (!br.departing) {
      const targetX = Math.max(layout.gridLeft + 70, Math.min(layout.gridLeft + (COLS - 1.5) * layout.tileW, layout.gridLeft + COLS * layout.tileW * 0.72));
      br.x += (targetX - br.x) * Math.min(1, dt * 2.4);
      br.dir = -1;

      if (!sr.triggered && Math.abs(br.x - targetX) < 36) {
        sr.triggered = true;
        sr.phase = "wand_out";
        sr.timer = 0;
        br.castAnim = 1;
        sr.wandX = br.x - 24;
        sr.wandY = br.y + 8;
        if (typeof addPopup === "function") addPopup("🪄 Wand hurled!", sr.wandX, sr.wandY - 14, "#f87171");
      }
    } else {
      const exitX = layout.width + 60;
      br.x += (exitX - br.x) * Math.min(1, dt * 2.2);
      br.dir = 1;
    }

    if (sr.phase === "wand_out") {
      sr.timer += dt;
      sr.wandY += (groundY - sr.wandY) * Math.min(1, dt * 6);
      if (sr.timer >= WAND_TRANSFORM_SEC) {
        sr.phase = "hunting";
        sr.timer = 0;
        sr.snakeX = sr.wandX;
        sr.snakeY = groundY;
        sr.eliminated = 0;
        sr.targetPup = null;
        if (typeof spawnParticles === "function") spawnParticles(sr.snakeX, sr.snakeY, ["#ef4444", "#111827", "#f87171"], 18, 0.85);
        if (typeof toast === "function") toast("🐍 Wand transformed into a shadow-serpent! It ignores holes & talismans.", 3200);
      }
    } else if (sr.phase === "hunting") {
      if (sr.eliminated >= MAX_ELIMINATED_BY_SNAKE) {
        const hole = findEntryHoleCenter();
        sr.snakeX += (hole.x - sr.snakeX) * Math.min(1, dt * 4.5);
        sr.snakeY += (groundY - sr.snakeY) * Math.min(1, dt * 4.5);
        if (Math.hypot(hole.x - sr.snakeX, groundY - sr.snakeY) < 14) {
          sr.phase = "wand_back";
          sr.timer = 0;
          sr.wandX = sr.snakeX;
          sr.wandY = groundY;
        }
        return;
      }

      // Acquire next sheltered underground pup
      if (!sr.targetPup || sr.targetPup.dead || (typeof sr.targetPup.life === "number" && sr.targetPup.life <= 0) || sr.targetPup.y <= 1.0) {
        sr.targetPup = findNextShelteredPup(
          (sr.snakeX - layout.gridLeft) / layout.tileW,
          (sr.snakeY - layout.gridTop) / layout.tileH
        );
      }

      if (!sr.targetPup) {
        // No sheltered pups left; emerge at hole and turn back into wand
        const hole = findEntryHoleCenter();
        sr.snakeX += (hole.x - sr.snakeX) * Math.min(1, dt * 4.5);
        sr.snakeY += (groundY - sr.snakeY) * Math.min(1, dt * 4.5);
        if (Math.hypot(hole.x - sr.snakeX, groundY - sr.snakeY) < 14) {
          sr.phase = "wand_back";
          sr.timer = 0;
          sr.wandX = sr.snakeX;
          sr.wandY = groundY;
        }
        return;
      }

      // Move directly through dirt/holes/talismans toward target pup (no obstacles stop it)
      const goalX = layout.gridLeft + sr.targetPup.x * layout.tileW;
      const goalY = layout.gridTop + sr.targetPup.y * layout.tileH;
      const dx = goalX - sr.snakeX;
      const dy = goalY - sr.snakeY;
      const dist = Math.hypot(dx, dy);
      const speed = 135; // px/sec

      if (dist > 1) {
        const step = Math.min(dist, speed * dt);
        sr.snakeX += (dx / dist) * step;
        sr.snakeY += (dy / dist) * step;
      }

      // Eat & remove any Talisman encountered underground without slowing down
      if (sr.snakeY > layout.surfaceHeight + 4) {
        const c = Math.max(0, Math.min(COLS - 1, Math.floor((sr.snakeX - layout.gridLeft) / layout.tileW)));
        const r = Math.max(0, Math.min(ROWS - 1, Math.floor((sr.snakeY - layout.gridTop) / layout.tileH)));
        eatTalismanAt(r, c);
      }

      if (dist < 14) {
        eliminatePup(sr.targetPup);
        sr.eliminated++;
        sr.targetPup = null;
        if (sr.eliminated >= MAX_ELIMINATED_BY_SNAKE) {
          const hole = findEntryHoleCenter();
          sr.snakeX = hole.x;
          sr.snakeY = layout.gridTop + layout.tileH * 1.1;
        }
      }
    } else if (sr.phase === "wand_back") {
      sr.timer += dt;
      sr.wandY = groundY;
      if (sr.timer >= WAND_TRANSFORM_SEC) {
        sr.phase = "done";
        br.departing = true;
        if (typeof spawnParticles === "function") spawnParticles(sr.wandX, sr.wandY, ["#fca5a5", "#f87171", "#ffffff"], 14, 0.75);
        if (typeof addPopup === "function") addPopup("🪄 Serpent returns to wand!", sr.wandX, sr.wandY - 16, "#fca5a5");
      }
    }
  }

  function updateBeneficialSequence(dt, bs) {
    const br = bs.brother;
    const gr = bs.giftRun;

    if (!br.departing) {
      const patrolSpan = Math.max(120, COLS * layout.tileW * 0.65);
      const centerX = layout.gridLeft + COLS * layout.tileW * 0.5;
      const goalX = centerX + Math.sin((BROTHER_DURATION - bs.timeLeft) * 0.7) * (patrolSpan * 0.45);
      br.dir = goalX >= br.x ? 1 : -1;
      br.x += (goalX - br.x) * Math.min(1, dt * 2.2);
    } else {
      const exitX = layout.width + 60;
      br.dir = 1;
      br.x += (exitX - br.x) * Math.min(1, dt * 2.2);
    }

    if (gr.dropIndex < GIFT_BOXES.length) {
      gr.dropTimer -= dt;
      if (gr.dropTimer <= 0) {
        gr.dropTimer = GIFT_DROP_INTERVAL;
        spawnGiftBox(bs);
      }
    }
  }

  function updateFairyBrotherSky(dt) {
    if (!state || !state.running || state.paused) return;
    const bs = ensureCycleState();
    if (!bs) return;

    const now = state.time || 0;
    if (!bs.active && now >= bs.nextTriggerAt) {
      bs.nextTriggerAt = now + BROTHER_INTERVAL;
      startBrotherSky();
    }

    if (bs.active) {
      bs.timeLeft -= dt;
      if (bs.brother) {
        bs.brother.phase += dt * 4.5;
        bs.brother.castAnim = Math.max(0, (bs.brother.castAnim || 0) - dt * 1.4);
        bs.brother.y = bs.brother.baseY + Math.sin(bs.brother.phase * 0.7) * 3.5;
      }

      if (bs.mode === "deadly") {
        updateDeadlySequence(dt, bs);
      } else if (bs.mode === "beneficial") {
        updateBeneficialSequence(dt, bs);
      }

      if (bs.timeLeft <= 0) {
        bs.active = false;
        bs.timeLeft = 0;
        if (bs.brother) bs.brother.departing = true;
      }
    } else if (bs.brother) {
      bs.brother.x += ((layout.width + 70) - bs.brother.x) * Math.min(1, dt * 2.5);
      if (bs.brother.x > layout.width + 55) bs.brother = null;
    }

    updateGifts(dt, bs);
  }

  function drawSkyOverlay() {
    if (!state || state.view !== "burrow") return;
    const bs = state.brotherSky;
    if (!bs || !bs.active) return;

    const w = layout.width || canvas.width;
    const sh = layout.surfaceHeight || 220;
    ctx.save();
    if (bs.mode === "deadly") {
      const grad = ctx.createLinearGradient(0, 0, 0, sh);
      grad.addColorStop(0, "rgba(69, 10, 10, 0.58)");
      grad.addColorStop(0.6, "rgba(127, 29, 29, 0.34)");
      grad.addColorStop(1, "rgba(24, 24, 27, 0.14)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, sh);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, sh);
      grad.addColorStop(0, "rgba(16, 185, 129, 0.24)");
      grad.addColorStop(0.55, "rgba(251, 191, 36, 0.20)");
      grad.addColorStop(1, "rgba(254, 249, 195, 0.08)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, sh);
    }
    ctx.restore();
  }

  function drawBrotherCharacter(br, mode) {
    if (!br) return;
    const t = state.time || 0;
    const isDeadly = mode === "deadly";
    ctx.save();
    ctx.translate(br.x, br.y);
    ctx.scale(br.dir || 1, 1);

    // Aura behind brother
    const aura = ctx.createRadialGradient(0, -14, 2, 0, -14, 34);
    if (isDeadly) {
      aura.addColorStop(0, "rgba(239, 68, 68, 0.42)");
      aura.addColorStop(1, "rgba(127, 29, 29, 0)");
    } else {
      aura.addColorStop(0, "rgba(253, 224, 71, 0.40)");
      aura.addColorStop(0.6, "rgba(52, 211, 153, 0.22)");
      aura.addColorStop(1, "rgba(16, 185, 129, 0)");
    }
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -14, 34, 0, Math.PI * 2);
    ctx.fill();

    // Wings (horizontal sweep)
    const sweep = 0.72 + Math.sin(br.phase) * 0.28;
    ctx.save();
    ctx.translate(-3, -18);
    ctx.scale(sweep, 1);
    ctx.fillStyle = isDeadly ? "rgba(220, 38, 38, 0.55)" : "rgba(254, 249, 195, 0.78)";
    ctx.strokeStyle = isDeadly ? "#fca5a5" : "#fde047";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-18, -14, -22, -4);
    ctx.quadraticCurveTo(-16, 8, 0, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Tunic / Cloak (completely distinct colors & cut)
    ctx.fillStyle = isDeadly ? "#18181b" : "#fef3c7";
    ctx.strokeStyle = isDeadly ? "#ef4444" : "#f59e0b";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-7, -14);
    ctx.lineTo(7, -14);
    ctx.lineTo(10, 6);
    ctx.lineTo(-10, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Head + Crown/Hood
    ctx.fillStyle = isDeadly ? "#fecaca" : "#ffedd5";
    ctx.beginPath();
    ctx.arc(0, -21, 6.2, 0, Math.PI * 2);
    ctx.fill();

    if (isDeadly) {
      // Spiked dark crown & fierce brow
      ctx.fillStyle = "#991b1b";
      ctx.beginPath();
      ctx.moveTo(-6, -24);
      ctx.lineTo(-4, -32);
      ctx.lineTo(0, -27);
      ctx.lineTo(4, -33);
      ctx.lineTo(6, -24);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#f87171";
      ctx.stroke();
    } else {
      // Golden laurel circlet
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, -22, 6.5, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }

    // Wand in hand (when holding it)
    const holdingWand = !(isDeadly && state.brotherSky.snakeRun.phase !== "idle" && state.brotherSky.snakeRun.phase !== "done");
    if (holdingWand) {
      const lift = (br.castAnim || 0) * -8;
      ctx.save();
      ctx.translate(9, -10 + lift);
      ctx.rotate(-0.35);
      if (isDeadly) {
        // Jagged obsidian & crimson war-wand
        ctx.strokeStyle = "#dc2626";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-3, 4);
        ctx.lineTo(14, -12);
        ctx.stroke();
        ctx.fillStyle = "#ef4444";
        ctx.beginPath();
        ctx.moveTo(14, -12);
        ctx.lineTo(19, -17);
        ctx.lineTo(17, -10);
        ctx.closePath();
        ctx.fill();
      } else {
        // Sunlit gold & emerald wand with star tip
        ctx.strokeStyle = "#fbbf24";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-2, 4);
        ctx.lineTo(13, -10);
        ctx.stroke();
        ctx.fillStyle = "#fef08a";
        ctx.beginPath();
        ctx.arc(13.5, -10.5, 3.4 + Math.sin(t * 7) * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  function drawSnakeAndWand(bs) {
    if (!bs || bs.mode !== "deadly") return;
    const sr = bs.snakeRun;
    const t = state.time || 0;

    if (sr.phase === "wand_out" || sr.phase === "wand_back") {
      ctx.save();
      ctx.translate(sr.wandX, sr.wandY);
      ctx.rotate(sr.phase === "wand_out" ? 0.65 + sr.timer * 1.8 : -0.4);
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(12, 0);
      ctx.stroke();
      ctx.fillStyle = "#fca5a5";
      ctx.beginPath();
      ctx.arc(12, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (sr.phase === "hunting") {
      ctx.save();
      ctx.strokeStyle = "#dc2626";
      ctx.lineWidth = 5.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        const sx = sr.snakeX - u * 26;
        const sy = sr.snakeY + Math.sin(t * 14 - i * 0.9) * 4.5;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      ctx.fillStyle = "#111827";
      ctx.strokeStyle = "#f87171";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(sr.snakeX, sr.snakeY, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawGifts(bs) {
    if (!bs || !Array.isArray(bs.gifts) || bs.gifts.length === 0) return;
    bs.gifts.forEach((g) => {
      if (g.collected) return;
      const rem = Math.max(0, g.maxAge - g.age);
      const alpha = rem < 3 ? 0.35 + 0.65 * Math.abs(Math.sin(g.age * 10)) : 1;
      const bw = 22;
      const bh = 18;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(g.x, g.y);

      ctx.shadowColor = g.glow;
      ctx.shadowBlur = 10;
      ctx.fillStyle = g.fill;
      ctx.strokeStyle = g.stroke;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 4);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.fillStyle = g.textCol;
      ctx.font = "900 7.5px Nunito, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(g.label, 0, 2.5);

      ctx.fillStyle = "#f8fafc";
      ctx.font = "800 6.5px Nunito, sans-serif";
      ctx.fillText(`${Math.ceil(rem)}s`, 0, -bh / 2 - 3);
      ctx.restore();
    });
  }

  function drawFairyBrotherSky() {
    if (!state || state.view !== "burrow") return;
    const bs = state.brotherSky;
    if (!bs) return;
    drawSkyOverlay();
    drawGifts(bs);
    drawSnakeAndWand(bs);
    if (bs.brother) drawBrotherCharacter(bs.brother, bs.mode);
  }

  // Click handler for collecting gift boxes
  window.addEventListener("pointerdown", (e) => {
    if (!state || !state.running || state.paused || state.view !== "burrow") return;
    if (typeof canvas === "undefined" || e.target !== canvas) return;
    const bs = state.brotherSky;
    if (!bs || !Array.isArray(bs.gifts) || bs.gifts.length === 0) return;

    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    for (const g of bs.gifts) {
      if (g.collected) continue;
      if (Math.abs(mx - g.x) <= 18 && Math.abs(my - g.y) <= 16) {
        g.collected = true;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (g.kind === "diamonds") state.diamonds = (state.diamonds || 0) + g.amount;
        else if (g.kind === "gold") state.gold = (state.gold || 0) + g.amount;
        else if (g.kind === "dirt") state.dirt = (state.dirt || 0) + g.amount;
        else if (g.kind === "food") state.food = (state.food || 0) + g.amount;

        if (typeof sfx !== "undefined" && sfx.playMilestone) sfx.playMilestone();
        if (typeof spawnParticles === "function") spawnParticles(g.x, g.y, [g.fill, g.glow, "#ffffff"], 16, 0.8);
        if (typeof addPopup === "function") addPopup(`Collected ${g.label}!`, g.x, g.y - 14, g.glow);
        if (typeof updateHUD === "function") updateHUD();
        break;
      }
    }
  }, true);

  window.updateFairyBrotherSky = updateFairyBrotherSky;
  window.drawFairyBrotherSky = drawFairyBrotherSky;
  window.startBrotherSky = startBrotherSky;
})();