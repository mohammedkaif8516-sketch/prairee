// ============================================================================
    // 3. INTERACTIVE STEP-BY-STEP TUTORIAL SYSTEM (ID-Based)
    // ============================================================================
    const TUTORIAL_STEPS = [
      {
        id: 'chew_grass',
        title: 'Chew Tall Grass for Sightlines',
        desc: 'Tall grass hides sneaking coyotes! With ⛏️ Dig active, click on the tall green grass blades above your burrow to chew them short and earn 🌾 Food.',
        tool: 'dig',
        view: 'burrow'
      },
      {
        id: 'hawk_alarm',
        title: 'Sound a Predator Alarm!',
        desc: 'Pups stay outside until you warn them! A Hawk is gliding in—press [1] or click 🦅 HAWK [1] in the bottom-right so your pups dive safely underground.',
        tool: null,
        view: 'burrow',
        highlightSelector: '[data-alarm="hawk"]'
      },
      {
        id: 'dig_pocket',
        title: 'Dig Underground & Spot Hidden Pockets',
        desc: 'Each dry tunnel holds up to 10 pups. Spot the shimmering dirt square next to your tunnel and click it with ⛏️ Dig to unearth a hidden subterranean pocket (+2🧱).',
        tool: 'dig',
        view: 'burrow'
      },
      {
        id: 'inspect_pocket',
        title: 'Double Right-Click to Inspect Discoveries',
        desc: 'Right-click your unearthed pocket tile once to see 🧱 Undug, then right-click a second time (or long-press on touch) to inspect its effect or clear it for food.',
        tool: null,
        view: 'burrow'
      },
      {
        id: 'pack_crater',
        title: 'Pack a Floodproof Crater Mound',
        desc: 'Rainstorms flood flat holes! Select ⛰️ Pack [D] and click your entrance hole at the surface until it reaches Lv.3 CRATER.',
        tool: 'pack',
        view: 'burrow',
        highlightSelector: '[data-tool="pack"]'
      },
      {
        id: 'bernoulli',
        title: 'Create Bernoulli Airflow',
        desc: 'Air goes stale with one door! Dig sideways and up to break open a 2nd surface hole at Lv.1—wind will pull fresh O₂ straight through your burrow.',
        tool: 'dig',
        view: 'burrow'
      },
      {
        id: 'toilet',
        title: 'Build a Toilet Room',
        desc: 'Select 🚽 Toilet [G] and click an empty dug tunnel (away from Nurseries/Hospitals) to keep burrow hygiene at 100% and compost bonus food.',
        tool: 'toilet',
        view: 'burrow',
        highlightSelector: '[data-tool="toilet"]',
        ensureResources: { food: 16, dirt: 8 }
      },
      {
        id: 'nursery',
        title: 'Grow Your Coterie with a Nursery',
        desc: 'Pups are born only if you own a 🪺 Nursery [F] deep at 2m+ (rows 4–7). Leave at least 1 empty tunnel tile between Nurseries.',
        tool: 'nursery',
        view: 'burrow',
        highlightSelector: '[data-tool="nursery"]',
        ensureResources: { food: 20, dirt: 10 }
      },
      {
        id: 'hospital',
        title: 'Build a Hospital',
        desc: 'Each 🏥 Hospital [K] has 4 treatment beds and cures sick sheltered pups. Build one in an empty dug tunnel (rows 1–3 makes pairing with Moss easy!).',
        tool: 'hospital',
        view: 'burrow',
        highlightSelector: '[data-tool="hospital"]',
        ensureResources: { food: 20, dirt: 10 }
      },
      {
        id: 'synergy',
        title: 'Drag-to-Move & Room Adjacency Synergy',
        desc: 'Build a 🌿 Moss Chamber [Z] (rows 1–3, away from Toilets) next to your 🏥 Hospital—or drag your Hospital onto a tunnel beside it—to link Purified Spores (2🌾 heal, +25% faster)!',
        tool: 'moss',
        view: 'burrow',
        highlightSelector: '[data-tool="moss"]',
        ensureResources: { food: 24, dirt: 12, diamonds: 4 }
      },
      {
        id: 'talisman',
        title: 'Place a Talisman Book Ward',
        desc: 'If 10 pups die, a Dark Witch Sky summons Ghost Pups toward your Nurseries. Place a 📕 Talisman [U] in an empty tunnel to banish a Ghost Pup on contact.',
        tool: 'talisman',
        view: 'burrow',
        highlightSelector: '[data-tool="talisman"]',
        ensureResources: { food: 24, dirt: 10 }
      },
      {
        id: 'ferret_gate',
        title: 'Thorn-Plug Gate vs. Black-Footed Ferret',
        desc: 'A practice Black-Footed Ferret is sniffing your Lv.1 hole! Place a 🌵 Thorn-Plug Gate [N] in the tunnel below it to block and repel the Ferret while pups & airflow pass freely.',
        tool: 'thorngate',
        view: 'burrow',
        highlightSelector: '#btn-thorngate',
        ensureResources: { food: 18, dirt: 10 }
      },
      {
        id: 'undug_trap',
        title: 'Undug & Dead-End Collapse Strategy',
        desc: 'Right-click an empty tunnel tile and click 🧱 Undug to refill it with dirt—this seals breached Aquifers and collapses empty dead-ends behind Ferrets to trap them (+8🪙)!',
        tool: null,
        view: 'burrow'
      },
      {
        id: 'shelter',
        title: 'Send Pups Inside When a Storm Hits',
        desc: 'When rain starts, press [B] or tap 🏠 SHELTER. Pups spread across dry tunnel tiles (10/tile); if tunnels fill up, excess pups stay exposed outside.',
        tool: null,
        view: 'burrow',
        highlightSelector: '#btn-shelter'
      },
      {
        id: 'flood_info',
        title: 'Floods & Defences',
        desc: 'Water rises from the bottom, taking submerged rooms offline (except 🪵 Ancient Roots tiles). Lv.3 craters block rain completely, Mud-Plug (Dig on Lv.1–2 hole) stops storm leaks, and empty bottom tunnels act as sumps.',
        tool: 'dig',
        view: 'burrow',
        info: true
      },
      {
        id: 'sky_ledger',
        title: 'Reading the Sky Pill & Spending Ledger',
        desc: 'Watch the top Sky Pill for Dawn → Day → Sunset → Night countdowns and incoming storms/special skies. Tap 📊 Ledger anytime to see where your 🌾, 🧱, 🪙, and 💎 went.',
        tool: null,
        view: 'burrow',
        highlightSelector: '#sky-cycle-pill, #btn-ledger',
        info: true
      },
      {
        id: 'town_diplomacy',
        title: 'Teeth-Touch Town Diplomacy',
        desc: 'Click an adjacent 🦷 Check? mound next to your 🏠 HOME burrow on the Town Map to touch teeth, verify family ties, and link your alarm network!',
        tool: null,
        view: 'town'
      }
    ];

    function getTutorialStepCfg() {
      if (!state || !state.tutorial || !state.tutorial.active) return null;
      return TUTORIAL_STEPS[state.tutorial.step] || null;
    }

    function getTutorialStepId() {
      const cfg = getTutorialStepCfg();
      return cfg ? cfg.id : null;
    }

    function clearTutorialHighlights() {
      document.querySelectorAll('.tutorial-pulse').forEach(el => el.classList.remove('tutorial-pulse'));
    }

    function updateTutorialUI() {
      const banner = document.getElementById('tutorial-banner');
      clearTutorialHighlights();
      if (!banner) return;
      if (!state || !state.tutorial || !state.tutorial.active) {
        banner.classList.add('hidden');
        return;
      }

      const stepIdx = state.tutorial.step;
      const cfg = TUTORIAL_STEPS[stepIdx];
      if (!cfg) {
        finishTutorial(true);
        return;
      }

      banner.classList.remove('hidden');
      const stepBadge = document.getElementById('tut-step-badge');
      const titleEl = document.getElementById('tut-title');
      const descEl = document.getElementById('tut-desc');
      const nextBtn = document.getElementById('btn-tut-next');

      if (stepBadge) stepBadge.textContent = `⏸️ Paused • Step ${stepIdx + 1}/${TUTORIAL_STEPS.length}`;
      if (titleEl) titleEl.textContent = `Step ${stepIdx + 1} of ${TUTORIAL_STEPS.length}: ${cfg.title}`;
      if (descEl) descEl.textContent = cfg.desc;
      if (nextBtn) nextBtn.textContent = stepIdx === TUTORIAL_STEPS.length - 1 ? 'Finish ✓' : 'Next ➔';

      if (cfg.view && state.view !== cfg.view) {
        setGameView(cfg.view);
      }
      if (cfg.tool && state.tool !== cfg.tool) {
        selectTool(cfg.tool);
      }
      if (cfg.highlightSelector) {
        const els = document.querySelectorAll(cfg.highlightSelector);
        els.forEach((el, i) => {
          el.classList.add('tutorial-pulse');
          if (i === 0 && typeof el.scrollIntoView === 'function') {
            try {
              el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
            } catch (err) {}
          }
        });
      }

      if (cfg.ensureResources) {
        const er = cfg.ensureResources;
        if (er.food) state.food = Math.max(state.food || 0, er.food);
        if (er.dirt) state.dirt = Math.max(state.dirt || 0, er.dirt);
        if (er.diamonds) state.diamonds = Math.max(state.diamonds || 0, er.diamonds);
        updateHUD();
      }

      // Per-step interactive setups
      if (cfg.id === 'hawk_alarm' && !state.predators.some(p => p.species === 'hawk' && !p.scared)) {
        spawnPredator('hawk', true);
      }
      if (cfg.id === 'dig_pocket' && typeof ensureTutorialPocket === 'function') {
        const cell = ensureTutorialPocket();
        if (cell) state.tutorial.pocketCell = cell;
      }
      if (cfg.id === 'ferret_gate' && typeof spawnPracticeFerret === 'function') {
        if (!state.ferret || !state.ferret.isPractice) {
          spawnPracticeFerret();
        }
      } else if (state.ferret && state.ferret.isPractice) {
        state.ferret = null;
      }
    }

    function advanceTutorialStep(toastMsg) {
      if (!state || !state.tutorial || !state.tutorial.active) return;
      state.tutorial.step += 1;
      sfx.playBuild();
      if (toastMsg) {
        addPopup(toastMsg, layout.width * 0.5, layout.surfaceHeight - 18, '#6ee7b7');
      }
      if (state.tutorial.step >= TUTORIAL_STEPS.length) {
        finishTutorial(true);
      } else {
        updateTutorialUI();
      }
    }

    function checkTutorialProgress() {
      if (!state || !state.tutorial || !state.tutorial.active) return;
      const id = getTutorialStepId();

      if (id === 'chew_grass' && state.tutorial.chewedCount >= 1) {
        advanceTutorialStep('✅ Sightlines cleared!');
      } else if (id === 'hawk_alarm' && state.tutorial.alarmedCount >= 1) {
        advanceTutorialStep('✅ Pups dived to safety!');
      } else if (id === 'dig_pocket' && (state.tutorial.pocketRevealed || state.tutorial.dugCount >= 2)) {
        advanceTutorialStep('✅ Hidden pocket unearthed!');
      } else if (id === 'inspect_pocket' && state.tutorial.pocketInspected) {
        advanceTutorialStep('✅ Pocket inspected!');
      } else if (id === 'pack_crater' && state.entrances.some(e => e.level >= 3)) {
        advanceTutorialStep('✅ Lv.3 Crater Mound built!');
      } else if (id === 'bernoulli' && (state.bernoulliActive || state.entrances.length >= 2)) {
        advanceTutorialStep('✅ 2nd Exit & Airflow active!');
      } else if (id === 'toilet' && getRoomCounts(true).toilet >= 1) {
        advanceTutorialStep('✅ Toilet Room built!');
      } else if (id === 'nursery' && getRoomCounts(true).nursery >= 1) {
        advanceTutorialStep('✅ Nursery ready: pups can be born!');
      } else if (id === 'hospital' && getRoomCounts(true).hospital >= 1) {
        advanceTutorialStep('✅ Hospital built!');
      } else if (id === 'synergy' && typeof hasPurifiedSporesSynergy === 'function' && hasPurifiedSporesSynergy()) {
        advanceTutorialStep('✅ Purified Spores linked!');
      } else if (id === 'talisman' && state.talismans && state.talismans.some(row => row.some(Boolean))) {
        advanceTutorialStep('✅ Talisman Book ward placed!');
      } else if (id === 'ferret_gate' && state.tutorial.ferretRepelled) {
        advanceTutorialStep('✅ Thorn-Plug Gate repelled the Ferret!');
      } else if (id === 'undug_trap' && (state.tutorial.undugCount || 0) >= 1) {
        advanceTutorialStep('✅ Tunnel refilled with Undug!');
      } else if (id === 'shelter' && (state.tutorial.shelterCount || 0) >= 1) {
        advanceTutorialStep('✅ Pups sheltered!');
      } else if (id === 'town_diplomacy' && (state.tutorial.townChecked || state.teethChecksDone >= 1)) {
        finishTutorial(true);
      }
    }

    function finishTutorial(completed = false) {
      if (!state || !state.tutorial) return;
      state.tutorial.active = false;
      if (state.ferret && state.ferret.isPractice) {
        state.ferret = null;
      }
      clearTutorialHighlights();
      document.getElementById('tutorial-banner')?.classList.add('hidden');
      syncPauseUI();
      if (completed) {
        sfx.playMilestone();
        setGameView('burrow');
        addPopup('🎉 Training Complete! Protect your Coterie & grow to 10,000!', layout.width * 0.5, layout.surfaceHeight - 16, '#fde047');
      }
    }

    function startTutorialReplay() {
      if (!state) return;
      if (state.paused) {
        state.paused = false;
        syncPauseUI();
      }
      state.food = Math.max(state.food, 25);
      state.dirt = Math.max(state.dirt, 16);
      state.tutorial = {
        active: true,
        step: 0,
        chewedCount: 0,
        alarmedCount: 0,
        dugCount: 0,
        pocketRevealed: false,
        pocketInspected: false,
        pocketCell: null,
        ferretRepelled: false,
        undugCount: 0,
        shelterCount: 0,
        townChecked: false
      };
      setGameView('burrow');
      updateHUD();
      updateTutorialUI();
    }