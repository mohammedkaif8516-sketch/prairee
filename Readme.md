
# 🐾 Prairie Watch: Burrow & Lookout

**Prairie Watch: Burrow & Lookout** is an HTML5 Canvas colony-survival, burrow-engineering, and celestial-defense browser game (and installable PWA). Guide a prairie dog coterie from a humble dirt shaft in **Era 1** to a thriving subterranean metropolis protected by arcane wards, mythical birds, and their fledglings in **Era 5 & Endless Legend**.

---

## ✨ Core Gameplay Loop

* **Surface Foraging & Sightlines:** Pups forage tall grass for **🌾 Food**, while tall grass hides sneaking coyotes. Trim grass with the **⛏️ Dig** tool to keep sightlines clear.
* **Predator Alarms (`1` / `2` / `3`):** Sound species-specific alarms for **🦅 Hawks (`1`)**, **🐺 Coyotes (`2`)**, and **🚶 Humans (`3`)** to send pups diving underground and build your alarm streak.
* **Subterranean Engineering:** Carve connected underground tunnels across a 20-column burrow. Every empty dry tunnel tile shelters up to **10 pups**; if dry space runs out, excess pups are forced outside.
* **Bernoulli Airflow (`O₂`):** Keep at least two open surface holes differing by **2+ mound levels** (e.g., **Lv.1 Low Mound** + **Lv.3 Crater**) to create natural cross-ventilation. At **0% O₂**, the colony suffocates.
* **Tiered Flood Physics:** Rainstorms pour water into open holes (`Lv.0` leaks fastest, `Lv.3 Crater` is floodproof). Empty tunnels in the bottom two rows act as **Sumps** to slow flooding and speed up drainage. You can also **Mud-Plug** vents during storms.
* **Hygiene, Sickness & Sealed Burrows:** Build **🚽 Toilets** for hygiene and compost (`+🌾/+🧱`), **🏥 Hospitals** to cure rain-sick pups, and **🪺 Nurseries** at 2m+ depth (with 1-tile spacing) to grow your coterie. Sealing *every* hole at Lv.3 locks pups inside—keep a **🍯 Gilded Larder** or reopen a hole before they go hungry.
* **Town Map Diplomacy (`M`):** Switch to the overworld **Town Map** to link neighboring clans, grow your total town population, and earn milestone bonuses.

---

## 🌟 5-Era Progression & Era-Exclusive Mechanics

Advancing through **20 Colony Levels** unlocks **5 distinct Eras** (followed by **Era 6: Endless Legend**). Each Era features its own **HUD & soil color theme**, **interactive animated tutorial**, and a **single-Era Threat + Counter-Building pair** that automatically retires with a **50% resource refund** when you advance to the next Era.

| Era | Levels | Exclusive Threat (Only in This Era) | Exclusive Counter-Building | Major Unlocks |
| :--- | :--- | :--- | :--- | :--- |
| **Era 1: Prairie Roots** | Lv 1–4 | **🏜️ Dry-Spell Dust Crust** — bakes grass & slows foraging by 40%. | **🪣 Dew-Basin** *(Surface, max 2)* — periodically splashes cyan water arcs to dissolve crust. | Nurseries, Toilets, Hospitals, Subterranean Pockets, Lv.3 Craters |
| **Era 2: Shadows Below** | Lv 5–8 | **🪨 Silt Cave-In** — drops rubble plugs in unsupported mid-depth tunnels. | **🪵 Timber Brace** *(Tunnel, max 3)* — reinforces a 3×3 tunnel zone (`5×3` at Lv.2). | Black-Footed Ferrets, Thorn-Plug Gates, Gilded Larder, Coterie Hearth, Golden Phoenix, Room Synergies |
| **Era 3: Arcane Skies** | Lv 9–12 | **⚡ Sky-Shear Static** — scrambles surface structures for 8s. | **⚡ Grounding Rod** *(Surface, max 1)* — absorbs static surges for `+6🪙` (`+9🪙` at Lv.2). | Magical Trees, Purple Sanctuary Dome, Sun-Dial Beacon, Starlight Condenser, Equinox Bridge, Moss Chamber, Starfall & All Hallows' Skies |
| **Era 4: The Dark Eclipse** | Lv 13–16 | **🌫️ Eclipse Cinder-Soot** — coats open holes & accelerates O₂ drain. | **🏮 Ash-Scrubber** *(Row 1, max 2)* — filters soot and converts it into `+4🧱` (`+6🧱` at Lv.2). | Dark Witch Sky & Ghost Pups, Talisman Books, Prism-Shard Piercer, Stone Lookout Spire, White Fairy & Moon Healing, Grace/Wrath Sky, Wintertide Sky |
| **Era 5: Mythic Ascension** | Lv 17–20 | **💨 Updraft Turbulence** — slows surface pups & pushes loose drops. | **🪁 Wind-Anchor** *(Surface, max 1)* — calms gusts (`+10%` forager speed at Lv.2). | Barn Owl, Mythic Roost Tree, Egg Incubators, 4 Mythical Birds, Passive Roost Auras, 4-Bird Fusion, Mythical Children |

