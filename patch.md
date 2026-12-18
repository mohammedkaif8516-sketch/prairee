Here are all the find-and-replace blocks to implement **Level-Driven Eras (unlock by Era & stay active)**, the **20-level structure (4 levels per Era)**, **retroactive milestone tracking**, and **balanced (reduced) food & dirt gains**.

---

### 1. `js/state.js`

Adds the Era helper (`eraForLevel`) and persistent `milestones` tracking so tasks completed in lower levels are remembered in higher levels.

**FIND:**

```javascript
const WITCH_POST_BUFFER = 5;
const COST_MULT = "15%"; // price increase: "15%", 15, or 0.15 all mean +15%

```

**REPLACE WITH:**

```javascript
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

```

**FIND:**

```javascript
    stats: {
      storms: 0,
      shelters: 0,
      moves: 0,
      births: 0,
      deaths: 0,
      alarms: 0,
      burns: 0,
      witchKills: 0,
    },
  });

```

**REPLACE WITH:**

```javascript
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

```

---

### 2. `js/phoenix.js`

Records Phoenix defeats in `state.stats.phoenixKills` for the Era 2 (Level 8) goal.

**FIND:**

```javascript
  sfx.playMilestone();
  spawnParticles(ph.x, ph.y, ['#fde047', '#f59e0b', '#fef08a', '#ffffff'], 26, 1.15);
  addPopup('📦 Gold Box dropped! Click within 18s!', dropX, layout.surfaceHeight - 36, '#fde047');
  state.phoenix = null;

```

**REPLACE WITH:**

```javascript
  if (state.stats) state.stats.phoenixKills = (state.stats.phoenixKills || 0) + 1;
  sfx.playMilestone();
  spawnParticles(ph.x, ph.y, ['#fde047', '#f59e0b', '#fef08a', '#ffffff'], 26, 1.15);
  addPopup('📦 Gold Box dropped! Click within 18s!', dropX, layout.surfaceHeight - 36, '#fde047');
  state.phoenix = null;

```

---

### 3. `js/simulation.js`

1. Decouples `state.era` from Town Population so **only Colony Levels advance Eras**.


2. Gates Era-specific systems in `update()` (unlock by Era and stay active afterward).


3. Reduces food & dirt gains (`FOOD_INCOME_MULT`, `DIRT_INCOME_MULT`, slower `levelMult()`, toned-down storm silt & Purple Dome/Town food).


4. Replaces `COLONY_LEVELS` with the **20-level (4 levels per Era)** progression + retroactive `syncEraMilestones()`.



**FIND:**

```javascript
  if (state.townPopulation >= TOWN_GOAL) {
    const reached = TOWN_GOAL;
    state.era += 1;
    TOWN_GOAL = Math.round((TOWN_GOAL * 2.2) / 500) * 500;
    state.food += 25;
    state.dirt += 10;
    gain(60, 25);
    for (let r = 0; r < state.townRows; r++) {
      for (let c = 0; c < state.townCols; c++) {
        const cell = state.townGrid[r][c];
        if (!cell.hasMound && Math.random() < 0.3) {
          cell.hasMound = true;
          cell.pop = 18 + Math.floor(Math.random() * 24 * state.era);
        }
      }
    }
    sfx.playMilestone();
    toast(
      `🏆 Era ${state.era} begins! ${reached.toLocaleString()} reached. New goal: ${TOWN_GOAL.toLocaleString()}. New colonies appeared on the map.`,
    );
  }

```

**REPLACE WITH:**

```javascript
  if (state.townPopulation >= TOWN_GOAL) {
    const reached = TOWN_GOAL;
    TOWN_GOAL = Math.round((TOWN_GOAL * 2.2) / 500) * 500;
    state.food += 15;
    state.dirt += 6;
    gain(40, 20);
    for (let r = 0; r < state.townRows; r++) {
      for (let c = 0; c < state.townCols; c++) {
        const cell = state.townGrid[r][c];
        if (!cell.hasMound && Math.random() < 0.3) {
          cell.hasMound = true;
          cell.pop = 18 + Math.floor(Math.random() * 24 * (state.era || 1));
        }
      }
    }
    sfx.playMilestone();
    toast(
      `🏆 Town Milestone ${reached.toLocaleString()} reached! (+15🌾, +6🧱, +20🪙). Next target: ${TOWN_GOAL.toLocaleString()}.`,
    );
  }

```

**FIND:**

```javascript
  updateSanctuary(dt);
  const rooms = getRoomCounts(false);

```

**REPLACE WITH:**

```javascript
  if ((state.era || 1) >= 3) updateSanctuary(dt);
  const rooms = getRoomCounts(false);

```

**FIND:**

```javascript
        state.stats.storms += 1;
        gain(10, 2);
        const siltGain = scaled(4);
        state.dirt += siltGain;

```

**REPLACE WITH:**

```javascript
        state.stats.storms += 1;
        gain(10, 2);
        const siltGain = scaled(2);
        state.dirt += siltGain;

```

**FIND:**

```javascript
      if (Math.abs(dx) < 0.15) {
        const sanctFoodBoost = sanctuaryProtecting() ? 3 : 1;

```

**REPLACE WITH:**

```javascript
      if (Math.abs(dx) < 0.15) {
        const sanctFoodBoost = sanctuaryProtecting() ? 2 : 1;

```

**FIND:**

```javascript
    const townFoodMult = sanctuaryProtecting() ? 3 : 1;
    state.food += Math.floor(linkedCount * 0.35 * townFoodMult * FOOD_INCOME_MULT);
    updateTownPopulation();

```

**REPLACE WITH:**

```javascript
    const townFoodMult = sanctuaryProtecting() ? 2 : 1;
    state.food += Math.floor(linkedCount * 0.22 * townFoodMult * FOOD_INCOME_MULT);
    updateTownPopulation();

```

**FIND:**

```javascript
  updateTrees(dt);
  updateSpires(dt);
  updateCondensers(dt);
  if (typeof updateSundials === "function") updateSundials(dt);
  if (typeof updatePhoenixAndBoxes === "function") updatePhoenixAndBoxes(dt);
  if (typeof updateFairyAndStatue === "function") updateFairyAndStatue(dt);
  if (typeof updateLarders === "function") updateLarders(dt);
  if (typeof updateFairyBrotherSky === "function") updateFairyBrotherSky(dt);
  if (typeof updateBarnOwl === "function") updateBarnOwl(dt);
  if (typeof updateBarnOwlTargeting === "function") updateBarnOwlTargeting(dt);
  if (typeof updateMythicAvians === "function") updateMythicAvians(dt);
  if (typeof updatePrisms === "function") updatePrisms(dt);
  if (typeof updateFerret === "function") updateFerret(dt);
  if (typeof updateRoomSynergies === "function") updateRoomSynergies(dt);
  if (typeof updateHearth === "function") updateHearth(dt);
  if (typeof updateSurfaceSynergies === "function") updateSurfaceSynergies(dt);
  if (typeof updateHalloweenSky === "function") updateHalloweenSky(dt);
  if (typeof updateWinterSky === "function") updateWinterSky(dt);
  if (typeof updateStarfallSky === "function") updateStarfallSky(dt);

  updateWitchCycle(dt);

```

