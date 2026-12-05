// ============================================================================
// GILDED LARDER (Underground Gold-Built Room: Feeds Pups & Extends Underground Stay)
// ============================================================================
const LARDER_BASE_COST = { gold: 28, dirt: 14 };
const LARDER_FEED_INTERVAL = 4.0;
const MAX_LARDERS = 1;

function getLarderCost(count = (state?.larders?.length || 0)) {
  const mult = 1 + count * 0.35;
  return {
    gold: Math.round(LARDER_BASE_COST.gold * mult),
    dirt: Math.round(LARDER_BASE_COST.dirt * mult)
  };
}

function allHolesLv3Craters() {
  if (!state || !Array.isArray(state.holes) || state.holes.length === 0) return false;
  return state.holes.every(h => (h.level || h.lv || 1) >= 3);
}

function getLarderEnduranceBonus() {
  const count = (state?.larders || []).length;
  if (!count) return 0;
  const craterBonus = allHolesLv3Craters() ? 1.35 : 1.0;
  return Math.min(0.75, count * 0.22 * craterBonus); // reduces underground hunger/life drain up to 75%
}

function placeLarderAt(r, c) {
  if (!state || r < 1 || r >= ROWS || c < 0 || c >= COLS) return false;
  if (state.grid[r]?.[c] !== 1) {
    toast("Dig out the underground tile first before placing a Gilded Larder!", 2500);
    return false;
  }
  state.larders = state.larders || [];
  if (state.larders.length >= MAX_LARDERS) {
    toast(`You can only build ${MAX_LARDERS} Gilded Larder! Right-click it to move or remove it.`, 2500);
    return false;
  }
  if (state.larders.some(x => x.r === r && x.c === c)) {
    toast("A Gilded Larder is already built here.", 2000);
    return false;
  }

  const cost = getLarderCost(state.larders.length);
  if ((state.gold || 0) < cost.gold || (state.dirt || 0) < cost.dirt) {
    toast(`Need ${cost.gold}🪙 and ${cost.dirt}🧱 to build a Gilded Larder!`, 2500);
    return false;
  }

  state.gold -= cost.gold;
  state.dirt -= cost.dirt;
  state.larders.push({
    id: Date.now() + Math.random(),
    r,
    c,
    feedTimer: 0,
    pulse: 0,
    buildAnim: 0
  });

  const px = layout.gridLeft + (c + 0.5) * layout.tileW;
  const py = layout.gridTop + (r + 0.5) * layout.tileH;
  if (typeof sfx !== "undefined" && sfx.playBuild) sfx.playBuild();
  spawnParticles(px, py, ["#fbbf24", "#fde68a", "#86efac", "#fef08a"], 20, 0.9);
  addPopup(`🍯 Gilded Larder Built (-${cost.gold}🪙 -${cost.dirt}🧱)`, px, py - 14, "#fde047");
  updateHUD();
  return true;
}

function updateLarders(dt) {
  if (!state || !Array.isArray(state.larders) || state.larders.length === 0) return;

  const craterActive = allHolesLv3Craters();
  const enduranceSave = getLarderEnduranceBonus();

  state.larders.forEach(room => {
    room.buildAnim = Math.min(1, (room.buildAnim ?? 1) + dt * 3.5);
    room.pulse = Math.max(0, (room.pulse || 0) - dt * 1.8);
    room.feedTimer = (room.feedTimer || 0) + dt;

    // Gentle life restoration for pups currently underground so they stay alive longer
    (state.dogs || []).forEach(dog => {
      if (dog.role === "sentinel" || dog.y <= 1.0) return;
      if (typeof dog.life === "number" && dog.life < 100) {
        const rate = (craterActive ? 3.2 : 2.1) * (1 + enduranceSave * 0.4);
        dog.life = Math.min(100, dog.life + dt * rate);
      }
    });

    if (room.feedTimer >= LARDER_FEED_INTERVAL) {
      room.feedTimer = 0;
      const undergroundPups = (state.dogs || []).filter(d => d.role !== "sentinel" && d.y > 1.0);
      if (undergroundPups.length > 0) {
        const snackCost = typeof scaledFood === "function" ? scaledFood(1) : 1;
        if (state.food >= snackCost) {
          state.food -= snackCost;
          room.pulse = 1;
          undergroundPups.slice(0, 3).forEach(d => {
            if (typeof d.life === "number") d.life = Math.min(100, d.life + (craterActive ? 14 : 9));
          });
          const px = layout.gridLeft + (room.c + 0.5) * layout.tileW;
          const py = layout.gridTop + (room.r + 0.5) * layout.tileH;
          if (state.view === "burrow") {
            addPopup(`🍯 Fed ${Math.min(3, undergroundPups.length)} pup${undergroundPups.length > 1 ? "s" : ""} (-${snackCost}🌾)`, px, py - 12, "#fde047");
          }
        }
      }
    }
  });
}

