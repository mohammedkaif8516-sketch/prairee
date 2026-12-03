function updateArrows(dt) {
  if (!state || !state.arrows || !state.arrows.length) return;
  state.arrows.forEach(a => {
    if (a.delay > 0) { a.delay -= dt; return; }
    if (a.hitWitch && state.witchCycle && state.witchCycle.witch) {
      a.tx = state.witchCycle.witch.x;
      a.ty = state.witchCycle.witch.y;
    }
    a.t += dt / a.dur;
    const t = Math.min(1, a.t);
    a.x = a.sx + (a.tx - a.sx) * t;
    a.y = a.sy + (a.ty - a.sy) * t + Math.sin(t * Math.PI) * a.arc;
    if (a.t >= 1 && !a.hit) {
      a.hit = true;
      spawnParticles(a.x, a.y, [a.color, '#ffffff'], 8, 0.7);
      if (a.hitWitch) damageWitch(1);
    }
  });
  state.arrows = state.arrows.filter(a => !a.hit);
}

function update(dt) {
  if (!state || !state.running || state.paused) return;
  state.time += dt;

  state.particles.forEach(pt => {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 155 * dt;
    pt.life -= dt;
  });
  state.particles = state.particles.filter(pt => pt.life > 0);

  updateWitchCycle(dt);
  updateArrows(dt);

  state.popups.forEach(pop => {
    pop.y -= dt * 26;
    pop.life -= dt;
  });
  state.popups = state.popups.filter(pop => pop.life > 0);
  updateHUD();
}

function updateObjectivesUI() {
  if (!state) return;
  const list = document.getElementById('objectives-list');
  if (!list || goalsCollapsed) {
    if (list) list.classList.add('hidden');
    return;
  }
  list.classList.remove('hidden');
  const wc = state.witchCycle || {};
  const statusLine = wc.active
    ? `🧙‍♀️ Witch Sky: ${Math.ceil(wc.timeLeft)}s (HP ${wc.witch ? wc.witch.hp : 0}/${WITCH_MAX_HP})`
    : wc.pendingTimer > 0
    ? `🌑 Witch arrives in: ${Math.ceil(wc.pendingTimer)}s`
    : `💀 Pup Deaths: ${wc.cycleDeaths || 0}/${WITCH_TRIGGER_DEATHS}`;
  list.innerHTML = `<div class="lvl-head">WITCH &amp; GHOST WARD</div><div class="goal-item">${statusLine}</div><div class="goal-item">💎 Diamonds: ${state.diamonds || 0}</div>`;
}