**REPLACE WITH:**

```javascript
  const curEra = state.era || 1;
  // Era 2+: Shadows Below (Ferrets, Larder, Hearth, Phoenix, Room Synergies)
  if (curEra >= 2) {
    if (typeof updatePhoenixAndBoxes === "function") updatePhoenixAndBoxes(dt);
    if (typeof updateLarders === "function") updateLarders(dt);
    if (typeof updateFerret === "function") updateFerret(dt);
    if (typeof updateHearth === "function") updateHearth(dt);
  }
  if (typeof updateRoomSynergies === "function") updateRoomSynergies(dt);

  // Era 3+: Arcane Skies (Trees, Condenser, Sun-Dial, Equinox, Halloween, Starfall)
  if (curEra >= 3) {
    updateTrees(dt);
    updateCondensers(dt);
    if (typeof updateSundials === "function") updateSundials(dt);
    if (typeof updateSurfaceSynergies === "function") updateSurfaceSynergies(dt);
    if (typeof updateHalloweenSky === "function") updateHalloweenSky(dt);
    if (typeof updateStarfallSky === "function") updateStarfallSky(dt);
  }

  // Era 4+: The Dark Eclipse (Spire, Witch, Fairy/Statue, Brother Sky, Prism, Wintertide)
  if (curEra >= 4) {
    updateSpires(dt);
    if (typeof updateFairyAndStatue === "function") updateFairyAndStatue(dt);
    if (typeof updateFairyBrotherSky === "function") updateFairyBrotherSky(dt);
    if (typeof updatePrisms === "function") updatePrisms(dt);
    if (typeof updateWinterSky === "function") updateWinterSky(dt);
    updateWitchCycle(dt);
  }

  // Era 5+: Mythic Ascension (Barn Owl, Mythic Roost & 4 Birds)
  if (curEra >= 5) {
    if (typeof updateBarnOwl === "function") updateBarnOwl(dt);
    if (typeof updateBarnOwlTargeting === "function") updateBarnOwlTargeting(dt);
    if (typeof updateMythicAvians === "function") updateMythicAvians(dt);
  }

```

**FIND:**

```javascript
const FOOD_INCOME_MULT = 0.75; // -25% food income
function levelMult() {
  return 1 + Math.max(0, ((state && state.level) || 1) - 1) * 0.25;
}
function scaled(n) {
  return Math.max(n, Math.round(n * levelMult()));
}
function scaledFood(n) {
  return Math.max(1, Math.round(scaled(n) * FOOD_INCOME_MULT));
}

```

**REPLACE WITH:**

```javascript
const FOOD_INCOME_MULT = 0.55; // balanced food income
const DIRT_INCOME_MULT = 0.72; // balanced dirt income
function levelMult() {
  return 1 + Math.min(16, Math.max(0, ((state && state.level) || 1) - 1)) * 0.1;
}
function scaled(n) {
  return Math.max(1, Math.round(n * levelMult() * DIRT_INCOME_MULT));
}
function scaledFood(n) {
  return Math.max(1, Math.round(n * levelMult() * FOOD_INCOME_MULT));
}

```

**FIND:**

