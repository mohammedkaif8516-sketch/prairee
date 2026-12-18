    // ============================================================================
    // 9. EVENT LISTENERS & MAIN LOOP BOOTSTRAP
    // ============================================================================
    let eventsBound = false;
    function bindEvents() {
      if (eventsBound) return;
      eventsBound = true;

      document.querySelectorAll('.tool-btn').forEach(btn => {
        btn.addEventListener('click', () => selectTool(btn.dataset.tool));
      });

      document.querySelectorAll('.alarm-btn').forEach(btn => {
        btn.addEventListener('click', () => triggerAlarm(btn.dataset.alarm));
      });

      document.getElementById('btn-digger')?.addEventListener('click', cycleDiggerRole);
      document.getElementById('btn-shelter')?.addEventListener('click', shelterPups);
      document.getElementById('btn-heal-hud')?.addEventListener('click', startHealOrder);
      document.getElementById('pill-gold')?.addEventListener('click', tradeGold);

      document.getElementById('btn-toggle-view')?.addEventListener('click', () => {
        if (!state) return;
        setGameView(state.view === 'burrow' ? 'town' : 'burrow');
      });

      document.getElementById('btn-tutorial')?.addEventListener('click', startTutorialReplay);
      document.getElementById('btn-codex')?.addEventListener('click', () => (codexOpen ? closeCodex() : openCodex(0)));
      document.getElementById('codex-close')?.addEventListener('click', closeCodex);
      document.getElementById('codex-prev')?.addEventListener('click', () => stepCodex(-1));
      document.getElementById('codex-next')?.addEventListener('click', () => stepCodex(1));
      const codexEl = document.getElementById('codex-overlay');
      if (codexEl) {
        let swipeX = null;
        codexEl.addEventListener('touchstart', e => { if (e.touches[0]) swipeX = e.touches[0].clientX; }, { passive: true });
        codexEl.addEventListener('touchend', e => {
          if (swipeX === null || !e.changedTouches[0]) return;
          const dx = e.changedTouches[0].clientX - swipeX;
          swipeX = null;
          if (Math.abs(dx) > 48) stepCodex(dx < 0 ? 1 : -1);
        }, { passive: true });
      }

      document.getElementById('btn-tut-next')?.addEventListener('click', () => {
        advanceTutorialStep();
      });

      document.getElementById('btn-tut-skip')?.addEventListener('click', () => {
        finishTutorial(false);
      });

      document.getElementById('btn-pause')?.addEventListener('click', togglePause);

      document.getElementById('btn-mute')?.addEventListener('click', () => {
        const muted = sfx.toggleMute();
        const muteBtn = document.getElementById('btn-mute');
        if (muteBtn) muteBtn.textContent = muted ? '🔇' : '🔊';
      });

      document.getElementById('btn-reset')?.addEventListener('click', () => { clearSave(); initGame(false); saveGame(); });
      document.getElementById('btn-restart')?.addEventListener('click', () => { clearSave(); initGame(true); saveGame(); });

      document.getElementById('btn-toggle-goals')?.addEventListener('click', () => {
        goalsCollapsed = !goalsCollapsed;
        const goalsBtn = document.getElementById('btn-toggle-goals');
        if (goalsBtn) goalsBtn.textContent = goalsCollapsed ? '+' : '–';
        updateObjectivesUI();
      });

      if (canvas) {
        canvas.addEventListener('mousemove', e => {
          if (!state) return;
          const rect = canvas.getBoundingClientRect();
          state.hoverPos = { x: e.clientX - rect.left, y: e.clientY - rect.top };
        });
        canvas.addEventListener('mouseleave', () => {
          if (state) state.hoverPos = null;
        });

        let ptr = null;
        let lpTimer = null;
        const clearLP = () => { if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; } };
        canvas.addEventListener('contextmenu', e => {
          if (!state) return;
          const tr = treeAtClient(e.clientX, e.clientY);
          if (tr && state.running && !state.paused) {
            e.preventDefault();
            clearLP();
            if (ptr) ptr.longPressed = true;
            openTreeMenu(e.clientX, e.clientY, tr);
            return;
          }
          const sp = spireAtClient(e.clientX, e.clientY);
          if (sp && state.running && !state.paused) {
            e.preventDefault();
            clearLP();
            if (ptr) ptr.longPressed = true;
            openSpireMenu(e.clientX, e.clientY, sp);
            return;
          }
          const rc = roomCellAt(e.clientX, e.clientY);
          if (rc) {
            e.preventDefault();
            clearLP();
            if (ptr) ptr.longPressed = true;
            openRoomMenu(e.clientX, e.clientY, rc);
          } else if (e.pointerType === 'touch' || (ptr && ptr.touch)) {
            e.preventDefault();
          }
        });
        document.addEventListener('pointerdown', e => {
          const m = document.getElementById('room-menu');
          if (m && m.classList.contains('show') && !m.contains(e.target)) closeRoomMenu();
        }, true);
        canvas.addEventListener('pointerdown', e => {
          if (!state || (e.pointerType === 'mouse' && e.button !== 0)) return;
          ptr = { sx: e.clientX, sy: e.clientY, room: null, dragging: false, longPressed: false, touch: e.pointerType !== 'mouse' };
          if (state.view === 'burrow' && state.running && !state.paused) {
            const cell = burrowCellAt(e.clientX, e.clientY);
            if (cell && state.rooms[cell.row][cell.col]) { ptr.room = state.rooms[cell.row][cell.col]; ptr.from = cell; }
            if (!ptr.room) ptr.tree = treeAtClient(e.clientX, e.clientY);
            if (!ptr.room && !ptr.tree) ptr.spire = spireAtClient(e.clientX, e.clientY);
            if (e.pointerType !== 'mouse' && (ptr.room || ptr.tree || ptr.spire)) {
              const lx = e.clientX, ly = e.clientY;
              clearLP();
              lpTimer = setTimeout(() => {
                lpTimer = null;
                if (ptr && !ptr.dragging && !ptr.longPressed) {
                  ptr.longPressed = true;
                  if (navigator.vibrate) { try { navigator.vibrate(25); } catch (err) {} }
                  if (ptr.tree) openTreeMenu(lx, ly, ptr.tree);
                  else if (ptr.spire) openSpireMenu(lx, ly, ptr.spire);
                  else openRoomMenu(lx, ly, ptr.from);
                }
              }, 550);
            }
          }
          try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
        });
        canvas.addEventListener('pointermove', e => {
          if (!ptr || (!ptr.room && !ptr.tree && !ptr.spire) || !state) return;
          const rect = canvas.getBoundingClientRect();
          const dragThresh = ptr.touch ? 15 : 8;
          if (!ptr.dragging && !ptr.longPressed && Math.hypot(e.clientX - ptr.sx, e.clientY - ptr.sy) > dragThresh) {
            clearLP();
            ptr.dragging = true;
            canvas.style.cursor = 'grabbing';
            addPopup((ptr.tree || ptr.spire) ? 'Drop on open ground' : 'Drop on a valid tunnel square', e.clientX - rect.left, e.clientY - rect.top - 30, '#fde68a');
          }
          if (ptr.dragging && ptr.tree) state.treeDrag = { tree: ptr.tree, px: Math.max(layout.gridLeft, Math.min(layout.gridLeft + COLS * layout.tileW, e.clientX - rect.left)) };
          else if (ptr.dragging && ptr.spire) state.spireDrag = { spire: ptr.spire, px: Math.max(layout.gridLeft, Math.min(layout.gridLeft + COLS * layout.tileW, e.clientX - rect.left)) };
          else if (ptr.dragging) state.drag = { room: ptr.room, from: ptr.from, x: e.clientX - rect.left, y: e.clientY - rect.top };
        });
        const endPtr = (e, cancelled) => {
          if (!ptr || !state) { ptr = null; return; }
          const cur = ptr;
          ptr = null;
          clearLP();
          state.drag = null;
          state.treeDrag = null;
          state.spireDrag = null;
          canvas.style.cursor = '';
          if (cancelled || cur.longPressed) return;
          if (!cur.dragging) { handleCanvasClick(e.clientX, e.clientY); return; }
          if (cur.tree) {
            const rectT = canvas.getBoundingClientRect();
            const tx = e.clientX - rectT.left, ty = e.clientY - rectT.top;
            const col = Math.floor((tx - layout.gridLeft) / layout.tileW);
            const bad = treeValidCol(col, cur.tree);
            if (bad) { addPopup(bad, tx, Math.min(ty, layout.surfaceHeight - 20), '#fca5a5'); return; }
            cur.tree.x = col + 0.5;
            sfx.playBuild();
            spawnParticles(layout.gridLeft + cur.tree.x * layout.tileW, layout.surfaceHeight - 20, ['#c4b5fd', '#6ee7b7', '#ffffff'], 12, 0.9);
            addPopup('🌳 Tree moved', layout.gridLeft + cur.tree.x * layout.tileW, layout.surfaceHeight - 60, '#c4b5fd');
            return;
          }
          if (cur.spire) {
            const rectS = canvas.getBoundingClientRect();
            const tx = e.clientX - rectS.left, ty = e.clientY - rectS.top;
            const col = Math.floor((tx - layout.gridLeft) / layout.tileW);
            const bad = spireValidCol(col, cur.spire);
            if (bad) { addPopup(bad, tx, Math.min(ty, layout.surfaceHeight - 20), '#fca5a5'); return; }
            cur.spire.x = col + 0.5;
            sfx.playBuild();
            spawnParticles(layout.gridLeft + cur.spire.x * layout.tileW, layout.surfaceHeight - 20, ['#fbbf24', '#d97706', '#ffffff'], 12, 0.9);
            addPopup('🗼 Spire moved', layout.gridLeft + cur.spire.x * layout.tileW, layout.surfaceHeight - 70, '#fde047');
            return;
          }
          const to = burrowCellAt(e.clientX, e.clientY);
          const rect = canvas.getBoundingClientRect();
          const px = e.clientX - rect.left, py = e.clientY - rect.top;
          if (!to || (to.row === cur.from.row && to.col === cur.from.col)) return;
          if (!roomPlacementValid(cur.room, to.row, to.col, cur.from)) {
            addPopup(cur.room === 'nursery' ? 'Nurseries need 2m+ deep & 1-tile spacing from other Nurseries' : cur.room === 'listen' ? 'Listening rooms go in rows 2–3' : 'Needs an empty dug tunnel below the surface', px, py, '#fca5a5');
            return;
          }
          state.rooms[to.row][to.col] = cur.room;
          state.rooms[cur.from.row][cur.from.col] = null;
          sfx.playBuild();
          spawnParticles(px, py, ['#fde047', '#fef3c7', '#d97706'], 12, 0.9);
          addPopup(`${ROOM_ICONS[cur.room]} Room moved`, px, py, '#86efac');
          state.stats.moves += 1;
          gain(2, 0);
          updateHUD();
          updateObjectivesUI();
          if (typeof checkTutorialProgress === 'function') checkTutorialProgress();
        };
        canvas.addEventListener('pointerup', e => endPtr(e, false));
        canvas.addEventListener('pointercancel', e => endPtr(e, true));

        if (typeof ResizeObserver !== 'undefined') {
          new ResizeObserver(() => resizeCanvas()).observe(canvas);
        }
      }

      window.addEventListener('keydown', e => {
        if (codexOpen) {
          if (e.key === 'Escape' || e.key.toLowerCase() === 'c') closeCodex();
          else if (e.key === 'ArrowRight') stepCodex(1);
          else if (e.key === 'ArrowLeft') stepCodex(-1);
          return;
        }
        if (e.key.toLowerCase() === 'c' && !e.ctrlKey && !e.metaKey) { openCodex(0); return; }
        if (e.key === 'Escape' && document.getElementById('room-menu')?.classList.contains('show')) { closeRoomMenu(); return; }
        if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
          togglePause();
          return;
        }
        if (!state || state.paused) return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const k = e.key.toLowerCase();
        const keyTools = { a: 'dig', s: 'flatten', d: 'pack', f: 'nursery', g: 'toilet', h: 'listen', k: 'hospital', u: 'talisman', z: 'moss', n: 'thorngate' };
        if (keyTools[k]) { selectTool(keyTools[k]); return; }
        if (k === 't') { if (state && state.treeUnlocked) selectTool('tree'); else toast('🌳 Magical Trees unlock after you build 3 hospitals or 3 nurseries.', 4000); return; }
        if (k === 'r') { if (state && state.spireUnlocked) selectTool('spire'); else toast('🗼 Stone Lookout Spire unlocks once you reach 600🌾 food.', 4000); return; }
        if (k === 'j') { cycleDiggerRole(); return; }
        if (k === 'b') { shelterPups(); return; }
        if (k === 'v') {
          if (getRoomCounts(true).hospital === 0) toast('🏥 Build a Hospital (K) first.', 3000);
          else startHealOrder();
          return;
        }
        if (e.key === '1') triggerAlarm('hawk');
        else if (e.key === '2') triggerAlarm('coyote');
        else if (e.key === '3') triggerAlarm('human');
        else if (e.key === 'q' || e.key === 'Q') selectTool('dig');
        else if (e.key === 'w' || e.key === 'W') selectTool('pack');
        else if (e.key === 'e' || e.key === 'E') selectTool('flatten');
        else if (e.key === 'm' || e.key === 'M') {
          document.getElementById('btn-toggle-view')?.click();
        }
      });

      window.addEventListener('resize', resizeCanvas);
    }

    // ============================================================================
    // SAVE / LOAD (localStorage)
    // ============================================================================
    const SAVE_KEY = 'prairieWatchEndless_save_v1';
    const BEST_KEY = 'prairieWatchEndless_bestDay';
    const TRANSIENT_KEYS = new Set(['popups', 'particles', 'sonarRings', 'airParticles', 'ambientMotes', 'hoverPos', 'rainDrops', 'drag', 'predators', 'lastAlarm', 'arrows', 'shoo', 'treeDrag', 'spireDrag', 'condenserDrag', 'sundialDrag', 'phoenix', 'goldBoxes', 'fairy', 'fairyStatueDrag', 'larderDrag', 'hearthDrag', 'moonFx', 'tileLoad', 'witchCycle', 'goalsHtml','prismDrag','brotherSky','barnOwlCycle','avianSystem','ferret','thornGateDrag','halloweenSky','winterSky','starfallSky']);

    function lsGet(key) { try { return window.localStorage.getItem(key); } catch (e) { return null; } }
    function lsSet(key, val) { try { window.localStorage.setItem(key, val); return true; } catch (e) { return false; } }
    function lsDel(key) { try { window.localStorage.removeItem(key); } catch (e) {} }

    function clearSave() {
      lsDel(SAVE_KEY);
      try { window.localStorage.removeItem("prairieWatch_avianSystem_v1"); } catch (e) {}
      if (typeof syncEggButtonsUI === "function") syncEggButtonsUI();
    }

    function saveGame() {
      if (!state || !state.running) return;
      try {
        const snap = {};
        Object.keys(state).forEach(k => { if (!TRANSIENT_KEYS.has(k)) snap[k] = state[k]; });
const wcs = state.witchCycle;
if (wcs) {
  // An active witch fight can't be resumed, so save it as a clean slate
  snap.witchSave = wcs.active
    ? { cycleDeaths: 0, pendingTimer: 0, warned10s: false, witchEndAt: state.time }
    : { cycleDeaths: wcs.cycleDeaths || 0, pendingTimer: wcs.pendingTimer || 0, warned10s: !!wcs.warned10s, witchEndAt: wcs.witchEndAt || 0 };
}
        lsSet(SAVE_KEY, JSON.stringify({ v: 1, savedAt: Date.now(), townGoal: TOWN_GOAL, bestDay, state: snap }));
        lsSet(BEST_KEY, String(bestDay));
      } catch (e) { /* storage full or unavailable: ignore */ }
    }

    function loadSavedGame() {
      const raw = lsGet(SAVE_KEY);
      if (!raw) return false;
      try {
        const data = JSON.parse(raw);
        const sv = data && data.state;
        if (!data || data.v !== 1 || !sv) return false;
        if (!Array.isArray(sv.grid) || sv.grid.length !== ROWS || !Array.isArray(sv.grid[0]) || sv.grid[0].length !== COLS) return false;
        if (!Array.isArray(sv.rooms) || sv.rooms.length !== ROWS) return false;
        if (!Array.isArray(sv.dogs) || !Array.isArray(sv.entrances) || !Array.isArray(sv.grass) || sv.grass.length !== COLS) return false;
        if (!Array.isArray(sv.townGrid)) return false;

        Object.keys(sv).forEach(k => { if (!TRANSIENT_KEYS.has(k)) state[k] = sv[k]; });
        if (!Array.isArray(state.talismans)) {
          state.talismans = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
        }
        if (!state.witchCycle) {
          state.witchCycle = { cycleDeaths: 0, pendingTimer: 0, warned10s: false, active: false, timeLeft: 0, witch: null, ghosts: [], ghostSummoned: false, skyFade: 0 };
        }
        if (sv.witchSave && state.witchCycle) {
  state.witchCycle.cycleDeaths = sv.witchSave.cycleDeaths || 0;
  state.witchCycle.pendingTimer = sv.witchSave.pendingTimer || 0;
  state.witchCycle.warned10s = !!sv.witchSave.warned10s;
  state.witchCycle.witchEndAt = sv.witchSave.witchEndAt || 0;
}
delete state.witchSave;
if (typeof data.townGoal === 'number' && data.townGoal > 0) TOWN_GOAL = data.townGoal;
        if (typeof data.bestDay === 'number') bestDay = Math.max(bestDay, data.bestDay);

        let dig = 0;
        state.dogs.forEach(d => {
          if (d.role === 'digger') { dig++; if (dig > MAX_DIGGERS) d.role = 'forager'; }
        });

        if (typeof eraForLevel === 'function') {
          state.era = eraForLevel(state.level || 1);
        }
        state.running = true;
        state.predators = [];
        state.drag = null;
        state.healOrder = !!state.healOrder;
        if (state.autoHeal === undefined) state.autoHeal = true;
        if (!state.spires) state.spires = [];
        if (!state.condensers) state.condensers = [];
        if (!state.sundials) state.sundials = [];
        if (!state.goldBoxes) state.goldBoxes = [];
        if (!state.sealed) {
          state.dogs.forEach(d => {
            if (d.role === 'forager' && !d.healing && d.hideTimer > 6) d.hideTimer = 0;
          });
        }
        state.paused = !(state.tutorial && state.tutorial.active);

        setGameView(state.view === 'town' ? 'town' : 'burrow');
        selectTool(state.tool || 'dig');
        state.goalsHtml = '';
        syncPauseUI();
        updateHUD();
        updateObjectivesUI();
        updateTutorialUI();
        if (state.paused) toast('💾 Progress restored. Press ▶️ Resume (or P) to continue.', 6000);
        return true;
      } catch (e) {
        console.warn('Could not load saved game', e);
        clearSave();
        return false;
      }
    }

    let lastFrameTime = 0;
    function gameLoop(timestamp) {
      if (!lastFrameTime) lastFrameTime = timestamp;
      const dt = Math.min(0.05, (timestamp - lastFrameTime) / 1000);
      lastFrameTime = timestamp;

      update(dt);
      draw();
      requestAnimationFrame(gameLoop);
    }

    function startApp() {
      canvas = document.getElementById('game-canvas');
      if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.id = 'game-canvas';
        canvas.style.display = 'block';
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        document.body.appendChild(canvas);
      }
      ctx = canvas.getContext('2d');
      bindEvents();
      const gb = document.getElementById('btn-toggle-goals');
      if (gb) gb.textContent = goalsCollapsed ? '+' : '–';
      resizeCanvas();
      const savedBest = parseInt(lsGet(BEST_KEY), 10);
      if (savedBest > 0) bestDay = Math.max(bestDay, savedBest);
      if (lsGet(SAVE_KEY)) {
        initGame(true);
        if (!loadSavedGame()) initGame(false);
      } else {
        initGame();
      }
      if (typeof restoreAvianState === "function") restoreAvianState();
      setInterval(saveGame, 2000);
      document.addEventListener('visibilitychange', () => { if (document.hidden) saveGame(); });
      window.addEventListener('pagehide', saveGame);
      window.addEventListener('beforeunload', saveGame);
      requestAnimationFrame(gameLoop);
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', startApp);
    } else {
      startApp();
    }
