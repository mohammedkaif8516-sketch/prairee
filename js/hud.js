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
}