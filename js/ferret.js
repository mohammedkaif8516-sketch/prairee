// ============================================================================
// SUBTERRANEAN PREDATOR: BLACK-FOOTED FERRET & THORN-PLUG GATES
// Enters unplugged Lv.0–Lv.1 holes; countered by Thorn-Plug Gates (key N)
// or collapsing an empty dead-end tunnel behind it via Undug.
// ============================================================================
(function installFerretSystem() {
  const MAX_THORN_GATES = 4;
  const THORN_GATE_DURABILITY = 3;
  const THORN_GATE_BASE_COST = { food: 12, dirt: 6 };
  const FERRET_WARN_SEC = 3.5;
  const FERRET_SPEED_TILES = 1.24;     // 8% slower (was 1.35)
  const FERRET_RETREAT_TILES = 1.79;   // 8% slower (was 1.95)
  const FERRET_MAX_KILLS = 2;
  const GATE_CLASH_IMPACT_AT = 0.24;
  const GATE_CLASH_DUR = 0.96;

  // Render-only animation effects (kept out of save data)
  const gateShakes = new Map();
  let gateClashFx = [];

  function getThornGateCost() {
    return {
      food: typeof cc === "function" ? cc(THORN_GATE_BASE_COST.food) : THORN_GATE_BASE_COST.food,
      dirt: typeof cc === "function" ? cc(THORN_GATE_BASE_COST.dirt) : THORN_GATE_BASE_COST.dirt,
    };
  }

  function ensureThornGates() {
    if (!state) return null;
    if (!Array.isArray(state.thornGates) || state.thornGates.length !== ROWS) {
      state.thornGates = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    }
    return state.thornGates;
  }

  function getThornGateCount() {
    const g = ensureThornGates();
    if (!g) return 0;
    let n = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (g[r][c] > 0) n++;
      }
    }
    return n;
  }

  function hasThornGateAt(r, c) {
    const g = ensureThornGates();
    return !!(g && g[r] && g[r][c] > 0);
  }

  function thornGateDropValid(r, c, fromR = -1, fromC = -1) {
    if (!state || r < 1 || r >= ROWS || c < 0 || c >= COLS) return false;
    if (state.grid?.[r]?.[c] !== 1) return false;
    if (state.rooms?.[r]?.[c]) return false;
    if (state.talismans?.[r]?.[c]) return false;
    if (typeof larderAtCell === "function" && larderAtCell(r, c)) return false;
    if (typeof prismAtCell === "function" && prismAtCell(r, c)) return false;
    const av = state.avianSystem;
    if (av && Array.isArray(av.incubators) && av.incubators.some((inc) => inc && inc.r === r && inc.c === c)) {
      return false;
    }
    if (hasThornGateAt(r, c) && !(r === fromR && c === fromC)) return false;
    return true;
  }

  function placeThornGateAt(row, col) {
    if (!state || !state.running || state.paused) return false;
    const g = ensureThornGates();
    const px = layout.gridLeft + (col + 0.5) * layout.tileW;
    const py = layout.gridTop + (row + 0.5) * layout.tileH;

    if (!thornGateDropValid(row, col)) {
      addPopup("Needs an empty dug tunnel (rows 1–7)!", px, py, "#fca5a5");
      return false;
    }
    if (getThornGateCount() >= MAX_THORN_GATES) {
      addPopup(`Max ${MAX_THORN_GATES} Thorn-Plug Gates! Drag or right-click one`, px, py, "#fca5a5");
      return false;
    }
    const cost = getThornGateCost();
    if (state.food < cost.food || state.dirt < cost.dirt) {
      addPopup(`Need ${cost.food}🌾 & ${cost.dirt}🧱!`, px, py, "#fca5a5");
      return false;
    }

    state.food -= cost.food;
    state.dirt -= cost.dirt;
    g[row][col] = (typeof hasDecree === "function" && hasDecree("iron_briars")) ? THORN_GATE_DURABILITY + 2 : THORN_GATE_DURABILITY;
    if (typeof sfx !== "undefined" && (sfx.playThornSnap || sfx.playBuild)) {
      (sfx.playThornSnap || sfx.playBuild)();
    }
    if (typeof spawnParticles === "function") {
      spawnParticles(px, py, ["#84cc16", "#a16207", "#fde68a", "#4d7c0f"], 14, 0.85);
    }
    addPopup("🌵 Thorn-Plug Gate placed!", px, py - 10, "#bef264");

    // If a Ferret is active underground, immediately re-evaluate its route / check if cornered
    if (state.ferret && state.ferret.phase === "underground") {
      reevaluateFerretAfterObstacle(row, col);
    }
    if (typeof updateHUD === "function") updateHUD();
    return true;
  }

  // ---------- Pathfinding helpers (Ferret BFS) ----------
  function isFerretPassable(r, c, ignoreGates = false) {
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return false;
    if (state.grid?.[r]?.[c] !== 1) return false;
    if (typeof isTileFlooded === "function" && isTileFlooded(r, c)) return false;
    if (!ignoreGates && hasThornGateAt(r, c)) return false;
    return true;
  }

  function bfsFerretPath(startR, startC, goalCheck, ignoreGates = false) {
    if (!isFerretPassable(startR, startC, true)) return null;
    const queue = [{ r: startR, c: startC, path: [{ r: startR, c: startC }] }];
    const seen = new Set([`${startR},${startC}`]);
    const dirs = [[1, 0], [0, -1], [0, 1], [-1, 0]];

    while (queue.length > 0) {
      const cur = queue.shift();
      if (goalCheck(cur.r, cur.c)) return cur.path;
      for (const [dr, dc] of dirs) {
        const nr = cur.r + dr;
        const nc = cur.c + dc;
        const k = `${nr},${nc}`;
        if (seen.has(k) || !isFerretPassable(nr, nc, ignoreGates)) continue;
        seen.add(k);
        queue.push({ r: nr, c: nc, path: [...cur.path, { r: nr, c: nc }] });
      }
    }
    return null;
  }

  function findAdjacentGateBlockingPups(startR, startC) {
    // BFS through passable tiles to find the closest Thorn-Plug Gate
    const queue = [{ r: startR, c: startC, path: [{ r: startR, c: startC }] }];
    const seen = new Set([`${startR},${startC}`]);
    const dirs = [[1, 0], [0, -1], [0, 1], [-1, 0]];
    while (queue.length > 0) {
      const cur = queue.shift();
      for (const [dr, dc] of dirs) {
        const nr = cur.r + dr;
        const nc = cur.c + dc;
        if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
        if (hasThornGateAt(nr, nc)) {
          return { gate: { r: nr, c: nc }, approachPath: cur.path };
        }
        const k = `${nr},${nc}`;
        if (seen.has(k) || !isFerretPassable(nr, nc, false)) continue;
        seen.add(k);
        queue.push({ r: nr, c: nc, path: [...cur.path, { r: nr, c: nc }] });
      }
    }
    return null;
  }

  function getUndergroundPups() {
    if (!state || !Array.isArray(state.dogs)) return [];
    return state.dogs.filter((d) => d && d.role !== "sentinel" && d.y > 0.75);
  }

  function findDeepestReachableDeadEnd(startR, startC) {
    const queue = [{ r: startR, c: startC, path: [{ r: startR, c: startC }] }];
    const seen = new Set([`${startR},${startC}`]);
    const dirs = [[1, 0], [0, -1], [0, 1], [-1, 0]];
    let bestDeadEnd = null;
    let bestPath = null;

    while (queue.length > 0) {
      const cur = queue.shift();
      let deg = 0;
      for (const [dr, dc] of dirs) {
        const nr = cur.r + dr;
        const nc = cur.c + dc;
        if (isFerretPassable(nr, nc, false)) {
          deg++;
          const k = `${nr},${nc}`;
          if (!seen.has(k)) {
            seen.add(k);
            queue.push({ r: nr, c: nc, path: [...cur.path, { r: nr, c: nc }] });
          }
        }
      }
      if (cur.r >= 1 && (deg <= 1)) {
        if (!bestDeadEnd || cur.path.length > bestDeadEnd.length || cur.r > bestDeadEnd[bestDeadEnd.length - 1].r) {
          bestDeadEnd = cur.path;
        }
      }
      if (cur.r >= 1 && (!bestPath || cur.path.length > bestPath.length)) {
        bestPath = cur.path;
      }
    }
    return bestDeadEnd || bestPath;
  }

  function getFerretGridCell(f) {
    const r = Math.max(0, Math.min(ROWS - 1, Math.floor((f.y - layout.gridTop) / layout.tileH)));
    const c = Math.max(0, Math.min(COLS - 1, Math.floor((f.x - layout.gridLeft) / layout.tileW)));
    return { r, c };
  }

  function openVulnerableEntrances() {
    if (!state || !Array.isArray(state.entrances)) return [];
    return state.entrances.filter((e) => !e.plugged && e.level <= 1);
  }

  // ---------- Dead-End Collapse & Gate Cornering ----------
  function tryCollapseTrapFerret(row, col) {
    const f = state && state.ferret;
    if (
      !f ||
      (f.phase !== "underground" &&
        f.phase !== "retreating" &&
        f.phase !== "cornered" &&
        f.phase !== "gate_clash")
    ) {
      return false;
    }
    const fc = getFerretGridCell(f);

    // Case A: player undug directly onto the tile the Ferret is in (if not cutting off the main burrow)
    if (fc.r === row && fc.c === col) {
      if (typeof wouldOrphanTunnels === "function" && wouldOrphanTunnels(row, col)) {
        return false;
      }
      state.grid[row][col] = 0;
      if (state.tileLoad?.[row]) state.tileLoad[row][col] = 0;
      rewardTrappedFerret(f, [ { r: row, c: col } ], "deadend");
      return true;
    }

    // Case B: player undugs a choke-point tile behind the Ferret, isolating an empty dead-end pocket
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    const queue = [{ r: fc.r, c: fc.c }];
    const comp = new Set([`${fc.r},${fc.c}`]);
    const compCells = [{ r: fc.r, c: fc.c }];

    while (queue.length > 0) {
      const cur = queue.shift();
      for (const [dr, dc] of dirs) {
        const nr = cur.r + dr;
        const nc = cur.c + dc;
        if (nr === row && nc === col) continue;
        if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
        if (state.grid?.[nr]?.[nc] !== 1) continue;
        const k = `${nr},${nc}`;
        if (!comp.has(k)) {
          comp.add(k);
          compCells.push({ r: nr, c: nc });
          queue.push({ r: nr, c: nc });
        }
      }
    }

    // Must cut the Ferret off from EVERY surface exit (row 0)
    if (compCells.some((cell) => cell.r === 0)) return false;

    // Never collapse tiles that contain rooms, larders, prisms, incubators, talismans, gates, or pups
    for (const cell of compCells) {
      if (typeof isDugTileOccupied === "function" && isDugTileOccupied(cell.r, cell.c)) return false;
    }
    const pups = getUndergroundPups();
    for (const d of pups) {
      const dr = Math.floor(d.y);
      const dc = Math.floor(d.x);
      if (comp.has(`${dr},${dc}`)) return false;
    }

    // Collapse the choke-point + trapped dead-end pocket cleanly so zero orphan tiles remain
    const allCollapse = [{ r: row, c: col }, ...compCells];
    allCollapse.forEach((cell) => {
      state.grid[cell.r][cell.c] = 0;
      if (state.tileLoad?.[cell.r]) state.tileLoad[cell.r][cell.c] = 0;
      if (typeof onSubterraneanTileUndug === "function") onSubterraneanTileUndug(cell.r, cell.c);
    });
    if (typeof recalculateAirflow === "function") recalculateAirflow();

    const extraDirt = compCells.length;
    if (extraDirt > 0) state.dirt = (state.dirt || 0) + extraDirt;

    rewardTrappedFerret(f, allCollapse, "deadend");
    return true;
  }

  function rewardTrappedFerret(f, collapsedCells, mode) {
    const fx = f.x;
    const fy = f.y;
    state.ferret = null;

    const goldBonus = mode === "deadend" ? 8 : 6;
    const xpBonus = mode === "deadend" ? 12 : 10;
    if (typeof gain === "function") gain(xpBonus, goldBonus);
    else state.gold = (state.gold || 0) + goldBonus;

    if (typeof sfx !== "undefined" && (sfx.playMilestone || sfx.playThornSnap)) {
      (sfx.playMilestone || sfx.playThornSnap)();
    }
    if (typeof spawnParticles === "function") {
      (collapsedCells || []).forEach((cell) => {
        const cx = layout.gridLeft + (cell.c + 0.5) * layout.tileW;
        const cy = layout.gridTop + (cell.r + 0.5) * layout.tileH;
        spawnParticles(cx, cy, ["#92400e", "#d97706", "#fde047", "#ffffff"], 10, 0.9);
      });
      spawnParticles(fx, fy, ["#fde047", "#6ee7b7", "#ffffff"], 22, 1.0);
    }
    const msg =
      mode === "deadend"
        ? `🦡 Ferret trapped in collapsed dead-end! (+${goldBonus}🪙)`
        : `🌵 Ferret cornered by Thorn-Plug Gate! (+${goldBonus}🪙)`;
    if (typeof addPopup === "function") addPopup(msg, fx, fy - 14, "#fde047");
    if (typeof toast === "function") toast(msg, 4500);
    if (typeof updateHUD === "function") updateHUD();
  }

  function reevaluateFerretAfterObstacle(gateR, gateC) {
    const f = state && state.ferret;
    if (!f) return;
    const fc = getFerretGridCell(f);

    // Check if the Ferret now has no path to ANY surface exit (row 0) and no path to ANY pup
    const exitPath = bfsFerretPath(fc.r, fc.c, (r) => r === 0, false);
    const pups = getUndergroundPups();
    const pupPath = pups.length
      ? bfsFerretPath(fc.r, fc.c, (r, c) => pups.some((d) => Math.floor(d.y) === r && Math.floor(d.x) === c), false)
      : null;

    if (!exitPath && !pupPath) {
      f.phase = "cornered";
      f.cornerTimer = 1.4;
      f.cornerGate = { r: gateR, c: gateC };
      f.path = [];
      addPopup("🦡 Ferret cornered!", f.x, f.y - 16, "#bef264");
      return;
    }

    // Otherwise recompute its route immediately
    f.path = [];
    f.stepIdx = 0;
  }

  function spawnGateClashFx(ix, iy, broke = false) {
    const count = broke ? 12 : 8;
    const needles = [];
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const spd = (broke ? 48 : 36) + Math.random() * 28;
      needles.push({
        x: ix,
        y: iy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        ang,
        len: 5.5 + Math.random() * 3.5,
        col: i % 3 === 0 ? "#fde047" : i % 2 === 0 ? "#bef264" : "#84cc16",
      });
    }
    gateClashFx.push({
      x: ix,
      y: iy,
      t: 0,
      dur: broke ? 0.85 : 0.65,
      maxR: broke ? 34 : 24,
      broke,
      needles,
    });
  }

  function applyThornGateImpact(gateR, gateC, ferret, ix, iy) {
    const g = ensureThornGates();
    if (!g || g[gateR][gateC] <= 0) {
      ferret.phase = "retreating";
      ferret.gateClash = null;
      return;
    }

    if (!ferret.isPractice) {
      g[gateR][gateC] = Math.max(0, g[gateR][gateC] - 1);
    }
    const broke = g[gateR][gateC] === 0;
    const gx = layout.gridLeft + (gateC + 0.5) * layout.tileW;
    const gy = layout.gridTop + (gateR + 0.5) * layout.tileH;

    gateShakes.set(`${gateR},${gateC}`, { t: 0, dur: 0.55 });
    spawnGateClashFx(ix, iy, broke);

    if (typeof sfx !== "undefined" && (sfx.playThornSnap || sfx.playBuild)) {
      (sfx.playThornSnap || sfx.playBuild)();
    }
    if (typeof spawnParticles === "function") {
      spawnParticles(
        ix,
        iy,
        broke ? ["#bef264", "#fde047", "#a16207", "#ffffff"] : ["#bef264", "#84cc16", "#fde047", "#78350f"],
        broke ? 24 : 16,
        0.95
      );
    }

    if (broke) {
      addPopup("🌵 Thorn-Plug Gate shattered repelling Ferret!", gx, gy - 14, "#fde68a");
    } else {
      addPopup(`🌵 Pricked! Gate (${g[gateR][gateC]}/${THORN_GATE_DURABILITY}) +4🪙`, gx, gy - 14, "#bef264");
    }

    if (typeof gain === "function") gain(6, 4);
    else state.gold = (state.gold || 0) + 4;

    ferret.recoilFlash = 0.75;
    if (typeof updateHUD === "function") updateHUD();
  }

  function hitThornGate(gateR, gateC, ferret) {
    const g = ensureThornGates();
    if (!g || g[gateR][gateC] <= 0) return;
    const gx = layout.gridLeft + (gateC + 0.5) * layout.tileW;
    const gy = layout.gridTop + (gateR + 0.5) * layout.tileH;

    ferret.phase = "gate_clash";
    ferret.path = [];
    ferret.stepIdx = 0;
    ferret.gateClash = {
      gateR,
      gateC,
      startX: ferret.x,
      startY: ferret.y,
      gateX: gx,
      gateY: gy,
      t: 0,
      impacted: false,
    };
  }

  // ---------- Main Simulation Update ----------
  function spawnFerretAtHole(ent) {
    const hx = layout.gridLeft + (ent.col + 0.5) * layout.tileW;
    state.ferret = {
      id: Math.random(),
      entryCol: ent.col,
      phase: "peeking",
      timer: FERRET_WARN_SEC,
      x: hx + (ent.col < COLS / 2 ? -24 : 24),
      y: layout.surfaceHeight - 7,
      dir: ent.col < COLS / 2 ? 1 : -1,
      ang: 0,
      kills: 0,
      prowlTimer: 16,
      path: [],
      stepIdx: 0,
      trail: [],
      recoilFlash: 0,
      blockingGate: null,
    };

    if (typeof sfx !== "undefined" && (sfx.playFerretWarn || sfx.playDanger)) {
      (sfx.playFerretWarn || sfx.playDanger)();
    }
    if (typeof addPopup === "function") {
      addPopup("🦡 FERRET AT HOLE! Pack Lv.2+ or Guard!", hx, layout.surfaceHeight - 36, "#fb923c");
    }
    if (typeof hint === "function") {
      hint(
        "ferret",
        "🦡 A Black-Footed Ferret is slipping into your Lv.0–Lv.1 hole! Block tunnels with 🌵 Thorn-Plug Gates (N) or lure it into a dead-end and right-click → Undug behind it."
      );
    }
  }

  function spawnPracticeFerret() {
    if (!state || !Array.isArray(state.entrances) || state.entrances.length === 0) return null;
    let ent = openVulnerableEntrances()[0];
    if (!ent) {
      ent = [...state.entrances].sort((a, b) => a.level - b.level)[0];
      if (!ent) return null;
      ent.plugged = false;
      ent.level = Math.min(ent.level, 1);
      if (typeof recalculateAirflow === "function") recalculateAirflow();
    }
    spawnFerretAtHole(ent);
    if (state.ferret) {
      state.ferret.isPractice = true;
      state.ferret.timer = FERRET_WARN_SEC;
    }
    return state.ferret;
  }

  function updateFerret(dt) {
    if (!state || !state.running || state.paused) return;
    const inTutorial = !!(state.tutorial && state.tutorial.active);
    if (
      inTutorial &&
      !(state.ferret && state.ferret.isPractice) &&
      gateClashFx.length === 0 &&
      gateShakes.size === 0
    ) {
      return;
    }
    ensureThornGates();

    // 1. Spawn scheduler
    if (typeof state.ferretCooldown !== "number") {
      state.ferretCooldown = 58;
    }

    // Step transient gate shakes and clash needle bursts even after Ferret leaves
    gateShakes.forEach((sh, key) => {
      sh.t += dt;
      if (sh.t >= sh.dur) gateShakes.delete(key);
    });
    gateClashFx = gateClashFx.filter((fx) => {
      fx.t += dt;
      fx.needles.forEach((n) => {
        n.x += n.vx * dt;
        n.y += n.vy * dt;
        n.vx *= Math.max(0, 1 - dt * 3.2);
        n.vy *= Math.max(0, 1 - dt * 3.2);
      });
      return fx.t < fx.dur;
    });

    if (!state.ferret) {
      if (inTutorial) return;
      const blockedBySky =
        state.isStorm ||
        (typeof sanctuaryProtecting === "function" && sanctuaryProtecting()) ||
        (typeof witchEraBusy === "function" && witchEraBusy());

      if (!blockedBySky && (state.time || 0) >= 45) {
        const pace = Math.max(0.45, state.pace || 0.5);
        state.ferretCooldown -= dt * pace;
        if (state.ferretCooldown <= 0) {
          const vuln = openVulnerableEntrances();
          const hasUnderground = state.grid && state.grid.slice(1).some((row) => row.some((v) => v === 1));
          if (vuln.length > 0 && hasUnderground) {
            const pick = vuln[Math.floor(Math.random() * vuln.length)];
            spawnFerretAtHole(pick);
            state.ferretCooldown = 66 + Math.random() * 26;
          } else {
            state.ferretCooldown = 14; // re-check soon if all holes are currently Lv.2+
          }
        }
      }
      return;
    }

    // 2. Active Ferret state machine
    const f = state.ferret;
    f.recoilFlash = Math.max(0, (f.recoilFlash || 0) - dt);

    if (f.phase === "peeking") {
      const ent = (state.entrances || []).find((e) => e.col === f.entryCol);
      const hx = layout.gridLeft + (f.entryCol + 0.5) * layout.tileW;

      // Player sealed or packed the hole to Lv.2+ in time!
      if (!ent || ent.plugged || ent.level >= 2) {
        if (typeof gain === "function") gain(5, 2);
        if (typeof addPopup === "function") {
          addPopup("🛡️ Ferret blocked at entrance! (+2🪙)", hx, layout.surfaceHeight - 30, "#6ee7b7");
        }
        state.ferret = null;
        return;
      }

      f.x += (hx - f.x) * Math.min(1, dt * 2.2);
      f.y = layout.surfaceHeight - 7;
      f.timer -= dt;
      if (f.isPractice) {
        if (getThornGateCount() === 0) {
          f.timer = Math.max(0.6, f.timer); // keep sniffing until player places a gate
        } else {
          f.timer = Math.min(f.timer, 0.25); // dive in promptly once gate is ready
        }
      }
      if (f.timer <= 0) {
        f.phase = "underground";
        f.x = hx;
        f.y = layout.gridTop + 0.5 * layout.tileH;
        f.ang = Math.PI / 2;
        f.trail = [{ x: f.x, y: f.y }];
        f.path = [];
        f.stepIdx = 0;
        if (typeof spawnParticles === "function") {
          spawnParticles(hx, layout.surfaceHeight, ["#92400e", "#d97706", "#f5f5f4"], 10, 0.75);
        }
        if (typeof addPopup === "function") {
          addPopup("🦡 Ferret entered the burrow!", hx, layout.surfaceHeight + 16, "#f87171");
        }
      }
      return;
    }

    if (f.phase === "gate_clash" && f.gateClash) {
      const cl = f.gateClash;
      cl.t += dt;
      const dx = cl.gateX - cl.startX;
      const dy = cl.gateY - cl.startY;
      f.ang = Math.atan2(dy, dx);
      if (Math.abs(dx) > 1) f.dir = dx >= 0 ? 1 : -1;

      if (cl.t < GATE_CLASH_IMPACT_AT) {
        // Lunge into the thorns
        const u = Math.min(1, cl.t / GATE_CLASH_IMPACT_AT);
        const lunge = 0.48 * u * u;
        f.x = cl.startX + dx * lunge;
        f.y = cl.startY + dy * lunge;
      } else {
        if (!cl.impacted) {
          cl.impacted = true;
          const ix = cl.startX + dx * 0.62;
          const iy = cl.startY + dy * 0.62;
          applyThornGateImpact(cl.gateR, cl.gateC, f, ix, iy);
        }
        // Recoil backward with a decaying sting shudder
        const p = Math.min(1, (cl.t - GATE_CLASH_IMPACT_AT) / Math.max(0.01, GATE_CLASH_DUR - GATE_CLASH_IMPACT_AT));
        const recoilFrac = 0.48 * Math.pow(1 - p, 2.6) - 0.24 * Math.sin(p * Math.PI);
        const shakeAmp = (1 - p) * 3.4;
        const shake = Math.sin(cl.t * 58) * shakeAmp;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        f.x = cl.startX + dx * recoilFrac + nx * shake;
        f.y = cl.startY + dy * recoilFrac + ny * shake;
      }

      if (cl.t >= GATE_CLASH_DUR) {
        f.gateClash = null;
        f.phase = "retreating";
        f.path = [];
        f.stepIdx = 0;
        if (f.isPractice && state.tutorial && state.tutorial.active) {
          state.tutorial.ferretRepelled = true;
          if (typeof checkTutorialProgress === "function") checkTutorialProgress();
        }
      }
      return;
    }

    if (f.phase === "cornered") {
      f.cornerTimer -= dt;
      f.ang += dt * 10;
      if (f.cornerTimer <= 0) {
        if (f.cornerGate && hasThornGateAt(f.cornerGate.r, f.cornerGate.c)) {
          state.thornGates[f.cornerGate.r][f.cornerGate.c] = Math.max(
            0,
            state.thornGates[f.cornerGate.r][f.cornerGate.c] - 1
          );
          gateShakes.set(`${f.cornerGate.r},${f.cornerGate.c}`, { t: 0, dur: 0.45 });
        }
        rewardTrappedFerret(f, [], "gate");
      }
      return;
    }

    // Underground hunting or retreating
    const fc = getFerretGridCell(f);

    if (f.phase === "underground") {
      f.prowlTimer -= dt;

      // Check pup capture first (practice Ferret never harms pups)
      const pups = f.isPractice ? [] : getUndergroundPups();
      for (const pup of pups) {
        const px = layout.gridLeft + pup.x * layout.tileW;
        const py = layout.gridTop + pup.y * layout.tileH;
        if (Math.hypot(px - f.x, py - f.y) < layout.tileW * 0.45) {
          state.dogs = state.dogs.filter((d) => d.id !== pup.id);
          if (typeof recordPupDeath === "function") recordPupDeath();
          else if (state.stats) state.stats.deaths = (state.stats.deaths || 0) + 1;
          state.streak = 0;
          f.kills += 1;
          if (typeof sfx !== "undefined" && sfx.playDanger) sfx.playDanger();
          if (typeof spawnParticles === "function") {
            spawnParticles(px, py, ["#ef4444", "#fca5a5", "#ffffff"], 16, 0.85);
          }
          if (typeof addPopup === "function") {
            addPopup("🦡 Ferret caught a pup underground!", px, py - 14, "#f87171");
          }
          f.path = [];
          if (f.kills >= FERRET_MAX_KILLS) {
            f.phase = "retreating";
          }
          break;
        }
      }

      if (f.prowlTimer <= 0) {
        f.phase = "retreating";
        f.path = [];
      }

      // Compute next path if needed
      if (f.phase === "underground" && (!f.path || f.path.length === 0 || f.stepIdx >= f.path.length)) {
        f.blockingGate = null;
        let nextPath = null;

        if (f.isPractice) {
          const gateInfo = findAdjacentGateBlockingPups(fc.r, fc.c);
          if (gateInfo) {
            nextPath = gateInfo.approachPath;
            f.blockingGate = gateInfo.gate;
          }
        } else if (pups.length > 0) {
          nextPath = bfsFerretPath(
            fc.r,
            fc.c,
            (r, c) => pups.some((d) => Math.floor(d.y) === r && Math.floor(d.x) === c),
            false
          );
          // Pups exist underground, but a Thorn-Plug Gate blocks the way -> walk up to gate & get repelled
          if (!nextPath) {
            const gateInfo = findAdjacentGateBlockingPups(fc.r, fc.c);
            if (gateInfo) {
              nextPath = gateInfo.approachPath;
              f.blockingGate = gateInfo.gate;
            }
          }
        }

        if (!nextPath) {
          nextPath = findDeepestReachableDeadEnd(fc.r, fc.c);
        }

        if (nextPath && nextPath.length > 1) {
          f.path = nextPath;
          f.stepIdx = 1;
        } else if (f.blockingGate) {
          hitThornGate(f.blockingGate.r, f.blockingGate.c, f);
          f.blockingGate = null;
          return;
        } else {
          f.phase = "retreating";
          f.path = [];
        }
      }
    }

    if (f.phase === "retreating") {
      if (!f.path || f.path.length === 0 || f.stepIdx >= f.path.length) {
        const exitPath = bfsFerretPath(fc.r, fc.c, (r) => r === 0, false);
        if (exitPath && exitPath.length > 0) {
          f.path = exitPath;
          f.stepIdx = exitPath.length > 1 ? 1 : 0;
        } else {
          // No exit path left (trapped by gates/flood)
          f.phase = "cornered";
          f.cornerTimer = 1.2;
          return;
        }
      }
    }

    // Move along active BFS path
    const node = f.path[f.stepIdx];
    if (!node) return;
    const goalX = layout.gridLeft + (node.c + 0.5) * layout.tileW;
    const goalY = layout.gridTop + (node.r + 0.5) * layout.tileH;
    const dx = goalX - f.x;
    const dy = goalY - f.y;
    const dist = Math.hypot(dx, dy);
    const speedPx = (f.phase === "retreating" ? FERRET_RETREAT_TILES : FERRET_SPEED_TILES) * layout.tileW;
    const step = speedPx * dt;

    if (dist > 1) {
      f.ang = Math.atan2(dy, dx);
      if (Math.abs(dx) > 1.5) f.dir = dx >= 0 ? 1 : -1;
    }

    if (dist <= Math.max(3, step)) {
      f.x = goalX;
      f.y = goalY;
      f.stepIdx += 1;

      if (f.stepIdx >= f.path.length) {
        if (f.phase === "underground" && f.blockingGate) {
          hitThornGate(f.blockingGate.r, f.blockingGate.c, f);
          f.blockingGate = null;
          return;
        }
        if (f.phase === "retreating" && node.r === 0) {
          if (typeof addPopup === "function") {
            addPopup("🦡 Ferret fled the burrow", f.x, layout.surfaceHeight - 16, "#fde68a");
          }
          state.ferret = null;
          return;
        }
        // Reached a dead-end while prowling -> sniff briefly then retreat
        if (f.phase === "underground") {
          f.prowlTimer = Math.min(f.prowlTimer, 2.2);
          f.path = [];
        }
      }
    } else {
      f.x += (dx / dist) * step;
      f.y += (dy / dist) * step;
    }

    const last = f.trail[f.trail.length - 1];
    if (!last || Math.hypot(f.x - last.x, f.y - last.y) > 4.5) {
      f.trail.push({ x: f.x, y: f.y });
      if (f.trail.length > 10) f.trail.shift();
    }
  }

  // ---------- Rendering: Thorn-Plug Gates & Black-Footed Ferret ----------
  function drawThornGates() {
    if (!state || state.view !== "burrow") return;
    const g = ensureThornGates();
    if (!g) return;
    const tw = layout.tileW;
    const th = layout.tileH;
    const t = state.time || 0;

    for (let r = 1; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const hp = g[r][c];
        if (hp <= 0) continue;

        const drag = state.thornGateDrag && state.thornGateDrag.r === r && state.thornGateDrag.c === c;
        const cx = drag ? state.thornGateDrag.px : layout.gridLeft + (c + 0.5) * tw;
        const cy = drag ? state.thornGateDrag.py : layout.gridTop + (r + 0.5) * th;
        const rx = Math.min(tw, th) * 0.42;

        const sh = gateShakes.get(`${r},${c}`);
        const shDecay = sh ? Math.max(0, 1 - sh.t / sh.dur) : 0;
        const shOffX = sh ? Math.sin(sh.t * 52) * 3.6 * shDecay : 0;
        const shOffY = sh ? Math.cos(sh.t * 44) * 2.2 * shDecay : 0;
        const shRot = sh ? Math.sin(sh.t * 48) * 0.16 * shDecay : 0;
        const shScale = 1 + 0.14 * Math.sin(shDecay * Math.PI);

        ctx.save();
        if (drag) ctx.globalAlpha = 0.82;
        ctx.translate(cx + shOffX, cy + shOffY);
        if (sh) {
          ctx.rotate(shRot);
          ctx.scale(shScale, shScale);
        }

        // Soft thorny timber backdrop (flares lime-gold on impact)
        const bg = ctx.createRadialGradient(0, 0, 2, 0, 0, rx * (1.15 + shDecay * 0.45));
        bg.addColorStop(0, sh ? `rgba(190, 242, 100, ${0.24 + shDecay * 0.55})` : "rgba(132, 204, 22, 0.2)");
        bg.addColorStop(1, "rgba(63, 98, 18, 0)");
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(0, 0, rx * (1.15 + shDecay * 0.45), 0, Math.PI * 2);
        ctx.fill();

        // Crossed briar beams
        ctx.strokeStyle = "#78350f";
        ctx.lineWidth = 3.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-rx * 0.85, -rx * 0.68);
        ctx.lineTo(rx * 0.85, rx * 0.68);
        ctx.moveTo(rx * 0.85, -rx * 0.68);
        ctx.lineTo(-rx * 0.85, rx * 0.68);
        ctx.stroke();

        // Woven green thorn wreath
        ctx.strokeStyle = "#65a30d";
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx * 0.78, rx * 0.58, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Sharp thorns pointing outward
        ctx.fillStyle = "#bef264";
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4 + Math.sin(t * 1.5 + r + c) * 0.04;
          const bx = Math.cos(a) * rx * 0.72;
          const by = Math.sin(a) * rx * 0.54;
          const tx = Math.cos(a) * (rx * 1.05);
          const ty = Math.sin(a) * (rx * 0.86);
          ctx.beginPath();
          ctx.moveTo(bx - Math.sin(a) * 1.8, by + Math.cos(a) * 1.8);
          ctx.lineTo(tx, ty);
          ctx.lineTo(bx + Math.sin(a) * 1.8, by - Math.cos(a) * 1.8);
          ctx.closePath();
          ctx.fill();
        }

        // Durability pips at bottom of tile
        for (let i = 0; i < THORN_GATE_DURABILITY; i++) {
          ctx.fillStyle = i < hp ? "#a3e635" : "rgba(15, 23, 42, 0.65)";
          ctx.beginPath();
          ctx.arc((i - 1) * 5.2, rx * 0.84, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }
    }

    // Draw Thorn-Plug Gate clash starbursts, shockwave rings & flying thorn needles
    gateClashFx.forEach((fx) => {
      const p = Math.min(1, fx.t / fx.dur);
      const fade = 1 - p;
      ctx.save();

      // Expanding prick shockwave ring
      ctx.globalAlpha = fade * 0.9;
      ctx.strokeStyle = fx.broke ? "#fde047" : "#bef264";
      ctx.lineWidth = (fx.broke ? 3.0 : 2.2) * fade + 0.5;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, 4 + fx.maxR * (1 - Math.pow(1 - p, 3)), 0, Math.PI * 2);
      ctx.stroke();

      // Sharp starburst spikes on initial hit
      if (p < 0.45) {
        const spFade = 1 - p / 0.45;
        ctx.globalAlpha = spFade;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.6 * spFade;
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 + p * 1.4;
          const r0 = 3;
          const r1 = 10 + (1 - spFade) * 10;
          ctx.beginPath();
          ctx.moveTo(fx.x + Math.cos(a) * r0, fx.y + Math.sin(a) * r0);
          ctx.lineTo(fx.x + Math.cos(a) * r1, fx.y + Math.sin(a) * r1);
          ctx.stroke();
        }
      }

      // Flying sharp thorn needles
      ctx.lineCap = "round";
      fx.needles.forEach((n) => {
        ctx.globalAlpha = fade * 0.95;
        ctx.strokeStyle = n.col;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(n.x - Math.cos(n.ang) * n.len * 0.5, n.y - Math.sin(n.ang) * n.len * 0.5);
        ctx.lineTo(n.x + Math.cos(n.ang) * n.len * 0.5, n.y + Math.sin(n.ang) * n.len * 0.5);
        ctx.stroke();
      });

      ctx.restore();
    });
  }

  function drawFerret() {
    if (!state || state.view !== "burrow" || !state.ferret) return;
    const f = state.ferret;
    const t = state.time || 0;

    ctx.save();

    if (f.phase === "peeking") {
      // Danger marker over target hole
      const hx = layout.gridLeft + (f.entryCol + 0.5) * layout.tileW;
      const bob = Math.sin(t * 11) * 3;
      ctx.font = "900 9.5px Nunito, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fb923c";
      ctx.fillText(`🦡 FERRET IN ${Math.ceil(f.timer)}s!`, hx, layout.surfaceHeight - 30 + bob);
    }

    // Sinuous body segments following recent trail
    const pts = (f.trail && f.trail.length > 1) ? f.trail.concat([{ x: f.x, y: f.y }]) : [{ x: f.x - f.dir * 12, y: f.y }, { x: f.x, y: f.y }];
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Dark-tipped tail
    if (pts.length >= 2) {
      ctx.strokeStyle = "#1c1917";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[1].x, pts[1].y);
      ctx.stroke();
    }

    // Elongated buff-cream body
    ctx.strokeStyle = f.recoilFlash > 0 ? "#fca5a5" : "#e7d3b0";
    ctx.lineWidth = 6.6;
    ctx.beginPath();
    pts.forEach((pt, idx) => {
      const wob = Math.sin(t * 14 - idx * 0.9) * 1.4;
      if (idx === 0) ctx.moveTo(pt.x, pt.y + wob);
      else ctx.lineTo(pt.x, pt.y + wob);
    });
    ctx.stroke();

    // Subtle tan dorsal stripe
    ctx.strokeStyle = "#a16207";
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    pts.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();

    // Head with iconic Black-Footed Ferret bandit mask
    ctx.translate(f.x, f.y);
    ctx.rotate(f.phase === "peeking" ? 0 : f.ang);
    if (f.phase === "peeking") ctx.scale(f.dir, 1);

    // Black paws tucked by neck
    ctx.fillStyle = "#1c1917";
    ctx.beginPath();
    ctx.ellipse(-3, 4.2, 2.6, 1.5, 0.2, 0, Math.PI * 2);
    ctx.ellipse(-3, -4.2, 2.6, 1.5, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Rounded ears
    ctx.fillStyle = "#d6bc92";
    ctx.beginPath();
    ctx.arc(-1.8, -4.2, 2.1, 0, Math.PI * 2);
    ctx.arc(-1.8, 4.2, 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Head oval
    ctx.fillStyle = "#f5e6cc";
    ctx.beginPath();
    ctx.ellipse(2, 0, 5.6, 4.3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dark bandit eye mask
    ctx.fillStyle = "#1c1917";
    ctx.beginPath();
    ctx.roundRect(1.2, -3.7, 3.0, 7.4, 1.5);
    ctx.fill();

    // Glowing amber-red eyes
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(2.8, -1.9, 1.0, 0, Math.PI * 2);
    ctx.arc(2.8, 1.9, 1.0, 0, Math.PI * 2);
    ctx.fill();

    // Black nose tip
    ctx.fillStyle = "#09090b";
    ctx.beginPath();
    ctx.arc(7.3, 0, 1.25, 0, Math.PI * 2);
    ctx.fill();

    // Sting / dizzy sparks orbiting the snout right after getting pricked
    if (f.phase === "gate_clash" && f.gateClash && f.gateClash.impacted) {
      const sp = (f.gateClash.t - GATE_CLASH_IMPACT_AT) / Math.max(0.01, GATE_CLASH_DUR - GATE_CLASH_IMPACT_AT);
      const a = Math.max(0, 1 - sp);
      ctx.globalAlpha = a;
      for (let i = 0; i < 3; i++) {
        const ang = t * 14 + (i * Math.PI * 2) / 3;
        const sx = 6 + Math.cos(ang) * 7.5;
        const sy = Math.sin(ang) * 5.2;
        ctx.fillStyle = i % 2 === 0 ? "#fde047" : "#bef264";
        ctx.beginPath();
        ctx.arc(sx, sy, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  // ---------- Drag, Right-Click & Long-Press for Thorn-Plug Gates ----------
  function openThornGateMenu(clientX, clientY, cell) {
    if (!state || !state.running || state.paused || !cell) return false;
    const g = ensureThornGates();
    if (!g || g[cell.row][cell.col] <= 0) return false;
    const menu = document.getElementById("room-menu");
    if (!menu) return false;
    menuCtx = null;

    const cost = getThornGateCost();
    const fullRef = typeof hasDecree === "function" && hasDecree("iron_briars");
    const rf = fullRef ? cost.food : Math.floor(cost.food / 2);
    const rd = fullRef ? cost.dirt : Math.floor(cost.dirt / 2);
    const hp = g[cell.row][cell.col];

    menu.innerHTML = `<div class="rm-title">🌵 Thorn-Plug Gate (${hp}/${THORN_GATE_DURABILITY})</div>
      <div class="rm-sub">Blocks Black-Footed Ferrets while letting pups &amp; Bernoulli airflow pass freely. Drag to another empty tunnel tile to move.</div>
      <button type="button" class="rm-cancel" id="rm-remove">🗑️ Remove gate (+${rf}🌾 +${rd}🧱)</button>
      <button type="button" class="rm-cancel" id="rm-cancel">Close</button>`;
    menu.classList.add("show");
    const mw = menu.offsetWidth || 195;
    const mh = menu.offsetHeight || 120;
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
      closeRoomMenu();
      if (!hasThornGateAt(cell.row, cell.col)) return;
      g[cell.row][cell.col] = 0;
      state.food += rf;
      state.dirt += rd;
      if (typeof sfx !== "undefined" && sfx.playBuild) sfx.playBuild();
      addPopup(
        `Removed 🌵 (+${rf}🌾 +${rd}🧱)`,
        layout.gridLeft + (cell.col + 0.5) * layout.tileW,
        layout.gridTop + (cell.row + 0.5) * layout.tileH,
        "#fde68a"
      );
      if (typeof updateHUD === "function") updateHUD();
    });
    return true;
  }

  (function installThornGateInput() {
    let pending = null;
    const isCanvas = (e) => typeof canvas !== "undefined" && e.target === canvas;
    const clearPending = () => {
      if (pending && pending.timer) clearTimeout(pending.timer);
      pending = null;
    };

    window.addEventListener("pointerdown", (e) => {
      if (!isCanvas(e) || e.button > 0 || !state || !state.running || state.paused || state.view !== "burrow") return;
      if (typeof burrowCellAt !== "function") return;
      const cell = burrowCellAt(e.clientX, e.clientY);
      if (!cell || !hasThornGateAt(cell.row, cell.col)) return;

      e.preventDefault();
      e.stopImmediatePropagation();
      if (typeof closeRoomMenu === "function") closeRoomMenu();
      pending = { r: cell.row, c: cell.col, sx: e.clientX, sy: e.clientY, id: e.pointerId };
      if (e.pointerType === "touch") {
        pending.timer = setTimeout(() => {
          if (pending && !state.thornGateDrag) {
            const p = pending;
            pending = null;
            openThornGateMenu(p.sx, p.sy, { row: p.r, col: p.c });
          }
        }, 500);
      }
    }, true);

    window.addEventListener("pointermove", (e) => {
      if (!pending || e.pointerId !== pending.id) return;
      const rect = canvas.getBoundingClientRect();
      if (!state.thornGateDrag) {
        if (Math.hypot(e.clientX - pending.sx, e.clientY - pending.sy) < 6) return;
        clearTimeout(pending.timer);
        state.thornGateDrag = { r: pending.r, c: pending.c, px: 0, py: 0 };
        canvas.style.cursor = "grabbing";
      }
      state.thornGateDrag.px = e.clientX - rect.left;
      state.thornGateDrag.py = e.clientY - rect.top;
      e.preventDefault();
      e.stopImmediatePropagation();
    }, true);

    window.addEventListener("pointerup", (e) => {
      if (!pending || e.pointerId !== pending.id) return;
      const d = state.thornGateDrag;
      const p = pending;
      clearPending();
      canvas.style.cursor = "";
      if (!d) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      state.thornGateDrag = null;

      const cell = typeof burrowCellAt === "function" ? burrowCellAt(e.clientX, e.clientY) : null;
      if (cell && thornGateDropValid(cell.row, cell.col, p.r, p.c)) {
        if (cell.row !== p.r || cell.col !== p.c) {
          const g = ensureThornGates();
          g[cell.row][cell.col] = g[p.r][p.c];
          g[p.r][p.c] = 0;
          if (typeof sfx !== "undefined" && sfx.playBuild) sfx.playBuild();
          addPopup(
            "🌵 Thorn-Plug Gate moved",
            layout.gridLeft + (cell.col + 0.5) * layout.tileW,
            layout.gridTop + (cell.row + 0.5) * layout.tileH - 14,
            "#bef264"
          );
          if (state.ferret && state.ferret.phase === "underground") {
            reevaluateFerretAfterObstacle(cell.row, cell.col);
          }
        }
      } else {
        const rect = canvas.getBoundingClientRect();
        addPopup("Needs an empty dug tunnel tile", e.clientX - rect.left, e.clientY - rect.top, "#fca5a5");
      }
    }, true);

    window.addEventListener("pointercancel", () => {
      clearPending();
      if (state) state.thornGateDrag = null;
      if (typeof canvas !== "undefined" && canvas) canvas.style.cursor = "";
    }, true);

    window.addEventListener("contextmenu", (e) => {
      if (!isCanvas(e) || typeof burrowCellAt !== "function") return;
      const cell = burrowCellAt(e.clientX, e.clientY);
      if (!cell || !hasThornGateAt(cell.row, cell.col)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      openThornGateMenu(e.clientX, e.clientY, cell);
    }, true);
  })();

  window.MAX_THORN_GATES = MAX_THORN_GATES;
  window.getThornGateCost = getThornGateCost;
  window.getThornGateCount = getThornGateCount;
  window.hasThornGateAt = hasThornGateAt;
  window.thornGateDropValid = thornGateDropValid;
  window.placeThornGateAt = placeThornGateAt;
  window.tryCollapseTrapFerret = tryCollapseTrapFerret;
  window.spawnPracticeFerret = spawnPracticeFerret;
  window.updateFerret = updateFerret;
  window.drawThornGates = drawThornGates;
  window.drawFerret = drawFerret;
})();