```javascript
const COLONY_LEVELS = [
  {
    title: "Settling In",
    goals: [
      {
        label: "Trim 10 tall grass patches for sightlines",
        test: (s) => s.grass.filter((g) => g.height < 0.35).length >= 10,
        prog: (s) =>
          `${Math.min(10, s.grass.filter((g) => g.height < 0.35).length)}/10`,
      },
      {
        label: "Dig down to 3m depth (bottom row)",
        test: (s) => s.grid[7].some((v) => v === 1),
      },
      {
        label: "Pack a floodproof Lv.3 Crater Mound",
        test: (s) => s.entrances.some((e) => e.level >= 3),
      },
    ],
  },
  {
    title: "Fresh Air & Chambers",
    goals: [
      {
        label: "Open 2 exits (Lv.1 + Lv.3) for Bernoulli airflow",
        test: (s) => s.bernoulliActive,
      },
      {
        label: "Build a Dry-Grass Nursery at 2m+ depth",
        test: (s) => getRoomCounts(true).nursery >= 1,
      },
      {
        label: "Build a Toilet Room to keep hygiene high",
        test: (s) => getRoomCounts(true).toilet >= 1,
      },
    ],
  },
  {
    title: "Lookout & Family",
    goals: [
      {
        label: "Sound 3 accurate predator alarms",
        test: (s) => (s.stats.alarms || 0) >= 3,
        prog: (s) => `${Math.min(3, s.stats.alarms || 0)}/3`,
      },
      {
        label: "Grow the coterie to 6 pups",
        test: (s) => s.dogs.length >= 6,
        prog: (s) => `${Math.min(6, s.dogs.length)}/6`,
      },
    ],
  },
  {
    title: "Weathering the Storm",
    goals: [
      {
        label: "Build a Hospital to treat rain sickness",
        test: (s) => getRoomCounts(true).hospital >= 1,
      },
      {
        label: "Survive 2 prairie rainstorms",
        test: (s) => s.stats.storms >= 2,
        prog: (s) => `${Math.min(2, s.stats.storms)}/2`,
      },
      {
        label: "Seal pups underground with Shelter + Lv.3 craters",
        test: (s) => s.stats.shelters >= 1,
      },
    ],
  },
  {
    title: "Clan Diplomacy",
    goals: [
      {
        label: "Link 3 neighbor clans on the Town Map",
        test: (s) => s.teethChecksDone >= 3,
        prog: (s) => `${Math.min(3, s.teethChecksDone)}/3`,
      },
      {
        label: "Assign 2 Auto-Diggers (key J)",
        test: (s) => s.dogs.filter((d) => d.role === "digger").length >= 2,
        prog: (s) =>
          `${Math.min(2, s.dogs.filter((d) => d.role === "digger").length)}/2`,
      },
      {
        label: "Grow the coterie to 12 pups",
        test: (s) => s.dogs.length >= 12,
        prog: (s) => `${Math.min(12, s.dogs.length)}/12`,
      },
    ],
  },
  {
    title: "Arcane Grove",
    goals: [
      {
        label: "Unlock & grow a Magical Tree (3 hospitals or 3 nurseries)",
        test: (s) => (s.trees || []).length >= 1,
      },
      {
        label: "Grow the coterie to 20 pups",
        test: (s) => s.dogs.length >= 20,
        prog: (s) => `${Math.min(20, s.dogs.length)}/20`,
      },
      {
        label: "Reach 1,500 town population",
        test: (s) => s.townPopulation >= 1500,
        prog: (s) =>
          `${Math.min(1500, s.townPopulation).toLocaleString()}/1,500`,
      },
    ],
  },
  {
    title: "Solar & Starlight",
    diamonds: 4,
    goals: [
      {
        label: "Build a Sun-Dial Beacon (120🌾, 25🧱, key X)",
        test: (s) => (s.sundials || []).length >= 1,
      },
      {
        label: "Build a Starlight Condenser (150🌾, 35🧱, key Y)",
        test: (s) => (s.condensers || []).length >= 1,
      },
      {
        label: "Collect 4 Diamonds (Night, Dome, or Witch)",
        test: (s) => (s.diamonds || 0) >= 4 || getRoomCounts(true).moss >= 1,
        prog: (s) => `${Math.min(4, s.diamonds || 0)}/4`,
      },
    ],
  },
  {
    title: "Living Burrow",
    diamonds: 6,
    goals: [
      {
        label: "Build a Bioluminescent Moss Chamber (key Z)",
        test: (s) => getRoomCounts(true).moss >= 1,
      },
      {
        label: "Repel 2 predators with the Purple Dome",
        test: (s) => (s.stats.burns || 0) >= 2,
        prog: (s) => `${Math.min(2, s.stats.burns || 0)}/2`,
      },
      {
        label: "Link 6 clans on the Town Map",
        test: (s) => s.teethChecksDone >= 6,
        prog: (s) => `${Math.min(6, s.teethChecksDone)}/6`,
      },
    ],
  },
  {
    title: "Sanctuary & Radar",
    diamonds: 10,
    goals: [
      {
        label: "Build a Stone Lookout Spire (1,000🌾, key R)",
        test: (s) => (s.spires || []).length >= 1,
      },
      {
        label: "Grow both Magical Trees (3 Hospitals & 3 Nurseries)",
        test: (s) => (s.trees || []).length >= 2,
        prog: (s) => `${Math.min(2, (s.trees || []).length)}/2`,
      },
      {
        label: "Link 10 clans on the Town Map",
        test: (s) => s.teethChecksDone >= 10,
        prog: (s) => `${Math.min(10, s.teethChecksDone)}/10`,
      },
    ],
  },
  {
    title: "Prairie Metropolis",
    diamonds: 15,
    goals: [
      {
        label: "Grow a mega-coterie of 35 pups",
        test: (s) => s.dogs.length >= 35,
        prog: (s) => `${Math.min(35, s.dogs.length)}/35`,
      },
      {
        label: "Reach 5,000 town population",
        test: (s) => s.townPopulation >= 5000,
        prog: (s) =>
          `${Math.min(5000, s.townPopulation).toLocaleString()}/5,000`,
      },
      {
        label: "Reach Era 2 on the Town Map",
        test: (s) => s.era >= 2,
        prog: (s) => `Era ${s.era}/2`,
      },
    ],
  },
  {
    title: "Gilded Provisions",
    diamonds: 12,
    goals: [
      {
        label: "Build the Gilded Larder (28🪙, 14🧱, key L)",
        test: (s) => (s.larders || []).length >= 1,
      },
      {
        label: "Pack 2 floodproof Lv.3 Crater Mounds",
        test: (s) => s.entrances.filter((e) => e.level >= 3).length >= 2,
        prog: (s) =>
          `${Math.min(2, s.entrances.filter((e) => e.level >= 3).length)}/2`,
      },
      {
        label: "Hold 60 Gold coins in your treasury",
        test: (s) => (s.gold || 0) >= 60,
        prog: (s) => `${Math.min(60, Math.floor(s.gold || 0))}/60`,
      },
    ],
  },
  {
    title: "Shadow & Starlight",
    diamonds: 15,
    goals: [
      {
        label: "Place 2 Talisman Books in tunnels (key U)",
        test: (s) =>
          (s.talismans ? s.talismans.flat().filter(Boolean).length : 0) >= 2,
        prog: (s) =>
          `${Math.min(2, s.talismans ? s.talismans.flat().filter(Boolean).length : 0)}/2`,
      },
      {
        label: "Defeat the Dark Witch during a Witch Sky",
        test: (s) => (s.stats.witchKills || 0) >= 1,
      },
      {
        label: "Grow the coterie to 45 pups",
        test: (s) => s.dogs.length >= 45,
        prog: (s) => `${Math.min(45, s.dogs.length)}/45`,
      },
    ],
  },
  {
    title: "Celestial Prairie",
    diamonds: 20,
    goals: [
      {
        label: "Survive 8 total prairie rainstorms",
        test: (s) => s.stats.storms >= 8,
        prog: (s) => `${Math.min(8, s.stats.storms)}/8`,
      },
      {
        label: "Link 14 neighbor clans on the Town Map",
        test: (s) => s.teethChecksDone >= 14,
        prog: (s) => `${Math.min(14, s.teethChecksDone)}/14`,
      },
      {
        label: "Reach 8,000 town population",
        test: (s) => s.townPopulation >= 8000,
        prog: (s) =>
          `${Math.min(8000, s.townPopulation).toLocaleString()}/8,000`,
      },
    ],
  },
  {
    title: "Nocturnal Talon",
    diamonds: 20,
    goals: [
      {
        label: "Build a Glowing Nest Incubator in a dug tunnel",
        test: (s) =>
          (s.avianSystem && Array.isArray(s.avianSystem.incubators)
            ? s.avianSystem.incubators.length
            : 0) >= 1,
        prog: (s) =>
          `${Math.min(1, s.avianSystem && Array.isArray(s.avianSystem.incubators) ? s.avianSystem.incubators.length : 0)}/1`,
      },
      {
        label: "Hatch your first Mythical Bird in the 4-Floor Roost",
        test: (s) =>
          (s.avianSystem && Array.isArray(s.avianSystem.birds)
            ? s.avianSystem.birds.length
            : 0) >= 1,
        prog: (s) =>
          `${Math.min(1, s.avianSystem && Array.isArray(s.avianSystem.birds) ? s.avianSystem.birds.length : 0)}/1`,
      },
      {
        label: "Drive off or survive a Barn Owl sky cycle",
        test: (s) => !!(s.barnOwlCycle && s.barnOwlCycle.clock > 0 && !s.barnOwlCycle.active),
      },
    ],
  },
  {
    title: "Mythic Flock",
    diamonds: 25,
    goals: [
      {
        label: "Build 3 Glowing Nest Incubators",
        test: (s) =>
          (s.avianSystem && Array.isArray(s.avianSystem.incubators)
            ? s.avianSystem.incubators.length
            : 0) >= 3,
        prog: (s) =>
          `${Math.min(3, s.avianSystem && Array.isArray(s.avianSystem.incubators) ? s.avianSystem.incubators.length : 0)}/3`,
      },
      {
        label: "Gather 3 distinct Mythical Birds on the 4-Floor Roost",
        test: (s) =>
          new Set(
            (s.avianSystem && Array.isArray(s.avianSystem.birds) ? s.avianSystem.birds : [])
              .map((b) => b && b.type)
              .filter(Boolean)
          ).size >= 3,
        prog: (s) =>
          `${Math.min(3, new Set((s.avianSystem && Array.isArray(s.avianSystem.birds) ? s.avianSystem.birds : []).map((b) => b && b.type).filter(Boolean)).size)}/3`,
      },
      {
        label: "Reach 9,000 town population",
        test: (s) => s.townPopulation >= 9000,
        prog: (s) =>
          `${Math.min(9000, s.townPopulation).toLocaleString()}/9,000`,
      },
    ],
  },
  {
    title: "Four-Wing Ascension",
    diamonds: 35,
    goals: [
      {
        label: "Unite all 4 distinct Mythical Birds on the 4-Floor Roost",
        test: (s) =>
          new Set(
            (s.avianSystem && Array.isArray(s.avianSystem.birds) ? s.avianSystem.birds : [])
              .map((b) => b && b.type)
              .filter(Boolean)
          ).size >= 4,
        prog: (s) =>
          `${Math.min(4, new Set((s.avianSystem && Array.isArray(s.avianSystem.birds) ? s.avianSystem.birds : []).map((b) => b && b.type).filter(Boolean)).size)}/4`,
      },
      {
        label: "Defeat the Dark Witch (2 total Witch kills)",
        test: (s) => (s.stats.witchKills || 0) >= 2,
        prog: (s) => `${Math.min(2, s.stats.witchKills || 0)}/2`,
      },
      {
        label: "Reach 10,000 town population",
        test: (s) => s.townPopulation >= 10000,
        prog: (s) =>
          `${Math.min(10000, s.townPopulation).toLocaleString()}/10,000`,
      },
    ],
  },
];

```

