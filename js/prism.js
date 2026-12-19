// ============================================================================
// PRISM-SHARD PIERCER (Deep 3m Underground Anti-Witch Crystal Cannon)
// v2: refracting lance, rotating glass gem, geode chamber, charge telegraphing
// ============================================================================
const PRISM_COST = { diamonds: 10, gold: 150 };
const PRISM_FIRE_INTERVAL = 9.8; // one shot per 9.8s
const MAX_PRISMS = 1;
const PRISM_HOTKEY = "i"; // Q is already used by main.js (dig). Change here if P is taken.

// ----------------------------------------------------------------------------
// Render-only effect data lives in a WeakMap so it is never written to saves.
// ----------------------------------------------------------------------------
const _prismFx = new WeakMap();

function _prismRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function _prismGetFx(p) {
  let fx = _prismFx.get(p);
  if (fx) return fx;
  const rnd = _prismRng(Math.floor(Number(p.id) || 1) ^ 0x9e3779b1);
  fx = { beams: [], motes: [], crystals: [], stars: [] };
  for (let i = 0; i < 8; i++) {
    fx.motes.push({ u: rnd(), xOff: (rnd() - 0.5) * 0.7, speed: 0.22 + rnd() * 0.25, size: 0.8 + rnd() * 1.1 });
  }
  // Floor crystals hug the left/right edges so the central dais stays clear.
  const floorX = [0.07, 0.15, 0.23, 0.77, 0.85, 0.93];
  floorX.forEach((x) => {
    fx.crystals.push({ x: x + (rnd() - 0.5) * 0.03, w: 0.06 + rnd() * 0.04, h: 0.16 + rnd() * 0.18, lean: (rnd() - 0.5) * 0.06, dir: 1, ph: rnd() * 6.28 });
  });
  // Ceiling crystals hang down.
  [0.12, 0.34, 0.66, 0.88].forEach((x) => {
    fx.crystals.push({ x: x + (rnd() - 0.5) * 0.05, w: 0.05 + rnd() * 0.03, h: 0.10 + rnd() * 0.12, lean: (rnd() - 0.5) * 0.05, dir: -1, ph: rnd() * 6.28 });
  });
  for (let i = 0; i < 14; i++) {
    fx.stars.push({ x: rnd(), y: rnd(), ph: rnd() * 6.28, sp: 0.8 + rnd() * 2.2, s: 0.5 + rnd() * 0.9 });
  }
  _prismFx.set(p, fx);
  return fx;
}

function _prismMakeBeam(sx, sy, ex, ey) {
  // Shaft rises through the soil, "refracts" at the surface, then bolts to the Witch.
  const surfaceY = Math.min(layout.gridTop, sy - 12);
  const pts = [];
  const N = 8;
  for (let i = 0; i <= N; i++) {
    const jag = i === 0 || i === N ? 0 : (Math.random() - 0.5) * 7;
    pts.push([sx + jag, sy + (surfaceY - sy) * (i / N)]);
  }
  pts.push([ex, ey]);
  return { pts, rx: sx, ry: surfaceY, ex, ey, t: 0, dur: 0.8 };
}

// ----------------------------------------------------------------------------
// Placement helpers
// ----------------------------------------------------------------------------
function isDeep3mRow(r) {
  return r === ROWS - 1;
}

function prismAtCell(r, c) {
  if (!state || !Array.isArray(state.prisms)) return null;
  return state.prisms.find((x) => x.r === r && x.c === c) || null;
}

function prismDropValid(r, c, room) {
  if (!isDeep3mRow(r) || c < 0 || c >= COLS) return false;
  if (state.grid?.[r]?.[c] !== 1) return false;
  if (state.rooms?.[r]?.[c]) return false;
  if (typeof larderAtCell === "function" && larderAtCell(r, c)) return false;
  const existing = prismAtCell(r, c);
  return !existing || existing === room;
}

function placePrismAt(r, c) {
  if (!state || r < 0 || r >= ROWS || c < 0 || c >= COLS) return false;
  if (state.tool && state.tool !== "prism" && state.mode && state.mode !== "prism") return false;
  if (!isDeep3mRow(r)) {
    toast("💎 Prism-Shard Piercer must be built at 3m depth (bottom row)!", 2500);
    return false;
  }
  if (state.grid[r]?.[c] !== 1) {
    toast("Dig out the 3m bottom-row tile first!", 2500);
    return false;
  }
  if (state.rooms?.[r]?.[c] || (typeof larderAtCell === "function" && larderAtCell(r, c))) {
    toast("That tile already has a room.", 2000);
    return false;
  }
  state.prisms = state.prisms || [];
  if (state.prisms.length >= MAX_PRISMS) {
    toast(`You can only build ${MAX_PRISMS} Prism-Shard Piercer! Drag or right-click it to manage.`, 2500);
    return false;
  }
  if ((state.diamonds || 0) < PRISM_COST.diamonds || (state.gold || 0) < PRISM_COST.gold) {
    toast(`Need ${PRISM_COST.diamonds}💎 and ${PRISM_COST.gold}🪙 to build the Prism-Shard Piercer!`, 2500);
    return false;
  }

  state.diamonds -= PRISM_COST.diamonds;
  state.gold -= PRISM_COST.gold;
  state.prisms.push({
    id: Date.now() + Math.random(),
    r,
    c,
    charge: PRISM_FIRE_INTERVAL, // ready to fire on first Witch encounter
    recoil: 0,
    buildAnim: 0,
  });

  const px = layout.gridLeft + (c + 0.5) * layout.tileW;
  const py = layout.gridTop + (r + 0.5) * layout.tileH;
  if (typeof sfx !== "undefined" && sfx.playBuild) sfx.playBuild();
  spawnParticles(px, py, ["#67e8f9", "#e0f2fe", "#ffffff", "#38bdf8"], 32, 1.15);
  addPopup(`💎 Prism-Shard Piercer Built (-${PRISM_COST.diamonds}💎 -${PRISM_COST.gold}🪙)`, px, py - 14, "#67e8f9");
  updateHUD();
  return true;
}

