    // ============================================================================
    // 3. INTERACTIVE STEP-BY-STEP TUTORIAL SYSTEM
    // ============================================================================
    const TUTORIAL_STEPS = [
      {
        title: 'Step 1: Chew Tall Grass for Sightlines',
        desc: 'Tall grass hides sneaking coyotes! With ⛏️ Dig active, click on the tall green grass blades above your burrow to chew them short and earn 🌾 Food.',
        tool: 'dig',
        view: 'burrow'
      },
      {
        title: 'Step 2: Sound a Predator Alarm!',
        desc: 'Pups stay outside until you warn them! A Hawk is gliding in—press [1] or click 🦅 HAWK [1] in the bottom-right so your pups dive safely underground.',
        tool: null,
        view: 'burrow',
        highlightSelector: '[data-alarm="hawk"]'
      },
      {
        title: 'Step 3: Dig Deeper Underground',
        desc: 'Each empty dry tunnel tile holds up to 10 sheltering pups. Click a dirt square beneath your tunnel to dig deeper and gather +2🧱 Packed Dirt.',
        tool: 'dig',
        view: 'burrow'
      },
      {
        title: 'Step 4: Pack a Floodproof Crater Mound',
        desc: 'Rainstorms flood flat holes! Select ⛰️ Pack and click your entrance hole at the surface until it reaches Lv.3 CRATER.',
        tool: 'pack',
        view: 'burrow',
        highlightSelector: '[data-tool="pack"]'
      },
      {
        title: 'Step 5: Create Bernoulli Airflow',
        desc: 'Air goes stale with one door! Dig sideways and up to break open a 2nd surface hole at Lv.1—wind will pull fresh O₂ straight through your burrow.',
        tool: 'dig',
        view: 'burrow'
      },
      {
        title: 'Step 6: Build a Specialized Room',
        desc: 'Select 🚽 Toilet (or 🪺 Nursery deep at 2m+) and click an empty dug tunnel square to boost burrow hygiene or family growth.',
        tool: 'toilet',
        view: 'burrow',
        highlightSelector: '[data-tool="toilet"]'
      },
      {
        title: 'Step 7: Grow Your Coterie with a Nursery',
        desc: 'Pups are born only if you own a 🪺 Nursery (key F) at 2m+ deep. Keep at least 1 empty tunnel tile between Nurseries for airflow and movement.',
        tool: 'nursery',
        view: 'burrow',
        highlightSelector: '[data-tool="nursery"]'
      },
      {
        title: 'Step 8: Build a Hospital',
        desc: 'Each Hospital has 4 treatment beds and cures sick sheltered pups for 4🌾 each. Build a 🏥 Hospital (key K, 10🌾 + 5🧱) in an empty tunnel.',
        tool: 'hospital',
        view: 'burrow',
        highlightSelector: '[data-tool="hospital"]'
      },
      {
        title: 'Step 8b: Place a Talisman Book Ward',
        desc: 'If 10 pups die, a Dark Witch Sky summons Ghost Pups that march through tunnels toward Nurseries. Place a 📕 Talisman (key U, 20🌾 + 6🧱) in a tunnel to banish a Ghost Pup on contact.',
        tool: 'talisman',
        view: 'burrow',
        highlightSelector: '[data-tool="talisman"]'
      },
      {
        title: 'Step 9: Send Pups Inside When a Storm Hits',
        desc: 'When rain starts, press B or tap 🏠 SHELTER. Pups spread across dry tunnel tiles (10/tile); if tunnels are full, excess pups remain outside.',
        tool: null,
        view: 'burrow',
        highlightSelector: '#btn-shelter'
      },
      {
        title: 'Step 10: When the Burrow Floods',
        desc: 'Water rises from the bottom. Pups and diggers retreat to dry upper tunnels, and flooded rooms go offline until water drains.',
        tool: null,
        view: 'burrow',
        info: true
      },
      {
        title: 'Step 11: Stop the Flood',
        desc: 'Lv.3 craters keep rain out completely. In a storm, use Dig on a Lv.1–2 mound to Mud-Plug it. Empty bottom-row tunnels act as sumps.',
        tool: 'dig',
        view: 'burrow',
        info: true
      },
      {
        title: 'Step 12: Teeth-Touch Town Diplomacy',
        desc: 'Click an adjacent 🦷 Check? mound next to your 🏠 HOME burrow on the Town Map to touch teeth, verify family ties, and link your alarm network!',
        tool: null,
        view: 'town'
      }
    ];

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
      if (titleEl) titleEl.textContent = `Step ${stepIdx + 1} of ${TUTORIAL_STEPS.length}: ` + cfg.title.replace(/^Step \d+( of \d+)?: /, '');
      if (descEl) descEl.textContent = cfg.desc;
      if (nextBtn) nextBtn.textContent = stepIdx === TUTORIAL_STEPS.length - 1 ? 'Finish ✓' : 'Next ➔';

      if (cfg.view && state.view !== cfg.view) {
        setGameView(cfg.view);
      }
      if (cfg.tool && state.tool !== cfg.tool) {
        selectTool(cfg.tool);
      }
      if (cfg.highlightSelector) {
        const el = document.querySelector(cfg.highlightSelector);
        if (el) el.classList.add('tutorial-pulse');
      }

      if (stepIdx === 6 || stepIdx === 7) {
        state.food = Math.max(state.food, 20);
        state.dirt = Math.max(state.dirt, 10);
        updateHUD();
      }
      if (stepIdx === 1 && !state.predators.some(p => p.species === 'hawk' && !p.scared)) {
        spawnPredator('hawk', true);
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
      const step = state.tutorial.step;

      if (step === 0 && state.tutorial.chewedCount >= 1) {
        advanceTutorialStep('✅ Sightlines cleared!');
      } else if (step === 1 && state.tutorial.alarmedCount >= 1) {
        advanceTutorialStep('✅ Pups dived to safety!');
      } else if (step === 2 && state.tutorial.dugCount >= 1) {
        advanceTutorialStep('✅ Tunnel expanded!');
      } else if (step === 3 && state.entrances.some(e => e.level >= 3)) {
        advanceTutorialStep('✅ Lv.3 Crater Mound built!');
      } else if (step === 4 && (state.bernoulliActive || state.entrances.length >= 2)) {
        advanceTutorialStep('✅ 2nd Exit & Airflow active!');
      } else if (step === 5) {
        const rooms = getRoomCounts(true);
        if (rooms.nursery + rooms.toilet + rooms.listen >= 1) {
          advanceTutorialStep('✅ Chamber constructed!');
        }
      } else if (step === 6 && getRoomCounts(true).nursery >= 1) {
        advanceTutorialStep('✅ Nursery ready: pups can be born!');
      } else if (step === 7 && getRoomCounts(true).hospital >= 1) {
        advanceTutorialStep('✅ Hospital built!');
      } else if (step === 8 && (state.tutorial.shelterCount || 0) >= 1) {
        advanceTutorialStep('✅ Pups sheltered!');
      } else if (step === 11 && (state.tutorial.townChecked || state.teethChecksDone >= 1)) {
        finishTutorial(true);
      }
    }

    function finishTutorial(completed = false) {
      if (!state || !state.tutorial) return;
      state.tutorial.active = false;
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
        townChecked: false
      };
      setGameView('burrow');
      updateHUD();
      updateTutorialUI();
    }