**REPLACE WITH:**

```javascript
function ensureMilestones(s) {
  if (!s.milestones) {
    s.milestones = { everBuilt: {}, everDid: {}, peaks: {} };
  }
  if (!s.milestones.everBuilt) s.milestones.everBuilt = {};
  if (!s.milestones.everDid) s.milestones.everDid = {};
  if (!s.milestones.peaks) s.milestones.peaks = {};
  return s.milestones;
}

function syncEraMilestones(s) {
  const m = ensureMilestones(s);
  const rc = getRoomCounts(true);
  const eb = m.everBuilt;
  const ed = m.everDid;
  const pk = m.peaks;

  if (rc.nursery >= 1) eb.nursery = true;
  if (rc.toilet >= 1) eb.toilet = true;
  if (rc.hospital >= 1) eb.hospital = true;
  if (rc.moss >= 1) eb.moss = true;
  if ((s.larders || []).length >= 1) eb.larder = true;
  if (s.hearth) eb.hearth = true;
  if ((s.prisms || []).length >= 1) eb.prism = true;
  if ((s.trees || []).length >= 1) eb.tree = true;
  if ((s.spires || []).length >= 1) eb.spire = true;
  if ((s.condensers || []).length >= 1) eb.condenser = true;
  if ((s.sundials || []).length >= 1) eb.sundial = true;
  if (typeof getThornGateCount === "function" && getThornGateCount() >= 1) eb.thorngate = true;
  if (s.avianSystem && typeof s.avianSystem.roostCol === "number") eb.roostTree = true;

  if (s.grid[7].some((v) => v === 1)) ed.deep3m = true;
  if (s.bernoulliActive) ed.bernoulli = true;
  if (Array.isArray(s.pockets) && s.pockets.some((p) => p && p.revealed)) ed.pocketRevealed = true;
  if (s.hearth && s.hearth.activeLeft > 0) ed.hearthStoked = true;
  if (
    (typeof getActiveSynergyLinks === "function" && getActiveSynergyLinks().length > 0) ||
    (typeof hasCozyFeastSynergy === "function" && hasCozyFeastSynergy()) ||
    (typeof hasWarmWardSynergy === "function" && hasWarmWardSynergy())
  ) {
    ed.synergyLinked = true;
  }
  if (typeof isEquinoxBridgePaired === "function" && isEquinoxBridgePaired()) ed.equinoxLinked = true;
  if (typeof getActiveSynergyLinks === "function" && getActiveSynergyLinks().some((l) => l.type === "ward")) {
    ed.resonantWard = true;
  }
  if ((s.starfallSky && s.starfallSky.clock > 0) || (s.halloweenSky && s.halloweenSky.clock > 0)) {
    ed.arcaneSkySeen = true;
  }
  if (s.winterSky && s.winterSky.clock > 0 && !s.winterSky.active) ed.winterSurvived = true;
  if (s.barnOwlCycle && s.barnOwlCycle.clock > 0 && !s.barnOwlCycle.active) ed.owlSurvived = true;

  const trimmed = s.grass.filter((g) => g.height < 0.35).length;
  const lv3 = s.entrances.filter((e) => e.level >= 3).length;
  const diggers = s.dogs.filter((d) => d.role === "digger").length;
  const talCount = s.talismans ? s.talismans.flat().filter(Boolean).length : 0;
  const incCount = s.avianSystem && Array.isArray(s.avianSystem.incubators) ? s.avianSystem.incubators.length : 0;
  const birdSet = new Set(
    (s.avianSystem && Array.isArray(s.avianSystem.birds) ? s.avianSystem.birds : [])
      .map((b) => b && b.type)
      .filter(Boolean)
  ).size;

  pk.trimmedGrass = Math.max(pk.trimmedGrass || 0, trimmed);
  pk.dogs = Math.max(pk.dogs || 0, s.dogs.length);
  pk.townPop = Math.max(pk.townPop || 0, s.townPopulation || 0);
  pk.gold = Math.max(pk.gold || 0, Math.floor(s.gold || 0));
  pk.diamonds = Math.max(pk.diamonds || 0, Math.floor(s.diamonds || 0));
  pk.lv3Mounds = Math.max(pk.lv3Mounds || 0, lv3);
  pk.linkedClans = Math.max(pk.linkedClans || 0, s.teethChecksDone || 0);
  pk.diggers = Math.max(pk.diggers || 0, diggers);
  pk.trees = Math.max(pk.trees || 0, (s.trees || []).length);
  pk.talismans = Math.max(pk.talismans || 0, talCount);
  pk.incubators = Math.max(pk.incubators || 0, incCount);
  pk.distinctBirds = Math.max(pk.distinctBirds || 0, birdSet);
}

// 20-Level Structure: 4 Levels per Era (Era 1: 1–4, Era 2: 5–8, Era 3: 9–12, Era 4: 13–16, Era 5: 17–20)
const COLONY_LEVELS = [
  // ---- ERA 1: PRAIRIE ROOTS (Lv 1–4) ----
  {
    title: "Era 1 · Settling In",
    goals: [
      {
        label: "Trim 10 tall grass patches for sightlines",
        test: (s) => (ensureMilestones(s).peaks.trimmedGrass || 0) >= 10,
        prog: (s) => `${Math.min(10, ensureMilestones(s).peaks.trimmedGrass || 0)}/10`,
      },
      {
        label: "Dig down to 3m depth (bottom row)",
        test: (s) => !!ensureMilestones(s).everDid.deep3m,
      },
      {
        label: "Pack a floodproof Lv.3 Crater Mound",
        test: (s) => (ensureMilestones(s).peaks.lv3Mounds || 0) >= 1,
      },
    ],
  },
  {
    title: "Era 1 · Fresh Air & Chambers",
    goals: [
      {
        label: "Open 2 exits (Lv.1 + Lv.3) for Bernoulli airflow",
        test: (s) => !!ensureMilestones(s).everDid.bernoulli,
      },
      {
        label: "Build a Dry-Grass Nursery at 2m+ depth",
        test: (s) => !!ensureMilestones(s).everBuilt.nursery,
      },
      {
        label: "Build a Toilet Room to keep hygiene high",
        test: (s) => !!ensureMilestones(s).everBuilt.toilet,
      },
    ],
  },
  {
    title: "Era 1 · Lookout & Family",
    goals: [
      {
        label: "Sound 3 accurate predator alarms",
        test: (s) => (s.stats.alarms || 0) >= 3,
        prog: (s) => `${Math.min(3, s.stats.alarms || 0)}/3`,
      },
      {
        label: "Grow the coterie to 6 pups",
        test: (s) => (ensureMilestones(s).peaks.dogs || 0) >= 6,
        prog: (s) => `${Math.min(6, ensureMilestones(s).peaks.dogs || 0)}/6`,
      },
      {
        label: "Unearth a hidden subterranean pocket",
        test: (s) => !!ensureMilestones(s).everDid.pocketRevealed,
      },
    ],
  },
  {
    title: "Era 1 · Weathering the Storm",
    goals: [
      {
        label: "Build a Hospital to treat rain sickness",
        test: (s) => !!ensureMilestones(s).everBuilt.hospital,
      },
      {
        label: "Survive 2 prairie rainstorms",
        test: (s) => (s.stats.storms || 0) >= 2,
        prog: (s) => `${Math.min(2, s.stats.storms || 0)}/2`,
      },
      {
        label: "Seal pups underground with Shelter + Lv.3 craters",
        test: (s) => (s.stats.shelters || 0) >= 1,
      },
    ],
  },

  // ---- ERA 2: SHADOWS BELOW (Lv 5–8) ----
  {
    title: "Era 2 · Clan Diplomacy",
    goals: [
      {
        label: "Link 3 neighbor clans on the Town Map",
        test: (s) => (ensureMilestones(s).peaks.linkedClans || 0) >= 3,
        prog: (s) => `${Math.min(3, ensureMilestones(s).peaks.linkedClans || 0)}/3`,
      },
      {
        label: "Assign 2 Auto-Diggers (key J)",
        test: (s) => (ensureMilestones(s).peaks.diggers || 0) >= 2,
        prog: (s) => `${Math.min(2, ensureMilestones(s).peaks.diggers || 0)}/2`,
      },
      {
        label: "Grow the coterie to 12 pups",
        test: (s) => (ensureMilestones(s).peaks.dogs || 0) >= 12,
        prog: (s) => `${Math.min(12, ensureMilestones(s).peaks.dogs || 0)}/12`,
      },
    ],
  },
  {
    title: "Era 2 · Tunnel Defenses",
    goals: [
      {
        label: "Place a Thorn-Plug Gate in a tunnel (key N)",
        test: (s) => !!ensureMilestones(s).everBuilt.thorngate,
      },
      {
        label: "Hold 30 Gold coins in your treasury",
        test: (s) => (ensureMilestones(s).peaks.gold || 0) >= 30,
        prog: (s) => `${Math.min(30, ensureMilestones(s).peaks.gold || 0)}/30`,
      },
      {
        label: "Defeat 1 Golden Phoenix in the sky",
        test: (s) => (s.stats.phoenixKills || 0) >= 1,
      },
    ],
  },
  {
    title: "Era 2 · Hearth & Pantry",
    goals: [
      {
        label: "Build the Gilded Larder (28🪙, 14🧱, key L)",
        test: (s) => !!ensureMilestones(s).everBuilt.larder,
      },
      {
        label: "Build the Coterie Hearth (50🌾, key H)",
        test: (s) => !!ensureMilestones(s).everBuilt.hearth,
      },
      {
        label: "Stoke the Coterie Hearth once",
        test: (s) => !!ensureMilestones(s).everDid.hearthStoked,
      },
    ],
  },
  {
    title: "Era 2 · Burrow Harmony",
    diamonds: 4,
    goals: [
      {
        label: "Link any underground room synergy",
        test: (s) => !!ensureMilestones(s).everDid.synergyLinked,
      },
      {
        label: "Grow the coterie to 18 pups",
        test: (s) => (ensureMilestones(s).peaks.dogs || 0) >= 18,
        prog: (s) => `${Math.min(18, ensureMilestones(s).peaks.dogs || 0)}/18`,
      },
      {
        label: "Survive 4 prairie rainstorms",
        test: (s) => (s.stats.storms || 0) >= 4,
        prog: (s) => `${Math.min(4, s.stats.storms || 0)}/4`,
      },
    ],
  },

  // ---- ERA 3: ARCANE SKIES (Lv 9–12) ----
  {
    title: "Era 3 · Arcane Grove",
    diamonds: 4,
    goals: [
      {
        label: "Unlock & grow a Magical Tree (3 hospitals or 3 nurseries)",
        test: (s) => !!ensureMilestones(s).everBuilt.tree,
      },
      {
        label: "Grow the coterie to 22 pups",
        test: (s) => (ensureMilestones(s).peaks.dogs || 0) >= 22,
        prog: (s) => `${Math.min(22, ensureMilestones(s).peaks.dogs || 0)}/22`,
      },
      {
        label: "Reach 1,500 town population",
        test: (s) => (ensureMilestones(s).peaks.townPop || 0) >= 1500,
        prog: (s) => `${Math.min(1500, ensureMilestones(s).peaks.townPop || 0).toLocaleString()}/1,500`,
      },
    ],
  },
  {
    title: "Era 3 · Solar & Starlight",
    diamonds: 6,
    goals: [
      {
        label: "Build a Sun-Dial Beacon (120🌾, 25🧱, key X)",
        test: (s) => !!ensureMilestones(s).everBuilt.sundial,
      },
      {
        label: "Build a Starlight Condenser (150🌾, 35🧱, key Y)",
        test: (s) => !!ensureMilestones(s).everBuilt.condenser,
      },
      {
        label: "Link the Equinox Bridge (Sun-Dial + Condenser within 3 cols)",
        test: (s) => !!ensureMilestones(s).everDid.equinoxLinked,
      },
    ],
  },
  {
    title: "Era 3 · Living Burrow",
    diamonds: 6,
    goals: [
      {
        label: "Collect 4 Diamonds (Night, Dome, or Starfall)",
        test: (s) => (ensureMilestones(s).peaks.diamonds || 0) >= 4 || !!ensureMilestones(s).everBuilt.moss,
        prog: (s) => `${Math.min(4, ensureMilestones(s).peaks.diamonds || 0)}/4`,
      },
      {
        label: "Build a Bioluminescent Moss Chamber (key Z)",
        test: (s) => !!ensureMilestones(s).everBuilt.moss,
      },
      {
        label: "Repel 2 predators with the Purple Dome",
        test: (s) => (s.stats.burns || 0) >= 2,
        prog: (s) => `${Math.min(2, s.stats.burns || 0)}/2`,
      },
    ],
  },
  {
    title: "Era 3 · Celestial Wilds",
    diamonds: 8,
    goals: [
      {
        label: "Grow both Magical Trees (3 Hospitals & 3 Nurseries)",
        test: (s) => (ensureMilestones(s).peaks.trees || 0) >= 2,
        prog: (s) => `${Math.min(2, ensureMilestones(s).peaks.trees || 0)}/2`,
      },
      {
        label: "Experience a Starfall or All Hallows' Sky",
        test: (s) => !!ensureMilestones(s).everDid.arcaneSkySeen,
      },
      {
        label: "Link 6 clans on the Town Map",
        test: (s) => (ensureMilestones(s).peaks.linkedClans || 0) >= 6,
        prog: (s) => `${Math.min(6, ensureMilestones(s).peaks.linkedClans || 0)}/6`,
      },
    ],
  },

  // ---- ERA 4: THE DARK ECLIPSE (Lv 13–16) ----
  {
    title: "Era 4 · Fortress & Radar",
    diamonds: 10,
    goals: [
      {
        label: "Build a Stone Lookout Spire (1,000🌾, key R)",
        test: (s) => !!ensureMilestones(s).everBuilt.spire,
      },
      {
        label: "Pack 2 floodproof Lv.3 Crater Mounds",
        test: (s) => (ensureMilestones(s).peaks.lv3Mounds || 0) >= 2,
        prog: (s) => `${Math.min(2, ensureMilestones(s).peaks.lv3Mounds || 0)}/2`,
      },
      {
        label: "Hold 60 Gold coins in your treasury",
        test: (s) => (ensureMilestones(s).peaks.gold || 0) >= 60,
        prog: (s) => `${Math.min(60, ensureMilestones(s).peaks.gold || 0)}/60`,
      },
    ],
  },
  {
    title: "Era 4 · Arcane Wards",
    diamonds: 12,
    goals: [
      {
        label: "Place 2 Talisman Books in tunnels (key U)",
        test: (s) => (ensureMilestones(s).peaks.talismans || 0) >= 2,
        prog: (s) => `${Math.min(2, ensureMilestones(s).peaks.talismans || 0)}/2`,
      },
      {
        label: "Build the Prism-Shard Piercer at 3m depth (key I)",
        test: (s) => !!ensureMilestones(s).everBuilt.prism,
      },
      {
        label: "Link Resonant Ward (Talisman next to Prism)",
        test: (s) => !!ensureMilestones(s).everDid.resonantWard,
      },
    ],
  },
  {
    title: "Era 4 · Eclipse & Frost",
    diamonds: 15,
    goals: [
      {
        label: "Defeat the Dark Witch during a Witch Sky",
        test: (s) => (s.stats.witchKills || 0) >= 1,
      },
      {
        label: "Grow a mega-coterie of 35 pups",
        test: (s) => (ensureMilestones(s).peaks.dogs || 0) >= 35,
        prog: (s) => `${Math.min(35, ensureMilestones(s).peaks.dogs || 0)}/35`,
      },
      {
        label: "Survive 8 total prairie rainstorms",
        test: (s) => (s.stats.storms || 0) >= 8,
        prog: (s) => `${Math.min(8, s.stats.storms || 0)}/8`,
      },
    ],
  },
  {
    title: "Era 4 · Prairie Metropolis",
    diamonds: 18,
    goals: [
      {
        label: "Link 10 clans on the Town Map",
        test: (s) => (ensureMilestones(s).peaks.linkedClans || 0) >= 10,
        prog: (s) => `${Math.min(10, ensureMilestones(s).peaks.linkedClans || 0)}/10`,
      },
      {
        label: "Reach 5,000 town population",
        test: (s) => (ensureMilestones(s).peaks.townPop || 0) >= 5000,
        prog: (s) => `${Math.min(5000, ensureMilestones(s).peaks.townPop || 0).toLocaleString()}/5,000`,
      },
      {
        label: "Survive a Wintertide Solstice Sky",
        test: (s) => !!ensureMilestones(s).everDid.winterSurvived,
      },
    ],
  },

  // ---- ERA 5: MYTHIC ASCENSION (Lv 17–20) ----
  {
    title: "Era 5 · The Mythic Roost",
    diamonds: 20,
    goals: [
      {
        label: "Plant the Mythic Roost Tree (80💎)",
        test: (s) => !!ensureMilestones(s).everBuilt.roostTree,
      },
      {
        label: "Build a Glowing Nest Incubator in a dug tunnel",
        test: (s) => (ensureMilestones(s).peaks.incubators || 0) >= 1,
        prog: (s) => `${Math.min(1, ensureMilestones(s).peaks.incubators || 0)}/1`,
      },
      {
        label: "Hatch your first Mythical Bird",
        test: (s) => (ensureMilestones(s).peaks.distinctBirds || 0) >= 1,
        prog: (s) => `${Math.min(1, ensureMilestones(s).peaks.distinctBirds || 0)}/1`,
      },
    ],
  },
  {
    title: "Era 5 · Nocturnal Talon",
    diamonds: 22,
    goals: [
      {
        label: "Drive off or survive a Barn Owl sky cycle",
        test: (s) => !!ensureMilestones(s).everDid.owlSurvived,
      },
      {
        label: "Hatch 2 distinct Mythical Birds",
        test: (s) => (ensureMilestones(s).peaks.distinctBirds || 0) >= 2,
        prog: (s) => `${Math.min(2, ensureMilestones(s).peaks.distinctBirds || 0)}/2`,
      },
      {
        label: "Reach 7,500 town population",
        test: (s) => (ensureMilestones(s).peaks.townPop || 0) >= 7500,
        prog: (s) => `${Math.min(7500, ensureMilestones(s).peaks.townPop || 0).toLocaleString()}/7,500`,
      },
    ],
  },
  {
    title: "Era 5 · Mythic Flock",
    diamonds: 25,
    goals: [
      {
        label: "Build 3 Glowing Nest Incubators",
        test: (s) => (ensureMilestones(s).peaks.incubators || 0) >= 3,
        prog: (s) => `${Math.min(3, ensureMilestones(s).peaks.incubators || 0)}/3`,
      },
      {
        label: "Gather 3 distinct Mythical Birds on the Roost",
        test: (s) => (ensureMilestones(s).peaks.distinctBirds || 0) >= 3,
        prog: (s) => `${Math.min(3, ensureMilestones(s).peaks.distinctBirds || 0)}/3`,
      },
      {
        label: "Link 14 neighbor clans on the Town Map",
        test: (s) => (ensureMilestones(s).peaks.linkedClans || 0) >= 14,
        prog: (s) => `${Math.min(14, ensureMilestones(s).peaks.linkedClans || 0)}/14`,
      },
    ],
  },
  {
    title: "Era 5 · Four-Wing Ascension",
    diamonds: 35,
    goals: [
      {
        label: "Unite all 4 distinct Mythical Birds on the Roost",
        test: (s) => (ensureMilestones(s).peaks.distinctBirds || 0) >= 4,
        prog: (s) => `${Math.min(4, ensureMilestones(s).peaks.distinctBirds || 0)}/4`,
      },
      {
        label: "Defeat the Dark Witch (2 total Witch kills)",
        test: (s) => (s.stats.witchKills || 0) >= 2,
        prog: (s) => `${Math.min(2, s.stats.witchKills || 0)}/2`,
      },
      {
        label: "Reach 10,000 town population",
        test: (s) => (ensureMilestones(s).peaks.townPop || 0) >= 10000,
        prog: (s) => `${Math.min(10000, ensureMilestones(s).peaks.townPop || 0).toLocaleString()}/10,000`,
      },
    ],
  },
];

```