// ----------------------------------------------------------------------------
// Simulation
// ----------------------------------------------------------------------------
function updatePrisms(dt) {
  if (!state || !Array.isArray(state.prisms) || state.prisms.length === 0) return;

  const wc = state.witchCycle;
  const witchTargetable = !!(wc && wc.active && wc.witch && wc.witch.hp > 0 && wc.witch.entryT >= 0.5);
  const u = Math.min(layout.tileW, layout.tileH) / 76;

  state.prisms.forEach((p) => {
    const fx = _prismGetFx(p);
    p.buildAnim = Math.min(1, (p.buildAnim ?? 1) + dt * 2.4);
    p.recoil = Math.max(0, (p.recoil || 0) - dt * 1.8);

    fx.beams = fx.beams.filter((b) => {
      b.t += dt;
      return b.t < b.dur;
    });

    const moteBoost = witchTargetable ? 2.1 : 1.0;
    fx.motes.forEach((m) => {
      m.u = (m.u + dt * m.speed * moteBoost) % 1;
    });

    // Charge steadily up to the full interval (reduced by adjacent Talisman Books)
    const fireInterval = typeof getPrismFireInterval === "function" ? getPrismFireInterval(p) : PRISM_FIRE_INTERVAL;
    p.charge = Math.min(fireInterval, (p.charge ?? fireInterval) + dt);

    // Underground Prism spots active Barn Owl and shoos every 4.0s (faster with Resonant Ward)
    p.owlShooCd = Math.max(0, (p.owlShooCd || 0) - dt);
    const owl = typeof getActiveBarnOwl === "function" ? getActiveBarnOwl() : null;
    if (owl && p.owlShooCd <= 0) {
      p.owlShooCd = typeof getPrismOwlInterval === "function" ? getPrismOwlInterval(p) : 4.0;
      p.recoil = 1;
      const px = layout.gridLeft + (p.c + 0.5) * layout.tileW;
      const py = layout.gridTop + (p.r + 0.5) * layout.tileH;
      fx.beams.push(_prismMakeBeam(px, py - 8 * u, owl.x, owl.y));
      if (typeof damageBarnOwl === "function") {
        damageBarnOwl(1, owl.x, owl.y);
      }
    }

    if (witchTargetable && p.charge >= fireInterval) {
      p.charge = 0;
      p.recoil = 1;
      const px = layout.gridLeft + (p.c + 0.5) * layout.tileW;
      const py = layout.gridTop + (p.r + 0.5) * layout.tileH;
      const wx = wc.witch.x;
      const wy = wc.witch.y;

      fx.beams.push(_prismMakeBeam(px, py - 8 * u, wx, wy));

      if (typeof fireStructureArrowAtWitch === "function") {
        fireStructureArrowAtWitch(px, py - 8 * u, "#67e8f9");
      }
      if (typeof sfx !== "undefined" && (sfx.playPrismFire || sfx.playArrow)) {
        (sfx.playPrismFire || sfx.playArrow)();
      }
      spawnParticles(px, py - 6 * u, ["#ffffff", "#67e8f9", "#38bdf8", "#a5f3fc"], 22, 1.0);
      spawnParticles(px, Math.min(layout.gridTop, py - 20), ["#ffffff", "#f0abfc", "#fde68a", "#67e8f9"], 16, 0.9);
      spawnParticles(wx, wy, ["#ffffff", "#a5f3fc", "#67e8f9"], 14, 0.9);
      addPopup("💎 Prism Lance!", px, py - 20 * u, "#67e8f9");
    }
  });
}

// ----------------------------------------------------------------------------
// Drawing helpers
// ----------------------------------------------------------------------------
function _prismMix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