function drawLarders() {
  if (!state || state.view !== "burrow" || !Array.isArray(state.larders) || state.larders.length === 0) return;
  const craterActive = allHolesLv3Craters();

  state.larders.forEach(room => {
    const drag = state.larderDrag && state.larderDrag.room === room;
    const x = drag ? state.larderDrag.px - layout.tileW / 2 : layout.gridLeft + room.c * layout.tileW;
    const y = drag ? state.larderDrag.py - layout.tileH / 2 : layout.gridTop + room.r * layout.tileH;
    const w = layout.tileW;
    const h = layout.tileH;
    const sc = room.buildAnim ?? 1;
    const pulse = room.pulse || 0;

    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(sc, sc);
    ctx.translate(-w / 2, -h / 2);

    // Warm golden-amber pantry chamber
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "rgba(120, 53, 15, 0.78)");
    bg.addColorStop(1, "rgba(69, 26, 3, 0.92)");
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(3, 3, w - 6, h - 6, 7);
    ctx.fill();

    ctx.strokeStyle = pulse > 0 ? "#fef08a" : (craterActive ? "#fbbf24" : "rgba(251, 191, 36, 0.55)");
    ctx.lineWidth = 1.6 + pulse * 1.4;
    ctx.stroke();

    // Golden honey/grain jar icon in center
    const cx = w / 2;
    const cy = h / 2 + 2;
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.roundRect(cx - 10, cy - 8, 20, 17, 4);
    ctx.fill();

    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.roundRect(cx - 8, cy - 12, 16, 5, 2);
    ctx.fill();

    ctx.fillStyle = "#fef9c3";
    ctx.font = "800 8px Nunito, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(craterActive ? "LARDER · LV3+" : "LARDER", cx, h - 6);

    ctx.restore();
  });
}

function larderAtCell(r, c) {
  if (!state || !Array.isArray(state.larders)) return null;
  return state.larders.find(x => x.r === r && x.c === c) || null;
}

function larderDropValid(r, c, room) {
  if (r < 1 || r >= ROWS || c < 0 || c >= COLS) return false;
  if (state.grid?.[r]?.[c] !== 1) return false;
  if (state.rooms?.[r]?.[c]) return false;
  const existing = larderAtCell(r, c);
  return !existing || existing === room;
}

function removeLarder(room) {
  closeRoomMenu();
  if (!state || !state.running || state.paused || !room) return;
  const idx = (state.larders || []).indexOf(room);
  if (idx === -1) return;

  const cost = getLarderCost(idx);
  const rGold = Math.floor(cost.gold / 2);
  const rDirt = Math.floor(cost.dirt / 2);
  state.larders.splice(idx, 1);
  state.gold = (state.gold || 0) + rGold;
  state.dirt = (state.dirt || 0) + rDirt;

  const px = layout.gridLeft + (room.c + 0.5) * layout.tileW;
  const py = layout.gridTop + (room.r + 0.5) * layout.tileH;
  if (typeof sfx !== "undefined" && sfx.playBuild) sfx.playBuild();
  spawnParticles(px, py, ["#fbbf24", "#d6d3d1", "#78716c"], 14, 0.9);
  addPopup(`Removed Gilded Larder (+${rGold}🪙 +${rDirt}🧱)`, px, py, "#fde047");
  updateHUD();
}