**FIND:**

```javascript
function progressColonyLevel() {
  if (!state.running || (state.tutorial && state.tutorial.active)) return;
  const L = goalsForLevel(state.level);
  let all = true;
  L.goals.forEach((g, i) => {
    const k = state.level + ":" + i;
    if (!state.goalSticky[k] && g.test(state)) {
      state.goalSticky[k] = true;
      gain(10, 3);
      toast(`✅ Goal complete: ${g.label} (+10 XP, +3 🪙)`, 3500);
    }
    if (!state.goalSticky[k]) all = false;
  });
  if (all) {
    const lv = state.level;
    const xp = 30 + lv * 15,
      gold = 10 + lv * 5,
      dia = L.diamonds || (lv > COLONY_LEVELS.length ? 8 : 0);
    state.level += 1;
    gain(xp, gold);
    if (dia > 0) state.diamonds = (state.diamonds || 0) + dia;
    sfx.playMilestone();
    const diaTxt = dia > 0 ? `, +${dia} 💎` : "";
    toast(
      `⭐ Level ${state.level}: ${goalsForLevel(state.level).title}! +${xp} XP, +${gold} 🪙${diaTxt}. Harvests x${levelMult().toFixed(2)}.`,
      2500,
    );
  }
}

```

**REPLACE WITH:**

