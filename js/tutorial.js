// ============================================================================
// 3. INTERACTIVE & ANIMATED PER-ERA TUTORIAL SYSTEM
// ============================================================================
const ERA_TUTORIALS = {
  1: [
    {
      id: "chew_grass",
      title: "Era 1 · Chew Tall Grass for Sightlines",
      desc: "Tall grass hides sneaking coyotes! With ⛏️ Dig active, click the highlighted tall grass above your burrow to chew it short and earn 🌾 Food.",
      tool: "dig",
      view: "burrow",
    },
    {
      id: "hawk_alarm",
      title: "Era 1 · Sound a Predator Alarm!",
      desc: "A Hawk is gliding in! Press [1] or click 🦅 HAWK [1] in the bottom-right so your pups dive safely underground.",
      tool: null,
      view: "burrow",
      highlightSelector: '[data-alarm="hawk"]',
    },
    {
      id: "dig_pocket",
      title: "Era 1 · Dig & Unearth a Hidden Pocket",
      desc: "Each dry tunnel tile holds up to 10 sheltering pups. Click the shimmering dirt tile with ⛏️ Dig to unearth a hidden subterranean pocket (+🧱).",
      tool: "dig",
      view: "burrow",
    },
    {
      id: "pack_crater",
      title: "Era 1 · Pack a Lv.3 Crater & Bernoulli Airflow",
      desc: "Select ⛰️ Pack [D] and click your surface hole until it reaches Lv.3 CRATER (floodproof). Later, dig a 2nd Lv.1 hole for Bernoulli fresh air!",
      tool: "pack",
      view: "burrow",
      highlightSelector: '[data-tool="pack"]',
      ensureResources: { dirt: 10 },
    },
    {
      id: "era1_toilet",
      title: "Era 1 · Build a Toilet Room (Where & Why)",
      desc: "Place a 🚽 Toilet [G] in an empty dug tunnel below the surface—keep it away from Nurseries & Hospitals (odor penalty). It keeps hygiene at 100% and composts bonus 🌾 Food!",
      tool: "toilet",
      view: "burrow",
      highlightSelector: '[data-tool="toilet"]',
      ensureResources: { food: 16, dirt: 8 },
    },
    {
      id: "era1_nursery",
      title: "Era 1 · Build a Nursery Deep Underground",
      desc: "Pups are only born if you own a 🪺 Nursery [F] deep at 2m+ (rows 4–7). Leave 1 empty tunnel tile between Nurseries; each adds +9 pup capacity.",
      tool: "nursery",
      view: "burrow",
      highlightSelector: '[data-tool="nursery"]',
      ensureResources: { food: 20, dirt: 10 },
    },
    {
      id: "era1_hospital",
      title: "Era 1 · Build a Hospital for Rain Sickness",
      desc: "Place a 🏥 Hospital [K] in any empty dug tunnel below the surface (rows 1–3 pairs great with Moss later!). Each Hospital has 4 beds to cure rain-sick sheltered pups.",
      tool: "hospital",
      view: "burrow",
      highlightSelector: '[data-tool="hospital"]',
      ensureResources: { food: 20, dirt: 10 },
    },
    {
      id: "era1_dewbasin",
      title: "Era 1 Exclusive · Dew-Basin vs. Dust Crust",
      desc: "Dry-Spell Dust Crust bakes surface grass and slows foraging! Place a 🪣 Dew-Basin on open surface grass to splash water across 4 cols and dissolve the crust. Right-click it anytime to upgrade to Lv.2 or remove.",
      tool: "dewbasin",
      view: "burrow",
      highlightSelector: "#btn-dewbasin",
      ensureResources: { food: 18, dirt: 10 },
    },
  ],
  2: [
    {
      id: "era2_timberbrace",
      title: "Era 2 Exclusive · Timber Brace vs. Silt Cave-Ins",
      desc: "Welcome to Era 2 (Shadows Below)! Unsupported mid-depth tunnels can cave in. Select 🪵 Timber Brace and place it in an empty dug tunnel to reinforce a 3×3 zone around it.",
      tool: "timberbrace",
      view: "burrow",
      highlightSelector: "#btn-timberbrace",
      ensureResources: { food: 18, dirt: 12 },
    },
    {
      id: "ferret_gate",
      title: "Era 2 · Thorn-Plug Gate vs. Black-Footed Ferret",
      desc: "A practice Black-Footed Ferret is sniffing your Lv.1 hole! Place a 🌵 Thorn-Plug Gate [N] in the tunnel below it to block and repel the Ferret while pups & airflow pass freely.",
      tool: "thorngate",
      view: "burrow",
      highlightSelector: "#btn-thorngate",
      ensureResources: { food: 18, dirt: 10 },
    },
    {
      id: "undug_trap",
      title: "Era 2 · Undug & Dead-End Collapse",
      desc: "Right-click any empty tunnel tile and click 🧱 Undug to refill it with dirt—this seals Aquifers and collapses dead-ends behind Ferrets (+8🪙)!",
      tool: null,
      view: "burrow",
    },
    {
      id: "era2_larder",
      title: "Era 2 · Place a Gilded Larder (Underground Pantry)",
      desc: "1) Tap 🍯 Larder [L] below, then 2) click the glowing empty tunnel tile (best right next to a 🪺 Nursery for +20% faster births!). It feeds sheltered pups during storms & sealed burrows.",
      tool: "larder",
      view: "burrow",
      highlightSelector: "#btn-larder",
      ensureResources: { gold: 65, dirt: 14 },
    },
    {
      id: "era2_hearth",
      title: "Era 2 · Place a Coterie Hearth (Rows 1–4 Only)",
      desc: "1) Tap 🔥 Hearth [H], then 2) click the glowing tunnel in rows 1–4 (place beside your 🍯 Larder or 🏥 Hospital for a synergy bonus!). Click it anytime to stoke (6🌾) and keep 75–90% of pups cozy inside while vents stay open for O₂.",
      tool: "hearth",
      view: "burrow",
      highlightSelector: "#btn-hearth",
      ensureResources: { food: 50 },
    },
  ],
  3: [
    {
      id: "era3_groundingrod",
      title: "Era 3 Exclusive · Grounding Rod vs. Sky-Shear Static",
      desc: "Welcome to Era 3 (Arcane Skies)! High-altitude Sky-Shear Static scrambles surface structures. Select ⚡ Grounding Rod and place it on open grass to absorb surges for +6🪙 each!",
      tool: "groundingrod",
      view: "burrow",
      highlightSelector: "#btn-groundingrod",
      ensureResources: { food: 45, dirt: 16 },
    },
    {
      id: "era3_moss",
      title: "Era 3 · Plant a Moss Chamber Underground",
      desc: "Select 🌿 Moss [Z] and place it in an empty dug tunnel (rows 1–3). It trickles backup O₂ and slows stale air drain—pair it next to a Hospital for faster healing!",
      tool: "moss",
      view: "burrow",
      highlightSelector: "#btn-moss",
      ensureResources: { food: 24, dirt: 10 },
    },
    {
      id: "era3_tree",
      title: "Era 3 · Plant a Magical Tree on the Surface",
      desc: "Select 🌳 Tree and plant it on open surface grass. It charges during Purple Domes, boosts nearby grass growth, and zaps incoming predators!",
      tool: "tree",
      view: "burrow",
      highlightSelector: '[data-tool="tree"]',
      ensureResources: { food: 35, dirt: 12 },
    },
    {
      id: "era3_sundial",
      title: "Era 3 · Place a Sun-Dial Beacon on the Surface",
      desc: "Select ☀️ Sun-Dial [X] and place it on open surface grass. It generates 🌾 Food by day and shields nearby pups under its storm umbrella!",
      tool: "sundial",
      view: "burrow",
      highlightSelector: "#btn-sundial",
      ensureResources: { food: 45, dirt: 15 },
    },
    {
      id: "era3_condenser",
      title: "Era 3 · Place a Starlight Condenser (Equinox Bridge)",
      desc: "Select 🔭 Condenser [Y] and place it within 3 cols of your ☀️ Sun-Dial! It condenses 💎 Diamonds at Night & in Purple Domes, and links the Equinox Bridge at Dawn & Sunset.",
      tool: "condenser",
      view: "burrow",
      highlightSelector: "#btn-condenser",
      ensureResources: { food: 55, dirt: 18 },
    },
    {
      id: "era3_skypill_info",
      title: "Era 3 · Starfall & All Hallows' Forecast",
      desc: "Tap the top Sky Pill anytime to check incoming Starfall Meteor Showers, Purple Domes, and Halloween Skies.",
      tool: null,
      view: "burrow",
      highlightSelector: "#sky-cycle-pill",
      info: true,
    },
  ],
  4: [
    {
      id: "era4_ashscrubber",
      title: "Era 4 Exclusive · Ash-Scrubber vs. Cinder-Soot",
      desc: "Welcome to Era 4 (The Dark Eclipse)! Cinder-Soot settles on open holes and drains O₂. Select 🏮 Ash-Scrubber and place it in an empty Row 1 tunnel to scrub soot into +4🧱 Dirt!",
      tool: "ashscrubber",
      view: "burrow",
      highlightSelector: "#btn-ashscrubber",
      ensureResources: { food: 40, dirt: 14 },
    },
    {
      id: "talisman",
      title: "Era 4 · Talisman Book vs. Ghost Pups",
      desc: "When 10 pups fall, Dark Witch Sky summons Ghost Pups toward Nurseries. Place a 📕 Talisman [U] in an empty tunnel to banish Ghost Pups on contact.",
      tool: "talisman",
      view: "burrow",
      highlightSelector: '[data-tool="talisman"]',
      ensureResources: { food: 26, dirt: 10 },
    },
    {
      id: "era4_prism",
      title: "Era 4 · Build a Prism-Shard Piercer (3m Bottom Row)",
      desc: "Select 💎 Prism [I] and place it in a dug tunnel on the 3m bottom row. It fires crystal lances upward to pierce the Dark Witch and shoo Barn Owls!",
      tool: "prism",
      view: "burrow",
      highlightSelector: "#btn-prism",
      ensureResources: { food: 50, dirt: 18, diamonds: 4 },
    },
    {
      id: "era4_spire",
      title: "Era 4 · Erect a Stone Lookout Spire on the Surface",
      desc: "Select 🗼 Spire [R] and place it on open surface grass. It auto-sounds predator alarms and fires sentinel arrows! (Also shovel snowdrifts during Wintertide Skies.)",
      tool: "spire",
      view: "burrow",
      highlightSelector: "#btn-spire",
      ensureResources: { food: 75, dirt: 20 },
    },
  ],
  5: [
    {
      id: "era5_windanchor",
      title: "Era 5 Exclusive · Wind-Anchor vs. Updraft Turbulence",
      desc: "Welcome to Era 5 (Mythic Ascension)! Mythic wingbeats stir Updraft Turbulence. Select 🪁 Wind-Anchor and place it on open grass to calm gusts and protect surface drops!",
      tool: "windanchor",
      view: "burrow",
      highlightSelector: "#btn-windanchor",
      ensureResources: { food: 50, dirt: 20 },
    },
    {
      id: "era5_roost_tree",
      title: "Era 5 · Plant the Mythic Roost Tree",
      desc: "1) Tap 🌳 Roost Tree (80💎) below, then 2) click the glowing open grass zone on the surface. Perched Mythical Birds grant Passive Auras, Crown of the Roost (+1💎/60s), and 4-Bird Fusion!",
      tool: "roostTree",
      view: "burrow",
      highlightSelector: "#btn-roost-tree",
      ensureResources: { diamonds: 80 },
    },
    {
      id: "era5_incubator",
      title: "Era 5 · Place a Mythic Egg Incubator Underground",
      desc: "Select 🪺 Incubator and place it in an empty dug underground tunnel to hatch Mythical Birds that perch in your Roost Tree and defend the colony!",
      tool: "incubator",
      view: "burrow",
      highlightSelector: "#btn-incubator",
      ensureResources: { food: 40, dirt: 15 },
    },
  ],
};

