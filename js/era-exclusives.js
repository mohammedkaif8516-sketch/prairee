// ============================================================================
// ERA-EXCLUSIVE THREATS & COUNTER-BUILDINGS (Exist ONLY in their assigned Era)
// Era 1: Dust Crust          <-> 🪣 Dew-Basin      (Surface, 10🌾 4🧱, max 2)
// Era 2: Silt Cave-In        <-> 🪵 Timber Brace   (Tunnel,  10🌾 6🧱, max 3)
// Era 3: Sky-Shear Static    <-> ⚡ Grounding Rod  (Surface, 35🌾 12🧱, max 1)
// Era 4: Eclipse Cinder-Soot <-> 🏮 Ash-Scrubber   (Row 1,   30🌾 10🧱, max 2)
// Era 5: Updraft Turbulence  <-> 🪁 Wind-Anchor    (Surface, 40🌾 15🧱, max 1)
// ============================================================================
(function installEraExclusives() {
  const ERA_TOOL_SPECS = {
    dewbasin: {
      era: 1,
      name: "Dew-Basin",
      icon: "🪣",
      kind: "surface",
      max: 2,
      cost: { food: 10, dirt: 4 },
      desc: "Collects morning dew and splashes nearby grass (4 cols) to dissolve Era 1 Dust Crust.",
    },
    timberbrace: {
      era: 2,
      name: "Timber Brace",
      icon: "🪵",
      kind: "tunnel",
      max: 3,
      cost: { food: 10, dirt: 6 },
      desc: "Reinforces a 3×3 tunnel zone around it so Era 2 Silt Cave-Ins cannot collapse those tiles.",
    },
    groundingrod: {
      era: 3,
      name: "Grounding Rod",
      icon: "⚡",
      kind: "surface",
      max: 1,
      cost: { food: 35, dirt: 12 },
      desc: "Absorbs Era 3 Sky-Shear Static surges across the prairie and converts each surge into +6🪙.",
    },
    ashscrubber: {
      era: 4,
      name: "Ash-Scrubber",
      icon: "🏮",
      kind: "row1",
      max: 2,
      cost: { food: 30, dirt: 10 },
      desc: "Filters Era 4 Eclipse Cinder-Soot from upper tunnels and converts scrubbed ash into +4🧱.",
    },
    windanchor: {
      era: 5,
      name: "Wind-Anchor",
      icon: "🪁",
      kind: "surface",
      max: 1,
      cost: { food: 40, dirt: 15 },
      desc: "Calms Era 5 Updraft Turbulence and pulls loose surface drops gently inward.",
    },
  };

  const getCost = (key) => {
    const base = ERA_TOOL_SPECS[key].cost;
    return {
      food: typeof cc === "function" ? cc(base.food) : base.food,
      dirt: typeof cc === "function" ? cc(base.dirt) : base.dirt,
    };
  };

  function ensureEraExclusives() {
    if (!state) return null;
    if (!state.eraExclusives) {
      state.eraExclusives = {
        clock: 0,
        // Era 1
        dewBasins: [], // { id, col, splashCd, splashFx }
        dustCols: {}, // col -> remaining sec
        dustTimer: 22,
        // Era 2
        timberBraces: [], // { id, r, c }
        rubbleTiles: [], // { r, c, age }
        caveInTimer: 26,
        // Era 3
        groundingRods: [], // { id, col, zapFx }
        staticTimer: 28,
        staticLeft: 0,
        // Era 4
        ashScrubbers: [], // { id, r, c, filterFx }
        sootCols: {}, // col -> remaining sec
        sootTimer: 26,
        // Era 5
        windAnchors: [], // { id, col, calmFx }
        updraftTimer: 24,
        updraftLeft: 0,
        updraftDir: 1,
        fx: [],
      };
    }
    const ex = state.eraExclusives;
    if (!Array.isArray(ex.dewBasins)) ex.dewBasins = [];
    if (!ex.dustCols) ex.dustCols = {};
    if (!Array.isArray(ex.timberBraces)) ex.timberBraces = [];
    if (!Array.isArray(ex.rubbleTiles)) ex.rubbleTiles = [];
    if (!Array.isArray(ex.groundingRods)) ex.groundingRods = [];
    if (!Array.isArray(ex.ashScrubbers)) ex.ashScrubbers = [];
    if (!ex.sootCols) ex.sootCols = {};
    if (!Array.isArray(ex.windAnchors)) ex.windAnchors = [];
    if (!Array.isArray(ex.fx)) ex.fx = [];
    return ex;
  }

  // ---------- Queries used by simulation & burrow ----------
  function hasTimberBraceAt(r, c) {
    const ex = ensureEraExclusives();
    return !!(ex && ex.timberBraces.some((b) => b.r === r && b.c === c));
  }
  function hasAshScrubberAt(r, c) {
    const ex = ensureEraExclusives();
    return !!(ex && ex.ashScrubbers.some((b) => b.r === r && b.c === c));
  }
  function hasSiltRubbleAt(r, c) {
    const ex = ensureEraExclusives();
    return !!(ex && ex.rubbleTiles.some((rb) => rb.r === r && rb.c === c));
  }
  function isTileBraced(r, c) {
    const ex = ensureEraExclusives();
    return !!(ex && ex.timberBraces.some((b) => Math.abs(b.r - r) <= 1 && Math.abs(b.c - c) <= ((b.lv || 1) >= 2 ? 2 : 1)));
  }
  function getEraDustSlowMult(col) {
    if (!state || (state.era || 1) !== 1) return 1;
    const ex = ensureEraExclusives();
    return ex && ex.dustCols[col] > 0 ? 0.6 : 1;
  }
  function getEraSootO2Drain() {
    if (!state || (state.era || 1) !== 4) return 0;
    const ex = ensureEraExclusives();
    if (!ex) return 0;
    const count = Object.values(ex.sootCols).filter((v) => v > 0).length;
    return count * 0.55;
  }
  function getEraUpdraftSlowMult() {
    if (!state || (state.era || 1) !== 5) return 1;
    const ex = ensureEraExclusives();
    return ex && ex.updraftLeft > 0 ? 0.72 : 1;
  }
  function isEraStaticActive() {
    if (!state || (state.era || 1) !== 3) return false;
    const ex = ensureEraExclusives();
    return !!(ex && ex.staticLeft > 0);
  }

  // ---------- Placement validation ----------
  function surfaceSlotFree(col) {
    if (col < 0 || col >= COLS) return false;
    if (state.grid?.[0]?.[col] === 1) return false;
    if ((state.entrances || []).some((e) => Math.abs(e.col - col) <= 0)) return false;
    const ex = ensureEraExclusives();
    if (ex.dewBasins.some((b) => b.col === col)) return false;
    if (ex.groundingRods.some((b) => b.col === col)) return false;
    if (ex.windAnchors.some((b) => b.col === col)) return false;
    return true;
  }

  function tunnelSlotFree(r, c, row1Only = false) {
    if (r < 1 || r >= ROWS || c < 0 || c >= COLS) return false;
    if (row1Only && r !== 1) return false;
    if (state.grid?.[r]?.[c] !== 1) return false;
    if (state.rooms?.[r]?.[c]) return false;
    if (state.talismans?.[r]?.[c]) return false;
    if (typeof hasThornGateAt === "function" && hasThornGateAt(r, c)) return false;
    if (typeof larderAtCell === "function" && larderAtCell(r, c)) return false;
    if (typeof hearthAtCell === "function" && hearthAtCell(r, c)) return false;
    if (hasTimberBraceAt(r, c) || hasAshScrubberAt(r, c) || hasSiltRubbleAt(r, c)) return false;
    return true;
  }

  function eraToolValidAt(tool, row, col, isSurface) {
    const spec = ERA_TOOL_SPECS[tool];
    if (!spec || !state || (state.era || 1) !== spec.era) return false;
    if (spec.kind === "surface") return isSurface && surfaceSlotFree(col);
    if (spec.kind === "row1") return !isSurface && tunnelSlotFree(row, col, true);
    return !isSurface && tunnelSlotFree(row, col, false);
  }

  function getEraBuildingCount(tool) {
    const ex = ensureEraExclusives();
    if (!ex) return 0;
    if (tool === "dewbasin") return ex.dewBasins.length;
    if (tool === "timberbrace") return ex.timberBraces.length;
    if (tool === "groundingrod") return ex.groundingRods.length;
    if (tool === "ashscrubber") return ex.ashScrubbers.length;
    if (tool === "windanchor") return ex.windAnchors.length;
    return 0;
  }

  function placeEraExclusive(tool, row, col, px, py) {
    const spec = ERA_TOOL_SPECS[tool];
    const ex = ensureEraExclusives();
    if (!spec || !ex) return false;

    if ((state.era || 1) !== spec.era) {
      addPopup(`${spec.icon} Only available in Era ${spec.era}!`, px, py, "#fca5a5");
      return false;
    }
    if (getEraBuildingCount(tool) >= spec.max) {
      addPopup(`Max ${spec.max} ${spec.name}${spec.max > 1 ? "s" : ""}!`, px, py, "#fca5a5");
      return false;
    }
    const isSurface = spec.kind === "surface";
    if (!eraToolValidAt(tool, row, col, isSurface)) {
      const hint =
        spec.kind === "surface"
          ? "Place on open surface grass (not on a hole)!"
          : spec.kind === "row1"
          ? "Place in an empty dug tunnel on Row 1 (just below surface)!"
          : "Place in an empty dug underground tunnel!";
      addPopup(hint, px, py, "#fca5a5");
      return false;
    }

    const cost = getCost(tool);
    if (state.food < cost.food || state.dirt < cost.dirt) {
      addPopup(`Need ${cost.food}🌾 & ${cost.dirt}🧱!`, px, py, "#fca5a5");
      return false;
    }

    state.food -= cost.food;
    state.dirt -= cost.dirt;

    if (tool === "dewbasin") {
      ex.dewBasins.push({ id: Math.random(), col, splashCd: 0.4, splashFx: 0 });
    } else if (tool === "timberbrace") {
      ex.timberBraces.push({ id: Math.random(), r: row, c: col });
    } else if (tool === "groundingrod") {
      ex.groundingRods.push({ id: Math.random(), col, zapFx: 0 });
    } else if (tool === "ashscrubber") {
      ex.ashScrubbers.push({ id: Math.random(), r: row, c: col, filterFx: 0 });
    } else if (tool === "windanchor") {
      ex.windAnchors.push({ id: Math.random(), col, calmFx: 0 });
    }

    if (typeof sfx !== "undefined" && sfx.playBuild) sfx.playBuild();
    if (typeof spawnParticles === "function") {
      spawnParticles(px, py, ["#fde047", "#67e8f9", "#86efac", "#ffffff"], 16, 0.9);
    }
    addPopup(`${spec.icon} ${spec.name} built!`, px, py - 12, "#86efac");

    if (state.tutorial && state.tutorial.active) {
      state.tutorial.eraBuilt = state.tutorial.eraBuilt || {};
      state.tutorial.eraBuilt[tool] = true;
      if (typeof checkTutorialProgress === "function") checkTutorialProgress();
    }
    if (typeof updateHUD === "function") updateHUD();
    return true;
  }

  // ---------- Practice Spawners for Interactive Tutorials ----------
  function triggerPracticeEraThreat(era) {
    const ex = ensureEraExclusives();
    if (!ex || !state) return;
    if (era === 1) {
      for (let c = 2; c <= 10; c++) {
        if (state.grid[0][c] === 0) ex.dustCols[c] = 35;
      }
      addPopup("🏜️ Dust Crust baked the grass! Place a 🪣 Dew-Basin", layout.width * 0.5, layout.surfaceHeight - 30, "#fdba74");
    } else if (era === 2) {
      ex.caveInTimer = 18;
    } else if (era === 3) {
      ex.staticLeft = 18;
      addPopup("⚡ Sky-Shear Static surge! Place ⚡ Grounding Rod", layout.width * 0.5, 48, "#a5f3fc");
    } else if (era === 4) {
      const ent = (state.entrances || [])[0];
      if (ent) ex.sootCols[ent.col] = 30;
      addPopup("🌫️ Eclipse Cinder-Soot! Place 🏮 Ash-Scrubber in Row 1", layout.width * 0.5, layout.surfaceHeight - 28, "#cbd5e1");
    } else if (era === 5) {
      ex.updraftLeft = 22;
      addPopup("💨 Updraft Turbulence! Place 🪁 Wind-Anchor", layout.width * 0.5, 48, "#bae6fd");
    }
  }

  // ---------- Era Retirement (Cleanly removes previous Era's exclusives + 50% refund) ----------
  function retireEraExclusives(oldEra) {
    const ex = ensureEraExclusives();
    if (!ex || !state) return;

    let refundFood = 0;
    let refundDirt = 0;
    let removedCount = 0;
    let removedName = "";

    const refundFor = (key, count) => {
      if (count <= 0) return;
      const c = getCost(key);
      refundFood += Math.floor(c.food / 2) * count;
      refundDirt += Math.floor(c.dirt / 2) * count;
      removedCount += count;
      removedName = ERA_TOOL_SPECS[key].name;
    };

    if (oldEra === 1) {
      ex.dewBasins.forEach((b) => {
        spawnParticles(layout.gridLeft + (b.col + 0.5) * layout.tileW, layout.surfaceHeight - 10, ["#fde047", "#67e8f9", "#ffffff"], 14, 0.9);
      });
      refundFor("dewbasin", ex.dewBasins.length);
      ex.dewBasins = [];
      ex.dustCols = {};
    } else if (oldEra === 2) {
      ex.timberBraces.forEach((b) => {
        spawnParticles(layout.gridLeft + (b.c + 0.5) * layout.tileW, layout.gridTop + (b.r + 0.5) * layout.tileH, ["#fde047", "#d97706", "#ffffff"], 14, 0.9);
      });
      refundFor("timberbrace", ex.timberBraces.length);
      ex.timberBraces = [];
      ex.rubbleTiles = [];
    } else if (oldEra === 3) {
      ex.groundingRods.forEach((b) => {
        spawnParticles(layout.gridLeft + (b.col + 0.5) * layout.tileW, layout.surfaceHeight - 16, ["#fde047", "#67e8f9", "#ffffff"], 16, 0.9);
      });
      refundFor("groundingrod", ex.groundingRods.length);
      ex.groundingRods = [];
      ex.staticLeft = 0;
    } else if (oldEra === 4) {
      ex.ashScrubbers.forEach((b) => {
        spawnParticles(layout.gridLeft + (b.c + 0.5) * layout.tileW, layout.gridTop + (b.r + 0.5) * layout.tileH, ["#fde047", "#cbd5e1", "#ffffff"], 14, 0.9);
      });
      refundFor("ashscrubber", ex.ashScrubbers.length);
      ex.ashScrubbers = [];
      ex.sootCols = {};
    } else if (oldEra === 5) {
      ex.windAnchors.forEach((b) => {
        spawnParticles(layout.gridLeft + (b.col + 0.5) * layout.tileW, layout.surfaceHeight - 14, ["#fde047", "#bae6fd", "#ffffff"], 16, 0.9);
      });
      refundFor("windanchor", ex.windAnchors.length);
      ex.windAnchors = [];
      ex.updraftLeft = 0;
    }

    // Reset tool if player was holding a retired Era tool
    if (ERA_TOOL_SPECS[state.tool] && ERA_TOOL_SPECS[state.tool].era === oldEra) {
      if (typeof selectTool === "function") selectTool("dig");
    }

    if (removedCount > 0) {
      state.food += refundFood;
      state.dirt += refundDirt;
      if (typeof toast === "function") {
        toast(`🏛️ Era ${oldEra} retired: ${removedCount}× ${removedName} dismantled (+${refundFood}🌾 +${refundDirt}🧱 refund).`, 4800);
      }
    }
  }

  // ---------- Main Update Loop ----------
  function updateEraExclusives(dt) {
    if (!state || !state.running || state.paused) return;
    const ex = ensureEraExclusives();
    if (!ex) return;
    dt = Math.min(dt, 0.1);
    ex.clock += dt;

    const era = state.era || 1;
    const inTut = !!(state.tutorial && state.tutorial.active);

    // Step transient FX
    ex.fx = ex.fx.filter((f) => {
      f.t += dt;
      return f.t < f.dur;
    });

    // ---- ERA 1: Dust Crust & Dew-Basins ----
    if (era === 1) {
      Object.keys(ex.dustCols).forEach((k) => {
        ex.dustCols[k] -= dt;
        if (ex.dustCols[k] <= 0) delete ex.dustCols[k];
      });

      if (!inTut && !state.isStorm) {
        ex.dustTimer -= dt;
        if (ex.dustTimer <= 0) {
          ex.dustTimer = 16 + Math.random() * 6;
          const startC = 1 + Math.floor(Math.random() * (COLS - 5));
          let added = 0;
          for (let c = startC; c < Math.min(COLS - 1, startC + 4); c++) {
            if (state.grid[0][c] === 0) {
              ex.dustCols[c] = 22;
              added++;
            }
          }
          if (added > 0) {
            addPopup("🏜️ Dry-Spell Dust Crust! Place 🪣 Dew-Basin", layout.gridLeft + (startC + 2) * layout.tileW, layout.surfaceHeight - 28, "#fdba74");
          }
        }
      }

      // Dew-Basins splash periodically (1–2 dusty cols per splash) so you see them actively working
      ex.dewBasins.forEach((b) => {
        b.splashFx = Math.max(0, (b.splashFx || 0) - dt * 1.4);
        b.splashCd = Math.max(0, (b.splashCd || 0) - dt);
        if (b.splashCd <= 0) {
          const reach = (b.lv || 1) >= 2 ? 6 : 4;
          const targets = Object.keys(ex.dustCols)
            .map(Number)
            .filter((c) => ex.dustCols[c] > 0 && Math.abs(c - b.col) <= reach)
            .sort((a, bCol) => Math.abs(a - b.col) - Math.abs(bCol - b.col));

          if (targets.length > 0) {
            const perSplash = (b.lv || 1) >= 2 ? 2 : 1;
            const batch = targets.slice(0, perSplash);
            b.splashCd = (b.lv || 1) >= 2 ? 2.2 : 3.2;
            b.splashFx = 1;
            const bx = layout.gridLeft + (b.col + 0.5) * layout.tileW;
            batch.forEach((c, idx) => {
              delete ex.dustCols[c];
              const tx = layout.gridLeft + (c + 0.5) * layout.tileW;
              ex.fx.push({ type: "dewArc", sx: bx, sy: layout.surfaceHeight - 12, tx, ty: layout.surfaceHeight - 5, t: 0, dur: 0.85, idx });
              if (typeof spawnParticles === "function") {
                spawnParticles(tx, layout.surfaceHeight - 6, ["#67e8f9", "#38bdf8", "#e0f2fe", "#86efac"], 10, 0.75);
              }
            });
            if (typeof sfx !== "undefined" && typeof sfx.playDewSplash === "function") sfx.playDewSplash();
            addPopup(`🪣 Dew splash cleared ${batch.length} crust!`, bx, layout.surfaceHeight - 30, "#67e8f9");
          }
        }
      });
    }

    // ---- ERA 2: Silt Cave-Ins & Timber Braces ----
    if (era === 2) {
      if (!inTut) {
        ex.caveInTimer -= dt;
        if (ex.caveInTimer <= 0) {
          ex.caveInTimer = 30 + Math.random() * 12;
          const cands = [];
          for (let r = 2; r <= 5; r++) {
            for (let c = 1; c < COLS - 1; c++) {
              if (state.grid[r][c] === 1 && !state.rooms[r][c] && !isTileBraced(r, c) && !hasSiltRubbleAt(r, c)) {
                cands.push({ r, c });
              }
            }
          }
          if (cands.length > 0 && ex.rubbleTiles.length < 3) {
            const pick = cands[Math.floor(Math.random() * cands.length)];
            ex.rubbleTiles.push({ r: pick.r, c: pick.c, age: 0 });
            const px = layout.gridLeft + (pick.c + 0.5) * layout.tileW;
            const py = layout.gridTop + (pick.r + 0.5) * layout.tileH;
            if (typeof sfx !== "undefined" && sfx.playDig) sfx.playDig();
            spawnParticles(px, py, ["#a8a29e", "#78350f", "#d97706"], 14, 0.9);
            addPopup("🪨 Silt Cave-In! Dig to clear or place 🪵 Timber Brace", px, py - 12, "#fdba74");
          }
        }
      }
      ex.rubbleTiles.forEach((rb) => (rb.age += dt));
    }

    // ---- ERA 3: Sky-Shear Static & Grounding Rod ----
    if (era === 3) {
      if (!inTut && ex.staticLeft <= 0) {
        ex.staticTimer -= dt;
        if (ex.staticTimer <= 0) {
          ex.staticTimer = 32 + Math.random() * 12;
          ex.staticLeft = 8.0;
          if (ex.groundingRods.length === 0) {
            addPopup("⚡ Sky-Shear Static scrambling surface! Build ⚡ Grounding Rod", layout.width * 0.5, 48, "#67e8f9");
          }
        }
      }

      if (ex.staticLeft > 0) {
        if (ex.groundingRods.length > 0) {
          const rod = ex.groundingRods[0];
          const rx = layout.gridLeft + (rod.col + 0.5) * layout.tileW;
          rod.zapFx = 1;
          ex.staticLeft = 0;
          const rodGold = (rod.lv || 1) >= 2 ? 9 : 6;
          state.gold = (state.gold || 0) + rodGold;
          if ((rod.lv || 1) >= 2) {
            (state.trees || []).forEach((tr) => { if (tr && typeof tr.magicPower === "number") tr.magicPower = Math.min(100, tr.magicPower + 5); });
          }
          ex.fx.push({ type: "staticBolt", x: rx, y: layout.surfaceHeight - 36, t: 0, dur: 0.75 });
          if (typeof sfx !== "undefined" && sfx.playMilestone) sfx.playMilestone();
          spawnParticles(rx, layout.surfaceHeight - 32, ["#67e8f9", "#fde047", "#ffffff"], 18, 0.95);
          addPopup("⚡ Grounding Rod absorbed Static! +6🪙", rx, layout.surfaceHeight - 48, "#fde047");
          if (typeof updateHUD === "function") updateHUD();
        } else {
          ex.staticLeft = Math.max(0, ex.staticLeft - dt);
        }
      }

      ex.groundingRods.forEach((r) => {
        r.zapFx = Math.max(0, (r.zapFx || 0) - dt * 1.4);
      });
    }

    // ---- ERA 4: Eclipse Cinder-Soot & Ash-Scrubbers ----
    if (era === 4) {
      Object.keys(ex.sootCols).forEach((k) => {
        ex.sootCols[k] -= dt;
        if (ex.sootCols[k] <= 0) delete ex.sootCols[k];
      });

      if (!inTut) {
        ex.sootTimer -= dt;
        if (ex.sootTimer <= 0) {
          ex.sootTimer = 28 + Math.random() * 12;
          const openEnts = (state.entrances || []).filter((e) => !e.plugged);
          if (openEnts.length > 0) {
            const pick = openEnts[Math.floor(Math.random() * openEnts.length)];
            ex.sootCols[pick.col] = 24;
            addPopup("🌫️ Eclipse Cinder-Soot on hole! Place 🏮 Ash-Scrubber (Row 1)", layout.gridLeft + (pick.col + 0.5) * layout.tileW, layout.surfaceHeight - 28, "#cbd5e1");
          }
        }
      }

      // Ash-Scrubbers filter Cinder-Soot within 5 cols and convert to +4🧱
      ex.ashScrubbers.forEach((sc) => {
        sc.filterFx = Math.max(0, (sc.filterFx || 0) - dt * 1.4);
        const scReach = (sc.lv || 1) >= 2 ? 7 : 5;
        const targetCol = Object.keys(ex.sootCols)
          .map(Number)
          .find((c) => ex.sootCols[c] > 0 && Math.abs(c - sc.c) <= scReach);
        if (targetCol !== undefined) {
          delete ex.sootCols[targetCol];
          sc.filterFx = 1;
          const gainDirt = typeof scaled === "function" ? scaled((sc.lv || 1) >= 2 ? 6 : 4) : ((sc.lv || 1) >= 2 ? 6 : 4);
          ex.fx.push({ type: "dewArc", sx: layout.gridLeft + (targetCol + 0.5) * layout.tileW, sy: layout.surfaceHeight - 6, tx: layout.gridLeft + (sc.c + 0.5) * layout.tileW, ty: layout.gridTop + (sc.r + 0.5) * layout.tileH, t: 0, dur: 0.7 });
          state.dirt += gainDirt;
          const sx = layout.gridLeft + (sc.c + 0.5) * layout.tileW;
          const sy = layout.gridTop + (sc.r + 0.5) * layout.tileH;
          if (typeof sfx !== "undefined" && sfx.playBuild) sfx.playBuild();
          spawnParticles(sx, sy, ["#cbd5e1", "#fde047", "#6ee7b7"], 14, 0.8);
          addPopup(`🏮 Soot scrubbed! +${gainDirt}🧱`, sx, sy - 12, "#6ee7b7");
          if (typeof updateHUD === "function") updateHUD();
        }
      });
    }

    // ---- ERA 5: Updraft Turbulence & Wind-Anchor ----
    if (era === 5) {
      if (!inTut && ex.updraftLeft <= 0) {
        ex.updraftTimer -= dt;
        if (ex.updraftTimer <= 0) {
          ex.updraftTimer = 28 + Math.random() * 12;
          ex.updraftLeft = 10;
          ex.updraftDir = Math.random() < 0.5 ? -1 : 1;
          if (ex.windAnchors.length === 0) {
            addPopup("💨 Updraft Turbulence! Build 🪁 Wind-Anchor", layout.width * 0.5, 48, "#bae6fd");
          }
        }
      }

      if (ex.updraftLeft > 0) {
        if (ex.windAnchors.length > 0) {
          const anc = ex.windAnchors[0];
          anc.calmFx = 1;
          ex.updraftLeft = 0;
          const ax = layout.gridLeft + (anc.col + 0.5) * layout.tileW;
          if (typeof sfx !== "undefined" && sfx.playBuild) sfx.playBuild();
          addPopup("🪁 Wind-Anchor calmed Updraft Turbulence!", ax, layout.surfaceHeight - 36, "#bae6fd");
        } else {
          ex.updraftLeft = Math.max(0, ex.updraftLeft - dt);
          // Push loose Phoenix gold boxes slightly during turbulence
          (state.goldBoxes || []).forEach((b) => {
            if (b && typeof b.x === "number") {
              b.x = Math.max(layout.gridLeft + 10, Math.min(layout.width - 10, b.x + ex.updraftDir * 18 * dt));
            }
          });
        }
      }

      ex.windAnchors.forEach((a) => {
        a.calmFx = Math.max(0, (a.calmFx || 0) - dt * 1.4);
      });
    }
  }

  // ---------- Rendering (Handcrafted Era-Exclusive Visuals) ----------
  function drawEraExclusives() {
    if (!state || state.view !== "burrow") return;
    const ex = ensureEraExclusives();
    if (!ex) return;
    const t = ex.clock;
    const tw = layout.tileW;
    const th = layout.tileH;
    const surfY = layout.surfaceHeight;
    const sf = typeof treeScale === "function" ? treeScale() : 1;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // ========================================================================
    // ERA 1: DRY-SPELL DUST CRUST & CARVED STONE DEW-BASIN
    // ========================================================================
    Object.keys(ex.dustCols).forEach((k) => {
      const c = Number(k);
      if (!(ex.dustCols[c] > 0)) return;
      const gx = layout.gridLeft + c * tw;
      const cx = gx + tw * 0.5;

      // Baked terracotta crust bed
      const crustG = ctx.createLinearGradient(0, surfY - 14, 0, surfY);
      crustG.addColorStop(0, "rgba(180, 83, 9, 0.12)");
      crustG.addColorStop(0.55, "rgba(217, 119, 6, 0.42)");
      crustG.addColorStop(1, "rgba(120, 53, 15, 0.72)");
      ctx.fillStyle = crustG;
      ctx.beginPath();
      ctx.roundRect(gx + 1, surfY - 13, tw - 2, 13, [4, 4, 0, 0]);
      ctx.fill();

      // Cracked parched earth fissure lines
      ctx.strokeStyle = "rgba(69, 26, 3, 0.85)";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(gx + 3, surfY - 3);
      ctx.lineTo(gx + tw * 0.34, surfY - 8);
      ctx.lineTo(gx + tw * 0.56, surfY - 5);
      ctx.lineTo(gx + tw * 0.82, surfY - 10);
      ctx.moveTo(gx + tw * 0.34, surfY - 8);
      ctx.lineTo(gx + tw * 0.25, surfY - 12);
      ctx.stroke();

      // Pale sun-baked rim highlight
      ctx.strokeStyle = "rgba(254, 240, 138, 0.45)";
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(gx + 4, surfY - 12);
      ctx.lineTo(gx + tw - 4, surfY - 12);
      ctx.stroke();

      // Rising dry dust motes
      for (let i = 0; i < 2; i++) {
        const u = (t * 0.55 + c * 0.31 + i * 0.5) % 1;
        const mx = cx + Math.sin(t * 2.5 + c + i * 2) * (tw * 0.28);
        const my = surfY - 6 - u * 18;
        ctx.fillStyle = `rgba(253, 230, 138, ${Math.sin(u * Math.PI) * 0.55})`;
        ctx.beginPath();
        ctx.arc(mx, my, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    ex.dewBasins.forEach((b) => {
      const cx = layout.gridLeft + (b.col + 0.5) * tw;
      const pulse = 0.85 + 0.15 * Math.sin(t * 3.2 + b.id * 5);

      ctx.save();
      ctx.translate(cx, surfY);

      // Soft ground shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
      ctx.beginPath();
      ctx.ellipse(0, 0.5, 16 * sf, 3.2 * sf, 0, 0, Math.PI * 2);
      ctx.fill();

      // Carved stone plinth base
      const baseG = ctx.createLinearGradient(-10 * sf, -6 * sf, 10 * sf, 0);
      baseG.addColorStop(0, "#78716c");
      baseG.addColorStop(1, "#292524");
      ctx.fillStyle = baseG;
      ctx.strokeStyle = "#1c1917";
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.roundRect(-9 * sf, -5 * sf, 18 * sf, 5 * sf, 2 * sf);
      ctx.fill();
      ctx.stroke();

      // Flared stone bowl exterior
      const bowlG = ctx.createLinearGradient(-14 * sf, -14 * sf, 14 * sf, -4 * sf);
      bowlG.addColorStop(0, "#d6d3d1");
      bowlG.addColorStop(0.5, "#78716c");
      bowlG.addColorStop(1, "#44403c");
      ctx.fillStyle = bowlG;
      ctx.beginPath();
      ctx.moveTo(-14.5 * sf, -11.5 * sf);
      ctx.quadraticCurveTo(-12 * sf, -4 * sf, -7 * sf, -4 * sf);
      ctx.lineTo(7 * sf, -4 * sf);
      ctx.quadraticCurveTo(12 * sf, -4 * sf, 14.5 * sf, -11.5 * sf);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Copper-accented rim
      ctx.fillStyle = "#b45309";
      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.ellipse(0, -11.5 * sf, 14.8 * sf, 4.4 * sf, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Shimmering dew water surface inside basin
      const watG = ctx.createRadialGradient(-3 * sf, -12 * sf, 1, 0, -11.5 * sf, 12 * sf);
      watG.addColorStop(0, b.splashFx > 0 ? "#ffffff" : "#e0f2fe");
      watG.addColorStop(0.45, "#38bdf8");
      watG.addColorStop(1, "#0369a1");
      ctx.fillStyle = watG;
      ctx.beginPath();
      ctx.ellipse(0, -11.5 * sf, 12.2 * sf, 3.2 * sf, 0, 0, Math.PI * 2);
      ctx.fill();

      // Animated water ripple ring
      const rip = (t * 0.7 + b.id) % 1;
      ctx.strokeStyle = `rgba(224, 242, 254, ${(1 - rip) * 0.75})`;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.ellipse(0, -11.5 * sf, (2 + rip * 9) * sf, (0.7 + rip * 2.1) * sf, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Tiny morning dew aura when splashing
      if (b.splashFx > 0) {
        const sg = ctx.createRadialGradient(0, -12 * sf, 2, 0, -12 * sf, 22 * sf);
        sg.addColorStop(0, `rgba(103, 232, 249, ${0.35 * b.splashFx * pulse})`);
        sg.addColorStop(1, "rgba(103, 232, 249, 0)");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(0, -12 * sf, 22 * sf, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    // ========================================================================
    // ERA 2: SILT CAVE-IN RUBBLE & OAK TIMBER BRACE
    // ========================================================================
    ex.timberBraces.forEach((b) => {
      const tx = layout.gridLeft + b.c * tw;
      const ty = layout.gridTop + b.r * th;

      ctx.save();
      // Subtle 3x3 structural stability aura
      ctx.strokeStyle = "rgba(251, 191, 36, 0.14)";
      ctx.lineWidth = 1.1;
      ctx.setLineDash([4, 5]);
      ctx.strokeRect(tx - tw + 2, ty - th + 2, tw * 3 - 4, th * 3 - 4);
      ctx.setLineDash([]);

      // Heavy hand-hewn oak posts (left & right) + top lintel beam
      const postW = Math.max(4.5, tw * 0.14);
      const beamH = Math.max(4.5, th * 0.15);
      const woodG = ctx.createLinearGradient(tx, ty, tx + tw, ty + th);
      woodG.addColorStop(0, "#b45309");
      woodG.addColorStop(0.5, "#78350f");
      woodG.addColorStop(1, "#451a03");

      ctx.fillStyle = woodG;
      ctx.strokeStyle = "#1c0d04";
      ctx.lineWidth = 1.0;

      // Left & right vertical posts
      ctx.fillRect(tx + 2, ty + 3, postW, th - 5);
      ctx.strokeRect(tx + 2, ty + 3, postW, th - 5);
      ctx.fillRect(tx + tw - postW - 2, ty + 3, postW, th - 5);
      ctx.strokeRect(tx + tw - postW - 2, ty + 3, postW, th - 5);

      // Top horizontal lintel beam
      ctx.fillRect(tx + 1.5, ty + 2, tw - 3, beamH);
      ctx.strokeRect(tx + 1.5, ty + 2, tw - 3, beamH);

      // Angled knee-braces supporting the corners
      ctx.strokeStyle = "#92400e";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(tx + postW + 1, ty + beamH + 9);
      ctx.lineTo(tx + postW + 9, ty + beamH + 1);
      ctx.moveTo(tx + tw - postW - 1, ty + beamH + 9);
      ctx.lineTo(tx + tw - postW - 9, ty + beamH + 1);
      ctx.stroke();

      // Iron corner brackets & brass rivets
      ctx.fillStyle = "#292524";
      ctx.fillRect(tx + 2, ty + 2, postW + 1, beamH + 1);
      ctx.fillRect(tx + tw - postW - 3, ty + 2, postW + 1, beamH + 1);
      ctx.fillStyle = "#fde68a";
      ctx.beginPath();
      ctx.arc(tx + 2 + postW * 0.5, ty + 2 + beamH * 0.5, 1.2, 0, Math.PI * 2);
      ctx.arc(tx + tw - 2 - postW * 0.5, ty + 2 + beamH * 0.5, 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    ex.rubbleTiles.forEach((rb) => {
      const cx = layout.gridLeft + (rb.c + 0.5) * tw;
      const cy = layout.gridTop + (rb.r + 0.5) * th;
      const rx = Math.min(tw, th) * 0.38;

      ctx.save();
      ctx.translate(cx, cy);

      // Dust cloud backdrop
      const dg = ctx.createRadialGradient(0, 2, 2, 0, 2, rx * 1.35);
      dg.addColorStop(0, "rgba(120, 53, 15, 0.55)");
      dg.addColorStop(1, "rgba(28, 25, 23, 0)");
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.arc(0, 2, rx * 1.35, 0, Math.PI * 2);
      ctx.fill();

      // Layered angular boulders
      const rocks = [
        { x: -rx * 0.42, y: rx * 0.28, r: rx * 0.48, c1: "#a8a29e", c2: "#44403c" },
        { x: rx * 0.4, y: rx * 0.32, r: rx * 0.44, c1: "#78716c", c2: "#292524" },
        { x: 0, y: -rx * 0.14, r: rx * 0.52, c1: "#d6d3d1", c2: "#57534e" },
      ];
      rocks.forEach((rk) => {
        const rg = ctx.createRadialGradient(rk.x - 2, rk.y - 2, 1, rk.x, rk.y, rk.r);
        rg.addColorStop(0, rk.c1);
        rg.addColorStop(1, rk.c2);
        ctx.fillStyle = rg;
        ctx.strokeStyle = "#1c1917";
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.arc(rk.x, rk.y, rk.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      // Clear engraved badge
      ctx.fillStyle = "rgba(20, 14, 10, 0.88)";
      ctx.strokeStyle = "#fb923c";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.roundRect(-16, -rx - 7, 32, 11, 4);
      ctx.fill();
      ctx.stroke();
      ctx.font = "900 7.5px Nunito, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fde68a";
      ctx.fillText("⛏️ DIG", 0, -rx + 1);
      ctx.restore();
    });

    // ========================================================================
    // ERA 3: SKY-SHEAR STATIC & COPPER GROUNDING ROD
    // ========================================================================
    if (ex.staticLeft > 0) {
      const flicker = 0.55 + 0.45 * Math.sin(t * 26);
      ctx.save();
      // Ionized sky-band tint
      const stG = ctx.createLinearGradient(0, 0, 0, surfY * 0.65);
      stG.addColorStop(0, `rgba(56, 189, 248, ${0.16 * flicker})`);
      stG.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = stG;
      ctx.fillRect(0, 0, layout.width, surfY * 0.65);

      // Multi-layered crackling teal & violet shear arcs
      for (let i = 0; i < 3; i++) {
        const y0 = 14 + i * 22;
        ctx.strokeStyle = i % 2 === 0 ? `rgba(103, 232, 249, ${0.55 * flicker})` : `rgba(192, 132, 252, ${0.45 * flicker})`;
        ctx.lineWidth = i === 1 ? 2.1 : 1.3;
        ctx.beginPath();
        ctx.moveTo(0, y0);
        for (let x = 0; x <= layout.width; x += 28) {
          const j = Math.sin(x * 0.09 + t * 22 + i * 3) * 6;
          ctx.lineTo(x, y0 + j);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    ex.groundingRods.forEach((r) => {
      const cx = layout.gridLeft + (r.col + 0.5) * tw;
      const rodH = 44 * sf;

      ctx.save();
      ctx.translate(cx, surfY);

      // Grounding stone collar & copper earth-plate
      ctx.fillStyle = "#334155";
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.roundRect(-9 * sf, -5 * sf, 18 * sf, 5 * sf, 2 * sf);
      ctx.fill();
      ctx.stroke();

      // Tapered wrought-iron & copper spire
      const spireG = ctx.createLinearGradient(-3 * sf, 0, 3 * sf, -rodH);
      spireG.addColorStop(0, "#475569");
      spireG.addColorStop(0.55, "#b45309");
      spireG.addColorStop(1, "#fde68a");
      ctx.fillStyle = spireG;
      ctx.beginPath();
      ctx.moveTo(-3.2 * sf, -4 * sf);
      ctx.lineTo(3.2 * sf, -4 * sf);
      ctx.lineTo(1.1 * sf, -rodH);
      ctx.lineTo(-1.1 * sf, -rodH);
      ctx.closePath();
      ctx.fill();

      // 3 brass insulator coils along the mast
      [0.34, 0.56, 0.76].forEach((frac, idx) => {
        const ry = -rodH * frac;
        const rw = (6.8 - idx * 1.1) * sf;
        ctx.fillStyle = r.zapFx > 0 ? "#fde047" : "#d97706";
        ctx.strokeStyle = "#451a03";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.roundRect(-rw, ry - 1.5 * sf, rw * 2, 3 * sf, 1.5 * sf);
        ctx.fill();
        ctx.stroke();
      });

      // Corona collector orb at apex
      const orbY = -rodH - 3 * sf;
      const orbR = (10 + r.zapFx * 12) * sf;
      const aura = ctx.createRadialGradient(0, orbY, 1, 0, orbY, orbR);
      aura.addColorStop(0, "rgba(255, 255, 255, 0.85)");
      aura.addColorStop(0.45, r.zapFx > 0 ? "rgba(253, 224, 71, 0.55)" : "rgba(103, 232, 249, 0.35)");
      aura.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, orbY, orbR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = r.zapFx > 0 ? "#fef08a" : "#67e8f9";
      ctx.strokeStyle = "#082f49";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(0, orbY, 3.6 * sf, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });

    // ========================================================================
    // ERA 4: ECLIPSE CINDER-SOOT & BRASS ASH-SCRUBBER
    // ========================================================================
    Object.keys(ex.sootCols).forEach((k) => {
      const c = Number(k);
      if (!(ex.sootCols[c] > 0)) return;
      const cx = layout.gridLeft + (c + 0.5) * tw;

      // Billowing layered charcoal-violet soot clouds
      for (let i = 0; i < 3; i++) {
        const u = (t * 0.45 + i * 0.33 + c * 0.2) % 1;
        const sx = cx + Math.sin(t * 2.2 + i * 2) * 9;
        const sy = surfY - 5 - u * 26;
        const sr = 10 + u * 12;
        const sg = ctx.createRadialGradient(sx, sy, 1, sx, sy, sr);
        sg.addColorStop(0, `rgba(24, 24, 27, ${(1 - u) * 0.82})`);
        sg.addColorStop(0.6, `rgba(88, 28, 135, ${(1 - u) * 0.35})`);
        sg.addColorStop(1, "rgba(24, 24, 27, 0)");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      // Glowing ember flecks inside the soot
      const eu = (t * 0.9 + c) % 1;
      ctx.fillStyle = `rgba(251, 146, 60, ${Math.sin(eu * Math.PI) * 0.9})`;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(t * 4 + c) * 7, surfY - 6 - eu * 20, 1.4, 0, Math.PI * 2);
      ctx.fill();
    });

    ex.ashScrubbers.forEach((sc) => {
      const cx = layout.gridLeft + (sc.c + 0.5) * tw;
      const cy = layout.gridTop + (sc.r + 0.5) * th;
      const rad = Math.min(tw, th) * 0.38;

      ctx.save();
      ctx.translate(cx, cy);

      // Brass-and-slate filter housing
      const hg = ctx.createLinearGradient(-rad, -rad, rad, rad);
      hg.addColorStop(0, "#334155");
      hg.addColorStop(1, "#0f172a");
      ctx.fillStyle = hg;
      ctx.strokeStyle = sc.filterFx > 0 ? "#6ee7b7" : "#b45309";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-rad, -rad, rad * 2, rad * 2, 5);
      ctx.fill();
      ctx.stroke();

      // Inner intake chamber & spinning brass turbine vanes
      ctx.fillStyle = "#090d16";
      ctx.beginPath();
      ctx.arc(0, 0, rad * 0.68, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.rotate(t * (sc.filterFx > 0 ? 7.5 : 2.6));
      ctx.strokeStyle = sc.filterFx > 0 ? "#6ee7b7" : "#f59e0b";
      ctx.lineWidth = 1.7;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(rad * 0.35, -rad * 0.22, rad * 0.58, 0);
        ctx.stroke();
      }
      ctx.restore();

      // Center indicator jewel
      ctx.fillStyle = sc.filterFx > 0 ? "#a7f3d0" : "#fde68a";
      ctx.beginPath();
      ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // ========================================================================
    // ERA 5: UPDRAFT TURBULENCE & WINGED WIND-ANCHOR
    // ========================================================================
    if (ex.updraftLeft > 0) {
      ctx.save();
      for (let i = 0; i < 6; i++) {
        const yBase = 18 + i * 19;
        const x0 = ((t * 170 * ex.updraftDir + i * 155) % (layout.width + 100) + (layout.width + 100)) % (layout.width + 100) - 50;
        const wg = ctx.createLinearGradient(x0, yBase, x0 + 48 * ex.updraftDir, yBase - 12);
        wg.addColorStop(0, "rgba(186, 230, 253, 0)");
        wg.addColorStop(0.5, "rgba(186, 230, 253, 0.55)");
        wg.addColorStop(1, "rgba(224, 242, 254, 0)");
        ctx.strokeStyle = wg;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(x0, yBase);
        ctx.quadraticCurveTo(x0 + 24 * ex.updraftDir, yBase - 12, x0 + 48 * ex.updraftDir, yBase - 6);
        ctx.stroke();
      }
      ctx.restore();
    }

    ex.windAnchors.forEach((a) => {
      const cx = layout.gridLeft + (a.col + 0.5) * tw;
      const sway = Math.sin(t * 2.8 + a.id * 4) * 5 * sf;
      const kiteX = sway;
      const kiteY = -36 * sf + Math.cos(t * 3.4 + a.id) * 2 * sf;

      ctx.save();
      ctx.translate(cx, surfY);

      // Calming wind-ward ring when active
      if (a.calmFx > 0) {
        ctx.strokeStyle = `rgba(186, 230, 253, ${a.calmFx * 0.8})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(kiteX, kiteY, (16 + (1 - a.calmFx) * 24) * sf, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Heavy stone mooring plinth
      ctx.fillStyle = "#475569";
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.roundRect(-8 * sf, -6 * sf, 16 * sf, 6 * sf, 2 * sf);
      ctx.fill();
      ctx.stroke();

      // Taut braided tether line
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(0, -6 * sf);
      ctx.quadraticCurveTo(kiteX * 0.4, -20 * sf, kiteX, kiteY + 8 * sf);
      ctx.stroke();

      // Fluttering ribbon tail
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(kiteX, kiteY + 9 * sf);
      ctx.quadraticCurveTo(kiteX - 6 * sf + Math.sin(t * 7) * 3, kiteY + 15 * sf, kiteX - 2 * sf + Math.cos(t * 6) * 4, kiteY + 21 * sf);
      ctx.stroke();

      // Detailed diamond wind-kite sail
      ctx.save();
      ctx.translate(kiteX, kiteY);
      ctx.rotate(sway * 0.03);
      const kg = ctx.createLinearGradient(-10 * sf, -10 * sf, 10 * sf, 10 * sf);
      kg.addColorStop(0, "#e0f2fe");
      kg.addColorStop(0.5, a.calmFx > 0 ? "#fde047" : "#38bdf8");
      kg.addColorStop(1, "#0284c7");
      ctx.fillStyle = kg;
      ctx.strokeStyle = "#082f49";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, -11 * sf);
      ctx.lineTo(10 * sf, 0);
      ctx.lineTo(0, 10 * sf);
      ctx.lineTo(-10 * sf, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cross-spars & brass center boss
      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(0, -10 * sf);
      ctx.lineTo(0, 9 * sf);
      ctx.moveTo(-9 * sf, 0);
      ctx.lineTo(9 * sf, 0);
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    });

    // ========================================================================
    // TRANSIENT ARCS & LIGHTNING DISCHARGE FX
    // ========================================================================
    ex.fx.forEach((f) => {
      const p = Math.min(1, f.t / f.dur);
      const fade = 1 - p;
      ctx.save();
      ctx.globalAlpha = fade;
      if (f.type === "dewArc") {
        const cx = (f.sx + f.tx) * 0.5;
        const cy = Math.min(f.sy, f.ty) - 32;
        // Soft arching water stream
        ctx.strokeStyle = "rgba(56, 189, 248, 0.42)";
        ctx.lineWidth = 5.5 * fade;
        ctx.beginPath();
        ctx.moveTo(f.sx, f.sy);
        ctx.quadraticCurveTo(cx, cy, f.tx, f.ty);
        ctx.stroke();
        ctx.strokeStyle = "#e0f2fe";
        ctx.lineWidth = 1.9 * fade;
        ctx.stroke();
        // Travelling water droplet along the arc
        const u = Math.min(1, p * 1.35);
        const iu = 1 - u;
        const dx = iu * iu * f.sx + 2 * iu * u * cx + u * u * f.tx;
        const dy = iu * iu * f.sy + 2 * iu * u * cy + u * u * f.ty;
        ctx.fillStyle = "#bae6fd";
        ctx.beginPath();
        ctx.arc(dx, dy, 3.2, 0, Math.PI * 2);
        ctx.fill();
        // Landing splash ring dissolving the crust
        if (p > 0.35) {
          const sp = (p - 0.35) / 0.65;
          ctx.strokeStyle = "#67e8f9";
          ctx.lineWidth = 2.0 * (1 - sp);
          ctx.beginPath();
          ctx.ellipse(f.tx, f.ty, 5 + sp * 18, 2 + sp * 5, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (f.type === "staticBolt") {
        const pts = [
          [f.x, 0],
          [f.x - 10, f.y * 0.32],
          [f.x + 8, f.y * 0.62],
          [f.x - 5, f.y * 0.82],
          [f.x, f.y],
        ];
        [
          [7 * fade, "rgba(103, 232, 249, 0.45)"],
          [3.2 * fade, "#fde047"],
          [1.4 * fade, "#ffffff"],
        ].forEach(([lw, col]) => {
          ctx.strokeStyle = col;
          ctx.lineWidth = lw;
          ctx.beginPath();
          pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
          ctx.stroke();
        });
        ctx.strokeStyle = "#67e8f9";
        ctx.lineWidth = 2 * fade;
        ctx.beginPath();
        ctx.ellipse(f.x, surfY - 2, 8 + p * 26, 3 + p * 6, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    });

    ctx.restore();
  }

  // ---------- Capture Input: Place Era-Exclusive Buildings & Clear Silt Rubble ----------
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (!state || !state.running || state.paused || state.view !== "burrow") return;
      if (typeof canvas === "undefined" || e.target !== canvas || e.button > 0) return;

      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const col = Math.floor((x - layout.gridLeft) / layout.tileW);
      const row = Math.floor((y - layout.gridTop) / layout.tileH);
      const isSurface = y < layout.surfaceHeight + 6;

      // 1. Digging Silt Rubble clears it cleanly
      if (!isSurface && state.tool === "dig" && hasSiltRubbleAt(row, col)) {
        const ex = ensureEraExclusives();
        ex.rubbleTiles = ex.rubbleTiles.filter((rb) => !(rb.r === row && rb.c === col));
        state.dirt += 1;
        if (typeof sfx !== "undefined" && sfx.playDig) sfx.playDig();
        spawnParticles(x, y, ["#a8a29e", "#fde047", "#78350f"], 12, 0.8);
        addPopup("⛏️ Rubble cleared (+1🧱)", x, y - 10, "#fde68a");
        if (typeof updateHUD === "function") updateHUD();
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }

      // 2. Placing an active Era-exclusive building tool
      if (ERA_TOOL_SPECS[state.tool]) {
        e.preventDefault();
        e.stopImmediatePropagation();
        placeEraExclusive(state.tool, row, col, x, y);
      }
    },
    true
  );

  function eraExclusiveAtClient(clientX, clientY) {
    if (!state || state.view !== "burrow") return null;
    const ex = ensureEraExclusives();
    if (!ex) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    // Surface buildings (Dew-Basin, Grounding Rod, Wind-Anchor)
    if (y > layout.surfaceHeight - 52 && y < layout.surfaceHeight + 10) {
      const db = ex.dewBasins.find((b) => Math.abs(x - (layout.gridLeft + (b.col + 0.5) * layout.tileW)) < 22);
      if (db) return { type: "dewbasin", obj: db, listKey: "dewBasins", px: layout.gridLeft + (db.col + 0.5) * layout.tileW, py: layout.surfaceHeight - 16 };
      const gr = ex.groundingRods.find((b) => Math.abs(x - (layout.gridLeft + (b.col + 0.5) * layout.tileW)) < 22);
      if (gr) return { type: "groundingrod", obj: gr, listKey: "groundingRods", px: layout.gridLeft + (gr.col + 0.5) * layout.tileW, py: layout.surfaceHeight - 24 };
      const wa = ex.windAnchors.find((b) => Math.abs(x - (layout.gridLeft + (b.col + 0.5) * layout.tileW)) < 22);
      if (wa) return { type: "windanchor", obj: wa, listKey: "windAnchors", px: layout.gridLeft + (wa.col + 0.5) * layout.tileW, py: layout.surfaceHeight - 24 };
    }

    // Underground buildings (Timber Brace, Ash-Scrubber)
    if (typeof burrowCellAt === "function") {
      const cell = burrowCellAt(clientX, clientY);
      if (cell) {
        const tb = ex.timberBraces.find((b) => b.r === cell.row && b.c === cell.col);
        if (tb) return { type: "timberbrace", obj: tb, listKey: "timberBraces", px: layout.gridLeft + (tb.c + 0.5) * layout.tileW, py: layout.gridTop + (tb.r + 0.5) * layout.tileH };
        const as = ex.ashScrubbers.find((b) => b.r === cell.row && b.c === cell.col);
        if (as) return { type: "ashscrubber", obj: as, listKey: "ashScrubbers", px: layout.gridLeft + (as.c + 0.5) * layout.tileW, py: layout.gridTop + (as.r + 0.5) * layout.tileH };
      }
    }
    return null;
  }

  function openEraExclusiveMenu(clientX, clientY, hit) {
    if (!state || !state.running || state.paused || !hit) return false;
    const menu = document.getElementById("room-menu");
    if (!menu) return false;
    const spec = ERA_TOOL_SPECS[hit.type];
    const c = getCost(hit.type);
    const rf = Math.floor(c.food / 2), rd = Math.floor(c.dirt / 2);
    const lv = hit.obj.lv || 1;
    const upgHtml =
      lv < 2 && typeof formatUpgradeBtnLabel === "function"
        ? `<button type="button" id="rm-upgrade">${formatUpgradeBtnLabel(hit.type)}</button>`
        : '<div class="rm-sub" style="color:#fde047">⭐ Max Level (Lv.2)</div>';

    menu.innerHTML = `<div class="rm-title">${spec.icon} ${spec.name} (Lv.${lv})</div>
      <div class="rm-sub">Era ${spec.era} Exclusive. ${spec.desc} Retires with a 50% refund when Era ${spec.era + 1} begins.</div>
      ${upgHtml}
      <button type="button" class="rm-cancel" id="rm-remove">🗑️ Remove ${spec.name} (+${rf}🌾 +${rd}🧱)</button>
      <button type="button" class="rm-cancel" id="rm-cancel">Close</button>`;
    menu.classList.add("show");

    const mw = menu.offsetWidth || 215, mh = menu.offsetHeight || 140;
    menu.style.left = Math.max(8, Math.min(window.innerWidth - mw - 8, clientX - mw / 2)) + "px";
    menu.style.top = Math.max(8, Math.min(window.innerHeight - mh - 8, clientY - mh - 12 < 8 ? clientY + 12 : clientY - mh - 12)) + "px";

    document.getElementById("rm-cancel")?.addEventListener("click", () => { if (typeof closeRoomMenu === "function") closeRoomMenu(); });
    document.getElementById("rm-upgrade")?.addEventListener("click", () => {
      if (typeof upgradeObjectBuilding === "function") {
        upgradeObjectBuilding(hit.obj, hit.type, spec.name, hit.px, hit.py);
      }
    });
    const rmBtn = document.getElementById("rm-remove");
    let armed = false;
    rmBtn?.addEventListener("click", () => {
      if (!armed) {
        armed = true;
        rmBtn.textContent = "⚠️ Tap again to confirm removal";
        rmBtn.style.borderColor = "#ef4444"; rmBtn.style.color = "#fecaca";
        return;
      }
      if (typeof closeRoomMenu === "function") closeRoomMenu();
      const ex = ensureEraExclusives();
      ex[hit.listKey] = ex[hit.listKey].filter((b) => b !== hit.obj);
      state.food += rf; state.dirt += rd;
      if (typeof sfx !== "undefined" && typeof sfx.playBuild === "function") sfx.playBuild();
      addPopup(`Removed ${spec.icon} (+${rf}🌾 +${rd}🧱)`, hit.px, hit.py - 12, "#fde68a");
      if (typeof updateHUD === "function") updateHUD();
    });
    return true;
  }

  let _eraLpTimer = null;
  window.addEventListener("contextmenu", (e) => {
    if (typeof canvas === "undefined" || e.target !== canvas) return;
    const hit = eraExclusiveAtClient(e.clientX, e.clientY);
    if (!hit) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    openEraExclusiveMenu(e.clientX, e.clientY, hit);
  }, true);

  window.addEventListener("pointerdown", (e) => {
    clearTimeout(_eraLpTimer);
    if (typeof canvas === "undefined" || e.target !== canvas || e.pointerType !== "touch" || e.button > 0) return;
    const hit = eraExclusiveAtClient(e.clientX, e.clientY);
    if (!hit) return;
    const lx = e.clientX, ly = e.clientY;
    _eraLpTimer = setTimeout(() => { openEraExclusiveMenu(lx, ly, hit); }, 500);
  }, true);
  window.addEventListener("pointermove", () => clearTimeout(_eraLpTimer), true);
  window.addEventListener("pointerup", () => clearTimeout(_eraLpTimer), true);

  window.ERA_TOOL_SPECS = ERA_TOOL_SPECS;
  window.ensureEraExclusives = ensureEraExclusives;
  window.getEraBuildingCount = getEraBuildingCount;
  window.eraToolValidAt = eraToolValidAt;
  window.hasTimberBraceAt = hasTimberBraceAt;
  window.hasAshScrubberAt = hasAshScrubberAt;
  window.hasSiltRubbleAt = hasSiltRubbleAt;
  window.getEraDustSlowMult = getEraDustSlowMult;
  window.getEraSootO2Drain = getEraSootO2Drain;
  window.getEraUpdraftSlowMult = getEraUpdraftSlowMult;
  window.isEraStaticActive = isEraStaticActive;
  window.triggerPracticeEraThreat = triggerPracticeEraThreat;
  window.retireEraExclusives = retireEraExclusives;
  window.updateEraExclusives = updateEraExclusives;
  window.drawEraExclusives = drawEraExclusives;
})();
// ============================================================================
// TIMBER BRACE PROTECTED ZONE VISUAL (3x3 at Lv.1, 5x3 at Lv.2)
// ============================================================================
(function installTimberBraceZoneVisual() {
  const origDraw = window.drawEraExclusives;
  if (typeof origDraw !== "function") return;

  function drawTimberBraceZones() {
    if (!state || state.view !== "burrow") return;
    const ex = state.eraExclusives;
    if (!ex || !Array.isArray(ex.timberBraces) || ex.timberBraces.length === 0) return;

    const tw = layout.tileW;
    const th = layout.tileH;
    const now = performance.now() / 1000;

    ex.timberBraces.forEach((b, idx) => {
      const isLv2 = (b.lv || 1) >= 2;
      const reachX = isLv2 ? 2 : 1;
      const reachY = 1;
      const r0 = Math.max(1, b.r - reachY);
      const r1 = Math.min(ROWS - 1, b.r + reachY);
      const c0 = Math.max(0, b.c - reachX);
      const c1 = Math.min(COLS - 1, b.c + reachX);

      const pulse = 0.78 + 0.22 * Math.sin(now * 2.8 + idx);
      const strokeCol = isLv2 ? `rgba(253, 224, 71, ${0.62 * pulse})` : `rgba(245, 158, 11, ${0.52 * pulse})`;
      const tileFill = isLv2 ? "rgba(253, 224, 71, 0.11)" : "rgba(217, 119, 6, 0.11)";

      ctx.save();

      // Highlight each protected dug tile inside the zone
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          if (state.grid?.[r]?.[c] !== 1) continue;
          const x = layout.gridLeft + c * tw;
          const y = layout.gridTop + r * th;
          ctx.fillStyle = tileFill;
          ctx.fillRect(x + 1, y + 1, tw - 2, th - 2);

          // Tiny corner bracket ticks on reinforced dug tiles
          ctx.strokeStyle = strokeCol;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x + 3, y + 8); ctx.lineTo(x + 3, y + 3); ctx.lineTo(x + 8, y + 3);
          ctx.moveTo(x + tw - 8, y + th - 3); ctx.lineTo(x + tw - 3, y + th - 3); ctx.lineTo(x + tw - 3, y + th - 8);
          ctx.stroke();
        }
      }

      // Outer dashed perimeter showing full 3x3 or 5x3 coverage
      const zx = layout.gridLeft + c0 * tw;
      const zy = layout.gridTop + r0 * th;
      const zw = (c1 - c0 + 1) * tw;
      const zh = (r1 - r0 + 1) * th;

      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(zx + 1.5, zy + 1.5, zw - 3, zh - 3);
      ctx.setLineDash([]);

      // Small coverage tag at top-center of the protected zone
      const tag = isLv2 ? "🛡️ 5×3 BRACED" : "🛡️ 3×3 BRACED";
      ctx.font = "800 8px Nunito, sans-serif";
      const tagW = ctx.measureText(tag).width + 8;
      const tx = zx + zw * 0.5;
      const ty = zy + 1;
      ctx.fillStyle = "rgba(24, 16, 8, 0.82)";
      ctx.beginPath();
      ctx.roundRect(tx - tagW * 0.5, ty - 6, tagW, 11, 4);
      ctx.fill();
      ctx.fillStyle = isLv2 ? "#fde047" : "#fcd34d";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(tag, tx, ty - 0.5);

      ctx.restore();
    });
  }

  window.drawEraExclusives = function wrappedDrawEraExclusives() {
    drawTimberBraceZones();
    return origDraw.apply(this, arguments);
  };
})();

// ============================================================================
// DRAG & DROP FOR ALL 5 ERA-EXCLUSIVE BUILDINGS (SURFACE & UNDERGROUND)
// ============================================================================
(function installEraExclusiveDragDrop() {
  let pending = null;
  const isCanvas = (e) => typeof canvas !== "undefined" && e.target === canvas;

  function findEraBuildingAt(clientX, clientY) {
    if (!state || state.view !== "burrow" || !state.eraExclusives) return null;
    const ex = state.eraExclusives;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    // Surface buildings
    if (y > layout.surfaceHeight - 52 && y < layout.surfaceHeight + 10) {
      const db = (ex.dewBasins || []).find((b) => Math.abs(x - (layout.gridLeft + (b.col + 0.5) * layout.tileW)) < 22);
      if (db) return { type: "dewbasin", obj: db, isSurface: true };
      const gr = (ex.groundingRods || []).find((b) => Math.abs(x - (layout.gridLeft + (b.col + 0.5) * layout.tileW)) < 22);
      if (gr) return { type: "groundingrod", obj: gr, isSurface: true };
      const wa = (ex.windAnchors || []).find((b) => Math.abs(x - (layout.gridLeft + (b.col + 0.5) * layout.tileW)) < 22);
      if (wa) return { type: "windanchor", obj: wa, isSurface: true };
    }

    // Underground buildings
    if (typeof burrowCellAt === "function") {
      const cell = burrowCellAt(clientX, clientY);
      if (cell) {
        const tb = (ex.timberBraces || []).find((b) => b.r === cell.row && b.c === cell.col);
        if (tb) return { type: "timberbrace", obj: tb, isSurface: false };
        const as = (ex.ashScrubbers || []).find((b) => b.r === cell.row && b.c === cell.col);
        if (as) return { type: "ashscrubber", obj: as, isSurface: false };
      }
    }
    return null;
  }

  function isValidEraDrop(drag, px, py) {
    if (drag.isSurface) {
      const col = Math.floor((px - layout.gridLeft) / layout.tileW);
      if (col < 1 || col >= COLS - 1) return { ok: false, col };
      if (col === drag.obj.col) return { ok: true, col };
      const ok = typeof eraToolValidAt === "function" ? eraToolValidAt(drag.type, 0, col, true) : state.grid[0][col] === 0;
      return { ok, col };
    } else {
      const r = Math.floor((py - layout.gridTop) / layout.tileH);
      const c = Math.floor((px - layout.gridLeft) / layout.tileW);
      if (r < 1 || r >= ROWS || c < 0 || c >= COLS) return { ok: false, r, c };
      if (r === drag.obj.r && c === drag.obj.c) return { ok: true, r, c };
      const ok = typeof eraToolValidAt === "function" ? eraToolValidAt(drag.type, r, c, false) : state.grid[r][c] === 1;
      return { ok, r, c };
    }
  }

  window.addEventListener("pointerdown", (e) => {
    if (!isCanvas(e) || e.button > 0 || !state || !state.running || state.paused || state.view !== "burrow") return;
    const hit = findEraBuildingAt(e.clientX, e.clientY);
    if (!hit) return;
    pending = { ...hit, sx: e.clientX, sy: e.clientY, id: e.pointerId };
  }, true);

  window.addEventListener("pointermove", (e) => {
    if (!pending || e.pointerId !== pending.id) return;
    const rect = canvas.getBoundingClientRect();
    if (!state.eraBuildingDrag) {
      if (Math.hypot(e.clientX - pending.sx, e.clientY - pending.sy) < 7) return;
      state.eraBuildingDrag = { type: pending.type, obj: pending.obj, isSurface: pending.isSurface, px: 0, py: 0 };
      canvas.style.cursor = "grabbing";
    }
    state.eraBuildingDrag.px = e.clientX - rect.left;
    state.eraBuildingDrag.py = e.clientY - rect.top;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);

  window.addEventListener("pointerup", (e) => {
    if (!pending || e.pointerId !== pending.id) return;
    const drag = state.eraBuildingDrag;
    pending = null;
    state.eraBuildingDrag = null;
    if (typeof canvas !== "undefined" && canvas) canvas.style.cursor = "";
    if (!drag) return;

    e.preventDefault();
    e.stopImmediatePropagation();

    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const res = isValidEraDrop(drag, px, py);
    const spec = (typeof ERA_TOOL_SPECS !== "undefined" && ERA_TOOL_SPECS[drag.type]) || { icon: "🏗️", name: "Building" };

    if (res.ok) {
      const moved = drag.isSurface ? res.col !== drag.obj.col : (res.r !== drag.obj.r || res.c !== drag.obj.c);
      if (moved) {
        if (drag.isSurface) drag.obj.col = res.col;
        else { drag.obj.r = res.r; drag.obj.c = res.c; }
        const tx = drag.isSurface ? layout.gridLeft + (res.col + 0.5) * layout.tileW : layout.gridLeft + (res.c + 0.5) * layout.tileW;
        const ty = drag.isSurface ? layout.surfaceHeight - 16 : layout.gridTop + (res.r + 0.5) * layout.tileH;
        if (typeof sfx !== "undefined" && typeof sfx.playBuild === "function") sfx.playBuild();
        if (typeof spawnParticles === "function") spawnParticles(tx, ty, ["#fde047", "#6ee7b7", "#ffffff"], 12, 0.8);
        if (typeof addPopup === "function") addPopup(`${spec.icon} ${spec.name} moved!`, tx, ty - 14, "#6ee7b7");
      }
    } else if (typeof addPopup === "function") {
      addPopup(drag.isSurface ? "Drop on open surface grass" : "Drop on a valid empty tunnel", px, py - 10, "#fca5a5");
    }
  }, true);

  window.addEventListener("pointercancel", () => {
    pending = null;
    if (state) state.eraBuildingDrag = null;
    if (typeof canvas !== "undefined" && canvas) canvas.style.cursor = "";
  }, true);

  // Draw live dashed drop-target preview while dragging
  const prevDraw = window.drawEraExclusives;
  if (typeof prevDraw === "function") {
    window.drawEraExclusives = function wrappedEraDragDraw() {
      const out = prevDraw.apply(this, arguments);
      if (!state || state.view !== "burrow" || !state.eraBuildingDrag) return out;
      const d = state.eraBuildingDrag;
      const res = isValidEraDrop(d, d.px, d.py);
      const spec = (typeof ERA_TOOL_SPECS !== "undefined" && ERA_TOOL_SPECS[d.type]) || { icon: "🏗️" };

      ctx.save();
      ctx.strokeStyle = res.ok ? "#6ee7b7" : "#f87171";
      ctx.fillStyle = res.ok ? "rgba(110, 231, 183, 0.22)" : "rgba(248, 113, 113, 0.22)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);

      if (d.isSurface && res.col >= 0 && res.col < COLS) {
        const gx = layout.gridLeft + res.col * layout.tileW;
        ctx.strokeRect(gx + 2, layout.surfaceHeight - 32, layout.tileW - 4, 32);
        ctx.fillRect(gx + 2, layout.surfaceHeight - 32, layout.tileW - 4, 32);
      } else if (!d.isSurface && res.r >= 1 && res.r < ROWS && res.c >= 0 && res.c < COLS) {
        const gx = layout.gridLeft + res.c * layout.tileW;
        const gy = layout.gridTop + res.r * layout.tileH;
        ctx.strokeRect(gx + 2, gy + 2, layout.tileW - 4, layout.tileH - 4);
        ctx.fillRect(gx + 2, gy + 2, layout.tileW - 4, layout.tileH - 4);
      }

      ctx.setLineDash([]);
      ctx.font = "900 14px Nunito, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffffff";
      ctx.fillText(spec.icon, d.px, d.py - 12);
      ctx.restore();
      return out;
    };
  }
})();