```javascript
function progressColonyLevel() {
  if (!state.running || (state.tutorial && state.tutorial.active)) return;
  syncEraMilestones(state);
  const L = goalsForLevel(state.level);
  let all = true;
  L.goals.forEach((g, i) => {
    const k = state.level + ":" + i;
    if (!state.goalSticky[k] && g.test(state)) {
      state.goalSticky[k] = true;
      gain(10, 3);
      toast(`✅ Goal complete: ${g.label} (+10 XP, +3 🪙)`, 3500);
    }
    if (!state.goalSticky[k]) all = false;
  });
  if (all) {
    const lv = state.level;
    const xp = 30 + lv * 15,
      gold = 10 + lv * 5,
      dia = L.diamonds || (lv > COLONY_LEVELS.length ? 8 : 0);
    state.level += 1;
    const prevEra = state.era || 1;
    const nextEra = typeof eraForLevel === "function" ? eraForLevel(state.level) : prevEra;
    state.era = Math.max(prevEra, nextEra);
    gain(xp, gold);
    if (dia > 0) state.diamonds = (state.diamonds || 0) + dia;
    sfx.playMilestone();
    const diaTxt = dia > 0 ? `, +${dia} 💎` : "";
    if (state.era > prevEra) {
      const eraTitle = (typeof ERA_NAMES !== "undefined" && ERA_NAMES[state.era]) || `Era ${state.era}`;
      toast(`🌟 ERA ${state.era} UNLOCKED: ${eraTitle}! New buildings & skies are now active.`, 5000);
      addPopup(`🌟 ERA ${state.era}: ${eraTitle}!`, layout.width * 0.5, 48, "#fde047");
    } else {
      toast(
        `⭐ Level ${state.level}: ${goalsForLevel(state.level).title}! +${xp} XP, +${gold} 🪙${diaTxt}.`,
        2500,
      );
    }
  }
}

```

