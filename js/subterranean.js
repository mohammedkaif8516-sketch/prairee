// ============================================================================
// HIDDEN SUBTERRANEAN DISCOVERIES
// Rich Loam (Nursery/Moss boost), Amber Veins (+10–15🪙),
// Ancient Roots (flood-proof tile), Natural Aquifer (slows drainage until undug)
// ============================================================================
(function installSubterraneanDiscoveries() {
  const POCKET_SPECS = {
    loam: {
      label: "Rich Loam",
      icon: "🌱",
      color: "#34d399",
      glow: "rgba(52, 211, 153, 0.35)",
      clearFood: 10,
      desc: "Fertile underground soil. Boosts any adjacent <b>Nursery</b> or <b>Moss Chamber</b> efficiency by <b>+35%</b> while this tile stays dug.",
    },
    amber: {
      label: "Amber Gold Vein",
      icon: "🪙",
      color: "#fbbf24",
      glow: "rgba(251, 191, 36, 0.38)",
      clearFood: 6,
      desc: "Ancient amber deposit that awarded <b>+10–15🪙</b> when unearthed. The remaining crystal flecks are cosmetic and safe to clear.",
    },
    roots: {
      label: "Ancient Roots",
      icon: "🪵",
      color: "#d97706",
      glow: "rgba(217, 119, 6, 0.35)",
      clearFood: 10,
      desc: "Dense woven roots that keep this tile <b>completely flood-proof</b>. Rooms and sheltering pups here stay dry even during heavy storms.",
    },
    aquifer: {
      label: "Natural Aquifer",
      icon: "💧",
      color: "#38bdf8",
      glow: "rgba(56, 189, 248, 0.42)",
      clearFood: 18,
      desc: "Pressurised underground spring. While open, it leaks water during storms and <b>slows flood drainage by 45%</b>. Seal it by undugging, or spend food to drain and remove it permanently.",
    },
  };

  function seedSubterraneanPockets() {
    if (!state || !Array.isArray(state.grid)) return [];
    const pockets = [];
    const taken = new Set();

    function pickCell(minR, maxR, minAquiferDist = 0) {
      const cands = [];
      for (let r = minR; r <= maxR; r++) {
        for (let c = 0; c < COLS; c++) {
          if (state.grid[r][c] === 1) continue; // skip starter tunnels
          const key = `${r},${c}`;
          if (taken.has(key)) continue;
          if (minAquiferDist > 0) {
            const tooClose = pockets.some(
              (p) => p.type === "aquifer" && Math.abs(p.r - r) + Math.abs(p.c - c) < minAquiferDist
            );
            if (tooClose) continue;
          }
          cands.push({ r, c });
        }
      }
      if (!cands.length) return null;
      const pick = cands[Math.floor(Math.random() * cands.length)];
      taken.add(`${pick.r},${pick.c}`);
      return pick;
    }

    const plan = [
      { type: "loam",    count: 3, minR: 1, maxR: 6, aqDist: 0 },
      { type: "amber",   count: 3, minR: 2, maxR: 7, aqDist: 0 },
      { type: "roots",   count: 3, minR: 3, maxR: 7, aqDist: 0 },
      { type: "aquifer", count: 2, minR: 4, maxR: 7, aqDist: 3 },
    ];

    plan.forEach((cfg) => {
      for (let i = 0; i < cfg.count; i++) {
        const cell = pickCell(cfg.minR, cfg.maxR, cfg.aqDist);
        if (!cell) break;
        pockets.push({
          r: cell.r,
          c: cell.c,
          type: cfg.type,
          revealed: false,
          claimed: false,
          seed: Math.random() * 100,
        });
      }
    });

    state.pockets = pockets;
    return pockets;
  }

  function ensureSubterraneanPockets() {
    if (!state) return [];
    if (!Array.isArray(state.pockets)) {
      return seedSubterraneanPockets();
    }
    return state.pockets;
  }

  function getPocketAt(r, c) {
    const list = ensureSubterraneanPockets();
    return list.find((p) => p.r === r && p.c === c) || null;
  }

  function isUnrevealedAquifer(r, c) {
    const p = getPocketAt(r, c);
    return !!(p && p.type === "aquifer" && !p.revealed);
  }

  function hasAdjacentRichLoam(r, c) {
    const list = ensureSubterraneanPockets();
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    return dirs.some(([dr, dc]) => {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) return false;
      if (state.grid?.[nr]?.[nc] !== 1) return false;
      return list.some((p) => p.r === nr && p.c === nc && p.type === "loam" && p.revealed);
    });
  }

  function isTileRootStabilized(r, c) {
    if (!state || state.grid?.[r]?.[c] !== 1) return false;
    const p = getPocketAt(r, c);
    return !!(p && p.type === "roots" && p.revealed);
  }

  function getOpenAquiferCount() {
    const list = ensureSubterraneanPockets();
    return list.filter(
      (p) => p.type === "aquifer" && p.revealed && state.grid?.[p.r]?.[p.c] === 1
    ).length;
  }

  function getAquiferDrainMult() {
    const open = getOpenAquiferCount();
    if (open <= 0) return 1;
    return Math.max(0.2, 1 - open * 0.45); // -45% drain speed per open aquifer
  }

  function revealSubterraneanPocketAt(r, c) {
    const p = getPocketAt(r, c);
    if (!p) return null;

    const px = layout.gridLeft + (c + 0.5) * layout.tileW;
    const py = layout.gridTop + (r + 0.5) * layout.tileH;
    const firstReveal = !p.revealed;
    p.revealed = true;

    if (p.type === "amber" && !p.claimed) {
      p.claimed = true;
      const baseGold = 10 + Math.floor(Math.random() * 6); // 10..15 gold
      const goldGain = typeof applyAlicantoGoldBonus === "function" ? applyAlicantoGoldBonus(baseGold) : baseGold;
      state.gold = (state.gold || 0) + goldGain;
      if (typeof sfx !== "undefined" && (sfx.playPocketDiscover || sfx.playMilestone)) {
        (sfx.playPocketDiscover || sfx.playMilestone)();
      }
      if (typeof spawnParticles === "function") {
        spawnParticles(px, py, ["#fde047", "#f59e0b", "#fef3c7", "#ffffff"], 22, 1.0);
      }
      if (typeof addPopup === "function") {
        addPopup(`🪙 Amber Vein! +${goldGain}🪙`, px, py - 12, "#fde047");
      }
      if (typeof updateHUD === "function") updateHUD();
    } else if (p.type === "loam" && firstReveal) {
      if (typeof sfx !== "undefined" && (sfx.playPocketDiscover || sfx.playMossBuild || sfx.playBuild)) {
        (sfx.playPocketDiscover || sfx.playMossBuild || sfx.playBuild)();
      }
      if (typeof spawnParticles === "function") {
        spawnParticles(px, py, ["#34d399", "#10b981", "#a7f3d0", "#fde68a"], 18, 0.9);
      }
      if (typeof addPopup === "function") {
        addPopup("🌱 Rich Loam! (+35% adjacent Nursery/Moss)", px, py - 12, "#6ee7b7");
      }
      if (typeof toast === "function") {
        toast("🌱 Rich Loam discovered! Build a Nursery or Moss Chamber next to it for +35% output.", 5000);
      }
    } else if (p.type === "roots" && firstReveal) {
      if (typeof sfx !== "undefined" && (sfx.playPocketDiscover || sfx.playBuild)) {
        (sfx.playPocketDiscover || sfx.playBuild)();
      }
      if (typeof spawnParticles === "function") {
        spawnParticles(px, py, ["#d97706", "#b45309", "#fde68a", "#86efac"], 18, 0.9);
      }
      if (typeof addPopup === "function") {
        addPopup("🪵 Ancient Roots! Flood-proof tile", px, py - 12, "#fcd34d");
      }
      if (typeof toast === "function") {
        toast("🪵 Ancient Roots found! Rooms and sheltering pups on this tile stay dry during floods.", 5500);
      }
    } else if (p.type === "aquifer") {
      state.floodLevel = Math.min(95, (state.floodLevel || 0) + (firstReveal ? 8 : 4));
      if (typeof sfx !== "undefined" && (sfx.playAquiferBreach || sfx.playDanger)) {
        (sfx.playAquiferBreach || sfx.playDanger)();
      }
      if (typeof spawnParticles === "function") {
        spawnParticles(px, py, ["#38bdf8", "#93c5fd", "#e0f2fe", "#0284c7"], 22, 0.95);
      }
      if (typeof addPopup === "function") {
        addPopup("💧 Aquifer Breached! Slows drainage", px, py - 12, "#7dd3fc");
      }
      if (typeof toast === "function") {
        toast("💧 Natural Aquifer breached! Flood drainage is slowed—right-click this tile and Undug to seal it.", 6500);
      }
    }

    if (state && state.tutorial && state.tutorial.active) {
      state.tutorial.pocketRevealed = true;
      state.tutorial.pocketCell = { r, c };
      if (typeof checkTutorialProgress === "function") checkTutorialProgress();
    }

    return p;
  }

  function ensureTutorialPocket() {
    if (!state || !Array.isArray(state.grid)) return null;
    const list = ensureSubterraneanPockets();

    // Reuse an already-adjacent unrevealed non-aquifer pocket if one exists
    const existing = list.find(
      (p) =>
        !p.revealed &&
        p.type !== "aquifer" &&
        state.grid[p.r]?.[p.c] === 0 &&
        typeof hasAdjacentTunnel === "function" &&
        hasAdjacentTunnel(p.r, p.c)
    );
    if (existing) return { r: existing.r, c: existing.c };

    // Otherwise seed a guaranteed Amber Gold Vein right next to a dug tunnel
    for (let r = 1; r <= Math.min(4, ROWS - 1); r++) {
      for (let c = 1; c < COLS - 1; c++) {
        if (
          state.grid[r][c] === 0 &&
          typeof hasAdjacentTunnel === "function" &&
          hasAdjacentTunnel(r, c)
        ) {
          state.pockets = list.filter((p) => !(p.r === r && p.c === c));
          state.pockets.push({
            r,
            c,
            type: "amber",
            revealed: false,
            claimed: false,
            seed: Math.random() * 100,
          });
          return { r, c };
        }
      }
    }
    return null;
  }

  function onSubterraneanTileUndug(r, c) {
    const p = getPocketAt(r, c);
    if (!p || p.type !== "aquifer" || !p.revealed) return;
    const px = layout.gridLeft + (c + 0.5) * layout.tileW;
    const py = layout.gridTop + (r + 0.5) * layout.tileH;
    if (typeof spawnParticles === "function") {
      spawnParticles(px, py, ["#93c5fd", "#d97706", "#fde68a"], 16, 0.85);
    }
    if (typeof addPopup === "function") {
      addPopup("🧱 Aquifer Sealed! Drainage restored", px, py - 14, "#6ee7b7");
    }
  }

  function drawSubterraneanPockets(layer = "underWater") {
    if (!state || state.view !== "burrow") return;
    const list = ensureSubterraneanPockets();
    if (!list.length) return;

    const t = state.time || 0;
    const tw = layout.tileW;
    const th = layout.tileH;

    list.forEach((p) => {
      const tx = layout.gridLeft + p.c * tw;
      const ty = layout.gridTop + p.r * th;
      const cx = tx + tw * 0.5;
      const cy = ty + th * 0.5;
      const isDug = state.grid?.[p.r]?.[p.c] === 1;
      const spec = POCKET_SPECS[p.type];
      if (!spec) return;

      // 1. Faint wall tell on undug dirt if adjacent to a dug tunnel
      if (layer === "underWater" && !isDug) {
        if (typeof hasAdjacentTunnel === "function" && hasAdjacentTunnel(p.r, p.c)) {
          const pulse = 0.35 + 0.35 * Math.sin(t * 2.8 + p.seed);
          ctx.save();
          ctx.globalAlpha = p.revealed ? 0.55 : pulse * 0.65;
          ctx.fillStyle = spec.color;
          for (let i = 0; i < 3; i++) {
            const ox = ((i - 1) * 0.24 + Math.sin(p.seed + i) * 0.06) * tw;
            const oy = ((i % 2 === 0 ? -0.18 : 0.16)) * th;
            ctx.beginPath();
            ctx.arc(cx + ox, cy + oy, p.type === "aquifer" ? 1.9 : 1.5, 0, Math.PI * 2);
            ctx.fill();
          }
          if (p.type === "aquifer" && p.revealed) {
            ctx.font = "800 7px Nunito, sans-serif";
            ctx.textAlign = "center";
            ctx.fillStyle = "#93c5fd";
            ctx.fillText("SEALED", cx, cy + th * 0.36);
          }
          ctx.restore();
        }
        return;
      }

      if (!isDug || !p.revealed) return;

      // 2. Dug pocket visuals (under floodwater)
      if (layer === "underWater") {
        ctx.save();
        if (p.type === "loam") {
          const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, Math.max(tw, th) * 0.58);
          g.addColorStop(0, "rgba(16, 185, 129, 0.24)");
          g.addColorStop(1, "rgba(16, 185, 129, 0)");
          ctx.fillStyle = g;
          ctx.fillRect(tx + 2, ty + 2, tw - 4, th - 4);

          ctx.fillStyle = "#34d399";
          for (let i = 0; i < 5; i++) {
            const sx = tx + 6 + ((i * 19 + 5) % 10) / 10 * (tw - 12);
            const sy = ty + th - 5 - (i % 2) * 3;
            ctx.beginPath();
            ctx.arc(sx, sy, 1.4, 0, Math.PI * 2);
            ctx.fill();
          }
          if (!state.rooms?.[p.r]?.[p.c]) {
            ctx.font = "900 7px Nunito, sans-serif";
            ctx.textAlign = "center";
            ctx.fillStyle = "#6ee7b7";
            ctx.fillText("🌱 LOAM", cx, ty + 10);
          }
        } else if (p.type === "amber") {
          ctx.fillStyle = "rgba(251, 191, 36, 0.72)";
          [
            [tx + 6, ty + 7],
            [tx + tw - 7, ty + th - 7],
            [tx + 8, ty + th - 6],
          ].forEach(([ax, ay]) => {
            ctx.beginPath();
            ctx.moveTo(ax, ay - 2.4);
            ctx.lineTo(ax + 2.2, ay);
            ctx.lineTo(ax, ay + 2.4);
            ctx.lineTo(ax - 2.2, ay);
            ctx.closePath();
            ctx.fill();
          });
        } else if (p.type === "aquifer") {
          const pulse = 0.7 + 0.3 * Math.sin(t * 4 + p.seed);
          const g = ctx.createRadialGradient(cx, cy + th * 0.15, 2, cx, cy, Math.max(tw, th) * 0.6);
          g.addColorStop(0, `rgba(56, 189, 248, ${0.42 * pulse})`);
          g.addColorStop(1, "rgba(14, 165, 233, 0.05)");
          ctx.fillStyle = g;
          ctx.fillRect(tx + 1, ty + 1, tw - 2, th - 2);

          // Bubbling spring ripples
          const r1 = 3 + ((t * 14 + p.seed) % 10);
          ctx.strokeStyle = "rgba(186, 230, 253, 0.85)";
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.ellipse(cx, cy + th * 0.18, r1, r1 * 0.42, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.font = "900 7px Nunito, sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = "#bae6fd";
          ctx.fillText("💧 AQUIFER", cx, ty + 10);
        } else if (p.type === "roots") {
          // Cozy insulated timber-cave backdrop inside the tunnel
          const warm = ctx.createRadialGradient(cx, cy, 2, cx, cy, Math.max(tw, th) * 0.65);
          warm.addColorStop(0, "rgba(217, 119, 6, 0.22)");
          warm.addColorStop(0.65, "rgba(120, 53, 15, 0.14)");
          warm.addColorStop(1, "rgba(69, 26, 3, 0)");
          ctx.fillStyle = warm;
          ctx.fillRect(tx + 1, ty + 1, tw - 2, th - 2);
        }
        ctx.restore();
      }

      // 3. Ancient Roots arch (drawn OVER floodwater so dry refuge stands out clearly)
      if (layer === "overWater" && p.type === "roots") {
        const floodedRow = typeof isRowSubmerged === "function" && isRowSubmerged(p.r);
        const u = Math.max(0.65, Math.min(1.25, Math.min(tw, th) / 44));
        const hasRoom = !!(state.rooms?.[p.r]?.[p.c] || (typeof larderAtCell === "function" && larderAtCell(p.r, p.c)));

        const drawRootStrand = (x0, y0, c1x, c1y, c2x, c2y, x1, y1, wBase) => {
          ctx.lineCap = "round";
          // Dark bark outline
          ctx.strokeStyle = "#290f02";
          ctx.lineWidth = (wBase + 2.0) * u;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.bezierCurveTo(c1x, c1y, c2x, c2y, x1, y1);
          ctx.stroke();

          // Warm chestnut bark body
          ctx.strokeStyle = "#92400e";
          ctx.lineWidth = wBase * u;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.bezierCurveTo(c1x, c1y, c2x, c2y, x1, y1);
          ctx.stroke();

          // Golden-amber top ridge highlight
          ctx.strokeStyle = floodedRow ? "#fde047" : "#d97706";
          ctx.lineWidth = Math.max(0.9, wBase * 0.34) * u;
          ctx.beginPath();
          ctx.moveTo(x0, y0 - 0.8 * u);
          ctx.bezierCurveTo(c1x, c1y - 1.0 * u, c2x, c2y - 1.0 * u, x1, y1 - 0.8 * u);
          ctx.stroke();
        };

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(tx + 0.5, ty + 0.5, tw - 1, th - 1, 5);
        ctx.clip();

        // Active flood-repelling golden barrier glow when water surrounds this row
        if (floodedRow) {
          const pulse = 0.72 + 0.28 * Math.sin(t * 4.2 + p.seed);
          const shield = ctx.createRadialGradient(cx, cy, Math.min(tw, th) * 0.22, cx, cy, Math.max(tw, th) * 0.65);
          shield.addColorStop(0, "rgba(254, 240, 138, 0)");
          shield.addColorStop(0.75, `rgba(251, 191, 36, ${0.18 * pulse})`);
          shield.addColorStop(1, `rgba(254, 240, 138, ${0.42 * pulse})`);
          ctx.fillStyle = shield;
          ctx.fillRect(tx, ty, tw, th);
        }

        // Back-layer woven root cross-rib along ceiling
        drawRootStrand(
          tx + 2, ty + th * 0.34,
          tx + tw * 0.25, ty + 2,
          tx + tw * 0.75, ty + 2,
          tx + tw - 2, ty + th * 0.34,
          2.2
        );

        // Left gnarled root trunk arching up & across the crown
        drawRootStrand(
          tx + 3 * u, ty + th - 1,
          tx + 1.5 * u, ty + th * 0.42,
          tx + tw * 0.14, ty + 2 * u,
          cx + tw * 0.18, ty + 4.5 * u,
          3.4
        );

        // Right gnarled root trunk arching up & weaving over the crown
        drawRootStrand(
          tx + tw - 3 * u, ty + th - 1,
          tx + tw - 1.5 * u, ty + th * 0.42,
          tx + tw * 0.86, ty + 2 * u,
          cx - tw * 0.18, ty + 4.5 * u,
          3.4
        );

        // Floor buttress root spurs gripping the bottom corners
        drawRootStrand(
          tx + 2 * u, ty + th - 6 * u,
          tx + 6 * u, ty + th - 2.5 * u,
          tx + tw * 0.16, ty + th - 1.5 * u,
          tx + tw * 0.26, ty + th - 1.5 * u,
          2.3
        );
        drawRootStrand(
          tx + tw - 2 * u, ty + th - 6 * u,
          tx + tw - 6 * u, ty + th - 2.5 * u,
          tx + tw * 0.84, ty + th - 1.5 * u,
          tx + tw * 0.74, ty + th - 1.5 * u,
          2.3
        );

        // Delicate swaying ceiling rootlets
        ctx.strokeStyle = "#b45309";
        ctx.lineWidth = 1.0 * u;
        for (let i = 0; i < 4; i++) {
          const rx = tx + tw * (0.24 + i * 0.175);
          const rLen = (4.5 + (i % 2) * 2.5) * u;
          const sway = Math.sin(t * 1.8 + i * 1.6 + p.seed) * 1.4 * u;
          ctx.beginPath();
          ctx.moveTo(rx, ty + 4 * u);
          ctx.quadraticCurveTo(rx + sway * 0.6, ty + 4 * u + rLen * 0.55, rx + sway, ty + 4 * u + rLen);
          ctx.stroke();
        }

        // Tiny living root-sprout leaves & glowing amber sap beads in the upper knots
        [
          [tx + tw * 0.19, ty + 6.5 * u, -0.5],
          [tx + tw * 0.81, ty + 6.5 * u, 0.5],
        ].forEach(([lx, ly, rot]) => {
          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate(rot);
          ctx.fillStyle = "#65a30d";
          ctx.beginPath();
          ctx.ellipse(-2 * u, -0.5 * u, 2.4 * u, 1.2 * u, -0.4, 0, Math.PI * 2);
          ctx.ellipse(2 * u, -0.5 * u, 2.4 * u, 1.2 * u, 0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#fde047";
          ctx.beginPath();
          ctx.arc(0, 1.2 * u, 1.25 * u, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // High-contrast engraved mini tag when no room occupies the tile
        if (!hasRoom) {
          const tagW = Math.min(tw - 10, 44);
          const tagY = ty + th - 10.5;
          ctx.fillStyle = "rgba(28, 10, 2, 0.9)";
          ctx.beginPath();
          ctx.roundRect(cx - tagW / 2, tagY, tagW, 8.5, 3);
          ctx.fill();
          ctx.strokeStyle = floodedRow ? "#fde047" : "#d97706";
          ctx.lineWidth = 0.85;
          ctx.stroke();

          ctx.font = "900 6.8px Nunito, sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = "#fef08a";
          ctx.fillText(floodedRow ? "🛡️ DRY" : "🪵 ROOTS", cx, tagY + 6.5);
        }

        ctx.restore();
      }
    });

    // Drag preview when relocating Rich Loam or Ancient Roots
    if (layer === "overWater" && state.pocketDrag) {
      const d = state.pocketDrag;
      const spec = POCKET_SPECS[d.pocket.type];
      const c = Math.floor((d.px - layout.gridLeft) / tw);
      const r = Math.floor((d.py - layout.gridTop) / th);
      if (r >= 1 && r < ROWS && c >= 0 && c < COLS) {
        const ok = state.grid?.[r]?.[c] === 1 && !getPocketAt(r, c);
        const gx = layout.gridLeft + c * tw;
        const gy = layout.gridTop + r * th;
        ctx.save();
        ctx.strokeStyle = ok ? spec.color : "#f87171";
        ctx.fillStyle = ok ? spec.glow : "rgba(248, 113, 113, 0.22)";
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(gx + 2, gy + 2, tw - 4, th - 4);
        ctx.fillRect(gx + 2, gy + 2, tw - 4, th - 4);
        ctx.setLineDash([]);
        ctx.font = "900 10px Nunito, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#ffffff";
        ctx.fillText(spec.icon, d.px, d.py - 10);
        ctx.restore();
      }
    }
  }

  function getPocketClearFood(pocket) {
    const spec = pocket && POCKET_SPECS[pocket.type];
    const base = spec ? spec.clearFood : 10;
    return typeof cc === "function" ? cc(base) : base;
  }

  function clearPocketFromTile(pocket) {
    if (typeof closeRoomMenu === "function") closeRoomMenu();
    if (!state || !state.running || state.paused || !pocket) return false;
    const list = ensureSubterraneanPockets();
    const idx = list.indexOf(pocket);
    if (idx === -1) return false;

    const spec = POCKET_SPECS[pocket.type] || { label: "Pocket", icon: "⛏️", color: "#fde68a" };
    const foodCost = getPocketClearFood(pocket);
    const px = layout.gridLeft + (pocket.c + 0.5) * layout.tileW;
    const py = layout.gridTop + (pocket.r + 0.5) * layout.tileH;

    if ((state.food || 0) < foodCost) {
      if (typeof addPopup === "function") {
        addPopup(`Need ${foodCost}🌾 to remove ${spec.label}!`, px, py - 10, "#fca5a5");
      }
      return false;
    }

    state.food -= foodCost;
    list.splice(idx, 1);

    if (typeof sfx !== "undefined" && (sfx.playDig || sfx.playBuild)) {
      (sfx.playDig || sfx.playBuild)();
    }
    if (typeof spawnParticles === "function") {
      spawnParticles(px, py, [spec.color, "#d6d3d1", "#78350f", "#ffffff"], 16, 0.9);
    }
    if (typeof addPopup === "function") {
      const extra = pocket.type === "aquifer" ? " · Drainage restored" : "";
      addPopup(`Cleared ${spec.icon} ${spec.label} (-${foodCost}🌾)${extra}`, px, py - 12, "#fde68a");
    }
    if (typeof updateHUD === "function") updateHUD();
    if (typeof updateObjectivesUI === "function") updateObjectivesUI();
    return true;
  }

  function openPocketMenu(clientX, clientY, pocket) {
    if (!state || !state.running || state.paused || state.view !== "burrow" || !pocket || !pocket.revealed) {
      return false;
    }
    const menu = document.getElementById("room-menu");
    if (!menu) return false;
    if (typeof closeRoomMenu === "function") closeRoomMenu();

    const spec = POCKET_SPECS[pocket.type];
    if (!spec) return false;

    const isDug = state.grid?.[pocket.r]?.[pocket.c] === 1;
    const foodCost = getPocketClearFood(pocket);
    const refundDirt = typeof scaled === "function" ? scaled(1) : 1;
    const statusTag = pocket.type === "aquifer" && !isDug ? " (Sealed)" : "";

    menu.innerHTML = `<div class="rm-title">${spec.icon} ${spec.label}${statusTag}</div>
      <div class="rm-sub">${spec.desc}</div>
      <button type="button" class="rm-cancel" id="rm-clear-pocket">🧹 Remove ${spec.label} (-${foodCost}🌾)</button>
      ${isDug && typeof undugTileAt === "function" ? `<button type="button" id="rm-undug-pocket" style="margin-bottom:6px">🧱 Undug tile (+${refundDirt}🧱)</button>` : ""}
      <button type="button" class="rm-cancel" id="rm-cancel">Close</button>`;
    menu.classList.add("show");

    if (state && state.tutorial && state.tutorial.active) {
      state.tutorial.pocketInspected = true;
      if (typeof checkTutorialProgress === "function") checkTutorialProgress();
    }

    const mw = menu.offsetWidth || 205;
    const mh = menu.offsetHeight || 140;
    menu.style.left = Math.max(8, Math.min(window.innerWidth - mw - 8, clientX - mw / 2)) + "px";
    menu.style.top =
      Math.max(
        8,
        Math.min(window.innerHeight - mh - 8, clientY - mh - 12 < 8 ? clientY + 12 : clientY - mh - 12)
      ) + "px";

    document.getElementById("rm-cancel")?.addEventListener("click", () => {
      if (typeof closeRoomMenu === "function") closeRoomMenu();
    });

    document.getElementById("rm-undug-pocket")?.addEventListener("click", () => {
      if (typeof undugTileAt === "function") undugTileAt(pocket.r, pocket.c);
    });

    const clearBtn = document.getElementById("rm-clear-pocket");
    let armed = false;
    clearBtn?.addEventListener("click", () => {
      if (!armed) {
        armed = true;
        clearBtn.textContent = `⚠️ Tap again to remove (-${foodCost}🌾)`;
        clearBtn.style.borderColor = "#ef4444";
        clearBtn.style.color = "#fecaca";
        return;
      }
      clearPocketFromTile(pocket);
    });
    return true;
  }

  (function installPocketMenuInput() {
    let lpTimer = null;
    const clearLP = () => {
      if (lpTimer) {
        clearTimeout(lpTimer);
        lpTimer = null;
      }
    };
    const isCanvas = (e) => typeof canvas !== "undefined" && e.target === canvas;

    function getClickablePocketAt(clientX, clientY) {
      if (!state || !state.running || state.paused || state.view !== "burrow") return null;
      if (typeof burrowCellAt !== "function") return null;
      const cell = burrowCellAt(clientX, clientY);
      if (!cell) return null;
      if (state.grid?.[cell.row]?.[cell.col] === 1) return null; // dug tiles use 1st=Undug, 2nd=Pocket toggle in simulation.js
      if (typeof isDugTileOccupied === "function" && isDugTileOccupied(cell.row, cell.col)) return null;
      if (typeof prismAtCell === "function" && prismAtCell(cell.row, cell.col)) return null;
      const p = getPocketAt(cell.row, cell.col);
      return p && p.revealed ? p : null;
    }

    window.addEventListener(
      "contextmenu",
      (e) => {
        if (!isCanvas(e)) return;
        const p = getClickablePocketAt(e.clientX, e.clientY);
        if (!p) return;
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        openPocketMenu(e.clientX, e.clientY, p);
      },
      true
    );

    window.addEventListener(
      "pointerdown",
      (e) => {
        clearLP();
        if (!isCanvas(e) || e.pointerType !== "touch" || e.button > 0) return;
        const p = getClickablePocketAt(e.clientX, e.clientY);
        if (!p) return;
        const lx = e.clientX;
        const ly = e.clientY;
        lpTimer = setTimeout(() => {
          lpTimer = null;
          openPocketMenu(lx, ly, p);
        }, 520);
      },
      true
    );

    window.addEventListener("pointermove", clearLP, true);
    window.addEventListener("pointerup", clearLP, true);
    window.addEventListener("pointercancel", clearLP, true);
  })();

  (function installLoamAndRootsDrag() {
    let pending = null;
    const isCanvas = (e) => typeof canvas !== "undefined" && e.target === canvas;

    window.addEventListener("pointerdown", (e) => {
      if (!isCanvas(e) || e.button > 0 || !state || !state.running || state.paused || state.view !== "burrow") return;
      if (state.tool !== "dig" || typeof burrowCellAt !== "function") return;
      const cell = burrowCellAt(e.clientX, e.clientY);
      if (!cell || cell.row < 1 || state.grid?.[cell.row]?.[cell.col] !== 1) return;
      if (typeof isDugTileOccupied === "function" && isDugTileOccupied(cell.row, cell.col)) return;
      const p = getPocketAt(cell.row, cell.col);
      if (!p || !p.revealed || (p.type !== "loam" && p.type !== "roots")) return;
      pending = { pocket: p, sx: e.clientX, sy: e.clientY, id: e.pointerId };
    }, true);

    window.addEventListener("pointermove", (e) => {
      if (!pending || e.pointerId !== pending.id) return;
      const rect = canvas.getBoundingClientRect();
      if (!state.pocketDrag) {
        if (Math.hypot(e.clientX - pending.sx, e.clientY - pending.sy) < 8) return;
        state.pocketDrag = { pocket: pending.pocket, px: 0, py: 0 };
        canvas.style.cursor = "grabbing";
      }
      state.pocketDrag.px = e.clientX - rect.left;
      state.pocketDrag.py = e.clientY - rect.top;
      e.preventDefault();
      e.stopImmediatePropagation();
    }, true);

    window.addEventListener("pointerup", (e) => {
      if (!pending || e.pointerId !== pending.id) return;
      const d = state.pocketDrag;
      const p = pending.pocket;
      pending = null;
      state.pocketDrag = null;
      if (typeof canvas !== "undefined" && canvas) canvas.style.cursor = "";
      if (!d) return;
      e.preventDefault();
      e.stopImmediatePropagation();

      const cell = typeof burrowCellAt === "function" ? burrowCellAt(e.clientX, e.clientY) : null;
      if (cell && cell.row >= 1 && state.grid?.[cell.row]?.[cell.col] === 1 && !getPocketAt(cell.row, cell.col)) {
        p.r = cell.row;
        p.c = cell.col;
        const spec = POCKET_SPECS[p.type];
        const px = layout.gridLeft + (cell.col + 0.5) * layout.tileW;
        const py = layout.gridTop + (cell.row + 0.5) * layout.tileH;
        if (typeof sfx !== "undefined" && sfx.playBuild) sfx.playBuild();
        if (typeof spawnParticles === "function") spawnParticles(px, py, [spec.color, "#fde68a", "#ffffff"], 14, 0.85);
        if (typeof addPopup === "function") addPopup(`${spec.icon} ${spec.label} moved!`, px, py - 12, spec.color);
      } else {
        const rect = canvas.getBoundingClientRect();
        if (typeof addPopup === "function") addPopup("Drop on another dug underground tile", e.clientX - rect.left, e.clientY - rect.top, "#fca5a5");
      }
    }, true);

    window.addEventListener("pointercancel", () => {
      pending = null;
      if (state) state.pocketDrag = null;
      if (typeof canvas !== "undefined" && canvas) canvas.style.cursor = "";
    }, true);
  })();

  window.seedSubterraneanPockets = seedSubterraneanPockets;
  window.ensureSubterraneanPockets = ensureSubterraneanPockets;
  window.getPocketAt = getPocketAt;
  window.isUnrevealedAquifer = isUnrevealedAquifer;
  window.hasAdjacentRichLoam = hasAdjacentRichLoam;
  window.isTileRootStabilized = isTileRootStabilized;
  window.getOpenAquiferCount = getOpenAquiferCount;
  window.getAquiferDrainMult = getAquiferDrainMult;
  window.revealSubterraneanPocketAt = revealSubterraneanPocketAt;
  window.onSubterraneanTileUndug = onSubterraneanTileUndug;
  window.ensureTutorialPocket = ensureTutorialPocket;
  window.clearPocketFromTile = clearPocketFromTile;
  window.openPocketMenu = openPocketMenu;
  window.drawSubterraneanPockets = drawSubterraneanPockets;
})();