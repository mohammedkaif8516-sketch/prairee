const SAVE_KEY = 'prairieWatchEndless_save_v1';
const TRANSIENT_KEYS = new Set(['popups', 'particles', 'sonarRings', 'airParticles', 'ambientMotes', 'hoverPos', 'rainDrops', 'drag', 'predators', 'lastAlarm', 'arrows', 'shoo', 'treeDrag', 'spireDrag', 'tileLoad']);

function saveGame() {
  if (!state || !state.running) return;
  try {
    const snap = {};
    Object.keys(state).forEach(k => { if (!TRANSIENT_KEYS.has(k)) snap[k] = state[k]; });
    window.localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, state: snap }));
  } catch (e) {}
}

function loadSavedGame() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    const sv = data && data.state;
    if (!data || !sv || !Array.isArray(sv.grid) || !Array.isArray(sv.rooms)) return false;
    Object.keys(sv).forEach(k => { if (!TRANSIENT_KEYS.has(k)) state[k] = sv[k]; });
    if (!Array.isArray(state.talismans)) {
      state.talismans = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
    }
    if (!state.witchCycle) {
      state.witchCycle = { cycleDeaths: 0, pendingTimer: 0, warned10s: false, active: false, timeLeft: 0, witch: null, ghosts: [], ghostSummoned: false, skyFade: 0 };
    }
    state.running = true;
    state.paused = false;
    updateHUD();
    updateObjectivesUI();
    return true;
  } catch (e) {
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

function bindEvents() {
  document.querySelectorAll('.tool-btn').forEach(btn => {
    btn.addEventListener('click', () => selectTool(btn.dataset.tool));
  });
  document.getElementById('btn-shelter')?.addEventListener('click', () => {
    if (!state || !state.dogs) return;
    state.dogs.forEach(d => { if (d.role === 'forager') { d.state = 'hiding'; d.hideTimer = 10; } });
  });
  document.getElementById('btn-pause')?.addEventListener('click', togglePause);
  document.getElementById('btn-reset')?.addEventListener('click', () => {
    window.localStorage.removeItem(SAVE_KEY);
    initGame(false);
  });
  document.getElementById('btn-toggle-goals')?.addEventListener('click', () => {
    goalsCollapsed = !goalsCollapsed;
    updateObjectivesUI();
  });
  canvas?.addEventListener('click', e => handleCanvasClick(e.clientX, e.clientY));
  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (k === 'u') selectTool('talisman');
    else if (k === 'a') selectTool('dig');
    else if (k === 'f') selectTool('nursery');
    else if (k === 'p') togglePause();
  });
  window.addEventListener('resize', resizeCanvas);
}

function startApp() {
  canvas = document.getElementById('game-canvas');
  ctx = canvas.getContext('2d');
  bindEvents();
  resizeCanvas();
  initGame(true);
  loadSavedGame();
  setInterval(saveGame, 2000);
  requestAnimationFrame(gameLoop);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startApp);
} else {
  startApp();
}