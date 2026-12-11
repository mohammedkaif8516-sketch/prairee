// ============================================================================
// SURFACE SYNERGIES: PASSIVE ROOST AURAS (4 MYTHICAL BIRDS) & EQUINOX BRIDGE
// 1. Passive Roost Auras (active while Roost Tree is planted & bird is perched):
//    - Alicanto    (silver)  : Gilded Eye      -> +20% Gold (min +1) on alarms, Phoenix boxes & Amber Veins
//    - Caladrius   (gold)    : Healing Gaze    -> 18s rain-sickness timer (up from 13s) & +15% Hospital heal speed
//    - Huma        (diamond) : Royal Banner    -> 30% cheaper Town Map mounds (10🌾 -> 7🌾) & +25% Town pop growth
//    - Zhar-ptitsa (mythic)  : Ember Resonance -> -20% Tree/Spire power drain & +25% Purple Dome recharge speed
//
// 2. Equinox Bridge (Sun-Dial Beacon + Starlight Condenser within 3 columns):
//    - Active during Dawn (0–60s) & Sunset (140–205s) when clear & unlocked
//    - Keeps Condenser running at 35% of Night speed & distills +1🪙 every 20s
// ============================================================================
(function installSurfaceSynergies() {
  const EQUINOX_MAX_COLS = 3.05;
  const EQUINOX_GOLD_INTERVAL = 20;
  const EQUINOX_CONDENSER_RATE_MULT = 0.35;

  const ROOST_AURA_INFO = {
    silver: {
      name: "Gilded Eye",
      color: "#fbbf24",
      desc: "+20% Gold (min +1🪙) from alarms, Phoenix gold boxes & Amber Veins.",
    },
    gold: {
      name: "Healing Gaze",
      color: "#fef08a",
      desc: "Extends sick-pup survival from 13s to 18s & speeds up Hospital healing by +15%.",
    },
    diamond: {
      name: "Royal Banner",
      color: "#67e8f9",
      desc: "Cuts Town Map mound founding cost by 30% & boosts passive Town growth by +25%.",
    },
    mythic: {
      name: "Ember Resonance",
      color: "#fb923c",
      desc: "Slows Magical Tree & Spire energy drain by 20% & boosts Purple Dome recharge by +25%.",
    },
  };

  let equinoxGoldTimer = 0;
  let equinoxFlash = 0;
  let wasEquinoxPaired = false;

  // --------------------------------------------------------------------------
  // 1. PASSIVE ROOST AURAS
  // --------------------------------------------------------------------------
  function isRoostAuraActive(birdType) {
    if (!state || !state.avianSystem) return false;
    const av = state.avianSystem;
    if (typeof av.roostCol !== "number" || av.roostCol < 0 || av.roostCol >= COLS) return false;
    if (av.fusion && av.fusion.active) return false;
    const bird = Array.isArray(av.birds) ? av.birds.find((b) => b && b.type === birdType) : null;
    if (!bird) return false;
    return bird.status === "roosting";
  }

  function getRoostAuraInfo(birdType) {
    return ROOST_AURA_INFO[birdType] || null;
  }

  function applyAlicantoGoldBonus(baseGold) {
    const n = Number(baseGold) || 0;
    if (n <= 0 || !isRoostAuraActive("silver")) return n;
    return Math.max(n + 1, Math.round(n * 1.2));
  }

  function getCaladriusSickLife() {
    return isRoostAuraActive("gold") ? 18 : 13;
  }

  function getCaladriusHealMult() {
    return isRoostAuraActive("gold") ? 1.15 : 1.0;
  }

  function getHumaFoundCost() {
    const base = typeof cc === "function" ? cc(10) : 10;
    return isRoostAuraActive("diamond") ? Math.max(1, Math.round(base * 0.7)) : base;
  }

  function getHumaTownGrowthMult() {
    return isRoostAuraActive("diamond") ? 1.25 : 1.0;
  }

  function getZharDrainMult() {
    return isRoostAuraActive("mythic") ? 0.8 : 1.0;
  }

  function getZharRechargeMult() {
    return isRoostAuraActive("mythic") ? 1.25 : 1.0;
  }

  function getActiveRoostAuraList() {
    return ["silver", "gold", "diamond", "mythic"].filter((k) => isRoostAuraActive(k));
  }

  // --------------------------------------------------------------------------
  // 2. EQUINOX BRIDGE (SUN-DIAL + STARLIGHT CONDENSER)
  // --------------------------------------------------------------------------
  function isTwilightSkyPhase() {
    if (!state || state.isStorm) return false;
    if (state.sanctuary && state.sanctuary.left > 0) return false;
    if (typeof witchEraBusy === "function" && witchEraBusy()) return false;
    if (state.brotherSky && state.brotherSky.active) return false;
    const cycleSec = (typeof getSkyTime === "function" ? getSkyTime() : (state.time || 0)) % 283;
    return cycleSec < 60 || (cycleSec >= 140 && cycleSec < 205); // Dawn or Sunset
  }

  function getEquinoxPair(includeDragging = false) {
    if (!state) return null;
    const dials = Array.isArray(state.sundials) ? state.sundials : [];
    const conds = Array.isArray(state.condensers) ? state.condensers : [];
    if (!dials.length || !conds.length) return null;

    for (const d of dials) {
      if (!d || d.witchLocked) continue;
      if (!includeDragging && (d.buildAnim ?? 1) < 1) continue;
      const dxCol =
        includeDragging && state.sundialDrag && state.sundialDrag.sundial === d
          ? (state.sundialDrag.px - layout.gridLeft) / layout.tileW
          : d.x;

      for (const c of conds) {
        if (!c || c.witchLocked) continue;
        if (!includeDragging && (c.buildAnim ?? 1) < 1) continue;
        const cxCol =
          includeDragging && state.condenserDrag && state.condenserDrag.condenser === c
            ? (state.condenserDrag.px - layout.gridLeft) / layout.tileW
            : c.x;

        if (Math.abs(dxCol - cxCol) <= EQUINOX_MAX_COLS) {
          return { sundial: d, condenser: c, dxCol, cxCol };
        }
      }
    }
    return null;
  }

  function isEquinoxBridgePaired() {
    return !!getEquinoxPair(false);
  }

  function isEquinoxBridgeActive() {
    return !!(getEquinoxPair(false) && isTwilightSkyPhase());
  }

  function getEquinoxCondenserRateMult() {
    return isEquinoxBridgeActive() ? EQUINOX_CONDENSER_RATE_MULT : 0;
  }

  function getEquinoxGoldProgress() {
    return Math.max(0, Math.min(1, equinoxGoldTimer / EQUINOX_GOLD_INTERVAL));
  }

  // --------------------------------------------------------------------------
  // 3. SIMULATION TICK
  // --------------------------------------------------------------------------
  function updateSurfaceSynergies(dt) {
    if (!state || !state.running || state.paused) return;
    if (equinoxFlash > 0) equinoxFlash = Math.max(0, equinoxFlash - dt * 1.6);

    const pair = getEquinoxPair(false);
    const pairedNow = !!pair;

    if (pairedNow && !wasEquinoxPaired) {
      wasEquinoxPaired = true;
      const mx = layout.gridLeft + ((pair.dxCol + pair.cxCol) * 0.5) * layout.tileW;
      const my = layout.surfaceHeight - 54 * (typeof treeScale === "function" ? treeScale() : 1);
      if (typeof sfx !== "undefined" && (sfx.playEquinoxChime || sfx.playSynergyLink || sfx.playBuild)) {
        (sfx.playEquinoxChime || sfx.playSynergyLink || sfx.playBuild)();
      }
      if (typeof spawnParticles === "function") {
        spawnParticles(mx, my, ["#fde047", "#fb923c", "#67e8f9", "#ffffff"], 18, 0.9);
      }
      if (typeof addPopup === "function") {
        addPopup("🌅 Equinox Bridge Linked!", mx, my - 10, "#fde68a");
      }
    } else if (!pairedNow) {
      wasEquinoxPaired = false;
    }

    if (pair && isTwilightSkyPhase()) {
      equinoxGoldTimer += dt;
      if (equinoxGoldTimer >= EQUINOX_GOLD_INTERVAL) {
        equinoxGoldTimer -= EQUINOX_GOLD_INTERVAL;
        equinoxFlash = 1.0;
        const goldAmt = applyAlicantoGoldBonus(1);
        state.gold = (state.gold || 0) + goldAmt;

        const sf = typeof treeScale === "function" ? treeScale() : 1;
        const mx = layout.gridLeft + ((pair.dxCol + pair.cxCol) * 0.5) * layout.tileW;
        const my = layout.surfaceHeight - 62 * sf;

        if (typeof sfx !== "undefined" && (sfx.playEquinoxChime || sfx.playSundialChime)) {
          (sfx.playEquinoxChime || sfx.playSundialChime)();
        }
        if (typeof spawnParticles === "function") {
          spawnParticles(mx, my, ["#fde047", "#fb923c", "#67e8f9", "#ffffff"], 16, 0.85);
        }
        if (typeof addPopup === "function") {
          addPopup(`🌅 Equinox +${goldAmt}🪙`, mx, my - 12, "#fde047");
        }
        if (typeof updateHUD === "function") updateHUD();
      }
    }
  }

  // --------------------------------------------------------------------------
  // 4. VISUALS: EQUINOX BRIDGE & ROOST AURA HALOS
  // --------------------------------------------------------------------------
  function drawEquinoxBridge() {
    if (!state || state.view !== "burrow") return;
    const dragging = !!(state.sundialDrag || state.condenserDrag);
    const pair = getEquinoxPair(dragging);
    if (!pair) return;

    const sf = typeof treeScale === "function" ? treeScale() : 1;
    const base = layout.surfaceHeight - 2;
    const x1 = layout.gridLeft + pair.dxCol * layout.tileW;
    const y1 = base - 41 * sf;
    const x2 = layout.gridLeft + pair.cxCol * layout.tileW;
    const y2 = base - 43 * sf;
    const cx = (x1 + x2) * 0.5;
    const cy = Math.min(y1, y2) - 24 * sf;
    const t = state.time || 0;
    const active = !dragging && isTwilightSkyPhase();

    ctx.save();
    ctx.lineCap = "round";

    if (dragging) {
      // Crisp live preview arc while positioning Sun-Dial or Condenser
      ctx.strokeStyle = "rgba(253, 224, 71, 0.78)";
      ctx.lineWidth = 2.0 * sf;
      ctx.setLineDash([6, 5]);
      ctx.lineDashOffset = -t * 24;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(cx, cy, x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = "900 8.5px Nunito, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fde68a";
      ctx.fillText("🌅 EQUINOX BRIDGE READY", cx, cy - 4 * sf);
      ctx.restore();
      return;
    }

    if (!active) {
      // Faint dormant indicator between paired structures outside twilight
      ctx.globalAlpha = 0.22;
      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 1.2 * sf;
      ctx.setLineDash([4, 7]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(cx, cy, x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      return;
    }

    // Active Twilight Equinox Bridge (golden-amber -> cyan starlight ribbon)
    const pulse = 0.8 + 0.2 * Math.sin(t * 3.4);
    const arcGrad = ctx.createLinearGradient(x1, y1, x2, y2);
    arcGrad.addColorStop(0, "#fbbf24");
    arcGrad.addColorStop(0.5, "#f5d0fe");
    arcGrad.addColorStop(1, "#67e8f9");

    // Soft outer ribbon glow
    ctx.globalAlpha = (0.28 + equinoxFlash * 0.25) * pulse;
    ctx.strokeStyle = arcGrad;
    ctx.lineWidth = 8.0 * sf;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();

    // Inner glowing filament
    ctx.globalAlpha = 0.9 * pulse;
    ctx.strokeStyle = arcGrad;
    ctx.lineWidth = 2.1 * sf;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();

    // Travelling twilight orbs along the Bezier curve
    for (let i = 0; i < 4; i++) {
      const u = (t * 0.45 + i * 0.25) % 1;
      const iu = 1 - u;
      const ox = iu * iu * x1 + 2 * iu * u * cx + u * u * x2;
      const oy = iu * iu * y1 + 2 * iu * u * cy + u * u * y2;
      ctx.globalAlpha = Math.sin(u * Math.PI) * 0.95;
      ctx.fillStyle = i % 2 === 0 ? "#fef08a" : "#a5f3fc";
      ctx.beginPath();
      ctx.arc(ox, oy, 2.2 * sf, 0, Math.PI * 2);
      ctx.fill();
    }

    // Midpoint Equinox Gold Distillation Node + Progress Ring
    const midX = 0.25 * x1 + 0.5 * cx + 0.25 * x2;
    const midY = 0.25 * y1 + 0.5 * cy + 0.25 * y2;
    const prog = getEquinoxGoldProgress();

    ctx.globalAlpha = 1;
    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    ctx.beginPath();
    ctx.arc(midX, midY, 6.2 * sf, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(254, 240, 138, 0.25)";
    ctx.lineWidth = 1.6 * sf;
    ctx.beginPath();
    ctx.arc(midX, midY, 6.2 * sf, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 1.8 * sf;
    ctx.beginPath();
    ctx.arc(midX, midY, 6.2 * sf, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
    ctx.stroke();

    ctx.fillStyle = equinoxFlash > 0 ? "#ffffff" : "#fde047";
    ctx.beginPath();
    ctx.arc(midX, midY, (2.1 + equinoxFlash * 1.6) * sf, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawRoostAuras() {
    if (!state || state.view !== "burrow" || !state.avianSystem) return;
    const av = state.avianSystem;
    if (typeof av.roostCol !== "number" || av.roostCol < 0 || av.roostCol >= COLS) return;
    if (av.fusion && av.fusion.active) return;

    const activeTypes = getActiveRoostAuraList();
    if (!activeTypes.length) return;

    const t = state.time || 0;
    const x = av.roostDrag ? av.roostDrag.px : layout.gridLeft + (av.roostCol + 0.5) * layout.tileW;
    const baseY = layout.surfaceHeight - 2;
    const floorH = Math.max(18, Math.min(24, layout.tileH * 0.52));
    const width = Math.max(76, layout.tileW * 2.35);

    const floorAnchors = [
      { type: "silver",  dx: -width * 0.29, dy: floorH * 0.96 },
      { type: "gold",    dx:  width * 0.29, dy: floorH * 1.76 },
      { type: "diamond", dx: -width * 0.26, dy: floorH * 2.56 },
      { type: "mythic",  dx:  width * 0.26, dy: floorH * 3.36 },
    ];

    ctx.save();
    floorAnchors.forEach((fa, idx) => {
      if (!isRoostAuraActive(fa.type)) return;
      const info = ROOST_AURA_INFO[fa.type];
      const ax = x + fa.dx;
      const ay = baseY - fa.dy - 5;
      const pulse = 0.72 + 0.28 * Math.sin(t * 2.8 + idx * 1.5);

      // Subtle breathing halo under each perched bird
      const glow = ctx.createRadialGradient(ax, ay + 2, 1, ax, ay + 2, 14);
      glow.addColorStop(0, info.color + "44");
      glow.addColorStop(1, info.color + "00");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(ax, ay + 2, 14, 0, Math.PI * 2);
      ctx.fill();

      // Tiny orbiting aura spark
      const ang = t * 1.9 + idx * 1.7;
      const sx = ax + Math.cos(ang) * 11;
      const sy = ay + Math.sin(ang) * 5.5;
      ctx.globalAlpha = 0.75 * pulse;
      ctx.fillStyle = info.color;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    });
    ctx.restore();
  }

  window.isRoostAuraActive = isRoostAuraActive;
  window.getRoostAuraInfo = getRoostAuraInfo;
  window.getActiveRoostAuraList = getActiveRoostAuraList;
  window.applyAlicantoGoldBonus = applyAlicantoGoldBonus;
  window.getCaladriusSickLife = getCaladriusSickLife;
  window.getCaladriusHealMult = getCaladriusHealMult;
  window.getHumaFoundCost = getHumaFoundCost;
  window.getHumaTownGrowthMult = getHumaTownGrowthMult;
  window.getZharDrainMult = getZharDrainMult;
  window.getZharRechargeMult = getZharRechargeMult;
  window.isTwilightSkyPhase = isTwilightSkyPhase;
  window.isEquinoxBridgePaired = isEquinoxBridgePaired;
  window.isEquinoxBridgeActive = isEquinoxBridgeActive;
  window.getEquinoxCondenserRateMult = getEquinoxCondenserRateMult;
  window.getEquinoxGoldProgress = getEquinoxGoldProgress;
  window.updateSurfaceSynergies = updateSurfaceSynergies;
  window.drawEquinoxBridge = drawEquinoxBridge;
  window.drawRoostAuras = drawRoostAuras;
})();