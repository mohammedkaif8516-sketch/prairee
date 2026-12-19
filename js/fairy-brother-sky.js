// ============================================================================
// FAIRY BROTHER SKY  (every 280s for 48s)
//   Wrath Sky  : sister is a statue -> brother hurls wand, it becomes a serpent
//   Grace Sky  : sister is free     -> brother conjures 4 gift boxes, then
//                slowly & steadily purifies owl-locked structures
// ============================================================================
(function installFairyBrotherSky() {
  const BROTHER_INTERVAL = 320;
  const BROTHER_DURATION = 48;
  const WAND_THROW_SEC = 2.5;          // 2.5s throw arc in air before landing
  const WAND_MORPH_SEC = 3.0;          // 3.0s smooth morph into serpent on ground
  const WAND_TRANSFORM_SEC = WAND_THROW_SEC + WAND_MORPH_SEC;
  const WAND_RETURN_SEC = 1.4;         // wand flying back to his hand
  const MAX_ELIMINATED_BY_SNAKE = 3;
  const GIFT_DROP_INTERVAL = 3.0;
  const GIFT_LIFETIME_SEC = 18.0;
  const SCAN_SEC = 2.4;                // he "scans" for his sister first
  // Serpent speeds are measured in TILES per second (not raw px) so the pace
  // feels identical on phones and desktops, with a pixel floor so it never stalls.
  const SNAKE_TILES_PER_SEC = 1.7;         // steady cruising speed underground
  const SNAKE_RETREAT_TILES_PER_SEC = 2.3; // heading back to the hole
  const SNAKE_DIVE_TILES_PER_SEC = 0.75;   // slow, steady descent into the ground
  const SNAKE_DIVE_DEPTH_TILES = 1.2;      // depth over which the slow dive applies
  const SNAKE_MIN_PX_PER_SEC = 24;
  const SNAKE_ACCEL = 1.6;                 // speed easing (1/s) so it never jerks
  function snakePx(tilesPerSec) {
    const tw = (typeof layout !== "undefined" && layout.tileW) ? layout.tileW : 40;
    return Math.max(SNAKE_MIN_PX_PER_SEC, tilesPerSec * tw);
  }
  const TRAIL_LEN = 30;
  const MAX_FX = 110;
  const BRO_SCALE = 0.9;

  function getMobileBrotherScale() {
    if (typeof layout === "undefined" || !layout) return 1;
    const isCompact = layout.width <= 720 || (layout.surfaceHeight || 180) <= 135;
    if (!isCompact) return 1;
    const wRatio = clamp((layout.width - 300) / 420, 0, 1);
    return lerp(0.58, 0.78, wRatio);
  }

  function broScale() {
    return BRO_SCALE * getMobileBrotherScale();
  }

  const GIFT_BOXES = [
    { kind: "diamonds", label: "+3💎",   amount: 3,   fill: "#f8fafc", stroke: "#cbd5e1", glow: "#ffffff", ribbon: "#93c5fd", textCol: "#0f172a" },
    { kind: "gold",     label: "+10🪙",  amount: 10,  fill: "#facc15", stroke: "#fef08a", glow: "#fde047", ribbon: "#b45309", textCol: "#451a03" },
    { kind: "dirt",     label: "+18🧱",  amount: 18,  fill: "#92400e", stroke: "#d97706", glow: "#f59e0b", ribbon: "#fde68a", textCol: "#fef3c7" },
    { kind: "food",     label: "+224🌾", amount: 224, fill: "#fb923c", stroke: "#fed7aa", glow: "#fdba74", ribbon: "#7c2d12", textCol: "#431407" },
  ];

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const easeOutBack = (t) => { t = clamp(t, 0, 1); const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  function glide(o, target, dt, maxV) {
    const stiff = 1.5, damp = 2.45;
    o.vx = (o.vx || 0) + ((target - o.x) * stiff - (o.vx || 0) * damp) * dt;
    o.vx = clamp(o.vx, -maxV, maxV);
    o.x += o.vx * dt;
  }

  function hasStatuedSister() {
    return !!(state && state.fairyStatue && !state.fairyStatue.ascending);
  }

  function newSnakeRun() {
    return {
      triggered: false, phase: "idle", timer: 0,
      wandX: 0, wandY: 0, wandAng: 0, startX: 0, startY: 0, endX: 0,
      snakeX: 0, snakeY: 0, ang: 0, entered: false, trail: [], cracks: [],
      targetPup: null, eliminated: 0,
    };
  }

  function ensureCycleState() {
    if (!state) return null;
    let bs = state.brotherSky;
    if (!bs) {
      bs = state.brotherSky = {
        active: false, nextTriggerAt: BROTHER_INTERVAL, timeLeft: 0,
        mode: null, brother: null,
        snakeRun: newSnakeRun(),
        giftRun: { dropIndex: 0, dropTimer: 0.8 },
        gifts: [],
      };
    }
    if (typeof bs.clock !== "number") bs.clock = 0;
    if (typeof bs.skyAlpha !== "number") bs.skyAlpha = 0;
    if (typeof bs.scanT !== "number") bs.scanT = 0;
    if (typeof bs.patrolClock !== "number") bs.patrolClock = 0;
    if (!Array.isArray(bs.fx)) bs.fx = [];
    return bs;
  }

  function createBrother(mode) {
    const w = (typeof layout !== "undefined" && layout.width) ? layout.width : 900;
    const sh = (typeof layout !== "undefined" && layout.surfaceHeight) ? layout.surfaceHeight : 240;
    const baseY = Math.max(48, sh * 0.36);
    return { x: w + 50, y: baseY, baseY, vx: 0, dir: -1, face: -1, phase: 0, castAnim: 0, departing: false, arrived: false, mode };
  }

  function pushFx(bs, p) {
    if (bs.fx.length >= MAX_FX) bs.fx.shift();
    p.max = p.life; p.seed = Math.random() * 6.28;
    bs.fx.push(p);
  }

  function emitAmbient(dt, bs) {
    bs.ambientTimer = (bs.ambientTimer || 0) - dt;
    if (bs.ambientTimer > 0 || bs.skyAlpha < 0.25) return;
    const deadly = bs.mode === "deadly";
    bs.ambientTimer = deadly ? 0.16 : 0.30;
    const w = layout.width, sh = layout.surfaceHeight;
    if (deadly) {
      pushFx(bs, { type: "ember", x: rand(0, w), y: sh - 6, vx: rand(-6, 6), vy: rand(-24, -10), life: rand(3.5, 5.5), size: rand(1, 2.2), col: pick(["#fb923c", "#ef4444", "#fca5a5"]) });
      if (Math.random() < 0.35) pushFx(bs, { type: "mist", x: rand(-20, w), y: rand(10, sh * 0.65), vx: rand(5, 11), vy: 0, life: rand(6, 8), size: rand(34, 56), col: "90,10,20" });
    } else {
      pushFx(bs, { type: "sparkle", x: rand(0, w), y: rand(-4, sh * 0.3), vx: rand(-3, 3), vy: rand(6, 12), life: rand(4.5, 6.5), size: rand(1.1, 2.0), col: pick(["#e5cf86", "#a8d8c5", "#d9bfd0"]) });
    }
  }

  function updateFx(dt, bs) {
    for (let i = bs.fx.length - 1; i >= 0; i--) {
      const p = bs.fx[i];
      p.life -= dt;
      if (p.life <= 0) { bs.fx.splice(i, 1); continue; }
      if (p.type === "sparkle") { p.x += (p.vx + Math.sin(bs.clock * 1.2 + p.seed) * 4) * dt; p.y += p.vy * dt; }
      else if (p.type === "ember") { p.x += (p.vx + Math.sin(bs.clock * 1.5 + p.seed) * 5) * dt; p.y += p.vy * dt; }
      else if (p.type === "burst") { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= (1 - dt * 1.2); p.vy *= (1 - dt * 1.2); }
      else { p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt; }
    }
  }

  function drawFx(bs) {
    ctx.save();
    for (const p of bs.fx) {
      const k = p.life / p.max;
      const a = Math.min(1, (p.max - p.life) / 0.9, p.life / 1.4);
      if (p.type === "ring") {
        ctx.globalAlpha = k * 0.8;
        ctx.strokeStyle = p.col; ctx.lineWidth = 2 * k + 0.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 - k) + 2, 0, Math.PI * 2); ctx.stroke();
      } else if (p.type === "mist") {
        ctx.globalCompositeOperation = "source-over";
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
        g.addColorStop(0, `rgba(${p.col},${0.22 * a})`);
        g.addColorStop(1, `rgba(${p.col},0)`);
        ctx.globalAlpha = 1; ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
        ctx.globalCompositeOperation = "lighter";
      } else if (p.type === "ember") {
        ctx.globalAlpha = a * 0.85; ctx.fillStyle = p.col;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      } else {
        const tw = 0.7 + 0.3 * Math.sin(bs.clock * 4 + p.seed);
        ctx.globalAlpha = (p.type === "burst" ? k * 0.55 : a * 0.35);
        ctx.fillStyle = p.col;
        drawStar4(p.x, p.y, p.size * tw * (p.type === "burst" ? 1.1 : 1), bs.clock * 0.6 + p.seed);
      }
    }
    ctx.restore();
  }

  function drawStar4(x, y, r, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const rr = i % 2 === 0 ? r * 2 : r * 0.55;
      const a = (i / 8) * Math.PI * 2;
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }

  function wandTip(br, mode) {
    const lift = smooth(br.castAnim || 0) * -8;
    const L = mode === "deadly" ? 24 : 19;
    const f = br.face || br.dir || 1;
    const bsScale = broScale();
    const lx = 9 + Math.cos(-0.8) * L, ly = -10 + lift + Math.sin(-0.8) * L;
    return { x: br.x + f * lx * bsScale, y: br.y + ly * bsScale };
  }

  function findEntryHoleCenter(nearX) {
    const groundY = layout.surfaceHeight - 6;
    const list = Array.isArray(state.entrances) && state.entrances.length > 0
      ? state.entrances
      : (Array.isArray(state.holes) ? state.holes : []);
    if (list.length > 0) {
      let best = list[0];
      let bestDist = Infinity;
      list.forEach((h) => {
        const hx = typeof h.col === "number"
          ? layout.gridLeft + (h.col + 0.5) * layout.tileW
          : (typeof h.x === "number"
            ? (h.x > COLS ? h.x : layout.gridLeft + (h.x + 0.5) * layout.tileW)
            : layout.gridLeft + ((h.c || 2) + 0.5) * layout.tileW);
        const d = typeof nearX === "number" ? Math.abs(hx - nearX) : 0;
        if (d < bestDist) { bestDist = d; best = { x: hx, y: groundY }; }
      });
      return best;
    }
    return { x: layout.gridLeft + 2.5 * layout.tileW, y: groundY };
  }

  function eatTalismanAt(r, c) {
    if (!state || !Array.isArray(state.talismans)) return false;
    let eaten = false;
    if (Array.isArray(state.talismans[r]) && state.talismans[r][c]) {
      state.talismans[r][c] = null; eaten = true;
    } else {
      const idx = state.talismans.findIndex((t) => t && t.r === r && t.c === c);
      if (idx !== -1) { state.talismans.splice(idx, 1); eaten = true; }
    }
    if (eaten) {
      const px = layout.gridLeft + (c + 0.5) * layout.tileW;
      const py = layout.gridTop + (r + 0.5) * layout.tileH;
      if (typeof spawnParticles === "function") spawnParticles(px, py, ["#ef4444", "#991b1b", "#fde047"], 14, 0.7);
      if (typeof addPopup === "function") addPopup("🐍 Devoured Talisman!", px, py - 10, "#f87171");
    }
    return eaten;
  }

  function findNextShelteredPup(fromX, fromY) {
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
    if (!pup || pup.dead) return;
    pup.life = 0;
    pup.dead = true;
    if (typeof pup.onDeath === "function") pup.onDeath("snake");
    if (typeof recordPupDeath === "function") recordPupDeath();
    else if (state.stats) state.stats.deaths = (state.stats.deaths || 0) + 1;
    if (state.stats) state.stats.snakeKills = (state.stats.snakeKills || 0) + 1;

    const px = layout.gridLeft + pup.x * layout.tileW;
    const py = layout.gridTop + pup.y * layout.tileH;

    if (Array.isArray(state.dogs)) {
      state.dogs = state.dogs.filter((d) => d !== pup && d.id !== pup.id);
    }
    const bs = ensureCycleState();
    if (bs) {
      if (!Array.isArray(bs.fadingPups)) bs.fadingPups = [];
      bs.fadingPups.push({ x: px, y: py, t: 0, dur: 1.15 });
      for (let i = 0; i < 20; i++) {
        pushFx(bs, {
          type: "ember",
          x: px + rand(-8, 8),
          y: py + rand(-6, 6),
          vx: rand(-22, 22),
          vy: rand(-28, -6),
          life: rand(0.9, 1.5),
          size: rand(1.4, 2.8),
          col: pick(["#ef4444", "#dc2626", "#fca5a5", "#7f1d1d"]),
        });
      }
      pushFx(bs, { type: "ring", x: px, y: py, vx: 0, vy: 0, life: 0.9, size: 24, col: "#ef4444" });
    }

    if (typeof sfx !== "undefined" && sfx.playDanger) sfx.playDanger();
    if (typeof spawnParticles === "function") spawnParticles(px, py, ["#dc2626", "#991b1b", "#fca5a5", "#450a0a"], 24, 0.95);
    if (typeof addPopup === "function") addPopup("🐍 Eliminated by Serpent!", px, py - 12, "#f87171");
  }

  function startBrotherSky() {
  const bs = ensureCycleState();
  if (!bs || !state) return;
  const witchBusy =
    (typeof witchEraBusy === "function" && witchEraBusy()) ||
    !!(state.witchCycle && (state.witchCycle.active || state.witchCycle.pendingTimer > 0));
  if (witchBusy) {
    bs.nextTriggerAt = Math.max(bs.nextTriggerAt || 0, (state.time || 0) + 15);
    return;
  }
  if (isNightLockedPhase()) {
    bs.nextTriggerAt = (state.time || 0) + secondsLeftInNight() + 0.1;
    return;
  }
  const deadly = hasStatuedSister();
  bs.active = true;
  bs.timeLeft = BROTHER_DURATION;
  bs.nextTriggerAt = (state.time || 0) + BROTHER_INTERVAL;
  bs.mode = deadly ? "deadly" : "beneficial";
  bs.brother = createBrother(bs.mode);
  bs.snakeRun = newSnakeRun();
  bs.giftRun = { dropIndex: 0, dropTimer: 0.8 };
  bs.scanT = 0; bs.patrolClock = 0; bs.fx = [];

  if (deadly) {
    if (typeof toast === "function") toast("🐍 Wrath Sky! The Fairy's brother sees his stone sister and hurls his wand as a serpent!", 3800);
    if (typeof sfx !== "undefined" && (sfx.playDarkStrike || sfx.playWitchHex)) (sfx.playDarkStrike || sfx.playWitchHex)();
  } else {
    if (typeof toast === "function") toast("✨ Grace Sky! The Fairy's brother arrives with 4 gift boxes (3💎, 10🪙, 18🧱, 224🌾)!", 3600);
    if (typeof sfx !== "undefined" && (sfx.playFairyArrive || sfx.playSanctuaryStart)) (sfx.playFairyArrive || sfx.playSanctuaryStart)();
  }
  if (typeof updateHUD === "function") updateHUD();
}

  function spawnGiftBox(bs) {
    const spec = GIFT_BOXES[bs.giftRun.dropIndex];
    if (!spec) return;
    bs.giftRun.dropIndex++;
    const br = bs.brother;
    const tip = br ? wandTip(br, "beneficial") : { x: layout.width * 0.5, y: 60 };
    const left = layout.gridLeft + 36, right = layout.gridLeft + COLS * layout.tileW - 36;
    let bx = clamp(tip.x + rand(-16, 16), left, right);
    for (let tries = 0; tries < 5; tries++) {
      if (bs.gifts.some((g) => !g.collected && Math.abs(g.baseX - bx) < 34)) bx = clamp(bx + (bx < (left + right) / 2 ? 42 : -42), left, right);
      else break;
    }
    const groundY = layout.surfaceHeight - 10;
    bs.gifts.push({
      id: Date.now() + Math.random(), ...spec,
      x: bx, baseX: bx, y: tip.y + 6, groundY, vy: 0,
      age: 0, maxAge: GIFT_LIFETIME_SEC, collected: false, landed: false, swayPh: Math.random() * 6.28,
    });
    if (br) br.castAnim = 1;
    pushFx(bs, { type: "ring", x: tip.x, y: tip.y, vx: 0, vy: 0, life: 1.6, size: 34, col: spec.glow });
    for (let i = 0; i < 18; i++) {
      pushFx(bs, { type: "burst", x: tip.x + rand(-4, 4), y: tip.y + rand(-4, 4), vx: rand(-26, 26) + (bx - tip.x) * 0.15, vy: rand(6, 40), life: rand(1.3, 2.2), size: rand(1.6, 3), col: pick([spec.glow, "#ffffff", spec.fill]) });
    }
    if (typeof addPopup === "function") addPopup(`✨ Dropped ${spec.label} box!`, bx, groundY - 36, spec.glow);
  }

  function updateGifts(dt, bs) {
    if (!Array.isArray(bs.gifts)) return;
    bs.gifts = bs.gifts.filter((g) => {
      if (g.collected) return false;
      g.age += dt;
      if (g.age >= g.maxAge) return false;
      if (!g.landed) {
        g.vy = Math.min(62, g.vy + 38 * dt);
        g.y += g.vy * dt;
        g.x = g.baseX + Math.sin(g.age * 1.6 + g.swayPh) * 7 * (1 - clamp((g.y - 40) / (g.groundY - 40), 0, 1) * 0.6);
        if (g.y >= g.groundY) {
          g.y = g.groundY; g.landed = true; g.x = g.baseX;
          pushFx(bs, { type: "ring", x: g.x, y: g.groundY + 6, vx: 0, vy: 0, life: 1.2, size: 22, col: g.glow });
        }
      }
      return true;
    });
  }

  function updateDeadlySequence(dt, bs) {
    const sr = bs.snakeRun, br = bs.brother;
    const groundY = layout.surfaceHeight - 8;

    if (!br.departing && !sr.triggered && bs.scanT >= SCAN_SEC && bs.active) {
      const tip = wandTip(br, "deadly");
      sr.triggered = true; sr.phase = "wand_out"; sr.timer = 0;
      sr.startX = tip.x; sr.startY = tip.y;
      sr.endX = clamp(br.x - 95, layout.gridLeft + 40, layout.gridLeft + COLS * layout.tileW - 40);
      sr.wandX = tip.x; sr.wandY = tip.y;
      br.castAnim = 1;
      if (typeof addPopup === "function") addPopup("🪄 Wand hurled!", tip.x, tip.y - 14, "#f87171");
    }

    if (sr.phase === "wand_out") {
      sr.timer += dt;
      if (sr.timer < WAND_THROW_SEC) {
        const u = smooth(sr.timer / WAND_THROW_SEC);
        sr.wandX = lerp(sr.startX, sr.endX, u);
        const arcLift = Math.sin(u * Math.PI) * 44;
        sr.wandY = lerp(sr.startY, groundY, Math.pow(u, 1.25)) - arcLift;
        sr.wandAng = lerp(-0.6, 0.35, u);
      } else {
        sr.wandX = sr.endX;
        sr.wandY = groundY;
        sr.wandAng = lerp(sr.wandAng, 0, Math.min(1, dt * 6));
        if (Math.random() < dt * 9) {
          pushFx(bs, {
            type: "mist",
            x: sr.wandX + rand(-14, 14),
            y: groundY - rand(0, 5),
            vx: rand(-5, 5),
            vy: rand(-10, -3),
            life: 2.0,
            size: rand(12, 22),
            col: "120,10,25",
          });
        }
      }
      if (sr.timer >= WAND_TRANSFORM_SEC) {
        sr.phase = "hunting";
        sr.timer = 0;
        sr.snakeX = sr.wandX;
        sr.snakeY = groundY + 6;
        sr.ang = Math.PI * 0.45;
        sr.entered = true;
        sr.trail = [];
        sr.cracks = [];
        for (let i = 0; i < 12; i++) sr.trail.push({ x: sr.snakeX, y: groundY - i * 2 });
        sr.eliminated = 0;
        sr.targetPup = null;
        sr.curSpeed = 0;
        if (typeof spawnParticles === "function") spawnParticles(sr.snakeX, groundY, ["#ef4444", "#111827", "#f87171"], 18, 0.85);
        if (typeof toast === "function") toast("🐍 Wand became a shadow-serpent and entered the ground!", 3200);
      }
    } else if (sr.phase === "hunting") {
      const hole = findEntryHoleCenter(sr.snakeX);
      const tw = layout.tileW || 40;
      const th = layout.tileH || tw;
      // Cap the step so a laggy frame on a small/slow screen can't make it lurch.
      const sdt = Math.min(dt, 0.05);
      const wrathSpd = typeof getSkyScaled === "function" ? getSkyScaled("wrath", "speed", SNAKE_TILES_PER_SEC) : SNAKE_TILES_PER_SEC;
      const wrathMaxKills = typeof getSkyScaled === "function" ? getSkyScaled("wrath", "maxKills", MAX_ELIMINATED_BY_SNAKE) : MAX_ELIMINATED_BY_SNAKE;
      let goalX, goalY, speed = snakePx(wrathSpd), retreat = false;

      if (sr.targetPup && (sr.targetPup.dead || (typeof sr.targetPup.life === "number" && sr.targetPup.life <= 0) || sr.targetPup.y <= 1.0)) sr.targetPup = null;
      if (sr.eliminated < wrathMaxKills && !sr.targetPup) {
        sr.targetPup = findNextShelteredPup((sr.snakeX - layout.gridLeft) / layout.tileW, (sr.snakeY - layout.gridTop) / layout.tileH);
      }

      if (sr.eliminated >= wrathMaxKills || !sr.targetPup) {
        retreat = true; goalX = hole.x; goalY = groundY; speed = snakePx(SNAKE_RETREAT_TILES_PER_SEC);
      } else if (!sr.entered) {
        goalX = hole.x; goalY = groundY;
        if (Math.abs(sr.snakeX - hole.x) < Math.max(10, tw * 0.25)) sr.entered = true;
      } else {
        goalX = layout.gridLeft + sr.targetPup.x * layout.tileW;
        goalY = layout.gridTop + sr.targetPup.y * layout.tileH;
      }

      // Slow, steady dive: while still near the surface and the goal lies deeper,
      // head straight down at a gentle constant pace instead of cutting a diagonal.
      const diveLine = layout.surfaceHeight + SNAKE_DIVE_DEPTH_TILES * th;
      let steerX = goalX, steerY = goalY, diving = false;
      if (!retreat && sr.entered && sr.snakeY < diveLine && goalY > sr.snakeY + tw * 0.6) {
        diving = true;
        steerX = sr.snakeX + (goalX - sr.snakeX) * 0.12; // barely drift sideways while diving
        steerY = Math.min(goalY, diveLine + th * 0.5);
        speed = snakePx(SNAKE_DIVE_TILES_PER_SEC);
      }

      // Ease the actual speed toward the target speed (smooth start, smooth stop).
      const reach = Math.max(16, tw * 0.35);
      const dx = steerX - sr.snakeX, dy = steerY - sr.snakeY;
      const dist = Math.hypot(goalX - sr.snakeX, goalY - sr.snakeY);
      const steerDist = Math.hypot(dx, dy);
      if (typeof sr.curSpeed !== "number") sr.curSpeed = 0;
      const arrive = clamp(dist / (tw * 1.2), 0.45, 1); // slight slow-down on arrival
      sr.curSpeed = lerp(sr.curSpeed, speed * (diving ? 1 : arrive), Math.min(1, sdt * SNAKE_ACCEL));

      const want = Math.atan2(dy, dx);
      const diff = Math.atan2(Math.sin(want - sr.ang), Math.cos(want - sr.ang));
      const turnRate = diving ? 2.4 : (dist < tw * 1.1 ? 7.5 : 3.2);
      sr.ang += diff * Math.min(1, sdt * turnRate);
      if (steerDist > 1) {
        const step = Math.min(steerDist, sr.curSpeed * sdt);
        sr.snakeX += Math.cos(sr.ang) * step;
        sr.snakeY += Math.sin(sr.ang) * step;
        if (!diving && dist <= step + 2) { sr.snakeX = goalX; sr.snakeY = goalY; }
      }
      const last = sr.trail[sr.trail.length - 1];
      if (!last || Math.hypot(sr.snakeX - last.x, sr.snakeY - last.y) > 4) {
        sr.trail.push({ x: sr.snakeX, y: sr.snakeY });
        if (sr.trail.length > TRAIL_LEN) sr.trail.shift();

        if (sr.snakeY > layout.surfaceHeight + 4) {
          const prevC = sr.cracks[sr.cracks.length - 1];
          if (!prevC || Math.hypot(sr.snakeX - prevC.x, sr.snakeY - prevC.y) > 9) {
            sr.cracks.push({
              x: sr.snakeX,
              y: sr.snakeY,
              ang: sr.ang,
              b1: rand(-0.9, -0.35),
              b2: rand(0.35, 0.9),
              l1: rand(6, 11),
              l2: rand(5, 10),
              age: 0,
              maxAge: 7.5,
            });
            if (sr.cracks.length > 90) sr.cracks.shift();
          }
        }

        if (Math.random() < 0.3) pushFx(bs, { type: "mist", x: sr.snakeX, y: sr.snakeY, vx: rand(-4, 4), vy: rand(-6, 0), life: 1.8, size: rand(10, 18), col: "110,10,25" });
      }
      if (Array.isArray(sr.cracks)) {
        sr.cracks = sr.cracks.filter((c) => {
          c.age += dt;
          return c.age < c.maxAge;
        });
      }

      if (sr.snakeY > layout.surfaceHeight + 4) {
        const c = clamp(Math.floor((sr.snakeX - layout.gridLeft) / layout.tileW), 0, COLS - 1);
        const r = clamp(Math.floor((sr.snakeY - layout.gridTop) / layout.tileH), 0, ROWS - 1);
        eatTalismanAt(r, c);
      }

      if (retreat) {
        if (dist < reach) { sr.phase = "wand_back"; sr.timer = 0; sr.wandX = hole.x; sr.wandY = groundY; sr.wandAng = 0; }
      } else if (sr.entered && !diving && dist < reach) {
        eliminatePup(sr.targetPup);
        sr.eliminated++; sr.targetPup = null;
      }
    } else if (sr.phase === "wand_back") {
      sr.timer += dt; sr.wandY = groundY;
      if (sr.timer >= WAND_TRANSFORM_SEC) {
        sr.phase = "wand_return"; sr.timer = 0; sr.startX = sr.wandX; sr.startY = groundY;
        if (typeof spawnParticles === "function") spawnParticles(sr.wandX, sr.wandY, ["#fca5a5", "#f87171", "#ffffff"], 14, 0.75);
        if (typeof addPopup === "function") addPopup("🪄 Serpent returns to wand!", sr.wandX, sr.wandY - 16, "#fca5a5");
      }
    } else if (sr.phase === "wand_return") {
      sr.timer += dt;
      const t = smooth(sr.timer / WAND_RETURN_SEC);
      const tip = wandTip(br, "deadly");
      sr.wandX = lerp(sr.startX, tip.x, t);
      sr.wandY = lerp(sr.startY, tip.y, t) - Math.sin(t * Math.PI) * 40;
      sr.wandAng = t * Math.PI * 2;
      if (sr.timer >= WAND_RETURN_SEC) { sr.phase = "done"; br.castAnim = 1; }
    }
  }

  function updateBeneficialSequence(dt, bs) {
    const br = bs.brother, gr = bs.giftRun;
    if (br.departing || bs.scanT < SCAN_SEC || gr.done) return;
    if (gr.dropIndex < GIFT_BOXES.length) {
      gr.dropTimer -= dt;
      if (gr.dropTimer <= 0) {
        gr.dropTimer = GIFT_DROP_INTERVAL;
        spawnGiftBox(bs);
        if (gr.dropIndex >= GIFT_BOXES.length) gr.done = true;
      }
    }
  }

  function updateBrotherMotion(dt, bs) {
    const br = bs.brother;
    if (!br) return;

    // When unlocking owl feathers after gifts, barn-owl.js guides him slowly over the target structure
    const unlockingOwl =
      bs.mode === "beneficial" &&
      !br.departing &&
      bs.giftRun &&
      bs.giftRun.dropIndex >= GIFT_BOXES.length &&
      state &&
      state.barnOwlCycle &&
      state.barnOwlCycle.activeUnlock;

    if (unlockingOwl) {
      if (Math.abs(br.vx) > 4) br.dir = br.vx > 0 ? 1 : -1;
      br.face += (br.dir - br.face) * Math.min(1, dt * 2.2);
      br.phase += dt * 1.85;
      br.castAnim = Math.max(0, (br.castAnim || 0) - dt * 0.45);
      return;
    }

    let target, maxV = 68;
    const span = Math.max(120, COLS * layout.tileW * 0.68);
    const cx = layout.gridLeft + COLS * layout.tileW * 0.5;
    const readyToRoam = bs.mode === "deadly"
      ? (bs.snakeRun && bs.snakeRun.phase === "done")
      : (bs.scanT >= SCAN_SEC && bs.giftRun && bs.giftRun.dropIndex >= GIFT_BOXES.length);

    if (br.departing) {
      target = layout.width + 100;
      maxV = 92;
    } else if (readyToRoam) {
      bs.patrolClock += dt;
      target = cx + Math.sin(bs.patrolClock * 0.34) * span * 0.44;
      maxV = 58;
    } else if (bs.mode === "deadly") {
      target = layout.gridLeft + COLS * layout.tileW * 0.72;
    } else {
      if (bs.scanT >= SCAN_SEC) bs.patrolClock += dt;
      target = cx + Math.sin(bs.patrolClock * 0.32) * span * 0.42;
      maxV = 54;
    }
    glide(br, target, dt, maxV);
    if (Math.abs(br.vx) > 5) br.dir = br.vx > 0 ? 1 : -1;
    br.face += (br.dir - br.face) * Math.min(1, dt * 2.5);
    if (!br.arrived && Math.abs(br.x - target) < 40) br.arrived = true;
    if (br.arrived && !br.departing && bs.scanT < SCAN_SEC) bs.scanT += dt;

    br.phase += dt * 2.0;
    br.castAnim = Math.max(0, (br.castAnim || 0) - dt * 0.6);
    br.y = br.baseY + Math.sin(br.phase * 0.5) * 4;
  }

  function updateFairyBrotherSky(dt) {
    if (!state || !state.running || state.paused) return;
    const bs = ensureCycleState();
    if (!bs) return;
    dt = Math.min(dt, 0.1);
    const now = state.time || 0;

    // Dark Witch Sky overrides both Grace Sky & Wrath Sky completely
    const wc = state.witchCycle;
    if (wc && wc.active) {
      const hadActive = bs.active;
      const wasDeadly = bs.mode === "deadly";
      const hasResiduals =
        hadActive ||
        !!bs.brother ||
        bs.skyAlpha > 0 ||
        (bs.snakeRun && bs.snakeRun.phase !== "idle" && bs.snakeRun.phase !== "done") ||
        (Array.isArray(bs.gifts) && bs.gifts.length > 0) ||
        (Array.isArray(bs.fx) && bs.fx.length > 0);

      if (hasResiduals) {
        bs.active = false;
        bs.timeLeft = 0;
        bs.skyAlpha = 0;
        bs.brother = null;
        bs.snakeRun = newSnakeRun();
        bs.gifts = [];
        bs.fx = [];
        bs.fadingPups = [];
        if (state.barnOwlCycle && state.barnOwlCycle.activeUnlock) {
          state.barnOwlCycle.activeUnlock = null;
        }
        if (hadActive) {
          if (typeof toast === "function") {
            toast(
              wasDeadly
                ? "🧙‍♀️ The Witch's darkness overrides and shatters Wrath Sky!"
                : "🧙‍♀️ The Witch's darkness overrides and shatters Grace Sky!",
              4500
            );
          }
          if (typeof addPopup === "function") {
            addPopup(
              wasDeadly ? "🧙‍♀️ Wrath Sky shattered!" : "🧙‍♀️ Grace Sky shattered!",
              layout.width * 0.5,
              64,
              "#c084fc"
            );
          }
        }
      }
      bs.nextTriggerAt = Math.max(bs.nextTriggerAt || 0, now + 90);
      return;
    }

    // Hold off new starts during the 10s Witch arrival warning
    if (wc && wc.pendingTimer > 0 && !bs.active) {
      bs.nextTriggerAt = Math.max(bs.nextTriggerAt || 0, now + 15);
    }

    bs.clock += dt;
    bs.skyAlpha = clamp(bs.skyAlpha + (bs.active ? dt * 0.6 : -dt * 0.6), 0, 1);

    if (!bs.active && !bs.brother && now >= bs.nextTriggerAt) {
      bs.nextTriggerAt = now + BROTHER_INTERVAL;
      startBrotherSky();
    }

    if (bs.active) {
      bs.timeLeft -= dt;
      if (bs.brother) {
        if (bs.mode === "deadly") updateDeadlySequence(dt, bs);
        else if (bs.mode === "beneficial") updateBeneficialSequence(dt, bs);
      }
      if (bs.timeLeft <= 0) {
        bs.timeLeft = 0;
        const sr = bs.snakeRun;
        const serpentBusy = bs.mode === "deadly" && ["wand_out", "hunting", "wand_back", "wand_return"].includes(sr.phase);
        const unlockingBusy = !!(state.barnOwlCycle && state.barnOwlCycle.activeUnlock && !state.barnOwlCycle.activeUnlock.completed);
        if (!serpentBusy && !unlockingBusy) {
          if (typeof recordSkyCycleComplete === "function") recordSkyCycleComplete(bs.mode === "deadly" ? "wrath" : "grace");
          bs.active = false;
          if (bs.brother) bs.brother.departing = true;
        }
      }
    }

    updateBrotherMotion(dt, bs);
    if (!bs.active && bs.brother && bs.brother.x > layout.width + 55 && bs.brother.departing) bs.brother = null;

    if (Array.isArray(bs.fadingPups) && bs.fadingPups.length > 0) {
      bs.fadingPups = bs.fadingPups.filter((fp) => {
        fp.t += dt;
        fp.y -= dt * 10;
        return fp.t < fp.dur;
      });
    }

    emitAmbient(dt, bs);
    updateFx(dt, bs);
    updateGifts(dt, bs);
  }

  function drawClouds(bs, w, sh, color, alpha, speed) {
    ctx.save();
    ctx.fillStyle = color;
    for (let i = 0; i < 5; i++) {
      const sp = speed * (0.6 + (i % 3) * 0.35);
      const cx = ((i * w / 4 + bs.clock * sp) % (w + 260)) - 130;
      const cy = sh * (0.14 + 0.12 * (i % 3));
      ctx.globalAlpha = alpha * (0.7 + (i % 2) * 0.3);
      ctx.beginPath();
      ctx.ellipse(cx, cy, 64, 13, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 32, cy - 7, 40, 12, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 34, cy - 3, 36, 11, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSkyOverlay(bs) {
    const a = bs.skyAlpha;
    if (a <= 0.01) return;
    const w = layout.width || canvas.width;
    const sh = layout.surfaceHeight || 220;
    const t = bs.clock;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, w, sh); ctx.clip();
    ctx.globalAlpha = a;

    if (bs.mode === "deadly") {
      const grad = ctx.createLinearGradient(0, 0, 0, sh);
      grad.addColorStop(0, "rgba(30, 4, 12, 0.78)");
      grad.addColorStop(0.55, "rgba(110, 18, 28, 0.46)");
      grad.addColorStop(1, "rgba(24, 24, 27, 0.18)");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, sh);

      const ex = w * 0.2, ey = sh * 0.3, pulse = 0.35 + Math.sin(t * 0.8) * 0.08;
      const cor = ctx.createRadialGradient(ex, ey, 18, ex, ey, 72);
      cor.addColorStop(0, `rgba(239,68,68,${pulse})`); cor.addColorStop(1, "rgba(239,68,68,0)");
      ctx.fillStyle = cor; ctx.beginPath(); ctx.arc(ex, ey, 72, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#0a0306"; ctx.beginPath(); ctx.arc(ex, ey, 21, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(248,113,113,0.8)"; ctx.lineWidth = 1.3; ctx.stroke();

      drawClouds(bs, w, sh, "#12040a", 0.55, 7);

      const flash = Math.pow(Math.max(0, Math.sin(t * 0.45)), 24) * 0.2;
      if (flash > 0.004) { ctx.fillStyle = `rgba(255,190,190,${flash})`; ctx.fillRect(0, 0, w, sh); }

      const hz = ctx.createLinearGradient(0, sh, 0, sh * 0.55);
      hz.addColorStop(0, `rgba(239,68,68,${0.3 + Math.sin(t * 0.9) * 0.06})`); hz.addColorStop(1, "rgba(239,68,68,0)");
      ctx.fillStyle = hz; ctx.fillRect(0, sh * 0.55, w, sh * 0.45);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, sh);
      grad.addColorStop(0, "rgba(96, 165, 210, 0.13)");
      grad.addColorStop(0.5, "rgba(217, 190, 128, 0.10)");
      grad.addColorStop(1, "rgba(214, 180, 148, 0.05)");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, sh);

      const sx = w * 0.82, sy = sh * 0.2;
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(t * 0.04);
      for (let k = 0; k < 9; k++) {
        ctx.rotate((Math.PI * 2) / 9);
        const rg = ctx.createLinearGradient(0, 0, sh * 1.2, 0);
        rg.addColorStop(0, "rgba(234,218,150,0.06)"); rg.addColorStop(1, "rgba(234,218,150,0)");
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sh * 1.2, -14); ctx.lineTo(sh * 1.2, 14); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      const sg = ctx.createRadialGradient(sx, sy, 2, sx, sy, 30);
      sg.addColorStop(0, "rgba(245,235,190,0.16)"); sg.addColorStop(0.45, "rgba(234,205,100,0.07)"); sg.addColorStop(1, "rgba(234,205,100,0)");
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx, sy, 30, 0, Math.PI * 2); ctx.fill();

      drawClouds(bs, w, sh, "#e7e0d6", 0.18, 8);

      const hz = ctx.createLinearGradient(0, sh, 0, sh * 0.6);
      hz.addColorStop(0, "rgba(134,204,175,0.09)"); hz.addColorStop(1, "rgba(134,204,175,0)");
      ctx.fillStyle = hz; ctx.fillRect(0, sh * 0.6, w, sh * 0.4);
    }
    ctx.restore();
  }

  function drawOwlPurificationBeam(bs) {
    const oc = state && state.barnOwlCycle;
    const au = oc && oc.activeUnlock;
    const br = bs && bs.brother;
    if (!au || !br) return;

    const sf = typeof treeScale === "function" ? treeScale() : 1;
    const tx = layout.gridLeft + au.obj.x * layout.tileW;
    const ty = layout.surfaceHeight - au.yOff * sf;
    const tip = wandTip(br, "beneficial");
    const prog = clamp(au.timer / Math.max(0.1, au.dur), 0, 1);
    const t = bs.clock;

    ctx.save();

    // Gentle golden-emerald beam from wand tip to the feathered structure
    const beam = ctx.createLinearGradient(tip.x, tip.y, tx, ty);
    beam.addColorStop(0, "rgba(234, 218, 138, 0.20)");
    beam.addColorStop(0.55, "rgba(110, 200, 165, 0.13)");
    beam.addColorStop(1, "rgba(255, 255, 255, 0.03)");

    ctx.strokeStyle = beam;
    ctx.lineWidth = (2.2 + Math.sin(t * 4) * 0.6) * sf;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + tx) * 0.5, Math.min(tip.y, ty) - 14 * sf, tx, ty - 6 * sf);
    ctx.stroke();

    // Orbiting light motes along the purification arc
    for (let k = 0; k < 4; k++) {
      const u = (t * 0.65 + k * 0.25) % 1;
      const iu = 1 - u;
      const cx = (tip.x + tx) * 0.5;
      const cy = Math.min(tip.y, ty) - 14 * sf;
      const mx = iu * iu * tip.x + 2 * iu * u * cx + u * u * tx;
      const my = iu * iu * tip.y + 2 * iu * u * cy + u * u * (ty - 6 * sf);
      ctx.fillStyle = k % 2 === 0 ? "#fef08a" : "#6ee7b7";
      ctx.beginPath();
      ctx.arc(mx, my, 2.2 * sf, 0, Math.PI * 2);
      ctx.fill();
    }

    // Purification ring around the structure
    ctx.strokeStyle = "rgba(110, 231, 183, 0.75)";
    ctx.lineWidth = 1.6 * sf;
    ctx.beginPath();
    ctx.arc(tx, ty, (18 + Math.sin(t * 3) * 2) * sf, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
    ctx.stroke();

    ctx.restore();
  }

  function drawScan(bs) {
    const br = bs.brother;
    if (!br || br.departing || !br.arrived || bs.scanT >= SCAN_SEC) return;
    const p = bs.scanT / SCAN_SEC;
    const groundY = layout.surfaceHeight - 8;
    const left = layout.gridLeft + 20, right = layout.gridLeft + COLS * layout.tileW - 20;
    const sx = lerp(right, left, smooth(p));
    const deadly = bs.mode === "deadly";
    const ex = br.x, ey = br.y - 20 * broScale();
    const fade = Math.sin(p * Math.PI);
    ctx.save();
    if (deadly) ctx.globalCompositeOperation = "lighter";
    const g = ctx.createLinearGradient(ex, ey, sx, groundY);
    g.addColorStop(0, deadly ? `rgba(248,113,113,${0.45 * fade})` : `rgba(234,215,150,${0.18 * fade})`);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(sx - 34, groundY); ctx.lineTo(sx + 34, groundY); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = deadly ? `rgba(252,165,165,${0.8 * fade})` : `rgba(234,220,175,${0.38 * fade})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(sx, groundY + 2, 30, 5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  function drawWandRod(len, curl, t, deadly) {
    ctx.save();
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    const N = 14, pts = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      pts.push([u * len, Math.sin(u * Math.PI * 2.4 - t * 3) * curl * u * 8]);
    }
    const trace = () => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); };
    if (deadly) {
      ctx.strokeStyle = "#1a0a10"; ctx.lineWidth = 5.4; trace(); ctx.stroke();
      ctx.strokeStyle = "#b91c1c"; ctx.lineWidth = 1.6; ctx.setLineDash([3, 4]); trace(); ctx.stroke(); ctx.setLineDash([]);
      const tipP = pts[N], pu = 3.4 + Math.sin(t * 2.5) * 0.4;
      const og = ctx.createRadialGradient(tipP[0], tipP[1], 0, tipP[0], tipP[1], pu * 1.7);
      og.addColorStop(0, "rgba(254,202,202,0.28)"); og.addColorStop(0.45, "rgba(239,68,68,0.16)"); og.addColorStop(1, "rgba(127,29,29,0)");
      ctx.fillStyle = og; ctx.beginPath(); ctx.arc(tipP[0], tipP[1], pu * 1.7, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.strokeStyle = "#b45309"; ctx.lineWidth = 4; trace(); ctx.stroke();
      ctx.strokeStyle = "#fde68a"; ctx.lineWidth = 2; trace(); ctx.stroke();
      const tipP = pts[N];
      ctx.fillStyle = "#fef3c7";
      drawStar4(tipP[0], tipP[1], 2.1 + Math.sin(t * 2.4) * 0.35, t * 0.8);
    }
    ctx.restore();
  }

  function drawSnakeAndWand(bs) {
    if (!bs || bs.mode !== "deadly") return;
    const sr = bs.snakeRun;
    const t = bs.clock;
    const groundY = layout.surfaceHeight - 8;

    if ((sr.phase === "wand_out" && sr.timer > WAND_THROW_SEC) || sr.phase === "wand_back") {
      const m = sr.phase === "wand_out"
        ? clamp((sr.timer - WAND_THROW_SEC) / (WAND_TRANSFORM_SEC - WAND_THROW_SEC), 0, 1)
        : 1 - clamp(sr.timer / WAND_TRANSFORM_SEC, 0, 1);
      ctx.save();
      ctx.translate(sr.wandX, groundY + 3);
      ctx.globalCompositeOperation = "lighter";
      ctx.scale(1, 0.22);
      ctx.rotate(t * 0.9);
      ctx.strokeStyle = `rgba(239,68,68,${0.35 + 0.5 * m})`; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, 18 + m * 22, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 8; i++) { const an = (i / 8) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(an) * (18 + m * 22), Math.sin(an) * (18 + m * 22)); ctx.lineTo(Math.cos(an) * (26 + m * 22), Math.sin(an) * (26 + m * 22)); ctx.stroke(); }
      ctx.restore();
    }

    if (Array.isArray(sr.cracks) && sr.cracks.length > 0) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (let i = 0; i < sr.cracks.length; i++) {
        const c = sr.cracks[i];
        const fade = Math.max(0, 1 - c.age / c.maxAge);
        ctx.globalAlpha = fade * 0.85;

        ctx.strokeStyle = "#180509";
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(c.x + Math.cos(c.ang + c.b1) * c.l1, c.y + Math.sin(c.ang + c.b1) * c.l1);
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(c.x + Math.cos(c.ang + c.b2) * c.l2, c.y + Math.sin(c.ang + c.b2) * c.l2);
        if (i > 0) {
          const prev = sr.cracks[i - 1];
          if (Math.hypot(c.x - prev.x, c.y - prev.y) < 26) {
            ctx.moveTo(prev.x, prev.y);
            ctx.lineTo(c.x, c.y);
          }
        }
        ctx.stroke();

        ctx.strokeStyle = "rgba(239, 68, 68, 0.65)";
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(c.x + Math.cos(c.ang + c.b1) * (c.l1 * 0.75), c.y + Math.sin(c.ang + c.b1) * (c.l1 * 0.75));
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(c.x + Math.cos(c.ang + c.b2) * (c.l2 * 0.75), c.y + Math.sin(c.ang + c.b2) * (c.l2 * 0.75));
        ctx.stroke();
      }
      ctx.restore();
    }

    if (sr.phase === "wand_out" || sr.phase === "wand_back" || sr.phase === "wand_return") {
      const inAirThrow = sr.phase === "wand_out" && sr.timer < WAND_THROW_SEC;
      const morph = sr.phase === "wand_out"
        ? smooth(Math.max(0, sr.timer - WAND_THROW_SEC) / Math.max(0.01, WAND_MORPH_SEC))
        : (sr.phase === "wand_back" ? 1 - smooth(sr.timer / WAND_MORPH_SEC) : 0);

      const ms = getMobileBrotherScale();
      ctx.save();
      ctx.translate(sr.wandX, sr.wandY);
      ctx.scale(ms, ms);

      if (inAirThrow) {

        const airAura = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
        airAura.addColorStop(0, "rgba(239, 68, 68, 0.75)");
        airAura.addColorStop(0.55, "rgba(24, 4, 10, 0.85)");
        airAura.addColorStop(1, "rgba(127, 29, 29, 0)");
        ctx.fillStyle = airAura;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.rotate(sr.wandAng || 0);
      ctx.translate(-16, 0);
      drawWandRod(32, morph, t, true);

      if (morph > 0.02) {
        ctx.save();
        ctx.globalAlpha = morph;
        ctx.strokeStyle = "#2a0614";
        ctx.lineWidth = 2.2 + morph * 3.4;
        ctx.beginPath();
        for (let i = 0; i <= 14; i++) {
          const u = i / 14;
          const sx = u * 32;
          const sy = Math.sin(u * Math.PI * 2.5 - t * 2.2) * morph * 5.5;
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();

        const headY = Math.sin(Math.PI * 2.5 - t * 2.2) * morph * 5.5;
        ctx.fillStyle = "#1c0508";
        ctx.strokeStyle = "#f87171";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(32, headY, 4 + morph * 3.5, 2.5 + morph * 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.arc(33.5, headY - 1.2 * morph, 0.9 * morph + 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    } else if (sr.phase === "hunting" && sr.trail.length > 1) {
      const ms = getMobileBrotherScale();
      const tr = sr.trail.concat([{ x: sr.snakeX, y: sr.snakeY }]);
      ctx.save();
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.shadowColor = "rgba(239,68,68,0.9)"; ctx.shadowBlur = 10 * ms;
      for (let i = 1; i < tr.length; i++) {
        const u = i / (tr.length - 1);
        const wob = Math.sin(t * 5 - i * 0.7) * 1.6 * ms * (1 - u * 0.4);
        ctx.strokeStyle = i % 3 === 0 ? "#7f1d1d" : "#450a0a";
        ctx.lineWidth = (1.5 + u * 5.6) * ms;
        ctx.beginPath();
        ctx.moveTo(tr[i - 1].x, tr[i - 1].y + wob);
        ctx.lineTo(tr[i].x, tr[i].y + wob);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(248,113,113,0.55)"; ctx.lineWidth = Math.max(0.7, ms);
      ctx.beginPath();
      tr.forEach((p, i) => { const wob = Math.sin(t * 5 - i * 0.7) * 1.6 * ms; if (i) ctx.lineTo(p.x, p.y + wob); else ctx.moveTo(p.x, p.y + wob); });
      ctx.stroke();

      ctx.translate(sr.snakeX, sr.snakeY);
      ctx.rotate(sr.ang);
      ctx.scale(ms, ms);
      ctx.shadowColor = "#ef4444"; ctx.shadowBlur = 8;
      ctx.fillStyle = "#1c0508"; ctx.strokeStyle = "#f87171"; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(1, 0, 8, 5.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0;
      const tg = Math.max(0, Math.sin(t * 7));
      if (tg > 0.3) {
        ctx.strokeStyle = "#fb7185"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(13 + tg * 3, 0); ctx.lineTo(16 + tg * 3, -2); ctx.moveTo(13 + tg * 3, 0); ctx.lineTo(16 + tg * 3, 2); ctx.stroke();
      }
      ctx.fillStyle = "#fde047";
      ctx.beginPath(); ctx.ellipse(3.5, -2.3, 1.6, 1, 0, 0, Math.PI * 2); ctx.ellipse(3.5, 2.3, 1.6, 1, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawGifts(bs) {
    if (!bs || !Array.isArray(bs.gifts) || bs.gifts.length === 0) return;
    const t = bs.clock;
    bs.gifts.forEach((g) => {
      if (g.collected) return;
      const rem = Math.max(0, g.maxAge - g.age);
      const alpha = rem < 3 ? 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(g.age * 5)) : 1;
      const sc = easeOutBack(g.age / 0.7);
      const bob = g.landed ? Math.sin(t * 2 + g.swayPh) * 1.6 : 0;
      const bw = 24, bh = 20;

      ctx.save();
      ctx.globalAlpha = alpha;

      ctx.save();
      const pg = ctx.createLinearGradient(0, g.y - 52, 0, g.groundY + 8);
      pg.addColorStop(0, "rgba(255,255,255,0)"); pg.addColorStop(1, g.glow + "1e");
      ctx.fillStyle = pg;
      ctx.fillRect(g.x - 5, Math.max(0, g.y - 52), 10, g.groundY + 8 - Math.max(0, g.y - 52));
      ctx.restore();

      ctx.translate(g.x, g.y + bob);
      ctx.scale(sc, sc);

      const hg = ctx.createRadialGradient(0, 0, 4, 0, 0, 18);
      hg.addColorStop(0, g.glow + "38"); hg.addColorStop(1, g.glow + "00");
      ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();

      const bg = ctx.createLinearGradient(0, -bh / 2, 0, bh / 2);
      bg.addColorStop(0, g.fill); bg.addColorStop(1, g.stroke);
      ctx.fillStyle = bg; ctx.strokeStyle = g.stroke; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 4); ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.fillStyle = "rgba(255,255,255,0.22)"; ctx.fillRect(-bw / 2 + 1, -bh / 2 + 1, bw - 2, 5);
      ctx.fillStyle = g.ribbon;
      ctx.fillRect(-1.8, -bh / 2, 3.6, bh);
      ctx.fillRect(-bw / 2, -1.5, bw, 3);
      ctx.beginPath(); ctx.ellipse(-3.6, -bh / 2 - 1.5, 3.6, 2.4, -0.5, 0, Math.PI * 2); ctx.ellipse(3.6, -bh / 2 - 1.5, 3.6, 2.4, 0.5, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = "rgba(15,23,42,0.72)";
      ctx.beginPath(); ctx.roundRect(-17, bh / 2 + 3, 34, 11, 5); ctx.fill();
      ctx.fillStyle = "#f8fafc"; ctx.font = "800 7.5px Nunito, sans-serif"; ctx.textAlign = "center";
      ctx.fillText(g.label, 0, bh / 2 + 11);

      ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 1.6; ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(0, 0, 17, -Math.PI / 2, -Math.PI / 2 + (rem / g.maxAge) * Math.PI * 2); ctx.stroke();
      ctx.restore();
    });
  }

  function drawBrotherCharacter(br, bs) {
    if (!br) return;
    if ((br.mode || bs.mode) === "deadly") { drawDevilBrother(br, bs); return; }
    const t = bs.clock;
    const flap = Math.sin(br.phase * 1.1);
    const sway = Math.sin(br.phase * 0.8);
    const sway2 = Math.sin(br.phase * 0.8 - 0.9);
    const pulse = 0.85 + 0.15 * Math.sin(t * 2.6);
    const lift = smooth(br.castAnim || 0) * -8;
    const rgba = (c, a) => `rgba(${c},${a})`;

    const P = {
      glow: "255,244,200", featherCore: "255,255,255", featherTip: "196,226,255", edge: "253,224,140",
      robeTop: "255,254,248", robeBot: "208,228,255", trim: "250,204,70",
      hairA: "255,248,218", hairB: "250,214,128", hairHi: "255,255,255",
      skin: "255,240,226", skinShade: "238,200,184", iris: "120,186,255",
    };

    const bScale = broScale();
    ctx.save();
    ctx.translate(br.x, br.y);
    ctx.scale((br.face || br.dir || 1) * bScale, bScale);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    const aura = ctx.createRadialGradient(0, -16, 3, 0, -16, 26);
    aura.addColorStop(0, rgba(P.glow, 0.09 * pulse));
    aura.addColorStop(0.6, rgba(P.glow, 0.03));
    aura.addColorStop(1, rgba(P.glow, 0));
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(0, -16, 26, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.translate(0, -22); ctx.rotate(t * 0.05);
    for (let k = 0; k < 8; k++) {
      ctx.rotate(Math.PI / 4);
      const rg = ctx.createLinearGradient(0, 0, 26, 0);
      rg.addColorStop(0, "rgba(255,246,205,0.05)"); rg.addColorStop(1, "rgba(255,246,205,0)");
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(26, -2.2); ctx.lineTo(26, 2.2); ctx.closePath(); ctx.fill();
    }
    ctx.restore();

    const featherPath = (len, w) => {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(len * 0.3, -w, len * 0.75, -w * 0.8, len, 0);
      ctx.bezierCurveTo(len * 0.75, w * 0.65, len * 0.3, w * 0.85, 0, 0);
      ctx.closePath();
    };
    const drawWing = (scale, alphaMul, rotOff, flapMul) => {
      ctx.save();
      ctx.translate(-3, -16);
      ctx.rotate(rotOff + flap * 0.1 * flapMul);
      ctx.scale(scale, scale);
      const layers = [
        { n: 10, len: 38, var: 10, w: 6.4, a: 0.62, s0: -1.95, span: 1.85 },
        { n: 10, len: 26, var: 7,  w: 5.4, a: 0.80, s0: -2.0,  span: 1.75 },
        { n: 8,  len: 14, var: 4,  w: 4.0, a: 0.95, s0: -2.05, span: 1.6 },
      ];
      layers.forEach((L, li) => {
        for (let i = 0; i < L.n; i++) {
          const u = i / (L.n - 1);
          const ang = L.s0 - u * L.span + Math.sin(t * 1.1 + i * 0.7 + li) * 0.025 + flap * 0.05 * (1 - u);
          const len = L.len + Math.sin(u * Math.PI * 0.9 + 0.2) * L.var;
          const a = L.a * alphaMul;
          ctx.save();
          ctx.rotate(ang);
          const g = ctx.createLinearGradient(0, 0, len, 0);
          g.addColorStop(0, rgba(P.featherCore, a));
          g.addColorStop(0.7, rgba(P.featherTip, a * 0.7));
          g.addColorStop(1, rgba(P.featherTip, a * 0.25));
          ctx.fillStyle = g;
          featherPath(len, L.w);
          ctx.fill();
          ctx.strokeStyle = rgba(P.edge, 0.32 * a);
          ctx.lineWidth = 0.45;
          ctx.stroke();
          if (li === 0) {
            ctx.strokeStyle = rgba(P.edge, 0.22 * a);
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len * 0.88, 0); ctx.stroke();
          }
          ctx.restore();
        }
      });
      ctx.restore();
    };
    drawWing(0.82, 0.55, -0.18, 0.7);
    drawWing(1.0, 1.0, 0.0, 1.0);

    ctx.save();
    const hg = ctx.createLinearGradient(-12, -12, 3, -30);
    hg.addColorStop(0, rgba(P.hairB, 0.95)); hg.addColorStop(1, rgba(P.hairA, 1));
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(3.8, -28.6);
    ctx.bezierCurveTo(1, -31.8, -5, -31.2, -6.2, -26.2);
    ctx.bezierCurveTo(-7.8, -22.5, -10 + sway * 1.5, -19, -14.5 + sway * 3, -12.5);
    ctx.bezierCurveTo(-9 + sway2 * 2.5, -15.5, -7.5, -18.5, -3.5, -20.5);
    ctx.bezierCurveTo(-1.5, -22, -2, -26, 3.8, -28.6);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(P.hairHi, 0.5); ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-1, -29.6); ctx.bezierCurveTo(-6, -28, -9 + sway * 1.2, -22, -12 + sway * 2.5, -15);
    ctx.moveTo(-3, -28.6); ctx.bezierCurveTo(-8, -25, -10.5 + sway * 1.4, -20, -13 + sway2 * 2.8, -13.5);
    ctx.stroke();
    ctx.restore();

    const hemY = 22;
    ctx.save();
    const sg = ctx.createLinearGradient(0, -18, 0, hemY + 4);
    sg.addColorStop(0, rgba(P.robeTop, 0.0)); sg.addColorStop(0.4, rgba(P.robeTop, 0.28)); sg.addColorStop(1, rgba(P.robeBot, 0));
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(-5, -16); ctx.lineTo(5, -16);
    ctx.bezierCurveTo(8, -4, 12 + sway2 * 2, 8, 16 + sway2 * 3, hemY + 2);
    ctx.quadraticCurveTo(2 + sway2 * 2, hemY + 7, -14 + sway * 3, hemY + 2);
    ctx.bezierCurveTo(-11, 8, -8, -4, -5, -16);
    ctx.closePath(); ctx.fill();
    ctx.restore();

    const rg = ctx.createLinearGradient(0, -18, 0, hemY + 3);
    rg.addColorStop(0, rgba(P.robeTop, 0.98));
    rg.addColorStop(0.55, rgba(P.robeTop, 0.88));
    rg.addColorStop(1, rgba(P.robeBot, 0));
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(-4.6, -18); ctx.lineTo(4.6, -18);
    ctx.bezierCurveTo(5.5, -8, 7 + sway * 0.8, 6, 11 + sway * 2.5, hemY);
    ctx.quadraticCurveTo(5 + sway * 2, hemY + 3 + sway, 0 + sway * 2, hemY + 1);
    ctx.quadraticCurveTo(-6 + sway2 * 2, hemY + 4, -11 + sway2 * 2.5, hemY);
    ctx.bezierCurveTo(-7 + sway * 0.8, 6, -5.5, -8, -4.6, -18);
    ctx.closePath(); ctx.fill();

    ctx.strokeStyle = rgba(P.skinShade, 0.22); ctx.lineWidth = 0.5;
    ctx.beginPath();
    for (let i = -1; i <= 1; i++) { ctx.moveTo(i * 1.6, -2); ctx.quadraticCurveTo(i * 5 + sway * 1.2, 10, i * 8 + sway * 2.4, hemY - 2); }
    ctx.stroke();

    ctx.strokeStyle = rgba(P.trim, 0.9); ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(-4.6, -18); ctx.quadraticCurveTo(0, -15.4, 4.6, -18); ctx.stroke();
    ctx.strokeStyle = rgba(P.trim, 0.45); ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(0, -15.8); ctx.lineTo(0, -4); ctx.stroke();

    ctx.fillStyle = rgba(P.trim, 0.85);
    ctx.beginPath(); ctx.moveTo(-5.2, -5); ctx.quadraticCurveTo(0, -3, 5.2, -5); ctx.lineTo(5.0, -2.6); ctx.quadraticCurveTo(0, -0.6, -5, -2.6); ctx.closePath(); ctx.fill();
    ctx.lineWidth = 1.3;
    [[-10, 2, -14, 8, -18, 17, 0.55], [-8, 4, -9, 11, -12, 20, 0.38]].forEach(([a, b, c, d, e, f, al], i) => {
      const sw = i ? sway : sway2;
      const rb = ctx.createLinearGradient(-4, -3, e, f);
      rb.addColorStop(0, rgba(P.trim, al)); rb.addColorStop(1, rgba(P.trim, 0));
      ctx.strokeStyle = rb;
      ctx.beginPath(); ctx.moveTo(-4, -3); ctx.bezierCurveTo(a + sw * 2, b, c + sw * 4, d, e + sw * 6, f); ctx.stroke();
    });

    ctx.save();
    ctx.translate(0, hemY + 3); ctx.scale(1, 0.3);
    const mg = ctx.createRadialGradient(0, 0, 0, 0, 0, 15);
    mg.addColorStop(0, rgba("255,255,255", 0.14)); mg.addColorStop(1, rgba("255,255,255", 0));
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    const ng = ctx.createLinearGradient(0, -21, 0, -17);
    ng.addColorStop(0, rgba(P.skinShade, 1)); ng.addColorStop(1, rgba(P.skin, 1));
    ctx.fillStyle = ng;
    ctx.beginPath(); ctx.roundRect(-2.4, -21, 3.6, 4.4, 1.4); ctx.fill();

    const fg = ctx.createRadialGradient(1.6, -26, 0.5, 0, -24, 7);
    fg.addColorStop(0, rgba(P.skin, 1)); fg.addColorStop(1, rgba(P.skinShade, 1));
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-4.2, -24);
    ctx.bezierCurveTo(-4.4, -28.8, 4.6, -29.2, 4.7, -24.5);
    ctx.bezierCurveTo(4.6, -21.6, 2.2, -19.2, -0.5, -19.2);
    ctx.bezierCurveTo(-3, -19.4, -4.2, -21.5, -4.2, -24);
    ctx.closePath(); ctx.fill();

    ctx.strokeStyle = rgba(P.skinShade, 0.85); ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.moveTo(4.6, -24.8); ctx.lineTo(5.5, -23.2); ctx.lineTo(4.4, -23); ctx.stroke();

    ctx.fillStyle = "#fffdf8";
    ctx.beginPath(); ctx.moveTo(0.3, -24.2); ctx.quadraticCurveTo(2.2, -25.9, 4.1, -24.3); ctx.quadraticCurveTo(2.2, -23.1, 0.3, -24.2); ctx.fill();
    const ig = ctx.createRadialGradient(2.5, -24.5, 0.1, 2.5, -24.3, 1.5);
    ig.addColorStop(0, "#ffffff"); ig.addColorStop(0.35, rgba(P.iris, 1)); ig.addColorStop(1, "rgba(70,120,200,1)");
    ctx.fillStyle = ig; ctx.beginPath(); ctx.arc(2.5, -24.4, 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1e1b2e"; ctx.beginPath(); ctx.arc(2.6, -24.4, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.95)"; ctx.beginPath(); ctx.arc(3.0, -24.9, 0.32, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#7c5a48"; ctx.lineWidth = 0.65;
    ctx.beginPath(); ctx.moveTo(0.2, -24.1); ctx.quadraticCurveTo(2.2, -26.2, 4.2, -24.4); ctx.lineTo(4.7, -24.9); ctx.stroke();
    ctx.strokeStyle = rgba("214,170,96", 0.75); ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(0.4, -26.6); ctx.quadraticCurveTo(2.6, -27.6, 4.3, -26.7); ctx.stroke();
    ctx.strokeStyle = rgba("226,130,130", 0.9); ctx.lineWidth = 0.55;
    ctx.beginPath(); ctx.moveTo(2.2, -21.4); ctx.quadraticCurveTo(3.1, -20.8, 3.9, -21.5); ctx.stroke();
    const bl = ctx.createRadialGradient(1.6, -22.4, 0, 1.6, -22.4, 2.4);
    bl.addColorStop(0, "rgba(255,170,170,0.28)"); bl.addColorStop(1, "rgba(255,170,170,0)");
    ctx.fillStyle = bl; ctx.beginPath(); ctx.arc(1.6, -22.4, 2.4, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(-4.9, -25);
    ctx.bezierCurveTo(-5.5, -30.8, 3.4, -31.6, 5.0, -27.8);
    ctx.lineTo(3.4, -28.2); ctx.lineTo(3.9, -27.2); ctx.lineTo(1.6, -28.4); ctx.lineTo(1.3, -27.4);
    ctx.lineTo(-1.2, -28.6); ctx.lineTo(-3, -27.5);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(P.hairHi, 0.45); ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.moveTo(-3, -29.6); ctx.quadraticCurveTo(0.5, -31, 3.6, -29); ctx.stroke();

    const sl = ctx.createLinearGradient(3, -16, 12, -8);
    sl.addColorStop(0, rgba(P.robeTop, 0.98)); sl.addColorStop(1, rgba(P.robeTop, 0.55));
    ctx.fillStyle = sl;
    ctx.beginPath();
    ctx.moveTo(3, -17.5);
    ctx.quadraticCurveTo(8.5, -16, 12.8, -8.5 + lift);
    ctx.lineTo(7.4, -6.6 + lift);
    ctx.quadraticCurveTo(5, -11, 2, -12);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(P.trim, 0.8); ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.moveTo(12.8, -8.5 + lift); ctx.lineTo(7.4, -6.6 + lift); ctx.stroke();
    ctx.fillStyle = rgba(P.skin, 1);
    ctx.beginPath(); ctx.ellipse(9, -10 + lift, 1.7, 1.4, -0.5, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.translate(9, -10 + lift);
    ctx.rotate(-0.8);
    drawWandRod(19, 0, t, false);
    ctx.restore();

    const tipx = 9 + Math.cos(-0.8) * 19;
    const tipy = -10 + lift + Math.sin(-0.8) * 19;
    ctx.save();
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = "#fef3c7";
    for (let i = 0; i < 3; i++) {
      const an = t * 1.3 + i * ((Math.PI * 2) / 3);
      drawStar4(tipx + Math.cos(an) * 7, tipy + Math.sin(an) * 5.2, 0.85, an);
    }
    ctx.restore();

    ctx.save();
    ctx.translate(0, -36); ctx.rotate(-0.12);
    ctx.strokeStyle = rgba("253,224,130", 0.08 * pulse); ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.ellipse(0, 0, 8.2, 2.2, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = rgba("255,248,218", 0.34); ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.ellipse(0, 0, 8.2, 2.2, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = rgba("253,224,130", 0.2); ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.ellipse(0, 0, 6.6, 1.7, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = "#fde68a";
    for (let i = 0; i < 3; i++) {
      const mx = Math.cos(t * 0.6 + i * 2.09) * (15 + (i % 2) * 3);
      const my = -12 + Math.sin(t * 0.8 + i * 1.7) * 14;
      ctx.globalAlpha = 0.1 + 0.08 * Math.sin(t * 2 + i);
      drawStar4(mx, my, 0.55 + (i % 2) * 0.15, t * 0.5 + i);
    }
    ctx.restore();

    ctx.restore();
  }

  function drawDevilBrother(br, bs) {
    const t = bs.clock;
    const sr = bs.snakeRun;
    const holdingWand = !(sr.phase !== "idle" && sr.phase !== "done");
    const flap = Math.sin(br.phase * 1.0);
    const sway = Math.sin(br.phase * 0.8);
    const sway2 = Math.sin(br.phase * 0.8 - 0.9);
    const pulse = 0.8 + 0.2 * Math.sin(t * 4.2);
    const flick = 0.7 + 0.3 * Math.sin(t * 9.0 + Math.sin(t * 3.1) * 2);
    const lift = smooth(br.castAnim || 0) * -8;
    const rgba = (c, a) => `rgba(${c},${a})`;
    const hemY = 18;

    const bScale = broScale();
    ctx.save();
    ctx.translate(br.x, br.y);
    ctx.scale((br.face || br.dir || 1) * bScale, bScale);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    const aura = ctx.createRadialGradient(0, -14, 4, 0, -14, 34);
    aura.addColorStop(0, rgba("239,68,68", 0.16 * pulse));
    aura.addColorStop(0.5, rgba("127,29,29", 0.08));
    aura.addColorStop(1, rgba("60,0,10", 0));
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(0, -14, 34, 0, Math.PI * 2); ctx.fill();

    ctx.lineWidth = 2.2;
    for (let i = 0; i < 3; i++) {
      const o = i * 1.7;
      ctx.strokeStyle = rgba("8,2,6", 0.34 - i * 0.07);
      ctx.beginPath();
      ctx.moveTo(-4 - i * 2, -16);
      ctx.bezierCurveTo(-10 + sway * 3 - o, -26, -4 - sway2 * 4 - o, -34, -11 + sway * 5 - o, -46 - i * 3);
      ctx.stroke();
    }

    const drawDemonWing = (s, a, rot) => {
      ctx.save();
      ctx.translate(-3, -16);
      ctx.rotate(rot + flap * 0.12);
      ctx.scale(s, s);
      const E = [-13, -30 - flap * 2];
      const W = [-31, -39 - flap * 4];
      const T = [[-56, -33 - flap * 5], [-52, -11 - flap * 2], [-39, 6], [-22, 13]];
      const scallop = (p, q) => {
        const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
        ctx.quadraticCurveTo(mx + (W[0] - mx) * 0.3, my + (W[1] - my) * 0.3, q[0], q[1]);
      };
      const mg = ctx.createLinearGradient(0, 0, -52, -10);
      mg.addColorStop(0, rgba("42,8,18", 0.96 * a));
      mg.addColorStop(0.55, rgba("108,14,30", 0.88 * a));
      mg.addColorStop(1, rgba("18,3,9", 0.82 * a));
      ctx.fillStyle = mg;
      ctx.strokeStyle = rgba("239,68,68", 0.55 * a); ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(E[0], E[1]); ctx.lineTo(W[0], W[1]); ctx.lineTo(T[0][0], T[0][1]);
      scallop(T[0], T[1]); scallop(T[1], T[2]); scallop(T[2], T[3]);
      ctx.quadraticCurveTo(-12, 8, 0, 3);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = rgba("255,90,70", (0.22 + 0.12 * pulse) * a); ctx.lineWidth = 0.6;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const mx = (T[i][0] + T[i + 1][0]) / 2, my = (T[i][1] + T[i + 1][1]) / 2;
        ctx.moveTo(W[0], W[1]); ctx.quadraticCurveTo(mx + 6, my - 6, mx, my);
      }
      ctx.stroke();
      ctx.restore();

      ctx.strokeStyle = rgba("34,12,18", a); ctx.lineWidth = 2.1;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(E[0], E[1]); ctx.lineTo(W[0], W[1]); ctx.stroke();
      ctx.lineWidth = 1.2;
      ctx.beginPath(); T.forEach((p) => { ctx.moveTo(W[0], W[1]); ctx.lineTo(p[0], p[1]); }); ctx.stroke();
      ctx.fillStyle = rgba("230,200,200", 0.9 * a);
      ctx.beginPath(); ctx.moveTo(T[0][0], T[0][1]); ctx.lineTo(T[0][0] - 4, T[0][1] - 3); ctx.lineTo(T[0][0] + 1, T[0][1] + 2.5); ctx.closePath(); ctx.fill();
      ctx.restore();
    };
    drawDemonWing(0.8, 0.6, -0.2);
    drawDemonWing(1.0, 1.0, 0.0);

    const tx = -22 + sway * 3, ty = 12 + sway2 * 3;
    ctx.strokeStyle = rgba("26,8,14", 1); ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-4, 6); ctx.bezierCurveTo(-14, 14, -20 + sway * 2, 0, tx, ty); ctx.stroke();
    ctx.fillStyle = rgba("180,24,40", 1);
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx - 1.5, ty - 5); ctx.lineTo(tx - 7, ty + 1); ctx.lineTo(tx - 1, ty + 4); ctx.closePath(); ctx.fill();

    const cg = ctx.createLinearGradient(0, -17, -14, 24);
    cg.addColorStop(0, rgba("14,6,12", 0.98)); cg.addColorStop(0.7, rgba("92,12,26", 0.85)); cg.addColorStop(1, rgba("120,20,30", 0));
    ctx.fillStyle = cg;
    ctx.strokeStyle = rgba("239,68,68", 0.5); ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(-4, -17);
    ctx.bezierCurveTo(-14, -10, -22 + sway2 * 3, 4, -27 + sway2 * 5, 17);
    ctx.lineTo(-22 + sway2 * 4, 15); ctx.lineTo(-20 + sway2 * 4, 24); ctx.lineTo(-15 + sway * 3, 16);
    ctx.lineTo(-12 + sway * 2, 25); ctx.lineTo(-8, 15); ctx.lineTo(-4, 18);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    const drawHorn = (ox, oy, s, a) => {
      ctx.save(); ctx.translate(ox, oy); ctx.scale(s, s);
      const hg = ctx.createLinearGradient(0, 0, -15, -12);
      hg.addColorStop(0, rgba("24,10,16", a)); hg.addColorStop(0.65, rgba("72,18,28", a)); hg.addColorStop(1, rgba("239,68,68", a));
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.moveTo(2, 0);
      ctx.bezierCurveTo(1, -9, -6, -15, -16, -12);
      ctx.bezierCurveTo(-8, -10, -3, -6, -3, 0);
      ctx.closePath(); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = rgba("255,90,60", 0.5 * a * flick); ctx.lineWidth = 0.5;
      ctx.beginPath(); ctx.moveTo(-0.4, -1); ctx.bezierCurveTo(-0.4, -8, -6, -12, -13, -11); ctx.stroke();
      ctx.restore();
      ctx.restore();
    };
    drawHorn(2.6, -29.2, 0.85, 0.65);

    const hairG = ctx.createLinearGradient(-15, -16, 3, -34);
    hairG.addColorStop(0, rgba("10,6,12", 1)); hairG.addColorStop(0.7, rgba("30,10,18", 1)); hairG.addColorStop(1, rgba("150,24,36", 1));
    ctx.fillStyle = hairG;
    ctx.beginPath();
    ctx.moveTo(3.8, -28.8);
    ctx.lineTo(0, -33.5 + Math.sin(t * 3) * 0.4);
    ctx.lineTo(-1.5, -29.5);
    ctx.lineTo(-5, -35.5 + sway * 0.5);
    ctx.lineTo(-5.6, -28.5);
    ctx.lineTo(-11.5 + sway * 1.5, -31.5);
    ctx.lineTo(-8, -25);
    ctx.lineTo(-15.5 + sway * 2.5, -24);
    ctx.lineTo(-8.5, -21);
    ctx.lineTo(-13.5 + sway * 2.5, -15.5);
    ctx.lineTo(-5, -19.5);
    ctx.lineTo(-3.5, -21);
    ctx.bezierCurveTo(-2, -24, -2, -27, 3.8, -28.8);
    ctx.closePath(); ctx.fill();

    ctx.save();
    const fg = ctx.createLinearGradient(0, hemY + 7, 0, hemY - 10);
    fg.addColorStop(0, "rgba(255,180,70,0.42)"); fg.addColorStop(0.45, "rgba(239,68,68,0.26)"); fg.addColorStop(1, "rgba(127,29,29,0)");
    ctx.fillStyle = fg;
    for (let i = 0; i < 8; i++) {
      const x = -13 + i * 3.7 + Math.sin(t * 2 + i) * 0.8;
      const h = 9 + (i % 3) * 3 + Math.sin(t * 6 + i * 1.7) * 2.5;
      const w = 2.6 + (i % 2) * 0.8;
      ctx.beginPath();
      ctx.moveTo(x - w, hemY + 7);
      ctx.quadraticCurveTo(x - w * 0.3 + Math.sin(t * 5 + i) * 1.5, hemY + 7 - h * 0.55, x + Math.sin(t * 4 + i * 2) * 2.4, hemY + 7 - h);
      ctx.quadraticCurveTo(x + w * 0.5, hemY + 7 - h * 0.4, x + w, hemY + 7);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();

    const sg = ctx.createLinearGradient(0, -2, 0, hemY + 7);
    sg.addColorStop(0, rgba("18,10,22", 1)); sg.addColorStop(1, rgba("90,12,26", 0.7));
    ctx.fillStyle = sg;
    ctx.strokeStyle = rgba("239,68,68", 0.45); ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(-6.5, -4); ctx.lineTo(6.5, -4);
    ctx.bezierCurveTo(7.5, 4, 9 + sway * 1.5, 10, 12 + sway * 2, hemY);
    for (let i = 0; i <= 8; i++) {
      const x = 12 - i * 3.1 + sway * (2 - i * 0.2);
      const y = hemY + (i % 2 === 0 ? 6 : 0) + Math.sin(t * 2.2 + i) * 1;
      ctx.lineTo(x, y);
    }
    ctx.bezierCurveTo(-9, 10, -7.5, 4, -6.5, -4);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    const tg = ctx.createLinearGradient(-7, -17, 7, 0);
    tg.addColorStop(0, rgba("34,28,42", 1)); tg.addColorStop(1, rgba("12,8,16", 1));
    ctx.fillStyle = tg;
    ctx.strokeStyle = rgba("239,68,68", 0.9); ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-6.8, -17); ctx.lineTo(6.8, -17); ctx.lineTo(7.8, -3); ctx.lineTo(0, 1); ctx.lineTo(-7.8, -3);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = rgba("120,20,32", 0.8); ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) { ctx.moveTo(-5.4 + i * 0.4, -5.5 - i * 2.4); ctx.lineTo(5.4 - i * 0.4, -5.5 - i * 2.4); }
    ctx.stroke();
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = rgba("255,90,60", 0.55 + 0.35 * pulse); ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(0, -10.5, 2.6, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -14); ctx.lineTo(-1.2, -10.5); ctx.lineTo(1.1, -9.4); ctx.lineTo(0, -6.5);
    ctx.moveTo(-2.4, -10.5); ctx.lineTo(-5, -8); ctx.moveTo(2.4, -10.5); ctx.lineTo(5, -12.5);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = rgba("70,40,52", 1);
    ctx.beginPath(); ctx.roundRect(-2.6, -21, 3.8, 4.6, 1.2); ctx.fill();

    const skinG = ctx.createRadialGradient(1.8, -26, 0.5, 0, -24, 8);
    skinG.addColorStop(0, rgba("214,190,196", 1)); skinG.addColorStop(1, rgba("118,66,80", 1));
    ctx.fillStyle = skinG;
    ctx.beginPath();
    ctx.moveTo(-3.8, -25.8); ctx.lineTo(-10, -28.5); ctx.lineTo(-4, -22.2); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-4.4, -24);
    ctx.bezierCurveTo(-4.6, -29, 4.8, -29.4, 5, -24.8);
    ctx.lineTo(4.3, -22.2);
    ctx.lineTo(2.6, -18.8);
    ctx.lineTo(-0.5, -18.4);
    ctx.bezierCurveTo(-3.4, -19.6, -4.4, -21.8, -4.4, -24);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba("60,10,25", 0.35);
    ctx.beginPath(); ctx.ellipse(1.2, -22.2, 2.1, 1.0, 0.5, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = rgba("86,40,52", 0.9); ctx.lineWidth = 0.55;
    ctx.beginPath(); ctx.moveTo(4.9, -24.2); ctx.lineTo(6.1, -22.6); ctx.lineTo(4.5, -22.4); ctx.stroke();

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = rgba("255,80,60", 0.35 + 0.3 * pulse); ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(-3.2, -27.4); ctx.lineTo(-1.6, -25); ctx.lineTo(-2.6, -22.8);
    ctx.moveTo(3.2, -22.6); ctx.lineTo(4, -21.4);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    const eg = ctx.createRadialGradient(2.6, -24.2, 0, 2.6, -24.2, 4.2);
    eg.addColorStop(0, rgba("255,170,60", 0.28 * flick)); eg.addColorStop(1, rgba("239,68,68", 0));
    ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(2.6, -24.2, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    const eyeG = ctx.createRadialGradient(2.6, -24.3, 0.1, 2.6, -24.3, 2.4);
    eyeG.addColorStop(0, "#fff7b0"); eyeG.addColorStop(0.5, "#fb923c"); eyeG.addColorStop(1, "#b91c1c");
    ctx.fillStyle = eyeG;
    ctx.beginPath();
    ctx.moveTo(0.1, -25.1); ctx.lineTo(4.8, -23.9); ctx.quadraticCurveTo(2.6, -22.4, 0.1, -25.1);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#12030a";
    ctx.beginPath(); ctx.ellipse(2.8, -24.1, 0.35, 0.95, 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#0c0208"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-0.6, -26.7); ctx.lineTo(5.1, -24.6); ctx.stroke();
    ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(1.5, -27.4); ctx.lineTo(3.6, -26.4); ctx.stroke();

    ctx.fillStyle = "#12030a";
    ctx.beginPath();
    ctx.moveTo(0.3, -21.7); ctx.quadraticCurveTo(2.6, -18.6, 4.8, -22);
    ctx.quadraticCurveTo(2.6, -21, 0.3, -21.7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#f6ecec";
    for (let i = 0; i < 4; i++) {
      const x = 1.0 + i * 1.0, y = -21.45 - i * 0.12;
      ctx.beginPath(); ctx.moveTo(x - 0.36, y); ctx.lineTo(x + 0.36, y - 0.05); ctx.lineTo(x + 0.02, y + (i === 1 || i === 3 ? 1.35 : 0.85)); ctx.closePath(); ctx.fill();
    }

    ctx.fillStyle = hairG;
    ctx.beginPath();
    ctx.moveTo(-4.7, -25);
    ctx.bezierCurveTo(-5, -30.8, 3.6, -31.6, 5, -27.6);
    ctx.lineTo(3.2, -28.4); ctx.lineTo(3.8, -27.1); ctx.lineTo(1, -28.8); ctx.lineTo(1.4, -27.3);
    ctx.lineTo(-1.5, -28.9); ctx.lineTo(-2.2, -27.4);
    ctx.closePath(); ctx.fill();

    drawHorn(-1, -29.4, 1.0, 1.0);

    ctx.strokeStyle = rgba("22,10,18", 1); ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(4, -14.5); ctx.lineTo(9, -10 + lift); ctx.stroke();
    ctx.strokeStyle = rgba("239,68,68", 0.7); ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(4.6, -16); ctx.lineTo(9.6, -11.6 + lift); ctx.stroke();
    ctx.fillStyle = rgba("38,18,26", 1);
    ctx.beginPath(); ctx.ellipse(9, -10 + lift, 2.1, 1.7, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = rgba("232,208,208", 0.95);
    for (let i = -1; i <= 1; i++) {
      const bx = 10.4 + i * 0.5, by = -9.6 + lift + i * 1.5;
      ctx.beginPath(); ctx.moveTo(bx, by - 0.5); ctx.lineTo(bx + 3.1, by + 1.4); ctx.lineTo(bx, by + 0.7); ctx.closePath(); ctx.fill();
    }

    const pg = ctx.createLinearGradient(0, -24, 9, -11);
    pg.addColorStop(0, rgba("48,40,58", 1)); pg.addColorStop(1, rgba("16,10,20", 1));
    ctx.fillStyle = pg; ctx.strokeStyle = rgba("239,68,68", 0.95); ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-1.5, -13); ctx.lineTo(0.5, -21.5); ctx.lineTo(3, -17); ctx.lineTo(5.5, -25); ctx.lineTo(7.6, -16.5);
    ctx.lineTo(10, -18.5); ctx.lineTo(9.2, -11.8); ctx.lineTo(2, -10.8);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    if (holdingWand) {
      ctx.save();
      ctx.translate(9, -10 + lift);
      ctx.rotate(-0.8);
      drawWandRod(24, 0, t, true);
      ctx.restore();

      const tipx = 9 + Math.cos(-0.8) * 24, tipy = -10 + lift + Math.sin(-0.8) * 24;
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const h = 5 + Math.sin(t * 7 + i * 2) * 1.6, off = (i - 1) * 2.0;
        const fg2 = ctx.createLinearGradient(0, tipy, 0, tipy - h);
        fg2.addColorStop(0, "rgba(255,150,60,0.42)"); fg2.addColorStop(1, "rgba(239,68,68,0)");
        ctx.fillStyle = fg2;
        ctx.beginPath();
        ctx.moveTo(tipx + off - 1.5, tipy + 1);
        ctx.quadraticCurveTo(tipx + off + Math.sin(t * 5 + i) * 1.2, tipy - h * 0.5, tipx + off + Math.sin(t * 4 + i) * 1.4, tipy - h);
        ctx.quadraticCurveTo(tipx + off + 1.0, tipy - h * 0.4, tipx + off + 1.5, tipy + 1);
        ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = "#fecaca";
      for (let i = 0; i < 2; i++) {
        const an = t * 1.6 + i * Math.PI;
        drawStar4(tipx + Math.cos(an) * 7, tipy + Math.sin(an) * 5.2, 0.85, an);
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(0, -37); ctx.rotate(-0.1);
    ctx.strokeStyle = rgba("239,68,68", 0.14); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 9.2, 2.5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = rgba("220,70,60", 0.55);
    for (let i = 0; i < 9; i++) {
      const an = t * 0.5 + (i / 9) * Math.PI * 2;
      const sx = Math.cos(an) * 9.2, sy = Math.sin(an) * 2.5;
      const r = 1.4 + (i % 3) * 0.5 + Math.sin(t * 3 + i) * 0.25;
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(an + Math.PI / 2);
      ctx.beginPath(); ctx.moveTo(0, -r * 1.8); ctx.lineTo(r * 0.65, r * 0.55); ctx.lineTo(-r * 0.65, r * 0.55); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    ctx.save();
    for (let i = 0; i < 5; i++) {
      const prog = ((t * 14 + i * 29) % 72) / 72;
      const ex = Math.sin(t * 0.9 + i * 1.3) * (12 + (i % 3) * 4);
      const ey = 24 - prog * 62;
      ctx.globalAlpha = Math.sin(prog * Math.PI) * 0.4 * flick;
      ctx.fillStyle = i % 3 === 0 ? "#fde68a" : (i % 3 === 1 ? "#fb923c" : "#ef4444");
      ctx.beginPath(); ctx.arc(ex, ey, 0.6 + (i % 2) * 0.25, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    ctx.restore();
  }

  function drawFadingPups(bs) {
    if (!bs || !Array.isArray(bs.fadingPups) || bs.fadingPups.length === 0) return;
    bs.fadingPups.forEach((fp) => {
      const k = clamp(fp.t / fp.dur, 0, 1);
      const alpha = Math.pow(1 - k, 1.3);
      const fpScale = (1 - k * 0.25) * getMobileBrotherScale();
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(fp.x, fp.y);
      ctx.scale(fpScale, fpScale);

      const rg = ctx.createRadialGradient(0, 0, 1, 0, 0, 16 + k * 8);
      rg.addColorStop(0, "rgba(239, 68, 68, 0.75)");
      rg.addColorStop(1, "rgba(127, 29, 29, 0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, 0, 16 + k * 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#fca5a5";
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(5, -3, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawFairyBrotherSky() {
    if (!state || state.view !== "burrow") return;
    if (state.witchCycle && state.witchCycle.active) return;
    const bs = state.brotherSky;
    if (!bs) return;
    drawSkyOverlay(bs);
    if (bs.fx && bs.fx.length) drawFx(bs);
    drawFadingPups(bs);
    drawGifts(bs);
    drawScan(bs);
    drawSnakeAndWand(bs);
    drawOwlPurificationBeam(bs);
    if (bs.brother) drawBrotherCharacter(bs.brother, bs);
  }

  window.addEventListener(
    "pointerdown",
    (e) => {
      if (!state || !state.running || state.paused || state.view !== "burrow") return;
      if (typeof canvas === "undefined" || e.target !== canvas) return;
      if (state.witchCycle && state.witchCycle.active) return;
      const bs = state.brotherSky;
      if (!bs || !Array.isArray(bs.gifts) || bs.gifts.length === 0) return;

      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      for (const g of bs.gifts) {
        if (g.collected) continue;
        if (Math.abs(mx - g.x) <= 20 && Math.abs(my - g.y) <= 22) {
          g.collected = true;
          e.preventDefault(); e.stopImmediatePropagation();
          const gMult = typeof getSkyScaled === "function" ? getSkyScaled("grace", "giftMult", 1) : 1;
          const amt = Math.max(1, Math.round(g.amount * gMult));
          if (g.kind === "diamonds") state.diamonds = (state.diamonds || 0) + amt;
          else if (g.kind === "gold") state.gold = (state.gold || 0) + amt;
          else if (g.kind === "dirt") state.dirt = (state.dirt || 0) + amt;
          else if (g.kind === "food") state.food = (state.food || 0) + amt;

          for (let i = 0; i < 14; i++) pushFx(bs, { type: "burst", x: g.x, y: g.y, vx: rand(-40, 40), vy: rand(-50, 10), life: rand(0.9, 1.6), size: rand(1.5, 3), col: pick([g.glow, "#ffffff", g.fill]) });
          pushFx(bs, { type: "ring", x: g.x, y: g.y, vx: 0, vy: 0, life: 1, size: 26, col: g.glow });
          if (typeof sfx !== "undefined" && sfx.playMilestone) sfx.playMilestone();
          if (typeof spawnParticles === "function") spawnParticles(g.x, g.y, [g.fill, g.glow, "#ffffff"], 16, 0.8);
          if (typeof addPopup === "function") addPopup(`Collected ${g.label}!`, g.x, g.y - 14, g.glow);
          if (typeof updateHUD === "function") updateHUD();
          break;
        }
      }
    },
    true
  );

  window.updateFairyBrotherSky = updateFairyBrotherSky;
  window.drawFairyBrotherSky = drawFairyBrotherSky;
  window.startBrotherSky = startBrotherSky;
})();