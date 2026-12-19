// ============================================================================
// LATE-GAME ACTIVE RESOURCE SINKS: GRAND COLONY FEAST & NECTAR OVERCHARGE
// ============================================================================
(function initActiveFoodSinks() {
  const FEAST_COST = { food: 1500, dirt: 40, gold: 60, diamonds: 2 };
  const FEAST_DURATION = 45; // seconds
  const FEAST_COOLDOWN = 90; // seconds

  const OVERCHARGE_COST = { food: 1000, dirt: 25, gold: 45, diamonds: 1 };
  const OVERCHARGE_AMOUNT = 35; // +35% power / energy

  let lastClickCanvasX = null;
  let lastXp = null;
  let lastFrameMs = performance.now();
  const nectarFx = []; // { x, y, t, dur, isSpire }
  const feastMotes = []; // ambient rising golden motes during feast

  // Track last canvas click/right-click X so we know which Magical Tree was clicked
  function recordCanvasX(e) {
    const cvs = document.querySelector("canvas");
    if (!cvs) return;
    const r = cvs.getBoundingClientRect();
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
      lastClickCanvasX = ((e.clientX - r.left) / r.width) * cvs.width;
    }
  }
  window.addEventListener("contextmenu", recordCanvasX, true);
  window.addEventListener("pointerdown", recordCanvasX, true);

  function ensureSinkState() {
    if (typeof state === "undefined" || !state) return false;
    if (!state.foodSinks) {
      state.foodSinks = { feastTimer: 0, feastCd: 0 };
    }
    return true;
  }

  function hasResources(cost) {
    return (
      (state.food || 0) >= cost.food &&
      (state.dirt || 0) >= cost.dirt &&
      (state.gold || 0) >= cost.gold &&
      (state.diamonds || 0) >= cost.diamonds
    );
  }

  function spendResources(cost) {
    state.food -= cost.food;
    state.dirt -= cost.dirt;
    state.gold -= cost.gold;
    state.diamonds -= cost.diamonds;
  }

  function fmtCost(c) {
    return `${c.food.toLocaleString()}🌾 · ${c.dirt}🧱 · ${c.gold}🪙 · ${c.diamonds}💎`;
  }

  // --------------------------------------------------------------------------
  // 1. GRAND COLONY FEAST ACTION
  // --------------------------------------------------------------------------
  function triggerGrandFeast(menuEl) {
    if (!ensureSinkState()) return;
    const fs = state.foodSinks;
    if (fs.feastTimer > 0) {
      if (typeof toast === "function") toast(`🍯 Grand Colony Feast already active (${Math.ceil(fs.feastTimer)}s left)!`, 2200);
      return;
    }
    if (fs.feastCd > 0) {
      if (typeof toast === "function") toast(`🍯 Feast cooling down (${Math.ceil(fs.feastCd)}s left).`, 2200);
      return;
    }
    if (!hasResources(FEAST_COST)) {
      if (typeof toast === "function") toast(`Need ${fmtCost(FEAST_COST)} for Grand Colony Feast.`, 3000);
      return;
    }

    spendResources(FEAST_COST);
    fs.feastTimer = FEAST_DURATION;
    fs.feastCd = FEAST_DURATION + FEAST_COOLDOWN;

    // Immediately clear existing rain sickness / chill on all pups
    (state.pups || []).forEach((p) => {
      if (!p) return;
      p.sick = false;
      if ("wetTimer" in p) p.wetTimer = 0;
      if ("rainTimer" in p) p.rainTimer = 0;
      if ("chillTimer" in p) p.chillTimer = 0;
      if ("frostTimer" in p) p.frostTimer = 0;
      if ("sickTimer" in p) p.sickTimer = 0;
    });

    if (typeof closeRoomMenu === "function") closeRoomMenu();
    else if (menuEl) menuEl.style.display = "none";

    if (typeof sfx !== "undefined" && typeof sfx.playMilestone === "function") sfx.playMilestone();

    const cx = layout ? layout.width * 0.5 : 400;
    const cy = layout ? layout.surfaceHeight - 36 : 180;
    if (typeof spawnParticles === "function") {
      spawnParticles(cx, cy, ["#fde047", "#f59e0b", "#fef3c7", "#fbbf24"], 28, 1.2);
    }
    if (typeof addPopup === "function") {
      addPopup("🍯 GRAND COLONY FEAST! +10% Spd · Immune · +25% XP", cx, cy - 12, "#fde047");
    }
    if (typeof updateHUD === "function") updateHUD();
  }

  // --------------------------------------------------------------------------
  // 2. NECTAR OVERCHARGE ACTION (TREE / SPIRE)
  // --------------------------------------------------------------------------
  function pickTargetTree() {
    const trees = (state && state.trees) || [];
    if (!trees.length) return null;
    if (trees.length === 1 || lastClickCanvasX === null || typeof layout === "undefined") return trees[0];
    let best = trees[0];
    let bestDist = Infinity;
    for (const t of trees) {
      const tx = layout.gridLeft + t.x * layout.tileW;
      const d = Math.abs(tx - lastClickCanvasX);
      if (d < bestDist) {
        bestDist = d;
        best = t;
      }
    }
    return best;
  }

  function triggerNectarOvercharge(isSpire, menuEl) {
    if (!ensureSinkState()) return;
    const target = isSpire
      ? (state.spires && state.spires[0]) || null
      : pickTargetTree();

    if (!target) return;
    if (target.witchLocked || target.owlLocked) {
      if (typeof toast === "function") toast("Unlock this structure before Nectar Overcharging it.", 2400);
      return;
    }

    const powerKey = isSpire ? "energy" : "magicPower";
    const cur = target[powerKey] ?? 100;
    if (cur >= 99.5) {
      if (typeof toast === "function") toast(`Already at 100% ${isSpire ? "energy" : "magic power"}!`, 2000);
      return;
    }
    if (!hasResources(OVERCHARGE_COST)) {
      if (typeof toast === "function") toast(`Need ${fmtCost(OVERCHARGE_COST)} for Nectar Overcharge.`, 3000);
      return;
    }

    spendResources(OVERCHARGE_COST);
    target[powerKey] = Math.min(100, cur + OVERCHARGE_AMOUNT);

    const sx = layout ? layout.gridLeft + target.x * layout.tileW : 400;
    const sy = layout ? layout.surfaceHeight - (isSpire ? 44 : 38) : 180;
    nectarFx.push({ x: sx, y: sy, t: 0, dur: 1.35, isSpire });

    if (typeof closeRoomMenu === "function") closeRoomMenu();
    else if (menuEl) menuEl.style.display = "none";

    if (typeof sfx !== "undefined" && typeof sfx.playMilestone === "function") sfx.playMilestone();
    if (typeof spawnParticles === "function") {
      spawnParticles(sx, sy, ["#34d399", "#fde047", "#67e8f9", "#ffffff"], 22, 1.1);
    }
    if (typeof addPopup === "function") {
      addPopup(`🌿 +${OVERCHARGE_AMOUNT}% Nectar Overcharge!`, sx, sy - 24, "#6ee7b7");
    }
    if (typeof updateHUD === "function") updateHUD();
  }

  // --------------------------------------------------------------------------
  // 3. LIVE FEAST EFFECTS (SPEED +10%, IMMUNITY, XP +25%) & HUD PILL
  // --------------------------------------------------------------------------
  function ensureFeastHudPill() {
    let pill = document.getElementById("feast-active-pill");
    if (!pill) {
      pill = document.createElement("div");
      pill.id = "feast-active-pill";
      pill.style.cssText =
        "position:fixed;top:52px;left:50%;transform:translateX(-50%);z-index:1200;pointer-events:none;" +
        "display:none;align-items:center;gap:8px;padding:5px 12px;border-radius:999px;" +
        "background:linear-gradient(135deg,rgba(120,53,15,0.92),rgba(180,83,9,0.88));" +
        "border:1px solid rgba(253,224,71,0.75);box-shadow:0 0 18px rgba(245,158,11,0.45);" +
        "color:#fef3c7;font:800 11.5px Nunito,system-ui,sans-serif;letter-spacing:0.2px;";
      document.body.appendChild(pill);
    }
    return pill;
  }

  function stepFoodSinks(dt) {
    if (!ensureSinkState()) return;
    const fs = state.foodSinks;
    const paused = !!(state.paused || state.view !== "burrow");

    if (!paused) {
      if (fs.feastTimer > 0) fs.feastTimer = Math.max(0, fs.feastTimer - dt);
      if (fs.feastCd > 0) fs.feastCd = Math.max(0, fs.feastCd - dt);

      // Update Nectar Overcharge animations
      for (let i = nectarFx.length - 1; i >= 0; i--) {
        nectarFx[i].t += dt;
        if (nectarFx[i].t >= nectarFx[i].dur) nectarFx.splice(i, 1);
      }

      // Active Feast effects
      if (fs.feastTimer > 0) {
        // +25% XP bonus on any XP gained
        if (typeof state.xp === "number") {
          if (lastXp !== null && state.xp > lastXp) {
            const gain = state.xp - lastXp;
            const bonus = Math.max(1, Math.round(gain * 0.25));
            state.xp += bonus;
          }
          lastXp = state.xp;
        }

        // +10% movement speed & Rain/Frostbite immunity on all pups
        const maxCol = typeof COLS !== "undefined" ? COLS - 0.5 : 23.5;
        (state.pups || []).forEach((p) => {
          if (!p) return;
          // Immunity to Rain Sickness & Wintertide Frostbite
          if (p.sick) p.sick = false;
          if ("wetTimer" in p) p.wetTimer = 0;
          if ("rainTimer" in p) p.rainTimer = 0;
          if ("chillTimer" in p) p.chillTimer = 0;
          if ("frostTimer" in p) p.frostTimer = 0;
          if ("sickTimer" in p) p.sickTimer = 0;

          // +10% movement speed nudge along live velocity
          if (typeof p.x === "number") {
            if (typeof p._feastPrevX === "number") {
              const dx = p.x - p._feastPrevX;
              if (Math.abs(dx) > 0.0002 && Math.abs(dx) < 0.45) {
                p.x = Math.max(0.5, Math.min(maxCol, p.x + dx * 0.1));
              }
            }
            p._feastPrevX = p.x;
          }
        });
      } else {
        lastXp = typeof state.xp === "number" ? state.xp : null;
      }
    }

    // Update top floating Feast badge
    const pill = ensureFeastHudPill();
    if (fs.feastTimer > 0 && state.view === "burrow") {
      pill.style.display = "flex";
      pill.innerHTML = `<span>🍯</span><span>GRAND FEAST · ${Math.ceil(fs.feastTimer)}s</span><span style="color:#fde047;font-weight:700;">+10% Spd · Immune · +25% XP</span>`;
    } else {
      pill.style.display = "none";
    }
  }

  // --------------------------------------------------------------------------
  // 4. CANVAS VISUALS (FEAST AURA + NECTAR OVERCHARGE SPIRAL)
  // --------------------------------------------------------------------------
  function drawFoodSinkVisuals() {
    if (!ensureSinkState() || state.view !== "burrow" || typeof ctx === "undefined" || typeof layout === "undefined") return;
    const now = performance.now() / 1000;
    const fs = state.foodSinks;

    // A. Grand Colony Feast aesthetics
    if (fs.feastTimer > 0) {
      const pulse = 0.82 + 0.18 * Math.sin(now * 3.4);

      // Warm golden banquet aura on the Gilded Larder tile
      const larder = state.larder || (Array.isArray(state.larders) && state.larders[0]);
      if (larder && typeof larder.c === "number" && typeof larder.r === "number") {
        const lx = layout.gridLeft + (larder.c + 0.5) * layout.tileW;
        const ly = layout.gridTop + (larder.r + 0.5) * layout.tileH;

        ctx.save();
        const g = ctx.createRadialGradient(lx, ly, 4, lx, ly, layout.tileW * 0.95);
        g.addColorStop(0, `rgba(253, 224, 71, ${0.36 * pulse})`);
        g.addColorStop(0.55, `rgba(245, 158, 11, ${0.18 * pulse})`);
        g.addColorStop(1, "rgba(245, 158, 11, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(lx, ly, layout.tileW * 0.95, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Spawn ambient rising honey-gold motes from the Larder
        if (Math.random() < 0.28 && feastMotes.length < 28) {
          feastMotes.push({
            x: lx + (Math.random() - 0.5) * layout.tileW * 0.8,
            y: ly + (Math.random() - 0.5) * layout.tileH * 0.5,
            vy: 14 + Math.random() * 14,
            vx: (Math.random() - 0.5) * 8,
            r: 1.5 + Math.random() * 2,
            life: 1.0,
          });
        }
      }

      // Update & draw rising honey-gold motes
      ctx.save();
      for (let i = feastMotes.length - 1; i >= 0; i--) {
        const m = feastMotes[i];
        m.y -= m.vy * 0.016;
        m.x += Math.sin(now * 4 + i) * 0.25 + m.vx * 0.016;
        m.life -= 0.012;
        if (m.life <= 0) {
          feastMotes.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.min(1, m.life) * 0.85;
        ctx.fillStyle = i % 2 === 0 ? "#fde047" : "#fef3c7";
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Subtle warm golden shimmer beneath surface pups during Feast
      ctx.save();
      (state.pups || []).forEach((p, idx) => {
        if (!p || p.sheltered || p.underground || typeof p.x !== "number") return;
        const px = layout.gridLeft + p.x * layout.tileW;
        const py = layout.surfaceHeight - 6;
        ctx.globalAlpha = 0.26 + 0.1 * Math.sin(now * 5 + idx);
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.ellipse(px, py, 9, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    // B. Nectar Overcharge spiral surge FX
    for (const fx of nectarFx) {
      const p = Math.min(1, fx.t / fx.dur);
      const fade = Math.sin(p * Math.PI);
      const ease = 1 - Math.pow(1 - p, 3);

      ctx.save();
      // Luminous emerald-gold bloom ring
      ctx.globalAlpha = (1 - p) * 0.9;
      ctx.strokeStyle = fx.isSpire ? "#67e8f9" : "#34d399";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, 10 + ease * 42, 0, Math.PI * 2);
      ctx.stroke();

      // Inner golden core ring
      ctx.globalAlpha = (1 - p) * 0.75;
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, 6 + ease * 28, 0, Math.PI * 2);
      ctx.stroke();

      // Twin rising spiral nectar orbs from ground into canopy/lantern
      for (let k = 0; k < 2; k++) {
        const ang = p * Math.PI * 5 + k * Math.PI;
        const radius = (1 - p) * 20 + 4;
        const ox = fx.x + Math.cos(ang) * radius;
        const oy = layout.surfaceHeight - p * (fx.isSpire ? 64 : 56);

        const orbG = ctx.createRadialGradient(ox, oy, 1, ox, oy, 9);
        orbG.addColorStop(0, "#ffffff");
        orbG.addColorStop(0.45, k === 0 ? "#34d399" : "#fde047");
        orbG.addColorStop(1, "rgba(52,211,153,0)");

        ctx.globalAlpha = fade;
        ctx.fillStyle = orbG;
        ctx.beginPath();
        ctx.arc(ox, oy, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // --------------------------------------------------------------------------
  // 5. RIGHT-CLICK MENU INJECTION (LARDER + MAGICAL TREE + LOOKOUT SPIRE)
  // --------------------------------------------------------------------------
  function getMenuTitle(el) {
    const tEl =
      el.querySelector(".rm-title") ||
      el.querySelector("h3, h4, strong") ||
      el.firstElementChild;
    return ((tEl ? tEl.textContent : "") || "").trim().slice(0, 80);
  }

  function isExcludedMenu(head, fullTxt) {
    return (
      /Roost|Condenser|Sun-?Dial|Incubator|Hearth|Hospital|Nursery|Toilet|Moss|Prism|Talisman|Gate/i.test(head) ||
      /Remove Roost|Remove.*Condenser|Dismantle.*Condenser|Remove.*Sun-?Dial/i.test(fullTxt)
    );
  }

  function findVisibleRoomMenu() {
    const all = document.querySelectorAll("div, section, aside");
    let best = null;
    for (const el of all) {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || cs.opacity === "0") continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 140 || rect.height < 60) continue;
      const t = el.textContent || "";
      if (t.length > 1600) continue;
      const head = getMenuTitle(el);
      if (isExcludedMenu(head, t)) continue;
      if (!/Gilded Larder|Magical Tree|Lookout Spire|Stone Spire/i.test(head)) continue;
      if (!el.querySelector("button")) continue;
      if (!best || t.length < best.textContent.length) best = el;
    }
    return best;
  }

  function injectSinkButtons() {
    if (!ensureSinkState()) return;
    const menu = findVisibleRoomMenu();
    if (!menu) return;
    if (menu.querySelector("#rm-grand-feast, #rm-nectar-overcharge")) return;

    const fullTxt = menu.textContent || "";
    const txt = getMenuTitle(menu);
    if (isExcludedMenu(txt, fullTxt)) return;
    const firstBtn = menu.querySelector("button");

    // 1) Gilded Larder -> Grand Colony Feast button
    if (/Gilded Larder/i.test(txt)) {
      const fs = state.foodSinks;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.id = "rm-grand-feast";
      btn.style.cssText =
        "width:100%;margin:4px 0 6px;padding:8px 10px;border-radius:8px;text-align:left;cursor:pointer;" +
        "border:1px solid rgba(253,224,71,0.65);" +
        "background:linear-gradient(135deg,rgba(180,83,9,0.45),rgba(245,158,11,0.28));" +
        "color:#fef3c7;font-weight:800;font-size:12px;box-shadow:0 0 12px rgba(245,158,11,0.22);";

      if (fs.feastTimer > 0) {
        btn.innerHTML = `🍯 Grand Colony Feast ACTIVE (${Math.ceil(fs.feastTimer)}s)<span style="pointer-events:none;display:block;font-size:10.5px;font-weight:700;color:#fde68a;margin-top:2px;">✨ +10% Pup Speed · Rain/Frost Immune · +25% XP</span>`;
        btn.style.opacity = "0.85";
      } else if (fs.feastCd > 0) {
        btn.innerHTML = `🍯 Grand Colony Feast (Cooldown: ${Math.ceil(fs.feastCd)}s)<span style="pointer-events:none;display:block;font-size:10.5px;font-weight:700;color:#fcd34d;margin-top:2px;">45s buff · ${fmtCost(FEAST_COST)}</span>`;
        btn.style.opacity = "0.65";
      } else {
        btn.innerHTML = `🍯 Grand Colony Feast (${fmtCost(FEAST_COST)})<span style="pointer-events:none;display:block;font-size:10.5px;font-weight:700;color:#fde68a;margin-top:2px;">✨ 45s: +10% Pup Speed · Rain/Frost Immune · +25% XP (90s CD)</span>`;
      }

      btn.addEventListener("click", () => triggerGrandFeast(menu));
      if (firstBtn) firstBtn.insertAdjacentElement("beforebegin", btn);
      else menu.appendChild(btn);
      return;
    }

    // 2) Magical Tree or Stone Lookout Spire -> Nectar Overcharge button
    const isTree = /Magical Tree/i.test(txt);
    const isSpire = /Lookout Spire|Stone Spire/i.test(txt);
    if (isTree || isSpire) {
      const target = isSpire
        ? (state.spires && state.spires[0]) || null
        : pickTargetTree();
      const curPct = target ? Math.round(target[isSpire ? "energy" : "magicPower"] ?? 100) : 100;
      const locked = !!(target && (target.witchLocked || target.owlLocked));

      const btn = document.createElement("button");
      btn.type = "button";
      btn.id = "rm-nectar-overcharge";
      btn.style.cssText =
        "width:100%;margin:4px 0 6px;padding:8px 10px;border-radius:8px;text-align:left;cursor:pointer;" +
        "border:1px solid rgba(52,211,153,0.65);" +
        "background:linear-gradient(135deg,rgba(6,95,70,0.52),rgba(16,185,129,0.28));" +
        "color:#d1fae5;font-weight:800;font-size:12px;box-shadow:0 0 12px rgba(16,185,129,0.22);";

      if (locked) {
        btn.innerHTML = `🌿 Nectar Overcharge (Locked)<span style="pointer-events:none;display:block;font-size:10.5px;font-weight:700;color:#a7f3d0;margin-top:2px;">Unlock this building first</span>`;
        btn.style.opacity = "0.55";
      } else if (curPct >= 100) {
        btn.innerHTML = `🌿 Nectar Overcharge (Full 100%)<span style="pointer-events:none;display:block;font-size:10.5px;font-weight:700;color:#a7f3d0;margin-top:2px;">Use when drained to restore +${OVERCHARGE_AMOUNT}%</span>`;
        btn.style.opacity = "0.6";
      } else {
        btn.innerHTML = `🌿 Nectar Overcharge +${OVERCHARGE_AMOUNT}% (${fmtCost(OVERCHARGE_COST)})<span style="pointer-events:none;display:block;font-size:10.5px;font-weight:700;color:#fde68a;margin-top:2px;">✨ Instant +${OVERCHARGE_AMOUNT}% ${isSpire ? "Energy" : "Magic Power"} (${curPct}% → ${Math.min(100, curPct + OVERCHARGE_AMOUNT)}%)</span>`;
      }

      btn.addEventListener("click", () => triggerNectarOvercharge(isSpire, menu));
      if (firstBtn) firstBtn.insertAdjacentElement("beforebegin", btn);
      else menu.appendChild(btn);
    }
  }

  // Observe right-click menus
  const obs = new MutationObserver(() => requestAnimationFrame(injectSinkButtons));
  obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style"] });
  window.addEventListener("contextmenu", () => setTimeout(injectSinkButtons, 40), true);

  // Hook into main render loop for canvas visuals & tick updates
  function installLoopHook() {
    const targetFn =
      (typeof window.render === "function" && "render") ||
      (typeof window.draw === "function" && "draw");

    if (targetFn) {
      const orig = window[targetFn];
      window[targetFn] = function wrappedWithFoodSinks() {
        const now = performance.now();
        const dt = Math.min(0.1, Math.max(0, (now - lastFrameMs) / 1000));
        lastFrameMs = now;
        stepFoodSinks(dt);
        const res = orig.apply(this, arguments);
        drawFoodSinkVisuals();
        return res;
      };
      return true;
    }
    return false;
  }

  if (!installLoopHook()) {
    window.addEventListener("load", installLoopHook);
  }
})();
