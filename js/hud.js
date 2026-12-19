// ============================================================================
    // 7. HUD & OBJECTIVES UI UPDATES
    // ============================================================================
    function setText(id, val) {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    }

    function updateHUD() {
      if (!state) return;
      if (menuCtx) refreshRoomMenuProgress();
      const healHudBtn = document.getElementById('btn-heal-hud');
      if (healHudBtn) {
        const sickCount = state.dogs.filter(d => d.sick > 0).length;
        const hasHosp = getRoomCounts(false).hospital > 0;
        healHudBtn.classList.toggle('hidden', sickCount === 0 || !hasHosp);
        if (sickCount > 0) {
          healHudBtn.textContent = state.healOrder ? `💊 Healing (${sickCount})` : `💊 Heal (${sickCount})`;
        }
      }
      const curEra = state.era || 1;
      if (document.body && document.body.dataset.era !== String(curEra)) {
        document.body.dataset.era = String(curEra);
      }
      const setEraBtn = (id, eraReq, icon, name, max, costFood) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.classList.toggle('hidden', curEra !== eraReq);
        if (typeof getEraBuildingCount === 'function') {
          const key = el.dataset.tool;
          const cnt = getEraBuildingCount(key);
          el.textContent = `${icon} ${name} ${cnt}/${max} ·${typeof cc === 'function' ? cc(costFood) : costFood}🌾`;
        }
      };
      setEraBtn('btn-dewbasin', 1, '🪣', 'Dew-Basin', 2, 10);
      setEraBtn('btn-timberbrace', 2, '🪵', 'Brace', 3, 10);
      setEraBtn('btn-groundingrod', 3, '⚡', 'Rod', 1, 35);
      setEraBtn('btn-ashscrubber', 4, '🏮', 'Scrubber', 2, 30);
      setEraBtn('btn-windanchor', 5, '🪁', 'Anchor', 1, 40);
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

      const shortBirth = state.birthStatus
        ? (state.birthStatus.startsWith('colony full') ? 'Full'
          : state.birthStatus.startsWith('needs a Nursery') ? 'No 🪺'
          : state.birthStatus.startsWith('needs 14+') ? 'Low 🌾'
          : state.birthStatus.startsWith('air too stale') ? 'Low O₂'
          : state.birthStatus.startsWith('too dirty') ? 'Dirty' : state.birthStatus)
        : (state.breedTimer > 0 ? `${Math.min(99, Math.floor((state.breedTimer / (typeof getNurseryBreedDuration === 'function' ? getNurseryBreedDuration() : 20)) * 100))}%` : '');

      const tunnelCap = getTunnelShelterCapacity();
      const vets = state.dogs.filter(d => d && d.isVeteran);
      const vetTag = vets.length ? ` · ⭐${vets.length}` : '';
      setText('hud-pop', `${state.dogs.length}/${getMaxCoterieCapacity()} · 🕳️${tunnelCap}${vetTag}` + (shortBirth ? ` · 🍼 ${shortBirth}` : ''));
      const popPill = document.getElementById('hud-pop')?.parentElement;
      if (popPill) popPill.title = `Coterie: ${state.dogs.length}/${getMaxCoterieCapacity()} | Dry tunnel shelter capacity: ${tunnelCap} (${TILE_PUP_CAP}/tile)${vets.length ? ' | Veterans: ' + vets.map(v => v.name).join(', ') : ''}${state.birthStatus ? ' | ' + state.birthStatus : ''}`;

      setText('hud-food', Math.floor(state.food));
      setText('hud-dirt', Math.floor(state.dirt));
      setText('hud-streak', state.streak);
      setText('hud-town-pop', state.townPopulation.toLocaleString());
      setText('hud-level', `Lv.${state.level} (${state.xp}xp)`);
      const lvEl = document.getElementById('hud-level');
      if (lvEl && lvEl.parentElement) lvEl.parentElement.title = `Colony level. Complete each level's goals to advance. Resource yield from grass, digging and alarms is x${levelMult().toFixed(2)} (+25% per level).`;
      setText('hud-gold', state.gold);
      setText('hud-diamonds', state.diamonds || 0);
      const deaths = (state.witchCycle && state.witchCycle.cycleDeaths) || 0;
      setText('hud-deaths', `${deaths}/${WITCH_TRIGGER_DEATHS}`);
      setText('hud-day', `D${state.day}·E${state.era} · ×${(state.pace || 0.35).toFixed(2)}` + (state.sanctuary && state.sanctuary.left > 0 ? ` · 🔮${Math.ceil(state.sanctuary.left)}s` : ''));

      const o2Bar = document.getElementById('hud-o2-bar');
      if (o2Bar) {
        o2Bar.style.width = `${Math.max(0, Math.min(100, state.oxygen))}%`;
        o2Bar.style.background = state.oxygen < 30
          ? 'linear-gradient(90deg, #dc2626, #f87171)'
          : 'linear-gradient(90deg, #0284c7, #38bdf8)';
      }

      const airStatus = document.getElementById('hud-air-status');
      const o2Danger = !state.bernoulliActive && state.oxygen <= 30;
      if (o2Bar && o2Bar.closest('.meter-box')) o2Bar.closest('.meter-box').classList.toggle('o2-danger', o2Danger);
      if (airStatus) {
        airStatus.textContent = state.bernoulliActive ? 'Bernoulli Flow!' : (o2Danger ? 'LOW!' : 'Stale');
        airStatus.style.color = state.bernoulliActive ? '#6ee7b7' : (o2Danger ? '#f87171' : '#fbbf24');
      }

      const toiletCap = getRoomCounts(false).toiletEff * TOILET_PUP_CAP;
      setText('hud-hygiene', `${Math.round(state.hygiene)}%`);
      const hygPill = document.getElementById('hud-hygiene')?.parentElement;
      if (hygPill) hygPill.title = `Burrow Hygiene: ${Math.round(state.hygiene)}% (Toilet coverage: ${toiletCap} pups; 18/Toilet)`;

      const weatherPill = document.getElementById('hud-weather-pill');
      const weatherGauge = document.getElementById('hud-weather-gauge');
      const weatherIcon = document.getElementById('hud-weather-icon');
      const weatherText = document.getElementById('hud-weather-text');
      const isStormSoon = !state.isStorm && state.weatherTimer <= 10;

      if (weatherPill) {
        weatherPill.classList.toggle('storm-soon', isStormSoon);
        weatherPill.classList.toggle('storm-active', state.isStorm);
      }

      const floodPct = Math.round(state.floodLevel);
      if (weatherIcon && weatherText && weatherGauge) {
        if (state.isStorm) {
          weatherIcon.textContent = '⛈️';
          weatherText.textContent = `${Math.ceil(state.weatherTimer)}s • 🌊 ${floodPct}%`;
          weatherGauge.style.width = `${floodPct}%`;
        } else if (floodPct > 0) {
          weatherIcon.textContent = '☀️';
          weatherText.textContent = `Draining • 🌊 ${floodPct}%`;
          weatherGauge.style.width = `${floodPct}%`;
        } else if (isStormSoon) {
          weatherIcon.textContent = '🌥️';
          weatherText.textContent = `Storm Soon (${Math.ceil(state.weatherTimer)}s)`;
          weatherGauge.style.width = '0%';
        } else {
          weatherIcon.textContent = '☀️';
          weatherText.textContent = `Rain in ${Math.ceil(state.weatherTimer)}s`;
          weatherGauge.style.width = '0%';
        }
      }

      if (!state.tutorial || !state.tutorial.active) {
        const packBtn = document.querySelector('[data-tool="pack"]');
        const digBtn = document.querySelector('[data-tool="dig"]');
        if (floodPct >= 45) {
          const hasUnprotected = state.entrances.some(e => e.level < 3 && !e.plugged);
          if (hasUnprotected && packBtn) packBtn.classList.add('tutorial-pulse');
          else if (digBtn) digBtn.classList.add('tutorial-pulse');
        } else {
          if (packBtn) packBtn.classList.remove('tutorial-pulse');
          if (digBtn) digBtn.classList.remove('tutorial-pulse');
        }
      }

      const diggers = state.dogs.filter(d => d.role === 'digger').length;
      setText('hud-diggers', diggers);
    }

    function updateObjectivesUI() {
      if (!state) return;
      progressColonyLevel();
      const list = document.getElementById('objectives-list');
      if (!list) return;
      if (goalsCollapsed) { list.classList.add('hidden'); return; }
      list.classList.remove('hidden');
      const L = goalsForLevel(state.level);
      let done = 0;
      const rows = L.goals.map((g, i) => {
        const d = !!state.goalSticky[state.level + ':' + i];
        if (d) done++;
        const pr = (!d && g.prog) ? ` <small>(${g.prog(state)})</small>` : '';
        return `<div class="goal-item${d ? ' goal-done' : ''}">${d ? '✅' : '⬜'} ${g.label}${pr}</div>`;
      }).join('');
      const nextXp = 30 + state.level * 15;
      const nextGold = 10 + state.level * 5;
      const nextDia = L.diamonds || (state.level > COLONY_LEVELS.length ? 8 : 0);
      const diaReward = nextDia > 0 ? ` · +${nextDia} 💎` : '';
      const html = `<div class="lvl-head">LEVEL ${state.level} · ${L.title}</div><div class="lvl-bar"><i style="width:${(done / L.goals.length) * 100}%"></i></div>${rows}<div class="lvl-foot">🎁 Reward: +${nextXp} XP · +${nextGold} 🪙${diaReward}</div>`;
      if (html !== state.goalsHtml) { state.goalsHtml = html; list.innerHTML = html; }
    }