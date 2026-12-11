// ============================================================================
// 4-BRANCH MAGICAL ROOST TREE, GLOWING NEST INCUBATORS, 4 MYTHICAL BIRDS & FUSION
// Comprehensive Tree Art, Tree Removal & Underground Return, Wing-Wrap & 12s Fusion
// ============================================================================
(function installMythicAvians() {
  const MAX_INCUBATORS = 4;
  const FUSION_MERGE_SEC = 2.3;
  const FUSION_WRAP_SEC = 9.0;
  const MAX_MOTES = 96;
  const ROOST_TREE_COST_DIAMONDS = 80;

  const EGG_SPECS = {
    silver: {
      key: "silver",
      name: "Silver Egg",
      birdName: "Alicanto",
      costDiamonds: 20,
      hatchSec: 18,
      targetSpecies: "coyote",
      floor: 0,
      shellFill: "#e2e8f0",
      shellStroke: "#94a3b8",
      glow: "#f8fafc",
      accent: "#fbbf24",
      trailColors: ["#e2e8f0", "#fde047", "#f59e0b"],
      burstColors: ["#ffffff", "#e2e8f0", "#fbbf24", "#d97706"],
      badge: "🥈",
    },
    gold: {
      key: "gold",
      name: "Gold Egg",
      birdName: "Caladrius",
      costDiamonds: 60,
      hatchSec: 36,
      targetSpecies: "hawk",
      floor: 1,
      shellFill: "#facc15",
      shellStroke: "#ca8a04",
      glow: "#fef9c3",
      accent: "#fde047",
      trailColors: ["#fffbeb", "#fef08a", "#fbbf24"],
      burstColors: ["#fffbeb", "#fef08a", "#fde68a", "#f59e0b"],
      badge: "🥇",
    },
    diamond: {
      key: "diamond",
      name: "Diamond Egg",
      birdName: "Huma",
      costDiamonds: 80,
      hatchSec: 66,
      targetSpecies: "human",
      floor: 2,
      shellFill: "#bae6fd",
      shellStroke: "#0284c7",
      glow: "#67e8f9",
      accent: "#34d399",
      trailColors: ["#67e8f9", "#10b981", "#f59e0b", "#ec4899"],
      burstColors: ["#67e8f9", "#34d399", "#fbbf24", "#f472b6"],
      badge: "💎",
    },
    mythic: {
      key: "mythic",
      name: "Mythic Egg",
      birdName: "Zhar-ptitsa",
      costDiamonds: 100,
      hatchSec: 120,
      targetSpecies: "owl",
      floor: 3,
      shellFill: "#f97316",
      shellStroke: "#dc2626",
      glow: "#fde047",
      accent: "#fb7185",
      trailColors: ["#fde047", "#fb923c", "#ef4444"],
      burstColors: ["#ffffff", "#fde047", "#fb923c", "#ef4444"],
      badge: "🔥",
    },
  };

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));

  function ensureAvianState() {
    if (!state) return null;
    if (!state.avianSystem) {
      state.avianSystem = {
        clock: 0,
        hitStopTimer: 0,
        roostCol: null,
        idleTile: null,
        incubators: [],
        birds: [],
        fusion: null,
        selectedEggType: "silver",
        motes: [],
        hatchBeams: [],
        strikeFlashes: [],
        strikeAnimations: [],
      };
    }
    const av = state.avianSystem;
    if (!Array.isArray(av.incubators)) av.incubators = [];
    if (!Array.isArray(av.birds)) av.birds = [];
    if (!Array.isArray(av.motes)) av.motes = [];
    if (!Array.isArray(av.hatchBeams)) av.hatchBeams = [];
    if (!Array.isArray(av.strikeFlashes)) av.strikeFlashes = [];
    if (!Array.isArray(av.strikeAnimations)) av.strikeAnimations = [];
    if (typeof av.hitStopTimer !== "number") av.hitStopTimer = 0;
    if (!av.selectedEggType) av.selectedEggType = "silver";
    return av;
  }

  function isRoostTreePlanted(av) {
    const a = av || ensureAvianState();
    return !!(a && typeof a.roostCol === "number" && a.roostCol >= 0 && a.roostCol < COLS);
  }

  function findUndergroundIdleTile(av) {
    if (!state || !Array.isArray(state.grid)) return { r: 2, c: 6 };
    if (
      av &&
      av.idleTile &&
      state.grid[av.idleTile.r]?.[av.idleTile.c] === 1 &&
      !state.rooms?.[av.idleTile.r]?.[av.idleTile.c]
    ) {
      return av.idleTile;
    }
    for (let r = ROWS - 1; r >= 1; r--) {
      for (let c = 0; c < COLS; c++) {
        if (state.grid[r][c] === 1 && !state.rooms?.[r]?.[c]) {
          if (av) av.idleTile = { r, c };
          return { r, c };
        }
      }
    }
    return { r: 2, c: 6 };
  }

  function plantRoostTreeAt(col) {
    const av = ensureAvianState();
    if (!av || !state || !state.running || state.paused) return false;
    if (isRoostTreePlanted(av)) {
      addPopup(
        "🌳 Roost Tree already planted! Drag to move it",
        layout.width * 0.5,
        layout.surfaceHeight - 36,
        "#fde68a"
      );
      return false;
    }
    const err = roostValidCol(col);
    const px = layout.gridLeft + (col + 0.5) * layout.tileW;
    const py = layout.surfaceHeight - 36;
    if (err) {
      addPopup(err, px, py, "#fca5a5");
      return false;
    }
    if ((state.diamonds || 0) < ROOST_TREE_COST_DIAMONDS) {
      addPopup(`Need ${ROOST_TREE_COST_DIAMONDS}💎 to plant Roost Tree!`, px, py, "#fca5a5");
      return false;
    }
    state.diamonds -= ROOST_TREE_COST_DIAMONDS;
    av.roostCol = col;
    av.birds.forEach((b) => {
      if (b) b.ascendTimer = 1.6;
    });
    saveAvianState();
    if (typeof sfx !== "undefined" && sfx.playMilestone) sfx.playMilestone();
    if (typeof spawnParticles === "function") {
      spawnParticles(px, layout.surfaceHeight - 10, ["#fde047", "#6ee7b7", "#c4b5fd", "#ffffff"], 26, 1.05);
    }
    addPopup(`🌳 Mythic Roost Tree planted! (-${ROOST_TREE_COST_DIAMONDS}💎)`, px, py, "#6ee7b7");
    if (typeof toast === "function") {
      toast("🌳 Mythic Roost Tree planted! Hatched birds will now roost on its 4 branches and defend the colony.", 4200);
    }
    if (typeof updateHUD === "function") updateHUD();
    return true;
  }

  function removeRoostTree() {
    if (typeof closeRoomMenu === "function") closeRoomMenu();
    const av = ensureAvianState();
    if (!av || !isRoostTreePlanted(av) || !state || !state.running || state.paused) return false;

    const oldCol = av.roostCol;
    const oldX = layout.gridLeft + (oldCol + 0.5) * layout.tileW;
    const oldY = layout.surfaceHeight - 32;
    const refundDia = Math.floor(ROOST_TREE_COST_DIAMONDS / 2);

    av.roostCol = null;
    av.roostDrag = null;
    av.fusion = null;
    av.strikeAnimations = [];
    state.diamonds = (state.diamonds || 0) + refundDia;

    const idleTile = findUndergroundIdleTile(av);
    av.birds.forEach((b) => {
      if (!b) return;
      b.wrapJob = null;
      b.hitAnim = null;
      b.relocateFlight = null;
      b.statueBlessing = null;
      b.targetObj = null;
      b.status = "roosting";
      if (state.fairyStatue) state.fairyStatue.caladriusChanneling = false;
      b.ascendTimer = 1.8;
      b.wingSpread = 1;
      b.dir = layout.gridLeft + (idleTile.c + 0.5) * layout.tileW >= b.x ? 1 : -1;
    });

    saveAvianState();
    if (typeof sfx !== "undefined" && sfx.playBuild) sfx.playBuild();
    if (typeof spawnParticles === "function") {
      spawnParticles(oldX, layout.surfaceHeight - 12, ["#fde68a", "#6ee7b7", "#78350f", "#ffffff"], 24, 0.95);
    }
    addPopup(`🌳 Roost Tree removed (+${refundDia}💎) · Birds returning underground`, oldX, oldY, "#fde68a");
    if (typeof toast === "function") {
      toast("🌳 Mythic Roost Tree removed! All birds are heading back underground to rest.", 4000);
    }
    if (typeof updateHUD === "function") updateHUD();
    return true;
  }

  function pushMote(av, x, y, vx, vy, color, size, life, kind = "spark") {
    if (!av || !Array.isArray(av.motes)) return;
    if (av.motes.length >= MAX_MOTES) av.motes.shift();
    av.motes.push({
      x,
      y,
      vx,
      vy,
      color,
      size,
      life,
      maxLife: life,
      kind,
      spin: Math.random() * Math.PI * 2,
    });
  }

  function getRoostBounds(ignoreDrag = false) {
    const av = ensureAvianState();
    const planted = isRoostTreePlanted(av);
    const col = planted ? clamp(av.roostCol, 0, COLS - 1) : 2;
    const draggingPx = !ignoreDrag && av && av.roostDrag ? av.roostDrag.px : null;
    const x =
      typeof draggingPx === "number"
        ? draggingPx
        : layout.gridLeft + (col + 0.5) * layout.tileW;
    const baseY = layout.surfaceHeight - 2;
    const floorH = Math.max(18, Math.min(24, layout.tileH * 0.52));
    const totalH = floorH * 4 + 18;
    const width = Math.max(76, layout.tileW * 2.35);
    return { x, baseY, floorH, totalH, width, col, planted };
  }

  function roostValidCol(col) {
    if (col < 0 || col >= COLS) return "Out of bounds";
    if (state.grid && state.grid[0] && state.grid[0][col] === 1) {
      return "Cannot place roost over a burrow hole";
    }
    if (Array.isArray(state.entrances) && state.entrances.some((e) => Math.abs(e.col - col) <= 1)) {
      return "Keep at least 2 cols from burrow holes";
    }
    const center = col + 0.5;
    if (Array.isArray(state.trees) && state.trees.some((t) => Math.abs(t.x - center) < 1.8)) {
      return "Too close to a Magical Tree";
    }
    if (Array.isArray(state.spires) && state.spires.some((s) => Math.abs(s.x - center) < 1.8)) {
      return "Too close to a Lookout Spire";
    }
    if (Array.isArray(state.condensers) && state.condensers.some((c) => Math.abs(c.x - center) < 1.6)) {
      return "Too close to Starlight Condenser";
    }
    if (Array.isArray(state.sundials) && state.sundials.some((d) => Math.abs(d.x - center) < 1.6)) {
      return "Too close to Sun-Dial Beacon";
    }
    return null;
  }

  function getFloorAnchor(floorIndex) {
    const av = ensureAvianState();
    const idx = clamp(floorIndex, 0, 3);
    if (!isRoostTreePlanted(av)) {
      const tile = findUndergroundIdleTile(av);
      const offsets = [
        [-0.18, 0.14],
        [0.18, 0.14],
        [-0.18, -0.14],
        [0.18, -0.14],
      ];
      const [ox, oy] = offsets[idx];
      return {
        x: layout.gridLeft + (tile.c + 0.5 + ox) * layout.tileW,
        y: layout.gridTop + (tile.r + 0.5 + oy) * layout.tileH,
        floorH: layout.tileH,
        width: layout.tileW,
        underground: true,
      };
    }
    const rb = getRoostBounds(true);
    const branchOffsets = [
      { dx: -rb.width * 0.29, dy: rb.floorH * 0.96 },
      { dx: rb.width * 0.29, dy: rb.floorH * 1.76 },
      { dx: -rb.width * 0.26, dy: rb.floorH * 2.56 },
      { dx: rb.width * 0.26, dy: rb.floorH * 3.36 },
    ];
    const b = branchOffsets[idx];
    return {
      x: rb.x + b.dx,
      y: rb.baseY - b.dy - 5,
      floorH: rb.floorH,
      width: rb.width,
      underground: false,
    };
  }

  function areAllAttackingStructuresUnavailable() {
    const trees = Array.isArray(state.trees) ? state.trees : [];
    const spires = Array.isArray(state.spires) ? state.spires : [];
    const all = [...trees, ...spires];
    if (all.length === 0) return true;

    return all.every((obj) => {
      if (!obj) return true;
      const locked = !!(obj.witchLocked || obj.owlLocked);
      const drained =
        (typeof obj.magicPower === "number" && obj.magicPower <= 0) ||
        (typeof obj.energy === "number" && obj.energy <= 0);
      return locked || drained;
    });
  }

  function hasAllFourBirds() {
    const av = ensureAvianState();
    if (!av) return false;
    const present = new Set(av.birds.map((b) => b.type));
    return ["silver", "gold", "diamond", "mythic"].every((k) => present.has(k));
  }

  function spawnBirdFromEgg(av, eggType, fromX, fromY) {
    const spec = EGG_SPECS[eggType];
    if (!spec) return;
    if (av.birds.some((b) => b.type === eggType)) return;

    const anchor = getFloorAnchor(spec.floor);
    const sx = fromX ?? anchor.x;
    const sy = fromY ?? anchor.y;

    av.birds.push({
      type: spec.key,
      name: spec.birdName,
      targetSpecies: spec.targetSpecies,
      floor: spec.floor,
      x: sx,
      y: sy,
      vx: 0,
      vy: -60,
      dir: anchor.x >= sx ? 1 : -1,
      tilt: 0,
      wingSpread: 1,
      attackCd: 0,
      phoenixCd: 0,
      wrapJob: null,
      hitAnim: null,
      status: "roosting",
      ascendTimer: 1.5,
      targetObj: null,
      wingPhase: Math.random() * Math.PI * 2,
      glidePhase: Math.random() * Math.PI * 2,
      trail: [],
    });

    av.hatchBeams.push({
      x: sx,
      y: sy,
      color: spec.glow,
      accent: spec.accent,
      timer: 0,
      dur: 1.65,
    });

    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const spd = 24 + Math.random() * 44;
      pushMote(
        av,
        sx,
        sy,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd - 22,
        i % 2 === 0 ? spec.glow : spec.accent,
        2.2 + Math.random() * 1.8,
        0.9 + Math.random() * 0.5,
        "feather"
      );
    }

    if (typeof sfx !== "undefined" && sfx.playMilestone) sfx.playMilestone();
    if (typeof spawnParticles === "function") {
      spawnParticles(anchor.x, anchor.y, [spec.glow, spec.shellFill, "#ffffff"], 22, 0.95);
    }
    if (typeof addPopup === "function") {
      addPopup(`${spec.badge} ${spec.birdName} hatched!`, anchor.x, anchor.y - 16, spec.glow);
    }
    if (typeof toast === "function") {
      toast(
        isRoostTreePlanted(av)
          ? `${spec.badge} ${spec.birdName} hatched and took its branch on the Roost Tree!`
          : `${spec.badge} ${spec.birdName} hatched and rests underground until you plant the 100💎 Roost Tree.`,
        4000
      );
    }
    if (typeof updateHUD === "function") updateHUD();
  }

  function placeIncubatorAndEgg(row, col, eggType = null) {
    const av = ensureAvianState();
    if (!av || !state || !state.running || state.paused) return false;
    const typeKey = eggType || av.selectedEggType || "silver";
    const spec = EGG_SPECS[typeKey] || EGG_SPECS.silver;

    if (row < 1 || row >= ROWS || col < 0 || col >= COLS) {
      addPopup("Incubator must be underground!", layout.width * 0.5, layout.gridTop + 20, "#fca5a5");
      return false;
    }
    if (state.grid[row][col] !== 1 || state.rooms[row][col]) {
      addPopup(
        "Dig an empty tunnel tile first!",
        layout.gridLeft + (col + 0.5) * layout.tileW,
        layout.gridTop + (row + 0.5) * layout.tileH,
        "#fca5a5"
      );
      return false;
    }
    if (av.incubators.some((inc) => inc.r === row && inc.c === col)) {
      addPopup(
        "Nest already here!",
        layout.gridLeft + (col + 0.5) * layout.tileW,
        layout.gridTop + (row + 0.5) * layout.tileH,
        "#fca5a5"
      );
      return false;
    }
    const alreadyOwned =
      av.incubators.some((inc) => inc.eggType === spec.key) ||
      av.birds.some((b) => b.type === spec.key);
    if (alreadyOwned) {
      addPopup(
        `${spec.birdName} already owned or incubating!`,
        layout.gridLeft + (col + 0.5) * layout.tileW,
        layout.gridTop + (row + 0.5) * layout.tileH,
        "#fca5a5"
      );
      return false;
    }
    if (av.incubators.length >= MAX_INCUBATORS) {
      addPopup(
        `Max ${MAX_INCUBATORS} Incubators!`,
        layout.gridLeft + (col + 0.5) * layout.tileW,
        layout.gridTop + (row + 0.5) * layout.tileH,
        "#fca5a5"
      );
      return false;
    }
    if ((state.diamonds || 0) < spec.costDiamonds) {
      addPopup(
        `Need ${spec.costDiamonds}💎 for ${spec.name}!`,
        layout.gridLeft + (col + 0.5) * layout.tileW,
        layout.gridTop + (row + 0.5) * layout.tileH,
        "#fca5a5"
      );
      return false;
    }

    state.diamonds -= spec.costDiamonds;
    av.incubators.push({
      id: Date.now() + Math.random(),
      r: row,
      c: col,
      eggType: spec.key,
      elapsed: 0,
      hatchSec: spec.hatchSec,
      hatched: false,
    });

    const nextAvailable = ["silver", "gold", "diamond", "mythic"].find(
      (k) => !av.incubators.some((inc) => inc.eggType === k) && !av.birds.some((b) => b.type === k)
    );
    av.selectedEggType = nextAvailable || null;
    if (typeof syncEggButtonsUI === "function") syncEggButtonsUI();
    if (typeof saveAvianState === "function") saveAvianState();

    const px = layout.gridLeft + (col + 0.5) * layout.tileW;
    const py = layout.gridTop + (row + 0.5) * layout.tileH;
    if (typeof sfx !== "undefined" && sfx.playBuild) sfx.playBuild();
    if (typeof spawnParticles === "function") {
      spawnParticles(px, py, [spec.glow, spec.shellFill, "#fde047"], 18, 0.85);
    }
    if (typeof addPopup === "function") {
      addPopup(`🪺 ${spec.name} (-${spec.costDiamonds}💎 · ${spec.hatchSec}s)`, px, py - 14, spec.glow);
    }
    if (typeof updateHUD === "function") updateHUD();
    return true;
  }

  function findTargetForBird(bird) {
    if (!bird || !state) return null;
    const targetKind = (EGG_SPECS[bird.type] && EGG_SPECS[bird.type].targetSpecies) || bird.targetSpecies;
    if (targetKind === "coyote") {
      return (state.predators || []).find((p) => p && !p.scared && p.species === "coyote") || null;
    }
    if (targetKind === "hawk") {
      return (state.predators || []).find((p) => p && !p.scared && p.species === "hawk") || null;
    }
    if (targetKind === "human") {
      return (state.predators || []).find((p) => p && !p.scared && p.species === "human") || null;
    }
    if (bird.type === "mythic" || bird.targetSpecies === "owl") {
      const oc = state.barnOwlCycle;
      if (oc && oc.active && oc.owl && oc.owl.hp > 0) {
        return { kind: "owl", isOwl: true, x: oc.owl.x, y: oc.owl.y, ref: oc.owl, owl: oc.owl, dur: 4.0 };
      }
      if (state.phoenix && state.phoenix.hp > 0) {
        return {
          kind: "phoenix",
          isPhoenix: true,
          x: state.phoenix.x,
          y: state.phoenix.y,
          ref: state.phoenix,
          phoenix: state.phoenix,
          dur: 3.0,
        };
      }
      return null;
    }
    return null;
  }

  function getBirdStrikeRewards(birdType) {
    const baseRewards = {
      silver: { food: 3, dirt: 1 },
      gold: { food: 4, dirt: 2 },
      diamond: { food: 6, dirt: 3 },
      mythic: { food: 10, dirt: 4 },
    };
    const base = baseRewards[birdType] || { food: 3, dirt: 1 };
    const foodGain =
      typeof scaledFood === "function"
        ? scaledFood(base.food)
        : Math.max(1, Math.round(base.food * (typeof FOOD_INCOME_MULT === "number" ? FOOD_INCOME_MULT : 1)));
    const dirtGain = typeof scaled === "function" ? scaled(base.dirt) : base.dirt;
    return { foodGain, dirtGain };
  }

  function emitSignatureBurst(av, bird, x, y, count = 18) {
    const spec = EGG_SPECS[bird.type] || EGG_SPECS.silver;
    const palette = spec.burstColors || [spec.glow, spec.accent, "#ffffff"];
    if (typeof spawnParticles === "function") {
      spawnParticles(x, y, palette, count, 0.92);
    }
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.25;
      const spd = 22 + Math.random() * 48;
      const isFeather = i % 2 === 0;
      pushMote(
        av,
        x + (Math.random() - 0.5) * 8,
        y + (Math.random() - 0.5) * 6,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd - 14,
        palette[i % palette.length],
        isFeather ? 2.1 + Math.random() * 0.9 : 1.6 + Math.random() * 1.1,
        0.65 + Math.random() * 0.35,
        isFeather ? "feather" : "spark"
      );
    }
  }

  function applyBirdStrike(bird, target) {
    if (!bird || !target) return;
    const av = ensureAvianState();
    const spec = EGG_SPECS[bird.type] || EGG_SPECS.silver;
    const { foodGain, dirtGain } = getBirdStrikeRewards(bird.type);

    state.food = (state.food || 0) + foodGain;
    state.dirt = (state.dirt || 0) + dirtGain;

    const sx = typeof target.x === "number" ? target.x : bird.x;
    const sy =
      bird.type === "gold"
        ? typeof target.y === "number"
          ? target.y
          : layout.surfaceHeight * 0.3
        : layout.surfaceHeight - 14;

    if (av) {
      av.hitStopTimer = Math.max(av.hitStopTimer || 0, 0.085);

      av.strikeFlashes.push({
        x: sx,
        y: sy,
        color: spec.glow,
        accent: spec.accent,
        timer: 0,
        dur: 0.55,
      });

      const animDur = bird.type === "diamond" ? 0.72 : bird.type === "gold" ? 0.64 : 0.58;
      const anim = {
        id: Date.now() + Math.random(),
        birdType: bird.type,
        x: sx,
        y: sy,
        dir: bird.dir || 1,
        timer: 0,
        dur: animDur,
      };
      bird.hitAnim = anim;
      av.strikeAnimations.push(anim);
      emitSignatureBurst(av, bird, sx, sy, 18);
    }

    target.scared = true;
    target.alarmed = true;
    target.vx = -(target.vx || 24) * 2.1;

    if (typeof addPopup === "function") {
      addPopup(
        `⚡ ${bird.name} struck ${bird.targetSpecies}! (+${foodGain}🌾 +${dirtGain}🧱)`,
        sx,
        Math.min(sy - 12, layout.surfaceHeight - 28),
        "#86efac"
      );
    }
    if (typeof updateHUD === "function") updateHUD();
  }

  function finishWitchSkyByFusion() {
    const wc = state && state.witchCycle;
    if (!wc || !wc.active) return;
    const av = ensureAvianState();

    const wx = wc.witch ? wc.witch.x : layout.width * 0.5;
    const wy = wc.witch ? wc.witch.y : 50;

    if (av) {
      av.strikeFlashes.push({
        x: wx,
        y: wy,
        color: "#fde047",
        accent: "#67e8f9",
        timer: 0,
        dur: 1.0,
        big: true,
      });
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        const spd = 50 + Math.random() * 85;
        const cols = ["#f8fafc", "#fef08a", "#67e8f9", "#fb923c"];
        pushMote(
          av,
          wx,
          wy,
          Math.cos(a) * spd,
          Math.sin(a) * spd,
          cols[i % cols.length],
          2.8 + Math.random() * 2.2,
          1.2 + Math.random() * 0.5,
          "feather"
        );
      }
      av.birds.forEach((b, idx) => {
        const ang = (idx * Math.PI) / 2;
        b.x = wx + Math.cos(ang) * 18;
        b.y = wy + Math.sin(ang) * 14;
        b.status = "roosting";
        b.hitAnim = null;
        b.trail = [];
        b.fusionZ = 0;
      });
    }

    wc.active = false;
    wc.timeLeft = 0;
    wc.witch = null;
    wc.ghosts = [];
    wc.ghostSummoned = false;
    wc.lockTarget = null;
    wc.summon = null;
    wc.summonDone = false;
    wc.cycleDeaths = 0;
    wc.pendingTimer = 0;
    wc.warned10s = false;
    wc.witchEndAt = state.time || 0;

    if (state.stats) state.stats.witchKills = (state.stats.witchKills || 0) + 1;
    if (typeof sfx !== "undefined" && sfx.playMilestone) sfx.playMilestone();
    if (typeof spawnParticles === "function") {
      spawnParticles(wx, wy, ["#fde047", "#67e8f9", "#fb923c", "#ffffff"], 44, 1.35);
    }
    if (typeof addPopup === "function") {
      addPopup("✨ Colossal Mythic Bird Vanquished the Witch!", wx, wy - 18, "#fde047");
    }
    if (typeof toast === "function") {
      toast(
        "✨ All 4 Mythical Birds fused into one colossal bird, spiraled around the Witch for 12s, and ended her sky!",
        5200
      );
    }
    if (typeof updateHUD === "function") updateHUD();
  }

  function updateIncubators(dt, av) {
    const hatchMult = typeof getHalloweenIncubatorSpeedMult === "function" ? getHalloweenIncubatorSpeedMult() : 1;
    av.incubators.forEach((inc) => {
      if (inc.hatched) return;
      inc.elapsed += dt * hatchMult;

      if (Math.random() < dt * 2.2) {
        const spec = EGG_SPECS[inc.eggType] || EGG_SPECS.silver;
        const cx = layout.gridLeft + (inc.c + 0.5) * layout.tileW;
        const cy = layout.gridTop + (inc.r + 0.5) * layout.tileH;
        pushMote(
          av,
          cx + (Math.random() - 0.5) * 16,
          cy + 2,
          (Math.random() - 0.5) * 6,
          -10 - Math.random() * 12,
          spec.glow,
          1.4 + Math.random() * 1.1,
          0.9 + Math.random() * 0.6,
          "spark"
        );
      }

      if (inc.elapsed >= inc.hatchSec) {
        inc.hatched = true;
        const px = layout.gridLeft + (inc.c + 0.5) * layout.tileW;
        const py = layout.gridTop + (inc.r + 0.5) * layout.tileH;
        spawnBirdFromEgg(av, inc.eggType, px, py);
      }
    });
  }

  function recordBirdTrail(bird, maxLen = 16) {
    if (!Array.isArray(bird.trail)) bird.trail = [];
    bird.trail.push({ x: bird.x, y: bird.y, z: bird.fusionZ ?? 0 });
    if (bird.trail.length > maxLen) bird.trail.shift();
  }

  function updateFusion(dt, av) {
    const wc = state && state.witchCycle;
    const witchReadyForFusion = !!(
      wc &&
      wc.active &&
      wc.witch &&
      wc.witch.hp > 0 &&
      Array.isArray(wc.ghosts) &&
      wc.ghosts.length >= 1
    );

    if (!witchReadyForFusion || !isRoostTreePlanted(av) || !hasAllFourBirds()) {
      if (av.fusion) av.fusion = null;
      return;
    }

    const wx = wc.witch.x;
    const wy = wc.witch.y;

    if (!av.fusion) {
      av.fusion = {
        active: true,
        phase: "approach",
        timer: 0,
        mergeDur: FUSION_MERGE_SEC,
        wrapDur: FUSION_WRAP_SEC,
        wrapAngle: 0,
        mergeCx: wx,
        mergeCy: Math.max(36, wy - 28),
        sovereign: {
          x: wx,
          y: Math.max(36, wy - 28),
          dir: 1,
          tilt: 0,
          wingPhase: 0,
          z: 1,
          trail: [],
        },
      };
      av.birds.forEach((b) => {
        b.trail = [];
        b.fusionZ = 0;
        b.hitAnim = null;
        b.relocateFlight = null;
        b.statueBlessing = null;
      });
      if (state.fairyStatue) state.fairyStatue.caladriusChanneling = false;
      if (typeof toast === "function") {
        toast("✨ All 4 Mythical Birds are converging to fuse into one colossal bird!", 4000);
      }
    }

    const fus = av.fusion;
    fus.mergeCx = damp(fus.mergeCx, wx, 5, dt);
    fus.mergeCy = damp(fus.mergeCy, Math.max(34, wy - 24), 5, dt);

    if (fus.phase === "approach") {
      let allArrived = true;
      av.birds.forEach((b, idx) => {
        b.status = "fusing";
        b.wingSpread = damp(b.wingSpread ?? 0, 1, 7, dt);
        const ang = (idx * Math.PI) / 2;
        const tx = fus.mergeCx + Math.cos(ang) * 38;
        const ty = fus.mergeCy + Math.sin(ang) * 22;
        const dx = tx - b.x;
        const dy = ty - b.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 6) {
          allArrived = false;
          const spd = Math.min(dist, 165 * dt);
          b.x += (dx / dist) * spd;
          b.y += (dy / dist) * spd;
          if (Math.abs(dx) > 1.5) b.dir = dx >= 0 ? 1 : -1;
          b.tilt = damp(b.tilt || 0, clamp(dy / 90, -0.35, 0.35), 8, dt);
        } else {
          b.x = tx;
          b.y = ty;
        }
        b.fusionZ = Math.sin(ang);
        b.wingPhase += dt * 11;
        recordBirdTrail(b, 16);
      });

      if (allArrived) {
        fus.phase = "merging";
        fus.timer = 0;
        fus.wrapAngle = 0;
      }
    } else if (fus.phase === "merging") {
      fus.timer += dt;
      const p = clamp(fus.timer / fus.mergeDur, 0, 1);
      const easeIn = p * p;
      fus.wrapAngle += dt * (4.2 + p * 9.5);

      const rx = lerp(38, 2, easeIn);
      const ry = lerp(22, 1.5, easeIn);

      av.birds.forEach((b, idx) => {
        b.status = "fusing";
        b.wingSpread = 1;
        const a = fus.wrapAngle + (idx * Math.PI) / 2;
        const nx = fus.mergeCx + Math.cos(a) * rx;
        const ny = fus.mergeCy + Math.sin(a) * ry;
        b.dir = nx - b.x >= 0 ? 1 : -1;
        b.x = nx;
        b.y = ny;
        b.fusionZ = Math.sin(a);
        b.wingPhase += dt * (12 + p * 10);
        recordBirdTrail(b, 20);

        if (Math.random() < dt * (8 + p * 16)) {
          const spec = EGG_SPECS[b.type] || EGG_SPECS.silver;
          pushMote(
            av,
            b.x,
            b.y,
            (fus.mergeCx - b.x) * 2.2,
            (fus.mergeCy - b.y) * 2.2,
            spec.glow,
            1.8 + p * 1.4,
            0.45,
            "spark"
          );
        }
      });

      fus.sovereign.x = fus.mergeCx;
      fus.sovereign.y = fus.mergeCy;
      fus.sovereign.wingPhase += dt * 11;

      if (fus.timer >= fus.mergeDur) {
        fus.phase = "wrapping";
        fus.timer = 0;
        fus.wrapAngle = 0;
        fus.sovereign.trail = [];
        av.strikeFlashes.push({
          x: fus.mergeCx,
          y: fus.mergeCy,
          color: "#fde047",
          accent: "#67e8f9",
          timer: 0,
          dur: 0.65,
          big: true,
        });
        if (typeof sfx !== "undefined" && sfx.playMilestone) sfx.playMilestone();
        if (typeof spawnParticles === "function") {
          spawnParticles(fus.mergeCx, fus.mergeCy, ["#ffffff", "#fde047", "#67e8f9", "#f97316"], 30, 1.1);
        }
      }
    } else if (fus.phase === "wrapping") {
      fus.timer += dt;
      const prog = clamp(fus.timer / fus.wrapDur, 0, 1);
      const coilTighten = 1 - prog * 0.24;
      const angularSpd = 2.15 + prog * 1.45;
      fus.wrapAngle += dt * angularSpd;

      const sov = fus.sovereign;
      const rx = (42 + Math.sin(fus.timer * 2.4) * 3.5) * coilTighten;
      const ry = (34 + Math.cos(fus.timer * 2.1) * 3.0) * coilTighten;

      const nx = wx + Math.cos(fus.wrapAngle) * rx;
      const ny = wy + Math.sin(fus.wrapAngle) * ry;

      const tx = -Math.sin(fus.wrapAngle) * rx;
      const ty = Math.cos(fus.wrapAngle) * ry;
      sov.dir = tx >= 0 ? 1 : -1;
      sov.tilt = damp(
        sov.tilt || 0,
        clamp(Math.atan2(ty, Math.abs(tx) + 0.001) * 0.55, -0.55, 0.55),
        11,
        dt
      );
      sov.x = nx;
      sov.y = ny;
      sov.z = Math.sin(fus.wrapAngle);
      sov.wingPhase += dt * (11 + prog * 4);

      sov.trail.push({ x: sov.x, y: sov.y, z: sov.z });
      if (sov.trail.length > 44) sov.trail.shift();

      if (Math.random() < dt * 6) {
        const cols = ["#fef08a", "#67e8f9", "#fb923c", "#fde68a"];
        pushMote(
          av,
          sov.x + (Math.random() - 0.5) * 16,
          sov.y + (Math.random() - 0.5) * 12,
          (Math.random() - 0.5) * 18,
          (Math.random() - 0.5) * 18,
          cols[Math.floor(Math.random() * cols.length)],
          1.6 + Math.random() * 0.9,
          0.55,
          "spark"
        );
      }

      if (fus.timer >= fus.wrapDur) {
        av.fusion = null;
        finishWitchSkyByFusion();
      }
    }
  }

  function updateBirds(dt, av) {
    if (av.fusion && av.fusion.active) return;

    const treePlanted = isRoostTreePlanted(av);
    const allAttackingUnavailable = treePlanted && areAllAttackingStructuresUnavailable();

    av.birds.forEach((bird) => {
      bird.attackCd = Math.max(0, (bird.attackCd || 0) - dt);
      if (bird.ascendTimer > 0) bird.ascendTimer = Math.max(0, bird.ascendTimer - dt);
      if (typeof bird.glidePhase !== "number") bird.glidePhase = Math.random() * Math.PI * 2;
      bird.glidePhase += dt * 3.1;

      if (bird.hitAnim) {
        bird.hitAnim.timer += dt;
        if (bird.hitAnim.timer >= bird.hitAnim.dur) {
          bird.hitAnim = null;
        }
      }

      const anchor = getFloorAnchor(bird.floor);
      const restY = anchor.underground
        ? anchor.y
        : bird.type === "diamond"
          ? anchor.y - 2.2
          : anchor.y + 1.4;

      // Smooth curved arc-flight when the Roost Tree is dragged to a new column
      if (bird.relocateFlight && treePlanted) {
        const rf = bird.relocateFlight;
        bird.status = "relocating";
        if (rf.delay > 0) {
          rf.delay = Math.max(0, rf.delay - dt);
          bird.wingSpread = damp(bird.wingSpread ?? 0, 0.88, 10, dt);
          bird.wingPhase += dt * 10.5;
          bird.dir = anchor.x >= bird.x ? 1 : -1;
          bird.y = damp(bird.y, rf.startY - 4, 8, dt);
          return;
        }
        rf.t += dt;
        const u = clamp(rf.t / Math.max(0.2, rf.dur), 0, 1);
        const ease = u * u * (3 - 2 * u);
        const prevX = bird.x;
        const prevY = bird.y;
        const nx = lerp(rf.startX, anchor.x, ease);
        const ny = lerp(rf.startY, restY, ease) - Math.sin(u * Math.PI) * rf.arcH;

        bird.x = nx;
        bird.y = ny;
        if (Math.abs(nx - prevX) > 0.25) bird.dir = nx >= prevX ? 1 : -1;
        const vyEst = (ny - prevY) / Math.max(0.008, dt);
        bird.tilt = damp(bird.tilt || 0, clamp(vyEst / 160, -0.34, 0.34), 9, dt);

        // Flare wings & speed up braking beats just before landing
        const landingPhase = u > 0.72 ? (u - 0.72) / 0.28 : 0;
        bird.wingSpread = lerp(1.12, bird.type === "diamond" ? 0.55 : 0.22, landingPhase);
        bird.wingPhase += dt * (landingPhase > 0 ? 11.8 : 8.6);
        recordBirdTrail(bird, 14);

        if (Math.random() < dt * 4.5) {
          const spec = EGG_SPECS[bird.type] || EGG_SPECS.silver;
          pushMote(
            av,
            bird.x - bird.dir * 8,
            bird.y + 2,
            -bird.dir * 12,
            8 + Math.random() * 6,
            spec.glow,
            1.7,
            0.65,
            "feather"
          );
        }

        if (u >= 1) {
          bird.relocateFlight = null;
          bird.status = "roosting";
          bird.x = anchor.x;
          bird.y = restY;
          bird.tilt = 0;
          const spec = EGG_SPECS[bird.type] || EGG_SPECS.silver;
          for (let i = 0; i < 4; i++) {
            pushMote(
              av,
              anchor.x + (Math.random() - 0.5) * 10,
              restY + 4,
              (Math.random() - 0.5) * 18,
              -8 - Math.random() * 10,
              spec.accent,
              1.4,
              0.45,
              "feather"
            );
          }
        }
        return;
      }

      // Gently flutter in place while the player is actively dragging the Roost Tree
      if (av.roostDrag && treePlanted && bird.status === "roosting") {
        bird.wingSpread = damp(bird.wingSpread ?? 0, 0.72, 7, dt);
        bird.wingPhase += dt * 7.8;
        bird.y = damp(bird.y, restY - 5 + Math.sin(av.clock * 5 + bird.floor) * 2.5, 6, dt);
        return;
      }

      // Caladrius (Gold Bird): fly over Stone Fairy Statue & Moon-charge her by +50% even without Moon
      if (bird.type === "gold" && treePlanted && !bird.wrapJob && !av.roostDrag) {
        const st = state.fairyStatue;
        const needsBlessing = !!(
          st &&
          !st.ascending &&
          (st.healProgress || 0) < 99.9 &&
          (st.caladriusGain || 0) < 50
        );

        if (needsBlessing && !bird.statueBlessing && bird.status === "roosting") {
          const sx =
            state.fairyStatueDrag && state.fairyStatueDrag.statue === st
              ? state.fairyStatueDrag.px
              : layout.gridLeft + st.x * layout.tileW;
          const dist = Math.hypot(sx - bird.x, layout.surfaceHeight - 58 - bird.y);
          bird.statueBlessing = {
            phase: "approach",
            t: 0,
            dur: clamp(0.85 + dist / 240, 0.9, 1.75),
            startX: bird.x,
            startY: bird.y,
            arcH: 26 + Math.min(22, dist * 0.07),
            feathers: [],
          };
          bird.status = "blessing_statue";
          bird.trail = [];
          if (typeof addPopup === "function") {
            addPopup("🥇 Caladrius flies to moon-charge the Stone Statue!", bird.x, bird.y - 16, "#fef3c7");
          }
        }

        if (bird.statueBlessing) {
          const bl = bird.statueBlessing;
          const sf = typeof treeScale === "function" ? treeScale() : 1;

          // Step falling ritual feathers
          bl.feathers = (bl.feathers || []).filter((f) => {
            f.age += dt;
            f.x += (f.vx + Math.sin(av.clock * 4 + f.seed) * 10) * dt;
            f.y += f.vy * dt;
            f.rot += f.vrot * dt;
            return f.age < f.dur;
          });

          const statueAlive = !!(st && !st.ascending);
          const sx = statueAlive
            ? state.fairyStatueDrag && state.fairyStatueDrag.statue === st
              ? state.fairyStatueDrag.px
              : layout.gridLeft + st.x * layout.tileW
            : bird.x;
          const hoverY = Math.max(28, layout.surfaceHeight - 58 * sf);

          if (bl.phase === "approach") {
            if (!statueAlive || (st.caladriusGain || 0) >= 50 || (st.healProgress || 0) >= 99.9) {
              bl.phase = "return";
              bl.t = 0;
              bl.startX = bird.x;
              bl.startY = bird.y;
              bl.dur = clamp(0.8 + Math.hypot(anchor.x - bird.x, restY - bird.y) / 230, 0.85, 1.6);
            } else {
              bl.t += dt;
              const u = clamp(bl.t / Math.max(0.2, bl.dur), 0, 1);
              const ease = u * u * (3 - 2 * u);
              const prevX = bird.x;
              const prevY = bird.y;
              bird.x = lerp(bl.startX, sx, ease);
              bird.y = lerp(bl.startY, hoverY, ease) - Math.sin(u * Math.PI) * bl.arcH;
              if (Math.abs(bird.x - prevX) > 0.25) bird.dir = bird.x >= prevX ? 1 : -1;
              bird.tilt = damp(bird.tilt || 0, clamp(((bird.y - prevY) / Math.max(0.01, dt)) / 170, -0.3, 0.3), 8, dt);
              bird.wingSpread = damp(bird.wingSpread ?? 0, 1.15, 7, dt);
              bird.wingPhase += dt * 8.6;
              recordBirdTrail(bird, 14);

              if (u >= 1) {
                bl.phase = "channel";
                bl.t = 0;
                st.caladriusChanneling = true;
                if (typeof sfx !== "undefined" && (sfx.playMercyFeather || sfx.playMoonCharge || sfx.playSanctuaryStart)) {
                  (sfx.playMercyFeather || sfx.playMoonCharge || sfx.playSanctuaryStart)();
                }
              }
            }
            return;
          }

          if (bl.phase === "channel") {
            if (!statueAlive || (st.caladriusGain || 0) >= 50 || (st.healProgress || 0) >= 99.9) {
              if (st) st.caladriusChanneling = false;
              bl.phase = "return";
              bl.t = 0;
              bl.startX = bird.x;
              bl.startY = bird.y;
              bl.dur = clamp(0.85 + Math.hypot(anchor.x - bird.x, restY - bird.y) / 230, 0.9, 1.65);
              return;
            }

            st.caladriusChanneling = true;
            bl.t += dt;

            // Smooth figure-eight hover above the Stone Statue
            const goalX = sx + Math.sin(bl.t * 1.9) * 11 * sf;
            const goalY = hoverY + Math.cos(bl.t * 3.1) * 3.2 * sf;
            const prevX = bird.x;
            bird.x = damp(bird.x, goalX, 6.5, dt);
            bird.y = damp(bird.y, goalY, 6.5, dt);
            if (Math.abs(bird.x - prevX) > 0.12) bird.dir = bird.x >= prevX ? 1 : -1;
            bird.tilt = damp(bird.tilt || 0, Math.sin(bl.t * 1.9) * 0.08, 7, dt);
            bird.wingSpread = damp(bird.wingSpread ?? 0, 1.2, 6, dt);
            bird.wingPhase += dt * 5.8;

            // Infuse +50% over 4.5s (even without Moon)
            const remBudget = Math.max(0, 50 - (st.caladriusGain || 0));
            const remTotal = Math.max(0, 100 - (st.healProgress || 0));
            const step = Math.min(remBudget, remTotal, dt * (50 / 4.5));
            st.caladriusGain = (st.caladriusGain || 0) + step;
            st.healProgress = Math.min(100, (st.healProgress || 0) + step);

            // Spawn fine drifting ivory-gold quill feathers onto the statue
            if (Math.random() < dt * 4.5 && bl.feathers.length < 12) {
              bl.feathers.push({
                x: bird.x + (Math.random() - 0.5) * 20 * sf,
                y: bird.y + 4 * sf,
                vx: (sx - bird.x) * 0.35 + (Math.random() - 0.5) * 8,
                vy: 15 + Math.random() * 10,
                rot: (Math.random() - 0.5) * 0.8,
                vrot: (Math.random() - 0.5) * 1.6,
                seed: Math.random() * 6,
                age: 0,
                dur: 1.55,
              });
            }

            if (st.caladriusGain >= 49.95 || st.healProgress >= 99.9) {
              st.caladriusGain = Math.min(50, Math.round(st.caladriusGain));
              st.caladriusChanneling = false;
              for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2;
                pushMote(
                  av,
                  sx + Math.cos(a) * 10,
                  layout.surfaceHeight - 24 * sf,
                  Math.cos(a) * 24,
                  Math.sin(a) * 14 - 16,
                  i % 2 === 0 ? "#fef3c7" : "#7dd3fc",
                  2.0,
                  0.75,
                  "feather"
                );
              }
              if (typeof sfx !== "undefined" && (sfx.playCrownDiamond || sfx.playMercyFeather || sfx.playMilestone)) {
                (sfx.playCrownDiamond || sfx.playMercyFeather || sfx.playMilestone)();
              }
              if (typeof addPopup === "function") {
                addPopup(
                  st.healProgress >= 99.9
                    ? "🥇 Caladrius restored Stone Statue to 100%!"
                    : "🥇 Caladrius Moon-Charged Statue +50%!",
                  sx,
                  layout.surfaceHeight - 54 * sf,
                  "#fef3c7"
                );
              }
              if (typeof updateHUD === "function") updateHUD();

              bl.phase = "return";
              bl.t = 0;
              bl.startX = bird.x;
              bl.startY = bird.y;
              bl.dur = clamp(0.85 + Math.hypot(anchor.x - bird.x, restY - bird.y) / 230, 0.9, 1.65);
            }
            return;
          }

          if (bl.phase === "return") {
            bl.t += dt;
            const u = clamp(bl.t / Math.max(0.2, bl.dur), 0, 1);
            const ease = u * u * (3 - 2 * u);
            const prevX = bird.x;
            const prevY = bird.y;
            bird.x = lerp(bl.startX, anchor.x, ease);
            bird.y = lerp(bl.startY, restY, ease) - Math.sin(u * Math.PI) * 24;
            if (Math.abs(bird.x - prevX) > 0.25) bird.dir = bird.x >= prevX ? 1 : -1;
            bird.tilt = damp(bird.tilt || 0, clamp(((bird.y - prevY) / Math.max(0.01, dt)) / 170, -0.3, 0.3), 8, dt);
            const landing = u > 0.72 ? (u - 0.72) / 0.28 : 0;
            bird.wingSpread = lerp(1.08, 0.14, landing);
            bird.wingPhase += dt * (landing > 0 ? 11.2 : 8.4);
            recordBirdTrail(bird, 12);

            if (u >= 1) {
              bird.statueBlessing = null;
              bird.status = "roosting";
              bird.x = anchor.x;
              bird.y = restY;
              bird.tilt = 0;
            }
            return;
          }
        }
      }

      if (!treePlanted || !allAttackingUnavailable) {
        bird.wrapJob = null;
        bird.hitAnim = null;
        bird.status = "roosting";
        bird.targetObj = null;
        const dx = anchor.x - bird.x;
        const dy = restY - bird.y;
        const dist = Math.hypot(dx, dy);

        if (dist > 1.5) {
          const speed = bird.ascendTimer > 0 ? 116 : 92;
          const step = Math.min(dist, speed * dt);
          bird.x += (dx / dist) * step;
          bird.y += (dy / dist) * step + Math.sin(bird.glidePhase * 1.4) * 8 * dt;
          if (Math.abs(dx) > 2) bird.dir = dx >= 0 ? 1 : -1;
          bird.wingSpread = damp(bird.wingSpread ?? 0, 1.05, 6.5, dt);
          bird.wingPhase += dt * 8.5;
          bird.tilt = damp(bird.tilt || 0, clamp(dy / 95, -0.25, 0.25), 7.5, dt);
          recordBirdTrail(bird, 12);
        } else {
          bird.x = damp(bird.x, anchor.x, 10, dt);
          const gentleBob = anchor.underground
            ? 0
            : bird.type === "diamond"
              ? Math.sin(av.clock * 2.1 + bird.floor) * 1.4
              : Math.sin(av.clock * 1.5 + bird.floor * 1.3) * 0.45;
          bird.y = damp(bird.y, restY + gentleBob, 10, dt);
          bird.dir = 1;
          bird.tilt = damp(bird.tilt || 0, 0, 10, dt);
          bird.wingSpread = damp(
            bird.wingSpread ?? 0,
            anchor.underground ? 0.05 : bird.type === "diamond" ? 0.55 : 0.08,
            6,
            dt
          );
          bird.wingPhase += dt * (anchor.underground ? 1.2 : bird.type === "diamond" ? 4.4 : 2.1);
          if (bird.trail && bird.trail.length) bird.trail.shift();
        }

        if (!anchor.underground && Math.random() < dt * 0.9) {
          const spec = EGG_SPECS[bird.type] || EGG_SPECS.silver;
          pushMote(
            av,
            bird.x + (Math.random() - 0.5) * 12,
            bird.y + (Math.random() - 0.5) * 6,
            (Math.random() - 0.5) * 5,
            -6 - Math.random() * 6,
            spec.glow,
            1.2 + Math.random() * 0.8,
            0.85,
            "spark"
          );
        }
        return;
      }

      // Active wing-wrap weakening & elimination against Barn Owl (4s) or Golden Phoenix (3s)
      if (bird.wrapJob) {
        const wj = bird.wrapJob;
        const aliveTarget =
          wj.kind === "owl"
            ? state.barnOwlCycle && state.barnOwlCycle.active && state.barnOwlCycle.owl && state.barnOwlCycle.owl.hp > 0
              ? state.barnOwlCycle.owl
              : null
            : state.phoenix && state.phoenix.hp > 0
              ? state.phoenix
              : null;

        if (!aliveTarget) {
          bird.wrapJob = null;
          bird.status = "roosting";
          return;
        }

        const hoverOffsetY = wj.kind === "phoenix" ? Math.sin(state.phoenix.phase || 0) * 4.5 : 0;
        const wtx = aliveTarget.x;
        const wty = aliveTarget.y + hoverOffsetY;
        bird.status = "wrapping";
        bird.x = damp(bird.x, wtx, 9, dt);
        bird.y = damp(bird.y, wty, 9, dt);
        bird.wingSpread = damp(bird.wingSpread ?? 0, 1.45, 7, dt);
        bird.wingPhase += dt * 5.2;
        bird.tilt = damp(bird.tilt || 0, Math.sin(av.clock * 4.5) * 0.06, 8, dt);

        wj.elapsed += dt;
        const prog = clamp(wj.elapsed / wj.dur, 0, 1);
        const startHp = Math.max(1, wj.startHp || aliveTarget.maxHp || aliveTarget.hp || 1);
        const targetHpAfterWeaken = Math.max(1, Math.ceil(startHp * (1 - prog * 0.85)));
        if (wj.elapsed < wj.dur && aliveTarget.hp > targetHpAfterWeaken) {
          aliveTarget.hp = targetHpAfterWeaken;
          aliveTarget.hitFlash = 0.16;
        }

        if (Math.random() < dt * 7) {
          const spec = EGG_SPECS[bird.type] || EGG_SPECS.mythic;
          const ang = av.clock * 4.5 + Math.random() * Math.PI * 2;
          const rad = 16 + Math.random() * 12;
          const isFeather = Math.random() < 0.5;
          pushMote(
            av,
            wtx + Math.cos(ang) * rad,
            wty + Math.sin(ang) * (rad * 0.75),
            Math.cos(ang + Math.PI * 0.5) * 20,
            Math.sin(ang + Math.PI * 0.5) * 16 - 8,
            isFeather ? "#fff7ed" : wj.kind === "phoenix" ? "#fde68a" : spec.glow,
            isFeather ? 2.1 + Math.random() * 0.8 : 1.5 + Math.random() * 0.7,
            0.55 + Math.random() * 0.25,
            isFeather ? "feather" : "spark"
          );
        }

        if (wj.elapsed >= wj.dur) {
          const { foodGain, dirtGain } = getBirdStrikeRewards(bird.type);
          state.food = (state.food || 0) + foodGain;
          state.dirt = (state.dirt || 0) + dirtGain;
          bird.attackCd = 2.4;

          av.strikeFlashes.push({
            x: wtx,
            y: wty,
            color: "#fde047",
            accent: "#fb923c",
            timer: 0,
            dur: 0.75,
            big: true,
          });
          if (typeof spawnParticles === "function") {
            spawnParticles(wtx, wty, ["#ffffff", "#fde047", "#fb923c", "#ef4444"], 28, 1.15);
          }

          if (wj.kind === "owl") {
            const remHp = Math.max(1, aliveTarget.hp || 1);
            if (typeof damageBarnOwl === "function") damageBarnOwl(remHp, wtx, wty);
            else aliveTarget.hp = 0;
          } else {
            const remHp = Math.max(1, aliveTarget.hp || 1);
            if (typeof damagePhoenix === "function") damagePhoenix(remHp);
            else {
              aliveTarget.hp = 0;
              state.phoenix = null;
            }
          }

          if (typeof addPopup === "function") {
            addPopup(
              `🔥 ${bird.name} eliminated ${wj.kind === "phoenix" ? "Phoenix" : "Barn Owl"}! (+${foodGain}🌾 +${dirtGain}🧱)`,
              wtx,
              Math.min(wty - 24, layout.surfaceHeight - 40),
              "#fde047"
            );
          }
          if (typeof updateHUD === "function") updateHUD();
          bird.wrapJob = null;
          bird.status = "roosting";
        }
        return;
      }

      // All attacking structures are drained or locked -> hunt only assigned target
      const target = findTargetForBird(bird);
      if (!target) {
        bird.status = "roosting";
        const dx = anchor.x - bird.x;
        const dy = restY - bird.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1.5) {
          const step = Math.min(dist, 92 * dt);
          bird.x += (dx / dist) * step;
          bird.y += (dy / dist) * step;
          if (Math.abs(dx) > 2) bird.dir = dx >= 0 ? 1 : -1;
          bird.wingSpread = damp(bird.wingSpread ?? 0, 1, 6.5, dt);
          bird.wingPhase += dt * 8.5;
          recordBirdTrail(bird, 12);
        } else {
          bird.x = damp(bird.x, anchor.x, 10, dt);
          bird.y = damp(bird.y, restY, 10, dt);
          bird.wingSpread = damp(bird.wingSpread ?? 0, bird.type === "diamond" ? 0.55 : 0.08, 6, dt);
          bird.wingPhase += dt * 2.5;
          if (bird.trail && bird.trail.length) bird.trail.shift();
        }
        return;
      }

      bird.status = "attacking";
      const spec = EGG_SPECS[bird.type] || EGG_SPECS.silver;
      const targetKind = spec.targetSpecies || bird.targetSpecies;
      const tx = target.x;
      const baseTy =
        targetKind === "hawk" || targetKind === "owl" || target.isPhoenix
          ? typeof target.y === "number"
            ? target.y
            : layout.surfaceHeight * 0.28
          : layout.surfaceHeight - 14;

      const dx = tx - bird.x;
      const dist = Math.hypot(dx, baseTy - bird.y);

      let aimX = tx;
      let aimY = baseTy;
      let moveSpeed = 104;
      let bobY = Math.sin(bird.glidePhase * 1.6) * 14 * dt;

      if (bird.type === "silver") {
        const arcLift = dist > 28 ? -Math.min(18, dist * 0.14) * Math.sin(Math.min(1, dist / 180) * Math.PI) : 0;
        if (dist <= 44 && dist > 16) {
          aimY = baseTy - 7 + Math.sin(bird.glidePhase * 3.2) * 2.2;
          moveSpeed = 72;
        } else {
          aimY = baseTy + arcLift;
          moveSpeed = 106;
        }
        bobY = Math.cos(bird.glidePhase * 1.7) * 10 * dt;
      } else if (bird.type === "gold") {
        const loopOffset = dist > 24 ? Math.sin(bird.glidePhase * 1.35) * Math.min(20, dist * 0.18) : 0;
        const loopLift = dist > 24 ? -Math.cos(bird.glidePhase * 1.35) * Math.min(16, dist * 0.14) : 0;
        aimX = tx + loopOffset;
        aimY = baseTy + loopLift;
        moveSpeed = dist <= 46 ? 76 : 96;
        bobY = Math.sin(bird.glidePhase * 1.4) * 12 * dt;
      } else if (bird.type === "diamond") {
        const dipArc = dist > 26 ? Math.sin(Math.min(1, dist / 170) * Math.PI) * 12 - 6 : 0;
        aimY = baseTy + dipArc;
        moveSpeed = dist <= 42 ? 78 : 102;
        bobY = Math.sin(bird.glidePhase * 2.1) * 15 * dt;
      } else {
        moveSpeed = 122;
      }

      const stepDx = aimX - bird.x;
      const stepDy = aimY - bird.y;
      const stepDist = Math.hypot(stepDx, stepDy);

      const approachProx = clamp(1 - dist / 240, 0, 1);
      bird.wingSpread = damp(bird.wingSpread ?? 0, 1.02 + approachProx * 0.35, 6.5, dt);
      bird.wingPhase += dt * (7.8 + approachProx * 3.2);
      if (Math.abs(stepDx) > 2) bird.dir = stepDx >= 0 ? 1 : -1;
      bird.tilt = damp(bird.tilt || 0, clamp(stepDy / 110, -0.32, 0.32), 6.5, dt);

      if (dist > 18) {
        if (stepDist > 0.5) {
          const step = Math.min(stepDist, moveSpeed * dt);
          bird.x += (stepDx / stepDist) * step;
          bird.y += (stepDy / stepDist) * step + bobY;
        }
        recordBirdTrail(bird, 18);
        if (Math.random() < dt * 10) {
          const isFeather = Math.random() < 0.42;
          const palette = spec.trailColors || [spec.glow, spec.accent];
          const moteCol =
            bird.type === "gold" && !isFeather
              ? "#fef9c3"
              : palette[Math.floor(Math.random() * palette.length)];
          pushMote(
            av,
            bird.x - bird.dir * 10,
            bird.y + (Math.random() - 0.5) * 8,
            -bird.dir * 16 + (Math.random() - 0.5) * 8,
            (Math.random() - 0.5) * 12 - 5,
            isFeather ? "#fffbeb" : moteCol,
            isFeather ? 2.2 : 1.7 + Math.random() * 0.7,
            0.7,
            isFeather ? "feather" : "spark"
          );
        }
      } else if (bird.attackCd <= 0) {
        if (target.isOwl || target.isPhoenix) {
          const tObj = target.ref;
          bird.wrapJob = {
            kind: target.isPhoenix ? "phoenix" : "owl",
            dur: target.isPhoenix ? 3.0 : 4.0,
            elapsed: 0,
            startHp: Math.max(1, (tObj && (tObj.maxHp || tObj.hp)) || 1),
          };
          bird.status = "wrapping";
        } else {
          bird.attackCd = 2.4;
          applyBirdStrike(bird, target);
        }
      }
    });
  }

  function updateEffects(dt, av) {
    for (let i = av.motes.length - 1; i >= 0; i--) {
      const m = av.motes[i];
      m.life -= dt;
      if (m.life <= 0) {
        av.motes.splice(i, 1);
        continue;
      }
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.vx *= 1 - Math.min(0.9, dt * 1.8);
      m.vy *= 1 - Math.min(0.9, dt * 1.2);
      m.spin += dt * 3.5;
    }

    for (let i = av.hatchBeams.length - 1; i >= 0; i--) {
      av.hatchBeams[i].timer += dt;
      if (av.hatchBeams[i].timer >= av.hatchBeams[i].dur) av.hatchBeams.splice(i, 1);
    }

    for (let i = av.strikeFlashes.length - 1; i >= 0; i--) {
      av.strikeFlashes[i].timer += dt;
      if (av.strikeFlashes[i].timer >= av.strikeFlashes[i].dur) av.strikeFlashes.splice(i, 1);
    }

    for (let i = av.strikeAnimations.length - 1; i >= 0; i--) {
      const anim = av.strikeAnimations[i];
      const stepDt = av.hitStopTimer > 0 ? dt * 0.35 : dt;
      anim.timer += stepDt;
      if (anim.timer >= anim.dur) {
        av.strikeAnimations.splice(i, 1);
      }
    }
  }

  function updateMythicAvians(dt) {
    if (!state || !state.running || state.paused) return;
    const av = ensureAvianState();
    if (!av) return;
    dt = Math.min(dt, 0.1);
    av.clock += dt;

    if (av.hitStopTimer > 0) {
      av.hitStopTimer = Math.max(0, av.hitStopTimer - dt);
      dt *= 0.28;
    }

    updateIncubators(dt, av);
    updateFusion(dt, av);
    updateBirds(dt, av);
    updateEffects(dt, av);
  }

  // ---------- Drawing: Comprehensive 4-Branch Magical Roost Tree ----------
  function drawMagicalRoostTreeArt(x, baseY, width, totalH, t, allFour, showBranches, roostingCount = 0) {
    const trunkTop = baseY - totalH + 16;
    const pulse = 0.88 + 0.12 * Math.sin(t * 2.4);
    const sway = Math.sin(t * 1.35) * 1.6;
    const birdRatio = clamp(roostingCount / 4, 0, 1);

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // 1. Rich twilight ground shadow & enchanted root-bed aura
    ctx.fillStyle = "rgba(8, 14, 26, 0.48)";
    ctx.beginPath();
    ctx.ellipse(x, baseY + 1.8, width * 0.52, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();

    const groundAura = ctx.createRadialGradient(x, baseY - 2, 2, x, baseY - 2, width * 0.62);
    groundAura.addColorStop(0, allFour ? "rgba(254, 240, 138, 0.42)" : "rgba(52, 211, 153, 0.32)");
    groundAura.addColorStop(0.55, "rgba(167, 139, 250, 0.18)");
    groundAura.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = groundAura;
    ctx.beginPath();
    ctx.ellipse(x, baseY - 1, width * 0.62, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Celestial multi-layered ambient halo behind canopy
    const canopyCenterY = baseY - totalH * 0.62;
    const aura = ctx.createRadialGradient(x, canopyCenterY, 6, x, canopyCenterY, width * 0.94 * pulse);
    aura.addColorStop(0, allFour ? "rgba(254, 240, 138, 0.42)" : "rgba(110, 231, 183, 0.28)");
    aura.addColorStop(0.45, allFour ? "rgba(103, 232, 249, 0.22)" : "rgba(192, 132, 252, 0.18)");
    aura.addColorStop(0.78, "rgba(244, 114, 182, 0.08)");
    aura.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(x, canopyCenterY, width * 0.94 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // 3. Deep emerald & indigo-tinted back canopy foliage silhouette
    const backPuffs = [
      { dx: -width * 0.28, dy: -totalH * 0.61, r: 21 },
      { dx: width * 0.28, dy: -totalH * 0.63, r: 21 },
      { dx: -width * 0.16, dy: -totalH * 0.85, r: 20 },
      { dx: width * 0.16, dy: -totalH * 0.85, r: 20 },
      { dx: 0, dy: -totalH * 0.93, r: 19 },
    ];
    backPuffs.forEach((bp) => {
      ctx.fillStyle = "#04392b";
      ctx.beginPath();
      ctx.arc(x + bp.dx + sway * 0.4, baseY + bp.dy, bp.r, 0, Math.PI * 2);
      ctx.fill();
    });

    // 4. Buttress Roots Gripping the Soil (4 curved spurs with dark underside shading)
    const rootSpurs = [
      { dir: -1, spread: 21, arch: 7.5, thick: 4.4 },
      { dir: -1, spread: 13.5, arch: 5.5, thick: 3.4 },
      { dir: 1, spread: 14.5, arch: 5.8, thick: 3.5 },
      { dir: 1, spread: 21.5, arch: 7.8, thick: 4.5 },
    ];
    rootSpurs.forEach((rs) => {
      const rx0 = x + rs.dir * 5;
      const ry0 = baseY - 11;
      const rxCtrl = x + rs.dir * (rs.spread * 0.62);
      const ryCtrl = baseY - rs.arch;
      const rxEnd = x + rs.dir * rs.spread;
      const ryEnd = baseY + 0.4;

      // Dark soil-grip underside shadow
      ctx.strokeStyle = "#1c0a02";
      ctx.lineWidth = rs.thick + 1.6;
      ctx.beginPath();
      ctx.moveTo(rx0, ry0 + 1.2);
      ctx.quadraticCurveTo(rxCtrl, ryCtrl + 1.6, rxEnd, ryEnd + 0.8);
      ctx.stroke();

      // Main root spur body
      const rGrad = ctx.createLinearGradient(rx0, ry0, rxEnd, ryEnd);
      rGrad.addColorStop(0, "#5c280a");
      rGrad.addColorStop(0.55, "#7c3aed".replace("#7c3aed", "#78350f"));
      rGrad.addColorStop(1, "#3b1704");
      ctx.strokeStyle = rGrad;
      ctx.lineWidth = rs.thick;
      ctx.beginPath();
      ctx.moveTo(rx0, ry0);
      ctx.quadraticCurveTo(rxCtrl, ryCtrl, rxEnd, ryEnd);
      ctx.stroke();

      // Warm amber highlight along top edge of root spur
      ctx.strokeStyle = allFour ? "rgba(253, 224, 71, 0.55)" : "rgba(217, 119, 6, 0.48)";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(rx0, ry0 - rs.thick * 0.32);
      ctx.quadraticCurveTo(rxCtrl, ryCtrl - rs.thick * 0.32, rxEnd - rs.dir * 1.5, ryEnd - 0.6);
      ctx.stroke();
    });

    // 5. Twisted Twin-Strand Ancient Trunk with Dark Inner Shadow Crevice
    const leftRidge = [
      { x: x - 11.5, y: baseY - 1 },
      { x: x - 7.8, y: baseY - totalH * 0.25 },
      { x: x - 4.2, y: baseY - totalH * 0.52 },
      { x: x - 6.8, y: baseY - totalH * 0.76 },
      { x: x - 4.4, y: trunkTop + 4 },
    ];
    const rightRidge = [
      { x: x + 11.5, y: baseY - 1 },
      { x: x + 6.4, y: baseY - totalH * 0.28 },
      { x: x + 8.2, y: baseY - totalH * 0.54 },
      { x: x + 4.4, y: baseY - totalH * 0.78 },
      { x: x + 4.6, y: trunkTop + 4 },
    ];

    // Base trunk silhouette
    const trunkGrad = ctx.createLinearGradient(x - 14, baseY, x + 14, trunkTop);
    trunkGrad.addColorStop(0, "#240d03");
    trunkGrad.addColorStop(0.32, "#592509");
    trunkGrad.addColorStop(0.68, "#854d0e");
    trunkGrad.addColorStop(1, "#3f1703");

    ctx.fillStyle = trunkGrad;
    ctx.strokeStyle = allFour ? "#fde047" : "#b45309";
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(leftRidge[0].x, leftRidge[0].y);
    ctx.bezierCurveTo(
      leftRidge[1].x,
      leftRidge[1].y,
      leftRidge[2].x,
      leftRidge[2].y,
      leftRidge[3].x,
      leftRidge[3].y
    );
    ctx.lineTo(leftRidge[4].x, leftRidge[4].y);
    ctx.lineTo(rightRidge[4].x, rightRidge[4].y);
    ctx.lineTo(rightRidge[3].x, rightRidge[3].y);
    ctx.bezierCurveTo(
      rightRidge[2].x,
      rightRidge[2].y,
      rightRidge[1].x,
      rightRidge[1].y,
      rightRidge[0].x,
      rightRidge[0].y
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Left & right interwoven bark ridges
    ctx.strokeStyle = "rgba(180, 83, 9, 0.75)";
    ctx.lineWidth = 3.1;
    ctx.beginPath();
    ctx.moveTo(x - 6.8, baseY - 4);
    ctx.bezierCurveTo(x - 1.5, baseY - totalH * 0.3, x - 6.2, baseY - totalH * 0.58, x - 2.2, trunkTop + 7);
    ctx.stroke();

    ctx.strokeStyle = "rgba(120, 53, 15, 0.85)";
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(x + 6.5, baseY - 4);
    ctx.bezierCurveTo(x + 2.0, baseY - totalH * 0.32, x + 6.0, baseY - totalH * 0.6, x + 2.4, trunkTop + 7);
    ctx.stroke();

    // Dark inner shadow crevice winding between the twin strands
    ctx.strokeStyle = "#190801";
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(x - 0.5, baseY - 3);
    ctx.bezierCurveTo(x + 3.2, baseY - totalH * 0.28, x - 3.4, baseY - totalH * 0.58, x + 0.4, trunkTop + 8);
    ctx.stroke();

    // 6. Subtle Carved Sap Vein / Glowing Heartwood Rune (brightens as more birds roost)
    const runeIntensity = 0.28 + birdRatio * 0.62 + (allFour ? 0.1 : 0);
    const veinAlpha = runeIntensity * (0.85 + 0.15 * Math.sin(t * 3.0));
    const veinColor = allFour ? "#fef08a" : birdRatio >= 0.5 ? "#67e8f9" : "#34d399";

    ctx.save();
    ctx.globalAlpha = clamp(veinAlpha * 0.55, 0.15, 0.9);
    ctx.strokeStyle = veinColor;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(x - 0.4, baseY - 6);
    ctx.bezierCurveTo(x + 3.0, baseY - totalH * 0.28, x - 3.1, baseY - totalH * 0.56, x + 0.3, trunkTop + 14);
    ctx.stroke();

    ctx.globalAlpha = clamp(veinAlpha, 0.25, 1);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(x - 0.4, baseY - 6);
    ctx.bezierCurveTo(x + 3.0, baseY - totalH * 0.28, x - 3.1, baseY - totalH * 0.56, x + 0.3, trunkTop + 14);
    ctx.stroke();

    // Delicate glowing rune diamonds & side leaf-scrolls along the vein
    [0.24, 0.44, 0.64].forEach((hFrac, idx) => {
      const ry = baseY - totalH * hFrac;
      const rx = x + (idx % 2 === 0 ? 1.1 : -1.1);
      ctx.fillStyle = veinColor;
      ctx.beginPath();
      ctx.moveTo(rx, ry - 2.4);
      ctx.lineTo(rx + 1.8, ry);
      ctx.lineTo(rx, ry + 2.4);
      ctx.lineTo(rx - 1.8, ry);
      ctx.closePath();
      ctx.fill();
    });
    ctx.restore();

    // Tiny clover & grass blades nestled along the root-soil line
    const grassTufts = [
      { gx: x - 18, tilt: -0.45, h: 4.5, col: "#10b981" },
      { gx: x - 15.5, tilt: -0.15, h: 5.5, col: "#34d399" },
      { gx: x - 9, tilt: -0.25, h: 4.2, col: "#059669" },
      { gx: x + 8.5, tilt: 0.25, h: 4.4, col: "#059669" },
      { gx: x + 15, tilt: 0.18, h: 5.6, col: "#34d399" },
      { gx: x + 18.2, tilt: 0.48, h: 4.6, col: "#10b981" },
    ];
    grassTufts.forEach((gt) => {
      ctx.strokeStyle = gt.col;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(gt.gx, baseY + 0.4);
      ctx.quadraticCurveTo(
        gt.gx + gt.tilt * 3,
        baseY - gt.h * 0.6,
        gt.gx + gt.tilt * 5.5,
        baseY - gt.h
      );
      ctx.stroke();
    });

    // Tiny 3-leaf clover clusters by the outer roots
    [
      [x - 13, baseY - 0.8],
      [x + 12.8, baseY - 0.8],
    ].forEach(([cx, cy]) => {
      ctx.fillStyle = "#34d399";
      [
        [-1.3, -0.4],
        [1.3, -0.4],
        [0, -1.7],
      ].forEach(([ox, oy]) => {
        ctx.beginPath();
        ctx.arc(cx + ox, cy + oy, 1.15, 0, Math.PI * 2);
        ctx.fill();
      });
    });

    // 7. Four sculpted roosting branches matching getFloorAnchor(0..3)
    const floorH = (totalH - 18) / 4;
    const branches = [
      { side: -1, reach: width * 0.38, y: baseY - floorH * 0.96, leafCol: "#059669", budCol: "#e2e8f0" },
      { side: 1, reach: width * 0.38, y: baseY - floorH * 1.76, leafCol: "#10b981", budCol: "#fde047" },
      { side: -1, reach: width * 0.35, y: baseY - floorH * 2.56, leafCol: "#34d399", budCol: "#67e8f9" },
      { side: 1, reach: width * 0.35, y: baseY - floorH * 3.36, leafCol: "#10b981", budCol: "#fb923c" },
    ];

    if (showBranches) {
      branches.forEach((br, idx) => {
        const tipSway = sway * (0.45 + idx * 0.14);
        const startX = x + br.side * 3.8;
        const startY = br.y + 4;
        const midX = x + br.side * (br.reach * 0.52);
        const midY = br.y - 1.5 + tipSway * 0.3;
        const endX = x + br.side * br.reach + tipSway * 0.4;
        const endY = br.y - 4.2 + tipSway * 0.5;

        ctx.strokeStyle = "#3b1503";
        ctx.lineWidth = 5.6 - idx * 0.3;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.quadraticCurveTo(midX, midY, endX, endY);
        ctx.stroke();

        ctx.strokeStyle = "#92400e";
        ctx.lineWidth = 3.5 - idx * 0.25;
        ctx.beginPath();
        ctx.moveTo(startX, startY - 0.4);
        ctx.quadraticCurveTo(midX, midY - 0.5, endX, endY - 0.5);
        ctx.stroke();

        // Golden-emerald sap shimmer along top edge of branch
        ctx.strokeStyle = allFour ? "rgba(254, 240, 138, 0.85)" : "rgba(253, 224, 71, 0.68)";
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.moveTo(startX + br.side, startY - 1.6);
        ctx.quadraticCurveTo(midX, midY - 1.8, endX, endY - 1.6);
        ctx.stroke();

        // Secondary twig fork
        const forkX = midX + br.side * 4;
        const forkY = midY - 1;
        ctx.strokeStyle = "#78350f";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(forkX, forkY);
        ctx.lineTo(forkX + br.side * 6, forkY - 6);
        ctx.stroke();

        // Multi-toned lush leaf cluster at branch tip
        const leafX = endX + br.side * 3.5;
        const leafY = endY - 1;
        ctx.fillStyle = "#064e3b";
        ctx.beginPath();
        ctx.arc(leafX + br.side * 2, leafY + 2, 6.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = br.leafCol;
        ctx.beginPath();
        ctx.arc(leafX, leafY - 1, 6.5, 0, Math.PI * 2);
        ctx.arc(leafX + br.side * 4.2, leafY - 3, 4.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#a7f3d0";
        ctx.beginPath();
        ctx.arc(leafX - br.side * 1.2, leafY - 3.2, 2.3, 0, Math.PI * 2);
        ctx.fill();

        // Hanging luminous lantern-blossom tinted to that branch's bird essence
        const budX = endX - br.side * 2;
        const budY = endY + 5.8 + Math.sin(t * 2.8 + idx) * 1.1;
        ctx.strokeStyle = "#fde68a";
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(endX - br.side * 2, endY + 1);
        ctx.lineTo(budX, budY);
        ctx.stroke();

        const budGlow = ctx.createRadialGradient(budX, budY + 1, 0.5, budX, budY + 1, 6.2);
        budGlow.addColorStop(0, "rgba(255, 255, 255, 0.95)");
        budGlow.addColorStop(0.45, br.budCol + "cc");
        budGlow.addColorStop(1, "rgba(253, 224, 71, 0)");
        ctx.fillStyle = budGlow;
        ctx.beginPath();
        ctx.arc(budX, budY + 1, 6.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(budX, budY + 1, 1.7, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // 8. Layered emerald, jade, turquoise & sunlit gold crown canopy
    const crownY = trunkTop - 4;
    const crownPuffs = [
      { dx: -22, dy: 5.5, r: 16.5, c0: "#34d399", c1: "#065f46" },
      { dx: 22, dy: 5.5, r: 16.5, c0: "#6ee7b7", c1: "#065f46" },
      { dx: -13, dy: -6, r: 17.5, c0: "#a7f3d0", c1: "#059669" },
      { dx: 13, dy: -6, r: 17.5, c0: "#99f6e4", c1: "#047857" },
      { dx: 0, dy: -11.5, r: 19.5, c0: allFour ? "#fef9c3" : "#d1fae5", c1: "#10b981" },
    ];
    crownPuffs.forEach((p) => {
      const px = x + p.dx + sway * 0.55;
      const py = crownY + p.dy;
      const g = ctx.createRadialGradient(px - 3, py - 4, 2, px, py, p.r);
      g.addColorStop(0, p.c0);
      g.addColorStop(0.7, p.c1);
      g.addColorStop(1, "#064e3b");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, p.r, 0, Math.PI * 2);
      ctx.fill();
    });

    // Canopy starlight blossoms & golden rim-light
    const starBlossoms = [
      { bx: -15, by: 2, col: "#fde047" },
      { bx: 16, by: 1, col: "#67e8f9" },
      { bx: -7, by: -12, col: "#f9a8d4" },
      { bx: 8, by: -13, col: "#fef08a" },
      { bx: 0, by: -4, col: "#ffffff" },
    ];
    starBlossoms.forEach((sb, idx) => {
      const bx = x + sb.bx + sway * 0.55;
      const by = crownY + sb.by;
      const twinkle = 0.65 + 0.35 * Math.sin(t * 3.2 + idx * 1.4);
      ctx.save();
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = sb.col;
      ctx.beginPath();
      ctx.arc(bx, by, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    ctx.strokeStyle = allFour ? "rgba(254, 240, 138, 0.82)" : "rgba(167, 243, 208, 0.52)";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(x + sway * 0.55, crownY - 11.5, 19, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    // 9. Orbiting firefly, prism & starlight spores around the branches
    const sporeCols = ["#fef08a", "#c4b5fd", "#67e8f9", "#f9a8d4"];
    for (let i = 0; i < 10; i++) {
      const a = t * 1.1 + i * 0.628;
      const mx = x + Math.cos(a) * (width * 0.41);
      const my = baseY - totalH * 0.56 + Math.sin(a * 1.35 + i) * (totalH * 0.36);
      const alpha = 0.45 + 0.55 * Math.sin(t * 3.4 + i * 1.7);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = sporeCols[i % sporeCols.length];
      ctx.beginPath();
      ctx.arc(mx, my, i % 3 === 0 ? 2.0 : 1.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawFourFloorRoost(av) {
    const t = av ? av.clock : 0;
    const dragging = !!(av && av.roostDrag);
    const planted = isRoostTreePlanted(av);

    if (!planted) {
      if (
        state &&
        (state.tool === "roostTree" || state.mode === "roostTree") &&
        state.hoverPos &&
        state.hoverPos.y < layout.surfaceHeight + 12
      ) {
        const col = Math.floor((state.hoverPos.x - layout.gridLeft) / layout.tileW);
        if (col >= 0 && col < COLS) {
          const valid = !roostValidCol(col);
          const px = layout.gridLeft + (col + 0.5) * layout.tileW;
          ctx.save();
          ctx.globalAlpha = valid ? 0.55 : 0.22;
          drawMagicalRoostTreeArt(px, layout.surfaceHeight - 2, 82, 92, t, false, false, 0);
          ctx.restore();
        }
      }
      return;
    }

    const allFour = hasAllFourBirds();
    const roostingCount = Array.isArray(av.birds)
      ? av.birds.filter((b) => b && b.status === "roosting").length
      : 0;
    const rb = getRoostBounds();
    const { x, baseY, totalH, width } = rb;
    const top = baseY - totalH;

    ctx.save();
    if (dragging) {
      ctx.globalAlpha = 0.88;
      const hoverCol = clamp(Math.floor((x - layout.gridLeft) / layout.tileW), 0, COLS - 1);
      const valid = !roostValidCol(hoverCol);
      const snapX = layout.gridLeft + (hoverCol + 0.5) * layout.tileW;
      ctx.strokeStyle = valid ? "rgba(110, 231, 183, 0.9)" : "rgba(248, 113, 113, 0.9)";
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 2;
      ctx.strokeRect(snapX - width * 0.5, top, width, totalH);
      ctx.setLineDash([]);
    }

    drawMagicalRoostTreeArt(x, baseY, width, totalH, t, allFour, true, roostingCount);
    ctx.restore();
  }

  // ---------- Drawing: Glowing Nest Incubators ----------
  function drawIncubators(av) {
    if (!Array.isArray(av.incubators) || av.incubators.length === 0) return;
    const t = av.clock;

    av.incubators.forEach((inc) => {
      const spec = EGG_SPECS[inc.eggType] || EGG_SPECS.silver;
      const cx = layout.gridLeft + (inc.c + 0.5) * layout.tileW;
      const cy = layout.gridTop + (inc.r + 0.5) * layout.tileH;
      const tileMin = Math.min(layout.tileW, layout.tileH);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      if (inc.hatched) {
        const softGlow = ctx.createRadialGradient(0, 3, 1, 0, 3, tileMin * 0.42);
        softGlow.addColorStop(0, spec.glow + "33");
        softGlow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = softGlow;
        ctx.beginPath();
        ctx.arc(0, 3, tileMin * 0.42, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#5c2b0e";
        ctx.strokeStyle = "rgba(253, 230, 138, 0.45)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(0, 5, 11, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = spec.glow;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-4, 4);
        ctx.quadraticCurveTo(0, 1.5, 5, 3.5);
        ctx.stroke();

        ctx.restore();
        return;
      }

      const prog = clamp(inc.elapsed / Math.max(1, inc.hatchSec), 0, 1);
      const pulse = 0.88 + 0.12 * Math.sin(t * 3.1 + inc.id);
      const wobble =
        prog > 0.78 ? Math.sin(t * (10 + prog * 10) + inc.id) * ((prog - 0.78) * 0.42) : 0;

      const glowR = tileMin * (0.52 + prog * 0.1) * pulse;
      const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, glowR);
      glow.addColorStop(0, spec.glow + "cc");
      glow.addColorStop(0.55, spec.shellStroke + "55");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, glowR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#451a03";
      ctx.strokeStyle = spec.glow;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(0, 4.5, 12.2, 5.2, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = spec.glow + "55";
      ctx.beginPath();
      ctx.ellipse(0, 4.2, 9.5, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(0, 1.5);
      ctx.rotate(wobble);

      const eggGrad = ctx.createRadialGradient(-2, -4.5, 1, 0, -2, 9.5);
      if (inc.eggType === "silver") {
        eggGrad.addColorStop(0, "#ffffff");
        eggGrad.addColorStop(0.45, "#e2e8f0");
        eggGrad.addColorStop(0.85, "#94a3b8");
        eggGrad.addColorStop(1, "#475569");
      } else if (inc.eggType === "gold") {
        eggGrad.addColorStop(0, "#fefce8");
        eggGrad.addColorStop(0.4, "#fde047");
        eggGrad.addColorStop(0.82, "#eab308");
        eggGrad.addColorStop(1, "#a16207");
      } else if (inc.eggType === "diamond") {
        eggGrad.addColorStop(0, "#ffffff");
        eggGrad.addColorStop(0.35, "#a5f3fc");
        eggGrad.addColorStop(0.75, "#38bdf8");
        eggGrad.addColorStop(1, "#0369a1");
      } else {
        eggGrad.addColorStop(0, "#fef08a");
        eggGrad.addColorStop(0.4, "#fb923c");
        eggGrad.addColorStop(0.78, "#ef4444");
        eggGrad.addColorStop(1, "#7f1d1d");
      }

      ctx.fillStyle = eggGrad;
      ctx.strokeStyle = spec.shellStroke;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.ellipse(0, -2.5, 5.8, 7.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
      ctx.beginPath();
      ctx.ellipse(-2.1, -5.8, 1.3, 2.4, -0.35, 0, Math.PI * 2);
      ctx.fill();

      if (prog > 0.75) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-1.5, -5.5);
        ctx.lineTo(0.4, -3.5);
        ctx.lineTo(-0.8, -1.5);
        if (prog > 0.88) {
          ctx.lineTo(1.8, -0.2);
        }
        ctx.stroke();
      }

      ctx.restore();

      const nestGrad = ctx.createLinearGradient(-12, 3, 12, 9);
      nestGrad.addColorStop(0, "#78350f");
      nestGrad.addColorStop(0.5, "#92400e");
      nestGrad.addColorStop(1, "#451a03");
      ctx.fillStyle = nestGrad;
      ctx.strokeStyle = spec.glow;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(0, 5.2, 12.2, 4.6, 0, 0, Math.PI);
      ctx.quadraticCurveTo(0, 7.6, -12.2, 5.2);
      ctx.fill();
      ctx.stroke();

      const ringR = 11.2;
      ctx.strokeStyle = "rgba(15, 23, 42, 0.5)";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, -1, ringR, 0, Math.PI * 2);
      ctx.stroke();

      const endAng = -Math.PI / 2 + Math.PI * 2 * prog;
      ctx.strokeStyle = spec.glow;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, -1, ringR, -Math.PI / 2, endAng);
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(Math.cos(endAng) * ringR, -1 + Math.sin(endAng) * ringR, 1.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    });
  }

  function drawFeatherPlume(x0, y0, x1, y1, color, width = 1.2) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) * 0.5, (y0 + y1) * 0.5 - 1.4, x1, y1);
    ctx.stroke();
    ctx.restore();
  }

  // ---------- Drawing: Distinct Mythical Birds with Richer Feathers & Wings ----------
  function drawSingleMythicalBird(bird, t, scaleOverride = null) {
    const rb = getRoostBounds();
    const isRoosting = bird.status === "roosting" && (bird.wingSpread ?? 0) < 0.35;
    const baseScale =
      scaleOverride !== null
        ? scaleOverride
        : isRoosting
          ? clamp(rb.floorH / 18.5, 0.85, 1.08)
          : 1.18;

    const activeWing = isRoosting ? 1.08 : 1.36;
    const spread = clamp(bird.wingSpread ?? 0.5, 0, 1);
    const flap = Math.sin(bird.wingPhase || t * 5) * (0.18 + spread * 0.56);
    const dir = bird.dir || 1;
    const tilt = bird.tilt || 0;

    ctx.save();
    ctx.translate(bird.x, bird.y);
    ctx.scale(dir * baseScale, baseScale);
    ctx.rotate(tilt * dir);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (bird.type === "silver") {
      // ALICANTO (Floor 0): Layered silver-gold-copper metallic feathers, scalloped breast, 5-plume fan tail
      const shift = (Math.sin(t * 0.9) + 1) * 0.5;
      const sheenCol = shift > 0.65 ? "#fde047" : shift < 0.3 ? "#67e8f9" : "#e2e8f0";

      const aura = ctx.createRadialGradient(0, 0, 1, 0, 0, isRoosting ? 14 : 18);
      aura.addColorStop(0, "rgba(226, 232, 240, 0.24)");
      aura.addColorStop(0.55, shift > 0.5 ? "rgba(250, 204, 21, 0.14)" : "rgba(103, 232, 249, 0.14)");
      aura.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, isRoosting ? 14 : 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.25;
      const legY = isRoosting ? 8.2 : 6.4;
      ctx.beginPath();
      ctx.moveTo(-1.5, 3.8);
      ctx.lineTo(-2.4, legY * 0.72);
      ctx.lineTo(-2.8, legY);
      ctx.lineTo(-4.6, legY + 1.1);
      ctx.moveTo(-2.8, legY);
      ctx.lineTo(-1.5, legY + 1.0);
      ctx.moveTo(1.8, 3.8);
      ctx.lineTo(2.2, legY * 0.72);
      ctx.lineTo(2.4, legY);
      ctx.lineTo(4.4, legY + 1.1);
      ctx.moveTo(2.4, legY);
      ctx.lineTo(1.1, legY + 1.0);
      ctx.stroke();

      [-2.0, -1.0, 0, 1.0, 2.0].forEach((tyOff, idx) => {
        const col = idx === 2 ? "#fbbf24" : idx % 2 === 0 ? "#94a3b8" : "#e2e8f0";
        drawFeatherPlume(-5.5, 1.2, -16.8, 2.2 + tyOff * 1.35, col, 1.35);
      });

      const farW = ctx.createLinearGradient(1, -9 * activeWing, -20 * activeWing, 2);
      farW.addColorStop(0, "#f8fafc");
      farW.addColorStop(0.45, "#f59e0b");
      farW.addColorStop(0.8, "#b45309");
      farW.addColorStop(1, "#475569");
      ctx.fillStyle = farW;
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(1, -1);
      ctx.quadraticCurveTo(
        -8.5 * activeWing,
        (-11.5 - flap * 10) * activeWing,
        (-19.5 - spread * 4) * activeWing,
        (-5 - flap * 9) * activeWing
      );
      ctx.quadraticCurveTo(-8.5 * activeWing, 1.8, 1, 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const bodyG = ctx.createLinearGradient(-7, -4.5, 7, 5);
      bodyG.addColorStop(0, "#f8fafc");
      bodyG.addColorStop(0.45, sheenCol);
      bodyG.addColorStop(0.8, "#94a3b8");
      bodyG.addColorStop(1, "#475569");
      ctx.fillStyle = bodyG;
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.ellipse(0, 0.8, 7.9, 4.7, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "rgba(251, 191, 36, 0.65)";
      ctx.lineWidth = 0.7;
      [
        [2.2, -0.5],
        [3.6, 1.2],
        [1.2, 2.2],
      ].forEach(([bx, by]) => {
        ctx.beginPath();
        ctx.arc(bx, by, 1.7, -0.4, 1.2);
        ctx.stroke();
      });

      const wg = ctx.createLinearGradient(1.5, -8 * activeWing, -23 * activeWing, 5.5 * activeWing);
      wg.addColorStop(0, "#f8fafc");
      wg.addColorStop(0.35, sheenCol);
      wg.addColorStop(0.7, "#d97706");
      wg.addColorStop(1, "#0284c7");
      ctx.fillStyle = wg;
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(1.5, -0.4);
      ctx.quadraticCurveTo(
        -10 * activeWing,
        (-11 - flap * 12) * activeWing,
        (-21.5 - spread * 4.5) * activeWing,
        (-1.5 - flap * 10) * activeWing
      );
      ctx.quadraticCurveTo(-10.5 * activeWing, 7.2 * activeWing, 1.2, 2.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(-2, -1.8 - flap * 2);
      ctx.quadraticCurveTo(-8, -3.5 - flap * 4, -13, 0.5 - flap * 3);
      ctx.stroke();

      [-4.5, -8.5, -12.5, -16.5].forEach((fx, idx) => {
        drawFeatherPlume(
          fx,
          -1.4 - flap * (2.5 + idx * 0.5),
          fx - 4.4,
          3.4 - flap * (2 + idx * 0.4),
          idx % 2 === 0 ? "#fde047" : "#38bdf8",
          0.85
        );
      });

      ctx.fillStyle = "#f1f5f9";
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(6.5, -2.5, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      drawFeatherPlume(5.4, -5.8, 1.8, -7.8, "#fbbf24", 1.0);

      ctx.fillStyle = "#d97706";
      ctx.strokeStyle = "#78350f";
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(9.5, -3.5);
      ctx.quadraticCurveTo(13.6, -3.2, 13.1, -0.3);
      ctx.lineTo(9.6, -1.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#0284c7";
      ctx.beginPath();
      ctx.arc(7.6, -3.0, 1.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.arc(7.8, -3.2, 0.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (bird.type === "gold") {
      // CALADRIUS (Floor 1): Ivory-gold plumage, layered heron wing lines, golden collar & crown plume
      const halo = ctx.createRadialGradient(5.5, -6, 1, 5.5, -6, isRoosting ? 12 : 15);
      halo.addColorStop(0, "rgba(254, 249, 195, 0.28)");
      halo.addColorStop(0.6, "rgba(253, 224, 71, 0.14)");
      halo.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(5.5, -6, isRoosting ? 12 : 15, 0, Math.PI * 2);
      ctx.fill();

      if (isRoosting) {
        ctx.strokeStyle = "#d97706";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-1, 4.2);
        ctx.lineTo(-1.2, 7.8);
        ctx.moveTo(1.6, 4.2);
        ctx.lineTo(1.8, 7.8);
        ctx.stroke();
      }

      [-1.8, -0.6, 0.6, 1.8].forEach((tyOff, idx) => {
        drawFeatherPlume(-5.2, 1.2, -15.5, 2.5 + tyOff * 1.35, idx % 2 === 0 ? "#fef3c7" : "#f59e0b", 1.25);
      });

      ctx.fillStyle = "#fef3c7";
      ctx.strokeStyle = "#d97706";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(1, -1);
      ctx.quadraticCurveTo(
        -8 * activeWing,
        isRoosting ? -5.0 : (-13 - flap * 10) * activeWing,
        isRoosting ? -12.5 : -20 * activeWing,
        isRoosting ? 0.8 : (-4.5 - flap * 9) * activeWing
      );
      ctx.quadraticCurveTo(-7.5 * activeWing, 2.0, 1, 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const goldWingGrad = ctx.createLinearGradient(1, -7.5 * activeWing, -22 * activeWing, 5.5 * activeWing);
      goldWingGrad.addColorStop(0, "#fffbeb");
      goldWingGrad.addColorStop(0.5, "#fef08a");
      goldWingGrad.addColorStop(1, "#f59e0b");
      ctx.fillStyle = goldWingGrad;
      ctx.strokeStyle = "#d97706";
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(1, -0.5);
      ctx.quadraticCurveTo(
        -8.5 * activeWing,
        isRoosting ? -5.6 : (-12.5 - flap * 12) * activeWing,
        isRoosting ? -13.5 : -21.5 * activeWing,
        isRoosting ? 1.2 : (-3 - flap * 10) * activeWing
      );
      ctx.quadraticCurveTo(-8 * activeWing, 6.8 * activeWing, 1.5, 2.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      [-4.0, -7.5, -11.0, -14.5].forEach((fx, idx) => {
        drawFeatherPlume(
          fx,
          -1.2 - (isRoosting ? 0 : flap * 2.5),
          fx - 3.6,
          3.3 - (isRoosting ? 0 : flap * 2),
          idx % 2 === 0 ? "#d97706" : "#fbbf24",
          0.8
        );
      });

      const bodyG = ctx.createLinearGradient(-6, -3, 6, 5);
      bodyG.addColorStop(0, "#fffbeb");
      bodyG.addColorStop(0.65, "#fef3c7");
      bodyG.addColorStop(1, "#fde68a");
      ctx.fillStyle = bodyG;
      ctx.strokeStyle = "#d97706";
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.ellipse(0, 1.1, 7.1, 4.3, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "#d97706";
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(4.2, -0.5);
      ctx.bezierCurveTo(6.6, -3.2, 5.2, -6.2, 6.8, -8.2);
      ctx.stroke();

      ctx.strokeStyle = "#fffbeb";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(4.2, -0.5);
      ctx.bezierCurveTo(6.6, -3.2, 5.2, -6.2, 6.8, -8.2);
      ctx.stroke();

      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(2.6, -1.6);
      ctx.quadraticCurveTo(4.4, -0.6, 5.8, -1.8);
      ctx.stroke();

      ctx.fillStyle = "#fffbeb";
      ctx.strokeStyle = "#d97706";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(7.1, -8.6, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      drawFeatherPlume(5.6, -11.2, 1.2, -13.8, "#f59e0b", 1.05);
      drawFeatherPlume(6.4, -11.5, 2.6, -14.8, "#fde047", 0.9);

      ctx.fillStyle = "#d97706";
      ctx.beginPath();
      ctx.moveTo(9.8, -9.2);
      ctx.lineTo(13.6, -8.4);
      ctx.lineTo(9.8, -7.6);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#0284c7";
      ctx.beginPath();
      ctx.arc(8.0, -8.9, 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(8.2, -9.1, 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (bird.type === "diamond") {
      // HUMA (Floor 2): Kaleidoscopic turquoise/emerald/amber/magenta plumage, 3 ribbon tails, detailed wing feathers
      const aura = ctx.createRadialGradient(0, 0, 1, 0, 0, isRoosting ? 14 : 18);
      aura.addColorStop(0, "rgba(103, 232, 249, 0.24)");
      aura.addColorStop(0.55, "rgba(245, 158, 11, 0.14)");
      aura.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, isRoosting ? 14 : 18, 0, Math.PI * 2);
      ctx.fill();

      const wave1 = Math.sin(t * 4.5 + bird.wingPhase * 0.4) * 3.4;
      const wave2 = Math.cos(t * 4.0 + bird.wingPhase * 0.4) * 3.2;

      const tailG1 = ctx.createLinearGradient(-5, -0.5, -26, 2);
      tailG1.addColorStop(0, "#0284c7");
      tailG1.addColorStop(0.5, "#10b981");
      tailG1.addColorStop(1, "#fde047");
      ctx.strokeStyle = tailG1;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-5, -0.4);
      ctx.bezierCurveTo(-12, -3.5 + wave1, -19, 3.5 - wave1, -26, 0.5 + wave1 * 0.6);
      ctx.stroke();

      const tailG2 = ctx.createLinearGradient(-5, 1.5, -24, 5);
      tailG2.addColorStop(0, "#ea580c");
      tailG2.addColorStop(0.55, "#f59e0b");
      tailG2.addColorStop(1, "#38bdf8");
      ctx.strokeStyle = tailG2;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-5, 1.4);
      ctx.bezierCurveTo(-11, 4 + wave2, -17, -1 - wave2, -24, 3.5 + wave2 * 0.5);
      ctx.stroke();

      const tailG3 = ctx.createLinearGradient(-5, 2.4, -21, 6.5);
      tailG3.addColorStop(0, "#9333ea");
      tailG3.addColorStop(1, "#f43f5e");
      ctx.strokeStyle = tailG3;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-5, 2.4);
      ctx.bezierCurveTo(-10, 6 - wave1 * 0.6, -15, 3 + wave1 * 0.6, -21, 6.2 - wave2 * 0.4);
      ctx.stroke();

      const farWing = ctx.createLinearGradient(1, -8.5 * activeWing, -20 * activeWing, 1);
      farWing.addColorStop(0, "#fde047");
      farWing.addColorStop(0.5, "#f97316");
      farWing.addColorStop(1, "#be123c");
      ctx.fillStyle = farWing;
      ctx.strokeStyle = "#881337";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(1, -1);
      ctx.quadraticCurveTo(
        -7.5 * activeWing,
        (-12 - flap * 10) * activeWing,
        -19.5 * activeWing,
        (-4.5 - flap * 9) * activeWing
      );
      ctx.quadraticCurveTo(-7 * activeWing, 0.5, 1, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const bodyG = ctx.createLinearGradient(-6, -5, 7, 5);
      bodyG.addColorStop(0, "#0284c7");
      bodyG.addColorStop(0.4, "#10b981");
      bodyG.addColorStop(0.75, "#f59e0b");
      bodyG.addColorStop(1, "#ea580c");
      ctx.fillStyle = bodyG;
      ctx.strokeStyle = "#0f766e";
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.ellipse(0, 0.2, 7.7, 4.4, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(3.5, -1.8);
      ctx.lineTo(5.2, 0.2);
      ctx.lineTo(3.2, 2.2);
      ctx.stroke();

      const nearWing = ctx.createLinearGradient(2, -7.5 * activeWing, -22.5 * activeWing, 5.5 * activeWing);
      nearWing.addColorStop(0, "#e0f2fe");
      nearWing.addColorStop(0.32, "#0284c7");
      nearWing.addColorStop(0.68, "#10b981");
      nearWing.addColorStop(1, "#f59e0b");
      ctx.fillStyle = nearWing;
      ctx.strokeStyle = "#0e7490";
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(1.2, -0.2);
      ctx.quadraticCurveTo(
        -8.5 * activeWing,
        (-10.5 - flap * 11) * activeWing,
        -21.5 * activeWing,
        (-1.5 - flap * 10) * activeWing
      );
      ctx.quadraticCurveTo(-9.5 * activeWing, 6.4 * activeWing, 1, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      [-4.5, -8.5, -12.5, -16.5].forEach((fx, idx) => {
        drawFeatherPlume(
          fx,
          -1.2 - flap * (2.5 + idx * 0.4),
          fx - 4.0,
          3.2 - flap * (2 + idx * 0.3),
          idx % 2 === 0 ? "#fde047" : "#67e8f9",
          0.85
        );
      });

      drawFeatherPlume(5.8, -5.2, -1.0, -9.2, "#f59e0b", 1.25);
      drawFeatherPlume(6.4, -5.5, 0.8, -10.4, "#38bdf8", 1.05);
      ctx.fillStyle = "#06b6d4";
      ctx.beginPath();
      ctx.arc(-1.0, -9.2, 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(0.8, -10.4, 1.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#38bdf8";
      ctx.strokeStyle = "#0369a1";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(6.6, -2.6, 3.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.moveTo(9.5, -3.2);
      ctx.lineTo(13.0, -2.2);
      ctx.lineTo(9.5, -1.4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(7.5, -3.0, 1.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#67e8f9";
      ctx.beginPath();
      ctx.arc(7.7, -3.2, 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // ZHAR-PTITSA / FIREBIRD (Floor 3): Deep crimson-amber-gold plumage, 3 peacock eye-spot plumes, detailed wing barbs
      const glowPulse = 0.92 + 0.08 * Math.sin(t * 3.4);
      const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, (isRoosting ? 15 : 19) * glowPulse);
      aura.addColorStop(0, "rgba(253, 224, 71, 0.32)");
      aura.addColorStop(0.55, "rgba(249, 115, 22, 0.18)");
      aura.addColorStop(1, "rgba(239, 68, 68, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, (isRoosting ? 15 : 19) * glowPulse, 0, Math.PI * 2);
      ctx.fill();

      const tailWave = Math.sin(t * 3.8 + bird.wingPhase * 0.35) * 2.9;
      const tailCoords = [
        { ex: -23.5, ey: -2.4 + tailWave },
        { ex: -25.0, ey: 1.2 - tailWave * 0.4 },
        { ex: -21.5, ey: 4.8 - tailWave * 0.7 },
      ];
      tailCoords.forEach((tc, i) => {
        const tg = ctx.createLinearGradient(-5, 1, tc.ex, tc.ey);
        tg.addColorStop(0, "#b91c1c");
        tg.addColorStop(0.55, "#ea580c");
        tg.addColorStop(1, "#f59e0b");
        ctx.strokeStyle = tg;
        ctx.lineWidth = i === 1 ? 2.1 : 1.7;
        ctx.beginPath();
        ctx.moveTo(-5, 1);
        ctx.quadraticCurveTo(-13, 2.5 + tailWave * (i === 0 ? 1 : -0.6), tc.ex, tc.ey);
        ctx.stroke();

        ctx.fillStyle = "#f59e0b";
        ctx.beginPath();
        ctx.ellipse(tc.ex, tc.ey, 2.9, 2.1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#dc2626";
        ctx.beginPath();
        ctx.arc(tc.ex, tc.ey, 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#0284c7";
        ctx.beginPath();
        ctx.arc(tc.ex + 0.2, tc.ey - 0.15, 0.75, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.fillStyle = "#b91c1c";
      ctx.strokeStyle = "#7f1d1d";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(1, -1);
      ctx.quadraticCurveTo(
        -8 * activeWing,
        (-12 - flap * 10) * activeWing,
        -19.5 * activeWing,
        (-4.5 - flap * 9) * activeWing
      );
      ctx.quadraticCurveTo(-7.5 * activeWing, 1.5, 1, 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const fg = ctx.createLinearGradient(0, -6, 0, 6);
      fg.addColorStop(0, "#fde047");
      fg.addColorStop(0.45, "#ea580c");
      fg.addColorStop(1, "#991b1b");
      ctx.fillStyle = fg;
      ctx.strokeStyle = "#7f1d1d";
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.ellipse(0, 0.4, 7.9, 5.0, -0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "rgba(254, 240, 138, 0.75)";
      ctx.lineWidth = 0.75;
      [
        [2.4, -1.0],
        [3.8, 0.8],
        [1.6, 2.2],
      ].forEach(([bx, by]) => {
        ctx.beginPath();
        ctx.arc(bx, by, 1.7, -0.35, 1.15);
        ctx.stroke();
      });

      const wingG = ctx.createLinearGradient(2, -7.5 * activeWing, -22.5 * activeWing, 5.5 * activeWing);
      wingG.addColorStop(0, "#fef08a");
      wingG.addColorStop(0.35, "#f59e0b");
      wingG.addColorStop(0.7, "#ea580c");
      wingG.addColorStop(1, "#b91c1c");
      ctx.fillStyle = wingG;
      ctx.strokeStyle = "#b45309";
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(1.5, -0.4);
      ctx.quadraticCurveTo(
        -9 * activeWing,
        (-11 - flap * 11.5) * activeWing,
        -21 * activeWing,
        (-2.5 - flap * 10) * activeWing
      );
      ctx.quadraticCurveTo(-9.5 * activeWing, 6.8 * activeWing, 1.2, 2.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      [-4.5, -8.5, -12.5, -16.5].forEach((fx, idx) => {
        drawFeatherPlume(
          fx,
          -1.2 - flap * (2.5 + idx * 0.4),
          fx - 4.0,
          3.3 - flap * (2 + idx * 0.3),
          idx % 2 === 0 ? "#fef08a" : "#fca5a5",
          0.85
        );
      });

      const crestTips = [
        [3.4, -9.6],
        [6.0, -10.8],
        [8.6, -9.5],
      ];
      crestTips.forEach(([cx, cy]) => {
        drawFeatherPlume(6.2, -5.2, cx, cy, "#f59e0b", 1.25);
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.arc(cx, cy, 1.1, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.fillStyle = "#fed7aa";
      ctx.strokeStyle = "#c2410c";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(6.8, -2.6, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#eab308";
      ctx.beginPath();
      ctx.moveTo(9.8, -3.2);
      ctx.lineTo(13.4, -2.0);
      ctx.lineTo(9.8, -1.2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#0284c7";
      ctx.beginPath();
      ctx.arc(7.8, -3.0, 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#bae6fd";
      ctx.beginPath();
      ctx.arc(8.0, -3.2, 0.55, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // ---------- Drawing: Signature Hit Animations for Silver, Gold & Diamond Birds ----------
  function drawBirdHitAnimations(av) {
    if (!Array.isArray(av.strikeAnimations) || av.strikeAnimations.length === 0) return;
    const t = av.clock;

    av.strikeAnimations.forEach((anim) => {
      const p = clamp(anim.timer / Math.max(0.05, anim.dur), 0, 1);
      const env = Math.sin(p * Math.PI);

      ctx.save();
      ctx.translate(anim.x, anim.y);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      if (anim.birdType === "silver") {
        // ALICANTO: Metallic glint-cage / crescent slash folding over the coyote
        const foldAngle = lerp(0.85, 0.16, Math.min(1, p * 1.45));
        const reach = lerp(28, 17, Math.min(1, p * 1.3));

        const glow = ctx.createRadialGradient(0, -2, 1, 0, -2, 24 * (0.7 + env * 0.4));
        glow.addColorStop(0, `rgba(254, 240, 138, ${0.32 * env})`);
        glow.addColorStop(0.6, `rgba(226, 232, 240, ${0.22 * env})`);
        glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, -2, 24 * (0.7 + env * 0.4), 0, Math.PI * 2);
        ctx.fill();

        [-1, 1].forEach((side) => {
          ctx.save();
          ctx.rotate(side * foldAngle);
          const wg = ctx.createLinearGradient(0, -reach, side * reach, 6);
          wg.addColorStop(0, "#ffffff");
          wg.addColorStop(0.5, "#fde047");
          wg.addColorStop(1, "#94a3b8");
          ctx.globalAlpha = 0.85 * env + 0.12;
          ctx.fillStyle = wg;
          ctx.strokeStyle = "#fbbf24";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(0, -5);
          ctx.quadraticCurveTo(side * reach * 0.72, -reach * 0.85, side * reach, 2);
          ctx.quadraticCurveTo(side * reach * 0.55, 8, 0, 4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, -1, reach * 0.88, side > 0 ? -0.9 : Math.PI - 0.5, side > 0 ? 0.5 : Math.PI + 0.9);
          ctx.stroke();
          ctx.restore();
        });

        ctx.globalAlpha = (1 - p) * 0.75;
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2.2 * (1 - p);
        ctx.beginPath();
        ctx.ellipse(0, 1, 10 + p * 22, 4 + p * 8, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (anim.birdType === "gold") {
        // CALADRIUS: Radiant wing-embrace / solar flare pulse around the hawk
        const embrace = lerp(1.0, 0.28, Math.min(1, p * 1.35));
        const span = 24;

        const solar = ctx.createRadialGradient(0, 0, 2, 0, 0, 28 * (0.6 + env * 0.5));
        solar.addColorStop(0, `rgba(255, 251, 235, ${0.55 * env})`);
        solar.addColorStop(0.5, `rgba(253, 224, 71, ${0.32 * env})`);
        solar.addColorStop(1, "rgba(245, 158, 11, 0)");
        ctx.fillStyle = solar;
        ctx.beginPath();
        ctx.arc(0, 0, 28 * (0.6 + env * 0.5), 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = env * 0.75;
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 1.2;
        for (let r = 0; r < 8; r++) {
          const a = (r / 8) * Math.PI * 2 + t * 1.5;
          const r0 = 8 + p * 6;
          const r1 = 16 + env * 12;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
          ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
          ctx.stroke();
        }

        [-1, 1].forEach((side) => {
          const tipX = side * (span * (0.45 + embrace * 0.55));
          const tipY = -6 * embrace + Math.sin(p * Math.PI) * 3;
          const wg = ctx.createLinearGradient(0, -14, tipX, 10);
          wg.addColorStop(0, "#fffbeb");
          wg.addColorStop(0.55, "#fef08a");
          wg.addColorStop(1, "#f59e0b");
          ctx.globalAlpha = 0.85;
          ctx.fillStyle = wg;
          ctx.strokeStyle = "#d97706";
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(0, -7);
          ctx.bezierCurveTo(side * 14, -18, tipX, tipY - 5, tipX, tipY + 4);
          ctx.bezierCurveTo(tipX * 0.85, 12, side * 10, 12, 0, 6);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        });
      } else if (anim.birdType === "diamond") {
        // HUMA: Prismatic ribbon-and-wing whirl tightening around the human target
        const tighten = 1 - Math.min(0.42, p * 0.55);
        const spin = p * Math.PI * 3.2;
        const whirlCols = ["#67e8f9", "#10b981", "#fbbf24", "#f472b6"];

        const aura = ctx.createRadialGradient(0, 0, 1, 0, 0, 26 * tighten);
        aura.addColorStop(0, `rgba(103, 232, 249, ${0.38 * env})`);
        aura.addColorStop(0.6, `rgba(244, 114, 182, ${0.18 * env})`);
        aura.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, 26 * tighten, 0, Math.PI * 2);
        ctx.fill();

        for (let k = 0; k < 3; k++) {
          ctx.strokeStyle = whirlCols[(k + Math.floor(p * 4)) % whirlCols.length];
          ctx.lineWidth = 1.8 - k * 0.3;
          ctx.globalAlpha = 0.82;
          ctx.beginPath();
          const radX = (21 - k * 3.5) * tighten;
          const radY = (11 - k * 1.8) * tighten;
          for (let s = 0; s <= 18; s++) {
            const u = (s / 18) * Math.PI * 1.35 + spin + k * 2.1;
            const px = Math.cos(u) * radX;
            const py = Math.sin(u) * radY;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }

        [-1, 1].forEach((side) => {
          const wx = side * 19 * tighten;
          const wy = -5 * tighten + Math.cos(p * Math.PI * 2) * 3;
          ctx.globalAlpha = 0.85;
          ctx.fillStyle = side > 0 ? "rgba(52, 211, 153, 0.52)" : "rgba(56, 189, 248, 0.52)";
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(0, -4);
          ctx.quadraticCurveTo(wx * 0.7, wy - 9, wx, wy);
          ctx.quadraticCurveTo(wx * 0.65, wy + 10, 0, 5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        });
      }

      ctx.restore();
    });
  }

  // ---------- Drawing: Flight Trails, Hatch Beams, Fusion Coils & Flashes ----------
  function drawBirdTrailRibbon(bird, alphaMult = 1) {
    if (!Array.isArray(bird.trail) || bird.trail.length < 2) return;
    const spec = EGG_SPECS[bird.type] || EGG_SPECS.silver;
    const palette = spec.trailColors || [spec.glow, spec.accent];

    ctx.save();
    ctx.lineCap = "round";
    for (let i = 1; i < bird.trail.length; i++) {
      const p0 = bird.trail[i - 1];
      const p1 = bird.trail[i];
      const ratio = i / bird.trail.length;
      ctx.strokeStyle = palette[i % palette.length];
      ctx.globalAlpha = ratio * 0.62 * alphaMult;
      ctx.lineWidth = 1.3 + ratio * 3.6;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHatchBeams(av) {
    if (!av.hatchBeams.length) return;
    ctx.save();
    av.hatchBeams.forEach((b) => {
      const p = clamp(b.timer / b.dur, 0, 1);
      const alpha = Math.sin(p * Math.PI);
      const beamW = 14 + (1 - p) * 14;
      const g = ctx.createLinearGradient(b.x, b.y, b.x, 12);
      g.addColorStop(0, b.color);
      g.addColorStop(0.5, b.accent);
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.globalAlpha = alpha * 0.42;
      ctx.fillStyle = g;
      ctx.fillRect(b.x - beamW * 0.5, 12, beamW, Math.max(0, b.y - 12));
    });
    ctx.restore();
  }

  function drawMotes(av) {
    if (!av.motes.length) return;
    ctx.save();
    av.motes.forEach((m) => {
      const a = clamp(m.life / m.maxLife, 0, 1);
      ctx.globalAlpha = a * 0.9;
      ctx.fillStyle = m.color;
      if (m.kind === "feather") {
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(m.spin);
        ctx.beginPath();
        ctx.ellipse(0, 0, m.size * 1.4, m.size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.size * (0.5 + 0.5 * a), 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.restore();
  }

  function drawStrikeFlashes(av) {
    if (!av.strikeFlashes.length) return;
    ctx.save();
    av.strikeFlashes.forEach((f) => {
      const p = clamp(f.timer / f.dur, 0, 1);
      const r = (f.big ? 16 : 8) + p * (f.big ? 62 : 26);
      ctx.globalAlpha = (1 - p) * 0.85;
      ctx.strokeStyle = f.color;
      ctx.lineWidth = (1 - p) * (f.big ? 4.2 : 2.6);
      ctx.beginPath();
      ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = f.accent;
      ctx.lineWidth = (1 - p) * 1.5;
      ctx.beginPath();
      ctx.arc(f.x, f.y, r * 0.65, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.restore();
  }

  function drawColossalFusionBird(sov, t, scaleMult = 1) {
    const flap = Math.sin(sov.wingPhase || t * 8) * 0.62;
    const dir = sov.dir || 1;
    const scale = 2.4 * scaleMult;
    const shift = (Math.sin(t * 2.4) + 1) * 0.5;

    ctx.save();
    ctx.translate(sov.x, sov.y);
    ctx.scale(dir * scale, scale);
    ctx.rotate((sov.tilt || 0) * dir);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, 21);
    aura.addColorStop(0, "rgba(254, 249, 195, 0.30)");
    aura.addColorStop(0.4, "rgba(253, 224, 71, 0.20)");
    aura.addColorStop(0.75, "rgba(56, 189, 248, 0.14)");
    aura.addColorStop(1, "rgba(239, 68, 68, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.fill();

    const w1 = Math.sin(t * 5.2) * 3.4;
    const w2 = Math.cos(t * 4.6) * 3.2;
    const tailSpecs = [
      { ex: -27, ey: -4.2 + w1, c0: "#0284c7", c1: "#10b981", c2: "#fde047", eye: true },
      { ex: -29, ey: 0.4 - w2 * 0.75, c0: "#dc2626", c1: "#f97316", c2: "#fef08a", eye: true },
      { ex: -26, ey: 4.8 + w2, c0: "#a855f7", c1: "#38bdf8", c2: "#fde047", eye: true },
      { ex: -23, ey: 7.2 - w1 * 0.5, c0: "#f59e0b", c1: "#fb7185", c2: "#ffffff", eye: false },
    ];
    tailSpecs.forEach((ts) => {
      const tg = ctx.createLinearGradient(-5, 0, ts.ex, ts.ey);
      tg.addColorStop(0, ts.c0);
      tg.addColorStop(0.5, ts.c1);
      tg.addColorStop(1, ts.c2);
      ctx.strokeStyle = tg;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-5.5, 0.5);
      ctx.bezierCurveTo(-13, ts.ey * 0.4 + w1 * 0.4, -20, ts.ey * 0.9 - w2 * 0.3, ts.ex, ts.ey);
      ctx.stroke();

      if (ts.eye) {
        ctx.fillStyle = "#fef08a";
        ctx.beginPath();
        ctx.ellipse(ts.ex, ts.ey, 3.0, 2.1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ef4444";
        ctx.beginPath();
        ctx.arc(ts.ex, ts.ey, 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#67e8f9";
        ctx.beginPath();
        ctx.arc(ts.ex + 0.25, ts.ey - 0.25, 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    const farG = ctx.createLinearGradient(1, -7, -21, 3);
    farG.addColorStop(0, "#ffffff");
    farG.addColorStop(0.35, "#fde047");
    farG.addColorStop(0.7, "#f97316");
    farG.addColorStop(1, "#dc2626");
    ctx.fillStyle = farG;
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(1.5, -1);
    ctx.quadraticCurveTo(-8.5, -13 - flap * 11.5, -21, -5.5 - flap * 10);
    ctx.quadraticCurveTo(-9, 1.8, 1, 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const bodyG = ctx.createLinearGradient(-8, -5, 8, 5);
    bodyG.addColorStop(0, "#0284c7");
    bodyG.addColorStop(0.35, shift > 0.5 ? "#f59e0b" : "#cbd5e1");
    bodyG.addColorStop(0.7, "#fffbeb");
    bodyG.addColorStop(1, "#ea580c");
    ctx.fillStyle = bodyG;
    ctx.strokeStyle = "#b45309";
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.ellipse(0, 0.4, 8.8, 4.9, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    [
      [2.8, -1.2, "#fde047"],
      [4.5, 0.6, "#38bdf8"],
      [2.0, 2.2, "#fb923c"],
    ].forEach(([bx, by, col]) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.arc(bx, by, 1.9, -0.4, 1.2);
      ctx.stroke();
    });

    const nearG = ctx.createLinearGradient(2, -7, -22, 5);
    nearG.addColorStop(0, "#ffffff");
    nearG.addColorStop(0.28, "#67e8f9");
    nearG.addColorStop(0.58, "#10b981");
    nearG.addColorStop(0.84, "#f59e0b");
    nearG.addColorStop(1, "#ef4444");
    ctx.fillStyle = nearG;
    ctx.strokeStyle = "#fef9c3";
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(2, -0.4);
    ctx.quadraticCurveTo(-9.5, -12.5 - flap * 13, -22, -2.5 - flap * 11.5);
    ctx.quadraticCurveTo(-10.5, 6.8, 1.6, 2.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    [-5, -9.5, -14, -18].forEach((fx, idx) => {
      drawFeatherPlume(fx, -1.5 - flap * 4, fx - 3.8, 3.2 + idx * 0.4 - flap * 3, "#ffffff", 0.85);
    });

    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3.3;
    ctx.beginPath();
    ctx.moveTo(4.8, -0.6);
    ctx.bezierCurveTo(7.4, -3.4, 5.8, -6.4, 7.6, -8.4);
    ctx.stroke();

    [
      [4.2, -13.0],
      [7.0, -14.2],
      [9.6, -12.8],
    ].forEach(([cx, cy]) => {
      drawFeatherPlume(7.2, -10.4, cx, cy, "#fde047", 1.35);
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx, cy, 1.15, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(7.8, -8.8, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.moveTo(10.8, -9.6);
    ctx.quadraticCurveTo(15.2, -9.2, 14.5, -6.2);
    ctx.lineTo(10.8, -7.4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#0ea5e9";
    ctx.beginPath();
    ctx.arc(8.8, -9.1, 1.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(9.0, -9.3, 0.65, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawSovereignSerpentTrail(trail, frontSide) {
    if (!Array.isArray(trail) || trail.length < 2) return;
    const cols = ["#ffffff", "#fde047", "#38bdf8", "#fb923c", "#34d399"];
    ctx.save();
    ctx.lineCap = "round";
    for (let i = 1; i < trail.length; i++) {
      const p0 = trail[i - 1];
      const p1 = trail[i];
      const isFront = (p1.z ?? 0) >= 0;
      if (isFront !== frontSide) continue;
      const ratio = i / trail.length;
      ctx.strokeStyle = cols[i % cols.length];
      ctx.globalAlpha = ratio * (frontSide ? 0.78 : 0.4);
      ctx.lineWidth = 2.6 + ratio * 7.8;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawFusionOverlay(av) {
    const fus = av.fusion;
    const wc = state && state.witchCycle;
    if (!fus || !fus.active || !wc || !wc.witch) return;

    const wx = wc.witch.x;
    const wy = wc.witch.y;

    if (fus.phase === "approach") {
      av.birds.forEach((b) => {
        drawBirdTrailRibbon(b, 0.9);
        drawSingleMythicalBird(b, av.clock, 1.15);
      });
      return;
    }

    if (fus.phase === "merging") {
      const p = clamp(fus.timer / fus.mergeDur, 0, 1);
      const cx = fus.mergeCx;
      const cy = fus.mergeCy;

      const birdScale = lerp(1.18, 0.35, p * p);
      av.birds.forEach((b) => {
        drawBirdTrailRibbon(b, 1.0);
        drawSingleMythicalBird(b, av.clock, birdScale);
      });

      ctx.save();
      const coreR = 8 + p * 34;
      const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, coreR);
      g.addColorStop(0, `rgba(255, 255, 255, ${0.35 + p * 0.65})`);
      g.addColorStop(0.45, `rgba(253, 224, 71, ${0.2 + p * 0.5})`);
      g.addColorStop(0.75, `rgba(103, 232, 249, ${0.15 + p * 0.35})`);
      g.addColorStop(1, "rgba(249, 115, 22, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
      ctx.fill();

      if (p > 0.65) {
        const emerge = (p - 0.65) / 0.35;
        ctx.globalAlpha = emerge;
        drawColossalFusionBird(fus.sovereign, av.clock, 0.55 + emerge * 0.45);
      }
      ctx.restore();
      return;
    }

    if (fus.phase === "wrapping") {
      const prog = clamp(fus.timer / fus.wrapDur, 0, 1);
      const sov = fus.sovereign;
      const zVal = sov.z ?? 0;
      const depthScale = 1 + zVal * 0.14;

      drawSovereignSerpentTrail(sov.trail, false);
      if (zVal < 0) {
        drawColossalFusionBird(sov, av.clock, depthScale);
      }

      ctx.save();
      const pulse = 0.9 + 0.1 * Math.sin(av.clock * 8);
      const haloR = (42 - prog * 8) * pulse;
      const g = ctx.createRadialGradient(wx, wy, 4, wx, wy, haloR);
      g.addColorStop(0, `rgba(254, 240, 138, ${0.18 + prog * 0.36})`);
      g.addColorStop(0.6, `rgba(103, 232, 249, ${0.14 + prog * 0.22})`);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(wx, wy, haloR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(wx, wy, 28, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.arc(wx, wy, 28, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
      ctx.stroke();
      ctx.restore();

      drawSovereignSerpentTrail(sov.trail, true);
      if (zVal >= 0) {
        drawColossalFusionBird(sov, av.clock, depthScale);
      }
    }
  }

  function drawMythicAvians() {
    if (!state || state.view !== "burrow") return;
    const av = ensureAvianState();
    if (!av) return;

    drawFourFloorRoost(av);
    drawIncubators(av);
    drawHatchBeams(av);
    drawMotes(av);

    if (av.fusion && av.fusion.active) {
      drawFusionOverlay(av);
    } else {
      av.birds.forEach((bird) => {
        if (bird.status === "wrapping" && bird.wrapJob) {
          const prog = clamp(bird.wrapJob.elapsed / Math.max(0.1, bird.wrapJob.dur), 0, 1);
          const breathe = 0.92 + 0.08 * Math.sin(av.clock * 7.5);
          const tighten = 1 - prog * 0.16;
          ctx.save();
          ctx.translate(bird.x, bird.y);
          ctx.lineCap = "round";
          ctx.lineJoin = "round";

          const auraR = (26 + prog * 8) * breathe;
          const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, auraR);
          aura.addColorStop(0, "rgba(254, 249, 195, 0.24)");
          aura.addColorStop(0.5, `rgba(253, 224, 71, ${0.14 + prog * 0.14})`);
          aura.addColorStop(0.85, "rgba(249, 115, 22, 0.12)");
          aura.addColorStop(1, "rgba(239, 68, 68, 0)");
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(0, 0, auraR, 0, Math.PI * 2);
          ctx.fill();

          [-1, 1].forEach((side) => {
            const outerX = side * (34 * tighten + Math.sin(av.clock * 6 + side) * 2);
            const topY = -23 * breathe;
            const botY = 21 * breathe;

            const wg = ctx.createLinearGradient(0, topY, outerX, botY);
            wg.addColorStop(0, "#ffffff");
            wg.addColorStop(0.35, "#fef08a");
            wg.addColorStop(0.72, "#f97316");
            wg.addColorStop(1, "#dc2626");

            ctx.globalAlpha = 0.84;
            ctx.fillStyle = wg;
            ctx.strokeStyle = "#fef9c3";
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(0, -11 * breathe);
            ctx.bezierCurveTo(side * 16, topY - 4, outerX, topY + 6, outerX * 0.92, 1);
            ctx.bezierCurveTo(outerX, botY - 6, side * 16, botY + 4, 0, 11 * breathe);
            ctx.quadraticCurveTo(side * 11, 0, 0, -11 * breathe);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            ctx.strokeStyle = "rgba(255, 251, 235, 0.72)";
            ctx.lineWidth = 1.0;
            [-0.55, -0.18, 0.18, 0.55].forEach((fFrac, idx) => {
              const fy = fFrac * 15 * breathe;
              const tipX = side * (22 + idx * 2.5) * tighten;
              const tipY = fy + Math.sin(av.clock * 8 + idx) * 2.5;
              ctx.beginPath();
              ctx.moveTo(side * 4, fy);
              ctx.quadraticCurveTo(side * 14, fy - 3, tipX, tipY);
              ctx.stroke();
            });
          });

          ctx.globalAlpha = 0.45 + prog * 0.45;
          ctx.strokeStyle = "#67e8f9";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          for (let s = 0; s <= 24; s++) {
            const u = s / 24;
            const a = u * Math.PI * 4 + av.clock * 6;
            const r = (22 - prog * 5) * (1 - u * 0.25);
            const sx = Math.cos(a) * r;
            const sy = Math.sin(a) * (r * 0.65);
            if (s === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.stroke();

          ctx.globalAlpha = 0.95;
          ctx.strokeStyle = "rgba(15, 23, 42, 0.6)";
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.arc(0, 0, 26, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
          ctx.stroke();
          ctx.restore();
        }

        if (bird.status !== "roosting" || (bird.wingSpread ?? 0) > 0.35) {
          drawBirdTrailRibbon(bird, 0.85);
        }
        drawSingleMythicalBird(bird, av.clock);
      });
    }

    drawCaladriusStatueBlessing(av);
    drawBirdHitAnimations(av);
    drawStrikeFlashes(av);
    drawRoostBranchHover(av);
  }

  function drawCaladriusStatueBlessing(av) {
    if (!av || !state || !state.fairyStatue || state.fairyStatue.ascending) return;
    const cal = Array.isArray(av.birds) ? av.birds.find((b) => b && b.type === "gold" && b.statueBlessing) : null;
    if (!cal || !cal.statueBlessing) return;

    const bl = cal.statueBlessing;
    const st = state.fairyStatue;
    const sf = typeof treeScale === "function" ? treeScale() : 1;
    const sx =
      state.fairyStatueDrag && state.fairyStatueDrag.statue === st
        ? state.fairyStatueDrag.px
        : layout.gridLeft + st.x * layout.tileW;
    const base = layout.surfaceHeight - 2;
    const statueMidY = base - 22 * sf;
    const crestY = base - 42 * sf;
    const t = av.clock || 0;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Detailed drifting quill feathers (drawn across channel & return fade-out)
    (bl.feathers || []).forEach((f) => {
      const p = clamp(f.age / f.dur, 0, 1);
      const a = Math.sin(p * Math.PI) * 0.92;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      ctx.fillStyle = "#fffbeb";
      ctx.beginPath();
      ctx.moveTo(-4.8, 0);
      ctx.quadraticCurveTo(0, -2.5, 4.8, 0);
      ctx.quadraticCurveTo(0, 2.5, -4.8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#d97706";
      ctx.lineWidth = 0.65;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 1.8, 0);
        ctx.lineTo(i * 1.8 + 1.2, -1.7);
        ctx.moveTo(i * 1.8, 0);
        ctx.lineTo(i * 1.8 + 1.2, 1.7);
        ctx.stroke();
      }
      ctx.strokeStyle = "#78350f";
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(-5.6, 0);
      ctx.lineTo(4.4, 0);
      ctx.stroke();
      ctx.restore();
    });

    if (bl.phase !== "channel") {
      ctx.restore();
      return;
    }

    const prog = clamp((st.caladriusGain || 0) / 50, 0, 1);

    // 1. Fine twin silver-gold filaments curving from Caladrius's wings down to the statue halo
    [-1, 1].forEach((side) => {
      const wx = cal.x + side * 12 * sf;
      const wy = cal.y + 2 * sf;
      const cx = (wx + sx) * 0.5 + side * 8 * sf;
      const cy = (wy + statueMidY) * 0.5;

      ctx.strokeStyle = side < 0 ? "rgba(254, 243, 199, 0.72)" : "rgba(125, 211, 252, 0.72)";
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(cx, cy, sx + side * 4 * sf, base - 34 * sf);
      ctx.stroke();

      // Tiny travelling lunar dew bead along each filament
      const u = (t * 0.9 + (side < 0 ? 0 : 0.5)) % 1;
      const iu = 1 - u;
      const bx = iu * iu * wx + 2 * iu * u * cx + u * u * (sx + side * 4 * sf);
      const by = iu * iu * wy + 2 * iu * u * cy + u * u * (base - 34 * sf);
      ctx.fillStyle = side < 0 ? "#fde68a" : "#bae6fd";
      ctx.beginPath();
      ctx.arc(bx, by, 1.7, 0, Math.PI * 2);
      ctx.fill();
    });

    // 2. Thin etched lunar orbit ring around the statue with 4 tiny moon-phase beads
    ctx.strokeStyle = "rgba(186, 230, 253, 0.45)";
    ctx.lineWidth = 1.0;
    ctx.setLineDash([3, 4]);
    ctx.lineDashOffset = -t * 14;
    ctx.beginPath();
    ctx.ellipse(sx, statueMidY, 21 * sf, 6.2 * sf, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let i = 0; i < 4; i++) {
      const ang = t * 1.6 + (i * Math.PI) / 2;
      const px = sx + Math.cos(ang) * 21 * sf;
      const py = statueMidY + Math.sin(ang) * 6.2 * sf;
      ctx.fillStyle = i % 2 === 0 ? "#fef3c7" : "#7dd3fc";
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.arc(px, py, 2.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 3. Sculpted matte silver-gold Crescent Moon Crest & thin +50% progress arc
    ctx.save();
    ctx.translate(sx, crestY);

    ctx.strokeStyle = "rgba(15, 23, 42, 0.6)";
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.arc(0, 0, 9.2 * sf, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "#7dd3fc";
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(0, 0, 9.2 * sf, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
    ctx.stroke();

    // Detailed metallic crescent silhouette (no bright washout)
    ctx.fillStyle = "#fef3c7";
    ctx.strokeStyle = "#b45309";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(0, 0, 5.2 * sf, 0.35, Math.PI * 2 - 0.35, false);
    ctx.arc(2.3 * sf, -0.5 * sf, 4.1 * sf, Math.PI * 2 - 0.55, 0.55, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Small engraved dot beside crescent horns
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(3.0 * sf, -0.5 * sf, 1.2 * sf, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();
  }

  function drawRoostBranchHover(av) {
    if (!av || !isRoostTreePlanted(av) || av.roostDrag || (av.fusion && av.fusion.active)) return;
    if (!state || state.paused || !state.hoverPos) return;
    if (state.tool === "roostTree" || state.mode === "roostTree") return;

    const hoverFloor = roostFloorAtLocal(state.hoverPos.x, state.hoverPos.y);
    if (hoverFloor === null) return;

    const rb = getRoostBounds();
    const t = av.clock || 0;
    const pulse = 0.8 + 0.2 * Math.sin(t * 7);
    const branchColors = ["#e2e8f0", "#fde047", "#67e8f9", "#fb923c"];

    ctx.save();
    ctx.lineCap = "round";

    // Faint target markers on the other 3 perches so all 4 branches are easy to read
    for (let i = 0; i < 4; i++) {
      if (i === hoverFloor) continue;
      const a = getFloorAnchor(i);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.24)";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(a.x, a.y, 11, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Focused branch highlight & pulsing target ring
    const focusAnchor = getFloorAnchor(hoverFloor);
    const bird = birdOnFloor(hoverFloor);
    const spec = bird ? EGG_SPECS[bird.type] : null;
    const focusCol = spec ? spec.glow : branchColors[hoverFloor] || "#fde047";

    // Subtle branch highlight line from trunk to focused perch
    ctx.strokeStyle = focusCol;
    ctx.globalAlpha = 0.45 * pulse;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(rb.x, focusAnchor.y + 7);
    ctx.quadraticCurveTo((rb.x + focusAnchor.x) * 0.5, focusAnchor.y + 3, focusAnchor.x, focusAnchor.y + 2);
    ctx.stroke();

    // Soft radial focus halo
    ctx.globalAlpha = 1;
    const halo = ctx.createRadialGradient(focusAnchor.x, focusAnchor.y, 2, focusAnchor.x, focusAnchor.y, 19);
    halo.addColorStop(0, focusCol + "55");
    halo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(focusAnchor.x, focusAnchor.y, 19, 0, Math.PI * 2);
    ctx.fill();

    // Crisp outer focus ring + rotating dashed inner ring
    ctx.strokeStyle = focusCol;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(focusAnchor.x, focusAnchor.y, 13.5 + pulse * 1.4, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.1;
    ctx.setLineDash([4, 4]);
    ctx.lineDashOffset = -t * 18;
    ctx.beginPath();
    ctx.arc(focusAnchor.x, focusAnchor.y, 10.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Small numbered branch badge
    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx.strokeStyle = focusCol;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(focusAnchor.x + (hoverFloor % 2 === 0 ? -13 : 13), focusAnchor.y - 11, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 8px Nunito, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(hoverFloor + 1), focusAnchor.x + (hoverFloor % 2 === 0 ? -13 : 13), focusAnchor.y - 10.5);

    // Floating focus pill above the Roost Tree canopy
    const label = bird
      ? `Branch ${hoverFloor + 1} · ${spec ? spec.badge + " " : ""}${bird.name} · Right-click`
      : `Branch ${hoverFloor + 1} · Empty · Right-click`;
    ctx.font = "800 9.5px Nunito, sans-serif";
    const pillW = Math.max(96, ctx.measureText(label).width + 16);
    const pillH = 18;
    const pillX = clamp(rb.x, pillW * 0.5 + 8, layout.width - pillW * 0.5 - 8);
    const pillY = Math.max(14, rb.baseY - rb.totalH - 22);

    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx.strokeStyle = focusCol;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(pillX - pillW * 0.5, pillY - pillH * 0.5, pillW, pillH, 9);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f8fafc";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, pillX, pillY + 0.5);

    ctx.restore();
  }

  // Click on an empty dug tunnel while holding 'incubator' tool to place nest + selected egg
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (!state || !state.running || state.paused || state.view !== "burrow") return;
      if (typeof canvas === "undefined" || e.target !== canvas || e.button > 0) return;
      if (state.tool !== "incubator" && state.mode !== "incubator") return;
      if (typeof burrowCellAt !== "function") return;

      const cell = burrowCellAt(e.clientX, e.clientY);
      if (!cell) return;

      e.preventDefault();
      e.stopImmediatePropagation();
      const av = ensureAvianState();
      placeIncubatorAndEgg(cell.row, cell.col, av ? av.selectedEggType : "silver");
    },
    true
  );

  const AVIAN_SAVE_KEY = "prairieWatch_avianSystem_v1";

  function serializeAvianState() {
    const av = ensureAvianState();
    if (!av) return null;
    return {
      clock: av.clock || 0,
      roostCol: typeof av.roostCol === "number" ? av.roostCol : null,
      idleTile: av.idleTile || null,
      selectedEggType: av.selectedEggType || "silver",
      incubators: (av.incubators || []).map((inc) => ({
        id: inc.id,
        r: inc.r,
        c: inc.c,
        eggType: inc.eggType,
        elapsed: inc.elapsed || 0,
        hatchSec: inc.hatchSec,
        hatched: !!inc.hatched,
      })),
      birds: (av.birds || []).map((b) => ({
        type: b.type,
        name: b.name,
        targetSpecies: b.targetSpecies,
        floor: b.floor,
        x: b.x,
        y: b.y,
        vx: b.vx || 0,
        dir: b.dir || 1,
        attackCd: b.attackCd || 0,
        phoenixCd: b.phoenixCd || 0,
        status: b.status || "roosting",
      })),
    };
  }

  function saveAvianState() {
    if (!state || !state.running) return;
    try {
      const snap = serializeAvianState();
      if (snap) window.localStorage.setItem(AVIAN_SAVE_KEY, JSON.stringify(snap));
    } catch (e) {
      /* ignore storage errors */
    }
  }

  function restoreAvianState() {
    if (!state) return;
    try {
      const raw = window.localStorage.getItem(AVIAN_SAVE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return;
      const av = ensureAvianState();
      av.clock = typeof parsed.clock === "number" ? parsed.clock : 0;
      av.roostCol = typeof parsed.roostCol === "number" ? parsed.roostCol : null;
      av.idleTile = parsed.idleTile || null;
      av.selectedEggType = EGG_SPECS[parsed.selectedEggType] ? parsed.selectedEggType : "silver";
      av.incubators = Array.isArray(parsed.incubators) ? parsed.incubators : [];
      const seenTypes = new Set();
      av.birds = (Array.isArray(parsed.birds) ? parsed.birds : []).filter((b) => {
        if (!b || !EGG_SPECS[b.type] || seenTypes.has(b.type)) return false;
        seenTypes.add(b.type);
        b.targetSpecies = EGG_SPECS[b.type].targetSpecies;
        b.name = EGG_SPECS[b.type].birdName;
        b.floor = EGG_SPECS[b.type].floor;
        b.phoenixCd = typeof b.phoenixCd === "number" ? b.phoenixCd : 0;
        b.wrapJob = null;
        b.hitAnim = null;
        b.relocateFlight = null;
        b.statueBlessing = null;
        b.trail = [];
        b.tilt = 0;
        b.glidePhase = Math.random() * Math.PI * 2;
        b.wingSpread = b.type === "diamond" ? 0.55 : 0.08;
        b.wingPhase = Math.random() * Math.PI * 2;
        return true;
      });
      av.fusion = null;
      av.strikeAnimations = [];
      av.hitStopTimer = 0;
      syncEggButtonsUI();
    } catch (e) {
      /* ignore parse errors */
    }
  }

  function isEggTypeUsed(eggKey) {
    const av = ensureAvianState();
    if (!av) return false;
    return (
      av.incubators.some((inc) => inc.eggType === eggKey) ||
      av.birds.some((b) => b.type === eggKey)
    );
  }

  function syncEggButtonsUI() {
    const av = ensureAvianState();
    if (!av || typeof document === "undefined") return;

    if (av.selectedEggType && isEggTypeUsed(av.selectedEggType)) {
      const nextOpen = ["silver", "gold", "diamond", "mythic"].find((k) => !isEggTypeUsed(k));
      av.selectedEggType = nextOpen || null;
    }

    document.querySelectorAll(".egg-pick-btn").forEach((btn) => {
      const key = btn.dataset.egg;
      const used = isEggTypeUsed(key);
      btn.disabled = used;
      btn.style.opacity = used ? "0.45" : "";
      btn.style.pointerEvents = used ? "none" : "";
      btn.classList.toggle("active", !used && av.selectedEggType === key);
    });
  }

  function incubatorAtClient(clientX, clientY) {
    const av = ensureAvianState();
    if (!av || !state || state.view !== "burrow" || typeof burrowCellAt !== "function") return null;
    const cell = burrowCellAt(clientX, clientY);
    if (!cell) return null;
    return av.incubators.find((inc) => inc.r === cell.row && inc.c === cell.col) || null;
  }

  function removeIncubator(inc) {
    if (typeof closeRoomMenu === "function") closeRoomMenu();
    const av = ensureAvianState();
    if (!av || !inc || !state || !state.running || state.paused) return;
    const idx = av.incubators.indexOf(inc);
    if (idx === -1) return;

    const spec = EGG_SPECS[inc.eggType] || EGG_SPECS.silver;
    const refundDia = inc.hatched ? 0 : Math.floor((spec.costDiamonds || 0) / 2);
    av.incubators.splice(idx, 1);
    if (refundDia > 0) {
      state.diamonds = (state.diamonds || 0) + refundDia;
    }
    if (!av.selectedEggType && !isEggTypeUsed(spec.key)) {
      av.selectedEggType = spec.key;
    }
    syncEggButtonsUI();
    saveAvianState();

    const px = layout.gridLeft + (inc.c + 0.5) * layout.tileW;
    const py = layout.gridTop + (inc.r + 0.5) * layout.tileH;
    if (typeof sfx !== "undefined" && sfx.playBuild) sfx.playBuild();
    if (typeof spawnParticles === "function") {
      spawnParticles(px, py, [spec.glow, "#94a3b8", "#ffffff"], 14, 0.8);
    }
    if (typeof addPopup === "function") {
      addPopup(
        refundDia > 0 ? `Removed Incubator (+${refundDia}💎)` : "Removed Incubator",
        px,
        py,
        "#fde68a"
      );
    }
    if (typeof updateHUD === "function") updateHUD();
  }

  function openIncubatorMenu(clientX, clientY, inc) {
    if (!state || !state.running || state.paused || !inc) return false;
    const menu = document.getElementById("room-menu");
    if (!menu) return false;
    if (typeof closeRoomMenu === "function") closeRoomMenu();

    const spec = EGG_SPECS[inc.eggType] || EGG_SPECS.silver;
    const rem = Math.max(0, (inc.hatchSec || spec.hatchSec) - (inc.elapsed || 0));
    const pct = Math.min(
      100,
      Math.round(((inc.elapsed || 0) / Math.max(1, inc.hatchSec || spec.hatchSec)) * 100)
    );
    const refundDia = inc.hatched ? 0 : Math.floor((spec.costDiamonds || 0) / 2);

    const statusLine = inc.hatched
      ? `Hatched into <b>${spec.birdName}</b> (${spec.targetSpecies} hunter).`
      : `Incubating <b>${spec.name}</b> → <b>${spec.birdName}</b> (${pct}% · ${Math.ceil(rem)}s left). Targets <b>${spec.targetSpecies}s</b> only when attacking structures are down.`;

    menu.innerHTML = `<div class="rm-title">${spec.badge} Nest Incubator</div>
      <div class="rm-sub">${statusLine}</div>
      <button type="button" class="rm-cancel" id="rm-remove">🗑️ Remove Incubator${refundDia > 0 ? ` (+${refundDia}💎)` : ""}</button>
      <button type="button" class="rm-cancel" id="rm-cancel">Close</button>`;
    menu.classList.add("show");

    const mw = menu.offsetWidth,
      mh = menu.offsetHeight;
    menu.style.left = Math.max(8, Math.min(window.innerWidth - mw - 8, clientX - mw / 2)) + "px";
    menu.style.top =
      Math.max(
        8,
        Math.min(window.innerHeight - mh - 8, clientY - mh - 12 < 8 ? clientY + 12 : clientY - mh - 12)
      ) + "px";

    document.getElementById("rm-cancel")?.addEventListener("click", () => {
      if (typeof closeRoomMenu === "function") closeRoomMenu();
    });

    const rmBtn = document.getElementById("rm-remove");
    let armed = false;
    rmBtn?.addEventListener("click", () => {
      if (!armed) {
        armed = true;
        rmBtn.textContent = "⚠️ Tap again to confirm removal";
        rmBtn.style.borderColor = "#ef4444";
        rmBtn.style.color = "#fecaca";
        return;
      }
      removeIncubator(inc);
    });
    return true;
  }

  function roostFloorAtLocal(mx, my) {
    const av = ensureAvianState();
    if (!isRoostTreePlanted(av) || !state || state.view !== "burrow") return null;

    const { x, baseY, totalH, width } = getRoostBounds();
    const padX = 16;
    const left = x - width * 0.5 - padX;
    const right = x + width * 0.5 + padX;
    const top = baseY - totalH - 22;

    if (mx < left || mx > right || my < top || my > baseY + 6) return null;

    let bestFloor = 0;
    let bestDist = Infinity;
    for (let i = 0; i < 4; i++) {
      const a = getFloorAnchor(i);
      const d = Math.hypot(mx - a.x, my - a.y);
      if (d < bestDist) {
        bestDist = d;
        bestFloor = i;
      }
    }
    return bestFloor;
  }

  function roostFloorAtClient(clientX, clientY) {
    if (typeof canvas === "undefined" || !canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return roostFloorAtLocal(clientX - rect.left, clientY - rect.top);
  }

  function birdOnFloor(floorIndex) {
    const av = ensureAvianState();
    if (!av || !Array.isArray(av.birds)) return null;
    return av.birds.find((b) => b && b.floor === floorIndex) || null;
  }

  function removeBirdOnFloor(floorIndex) {
    if (typeof closeRoomMenu === "function") closeRoomMenu();
    const av = ensureAvianState();
    if (!av || !state || !state.running || state.paused) return false;

    const bird = birdOnFloor(floorIndex);
    if (!bird) return false;

    av.birds = av.birds.filter((b) => b !== bird);
    av.incubators = av.incubators.filter((inc) => !(inc.eggType === bird.type && inc.hatched));

    if (!av.selectedEggType && !isEggTypeUsed(bird.type)) {
      av.selectedEggType = bird.type;
    }
    if (typeof syncEggButtonsUI === "function") syncEggButtonsUI();
    saveAvianState();

    const anchor = getFloorAnchor(floorIndex);
    if (typeof sfx !== "undefined" && sfx.playBuild) sfx.playBuild();
    if (typeof spawnParticles === "function") {
      spawnParticles(anchor.x, anchor.y, ["#fde68a", "#94a3b8", "#ffffff"], 14, 0.8);
    }
    if (typeof addPopup === "function") {
      addPopup(`Removed ${bird.name} (Branch ${floorIndex + 1})`, anchor.x, anchor.y - 12, "#fde68a");
    }
    if (typeof updateHUD === "function") updateHUD();
    return true;
  }

  function openRoostFloorMenu(clientX, clientY, floorIndex) {
    if (!state || !state.running || state.paused || floorIndex === null || floorIndex === undefined)
      return false;
    const menu = document.getElementById("room-menu");
    if (!menu) return false;
    if (typeof closeRoomMenu === "function") closeRoomMenu();

    const bird = birdOnFloor(floorIndex);
    const spec = bird ? EGG_SPECS[bird.type] : null;
    const floorNum = floorIndex + 1;
    const refundDia = Math.floor(ROOST_TREE_COST_DIAMONDS / 2);

    const aura = bird && typeof getRoostAuraInfo === "function" ? getRoostAuraInfo(bird.type) : null;
    const auraOn = bird && typeof isRoostAuraActive === "function" && isRoostAuraActive(bird.type);
    const crownOn = typeof isCrownOfRoostActive === "function" && isCrownOfRoostActive();
    const crownPct = typeof getCrownProgress === "function" ? Math.round(getCrownProgress() * 100) : 0;
    const crownHtml = crownOn
      ? `<br><br><b>👑 Crown of the Roost (ACTIVE · ${crownPct}%):</b> Distills +1💎 every 60s from the trunk rune.`
      : "";
    const auraHtml = aura
      ? `<br><br><b>✨ Passive Aura — ${aura.name} (${auraOn ? "ACTIVE" : "PAUSED IN FLIGHT"}):</b> ${aura.desc}${crownHtml}`
      : crownHtml;

    const subText = bird
      ? `Branch ${floorNum} · <b>${bird.name}</b> (${spec ? spec.badge + " " + spec.name : bird.type}) · Targets <b>${bird.targetSpecies}s</b> when attacking structures are down${bird.type === "mythic" ? " (also targets Phoenix)" : ""}.${auraHtml}`
      : `Branch ${floorNum} of the Magical Roost Tree is empty. Removing the tree sends all birds back underground.`;

    menu.innerHTML = `<div class="rm-title">🌳 Roost Branch ${floorNum}</div>
      <div class="rm-sub">${subText}</div>
      ${bird ? `<button type="button" class="rm-cancel" id="rm-remove-bird">🗑️ Remove ${bird.name}</button>` : ""}
      <button type="button" class="rm-cancel" id="rm-remove-tree">🪓 Remove Roost Tree (+${refundDia}💎)</button>
      <button type="button" class="rm-cancel" id="rm-cancel">Close</button>`;
    menu.classList.add("show");

    const mw = menu.offsetWidth || 210;
    const mh = menu.offsetHeight || 135;
    menu.style.left = Math.max(8, Math.min(window.innerWidth - mw - 8, clientX - mw / 2)) + "px";
    menu.style.top =
      Math.max(
        8,
        Math.min(window.innerHeight - mh - 8, clientY - mh - 12 < 8 ? clientY + 12 : clientY - mh - 12)
      ) + "px";

    document.getElementById("rm-cancel")?.addEventListener("click", () => {
      if (typeof closeRoomMenu === "function") closeRoomMenu();
    });

    const remBtn = document.getElementById("rm-remove-bird");
    let armedBird = false;
    remBtn?.addEventListener("click", () => {
      if (!armedBird) {
        armedBird = true;
        remBtn.textContent = "⚠️ Tap again to confirm bird removal";
        remBtn.style.borderColor = "#ef4444";
        remBtn.style.color = "#fecaca";
        return;
      }
      removeBirdOnFloor(floorIndex);
    });

    const treeBtn = document.getElementById("rm-remove-tree");
    let armedTree = false;
    treeBtn?.addEventListener("click", () => {
      if (!armedTree) {
        armedTree = true;
        treeBtn.textContent = "⚠️ Tap again to remove Roost Tree";
        treeBtn.style.borderColor = "#ef4444";
        treeBtn.style.color = "#fecaca";
        return;
      }
      removeRoostTree();
    });
    return true;
  }

  (function installIncubatorAndRoostMenuInput() {
    let lpTimer = null;
    const clearLP = () => {
      if (lpTimer) {
        clearTimeout(lpTimer);
        lpTimer = null;
      }
    };

    document.addEventListener(
      "contextmenu",
      (e) => {
        if (!state || state.view !== "burrow") return;
        const inc = incubatorAtClient(e.clientX, e.clientY);
        if (inc) {
          e.preventDefault();
          e.stopPropagation();
          if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
          openIncubatorMenu(e.clientX, e.clientY, inc);
          return;
        }
        const floorIdx = roostFloorAtClient(e.clientX, e.clientY);
        if (floorIdx !== null) {
          e.preventDefault();
          e.stopPropagation();
          if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
          openRoostFloorMenu(e.clientX, e.clientY, floorIdx);
        }
      },
      true
    );

    document.addEventListener(
      "pointerdown",
      (e) => {
        clearLP();
        if (!state || !state.running || state.paused || state.view !== "burrow") return;

        if (e.pointerType === "mouse" && e.button === 2) {
          const inc = incubatorAtClient(e.clientX, e.clientY);
          if (inc) {
            e.preventDefault();
            e.stopPropagation();
            if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
            openIncubatorMenu(e.clientX, e.clientY, inc);
            return;
          }
          const floorIdx = roostFloorAtClient(e.clientX, e.clientY);
          if (floorIdx !== null) {
            e.preventDefault();
            e.stopPropagation();
            if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
            openRoostFloorMenu(e.clientX, e.clientY, floorIdx);
          }
          return;
        }

        if (e.button === 0) {
          const inc = incubatorAtClient(e.clientX, e.clientY);
          const floorIdx = inc ? null : roostFloorAtClient(e.clientX, e.clientY);

          if (floorIdx !== null) {
            const av = ensureAvianState();
            const dragState = {
              pointerId: e.pointerId,
              sx: e.clientX,
              sy: e.clientY,
              dragging: false,
              longPressed: false,
            };
            av._roostPtr = dragState;

            if (e.pointerType !== "mouse") {
              const lx = e.clientX,
                ly = e.clientY;
              lpTimer = setTimeout(() => {
                lpTimer = null;
                if (av._roostPtr && !av._roostPtr.dragging) {
                  av._roostPtr.longPressed = true;
                  openRoostFloorMenu(lx, ly, floorIdx);
                }
              }, 550);
            }
            return;
          }

          if (inc && e.pointerType !== "mouse") {
            const lx = e.clientX,
              ly = e.clientY;
            lpTimer = setTimeout(() => {
              lpTimer = null;
              openIncubatorMenu(lx, ly, inc);
            }, 550);
          }
        }
      },
      true
    );

    document.addEventListener(
      "pointermove",
      (e) => {
        const av = ensureAvianState();
        const ptr = av && av._roostPtr;
        if (!ptr || ptr.pointerId !== e.pointerId || ptr.longPressed) return;
        if (typeof canvas === "undefined" || !canvas) return;

        const thresh = e.pointerType === "mouse" ? 7 : 12;
        if (!ptr.dragging && Math.hypot(e.clientX - ptr.sx, e.clientY - ptr.sy) > thresh) {
          clearLP();
          ptr.dragging = true;
          canvas.style.cursor = "grabbing";
          const rect = canvas.getBoundingClientRect();
          addPopup(
            "Drag along surface to move Roost Tree",
            e.clientX - rect.left,
            Math.max(28, e.clientY - rect.top - 24),
            "#fde68a"
          );
        }

        if (ptr.dragging) {
          e.preventDefault();
          e.stopPropagation();
          const rect = canvas.getBoundingClientRect();
          const minX = layout.gridLeft + 0.5 * layout.tileW;
          const maxX = layout.gridLeft + (COLS - 0.5) * layout.tileW;
          av.roostDrag = {
            px: clamp(e.clientX - rect.left, minX, maxX),
          };
        }
      },
      true
    );

    const endRoostDrag = (e, cancelled) => {
      clearLP();
      const av = ensureAvianState();
      const ptr = av && av._roostPtr;
      if (!ptr || (e && ptr.pointerId !== e.pointerId)) return;

      av._roostPtr = null;
      const wasDragging = ptr.dragging;
      const dragInfo = av.roostDrag;
      av.roostDrag = null;
      if (typeof canvas !== "undefined" && canvas) canvas.style.cursor = "";

      if (cancelled || !wasDragging || !dragInfo) return;

      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();

      const targetCol = clamp(Math.floor((dragInfo.px - layout.gridLeft) / layout.tileW), 0, COLS - 1);
      const err = roostValidCol(targetCol);
      const dropX = layout.gridLeft + (targetCol + 0.5) * layout.tileW;
      const dropY = layout.surfaceHeight - 36;

      if (err) {
        addPopup(err, dropX, dropY, "#fca5a5");
        return;
      }

      if (targetCol !== av.roostCol) {
        av.roostCol = targetCol;
        let flyingCount = 0;
        av.birds.forEach((b, idx) => {
          if (b && (b.status === "roosting" || b.status === "relocating")) {
            const newAnchor = getFloorAnchor(b.floor);
            const dist = Math.hypot(newAnchor.x - b.x, newAnchor.y - b.y);
            b.relocateFlight = {
              startX: b.x,
              startY: b.y,
              delay: flyingCount * 0.14,
              t: 0,
              dur: clamp(0.85 + dist / 210, 0.9, 1.85),
              arcH: 26 + idx * 9 + Math.min(26, dist * 0.08),
            };
            b.status = "relocating";
            b.dir = newAnchor.x >= b.x ? 1 : -1;
            b.trail = [];
            flyingCount++;
          }
        });
        saveAvianState();
        if (typeof sfx !== "undefined" && sfx.playBuild) sfx.playBuild();
        if (typeof spawnParticles === "function") {
          spawnParticles(dropX, layout.surfaceHeight - 12, ["#fde68a", "#fbbf24", "#6ee7b7"], 12, 0.8);
        }
        addPopup(
          flyingCount > 0 ? "🌳 Roost moved — birds flying over!" : "🌳 Mythic Roost Tree moved",
          dropX,
          dropY,
          "#6ee7b7"
        );
      }
    };

    document.addEventListener("pointerup", (e) => endRoostDrag(e, false), true);
    document.addEventListener("pointercancel", (e) => endRoostDrag(e, true), true);

    window.addEventListener(
      "pointerdown",
      (e) => {
        if (!state || !state.running || state.paused || state.view !== "burrow") return;
        if (typeof canvas === "undefined" || e.target !== canvas || e.button > 0) return;
        if (state.tool !== "roostTree" && state.mode !== "roostTree") return;

        const rect = canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        if (my > layout.surfaceHeight + 12) return;

        const col = Math.floor((mx - layout.gridLeft) / layout.tileW);
        e.preventDefault();
        e.stopImmediatePropagation();
        if (plantRoostTreeAt(col)) {
          state.tool = "dig";
          state.mode = "dig";
        }
      },
      true
    );
  })();

  window.addEventListener("DOMContentLoaded", () => {
    setTimeout(restoreAvianState, 80);
    setInterval(() => {
      if (state && !state.running) {
        try {
          window.localStorage.removeItem(AVIAN_SAVE_KEY);
        } catch (e) {}
      } else {
        saveAvianState();
      }
    }, 1500);
  });
  window.addEventListener("beforeunload", saveAvianState);
  window.addEventListener("pagehide", saveAvianState);

  window.updateMythicAvians = updateMythicAvians;
  window.drawMythicAvians = drawMythicAvians;
  window.roostFloorAtLocal = roostFloorAtLocal;
  window.placeIncubatorAndEgg = placeIncubatorAndEgg;
  window.plantRoostTreeAt = plantRoostTreeAt;
  window.removeRoostTree = removeRoostTree;
  window.saveAvianState = saveAvianState;
  window.restoreAvianState = restoreAvianState;
  window.syncEggButtonsUI = syncEggButtonsUI;
  window.setSelectedMagicalEgg = (eggType) => {
    const av = ensureAvianState();
    if (av && EGG_SPECS[eggType] && !isEggTypeUsed(eggType)) {
      av.selectedEggType = eggType;
      syncEggButtonsUI();
      saveAvianState();
    }
  };
})();