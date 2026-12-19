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
        fusionAftermath: [],
        lastFusionMode: null,
        fusionQueue: [],
      };
    }
    const av = state.avianSystem;
    if (!Array.isArray(av.incubators)) av.incubators = [];
    if (!Array.isArray(av.birds)) av.birds = [];
    if (!Array.isArray(av.motes)) av.motes = [];
    if (!Array.isArray(av.hatchBeams)) av.hatchBeams = [];
    if (!Array.isArray(av.strikeFlashes)) av.strikeFlashes = [];
    if (!Array.isArray(av.strikeAnimations)) av.strikeAnimations = [];
    if (!Array.isArray(av.fusionAftermath)) av.fusionAftermath = [];
    if (!Array.isArray(av.fusionQueue)) av.fusionQueue = [];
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
    const rbPreview = getRoostBounds(true);
    const px = rbPreview.x;
    const py = rbPreview.baseY + 8;
    if (err) {
      addPopup(err, px, py, "#fca5a5");
      return false;
    }
    if ((state.diamonds || 0) < ROOST_TREE_COST_DIAMONDS) {
      addPopup(`Need ${ROOST_TREE_COST_DIAMONDS}💎 to plant Roost Tree!`, px, py, "#fca5a5");
      return false;
    }
    state.diamonds -= ROOST_TREE_COST_DIAMONDS;
    av.roostCol = COLS - 1;
    av.birds.forEach((b) => {
      if (b) b.ascendTimer = 1.6;
    });
    saveAvianState();
    if (typeof sfx !== "undefined" && sfx.playMilestone) sfx.playMilestone();
    if (typeof spawnParticles === "function") {
      spawnParticles(px, 48, ["#fde68a", "#b45309", "#67e8f9", "#cbd5e1"], 20, 0.9);
    }
    addPopup(`🪶 Hanging Roost mounted! (-${ROOST_TREE_COST_DIAMONDS}💎)`, px - 28, py, "#6ee7b7");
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

    const oldRb = getRoostBounds(true);
    const oldX = oldRb.x;
    const oldY = oldRb.baseY + 8;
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
      spawnParticles(oldX, 48, ["#fde68a", "#b45309", "#78350f", "#cbd5e1"], 20, 0.9);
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
    const col = planted ? clamp(av.roostCol, 0, COLS - 1) : COLS - 1;
    const isCompact = layout.width <= 720 || (layout.surfaceHeight || 180) <= 135;
    const wRatio = clamp((layout.width - 300) / 420, 0, 1);
    const scale = isCompact ? lerp(0.48, 0.68, wRatio) : 1;
    const width = Math.max(88, Math.min(112, layout.tileW * 2.55)) * scale;
    const minX = width * 0.5 + Math.round(10 * scale);
    const maxX = Math.max(minX, layout.width - width * 0.5 - Math.round(14 * scale));
    const draggingPx = !ignoreDrag && av && av.roostDrag ? clamp(av.roostDrag.px, minX, maxX) : null;
    // Anchored cleanly in the top-right corner so 100% of the ground stays free
    const x = typeof draggingPx === "number" ? draggingPx : maxX;
    const floorH = 20 * scale;
    const totalH = 84 * scale;
    const baseY = totalH; // hangs from y = 0 down to scaled baseY
    return { x, baseY, floorH, totalH, width, col, planted, scale };
  }

  function getMobileBirdScale() {
    const isCompact = layout.width <= 720 || (layout.surfaceHeight || 180) <= 135;
    if (!isCompact) return 1;
    const wRatio = clamp((layout.width - 300) / 420, 0, 1);
    return lerp(0.58, 0.78, wRatio);
  }

  function roostValidCol(col) {
    // Hanging aerial roost never touches the ground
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
    const s = rb.scale || 1;
    const armX = rb.width * 0.28;
    // Matches 1 (top-left), 2 (top-right), 3 (bottom-left), 4 (bottom-right)
    const perchSlots = [
      { x: rb.x - armX, y: 26 * s },
      { x: rb.x + armX, y: 26 * s },
      { x: rb.x - armX, y: 62 * s },
      { x: rb.x + armX, y: 62 * s },
    ];
    const p = perchSlots[idx];
    return {
      x: p.x,
      y: p.y,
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
    if (typeof hasReadyAttackingBuilding === "function" && hasReadyAttackingBuilding()) return null;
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
    if (typeof hasDecree === "function" && hasDecree("gilded_flock")) state.gold = (state.gold || 0) + 3;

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

  const FUSION_FINISHER_MODES = ["loom", "blitz", "clamp", "quill"];

  function normalizeFusionMode(mode) {
    if (typeof mode === "number" && Number.isInteger(mode)) {
      if (mode >= 0 && mode < FUSION_FINISHER_MODES.length) return FUSION_FINISHER_MODES[mode];
      if (mode >= 1 && mode <= FUSION_FINISHER_MODES.length) return FUSION_FINISHER_MODES[mode - 1];
    }
    if (typeof mode === "string") {
      const clean = mode.trim().toLowerCase();
      if (FUSION_FINISHER_MODES.includes(clean)) return clean;
      const partial = FUSION_FINISHER_MODES.find((m) => clean.includes(m));
      if (partial) return partial;
    }
    return null;
  }

  function pickFusionFinisherMode(av, forcedMode = null) {
    const normalized = normalizeFusionMode(forcedMode);
    if (normalized) {
      av.lastFusionMode = normalized;
      if (Array.isArray(av.fusionQueue)) {
        av.fusionQueue = av.fusionQueue.filter((m) => m !== normalized);
      }
      return normalized;
    }
    if (!Array.isArray(av.fusionQueue) || av.fusionQueue.length === 0) {
      av.fusionQueue = [...FUSION_FINISHER_MODES];
      for (let i = av.fusionQueue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [av.fusionQueue[i], av.fusionQueue[j]] = [av.fusionQueue[j], av.fusionQueue[i]];
      }
      if (av.lastFusionMode && av.fusionQueue[0] === av.lastFusionMode) {
        av.fusionQueue.push(av.fusionQueue.shift());
      }
    }
    const pick = av.fusionQueue.shift() || "loom";
    av.lastFusionMode = pick;
    return pick;
  }

  function finishWitchSkyByFusion(finisherMode = "loom") {
    const wc = state && state.witchCycle;
    if (!wc || !wc.active) return;
    const av = ensureAvianState();

    const wx = wc.witch ? wc.witch.x : layout.width * 0.5;
    const wy = wc.witch ? wc.witch.y : 50;

    if (av) {
      av.strikeFlashes.push({
        x: wx,
        y: wy,
        color: "#eab308",
        accent: "#38bdf8",
        timer: 0,
        dur: 0.95,
        big: true,
      });

      const burstCols = ["#cbd5e1", "#fde68a", "#2dd4bf", "#dc2626"];
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        const spd = 42 + Math.random() * 72;
        pushMote(
          av,
          wx,
          wy,
          Math.cos(a) * spd,
          Math.sin(a) * spd,
          burstCols[i % burstCols.length],
          2.5 + Math.random() * 1.8,
          1.15 + Math.random() * 0.45,
          "feather"
        );
      }

      // Finisher-specific lingering aftermath props
      if (finisherMode === "clamp") {
        // Empty pointed Witch hat fluttering down to the prairie grass
        av.fusionAftermath.push({
          kind: "hat",
          x: wx,
          y: wy - 8,
          t: 0,
          dur: 4.8,
          groundY: layout.surfaceHeight - 5,
          seed: Math.random() * 6,
        });
      } else if (finisherMode === "blitz") {
        // Dark purple sky veil splitting open like parting curtains
        av.fusionAftermath.push({
          kind: "curtain",
          x: wx,
          y: wy,
          t: 0,
          dur: 1.85,
        });
      } else if (finisherMode === "loom") {
        // Snapped broomstick halves & unravelling dark cloak ash
        [-1, 1].forEach((side) => {
          av.fusionAftermath.push({
            kind: "broomHalf",
            x: wx + side * 6,
            y: wy + 6,
            vx: side * (46 + Math.random() * 18),
            vy: -26 - Math.random() * 14,
            rot: side * 0.3,
            vrot: side * 6.5,
            isBrush: side > 0,
            t: 0,
            dur: 2.2,
          });
        });
        for (let i = 0; i < 6; i++) {
          av.fusionAftermath.push({
            kind: "cloakRibbon",
            x: wx + (Math.random() - 0.5) * 18,
            y: wy + (Math.random() - 0.5) * 14,
            vx: (Math.random() - 0.5) * 34,
            vy: 14 + Math.random() * 14,
            phase: Math.random() * 6,
            t: 0,
            dur: 2.4,
          });
        }
      } else if (finisherMode === "quill") {
        // Shattered wand halves & 4 settling elemental judgement quills
        [-1, 1].forEach((side) => {
          av.fusionAftermath.push({
            kind: "wandShard",
            x: wx + side * 4,
            y: wy,
            vx: side * 52,
            vy: -32,
            rot: side * 0.4,
            vrot: side * 8.2,
            t: 0,
            dur: 1.9,
          });
        });
        burstCols.forEach((col, idx) => {
          av.fusionAftermath.push({
            kind: "settlingQuill",
            x: wx + (idx - 1.5) * 18,
            y: wy - 6,
            vy: 15 + idx * 2,
            col,
            seed: idx * 1.7,
            t: 0,
            dur: 3.1,
          });
        });
      }

      av.birds.forEach((b, idx) => {
        const ang = (idx * Math.PI) / 2;
        b.x = wx + Math.cos(ang) * 18;
        b.y = wy + Math.sin(ang) * 14;
        b.status = "roosting";
        b.hitAnim = null;
        b.relocateFlight = null;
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

    const labels = {
      loom: {
        pop: "🧵 Loom of Four Winds unravelled the Witch!",
        toast: "🧵 The Simurgh Sovereign wove the Loom of Four Winds, snapped the Witch's broomstick, and unravelled her sky!",
      },
      blitz: {
        pop: "⚔️ Elemental Blitz parted the Witch Sky!",
        toast: "⚔️ Four elemental passes shattered the Witch's broomstick, froze her curse, and split the dark sky open!",
      },
      clamp: {
        pop: "🪽 Stained-Glass Wing Clamp sealed the Witch!",
        toast: "🪽 The Sovereign clamped its leaded wings around the Witch—turning her to dust while her empty hat drifted down!",
      },
      quill: {
        pop: "🪶 Quill-Rain Judgement shattered her wand!",
        toast: "🪶 Sixteen elemental quills pinned the Witch in a judgement circle and shattered her curse!",
      },
    };
    const msg = labels[finisherMode] || labels.loom;

    if (state.stats) state.stats.witchKills = (state.stats.witchKills || 0) + 1;
    if (typeof sfx !== "undefined" && sfx.playMilestone) sfx.playMilestone();
    if (typeof spawnParticles === "function") {
      spawnParticles(wx, wy, ["#cbd5e1", "#fde68a", "#2dd4bf", "#dc2626"], 36, 1.25);
    }
    if (typeof addPopup === "function") {
      addPopup(msg.pop, wx, Math.max(24, wy - 18), "#fde68a");
    }
    if (typeof toast === "function") {
      toast(msg.toast, 5200);
    }
    if (typeof updateHUD === "function") updateHUD();
  }

  function updateIncubators(dt, av) {
    const hatchMult = (typeof getHalloweenIncubatorSpeedMult === "function" ? getHalloweenIncubatorSpeedMult() : 1) * (typeof hasDecree === "function" && hasDecree("swift_hatchery") ? 1.3 : 1);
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
    const hasForced = !!normalizeFusionMode(av.forcedFusionMode);
    const witchReadyForFusion = !!(
      wc &&
      wc.active &&
      wc.witch &&
      wc.witch.hp > 0 &&
      (av.fusion || hasForced || (typeof hasDecree === "function" && hasDecree("sovereign_bond")) || (Array.isArray(wc.ghosts) && wc.ghosts.length >= 1))
    );

    if (!witchReadyForFusion || !isRoostTreePlanted(av) || !hasAllFourBirds()) {
      if (av.fusion) av.fusion = null;
      return;
    }

    const wx = wc.witch.x;
    const wy = wc.witch.y;

    if (!av.fusion) {
      const mode = pickFusionFinisherMode(av, av.forcedFusionMode || null);
      av.forcedFusionMode = null;
      const modeDur = mode === "blitz" || mode === "quill" ? 9.4 : 9.2;
      av.fusion = {
        active: true,
        mode,
        phase: "approach",
        timer: 0,
        mergeDur: FUSION_MERGE_SEC,
        wrapDur: modeDur,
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
          heraldicSpread: 0,
          clampFold: 0,
          activeElement: null,
          trail: [],
        },
        loom: { cords: [], broomSnapped: false, snapDone: false, diveStarted: false },
        blitz: { passIdx: -1, broomKnocked: null, freezeAlpha: 0, auraStripped: false, slashFx: [] },
        clamp: { cracklePhase: 0, burstDone: false },
        quill: { quills: [], spawned: 0, locked: false, converged: false },
      };
      av.birds.forEach((b) => {
        b.trail = [];
        b.fusionZ = 0;
        b.hitAnim = null;
        b.relocateFlight = null;
        b.statueBlessing = null;
      });
      if (state.fairyStatue) state.fairyStatue.caladriusChanneling = false;
      const modeTitle = {
        loom: "🧵 Loom of Four Winds",
        blitz: "⚔️ Four-Pass Elemental Blitz",
        clamp: "🪽 Stained-Glass Wing Clamp",
        quill: "🪶 Quill-Rain Judgement",
      }[mode];
      if (typeof toast === "function") {
        toast(`✨ All 4 Mythical Birds are fusing for ${modeTitle}!`, 4000);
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
      return;
    }

    if (fus.phase === "merging") {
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

        if (Math.random() < dt * (7 + p * 12)) {
          const spec = EGG_SPECS[b.type] || EGG_SPECS.silver;
          pushMote(
            av,
            b.x,
            b.y,
            (fus.mergeCx - b.x) * 2.1,
            (fus.mergeCy - b.y) * 2.1,
            spec.accent,
            1.7 + p * 1.1,
            0.42,
            "feather"
          );
        }
      });

      fus.sovereign.x = fus.mergeCx;
      fus.sovereign.y = fus.mergeCy;
      fus.sovereign.wingPhase += dt * 11;

      if (fus.timer >= fus.mergeDur) {
        fus.phase = "finisher";
        fus.timer = 0;
        fus.wrapAngle = 0;
        fus.sovereign.trail = [];
        fus.sovereign.heraldicSpread = 0;
        fus.sovereign.clampFold = 0;
        av.strikeFlashes.push({
          x: fus.mergeCx,
          y: fus.mergeCy,
          color: "#eab308",
          accent: "#38bdf8",
          timer: 0,
          dur: 0.6,
          big: true,
        });
        if (typeof sfx !== "undefined" && sfx.playMilestone) sfx.playMilestone();
        if (typeof spawnParticles === "function") {
          spawnParticles(fus.mergeCx, fus.mergeCy, ["#cbd5e1", "#fde68a", "#2dd4bf", "#dc2626"], 26, 1.0);
        }
      }
      return;
    }

    // ---- FINISHER CHOREOGRAPHIES (loom | blitz | clamp | quill) ----
    fus.timer += dt;
    const t = fus.timer;
    const dur = fus.wrapDur;
    const sov = fus.sovereign;
    const prevX = sov.x;
    const prevY = sov.y;

    if (fus.mode === "loom") {
      // 🧵 LOOM OF FOUR WINDS: 4 corner darts pulling 4 coloured cords -> cinch -> centre dive
      const loom = fus.loom;
      const cinch = t > 5.6 ? clamp((t - 5.6) / 2.2, 0, 1) : 0;
      const rx = lerp(56, 26, cinch);
      const ry = lerp(30, 18, cinch);
      const corners = [
        { x: wx - rx, y: wy - ry }, // 0: TL
        { x: wx + rx, y: wy + ry }, // 1: BR
        { x: wx + rx, y: wy - ry }, // 2: TR
        { x: wx - rx, y: wy + ry }, // 3: BL
      ];
      const cordDefs = [
        { from: 0, to: 1, col: "#cbd5e1", accent: "#d97706" }, // Silver (Alicanto)
        { from: 1, to: 2, col: "#fde68a", accent: "#b45309" }, // Ivory-Gold (Caladrius)
        { from: 2, to: 3, col: "#2dd4bf", accent: "#0284c7" }, // Turquoise (Huma)
        { from: 3, to: 0, col: "#dc2626", accent: "#f59e0b" }, // Crimson (Zhar-ptitsa)
      ];

      sov.heraldicSpread = damp(sov.heraldicSpread, 0, 8, dt);
      sov.clampFold = 0;

      if (t < 5.6) {
        const segIdx = Math.min(3, Math.floor(t / 1.4));
        const segU = (t - segIdx * 1.4) / 1.4;
        const ease = segU * segU * (3 - 2 * segU);
        const cd = cordDefs[segIdx];
        const pA = corners[cd.from];
        const pB = corners[cd.to];
        sov.x = lerp(pA.x, pB.x, ease);
        sov.y = lerp(pA.y, pB.y, ease) - Math.sin(segU * Math.PI) * 14;
        sov.activeElement = ["silver", "gold", "diamond", "mythic"][segIdx];
        sov.wingPhase += dt * 13.5;

        while (loom.cords.length <= segIdx) {
          loom.cords.push({ ...cordDefs[loom.cords.length], prog: 0 });
        }
        loom.cords[segIdx].prog = ease;
        for (let k = 0; k < segIdx; k++) loom.cords[k].prog = 1;

        if (segIdx >= 2 && !loom.snapDone && segU > 0.65) {
          loom.snapDone = true;
          loom.broomSnapped = true;
          if (typeof sfx !== "undefined" && (sfx.playZharFlare || sfx.playPop)) {
            (sfx.playZharFlare || sfx.playPop)();
          }
          if (typeof spawnParticles === "function") {
            spawnParticles(wx, wy + 8, ["#78350f", "#b45309", "#fde68a"], 14, 0.75);
          }
          if (typeof addPopup === "function") {
            addPopup("💥 Broomstick snapped!", wx, wy - 20, "#fde68a");
          }
        }
      } else if (t < 7.8) {
        // Cinch cage tightly while bird hovers poised at the upper apex
        loom.cords.forEach((c) => (c.prog = 1));
        const hoverX = wx + Math.sin(t * 4) * 10;
        const hoverY = Math.max(22, wy - 44);
        sov.x = damp(sov.x, hoverX, 7, dt);
        sov.y = damp(sov.y, hoverY, 7, dt);
        sov.heraldicSpread = damp(sov.heraldicSpread, 0.55, 5, dt);
        sov.wingPhase += dt * 11;
      } else {
        // Final centre dive straight through the Witch
        const diveU = clamp((t - 7.8) / (dur - 7.8), 0, 1);
        const diveEase = diveU * diveU;
        if (!loom.diveStarted) {
          loom.diveStarted = true;
          loom.diveStartX = sov.x;
          loom.diveStartY = sov.y;
          if (typeof sfx !== "undefined" && (sfx.playZharFlare || sfx.playMilestone)) {
            (sfx.playZharFlare || sfx.playMilestone)();
          }
        }
        sov.x = lerp(loom.diveStartX, wx + 22, diveEase);
        sov.y = lerp(loom.diveStartY, wy + 12, diveEase);
        sov.heraldicSpread = damp(sov.heraldicSpread, 0, 12, dt);
        sov.wingPhase += dt * 16;
      }
      sov.z = 1;
    } else if (fus.mode === "blitz") {
      // ⚔️ FOUR-PASS ELEMENTAL BLITZ: Alicanto -> Caladrius -> Huma -> Zhar-ptitsa vertical dive
      const bl = fus.blitz;
      bl.slashFx = bl.slashFx.filter((s) => {
        s.t += dt;
        return s.t < s.dur;
      });
      if (bl.broomKnocked) {
        bl.broomKnocked.x += bl.broomKnocked.vx * dt;
        bl.broomKnocked.y += bl.broomKnocked.vy * dt;
        bl.broomKnocked.vy += 65 * dt;
        bl.broomKnocked.rot += bl.broomKnocked.vrot * dt;
      }

      if (t < 2.2) {
        // Pass 1: Alicanto silver-copper slash knocks away broomstick
        const u = t / 2.2;
        const ease = u * u * (3 - 2 * u);
        sov.activeElement = "silver";
        sov.x = lerp(wx - 125, wx + 120, ease);
        sov.y = lerp(wy - 22, wy + 16, ease) - Math.sin(u * Math.PI) * 12;
        sov.wingPhase += dt * 15;
        if (bl.passIdx < 0 && u >= 0.48) {
          bl.passIdx = 0;
          bl.broomKnocked = { x: wx + 4, y: wy + 8, vx: 95, vy: -38, rot: 0, vrot: 9 };
          bl.slashFx.push({ kind: "silver", x: wx, y: wy, t: 0, dur: 0.7 });
          if (typeof sfx !== "undefined" && (sfx.playStarShard || sfx.playBuild)) (sfx.playStarShard || sfx.playBuild)();
          if (typeof addPopup === "function") addPopup("🥈 Alicanto Slash! Broom knocked away!", wx, wy - 22, "#e2e8f0");
        }
      } else if (t < 4.4) {
        // Pass 2: Caladrius ivory-gold lunar ring freezes her in place
        const u = (t - 2.2) / 2.2;
        const ease = u * u * (3 - 2 * u);
        sov.activeElement = "gold";
        sov.x = lerp(wx + 120, wx - 115, ease);
        sov.y = lerp(wy - 28, wy - 6, ease) - Math.sin(u * Math.PI) * 20;
        sov.wingPhase += dt * 13;
        if (bl.passIdx < 1 && u >= 0.48) {
          bl.passIdx = 1;
          bl.freezeAlpha = 1;
          bl.slashFx.push({ kind: "gold", x: wx, y: wy, t: 0, dur: 0.9 });
          if (typeof sfx !== "undefined" && (sfx.playMercyFeather || sfx.playPop)) (sfx.playMercyFeather || sfx.playPop)();
          if (typeof addPopup === "function") addPopup("🥇 Caladrius Lunar Ring!", wx, wy - 24, "#fef3c7");
        }
      } else if (t < 6.8) {
        // Pass 3: Huma turquoise ribbon whip strips her dark aura
        const u = (t - 4.4) / 2.4;
        const ease = u * u * (3 - 2 * u);
        sov.activeElement = "diamond";
        sov.x = lerp(wx - 115, wx + 95, ease);
        sov.y = wy + Math.sin(u * Math.PI * 2) * 26;
        sov.wingPhase += dt * 14;
        if (bl.passIdx < 2 && u >= 0.48) {
          bl.passIdx = 2;
          bl.auraStripped = true;
          bl.slashFx.push({ kind: "diamond", x: wx, y: wy, t: 0, dur: 0.95 });
          if (typeof sfx !== "undefined" && (sfx.playRoyalWard || sfx.playPop)) (sfx.playRoyalWard || sfx.playPop)();
          if (typeof addPopup === "function") addPopup("💎 Huma Ribbon Whip! Curse stripped!", wx, wy - 24, "#5eead4");
        }
      } else {
        // Pass 4: Zhar-ptitsa climbs above & plunges straight down from the top edge
        const u = clamp((t - 6.8) / (dur - 6.8), 0, 1);
        sov.activeElement = "mythic";
        if (u < 0.42) {
          sov.x = damp(sov.x, wx, 8, dt);
          sov.y = damp(sov.y, 18, 6.2, dt);
          sov.heraldicSpread = damp(sov.heraldicSpread, 0.85, 6, dt);
          sov.wingPhase += dt * 8.5;
        } else if (u < 0.56) {
          // Crisp telegraph hover at apex
          sov.x = damp(sov.x, wx, 12, dt);
          sov.y = damp(sov.y, 16, 12, dt);
          sov.heraldicSpread = 1;
          sov.wingPhase += dt * 14;
        } else {
          // Vertical plunge straight through the Witch
          const diveU = (u - 0.56) / 0.44;
          const diveEase = diveU * diveU;
          if (bl.passIdx < 3) {
            bl.passIdx = 3;
            if (typeof sfx !== "undefined" && (sfx.playZharFlare || sfx.playMilestone)) (sfx.playZharFlare || sfx.playMilestone)();
          }
          sov.x = wx;
          sov.y = lerp(16, wy + 24, diveEase);
          sov.heraldicSpread = damp(sov.heraldicSpread, 0, 14, dt);
          sov.wingPhase += dt * 18;
        }
      }
      sov.z = 1;
    } else if (fus.mode === "clamp") {
      // 🪽 STAINED-GLASS WING CLAMP: climb & flare -> swoop & wrap leaded wing cocoon -> crackle -> snap wide
      const cl = fus.clamp;
      if (t < 1.8) {
        const u = t / 1.8;
        const ease = 1 - Math.pow(1 - u, 2.2);
        sov.x = damp(sov.x, wx, 6, dt);
        sov.y = lerp(fus.mergeCy, Math.max(22, wy - 44), ease);
        sov.heraldicSpread = damp(sov.heraldicSpread, 1.0, 5.5, dt);
        sov.clampFold = 0;
        sov.wingPhase += dt * 8.5;
      } else if (t < 3.2) {
        const u = (t - 1.8) / 1.4;
        const ease = u * u * (3 - 2 * u);
        sov.x = damp(sov.x, wx, 10, dt);
        sov.y = lerp(Math.max(22, wy - 44), wy - 4, ease);
        sov.heraldicSpread = lerp(1.0, 0.2, ease);
        sov.clampFold = ease;
        sov.wingPhase += dt * 10;
      } else if (t < 7.6) {
        // Sealed living feather cocoon holding back purple witch lightning
        cl.cracklePhase += dt;
        const tremble = Math.sin(t * 36) * (1.8 * (1 - (t - 3.2) / 5.5));
        sov.x = wx + tremble;
        sov.y = wy - 4 + Math.cos(t * 29) * 1.0;
        sov.heraldicSpread = 0;
        sov.clampFold = 1;
        sov.wingPhase += dt * 3.5;
      } else {
        // Snap both wings wide open
        const u = clamp((t - 7.6) / (dur - 7.6), 0, 1);
        const ease = 1 - Math.pow(1 - u, 3);
        if (!cl.burstDone) {
          cl.burstDone = true;
          if (typeof sfx !== "undefined" && (sfx.playRoyalWard || sfx.playMilestone)) (sfx.playRoyalWard || sfx.playMilestone)();
          if (typeof spawnParticles === "function") {
            spawnParticles(wx, wy, ["#fde68a", "#38bdf8", "#cbd5e1", "#dc2626"], 28, 1.1);
          }
        }
        sov.x = wx;
        sov.y = wy - 4 - ease * 16;
        sov.clampFold = 1 - ease;
        sov.heraldicSpread = ease;
        sov.wingPhase += dt * 12;
      }
      sov.z = 1;
    } else {
      // 🪶 QUILL-RAIN JUDGEMENT: heraldic upper hover -> rain 16 sculpted quills into rotating circle -> converge
      const ql = fus.quill;
      const apexX = clamp(wx, 95, layout.width - 95);
      const apexY = Math.max(24, Math.min(44, wy - 44));
      const quillCols = [
        { fill: "#e2e8f0", stroke: "#334155", shaft: "#f8fafc", tip: "#d97706" },
        { fill: "#fffbeb", stroke: "#92400e", shaft: "#d97706", tip: "#f59e0b" },
        { fill: "#2dd4bf", stroke: "#134e4a", shaft: "#fde68a", tip: "#0284c7" },
        { fill: "#ea580c", stroke: "#7f1d1d", shaft: "#fde047", tip: "#dc2626" },
      ];

      sov.clampFold = 0;
      sov.x = damp(sov.x, apexX + Math.sin(t * 1.4) * 8, 5, dt);
      sov.y = damp(sov.y, apexY + Math.cos(t * 2.2) * 2.5, 5, dt);
      sov.heraldicSpread = damp(sov.heraldicSpread, 1.0, 4.5, dt);
      sov.wingPhase += dt * 6.2;

      if (t >= 1.5 && ql.spawned < 16) {
        const targetSpawned = Math.min(16, Math.floor((t - 1.5) / 0.28) + 1);
        while (ql.spawned < targetSpawned) {
          const idx = ql.spawned++;
          const slotAngle = (idx / 16) * Math.PI * 2;
          const side = idx % 2 === 0 ? -1 : 1;
          ql.quills.push({
            idx,
            slotAngle,
            palette: quillCols[idx % 4],
            sx: sov.x + side * (22 + (idx % 4) * 6),
            sy: sov.y + 4,
            x: sov.x,
            y: sov.y,
            rot: 0,
            age: 0,
            flightDur: 0.72,
          });
        }
      }

      const ringSpin = t * (t > 6.6 ? 2.4 : 1.15);
      const convergeU = t > 8.0 ? clamp((t - 8.0) / (dur - 8.0), 0, 1) : 0;
      const ringR = lerp(38, 3, convergeU * convergeU);

      if (t > 8.0 && !ql.converged) {
        ql.converged = true;
        if (typeof sfx !== "undefined" && (sfx.playCrownDiamond || sfx.playStarShard)) {
          (sfx.playCrownDiamond || sfx.playStarShard)();
        }
      }

      ql.quills.forEach((q) => {
        q.age += dt;
        const a = q.slotAngle + ringSpin;
        const tx = wx + Math.cos(a) * ringR;
        const ty = wy + Math.sin(a) * (ringR * 0.72);
        if (q.age < q.flightDur) {
          const u = q.age / q.flightDur;
          const ease = u * u * (3 - 2 * u);
          const ctrlX = (q.sx + tx) * 0.5 + (q.idx % 2 === 0 ? -28 : 28);
          const ctrlY = Math.min(q.sy, ty) - 18;
          const iu = 1 - ease;
          const nx = iu * iu * q.sx + 2 * iu * ease * ctrlX + ease * ease * tx;
          const ny = iu * iu * q.sy + 2 * iu * ease * ctrlY + ease * ease * ty;
          q.rot = Math.atan2(ny - q.y, nx - q.x);
          q.x = nx;
          q.y = ny;
        } else {
          q.x = tx;
          q.y = ty;
          // Point inward toward the Witch at the centre of the circle
          q.rot = Math.atan2(wy - q.y, wx - q.x);
        }
      });
      sov.z = 1;
    }

    // Update facing & banking tilt cleanly
    const dxMove = sov.x - prevX;
    const dyMove = sov.y - prevY;
    if (sov.heraldicSpread < 0.5 && sov.clampFold < 0.3 && Math.abs(dxMove) > 0.35) {
      sov.dir = dxMove >= 0 ? 1 : -1;
      sov.tilt = damp(sov.tilt || 0, clamp(dyMove / Math.max(1, Math.abs(dxMove) + 8) * 0.45, -0.45, 0.45), 9, dt);
    } else {
      sov.tilt = damp(sov.tilt || 0, 0, 8, dt);
    }

    sov.trail.push({ x: sov.x, y: sov.y, z: sov.z, elem: sov.activeElement });
    if (sov.trail.length > 34) sov.trail.shift();

    if (Math.random() < dt * 5) {
      const cols = ["#cbd5e1", "#fde68a", "#2dd4bf", "#ea580c"];
      pushMote(
        av,
        sov.x + (Math.random() - 0.5) * 16,
        sov.y + (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 16,
        (Math.random() - 0.5) * 14,
        cols[Math.floor(Math.random() * cols.length)],
        1.6 + Math.random() * 0.8,
        0.55,
        "feather"
      );
    }

    if (fus.timer >= dur) {
      const finishedMode = fus.mode;
      av.fusion = null;
      finishWitchSkyByFusion(finishedMode);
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
      const roostScale = anchor.underground ? 1 : getRoostBounds(true).scale || 1;
      const restY = anchor.underground
        ? anchor.y
        : bird.type === "diamond"
          ? anchor.y - 2.2 * roostScale
          : anchor.y + 1.4 * roostScale;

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
          bird.dir = anchor.underground ? 1 : -1;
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
      let moveSpeed = 132;
      let bobY = Math.sin(bird.glidePhase * 1.6) * 14 * dt;

      if (bird.type === "silver") {
        const arcLift = dist > 28 ? -Math.min(18, dist * 0.14) * Math.sin(Math.min(1, dist / 180) * Math.PI) : 0;
        if (dist <= 44 && dist > 16) {
          aimY = baseTy - 7 + Math.sin(bird.glidePhase * 3.2) * 2.2;
          moveSpeed = 94;
        } else {
          aimY = baseTy + arcLift;
          moveSpeed = 136;
        }
        bobY = Math.cos(bird.glidePhase * 1.7) * 10 * dt;
      } else if (bird.type === "gold") {
        const loopOffset = dist > 24 ? Math.sin(bird.glidePhase * 1.35) * Math.min(20, dist * 0.18) : 0;
        const loopLift = dist > 24 ? -Math.cos(bird.glidePhase * 1.35) * Math.min(16, dist * 0.14) : 0;
        aimX = tx + loopOffset;
        aimY = baseTy + loopLift;
        moveSpeed = dist <= 46 ? 98 : 126;
        bobY = Math.sin(bird.glidePhase * 1.4) * 12 * dt;
      } else if (bird.type === "diamond") {
        const dipArc = dist > 26 ? Math.sin(Math.min(1, dist / 170) * Math.PI) * 12 - 6 : 0;
        aimY = baseTy + dipArc;
        moveSpeed = dist <= 42 ? 100 : 132;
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

    for (let i = av.fusionAftermath.length - 1; i >= 0; i--) {
      const af = av.fusionAftermath[i];
      af.t += dt;
      if (af.kind === "hat") {
        if (af.y < af.groundY) {
          af.y = Math.min(af.groundY, af.y + dt * 36);
          af.x += Math.sin(af.t * 3.4 + af.seed) * 28 * dt;
        }
      } else if (af.kind === "broomHalf" || af.kind === "wandShard") {
        af.x += af.vx * dt;
        af.y += af.vy * dt;
        af.vy += 88 * dt;
        af.rot += af.vrot * dt;
      } else if (af.kind === "cloakRibbon") {
        af.x += (af.vx + Math.sin(af.t * 5 + af.phase) * 14) * dt;
        af.y += af.vy * dt;
      } else if (af.kind === "settlingQuill") {
        af.x += Math.sin(af.t * 3.2 + af.seed) * 16 * dt;
        af.y += af.vy * dt;
      }
      if (af.t >= af.dur) av.fusionAftermath.splice(i, 1);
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

  // ---------- Drawing: Top-Right Hanging 4-Perch Structure (1, 2 / 3, 4) ----------
  function drawMagicalRoostTreeArt(x, baseY, width, totalH, t, allFour, showBranches, roostingCount = 0) {
    const topY = baseY - totalH; // 0 (top edge of canvas)
    const s = clamp(totalH / 84, 0.45, 1.15);
    width = width / s;
    baseY = topY + 84;
    const row1Y = topY + 32;     // Crossbar 1: slots 1 (left) & 2 (right)
    const row2Y = topY + 68;     // Crossbar 2: slots 3 (left) & 4 (right)
    const halfSpan = width * 0.46;
    const armX = width * 0.28;
    const sway = Math.sin(t * 1.25) * 0.9;
    const birdRatio = clamp(roostingCount / 4, 0, 1);

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Scale cleanly from the ceiling mount + subtle pendulum pivot
    ctx.translate(x, topY);
    ctx.scale(s, s);
    ctx.rotate(sway * 0.008);
    ctx.translate(-x, -topY);

    // 1. Forged ceiling mount plate & hanging brass swivel ring at top edge
    ctx.fillStyle = "#1c1917";
    ctx.strokeStyle = allFour ? "#ca8a04" : "#57534e";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(x - 14, topY, 28, 6, [0, 0, 3, 3]);
    ctx.fill();
    ctx.stroke();

    // Two tiny brass mount rivets
    ctx.fillStyle = "#d97706";
    ctx.beginPath();
    ctx.arc(x - 9, topY + 3, 1.1, 0, Math.PI * 2);
    ctx.arc(x + 9, topY + 3, 1.1, 0, Math.PI * 2);
    ctx.fill();

    // Swivel eye-ring holding the vertical rod
    ctx.strokeStyle = allFour ? "#eab308" : "#a8a29e";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x, topY + 8, 3.0, 0, Math.PI * 2);
    ctx.stroke();

    // 2. Central vertical turned-wood & iron hanging shaft
    const shaftW = 5.4;
    const shaftGrad = ctx.createLinearGradient(x - shaftW * 0.5, 0, x + shaftW * 0.5, 0);
    shaftGrad.addColorStop(0, "#291408");
    shaftGrad.addColorStop(0.42, "#78350f");
    shaftGrad.addColorStop(0.72, "#92400e");
    shaftGrad.addColorStop(1, "#1c0d04");
    ctx.fillStyle = shaftGrad;
    ctx.strokeStyle = "#1c1917";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.roundRect(x - shaftW * 0.5, topY + 10, shaftW, baseY - topY - 17, 2);
    ctx.fill();
    ctx.stroke();

    // Fine inlaid heartwood rune seam down the vertical rod (no glare, brightens subtly per bird)
    const veinAlpha = 0.25 + birdRatio * 0.55;
    const veinCol = allFour ? "#eab308" : birdRatio >= 0.5 ? "#38bdf8" : "#10b981";
    ctx.strokeStyle = veinCol;
    ctx.globalAlpha = veinAlpha;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(x, topY + 14);
    ctx.lineTo(x, baseY - 11);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // 3. Two Horizontal Perch Crossbars (Upper: 1 & 2, Lower: 3 & 4)
    if (showBranches) {
      const tiers = [
        { y: row1Y, leftCol: "#cbd5e1", rightCol: "#eab308" },
        { y: row2Y, leftCol: "#14b8a6", rightCol: "#ea580c" },
      ];

      tiers.forEach((tier, tIdx) => {
        const barH = 4.6;
        const leftEnd = x - halfSpan;
        const rightEnd = x + halfSpan;

        // Delicate diagonal wrought-iron tension braces from shaft to crossbar
        ctx.strokeStyle = "#44403c";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(x - 2.5, tier.y - 8);
        ctx.lineTo(x - halfSpan * 0.42, tier.y - 1.5);
        ctx.moveTo(x + 2.5, tier.y - 8);
        ctx.lineTo(x + halfSpan * 0.42, tier.y - 1.5);
        ctx.stroke();

        // Crossbar main carved hardwood beam
        const bg = ctx.createLinearGradient(0, tier.y - barH * 0.5, 0, tier.y + barH * 0.5);
        bg.addColorStop(0, "#b45309");
        bg.addColorStop(0.48, "#78350f");
        bg.addColorStop(1, "#291408");
        ctx.fillStyle = bg;
        ctx.strokeStyle = "#1c1917";
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.roundRect(leftEnd, tier.y - barH * 0.5, halfSpan * 2, barH, 2.2);
        ctx.fill();
        ctx.stroke();

        // Crisp top-edge wood highlight
        ctx.strokeStyle = allFour ? "rgba(253, 224, 71, 0.55)" : "rgba(254, 215, 170, 0.38)";
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(leftEnd + 3, tier.y - barH * 0.34);
        ctx.lineTo(rightEnd - 3, tier.y - barH * 0.34);
        ctx.stroke();

        // Wrapped leather perch grip bands under each bird slot
        [-armX, armX].forEach((ox) => {
          const gx = x + ox;
          ctx.strokeStyle = "#451a03";
          ctx.lineWidth = 1.25;
          for (let k = -4; k <= 4; k += 2.6) {
            ctx.beginPath();
            ctx.moveTo(gx + k - 0.8, tier.y - barH * 0.48);
            ctx.lineTo(gx + k + 0.8, tier.y + barH * 0.48);
            ctx.stroke();
          }
        });

        // Forged iron & antique-brass center T-collar
        ctx.fillStyle = "#292524";
        ctx.strokeStyle = allFour ? "#ca8a04" : "#78716c";
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.roundRect(x - 5.2, tier.y - 4.2, 10.4, 8.4, 1.8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = allFour ? "#eab308" : "#a8a29e";
        ctx.beginPath();
        ctx.arc(x, tier.y, 1.4, 0, Math.PI * 2);
        ctx.fill();

        // Brass end-caps + subtle hanging colored charm tassels at crossbar tips
        [
          { ex: leftEnd, col: tier.leftCol, ph: tIdx * 2 },
          { ex: rightEnd, col: tier.rightCol, ph: tIdx * 2 + 1.4 },
        ].forEach((cap) => {
          ctx.fillStyle = "#b45309";
          ctx.strokeStyle = "#1c1917";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.arc(cap.ex, tier.y, 2.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Tiny hanging bead-charm (matte, detailed)
          const swing = Math.sin(t * 2.1 + cap.ph) * 1.1;
          ctx.strokeStyle = "#78716c";
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.moveTo(cap.ex, tier.y + 2.8);
          ctx.lineTo(cap.ex + swing, tier.y + 7.2);
          ctx.stroke();

          ctx.fillStyle = cap.col;
          ctx.strokeStyle = "#1e293b";
          ctx.lineWidth = 0.65;
          ctx.beginPath();
          ctx.arc(cap.ex + swing, tier.y + 8.4, 1.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
      });
    }

    // 4. Weighted brass plumb-bob finial at the bottom tip of the vertical rod
    const finY = baseY - 7;
    ctx.fillStyle = "#92400e";
    ctx.strokeStyle = "#1c1917";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x - 3.4, finY);
    ctx.lineTo(x + 3.4, finY);
    ctx.lineTo(x, baseY + 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = allFour ? "#eab308" : "#d97706";
    ctx.beginPath();
    ctx.arc(x, finY - 1.5, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawFourFloorRoost(av) {
    const t = av ? av.clock : 0;
    const planted = isRoostTreePlanted(av);
    const rb = getRoostBounds();

    if (!planted) {
      if (
        state &&
        (state.tool === "roostTree" || state.mode === "roostTree") &&
        state.hoverPos &&
        state.hoverPos.y < layout.surfaceHeight + 12
      ) {
        ctx.save();
        ctx.globalAlpha = 0.58;
        drawMagicalRoostTreeArt(rb.x, rb.baseY, rb.width, rb.totalH, t, false, true, 0);
        ctx.restore();
      }
      return;
    }

    const allFour = hasAllFourBirds();
    const roostingCount = Array.isArray(av.birds)
      ? av.birds.filter((b) => b && b.status === "roosting").length
      : 0;

    ctx.save();
    drawMagicalRoostTreeArt(rb.x, rb.baseY, rb.width, rb.totalH, t, allFour, true, roostingCount);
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

  // Softly curved, tapered feather plume with luminous gradient & delicate rachis
  function drawSculptedFeather(x0, y0, x1, y1, halfW, fillCol, strokeCol, shaftCol, tipCol = null, curve = 0) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (len < 0.8) return;
    const ang = Math.atan2(dy, dx);
    const bend = curve * len;

    ctx.save();
    ctx.translate(x0, y0);
    ctx.rotate(ang);

    const fg = ctx.createLinearGradient(0, 0, len, 0);
    fg.addColorStop(0, fillCol);
    fg.addColorStop(0.72, fillCol);
    fg.addColorStop(1, tipCol || fillCol);

    // Smooth curved feather vane
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.28, -halfW * 1.1 + bend * 0.42, len * 0.76, -halfW * 0.82 + bend, len, bend * 0.55);
    ctx.bezierCurveTo(len * 0.76, halfW * 0.82 + bend, len * 0.28, halfW * 1.1 + bend * 0.42, 0, 0);
    ctx.closePath();
    ctx.fill();

    // Soft translucent feather edge instead of harsh dark ink
    ctx.save();
    ctx.globalAlpha *= 0.45;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 0.42;
    ctx.stroke();
    ctx.restore();

    // Soft blended feather-tip wash
    if (tipCol) {
      ctx.save();
      ctx.globalAlpha *= 0.78;
      ctx.fillStyle = tipCol;
      ctx.beginPath();
      ctx.moveTo(len * 0.66, -halfW * 0.46 + bend * 0.75);
      ctx.quadraticCurveTo(len * 0.86, -halfW * 0.3 + bend * 0.78, len, bend * 0.55);
      ctx.quadraticCurveTo(len * 0.86, halfW * 0.3 + bend * 0.78, len * 0.66, halfW * 0.46 + bend * 0.75);
      ctx.quadraticCurveTo(len * 0.74, bend * 0.72, len * 0.66, -halfW * 0.46 + bend * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Delicate curved central rachis highlight (no rigid spiky ticks)
    ctx.save();
    ctx.globalAlpha *= 0.55;
    ctx.strokeStyle = shaftCol;
    ctx.lineWidth = 0.44;
    ctx.beginPath();
    ctx.moveTo(0.4, 0);
    ctx.quadraticCurveTo(len * 0.52, bend * 0.68, len * 0.9, bend * 0.52);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  // Fluid, multi-jointed organic wing supporting 3 poses: 'rest' (plush folded), 'fly' (silky wave), 'attack' (swept flare)
  function drawDetailedBirdWing(opts) {
    const { pose, isFar, phase, flap, spread, spanScale, pal, t } = opts;
    const isRest = pose === "rest";
    const isAttack = pose === "attack";
    const alpha = isFar ? 0.82 : 1.0;

    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (isRest) {
      const restPhase = typeof phase === "number" ? phase : t * 1.8;
      const breathe = Math.sin(t * 1.8 + restPhase * 0.25) * 0.42;

      if (isFar) {
        // Soft tucked far-shoulder silhouette peeking above back
        const fg = ctx.createLinearGradient(1.5, -4, -10.5, 0);
        fg.addColorStop(0, pal.covertMid);
        fg.addColorStop(1, pal.farFill);
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(2.0, -1.9);
        ctx.bezierCurveTo(-1.8, -5.0 + breathe * 0.5, -7.2, -4.4 + breathe * 0.5, -10.6, -1.2 + breathe);
        ctx.quadraticCurveTo(-5.4, -0.3, 1.5, -0.5);
        ctx.closePath();
        ctx.fill();
        ctx.save();
        ctx.globalAlpha *= 0.4;
        ctx.strokeStyle = pal.stroke;
        ctx.lineWidth = 0.5;
        ctx.stroke();
        ctx.restore();
        ctx.restore();
        return;
      }

      // 1. Gently curved folded primary tips hugging the tail base
      for (let i = 0; i < 4; i++) {
        const tipX = -12.2 - i * 1.05;
        const tipY = 2.4 + i * 0.72 + breathe * (0.7 + i * 0.12);
        drawSculptedFeather(
          -2.8,
          -0.2 + i * 0.5,
          tipX,
          tipY,
          1.4,
          i % 2 === 0 ? pal.primaryA : pal.primaryB,
          pal.stroke,
          pal.shaft,
          pal.tip,
          -0.13
        );
      }

      // 2. Plush, smoothly contoured folded wing mantle
      const cg = ctx.createLinearGradient(2.4, -3.8, -12.2, 4.4);
      cg.addColorStop(0, pal.covertHi);
      cg.addColorStop(0.55, pal.covertMid);
      cg.addColorStop(1, pal.covertLow);
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.moveTo(2.6, -1.1);
      ctx.bezierCurveTo(-1.2, -4.7 + breathe * 0.6, -8.2, -3.9 + breathe * 0.7, -12.5, 1.4 + breathe);
      ctx.bezierCurveTo(-8.6, 4.7 + breathe, -1.8, 4.0, 2.3, 1.5);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.globalAlpha *= 0.48;
      ctx.strokeStyle = pal.stroke;
      ctx.lineWidth = 0.62;
      ctx.stroke();
      ctx.restore();

      // 3. Two soft silky plumage-tier folds (replaces rigid geometric arcs)
      ctx.save();
      ctx.globalAlpha *= 0.52;
      ctx.strokeStyle = pal.scallop;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(0.8, -1.6);
      ctx.bezierCurveTo(-2.6, -2.1 + breathe * 0.4, -6.2, -1.3 + breathe * 0.5, -9.4, 0.7 + breathe * 0.8);
      ctx.moveTo(-0.6, 0.6);
      ctx.bezierCurveTo(-3.8, 0.8 + breathe * 0.4, -7.0, 1.3 + breathe * 0.6, -10.4, 2.2 + breathe * 0.9);
      ctx.stroke();

      // Delicate upper wing-bar shimmer
      ctx.globalAlpha = 0.65;
      ctx.strokeStyle = pal.bar;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(1.2, -2.0);
      ctx.quadraticCurveTo(-4.4, -2.5 + breathe * 0.4, -9.4, 0.1 + breathe * 0.7);
      ctx.stroke();
      ctx.restore();

      ctx.restore();
      return;
    }

    // Active Flying or Attacking Wing: true 3-joint wave propagation (shoulder -> wrist -> lagging feather tips)
    const p = (typeof phase === "number" ? phase : t * 4.2) - (isFar ? 0.28 : 0);
    const amp = 0.24 + clamp(spread, 0, 1.25) * 0.48;
    const hasPhase = typeof phase === "number";

    // Asymmetric organic wingbeat: sweeping power downstroke, softly tucked recovery upstroke
    const shoulderWave = hasPhase ? Math.sin(p) + 0.15 * Math.sin(2 * p - 0.55) : flap || 0;
    const wristWave = hasPhase ? Math.sin(p - 0.58) + 0.14 * Math.sin(2 * (p - 0.58) - 0.45) : (flap || 0) * 0.92;
    const tipWave = hasPhase ? Math.sin(p - 1.18) + 0.12 * Math.sin(2 * (p - 1.18) - 0.35) : (flap || 0) * 0.8;

    const sweepBack = isAttack ? 1.14 : 1.0;
    const tuck = 1 - Math.max(0, -wristWave) * (isAttack ? 0.08 : 0.14);

    const shX = 1.6;
    const shY = -0.6;
    const wristX = -7.6 * spanScale * sweepBack * tuck;
    const wristY = -6.6 * spanScale - (shoulderWave * 6.4 + wristWave * 3.2) * amp * spanScale * (isAttack ? 1.12 : 1.0);
    const tipReach = ((isFar ? 19.6 : 22.4) * spanScale * sweepBack + spread * 2.8) * tuck;
    const tipX = -tipReach;
    const tipY = (isAttack ? -4.0 : -1.8) * spanScale - (wristWave * 7.0 + tipWave * 6.0) * amp * spanScale * (isAttack ? 1.16 : 1.0);

    // Aerodynamic feather flex opposing instantaneous motion
    const tipFlex = clamp((tipWave - wristWave) * 0.18, -0.22, 0.22);

    // 1. Continuous soft feathered wing web underneath so there are no mechanical gaps
    const webGrad = ctx.createLinearGradient(shX, wristY - 2, tipX, tipY + 8);
    if (isFar) {
      webGrad.addColorStop(0, pal.covertMid);
      webGrad.addColorStop(1, pal.farFill);
    } else {
      webGrad.addColorStop(0, pal.covertHi);
      webGrad.addColorStop(0.45, pal.covertMid);
      webGrad.addColorStop(1, pal.primaryA);
    }
    ctx.save();
    ctx.globalAlpha *= isFar ? 0.85 : 0.92;
    ctx.fillStyle = webGrad;
    ctx.beginPath();
    ctx.moveTo(shX, shY);
    ctx.quadraticCurveTo(wristX * 0.52, wristY - 2.6, wristX, wristY);
    ctx.quadraticCurveTo((wristX + tipX) * 0.5, (wristY + tipY) * 0.5 - 2.2, tipX * 0.86, tipY + 1.8);
    ctx.quadraticCurveTo(wristX * 1.05, tipY + 7.2 * spanScale, -2.4, 2.8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 2. Gracefully arched, softly flexing primary flight feathers
    const primaryCount = isFar ? 5 : isAttack ? 7 : 6;
    for (let i = 0; i < primaryCount; i++) {
      const frac = i / Math.max(1, primaryCount - 1);
      const fanSpread = isAttack ? 1.24 : 1.0;
      const sx = lerp(wristX * 0.82, wristX * 1.06, frac * 0.55);
      const sy = lerp(wristY * 0.88, wristY * 0.55 + 1.6, frac);
      const ex = tipX * (1.03 - frac * 0.24) - (isAttack ? (1 - frac) * 2.2 : 0);
      const ey = tipY + (frac - 0.22) * 10.6 * spanScale * fanSpread + (isAttack ? frac * 2.0 : 0);
      const col = isFar
        ? pal.farFill
        : i === 0
          ? pal.primaryLead || pal.primaryA
          : i % 2 === 0
            ? pal.primaryA
            : pal.primaryB;

      drawSculptedFeather(
        sx,
        sy,
        ex,
        ey,
        (isAttack ? 1.72 : 1.56) * (1 - frac * 0.14),
        col,
        pal.stroke,
        pal.shaft,
        isFar ? null : pal.tip,
        tipFlex * (1 - frac * 0.3) - 0.09 * (1 - frac)
      );
    }

    // 3. Overlapping silky secondary feathers along the inner trailing edge
    const secCount = isFar ? 4 : 5;
    for (let i = 0; i < secCount; i++) {
      const frac = i / Math.max(1, secCount - 1);
      const sx = lerp(0.8, wristX * 0.86, frac);
      const sy = lerp(-0.2, wristY * 0.65, frac);
      const ex = lerp(-4.2, tipX * 0.62, frac);
      const ey = lerp(4.2, tipY + 8.4 * spanScale, frac) - wristWave * amp * 2.4;
      drawSculptedFeather(
        sx,
        sy,
        ex,
        ey,
        1.52,
        isFar ? pal.farFill : pal.secondary,
        pal.stroke,
        pal.shaft,
        null,
        -0.08 + tipFlex * 0.35
      );
    }

    // 4. Smoothly blended upper-wing covert plumage mantle
    const deckGrad = ctx.createLinearGradient(shX, wristY - 2, wristX * 1.1, 4);
    if (isFar) {
      deckGrad.addColorStop(0, pal.covertHi);
      deckGrad.addColorStop(1, pal.farFill);
    } else {
      deckGrad.addColorStop(0, pal.covertHi);
      deckGrad.addColorStop(0.55, pal.covertMid);
      deckGrad.addColorStop(1, pal.covertLow);
    }

    ctx.fillStyle = deckGrad;
    ctx.beginPath();
    ctx.moveTo(shX, shY);
    ctx.bezierCurveTo(wristX * 0.38, wristY - 3.0, wristX * 0.82, wristY - 1.8, wristX * 1.08, wristY + 0.4);
    ctx.bezierCurveTo(wristX * 0.86, wristY + 5.2, -3.5, 3.6, -1.4, 2.0);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.globalAlpha *= isFar ? 0.35 : 0.46;
    ctx.strokeStyle = pal.stroke;
    ctx.lineWidth = isFar ? 0.5 : 0.65;
    ctx.stroke();
    ctx.restore();

    if (!isFar) {
      // Soft alula feather tuft curling smoothly at the wrist
      drawSculptedFeather(
        wristX * 0.64,
        wristY - 0.8,
        wristX * 1.02 - 1.4,
        wristY - 3.2,
        0.92,
        pal.bar,
        pal.stroke,
        pal.shaft,
        null,
        -0.15
      );

      // Flowing covert plumage contour curves (replaces rigid semicircular stamps)
      ctx.save();
      ctx.globalAlpha *= 0.56;
      ctx.strokeStyle = pal.scallop;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0.6, 0.2);
      ctx.quadraticCurveTo(wristX * 0.5, wristY * 0.45 + 1.2, wristX * 0.94, wristY + 2.4);
      ctx.moveTo(-0.4, 1.4);
      ctx.quadraticCurveTo(wristX * 0.46, wristY * 0.3 + 3.0, wristX * 0.82, wristY + 4.2);
      ctx.stroke();

      // Silky leading-edge shimmer
      ctx.globalAlpha = isAttack ? 0.85 : 0.65;
      ctx.strokeStyle = isAttack ? pal.attackTrim || pal.bar : pal.bar;
      ctx.lineWidth = isAttack ? 1.05 : 0.78;
      ctx.beginPath();
      ctx.moveTo(shX - 0.2, shY - 0.2);
      ctx.quadraticCurveTo(wristX * 0.52, wristY - 2.4, wristX * 1.04, wristY + 0.2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  // ---------- Drawing: Distinct Mythical Birds with Richer Feathers & Wings ----------
  function drawSingleMythicalBird(bird, t, scaleOverride = null) {
    const rb = getRoostBounds();
    const isRoosting = bird.status === "roosting" && (bird.wingSpread ?? 0) < 0.35;
    const isAttacking =
      bird.status === "attacking" ||
      bird.status === "wrapping" ||
      bird.status === "blessing_statue" ||
      !!bird.hitAnim;
    const wingPose = isRoosting && bird.type !== "diamond" ? "rest" : isAttacking ? "attack" : "fly";
    const tailPose = isRoosting ? "rest" : isAttacking ? "attack" : "fly";

    const mobileScale = getMobileBirdScale();
    const baseScale =
      scaleOverride !== null
        ? scaleOverride * mobileScale
        : isRoosting
          ? clamp(rb.floorH / 18.5, 0.48, 1.08)
          : (isAttacking ? 1.22 : 1.18) * mobileScale;

    const activeWing = isRoosting ? 0.94 : isAttacking ? 1.4 : 1.3;
    const spread = clamp(bird.wingSpread ?? 0.5, 0, 1.35);
    const wingPhase = (bird.wingPhase || t * 4.2) * 0.66;
    const dir = bird.dir || 1;
    const tilt = bird.tilt || 0;

    ctx.save();
    ctx.translate(bird.x, bird.y);
    ctx.scale(dir * baseScale, baseScale);
    ctx.rotate(tilt * dir);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (bird.type === "silver") {
      // ALICANTO: Sculpted silver-gold-copper metallic lance tail & silky raptor wings
      const shift = (Math.sin(t * 0.9) + 1) * 0.5;
      const sheenCol = shift > 0.65 ? "#facc15" : shift < 0.3 ? "#7dd3fc" : "#e2e8f0";
      const wingPal = {
        farFill: "#64748b",
        covertHi: "#f8fafc",
        covertMid: sheenCol,
        covertLow: "#94a3b8",
        secondary: "#cbd5e1",
        primaryLead: "#f8fafc",
        primaryA: "#e2e8f0",
        primaryB: "#d97706",
        tip: "#0284c7",
        stroke: "#475569",
        shaft: "#f8fafc",
        scallop: "rgba(180, 83, 9, 0.58)",
        bar: "#f59e0b",
        attackTrim: "#38bdf8",
      };

      // Perching / tucked talons
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.2;
      const legY = isRoosting ? 8.2 : 6.2;
      ctx.beginPath();
      ctx.moveTo(-1.5, 3.8);
      ctx.lineTo(-2.4, legY * 0.72);
      ctx.lineTo(-2.8, legY);
      ctx.lineTo(-4.6, legY + 1.0);
      ctx.moveTo(-2.8, legY);
      ctx.lineTo(-1.5, legY + 0.9);
      ctx.moveTo(1.8, 3.8);
      ctx.lineTo(2.2, legY * 0.72);
      ctx.lineTo(2.4, legY);
      ctx.lineTo(4.4, legY + 1.0);
      ctx.moveTo(2.4, legY);
      ctx.lineTo(1.1, legY + 0.9);
      ctx.stroke();

      // Flowing curved metallic lance tail
      const tailCount = tailPose === "attack" ? 7 : 5;
      const sway = Math.sin(t * (tailPose === "rest" ? 1.6 : 3.6)) * (tailPose === "rest" ? 0.9 : 1.5);
      for (let i = 0; i < tailCount; i++) {
        const u = i / (tailCount - 1) - 0.5;
        const isCenter = Math.abs(u) < 0.08;
        let tx, ty;
        if (tailPose === "rest") {
          tx = -9.5 - Math.abs(u) * 3.8 + u * 2.2 + sway * 0.4;
          ty = 13.8 - Math.abs(u) * 3.4 + u * 3.0;
        } else if (tailPose === "attack") {
          const ang = Math.PI + u * 1.15;
          const len = 17.5 - Math.abs(u) * 3.8;
          tx = -5.0 + Math.cos(ang) * len;
          ty = 1.2 + Math.sin(ang) * len + sway * 0.35;
        } else {
          const ang = Math.PI + u * 0.46;
          const len = 16.5 - Math.abs(u) * 3.0;
          tx = -5.2 + Math.cos(ang) * len;
          ty = 1.6 + Math.sin(ang) * len + sway * 0.6;
        }
        drawSculptedFeather(
          -5.2,
          1.4,
          tx,
          ty,
          isCenter ? 1.75 : 1.4,
          isCenter ? "#f59e0b" : i % 2 === 0 ? "#cbd5e1" : "#94a3b8",
          "#475569",
          "#f8fafc",
          isCenter ? "#38bdf8" : "#d97706",
          tailPose === "rest" ? -0.1 : u * 0.14
        );
      }

      // Far wing
      drawDetailedBirdWing({ pose: wingPose, isFar: true, phase: wingPhase, spread, spanScale: activeWing, pal: wingPal, t });

      // Smooth metallic body with soft breast contour
      const bodyG = ctx.createLinearGradient(-7, -4.5, 7, 5);
      bodyG.addColorStop(0, "#f8fafc");
      bodyG.addColorStop(0.45, sheenCol);
      bodyG.addColorStop(0.8, "#94a3b8");
      bodyG.addColorStop(1, "#475569");
      ctx.fillStyle = bodyG;
      ctx.strokeStyle = "rgba(51, 65, 85, 0.72)";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.ellipse(0, 0.8, 7.9, 4.7, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "rgba(180, 83, 9, 0.45)";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(4.2, -1.2);
      ctx.quadraticCurveTo(3.4, 1.4, 0.2, 2.8);
      ctx.moveTo(2.4, -1.0);
      ctx.quadraticCurveTo(1.6, 1.2, -1.4, 2.4);
      ctx.stroke();

      // Near wing
      drawDetailedBirdWing({ pose: wingPose, isFar: false, phase: wingPhase, spread, spanScale: activeWing, pal: wingPal, t });

      // Head, curved crest plume, hooked copper beak & sapphire eye
      ctx.fillStyle = "#f1f5f9";
      ctx.strokeStyle = "rgba(71, 85, 105, 0.75)";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.arc(6.5, -2.5, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      drawSculptedFeather(5.8, -5.6, 0.8, -8.4, 0.9, "#fbbf24", "#78350f", "#fffbeb", null, -0.14);
      drawSculptedFeather(5.0, -5.2, 1.8, -6.9, 0.7, "#cbd5e1", "#475569", "#ffffff", null, -0.1);

      ctx.fillStyle = "#d97706";
      ctx.strokeStyle = "#78350f";
      ctx.lineWidth = 0.6;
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
      ctx.fillStyle = "#bae6fd";
      ctx.beginPath();
      ctx.arc(7.8, -3.2, 0.55, 0, Math.PI * 2);
      ctx.fill();
    } else if (bird.type === "gold") {
      // CALADRIUS: Ivory-gold sacred heron with silky cascading tail plumes & graceful arched wings
      const wingPal = {
        farFill: "#fde68a",
        covertHi: "#fffbeb",
        covertMid: "#fef3c7",
        covertLow: "#fcd34d",
        secondary: "#fef3c7",
        primaryLead: "#fffbeb",
        primaryA: "#fef9c3",
        primaryB: "#fde68a",
        tip: "#d97706",
        stroke: "#a16207",
        shaft: "#d97706",
        scallop: "rgba(217, 119, 6, 0.48)",
        bar: "#f59e0b",
        attackTrim: "#0284c7",
      };

      if (isRoosting) {
        ctx.strokeStyle = "#b45309";
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(-1, 4.2);
        ctx.lineTo(-1.2, 7.8);
        ctx.moveTo(1.6, 4.2);
        ctx.lineTo(1.8, 7.8);
        ctx.stroke();
      }

      // Layered lacy heron tail plumes
      const tailCount = tailPose === "attack" ? 6 : 5;
      const sway = Math.sin(t * (tailPose === "rest" ? 1.5 : 3.4)) * (tailPose === "rest" ? 1.1 : 1.8);
      for (let i = 0; i < tailCount; i++) {
        const u = i / (tailCount - 1) - 0.5;
        let tx, ty;
        if (tailPose === "rest") {
          tx = -8.5 + u * 5.2 + sway * 0.55;
          ty = 15.2 - Math.abs(u) * 3.2;
        } else if (tailPose === "attack") {
          const ang = Math.PI + u * 1.05;
          const len = 17.5 - Math.abs(u) * 2.8;
          tx = -5.0 + Math.cos(ang) * len;
          ty = 1.4 + Math.sin(ang) * len;
        } else {
          const ang = Math.PI + u * 0.38;
          const len = 16.8 - Math.abs(u) * 2.2;
          tx = -5.0 + Math.cos(ang) * len;
          ty = 1.6 + Math.sin(ang) * len + sway * 0.55;
        }
        drawSculptedFeather(
          -5.0,
          1.4,
          tx,
          ty,
          1.45,
          i % 2 === 0 ? "#fffbeb" : "#fef3c7",
          "#b45309",
          "#d97706",
          "#f59e0b",
          tailPose === "rest" ? -0.14 : u * 0.12
        );
      }

      // Far wing
      drawDetailedBirdWing({ pose: wingPose, isFar: true, phase: wingPhase, spread, spanScale: activeWing, pal: wingPal, t });

      // Ivory body
      const bodyG = ctx.createLinearGradient(-6, -3, 6, 5);
      bodyG.addColorStop(0, "#fffbeb");
      bodyG.addColorStop(0.65, "#fef3c7");
      bodyG.addColorStop(1, "#fde68a");
      ctx.fillStyle = bodyG;
      ctx.strokeStyle = "rgba(180, 83, 9, 0.72)";
      ctx.lineWidth = 0.72;
      ctx.beginPath();
      ctx.ellipse(0, 1.1, 7.1, 4.3, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Near wing
      drawDetailedBirdWing({ pose: wingPose, isFar: false, phase: wingPhase, spread, spanScale: activeWing, pal: wingPal, t });

      // Graceful curved heron neck & golden collar
      ctx.strokeStyle = "rgba(180, 83, 9, 0.8)";
      ctx.lineWidth = 4.0;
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

      ctx.strokeStyle = "#d97706";
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(2.6, -1.6);
      ctx.quadraticCurveTo(4.4, -0.6, 5.8, -1.8);
      ctx.stroke();

      // Head, flowing crown plumes, slender beak & bright eye
      ctx.fillStyle = "#fffbeb";
      ctx.strokeStyle = "rgba(180, 83, 9, 0.75)";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.arc(7.1, -8.6, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      drawSculptedFeather(5.8, -11.0, 0.4, -14.2, 0.85, "#fde68a", "#b45309", "#d97706", null, -0.18);
      drawSculptedFeather(6.5, -11.3, 2.2, -15.0, 0.72, "#fffbeb", "#b45309", "#f59e0b", null, -0.14);

      ctx.fillStyle = "#d97706";
      ctx.beginPath();
      ctx.moveTo(9.8, -9.2);
      ctx.lineTo(13.8, -8.4);
      ctx.lineTo(9.8, -7.6);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#0284c7";
      ctx.beginPath();
      ctx.arc(8.0, -8.9, 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(8.2, -9.1, 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (bird.type === "diamond") {
      // HUMA: Bird-of-paradise with silky emerald-turquoise wings & 3 flowing ribbon tails
      const wingPal = {
        farFill: "#be123c",
        covertHi: "#bae6fd",
        covertMid: "#0284c7",
        covertLow: "#0f766e",
        secondary: "#10b981",
        primaryLead: "#38bdf8",
        primaryA: "#14b8a6",
        primaryB: "#f59e0b",
        tip: "#e11d48",
        stroke: "#0f766e",
        shaft: "#fde68a",
        scallop: "rgba(253, 224, 71, 0.56)",
        bar: "#eab308",
        attackTrim: "#67e8f9",
      };

      // 1. Short soft tail-covert fan
      for (let i = 0; i < 4; i++) {
        const u = i / 3 - 0.5;
        const bx = tailPose === "rest" ? -8.2 + u * 2.5 : -11.8;
        const by = tailPose === "rest" ? 8.2 - Math.abs(u) * 1.4 : 1.5 + u * (tailPose === "attack" ? 7.5 : 4.2);
        drawSculptedFeather(-5.0, 0.8, bx, by, 1.35, i % 2 === 0 ? "#0d9488" : "#0284c7", "#0f766e", "#fde68a", null, u * 0.12);
      }

      // 2. Three undulating paradise ribbons with spade-tip rackets
      const w1 = Math.sin(t * (tailPose === "rest" ? 1.8 : 4.0) + wingPhase * 0.35) * (tailPose === "rest" ? 1.8 : 3.4);
      const w2 = Math.cos(t * (tailPose === "rest" ? 1.6 : 3.6) + wingPhase * 0.35) * (tailPose === "rest" ? 1.6 : 3.0);

      const ribbons =
        tailPose === "rest"
          ? [
              { c1: [-9, 4 + w1 * 0.4], c2: [-12, 11 - w1 * 0.5], end: [-10.5 + w1 * 0.6, 17.5], c0: "#0284c7", c1c: "#10b981", tip: "#eab308" },
              { c1: [-7.5, 5 + w2 * 0.4], c2: [-8.5, 12 + w2 * 0.4], end: [-6.5 + w2 * 0.5, 18.8], c0: "#ea580c", c1c: "#f59e0b", tip: "#38bdf8" },
              { c1: [-6, 4.5 - w1 * 0.3], c2: [-5, 11.5 - w2 * 0.3], end: [-3.2 - w1 * 0.4, 16.5], c0: "#9333ea", c1c: "#e11d48", tip: "#2dd4bf" },
            ]
          : [
              {
                c1: [-12, (tailPose === "attack" ? -6.5 : -3.5) + w1],
                c2: [-19, (tailPose === "attack" ? 4.5 : 3.2) - w1],
                end: [tailPose === "attack" ? -28 : -25.5, (tailPose === "attack" ? -3.5 : 0.4) + w1 * 0.6],
                c0: "#0284c7",
                c1c: "#10b981",
                tip: "#eab308",
              },
              {
                c1: [-11, 3.8 + w2],
                c2: [-17, -1.2 - w2],
                end: [tailPose === "attack" ? -26.5 : -24, (tailPose === "attack" ? 2.8 : 3.2) + w2 * 0.5],
                c0: "#ea580c",
                c1c: "#f59e0b",
                tip: "#38bdf8",
              },
              {
                c1: [-10, (tailPose === "attack" ? 8.2 : 5.6) - w1 * 0.6],
                c2: [-15.5, (tailPose === "attack" ? 4.5 : 3.0) + w1 * 0.6],
                end: [tailPose === "attack" ? -23.5 : -21, (tailPose === "attack" ? 8.8 : 6.0) - w2 * 0.4],
                c0: "#9333ea",
                c1c: "#e11d48",
                tip: "#2dd4bf",
              },
            ];

      ribbons.forEach((rbItem, rIdx) => {
        const tg = ctx.createLinearGradient(-5, 0.6, rbItem.end[0], rbItem.end[1]);
        tg.addColorStop(0, rbItem.c0);
        tg.addColorStop(0.55, rbItem.c1c);
        tg.addColorStop(1, rbItem.tip);
        ctx.strokeStyle = tg;
        ctx.lineWidth = rIdx === 0 ? 1.85 : 1.45;
        ctx.beginPath();
        ctx.moveTo(-5, 0.4 + rIdx * 0.7);
        ctx.bezierCurveTo(rbItem.c1[0], rbItem.c1[1], rbItem.c2[0], rbItem.c2[1], rbItem.end[0], rbItem.end[1]);
        ctx.stroke();

        // Ornate spade-racket plume tip
        const rAng = Math.atan2(rbItem.end[1] - rbItem.c2[1], rbItem.end[0] - rbItem.c2[0]);
        ctx.save();
        ctx.translate(rbItem.end[0], rbItem.end[1]);
        ctx.rotate(rAng);
        ctx.fillStyle = rbItem.tip;
        ctx.strokeStyle = "rgba(15, 23, 42, 0.55)";
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(-1.2, 0);
        ctx.quadraticCurveTo(0.8, -2.4, 3.2, 0);
        ctx.quadraticCurveTo(0.8, 2.4, -1.2, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = rbItem.c0;
        ctx.beginPath();
        ctx.arc(1.0, 0, 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Far wing (Huma softly hovers even while resting)
      drawDetailedBirdWing({
        pose: isAttacking ? "attack" : "fly",
        isFar: true,
        phase: wingPhase,
        spread: isRoosting ? 0.34 : spread,
        spanScale: isRoosting ? 0.82 : activeWing,
        pal: wingPal,
        t,
      });

      // Kaleidoscopic body
      const bodyG = ctx.createLinearGradient(-6, -5, 7, 5);
      bodyG.addColorStop(0, "#0284c7");
      bodyG.addColorStop(0.4, "#10b981");
      bodyG.addColorStop(0.75, "#f59e0b");
      bodyG.addColorStop(1, "#ea580c");
      ctx.fillStyle = bodyG;
      ctx.strokeStyle = "rgba(15, 118, 110, 0.72)";
      ctx.lineWidth = 0.72;
      ctx.beginPath();
      ctx.ellipse(0, 0.2, 7.7, 4.4, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "rgba(253, 224, 71, 0.75)";
      ctx.lineWidth = 0.72;
      ctx.beginPath();
      ctx.moveTo(3.5, -1.8);
      ctx.quadraticCurveTo(5.2, 0.2, 3.2, 2.2);
      ctx.stroke();

      // Near wing
      drawDetailedBirdWing({
        pose: isAttacking ? "attack" : "fly",
        isFar: false,
        phase: wingPhase,
        spread: isRoosting ? 0.34 : spread,
        spanScale: isRoosting ? 0.82 : activeWing,
        pal: wingPal,
        t,
      });

      // Dual curved beaded paradise crest, turquoise head & golden beak
      drawSculptedFeather(5.8, -5.0, -1.2, -9.4, 0.85, "#f59e0b", "#78350f", "#fde68a", null, -0.18);
      drawSculptedFeather(6.4, -5.4, 0.8, -10.6, 0.75, "#38bdf8", "#0369a1", "#e0f2fe", null, -0.15);
      ctx.fillStyle = "#06b6d4";
      ctx.beginPath();
      ctx.arc(-1.2, -9.4, 1.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(0.8, -10.6, 1.05, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#38bdf8";
      ctx.strokeStyle = "rgba(3, 105, 161, 0.75)";
      ctx.lineWidth = 0.7;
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
      // ZHAR-PTITSA (FIREBIRD): Crimson-amber-gold silky wings & ornate peacock ocellus train plumes
      const wingPal = {
        farFill: "#991b1b",
        covertHi: "#fde68a",
        covertMid: "#f59e0b",
        covertLow: "#c2410c",
        secondary: "#ea580c",
        primaryLead: "#fde047",
        primaryA: "#f97316",
        primaryB: "#dc2626",
        tip: "#991b1b",
        stroke: "#9a3412",
        shaft: "#fef08a",
        scallop: "rgba(254, 240, 138, 0.62)",
        bar: "#f59e0b",
        attackTrim: "#fde047",
      };

      // 1. Short crimson-amber tail-covert deck
      for (let i = 0; i < 4; i++) {
        const u = i / 3 - 0.5;
        const bx = tailPose === "rest" ? -8.4 + u * 2.8 : -11.5;
        const by = tailPose === "rest" ? 8.6 - Math.abs(u) * 1.4 : 1.4 + u * (tailPose === "attack" ? 8.2 : 4.2);
        drawSculptedFeather(-5.0, 1.0, bx, by, 1.45, i % 2 === 0 ? "#dc2626" : "#ea580c", "#9a3412", "#fde047", null, u * 0.12);
      }

      // 2. Flowing peacock eye-spot train plumes
      const tailWave = Math.sin(t * (tailPose === "rest" ? 1.6 : 3.5) + wingPhase * 0.3) * (tailPose === "rest" ? 1.3 : 2.8);
      const plumeList =
        tailPose === "rest"
          ? [
              { ex: -11.5 + tailWave * 0.4, ey: 15.8, ctrl: [-9.5, 8.2] },
              { ex: -7.5 + tailWave * 0.5, ey: 18.6, ctrl: [-7.0, 9.6] },
              { ex: -3.5 + tailWave * 0.3, ey: 15.2, ctrl: [-4.6, 8.0] },
            ]
          : tailPose === "attack"
            ? [
                { ex: -22.5, ey: -9.2 + tailWave * 0.6, ctrl: [-13, -3.5] },
                { ex: -25.8, ey: -4.0 + tailWave * 0.5, ctrl: [-14, -1.2] },
                { ex: -27.2, ey: 1.2 - tailWave * 0.3, ctrl: [-15, 1.2] },
                { ex: -25.2, ey: 6.4 - tailWave * 0.5, ctrl: [-14, 3.6] },
                { ex: -21.8, ey: 11.2 - tailWave * 0.6, ctrl: [-13, 6.2] },
              ]
            : [
                { ex: -23.5, ey: -2.4 + tailWave, ctrl: [-13, 0.4 + tailWave * 0.5] },
                { ex: -25.8, ey: 1.2 - tailWave * 0.4, ctrl: [-14, 1.8 - tailWave * 0.3] },
                { ex: -22.0, ey: 5.0 - tailWave * 0.7, ctrl: [-13, 3.5 - tailWave * 0.5] },
              ];

      plumeList.forEach((tc, i) => {
        const tg = ctx.createLinearGradient(-5, 1, tc.ex, tc.ey);
        tg.addColorStop(0, "#991b1b");
        tg.addColorStop(0.55, "#ea580c");
        tg.addColorStop(1, "#f59e0b");
        ctx.strokeStyle = tg;
        ctx.lineWidth = i === Math.floor(plumeList.length / 2) ? 1.9 : 1.5;
        ctx.beginPath();
        ctx.moveTo(-5, 1);
        ctx.quadraticCurveTo(tc.ctrl[0], tc.ctrl[1], tc.ex, tc.ey);
        ctx.stroke();

        const pAng = Math.atan2(tc.ey - tc.ctrl[1], tc.ex - tc.ctrl[0]);

        // Detailed 4-ring peacock ocellus eye-spot
        ctx.save();
        ctx.translate(tc.ex, tc.ey);
        ctx.rotate(pAng);
        ctx.fillStyle = "#f59e0b";
        ctx.strokeStyle = "rgba(127, 29, 29, 0.6)";
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, 3.3, 2.3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#dc2626";
        ctx.beginPath();
        ctx.ellipse(0.2, 0, 2.0, 1.45, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#0284c7";
        ctx.beginPath();
        ctx.ellipse(0.4, 0, 1.15, 0.9, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#0f172a";
        ctx.beginPath();
        ctx.arc(0.55, 0, 0.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Far wing
      drawDetailedBirdWing({ pose: wingPose, isFar: true, phase: wingPhase, spread, spanScale: activeWing, pal: wingPal, t });

      // Smooth crimson-amber body
      const fg = ctx.createLinearGradient(0, -6, 0, 6);
      fg.addColorStop(0, "#fde047");
      fg.addColorStop(0.45, "#ea580c");
      fg.addColorStop(1, "#991b1b");
      ctx.fillStyle = fg;
      ctx.strokeStyle = "rgba(127, 29, 29, 0.72)";
      ctx.lineWidth = 0.72;
      ctx.beginPath();
      ctx.ellipse(0, 0.4, 7.9, 5.0, -0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "rgba(254, 240, 138, 0.55)";
      ctx.lineWidth = 0.72;
      ctx.beginPath();
      ctx.moveTo(4.0, -1.2);
      ctx.quadraticCurveTo(3.2, 1.4, 0.2, 2.9);
      ctx.moveTo(2.0, -0.8);
      ctx.quadraticCurveTo(1.2, 1.5, -1.4, 2.6);
      ctx.stroke();

      // Near wing
      drawDetailedBirdWing({ pose: wingPose, isFar: false, phase: wingPhase, spread, spanScale: activeWing, pal: wingPal, t });

      // Curved crown crest plumes, head, golden beak & azure eye
      const crestTips = [
        [3.2, -9.8, -0.15],
        [6.0, -11.0, -0.06],
        [8.8, -9.6, 0.14],
      ];
      crestTips.forEach(([cx, cy, curv]) => {
        drawSculptedFeather(6.2, -5.2, cx, cy, 0.72, "#f59e0b", "#9a3412", "#fde047", null, curv);
        ctx.fillStyle = "#fde047";
        ctx.strokeStyle = "rgba(146, 64, 14, 0.65)";
        ctx.lineWidth = 0.42;
        ctx.beginPath();
        ctx.arc(cx, cy, 1.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      ctx.fillStyle = "#fed7aa";
      ctx.strokeStyle = "rgba(154, 52, 18, 0.75)";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.arc(6.8, -2.6, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#eab308";
      ctx.strokeStyle = "#78350f";
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(9.8, -3.2);
      ctx.lineTo(13.5, -2.0);
      ctx.lineTo(9.8, -1.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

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

    const hitScale = getMobileBirdScale();
    av.strikeAnimations.forEach((anim) => {
      const p = clamp(anim.timer / Math.max(0.05, anim.dur), 0, 1);
      const env = Math.sin(p * Math.PI);

      ctx.save();
      ctx.translate(anim.x, anim.y);
      ctx.scale(hitScale, hitScale);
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

    const trailScale = getMobileBirdScale();
    ctx.save();
    ctx.lineCap = "round";
    for (let i = 1; i < bird.trail.length; i++) {
      const p0 = bird.trail[i - 1];
      const p1 = bird.trail[i];
      const ratio = i / bird.trail.length;
      ctx.strokeStyle = palette[i % palette.length];
      ctx.globalAlpha = ratio * 0.62 * alphaMult;
      ctx.lineWidth = (1.3 + ratio * 3.6) * trailScale;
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

  

  

  // ---------- Hybrid Fusion Look: Imperial Simurgh x Astrolabe Armoured Raptor ----------
  function drawAstrolabeRings(cx, cy, r, t, tiltA = 0.35, tiltB = -0.45) {
    ctx.save();
    ctx.translate(cx, cy);
    [
      { rx: r, ry: r * 0.38, rot: tiltA, spd: 1.5, col: "#ca8a04", node: "#38bdf8" },
      { rx: r * 0.84, ry: r * 0.32, rot: tiltB, spd: -2.1, col: "#eab308", node: "#fde68a" },
    ].forEach((ring) => {
      ctx.save();
      ctx.rotate(ring.rot);
      ctx.strokeStyle = ring.col;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.ellipse(0, 0, ring.rx, ring.ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Tiny engraved degree ticks
      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 0.55;
      for (let k = 0; k < 6; k++) {
        const a = t * ring.spd + (k * Math.PI) / 3;
        const px = Math.cos(a) * ring.rx;
        const py = Math.sin(a) * ring.ry;
        ctx.beginPath();
        ctx.moveTo(px * 0.9, py * 0.9);
        ctx.lineTo(px * 1.08, py * 1.08);
        ctx.stroke();
      }

      // Single orbiting jewel node
      const na = t * ring.spd * 1.4;
      ctx.fillStyle = ring.node;
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 0.45;
      ctx.beginPath();
      ctx.arc(Math.cos(na) * ring.rx, Math.sin(na) * ring.ry, 1.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
    ctx.restore();
  }

  function drawColossalFusionBird(sov, t, scaleMult = 1) {
    const spread = clamp(sov.heraldicSpread || 0, 0, 1);
    const clampFold = clamp(sov.clampFold || 0, 0, 1);
    const sPhase = (sov.wingPhase || t * 5) * 0.56;
    const dir = sov.dir || 1;
    const mobileScale = getMobileBirdScale();
    const scale = 2.35 * scaleMult * mobileScale;

    const fusPal = {
      farFill: "#7f1d1d",
      covertHi: "#f1f5f9",
      covertMid: "#2563eb",
      covertLow: "#0f766e",
      secondary: "#0d9488",
      primaryLead: "#e2e8f0",
      primaryA: "#0284c7",
      primaryB: "#dc2626",
      tip: "#d97706",
      stroke: "#1e293b",
      shaft: "#fde68a",
      scallop: "rgba(253, 224, 71, 0.65)",
      bar: "#eab308",
      attackTrim: "#38bdf8",
    };

    ctx.save();
    ctx.translate(sov.x, sov.y);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // A) HERALDIC TAPESTRY POSE (graceful arched phoenix wings during Quill-Rain & apex hover)
    if (spread > 0.55 && clampFold < 0.25) {
      const hScale = 2.05 * scaleMult * mobileScale;
      ctx.scale(hScale, hScale);

      // 6-plume symmetrical flowing Imperial Simurgh train
      for (let i = 0; i < 6; i++) {
        const u = i / 5 - 0.5;
        const ang = Math.PI * 0.5 + u * 1.12;
        const len = 18.8 - Math.abs(u) * 3.4;
        const wave = Math.sin(t * 2.6 + i * 0.9) * 1.2;
        const ex = Math.cos(ang) * len + wave * 0.6;
        const ey = 2 + Math.sin(ang) * len;
        if (i % 2 === 0) {
          ctx.strokeStyle = "#b45309";
          ctx.lineWidth = 1.35;
          ctx.beginPath();
          ctx.moveTo(0, 3);
          ctx.quadraticCurveTo(ex * 0.55 - wave * 0.4, ey * 0.6, ex, ey);
          ctx.stroke();

          ctx.fillStyle = "#eab308";
          ctx.strokeStyle = "rgba(15, 23, 42, 0.5)";
          ctx.lineWidth = 0.45;
          ctx.beginPath();
          ctx.ellipse(ex, ey, 2.3, 3.0, ang - Math.PI * 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#dc2626";
          ctx.beginPath();
          ctx.arc(ex, ey, 1.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#0284c7";
          ctx.beginPath();
          ctx.arc(ex, ey + 0.2, 0.65, 0, Math.PI * 2);
          ctx.fill();
        } else {
          drawSculptedFeather(0, 3, ex, ey, 1.48, "#cbd5e1", "#334155", "#f8fafc", "#d97706", u * 0.16);
          ctx.fillStyle = "#38bdf8";
          ctx.beginPath();
          ctx.arc(ex * 0.85, 3 + (ey - 3) * 0.85, 0.82, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Symmetrical softly arching outstretched wings (wave propagates outward along tips)
      [-1, 1].forEach((side) => {
        ctx.save();
        ctx.scale(side, 1);
        const wInner = Math.sin(sPhase) * 2.0;
        const wOuter = Math.sin(sPhase - 0.85) * 3.1;

        // Soft feathered wing web
        const wg = ctx.createLinearGradient(4, -8, 28, 6);
        wg.addColorStop(0, "#f1f5f9");
        wg.addColorStop(0.42, "#2563eb");
        wg.addColorStop(0.78, "#0d9488");
        wg.addColorStop(1, "#dc2626");
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.moveTo(3.5, -2.5);
        ctx.bezierCurveTo(11, -10.5 + wInner * 0.7, 20, -11.0 + wOuter * 0.6, 29.5, -6.5 + wOuter);
        ctx.bezierCurveTo(24.5, 2.8 + wOuter * 0.5, 14.5, 8.2 + wInner * 0.4, 3.8, 3.5);
        ctx.closePath();
        ctx.fill();

        // 7 gracefully curving fanned feathers
        for (let f = 0; f < 7; f++) {
          const frac = f / 6;
          const lagWave = Math.sin(sPhase - 0.35 - frac * 0.75) * 2.6;
          const fx = 5.0 + frac * 9.5;
          const fy = -3.0 + frac * 4.2 + wInner * 0.28;
          const ex = 30.0 - frac * 10.2;
          const ey = -7.2 + frac * 16.5 + lagWave * (1 - frac * 0.32);
          drawSculptedFeather(
            fx,
            fy,
            ex,
            ey,
            1.75 - frac * 0.14,
            f === 0 ? "#e2e8f0" : f % 2 === 0 ? "#0284c7" : "#dc2626",
            "#1e293b",
            "#fde68a",
            "#d97706",
            0.12 - frac * 0.08
          );
        }

        // Flowing gilded shoulder mantle plumes (replaces rigid oval plates)
        for (let p = 0; p < 3; p++) {
          const sx = 4.2 + p * 3.8;
          const sy = -3.8 - p * 0.4 + wInner * 0.3;
          drawSculptedFeather(
            sx,
            sy,
            sx + 6.4,
            sy - 1.4 + p * 0.8 + wInner * 0.25,
            1.55,
            p % 2 === 0 ? "#e2e8f0" : "#eab308",
            "#475569",
            "#fffbeb",
            "#d97706",
            -0.14
          );
        }
        ctx.restore();
      });

      // Lapis-and-gold chest shield + subtle rotating brass astrolabe rings
      const cg = ctx.createLinearGradient(0, -8, 0, 8);
      cg.addColorStop(0, "#1d4ed8");
      cg.addColorStop(0.55, "#0d9488");
      cg.addColorStop(1, "#b45309");
      ctx.fillStyle = cg;
      ctx.strokeStyle = "rgba(15, 23, 42, 0.65)";
      ctx.lineWidth = 0.72;
      ctx.beginPath();
      ctx.ellipse(0, 0.5, 5.8, 7.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.globalAlpha = 0.72;
      drawAstrolabeRings(0, -1, 10.5, t, 0.25, -0.25);
      ctx.restore();

      // Regal Simurgh head, tri-plume crest & raptor beak
      ctx.fillStyle = "#fffbeb";
      ctx.strokeStyle = "rgba(120, 53, 15, 0.75)";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.arc(0, -9.2, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      [
        [-4.2, -14.2, -0.16],
        [0, -15.4, 0],
        [4.2, -14.2, 0.16],
      ].forEach(([cx, cy, curv]) => {
        drawSculptedFeather(0, -11.6, cx, cy, 0.75, "#eab308", "#78350f", "#fffbeb", null, curv);
        ctx.fillStyle = "#0284c7";
        ctx.beginPath();
        ctx.arc(cx, cy, 0.85, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.fillStyle = "#d97706";
      ctx.strokeStyle = "#451a03";
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(-1.4, -8.5);
      ctx.lineTo(1.4, -8.5);
      ctx.lineTo(0, -5.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();
      return;
    }

    // B) STANDARD PROFILE FLIGHT / ATTACK POSE (Fluid Imperial Simurgh)
    ctx.scale(dir * scale, scale);
    ctx.rotate((sov.tilt || 0) * dir);

    // 1. Flowing 6-plume Imperial Simurgh train
    const w1 = Math.sin(t * 3.8) * 2.8;
    const w2 = Math.cos(t * 3.3) * 2.5;
    for (let i = 0; i < 6; i++) {
      const u = i / 5 - 0.5;
      const isOcellus = i % 2 === 0;
      const ex = -25.5 - (1 - Math.abs(u)) * 5.5;
      const ey = u * 15.5 + (i % 2 === 0 ? w1 : -w2) * 0.55;
      const ctrlX = -14;
      const ctrlY = u * 7 + (i % 2 === 0 ? w2 : -w1) * 0.35;

      if (isOcellus) {
        const tg = ctx.createLinearGradient(-5, 0.5, ex, ey);
        tg.addColorStop(0, "#1d4ed8");
        tg.addColorStop(0.5, "#0d9488");
        tg.addColorStop(1, "#eab308");
        ctx.strokeStyle = tg;
        ctx.lineWidth = 1.65;
        ctx.beginPath();
        ctx.moveTo(-5.5, 0.5);
        ctx.quadraticCurveTo(ctrlX, ctrlY, ex, ey);
        ctx.stroke();

        ctx.fillStyle = "#eab308";
        ctx.strokeStyle = "rgba(15, 23, 42, 0.55)";
        ctx.lineWidth = 0.48;
        ctx.beginPath();
        ctx.ellipse(ex, ey, 3.0, 2.1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#dc2626";
        ctx.beginPath();
        ctx.arc(ex + 0.15, ey, 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#0284c7";
        ctx.beginPath();
        ctx.arc(ex + 0.3, ey, 0.72, 0, Math.PI * 2);
        ctx.fill();
      } else {
        drawSculptedFeather(-5.5, 0.8 + u * 2.2, ex + 2.5, ey, 1.45, "#cbd5e1", "#334155", "#f8fafc", "#d97706", u * 0.16);
        ctx.fillStyle = "#38bdf8";
        ctx.strokeStyle = "rgba(15, 23, 42, 0.45)";
        ctx.lineWidth = 0.38;
        ctx.beginPath();
        ctx.arc(lerp(-5.5, ex + 2.5, 0.78), lerp(0.8, ey, 0.78), 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // 2. Fluid far wing
    drawDetailedBirdWing({
      pose: "attack",
      isFar: true,
      phase: sPhase,
      spread: 1.05 * (1 - clampFold * 0.55),
      spanScale: 1.18,
      pal: fusPal,
      t,
    });

    // 3. Curved gilded talons
    ctx.strokeStyle = "#b45309";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-1.2, 4.2);
    ctx.lineTo(1.2, 7.2);
    ctx.lineTo(3.4, 7.8);
    ctx.moveTo(1.2, 7.2);
    ctx.lineTo(2.0, 9.2);
    ctx.moveTo(1.8, 4.2);
    ctx.lineTo(4.0, 6.8);
    ctx.lineTo(6.0, 7.2);
    ctx.stroke();

    // 4. Lapis-ivory-vermilion tapestry torso
    const bodyG = ctx.createLinearGradient(-8, -5, 8, 5);
    bodyG.addColorStop(0, "#1d4ed8");
    bodyG.addColorStop(0.38, "#0d9488");
    bodyG.addColorStop(0.72, "#fffbeb");
    bodyG.addColorStop(1, "#b45309");
    ctx.fillStyle = bodyG;
    ctx.strokeStyle = "rgba(15, 23, 42, 0.65)";
    ctx.lineWidth = 0.72;
    ctx.beginPath();
    ctx.ellipse(0, 0.4, 9.0, 4.9, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Flowing chest filigree strokes
    ctx.strokeStyle = "rgba(234, 179, 8, 0.68)";
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(5.0, -1.2);
    ctx.quadraticCurveTo(3.8, 1.8, 0.4, 3.1);
    ctx.moveTo(2.6, -1.0);
    ctx.quadraticCurveTo(1.4, 1.6, -2.0, 2.8);
    ctx.stroke();

    // 5. Fluid near wing + soft curved silver-and-gold shoulder mantle feathers
    drawDetailedBirdWing({
      pose: "attack",
      isFar: false,
      phase: sPhase,
      spread: 1.08 * (1 - clampFold * 0.55),
      spanScale: 1.22,
      pal: fusPal,
      t,
    });

    const shWave = Math.sin(sPhase) * (1 - clampFold * 0.65);
    for (let p = 0; p < 3; p++) {
      const sx = 0.6 - p * 2.2;
      const sy = -0.8 - shWave * (1.2 + p * 0.85) - p * 0.55;
      drawSculptedFeather(
        sx,
        sy,
        sx - 5.2,
        sy - 1.2 - shWave * (1.4 + p * 0.5),
        1.45,
        p % 2 === 0 ? "#e2e8f0" : "#eab308",
        "#334155",
        "#fffbeb",
        "#d97706",
        -0.14
      );
    }

    // 6. Subtle rotating brass Astrolabe rings around chest
    ctx.save();
    ctx.globalAlpha = 0.72;
    drawAstrolabeRings(4.6, -2.8, 7.4, t, 0.38, -0.48);
    ctx.restore();

    // 7. S-curved Imperial Simurgh neck with silky layered ruff
    ctx.strokeStyle = "rgba(15, 23, 42, 0.7)";
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(4.6, -0.6);
    ctx.bezierCurveTo(7.8, -3.5, 5.8, -6.6, 7.8, -8.8);
    ctx.stroke();

    ctx.strokeStyle = "#fffbeb";
    ctx.lineWidth = 2.9;
    ctx.beginPath();
    ctx.moveTo(4.6, -0.6);
    ctx.bezierCurveTo(7.8, -3.5, 5.8, -6.6, 7.8, -8.8);
    ctx.stroke();

    [
      [4.2, -2.0, 1.2, -3.4, "#0d9488"],
      [5.2, -3.8, 2.0, -5.2, "#eab308"],
      [5.8, -5.6, 2.8, -7.0, "#0284c7"],
    ].forEach(([x0, y0, x1, y1, col]) => {
      drawSculptedFeather(x0, y0, x1, y1, 0.9, col, "#1e293b", "#fde68a", null, -0.14);
    });

    // 8. Simurgh tri-plume crown, ivory head & hooked raptor beak
    [
      [3.6, -13.6, -0.16],
      [6.8, -15.0, -0.05],
      [10.2, -13.2, 0.14],
    ].forEach(([cx, cy, curv], idx) => {
      drawSculptedFeather(7.2, -10.6, cx, cy, 0.85, idx === 1 ? "#eab308" : "#cbd5e1", "#334155", "#fffbeb", null, curv);
      ctx.fillStyle = idx === 1 ? "#dc2626" : "#38bdf8";
      ctx.beginPath();
      ctx.arc(cx, cy, 0.95, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = "#fffbeb";
    ctx.strokeStyle = "rgba(51, 65, 85, 0.72)";
    ctx.lineWidth = 0.72;
    ctx.beginPath();
    ctx.arc(7.8, -9.0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = "#b45309";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(6.6, -10.8);
    ctx.quadraticCurveTo(8.6, -10.7, 10.4, -10.0);
    ctx.stroke();

    ctx.fillStyle = "#d97706";
    ctx.strokeStyle = "#451a03";
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(10.7, -9.8);
    ctx.quadraticCurveTo(15.4, -9.4, 14.7, -6.1);
    ctx.lineTo(10.8, -7.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#0284c7";
    ctx.beginPath();
    ctx.arc(8.8, -9.2, 1.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.arc(9.0, -9.4, 0.55, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawSovereignSerpentTrail(trail, frontSide) {
    if (!Array.isArray(trail) || trail.length < 2) return;
    const elemPalettes = {
      silver: ["#e2e8f0", "#cbd5e1", "#d97706"],
      gold: ["#fffbeb", "#fde68a", "#b45309"],
      diamond: ["#2dd4bf", "#0284c7", "#eab308"],
      mythic: ["#dc2626", "#f97316", "#fde047"],
    };
    const defaultCols = ["#cbd5e1", "#eab308", "#0284c7", "#dc2626", "#10b981"];

    ctx.save();
    ctx.lineCap = "round";
    for (let i = 1; i < trail.length; i++) {
      const p0 = trail[i - 1];
      const p1 = trail[i];
      const isFront = (p1.z ?? 0) >= 0;
      if (isFront !== frontSide) continue;
      const ratio = i / trail.length;
      const pal = p1.elem && elemPalettes[p1.elem] ? elemPalettes[p1.elem] : defaultCols;
      ctx.strokeStyle = pal[i % pal.length];
      ctx.globalAlpha = ratio * (frontSide ? 0.68 : 0.35);
      ctx.lineWidth = (1.8 + ratio * 5.2) * getMobileBirdScale();
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Living Stained-Glass Feather Cocoon drawn around the Witch during Clamp finisher
  // Living Stained-Glass Feather Cocoon drawn around the Witch during Clamp finisher
  function drawStainedGlassWingClamp(wx, wy, fold, crackleT) {
    if (fold <= 0.05) return;
    const panes = ["#cbd5e1", "#eab308", "#0d9488", "#dc2626", "#2563eb", "#f59e0b"];

    const ms = getMobileBirdScale();
    ctx.save();
    ctx.translate(wx, wy);
    ctx.scale(ms, ms);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    [-1, 1].forEach((side) => {
      const closeX = lerp(38, 1.5, fold);
      const wingW = lerp(34, 24, fold);
      const wingH = 30;

      ctx.save();
      ctx.scale(side, 1);

      // 6 softly arched, overlapping stained-glass feather plumes cupping inward
      for (let i = 0; i < 6; i++) {
        const frac = i / 5;
        const yMid = lerp(-wingH * 0.68, wingH * 0.68, frac);
        const arcOut = closeX + wingW * (0.7 + Math.sin(frac * Math.PI) * 0.34);
        const col = panes[(i + (side > 0 ? 2 : 0)) % panes.length];

        const pg = ctx.createLinearGradient(closeX, yMid - 4, arcOut, yMid + 4);
        pg.addColorStop(0, "#f8fafc");
        pg.addColorStop(0.32, col);
        pg.addColorStop(1, col);

        ctx.fillStyle = pg;
        ctx.strokeStyle = "rgba(15, 23, 42, 0.72)";
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(closeX, yMid - 4.2);
        ctx.bezierCurveTo(closeX + wingW * 0.45, yMid - 8.5, arcOut * 0.92, yMid - 4.8, arcOut, yMid + 0.5);
        ctx.bezierCurveTo(arcOut * 0.9, yMid + 5.8, closeX + wingW * 0.45, yMid + 7.5, closeX, yMid + 4.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Delicate curved golden rachis rib
        ctx.strokeStyle = "rgba(253, 230, 138, 0.75)";
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(closeX + 2, yMid);
        ctx.quadraticCurveTo((closeX + arcOut) * 0.52, yMid - 1.5, arcOut - 2.5, yMid + 0.4);
        ctx.stroke();
      }
      ctx.restore();
    });

    // Brief purple witch lightning crackling between the sealed feather seams
    if (fold > 0.85 && crackleT > 0) {
      const fade = clamp(1 - crackleT / 4.6, 0.15, 1);
      ctx.strokeStyle = "#a855f7";
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = fade * (0.55 + 0.45 * Math.sin(crackleT * 28));
      for (let b = 0; b < 3; b++) {
        const startY = -14 + b * 12;
        const dirX = b % 2 === 0 ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(0, startY);
        ctx.lineTo(dirX * 8, startY - 4 + Math.sin(crackleT * 40 + b) * 3);
        ctx.lineTo(dirX * 15, startY + 2);
        ctx.lineTo(dirX * 22, startY - 3);
        ctx.stroke();
      }
    }

    ctx.restore();
  }
  function drawFusionAftermath(av) {
    if (!Array.isArray(av.fusionAftermath) || !av.fusionAftermath.length) return;
    av.fusionAftermath.forEach((af) => {
      const p = clamp(af.t / af.dur, 0, 1);
      const fade = p > 0.72 ? (1 - p) / 0.28 : 1;

      ctx.save();
      ctx.globalAlpha = fade;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      if (af.kind === "hat") {
        // Empty pointed Witch hat fluttering down onto the prairie
        const swayRot = af.y < af.groundY ? Math.sin(af.t * 3.4 + af.seed) * 0.35 : 0.08;
        ctx.translate(af.x, af.y);
        ctx.rotate(swayRot);

        ctx.fillStyle = "#1e1b4b";
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 1.1;
        // Hat brim
        ctx.beginPath();
        ctx.ellipse(0, 2, 12.5, 3.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Pointed bent cone
        ctx.beginPath();
        ctx.moveTo(-6.5, 1.5);
        ctx.quadraticCurveTo(-2, -9, 3.2, -13);
        ctx.quadraticCurveTo(5.8, -5, 6.5, 1.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Violet ribbon band & brass buckle
        ctx.strokeStyle = "#7e22ce";
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(-6.0, 0.2);
        ctx.lineTo(6.0, 0.2);
        ctx.stroke();
        ctx.strokeStyle = "#eab308";
        ctx.lineWidth = 1.0;
        ctx.strokeRect(-1.8, -1.3, 3.6, 2.8);
      } else if (af.kind === "curtain") {
        // Dark purple sky veil parting outward like theatre curtains
        const openX = Math.pow(p, 0.7) * (layout.width * 0.62);
        const sh = layout.surfaceHeight;
        ctx.globalAlpha = (1 - p) * 0.72;
        ctx.fillStyle = "#1e1b4b";
        ctx.fillRect(0, 0, Math.max(0, af.x - openX), sh);
        ctx.fillRect(Math.min(layout.width, af.x + openX), 0, Math.max(0, layout.width - (af.x + openX)), sh);

        // Crisp golden-crimson parting seams
        ctx.strokeStyle = "#eab308";
        ctx.lineWidth = 2.2 * (1 - p);
        ctx.beginPath();
        ctx.moveTo(af.x - openX, 0);
        ctx.lineTo(af.x - openX, sh);
        ctx.moveTo(af.x + openX, 0);
        ctx.lineTo(af.x + openX, sh);
        ctx.stroke();
      } else if (af.kind === "broomHalf") {
        ctx.translate(af.x, af.y);
        ctx.rotate(af.rot);
        ctx.strokeStyle = "#78350f";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-9, 0);
        ctx.lineTo(7, 0);
        ctx.stroke();
        if (af.isBrush) {
          ctx.fillStyle = "#b45309";
          ctx.strokeStyle = "#451a03";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(6, -1.5);
          ctx.lineTo(15, -4.5);
          ctx.lineTo(14, 4.5);
          ctx.lineTo(6, 1.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      } else if (af.kind === "cloakRibbon") {
        ctx.strokeStyle = "#3b0764";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(af.x - 6, af.y);
        ctx.quadraticCurveTo(af.x, af.y + Math.sin(af.t * 8 + af.phase) * 4, af.x + 7, af.y + 3);
        ctx.stroke();
      } else if (af.kind === "wandShard") {
        ctx.translate(af.x, af.y);
        ctx.rotate(af.rot);
        ctx.strokeStyle = "#4c1d95";
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(-6, 0);
        ctx.lineTo(6, 0);
        ctx.stroke();
      } else if (af.kind === "settlingQuill") {
        const rot = Math.sin(af.t * 3.2 + af.seed) * 0.45;
        ctx.translate(af.x, af.y);
        ctx.rotate(rot);
        drawSculptedFeather(-6, 0, 6, 0, 2.0, af.col, "#0f172a", "#fde68a");
      }

      ctx.restore();
    });
  }

  function drawFusionOverlay(av) {
    const fus = av.fusion;
    const wc = state && state.witchCycle;
    if (!fus || !fus.active || !wc || !wc.witch) return;

    const wx = wc.witch.x;
    const wy = wc.witch.y;
    const t = av.clock;

    if (fus.phase === "approach") {
      av.birds.forEach((b) => {
        drawBirdTrailRibbon(b, 0.9);
        drawSingleMythicalBird(b, t, 1.15);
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
        drawSingleMythicalBird(b, t, birdScale);
      });

      // Rotating brass astrolabe seal converging the 4 birds (non-glare)
      ctx.save();
      drawAstrolabeRings(cx, cy, 12 + p * 22, t * 2.2, p * 2, -p * 2.4);
      if (p > 0.62) {
        const emerge = (p - 0.62) / 0.38;
        ctx.globalAlpha = emerge;
        drawColossalFusionBird(fus.sovereign, t, 0.55 + emerge * 0.45);
      }
      ctx.restore();
      return;
    }

    // ---- FINISHER VISUALS ----
    const sov = fus.sovereign;
    const prog = clamp(fus.timer / fus.wrapDur, 0, 1);

    drawSovereignSerpentTrail(sov.trail, false);

    if (fus.mode === "loom") {
      const loom = fus.loom;
      const cinch = fus.timer > 5.6 ? clamp((fus.timer - 5.6) / 2.2, 0, 1) : 0;
      const rx = lerp(56, 26, cinch);
      const ry = lerp(30, 18, cinch);
      const corners = [
        { x: wx - rx, y: wy - ry },
        { x: wx + rx, y: wy + ry },
        { x: wx + rx, y: wy - ry },
        { x: wx - rx, y: wy + ry },
      ];

      ctx.save();
      ctx.lineCap = "round";
      // 4 taut woven elemental cords forming the geometric cage
      loom.cords.forEach((c, idx) => {
        const a = corners[c.from];
        const b = corners[c.to];
        const ex = lerp(a.x, b.x, c.prog);
        const ey = lerp(a.y, b.y, c.prog);
        const hum = cinch > 0 ? Math.sin(t * 30 + idx) * 1.4 : 0;

        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo((a.x + ex) * 0.5, (a.y + ey) * 0.5 + hum, ex, ey);
        ctx.stroke();

        ctx.strokeStyle = c.col;
        ctx.lineWidth = 1.85;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo((a.x + ex) * 0.5, (a.y + ey) * 0.5 + hum, ex, ey);
        ctx.stroke();

        // Corner brass knot pins
        ctx.fillStyle = c.accent;
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(a.x, a.y, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      // Outer diamond frame lacing once 4 cords are drawn
      if (loom.cords.length >= 4 && loom.cords[3].prog > 0.8) {
        const dScale = 1 - cinch * 0.42;
        ctx.strokeStyle = "#eab308";
        ctx.lineWidth = 1.3;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(wx, wy - 40 * dScale);
        ctx.lineTo(wx + 52 * dScale, wy);
        ctx.lineTo(wx, wy + 34 * dScale);
        ctx.lineTo(wx - 52 * dScale, wy);
        ctx.closePath();
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    } else if (fus.mode === "blitz") {
      const bl = fus.blitz;
      ctx.save();
      // Caladrius engraved lunar freeze ring holding the Witch
      if (bl.freezeAlpha > 0) {
        ctx.strokeStyle = "#eab308";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(wx, wy, 24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "#fef3c7";
        ctx.lineWidth = 1.0;
        ctx.setLineDash([4, 4]);
        ctx.lineDashOffset = -t * 16;
        ctx.beginPath();
        ctx.arc(wx, wy, 29, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Knocked tumbling broomstick
      if (bl.broomKnocked) {
        ctx.save();
        ctx.translate(bl.broomKnocked.x, bl.broomKnocked.y);
        ctx.rotate(bl.broomKnocked.rot);
        ctx.strokeStyle = "#78350f";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-14, 0);
        ctx.lineTo(10, 0);
        ctx.stroke();
        ctx.fillStyle = "#b45309";
        ctx.beginPath();
        ctx.moveTo(9, -2);
        ctx.lineTo(18, -5);
        ctx.lineTo(17, 5);
        ctx.lineTo(9, 2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Per-pass elemental impact signatures
      bl.slashFx.forEach((s) => {
        const sp = clamp(s.t / s.dur, 0, 1);
        const fade = 1 - sp;
        ctx.save();
        ctx.globalAlpha = fade;
        if (s.kind === "silver") {
          ctx.strokeStyle = "#e2e8f0";
          ctx.lineWidth = 3.2 * fade;
          ctx.beginPath();
          ctx.moveTo(s.x - 36, s.y - 16);
          ctx.lineTo(s.x + 36, s.y + 14);
          ctx.stroke();
          ctx.strokeStyle = "#d97706";
          ctx.lineWidth = 1.4 * fade;
          ctx.beginPath();
          ctx.moveTo(s.x - 30, s.y - 11);
          ctx.lineTo(s.x + 30, s.y + 18);
          ctx.stroke();
        } else if (s.kind === "diamond") {
          for (let r = 0; r < 3; r++) {
            ctx.strokeStyle = r === 1 ? "#eab308" : "#2dd4bf";
            ctx.lineWidth = 1.8 * fade;
            ctx.beginPath();
            ctx.ellipse(s.x, s.y, 16 + sp * 28 + r * 5, 9 + sp * 14, r * 0.6 + sp * 2, 0, Math.PI * 1.5);
            ctx.stroke();
          }
        }
        ctx.restore();
      });
      ctx.restore();
    } else if (fus.mode === "quill") {
      const ql = fus.quill;
      ctx.save();
      // Subtle etched judgement circle linking locked quills
      if (ql.quills.length >= 6) {
        const convergeU = fus.timer > 8.0 ? clamp((fus.timer - 8.0) / (fus.wrapDur - 8.0), 0, 1) : 0;
        const r = lerp(38, 3, convergeU * convergeU);
        ctx.strokeStyle = "rgba(234, 179, 8, 0.62)";
        ctx.lineWidth = 1.25;
        ctx.setLineDash([5, 4]);
        ctx.lineDashOffset = -t * 22;
        ctx.beginPath();
        ctx.ellipse(wx, wy, r, r * 0.72, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Draw all 16 sculpted elemental judgement quills
      const qScale = getMobileBirdScale();
      ql.quills.forEach((q) => {
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.rotate(q.rot);
        ctx.scale(qScale, qScale);
        drawSculptedFeather(-7.5, 0, 7.5, 0, 2.0, q.palette.fill, q.palette.stroke, q.palette.shaft, q.palette.tip);
        ctx.restore();
      });
      ctx.restore();
    }

    // Draw Sovereign Bird (or Stained-Glass Wing Clamp cocoon when clamped around Witch)
    drawSovereignSerpentTrail(sov.trail, true);
    if (fus.mode === "clamp" && sov.clampFold > 0.15) {
      drawColossalFusionBird(sov, t, 1.0 - sov.clampFold * 0.25);
      drawStainedGlassWingClamp(wx, wy, sov.clampFold, fus.clamp.cracklePhase);
    } else {
      drawColossalFusionBird(sov, t, 1.0);
    }

    // Crisp minimal progress arc around Witch
    const arcScale = getMobileBirdScale();
    ctx.save();
    ctx.strokeStyle = "rgba(15, 23, 42, 0.55)";
    ctx.lineWidth = 2.4 * arcScale;
    ctx.beginPath();
    ctx.arc(wx, wy, 30 * arcScale, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "#eab308";
    ctx.lineWidth = 2.0 * arcScale;
    ctx.beginPath();
    ctx.arc(wx, wy, 30 * arcScale, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
    ctx.stroke();
    ctx.restore();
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
          const wrapScale = getMobileBirdScale();
          ctx.save();
          ctx.translate(bird.x, bird.y);
          ctx.scale(wrapScale, wrapScale);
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
    drawFusionAftermath(av);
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
    const s = rb.scale || 1;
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
      ctx.arc(a.x, a.y, 11 * s, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Focused branch highlight & pulsing target ring
    const focusAnchor = getFloorAnchor(hoverFloor);
    const bird = birdOnFloor(hoverFloor);
    const spec = bird ? EGG_SPECS[bird.type] : null;
    const focusCol = spec ? spec.glow : branchColors[hoverFloor] || "#fde047";

    // Subtle crossbar highlight line from central rod to focused perch
    ctx.strokeStyle = focusCol;
    ctx.globalAlpha = 0.45 * pulse;
    ctx.lineWidth = 4.2 * s;
    ctx.beginPath();
    ctx.moveTo(rb.x, focusAnchor.y + 6 * s);
    ctx.lineTo(focusAnchor.x, focusAnchor.y + 6 * s);
    ctx.stroke();

    // Soft radial focus halo
    ctx.globalAlpha = 1;
    const haloR = 19 * s;
    const halo = ctx.createRadialGradient(focusAnchor.x, focusAnchor.y, 2 * s, focusAnchor.x, focusAnchor.y, haloR);
    halo.addColorStop(0, focusCol + "55");
    halo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(focusAnchor.x, focusAnchor.y, haloR, 0, Math.PI * 2);
    ctx.fill();

    // Crisp outer focus ring + rotating dashed inner ring
    ctx.strokeStyle = focusCol;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(focusAnchor.x, focusAnchor.y, (13.5 + pulse * 1.4) * s, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.0;
    ctx.setLineDash([4, 4]);
    ctx.lineDashOffset = -t * 18;
    ctx.beginPath();
    ctx.arc(focusAnchor.x, focusAnchor.y, 10.5 * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Small numbered branch badge
    const badgeX = focusAnchor.x + (hoverFloor % 2 === 0 ? -13 : 13) * s;
    const badgeY = focusAnchor.y - 11 * s;
    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx.strokeStyle = focusCol;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(badgeX, badgeY, Math.max(4.8, 6.2 * s), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 ${Math.max(7, Math.round(8 * s))}px Nunito, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(hoverFloor + 1), badgeX, badgeY + 0.5);

    // Floating focus pill above the Roost Tree canopy
    const label = bird
      ? `Branch ${hoverFloor + 1} · ${spec ? spec.badge + " " : ""}${bird.name} · Right-click`
      : `Branch ${hoverFloor + 1} · Empty · Right-click`;
    ctx.font = "800 9.5px Nunito, sans-serif";
    const pillW = Math.max(96, ctx.measureText(label).width + 16);
    const pillH = 18;
    const pillX = clamp(rb.x, pillW * 0.5 + 8, layout.width - pillW * 0.5 - 8);
    const pillY = rb.baseY + 14;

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
    const top = Math.max(0, baseY - totalH);

    if (mx < left || mx > right || my < top || my > baseY + 10) return null;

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
    let protectedHtml = "";
    if (bird && typeof getProtectedStructuresForBird === "function") {
      if (bird.type === "diamond") {
        const list = getProtectedStructuresForBird("diamond");
        const names = list.length
          ? list.map((p) => `${p.label} (Col ${p.col})`).join(", ")
          : "None yet (waiting for an unlocked surface building)";
        protectedHtml = `<br><br><b>🛡️ Witch-Lock Protected (${list.length}/2):</b> ${names}`;
      } else if (bird.type === "mythic") {
        const list = getProtectedStructuresForBird("mythic");
        const names = list.length
          ? list.map((p) => `${p.label} (Col ${p.col})`).join(", ")
          : "None yet (waiting for an unlocked Tree or Spire)";
        protectedHtml = `<br><br><b>🦉 Owl-Lock Protected (${list.length}/2):</b> ${names}`;
      }
    }

    const crownHtml = crownOn
      ? `<br><br><b>👑 Crown of the Roost (ACTIVE · ${crownPct}%):</b> Distills +1💎 every 60s from the trunk rune.`
      : "";
    const auraHtml = aura
      ? `<br><br><b>✨ Passive Aura — ${aura.name} (${auraOn ? "ACTIVE" : "PAUSED IN FLIGHT"}):</b> ${aura.desc}${protectedHtml}${crownHtml}`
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
  window.testFusionFinisher = (mode = null) => {
    const av = ensureAvianState();
    if (!av || !state) return null;
    if (!isRoostTreePlanted(av)) av.roostCol = COLS - 1;
    const specs = [
      { type: "silver", name: "Alicanto", targetSpecies: "coyote", floor: 0 },
      { type: "gold", name: "Caladrius", targetSpecies: "hawk", floor: 1 },
      { type: "diamond", name: "Huma", targetSpecies: "human", floor: 2 },
      { type: "mythic", name: "Zhar-ptitsa", targetSpecies: "owl", floor: 3 },
    ];
    specs.forEach((s) => {
      if (!av.birds.some((b) => b.type === s.type)) {
        const a = getFloorAnchor(s.floor);
        av.birds.push({
          ...s,
          x: a.x,
          y: a.y,
          vx: 0,
          vy: 0,
          dir: -1,
          tilt: 0,
          wingSpread: 0.1,
          attackCd: 0,
          phoenixCd: 0,
          status: "roosting",
          ascendTimer: 0,
          wingPhase: 0,
          glidePhase: 0,
          trail: [],
        });
      }
    });
    if (!state.witchCycle) state.witchCycle = {};
    state.witchCycle.active = true;
    state.witchCycle.timeLeft = 40;
    if (!state.witchCycle.witch) {
      state.witchCycle.witch = {
        x: layout.width * 0.48,
        y: Math.max(52, layout.surfaceHeight * 0.45),
        hp: 10,
        maxHp: 10,
        dir: 1,
        phase: 0,
      };
    } else {
      state.witchCycle.witch.hp = Math.max(10, state.witchCycle.witch.hp || 10);
      state.witchCycle.witch.maxHp = Math.max(10, state.witchCycle.witch.maxHp || 10);
    }
    if (!Array.isArray(state.witchCycle.ghosts) || !state.witchCycle.ghosts.length) {
      state.witchCycle.ghosts = [{ x: layout.width * 0.5, y: layout.gridTop + 40, path: [], idx: 0 }];
    }

    // Resolve explicit mode ("loom" | "blitz" | "clamp" | "quill" or 0-3) or cycle in exact order when omitted
    let chosen = normalizeFusionMode(mode);
    if (!chosen) {
      const idx = av.lastFusionMode ? (FUSION_FINISHER_MODES.indexOf(av.lastFusionMode) + 1) % FUSION_FINISHER_MODES.length : 0;
      chosen = FUSION_FINISHER_MODES[idx];
    }

    av.fusion = null;
    av.forcedFusionMode = chosen;
    state.paused = false;
    state.view = "burrow";
    // Start fusion immediately so the game's witch loop cannot clear the ghost before updateFusion runs
    updateFusion(0.016, av);
    if (typeof updateHUD === "function") updateHUD();
    console.info("[MythicAvians] Triggered fusion finisher:", av.fusion ? av.fusion.mode : chosen);
    return av.fusion ? av.fusion.mode : chosen;
  };
  window.setSelectedMagicalEgg = (eggType) => {
    const av = ensureAvianState();
    if (av && EGG_SPECS[eggType] && !isEggTypeUsed(eggType)) {
      av.selectedEggType = eggType;
      syncEggButtonsUI();
      saveAvianState();
    }
  };
})();