function drawDogs() {
  if (!state || !state.dogs) return;
  state.dogs.forEach(dog => {
    const dx = layout.gridLeft + dog.x * layout.tileW;
    const dy = dog.y < 0 ? layout.surfaceHeight - 10 : layout.gridTop + dog.y * layout.tileH;
    ctx.save();
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(dog.role === 'sentinel' ? '🔭' : '🐹', dx, dy);
    ctx.restore();
  });
}

function drawPredators() {
  if (!state || !state.predators) return;
  state.predators.forEach(p => {
    ctx.save();
    ctx.font = '15px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const icon = p.species === 'hawk' ? '🦅' : p.species === 'coyote' ? '🐺' : '🧍';
    ctx.fillText(icon, p.x, p.y);
    ctx.restore();
  });
}