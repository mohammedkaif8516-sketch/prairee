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
  document.getElementById('btn-pause')?.addEventListener('click', togglePause);
  document.getElementById('btn-reset')?.addEventListener('click', () => initGame(false));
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
  requestAnimationFrame(gameLoop);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startApp);
} else {
  startApp();
}