function getCurrentEraTutorialSteps() {
  const era = (state && state.tutorial && state.tutorial.era) || (state && state.era) || 1;
  return ERA_TUTORIALS[era] || ERA_TUTORIALS[1];
}

function getTutorialStepCfg() {
  if (!state || !state.tutorial || !state.tutorial.active) return null;
  const steps = getCurrentEraTutorialSteps();
  return steps[state.tutorial.step] || null;
}

function getTutorialStepId() {
  const cfg = getTutorialStepCfg();
  return cfg ? cfg.id : null;
}

function clearTutorialHighlights() {
  document.querySelectorAll(".tutorial-pulse").forEach((el) => el.classList.remove("tutorial-pulse"));
}

function startEraTutorial(era, forceReplay = false) {
  if (!state) return;
  const targetEra = Math.max(1, Math.min(5, era || state.era || 1));
  if (!ERA_TUTORIALS[targetEra]) return;

  state.tutorial = state.tutorial || { active: false, era: targetEra, step: 0, completedEras: {} };
  state.tutorial.completedEras = state.tutorial.completedEras || {};
  if (!forceReplay && state.tutorial.completedEras[targetEra]) return;

  if (state.paused) {
    state.paused = false;
    if (typeof syncPauseUI === "function") syncPauseUI();
  }

  Object.assign(state.tutorial, {
    active: true,
    era: targetEra,
    step: 0,
    chewedCount: 0,
    alarmedCount: 0,
    dugCount: 0,
    pocketRevealed: false,
    pocketCell: null,
    ferretRepelled: false,
    undugCount: 0,
    eraBuilt: {},
    stepAnimAt: performance.now(),
  });

  if (typeof setGameView === "function") setGameView("burrow");
  if (typeof updateHUD === "function") updateHUD();
  updateTutorialUI();
}

