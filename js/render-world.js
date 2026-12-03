function draw() {
  if (!state || !ctx) return;
  const W = layout.width;
  const H = layout.height;
  ctx.clearRect(0, 0, W, H);

  const wc = state.witchCycle || {};
  const skyGrad = ctx.createLinearGradient(0, 0, 0, layout.surfaceHeight);
  if (wc.active) {
    skyGrad.addColorStop(0, '#090314');
    skyGrad.addColorStop(0.55, '#2e1065');
    skyGrad.addColorStop(1, '#4c1d95');
  } else {
    skyGrad.addColorStop(0, '#0369a1');
    skyGrad.addColorStop(1, '#e0f2fe');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, layout.surfaceHeight);

  if (wc.active) {
    ctx.save();
    ctx.fillStyle = 'rgba(24, 6, 48, 0.36)';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  ctx.fillStyle = '#4a220a';
  ctx.fillRect(0, layout.gridTop, W, H - layout.gridTop);

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const tx = layout.gridLeft + c * layout.tileW;
      const ty = layout.gridTop + r * layout.tileH;
      if (state.grid[r][c] === 1) {
        ctx.fillStyle = '#170f0a';
        ctx.fillRect(tx + 1, ty + 1, layout.tileW - 2, layout.tileH - 2);
        if (state.rooms[r][c] === 'nursery') {
          ctx.font = '15px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('🪺', tx + layout.tileW * 0.5, ty + layout.tileH * 0.5);
        }
      } else {
        ctx.strokeStyle = 'rgba(0,0,0,0.16)';
        ctx.strokeRect(tx, ty, layout.tileW, layout.tileH);
      }
    }
  }

  drawTalismans();
  drawDogs();
  drawPredators();
  drawWitchAndGhosts();
  drawArrows();
  drawParticles();
  drawPopups();
}

function drawArrows() {
  if (!state || !state.arrows) return;
  state.arrows.forEach(a => {
    if (a.delay > 0) return;
    ctx.save();
    ctx.fillStyle = a.color || '#fde047';
    ctx.beginPath();
    ctx.arc(a.x, a.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

function drawParticles() {
  if (!state || !state.particles) return;
  state.particles.forEach(pt => {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

function drawPopups() {
  if (!state || !state.popups) return;
  state.popups.forEach(pop => {
    ctx.save();
    ctx.globalAlpha = Math.min(1, pop.life);
    ctx.font = '800 12px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
    ctx.restore();
  });
}