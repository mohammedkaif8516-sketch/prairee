// ============================================================================
// 5. INPUT HANDLING (Canvas Clicks, Tools, Roles, Town Diplomacy, Pause)
// ============================================================================
// ============================================================================
// SURFACE PICKUP & GRASS-CUT PRIORITY OVER BUILDINGS
// ============================================================================
(function installSurfacePickupPriority() {
  function tryCollectDropsAt(mx, my) {
    // 1. Fairy Brother gift boxes (💎, 🪙, 🧱, 🌾)
    const bs = state && state.brotherSky;
    if (bs && Array.isArray(bs.gifts)) {
      for (const g of bs.gifts) {
        if (g.collected) continue;
        if (Math.abs(mx - g.x) <= 22 && Math.abs(my - g.y) <= 24) {
          g.collected = true;
          if (g.kind === "diamonds") state.diamonds = (state.diamonds || 0) + g.amount;
          else if (g.kind === "gold") state.gold = (state.gold || 0) + g.amount;
          else if (g.kind === "dirt") state.dirt = (state.dirt || 0) + g.amount;
          else if (g.kind === "food") state.food = (state.food || 0) + g.amount;

          if (typeof sfx !== "undefined" && sfx.playMilestone) sfx.playMilestone();
          if (typeof spawnParticles === "function") spawnParticles(g.x, g.y, [g.fill, g.glow, "#ffffff"], 16, 0.8);
          if (typeof addPopup === "function") addPopup(`Collected ${g.label}!`, g.x, g.y - 14, g.glow);
          if (typeof updateHUD === "function") updateHUD();
          return true;
        }
      }
    }

    // 2. Phoenix Gold Boxes (+12🪙)
    const phxBoxes = state && (state.goldBoxes || state.phoenixBoxes);
    if (Array.isArray(phxBoxes)) {
      for (let i = phxBoxes.length - 1; i >= 0; i--) {
        const b = phxBoxes[i];
        if (!b || b.collected) continue;
        if (Math.abs(mx - b.x) <= 22 && Math.abs(my - b.y) <= 24) {
          b.collected = true;
          phxBoxes.splice(i, 1);
          const amt = b.amount || 12;
          state.gold = (state.gold || 0) + amt;
          if (typeof sfx !== "undefined" && sfx.playMilestone) sfx.playMilestone();
          if (typeof spawnParticles === "function") spawnParticles(b.x, b.y, ["#fde047", "#f59e0b", "#ffffff"], 16, 0.85);
          if (typeof addPopup === "function") addPopup(`+${amt}🪙 Gold Box!`, b.x, b.y - 14, "#fde047");
          if (typeof updateHUD === "function") updateHUD();
          return true;
        }
      }
    }

    return false;
  }

  window.addEventListener("pointerdown", (e) => {
    if (!state || !state.running || state.paused || state.view !== "burrow") return;
    if (typeof canvas === "undefined" || e.target !== canvas || e.button > 0) return;

    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    // Priority 1: Always collect Fairy Brother or Phoenix drops even if overlapping a building
    if (tryCollectDropsAt(mx, my)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }

    // Priority 2: With Dig tool active, tapping surface grass cuts tall grass instead of grabbing a building
    const isSurfaceBand = my >= layout.surfaceHeight - 28 && my <= layout.surfaceHeight + 10;
    if (isSurfaceBand && (state.tool === "dig" || state.mode === "dig")) {
      const col = Math.floor((mx - layout.gridLeft) / layout.tileW);
      if (col >= 0 && col < COLS && state.grass && state.grass[col] && state.grass[col].height > 0.25) {
        state.grass[col].height = 0.12;
        const foodGain = typeof scaledFood === "function" ? scaledFood(2) : 2;
        state.food = (state.food || 0) + foodGain;
        if (typeof sfx !== "undefined" && sfx.playDig) sfx.playDig();
        if (typeof spawnParticles === "function") {
          spawnParticles(layout.gridLeft + (col + 0.5) * layout.tileW, layout.surfaceHeight - 4, ["#4ade80", "#86efac", "#fef08a"], 10, 0.7);
        }
        if (typeof addPopup === "function") {
          addPopup(`🌿 +${foodGain}🌾`, layout.gridLeft + (col + 0.5) * layout.tileW, layout.surfaceHeight - 16, "#86efac");
        }
        if (typeof updateHUD === "function") updateHUD();
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    }
  }, true);
})();
function selectTool(toolName) {
  if (!state) return;
  state.tool = toolName;
  document.querySelectorAll(".tool-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tool === toolName);
  });
}

