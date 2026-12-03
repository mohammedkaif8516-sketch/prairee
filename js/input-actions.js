function selectTool(toolName) {
  if (!state) return;
  state.tool = toolName;
  document.querySelectorAll('.tool-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tool === toolName);
  });
}

function setGameView(targetView) {
  if (!state) return;
  state.view = targetView;
  const isTown = state.view === 'town';
  const toggleBtn = document.getElementById('btn-toggle-view');
  if (toggleBtn) toggleBtn.textContent = isTown ? '🕳️ Home Burrow' : '🗺️ Town Map';
  document.getElementById('burrow-tools')?.classList.toggle('hidden', isTown);
  document.getElementById('town-hint')?.classList.toggle('hidden', !isTown);
}

function syncPauseUI() {
  const btnPause = document.getElementById('btn-pause');
  if (!btnPause) return;
  const isPaused = !!(state && state.paused);
  btnPause.textContent = isPaused ? '▶️ Resume' : '⏸️ Pause';
  btnPause.classList.toggle('btn-pause-active', isPaused);
}

function togglePause() {
  if (!state || !state.running) return;
  state.paused = !state.paused;
  syncPauseUI();
}

function handleCanvasClick(clientX, clientY) {
  if (!state || !state.running || state.paused || state.view !== 'burrow') return;
  const rect = canvas.getBoundingClientRect();
  const x = clientX - rect.left;
  const y = clientY - rect.top;
  const col = Math.floor((x - layout.gridLeft) / layout.tileW);
  if (col < 0 || col >= COLS) return;

  if (y < layout.surfaceHeight) {
    const g = state.grass[col];
    if (g && g.height > 0.16) {
      g.height = 0.14;
      state.food += 2;
      spawnParticles(x, layout.surfaceHeight - 10, ['#84cc16', '#fde047'], 10, 0.85);
      addPopup('🌿 Chewed +2🌾', x, y - 8, '#86efac');
      updateHUD();
    }
    return;
  }

  const row = Math.floor((y - layout.gridTop) / layout.tileH);
  if (row < 0 || row >= ROWS) return;

  if (state.tool === 'talisman') {
    if (row < 1 || state.grid[row][col] !== 1 || state.rooms[row][col] || state.talismans[row][col]) {
      addPopup('Place 📕 Talisman in an empty dug tunnel!', x, y, '#fca5a5');
      return;
    }
    if (state.food < TALISMAN_COST.food || state.dirt < TALISMAN_COST.dirt) {
      addPopup(`Need ${TALISMAN_COST.food}🌾 & ${TALISMAN_COST.dirt}🧱!`, x, y, '#fca5a5');
      return;
    }
    state.food -= TALISMAN_COST.food;
    state.dirt -= TALISMAN_COST.dirt;
    state.talismans[row][col] = true;
    spawnParticles(x, y, ['#fde047', '#f87171', '#ffffff'], 14, 0.9);
    addPopup('📕 Talisman Ward Placed!', x, y, '#fde047');
    updateHUD();
    return;
  }

  if (state.tool === 'dig' && state.grid[row][col] === 0 && hasAdjacentTunnel(row, col)) {
    state.grid[row][col] = 1;
    state.dirt += 2;
    spawnParticles(x, y, ['#92400e', '#d97706'], 10, 0.85);
    addPopup('⛏️ Dug +2🧱', x, y, '#fcd34d');
    updateHUD();
  } else if (state.tool === 'nursery' && row >= 4 && state.grid[row][col] === 1 && !state.rooms[row][col]) {
    if (state.food >= 12 && state.dirt >= 4) {
      state.food -= 12; state.dirt -= 4;
      state.rooms[row][col] = 'nursery';
      addPopup('🪺 Nursery Built!', x, y, '#fde047');
      updateHUD();
    }
  }
}