---

### 4. `js/hud.js`

Hides future-Era toolbar buttons until you reach their Era, and keeps the HUD Era badge synced.

**FIND:**

```javascript
      const treeBtn = document.getElementById('btn-tree');
      if (treeBtn) {
        treeBtn.classList.toggle('hidden', !state.treeUnlocked);
        const label = `🌳 Tree ${(state.trees || []).length}/${getMaxTrees()} ·${TREE_COST.food}🌾 `;
        if (treeBtn.dataset.label !== label) {
          treeBtn.dataset.label = label;
          treeBtn.innerHTML = `${label}<span class="kh">T</span>`;
        }
      }
      const spireBtn = document.getElementById('btn-spire');
      if (spireBtn) {
        spireBtn.classList.toggle('hidden', !state.spireUnlocked);
        const sLabel = `🗼 Spire ${(state.spires || []).length}/${MAX_SPIRES} ·${SPIRE_COST.food}🌾 `;
        if (spireBtn.dataset.label !== sLabel) {
          spireBtn.dataset.label = sLabel;
          spireBtn.innerHTML = `${sLabel}<span class="kh">R</span>`;
        }
      }
      const condBtn = document.getElementById('btn-condenser');
      if (condBtn) {
        const cLabel = `🔭 Condenser ${(state.condensers || []).length}/${MAX_CONDENSERS} ·${CONDENSER_COST.food}🌾 `;
        if (condBtn.dataset.label !== cLabel) {
          condBtn.dataset.label = cLabel;
          condBtn.innerHTML = `${cLabel}<span class="kh">Y</span>`;
        }
      }
      const dialBtn = document.getElementById('btn-sundial');
      if (dialBtn && typeof MAX_SUNDIALS !== 'undefined') {
        const dLabel = `☀️ Sun-Dial ${(state.sundials || []).length}/${MAX_SUNDIALS} ·${SUNDIAL_COST.food}🌾 `;
        if (dialBtn.dataset.label !== dLabel) {
          dialBtn.dataset.label = dLabel;
          dialBtn.innerHTML = `${dLabel}<span class="kh">X</span>`;
        }
      }
      const gateBtn = document.getElementById('btn-thorngate');
      if (gateBtn && typeof getThornGateCount === 'function' && typeof getThornGateCost === 'function') {
        const gLabel = `🌵 Gate ${getThornGateCount()}/${MAX_THORN_GATES} ·${getThornGateCost().food}🌾 `;
        if (gateBtn.dataset.label !== gLabel) {
          gateBtn.dataset.label = gLabel;
          gateBtn.innerHTML = `${gLabel}<span class="kh">N</span>`;
        }
      }

```

**REPLACE WITH:**

