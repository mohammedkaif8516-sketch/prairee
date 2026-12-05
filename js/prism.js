// ============================================================================
// PRISM-SHARD PIERCER (Deep 3m Underground Anti-Witch Crystal Cannon)
// v2: refracting lance, rotating glass gem, geode chamber, charge telegraphing
// ============================================================================
const PRISM_COST = { diamonds: 10, gold: 150 };
const PRISM_FIRE_INTERVAL = 9.8; // one shot per 9.8s
const MAX_PRISMS = 1;
const PRISM_HOTKEY = "p"; // Q is already used by main.js (dig). Change here if P is taken.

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

    // Charge steadily up to the full interval
    p.charge = Math.min(PRISM_FIRE_INTERVAL, (p.charge ?? PRISM_FIRE_INTERVAL) + dt);

    if (witchTargetable && p.charge >= PRISM_FIRE_INTERVAL) {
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

function _prismDrawPlacementPreview(t, w, h, u) {
  if (!(state.tool === "prism" || state.mode === "prism")) return;
  if ((state.prisms || []).length >= MAX_PRISMS) return;
  const r = ROWS - 1;

  ctx.save();
  // Highlight every eligible tile on the 3m row
  for (let c = 0; c < COLS; c++) {
    if (state.grid?.[r]?.[c] !== 1) continue;
    if (state.rooms?.[r]?.[c]) continue;
    if (typeof larderAtCell === "function" && larderAtCell(r, c)) continue;
    const gx = layout.gridLeft + c * w;
    const gy = layout.gridTop + r * h;
    ctx.fillStyle = `rgba(103,232,249,${0.05 + 0.04 * Math.sin(t * 3 + c * 0.7)})`;
    ctx.beginPath();
    ctx.roundRect(gx + 3, gy + 3, w - 6, h - 6, 7 * u);
    ctx.fill();
  }

  if (state.hoverPos && typeof burrowCellAt === "function") {
    const cell = burrowCellAt(state.hoverPos.x, state.hoverPos.y);
    if (cell && !prismAtCell(cell.row, cell.col)) {
      const valid = prismDropValid(cell.row, cell.col, null);
      const afford = (state.diamonds || 0) >= PRISM_COST.diamonds && (state.gold || 0) >= PRISM_COST.gold;
      const gx = layout.gridLeft + cell.col * w;
      const gy = layout.gridTop + cell.row * h;
      const good = valid && afford;
      const warn = valid && !afford;

      ctx.fillStyle = good ? "rgba(103,232,249,0.2)" : warn ? "rgba(251,191,36,0.16)" : "rgba(248,113,113,0.16)";
      ctx.strokeStyle = good ? "rgba(165,243,252,0.95)" : warn ? "rgba(251,191,36,0.85)" : "rgba(248,113,113,0.8)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.lineDashOffset = -t * 12;
      ctx.beginPath();
      ctx.roundRect(gx + 3, gy + 3, w - 6, h - 6, 7 * u);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      if (valid) {
        ctx.globalAlpha = 0.75;
        _prismDrawGem(gx + w / 2, gy + h * 0.46 + Math.sin(t * 3.4) * 2 * u, 8 * u, 14 * u, t * 1.1, 1);
        ctx.globalAlpha = 1;
      }
      const msg = !valid
        ? (!isDeep3mRow(cell.row) ? "3m ROW ONLY" : state.grid?.[cell.row]?.[cell.col] !== 1 ? "DIG FIRST" : "OCCUPIED")
        : !afford ? `NEED ${PRISM_COST.diamonds}💎 ${PRISM_COST.gold}🪙` : "";
      if (msg) {
        ctx.font = `800 ${7.5 * u}px Nunito, sans-serif`;
        ctx.textAlign = "center";
        const tw = ctx.measureText(msg).width + 8 * u;
        ctx.fillStyle = "rgba(4,6,16,0.85)";
        ctx.beginPath();
        ctx.roundRect(gx + w / 2 - tw / 2, gy + h - 15 * u, tw, 10 * u, 3 * u);
        ctx.fill();
        ctx.fillStyle = warn ? "#fde68a" : "#fecaca";
        ctx.fillText(msg, gx + w / 2, gy + h - 7.4 * u);
      }
    }
  }
  ctx.restore();
}

// ----------------------------------------------------------------------------
// Main draw
// ----------------------------------------------------------------------------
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

    const b = p.buildAnim ?? 1;
    const sc = b < 1 ? 1 + 2.70158 * Math.pow(b - 1, 3) + 1.70158 * Math.pow(b - 1, 2) : 1; // easeOutBack
    const recoil = p.recoil || 0;
    const prog = Math.min(1, (p.charge || 0) / PRISM_FIRE_INTERVAL);
    const ready = prog >= 1;
    const hot = witchActive || ready;
    const pulse = 0.86 + 0.14 * Math.sin(t * (hot ? 8 : 3.5));

    ctx.save();
    if (drag) ctx.globalAlpha = 0.86;
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(sc, sc);
    ctx.translate(-w / 2, -h / 2);

    const pad = 2.5 * u;
    const rx = pad, ry = pad, rw = w - pad * 2, rh = h - pad * 2;
    const cx = w * 0.5;
    const cy = h * 0.4;
    const floorY = ry + rh - 15 * u;
    const rad = 8 * u;
    const chamber = () => {
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, rad);
    };

    // ---- Chamber interior (clipped) -------------------------------------
    ctx.save();
    chamber();
    ctx.clip();

    // 1. Obsidian-indigo backdrop
    const bg = ctx.createLinearGradient(0, ry, 0, ry + rh);
    bg.addColorStop(0, "#060a16");
    bg.addColorStop(0.45, "#101a38");
    bg.addColorStop(1, "#04060f");
    ctx.fillStyle = bg;
    ctx.fillRect(rx, ry, rw, rh);

    // Violet back-wall glow
    const wall = ctx.createRadialGradient(cx, cy, 2, cx, cy, rw * 0.85);
    wall.addColorStop(0, `rgba(99,102,241,${0.14 + prog * 0.09})`);
    wall.addColorStop(1, "rgba(99,102,241,0)");
    ctx.fillStyle = wall;
    ctx.fillRect(rx, ry, rw, rh);

    // Rock strata
    ctx.strokeStyle = "rgba(148,163,184,0.06)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const yy = ry + rh * (0.25 + i * 0.22);
      ctx.beginPath();
      ctx.moveTo(rx, yy);
      ctx.bezierCurveTo(rx + rw * 0.3, yy - 3 * u, rx + rw * 0.65, yy + 4 * u, rx + rw, yy - 1 * u);
      ctx.stroke();
    }

    // Twinkling mineral flecks
    fx.stars.forEach((s) => {
      const a = 0.2 + 0.8 * Math.max(0, Math.sin(t * s.sp + s.ph));
      ctx.fillStyle = `rgba(186,230,253,${a * 0.42})`;
      ctx.beginPath();
      ctx.arc(rx + s.x * rw, ry + s.y * rh * 0.8, s.s * u, 0, Math.PI * 2);
      ctx.fill();
    });

    // 2. Floor slab
    const fl = ctx.createLinearGradient(0, floorY, 0, ry + rh);
    fl.addColorStop(0, "#0b1226");
    fl.addColorStop(1, "#03050c");
    ctx.fillStyle = fl;
    ctx.fillRect(rx, floorY, rw, ry + rh - floorY);
    ctx.strokeStyle = `rgba(103,232,249,${0.22 + prog * 0.3})`;
    ctx.lineWidth = 1 * u;
    ctx.beginPath();
    ctx.moveTo(rx, floorY);
    ctx.lineTo(rx + rw, floorY);
    ctx.stroke();

    // 3. Geode crystals (ceiling + floor)
    fx.crystals.forEach((c) => {
      const baseY = c.dir > 0 ? floorY + 5 * u : ry;
      _prismCrystal(rx + c.x * rw, baseY, c.dir, c.w * rw, c.h * rh, c.lean * rw, prog * 0.6 + recoil * 0.4, t, c.ph, u);
    });

    // 4. Dais + rotating rune ring
    ctx.fillStyle = "#0d1428";
    ctx.strokeStyle = `rgba(103,232,249,${0.45 + prog * 0.4})`;
    ctx.lineWidth = 1.1 * u;
    ctx.beginPath();
    ctx.ellipse(cx, floorY + 1 * u, 23 * u, 5.2 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = `rgba(165,243,252,${0.35 + prog * 0.5})`;
    ctx.lineWidth = 1.2 * u;
    ctx.setLineDash([3 * u, 4 * u]);
    ctx.lineDashOffset = -t * 10;
    ctx.beginPath();
    ctx.ellipse(cx, floorY + 1 * u, 17 * u, 3.6 * u, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 5. God rays (additive)
    const gy = cy + Math.sin(t * 3.4 + p.c) * 2.2 * u + recoil * 3 * u;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const rayA = 0.022 + prog * 0.038 + recoil * 0.09;
    for (let i = 0; i < 7; i++) {
      const ang = t * 0.25 + (i * Math.PI * 2) / 7;
      const L = rw * (0.62 + 0.12 * Math.sin(t * 1.3 + i));
      ctx.fillStyle = `rgba(186,230,253,${rayA})`;
      ctx.beginPath();
      ctx.moveTo(cx, gy);
      ctx.lineTo(cx + Math.cos(ang - 0.07) * L, gy + Math.sin(ang - 0.07) * L);
      ctx.lineTo(cx + Math.cos(ang + 0.07) * L, gy + Math.sin(ang + 0.07) * L);
      ctx.closePath();
      ctx.fill();
    }

    // Halo around the gem
    const haloR = 27 * u * (1 + recoil * 0.3) * pulse;
    const halo = ctx.createRadialGradient(cx, gy, 1, cx, gy, haloR);
    halo.addColorStop(0, `rgba(224,242,254,${0.26 + prog * 0.18 + recoil * 0.28})`);
    halo.addColorStop(0.5, `rgba(56,189,248,${0.1 + prog * 0.08})`);
    halo.addColorStop(1, "rgba(56,189,248,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, gy, haloR, 0, Math.PI * 2);
    ctx.fill();

    // Light pooled on the dais
    const pool = ctx.createRadialGradient(cx, floorY, 0, cx, floorY, 20 * u);
    pool.addColorStop(0, `rgba(165,243,252,${0.22 + prog * 0.2})`);
    pool.addColorStop(1, "rgba(56,189,248,0)");
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(cx, floorY + 1 * u, (14 + prog * 6) * u, 3.6 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 6. Orbiting shards (back pass)
    const orbSp = hot ? 3.4 : 1.7;
    const orbR = 27 * u;
    const orbCy = gy + 2 * u;
    const drawShards = (front) => {
      for (let i = 0; i < 3; i++) {
        const a0 = t * orbSp + (i * Math.PI * 2) / 3;
        for (let j = 5; j >= 0; j--) {
          const a = a0 - j * 0.14;
          const sn = Math.sin(a);
          if ((sn >= 0) !== front) continue;
          const sx = cx + Math.cos(a) * orbR;
          const sy = orbCy + sn * orbR * 0.3;
          const s = (0.75 + 0.25 * sn) * u * (j === 0 ? 1 : 0.55 * (1 - j / 7));
          const al = j === 0 ? 1 : 0.4 * (1 - j / 6);
          ctx.fillStyle = i === 0 ? `rgba(255,255,255,${al})` : `rgba(103,232,249,${al})`;
          ctx.beginPath();
          ctx.moveTo(sx, sy - 3.4 * s);
          ctx.lineTo(sx + 1.8 * s, sy);
          ctx.lineTo(sx, sy + 3.4 * s);
          ctx.lineTo(sx - 1.8 * s, sy);
          ctx.closePath();
          ctx.fill();
        }
      }
    };
    drawShards(false);

    // 7. Segmented charge ring
    const ringR = 22 * u;
    const SEG = 24;
    const gap = 0.07;
    const segAng = (Math.PI * 2) / SEG;
    ctx.lineCap = "butt";
    ctx.lineWidth = 2.4 * u;
    for (let i = 0; i < SEG; i++) {
      const a0 = -Math.PI / 2 + i * segAng + gap / 2;
      const a1 = a0 + segAng - gap;
      const fill = Math.max(0, Math.min(1, prog * SEG - i));
      ctx.strokeStyle = "rgba(103,232,249,0.14)";
      ctx.beginPath();
      ctx.arc(cx, gy, ringR, a0, a1);
      ctx.stroke();
      if (fill > 0) {
        const hue = _prismMix([56, 189, 248], [225, 245, 255], prog * prog);
        ctx.strokeStyle = `rgba(${hue[0] | 0},${hue[1] | 0},${hue[2] | 0},${(0.55 + 0.45 * fill) * (ready ? 0.75 + 0.25 * pulse : 1)})`;
        ctx.beginPath();
        ctx.arc(cx, gy, ringR, a0, a0 + (a1 - a0) * fill);
        ctx.stroke();
      }
    }
    // Ready ripple
    if (ready) {
      const ph = (t * 0.9) % 1;
      ctx.strokeStyle = `rgba(255,255,255,${0.5 * (1 - ph)})`;
      ctx.lineWidth = 1.4 * u;
      ctx.beginPath();
      ctx.arc(cx, gy, ringR + ph * 12 * u, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 8. The gem itself
    _prismDrawGem(cx, gy, 8 * u, 14 * u, t * 1.1 + p.c, 1);
    // Moving specular glint
    const gl = Math.max(0, Math.sin(t * 1.8 + p.c));
    if (gl > 0.05) {
      const gxp = cx + Math.cos(t * 1.1) * 3 * u;
      const gyp = gy - 6 * u;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = `rgba(255,255,255,${0.5 * gl})`;
      const gs = 3.2 * u * gl;
      ctx.beginPath();
      ctx.moveTo(gxp - gs, gyp);
      ctx.lineTo(gxp, gyp - gs * 0.25);
      ctx.lineTo(gxp + gs, gyp);
      ctx.lineTo(gxp, gyp + gs * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(gxp, gyp - gs);
      ctx.lineTo(gxp + gs * 0.25, gyp);
      ctx.lineTo(gxp, gyp + gs);
      ctx.lineTo(gxp - gs * 0.25, gyp);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 9. Orbiting shards (front pass)
    drawShards(true);

    // 10. Rising earth-energy motes
    fx.motes.forEach((m) => {
      const mx = cx + m.xOff * rw + Math.sin(t * 3.5 + m.u * 6) * 2 * u;
      const my = floorY - m.u * (floorY - ry - 6 * u);
      ctx.globalAlpha = Math.sin(m.u * Math.PI) * (0.4 + prog * 0.5);
      ctx.fillStyle = "#a5f3fc";
      ctx.beginPath();
      ctx.arc(mx, my, m.size * u, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    // 11. Firing flash
    if (recoil > 0) {
      ctx.fillStyle = `rgba(255,255,255,${recoil * 0.18})`;
      ctx.fillRect(rx, ry, rw, rh);
    }
    // Build-in shimmer sweep
    if (b < 1) {
      const sy = ry + rh * (1 - b);
      const sw = ctx.createLinearGradient(0, sy - 10 * u, 0, sy + 10 * u);
      sw.addColorStop(0, "rgba(255,255,255,0)");
      sw.addColorStop(0.5, "rgba(255,255,255,0.35)");
      sw.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = sw;
      ctx.fillRect(rx, sy - 10 * u, rw, 20 * u);
    }
    ctx.restore(); // end clip

    // ---- Frame ------------------------------------------------------------
    chamber();
    ctx.strokeStyle = "rgba(2,4,10,0.9)";
    ctx.lineWidth = 3.4 * u;
    ctx.stroke();

    chamber();
    ctx.strokeStyle = recoil > 0.05
      ? `rgba(255,255,255,${0.6 + recoil * 0.4})`
      : hot ? `rgba(103,232,249,${0.7 + 0.3 * pulse})` : "rgba(56,189,248,0.6)";
    ctx.lineWidth = (1.6 + recoil * 1.6) * u;
    ctx.stroke();

    ctx.strokeStyle = "rgba(165,243,252,0.12)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(rx + 2 * u, ry + 2 * u, rw - 4 * u, rh - 4 * u, rad - 2 * u);
    ctx.stroke();

    // Corner brackets
    ctx.strokeStyle = `rgba(165,243,252,${hot ? 0.95 : 0.7})`;
    ctx.lineWidth = 1.4 * u;
    ctx.lineCap = "round";
    const bl = 7 * u;
    [[rx, ry, 1, 1], [rx + rw, ry, -1, 1], [rx, ry + rh, 1, -1], [rx + rw, ry + rh, -1, -1]].forEach(([bx, by, sx, sy]) => {
      ctx.beginPath();
      ctx.moveTo(bx + sx * 3 * u, by + sy * (3 * u + bl));
      ctx.lineTo(bx + sx * 3 * u, by + sy * 3 * u);
      ctx.lineTo(bx + sx * (3 * u + bl), by + sy * 3 * u);
      ctx.stroke();
    });

    // ---- Nameplate with live status --------------------------------------
    const pct = Math.floor(prog * 100);
    let status;
    let scol;
    if (recoil > 0.45) { status = "FIRING"; scol = "#ffffff"; }
    else if (witchActive && ready) { status = "LOCKED ON"; scol = "#ffffff"; }
    else if (ready) { status = "READY"; scol = "#a5f3fc"; }
    else { status = `${pct}%`; scol = "#7dd3fc"; }
    const label = `PRISM · ${status}`;
    ctx.font = `900 ${7.4 * u}px Nunito, sans-serif`;
    ctx.textAlign = "center";
    const tagW = Math.min(rw - 8 * u, ctx.measureText(label).width + 12 * u);
    const tagH = 9.5 * u;
    const tagY = ry + rh - 11.5 * u;
    ctx.fillStyle = "rgba(4,6,16,0.9)";
    ctx.beginPath();
    ctx.roundRect(cx - tagW / 2, tagY, tagW, tagH, 3.5 * u);
    ctx.fill();
    ctx.strokeStyle = hot ? "rgba(103,232,249,0.9)" : "rgba(56,189,248,0.45)";
    ctx.lineWidth = 0.9 * u;
    ctx.stroke();
    ctx.fillStyle = scol;
    ctx.fillText(label, cx, tagY + tagH - 2.7 * u);

    ctx.restore();

    // ---- World-space effects: reticle + lance beams ----------------------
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
  const pct = Math.round(Math.min(1, (room.charge || 0) / PRISM_FIRE_INTERVAL) * 100);

  menu.innerHTML = `<div class="rm-title">💎 Prism-Shard Piercer</div>
    <div class="rm-sub">Deep 3m anti-Witch crystal cannon. Fires <b>1 piercing lance every ${PRISM_FIRE_INTERVAL}s</b> whenever the Witch arrives (immune to W-rune locks). Charge: <b>${pct}%</b>. Drag along the 3m bottom row to move.</div>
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
      placePrismAt(cell.row, cell.col);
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

  window.addEventListener("DOMContentLoaded", () => {
    const btn = document.getElementById("btn-prism");
    if (btn) {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        selectPrismTool();
      }, true);
    }
    syncPrismButton();
  });

  window.addEventListener("keydown", (e) => {
    if (!state || !state.running || state.paused) return;
    const tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.target?.isContentEditable) return;
    if (e.key && e.key.toLowerCase() === PRISM_HOTKEY && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      selectPrismTool();
    }
  });

  setInterval(syncPrismButton, 250);
})();