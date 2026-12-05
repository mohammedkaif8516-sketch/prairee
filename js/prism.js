// ============================================================================
// PRISM-SHARD PIERCER (Deep 3m Underground Anti-Witch Crystal Cannon)
// ============================================================================
const PRISM_COST = { diamonds: 10, gold: 150 };
const PRISM_FIRE_INTERVAL = 8.5;
const MAX_PRISMS = 1;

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
    beams: [],
    motes: Array.from({ length: 7 }, (_, i) => ({
      u: i / 7,
      xOff: (Math.random() - 0.5) * 0.66,
      speed: 0.25 + Math.random() * 0.22,
      size: 1.0 + Math.random() * 1.2,
    })),
  });

  const px = layout.gridLeft + (c + 0.5) * layout.tileW;
  const py = layout.gridTop + (r + 0.5) * layout.tileH;
  if (typeof sfx !== "undefined" && sfx.playBuild) sfx.playBuild();
  spawnParticles(px, py, ["#67e8f9", "#e0f2fe", "#ffffff", "#38bdf8"], 26, 1.05);
  addPopup(`💎 Prism-Shard Piercer Built (-${PRISM_COST.diamonds}💎 -${PRISM_COST.gold}🪙)`, px, py - 14, "#67e8f9");
  updateHUD();
  return true;
}

function updatePrisms(dt) {
  if (!state || !Array.isArray(state.prisms) || state.prisms.length === 0) return;

  const wc = state.witchCycle;
  const witchTargetable = !!(wc && wc.active && wc.witch && wc.witch.hp > 0 && wc.witch.entryT >= 0.5);

  state.prisms.forEach((p) => {
    p.buildAnim = Math.min(1, (p.buildAnim ?? 1) + dt * 3.2);
    p.recoil = Math.max(0, (p.recoil || 0) - dt * 2.2);
    p.beams = (p.beams || []).filter((b) => {
      b.t += dt;
      return b.t < b.dur;
    });
    if (!p.motes) {
      p.motes = Array.from({ length: 7 }, (_, i) => ({
        u: i / 7,
        xOff: (Math.random() - 0.5) * 0.66,
        speed: 0.25 + Math.random() * 0.22,
        size: 1.0 + Math.random() * 1.2,
      }));
    }
    const moteBoost = witchTargetable ? 2.1 : 1.0;
    p.motes.forEach((m) => {
      m.u = (m.u + dt * m.speed * moteBoost) % 1;
    });

    // Charge steadily up to 8.5s
    p.charge = Math.min(PRISM_FIRE_INTERVAL, (p.charge ?? PRISM_FIRE_INTERVAL) + dt);

    if (witchTargetable && p.charge >= PRISM_FIRE_INTERVAL) {
      p.charge = 0;
      p.recoil = 1;
      const px = layout.gridLeft + (p.c + 0.5) * layout.tileW;
      const py = layout.gridTop + (p.r + 0.5) * layout.tileH;

      p.beams.push({
        x1: px,
        y1: py - 6,
        x2: wc.witch.x,
        y2: wc.witch.y,
        t: 0,
        dur: 0.55,
      });

      if (typeof fireStructureArrowAtWitch === "function") {
        fireStructureArrowAtWitch(px, py - 8, "#67e8f9");
      }
      if (typeof sfx !== "undefined" && (sfx.playPrismFire || sfx.playArrow)) {
        (sfx.playPrismFire || sfx.playArrow)();
      }
      spawnParticles(px, py - 6, ["#ffffff", "#67e8f9", "#38bdf8", "#a5f3fc"], 18, 0.9);
      addPopup("💎 Prism Lance!", px, py - 18, "#67e8f9");
    }
  });
}

