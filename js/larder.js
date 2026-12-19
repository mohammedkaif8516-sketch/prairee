// ============================================================================
// GILDED LARDER (Underground Gold-Built Room: Feeds Pups & Extends Underground Stay)
// ============================================================================
const LARDER_BASE_COST = { gold: 28, dirt: 14 };
const LARDER_FEED_INTERVAL = 4.0;
const LARDER_RAPID_AFTER_SEC = 75;
const LARDER_RAPID_INTERVAL = 2.0; // feeds every 2s instead of 4s
const LARDER_RAPID_FOOD_MULT = 3;  // drains 3x food per feed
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
    buildAnim: 0,
    feedFx: [],
    motes: Array.from({ length: 6 }, (_, i) => ({
      u: i / 6,
      xOff: (Math.random() - 0.5) * 0.68,
      speed: 0.22 + Math.random() * 0.18,
      size: 1.1 + Math.random() * 1.1
    }))
  });

  const px = layout.gridLeft + (c + 0.5) * layout.tileW;
  const py = layout.gridTop + (r + 0.5) * layout.tileH;
  if (typeof sfx !== "undefined" && sfx.playBuild) sfx.playBuild();
  spawnParticles(px, py, ["#fbbf24", "#fde68a", "#86efac", "#fef08a"], 22, 0.95);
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
    room.pulse = Math.max(0, (room.pulse || 0) - dt * 1.6);
    room.feedTimer = (room.feedTimer || 0) + dt;
    room.feedFx = (room.feedFx || []).filter(fx => {
      fx.t += dt;
      return fx.t < fx.dur;
    });
    if (!room.motes) {
      room.motes = Array.from({ length: 6 }, (_, i) => ({
        u: i / 6,
        xOff: (Math.random() - 0.5) * 0.68,
        speed: 0.22 + Math.random() * 0.18,
        size: 1.1 + Math.random() * 1.1
      }));
    }
    room.motes.forEach(m => {
      m.u = (m.u + dt * m.speed) % 1;
    });

    // Gentle life restoration for pups currently underground so they stay alive longer
    (state.dogs || []).forEach(dog => {
      if (dog.role === "sentinel" || dog.y <= 1.0) return;
      if (typeof dog.life === "number" && dog.life < 100) {
        const rate = (craterActive ? 3.2 : 2.1) * (1 + enduranceSave * 0.4);
        dog.life = Math.min(100, dog.life + dt * rate);
      }
    });

    const undergroundPups = (state.dogs || []).filter(d => d.role !== "sentinel" && d.y > 1.0);
    if (undergroundPups.length > 0) {
      room.activeSec = (room.activeSec || 0) + dt;
      if (room.activeSec >= LARDER_RAPID_AFTER_SEC && !room.rapidWarned) {
        room.rapidWarned = true;
        toast("🍯 75s underground crossed! Now Larder will drain more food rapidly.", 3500);
      }
    } else {
      room.activeSec = 0;
      room.rapidWarned = false;
    }

    const rapid = (room.activeSec || 0) >= LARDER_RAPID_AFTER_SEC;
    const feedInterval = rapid ? LARDER_RAPID_INTERVAL : LARDER_FEED_INTERVAL;

    if (room.feedTimer >= feedInterval) {
      room.feedTimer = 0;
      if (undergroundPups.length > 0) {
        const baseSnack = typeof scaledFood === "function" ? scaledFood(1) : 1;
        const snackCost = (state.isStorm && typeof hasDecree === "function" && hasDecree("deep_foragers")) ? 0 : (rapid ? baseSnack * LARDER_RAPID_FOOD_MULT : baseSnack);
        if (state.food >= snackCost) {
          state.food -= snackCost;
          room.pulse = 1;
          room.feedFx.push({ t: 0, dur: 0.85 });
          const fedPups = undergroundPups.slice(0, room.lv >= 2 ? 5 : 3);
          fedPups.forEach(d => {
            if (typeof d.life === "number") d.life = Math.min(100, d.life + (craterActive ? 14 : 9));
          });
          const px = layout.gridLeft + (room.c + 0.5) * layout.tileW;
          const py = layout.gridTop + (room.r + 0.5) * layout.tileH;
          if (state.view === "burrow") {
            if (typeof sfx !== "undefined" && sfx.playLarderFeed) sfx.playLarderFeed();
            spawnParticles(px, py, rapid ? ["#f87171", "#fde047", "#f59e0b"] : ["#fde047", "#fef9c3", "#f59e0b"], 10, 0.65);
            addPopup(`🍯 Fed ${fedPups.length} pup${fedPups.length > 1 ? "s" : ""} (-${snackCost}🌾${rapid ? " ⚡" : ""})`, px, py - 12, rapid ? "#fca5a5" : "#fde047");
          }
        }
      }
    }
  });
}

