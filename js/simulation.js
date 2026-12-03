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
    const nx = a.sx + (a.tx - a.sx) * t;
    const ny = a.sy + (a.ty - a.sy) * t + Math.sin(t * Math.PI) * a.arc;
    if (Math.hypot(nx - a.x, ny - a.y) > 0.5) a.angle = Math.atan2(ny - a.y, nx - a.x);
    a.trail = a.trail || [];
    a.trail.push({ x: a.x, y: a.y });
    if (a.trail.length > 6) a.trail.shift();
    a.x = nx;
    a.y = ny;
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

  if (!state.isStorm) {
    state.weatherTimer -= dt;
    if (state.weatherTimer <= 0) {
      state.isStorm = true;
      state.weatherTimer = 16;
      toast('⛈️ Rainstorm started! Shelter pups & watch flood levels.', 4500);
    }
  } else {
    state.weatherTimer -= dt;
    let leak = 0;
    (state.entrances || []).forEach(e => {
      if (!e.plugged && e.level < 3) leak += (3 - e.level) * 1.4;
    });
    state.floodLevel = Math.min(100, state.floodLevel + dt * Math.max(0.5, leak));
    if (state.weatherTimer <= 0) {
      state.isStorm = false;
      state.weatherTimer = 36;
      state.stats.storms = (state.stats.storms || 0) + 1;
      state.dogs.forEach(d => { if (d.role === 'forager' && !d.healing) d.hideTimer = 0; });
    }
  }
  if (!state.isStorm && state.floodLevel > 0) {
    state.floodLevel = Math.max(0, state.floodLevel - dt * 4);
  }

  if (state.bernoulliActive) {
    state.oxygen = Math.min(100, state.oxygen + dt * 8);
  } else {
    state.oxygen = Math.max(0, state.oxygen - dt * 0.75);
  }
  if (state.oxygen <= 0 && state.dogs.length > 0) {
    state.dogs.pop();
    state.oxygen = 25;
    addPopup('💨 Suffocated from low O₂!', layout.width * 0.5, layout.gridTop + 30, '#f87171');
    recordPupDeath();
  }

  state.predatorSpawnTimer -= dt;
  if (state.predatorSpawnTimer <= 0) {
    state.predatorSpawnTimer = 15;
    const fromLeft = Math.random() < 0.5;
    const species = ['hawk', 'coyote', 'human'][Math.floor(Math.random() * 3)];
    state.predators.push({
      id: Math.random(),
      species,
      trait: 'PROWLING',
      x: fromLeft ? -30 : layout.width + 30,
      y: species === 'hawk' ? 42 : layout.surfaceHeight - 16,
      vx: (fromLeft ? 1 : -1) * 28,
      scared: false,
      attacked: false,
      walkPhase: 0
    });
  }

  state.predators.forEach(p => {
    p.x += p.vx * dt;
    if (!p.scared && !p.attacked) {
      state.dogs.forEach(dog => {
        if (dog.role === 'forager' && dog.state !== 'hiding' && dog.y < 0.2) {
          const dogPx = layout.gridLeft + dog.x * layout.tileW;
          if (Math.abs(dogPx - p.x) < 20) {
            p.attacked = true;
            if (state.dogs.length > 1) {
              state.dogs = state.dogs.filter(d => d.id !== dog.id);
              addPopup(`💥 ${p.species.toUpperCase()} caught a pup!`, dogPx, layout.surfaceHeight - 24, '#f87171');
              recordPupDeath();
            }
          }
        }
      });
    }
  });
  state.predators = state.predators.filter(p => p.x > -90 && p.x < layout.width + 90);

  state.dogs.forEach(dog => {
    if (dog.role === 'sentinel') return;
    if (dog.hideTimer > 0) {
      dog.hideTimer = Math.max(0, dog.hideTimer - dt);
      dog.state = 'hiding';
      dog.y += (2.2 - dog.y) * Math.min(1, dt * 4);
    } else {
      dog.state = 'foraging';
      dog.y += (-0.1 - dog.y) * Math.min(1, dt * 3);
      if (state.isStorm && dog.y < 0.2) {
        dog.wet = (dog.wet || 0) + dt;
        if (dog.wet > 4) {
          dog.wet = 0;
          dog.sick = (dog.sick || 0) + 20;
          if (dog.sick >= 60) {
            dog.sick = 0;
            state.dogs = state.dogs.filter(d => d.id !== dog.id);
            addPopup('🤢 Untreated rain sickness claimed a pup!', layout.gridLeft + dog.x * layout.tileW, layout.surfaceHeight - 20, '#f87171');
            recordPupDeath();
          }
        }
      }
    }
  });

  updateWitchCycle(dt);
  updateArrows(dt);

  state.popups.forEach(pop => {
    if (pop.life > 2.1) pop.life = 2.1;
    pop.y -= dt * 26;
    pop.life -= dt;
  });
  state.popups = state.popups.filter(pop => pop.life > 0);
  updateHUD();
  updateObjectivesUI();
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