// Rotating translucent octahedron (the glass prism). Draws around (cx, cy).
function _prismDrawGem(cx, cy, cw, ch, rot, alpha) {
  const tilt = ch * 0.22;
  const DARK = [3, 76, 128];
  const LIGHT = [214, 240, 252];
  const E = [];
  for (let k = 0; k < 4; k++) {
    const a = rot + (k * Math.PI) / 2;
    E.push({ x: Math.cos(a) * cw, y: Math.sin(a) * tilt });
  }
  const faces = [];
  for (let k = 0; k < 4; k++) {
    const e1 = E[k];
    const e2 = E[(k + 1) % 4];
    const am = rot + ((k + 0.5) * Math.PI) / 2;
    const facing = Math.sin(am);
    const lit = 0.5 + 0.5 * Math.cos(am + 2.2);
    faces.push({ pts: [[0, -ch], [e1.x, e1.y], [e2.x, e2.y]], z: facing + 0.01, lit: Math.min(1, lit * 0.85 + 0.25) });
    faces.push({ pts: [[0, ch], [e2.x, e2.y], [e1.x, e1.y]], z: facing - 0.01, lit: lit * 0.65 });
  }
  faces.sort((a, b) => a.z - b.z);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineJoin = "round";
  faces.forEach((f) => {
    const col = _prismMix(DARK, LIGHT, f.lit);
    const a = (f.z > 0 ? 0.86 : 0.45) * alpha;
    ctx.fillStyle = `rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${a})`;
    ctx.beginPath();
    ctx.moveTo(f.pts[0][0], f.pts[0][1]);
    ctx.lineTo(f.pts[1][0], f.pts[1][1]);
    ctx.lineTo(f.pts[2][0], f.pts[2][1]);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(224,242,254,${(f.z > 0 ? 0.42 : 0.2) * alpha})`;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  });
  // Bright inner core
  const core = ctx.createRadialGradient(0, 0, 0, 0, 0, ch * 0.55);
  core.addColorStop(0, `rgba(255,255,255,${0.55 * alpha})`);
  core.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.ellipse(0, 0, cw * 0.7, ch * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function _prismCrystal(x, baseY, dir, bw, bh, lean, glow, t, ph, u) {
  const tipX = x + lean;
  const tipY = baseY - dir * bh;
  const shY = baseY - dir * bh * 0.78;
  const shL = x - bw * 0.34 + lean * 0.8;
  const shR = x + bw * 0.34 + lean * 0.8;

  const g = ctx.createLinearGradient(x, baseY, tipX, tipY);
  g.addColorStop(0, "rgba(30,41,110,0.95)");
  g.addColorStop(0.55, `rgba(14,165,233,${0.5 + glow * 0.3})`);
  g.addColorStop(1, `rgba(190,228,250,${0.62 + glow * 0.15})`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - bw / 2, baseY);
  ctx.lineTo(shL, shY);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(shR, shY);
  ctx.lineTo(x + bw / 2, baseY);
  ctx.closePath();
  ctx.fill();

  // Shadowed right facet
  ctx.fillStyle = "rgba(2,6,23,0.38)";
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(shR, shY);
  ctx.lineTo(x + bw / 2, baseY);
  ctx.lineTo(x + lean * 0.25, baseY);
  ctx.closePath();
  ctx.fill();

  // Edge + center ridge
  ctx.strokeStyle = "rgba(186,230,253,0.5)";
  ctx.lineWidth = 0.7 * u;
  ctx.beginPath();
  ctx.moveTo(x - bw / 2, baseY);
  ctx.lineTo(shL, shY);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(shR, shY);
  ctx.lineTo(x + bw / 2, baseY);
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(x + lean * 0.25, baseY);
  ctx.stroke();

  // Tip twinkle
  const tw = 0.5 + 0.5 * Math.sin(t * 2.2 + ph);
  ctx.fillStyle = `rgba(255,255,255,${0.14 + 0.42 * tw * (0.35 + glow)})`;
  ctx.beginPath();
  ctx.arc(tipX, tipY, 1.2 * u, 0, Math.PI * 2);
  ctx.fill();
}

function _prismTrace(pts, frac) {
  const seg = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    seg.push(l);
    total += l;
  }
  let remain = total * frac;
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < seg.length && remain > 0; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    if (remain >= seg[i]) {
      ctx.lineTo(x1, y1);
      remain -= seg[i];
    } else {
      const f = remain / seg[i];
      ctx.lineTo(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f);
      remain = 0;
    }
  }
}

function _prismDrawBeam(b, u) {
  const k = b.t / b.dur;
  const fade = Math.pow(Math.max(0, 1 - k), 0.85);
  const grow = Math.min(1, k * 7);
  if (fade <= 0) return;

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Layered lance: wide glow, cyan body, white core
  const layers = [
    ["rgba(56,189,248,0.14)", 13 * u],
    ["rgba(103,232,249,0.42)", 6 * u],
    ["rgba(235,250,255,0.8)", 2.2 * u],
  ];
  layers.forEach(([col, wd]) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = wd * fade;
    ctx.beginPath();
    _prismTrace(b.pts, grow);
    ctx.stroke();
  });

  // Spectral dispersion after refraction at the surface
  if (grow > 0.45) {
    const dx = b.ex - b.rx;
    const dy = b.ey - b.ry;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const spread = 11 * u * fade;
    [["rgba(240,171,252,0.32)", -1], ["rgba(253,230,138,0.3)", 1], ["rgba(125,211,252,0.28)", 0.45]].forEach(([col, s]) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.5 * u * fade;
      ctx.beginPath();
      ctx.moveTo(b.rx, b.ry);
      ctx.lineTo(b.ex + nx * spread * s, b.ey + ny * spread * s);
      ctx.stroke();
    });
  }

  // Refraction flare at the surface
  const fr = (12 + 9 * (1 - k)) * u * fade;
  if (fr > 0.5) {
    const fg = ctx.createRadialGradient(b.rx, b.ry, 0, b.rx, b.ry, fr);
    fg.addColorStop(0, `rgba(255,255,255,${0.65 * fade})`);
    fg.addColorStop(0.4, `rgba(103,232,249,${0.32 * fade})`);
    fg.addColorStop(1, "rgba(56,189,248,0)");
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(b.rx, b.ry, fr, 0, Math.PI * 2);
    ctx.fill();
    // Four-point star
    ctx.fillStyle = `rgba(255,255,255,${0.5 * fade})`;
    const sl = fr * 1.3;
    const sw = 1.4 * u;
    ctx.beginPath();
    ctx.moveTo(b.rx - sl, b.ry);
    ctx.lineTo(b.rx, b.ry - sw);
    ctx.lineTo(b.rx + sl, b.ry);
    ctx.lineTo(b.rx, b.ry + sw);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(b.rx, b.ry - sl);
    ctx.lineTo(b.rx + sw, b.ry);
    ctx.lineTo(b.rx, b.ry + sl);
    ctx.lineTo(b.rx - sw, b.ry);
    ctx.closePath();
    ctx.fill();
  }

  // Impact burst at the Witch
  if (k > 0.1) {
    const ik = Math.min(1, (k - 0.1) / 0.9);
    const ir = (6 + ik * 34) * u;
    ctx.strokeStyle = `rgba(165,243,252,${0.55 * (1 - ik)})`;
    ctx.lineWidth = 2.4 * u * (1 - ik) + 0.5;
    ctx.beginPath();
    ctx.arc(b.ex, b.ey, ir, 0, Math.PI * 2);
    ctx.stroke();
    const ig = ctx.createRadialGradient(b.ex, b.ey, 0, b.ex, b.ey, 16 * u);
    ig.addColorStop(0, `rgba(255,255,255,${0.5 * (1 - ik)})`);
    ig.addColorStop(1, "rgba(103,232,249,0)");
    ctx.fillStyle = ig;
    ctx.beginPath();
    ctx.arc(b.ex, b.ey, 16 * u, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function _prismDrawReticle(wx, wy, prog, t, u) {
  const a = Math.min(1, (prog - 0.8) / 0.2);
  if (a <= 0) return;
  const r = (19 + Math.sin(t * 6) * 2) * u;
  ctx.save();
  ctx.translate(wx, wy);
  ctx.rotate(t * 1.6);
  ctx.strokeStyle = `rgba(165,243,252,${0.85 * a})`;
  ctx.lineWidth = 1.5 * u;
  ctx.setLineDash([6 * u, 5 * u]);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.rotate(-t * 3.2);
  ctx.strokeStyle = `rgba(255,255,255,${0.9 * a})`;
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(r + 2 * u, 0);
    ctx.lineTo(r + 8 * u, 0);
    ctx.stroke();
  }
  ctx.restore();
}


// ----------------------------------------------------------------------------
// Main draw
// ----------------------------------------------------------------------------

function _prismDrawShiningCrossbow(cx, cy, u, prog, recoil, t, alpha = 1, hot = false) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const pulse = 0.85 + 0.15 * Math.sin(t * (hot ? 8 : 3.5));
  const drawPull = prog * 7.5 * u - recoil * 9.5 * u;
  const snapForward = recoil * 5.5 * u;
  const prodY = -3.5 * u - snapForward;

  // Radiant cyan-white aura behind the shining X-bow
  const glowR = (26 + prog * 8 + recoil * 10) * u * pulse;
  const glow = ctx.createRadialGradient(0, -2 * u, 1.5 * u, 0, -2 * u, glowR);
  glow.addColorStop(0, `rgba(255, 255, 255, ${0.42 + prog * 0.25 + recoil * 0.28})`);
  glow.addColorStop(0.5, `rgba(103, 232, 249, ${0.24 + prog * 0.16})`);
  glow.addColorStop(1, "rgba(56, 189, 248, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, -2 * u, glowR, 0, Math.PI * 2);
  ctx.fill();

  // Crossbow limbs (swept upward/outward in an X-bow arc)
  const limbSpanX = (18.5 + prog * 2.2) * u;
  const limbY = -10.5 * u + drawPull * 0.35;
  const tipY = -4.0 * u + drawPull * 0.55;

  const drawLimb = (side) => {
    const lx = side * limbSpanX;
    const midX = side * limbSpanX * 0.58;
    const midY = limbY - 4.5 * u;

    const limbGrad = ctx.createLinearGradient(0, -6 * u, lx, tipY);
    limbGrad.addColorStop(0, "#e0f2fe");
    limbGrad.addColorStop(0.55, "#38bdf8");
    limbGrad.addColorStop(1, "#ffffff");

    ctx.save();
    ctx.shadowColor = "#67e8f9";
    ctx.shadowBlur = (7 + prog * 6) * u * pulse;

    ctx.strokeStyle = "#082f49";
    ctx.lineWidth = 4.2 * u;
    ctx.beginPath();
    ctx.moveTo(0, -6.5 * u);
    ctx.quadraticCurveTo(midX, midY, lx, tipY);
    ctx.stroke();

    ctx.strokeStyle = limbGrad;
    ctx.lineWidth = 2.4 * u;
    ctx.beginPath();
    ctx.moveTo(0, -6.5 * u);
    ctx.quadraticCurveTo(midX, midY, lx, tipY);
    ctx.stroke();

    // Shining crystal tip at each bow limb
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(lx, tipY - 3.6 * u);
    ctx.lineTo(lx + side * 2.4 * u, tipY);
    ctx.lineTo(lx, tipY + 3.6 * u);
    ctx.lineTo(lx - side * 2.4 * u, tipY);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    return { x: lx, y: tipY };
  };

  const leftTip = drawLimb(-1);
  const rightTip = drawLimb(1);

  // Bowstring pulled back toward the nock as charge builds
  const nockX = 0;
  const nockY = 12.5 * u + drawPull * 0.65;
  const strGrad = ctx.createLinearGradient(leftTip.x, leftTip.y, rightTip.x, rightTip.y);
  strGrad.addColorStop(0, "#ffffff");
  strGrad.addColorStop(0.5, prog >= 1 ? "#fef08a" : "#a5f3fc");
  strGrad.addColorStop(1, "#ffffff");

  ctx.save();
  ctx.shadowColor = "#a5f3fc";
  ctx.shadowBlur = 5 * u;
  ctx.strokeStyle = strGrad;
  ctx.lineWidth = 1.5 * u;
  ctx.beginPath();
  ctx.moveTo(leftTip.x, leftTip.y);
  ctx.lineTo(nockX, nockY);
  ctx.lineTo(rightTip.x, rightTip.y);
  ctx.stroke();
  ctx.restore();

  // Central X-bow stock / rail pointing straight upward toward the Witch
  const stockGrad = ctx.createLinearGradient(0, 15 * u, 0, -16 * u);
  stockGrad.addColorStop(0, "#0f172a");
  stockGrad.addColorStop(0.5, "#1e3a8a");
  stockGrad.addColorStop(1, "#67e8f9");
  ctx.strokeStyle = "#a5f3fc";
  ctx.lineWidth = 4.2 * u;
  ctx.beginPath();
  ctx.moveTo(0, 14.5 * u);
  ctx.lineTo(0, -14.5 * u);
  ctx.stroke();

  ctx.strokeStyle = stockGrad;
  ctx.lineWidth = 2.2 * u;
  ctx.beginPath();
  ctx.moveTo(0, 14.0 * u);
  ctx.lineTo(0, -14.0 * u);
  ctx.stroke();

  // Nocked Shining Crystal Arrow (aimed upward; hides briefly on recoil)
  if (recoil < 0.65) {
    const tipY = -23.5 * u + prodY * 0.45;
    const tailY = nockY;

    ctx.save();
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = (8 + prog * 8) * u * pulse;

    // Arrow shaft
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.2 * u;
    ctx.beginPath();
    ctx.moveTo(0, tailY);
    ctx.lineTo(0, tipY + 6 * u);
    ctx.stroke();

    // Glowing cyan-white crystal arrowhead
    const headGrad = ctx.createLinearGradient(0, tipY, 0, tipY + 9 * u);
    headGrad.addColorStop(0, "#ffffff");
    headGrad.addColorStop(0.55, "#67e8f9");
    headGrad.addColorStop(1, "#0284c7");
    ctx.fillStyle = headGrad;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 0.9 * u;
    ctx.beginPath();
    ctx.moveTo(0, tipY);
    ctx.lineTo(5.2 * u, tipY + 7.5 * u);
    ctx.lineTo(0, tipY + 5.2 * u);
    ctx.lineTo(-5.2 * u, tipY + 7.5 * u);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tail fletching vanes
    ctx.fillStyle = prog >= 1 ? "#fef08a" : "#a5f3fc";
    ctx.beginPath();
    ctx.moveTo(0, tailY - 1 * u);
    ctx.lineTo(-4.2 * u, tailY + 2.5 * u);
    ctx.lineTo(0, tailY + 1.5 * u);
    ctx.lineTo(4.2 * u, tailY + 2.5 * u);
    ctx.closePath();
    ctx.fill();

    // Sparkling tip star when charged
    if (prog >= 0.95 && typeof drawFourPointStar === "function") {
      ctx.fillStyle = "#ffffff";
      drawFourPointStar(0, tipY - 1.5 * u, (3.2 + Math.sin(t * 9) * 0.8) * u, 1.1 * u, t * 3);
    }
    ctx.restore();
  }

  ctx.restore();
}

function _prismDrawPlacementPreview(t, w, h, u) {
  if (!(state.tool === "prism" || state.mode === "prism")) return;
  if ((state.prisms || []).length >= MAX_PRISMS) return;
  if (!state.hoverPos || typeof burrowCellAt !== "function") return;

  const cell = burrowCellAt(state.hoverPos.x, state.hoverPos.y);
  if (!cell || prismAtCell(cell.row, cell.col)) return;

  const valid = prismDropValid(cell.row, cell.col, null);
  const gx = layout.gridLeft + cell.col * w;
  const gy = layout.gridTop + cell.row * h;
  const cx = gx + w * 0.5;
  const cy = gy + h * 0.5;

  ctx.save();
  ctx.strokeStyle = valid ? "rgba(165,243,252,0.8)" : "rgba(248,113,113,0.7)";
  ctx.lineWidth = 1.6 * u;
  ctx.setLineDash([4 * u, 4 * u]);
  ctx.beginPath();
  ctx.roundRect(gx + 4 * u, gy + 4 * u, w - 8 * u, h - 8 * u, 7 * u);
  ctx.stroke();
  ctx.setLineDash([]);

  if (valid) {
    _prismDrawShiningCrossbow(cx, cy, u, 1, 0, t, 0.72, false);
  }
  ctx.restore();
}

function drawPrisms() {
  if (!state || state.view !== "burrow") return;
  const t = state.time ?? performance.now() / 1000;
  const w = layout.tileW;
  const h = layout.tileH;
  const u = Math.min(w, h) / 76;

  _prismDrawPlacementPreview(t, w, h, u);

  if (!Array.isArray(state.prisms) || state.prisms.length === 0) return;
  const wc = state.witchCycle;
  const witchActive = !!(wc && wc.active && wc.witch && wc.witch.hp > 0);

  state.prisms.forEach((p) => {
    const fx = _prismGetFx(p);
    const drag = state.prismDrag && state.prismDrag.room === p;
    const x = drag ? state.prismDrag.px - w / 2 : layout.gridLeft + p.c * w;
    const y = drag ? state.prismDrag.py - h / 2 : layout.gridTop + p.r * h;
    const sc = p.buildAnim ?? 1;
    const recoil = p.recoil || 0;
    const fireInterval = typeof getPrismFireInterval === "function" ? getPrismFireInterval(p) : PRISM_FIRE_INTERVAL;
    const prog = Math.min(1, (p.charge || 0) / fireInterval);
    const ready = prog >= 1;
    const hot = witchActive || ready;
    const cx = w * 0.5;
    const cy = h * 0.52;

    ctx.save();
    if (drag) ctx.globalAlpha = 0.86;
    ctx.translate(x + cx, y + cy);
    ctx.scale(sc, sc);
    ctx.translate(-cx, -cy);

    _prismDrawShiningCrossbow(cx, cy, u, prog, recoil, t, 1, hot);

    ctx.restore();

    if (witchActive) _prismDrawReticle(wc.witch.x, wc.witch.y, prog, t, u);
    fx.beams.forEach((bm) => _prismDrawBeam(bm, u));
  });
  }
// ----------------------------------------------------------------------------
// Removal + info menu
// ----------------------------------------------------------------------------
function removePrism(room) {
  closeRoomMenu();
  if (!state || !state.running || state.paused || !room) return;
  const idx = (state.prisms || []).indexOf(room);
  if (idx === -1) return;

  const rDia = Math.floor(PRISM_COST.diamonds / 2);
  const rGold = Math.floor(PRISM_COST.gold / 2);
  state.prisms.splice(idx, 1);
  state.diamonds = (state.diamonds || 0) + rDia;
  state.gold = (state.gold || 0) + rGold;

  const px = layout.gridLeft + (room.c + 0.5) * layout.tileW;
  const py = layout.gridTop + (room.r + 0.5) * layout.tileH;
  if (typeof sfx !== "undefined" && sfx.playBuild) sfx.playBuild();
  spawnParticles(px, py, ["#67e8f9", "#e0f2fe", "#94a3b8"], 16, 0.9);
  addPopup(`Removed Prism-Shard Piercer (+${rDia}💎 +${rGold}🪙)`, px, py, "#67e8f9");
  updateHUD();
}

function openPrismMenu(clientX, clientY, room) {
  if (!state || !state.running || state.paused || !room) return false;
  const menu = document.getElementById("room-menu");
  if (!menu) return false;
  menuCtx = null;

  const rDia = Math.floor(PRISM_COST.diamonds / 2);
  const rGold = Math.floor(PRISM_COST.gold / 2);
  const fireInterval = typeof getPrismFireInterval === "function" ? getPrismFireInterval(room) : PRISM_FIRE_INTERVAL;
  const wardCount = typeof getPrismAdjacentTalismanCount === "function" ? getPrismAdjacentTalismanCount(room) : 0;
  const wardNote = wardCount > 0 ? ` <b>📕 Resonant Ward ×${wardCount} active!</b>` : " Place a 📕 Talisman next to it for faster cooldown.";
  const pct = Math.round(Math.min(1, (room.charge || 0) / fireInterval) * 100);

  menu.innerHTML = `<div class="rm-title">💎 Prism-Shard Piercer</div>
    <div class="rm-sub">Deep 3m anti-Witch crystal cannon. Fires <b>1 piercing lance every ${fireInterval}s</b> whenever the Witch arrives (immune to W-rune locks).${wardNote} Charge: <b>${pct}%</b>. Drag along the 3m bottom row to move.</div>
    <button type="button" class="rm-cancel" id="rm-remove">🗑️ Remove Prism (+${rDia}💎 +${rGold}🪙)</button>
    <button type="button" class="rm-cancel" id="rm-cancel">Close</button>`;
  menu.classList.add("show");

  const mw = menu.offsetWidth, mh = menu.offsetHeight;
  menu.style.left = Math.max(8, Math.min(window.innerWidth - mw - 8, clientX - mw / 2)) + "px";
  menu.style.top = Math.max(8, Math.min(window.innerHeight - mh - 8, clientY - mh - 12 < 8 ? clientY + 12 : clientY - mh - 12)) + "px";

  document.getElementById("rm-cancel")?.addEventListener("click", closeRoomMenu);
  const rmBtn = document.getElementById("rm-remove");
  let armed = false;
  rmBtn?.addEventListener("click", () => {
    if (!armed) {
      armed = true;
      rmBtn.textContent = "⚠️ Tap again to confirm removal";
      rmBtn.style.borderColor = "#ef4444";
      rmBtn.style.color = "#fecaca";
      return;
    }
    removePrism(room);
  });
  return true;
}

// ----------------------------------------------------------------------------
// Input: place / drag / right-click / long-press
// ----------------------------------------------------------------------------
(function installPrismInput() {
  let pending = null;
  const isCanvas = (e) => typeof canvas !== "undefined" && e.target === canvas;
  const isPrismTool = () => !!(state && (state.tool === "prism" || state.mode === "prism"));
  const clearPending = () => {
    if (pending && pending.timer) clearTimeout(pending.timer);
    pending = null;
  };

  window.addEventListener("pointerdown", (e) => {
    if (!isCanvas(e) || e.button > 0 || !state || !state.running || state.paused || state.view !== "burrow") return;
    if (typeof burrowCellAt !== "function") return;
    const cell = burrowCellAt(e.clientX, e.clientY);
    if (!cell) return;

    const room = prismAtCell(cell.row, cell.col);
    if (room) {
      e.preventDefault();
      e.stopImmediatePropagation();
      closeRoomMenu();
      pending = { room, sx: e.clientX, sy: e.clientY, id: e.pointerId };
      if (e.pointerType === "touch") {
        pending.timer = setTimeout(() => {
          if (pending && !state.prismDrag) {
            const p = pending;
            pending = null;
            openPrismMenu(p.sx, p.sy, p.room);
          }
        }, 500);
      }
      return;
    }

    if (isPrismTool()) {
      e.preventDefault();
      e.stopImmediatePropagation();
      closeRoomMenu();
      const placed = placePrismAt(cell.row, cell.col);
      if (placed && state) {
        state.tool = "dig";
        state.mode = "dig";
        syncPrismButton();
      }
    }
  }, true);

  window.addEventListener("pointermove", (e) => {
    if (!pending || e.pointerId !== pending.id) return;
    const rect = canvas.getBoundingClientRect();
    if (!state.prismDrag) {
      if (Math.hypot(e.clientX - pending.sx, e.clientY - pending.sy) < 6) return;
      clearTimeout(pending.timer);
      state.prismDrag = { room: pending.room, px: 0, py: 0 };
      canvas.style.cursor = "grabbing";
    }
    state.prismDrag.px = e.clientX - rect.left;
    state.prismDrag.py = e.clientY - rect.top;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);

  window.addEventListener("pointerup", (e) => {
    if (!pending || e.pointerId !== pending.id) return;
    const d = state.prismDrag;
    const p = pending;
    clearPending();
    canvas.style.cursor = "";
    if (!d) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    state.prismDrag = null;

    const cell = typeof burrowCellAt === "function" ? burrowCellAt(e.clientX, e.clientY) : null;
    if (cell && prismDropValid(cell.row, cell.col, p.room)) {
      if (cell.row !== p.room.r || cell.col !== p.room.c) {
        p.room.r = cell.row;
        p.room.c = cell.col;
        if (typeof sfx !== "undefined" && sfx.playBuild) sfx.playBuild();
        addPopup(
          "💎 Prism-Shard Piercer moved",
          layout.gridLeft + (cell.col + 0.5) * layout.tileW,
          layout.gridTop + (cell.row + 0.5) * layout.tileH - 14,
          "#67e8f9"
        );
      }
    } else {
      const rect = canvas.getBoundingClientRect();
      addPopup("Needs an empty dug 3m bottom-row tile", e.clientX - rect.left, e.clientY - rect.top, "#fca5a5");
    }
  }, true);

  window.addEventListener("pointercancel", () => {
    clearPending();
    if (state) state.prismDrag = null;
    if (typeof canvas !== "undefined" && canvas) canvas.style.cursor = "";
  }, true);

  window.addEventListener("contextmenu", (e) => {
    if (!isCanvas(e) || typeof burrowCellAt !== "function") return;
    const cell = burrowCellAt(e.clientX, e.clientY);
    if (!cell) return;
    const room = prismAtCell(cell.row, cell.col);
    if (!room) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    openPrismMenu(e.clientX, e.clientY, room);
  }, true);
})();

// ----------------------------------------------------------------------------
// Toolbar button + hotkey
// ----------------------------------------------------------------------------
(function installPrismToolbarAndHotkey() {
  function syncPrismButton() {
    const btn = document.getElementById("btn-prism");
    if (!btn) return;
    const active = !!(state && (state.tool === "prism" || state.mode === "prism"));
    btn.classList.toggle("active", active);
    btn.classList.toggle("selected", active);
    btn.setAttribute("aria-pressed", active ? "true" : "false");

    const count = (state?.prisms || []).length;
    btn.disabled = count >= MAX_PRISMS;
    btn.style.opacity = count >= MAX_PRISMS ? "0.6" : "";

    const costEl = document.getElementById("cost-prism");
    if (costEl) {
      costEl.textContent = count >= MAX_PRISMS ? `${count}/${MAX_PRISMS}` : `${PRISM_COST.diamonds}💎·${PRISM_COST.gold}🪙`;
    }
  }

  function selectPrismTool() {
    if (!state || !state.running || state.paused) return;
    if (state.tool === "prism") {
      state.tool = "dig";
      state.mode = "dig";
    } else {
      state.tool = "prism";
      state.mode = "prism";
    }
    document.querySelectorAll(".tool-btn[data-tool]").forEach((el) => {
      const isThis = el.dataset.tool === state.tool;
      el.classList.toggle("active", isThis);
      el.classList.toggle("selected", isThis);
    });
    if (typeof closeRoomMenu === "function") closeRoomMenu();
    if (typeof updateHUD === "function") updateHUD();
    syncPrismButton();
  }

  function clearPrismIfOtherTool(el) {
    if (!state || !el) return;
    const t = el.dataset && el.dataset.tool;
    if (t && t !== "prism") {
      if (state.tool === "prism") state.tool = t;
      if (state.mode === "prism") state.mode = t;
    } else if (el.id && el.id !== "btn-prism") {
      if (state.tool === "prism") state.tool = "dig";
      if (state.mode === "prism") state.mode = "dig";
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    const btn = document.getElementById("btn-prism");
    if (btn) {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        selectPrismTool();
      }, true);
    }
    document.querySelectorAll("#bottom-bar .game-btn").forEach((el) => {
      if (el.id === "btn-prism") return;
      el.addEventListener("pointerdown", () => clearPrismIfOtherTool(el), true);
      el.addEventListener("click", () => clearPrismIfOtherTool(el), true);
    });
    syncPrismButton();
  });

  window.addEventListener("keydown", (e) => {
    if (!state || !state.running || state.paused) return;
    if (typeof codexOpen !== "undefined" && codexOpen) return;
    const tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.target?.isContentEditable) return;
    if (e.key && e.key.toLowerCase() === PRISM_HOTKEY && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      selectPrismTool();
    }
  });

  setInterval(syncPrismButton, 250);
})();

// ============================================================================
// PRISM-SHARD PIERCER LV.2 UPGRADE (TWIN CRYSTAL LANCES)
// ============================================================================
(function installPrismLv2Upgrade() {
  // 1. Trigger a 2nd staggered crystal lance whenever a Lv.2 Prism fires at Witch/Owl
  const origDamageWitch = window.damageWitch;
  if (typeof origDamageWitch === "function") {
    let prismEchoLock = false;
    window.damageWitch = function wrappedPrismDamageWitch(amount = 1) {
      const res = origDamageWitch.apply(this, arguments);
      // If a Lv.2 Prism just fired (detected via recent recoil > 0.7), fire twin follow-up lance
      if (!prismEchoLock && state && Array.isArray(state.prisms)) {
        const lv2 = state.prisms.find((p) => p && (p.lv || 1) >= 2 && (p.recoil || 0) > 0.7 && !p._echoSent);
        if (lv2) {
          lv2._echoSent = true;
          setTimeout(() => {
            lv2._echoSent = false;
            if (!state || !state.witchCycle || !state.witchCycle.active || !state.witchCycle.witch || state.witchCycle.witch.hp <= 0) return;
            prismEchoLock = true;
            try {
              const px = layout.gridLeft + (lv2.c + 0.5) * layout.tileW;
              const py = layout.gridTop + (lv2.r + 0.5) * layout.tileH;
              if (state.witchCycle.fx) {
                state.witchCycle.fx.push({
                  type: "prismTwin",
                  x1: px + 6,
                  y1: py - 6,
                  x2: state.witchCycle.witch.x,
                  y2: state.witchCycle.witch.y,
                  t: 0,
                  dur: 0.65,
                  seed: Math.random() * 100,
                });
              }
              origDamageWitch(1);
              if (typeof addPopup === "function") {
                addPopup("💎 Twin Lance! -1 HP", state.witchCycle.witch.x, state.witchCycle.witch.y - 24, "#67e8f9");
              }
            } finally {
              prismEchoLock = false;
            }
          }, 180);
        }
      }
      return res;
    };
  }

  // 2. Inject Lv.2 Upgrade button into #room-menu whenever a Prism is right-clicked
  function injectPrismUpgradeButton() {
    const menu = document.getElementById("room-menu");
    if (!menu || !menu.classList.contains("show")) return;
    const title = menu.querySelector(".rm-title");
    if (!title || !/prism/i.test(title.textContent || "")) return;
    if (menu.querySelector("#rm-prism-upgrade, #rm-prism-lv2-badge")) return;

    const prism = state && Array.isArray(state.prisms) ? state.prisms[0] : null;
    if (!prism) return;

    const rmRemove = menu.querySelector("#rm-remove") || menu.querySelector(".rm-cancel");
    if ((prism.lv || 1) >= 2) {
      const badge = document.createElement("div");
      badge.id = "rm-prism-lv2-badge";
      badge.className = "rm-sub";
      badge.style.color = "#fde047";
      badge.textContent = "⭐ Upgraded to Lv.2 (Twin Crystal Lances)";
      if (rmRemove) rmRemove.insertAdjacentElement("beforebegin", badge);
      else menu.appendChild(badge);
      return;
    }

    const label =
      typeof formatUpgradeBtnLabel === "function"
        ? formatUpgradeBtnLabel("prism")
        : "⬆️ Upgrade to Lv.2 (Twin Crystal Lances)";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "rm-prism-upgrade";
    btn.style.marginBottom = "6px";
    btn.innerHTML = label;
    btn.addEventListener("click", () => {
      const cost = typeof getUpgradeCost === "function"
        ? getUpgradeCost("prism")
        : { food: 80, dirt: 25, gold: 180, diamonds: 4 };
      if (
        (state.food || 0) < cost.food ||
        (state.dirt || 0) < cost.dirt ||
        (state.gold || 0) < cost.gold ||
        (state.diamonds || 0) < cost.diamonds
      ) {
        if (typeof toast === "function") {
          toast(`Need ${cost.food}🌾 · ${cost.dirt}🧱 · ${cost.gold}🪙 · ${cost.diamonds}💎 to upgrade Prism.`, 3000);
        }
        return;
      }
      state.food -= cost.food;
      state.dirt -= cost.dirt;
      state.gold -= cost.gold;
      state.diamonds -= cost.diamonds;
      prism.lv = 2;
      if (typeof closeRoomMenu === "function") closeRoomMenu();
      if (typeof sfx !== "undefined" && typeof sfx.playMilestone === "function") sfx.playMilestone();
      const px = layout.gridLeft + (prism.c + 0.5) * layout.tileW;
      const py = layout.gridTop + (prism.r + 0.5) * layout.tileH;
      if (typeof spawnParticles === "function") spawnParticles(px, py, ["#67e8f9", "#fde047", "#ffffff"], 18, 1);
      if (typeof addPopup === "function") addPopup("⭐ Prism Lv.2! Twin Lances", px, py - 14, "#fde047");
      if (typeof updateHUD === "function") updateHUD();
    });

    if (rmRemove) rmRemove.insertAdjacentElement("beforebegin", btn);
    else menu.appendChild(btn);
  }

  window.addEventListener("contextmenu", () => setTimeout(injectPrismUpgradeButton, 30));
  window.addEventListener("pointerdown", () => setTimeout(injectPrismUpgradeButton, 540));
})();

(function installPrismLv2Aura() {
  const origDrawPrisms = window.drawPrisms;
  if (typeof origDrawPrisms !== "function") return;

  window.drawPrisms = function wrappedDrawPrismsLv2() {
    const res = origDrawPrisms.apply(this, arguments);
    if (!state || state.view !== "burrow" || !Array.isArray(state.prisms)) return res;
    const now = performance.now() / 1000;

    state.prisms.forEach((p) => {
      if (!p || (p.lv || 1) < 2) return;
      const cx = layout.gridLeft + (p.c + 0.5) * layout.tileW;
      const cy = layout.gridTop + (p.r + 0.5) * layout.tileH;
      const pulse = 0.85 + 0.15 * Math.sin(now * 2.4);

      ctx.save();
      // Gentle steady cyan halo
      const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, layout.tileW * 0.52);
      halo.addColorStop(0, `rgba(103, 232, 249, ${0.22 * pulse})`);
      halo.addColorStop(1, "rgba(34, 211, 238, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, layout.tileW * 0.52, 0, Math.PI * 2);
      ctx.fill();

      // Two slow, steady orbiting crystal motes (signifying Twin Lances)
      for (let i = 0; i < 2; i++) {
        const ang = now * 1.4 + i * Math.PI;
        const mx = cx + Math.cos(ang) * (layout.tileW * 0.34);
        const my = cy + Math.sin(ang) * (layout.tileH * 0.26);
        ctx.fillStyle = i === 0 ? "#e0f2fe" : "#67e8f9";
        ctx.beginPath();
        ctx.moveTo(mx, my - 3.2);
        ctx.lineTo(mx + 2.2, my);
        ctx.lineTo(mx, my + 3.2);
        ctx.lineTo(mx - 2.2, my);
        ctx.closePath();
        ctx.fill();
      }

      // Clean ★2 badge at top-right of the Prism tile
      const bx = layout.gridLeft + (p.c + 1) * layout.tileW - 11;
      const by = layout.gridTop + p.r * layout.tileH + 9;
      ctx.fillStyle = "rgba(12, 18, 28, 0.88)";
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx - 9, by - 6, 18, 12, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fde047";
      ctx.font = "900 8px Nunito, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("★2", bx, by + 0.5);
      ctx.restore();
    });
    return res;
  };
})();
