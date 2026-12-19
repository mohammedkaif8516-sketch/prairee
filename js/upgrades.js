// ============================================================================
// BUILDING LV.2 UPGRADES (Food + Dirt + Gold + Small Diamond Cost)
// ============================================================================
(function installBuildingUpgrades() {
  const UPGRADE_COSTS = {
    // Era 1 (1💎)
    nursery:      { food: 18, dirt: 8,  gold: 8,  diamonds: 1, perk: "+3 pup capacity (12) & 15% faster births" },
    toilet:       { food: 14, dirt: 6,  gold: 8,  diamonds: 1, perk: "+6 pup coverage (24) & +3🌾 compost" },
    hospital:     { food: 18, dirt: 8,  gold: 10, diamonds: 1, perk: "+2 beds (6) & 20% faster healing" },
    dewbasin:     { food: 14, dirt: 6,  gold: 6,  diamonds: 1, perk: "6-col splash range & faster cooldown" },
    // Era 2 (2💎)
    thorngate:    { food: 18, dirt: 8,  gold: 10, diamonds: 2, perk: "+2 durability & +6🪙 per repel" },
    larder:       { food: 24, dirt: 12, gold: 14, diamonds: 2, perk: "Feeds 5 pups per snack & +15s safe stay" },
    hearth:       { food: 32, dirt: 10, gold: 14, diamonds: 2, perk: "Holds 85% pups & -8s cooldown" },
    timberbrace:  { food: 16, dirt: 10, gold: 10, diamonds: 2, perk: "Reinforces a wider 5×3 tunnel zone" },
    // Era 3 (3💎)
    tree:         { food: 40, dirt: 16, gold: 18, diamonds: 3, perk: "10s zap cooldown & 6-col range" },
    sundial:      { food: 50, dirt: 18, gold: 18, diamonds: 3, perk: "+4🌾/15s by day & 2.2-col storm umbrella" },
    condenser:    { food: 60, dirt: 20, gold: 22, diamonds: 3, perk: "15% faster Diamond condensation" },
    moss:         { food: 28, dirt: 12, gold: 14, diamonds: 3, perk: "+2.2 O₂/s trickle & 45% slower O₂ drain" },
    groundingrod: { food: 40, dirt: 16, gold: 16, diamonds: 3, perk: "+9🪙 per surge & +5% nearby Tree power" },
    // Era 4 (4💎)
    spire:        { food: 80, dirt: 24, gold: 26, diamonds: 4, perk: "8s radar cooldown & 6% energy per alarm" },
    prism:        { food: 55, dirt: 20, gold: 28, diamonds: 4, perk: "-1.2s Witch lance & -0.6s Owl shoo CD" },
    talisman:     { food: 26, dirt: 10, gold: 12, diamonds: 4, perk: "Survives 2 Ghost Pups before vanishing" },
    ashscrubber:  { food: 36, dirt: 14, gold: 18, diamonds: 4, perk: "7-col scrub range & +6🧱 per scrub" },
    // Era 5 (5💎)
    roostTree:    { food: 65, dirt: 24, gold: 30, diamonds: 5, perk: "Crown of the Roost distills 20% faster" },
    incubator:    { food: 45, dirt: 18, gold: 24, diamonds: 5, perk: "Hatches Mythic Egg 20% faster" },
    windanchor:   { food: 45, dirt: 18, gold: 22, diamonds: 5, perk: "+10% surface forager speed in Era 5" },
  };

  function ensureRoomLevels() {
    if (!state) return null;
    if (!Array.isArray(state.roomLevels) || state.roomLevels.length !== ROWS) {
      state.roomLevels = Array.from({ length: ROWS }, () => Array(COLS).fill(1));
    }
    return state.roomLevels;
  }

  function getUpgradeCost(type) {
    const base = UPGRADE_COSTS[type];
    if (!base) return null;
    return {
      food: typeof cc === "function" ? cc(base.food) : base.food,
      dirt: typeof cc === "function" ? cc(base.dirt) : base.dirt,
      gold: base.gold,
      diamonds: base.diamonds,
      perk: base.perk,
    };
  }

  function isRoomLv2(r, c) {
    const rl = ensureRoomLevels();
    return !!(rl && rl[r] && rl[r][c] >= 2);
  }

  function getLv2RoomCount(roomType) {
    if (!state || !Array.isArray(state.rooms)) return 0;
    const rl = ensureRoomLevels();
    let count = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (state.rooms[r][c] === roomType && rl[r][c] >= 2 && !(typeof isTileFlooded === "function" && isTileFlooded(r, c))) {
          count++;
        }
      }
    }
    return count;
  }

  function canAffordUpgrade(cost) {
    return (
      state &&
      (state.food || 0) >= cost.food &&
      (state.dirt || 0) >= cost.dirt &&
      (state.gold || 0) >= cost.gold &&
      (state.diamonds || 0) >= cost.diamonds
    );
  }

  function payUpgrade(cost) {
    state.food -= cost.food;
    state.dirt -= cost.dirt;
    state.gold -= cost.gold;
    state.diamonds -= cost.diamonds;
  }

  function formatUpgradeBtnLabel(type) {
    const c = getUpgradeCost(type);
    if (!c) return "";
    return `⬆️ Upgrade to Lv.2 (${c.food}🌾 · ${c.dirt}🧱 · ${c.gold}🪙 · ${c.diamonds}💎)<span style="pointer-events:none;display:block;font-size:11px;font-weight:700;color:#fde68a;margin-top:3px;line-height:1.25;">✨ Lv.2: ${c.perk}</span>`;
  }

  function upgradeRoomAt(r, c) {
    if (!state || !state.running || state.paused) return false;
    const room = state.rooms?.[r]?.[c];
    if (!room) return false;
    const rl = ensureRoomLevels();
    if (rl[r][c] >= 2) return false;

    const cost = getUpgradeCost(room);
    const px = layout.gridLeft + (c + 0.5) * layout.tileW;
    const py = layout.gridTop + (r + 0.5) * layout.tileH;
    if (!cost || !canAffordUpgrade(cost)) {
      addPopup(`Need ${cost.food}🌾 ${cost.dirt}🧱 ${cost.gold}🪙 ${cost.diamonds}💎!`, px, py - 10, "#fca5a5");
      return false;
    }

    payUpgrade(cost);
    rl[r][c] = 2;
    if (typeof closeRoomMenu === "function") closeRoomMenu();
    if (typeof sfx !== "undefined" && sfx.playMilestone) sfx.playMilestone();
    if (typeof spawnParticles === "function") {
      spawnParticles(px, py, ["#fde047", "#f59e0b", "#67e8f9", "#ffffff"], 20, 0.95);
    }
    addPopup(`⭐ Upgraded to Lv.2! (${cost.perk})`, px, py - 14, "#fde047");
    if (typeof updateHUD === "function") updateHUD();
    return true;
  }

  function upgradeObjectBuilding(obj, type, label, px, py) {
    if (!state || !state.running || state.paused || !obj) return false;
    if ((obj.lv || 1) >= 2) return false;

    const cost = getUpgradeCost(type);
    if (!cost || !canAffordUpgrade(cost)) {
      addPopup(`Need ${cost.food}🌾 ${cost.dirt}🧱 ${cost.gold}🪙 ${cost.diamonds}💎!`, px, py - 10, "#fca5a5");
      return false;
    }

    payUpgrade(cost);
    obj.lv = 2;
    if (typeof closeRoomMenu === "function") closeRoomMenu();
    if (typeof sfx !== "undefined" && sfx.playMilestone) sfx.playMilestone();
    if (typeof spawnParticles === "function") {
      spawnParticles(px, py, ["#fde047", "#f59e0b", "#67e8f9", "#ffffff"], 22, 1.0);
    }
    addPopup(`⭐ ${label} Lv.2! (${cost.perk})`, px, py - 18, "#fde047");
    if (typeof updateHUD === "function") updateHUD();
    return true;
  }

  function drawStar2Badge(x, y) {
    ctx.save();
    ctx.fillStyle = "rgba(24, 16, 8, 0.92)";
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(x - 11, y - 6, 22, 11.5, 4);
    ctx.fill();
    ctx.stroke();

    ctx.font = "900 7.5px Nunito, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fde047";
    ctx.fillText("★2", x, y);
    ctx.restore();
  }

  function drawLv2Badges() {
    if (!state || state.view !== "burrow") return;
    const rl = ensureRoomLevels();
    const tw = layout.tileW;
    const th = layout.tileH;
    const sf = typeof treeScale === "function" ? treeScale() : 1;

    // 1. Grid rooms
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (!state.rooms?.[r]?.[c] || rl[r][c] < 2) continue;
        const tx = layout.gridLeft + c * tw;
        const ty = layout.gridTop + r * th;
        ctx.save();
        ctx.strokeStyle = "rgba(253, 224, 71, 0.75)";
        ctx.lineWidth = 1.6;
        ctx.strokeRect(tx + 2, ty + 2, tw - 4, th - 4);
        ctx.restore();
        drawStar2Badge(tx + tw - 12, ty + 8);
      }
    }

    // 2. Surface & special underground objects
    (state.trees || []).forEach((t) => {
      if (t && t.lv >= 2) drawStar2Badge(layout.gridLeft + t.x * tw, layout.surfaceHeight - 76 * sf);
    });
    (state.spires || []).forEach((s) => {
      if (s && s.lv >= 2) drawStar2Badge(layout.gridLeft + s.x * tw, layout.surfaceHeight - 98 * sf);
    });
    (state.condensers || []).forEach((c) => {
      if (c && c.lv >= 2) drawStar2Badge(layout.gridLeft + c.x * tw, layout.surfaceHeight - 66 * sf);
    });
    (state.sundials || []).forEach((s) => {
      if (s && s.lv >= 2) drawStar2Badge(layout.gridLeft + s.x * tw, layout.surfaceHeight - 62 * sf);
    });
    (state.larders || []).forEach((l) => {
      if (l && l.lv >= 2) drawStar2Badge(layout.gridLeft + (l.c + 1) * tw - 12, layout.gridTop + l.r * th + 8);
    });
    (state.prisms || []).forEach((p) => {
      if (p && p.lv >= 2) drawStar2Badge(layout.gridLeft + (p.c + 1) * tw - 12, layout.gridTop + p.r * th + 8);
    });
    if (state.hearth && state.hearth.lv >= 2) {
      drawStar2Badge(layout.gridLeft + (state.hearth.c + 1) * tw - 12, layout.gridTop + state.hearth.r * th + 8);
    }
  }

  const GOLD_ERA_MULT = { 1: 2.5, 2: 3.5, 3: 4.5, 4: 5.5, 5: 6.5 };
  const _origGetUpgradeCost = getUpgradeCost;
  getUpgradeCost = function scaledGetUpgradeCost(type) {
    const c = _origGetUpgradeCost(type);
    if (!c) return c;
    const era = Math.min(5, Math.max(1, (typeof state !== "undefined" && state && state.era) || 1));
    const mult = GOLD_ERA_MULT[era] || 6.5;
    return { ...c, gold: Math.max(25, Math.round((c.gold || 10) * mult)) };
  };
  window.getUpgradeCost = getUpgradeCost;
  window.formatUpgradeBtnLabel = formatUpgradeBtnLabel;
  window.isRoomLv2 = isRoomLv2;
  window.getLv2RoomCount = getLv2RoomCount;
  window.upgradeRoomAt = upgradeRoomAt;
  window.upgradeObjectBuilding = upgradeObjectBuilding;
  window.drawLv2Badges = drawLv2Badges;
})();
// ============================================================================
// RESILIENT CLICK HANDLER FOR STONE LOOKOUT SPIRE LV.2 UPGRADE
// ============================================================================
(function installSpireUpgradeFallback() {
  document.addEventListener("click", (e) => {
    const btn = e.target && e.target.closest ? e.target.closest("#rm-upgrade, .rm-upgrade") : null;
    if (!btn) return;
    const menu = document.getElementById("room-menu");
    if (!menu || !menu.classList.contains("show")) return;
    const title = menu.querySelector(".rm-title");
    if (!title || !/spire|lookout/i.test(title.textContent || "")) return;

    const spire = state && Array.isArray(state.spires) ? state.spires[0] : null;
    if (!spire || (spire.lv || 1) >= 2) return;

    // Give the primary handler a tick; if it didn't upgrade the spire, execute it here
    setTimeout(() => {
      if (!spire || (spire.lv || 1) >= 2) return;
      const cost =
        typeof getUpgradeCost === "function"
          ? getUpgradeCost("spire")
          : { food: 120, dirt: 30, gold: 150, diamonds: 4 };

      if (
        (state.food || 0) < (cost.food || 0) ||
        (state.dirt || 0) < (cost.dirt || 0) ||
        (state.gold || 0) < (cost.gold || 0) ||
        (state.diamonds || 0) < (cost.diamonds || 0)
      ) {
        if (typeof toast === "function") {
          toast(`Need ${cost.food}🌾 · ${cost.dirt}🧱 · ${cost.gold}🪙 · ${cost.diamonds}💎 to upgrade Spire.`, 3000);
        }
        return;
      }

      state.food -= cost.food || 0;
      state.dirt -= cost.dirt || 0;
      state.gold -= cost.gold || 0;
      state.diamonds -= cost.diamonds || 0;
      spire.lv = 2;

      if (typeof closeRoomMenu === "function") closeRoomMenu();
      if (typeof sfx !== "undefined" && typeof sfx.playMilestone === "function") sfx.playMilestone();
      const sx = layout.gridLeft + spire.x * layout.tileW;
      const sy = layout.surfaceHeight - 54;
      if (typeof spawnParticles === "function") spawnParticles(sx, sy, ["#fde047", "#fbbf24", "#ffffff"], 18, 1);
      if (typeof addPopup === "function") addPopup("⭐ Spire Lv.2! Twin Arrows", sx, sy - 16, "#fde047");
      if (typeof updateHUD === "function") updateHUD();
    }, 20);
  }, true);
})();
