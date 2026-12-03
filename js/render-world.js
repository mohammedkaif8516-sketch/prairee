function draw() {
  if (!state || !ctx) return;
  const W = layout.width;
  const H = layout.height;
  ctx.clearRect(0, 0, W, H);

  const wc = state.witchCycle || {};
  const witchFade = wc.skyFade || 0;
  const skyGrad = ctx.createLinearGradient(0, 0, 0, layout.surfaceHeight);
  skyGrad.addColorStop(0, '#0369a1');
  skyGrad.addColorStop(1, '#e0f2fe');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, layout.surfaceHeight);

  // Abyssal Violet-Indigo Dark Witch Sky & Starry Eclipse Aura
  if (witchFade > 0.01) {
    ctx.save();
    ctx.globalAlpha = witchFade;
    const wSky = ctx.createLinearGradient(0, 0, 0, layout.surfaceHeight);
    wSky.addColorStop(0, '#06020d');
    wSky.addColorStop(0.52, '#240b4c');
    wSky.addColorStop(1, '#581c87');
    ctx.fillStyle = wSky;
    ctx.fillRect(0, 0, W, layout.surfaceHeight);

    // Drifting arcane embers & eclipse stars
    for (let i = 0; i < 20; i++) {
      const sx = (((i * 89 + state.time * (12 + (i % 4) * 4)) % (W + 40)) + (W + 40)) % (W + 40) - 20;
      const sy = 12 + ((i * 37) % 100) / 100 * (layout.surfaceHeight - 24);
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(state.time * 3.1 + i));
      ctx.fillStyle = i % 2 === 0 ? `rgba(232, 121, 249, ${tw * 0.75})` : `rgba(103, 232, 249, ${tw * 0.65})`;
      ctx.beginPath();
      ctx.arc(sx, sy, (i % 3 === 0) ? 2.0 : 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dark aura vignette across surface and upper burrow
    const vig = ctx.createLinearGradient(0, 0, 0, H);
    vig.addColorStop(0, 'rgba(18, 4, 38, 0.25)');
    vig.addColorStop(layout.surfaceHeight / Math.max(1, H), 'rgba(59, 7, 100, 0.34)');
    vig.addColorStop(1, 'rgba(15, 5, 28, 0.42)');
    ctx.fillStyle = vig;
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
    (a.trail || []).forEach((pt, idx) => {
      ctx.globalAlpha = ((idx + 1) / ((a.trail.length || 1) + 1)) * 0.45;
      ctx.fillStyle = a.color || '#fde047';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    ctx.translate(a.x, a.y);
    ctx.rotate(a.angle || 0);
    ctx.fillStyle = a.color || '#fde047';
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-4, -3.5);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-4, 3.5);
    ctx.closePath();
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
    ctx.fillStyle = '#0c0a09';
    ctx.fillText(pop.text, pop.x + 1, pop.y + 1);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
    ctx.restore();
  });
}