function setGameView(targetView) {
  if (!state) return;
  state.view = targetView;
  const isTown = state.view === "town";
  const toggleBtn = document.getElementById("btn-toggle-view");
  if (toggleBtn)
    toggleBtn.textContent = isTown ? "🕳️ Home Burrow" : "🗺️ Town Map";
  document.getElementById("burrow-tools")?.classList.toggle("hidden", isTown);
  document.getElementById("town-hint")?.classList.toggle("hidden", !isTown);
}

function syncPauseUI() {
  const btnPause = document.getElementById("btn-pause");
  if (!btnPause) return;
  const isPaused = !!(state && state.paused);
  btnPause.textContent = isPaused ? "▶️ Resume" : "⏸️ Pause";
  btnPause.classList.toggle("btn-pause-active", isPaused);
}

function togglePause() {
  if (!state || !state.running) return;
  state.paused = !state.paused;
  syncPauseUI();
}

function handleCanvasClick(clientX, clientY) {
  if (!state || !state.running || state.paused) return;
  const rect = canvas.getBoundingClientRect();
  const x = clientX - rect.left;
  const y = clientY - rect.top;

  if (state.view === "town") {
    handleTownClick(x, y);
    return;
  }

  const col = Math.floor((x - layout.gridLeft) / layout.tileW);
  if (col < 0 || col >= COLS) return;

  const isSurfaceHit =
    y < layout.surfaceHeight ||
    (y < layout.surfaceHeight + 12 &&
      state.tool === "dig" &&
      state.grid[0][col] === 0);
  if (isSurfaceHit) {
    if (state.tool === "tree") {
      placeTreeAt(col, x, y);
      updateHUD();
      return;
    }
    if (state.tool === "spire") {
      placeSpireAt(col, x, y);
      updateHUD();
      return;
    }
    if (state.tool === "condenser") {
      placeCondenserAt(col, x, y);
      updateHUD();
      return;
    }
    if (state.tool === "sundial") {
      placeSundialAt(col, x, y);
      updateHUD();
      return;
    }
    const entrance = state.entrances.find((e) => e.col === col);
    if (entrance && state.tool === "pack") {
      if (entrance.level >= 3) {
        addPopup("Max Crater Mound (Lv.3)!", x, y, "#fde68a");
      } else if (state.dirt < 2) {
        addPopup("Need 2🧱 Dirt to Pack!", x, y, "#fca5a5");
      } else {
        state.dirt -= 2;
        entrance.level += 1;
        entrance.plugged = false;
        sfx.playBuild();
        recalculateAirflow();
        spawnParticles(
          x,
          layout.surfaceHeight - 4,
          ["#d97706", "#b45309", "#fde68a"],
          12,
          0.9,
        );
        addPopup(`⛰️ Mound Lv.${entrance.level}!`, x, y, "#fcd34d");
      }
    } else if (entrance && state.tool === "flatten") {
      if (entrance.level <= 0) {
        addPopup("Already flat!", x, y, "#d6d3d1");
      } else {
        entrance.level -= 1;
        entrance.plugged = false;
        const flatGain = scaled(1);
        state.dirt += flatGain;
        sfx.playDig();
        recalculateAirflow();
        spawnParticles(
          x,
          layout.surfaceHeight - 4,
          ["#a8a29e", "#78350f"],
          9,
          0.8,
        );
        addPopup(`🧹 Flattened (+${flatGain}🧱)`, x, y, "#a7f3d0");
      }
    } else if (
      entrance &&
      entrance.level < 3 &&
      (state.isStorm || entrance.plugged)
    ) {
      entrance.plugged = !entrance.plugged;
      recalculateAirflow();
      if (entrance.plugged) {
        sfx.playBuild();
        spawnParticles(
          x,
          layout.surfaceHeight,
          ["#93c5fd", "#78350f"],
          10,
          0.85,
        );
        addPopup(
          "🪨 Mud-Plugged! Water blocked (Air paused)",
          x,
          y - 8,
          "#93c5fd",
        );
      } else {
        sfx.playDig();
        addPopup("🌬️ Vent Reopened! Airflow restored", x, y - 8, "#6ee7b7");
      }
    } else {
      const g = state.grass[col];
      if (g && g.height > 0.16) {
        const gainFood = scaled(g.height > 0.7 ? 2 : 1);
        g.height = 0.14;
        state.food += gainFood;
        if (state.tutorial) state.tutorial.chewedCount += 1;
        sfx.playChew();
        spawnParticles(
          x,
          layout.surfaceHeight - 10,
          ["#84cc16", "#4d7c0f", "#fde047"],
          11,
          0.85,
        );
        addPopup(
          `🌿 Chewed +${gainFood}🌾`,
          x,
          Math.min(y, layout.surfaceHeight - 10),
          "#86efac",
        );
      } else {
        addPopup(
          "Grass already short",
          x,
          Math.min(y, layout.surfaceHeight - 10),
          "#a8a29e",
        );
      }
    }
    updateHUD();
    updateObjectivesUI();
    checkTutorialProgress();
    return;
  }

  const row = Math.floor((y - layout.gridTop) / layout.tileH);
  if (row < 0 || row >= ROWS) return;

  if (state.tool === "dig") {
    if (state.grid[row][col] === 1) {
      addPopup("Already dug", x, y, "#a8a29e");
      return;
    }
    if (!hasAdjacentTunnel(row, col)) {
      addPopup("Must connect to an existing tunnel!", x, y, "#fca5a5");
      return;
    }
    state.grid[row][col] = 1;
    const dirtGain = scaled(2);
    state.dirt += dirtGain;
    addPopup(`+${dirtGain}🧱`, x, y - 6, "#fcd34d");
    if (state.tutorial) state.tutorial.dugCount += 1;
    sfx.playDig();
    spawnParticles(x, y, ["#92400e", "#78350f", "#d97706"], 12, 0.9);
    if (row === 0) {
      syncEntrances();
      addPopup("🕳️ New Exit Dug! (+2🧱)", x, y, "#fde047");
    } else {
      addPopup("⛏️ Dug Tunnel (+2🧱)", x, y, "#fcd34d");
    }
  } else if (state.tool === "nursery") {
    if (state.grid[row][col] !== 1 || state.rooms[row][col]) {
      addPopup("Click an empty dug tunnel!", x, y, "#fca5a5");
    } else if (row < 4) {
      addPopup("Nursery must be deep (2m+ / bottom half)!", x, y, "#fca5a5");
    } else if (hasAdjacentRoomOfType(row, col, "nursery")) {
      addPopup("Leave 1 tunnel space between Nurseries!", x, y, "#fca5a5");
    } else if (state.food < cc(12) || state.dirt < cc(4)) {
      addPopup(`Need ${cc(12)}🌾 & ${cc(4)}🧱!`, x, y, "#fca5a5");
    } else {
      state.food -= cc(12);
      state.dirt -= cc(4);
      state.rooms[row][col] = "nursery";
      sfx.playBuild();
      spawnParticles(x, y, ["#fde047", "#f59e0b", "#fef3c7"], 14, 0.95);
      addPopup("🪺 Dry-Grass Nursery Built!", x, y, "#fde047");
    }
  } else if (state.tool === "toilet") {
    if (state.grid[row][col] !== 1 || state.rooms[row][col]) {
      addPopup("Click an empty dug tunnel!", x, y, "#fca5a5");
    } else if (row === 0) {
      addPopup("Dig deeper than row 1!", x, y, "#fca5a5");
    } else if (state.food < cc(8) || state.dirt < cc(4)) {
      addPopup(`Need ${cc(8)}🌾 & ${cc(4)}🧱!`, x, y, "#fca5a5");
    } else {
      state.food -= cc(8);
      state.dirt -= cc(4);
      state.rooms[row][col] = "toilet";
      state.hygiene = 100;
      sfx.playBuild();
      spawnParticles(x, y, ["#34d399", "#6ee7b7", "#a7f3d0"], 14, 0.95);
      const odor =
        hasAdjacentRoomOfType(row, col, "nursery") ||
        hasAdjacentRoomOfType(row, col, "hospital");
      addPopup(
        odor
          ? "🚽 Built (50% odor penalty next to Nursery/Hospital)"
          : "🚽 Toilet Room Built!",
        x,
        y,
        odor ? "#fde68a" : "#6ee7b7",
      );
    }
  } else if (state.tool === "listen") {
    if (state.grid[row][col] !== 1 || state.rooms[row][col]) {
      addPopup("Click an empty dug tunnel!", x, y, "#fca5a5");
    } else if (row < 1 || row > 2) {
      addPopup("Build Listening Room near exit (row 2–3)!", x, y, "#fca5a5");
    } else if (state.food < cc(8) || state.dirt < cc(4)) {
      addPopup(`Need ${cc(8)}🌾 & ${cc(4)}🧱!`, x, y, "#fca5a5");
    } else {
      state.food -= cc(8);
      state.dirt -= cc(4);
      state.rooms[row][col] = "listen";
      sfx.playBuild();
      spawnParticles(x, y, ["#38bdf8", "#7dd3fc", "#bae6fd"], 14, 0.95);
      addPopup("👂 Listening Room Built!", x, y, "#7dd3fc");
      toast(
        `👂 Listening Room: detects predators within ${LISTENER_RANGE_COLS} columns with direction cues and cuts post-alarm hiding time to 3.2s.`,
        7500,
      );
    }
  } else if (state.tool === "hospital") {
    if (state.grid[row][col] !== 1 || state.rooms[row][col]) {
      addPopup("Click an empty dug tunnel!", x, y, "#fca5a5");
    } else if (row === 0) {
      addPopup("Dig deeper than row 1!", x, y, "#fca5a5");
    } else if (state.food < cc(10) || state.dirt < cc(5)) {
      addPopup(`Need ${cc(10)}🌾 & ${cc(5)}🧱!`, x, y, "#fca5a5");
    } else {
      state.food -= cc(10);
      state.dirt -= cc(5);
      state.rooms[row][col] = "hospital";
      sfx.playBuild();
      spawnParticles(x, y, ["#fb7185", "#fecdd3", "#ffffff"], 14, 0.95);
      addPopup("🏥 Hospital Built!", x, y, "#fda4af");
      toast(
        `🏥 Hospital built (${HOSPITAL_BED_CAP} beds, 4🌾 per pup). Shelter sick pups, then press V or right-click / long-press the Hospital to heal.`,
        7000,
      );
    }
  } else if (state.tool === "moss") {
    if (state.grid[row][col] !== 1 || state.rooms[row][col]) {
      addPopup("Click an empty dug tunnel!", x, y, "#fca5a5");
    } else if (row < 1 || row > 3) {
      addPopup("Moss Chamber must be in rows 1–3 (shallow root seepage)!", x, y, "#fca5a5");
    } else if (hasAdjacentRoomOfType(row, col, "toilet")) {
      addPopup("Cannot place Moss next to a Toilet (odor kills it)!", x, y, "#fca5a5");
    } else if (state.food < cc(16) || state.dirt < cc(6) || (state.diamonds || 0) < 4) {
      addPopup(`Need ${cc(16)}🌾, ${cc(6)}🧱 & 4💎!`, x, y, "#fca5a5");
    } else {
      state.food -= cc(16);
      state.dirt -= cc(6);
      state.diamonds -= 4;
      state.rooms[row][col] = "moss";
      if (sfx.playMossBuild) sfx.playMossBuild(); else sfx.playBuild();
      spawnParticles(x, y, ["#2dd4bf", "#34d399", "#67e8f9", "#ffffff"], 16, 0.95);
      addPopup("🌿 Bioluminescent Moss Chamber Built!", x, y, "#2dd4bf");
      toast("🌿 Moss Chamber active! Slows O₂ drain by 35% & trickles +1.5 O₂/s even when vents are plugged or all holes are Lv.3.", 7000);
    }
  } else if (state.tool === "talisman") {
    if (
      row < 1 ||
      state.grid[row][col] !== 1 ||
      state.rooms[row][col] ||
      (state.talismans && state.talismans[row][col])
    ) {
      addPopup("Click an empty dug tunnel!", x, y, "#fca5a5");
    } else if (
      state.food < TALISMAN_COST.food ||
      state.dirt < TALISMAN_COST.dirt
    ) {
      addPopup(
        `Need ${TALISMAN_COST.food}🌾 & ${TALISMAN_COST.dirt}🧱!`,
        x,
        y,
        "#fca5a5",
      );
    } else {
      state.food -= TALISMAN_COST.food;
      state.dirt -= TALISMAN_COST.dirt;
      state.talismans[row][col] = true;
      sfx.playBuild();
      spawnParticles(x, y, ["#fde047", "#f87171", "#ffffff"], 14, 0.95);
      addPopup("📕 Talisman Book Placed!", x, y, "#fde047");
    }
  } else if (state.tool === "pack" || state.tool === "flatten") {
    addPopup(
      "Click a surface hole entrance to shape mounds!",
      x,
      layout.surfaceHeight - 12,
      "#fde68a",
    );
  }

  updateHUD();
  updateObjectivesUI();
  checkTutorialProgress();
}

