// ============================================================================
// POSITIVE ROOM ADJACENCY SYNERGIES
// 1. Hospital + Moss Chamber   -> "Purified Spores" (2🌾 heal, +25% heal speed)
// 2. Nursery  + Gilded Larder  -> "Well-Fed Litter" (-20% birth time, 45s newborn rain immunity)
// 3. Talisman + Prism Piercer  -> "Resonant Ward"   (-1.1s Witch CD, -0.4s Owl CD per adjacent Talisman)
// ============================================================================
(function installRoomSynergies() {
  const NEWBORN_RAIN_IMMUNE_SEC = 45;
  const RESONANT_WITCH_REDUCE_SEC = 1.1; // per adjacent Talisman (up to 3)
  const RESONANT_OWL_REDUCE_SEC = 0.4;   // per adjacent Talisman (up to 3)
  const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  let _initialized = false;
  let _prevLinkKeys = new Set();

  function tileFloodedSafe(r, c) {
    if (typeof isTileFlooded === "function") return isTileFlooded(r, c);
    if (typeof isRowSubmerged === "function") return isRowSubmerged(r);
    return false;
  }

  function isMossAliveAt(r, c) {
    if (!state || state.rooms?.[r]?.[c] !== "moss") return false;
    if (tileFloodedSafe(r, c)) return false;
    if (typeof getRoomEfficiency === "function" && getRoomEfficiency(r, c) <= 0) return false;
    return true;
  }

  function getActiveSynergyLinks() {
    if (!state || !Array.isArray(state.rooms)) return [];
    const links = [];

    // 1. Purified Spores: unflooded Hospital <-> live unflooded Moss Chamber
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (state.rooms[r][c] !== "hospital" || tileFloodedSafe(r, c)) continue;
        for (const [dr, dc] of DIRS) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
          if (isMossAliveAt(nr, nc)) {
            links.push({
              key: `spores:${r},${c}-${nr},${nc}`,
              type: "spores",
              label: "Purified Spores",
              r1: r, c1: c,
              r2: nr, c2: nc,
              cA: "#fb7185",
              cB: "#2dd4bf",
            });
          }
        }
      }
    }

    // 2. Well-Fed Litter: unflooded Nursery <-> unflooded Gilded Larder
    (state.larders || []).forEach((larder) => {
      if (!larder || tileFloodedSafe(larder.r, larder.c)) return;
      for (const [dr, dc] of DIRS) {
        const nr = larder.r + dr;
        const nc = larder.c + dc;
        if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
        if (state.rooms?.[nr]?.[nc] === "nursery" && !tileFloodedSafe(nr, nc)) {
          links.push({
            key: `litter:${nr},${nc}-${larder.r},${larder.c}`,
            type: "litter",
            label: "Well-Fed Litter",
            r1: nr, c1: nc,
            r2: larder.r, c2: larder.c,
            cA: "#fde047",
            cB: "#f59e0b",
          });
        }
      }
    });

    // 3. Resonant Ward: Prism-Shard Piercer <-> adjacent Talisman Book(s)
    (state.prisms || []).forEach((prism) => {
      if (!prism) return;
      for (const [dr, dc] of DIRS) {
        const nr = prism.r + dr;
        const nc = prism.c + dc;
        if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
        if (state.talismans?.[nr]?.[nc]) {
          links.push({
            key: `ward:${prism.r},${prism.c}-${nr},${nc}`,
            type: "ward",
            label: "Resonant Ward",
            r1: prism.r, c1: prism.c,
            r2: nr, c2: nc,
            cA: "#67e8f9",
            cB: "#fde047",
          });
        }
      }
    });

    return links;
  }

  // ---------- Gameplay Modifiers ----------
  function hasPurifiedSporesSynergy() {
    return getActiveSynergyLinks().some((l) => l.type === "spores");
  }

  function getHospitalHealCost() {
    const base = hasPurifiedSporesSynergy() ? 2 : 4;
    return typeof cc === "function" ? cc(base) : base;
  }

  function getHospitalHealSpeedMult() {
    return hasPurifiedSporesSynergy() ? 1.25 : 1.0;
  }

  function hasWellFedLitterSynergy() {
    return getActiveSynergyLinks().some((l) => l.type === "litter");
  }

  function getNurseryBreedDuration() {
    return hasWellFedLitterSynergy() ? 16 : 20; // 20% faster than 20s
  }

  function getNewbornRainImmunitySec() {
    return hasWellFedLitterSynergy() ? NEWBORN_RAIN_IMMUNE_SEC : 0;
  }

  function getPrismAdjacentTalismanCount(prism) {
    if (!state || !prism || !Array.isArray(state.talismans)) return 0;
    let count = 0;
    for (const [dr, dc] of DIRS) {
      const nr = prism.r + dr;
      const nc = prism.c + dc;
      if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
      if (state.talismans?.[nr]?.[nc]) count++;
    }
    return Math.min(3, count);
  }

  function getPrismFireInterval(prism) {
    const base = typeof PRISM_FIRE_INTERVAL === "number" ? PRISM_FIRE_INTERVAL : 9.8;
    const count = getPrismAdjacentTalismanCount(prism);
    const raw = Math.max(5.5, base - count * RESONANT_WITCH_REDUCE_SEC);
    const cfMult = typeof hasDecree === "function" && hasDecree("crystal_focus") ? 0.8 : 1;
    return Number((raw * cfMult).toFixed(1));
  }

  function getPrismOwlInterval(prism) {
    const count = getPrismAdjacentTalismanCount(prism);
    return Math.max(2.4, Number((4.0 - count * RESONANT_OWL_REDUCE_SEC).toFixed(1)));
  }

  // ---------- Activation Popups & Audio ----------
  function updateRoomSynergies(dt) {
    if (!state || !state.running || state.paused) return;
    const links = getActiveSynergyLinks();
    const curKeys = new Set(links.map((l) => l.key));

    if (!_initialized) {
      _initialized = true;
      _prevLinkKeys = curKeys;
      return;
    }

    links.forEach((l) => {
      if (!_prevLinkKeys.has(l.key)) {
        const mx = layout.gridLeft + ((l.c1 + l.c2 + 1) * 0.5) * layout.tileW;
        const my = layout.gridTop + ((l.r1 + l.r2 + 1) * 0.5) * layout.tileH;
        const icon = l.type === "spores" ? "🌿🏥" : l.type === "litter" ? "🍯🪺" : "📕💎";
        if (typeof sfx !== "undefined" && (sfx.playSynergyLink || sfx.playBuild)) {
          (sfx.playSynergyLink || sfx.playBuild)();
        }
        if (typeof spawnParticles === "function") {
          spawnParticles(mx, my, [l.cA, l.cB, "#ffffff"], 16, 0.85);
        }
        if (typeof addPopup === "function") {
          addPopup(`${icon} ${l.label} Active!`, mx, my - 10, l.cB);
        }
      }
    });

    _prevLinkKeys = curKeys;
  }

  // ---------- Canvas Visuals: Shared-Wall Bridges & Newborn Rain Shield ----------
  function drawRoomSynergies() {
    if (!state || state.view !== "burrow") return;
    const links = getActiveSynergyLinks();
    if (!links.length) return;

    const t = state.time || 0;
    const tw = layout.tileW;
    const th = layout.tileH;

    ctx.save();
    ctx.lineCap = "round";

    links.forEach((l, idx) => {
      const x1 = layout.gridLeft + (l.c1 + 0.5) * tw;
      const y1 = layout.gridTop + (l.r1 + 0.5) * th;
      const x2 = layout.gridLeft + (l.c2 + 0.5) * tw;
      const y2 = layout.gridTop + (l.r2 + 0.5) * th;
      const mx = (x1 + x2) * 0.5;
      const my = (y1 + y2) * 0.5;

      // Short glowing bridge spanning the shared wall (middle 56% of center-to-center line)
      const bx1 = x1 + (x2 - x1) * 0.22;
      const by1 = y1 + (y2 - y1) * 0.22;
      const bx2 = x1 + (x2 - x1) * 0.78;
      const by2 = y1 + (y2 - y1) * 0.78;
      const pulse = 0.72 + 0.28 * Math.sin(t * 4.2 + idx * 1.9);

      // Soft outer halo
      const grad = ctx.createLinearGradient(bx1, by1, bx2, by2);
      grad.addColorStop(0, l.cA);
      grad.addColorStop(1, l.cB);

      ctx.globalAlpha = 0.34 * pulse;
      ctx.strokeStyle = grad;
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(bx1, by1);
      ctx.lineTo(bx2, by2);
      ctx.stroke();

      // Crisp inner filament
      ctx.globalAlpha = 0.88 * pulse;
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(bx1, by1);
      ctx.lineTo(bx2, by2);
      ctx.stroke();

      // Two travelling synergy motes along the bridge
      for (let m = 0; m < 2; m++) {
        const u = (t * 0.85 + m * 0.5 + idx * 0.23) % 1;
        const px = bx1 + (bx2 - bx1) * u;
        const py = by1 + (by2 - by1) * u;
        ctx.globalAlpha = Math.sin(u * Math.PI) * 0.95;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(px, py, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Tiny sparkling node sitting right on the wall junction
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      ctx.strokeStyle = l.cB;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(mx, my, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(mx, my, 1.5 * pulse, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
  }

  function drawPupRainShields() {
    if (!state || state.view !== "burrow" || !Array.isArray(state.dogs)) return;
    const t = state.time || 0;

    state.dogs.forEach((dog) => {
      if (!dog || dog.role === "sentinel" || !(dog.rainImmune > 0)) return;
      const dx = layout.gridLeft + dog.x * layout.tileW;
      const dy =
        dog.y < 0
          ? layout.surfaceHeight + dog.y * 55
          : layout.gridTop + dog.y * layout.tileH;
      const pulse = 0.72 + 0.28 * Math.sin(t * 5 + dog.id * 7);

      ctx.save();
      ctx.strokeStyle = state.isStorm
        ? `rgba(253, 224, 71, ${0.88 * pulse})`
        : `rgba(253, 224, 71, ${0.42 * pulse})`;
      ctx.lineWidth = state.isStorm ? 1.8 : 1.2;
      ctx.beginPath();
      ctx.arc(dx, dy - 7, 11, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();

      if (state.isStorm && dog.y < 0.2) {
        ctx.fillStyle = "#fef08a";
        ctx.beginPath();
        ctx.arc(dx, dy - 18, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  window.getActiveSynergyLinks = getActiveSynergyLinks;
  window.hasPurifiedSporesSynergy = hasPurifiedSporesSynergy;
  window.getHospitalHealCost = getHospitalHealCost;
  window.getHospitalHealSpeedMult = getHospitalHealSpeedMult;
  window.hasWellFedLitterSynergy = hasWellFedLitterSynergy;
  window.getNurseryBreedDuration = getNurseryBreedDuration;
  window.getNewbornRainImmunitySec = getNewbornRainImmunitySec;
  window.getPrismAdjacentTalismanCount = getPrismAdjacentTalismanCount;
  window.getPrismFireInterval = getPrismFireInterval;
  window.getPrismOwlInterval = getPrismOwlInterval;
  window.updateRoomSynergies = updateRoomSynergies;
  window.drawRoomSynergies = drawRoomSynergies;
  window.drawPupRainShields = drawPupRainShields;
})();