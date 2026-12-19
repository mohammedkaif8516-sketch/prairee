// ============================================================================
// 2. GAME STATE & CONFIGURATION
// ============================================================================
let canvas = null;
let ctx = null;

const COLS = 20;
const ROWS = 8; // 0 = 0m surface crust, 7 = 3m deep earth
const TILE_PUP_CAP = 10; // max sheltering pups per empty dry tunnel tile
const TOILET_PUP_CAP = 18; // max pups serviced cleanly per Toilet room
const HOSPITAL_BED_CAP = 4; // max sick pups treated concurrently per Hospital
const WITCH_TRIGGER_DEATHS = 10;
const WITCH_SUMMON_DELAY = 25;
const WITCH_WARN_BEFORE = 10;
const WITCH_SKY_DURATION = 50;
const WITCH_POST_BUFFER = 5;
const ERA_NAMES = [
  "",
  "Prairie Roots",
  "Shadows Below",
  "Arcane Skies",
  "The Dark Eclipse",
  "Mythic Ascension",
  "Endless Legend",
];
function eraForLevel(lv) {
  if (lv <= 4) return 1;
  if (lv <= 8) return 2;
  if (lv <= 12) return 3;
  if (lv <= 16) return 4;
  if (lv <= 20) return 5;
  return 6;
}
const COST_MULT = "15%"; // price increase: "15%", 15, or 0.15 all mean +15%
function cc(n) { const m = parseFloat(COST_MULT); const inc = String(COST_MULT).includes("%") || m >= 1 ? m / 100 : m; return Math.round(n * (1 + inc)); }
const SANCT_WITCH_DELAY = 45; // dome returns this many seconds after the witch era ends 
// ---- Witch Sky pacing & FX tuning ----
const WITCH_ENTRY_DUR = 5.0; // seconds she takes to glide in
const WITCH_SWEEP_SPEED = 0.16; // was 0.45 (lower = slower patrol)
const WITCH_CAST_WAIT = 1.5; // pause after arriving, before casting
const GHOST_SPAWN_GAP = 1.15; // seconds between each ghost summon
const GHOST_RUNE_WARMUP = 0.9; // rune opens this long before the ghost appears
const GHOST_FADE_IN = 1.8; // seconds for a ghost to materialize
const GHOST_SPEED_MIN = 1.0,
  GHOST_SPEED_VAR = 0.4; // was 2.3 + 0.7
// Recommended: raise WITCH_SKY_DURATION from 30 to 45 (and update the "30s" in the toasts).

function easeInOut(t) {
  t = Math.max(0, Math.min(1, t));
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}
function easeOutCubic(t) {
  t = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - t, 3);
}

function witchHandPositions(w) {
  const d = w.dir || 1;
  const raise = w.castGlow || 0;
  const bob = Math.sin((w.phase || 0) * 1.3) * 1.2;
  return [
    { x: w.x + d * -7, y: w.y - 7 - 12 * raise + bob },
    { x: w.x + d * 10, y: w.y - 8 - 11 * raise + bob },
  ];
}
const WITCH_MAX_HP = 35;
const WITCH_RANGE_COLS = 3; // 3 cols left & 3 cols right
const MAX_GHOST_PUPS = 4;
const TALISMAN_COST = { food: cc(20), dirt: cc(6) };
let TOWN_GOAL = 10000;
let bestDay = 1;
let toastTimer = null;
function toast(msg, ms = 2500) {
  const el = document.getElementById("toast");
  if (!el) return;
  const duration = Math.min(2500, Math.max(200, Number(ms) || 2500));
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), duration);
}

let state = null;
let goalsCollapsed = window.innerWidth < 640;

const layout = {
  width: 800,
  height: 500,
  surfaceHeight: 170,
  gridTop: 170,
  gridHeight: 330,
  gridLeft: 36,
  gridWidth: 748,
  tileW: 37.4,
  tileH: 41.25,
};