---

## 📜 Era Decrees

Upon unlocking **Era 2, 3, 4, and 5**, the game pauses and presents **3 permanent Era Decrees**—pick **1** to shape your run:

* **Era 2:** *Iron Briars* (Thorn-Plug Gates +2 durability & 100% refund) · *Deep Foragers* (+20% food per bite & 0🌾 storm snacks) · *Stonewrights* (1🧱 pack cost & +2🧱 Undug refund).
* **Era 3:** *Twin Equinox* (Equinox Bridge active during Daytime too) · *Star-Touched* (+50% Star-Shard & Pumpkin lifetime) · *Verdant Canopy* (+35% Tree recharge in Domes & +2 col grass boost).
* **Era 4:** *Silver Ink* (Talisman Books survive 2 Ghost Pups) · *Warm Burrow* (2× Frostbite resistance & +10s Hearth burn) · *Crystal Focus* (20% faster Prism fire rate).
* **Era 5:** *Swift Hatchery* (+30% Mythic Egg hatch speed) · *Gilded Flock* (+3🪙 per Mythical Bird strike) · *Sovereign Bond* (instant 4-Bird Fusion when the Dark Witch arrives).

---

## ⬆️ Building Lv.2 Upgrades

Right-click (or long-press on mobile) any placed room, surface structure, or Era-exclusive building to **Upgrade to Lv.2** using **🌾 Food + 🧱 Dirt + 🪙 Gold + a small amount of 💎 Diamonds** (`1💎` in Era 1 scaling to `5💎` in Era 5). Upgraded buildings display a gilded **`★2`** badge and enhanced stats (higher capacity, faster cooldowns, wider range, or stronger yields).

---

## ⭐ Veteran Pups

Any forager or auto-digger who survives **4 in-game days (120s)** or **2 rainstorms** is promoted to a named **Veteran Pup** wearing a crimson-and-gold scarf and golden ear-tuft:
* **+20% Speed:** Forages, chews grass, and auto-digs faster.
* **2× Weather Toughness:** Takes twice as long to catch rain sickness or Wintertide Frostbite.
* **Shelter Guide Aura:** Nearby pups within 2.5 columns dive underground **35% faster** on alarms or Shelter.
* Hover over any Veteran on the canvas to view their name and storms survived.

---

## ⛏️ Hidden Subterranean Discoveries & Room Synergies

### Subterranean Pockets
* **🌱 Rich Loam:** Boosts adjacent Nursery or Moss Chamber efficiency by **+35%** *(draggable to other dug tiles)*.
* **🪵 Ancient Roots:** Makes its tile **flood-proof** during storms *(draggable to other dug tiles)*.
* **🪙 Amber Gold Vein:** Awards **+10–15🪙** when unearthed.
* **💧 Natural Aquifer:** Surges water when breached and slows drainage—right-click to **Undug** and seal it, or right-click twice to drain it permanently.

