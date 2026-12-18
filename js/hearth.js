// ============================================================================
// COTERIE HEARTH (Underground Warmth Chamber — Rows 1–4, Max 1, Draggable)
// Build Cost : 50🌾
// Stoke Cost : 6🌾 per stoke (set to 0 for free), 45s cooldown after burn ends
// Effect     : Holds 75% of foragers underground for 30s even with open holes
//              so Bernoulli O2 airflow keeps running uninterrupted.
// Synergies  : 🔥 + 🍯 Cozy Feast -> 90% hold & 40s duration
//              🔥 + 🏥 Warm Ward  -> pauses sheltered sick-pup death countdown
// ============================================================================
(function installCoterieHearth() {
  const HEARTH_BUILD_FOOD = 50;
  const HEARTH_STOKE_FOOD = 6; // change to 0 if you want free stoking on the 45s cooldown
  const HEARTH_BASE_DUR = 30;
  const HEARTH_COZY_DUR = 40;
  const HEARTH_COOLDOWN_SEC = 45;
  const HEARTH_BASE_HOLD = 0.75;
  const HEARTH_COZY_HOLD = 0.9;
  const HEARTH_MIN_ROW = 1;
  const HEARTH_MAX_ROW = 4;
  const HEARTH_HOTKEY = "h";

  let hearthEmbers = [];
  let hearthLongPress = null;
  let hearthClock = 0;

  const getBuildCost = () => (typeof cc === "function" ? cc(HEARTH_BUILD_FOOD) : HEARTH_BUILD_FOOD);
  const getStokeCost = () => (HEARTH_STOKE_FOOD > 0 ? (typeof cc === "function" ? cc(HEARTH_STOKE_FOOD) : HEARTH_STOKE_FOOD) : 0);
  const getHearthCdSec = () => (typeof getHumaHearthCooldown === "function" ? getHumaHearthCooldown() : HEARTH_COOLDOWN_SEC);

  // --------------------------------------------------------------------------
  // 1. STATE & GEOMETRY HELPERS
  // --------------------------------------------------------------------------
  function getHearth() {
    return state && state.hearth ? state.hearth : null;
  }

  function hearthAtCell(r, c) {
    const h = getHearth();
    return !!(h && h.r === r && h.c === c);
  }

  function isHearthFlooded(h = getHearth()) {
    if (!h) return false;
    return typeof isTileFlooded === "function" ? isTileFlooded(h.r, h.c) : false;
  }

  function isHearthLit() {
    const h = getHearth();
    return !!(h && h.activeLeft > 0 && !isHearthFlooded(h));
  }

  function hasOtherStructureAt(r, c) {
    if (!state) return true;
    if (state.rooms && state.rooms[r] && state.rooms[r][c]) return true;
    if (typeof larderAtCell === "function" && larderAtCell(r, c)) return true;
    if (Array.isArray(state.larders) && state.larders.some((l) => l && l.r === r && l.c === c)) return true;
    if (typeof hasThornGateAt === "function" && hasThornGateAt(r, c)) return true;
    if (state.talismans && state.talismans[r] && state.talismans[r][c]) return true;
    if (state.prism && state.prism.r === r && state.prism.c === c) return true;
    return false;
  }

  function hearthDropValid(r, c, ignoreExisting = false) {
    if (!state || !state.grid) return false;
    if (r < HEARTH_MIN_ROW || r > HEARTH_MAX_ROW || c < 0 || c >= COLS) return false;
    if (state.grid[r][c] !== 1) return false;
    if (hasOtherStructureAt(r, c)) return false;
    if (!ignoreExisting && hearthAtCell(r, c)) return false;
    return true;
  }

  function getAdjacentPartnersAt(r, c) {
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    const larders = [];
    const hospitals = [];
    if (!state) return { larders, hospitals };
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
      if (typeof isTileFlooded === "function" && isTileFlooded(nr, nc)) continue;
      const hasLarder =
        (typeof larderAtCell === "function" && !!larderAtCell(nr, nc)) ||
        (Array.isArray(state.larders) && state.larders.some((l) => l && l.r === nr && l.c === nc));
      if (hasLarder) larders.push({ r: nr, c: nc });
      if (state.rooms && state.rooms[nr] && state.rooms[nr][nc] === "hospital") {
        hospitals.push({ r: nr, c: nc });
      }
    }
    return { larders, hospitals };
  }

  function hasCozyFeastSynergy(h = getHearth()) {
    if (!h || isHearthFlooded(h)) return false;
    return getAdjacentPartnersAt(h.r, h.c).larders.length > 0;
  }

  function hasWarmWardSynergy(h = getHearth()) {
    if (!h || isHearthFlooded(h)) return false;
    return getAdjacentPartnersAt(h.r, h.c).hospitals.length > 0;
  }

  function cellAtClient(clientX, clientY) {
    if (typeof canvas === "undefined" || !canvas || !layout) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (y < layout.gridTop) return null;
    const c = Math.floor((x - layout.gridLeft) / layout.tileW);
    const r = Math.floor((y - layout.gridTop) / layout.tileH);
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return null;
    return { r, c, x, y };
  }

  // --------------------------------------------------------------------------
  // 2. BUILD, STOKE, RELEASE & DISMANTLE
  // --------------------------------------------------------------------------
  function releaseHearthBoundPups() {
    if (!state || !Array.isArray(state.dogs)) return;
    state.dogs.forEach((d) => {
      if (!d || !d.hearthBound) return;
      d.hearthBound = false;
      if (!state.sealed) {
        d.hideTimer = Math.min(d.hideTimer || 0, 0.25);
      }
    });
  }

  function placeHearthAt(r, c) {
    if (!state || !state.running || state.paused) return false;
    const px = layout.gridLeft + (c + 0.5) * layout.tileW;
    const py = layout.gridTop + (r + 0.5) * layout.tileH;

    if (getHearth()) {
      addPopup("Max 1 Coterie Hearth! Drag it to move.", px, py - 10, "#fca5a5");
      return false;
    }
    if (r < HEARTH_MIN_ROW || r > HEARTH_MAX_ROW) {
      addPopup("Build 🔥 Hearth in rows 1–4!", px, py - 10, "#fca5a5");
      return false;
    }
    if (!hearthDropValid(r, c, false)) {
      addPopup("Needs an empty dug tunnel (rows 1–4)!", px, py - 10, "#fca5a5");
      return false;
    }
    const cost = getBuildCost();
    if ((state.food || 0) < cost) {
      addPopup(`Need ${cost}🌾 to build Coterie Hearth!`, px, py - 10, "#fca5a5");
      return false;
    }

    state.food -= cost;
    state.hearth = {
      r,
      c,
      activeLeft: 0,
      activeMax: HEARTH_BASE_DUR,
      cdLeft: 0,
    };

    if (typeof sfx !== "undefined" && sfx.playBuild) sfx.playBuild();
    if (typeof spawnParticles === "function") {
      spawnParticles(px, py, ["#fb923c", "#fde047", "#f97316", "#ffffff"], 18, 0.9);
    }

    const synTags = [];
    if (hasCozyFeastSynergy()) synTags.push("🍯 Cozy Feast");
    if (hasWarmWardSynergy()) synTags.push("🏥 Warm Ward");
    const synMsg = synTags.length ? ` · Linked: ${synTags.join(" & ")}` : "";
    addPopup(`🔥 Coterie Hearth built! (-${cost}🌾)${synMsg}`, px, py - 14, "#fdba74");

    if (typeof toast === "function") {
      toast(
        `🔥 Coterie Hearth built! Press [H] or tap the Hearth button/tile (${getStokeCost() > 0 ? getStokeCost() + "🌾" : "free"}, ${HEARTH_COOLDOWN_SEC}s cd) to keep 75% of pups underground for 30s with open holes.`,
        7500
      );
    }

    if (typeof selectTool === "function") selectTool("dig");
    if (typeof updateHUD === "function") updateHUD();
    syncHearthButton();
    return true;
  }

  function stokeHearth() {
    if (!state || !state.running || state.paused) return false;
    const h = getHearth();
    if (!h) {
      if (typeof selectTool === "function") selectTool("hearth");
      addPopup(`🔥 Place Coterie Hearth in rows 1–4 (${getBuildCost()}🌾)`, layout.width * 0.5, layout.surfaceHeight - 16, "#fdba74");
      return false;
    }

    const px = layout.gridLeft + (h.c + 0.5) * layout.tileW;
    const py = layout.gridTop + (h.r + 0.5) * layout.tileH;

    if (isHearthFlooded(h)) {
      addPopup("🌊 Hearth is flooded! Drain water first.", px, py - 12, "#93c5fd");
      return false;
    }
    if (h.activeLeft > 0) {
      addPopup(`🔥 Hearth already lit (${Math.ceil(h.activeLeft)}s left)`, px, py - 12, "#fde68a");
      return false;
    }
    if (h.cdLeft > 0) {
      addPopup(`⏳ Hearth cooling down (${Math.ceil(h.cdLeft)}s)`, px, py - 12, "#cbd5e1");
      return false;
    }

    const stokeCost = getStokeCost();
    if (stokeCost > 0 && (state.food || 0) < stokeCost) {
      addPopup(`Need ${stokeCost}🌾 to stoke the Hearth!`, px, py - 12, "#fca5a5");
      return false;
    }

    if (stokeCost > 0) state.food -= stokeCost;

    const cozy = hasCozyFeastSynergy(h);
    const warmWard = hasWarmWardSynergy(h);
    const dur = (cozy ? HEARTH_COZY_DUR : HEARTH_BASE_DUR) + (typeof hasDecree === "function" && hasDecree("warm_burrow") ? 10 : 0);
    const holdPct = cozy ? Math.round(HEARTH_COZY_HOLD * 100) : Math.round(HEARTH_BASE_HOLD * 100);

    h.activeLeft = dur;
    h.activeMax = dur;

    // Give sheltered sick pups immediate breathing room if Warm Ward is linked
    if (warmWard && Array.isArray(state.dogs)) {
      state.dogs.forEach((d) => {
        if (d && d.sick > 0 && typeof d.sickLife === "number" && d.sickLife > 0 && d.sickLife < 1.5) {
          d.sickLife = 1.5;
        }
      });
    }

    if (typeof sfx !== "undefined" && (sfx.playHearthStoke || sfx.playBuild)) {
      (sfx.playHearthStoke || sfx.playBuild)();
    }
    if (typeof spawnParticles === "function") {
      spawnParticles(px, py, ["#fde047", "#fb923c", "#ef4444", "#ffffff"], 22, 0.95);
    }

    const costTag = stokeCost > 0 ? ` (-${stokeCost}🌾)` : "";
    const extra = warmWard ? " · 🏥 Sick timers paused!" : "";
    addPopup(`🔥 Hearth Lit! ${holdPct}% pups stay inside ${dur}s${costTag}${extra}`, px, py - 16, "#fde047");

    if (typeof updateHUD === "function") updateHUD();
    syncHearthButton();
    return true;
  }

  function dismantleHearth() {
    const h = getHearth();
    if (!h || !state) return;
    const px = layout.gridLeft + (h.c + 0.5) * layout.tileW;
    const py = layout.gridTop + (h.r + 0.5) * layout.tileH;
    const refund = Math.floor(getBuildCost() / 2);

    releaseHearthBoundPups();
    state.hearth = null;
    state.food = (state.food || 0) + refund;
    if (typeof sfx !== "undefined" && sfx.playBuild) sfx.playBuild();
    addPopup(`Removed 🔥 Hearth (+${refund}🌾)`, px, py - 12, "#fde68a");
    if (typeof updateHUD === "function") updateHUD();
    syncHearthButton();
  }

  // --------------------------------------------------------------------------
  // 3. SIMULATION TICK (75%/90% HOLD + WARM WARD + EMBER PARTICLES)
  // --------------------------------------------------------------------------
  function updateHearth(dt) {
    if (!state || !state.running || state.paused) return;
    dt = Math.min(dt, 0.1);
    hearthClock += dt;

    // Step rising embers
    hearthEmbers = hearthEmbers.filter((e) => {
      e.age += dt;
      e.x += (e.vx + Math.sin(hearthClock * 4 + e.phase) * 8) * dt;
      e.y += e.vy * dt;
      return e.age < e.maxAge;
    });

    const h = getHearth();
    if (!h) {
      syncHearthButton();
      return;
    }

    const flooded = isHearthFlooded(h);
    if (h.activeLeft > 0) {
      if (flooded) {
        h.activeLeft = 0;
        h.cdLeft = Math.max(h.cdLeft || 0, Math.round(getHearthCdSec() * 0.5));
        releaseHearthBoundPups();
        const px = layout.gridLeft + (h.c + 0.5) * layout.tileW;
        const py = layout.gridTop + (h.r + 0.5) * layout.tileH;
        if (typeof sfx !== "undefined" && (sfx.playHearthDouse || sfx.playPop)) {
          (sfx.playHearthDouse || sfx.playPop)();
        }
        addPopup("🌊 Flood doused the Coterie Hearth!", px, py - 14, "#93c5fd");
        syncHearthButton();
        return;
      }

      h.activeLeft = Math.max(0, h.activeLeft - dt);

      // Hold 75% (or 90% with Cozy Feast) of foragers inside dry tunnels
      const cozy = hasCozyFeastSynergy(h);
      const holdRatio = cozy ? HEARTH_COZY_HOLD : HEARTH_BASE_HOLD;
      const foragers = (state.dogs || []).filter((d) => d && d.role === "forager");
      const dryCap = typeof getTunnelShelterCapacity === "function" ? getTunnelShelterCapacity() : foragers.length;
      const desiredHold = Math.min(dryCap, Math.ceil(foragers.length * holdRatio));

      let bound = foragers.filter((d) => d.hearthBound);
      if (bound.length < desiredHold) {
        const candidates = foragers
          .filter((d) => !d.hearthBound)
          .sort((a, b) => {
            // Prioritize sick pups first, then pups already hiding/closest underground
            const sa = a.sick > 0 ? 1 : 0;
            const sb = b.sick > 0 ? 1 : 0;
            if (sa !== sb) return sb - sa;
            return (b.y || 0) - (a.y || 0);
          });
        for (let i = 0; i < candidates.length && bound.length < desiredHold; i++) {
          candidates[i].hearthBound = true;
          bound.push(candidates[i]);
        }
      } else if (bound.length > desiredHold) {
        for (let i = desiredHold; i < bound.length; i++) {
          bound[i].hearthBound = false;
          if (!state.sealed) bound[i].hideTimer = Math.min(bound[i].hideTimer || 0, 0.25);
        }
        bound = bound.slice(0, desiredHold);
      }

      bound.forEach((d) => {
        if (state.sealed) {
          if (d.lock === "in") d.hideTimer = 9999;
        } else {
          d.state = "hiding";
          d.hideTimer = Math.max(d.hideTimer || 0, Math.min(1.6, h.activeLeft + 0.35));
        }
        // Cozy warmth clears frostbite chill & speeds drying
        if (d.chill) d.chill = 0;
        if (d.wet > 0) d.wet = Math.max(0, d.wet - dt * 1.5);
      });

      // Warm Ward (🔥 + 🏥): pause death countdown for sheltered sick pups while lit
      if (hasWarmWardSynergy(h)) {
        const maxLife = typeof getCaladriusSickLife === "function" ? getCaladriusSickLife() : 13;
        (state.dogs || []).forEach((d) => {
          if (!d || d.role === "sentinel" || !(d.sick > 0)) return;
          const sheltered = d.state === "hiding" || d.y >= 0.2;
          if (sheltered && typeof d.sickLife === "number" && d.sickLife > 0) {
            d.sickLife = Math.min(maxLife, d.sickLife + dt);
          }
        });
      }

      // Spawn warm embers at the Hearth and rising gently from open surface holes
      if (Math.random() < dt * 7 && hearthEmbers.length < 36) {
        const hx = layout.gridLeft + (h.c + 0.5) * layout.tileW + (Math.random() - 0.5) * 14;
        const hy = layout.gridTop + (h.r + 0.6) * layout.tileH;
        hearthEmbers.push({
          x: hx,
          y: hy,
          vx: (Math.random() - 0.5) * 10,
          vy: -18 - Math.random() * 14,
          age: 0,
          maxAge: 0.75 + Math.random() * 0.45,
          r: 1.3 + Math.random() * 1.1,
          phase: Math.random() * 6,
          col: Math.random() < 0.5 ? "#fde047" : "#fb923c",
        });
      }
      const openHoles = (state.entrances || []).filter((e) => e && !e.plugged);
      if (openHoles.length && Math.random() < dt * 3.5 && hearthEmbers.length < 36) {
        const hole = openHoles[Math.floor(Math.random() * openHoles.length)];
        const ex = layout.gridLeft + (hole.col + 0.5) * layout.tileW + (Math.random() - 0.5) * 10;
        const ey = layout.surfaceHeight - (hole.level || 0) * 9 - 2;
        hearthEmbers.push({
          x: ex,
          y: ey,
          vx: (Math.random() - 0.5) * 12,
          vy: -22 - Math.random() * 16,
          age: 0,
          maxAge: 1.0 + Math.random() * 0.5,
          r: 1.4 + Math.random() * 1.0,
          phase: Math.random() * 6,
          col: Math.random() < 0.45 ? "#fef08a" : "#fb923c",
        });
      }

      if (h.activeLeft === 0) {
        h.cdLeft = getHearthCdSec();
        releaseHearthBoundPups();
        const px = layout.gridLeft + (h.c + 0.5) * layout.tileW;
        const py = layout.gridTop + (h.r + 0.5) * layout.tileH;
        addPopup("🔥 Hearth embers faded · pups resume foraging", px, py - 14, "#fdba74");
      }
    } else if (h.cdLeft > 0) {
      h.cdLeft = Math.max(0, h.cdLeft - dt);
    }

    syncHearthButton();
  }

  // --------------------------------------------------------------------------
  // 4. RENDERING (HEARTH FIREPIT, SYNERGY BRIDGES, DRAG & PLACEMENT PREVIEW)
  // --------------------------------------------------------------------------
  function drawHearthBridge(r1, c1, r2, c2, colA, colB, label) {
    const x1 = layout.gridLeft + (c1 + 0.5) * layout.tileW;
    const y1 = layout.gridTop + (r1 + 0.5) * layout.tileH;
    const x2 = layout.gridLeft + (c2 + 0.5) * layout.tileW;
    const y2 = layout.gridTop + (r2 + 0.5) * layout.tileH;
    const mx = (x1 + x2) * 0.5;
    const my = (y1 + y2) * 0.5;
    const pulse = 0.72 + 0.28 * Math.sin(hearthClock * 3.8);

    ctx.save();
    const g = ctx.createLinearGradient(x1, y1, x2, y2);
    g.addColorStop(0, colA);
    g.addColorStop(1, colB);

    ctx.globalAlpha = 0.28 * pulse;
    ctx.strokeStyle = g;
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.globalAlpha = 0.9 * pulse;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.globalAlpha = 1;
    ctx.fillStyle = "rgba(20, 14, 10, 0.88)";
    ctx.strokeStyle = colA;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(mx, my, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = "700 8.5px Nunito, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fef3c7";
    ctx.fillText(label, mx, my + 0.5);
    ctx.restore();
  }

  function drawHearthTile(cx, cy, w, h, lit, flooded, prog, cdProg, alpha = 1, activeSec = 0, cdSec = 0) {
    const t = hearthClock;
    const rx = Math.min(w, h) * 0.4;
    const flick = 0.86 + 0.14 * Math.sin(t * 14);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy);

    // Warm firelight glow spilling out across neighboring tunnels while lit
    if (lit && !flooded) {
      const auraR = Math.max(w, h) * (1.2 + 0.1 * Math.sin(t * 7));
      const glow = ctx.createRadialGradient(0, 2, 2, 0, 2, auraR);
      glow.addColorStop(0, "rgba(253, 224, 71, 0.34)");
      glow.addColorStop(0.45, "rgba(249, 115, 22, 0.20)");
      glow.addColorStop(1, "rgba(234, 88, 12, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 2, auraR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cobblestone hearth arch
    ctx.fillStyle = flooded ? "#334155" : "#44403c";
    ctx.strokeStyle = lit ? "#fb923c" : "#78716c";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 3, rx * 0.92, Math.PI, 0);
    ctx.lineTo(rx * 0.92, rx * 0.72);
    ctx.lineTo(-rx * 0.92, rx * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Dark inner firebox
    ctx.fillStyle = lit ? "#431407" : "#1c1917";
    ctx.beginPath();
    ctx.arc(0, 4, rx * 0.62, Math.PI, 0);
    ctx.lineTo(rx * 0.62, rx * 0.64);
    ctx.lineTo(-rx * 0.62, rx * 0.64);
    ctx.closePath();
    ctx.fill();

    // Crossed firewood logs
    ctx.strokeStyle = "#78350f";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-rx * 0.44, rx * 0.52);
    ctx.lineTo(rx * 0.44, rx * 0.34);
    ctx.moveTo(rx * 0.44, rx * 0.52);
    ctx.lineTo(-rx * 0.44, rx * 0.34);
    ctx.stroke();

    if (lit && !flooded) {
      // Outer orange flame
      ctx.fillStyle = "#f97316";
      ctx.beginPath();
      ctx.moveTo(-rx * 0.42, rx * 0.38);
      ctx.quadraticCurveTo(-rx * 0.45, -rx * 0.15, Math.sin(t * 11) * 1.4, -rx * 0.52 * flick);
      ctx.quadraticCurveTo(rx * 0.45, -rx * 0.15, rx * 0.42, rx * 0.38);
      ctx.closePath();
      ctx.fill();

      // Inner bright yellow flame core
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.moveTo(-rx * 0.22, rx * 0.36);
      ctx.quadraticCurveTo(-rx * 0.24, 0, Math.cos(t * 13) * 0.9, -rx * 0.25 * flick);
      ctx.quadraticCurveTo(rx * 0.24, 0, rx * 0.22, rx * 0.36);
      ctx.closePath();
      ctx.fill();
    } else if (!flooded) {
      // Faint sleeping embers when ready or cooling
      const emA = cdSec > 0 ? 0.25 : 0.55 + 0.25 * Math.sin(t * 3.2);
      ctx.fillStyle = `rgba(251, 146, 60, ${emA})`;
      ctx.beginPath();
      ctx.arc(-2.5, rx * 0.35, 1.8, 0, Math.PI * 2);
      ctx.arc(2.5, rx * 0.38, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Countdown ring (active burn or cooldown)
    if (lit && prog > 0) {
      ctx.strokeStyle = "rgba(254, 240, 138, 0.25)";
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 1, rx * 1.08, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 1, rx * 1.08, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
      ctx.stroke();
    } else if (cdProg > 0) {
      ctx.strokeStyle = "rgba(148, 163, 184, 0.7)";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 1, rx * 1.06, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - cdProg));
      ctx.stroke();
    }

    // Crisp status tag above hearth
    ctx.font = "900 8px Nunito, sans-serif";
    ctx.textAlign = "center";
    if (flooded) {
      ctx.fillStyle = "#93c5fd";
      ctx.fillText("🌊 FLOODED", 0, -rx * 0.96);
    } else if (lit) {
      ctx.fillStyle = "#fef08a";
      ctx.fillText(`🔥 ${Math.ceil(activeSec)}s`, 0, -rx * 0.96);
    } else if (cdSec > 0) {
      ctx.fillStyle = "#cbd5e1";
      ctx.fillText(`⏳ ${Math.ceil(cdSec)}s`, 0, -rx * 0.96);
    } else {
      ctx.fillStyle = "#fdba74";
      ctx.fillText("🔥 [H]", 0, -rx * 0.96);
    }

    ctx.restore();
  }

  function drawHearth() {
    if (!state || state.view !== "burrow" || !layout) return;

    const h = getHearth();
    const drag = state.hearthDrag;

    // 1. Draw active Hearth and synergy bridges
    if (h) {
      const flooded = isHearthFlooded(h);
      const lit = h.activeLeft > 0 && !flooded;

      if (!flooded && !(drag && drag.moved)) {
        const partners = getAdjacentPartnersAt(h.r, h.c);
        partners.larders.forEach((p) => {
          drawHearthBridge(h.r, h.c, p.r, p.c, "#fb923c", "#fde047", "🍯");
        });
        partners.hospitals.forEach((p) => {
          drawHearthBridge(h.r, h.c, p.r, p.c, "#fb923c", "#fca5a5", "🏥");
        });
      }

      const cx = drag && drag.moved ? drag.px : layout.gridLeft + (h.c + 0.5) * layout.tileW;
      const cy = drag && drag.moved ? drag.py : layout.gridTop + (h.r + 0.5) * layout.tileH;
      const prog = lit ? h.activeLeft / Math.max(1, h.activeMax || HEARTH_BASE_DUR) : 0;
      const cdProg = h.cdLeft > 0 ? Math.min(1, h.cdLeft / getHearthCdSec()) : 0;

      drawHearthTile(cx, cy, layout.tileW, layout.tileH, lit, flooded, prog, cdProg, drag && drag.moved ? 0.8 : 1, h.activeLeft, h.cdLeft);

      // Drag drop-target highlight + synergy preview
      if (drag && drag.moved) {
        const dc = Math.floor((drag.px - layout.gridLeft) / layout.tileW);
        const dr = Math.floor((drag.py - layout.gridTop) / layout.tileH);
        if (dr >= 0 && dr < ROWS && dc >= 0 && dc < COLS) {
          const ok = hearthDropValid(dr, dc, true);
          const tx = layout.gridLeft + dc * layout.tileW;
          const ty = layout.gridTop + dr * layout.tileH;
          ctx.save();
          ctx.strokeStyle = ok ? "#fde047" : "#f87171";
          ctx.fillStyle = ok ? "rgba(251, 146, 60, 0.18)" : "rgba(239, 68, 68, 0.18)";
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(tx + 2, ty + 2, layout.tileW - 4, layout.tileH - 4);
          ctx.fillRect(tx + 2, ty + 2, layout.tileW - 4, layout.tileH - 4);
          ctx.setLineDash([]);
          if (ok) {
            const p = getAdjacentPartnersAt(dr, dc);
            const badges = [];
            if (p.larders.length) badges.push("🍯 90%/40s");
            if (p.hospitals.length) badges.push("🏥 Warm Ward");
            if (badges.length) {
              ctx.font = "900 8.5px Nunito, sans-serif";
              ctx.textAlign = "center";
              ctx.fillStyle = "#fde68a";
              ctx.fillText(badges.join(" · "), tx + layout.tileW * 0.5, ty - 4);
            }
          }
          ctx.restore();
        }
      }
    }

    // 2. Placement ghost when Hearth build tool is active
    if (!h && state.tool === "hearth" && state.hoverPos && state.hoverPos.y >= layout.gridTop) {
      const c = Math.floor((state.hoverPos.x - layout.gridLeft) / layout.tileW);
      const r = Math.floor((state.hoverPos.y - layout.gridTop) / layout.tileH);
      if (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
        const ok = hearthDropValid(r, c, false);
        const cx = layout.gridLeft + (c + 0.5) * layout.tileW;
        const cy = layout.gridTop + (r + 0.5) * layout.tileH;
        drawHearthTile(cx, cy, layout.tileW, layout.tileH, ok, false, 0, 0, ok ? 0.55 : 0.22, 0, 0);
        if (ok) {
          const p = getAdjacentPartnersAt(r, c);
          const badges = [];
          if (p.larders.length) badges.push("🍯 Cozy Feast");
          if (p.hospitals.length) badges.push("🏥 Warm Ward");
          if (badges.length) {
            ctx.save();
            ctx.font = "900 8.5px Nunito, sans-serif";
            ctx.textAlign = "center";
            ctx.fillStyle = "#fde68a";
            ctx.fillText(badges.join(" · "), cx, layout.gridTop + r * layout.tileH - 4);
            ctx.restore();
          }
        }
      }
    }

    // 3. Rising cozy ember motes (in tunnel & above open surface holes)
    hearthEmbers.forEach((e) => {
      const fade = Math.max(0, 1 - e.age / e.maxAge);
      ctx.save();
      ctx.globalAlpha = fade * 0.85;
      ctx.fillStyle = e.col;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r * (0.6 + 0.4 * fade), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  // --------------------------------------------------------------------------
  // 5. RIGHT-CLICK MENU & TOOLBAR BUTTON
  // --------------------------------------------------------------------------
  function openHearthMenu(clientX, clientY) {
    const h = getHearth();
    if (!state || !state.running || state.paused || state.view !== "burrow" || !h) return false;
    const menu = document.getElementById("room-menu");
    if (!menu) return false;

    const flooded = isHearthFlooded(h);
    const cozy = hasCozyFeastSynergy(h);
    const warmWard = hasWarmWardSynergy(h);
    const holdPct = cozy ? Math.round(HEARTH_COZY_HOLD * 100) : Math.round(HEARTH_BASE_HOLD * 100);
    const dur = cozy ? HEARTH_COZY_DUR : HEARTH_BASE_DUR;
    const stokeCost = getStokeCost();
    const refund = Math.floor(getBuildCost() / 2);

    const statusLine = flooded
      ? "🌊 Offline (flooded)."
      : h.activeLeft > 0
      ? `🔥 Lit: <b>${Math.ceil(h.activeLeft)}s left</b> — holding <b>${holdPct}%</b> of foragers underground while holes stay open.`
      : h.cdLeft > 0
      ? `⏳ Cooling down: <b>${Math.ceil(h.cdLeft)}s</b> remaining.`
      : `✅ Ready! Keeps <b>${holdPct}%</b> of pups underground for <b>${dur}s</b> without blocking Bernoulli O₂.`;

    const synLines = [
      cozy ? "✨ <b>Cozy Feast (🍯) ACTIVE:</b> 90% hold &amp; 40s burn." : "• Place next to 🍯 Larder for <b>90% hold &amp; 40s</b>.",
      warmWard ? "✨ <b>Warm Ward (🏥) ACTIVE:</b> sick-pup timers pause while lit." : "• Place next to 🏥 Hospital to pause sick-pup death timers.",
    ].join("<br>");

    const canStoke = !flooded && h.activeLeft <= 0 && h.cdLeft <= 0;
    const stokeBtnHtml = canStoke
      ? `<button type="button" class="rm-btn" id="rm-hearth-stoke" style="background:#9a3412;border-color:#fb923c;color:#fef3c7;">🔥 Stoke Hearth ${stokeCost > 0 ? `(${stokeCost}🌾)` : "(Free)"} [H]</button>`
      : "";

    menu.innerHTML = `<div class="rm-title">🔥 Coterie Hearth</div>
      <div class="rm-sub">${statusLine}<br><br>${synLines}<br><br>Drag tile to move (rows 1–4).</div>
      ${stokeBtnHtml}
      <button type="button" class="rm-cancel" id="rm-hearth-remove">🗑️ Dismantle (+${refund}🌾)</button>
      <button type="button" class="rm-cancel" id="rm-cancel">Close</button>`;
    menu.classList.add("show");

    const mw = menu.offsetWidth || 220;
    const mh = menu.offsetHeight || 160;
    menu.style.left = Math.max(8, Math.min(window.innerWidth - mw - 8, clientX - mw / 2)) + "px";
    menu.style.top =
      Math.max(8, Math.min(window.innerHeight - mh - 8, clientY - mh - 12 < 8 ? clientY + 12 : clientY - mh - 12)) + "px";

    document.getElementById("rm-cancel")?.addEventListener("click", () => {
      if (typeof closeRoomMenu === "function") closeRoomMenu();
      else menu.classList.remove("show");
    });

    document.getElementById("rm-hearth-stoke")?.addEventListener("click", () => {
      if (typeof closeRoomMenu === "function") closeRoomMenu();
      else menu.classList.remove("show");
      stokeHearth();
    });

    const rmBtn = document.getElementById("rm-hearth-remove");
    let armed = false;
    rmBtn?.addEventListener("click", () => {
      if (!armed) {
        armed = true;
        rmBtn.textContent = "⚠️ Tap again to confirm dismantle";
        rmBtn.style.borderColor = "#ef4444";
        rmBtn.style.color = "#fecaca";
        return;
      }
      if (typeof closeRoomMenu === "function") closeRoomMenu();
      else menu.classList.remove("show");
      dismantleHearth();
    });

    return true;
  }

  function ensureHearthButton() {
    const tools = document.getElementById("burrow-tools");
    if (!tools) return null;
    let btn = document.getElementById("btn-hearth");
    if (!btn) {
      btn = document.createElement("button");
      btn.id = "btn-hearth";
      btn.className = "game-btn tool-btn";
      btn.dataset.tool = "hearth";
      btn.title = `Coterie Hearth (${HEARTH_BUILD_FOOD}🌾, max 1, rows 1–4). Press H or click once built to stoke (${HEARTH_STOKE_FOOD}🌾, ${HEARTH_COOLDOWN_SEC}s cd) and keep 75% of pups underground for 30s with open holes.`;

      const anchor = document.getElementById("btn-larder") || document.getElementById("btn-hospital");
      if (anchor && anchor.parentElement === tools) {
        tools.insertBefore(btn, anchor.nextSibling);
      } else {
        tools.appendChild(btn);
      }

      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!state || !state.running || state.paused) return;
        if (getHearth()) {
          stokeHearth();
        } else if (typeof selectTool === "function") {
          selectTool("hearth");
        } else {
          state.tool = "hearth";
        }
      });
    }
    return btn;
  }

  function syncHearthButton() {
    const btn = ensureHearthButton();
    if (!btn || !state) return;
    const h = getHearth();
    const buildCost = getBuildCost();
    const stokeCost = getStokeCost();

    if (!h) {
      btn.style.borderColor = "";
      btn.style.background = "";
      btn.innerHTML = `🔥 Hearth ·<span>${buildCost}🌾</span> <span class="kh">H</span>`;
      btn.classList.toggle("active", state.tool === "hearth");
      return;
    }

    btn.classList.remove("active");
    if (isHearthFlooded(h)) {
      btn.style.borderColor = "#38bdf8";
      btn.style.background = "rgba(12, 74, 110, 0.55)";
      btn.innerHTML = `🔥 Flooded <span class="kh">H</span>`;
    } else if (h.activeLeft > 0) {
      btn.style.borderColor = "#fde047";
      btn.style.background = "rgba(154, 52, 18, 0.85)";
      btn.innerHTML = `🔥 Lit ·${Math.ceil(h.activeLeft)}s <span class="kh">H</span>`;
    } else if (h.cdLeft > 0) {
      btn.style.borderColor = "#64748b";
      btn.style.background = "rgba(30, 41, 59, 0.72)";
      btn.innerHTML = `🔥 Cool ·${Math.ceil(h.cdLeft)}s <span class="kh">H</span>`;
    } else {
      btn.style.borderColor = "#fb923c";
      btn.style.background = "rgba(124, 45, 18, 0.72)";
      btn.innerHTML = `🔥 Stoke${stokeCost > 0 ? ` ·${stokeCost}🌾` : ""} <span class="kh">H</span>`;
    }
  }

  // --------------------------------------------------------------------------
  // 6. CAPTURE-PHASE INPUT (BUILD, DRAG-TO-MOVE, TAP-TO-STOKE, RIGHT-CLICK, [H])
  // --------------------------------------------------------------------------
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (!state || !state.running || state.paused || state.view !== "burrow") return;
      if (typeof canvas === "undefined" || e.target !== canvas || e.button > 0) return;

      const hit = cellAtClient(e.clientX, e.clientY);
      if (!hit) return;

      // 1. Placing a new Hearth
      if (state.tool === "hearth" && !getHearth()) {
        e.preventDefault();
        e.stopImmediatePropagation();
        placeHearthAt(hit.r, hit.c);
        return;
      }

      // 2. Interacting with an existing Hearth (tap to stoke, drag to move, long-press menu on touch)
      if (hearthAtCell(hit.r, hit.c)) {
        const blockingBuildTools = new Set(["nursery", "toilet", "hospital", "moss", "larder", "talisman", "prism", "thorngate"]);
        if (blockingBuildTools.has(state.tool)) {
          e.preventDefault();
          e.stopImmediatePropagation();
          addPopup("🔥 Tile occupied by Coterie Hearth", hit.x, hit.y - 10, "#fca5a5");
          return;
        }

        e.preventDefault();
        e.stopImmediatePropagation();
        state.hearthDrag = {
          startX: hit.x,
          startY: hit.y,
          px: hit.x,
          py: hit.y,
          moved: false,
          longPressed: false,
          clientX: e.clientX,
          clientY: e.clientY,
        };

        if (e.pointerType === "touch") {
          clearTimeout(hearthLongPress);
          hearthLongPress = setTimeout(() => {
            if (state.hearthDrag && !state.hearthDrag.moved) {
              state.hearthDrag.longPressed = true;
              openHearthMenu(state.hearthDrag.clientX, state.hearthDrag.clientY);
            }
          }, 480);
        }
      }
    },
    true
  );

  window.addEventListener("pointermove", (e) => {
    if (!state || !state.hearthDrag || typeof canvas === "undefined") return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    state.hearthDrag.px = x;
    state.hearthDrag.py = y;
    if (Math.hypot(x - state.hearthDrag.startX, y - state.hearthDrag.startY) > 8) {
      state.hearthDrag.moved = true;
      clearTimeout(hearthLongPress);
    }
  });

  window.addEventListener("pointerup", () => {
    clearTimeout(hearthLongPress);
    if (!state || !state.hearthDrag) return;
    const drag = state.hearthDrag;
    state.hearthDrag = null;

    if (drag.longPressed) return;
    const h = getHearth();
    if (!h) return;

    if (!drag.moved) {
      stokeHearth();
      return;
    }

    const nc = Math.floor((drag.px - layout.gridLeft) / layout.tileW);
    const nr = Math.floor((drag.py - layout.gridTop) / layout.tileH);
    if (nr === h.r && nc === h.c) return;

    if (hearthDropValid(nr, nc, true)) {
      h.r = nr;
      h.c = nc;
      const px = layout.gridLeft + (nc + 0.5) * layout.tileW;
      const py = layout.gridTop + (nr + 0.5) * layout.tileH;
      if (typeof sfx !== "undefined" && sfx.playBuild) sfx.playBuild();
      if (typeof spawnParticles === "function") {
        spawnParticles(px, py, ["#fb923c", "#fde047", "#ffffff"], 12, 0.75);
      }
      const tags = [];
      if (hasCozyFeastSynergy(h)) tags.push("🍯 Cozy Feast");
      if (hasWarmWardSynergy(h)) tags.push("🏥 Warm Ward");
      addPopup(tags.length ? `🔥 Hearth moved · ${tags.join(" & ")}` : "🔥 Hearth moved!", px, py - 12, "#fde68a");
    } else {
      addPopup("Move 🔥 Hearth to an empty dug tunnel (rows 1–4)", drag.px, drag.py - 12, "#fca5a5");
    }
  });

  window.addEventListener(
    "contextmenu",
    (e) => {
      if (!state || !state.running || state.paused || state.view !== "burrow") return;
      if (typeof canvas === "undefined" || e.target !== canvas) return;
      const hit = cellAtClient(e.clientX, e.clientY);
      if (hit && hearthAtCell(hit.r, hit.c)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        openHearthMenu(e.clientX, e.clientY);
      }
    },
    true
  );

  window.addEventListener("keydown", (e) => {
    if (!state || !state.running || state.paused) return;
    if (typeof codexOpen !== "undefined" && codexOpen) return;
    const tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if ((e.key || "").toLowerCase() !== HEARTH_HOTKEY || e.ctrlKey || e.metaKey || e.altKey) return;

    e.preventDefault();
    if (getHearth()) {
      stokeHearth();
    } else if (typeof selectTool === "function") {
      selectTool("hearth");
    } else {
      state.tool = "hearth";
    }
  });

  window.addEventListener("DOMContentLoaded", syncHearthButton);
  setInterval(syncHearthButton, 500);

  window.hearthAtCell = hearthAtCell;
  window.isHearthLit = isHearthLit;
  window.hasCozyFeastSynergy = hasCozyFeastSynergy;
  window.hasWarmWardSynergy = hasWarmWardSynergy;
  window.placeHearthAt = placeHearthAt;
  window.stokeHearth = stokeHearth;
  window.dismantleHearth = dismantleHearth;
  window.updateHearth = updateHearth;
  window.drawHearth = drawHearth;
})();