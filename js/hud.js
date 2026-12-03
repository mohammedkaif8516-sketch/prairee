function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

function updateHUD() {
  if (!state) return;
  setText('hud-pop', `${state.dogs.length}/8`);
  setText('hud-food', Math.floor(state.food));
  setText('hud-dirt', Math.floor(state.dirt));
  setText('hud-streak', state.streak);
  setText('hud-town-pop', state.townPopulation.toLocaleString());
  setText('hud-level', `Lv.${state.level}`);
  setText('hud-gold', state.gold);
  setText('hud-diamonds', state.diamonds || 0);
  const deaths = (state.witchCycle && state.witchCycle.cycleDeaths) || 0;
  setText('hud-deaths', `${deaths}/${WITCH_TRIGGER_DEATHS}`);
  setText('hud-day', `D${state.day}·E${state.era}`);
  setText('hud-hygiene', `${Math.round(state.hygiene)}%`);

  const o2Bar = document.getElementById('hud-o2-bar');
  if (o2Bar) o2Bar.style.width = `${Math.max(0, Math.min(100, state.oxygen))}%`;

  const wIcon = document.getElementById('hud-weather-icon');
  const wText = document.getElementById('hud-weather-text');
  const wGauge = document.getElementById('hud-weather-gauge');
  if (wIcon && wText && wGauge) {
    const wc = state.witchCycle || {};
    if (wc.active) {
      wIcon.textContent = '🧙‍♀️';
      wText.textContent = `Witch Sky ${Math.ceil(wc.timeLeft)}s`;
      wGauge.style.width = `${Math.round((wc.timeLeft / WITCH_SKY_DURATION) * 100)}%`;
    } else if (state.isStorm) {
      wIcon.textContent = '⛈️';
      wText.textContent = `${Math.ceil(state.weatherTimer)}s • 🌊 ${Math.round(state.floodLevel)}%`;
      wGauge.style.width = `${Math.round(state.floodLevel)}%`;
    } else {
      wIcon.textContent = '☀️';
      wText.textContent = `Rain in ${Math.ceil(state.weatherTimer)}s`;
      wGauge.style.width = '0%';
    }
  }
}