```javascript
      const curEra = state.era || 1;
      // Progressive Era toolbar visibility
      document.getElementById('btn-larder')?.classList.toggle('hidden', curEra < 2);
      document.getElementById('btn-hearth')?.classList.toggle('hidden', curEra < 2);
      document.getElementById('btn-thorngate')?.classList.toggle('hidden', curEra < 2);
      document.querySelector('[data-tool="moss"]')?.classList.toggle('hidden', curEra < 3);
      document.getElementById('btn-condenser')?.classList.toggle('hidden', curEra < 3);
      document.getElementById('btn-sundial')?.classList.toggle('hidden', curEra < 3);
      document.getElementById('btn-prism')?.classList.toggle('hidden', curEra < 4);
      document.querySelector('[data-tool="talisman"]')?.classList.toggle('hidden', curEra < 4);
      document.getElementById('btn-roost-tree')?.classList.toggle('hidden', curEra < 5);
      document.getElementById('btn-incubator')?.classList.toggle('hidden', curEra < 5);
      document.querySelectorAll('.egg-pick-btn').forEach(el => el.classList.toggle('hidden', curEra < 5));

      const treeBtn = document.getElementById('btn-tree');
      if (treeBtn) {
        treeBtn.classList.toggle('hidden', curEra < 3 || !state.treeUnlocked);
        const label = `🌳 Tree ${(state.trees || []).length}/${getMaxTrees()} ·${TREE_COST.food}🌾 `;
        if (treeBtn.dataset.label !== label) {
          treeBtn.dataset.label = label;
          treeBtn.innerHTML = `${label}<span class="kh">T</span>`;
        }
      }
      const spireBtn = document.getElementById('btn-spire');
      if (spireBtn) {
        spireBtn.classList.toggle('hidden', curEra < 4 || !state.spireUnlocked);
        const sLabel = `🗼 Spire ${(state.spires || []).length}/${MAX_SPIRES} ·${SPIRE_COST.food}🌾 `;
        if (spireBtn.dataset.label !== sLabel) {
          spireBtn.dataset.label = sLabel;
          spireBtn.innerHTML = `${sLabel}<span class="kh">R</span>`;
        }
      }
      const condBtn = document.getElementById('btn-condenser');
      if (condBtn) {
        const cLabel = `🔭 Condenser ${(state.condensers || []).length}/${MAX_CONDENSERS} ·${CONDENSER_COST.food}🌾 `;
        if (condBtn.dataset.label !== cLabel) {
          condBtn.dataset.label = cLabel;
          condBtn.innerHTML = `${cLabel}<span class="kh">Y</span>`;
        }
      }
      const dialBtn = document.getElementById('btn-sundial');
      if (dialBtn && typeof MAX_SUNDIALS !== 'undefined') {
        const dLabel = `☀️ Sun-Dial ${(state.sundials || []).length}/${MAX_SUNDIALS} ·${SUNDIAL_COST.food}🌾 `;
        if (dialBtn.dataset.label !== dLabel) {
          dialBtn.dataset.label = dLabel;
          dialBtn.innerHTML = `${dLabel}<span class="kh">X</span>`;
        }
      }
      const gateBtn = document.getElementById('btn-thorngate');
      if (gateBtn && typeof getThornGateCount === 'function' && typeof getThornGateCost === 'function') {
        const gLabel = `🌵 Gate ${getThornGateCount()}/${MAX_THORN_GATES} ·${getThornGateCost().food}🌾 `;
        if (gateBtn.dataset.label !== gLabel) {
          gateBtn.dataset.label = gLabel;
          gateBtn.innerHTML = `${gLabel}<span class="kh">N</span>`;
        }
      }

```

---

### 5. `js/sky-pill.js`

Filters the Sky Forecast drawer so it only displays special skies unlocked in your current Era.

**FIND:**

```javascript
    // 2. Purple Dome
    const sc = state.sanctuary;
    if (!sc || !(sc.left > 0)) {
      const nextDomeAt = sc && typeof sc.nextAt === "number" ? sc.nextAt : (now < 180 ? 180 : now + 250);
      items.push({
        icon: "🔮",
        label: "Purple Dome",
        eta: Math.max(0, nextDomeAt - now),
        color: "#c084fc",
      });
    }

    // 3. Fairy Brother Sky (Grace vs. Wrath)
    const bs = state.brotherSky;
    if (!bs || !bs.active) {
      const nextBroAt = bs && typeof bs.nextTriggerAt === "number" ? bs.nextTriggerAt : 320;
      const wrath = hasStatuedSisterView();
      items.push({
        icon: wrath ? "🐍" : "✨",
        label: wrath ? "Wrath Sky" : "Grace Sky",
        eta: Math.max(0, nextBroAt - now),
        color: wrath ? "#f87171" : "#fde047",
      });
    }

    // 4. All Hallows' Sky (Halloween)
    const hs = state.halloweenSky;
    if (!hs || !hs.active) {
      const nextHalAt = hs && typeof hs.nextTriggerAt === "number" ? hs.nextTriggerAt : 395;
      items.push({
        icon: "🎃",
        label: "Halloween",
        eta: Math.max(0, nextHalAt - now),
        color: "#fb923c",
      });
    }

    // 5. Starfall / Meteor Shower
    const sf = state.starfallSky;
    if (!sf || !sf.active) {
      const nextSfAt = sf && typeof sf.nextTriggerAt === "number" ? sf.nextTriggerAt : 115;
      items.push({
        icon: "☄️",
        label: "Starfall",
        eta: Math.max(0, nextSfAt - now),
        color: "#a5b4fc",
      });
    }

    // 6. Wintertide Solstice
    const ws = state.winterSky;
    if (!ws || !ws.active) {
      const nextWinAt = ws && typeof ws.nextTriggerAt === "number" ? ws.nextTriggerAt : 500;
      items.push({
        icon: "❄️",
        label: "Wintertide",
        eta: Math.max(0, nextWinAt - now),
        color: "#bae6fd",
      });
    }

```

**REPLACE WITH:**

```javascript
    const curEra = state.era || 1;

    // 2. Purple Dome (Era 3+)
    const sc = state.sanctuary;
    if (curEra >= 3 && (!sc || !(sc.left > 0))) {
      const nextDomeAt = sc && typeof sc.nextAt === "number" ? sc.nextAt : (now < 180 ? 180 : now + 250);
      items.push({
        icon: "🔮",
        label: "Purple Dome",
        eta: Math.max(0, nextDomeAt - now),
        color: "#c084fc",
      });
    }

    // 3. Fairy Brother Sky (Era 4+)
    const bs = state.brotherSky;
    if (curEra >= 4 && (!bs || !bs.active)) {
      const nextBroAt = bs && typeof bs.nextTriggerAt === "number" ? bs.nextTriggerAt : 320;
      const wrath = hasStatuedSisterView();
      items.push({
        icon: wrath ? "🐍" : "✨",
        label: wrath ? "Wrath Sky" : "Grace Sky",
        eta: Math.max(0, nextBroAt - now),
        color: wrath ? "#f87171" : "#fde047",
      });
    }

    // 4. All Hallows' Sky (Era 3+)
    const hs = state.halloweenSky;
    if (curEra >= 3 && (!hs || !hs.active)) {
      const nextHalAt = hs && typeof hs.nextTriggerAt === "number" ? hs.nextTriggerAt : 395;
      items.push({
        icon: "🎃",
        label: "Halloween",
        eta: Math.max(0, nextHalAt - now),
        color: "#fb923c",
      });
    }

    // 5. Starfall / Meteor Shower (Era 3+)
    const sf = state.starfallSky;
    if (curEra >= 3 && (!sf || !sf.active)) {
      const nextSfAt = sf && typeof sf.nextTriggerAt === "number" ? sf.nextTriggerAt : 115;
      items.push({
        icon: "☄️",
        label: "Starfall",
        eta: Math.max(0, nextSfAt - now),
        color: "#a5b4fc",
      });
    }

    // 6. Wintertide Solstice (Era 4+)
    const ws = state.winterSky;
    if (curEra >= 4 && (!ws || !ws.active)) {
      const nextWinAt = ws && typeof ws.nextTriggerAt === "number" ? ws.nextTriggerAt : 500;
      items.push({
        icon: "❄️",
        label: "Wintertide",
        eta: Math.max(0, nextWinAt - now),
        color: "#bae6fd",
      });
    }

```

---

### 6. `js/main.js`

Ensures existing saves automatically sync `state.era = eraForLevel(state.level)` on load so older saves land in the right Era immediately.

**FIND:**

```javascript
        state.running = true;
        state.predators = [];

```

**REPLACE WITH:**

```javascript
        if (typeof eraForLevel === 'function') {
          state.era = eraForLevel(state.level || 1);
        }
        state.running = true;
        state.predators = [];

```