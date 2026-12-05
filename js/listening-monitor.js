// ============================================================================
// LISTENING ROOM UPGRADE: Underground Pup Needs & Distress Monitor
// ============================================================================
(function installListeningMonitor() {
  const SCAN_ALERT_COOLDOWN = 14.0; // seconds between toast alerts per alert type
  const lastAlertAt = { o2: -99, hunger: -99, life: -99, sick: -99 };

  function getListeningRooms() {
    if (!state || !Array.isArray(state.rooms)) return [];
    const found = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const rm = state.rooms[r]?.[c];
        if (rm && (rm.type === "listen" || rm.type === "listening" || rm === "listen")) {
          found.push({ r, c, room: rm });
        }
      }
    }
    return found;
  }

  function scanUndergroundDistress() {
    if (!state) return { active: false, alerts: [], underground: [], worstPup: null };
    const rooms = getListeningRooms();
    if (rooms.length === 0) return { active: false, alerts: [], underground: [], worstPup: null };

    const underground = (state.dogs || []).filter((d) => d.role !== "sentinel" && d.y > 1.0);
    const allSealedLv3 =
      Array.isArray(state.holes) &&
      state.holes.length > 0 &&
      state.holes.every((h) => (h.level || h.lv || 1) >= 3);

    const hasMoss =
      Array.isArray(state.rooms) &&
      state.rooms.some((row) => Array.isArray(row) && row.some((x) => x && (x.type === "moss" || x === "moss")));
    const larder = Array.isArray(state.larders) && state.larders.length > 0 ? state.larders[0] : null;
    const o2 = typeof state.o2 === "number" ? state.o2 : (typeof state.oxygen === "number" ? state.oxygen : 100);

    const alerts = [];
    let worstPup = null;
    let lowestLife = 101;
    let sickCount = 0;

    underground.forEach((d) => {
      const life = typeof d.life === "number" ? d.life : 100;
      if (life < lowestLife) {
        lowestLife = life;
        worstPup = d;
      }
      if (d.sick && d.sick > 0) sickCount++;
    });

    // 1. Low Oxygen / Stale Airflow Alert
    if (underground.length > 0 && o2 < 45) {
      const critical = o2 < 28;
      alerts.push({
        kind: "o2",
        severity: critical ? 3 : 2,
        tag: "LOW O₂",
        color: critical ? "#f87171" : "#38bdf8",
        msg: hasMoss
          ? `🌬️ Burrow O₂ at ${Math.round(o2)}% — Moss Chamber working; clear vents or open a hole!`
          : `🌬️ Burrow O₂ at ${Math.round(o2)}% — Build a 🌿 Moss Chamber (Z) or clear vents!`,
      });
    }

    // 2. Sealed Lv.3 Crater Hunger / Larder Alert
    if (underground.length > 0 && allSealedLv3) {
      const snackCost = typeof scaledFood === "function" ? scaledFood(1) : 1;
      if (!larder) {
        alerts.push({
          kind: "hunger",
          severity: 3,
          tag: "SEALED",
          color: "#fbbf24",
          msg: `🍽️ All holes sealed at Lv.3! Build a 🍯 Gilded Larder (L) or flatten a hole so ${underground.length} pups don't starve.`,
        });
      } else if ((state.food || 0) < snackCost) {
        alerts.push({
          kind: "hunger",
          severity: 3,
          tag: "NO FOOD",
          color: "#f87171",
          msg: `🍯 Gilded Larder is out of food! Sealed pups will lose life until you gather more 🌾.`,
        });
      } else if ((larder.activeSec || 0) >= 75) {
        alerts.push({
          kind: "hunger",
          severity: 1,
          tag: "LARDER ⚡",
          color: "#fde047",
          msg: `🍯 Gilded Larder crossed 75s underground — draining food 3× faster!`,
        });
      }
    }

    // 3. Low Pup Life Alert
    if (worstPup && lowestLife < 55) {
      const critical = lowestLife < 30;
      alerts.push({
        kind: "life",
        severity: critical ? 3 : 2,
        tag: `${Math.round(lowestLife)}% HP`,
        color: critical ? "#f87171" : "#fb923c",
        msg: larder
          ? `👂 Acoustic Alert: Underground pup down to ${Math.round(lowestLife)}% life — Larder is feeding!`
          : `👂 Acoustic Alert: Underground pup down to ${Math.round(lowestLife)}% life — needs food or a 🍯 Gilded Larder!`,
      });
    }

    // 4. Underground Sick Pups Alert
    if (sickCount > 0) {
      alerts.push({
        kind: "sick",
        severity: 2,
        tag: `${sickCount} SICK`,
        color: "#facc15",
        msg: `👂 ${sickCount} sick pup${sickCount > 1 ? "s" : ""} heard underground — enable Auto-heal or press V at the 🏥 Hospital!`,
      });
    }

    alerts.sort((a, b) => b.severity - a.severity);
    return {
      active: true,
      rooms,
      underground,
      worstPup,
      lowestLife: lowestLife <= 100 ? lowestLife : 100,
      o2,
      allSealedLv3,
      hasMoss,
      larder,
      alerts,
    };
  }

  function updateListeningMonitor() {
    if (!state || !state.running || state.paused) return;
    const scan = scanUndergroundDistress();
    state._listenScan = scan;
    if (!scan.active || scan.alerts.length === 0) return;

    const now = state.time || 0;
    const top = scan.alerts[0];
    if (now - (lastAlertAt[top.kind] || -99) >= SCAN_ALERT_COOLDOWN) {
      lastAlertAt[top.kind] = now;
      if (typeof toast === "function") toast(top.msg, 3400);
      if (typeof sfx !== "undefined" && (sfx.playListenPing || sfx.playLarderFeed)) {
        (sfx.playListenPing || sfx.playLarderFeed)();
      }
      const anchor = scan.rooms[0];
      if (anchor && state.view === "burrow" && typeof addPopup === "function") {
        const px = layout.gridLeft + (anchor.c + 0.5) * layout.tileW;
        const py = layout.gridTop + (anchor.r + 0.5) * layout.tileH;
        addPopup(`👂 ${top.tag}`, px, py - 14, top.color);
      }
    }
  }

  function drawListeningMonitor() {
    if (!state || state.view !== "burrow") return;
    const scan = state._listenScan || scanUndergroundDistress();
    if (!scan.active) return;

    const t = state.time || 0;
    const w = layout.tileW;
    const h = layout.tileH;
    const topAlert = scan.alerts[0] || null;
    const ringColor = topAlert ? topAlert.color : "#34d399";

    scan.rooms.forEach(({ r, c }) => {
      const cx = layout.gridLeft + (c + 0.5) * w;
      const cy = layout.gridTop + (r + 0.5) * h;

      ctx.save();

      // 1. Expanding acoustic sonar waves
      const waveCount = topAlert ? 2 : 1;
      for (let i = 0; i < waveCount; i++) {
        const u = (t * (topAlert ? 0.85 : 0.45) + i * 0.5) % 1;
        ctx.globalAlpha = (1 - u) * (topAlert ? 0.55 : 0.28);
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = topAlert ? 1.8 : 1.2;
        ctx.beginPath();
        ctx.arc(cx, cy, 8 + u * (Math.max(w, h) * 0.68), 0, Math.PI * 2);
        ctx.stroke();
      }

      // 2. Directional acoustic line to the most distressed underground pup
      if (topAlert && scan.worstPup) {
        const px = layout.gridLeft + scan.worstPup.x * w;
        const py = layout.gridTop + scan.worstPup.y * h;
        ctx.globalAlpha = 0.42 + 0.2 * Math.sin(t * 7);
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.setLineDash([]);

        // Pulsing distress ring around the pup
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        ctx.arc(px, py, 10 + Math.sin(t * 8) * 2, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 3. Compact acoustic status badge on the Listening Room tile
      const label = topAlert ? `👂 ${topAlert.tag}` : `👂 ${scan.underground.length} OK`;
      const bw = Math.min(w - 6, 48);
      const bx = cx - bw / 2;
      const by = layout.gridTop + r * h + 3;
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, 9.5, 3);
      ctx.fill();
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 0.9;
      ctx.stroke();

      ctx.fillStyle = ringColor;
      ctx.font = "900 7.2px Nunito, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(label, cx, by + 7.2);

      ctx.restore();
    });
  }

  // Expose hooks cleanly on window
  window.updateListeningMonitor = updateListeningMonitor;
  window.drawListeningMonitor = drawListeningMonitor;
  window.scanUndergroundDistress = scanUndergroundDistress;
})();