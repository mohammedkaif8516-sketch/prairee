// ============================================================================
// SPECIAL SKY LEVELS (Lv.1 -> Lv.2 -> Lv.3 | 3 Completed Cycles Per Level)
// ============================================================================
(function installSkyLevels() {
  const CYCLES_PER_LEVEL = 3;
  const MAX_SKY_LEVEL = 3;

  const SKY_META = {
    purple:    { icon: "🔮", name: "Purple Sanctuary", kind: "good" },
    grace:     { icon: "✨", name: "Grace Sky",        kind: "good" },
    witch:     { icon: "🧙‍♀️", name: "Dark Witch Sky",   kind: "deadly" },
    wrath:     { icon: "🐍", name: "Wrath Sky",        kind: "deadly" },
    starfall:  { icon: "☄️", name: "Starfall Sky",     kind: "mixed" },
    halloween: { icon: "🎃", name: "All Hallows' Sky", kind: "mixed" },
    winter:    { icon: "❄️", name: "Wintertide Sky",   kind: "mixed" },
  };

  // [Lv.1, Lv.2, Lv.3]
  const SKY_SCALING = {
    purple: {
      duration:         [50, 58, 65],
      forageMult:       [2.0, 2.5, 3.0],
      treeRechargeMult: [1.0, 1.3, 1.6],
      condenserSec:     [16.5, 14.0, 12.0],
    },
    grace: {
      giftMult: [1.0, 1.35, 1.75],
    },
    witch: {
      hp:        [35, 48, 62],
      maxGhosts: [4, 5, 6],
      lockSec:   [3.0, 2.4, 1.8],
      rewardDia: [25, 35, 50],
    },
    wrath: {
      maxKills: [3, 4, 5],
      speed:    [1.7, 2.1, 2.5],
    },
    starfall: {
      condenserMult: [1.5, 1.85, 2.2],
      purpleCharge:  [60, 80, 100],
      meteorSec:     [3.0, 2.5, 2.2],
    },
    halloween: {
      predSpeed: [1.28, 1.38, 1.50],
      foodMult:  [1.5, 1.8, 2.2],
      alarmMult: [2.0, 2.5, 3.0],
      o2Drain:   [1.35, 1.45, 1.60],
      hatchMult: [2.0, 2.5, 3.0],
    },
    winter: {
      birthMult:     [1.3, 1.45, 1.6],
      condenserMult: [0.5, 0.75, 1.0],
      chillMult:     [1.0, 0.8, 0.62],
    },
  };

  function ensureSkyLevels() {
    if (!state) return {};
    if (!state.skyLevels || typeof state.skyLevels !== "object") {
      state.skyLevels = {};
    }
    return state.skyLevels;
  }

  function getSkyEntry(key) {
    const map = ensureSkyLevels();
    if (!map[key]) map[key] = { cycles: 0, level: 1 };
    return map[key];
  }

  function getSkyLevel(key) {
    if (!state) return 1;
    const e = getSkyEntry(key);
    return Math.max(1, Math.min(MAX_SKY_LEVEL, e.level || 1));
  }

  function getSkyCycles(key) {
    if (!state) return 0;
    return getSkyEntry(key).cycles || 0;
  }

  function getSkyCycleProgress(key) {
    const lv = getSkyLevel(key);
    if (lv >= MAX_SKY_LEVEL) return "MAX";
    const c = getSkyCycles(key);
    return `${c % CYCLES_PER_LEVEL}/${CYCLES_PER_LEVEL}`;
  }

  function getSkyScaled(key, stat, fallback) {
    const table = SKY_SCALING[key] && SKY_SCALING[key][stat];
    if (!Array.isArray(table)) return fallback;
    const idx = Math.max(0, Math.min(table.length - 1, getSkyLevel(key) - 1));
    return table[idx];
  }

  function recordSkyCycleComplete(key) {
    if (!state || !SKY_META[key]) return 1;
    const e = getSkyEntry(key);
    e.cycles = (e.cycles || 0) + 1;
    const newLevel = Math.min(MAX_SKY_LEVEL, 1 + Math.floor(e.cycles / CYCLES_PER_LEVEL));

    if (newLevel > e.level) {
      e.level = newLevel;
      const meta = SKY_META[key];
      const tone =
        meta.kind === "good"
          ? "blessed & stronger"
          : meta.kind === "deadly"
          ? "deadlier"
          : "more intense (higher rewards & hazards)";
      if (typeof sfx !== "undefined" && sfx.playMilestone) sfx.playMilestone();
      if (typeof toast === "function") {
        toast(`${meta.icon} ${meta.name} evolved to Lv.${newLevel} (${tone})!`, 5000);
      }
      if (typeof addPopup === "function" && typeof layout !== "undefined") {
        addPopup(
          `${meta.icon} ${meta.name} Lv.${newLevel}!`,
          layout.width * 0.5,
          56,
          meta.kind === "deadly" ? "#f87171" : "#fde047"
        );
      }
    }
    return e.level;
  }

  window.getSkyLevel = getSkyLevel;
  window.getSkyCycles = getSkyCycles;
  window.getSkyCycleProgress = getSkyCycleProgress;
  window.getSkyScaled = getSkyScaled;
  window.recordSkyCycleComplete = recordSkyCycleComplete;
})();
// ============================================================================
// SKY LEVEL DIFF DESCRIPTIONS (What's new vs. previous level)
// ============================================================================
const SKY_LEVEL_DIFFS = {
  purple: {
    2: "Forage 2× → 2.5× · faster Tree recharge & Condenser speed",
    3: "Forage 2.5× → 3× · auto-heals all sick pups on arrival",
  },
  grace: {
    2: "Gift drops 4 → 5 · faster Owl feather purification",
    3: "Gift drops 5 → 6 · richer 💎 gifts & faster purification",
  },
  starfall: {
    2: "More Star-Shards & Condenser 1.5× → 1.8× · quicker rogue meteors",
    3: "Richer 💎 shards & Condenser 1.8× → 2.2× · stronger recharge shards",
  },
  halloween: {
    2: "Bigger Pumpkin treats · faster haunted predators & denser O₂ fog",
    3: "Richer 💎 treats · heavier predator waves & quicker Will-o'-Wisps",
  },
  winter: {
    2: "Better Sleigh gifts & Aurora 50% → 65% · faster Frostbite chill",
    3: "Bonus Cocoa/💎 gifts & Aurora 65% → 80% · harsher chill & drifts",
  },
  witch: {
    2: "Higher Witch HP & faster building lock · defeat reward 25💎 → 35💎",
    3: "Max Witch HP & +1 Ghost Pup · faster lock · reward 35💎 → 50💎",
  },
  wrath: {
    2: "Faster shadow-serpent & quicker tunnel strikes",
    3: "Relentless serpent speed & +1 extra underground pup target",
  },
};

function getSkyLevelDiffText(skyKey, lv) {
  const level = lv || (typeof getSkyLevel === "function" ? getSkyLevel(skyKey) : 1);
  if (level <= 1) return "";
  const entry = SKY_LEVEL_DIFFS[skyKey];
  if (!entry) return "";
  const txt = entry[Math.min(3, level)];
  return txt ? `⬆️ Lv.${level} vs Lv.${level - 1}: ${txt}` : "";
}

window.SKY_LEVEL_DIFFS = SKY_LEVEL_DIFFS;
window.getSkyLevelDiffText = getSkyLevelDiffText;