function handleTownClick(x, y) {
  const padX = Math.max(24, layout.width * 0.08);
  const padY = 64;
  const mapW = layout.width - padX * 2;
  const mapH = layout.height - padY - 24;
  const cellW = mapW / state.townCols;
  const cellH = mapH / state.townRows;

  const c = Math.floor((x - padX) / cellW);
  const r = Math.floor((y - padY) / cellH);
  if (c < 0 || c >= state.townCols || r < 0 || r >= state.townRows) return;

  const cell = state.townGrid[r][c];
  if (cell.verified) {
    state.townRipples.push({ x, y, radius: 10, maxRadius: 240, alpha: 0.9 });
    sfx.playAlarm("hawk", false);
    addPopup("📣 Chained Town Alarm!", x, y, "#6ee7b7");
    return;
  }

  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  const adjacentVerified = dirs.some(([dr, dc]) => {
    const nr = r + dr;
    const nc = c + dc;
    return (
      nr >= 0 &&
      nr < state.townRows &&
      nc >= 0 &&
      nc < state.townCols &&
      state.townGrid[nr][nc].verified
    );
  });

  if (!adjacentVerified) {
    addPopup("Must border your linked town network!", x, y, "#fca5a5");
    return;
  }

  if (cell.hasMound) {
    cell.verified = true;
    cell.teethAnim = 1.4;
    state.teethChecksDone += 1;
    gain(15, 3);
    if (state.tutorial) state.tutorial.townChecked = true;
    sfx.playTeethTouch();
    spawnParticles(x, y, ["#fde047", "#fef3c7", "#f59e0b"], 14, 1.0);
    state.townRipples.push({ x, y, radius: 10, maxRadius: 260, alpha: 0.95 });
    addPopup("🦷 Teeth-Touch Match! Clan Linked!", x, y, "#fde047");
  } else {
    if (state.food < cc(10)) {
      addPopup(`Need ${cc(10)}🌾 to found a new mound!`, x, y, "#fca5a5");
      return;
    }
    state.food -= cc(10);
    cell.hasMound = true;
    cell.verified = true;
    cell.pop = 12;
    cell.teethAnim = 1.0;
    if (state.tutorial) state.tutorial.townChecked = true;
    sfx.playBuild();
    spawnParticles(x, y, ["#86efac", "#fde047"], 12, 0.9);
    addPopup(`🐹 New Mound Founded! (-${cc(10)}🌾)`, x, y, "#86efac");
  }
  updateTownPopulation();
  updateHUD();
  updateObjectivesUI();
  checkTutorialProgress();
}

const MAX_DIGGERS = 2;
function cycleDiggerRole() {
  if (!state || !state.running || state.paused) return;
  const foragers = state.dogs.filter((d) => d.role === "forager");
  const diggers = state.dogs.filter((d) => d.role === "digger");
  const cx = layout.width * 0.5,
    cy = layout.height - 60;

  if (diggers.length < MAX_DIGGERS && foragers.length > 1) {
    foragers[0].role = "digger";
    foragers[0].y = 2.5;
    addPopup(
      `👷 Auto-Diggers: ${diggers.length + 1}/${MAX_DIGGERS}`,
      cx,
      cy,
      "#fde047",
    );
  } else if (diggers.length > 0) {
    diggers.forEach((d) => {
      d.role = "forager";
    });
    addPopup("🌾 All Diggers back to Foraging (0)", cx, cy, "#a7f3d0");
  } else {
    addPopup("Need more family members first!", cx, cy, "#fca5a5");
  }
  updateHUD();
}