### Underground & Surface Synergies
* **🏥 + 🌿 Purified Spores:** Cuts Hospital heal cost (`4🌾 → 2🌾`) and heals 25% faster.
* **🪺 + 🍯 Well-Fed Litter:** Cuts Nursery birth time by 20% and grants newborns 45s of rain immunity.
* **📕 + 💎 Resonant Ward:** Each adjacent Talisman trims Prism Witch-lance and Owl-shoo cooldowns.
* **🔥 + 🍯 Cozy Feast:** Boosts Coterie Hearth hold (`75% → 90%`) and burn duration (`30s → 40s`).
* **🔥 + 🏥 Warm Ward:** Pauses sick-pup death timers while the Hearth is lit.
* **☀️ + 🔭 Equinox Bridge:** Placing Sun-Dial & Condenser within 3 cols condenses Diamonds at Dawn & Sunset and distills `+1🪙/20s`.

---

## 🌌 Special Skies & Sky Levels (Lv.1 → Lv.3)

Every special sky tracks completed cycles and **evolves by +1 Level every 3 completed cycles** (up to **Lv.3**)—making good skies more generous, deadly skies more dangerous, and mixed skies higher-stakes on both sides:

* **Good Skies:** **🔮 Purple Sanctuary Dome** (boosted forage, grass growth, Tree recharge, Condenser speed; Lv.3 heals all sick pups) · **✨ Grace Sky** (Fairy Brother gift boxes & Owl feather purification).
* **Deadly Skies:** **🧙‍♀️ Dark Witch Sky** (triggered after 10 pup deaths; hexes pups, summons Ghost Pups toward Nurseries, locks surface buildings with W-runes) · **🐍 Wrath Sky** (triggered if the petrified White Fairy Statue isn't healed under the Moon over 2 nights).
* **Mixed Skies:** **☄️ Starfall / Meteor Shower** (Star-Shards, Purple Recharge Shards, Golden Cleansing Shards, Rogue Micro-Meteors) · **🎃 All Hallows' Sky** (Trick-or-Treat Pumpkins, Harvest Bounty, faster predators, Will-o'-Wisps) · **❄️ Wintertide Solstice** (Sleigh Gifts, Aurora Condensing, Frostbite, Snow-Clogged Vents).

Check the top **Sky Pill** anytime to see live timers, sky levels, and `(cycles/3)` evolution progress.

---

## 🪶 Mythical Birds, Roost Auras & Mythical Children

Plant the **🌳 Mythic Roost Tree** (`80💎`) and hatch up to **4 distinct Mythical Birds** in underground **🪺 Egg Incubators**:

| Egg | Parent Bird | Target | Passive Roost Aura | Upgraded Child |
| :--- | :--- | :--- | :--- | :--- |
| 🥈 Silver (`20💎`) | **Alicanto** | Coyotes | Auto-collects expiring Gold Boxes, Shards, Gifts & Treats | **Glint** *(shields pups vs Coyotes)* |
| 🥇 Gold (`60💎`) | **Caladrius** | Hawks | Free heal feather every 20s & Moon-charges Stone Fairy | **Sola** *(shields pups vs Hawks)* |
| 💎 Diamond (`80💎`) | **Huma** | Humans | Extends Larder time, trims Hearth CD & Royal Wards 2 buildings | **Zeph** *(shields pups vs Humans)* |
| 🔥 Mythic (`100💎`) | **Zhar-ptitsa** | Barn Owls | Regenerates Tree/Spire power & scares surface Ferrets | **Ember** *(shields pups vs any Predator)* |

* **👑 Crown of the Roost:** With all 4 birds perched, the Roost Tree distills `+1💎/60s`.
* **🔥 4-Bird Fusion:** During a Dark Witch Sky, all 4 birds fuse into a giant mythic bird that coils around the Witch for 12s to defeat her.
* **🐣 Mythical Children & Duty Switch:** Right-click the **Roost Tree** to upgrade each hatched bird (`50🌾 · 20🧱 · 25🪙 · 8💎`) and hatch its smaller Child:
  * **Attacking Buildings Ready (`>0` power/energy & unlocked):** **Children are active**—they swoop out and transform into protective shields around 3–4 surface pups (zero offense), while **Parents roost**.
  * **All Attacking Buildings Drained or Locked:** **Children return to roost**, and **Parents launch** to directly attack threats.

---

## ⌨️ Controls & Shortcuts

