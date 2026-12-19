// ============================================================================
// WINTERTIDE / CHRISTMAS SNOW SKY (Every 500s for 60s — Temporary Good & Bad)
// Good : Sleigh gift drops, -35% predator spawn, -20% predator speed, paused hunger,
//        +30% Nursery birth speed, 50% Aurora Starlight Condenser speed
// Bad  : 0x grass growth, -25% open-snow forager speed, Frostbite chill outside (~6.5s),
//        Snow-clogged vents blocking Bernoulli airflow until clicked/shovelled (+4🧱 +2🪙)
// ============================================================================
(function installWinterSky() {
  const WINTER_INTERVAL = 500;
  const WINTER_DURATION = 60;
  const GIFT_INTERVAL = 12.0;
  const GIFT_LIFETIME = 14.0;
  const DRIFT_INTERVAL = 16.0;
  const MAX_GIFTS = 2;
  const MAX_DRIFTS = 2;

  const GIFT_STYLES = [
    { fill: "#dc2626", stroke: "#fca5a5", ribbon: "#fde047", glow: "#f87171" },
    { fill: "#059669", stroke: "#6ee7b7", ribbon: "#fde047", glow: "#34d399" },
    { fill: "#0284c7", stroke: "#bae6fd", ribbon: "#f8fafc", glow: "#67e8f9" },
  ];

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);

  function ensureWinterState() {
    if (!state) return null;
    if (!state.winterSky) {
      state.winterSky = {
        active: false,
        nextTriggerAt: WINTER_INTERVAL,
        timeLeft: 0,
        skyAlpha: 0,
        clock: 0,
        giftTimer: 4.0,
        driftTimer: 7.5,
        sleighX: -120,
        sleighY: 36,
        gifts: [],
        snowdrifts: [],
        flakes: [],
      };
    }
    const ws = state.winterSky;
    if (!Array.isArray(ws.gifts)) ws.gifts = [];
    if (!Array.isArray(ws.snowdrifts)) ws.snowdrifts = [];
    if (!Array.isArray(ws.flakes)) ws.flakes = [];
    return ws;
  }

  function isWinterSkyActive() {
    return !!(state && state.winterSky && state.winterSky.active);
  }

  function canStartWinterNow() {
    if (!state || !state.running) return false;
    if (state.isStorm) return false;
    if (typeof isNightLockedPhase === "function" && isNightLockedPhase()) return false;
    if (typeof witchEraBusy === "function" && witchEraBusy()) return false;
    if (state.sanctuary && state.sanctuary.left > 0) return false;
    if (state.brotherSky && state.brotherSky.active) return false;
    if (typeof isHalloweenSkyActive === "function" && isHalloweenSkyActive()) return false;
    if (typeof isStarfallSkyActive === "function" && isStarfallSkyActive()) return false;
    return true;
  }

  // ---------- Temporary Modifiers (Revert to neutral 1.0 / false when ended) ----------
  function getWinterGrassMult() {
    return isWinterSkyActive() ? 0 : 1;
  }

  function getWinterForagerSpeedMult() {
    return isWinterSkyActive() ? 0.75 : 1.0;
  }

  function getWinterPredatorSpeedMult() {
    return isWinterSkyActive() ? 0.8 : 1.0;
  }

  function getWinterPredatorSpawnMult() {
    return isWinterSkyActive() ? 0.65 : 1.0;
  }

  function getWinterBirthMult() {
    return isWinterSkyActive() ? (typeof getSkyScaled === "function" ? getSkyScaled("winter", "birthMult", 1.3) : 1.3) : 1.0;
  }

  function getWinterCondenserRateMult() {
    return isWinterSkyActive() ? (typeof getSkyScaled === "function" ? getSkyScaled("winter", "condenserMult", 0.5) : 0.5) : 0;
  }

  function isEntranceSnowClogged(col) {
    if (!isWinterSkyActive()) return false;
    const ws = state.winterSky;
    return !!(ws && Array.isArray(ws.snowdrifts) && ws.snowdrifts.some((d) => !d.cleared && d.col === col));
  }

  function isProtectedFromWinterChill(dogPx) {
    if (!state) return false;
    if (typeof sanctuaryProtecting === "function" && sanctuaryProtecting() && typeof sanctuaryZoneHit === "function" && sanctuaryZoneHit(dogPx)) {
      return true;
    }
    const nearTree = (state.trees || []).some(
      (t) => t && !t.witchLocked && Math.abs(layout.gridLeft + t.x * layout.tileW - dogPx) <= layout.tileW * 2.6
    );
    if (nearTree) return true;
    const nearDial = (state.sundials || []).some(
      (s) => s && !s.witchLocked && Math.abs(layout.gridLeft + s.x * layout.tileW - dogPx) <= layout.tileW * 2.2
    );
    return nearDial;
  }

  // ---------- Spawn & Cleanup ----------
  function seedSnowflakes(ws) {
    const W = (typeof layout !== "undefined" && layout.width) || 900;
    const sh = (typeof layout !== "undefined" && layout.surfaceHeight) || 220;
    ws.flakes = Array.from({ length: 48 }, () => ({
      x: rand(0, W),
      y: rand(0, sh),
      r: rand(1.1, 2.8),
      vy: rand(16, 38),
      vx: rand(-10, 8),
      phase: rand(0, Math.PI * 2),
      alpha: rand(0.45, 0.95),
    }));
  }

  function startWinterSky() {
    const ws = ensureWinterState();
    if (!ws || !state) return false;
    ws.active = true;
    ws.timeLeft = WINTER_DURATION;
    ws.nextTriggerAt = (state.time || 0) + WINTER_INTERVAL;
    ws.giftTimer = 4.0;
    ws.driftTimer = 7.5;
    ws.sleighX = -95;
    ws.sleighY = Math.max(26, ((layout && layout.surfaceHeight) || 220) * 0.24);
    ws.gifts = [];
    ws.snowdrifts = [];
    seedSnowflakes(ws);

    // Prevent other special skies from colliding and leave a breather afterward
    const now = state.time || 0;
    if (state.sanctuary && state.sanctuary.left <= 0 && state.sanctuary.nextAt < now + WINTER_DURATION + 15) {
      state.sanctuary.nextAt = now + WINTER_DURATION + 15;
    }
    if (state.brotherSky && !state.brotherSky.active && state.brotherSky.nextTriggerAt < now + WINTER_DURATION + 18) {
      state.brotherSky.nextTriggerAt = now + WINTER_DURATION + 18;
    }
    if (state.halloweenSky && !state.halloweenSky.active && state.halloweenSky.nextTriggerAt < now + WINTER_DURATION + 18) {
      state.halloweenSky.nextTriggerAt = now + WINTER_DURATION + 18;
    }
    if (state.starfallSky && !state.starfallSky.active && state.starfallSky.nextTriggerAt < now + WINTER_DURATION + 18) {
      state.starfallSky.nextTriggerAt = now + WINTER_DURATION + 18;
    }

    if (typeof sfx !== "undefined" && (sfx.playWinterStart || sfx.playSanctuaryStart)) {
      (sfx.playWinterStart || sfx.playSanctuaryStart)();
    }
    if (typeof addPopup === "function") {
      addPopup("❄️ WINTERTIDE SOLSTICE SKY!", layout.width * 0.5, 42, "#bae6fd");
    }
    if (typeof toast === "function") {
      toast(
        "❄️ Wintertide Sky (60s)! Unwrap sleigh gifts, enjoy slower predators, +30% Nursery births & Aurora Condensing—watch for Frostbite outside and click snow-clogged holes to shovel (+4🧱 +2🪙)!",
        8000
      );
    }
    if (typeof updateHUD === "function") updateHUD();
    return true;
  }

  function endWinterSky(silent = false) {
    const ws = ensureWinterState();
    if (!ws || !ws.active) return;
    ws.active = false;
    ws.timeLeft = 0;
    ws.gifts = [];
    ws.snowdrifts = [];
    (state.dogs || []).forEach((d) => {
      if (d) d.chill = 0;
    });
    if (typeof recalculateAirflow === "function") recalculateAirflow();
    if (!silent) {
      if (typeof recordSkyCycleComplete === "function") recordSkyCycleComplete("winter");
      if (typeof toast === "function") {
        toast("☀️ The Wintertide snow melts away! Grass resumes growing and all snowdrifts clear.", 5500);
      }
      if (typeof addPopup === "function") {
        addPopup("☀️ Snow melted · Normal sky", layout.width * 0.5, 44, "#fde68a");
      }
    }
    if (typeof updateHUD === "function") updateHUD();
  }

  function spawnWinterGift() {
    const ws = ensureWinterState();
    if (!ws || ws.gifts.length >= MAX_GIFTS) return null;

    const left = layout.gridLeft + layout.tileW * 1.1;
    const right = layout.gridLeft + (COLS - 1.1) * layout.tileW;
    let bx =
      ws.sleighX >= left && ws.sleighX <= right
        ? ws.sleighX
        : rand(left, right);
    for (let tries = 0; tries < 5; tries++) {
      if (ws.gifts.some((g) => !g.collected && Math.abs(g.baseX - bx) < 38)) {
        bx = clamp(bx + (bx < (left + right) * 0.5 ? 48 : -48), left, right);
      } else {
        break;
      }
    }

    const style = GIFT_STYLES[Math.floor(Math.random() * GIFT_STYLES.length)];
    const startY = ws.sleighX >= left && ws.sleighX <= right ? ws.sleighY + 12 : 24;
    const groundY = layout.surfaceHeight - 11;
    const gift = {
      id: Date.now() + Math.random(),
      ...style,
      x: bx,
      baseX: bx,
      y: startY,
      groundY,
      vy: 14,
      landed: false,
      age: 0,
      maxAge: GIFT_LIFETIME,
      collected: false,
      swayPh: rand(0, Math.PI * 2),
    };
    ws.gifts.push(gift);
    if (typeof spawnParticles === "function") {
      spawnParticles(bx, startY, [style.glow, "#fde047", "#ffffff"], 10, 0.7);
    }
    if (typeof addPopup === "function") {
      addPopup("🎁 Festive Gift Dropping!", bx, Math.max(24, startY + 14), "#fde047");
    }
    return gift;
  }

  function spawnSnowdriftOnVent() {
    const ws = ensureWinterState();
    if (!ws || ws.snowdrifts.length >= MAX_DRIFTS) return null;
    const openEnts = (state.entrances || []).filter(
      (e) => e && !e.plugged && !ws.snowdrifts.some((d) => !d.cleared && d.col === e.col)
    );
    if (!openEnts.length) return null;

    const pick = openEnts[Math.floor(Math.random() * openEnts.length)];
    const sx = layout.gridLeft + (pick.col + 0.5) * layout.tileW;
    const sy = layout.surfaceHeight - (pick.level || 0) * 11 - 4;
    const drift = {
      id: Date.now() + Math.random(),
      col: pick.col,
      x: sx,
      y: sy,
      age: 0,
      cleared: false,
    };
    ws.snowdrifts.push(drift);
    if (typeof recalculateAirflow === "function") recalculateAirflow();
    if (typeof spawnParticles === "function") {
      spawnParticles(sx, sy, ["#ffffff", "#e0f2fe", "#7dd3fc"], 14, 0.75);
    }
    if (typeof addPopup === "function") {
      addPopup("❄️ Snow-Clogged Hole! Click to shovel", sx, sy - 20, "#bae6fd");
    }
    return drift;
  }

  function unwrapWinterGift(gift) {
    if (!gift || gift.collected) return;
    gift.collected = true;

    const hasSick = (state.dogs || []).some((d) => d && d.sick > 0);
    const roll = Math.random();

    if ((hasSick && roll < 0.35) || roll < 0.16) {
      // Warm Cocoa Treat: cures all sick pups & boosts O2
      (state.dogs || []).forEach((d) => {
        if (!d) return;
        d.sick = 0;
        d.sickLife = undefined;
        d.healPaid = false;
        d.chill = 0;
        if (typeof d.life === "number") d.life = Math.min(100, d.life + 25);
      });
      state.oxygen = Math.min(100, (state.oxygen || 100) + 25);
      addPopup("☕ WARM COCOA! All pups cured & +25% O₂!", gift.x, gift.y - 18, "#fde68a");
    } else if (roll < 0.44) {
      const foodGain = typeof scaledFood === "function" ? scaledFood(28) : 28;
      const goldGain = typeof applyAlicantoGoldBonus === "function" ? applyAlicantoGoldBonus(6) : 6;
      state.food = (state.food || 0) + foodGain;
      state.gold = (state.gold || 0) + goldGain;
      addPopup(`🎁 FESTIVE FEAST! +${foodGain}🌾 +${goldGain}🪙`, gift.x, gift.y - 18, "#fde047");
    } else if (roll < 0.68) {
      const goldGain = typeof applyAlicantoGoldBonus === "function" ? applyAlicantoGoldBonus(12) : 12;
      state.gold = (state.gold || 0) + goldGain;
      addPopup(`🎁 HOLIDAY GOLD! +${goldGain}🪙`, gift.x, gift.y - 18, "#fde047");
    } else if (roll < 0.86) {
      const dirtGain = typeof scaled === "function" ? scaled(16) : 16;
      state.dirt = (state.dirt || 0) + dirtGain;
      addPopup(`🎁 WINTER STONE! +${dirtGain}🧱`, gift.x, gift.y - 18, "#bae6fd");
    } else {
      state.diamonds = (state.diamonds || 0) + 3;
      addPopup("🎁 FROST CRYSTAL! +3💎", gift.x, gift.y - 18, "#67e8f9");
    }

    if (typeof sfx !== "undefined" && (sfx.playGiftUnwrap || sfx.playMilestone)) {
      (sfx.playGiftUnwrap || sfx.playMilestone)();
    }
    if (typeof spawnParticles === "function") {
      spawnParticles(gift.x, gift.y, [gift.fill, gift.ribbon, "#ffffff", "#67e8f9"], 22, 0.95);
    }
    if (typeof updateHUD === "function") updateHUD();
  }

  function shovelSnowdrift(drift) {
    if (!drift || drift.cleared) return;
    drift.cleared = true;
    const dirtGain = typeof scaled === "function" ? scaled(4) : 4;
    const goldGain = typeof applyAlicantoGoldBonus === "function" ? applyAlicantoGoldBonus(2) : 2;
    state.dirt = (state.dirt || 0) + dirtGain;
    state.gold = (state.gold || 0) + goldGain;

    if (typeof recalculateAirflow === "function") recalculateAirflow();
    if (typeof sfx !== "undefined" && (sfx.playSnowShovel || sfx.playDig)) {
      (sfx.playSnowShovel || sfx.playDig)();
    }
    if (typeof spawnParticles === "function") {
      spawnParticles(drift.x, drift.y, ["#ffffff", "#bae6fd", "#fde047"], 18, 0.9);
    }
    if (typeof addPopup === "function") {
      addPopup(`🧹 Shovelled Snow! +${dirtGain}🧱 +${goldGain}🪙`, drift.x, drift.y - 18, "#bae6fd");
    }
    if (typeof updateHUD === "function") updateHUD();
  }

  // ---------- Main Update ----------
  function updateWinterSky(dt) {
    if (!state || !state.running || state.paused) return;
    if (state.tutorial && state.tutorial.active) return;
    const ws = ensureWinterState();
    if (!ws) return;
    dt = Math.min(dt, 0.1);
    ws.clock += dt;

    ws.skyAlpha = clamp(ws.skyAlpha + (ws.active ? dt * 0.7 : -dt * 0.7), 0, 1);

    const now = state.time || 0;
    if (!ws.active) {
      if (now >= ws.nextTriggerAt) {
        if (canStartWinterNow()) {
          startWinterSky();
        } else {
          ws.nextTriggerAt = now + 5;
        }
      }
      return;
    }

    if (typeof witchEraBusy === "function" && witchEraBusy()) {
      endWinterSky(true);
      return;
    }

    ws.timeLeft -= dt;
    if (ws.timeLeft <= 0) {
      endWinterSky(false);
      return;
    }

    const W = layout.width || 900;
    const sh = layout.surfaceHeight || 220;

    // Glide Santa's sleigh smoothly across the arctic sky
    ws.sleighX += dt * 44;
    if (ws.sleighX > W + 110) ws.sleighX = -110;
    ws.sleighY = Math.max(24, sh * 0.24) + Math.sin(ws.clock * 1.4) * 6;

    // Snowflakes
    ws.flakes.forEach((f) => {
      f.y += f.vy * dt;
      f.x += (f.vx + Math.sin(ws.clock * 1.8 + f.phase) * 10) * dt;
      if (f.y > sh + 4) {
        f.y = -4;
        f.x = rand(0, W);
      }
      if (f.x < -8) f.x = W + 6;
      if (f.x > W + 8) f.x = -6;
    });

    // Gift drops
    ws.giftTimer -= dt;
    if (ws.giftTimer <= 0) {
      ws.giftTimer = GIFT_INTERVAL;
      spawnWinterGift();
    }
    ws.gifts = ws.gifts.filter((g) => {
      if (g.collected) return false;
      g.age += dt;
      if (g.age >= g.maxAge) return false;
      if (!g.landed) {
        g.vy = Math.min(54, g.vy + 28 * dt);
        g.y += g.vy * dt;
        g.x = g.baseX + Math.sin(g.age * 2.2 + g.swayPh) * 9;
        if (g.y >= g.groundY) {
          g.y = g.groundY;
          g.x = g.baseX;
          g.landed = true;
          if (typeof spawnParticles === "function") {
            spawnParticles(g.x, g.groundY + 4, ["#ffffff", g.glow, "#fde047"], 8, 0.55);
          }
        }
      }
      return true;
    });

    // Snow-clogged vents
    ws.driftTimer -= dt;
    if (ws.driftTimer <= 0) {
      ws.driftTimer = DRIFT_INTERVAL;
      spawnSnowdriftOnVent();
    }
    ws.snowdrifts = ws.snowdrifts.filter((d) => {
      if (d.cleared) return false;
      const ent = (state.entrances || []).find((e) => e.col === d.col);
      if (!ent) return false;
      d.age += dt;
      d.x = layout.gridLeft + (ent.col + 0.5) * layout.tileW;
      d.y = layout.surfaceHeight - (ent.level || 0) * 11 - 4;
      return true;
    });
  }

  // ---------- Rendering: Arctic Sky, Aurora, Star & Festive Sleigh ----------
  function drawWinterSkyBackdrop() {
    if (!state || state.view !== "burrow") return;
    const ws = state.winterSky;
    if (!ws || ws.skyAlpha <= 0.01) return;

    const W = layout.width;
    const sh = layout.surfaceHeight;
    const a = ws.skyAlpha;
    const t = ws.clock || 0;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, sh);
    ctx.clip();
    ctx.globalAlpha = a;

    // 1. Crisp Arctic Winter Night Sky Gradient
    const sg = ctx.createLinearGradient(0, 0, 0, sh);
    sg.addColorStop(0, "rgba(4, 15, 34, 0.94)");
    sg.addColorStop(0.45, "rgba(12, 41, 74, 0.88)");
    sg.addColorStop(0.82, "rgba(30, 82, 122, 0.82)");
    sg.addColorStop(1, "rgba(147, 197, 253, 0.72)");
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, W, sh);

    // 2. Shimmering Northern Lights (Aurora Borealis Ribbons)
    [
      { baseY: sh * 0.28, c1: "rgba(52, 211, 153, 0.24)", c2: "rgba(56, 189, 248, 0.14)", freq: 0.012, spd: 0.75, amp: 14 },
      { baseY: sh * 0.42, c1: "rgba(167, 139, 250, 0.20)", c2: "rgba(45, 212, 191, 0.14)", freq: 0.016, spd: -0.6, amp: 11 },
    ].forEach((band, bi) => {
      const ag = ctx.createLinearGradient(0, band.baseY - 24, 0, band.baseY + 26);
      ag.addColorStop(0, "rgba(52, 211, 153, 0)");
      ag.addColorStop(0.45, band.c1);
      ag.addColorStop(0.75, band.c2);
      ag.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.moveTo(0, band.baseY + 28);
      for (let x = 0; x <= W; x += 24) {
        const y = band.baseY + Math.sin(x * band.freq + t * band.spd + bi * 2) * band.amp;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, band.baseY + 28);
      ctx.closePath();
      ctx.fill();
    });

    // 3. Twinkling Winter Stars + Bright Christmas Star
    for (let i = 0; i < 24; i++) {
      const sx = ((i * 61 + 17) % 100) / 100 * W;
      const sy = 8 + ((i * 29 + 7) % 100) / 100 * (sh * 0.5);
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 2.4 + i * 1.3));
      ctx.fillStyle = i % 4 === 0 ? `rgba(186, 230, 253, ${tw})` : `rgba(255, 255, 255, ${tw * 0.85})`;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 5 === 0 ? 1.5 : 1.0, 0, Math.PI * 2);
      ctx.fill();
    }

    const starX = W * 0.82;
    const starY = Math.max(24, sh * 0.24);
    const starPulse = 0.85 + 0.15 * Math.sin(t * 3.2);
    const stHalo = ctx.createRadialGradient(starX, starY, 1, starX, starY, 26 * starPulse);
    stHalo.addColorStop(0, "rgba(254, 249, 195, 0.85)");
    stHalo.addColorStop(0.4, "rgba(186, 230, 253, 0.3)");
    stHalo.addColorStop(1, "rgba(186, 230, 253, 0)");
    ctx.fillStyle = stHalo;
    ctx.beginPath();
    ctx.arc(starX, starY, 26 * starPulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fffbeb";
    ctx.beginPath();
    ctx.moveTo(starX, starY - 12 * starPulse);
    ctx.lineTo(starX + 2.4, starY - 2.4);
    ctx.lineTo(starX + 10 * starPulse, starY);
    ctx.lineTo(starX + 2.4, starY + 2.4);
    ctx.lineTo(starX, starY + 12 * starPulse);
    ctx.lineTo(starX - 2.4, starY + 2.4);
    ctx.lineTo(starX - 10 * starPulse, starY);
    ctx.lineTo(starX - 2.4, starY - 2.4);
    ctx.closePath();
    ctx.fill();

    // 4. Gliding Santa Sleigh & Reindeer Silhouette
    ctx.save();
    ctx.translate(ws.sleighX, ws.sleighY);

    // Sparkle trail behind sleigh runners
    for (let i = 1; i <= 5; i++) {
      ctx.fillStyle = i % 2 === 0 ? `rgba(254, 240, 138, ${0.55 - i * 0.09})` : `rgba(186, 230, 253, ${0.5 - i * 0.08})`;
      ctx.beginPath();
      ctx.arc(-22 - i * 9, 4 + Math.sin(t * 5 + i) * 2.5, 2.0 - i * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }

    // Reins line
    ctx.strokeStyle = "rgba(254, 243, 199, 0.55)";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(6, -2);
    ctx.lineTo(36, -2);
    ctx.stroke();

    // Sleigh runners (gold) & red sleigh body
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-16, 6);
    ctx.lineTo(8, 6);
    ctx.quadraticCurveTo(13, 6, 13, 2);
    ctx.stroke();

    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.moveTo(-14, 4);
    ctx.lineTo(-16, -4);
    ctx.lineTo(-4, -3);
    ctx.lineTo(4, -5);
    ctx.lineTo(9, 4);
    ctx.closePath();
    ctx.fill();

    // Santa silhouette & gift sack
    ctx.fillStyle = "#b45309";
    ctx.beginPath();
    ctx.arc(-10, -4, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(-2, -6, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(-4.8, -8.4, 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Two prancing reindeer silhouettes
    [22, 37].forEach((rx, rIdx) => {
      const prance = Math.sin(t * 7 + rIdx * 1.4) * 2;
      ctx.fillStyle = "#78350f";
      ctx.beginPath();
      ctx.ellipse(rx, -1 + prance * 0.3, 5.2, 2.6, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(rx + 5, -4 + prance * 0.3, 2.2, 0, Math.PI * 2);
      ctx.fill();
      // Antlers
      ctx.strokeStyle = "#d6d3d1";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(rx + 4.5, -6 + prance * 0.3);
      ctx.lineTo(rx + 3.5, -9.5 + prance * 0.3);
      ctx.moveTo(rx + 5.5, -6 + prance * 0.3);
      ctx.lineTo(rx + 7, -9 + prance * 0.3);
      ctx.stroke();
      // Lead reindeer glowing Rudolph nose
      if (rIdx === 1) {
        ctx.fillStyle = "#ef4444";
        ctx.beginPath();
        ctx.arc(rx + 7.4, -4 + prance * 0.3, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    ctx.restore();
    ctx.restore();
  }

  // ---------- Rendering: Snowfall, Frost Crust, Gifts & Snowdrifts ----------
  function drawWinterSkyEntities() {
    if (!state || state.view !== "burrow") return;
    const ws = state.winterSky;
    if (!ws || ws.skyAlpha <= 0.01) return;

    const W = layout.width;
    const sh = layout.surfaceHeight;
    const a = ws.skyAlpha;
    const t = ws.clock || 0;

    ctx.save();
    ctx.globalAlpha = a;

    // 1. Fresh Snow Blanket on the Prairie Surface & Tiny Icicles on Underground Lip
    const snowGrad = ctx.createLinearGradient(0, sh - 6, 0, sh + 4);
    snowGrad.addColorStop(0, "rgba(248, 250, 252, 0.9)");
    snowGrad.addColorStop(1, "rgba(186, 230, 253, 0.45)");
    ctx.fillStyle = snowGrad;
    ctx.fillRect(0, sh - 4, W, 6);

    ctx.fillStyle = "rgba(224, 242, 254, 0.65)";
    for (let x = layout.gridLeft + 8; x < layout.gridLeft + layout.gridWidth - 6; x += 18) {
      const len = 4 + ((Math.floor(x) * 7) % 5);
      ctx.beginPath();
      ctx.moveTo(x - 2.2, layout.gridTop);
      ctx.lineTo(x + 2.2, layout.gridTop);
      ctx.lineTo(x, layout.gridTop + len);
      ctx.closePath();
      ctx.fill();
    }

    // 2. Drifting Snowflakes
    ws.flakes.forEach((f) => {
      ctx.fillStyle = `rgba(248, 250, 252, ${f.alpha * a})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    });

    // 3. Clickable Snow-Clogged Vents (Snowdrifts)
    ws.snowdrifts.forEach((d) => {
      if (d.cleared) return;
      const pulse = 0.8 + 0.2 * Math.sin(t * 5 + d.col);

      ctx.save();
      ctx.translate(d.x, d.y);

      const halo = ctx.createRadialGradient(0, -2, 2, 0, -2, 22);
      halo.addColorStop(0, `rgba(186, 230, 253, ${0.5 * pulse})`);
      halo.addColorStop(1, "rgba(186, 230, 253, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, -2, 22, 0, Math.PI * 2);
      ctx.fill();

      // Puffy snowdrift cap
      const dg = ctx.createLinearGradient(0, -13, 0, 5);
      dg.addColorStop(0, "#ffffff");
      dg.addColorStop(1, "#bae6fd");
      ctx.fillStyle = dg;
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-16, 4);
      ctx.quadraticCurveTo(-13, -10, -3, -11);
      ctx.quadraticCurveTo(4, -14, 11, -7);
      ctx.quadraticCurveTo(16, -3, 16, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.font = "900 7.5px Nunito, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#e0f2fe";
      ctx.fillText("❄️ SHOVEL!", 0, -16);
      ctx.restore();
    });

    // 4. Clickable Christmas Gift Parcels
    ws.gifts.forEach((g) => {
      if (g.collected) return;
      const rem = Math.max(0, g.maxAge - g.age);
      const blink = rem < 3 ? 0.45 + 0.55 * Math.abs(Math.sin(t * 7)) : 1;
      const bob = g.landed ? Math.sin(t * 3 + g.swayPh) * 1.5 : 0;
      const bw = 22;
      const bh = 19;

      ctx.save();
      ctx.globalAlpha = a * blink;
      ctx.translate(g.x, g.y + bob);

      // Parachute strings while floating down
      if (!g.landed) {
        ctx.strokeStyle = "rgba(248, 250, 252, 0.7)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-7, -bh * 0.5);
        ctx.lineTo(-10, -22);
        ctx.moveTo(7, -bh * 0.5);
        ctx.lineTo(10, -22);
        ctx.stroke();
        ctx.fillStyle = "rgba(248, 250, 252, 0.85)";
        ctx.beginPath();
        ctx.arc(0, -21, 12, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
      }

      const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, 23);
      aura.addColorStop(0, g.glow + "88");
      aura.addColorStop(1, g.glow + "00");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 23, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = g.fill;
      ctx.strokeStyle = g.stroke;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-bw * 0.5, -bh * 0.5, bw, bh, 4);
      ctx.fill();
      ctx.stroke();

      // Festive ribbon cross & bow
      ctx.fillStyle = g.ribbon;
      ctx.fillRect(-2, -bh * 0.5, 4, bh);
      ctx.fillRect(-bw * 0.5, -1.6, bw, 3.2);
      ctx.beginPath();
      ctx.ellipse(-3.6, -bh * 0.5 - 1.8, 3.6, 2.3, -0.45, 0, Math.PI * 2);
      ctx.ellipse(3.6, -bh * 0.5 - 1.8, 3.6, 2.3, 0.45, 0, Math.PI * 2);
      ctx.fill();

      // Countdown ring
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 15.5, -Math.PI / 2, -Math.PI / 2 + (rem / g.maxAge) * Math.PI * 2);
      ctx.stroke();

      ctx.font = "900 7.5px Nunito, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fef08a";
      ctx.fillText("UNWRAP!", 0, -18);

      ctx.restore();
    });

    ctx.restore();
  }

  // ---------- Priority Click Input for Gifts & Snowdrifts ----------
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (!state || !state.running || state.paused || state.view !== "burrow") return;
      if (typeof canvas === "undefined" || e.target !== canvas || e.button > 0) return;
      const ws = state.winterSky;
      if (!ws || !ws.active) return;

      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      // 1. Check Festive Gifts first
      for (const g of ws.gifts) {
        if (g.collected) continue;
        if (Math.abs(mx - g.x) <= 22 && Math.abs(my - g.y) <= 24) {
          e.preventDefault();
          e.stopImmediatePropagation();
          unwrapWinterGift(g);
          return;
        }
      }

      // 2. Check Snow-Clogged Vents
      for (const d of ws.snowdrifts) {
        if (d.cleared) continue;
        if (Math.abs(mx - d.x) <= 24 && Math.abs(my - d.y) <= 22) {
          e.preventDefault();
          e.stopImmediatePropagation();
          shovelSnowdrift(d);
          return;
        }
      }
    },
    true
  );

  window.ensureWinterState = ensureWinterState;
  window.isWinterSkyActive = isWinterSkyActive;
  window.startWinterSky = startWinterSky;
  window.endWinterSky = endWinterSky;
  window.spawnWinterGift = spawnWinterGift;
  window.spawnSnowdriftOnVent = spawnSnowdriftOnVent;
  window.getWinterGrassMult = getWinterGrassMult;
  window.getWinterForagerSpeedMult = getWinterForagerSpeedMult;
  window.getWinterPredatorSpeedMult = getWinterPredatorSpeedMult;
  window.getWinterPredatorSpawnMult = getWinterPredatorSpawnMult;
  window.getWinterBirthMult = getWinterBirthMult;
  window.getWinterCondenserRateMult = getWinterCondenserRateMult;
  window.isEntranceSnowClogged = isEntranceSnowClogged;
  window.isProtectedFromWinterChill = isProtectedFromWinterChill;
  window.updateWinterSky = updateWinterSky;
  window.drawWinterSkyBackdrop = drawWinterSkyBackdrop;
  window.drawWinterSkyEntities = drawWinterSkyEntities;
})();