function openLarderMenu(clientX, clientY, room) {
  if (!state || !state.running || state.paused || !room) return false;
  const menu = document.getElementById("room-menu");
  if (!menu) return false;
  menuCtx = null;

  const idx = Math.max(0, (state.larders || []).indexOf(room));
  const cost = getLarderCost(idx);
  const rGold = Math.floor(cost.gold / 2);
  const rDirt = Math.floor(cost.dirt / 2);
  const savePct = Math.round(getLarderEnduranceBonus() * 100);

  menu.innerHTML = `<div class="rm-title">🍯 Gilded Larder</div>
    <div class="rm-sub">Feeds underground pups and extends stay endurance by <b>${savePct}%</b>${allHolesLv3Craters() ? " (<b>Lv.3 Crater bonus active</b>)" : ""}. Drag to another dug tile to move it.</div>
    <button type="button" class="rm-cancel" id="rm-remove">🗑️ Remove Larder (+${rGold}🪙 +${rDirt}🧱)</button>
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
    removeLarder(room);
  });
  return true;
}

(function installLarderInput() {
  let pending = null;
  const isCanvas = e => typeof canvas !== "undefined" && e.target === canvas;
  const clearPending = () => {
    if (pending && pending.timer) clearTimeout(pending.timer);
    pending = null;
  };

  window.addEventListener("pointerdown", e => {
    if (!isCanvas(e) || e.button > 0 || !state || !state.running || state.paused || state.view !== "burrow") return;
    if (typeof burrowCellAt !== "function") return;
    const cell = burrowCellAt(e.clientX, e.clientY);
    if (!cell) return;
    const room = larderAtCell(cell.row, cell.col);
    if (!room) return;

    e.preventDefault();
    e.stopImmediatePropagation();
    closeRoomMenu();
    pending = { room, sx: e.clientX, sy: e.clientY, id: e.pointerId };
    if (e.pointerType === "touch") {
      pending.timer = setTimeout(() => {
        if (pending && !state.larderDrag) {
          const p = pending;
          pending = null;
          openLarderMenu(p.sx, p.sy, p.room);
        }
      }, 500);
    }
  }, true);

  window.addEventListener("pointermove", e => {
    if (!pending || e.pointerId !== pending.id) return;
    const rect = canvas.getBoundingClientRect();
    if (!state.larderDrag) {
      if (Math.hypot(e.clientX - pending.sx, e.clientY - pending.sy) < 6) return;
      clearTimeout(pending.timer);
      state.larderDrag = { room: pending.room, px: 0, py: 0 };
      canvas.style.cursor = "grabbing";
    }
    state.larderDrag.px = e.clientX - rect.left;
    state.larderDrag.py = e.clientY - rect.top;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);

  window.addEventListener("pointerup", e => {
    if (!pending || e.pointerId !== pending.id) return;
    const d = state.larderDrag;
    const p = pending;
    clearPending();
    canvas.style.cursor = "";
    if (!d) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    state.larderDrag = null;

    const cell = typeof burrowCellAt === "function" ? burrowCellAt(e.clientX, e.clientY) : null;
    if (cell && larderDropValid(cell.row, cell.col, p.room)) {
      if (cell.row !== p.room.r || cell.col !== p.room.c) {
        p.room.r = cell.row;
        p.room.c = cell.col;
        if (typeof sfx !== "undefined" && sfx.playBuild) sfx.playBuild();
        addPopup(
          "🍯 Gilded Larder moved",
          layout.gridLeft + (cell.col + 0.5) * layout.tileW,
          layout.gridTop + (cell.row + 0.5) * layout.tileH - 14,
          "#fde047"
        );
      }
    } else {
      const rect = canvas.getBoundingClientRect();
      addPopup("Needs an empty dug underground tile", e.clientX - rect.left, e.clientY - rect.top, "#fca5a5");
    }
  }, true);

  window.addEventListener("pointercancel", () => {
    clearPending();
    if (state) state.larderDrag = null;
    if (typeof canvas !== "undefined" && canvas) canvas.style.cursor = "";
  }, true);

  window.addEventListener("contextmenu", e => {
    if (!isCanvas(e) || typeof burrowCellAt !== "function") return;
    const cell = burrowCellAt(e.clientX, e.clientY);
    if (!cell) return;
    const room = larderAtCell(cell.row, cell.col);
    if (!room) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    openLarderMenu(e.clientX, e.clientY, room);
  }, true);
})();

(function installLarderPlacementClick() {
  const isCanvas = e => typeof canvas !== "undefined" && e.target === canvas;
  const isLarderTool = () => !!(state && (state.tool === "larder" || state.mode === "larder"));

  window.addEventListener("pointerdown", e => {
    if (!isCanvas(e) || e.button > 0 || !state || !state.running || state.paused || state.view !== "burrow") return;
    if (!isLarderTool() || typeof burrowCellAt !== "function") return;

    const cell = burrowCellAt(e.clientX, e.clientY);
    if (!cell || larderAtCell(cell.row, cell.col)) return;

    e.preventDefault();
    e.stopImmediatePropagation();
    closeRoomMenu();
    placeLarderAt(cell.row, cell.col);
  }, true);
})();

(function installLarderToolbarAndHotkey() {
  function syncLarderButton() {
    const btn = document.getElementById("tool-larder");
    if (!btn) return;
    const active = !!(state && (state.tool === "larder" || state.mode === "larder"));
    btn.classList.toggle("active", active);
    btn.classList.toggle("selected", active);
    btn.setAttribute("aria-pressed", active ? "true" : "false");

    const count = (state?.larders || []).length;
    if (btn) {
      btn.disabled = count >= MAX_LARDERS;
      btn.style.opacity = count >= MAX_LARDERS ? "0.6" : "";
    }
    const costEl = document.getElementById("cost-larder");
    if (costEl && typeof getLarderCost === "function") {
      if (count >= MAX_LARDERS) {
        costEl.textContent = `${count}/${MAX_LARDERS}`;
      } else {
        const c = getLarderCost(count);
        costEl.textContent = `${c.gold}🪙·${c.dirt}🧱`;
      }
    }
  }

  function selectLarderTool() {
    if (!state || !state.running || state.paused) return;
    if (state.tool === "larder") {
      state.tool = "dig";
      state.mode = "dig";
    } else {
      state.tool = "larder";
      state.mode = "larder";
    }
    document.querySelectorAll(".tool[data-tool]").forEach(el => {
      const isThis = el.dataset.tool === state.tool;
      el.classList.toggle("active", isThis);
      el.classList.toggle("selected", isThis);
    });
    if (typeof closeRoomMenu === "function") closeRoomMenu();
    if (typeof updateHUD === "function") updateHUD();
    syncLarderButton();
  }

  window.addEventListener("DOMContentLoaded", () => {
    const btn = document.getElementById("tool-larder");
    if (btn) {
      btn.addEventListener("click", e => {
        e.preventDefault();
        e.stopImmediatePropagation();
        selectLarderTool();
      }, true);
    }
    syncLarderButton();
  });

  window.addEventListener("keydown", e => {
    if (!state || !state.running || state.paused) return;
    const tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.target?.isContentEditable) return;
    if (e.key && e.key.toLowerCase() === "l" && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      selectLarderTool();
    }
  });

  setInterval(syncLarderButton, 250);
})();