function updateTutorialUI() {
  const banner = document.getElementById("tutorial-banner");
  clearTutorialHighlights();
  if (!banner) return;
  if (!state || !state.tutorial || !state.tutorial.active) {
    banner.classList.add("hidden");
    return;
  }

  const steps = getCurrentEraTutorialSteps();
  const stepIdx = state.tutorial.step;
  const cfg = steps[stepIdx];
  if (!cfg) {
    finishTutorial(true);
    return;
  }

  banner.classList.remove("hidden");
  banner.classList.remove("tut-slide-in");
  void banner.offsetWidth;
  banner.classList.add("tut-slide-in");

  // Animated progress bar inside banner
  let barWrap = document.getElementById("tut-progress-wrap");
  if (!barWrap) {
    barWrap = document.createElement("div");
    barWrap.id = "tut-progress-wrap";
    barWrap.style.cssText =
      "height:4px;width:100%;border-radius:99px;background:rgba(255,255,255,0.12);overflow:hidden;margin:4px 0 6px;";
    barWrap.innerHTML = `<div id="tut-progress-fill" style="height:100%;width:0%;background:linear-gradient(90deg,#fbbf24,#34d399);transition:width 0.35s ease;"></div>`;
    banner.insertBefore(barWrap, banner.children[1] || null);
  }
  const fill = document.getElementById("tut-progress-fill");
  if (fill) fill.style.width = `${Math.round(((stepIdx + 1) / steps.length) * 100)}%`;

  const eraNum = state.tutorial.era || state.era || 1;
  const stepBadge = document.getElementById("tut-step-badge");
  const titleEl = document.getElementById("tut-title");
  const descEl = document.getElementById("tut-desc");
  const nextBtn = document.getElementById("btn-tut-next");

  if (stepBadge) stepBadge.textContent = `✨ Era ${eraNum} Guide • Step ${stepIdx + 1}/${steps.length}`;
  if (titleEl) titleEl.textContent = cfg.title;
  if (descEl) {
    const actionCue = cfg.tool
      ? (state.tool === cfg.tool
          ? '<div style="margin-top:4px;font-size:11px;font-weight:800;color:#6ee7b7;">✓ Tool selected — click the glowing target on the map</div>'
          : '<div style="margin-top:4px;font-size:11px;font-weight:800;color:#fde047;">👆 Tap the pulsing tool button below first</div>')
      : "";
    descEl.innerHTML = cfg.desc + actionCue;
  }
  if (nextBtn) nextBtn.textContent = stepIdx === steps.length - 1 ? "Finish ✓" : "Next ➔";

  if (cfg.view && state.view !== cfg.view) setGameView(cfg.view);
  // Auto-advance if the player already owns this step's building (e.g. Tree 1/1)
  if (
    (cfg.id === "era3_tree" && (state.trees || []).length >= 1) ||
    (cfg.id === "era3_sundial" && (state.sundials || []).length >= 1) ||
    (cfg.id === "era3_condenser" && (state.condensers || []).length >= 1) ||
    (cfg.id === "era4_spire" && (state.spires || []).length >= 1) ||
    (cfg.id === "era5_roost_tree" && !!(state.roost && state.roost.tree))
  ) {
    setTimeout(() => {
      if (state && state.tutorial && state.tutorial.active && typeof checkTutorialProgress === "function") {
        checkTutorialProgress();
      }
    }, 150);
  }
  if (cfg.tool && state.tool !== cfg.tool) selectTool(cfg.tool);

  if (cfg.highlightSelector) {
    document.querySelectorAll(cfg.highlightSelector).forEach((el, i) => {
      el.classList.remove("hidden");
      el.classList.add("tutorial-pulse");
      if (i === 0 && typeof el.scrollIntoView === "function") {
        try {
          el.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
        } catch (err) {}
      }
    });
  }

  if (cfg.ensureResources && descEl) {
    const er = cfg.ensureResources;
    const missing = [];
    if (er.food && (state.food || 0) < er.food) missing.push(`${Math.ceil(er.food - (state.food || 0))}🌾`);
    if (er.dirt && (state.dirt || 0) < er.dirt) missing.push(`${Math.ceil(er.dirt - (state.dirt || 0))}🧱`);
    if (er.gold && (state.gold || 0) < er.gold) missing.push(`${Math.ceil(er.gold - (state.gold || 0))}🪙`);
    if (er.diamonds && (state.diamonds || 0) < er.diamonds) missing.push(`${Math.ceil(er.diamonds - (state.diamonds || 0))}💎`);
    if (missing.length > 0) {
      descEl.innerHTML = `${cfg.desc}<br><span style="color:#fbbf24;font-weight:800;">⚠️ Need ${missing.join(", ")} more — earn more resources to build it (or tap Next ➔).</span>`;
    }
  }

  // Interactive practice setups
  if (cfg.id === "hawk_alarm" && !state.predators.some((p) => p.species === "hawk" && !p.scared)) {
    spawnPredator("hawk", true);
  }
  if (cfg.id === "dig_pocket" && typeof ensureTutorialPocket === "function") {
    const cell = ensureTutorialPocket();
    if (cell) state.tutorial.pocketCell = cell;
  }
  if (cfg.id === "era1_dewbasin" && typeof triggerPracticeEraThreat === "function") triggerPracticeEraThreat(1);
  if (cfg.id === "era3_groundingrod" && typeof triggerPracticeEraThreat === "function") triggerPracticeEraThreat(3);
  if (cfg.id === "era4_ashscrubber" && typeof triggerPracticeEraThreat === "function") triggerPracticeEraThreat(4);
  if (cfg.id === "era5_windanchor" && typeof triggerPracticeEraThreat === "function") triggerPracticeEraThreat(5);

  if (cfg.id === "ferret_gate" && typeof spawnPracticeFerret === "function") {
    if (!state.ferret || !state.ferret.isPractice) spawnPracticeFerret();
  } else if (state.ferret && state.ferret.isPractice) {
    state.ferret = null;
  }
}