| Key / Input | Action |
| :--- | :--- |
| `A` / `S` / `D` | Dig / Flatten Mound / Pack Mound |
| `F` / `G` / `K` / `Z` | Nursery / Toilet / Hospital / Moss Chamber |
| `L` / `H` / `I` / `J` | Gilded Larder / Coterie Hearth / Prism-Shard Piercer / Auto-Digger |
| `T` / `R` / `Y` / `X` / `U` / `N` | Magical Tree / Lookout Spire / Condenser / Sun-Dial / Talisman / Thorn-Plug Gate |
| `1` / `2` / `3` | Hawk / Coyote / Human Alarm |
| `B` / `V` / `M` / `P` / `C` | Shelter Pups / Heal Sick Pups / Town Map / Pause / Field Guide Codex |
| **Drag & Drop** | Relocate rooms, surface structures, Talismans, Loam & Ancient Roots |
| **Right-Click / Long-Press** | Inspect, **Upgrade to Lv.2**, **Undug** empty tiles, or Remove (+50% refund) |

---

## 🗂️ Project Structure

```text
prairee/
├── index.html               # App shell, HUD, toolbars, modals & script loader
├── styles.css               # Responsive desktop/mobile UI & Era-specific HUD themes
├── manifest.json            # PWA manifest
└── js/
    ├── audio.js             # Web Audio procedural sound engine (alarms, storms, dew splash, magic)
    ├── state.js             # Game state, save/load persistence, Veteran Pup promotion
    ├── decrees.js           # Era 2–5 permanent Decree selection modal & hooks
    ├── upgrades.js          # Building Lv.2 upgrade economy, perks & ★2 badge rendering
    ├── era-exclusives.js    # 5 Era-exclusive threats, counter-buildings, visuals & retirement
    ├── tutorial.js          # Per-Era animated interactive tutorials with live resource checks
    ├── burrow.js            # Tunnel grid, airflow, flood physics, Trees & Spires
    ├── subterranean.js      # Hidden pockets (Loam, Roots, Amber, Aquifer) & drag-and-drop
    ├── simulation.js        # Main game loop, AI, predators, Witch cycle, Codex & Undug menus
    ├── sky-levels.js        # Special sky Lv.1–3 cycle progression & scaling tables
    ├── sky-pill.js          # Live sky cycle pill & 3-line upcoming forecast drawer
    ├── render-world.js      # Canvas world renderer, Era soil palettes & tutorial overlays
    ├── render-entities.js   # Prairie dogs (with Veteran scarves), predators & wildlife
    ├── hud.js               # Top/bottom HUD sync, Era tool gating & population pills
    ├── input-actions.js     # Pointer/keyboard input handling
    ├── ferret.js            # Black-Footed Ferret & Thorn-Plug Gates
    ├── larder.js            # Gilded Larder
    ├── hearth.js            # Coterie Hearth
    ├── synergies.js         # Underground room synergies
    ├── surface-synergies.js # Equinox Bridge
    ├── sundial.js           # Sun-Dial Beacon
    ├── condenser.js         # Starlight Condenser
    ├── prism.js             # Prism-Shard Piercer
    ├── starfall-sky.js      # Starfall / Meteor Shower event
    ├── halloween-sky.js     # All Hallows' Sky event
    ├── winter-sky.js        # Wintertide Solstice Sky event
    ├── fairy-brother-sky.js # Grace & Wrath Fairy Brother Sky
    ├── barn-owl.js          # Barn Owl & feather-lock system
    ├── mythic-avians.js     # Mythic Roost Tree, Incubators, 4 Birds & 4-Bird Fusion
    ├── mythic-children.js   # Glint, Sola, Zeph & Ember fledglings + Parent/Child duty switch
    └── main.js              # Canvas sizing, loop bootstrap & initialization

```

---

## 🚀 Running Locally

No build step or bundler is required—it runs directly in any modern browser:

1. Clone or open the `prairee` folder.
2. Open `index.html` directly in your browser, **or** serve it locally for full PWA support:
```bash
python3 -m http.server 8000

```


Then visit `http://localhost:8000`.
3. Progress auto-saves to `localStorage` (including Eras, Decrees, Veteran Pups, Building Levels, Sky Levels, and Mythical Birds + Children).

```