function resizeCanvas() {
  if (!canvas || !ctx) return;
  const rect = canvas.getBoundingClientRect();
  if (!rect || rect.width < 10 || rect.height < 10) return;

  const MAX_LOGICAL = 4096;
  const MAX_BACKING = 8192;
  const logicalW = Math.min(rect.width, MAX_LOGICAL);
  const logicalH = Math.min(rect.height, MAX_LOGICAL);

  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (logicalW * dpr > MAX_BACKING || logicalH * dpr > MAX_BACKING) {
    dpr = Math.min(MAX_BACKING / logicalW, MAX_BACKING / logicalH);
  }

  const targetW = Math.max(1, Math.floor(logicalW * dpr));
  const targetH = Math.max(1, Math.floor(logicalH * dpr));

  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  try {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  } catch (e) {
    canvas.width = Math.min(targetW, 2048);
    canvas.height = Math.min(targetH, 2048);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  layout.width = logicalW;
  layout.height = logicalH;
  const isPortraitMobile = logicalW < 600 && logicalH > logicalW;
  const surfRatio = isPortraitMobile ? 0.31 : 0.36;
  layout.surfaceHeight = Math.max(78, Math.floor(layout.height * surfRatio));
  layout.gridTop = layout.surfaceHeight;
  layout.gridHeight = Math.max(80, layout.height - layout.surfaceHeight);
  layout.gridLeft = layout.width < 520 ? 22 : 36;
  layout.gridWidth = Math.max(40, layout.width - layout.gridLeft - 10);
  layout.tileW = Math.max(2, layout.gridWidth / COLS);
  layout.tileH = Math.max(2, layout.gridHeight / ROWS);
}
function isTouchDevice() {
  return (
    typeof window !== "undefined" &&
    ("ontouchstart" in window ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia("(pointer: coarse)").matches)
  );
}

function initGame(skipTutorial = false) {
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
  const rooms = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  const talismans = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
  const grass = Array.from({ length: COLS }, (_, c) => ({
    height: c >= 4 && c <= 9 ? 0.35 : 0.72 + Math.random() * 0.25,
  }));

  // Starter burrow shaft at column 6 down to depth 2
  const startCol = 6;
  grid[0][startCol] = 1;
  grid[1][startCol] = 1;
  grid[2][startCol] = 1;
  grid[2][startCol + 1] = 1;

  const townCols = 12;
  const townRows = 7;
  const townGrid = Array.from({ length: townRows }, (_, r) =>
    Array.from({ length: townCols }, (_, c) => {
      const isHome = c === 5 && r === 3;
      const hasMound = isHome || Math.random() < 0.36;
      return {
        hasMound,
        verified: isHome,
        pop: isHome ? 3 : hasMound ? 18 + Math.floor(Math.random() * 24) : 0,
        teethAnim: 0,
      };
    }),
  );

  townGrid[3][6].hasMound = true;
  townGrid[3][6].verified = false;
  townGrid[3][6].pop = 24;
  townGrid[2][5].hasMound = true;
  townGrid[2][5].verified = false;
  townGrid[2][5].pop = 22;

  state = {
    running: true,
    paused: false,
    view: "burrow",
    tool: "dig",
    time: 0,

    food: 80,
    dirt: 100,
    diamonds: 50,
    streak: 0,
    oxygen: 88,
    hygiene: 100,
    floodLevel: 0,
    bernoulliActive: false,
    healOrder: false,
    autoHeal: true,
    arrows: [],
    shoo: null,
    trees: [],
    treeUnlocked: false,
    treeDrag: null,
    spires: [],
    spireUnlocked: false,
    spireDrag: null,
    condensers: [],
    condenserDrag: null,
    sundials: [],
    sundialDrag: null,
    phoenix: null,
    phoenixTimer: 50,
    goldBoxes: [],
    fairy: null,
    fairyStatue: null,
    fairyStatueDrag: null,
    fairySpawnedThisDome: false,
    moonChargedNight: -1,
    larders: [],
    sanctuary: { nextAt: SANCT_PERIOD, left: 0 },
      witchCycle: {
      cycleDeaths: 0,
      pendingTimer: 0,
      warned10s: false,
      active: false,
      timeLeft: 0,
      witch: null,
      ghosts: [],
      ghostSummoned: false,
      skyFade: 0,
      witchEndAt: 0,
    },
    o2WarnCd: 0,
    compostTimer: 0,
    overflowWarnCd: 0,
    tileLoad: Array.from({ length: ROWS }, () => Array(COLS).fill(0)),

    weatherTimer: 40,
    isStorm: false,

    grid,
    rooms,
    talismans,
    grass,
    entrances: [{ col: startCol, level: 1, plugged: false }],
    dogs: [],
    predators: [],
    predatorSpawnTimer: 5,
    lastAlarm: { type: null, time: 0 },

    sonarRings: [],
    airParticles: [],
    particles: [],
    ambientMotes: Array.from({ length: 18 }, (_, i) => ({
      x: Math.random(),
      y: 0.15 + Math.random() * 0.75,
      phase: Math.random() * Math.PI * 2,
      speed: 0.015 + Math.random() * 0.025,
      size: 1.5 + (i % 3) * 0.7,
      hue: i % 2 === 0 ? "#fde047" : "#fed7aa",
    })),
    hoverPos: null,
    rainDrops: Array.from({ length: 75 }, () => ({
      x: Math.random(),
      y: Math.random(),
      speed: 0.75 + Math.random() * 0.55,
    })),
    popups: [],

    townCols,
    townRows,
    townGrid,
    townPopulation: 3,
    townGoalReached: false,
    teethChecksDone: 0,
    townRipples: [],
    townCoyotes: [
      { x: 0.15, y: 0.25, vx: 0.04, vy: 0.02 },
      { x: 0.85, y: 0.75, vx: -0.035, vy: -0.025 },
    ],

    tutorial: {
      active: !skipTutorial,
      step: 0,
      chewedCount: 0,
      alarmedCount: 0,
      dugCount: 0,
      townChecked: false,
    },

    hungerTimer: 0,
    breedTimer: 0,
    townTickTimer: 0,
    skyLevels: {},
  };

  TOWN_GOAL = 10000;
  Object.assign(state, {
    era: 1,
    day: 1,
    dayTimer: 0,
    eventTimer: 50,
    level: 1,
    xp: 0,
    gold: 0,
    goalSticky: {},
    goalsHtml: "",
    decrees: {},
    stats: {
      storms: 0,
      shelters: 0,
      moves: 0,
      births: 0,
      deaths: 0,
      alarms: 0,
      burns: 0,
      witchKills: 0,
      phoenixKills: 0,
    },
    milestones: {
      everBuilt: {},
      everDid: {},
      peaks: {
        dogs: 3,
        townPop: 3,
        gold: 0,
        diamonds: 0,
        lv3Mounds: 0,
        linkedClans: 0,
        diggers: 0,
        trees: 0,
        talismans: 0,
        incubators: 0,
        distinctBirds: 0,
        trimmedGrass: 0,
      },
    },
  });
  spawnPrairieDog("sentinel");
  spawnPrairieDog("forager");
  spawnPrairieDog("forager");

  document.getElementById("gameover-overlay")?.classList.add("hidden");
  const toggleBtn = document.getElementById("btn-toggle-view");
  if (toggleBtn) toggleBtn.textContent = "🗺️ Town Map";
  document.getElementById("burrow-tools")?.classList.remove("hidden");
  document.getElementById("town-hint")?.classList.add("hidden");

  syncPauseUI();
  selectTool("dig");
  updateHUD();
  updateObjectivesUI();
  updateTutorialUI();
}

function spawnPrairieDog(role = "forager") {
  const ent = state.entrances[0] || { col: 6 };
  state.dogs.push({
    id: Math.random(),
    role,
    x: ent.col + 0.5,
    y: role === "sentinel" ? -0.2 : 1.5,
    targetX: ent.col + 0.5,
    state: "idle",
    life: 100,
    hideTimer: state.sealed && role === "forager" ? 9999 : 0,
    lock: state.sealed && role === "forager" ? "in" : null,
    lockedFor: 0,
    biteTimer: Math.random() * 1.5,
    assignedTile: null,
    ageSec: 0,
    stormsSurvived: 0,
    isVeteran: false,
    name: null,
    vetPromoFx: 0,
  });
}

const VETERAN_NAMES = ["Clover", "Bramble", "Flint", "Pip", "Willow", "Rusty", "Sage", "Dusty", "Acorn", "Hazel", "Biscuit", "Thistle"];
function promoteToVeteran(dog) {
  if (!dog || dog.isVeteran || dog.role === "sentinel") return;
  const used = new Set((state && state.dogs ? state.dogs : []).map((d) => d && d.name).filter(Boolean));
  const avail = VETERAN_NAMES.filter((n) => !used.has(n));
  const pool = avail.length ? avail : VETERAN_NAMES;
  dog.isVeteran = true;
  dog.name = pool[Math.floor(Math.random() * pool.length)];
  dog.vetPromoFx = 1.6;
  if (typeof layout !== "undefined" && layout) {
    const dx = layout.gridLeft + (dog.x || 0) * layout.tileW;
    const dy = dog.y < 0 ? layout.surfaceHeight + dog.y * 55 : layout.gridTop + (dog.y || 0) * layout.tileH;
    if (typeof spawnParticles === "function") spawnParticles(dx, dy - 8, ["#fde047", "#f59e0b", "#ef4444", "#ffffff"], 18, 0.9);
    if (typeof addPopup === "function") addPopup(`⭐ ${dog.name} became a Veteran!`, dx, dy - 22, "#fde047");
  }
  if (typeof sfx !== "undefined" && sfx.playMilestone) sfx.playMilestone();
  if (typeof toast === "function") toast(`⭐ ${dog.name} became a Veteran Pup! (+20% forage/dig, 2× weather resistance, +35% nearby dive speed)`, 4200);
}

function recordPupDeath() {
  if (!state) return;
  if (!state.witchCycle) {
    state.witchCycle = {
      cycleDeaths: 0,
      pendingTimer: 0,
      warned10s: false,
      active: false,
      timeLeft: 0,
      witch: null,
      ghosts: [],
      ghostSummoned: false,
    };
  }
  if (state.witchCycle.active || state.witchCycle.pendingTimer > 0) return;
  state.witchCycle.cycleDeaths = (state.witchCycle.cycleDeaths || 0) + 1;
  if (state.witchCycle.cycleDeaths >= WITCH_TRIGGER_DEATHS) {
    state.witchCycle.pendingTimer = WITCH_SUMMON_DELAY;
    state.witchCycle.warned10s = false;
    const sc = state.sanctuary;
    if (sc && sc.left > 0) {
      sc.left = 0;
      sc.warnedSec = null;
      sc.nextAt = state.time + SANCT_WITCH_DELAY;
      if (typeof sfx !== 'undefined' && sfx.playSanctuaryEnd) sfx.playSanctuaryEnd();
      addPopup('🌑 The Dark Witch Sky snuffs out the purple dome!', layout.width * 0.5, 60, '#c084fc');
    }
    toast(
      `🌑 ${state.witchCycle.cycleDeaths} pups lost! Dark Witch Sky will summon in ${WITCH_SUMMON_DELAY}s.`,
      6000,
    );
  }
}

function addPopup(text, x, y, color = "#fde68a", life = 2.0) {
  if (!state || !state.popups) return;
  const cappedLife = Math.min(2.5, Math.max(0.1, Number(life) || 2.0));
  state.popups.push({ text, x, y, color, life: cappedLife });
}

function spawnParticles(x, y, colors, count = 10, speedScale = 1) {
  if (!state || !state.particles) return;
  for (let i = 0; i < count; i++) {
    const angle = -Math.PI * Math.random();
    const speed = (28 + Math.random() * 68) * speedScale;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 32,
      vy: Math.sin(angle) * speed - 18,
      size: 2 + Math.random() * 2.6,
      color: colors[i % colors.length],
      life: 0.45 + Math.random() * 0.35,
      maxLife: 0.8,
    });
  }
}