function advanceTutorialStep(toastMsg) {
  if (!state || !state.tutorial || !state.tutorial.active) return;
  const steps = getCurrentEraTutorialSteps();
  state.tutorial.step += 1;
  state.tutorial.stepAnimAt = performance.now();
  if (typeof sfx !== "undefined" && sfx.playBuild) sfx.playBuild();
  if (toastMsg) {
    addPopup(toastMsg, layout.width * 0.5, layout.surfaceHeight - 18, "#6ee7b7");
  }
  if (state.tutorial.step >= steps.length) {
    finishTutorial(true);
  } else {
    updateTutorialUI();
  }
}

function checkTutorialProgress() {
  if (!state || !state.tutorial || !state.tutorial.active) return;
  const id = getTutorialStepId();
  const built = state.tutorial.eraBuilt || {};

  if (id === "chew_grass" && state.tutorial.chewedCount >= 1) {
    advanceTutorialStep("✅ Sightlines cleared!");
  } else if (id === "hawk_alarm" && state.tutorial.alarmedCount >= 1) {
    advanceTutorialStep("✅ Pups dived to safety!");
  } else if (id === "dig_pocket" && (state.tutorial.pocketRevealed || state.tutorial.dugCount >= 1)) {
    advanceTutorialStep("✅ Hidden pocket unearthed!");
  } else if (id === "pack_crater" && state.entrances.some((e) => e.level >= 3)) {
    advanceTutorialStep("✅ Lv.3 Crater Mound packed!");
  } else if (id === "era1_toilet" && getRoomCounts(true).toilet >= 1) {
    advanceTutorialStep("✅ Toilet Room built!");
  } else if (id === "era1_nursery" && getRoomCounts(true).nursery >= 1) {
    advanceTutorialStep("✅ Deep Nursery ready!");
  } else if (id === "era1_hospital" && getRoomCounts(true).hospital >= 1) {
    advanceTutorialStep("✅ Hospital built!");
  } else if (id === "era1_dewbasin" && built.dewbasin) {
    advanceTutorialStep("✅ Dew-Basin dissolving Dust Crust!");
  } else if (id === "era2_timberbrace" && built.timberbrace) {
    advanceTutorialStep("✅ 3×3 tunnel zone reinforced!");
  } else if (id === "ferret_gate" && state.tutorial.ferretRepelled) {
    advanceTutorialStep("✅ Thorn-Plug Gate repelled the Ferret!");
  } else if (id === "undug_trap" && (state.tutorial.undugCount || 0) >= 1) {
    advanceTutorialStep("✅ Tunnel refilled with Undug!");
  } else if (id === "era3_groundingrod" && built.groundingrod) {
    advanceTutorialStep("✅ Grounding Rod absorbing static!");
  } else if (id === "era4_ashscrubber" && built.ashscrubber) {
    advanceTutorialStep("✅ Ash-Scrubber filtering Cinder-Soot!");
  } else if (id === "talisman" && state.talismans && state.talismans.some((row) => row.some(Boolean))) {
    advanceTutorialStep("✅ Talisman Book ward placed!");
  } else if (id === "era2_larder" && (state.larders || []).length >= 1) {
    advanceTutorialStep("✅ Gilded Larder built!");
  } else if (id === "era2_hearth" && !!state.hearth) {
    advanceTutorialStep("✅ Coterie Hearth lit!");
  } else if (id === "era3_moss" && getRoomCounts(true).moss >= 1) {
    advanceTutorialStep("✅ Moss Chamber planted!");
  } else if (id === "era3_tree" && (state.trees || []).length >= 1) {
    advanceTutorialStep("✅ Magical Tree planted!");
  } else if (id === "era3_sundial" && (state.sundials || []).length >= 1) {
    advanceTutorialStep("✅ Sun-Dial Beacon placed!");
  } else if (id === "era3_condenser" && (state.condensers || []).length >= 1) {
    advanceTutorialStep("✅ Starlight Condenser linked!");
  } else if (id === "era4_prism" && (state.prisms || []).length >= 1) {
    advanceTutorialStep("✅ Prism-Shard Piercer armed!");
  } else if (id === "era4_spire" && (state.spires || []).length >= 1) {
    advanceTutorialStep("✅ Lookout Spire erected!");
  } else if (id === "era5_windanchor" && built.windanchor) {
    advanceTutorialStep("✅ Wind-Anchor calming Updrafts!");
  } else if (id === "era5_roost_tree" && !!(state.roost && state.roost.tree)) {
    advanceTutorialStep("✅ Mythic Roost Tree planted!");
  } else if (id === "era5_incubator" && ((state.roost && state.roost.incubators) || []).length >= 1) {
    advanceTutorialStep("✅ Egg Incubator placed!");
  }
}