function drawPrisms() {
  if (!state || state.view !== "burrow") return;
  const t = state.time || 0;
  const w = layout.tileW;
  const h = layout.tileH;

  // Hover placement preview when Prism tool is active
  if (
    (state.tool === "prism" || state.mode === "prism") &&
    (state.prisms || []).length < MAX_PRISMS &&
    state.hoverPos &&
    typeof burrowCellAt === "function"
  ) {
    const cell = burrowCellAt(state.hoverPos.x, state.hoverPos.y);
    if (cell && !prismAtCell(cell.row, cell.col)) {
      const valid = prismDropValid(cell.row, cell.col, null);
      const gx = layout.gridLeft + cell.col * w;
      const gy = layout.gridTop + cell.row * h;
      ctx.save();
      ctx.fillStyle = valid ? "rgba(103, 232, 249, 0.2)" : "rgba(248, 113, 113, 0.16)";
      ctx.strokeStyle = valid ? "rgba(165, 243, 252, 0.9)" : "rgba(248, 113, 113, 0.75)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.roundRect(gx + 3, gy + 3, w - 6, h - 6, 7);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  if (!Array.isArray(state.prisms) || state.prisms.length === 0) return;
  const wc = state.witchCycle;
  const witchActive = !!(wc && wc.active && wc.witch && wc.witch.hp > 0);

  state.prisms.forEach((p) => {
    const drag = state.prismDrag && state.prismDrag.room === p;
    const x = drag ? state.prismDrag.px - w / 2 : layout.gridLeft + p.c * w;
    const y = drag ? state.prismDrag.py - h / 2 : layout.gridTop + p.r * h;
    const sc = p.buildAnim ?? 1;
    const recoil = p.recoil || 0;
    const prog = Math.min(1, (p.charge || 0) / PRISM_FIRE_INTERVAL);
    const pulse = 0.86 + 0.14 * Math.sin(t * (witchActive ? 8 : 3.5));

    // 0. Draw piercing cyan-white lance beams (in world space, above dirt)
    (p.beams || []).forEach((b) => {
      const u = b.t / b.dur;
      const fade = Math.max(0, 1 - u);
      ctx.save();
      ctx.globalAlpha = fade;
      // Outer cyan plasma streak
      ctx.strokeStyle = "rgba(56, 189, 248, 0.7)";
      ctx.lineWidth = 8 * fade;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      // Crisp white core
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.6 * fade;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.restore();
    });

    ctx.save();
    if (drag) ctx.globalAlpha = 0.86;
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(sc, sc);
    ctx.translate(-w / 2, -h / 2);

    const pad = 2.5;
    const rx = pad, ry = pad, rw = w - pad * 2, rh = h - pad * 2;
    const cx = w * 0.5;
    const cy = h * 0.46;

    // 1. Deep Obsidian-Indigo Geode Cavern
    const bg = ctx.createLinearGradient(0, ry, 0, ry + rh);
    bg.addColorStop(0, "#0b1120");
    bg.addColorStop(0.5, "#111c33");
    bg.addColorStop(1, "#060913");
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, 7);
    ctx.fill();

    // Inner cyan-crystal ambient aura
    const auraR = Math.max(rw, rh) * (0.58 + recoil * 0.25) * pulse;
    const aura = ctx.createRadialGradient(cx, cy, 2, cx, cy, auraR);
    aura.addColorStop(0, `rgba(224, 242, 254, ${0.38 + prog * 0.25 + recoil * 0.3})`);
    aura.addColorStop(0.5, `rgba(56, 189, 248, ${0.22 + prog * 0.16})`);
    aura.addColorStop(1, "rgba(15, 23, 42, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, 7);
    ctx.fill();

    // Subtle crystalline geode facets along cavern corners
    ctx.fillStyle = "rgba(56, 189, 248, 0.22)";
    ctx.beginPath();
    ctx.moveTo(rx + 2, ry + rh - 2);
    ctx.lineTo(rx + 12, ry + rh - 2);
    ctx.lineTo(rx + 6, ry + rh - 13);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(rx + rw - 2, ry + rh - 2);
    ctx.lineTo(rx + rw - 13, ry + rh - 2);
    ctx.lineTo(rx + rw - 6, ry + rh - 14);
    ctx.closePath();
    ctx.fill();

    // Glowing mineral veins along chamber floor
    ctx.strokeStyle = `rgba(103, 232, 249, ${0.28 + prog * 0.35})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(rx + 6, ry + rh - 9);
    ctx.lineTo(cx - 7, ry + rh - 12);
    ctx.lineTo(cx, ry + rh - 8);
    ctx.lineTo(cx + 8, ry + rh - 12);
    ctx.lineTo(rx + rw - 6, ry + rh - 9);
    ctx.stroke();

    // Outer frame
    ctx.strokeStyle = recoil > 0 ? "#ffffff" : (witchActive ? "#67e8f9" : "rgba(56, 189, 248, 0.65)");
    ctx.lineWidth = 1.7 + recoil * 1.6;
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, 7);
    ctx.stroke();

    // 2. Radial 8.5s Charge Ring
    const ringR = Math.min(rw, rh) * 0.34;
    ctx.strokeStyle = "rgba(103, 232, 249, 0.18)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = prog >= 1 ? "#ffffff" : "#67e8f9";
    ctx.lineWidth = 2.0;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
    ctx.stroke();

    // 3. Levitating Faceted Diamond Prism
    const bob = Math.sin(t * 3.4 + p.c) * 2.2 + recoil * 3.2;
    const py = cy + bob;
    const cw = 7.5;
    const ch = 12.5;

    ctx.save();
    ctx.translate(cx, py);
    ctx.shadowColor = "#67e8f9";
    ctx.shadowBlur = (6 + prog * 8 + recoil * 10) * pulse;

    // Left bright facet
    const leftGrad = ctx.createLinearGradient(-cw, -ch, 0, ch);
    leftGrad.addColorStop(0, "#ffffff");
    leftGrad.addColorStop(0.45, "#a5f3fc");
    leftGrad.addColorStop(1, "#0284c7");
    ctx.fillStyle = leftGrad;
    ctx.beginPath();
    ctx.moveTo(0, -ch);
    ctx.lineTo(-cw, 0);
    ctx.lineTo(0, ch);
    ctx.closePath();
    ctx.fill();

    // Right deeper facet
    const rightGrad = ctx.createLinearGradient(0, -ch, cw, ch);
    rightGrad.addColorStop(0, "#e0f2fe");
    rightGrad.addColorStop(0.5, "#38bdf8");
    rightGrad.addColorStop(1, "#0369a1");
    ctx.fillStyle = rightGrad;
    ctx.beginPath();
    ctx.moveTo(0, -ch);
    ctx.lineTo(cw, 0);
    ctx.lineTo(0, ch);
    ctx.closePath();
    ctx.fill();

    // Inner specular highlight
    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    ctx.beginPath();
    ctx.moveTo(0, -ch * 0.72);
    ctx.lineTo(-cw * 0.42, -1);
    ctx.lineTo(0, ch * 0.25);
    ctx.lineTo(cw * 0.22, -1);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(0, -ch);
    ctx.lineTo(-cw, 0);
    ctx.lineTo(0, ch);
    ctx.lineTo(cw, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // 4. Two Orbiting Micro-Shards
    for (let i = 0; i < 2; i++) {
      const ang = t * (witchActive ? 4.2 : 2.2) + i * Math.PI;
      const sx = cx + Math.cos(ang) * (ringR + 2);
      const sy = cy + Math.sin(ang) * (ringR * 0.45);
      ctx.fillStyle = i === 0 ? "#ffffff" : "#67e8f9";
      ctx.beginPath();
      ctx.moveTo(sx, sy - 2.6);
      ctx.lineTo(sx + 1.8, sy);
      ctx.lineTo(sx, sy + 2.6);
      ctx.lineTo(sx - 1.8, sy);
      ctx.closePath();
      ctx.fill();
    }

    // 5. Rising Earth-Energy Motes
    (p.motes || []).forEach((m) => {
      const mx = cx + m.xOff * rw + Math.sin(t * 3.5 + m.u * 6) * 2;
      const my = ry + rh - 8 - m.u * (rh * 0.72);
      ctx.save();
      ctx.globalAlpha = Math.sin(m.u * Math.PI) * (0.45 + prog * 0.45);
      ctx.fillStyle = "#a5f3fc";
      ctx.beginPath();
      ctx.arc(mx, my, m.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // 6. Engraved Nameplate Banner
    const tagW = Math.min(rw - 8, 46);
    ctx.fillStyle = "rgba(6, 9, 19, 0.88)";
    ctx.beginPath();
    ctx.roundRect(cx - tagW / 2, ry + rh - 10.5, tagW, 8.5, 3);
    ctx.fill();
    ctx.strokeStyle = witchActive ? "#67e8f9" : "rgba(56, 189, 248, 0.45)";
    ctx.lineWidth = 0.8;
    ctx.stroke();

    ctx.fillStyle = witchActive ? "#ffffff" : "#a5f3fc";
    ctx.font = "900 7.2px Nunito, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(witchActive ? "💎 LOCKED" : "💎 PRISM", cx, ry + rh - 3.8);

    ctx.restore();
  });
}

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
    <div class="rm-sub">Deep 3m anti-Witch crystal cannon. Fires <b>1 piercing arrow every ${PRISM_FIRE_INTERVAL}s</b> whenever the Witch arrives (immune to W-rune locks). Charge: <b>${pct}%</b>. Drag along the 3m bottom row to move.</div>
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
    if (e.key && e.key.toLowerCase() === "q" && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      selectPrismTool();
    }
  });

  setInterval(syncPrismButton, 250);
})();