function drawLarders() {
  if (!state || state.view !== "burrow") return;
  const t = state.time || 0;
  const w = layout.tileW;
  const h = layout.tileH;

  // Hover placement ghost when Larder tool is active
  if ((state.tool === "larder" || state.mode === "larder") && (state.larders || []).length < MAX_LARDERS && state.hoverPos && typeof burrowCellAt === "function") {
    const cell = burrowCellAt(state.hoverPos.x, state.hoverPos.y);
    if (cell && !larderAtCell(cell.row, cell.col)) {
      const valid = larderDropValid(cell.row, cell.col, null);
      const gx = layout.gridLeft + cell.col * w;
      const gy = layout.gridTop + cell.row * h;
      ctx.save();
      ctx.fillStyle = valid ? "rgba(251, 191, 36, 0.18)" : "rgba(248, 113, 113, 0.16)";
      ctx.strokeStyle = valid ? "rgba(253, 224, 71, 0.85)" : "rgba(248, 113, 113, 0.75)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.roundRect(gx + 3, gy + 3, w - 6, h - 6, 7);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  if (!Array.isArray(state.larders) || state.larders.length === 0) return;
  const craterActive = allHolesLv3Craters();

  state.larders.forEach(room => {
    const drag = state.larderDrag && state.larderDrag.room === room;
    const x = drag ? state.larderDrag.px - w / 2 : layout.gridLeft + room.c * w;
    const y = drag ? state.larderDrag.py - h / 2 : layout.gridTop + room.r * h;
    const sc = room.buildAnim ?? 1;
    const pulse = room.pulse || 0;
    const feedProg = Math.min(1, (room.feedTimer || 0) / LARDER_FEED_INTERVAL);
    const lanternSway = Math.sin(t * 2.8 + room.r) * 0.12;
    const warmFlicker = 0.88 + 0.12 * Math.sin(t * 9 + room.c * 2);

    ctx.save();
    if (drag) ctx.globalAlpha = 0.86;
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(sc, sc);
    ctx.translate(-w / 2, -h / 2);

    // 1. Recessed Timber-and-Stone Pantry Chamber
    const pad = 2.5;
    const rx = pad, ry = pad, rw = w - pad * 2, rh = h - pad * 2;
    const bg = ctx.createLinearGradient(0, ry, 0, ry + rh);
    bg.addColorStop(0, "#451a03");
    bg.addColorStop(0.45, "#78350f");
    bg.addColorStop(1, "#291003");
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, 7);
    ctx.fill();

    // Gentle lantern radial glow inside chamber
    const glowR = Math.max(rw, rh) * (0.55 + pulse * 0.12) * warmFlicker;
    const lanternGlow = ctx.createRadialGradient(w * 0.5, h * 0.34, 2, w * 0.5, h * 0.48, glowR);
    lanternGlow.addColorStop(0, `rgba(254, 240, 138, ${0.22 + pulse * 0.14})`);
    lanternGlow.addColorStop(0.55, `rgba(245, 158, 11, ${0.12 + pulse * 0.08})`);
    lanternGlow.addColorStop(1, "rgba(120, 53, 15, 0)");
    ctx.fillStyle = lanternGlow;
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, 7);
    ctx.fill();

    // Vertical timber plank seams
    ctx.strokeStyle = "rgba(28, 10, 2, 0.42)";
    ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) {
      const px = rx + (rw * i) / 4;
      ctx.beginPath();
      ctx.moveTo(px, ry + 3);
      ctx.lineTo(px, ry + rh - 3);
      ctx.stroke();
    }

    // Gilded outer frame & corner rivets
    ctx.strokeStyle = pulse > 0 ? "#fef9c3" : (craterActive ? "#fbbf24" : "#d97706");
    ctx.lineWidth = (craterActive ? 2.1 : 1.7) + pulse * 1.4;
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, 7);
    ctx.stroke();

    // Inner beveled gold trim
    ctx.strokeStyle = craterActive ? "rgba(254, 240, 138, 0.55)" : "rgba(251, 191, 36, 0.25)";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.roundRect(rx + 2.4, ry + 2.4, rw - 4.8, rh - 4.8, 5);
    ctx.stroke();

    // Corner brass rivets
    ctx.fillStyle = "#fde047";
    [
      [rx + 4.5, ry + 4.5],
      [rx + rw - 4.5, ry + 4.5],
      [rx + 4.5, ry + rh - 4.5],
      [rx + rw - 4.5, ry + rh - 4.5]
    ].forEach(([bx, by]) => {
      ctx.beginPath();
      ctx.arc(bx, by, 1.3, 0, Math.PI * 2);
      ctx.fill();
    });

    // 2. Wooden Pantry Shelves & Stocked Provisions
    const shelfY1 = ry + rh * 0.44;
    const shelfY2 = ry + rh * 0.76;
    ctx.fillStyle = "#451a03";
    ctx.fillRect(rx + 4, shelfY1, rw - 8, 2.4);
    ctx.fillRect(rx + 4, shelfY2, rw - 8, 2.8);
    ctx.fillStyle = "#b45309";
    ctx.fillRect(rx + 4, shelfY1, rw - 8, 1);
    ctx.fillRect(rx + 4, shelfY2, rw - 8, 1);

    // Top-left & top-right mini spice/jam jars on upper shelf
    const drawMiniJar = (jx, jy, bodyCol, capCol) => {
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.roundRect(jx - 3.2, jy - 7, 6.4, 7, 1.8);
      ctx.fill();
      ctx.fillStyle = capCol;
      ctx.fillRect(jx - 2.6, jy - 8.5, 5.2, 1.8);
    };
    drawMiniJar(rx + 10, shelfY1, "#f59e0b", "#fef3c7");
    drawMiniJar(rx + 18, shelfY1, "#ef4444", "#fde68a");
    drawMiniJar(rx + rw - 10, shelfY1, "#eab308", "#fef3c7");

    // Hanging golden wheat / herb bundle on upper right
    ctx.save();
    ctx.translate(rx + rw - 18, ry + 4);
    ctx.rotate(Math.sin(t * 2.1 + room.c) * 0.08);
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-2.5, 9);
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 10);
    ctx.moveTo(0, 0);
    ctx.lineTo(2.5, 9);
    ctx.stroke();
    ctx.fillStyle = "#86efac";
    ctx.beginPath();
    ctx.arc(0, 2, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 3. Swaying Overhead Brass Lantern
    ctx.save();
    ctx.translate(w * 0.5, ry + 2);
    ctx.rotate(lanternSway);
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 4.5);
    ctx.stroke();

    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.roundRect(-2.6, 4.5, 5.2, 5.5, 1.5);
    ctx.fill();

    ctx.fillStyle = "#b45309";
    ctx.beginPath();
    ctx.moveTo(-3.6, 4.8);
    ctx.lineTo(3.6, 4.8);
    ctx.lineTo(0, 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 4. Lower Shelf: Plump Grain Sacks & Centerpiece Golden Honey Amphora
    // Left grain sack
    ctx.fillStyle = "#d97706";
    ctx.beginPath();
    ctx.ellipse(rx + 12, shelfY2 - 5.5, 5.5, 6.2, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fef3c7";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rx + 9.5, shelfY2 - 10);
    ctx.lineTo(rx + 14.5, shelfY2 - 10);
    ctx.stroke();

    // Right grain sack
    ctx.fillStyle = "#b45309";
    ctx.beginPath();
    ctx.ellipse(rx + rw - 12, shelfY2 - 5.2, 5.2, 5.8, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fde68a";
    ctx.beginPath();
    ctx.moveTo(rx + rw - 14.2, shelfY2 - 9.5);
    ctx.lineTo(rx + rw - 9.8, shelfY2 - 9.5);
    ctx.stroke();

    // Centerpiece Gilded Honey Pot
    const cx = w * 0.5;
    const potBaseY = shelfY2;
    const potGrad = ctx.createLinearGradient(cx - 8, potBaseY - 15, cx + 8, potBaseY);
    potGrad.addColorStop(0, "#fde047");
    potGrad.addColorStop(0.5, "#f59e0b");
    potGrad.addColorStop(1, "#b45309");
    ctx.fillStyle = potGrad;
    ctx.beginPath();
    ctx.ellipse(cx, potBaseY - 6.8, 7.8, 7.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fef9c3";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Honey drip & tied cloth lid
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.roundRect(cx - 6.5, potBaseY - 15.2, 13, 3.6, 1.8);
    ctx.fill();
    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.arc(cx + 3.5, potBaseY - 10.5, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Feed timer progress arc around centerpiece pot
    ctx.strokeStyle = "rgba(254, 240, 138, 0.22)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, potBaseY - 7.5, 11.2, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = pulse > 0 ? "#ffffff" : "#fde047";
    ctx.lineWidth = 1.8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(cx, potBaseY - 7.5, 11.2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * feedProg);
    ctx.stroke();

    // 5. Floating Warm Aroma / Gold Motes
    (room.motes || []).forEach(m => {
      const mx = w * 0.5 + m.xOff * rw + Math.sin(t * 3 + m.u * 6) * 2.2;
      const my = shelfY2 - 4 - m.u * (rh * 0.58);
      ctx.save();
      ctx.globalAlpha = Math.sin(m.u * Math.PI) * (0.45 + pulse * 0.45);
      ctx.fillStyle = craterActive ? "#fef9c3" : "#fde047";
      ctx.beginPath();
      ctx.arc(mx, my, m.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // 6. Feed Pulse Ripple Ring
    (room.feedFx || []).forEach(fx => {
      const p = fx.t / fx.dur;
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.85;
      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 2.4 * (1 - p);
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, 8 + p * (Math.max(w, h) * 0.55), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    // 7. Engraved Nameplate Banner at Bottom
    const tagW = Math.min(rw - 8, craterActive ? 54 : 42);
    ctx.fillStyle = "rgba(28, 10, 2, 0.86)";
    ctx.beginPath();
    ctx.roundRect(cx - tagW / 2, ry + rh - 10.5, tagW, 8.5, 3);
    ctx.fill();
    ctx.strokeStyle = craterActive ? "#fbbf24" : "rgba(251, 191, 36, 0.45)";
    ctx.lineWidth = 0.8;
    ctx.stroke();

    ctx.fillStyle = craterActive ? "#fef08a" : "#fde68a";
    ctx.font = "900 7.2px Nunito, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(craterActive ? "👑 LARDER+" : "🍯 LARDER", cx, ry + rh - 3.8);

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

  const litterSyn = typeof hasWellFedLitterSynergy === "function" && hasWellFedLitterSynergy()
    ? " <b>🪺 Well-Fed Litter active</b> (-20% Nursery birth time + 45s newborn rain immunity)."
    : " Place next to a 🪺 Nursery for Well-Fed Litter.";

  menu.innerHTML = `<div class="rm-title">🍯 Gilded Larder</div>
    <div class="rm-sub">Feeds underground pups and extends stay endurance by <b>${savePct}%</b>${allHolesLv3Craters() ? " (<b>Lv.3 Crater bonus active</b>)" : ""}.${litterSyn} Drag to another dug tile to move it.</div>
    ${(room.lv || 1) < 2 && typeof formatUpgradeBtnLabel === "function" ? `<button type="button" id="rm-upgrade">${formatUpgradeBtnLabel("larder")}</button>` : '<div class="rm-sub" style="color:#fde047">⭐ Max Level (Lv.2)</div>'}
    <button type="button" class="rm-cancel" id="rm-remove">🗑️ Remove Larder (+${rGold}🪙 +${rDirt}🧱)</button>
    <button type="button" class="rm-cancel" id="rm-cancel">Close</button>`;
  menu.classList.add("show");

  const mw = menu.offsetWidth, mh = menu.offsetHeight;
  menu.style.left = Math.max(8, Math.min(window.innerWidth - mw - 8, clientX - mw / 2)) + "px";
  menu.style.top = Math.max(8, Math.min(window.innerHeight - mh - 8, clientY - mh - 12 < 8 ? clientY + 12 : clientY - mh - 12)) + "px";

  document.getElementById("rm-upgrade")?.addEventListener("click", () => {
    if (typeof upgradeObjectBuilding === "function") upgradeObjectBuilding(room, "larder", "Gilded Larder", layout.gridLeft + (room.c + 0.5) * layout.tileW, layout.gridTop + (room.r + 0.5) * layout.tileH);
  });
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
    document.querySelectorAll(".tool-btn[data-tool]").forEach(el => {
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