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
    return !!(ex && ex.timberBraces.some((b) => Math.abs(b.r - r) <= 1 && Math.abs(b.c - c) <= 1));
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
          ex.dustTimer = 26 + Math.random() * 10;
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

      // Dew-Basins splash nearby Dust Crust within 4 cols
      ex.dewBasins.forEach((b) => {
        b.splashFx = Math.max(0, (b.splashFx || 0) - dt * 1.8);
        b.splashCd = Math.max(0, (b.splashCd || 0) - dt);
        if (b.splashCd <= 0) {
          const targets = Object.keys(ex.dustCols)
            .map(Number)
            .filter((c) => ex.dustCols[c] > 0 && Math.abs(c - b.col) <= 4);
          if (targets.length > 0) {
            b.splashCd = 2.6;
            b.splashFx = 1;
            const bx = layout.gridLeft + (b.col + 0.5) * layout.tileW;
            targets.forEach((c) => {
              delete ex.dustCols[c];
              const tx = layout.gridLeft + (c + 0.5) * layout.tileW;
              ex.fx.push({ type: "dewArc", sx: bx, sy: layout.surfaceHeight - 12, tx, ty: layout.surfaceHeight - 6, t: 0, dur: 0.6 });
            });
            if (typeof sfx !== "undefined" && sfx.playPop) sfx.playPop();
            addPopup(`🪣 Dew dissolved ${targets.length} Dust Crust!`, bx, layout.surfaceHeight - 28, "#67e8f9");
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
          state.gold = (state.gold || 0) + 6;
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
        const targetCol = Object.keys(ex.sootCols)
          .map(Number)
          .find((c) => ex.sootCols[c] > 0 && Math.abs(c - sc.c) <= 5);
        if (targetCol !== undefined) {
          delete ex.sootCols[targetCol];
          sc.filterFx = 1;
          const gainDirt = typeof scaled === "function" ? scaled(4) : 4;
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

  // ---------- Rendering ----------
  function drawEraExclusives() {
    if (!state || state.view !== "burrow") return;
    const ex = ensureEraExclusives();
    if (!ex) return;
    const t = ex.clock;
    const tw = layout.tileW;
    const th = layout.tileH;
    const surfY = layout.surfaceHeight;

    ctx.save();

    // Era 1: Dust Crust overlay + Dew-Basins
    Object.keys(ex.dustCols).forEach((k) => {
      const c = Number(k);
      if (!(ex.dustCols[c] > 0)) return;
      const gx = layout.gridLeft + c * tw;
      ctx.fillStyle = "rgba(217, 119, 6, 0.34)";
      ctx.fillRect(gx, surfY - 14, tw, 14);
      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(gx + 3, surfY - 6);
      ctx.lineTo(gx + tw * 0.5, surfY - 11);
      ctx.lineTo(gx + tw - 3, surfY - 5);
      ctx.stroke();
    });

    ex.dewBasins.forEach((b) => {
      const cx = layout.gridLeft + (b.col + 0.5) * tw;
      ctx.fillStyle = "#57534e";
      ctx.strokeStyle = "#d6d3d1";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(cx, surfY - 6, 12, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = b.splashFx > 0 ? "#e0f2fe" : "#38bdf8";
      ctx.beginPath();
      ctx.ellipse(cx, surfY - 7, 8.5, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // Era 2: Timber Braces + Silt Rubble
    ex.timberBraces.forEach((b) => {
      const tx = layout.gridLeft + b.c * tw;
      const ty = layout.gridTop + b.r * th;
      ctx.strokeStyle = "#d97706";
      ctx.lineWidth = 3.2;
      ctx.strokeRect(tx + 4, ty + 4, tw - 8, th - 8);
      ctx.strokeStyle = "#78350f";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tx + 5, ty + 5);
      ctx.lineTo(tx + tw - 5, ty + th - 5);
      ctx.moveTo(tx + tw - 5, ty + 5);
      ctx.lineTo(tx + 5, ty + th - 5);
      ctx.stroke();
    });

    ex.rubbleTiles.forEach((rb) => {
      const cx = layout.gridLeft + (rb.c + 0.5) * tw;
      const cy = layout.gridTop + (rb.r + 0.5) * th;
      ctx.fillStyle = "#57534e";
      ctx.strokeStyle = "#fdba74";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx - 5, cy + 3, 6.5, 0, Math.PI * 2);
      ctx.arc(cx + 5, cy + 4, 6, 0, Math.PI * 2);
      ctx.arc(cx, cy - 3, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = "900 7.5px Nunito, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fde68a";
      ctx.fillText("DIG!", cx, cy - 12);
    });

    // Era 3: Sky-Shear Static shimmer + Grounding Rod
    if (ex.staticLeft > 0) {
      ctx.strokeStyle = `rgba(103, 232, 249, ${0.4 + 0.35 * Math.sin(t * 22)})`;
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        const y0 = 16 + i * 24;
        ctx.beginPath();
        ctx.moveTo(0, y0);
        for (let x = 0; x <= layout.width; x += 36) {
          ctx.lineTo(x, y0 + Math.sin(x * 0.08 + t * 18 + i) * 5);
        }
        ctx.stroke();
      }
    }

    ex.groundingRods.forEach((r) => {
      const cx = layout.gridLeft + (r.col + 0.5) * tw;
      ctx.strokeStyle = r.zapFx > 0 ? "#fde047" : "#94a3b8";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, surfY);
      ctx.lineTo(cx, surfY - 36);
      ctx.stroke();
      ctx.fillStyle = "#67e8f9";
      ctx.beginPath();
      ctx.arc(cx, surfY - 38, 4.5 + r.zapFx * 3, 0, Math.PI * 2);
      ctx.fill();
    });

    // Era 4: Cinder-Soot plumes + Ash-Scrubbers
    Object.keys(ex.sootCols).forEach((k) => {
      const c = Number(k);
      if (!(ex.sootCols[c] > 0)) return;
      const cx = layout.gridLeft + (c + 0.5) * tw;
      const g = ctx.createRadialGradient(cx, surfY - 8, 2, cx, surfY - 8, 22);
      g.addColorStop(0, "rgba(24, 24, 27, 0.85)");
      g.addColorStop(1, "rgba(24, 24, 27, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, surfY - 8, 22, 0, Math.PI * 2);
      ctx.fill();
    });

    ex.ashScrubbers.forEach((sc) => {
      const cx = layout.gridLeft + (sc.c + 0.5) * tw;
      const cy = layout.gridTop + (sc.r + 0.5) * th;
      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = sc.filterFx > 0 ? "#6ee7b7" : "#94a3b8";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(cx - 10, cy - 10, 20, 20, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = sc.filterFx > 0 ? "#6ee7b7" : "#fbbf24";
      ctx.beginPath();
      ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Era 5: Updraft Turbulence streaks + Wind-Anchor
    if (ex.updraftLeft > 0) {
      ctx.strokeStyle = "rgba(186, 230, 253, 0.5)";
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) {
        const y = 20 + i * 20;
        const x = ((t * 180 * ex.updraftDir + i * 140) % (layout.width + 80) + (layout.width + 80)) % (layout.width + 80) - 40;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 34 * ex.updraftDir, y - 5);
        ctx.stroke();
      }
    }

    ex.windAnchors.forEach((a) => {
      const cx = layout.gridLeft + (a.col + 0.5) * tw;
      ctx.strokeStyle = "#bae6fd";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx, surfY);
      ctx.lineTo(cx, surfY - 28);
      ctx.stroke();
      ctx.fillStyle = a.calmFx > 0 ? "#fde047" : "#38bdf8";
      ctx.beginPath();
      ctx.moveTo(cx, surfY - 38);
      ctx.lineTo(cx + 9, surfY - 26);
      ctx.lineTo(cx, surfY - 18);
      ctx.lineTo(cx - 9, surfY - 26);
      ctx.closePath();
      ctx.fill();
    });

    // Transient arcs & bolts
    ex.fx.forEach((f) => {
      const p = Math.min(1, f.t / f.dur);
      ctx.save();
      ctx.globalAlpha = 1 - p;
      if (f.type === "dewArc") {
        ctx.strokeStyle = "#67e8f9";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(f.sx, f.sy);
        ctx.quadraticCurveTo((f.sx + f.tx) * 0.5, Math.min(f.sy, f.ty) - 22, f.tx, f.ty);
        ctx.stroke();
      } else if (f.type === "staticBolt") {
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 3 * (1 - p) + 1;
        ctx.beginPath();
        ctx.moveTo(f.x, 0);
        ctx.lineTo(f.x - 8, f.y * 0.45);
        ctx.lineTo(f.x + 7, f.y * 0.75);
        ctx.lineTo(f.x, f.y);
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