function finishTutorial(completed = false) {
  if (!state || !state.tutorial) return;
  const eraDone = state.tutorial.era || state.era || 1;
  state.tutorial.active = false;
  state.tutorial.completedEras = state.tutorial.completedEras || {};
  state.tutorial.completedEras[eraDone] = true;
  if (state.ferret && state.ferret.isPractice) state.ferret = null;
  clearTutorialHighlights();
  document.getElementById("tutorial-banner")?.classList.add("hidden");
  syncPauseUI();
  if (completed) {
    sfx.playMilestone();
    setGameView("burrow");
    addPopup(`🎉 Era ${eraDone} Training Complete!`, layout.width * 0.5, layout.surfaceHeight - 16, "#fde047");
  }
}

function startTutorialReplay() {
  if (!state) return;
  startEraTutorial(state.era || 1, true);
}

// ============================================================================
// ANIMATED ON-CANVAS TUTORIAL OVERLAY (Bouncing Arrows, Ripples & Zone Previews)
// ============================================================================
function drawAnimatedTutorialOverlay(W, H) {
  if (!state || !state.tutorial || !state.tutorial.active) return;
  const id = getTutorialStepId();
  if (!id) return;

  const now = performance.now() / 1000;
  const pulse = 0.55 + 0.45 * Math.sin(now * 5.5);
  const bounce = Math.sin(now * 6.5) * 6;
  const ripple = (now * 0.9) % 1;

  function drawAnimatedBeacon(cx, cy, boxW, boxH, label, color = "#fde047", show3x3 = false) {
    ctx.save();

    // Optional 3x3 reinforcement zone preview (for Timber Brace)
    if (show3x3) {
      ctx.fillStyle = "rgba(110, 231, 183, 0.14)";
      ctx.strokeStyle = "rgba(110, 231, 183, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.fillRect(cx - layout.tileW * 1.5, cy - layout.tileH * 1.5, layout.tileW * 3, layout.tileH * 3);
      ctx.strokeRect(cx - layout.tileW * 1.5, cy - layout.tileH * 1.5, layout.tileW * 3, layout.tileH * 3);
      ctx.setLineDash([]);
    }

    // Expanding target ripple ring
    ctx.strokeStyle = color;
    ctx.globalAlpha = (1 - ripple) * 0.75;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 10 + ripple * 26, 0, Math.PI * 2);
    ctx.stroke();

    // Marching dashed highlight box
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.fillStyle = color === "#fde047" ? `rgba(253, 224, 71, ${0.16 * pulse})` : `rgba(110, 231, 183, ${0.16 * pulse})`;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 4]);
    ctx.lineDashOffset = -now * 26;
    ctx.beginPath();
    ctx.roundRect(cx - boxW * 0.5, cy - boxH * 0.5, boxW, boxH, 7);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);

    // Bouncing downward pointer arrow + pill label above target
    const arrowY = cy - boxH * 0.5 - 10 + bounce;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx, arrowY + 8);
    ctx.lineTo(cx - 7, arrowY - 2);
    ctx.lineTo(cx + 7, arrowY - 2);
    ctx.closePath();
    ctx.fill();

    ctx.font = "900 10px Nunito, sans-serif";
    const lw = ctx.measureText(label).width + 14;
    ctx.fillStyle = "rgba(18, 14, 11, 0.92)";
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(cx - lw * 0.5, arrowY - 22, lw, 17, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, cx, arrowY - 13.5);
    ctx.restore();
  }

  // Check if an underground tile is truly free (rooms, talismans, Era exclusives, etc.)
  const isTileCompletelyFree = (r, c) => {
    if (r < 1 || r >= ROWS || c < 0 || c >= COLS) return false;
    if (state.grid?.[r]?.[c] !== 1) return false;
    if (state.rooms?.[r]?.[c]) return false;
    if (state.talismans?.[r]?.[c]) return false;
    if (typeof isDugTileOccupied === "function" && isDugTileOccupied(r, c)) return false;
    if (state.hearth && state.hearth.r === r && state.hearth.c === c) return false;
    if ((state.prisms || []).some((p) => p && p.r === r && p.c === c)) return false;
    const ex = state.eraExclusives;
    if (ex) {
      if ((ex.timberBraces || []).some((b) => b && b.r === r && b.c === c)) return false;
      if ((ex.ashScrubbers || []).some((b) => b && b.r === r && b.c === c)) return false;
    }
    return true;
  };

  // Preferred corner/zone anchor per step so tutorials spread across the burrow
  const STEP_ANCHORS = {
    // Era 1
    era1_toilet:       { r: 1,        c: COLS - 2 }, // Top-Right
    era1_nursery:      { r: ROWS - 2, c: 2 },        // Bottom-Left
    era1_hospital:     { r: 2,        c: Math.floor(COLS * 0.5) }, // Upper-Center
    era1_dewbasin:     { c: Math.floor(COLS * 0.25) }, // Left-Center surface
    // Era 2
    era2_timberbrace:  { r: 3,        c: Math.floor(COLS * 0.5) }, // Mid-Center
    era2_larder:       { r: ROWS - 3, c: COLS - 3 }, // Lower-Right
    era2_hearth:       { r: 2,        c: 2 },        // Upper-Left
    undug_trap:        { r: ROWS - 1, c: COLS - 2 }, // Bottom-Right
    // Era 3
    era3_groundingrod: { c: COLS - 3 },              // Far-Right surface
    era3_moss:         { r: 2,        c: COLS - 3 }, // Upper-Right
    era3_tree:         { c: 2 },                     // Far-Left surface
    era3_sundial:      { c: Math.floor(COLS * 0.65) }, // Right-Center surface
    era3_condenser:    { c: Math.floor(COLS * 0.5) },  // Center surface (or near Sun-Dial)
    // Era 4
    era4_ashscrubber:  { r: 1,        c: COLS - 3 }, // Top-Right Row 1
    talisman:          { r: 2,        c: Math.floor(COLS * 0.5) }, // Upper-Center
    era4_prism:        { r: ROWS - 1, c: Math.floor(COLS * 0.72) }, // Bottom-Right 3m
    era4_spire:        { c: Math.floor(COLS * 0.3) }, // Left-Center surface
    // Era 5
    era5_windanchor:   { c: COLS - 4 },              // Right surface
    era5_roost_tree:   { c: Math.floor(COLS * 0.5) }, // Center surface
    era5_incubator:    { r: ROWS - 2, c: COLS - 3 }, // Bottom-Right
  };

  const pickNearestToAnchor = (candidates, stepId) => {
    if (!candidates.length) return null;
    const anchor = STEP_ANCHORS[stepId] || { r: 2, c: Math.floor(COLS * 0.5) };
    candidates.sort((a, b) => {
      const da = Math.hypot((a.r - (anchor.r ?? 2)) * 1.3, a.c - (anchor.c ?? 10));
      const db = Math.hypot((b.r - (anchor.r ?? 2)) * 1.3, b.c - (anchor.c ?? 10));
      return da - db;
    });
    return candidates[0];
  };

  const getSurfaceObstacles = () => [
    ...(state.entrances || []).map((e) => e.col),
    ...(state.trees || []).map((o) => o.x),
    ...(state.sundials || []).map((o) => o.x),
    ...(state.condensers || []).map((o) => o.x),
    ...(state.spires || []).map((o) => o.x),
    ...(state.roost && state.roost.tree ? [state.roost.tree.x] : []),
    ...(state.fairyStatue ? [state.fairyStatue.x] : []),
    ...((state.eraExclusives && state.eraExclusives.groundingRods) || []).map((o) => o.col),
    ...((state.eraExclusives && state.eraExclusives.dewBasins) || []).map((o) => o.col),
    ...((state.eraExclusives && state.eraExclusives.windAnchors) || []).map((o) => o.col),
  ];

  const isValidSurfaceCol = (c, minGap = 2) => {
    if (c < 1 || c >= COLS - 1) return false;
    if (state.grid[0][c] !== 0) return false;
    return !getSurfaceObstacles().some((oc) => Math.abs(oc - (c + 0.5)) < minGap);
  };

  const pickSurfaceCol = (stepId, customValidator = null) => {
    const anchorC = (STEP_ANCHORS[stepId] && STEP_ANCHORS[stepId].c) ?? Math.floor(COLS * 0.5);
    const obs = getSurfaceObstacles();
    const minGap = stepId === "era5_roost_tree" ? 2.4 : 2;
    const cols = [];
    for (let c = 1; c < COLS - 1; c++) {
      if (customValidator ? customValidator(c) : isValidSurfaceCol(c, minGap)) cols.push(c);
    }
    // Fallback to standard gap if surface is very crowded
    if (!cols.length && !customValidator && minGap > 2) {
      for (let c = 1; c < COLS - 1; c++) {
        if (isValidSurfaceCol(c, 1.8)) cols.push(c);
      }
    }
    if (!cols.length) return -1;
    // Prefer the most open spot (largest clearance from obstacles), with anchor as tie-breaker
    const minClearance = (c) => obs.length ? Math.min(...obs.map((o) => Math.abs(o - (c + 0.5)))) : 10;
    cols.sort((a, b) => {
      const ca = Math.min(4, minClearance(a));
      const cb = Math.min(4, minClearance(b));
      if (Math.abs(cb - ca) > 0.4) return cb - ca;
      return Math.abs(a - anchorC) - Math.abs(b - anchorC);
    });
    return cols[0];
  };

  if (id === "chew_grass") {
    let col = 10;
    for (let c = 0; c < COLS; c++) {
      if (state.grass[c].height > 0.5 && !state.entrances.some((e) => e.col === c)) {
        col = c;
        break;
      }
    }
    drawAnimatedBeacon(layout.gridLeft + (col + 0.5) * layout.tileW, layout.surfaceHeight - 18, layout.tileW + 4, 34, "CLICK GRASS", "#fde047");
  } else if (id === "dig_pocket") {
    const pc = state.tutorial.pocketCell;
    const r = pc ? pc.r : 2;
    const c = pc ? pc.c : 5;
    drawAnimatedBeacon(layout.gridLeft + (c + 0.5) * layout.tileW, layout.gridTop + (r + 0.5) * layout.tileH, layout.tileW - 2, layout.tileH - 2, "DIG SHIMMER", "#fde047");
  } else if (id === "pack_crater") {
    const ent = state.entrances.find((e) => e.level < 3) || state.entrances[0];
    if (ent) {
      drawAnimatedBeacon(layout.gridLeft + (ent.col + 0.5) * layout.tileW, layout.surfaceHeight - 16, layout.tileW + 8, 38, "PACK TO Lv.3", "#fde047");
    }
  } else if (id === "era1_toilet" || id === "era1_hospital") {
    const cands = [];
    for (let r = 1; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (isTileCompletelyFree(r, c)) cands.push({ r, c });
      }
    }
    const pick = pickNearestToAnchor(cands, id);
    if (pick) {
      drawAnimatedBeacon(layout.gridLeft + (pick.c + 0.5) * layout.tileW, layout.gridTop + (pick.r + 0.5) * layout.tileH, layout.tileW - 2, layout.tileH - 2, id === "era1_toilet" ? "PLACE 🚽 TOILET" : "PLACE 🏥 HOSPITAL", "#6ee7b7");
    }
  } else if (id === "era1_nursery") {
    const cands = [];
    for (let r = 4; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (isTileCompletelyFree(r, c) && typeof roomPlacementValid === "function" && roomPlacementValid("nursery", r, c)) {
          cands.push({ r, c });
        }
      }
    }
    const pick = pickNearestToAnchor(cands, id);
    if (pick) {
      drawAnimatedBeacon(layout.gridLeft + (pick.c + 0.5) * layout.tileW, layout.gridTop + (pick.r + 0.5) * layout.tileH, layout.tileW - 2, layout.tileH - 2, "PLACE 🪺 NURSERY (2m+)", "#fde047");
    }
  } else if (id === "era1_dewbasin" || id === "era3_groundingrod" || id === "era5_windanchor") {
    const col = pickSurfaceCol(id, (c) => typeof eraToolValidAt === "function" && eraToolValidAt(state.tool, 0, c, true));
    const lbl = id === "era1_dewbasin" ? "PLACE 🪣 DEW-BASIN" : id === "era3_groundingrod" ? "PLACE ⚡ ROD" : "PLACE 🪁 ANCHOR";
    if (col !== -1) {
      drawAnimatedBeacon(layout.gridLeft + (col + 0.5) * layout.tileW, layout.surfaceHeight - 16, layout.tileW + 4, 34, lbl, "#6ee7b7");
    }
  } else if (id === "era2_timberbrace") {
    const cands = [];
    for (let r = 1; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (isTileCompletelyFree(r, c) && typeof eraToolValidAt === "function" && eraToolValidAt("timberbrace", r, c, false)) {
          cands.push({ r, c });
        }
      }
    }
    const pick = pickNearestToAnchor(cands, id);
    if (pick) {
      drawAnimatedBeacon(layout.gridLeft + (pick.c + 0.5) * layout.tileW, layout.gridTop + (pick.r + 0.5) * layout.tileH, layout.tileW - 2, layout.tileH - 2, "PLACE 🪵 BRACE", "#6ee7b7", true);
    }
  } else if (id === "era4_ashscrubber") {
    const cands = [];
    for (let c = 0; c < COLS; c++) {
      if (isTileCompletelyFree(1, c) && typeof eraToolValidAt === "function" && eraToolValidAt("ashscrubber", 1, c, false)) {
        cands.push({ r: 1, c });
      }
    }
    const pick = pickNearestToAnchor(cands, id);
    if (pick) {
      drawAnimatedBeacon(layout.gridLeft + (pick.c + 0.5) * layout.tileW, layout.gridTop + 1.5 * layout.tileH, layout.tileW - 2, layout.tileH - 2, "PLACE 🏮 SCRUBBER", "#6ee7b7");
    }
  } else if (id === "ferret_gate") {
    const targetCol = state.ferret ? state.ferret.entryCol : state.entrances[0]?.col ?? 6;
    for (let r = 1; r < ROWS; r++) {
      if (isTileCompletelyFree(r, targetCol) && typeof thornGateDropValid === "function" && thornGateDropValid(r, targetCol)) {
        drawAnimatedBeacon(layout.gridLeft + (targetCol + 0.5) * layout.tileW, layout.gridTop + (r + 0.5) * layout.tileH, layout.tileW - 2, layout.tileH - 2, "PLACE 🌵 GATE", "#6ee7b7");
        return;
      }
    }
  } else if (id === "undug_trap") {
    const cands = [];
    for (let r = 1; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (isTileCompletelyFree(r, c) && typeof wouldOrphanTunnels === "function" && !wouldOrphanTunnels(r, c)) {
          cands.push({ r, c });
        }
      }
    }
    const pick = pickNearestToAnchor(cands, id);
    if (pick) {
      drawAnimatedBeacon(layout.gridLeft + (pick.c + 0.5) * layout.tileW, layout.gridTop + (pick.r + 0.5) * layout.tileH, layout.tileW - 2, layout.tileH - 2, "RIGHT-CLICK → UNDUG", "#fde047");
    }
  } else if (id === "era2_larder" || id === "era2_hearth") {
    const isHearth = id === "era2_hearth";
    const maxR = isHearth ? Math.min(5, ROWS) : ROWS;
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    const synCands = [];
    const anyCands = [];

    for (let r = 1; r < maxR; r++) {
      for (let c = 0; c < COLS; c++) {
        if (!isTileCompletelyFree(r, c)) continue;
        anyCands.push({ r, c });
        const hasSyn = dirs.some(([dr, dc]) => {
          const nr = r + dr, nc = c + dc;
          if (nr < 1 || nr >= ROWS || nc < 0 || nc >= COLS) return false;
          if (isHearth) {
            return (state.larders || []).some((l) => l && l.r === nr && l.c === nc) || state.rooms[nr][nc] === "hospital";
          }
          return state.rooms[nr][nc] === "nursery";
        });
        if (hasSyn) synCands.push({ r, c });
      }
    }

    const pick = pickNearestToAnchor(synCands.length ? synCands : anyCands, id);
    if (pick) {
      const lbl = synCands.length
        ? (isHearth ? "PLACE 🔥 HEARTH (SYNERGY!)" : "PLACE 🍯 LARDER (SYNERGY!)")
        : (isHearth ? "PLACE 🔥 HEARTH (ROWS 1–4)" : "PLACE 🍯 LARDER");
      drawAnimatedBeacon(layout.gridLeft + (pick.c + 0.5) * layout.tileW, layout.gridTop + (pick.r + 0.5) * layout.tileH, layout.tileW - 2, layout.tileH - 2, lbl, "#fde047");
    } else {
      for (let r = 1; r < maxR; r++) {
        for (let c = 1; c < COLS - 1; c++) {
          if (state.grid[r][c] === 0 && typeof hasAdjacentTunnel === "function" && hasAdjacentTunnel(r, c)) {
            drawAnimatedBeacon(layout.gridLeft + (c + 0.5) * layout.tileW, layout.gridTop + (r + 0.5) * layout.tileH, layout.tileW - 2, layout.tileH - 2, isHearth ? "DIG IN ROWS 1–4 FIRST ⛏️" : "DIG A TUNNEL FIRST ⛏️", "#fb923c");
            return;
          }
        }
      }
    }
  } else if (id === "era3_moss" || id === "era5_incubator") {
    const lblMap = { era3_moss: "PLACE 🌿 MOSS", era5_incubator: "PLACE 🪺 INCUBATOR" };
    const maxR = id === "era3_moss" ? Math.min(4, ROWS) : ROWS;
    const cands = [];
    for (let r = 1; r < maxR; r++) {
      for (let c = 0; c < COLS; c++) {
        if (isTileCompletelyFree(r, c)) cands.push({ r, c });
      }
    }
    const pick = pickNearestToAnchor(cands, id);
    if (pick) {
      drawAnimatedBeacon(layout.gridLeft + (pick.c + 0.5) * layout.tileW, layout.gridTop + (pick.r + 0.5) * layout.tileH, layout.tileW - 2, layout.tileH - 2, lblMap[id], "#6ee7b7");
    }
  } else if (id === "era4_prism") {
    const br = ROWS - 1;
    const cands = [];
    for (let c = 0; c < COLS; c++) {
      if (isTileCompletelyFree(br, c)) cands.push({ r: br, c });
    }
    const pick = pickNearestToAnchor(cands, id);
    if (pick) {
      drawAnimatedBeacon(layout.gridLeft + (pick.c + 0.5) * layout.tileW, layout.gridTop + (pick.r + 0.5) * layout.tileH, layout.tileW - 2, layout.tileH - 2, "PLACE 💎 PRISM (3m)", "#fde047");
    }
  } else if (id === "era3_tree" || id === "era3_sundial" || id === "era3_condenser" || id === "era4_spire" || id === "era5_roost_tree") {
    const lblMap = { era3_tree: "PLANT 🌳 TREE", era3_sundial: "PLACE ☀️ SUN-DIAL", era3_condenser: "PLACE 🔭 CONDENSER", era4_spire: "PLACE 🗼 SPIRE", era5_roost_tree: "PLANT 🌳 ROOST TREE" };
    let col = -1;
    if (id === "era3_condenser" && state.sundials && state.sundials.length > 0) {
      const sdCol = Math.round(state.sundials[0].x);
      for (const off of [2, -2, 3, -3]) {
        if (isValidSurfaceCol(sdCol + off)) { col = sdCol + off; break; }
      }
    }
    if (col === -1) col = pickSurfaceCol(id);
    if (col !== -1) {
      const isRoost = id === "era5_roost_tree";
      const bw = isRoost ? Math.max(layout.tileW * 1.7, 68) : layout.tileW + 6;
      const bh = isRoost ? 58 : 38;
      const by = layout.surfaceHeight - bh * 0.5;
      drawAnimatedBeacon(layout.gridLeft + (col + 0.5) * layout.tileW, by, bw, bh, lblMap[id], "#fde047");
    }
  } else if (id === "talisman") {
    let pick = null;
    let label = "PLACE 📕 TALISMAN";

    // 1. Prefer a free tunnel tile directly on the Ghost Pup path leading into a Nursery
    const nurseries = typeof getNurseryTargets === "function" ? getNurseryTargets() : [];
    const entrances = (state.entrances || []).filter((e) => !e.plugged);
    const entryPool = entrances.length ? entrances : (state.entrances || []);

    if (nurseries.length && entryPool.length && typeof findTunnelPathToNursery === "function") {
      for (const n of nurseries) {
        const sortedEnts = [...entryPool].sort((a, b) => Math.abs(a.col - n.c) - Math.abs(b.col - n.c));
        for (const ent of sortedEnts) {
          const path = findTunnelPathToNursery(ent.col, n.r, n.c);
          if (!path || path.length < 2) continue;
          // Walk backward from the tile right before the Nursery to find the closest free choke-point
          for (let i = path.length - 2; i >= 1; i--) {
            if (isTileCompletelyFree(path[i].r, path[i].c)) {
              pick = path[i];
              label = "PLACE 📕 TALISMAN (NURSERY PATH)";
              break;
            }
          }
          if (pick) break;
        }
        if (pick) break;
      }
    }

    // 2. Fallback: free tunnel tile closest to a Nursery (or standard anchor)
    if (!pick) {
      const cands = [];
      for (let r = 1; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (isTileCompletelyFree(r, c)) cands.push({ r, c });
        }
      }
      if (nurseries.length && cands.length) {
        const n = nurseries[0];
        cands.sort((a, b) => Math.hypot(a.r - (n.r - 1), a.c - n.c) - Math.hypot(b.r - (n.r - 1), b.c - n.c));
        pick = cands[0];
      } else {
        pick = pickNearestToAnchor(cands, id);
      }
    }

    if (pick) {
      drawAnimatedBeacon(layout.gridLeft + (pick.c + 0.5) * layout.tileW, layout.gridTop + (pick.r + 0.5) * layout.tileH, layout.tileW - 2, layout.tileH - 2, label, "#fde047");
    }
  }
}

window.startEraTutorial = startEraTutorial;
window.drawAnimatedTutorialOverlay = drawAnimatedTutorialOverlay;