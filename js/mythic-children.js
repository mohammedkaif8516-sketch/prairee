// ============================================================================
// MYTHICAL BIRD CHILDREN & PARENT/CHILD DUTY SWITCH
// - Upgrade each hatched Mythical Bird on the Roost Tree to hatch its Child:
//     Alicanto -> Glint (Coyotes)   | Caladrius -> Sola (Hawks)
//     Huma     -> Zeph  (Humans)    | Zhar-ptitsa -> Ember (Any Predator)
// - Mutual Exclusivity:
//     * >=1 Attacking Building has energy/power AND is not Owl/Witch-locked:
//         -> Children active (shield pups), Parents roost.
//     * All Attacking Buildings drained OR Owl/Witch-locked:
//         -> Parents active (attack threats), Children roost.
// ============================================================================
(function installMythicChildren() {
  const CHILD_UPGRADE_COST = { food: 50, dirt: 20, gold: 180, diamonds: 8 };

  const MYTHIC_CHILD_SPECS = {
    alicanto: {
      name: "Glint",
      parentName: "Alicanto",
      targetSpecies: "coyote",
      body: "#e2e8f0",
      wing: "#f59e0b",
      accent: "#fde68a",
      shieldStroke: "#fde047",
      shieldFill: "rgba(251, 191, 36, 0.22)",
      offsetX: -14,
      offsetY: 3,
    },
    caladrius: {
      name: "Sola",
      parentName: "Caladrius",
      targetSpecies: "hawk",
      body: "#fefce8",
      wing: "#fde047",
      accent: "#ffffff",
      shieldStroke: "#fef08a",
      shieldFill: "rgba(254, 240, 138, 0.24)",
      offsetX: 14,
      offsetY: 2,
    },
    huma: {
      name: "Zeph",
      parentName: "Huma",
      targetSpecies: "human",
      body: "#2dd4bf",
      wing: "#10b981",
      accent: "#fde047",
      shieldStroke: "#5eead4",
      shieldFill: "rgba(45, 212, 191, 0.22)",
      offsetX: -14,
      offsetY: 3,
    },
    zhar: {
      name: "Ember",
      parentName: "Zhar-ptitsa",
      targetSpecies: "any",
      body: "#fb7185",
      wing: "#f59e0b",
      accent: "#fef08a",
      shieldStroke: "#fb923c",
      shieldFill: "rgba(251, 146, 60, 0.24)",
      offsetX: 14,
      offsetY: 3,
    },
  };

  function getChildUpgradeCost() {
    return {
      food: typeof cc === "function" ? cc(CHILD_UPGRADE_COST.food) : CHILD_UPGRADE_COST.food,
      dirt: typeof cc === "function" ? cc(CHILD_UPGRADE_COST.dirt) : CHILD_UPGRADE_COST.dirt,
      gold: CHILD_UPGRADE_COST.gold,
      diamonds: CHILD_UPGRADE_COST.diamonds,
    };
  }

  function isBuildingLocked(obj) {
    if (!obj) return true;
    return !!(
      obj.owlLocked ||
      obj.lockedByOwl ||
      obj.witchLocked ||
      obj.lockedByWitch ||
      (obj.lockTimer && obj.lockTimer > 0) ||
      (obj.hexTimer && obj.hexTimer > 0)
    );
  }

  // Returns true if AT LEAST ONE attacking building has energy/power > 0 and is NOT Owl/Witch-locked
  function hasReadyAttackingBuilding() {
    if (!state) return false;
    const readyTree = (state.trees || []).some(
      (t) => t && (t.magicPower || 0) > 0 && !isBuildingLocked(t)
    );
    if (readyTree) return true;

    const readySpire = (state.spires || []).some(
      (s) => s && (s.energy || 0) > 0 && !isBuildingLocked(s)
    );
    if (readySpire) return true;

    const readyPrism = (state.prisms || []).some(
      (p) => p && !isBuildingLocked(p) && (p.energy === undefined || p.energy >= 8)
    );
    if (readyPrism) return true;

    return false;
  }

  function getRoostBirdsList() {
    if (!state) return [];
    if (state.roost && Array.isArray(state.roost.birds)) return state.roost.birds;
    if (state.mythicAvians && Array.isArray(state.mythicAvians.birds)) return state.mythicAvians.birds;
    return [];
  }

  function getRoostTreeObj() {
    if (!state) return null;
    if (state.roost && state.roost.tree) return state.roost.tree;
    if (state.mythicAvians && state.mythicAvians.tree) return state.mythicAvians.tree;
    return null;
  }

  function getBirdKey(bird) {
    if (!bird) return null;
    const raw = String(bird.key || bird.type || bird.species || bird.id || "").toLowerCase();
    if (raw.includes("alicanto")) return "alicanto";
    if (raw.includes("caladrius")) return "caladrius";
    if (raw.includes("huma")) return "huma";
    if (raw.includes("zhar") || raw.includes("fire")) return "zhar";
    return null;
  }

  function getChildPerchPos(bird, key) {
    const spec = MYTHIC_CHILD_SPECS[key] || MYTHIC_CHILD_SPECS.alicanto;
    const tree = getRoostTreeObj();
    const baseX =
      typeof bird.perchX === "number"
        ? bird.perchX
        : typeof bird.homeX === "number"
        ? bird.homeX
        : tree
        ? layout.gridLeft + (tree.x || 10) * layout.tileW
        : layout.width * 0.5;
    const baseY =
      typeof bird.perchY === "number"
        ? bird.perchY
        : typeof bird.homeY === "number"
        ? bird.homeY
        : layout.surfaceHeight - 72;
    return { x: baseX + spec.offsetX, y: baseY + spec.offsetY };
  }

  function ensureChildState(bird) {
    const key = getBirdKey(bird);
    if (!key || !bird.upgraded) return null;
    if (!bird.child) {
      const pos = getChildPerchPos(bird, key);
      bird.child = {
        key,
        state: "roosting", // roosting | flying | shielding | returning
        x: pos.x,
        y: pos.y,
        targetDogIds: [],
        shieldLeft: 0,
        phase: Math.random() * 6.28,
      };
    }
    return bird.child;
  }

  function upgradeMythicBird(bird) {
    if (!state || !state.running || state.paused || !bird) return false;
    const key = getBirdKey(bird);
    const spec = MYTHIC_CHILD_SPECS[key];
    if (!spec || bird.upgraded) return false;

    const cost = getChildUpgradeCost();
    const pos = getChildPerchPos(bird, key);
    if (
      (state.food || 0) < cost.food ||
      (state.dirt || 0) < cost.dirt ||
      (state.gold || 0) < cost.gold ||
      (state.diamonds || 0) < cost.diamonds
    ) {
      addPopup(
        `Need ${cost.food}🌾 ${cost.dirt}🧱 ${cost.gold}🪙 ${cost.diamonds}💎!`,
        pos.x,
        pos.y - 14,
        "#fca5a5"
      );
      return false;
    }

    state.food -= cost.food;
    state.dirt -= cost.dirt;
    state.gold -= cost.gold;
    state.diamonds -= cost.diamonds;

    bird.upgraded = true;
    ensureChildState(bird);

    if (typeof closeRoomMenu === "function") closeRoomMenu();
    if (typeof sfx !== "undefined" && typeof sfx.playMilestone === "function") sfx.playMilestone();
    if (typeof spawnParticles === "function") {
      spawnParticles(pos.x, pos.y, [spec.body, spec.wing, spec.accent, "#ffffff"], 22, 0.95);
    }
    addPopup(`🐣 ${spec.name} hatched beside ${spec.parentName}!`, pos.x, pos.y - 20, "#fde047");
    if (typeof toast === "function") {
      toast(`🐣 ${spec.parentName} upgraded! ${spec.name} will shield pups whenever attacking buildings have energy.`, 4800);
    }
    if (typeof updateHUD === "function") updateHUD();
    return true;
  }

  function findMatchingThreat(species) {
    if (!state || !Array.isArray(state.predators)) return null;
    return (
      state.predators.find(
        (p) =>
          p &&
          !p.scared &&
          (species === "any" || String(p.species || "").toLowerCase() === species)
      ) || null
    );
  }

  function clearShieldsForChild(childKey) {
    if (!state || !Array.isArray(state.dogs)) return;
    state.dogs.forEach((d) => {
      if (d && d.mythicShield && d.mythicShield.childKey === childKey) {
        d.mythicShield = null;
      }
    });
  }

  function pickSurfacePupsToShield(threat, maxCount) {
    if (!state || !Array.isArray(state.dogs)) return [];
    const tx = typeof threat.x === "number" ? threat.x : layout.width * 0.5;
    const candidates = state.dogs.filter(
      (d) => d && d.role !== "sentinel" && d.y < 0 && d.state !== "hiding"
    );
    candidates.sort((a, b) => {
      const ax = layout.gridLeft + a.x * layout.tileW;
      const bx = layout.gridLeft + b.x * layout.tileW;
      const aScore = Math.abs(ax - tx) - (a.isVeteran ? 45 : 0);
      const bScore = Math.abs(bx - tx) - (b.isVeteran ? 45 : 0);
      return aScore - bScore;
    });
    return candidates.slice(0, maxCount);
  }

  function updateMythicChildren(dt) {
    if (!state || !state.running || state.paused) return;
    dt = Math.min(dt, 0.1);

    const childrenOnDuty = hasReadyAttackingBuilding();
    const birds = getRoostBirdsList();
    const tree = getRoostTreeObj();
    const shieldMaxPups = tree && (tree.lv || 1) >= 2 ? 4 : 3;

    // Step pup shield flash timers
    (state.dogs || []).forEach((d) => {
      if (d && d.mythicShield) {
        if (d.mythicShield.flash > 0) d.mythicShield.flash = Math.max(0, d.mythicShield.flash - dt * 2.5);
        d.mythicShield.left -= dt;
        if (d.mythicShield.left <= 0 || !childrenOnDuty) {
          d.mythicShield = null;
        }
      }
    });

    birds.forEach((bird) => {
      if (!bird || !bird.upgraded) return;
      const child = ensureChildState(bird);
      if (!child) return;
      const spec = MYTHIC_CHILD_SPECS[child.key];
      const perch = getChildPerchPos(bird, child.key);
      child.phase += dt * 6;

      // Strict mutual exclusivity: if buildings are drained/locked, children return to roost immediately
      if (!childrenOnDuty) {
        if (child.state === "shielding" || child.state === "flying") {
          clearShieldsForChild(child.key);
          child.state = "returning";
        }
      }

      if (child.state === "roosting") {
        child.x += (perch.x - child.x) * Math.min(1, dt * 6);
        child.y += (perch.y - child.y) * Math.min(1, dt * 6);

        if (childrenOnDuty) {
          const threat = findMatchingThreat(spec.targetSpecies);
          if (threat) {
            const targets = pickSurfacePupsToShield(threat, shieldMaxPups);
            if (targets.length > 0) {
              child.targetDogIds = targets.map((d) => d.id);
              child.state = "flying";
              child.shieldLeft = 14;
              addPopup(`🛡️ ${spec.name} swooping to shield ${targets.length} pups!`, perch.x, perch.y - 16, spec.shieldStroke);
            }
          }
        }
      } else if (child.state === "flying") {
        const activeTargets = (state.dogs || []).filter((d) => d && child.targetDogIds.includes(d.id) && d.y < 0);
        if (activeTargets.length === 0) {
          child.state = "returning";
          return;
        }
        const avgX =
          activeTargets.reduce((s, d) => s + (layout.gridLeft + d.x * layout.tileW), 0) / activeTargets.length;
        const avgY = layout.surfaceHeight - 24;
        const dx = avgX - child.x;
        const dy = avgY - child.y;
        const dist = Math.hypot(dx, dy);
        const speed = 260;

        if (dist <= 14) {
          // Transform into protective shields on the selected pups
          child.state = "shielding";
          child.x = avgX;
          child.y = avgY;
          activeTargets.forEach((d) => {
            d.mythicShield = {
              childKey: child.key,
              childName: spec.name,
              targetSpecies: spec.targetSpecies,
              stroke: spec.shieldStroke,
              fill: spec.shieldFill,
              left: 14,
              flash: 1,
            };
          });
          if (typeof spawnParticles === "function") {
            spawnParticles(avgX, avgY, [spec.body, spec.wing, spec.accent, "#ffffff"], 18, 0.9);
          }
          if (typeof sfx !== "undefined" && typeof sfx.playBuild === "function") sfx.playBuild();
        } else {
          child.x += (dx / dist) * speed * dt;
          child.y += (dy / dist) * speed * dt;
        }
      } else if (child.state === "shielding") {
        child.shieldLeft -= dt;
        const threat = findMatchingThreat(spec.targetSpecies);
        const stillShielded = (state.dogs || []).some(
          (d) => d && d.mythicShield && d.mythicShield.childKey === child.key
        );
        if (child.shieldLeft <= 0 || !threat || !stillShielded) {
          clearShieldsForChild(child.key);
          child.state = "returning";
        }
      } else if (child.state === "returning") {
        const dx = perch.x - child.x;
        const dy = perch.y - child.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= 8) {
          child.x = perch.x;
          child.y = perch.y;
          child.state = "roosting";
        } else {
          child.x += (dx / dist) * 230 * dt;
          child.y += (dy / dist) * 230 * dt;
        }
      }
    });
  }

  // Called by simulation.js when a predator attempts to catch a surface pup
  function tryDeflectPredatorWithChildShield(dog, predator) {
    if (!dog || !dog.mythicShield || !predator) return false;
    const sh = dog.mythicShield;
    const pSpec = String(predator.species || "").toLowerCase();
    if (sh.targetSpecies !== "any" && sh.targetSpecies !== pSpec) return false;

    sh.flash = 1.0;
    const dx = layout.gridLeft + dog.x * layout.tileW;
    const dy = layout.surfaceHeight - 12;
    if (typeof spawnParticles === "function") {
      spawnParticles(dx, dy, [sh.stroke, "#ffffff", "#fde047"], 16, 0.9);
    }
    if (typeof sfx !== "undefined" && typeof sfx.playMilestone === "function") sfx.playMilestone();
    addPopup(`🛡️ ${sh.childName}'s shield deflected ${pSpec.toUpperCase()}!`, dx, dy - 22, sh.stroke);

    // Nudge predator away slightly without damaging it (children have zero offense)
    if (typeof predator.x === "number") {
      predator.x += (predator.x >= dx ? 1 : -1) * 42;
    }
    return true;
  }

  function drawMiniFledgling(child, spec) {
    const sf = (typeof treeScale === "function" ? treeScale() : 1) * 0.56;
    const bob = child.state === "roosting" ? Math.sin(child.phase * 0.6) * 1.4 : 0;
    const flap = child.state === "roosting" ? Math.sin(child.phase * 0.8) * 0.14 : Math.sin(child.phase * 2.4) * 0.65;

    ctx.save();
    ctx.translate(child.x, child.y + bob);

    // Soft glow behind chick
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 16 * sf);
    g.addColorStop(0, spec.shieldFill);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 16 * sf, 0, Math.PI * 2);
    ctx.fill();

    // Wings
    ctx.fillStyle = spec.wing;
    ctx.save();
    ctx.rotate(-0.35 + flap);
    ctx.beginPath();
    ctx.ellipse(-7 * sf, -2 * sf, 8 * sf, 4 * sf, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.rotate(0.35 - flap);
    ctx.beginPath();
    ctx.ellipse(7 * sf, -2 * sf, 8 * sf, 4 * sf, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Round fledgling body
    ctx.fillStyle = spec.body;
    ctx.strokeStyle = spec.accent;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.ellipse(0, 1 * sf, 7 * sf, 6 * sf, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Little beak & bright eye
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.moveTo(6 * sf, -1 * sf);
    ctx.lineTo(10 * sf, 0.5 * sf);
    ctx.lineTo(6 * sf, 2 * sf);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(3.2 * sf, -1.5 * sf, 1.3 * sf, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawMythicChildren() {
    if (!state || state.view !== "burrow") return;
    const now = performance.now() / 1000;

    // 1. Draw fledglings (roosting, flying, or returning — hidden while transformed into shields)
    getRoostBirdsList().forEach((bird) => {
      if (!bird || !bird.upgraded || !bird.child) return;
      if (bird.child.state === "shielding") return;
      const spec = MYTHIC_CHILD_SPECS[bird.child.key];
      if (spec) drawMiniFledgling(bird.child, spec);
    });

    // 2. Draw protective child shields around shielded pups
    (state.dogs || []).forEach((d) => {
      if (!d || !d.mythicShield || d.y >= 0) return;
      const sh = d.mythicShield;
      const dx = layout.gridLeft + d.x * layout.tileW;
      const dy = layout.surfaceHeight + d.y * 55 - 8;
      const pulse = 0.85 + 0.15 * Math.sin(now * 6 + d.id);

      ctx.save();
      ctx.fillStyle = sh.fill;
      ctx.strokeStyle = sh.flash > 0.2 ? "#ffffff" : sh.stroke;
      ctx.lineWidth = 1.8 + sh.flash * 1.6;
      ctx.beginPath();
      ctx.arc(dx, dy, 14 * pulse + sh.flash * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Tiny orbital feather sparkle
      const ang = now * 3.5 + d.id;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(dx + Math.cos(ang) * 14, dy + Math.sin(ang) * 14, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  // Right-click / long-press on Mythic Roost Tree to upgrade hatched birds
  function roostTreeAtClient(clientX, clientY) {
    const tree = getRoostTreeObj();
    if (!tree || !state || state.view !== "burrow") return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const tx = layout.gridLeft + (tree.x || 10) * layout.tileW;
    if (Math.abs(x - tx) < 42 && y > layout.surfaceHeight - 120 && y < layout.surfaceHeight + 8) {
      return tree;
    }
    return null;
  }

  function openRoostUpgradeMenu(clientX, clientY) {
    if (!state || !state.running || state.paused) return false;
    const menu = document.getElementById("room-menu");
    if (!menu) return false;

    const birds = getRoostBirdsList();
    const cost = getChildUpgradeCost();
    const dutyText = hasReadyAttackingBuilding()
      ? "🛡️ Children on Duty (attacking buildings have power)"
      : "⚔️ Parents on Duty (all attacking buildings drained/locked)";

    const rowsHtml = birds.length
      ? birds
          .map((b, idx) => {
            const key = getBirdKey(b);
            const spec = MYTHIC_CHILD_SPECS[key];
            if (!spec) return "";
            if (b.upgraded) {
              return `<div class="rm-sub" style="color:#fde047">⭐ ${spec.parentName} + 🐣 ${spec.name} (Shields pups vs ${spec.targetSpecies.toUpperCase()})</div>`;
            }
            return `<button type="button" data-upg-bird="${idx}" style="margin-bottom:5px">⬆️ Upgrade ${spec.parentName} → Hatch ${spec.name} (${cost.food}🌾 · ${cost.dirt}🧱 · ${cost.gold}🪙 · ${cost.diamonds}💎)</button>`;
          })
          .join("")
      : `<div class="rm-sub">Hatch Mythical Birds in underground Incubators first to unlock their Children.</div>`;

    menu.innerHTML = `<div class="rm-title">🌳 Mythic Roost Tree</div>
      <div class="rm-sub" style="color:#6ee7b7;font-weight:800;">${dutyText}</div>
      ${rowsHtml}
      <button type="button" class="rm-cancel" id="rm-cancel">Close</button>`;
    menu.classList.add("show");

    const mw = menu.offsetWidth || 250;
    const mh = menu.offsetHeight || 160;
    menu.style.left = Math.max(8, Math.min(window.innerWidth - mw - 8, clientX - mw / 2)) + "px";
    menu.style.top = Math.max(8, Math.min(window.innerHeight - mh - 8, clientY - mh - 12 < 8 ? clientY + 12 : clientY - mh - 12)) + "px";

    document.getElementById("rm-cancel")?.addEventListener("click", () => {
      if (typeof closeRoomMenu === "function") closeRoomMenu();
    });
    menu.querySelectorAll("[data-upg-bird]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const b = birds[Number(btn.dataset.upgBird)];
        if (b) upgradeMythicBird(b);
      });
    });
    return true;
  }

  let _roostLp = null;
  window.addEventListener(
    "contextmenu",
    (e) => {
      if (typeof canvas === "undefined" || e.target !== canvas) return;
      if (!roostTreeAtClient(e.clientX, e.clientY)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      openRoostUpgradeMenu(e.clientX, e.clientY);
    },
    true
  );

  window.addEventListener(
    "pointerdown",
    (e) => {
      clearTimeout(_roostLp);
      if (typeof canvas === "undefined" || e.target !== canvas || e.pointerType !== "touch" || e.button > 0) return;
      if (!roostTreeAtClient(e.clientX, e.clientY)) return;
      const lx = e.clientX, ly = e.clientY;
      _roostLp = setTimeout(() => openRoostUpgradeMenu(lx, ly), 500);
    },
    true
  );
  window.addEventListener("pointermove", () => clearTimeout(_roostLp), true);
  window.addEventListener("pointerup", () => clearTimeout(_roostLp), true);

  window.hasReadyAttackingBuilding = hasReadyAttackingBuilding;
  window.upgradeMythicBird = upgradeMythicBird;
  window.updateMythicChildren = updateMythicChildren;
  window.tryDeflectPredatorWithChildShield = tryDeflectPredatorWithChildShield;
  window.drawMythicChildren = drawMythicChildren;
})();

// ============================================================================
// PER-BIRD RIGHT-CLICK MENU: UNIVERSAL ROOST BRANCH DETECTOR
// ============================================================================
(function installPerBirdChildUpgradeMenu() {
  const BIRD_MAP = [
    { rx: /alicanto/i,             key: "silver",  parent: "Alicanto",    child: "Glint", icon: "🥈", perk: "Shields surface pups vs Coyotes" },
    { rx: /caladrius/i,            key: "gold",    parent: "Caladrius",   child: "Sola",  icon: "🥇", perk: "Shields surface pups vs Hawks" },
    { rx: /huma/i,                 key: "diamond", parent: "Huma",        child: "Zeph",  icon: "💎", perk: "Shields surface pups vs Humans" },
    { rx: /zhar|ptitsa|firebird/i, key: "mythic",  parent: "Zhar-ptitsa", child: "Ember", icon: "🔥", perk: "Shields surface pups vs Any Predator" },
  ];

  function getChildCost() {
    if (typeof CHILD_UPGRADE_COST !== "undefined" && CHILD_UPGRADE_COST) return CHILD_UPGRADE_COST;
    return { food: 50, dirt: 20, gold: 180, diamonds: 8 };
  }

  function hasChildUnlocked(birdKey) {
    if (!state || !state.roost) return false;
    if (state.roost.children && state.roost.children[birdKey]) return true;
    const birds = state.roost.birds || [];
    const b = birds.find((x) => x && (x.tier === birdKey || x.type === birdKey || x.key === birdKey));
    return !!(b && (b.hasChild || b.childUnlocked || b.child));
  }

  function unlockChildForBird(info, menuEl) {
    const cost = getChildCost();
    if (
      (state.food || 0) < cost.food ||
      (state.dirt || 0) < cost.dirt ||
      (state.gold || 0) < cost.gold ||
      (state.diamonds || 0) < cost.diamonds
    ) {
      if (typeof toast === "function") {
        toast(`Need ${cost.food}🌾 · ${cost.dirt}🧱 · ${cost.gold}🪙 · ${cost.diamonds}💎 to hatch ${info.child}.`, 3000);
      }
      return;
    }

    if (typeof window.upgradeMythicChild === "function") {
      window.upgradeMythicChild(info.key);
    } else if (typeof window.hatchMythicChild === "function") {
      window.hatchMythicChild(info.key);
    } else {
      state.food -= cost.food;
      state.dirt -= cost.dirt;
      state.gold -= cost.gold;
      state.diamonds -= cost.diamonds;
      state.roost = state.roost || {};
      state.roost.children = state.roost.children || {};
      state.roost.children[info.key] = {
        key: info.key,
        name: info.child,
        parent: info.parent,
        active: true,
        shieldCd: 0,
      };
      const birds = state.roost.birds || [];
      const b = birds.find((x) => x && (x.tier === info.key || x.type === info.key || x.key === info.key));
      if (b) b.hasChild = true;
    }

    if (typeof closeRoomMenu === "function") closeRoomMenu();
    else if (menuEl) menuEl.style.display = "none";
    if (typeof sfx !== "undefined" && typeof sfx.playMilestone === "function") sfx.playMilestone();
    if (typeof addPopup === "function") {
      addPopup(`🐣 ${info.child} hatched! (${info.perk})`, layout.width * 0.5, layout.surfaceHeight - 40, "#fde047");
    }
    if (typeof updateHUD === "function") updateHUD();
  }

  function findVisibleRoostMenu() {
    const all = document.querySelectorAll("div, section, aside");
    let best = null;
    for (const el of all) {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || cs.opacity === "0") continue;
      if (el.getBoundingClientRect().width === 0) continue;
      const t = el.textContent || "";
      if (t.length > 1400) continue;
      if (!/Roost Branch|Remove Alicanto|Remove Caladrius|Remove Huma|Remove Zhar/i.test(t)) continue;
      if (!el.querySelector("button")) continue;
      if (!best || t.length < best.textContent.length) best = el;
    }
    return best;
  }

  function injectBirdChildButton() {
    const menu = findVisibleRoostMenu();
    if (!menu) return;
    if (menu.querySelector("#rm-bird-child-upgrade, #rm-bird-child-badge")) return;

    const fullTxt = menu.textContent || "";
    const info = BIRD_MAP.find((m) => m.rx.test(fullTxt));
    if (!info) return;

    const firstBtn = menu.querySelector("button");

    if (hasChildUnlocked(info.key)) {
      const hasPoweredAttacker =
        (state.trees || []).some((t) => t && !t.witchLocked && !t.owlLocked && (t.magicPower === undefined || t.magicPower >= 5)) ||
        (state.spires || []).some((s) => s && !s.witchLocked && !s.owlLocked && (s.energy === undefined || s.energy >= 8));

      const childObj = state.roost && state.roost.children ? state.roost.children[info.key] : null;
      const isRoosting =
        !hasPoweredAttacker ||
        (childObj && (childObj.roosting === true || childObj.state === "roosting" || childObj.active === false));

      const statusText = isRoosting
        ? "🪺 Roosting (Parent on attack duty)"
        : "🛡️ Shielding surface pups";
      const statusColor = isRoosting ? "#fbbf24" : "#6ee7b7";

      const badge = document.createElement("div");
      badge.id = "rm-bird-child-badge";
      badge.className = "rm-sub";
      badge.style.cssText = "margin:6px 0;padding:6px 8px;border-radius:7px;background:rgba(253,224,71,0.1);border:1px solid rgba(253,224,71,0.35);line-height:1.35;";
      badge.innerHTML =
        `<div style="color:#fde047;font-weight:800;font-size:12px;">🐣 ${info.icon} ${info.child} — ${info.perk}</div>` +
        `<div style="color:${statusColor};font-size:11px;font-weight:800;margin-top:2px;">Status: ${statusText}</div>`;

      if (firstBtn) firstBtn.insertAdjacentElement("beforebegin", badge);
      else menu.appendChild(badge);
      return;
    }

    const c = getChildCost();
    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "rm-bird-child-upgrade";
    btn.style.cssText =
      "width:100%;margin:4px 0 6px;padding:7px 10px;border-radius:8px;border:1px solid rgba(253,224,71,0.55);background:rgba(245,158,11,0.2);color:#fef08a;font-weight:800;font-size:12px;text-align:left;cursor:pointer;";
    btn.innerHTML = `🐣 Hatch ${info.icon} ${info.child} (${c.food}🌾 · ${c.dirt}🧱 · ${c.gold}🪙 · ${c.diamonds}💎)<span style="pointer-events:none;display:block;font-size:11px;font-weight:700;color:#fde68a;margin-top:3px;">✨ ${info.perk}</span>`;
    btn.addEventListener("click", () => unlockChildForBird(info, menu));

    if (firstBtn) firstBtn.insertAdjacentElement("beforebegin", btn);
    else menu.appendChild(btn);
  }

  const obs = new MutationObserver(() => requestAnimationFrame(injectBirdChildButton));
  obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style"] });
  window.addEventListener("contextmenu", () => setTimeout(injectBirdChildButton, 40), true);
})();

// ============================================================================
// VISUAL FLEDGLINGS (MYTHICAL CHILDREN) PERCHED ON ROOST BRANCHES
// ============================================================================
(function installRoostBranchChicksVisual() {
  // 2-bar × 2-side hanging roost layout:
  // Top bar:    silver (left, side -1)   | gold (right, side +1)
  // Bottom bar: diamond (left, side -1)  | mythic (right, side +1)
  const CHICK_STYLES = {
    silver:  { body: "#e2e8f0", wing: "#94a3b8", belly: "#f8fafc", crest: "#fbbf24", glow: "rgba(226,232,240,0.45)", bar: 0, side: -1 },
    gold:    { body: "#fde047", wing: "#f59e0b", belly: "#fef9c3", crest: "#ffffff", glow: "rgba(253,224,71,0.45)",  bar: 0, side:  1 },
    diamond: { body: "#22d3ee", wing: "#0ea5e9", belly: "#cffafe", crest: "#34d399", glow: "rgba(34,211,238,0.45)",  bar: 1, side: -1 },
    mythic:  { body: "#f97316", wing: "#dc2626", belly: "#fde047", crest: "#fef08a", glow: "rgba(249,115,22,0.5)",   bar: 1, side:  1 },
  };

  const cachedPerch = {};

  function isChildUnlocked(key) {
    if (!state || !state.roost) return false;
    if (state.roost.children && state.roost.children[key]) return true;
    const birds = getAllRoostBirds();
    const b = birds.find((x) => x && (x.tier === key || x.type === key || x.key === key));
    return !!(b && (b.hasChild || b.childUnlocked || b.child));
  }

  function getAllRoostBirds() {
    if (!state) return [];
    if (state.roost && Array.isArray(state.roost.birds) && state.roost.birds.length) return state.roost.birds;
    if (Array.isArray(state.mythicBirds) && state.mythicBirds.length) return state.mythicBirds;
    if (Array.isArray(state.birds) && state.birds.length) return state.birds;
    return [];
  }

  function getChickBranchPos(key, style) {
    const isMobile = layout.width < 640;
    const xGap = isMobile ? 16 : 22; // sit cleanly on the outer tip of the same bar
    const yFeetOffset = isMobile ? 2 : 3;

    // 1. Match live parent bird perch coordinates if available
    const birds = getAllRoostBirds();
    const parent = birds.find((x) => x && (x.tier === key || x.type === key || x.key === key));
    if (parent) {
      const px = parent.perchX ?? parent.homeX ?? parent.roostX;
      const py = parent.perchY ?? parent.homeY ?? parent.roostY;
      if (Number.isFinite(px) && Number.isFinite(py)) {
        cachedPerch[key] = { x: px, y: py };
        return { x: px + style.side * xGap, y: py + yFeetOffset };
      }
      const isIdle = !parent.state || /roost|idle|perch/i.test(parent.state);
      if (isIdle && Number.isFinite(parent.x) && Number.isFinite(parent.y) && parent.y < layout.surfaceHeight * 0.65) {
        cachedPerch[key] = { x: parent.x, y: parent.y };
        return { x: parent.x + style.side * xGap, y: parent.y + yFeetOffset };
      }
    }

    if (cachedPerch[key]) {
      return { x: cachedPerch[key].x + style.side * xGap, y: cachedPerch[key].y + yFeetOffset };
    }

    // 2. Fallback matched to the 2-bar × 2-side hanging roost geometry
    const poleX =
      (state.roost && Number.isFinite(state.roost.x) ? state.roost.x : null) ??
      (state.roost && state.roost.tree && Number.isFinite(state.roost.tree.x) ? layout.gridLeft + state.roost.tree.x * layout.tileW : null) ??
      (layout.width - (isMobile ? 48 : 74));

    const topBarY = isMobile ? 34 : 44;
    const barGapY = isMobile ? 28 : 40;
    const outerX = isMobile ? 34 : 50;

    return {
      x: poleX + style.side * outerX,
      y: topBarY + style.bar * barGapY - 5,
    };
  }

  function drawSmallChick(x, y, style, now, phase) {
    const scale = layout.width < 640 ? 0.68 : 0.86;
    const bob = Math.sin(now * 3.2 + phase) * 0.8;
    const flutter = Math.sin(now * 6.5 + phase) > 0.78 ? Math.sin(now * 24) * 0.25 : 0;
    // Face inward toward its parent on the bar
    const facing = style.side < 0 ? 1 : -1;

    ctx.save();
    ctx.translate(x, y + bob);
    ctx.scale(scale * facing, scale);

    // Soft fledgling aura
    const g = ctx.createRadialGradient(0, -3, 1, 0, -3, 10);
    g.addColorStop(0, style.glow);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -3, 10, 0, Math.PI * 2);
    ctx.fill();

    // Tiny feet gripping the wooden bar
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-2, 2);
    ctx.lineTo(-2.5, 5);
    ctx.moveTo(2, 2);
    ctx.lineTo(2.5, 5);
    ctx.stroke();

    // Small tail feathers
    ctx.fillStyle = style.wing;
    ctx.beginPath();
    ctx.moveTo(-5, -1);
    ctx.lineTo(-9.5, -3.2);
    ctx.lineTo(-8.5, 1);
    ctx.closePath();
    ctx.fill();

    // Plump little body
    ctx.fillStyle = style.body;
    ctx.beginPath();
    ctx.ellipse(0, -1.5, 6.0, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft belly patch
    ctx.fillStyle = style.belly;
    ctx.beginPath();
    ctx.ellipse(1.4, -0.5, 3.4, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Little wing
    ctx.save();
    ctx.translate(-1, -2);
    ctx.rotate(-0.15 + flutter);
    ctx.fillStyle = style.wing;
    ctx.beginPath();
    ctx.ellipse(-1, 0.5, 4.0, 2.3, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Head
    ctx.fillStyle = style.body;
    ctx.beginPath();
    ctx.arc(4.0, -5.6, 3.6, 0, Math.PI * 2);
    ctx.fill();

    // Tiny crest feather
    ctx.fillStyle = style.crest;
    ctx.beginPath();
    ctx.moveTo(3.4, -8.8);
    ctx.lineTo(1.2, -11.6);
    ctx.lineTo(5.0, -9.2);
    ctx.closePath();
    ctx.fill();

    // Beak
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.moveTo(7.1, -6.0);
    ctx.lineTo(9.8, -5.1);
    ctx.lineTo(7.1, -4.2);
    ctx.closePath();
    ctx.fill();

    // Eye (with occasional blink)
    const blinking = Math.sin(now * 0.9 + phase * 2) > 0.97;
    if (blinking) {
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(4.4, -6.0);
      ctx.lineTo(6.2, -6.0);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(5.3, -6.1, 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(5.6, -6.5, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawBranchChicks() {
    if (!state || state.view !== "burrow" || !state.roost || typeof ctx === "undefined") return;
    const now = performance.now() / 1000;
    const keys = ["silver", "gold", "diamond", "mythic"];

    keys.forEach((key, idx) => {
      if (!isChildUnlocked(key)) return;
      const childObj = state.roost.children ? state.roost.children[key] : null;
      if (childObj && (childObj.swooping || childObj.state === "swooping" || childObj.state === "shielding_now")) return;

      const style = CHICK_STYLES[key];
      const pos = getChickBranchPos(key, style);
      drawSmallChick(pos.x, pos.y, style, now, idx * 1.7);
    });
  }

  function installHook() {
    const targetFn =
      (typeof window.drawMythicAvians === "function" && "drawMythicAvians") ||
      (typeof window.drawRoost === "function" && "drawRoost") ||
      (typeof window.render === "function" && "render") ||
      (typeof window.draw === "function" && "draw");

    if (!targetFn) return false;
    const orig = window[targetFn];
    window[targetFn] = function wrappedWithBranchChicks() {
      const res = orig.apply(this, arguments);
      drawBranchChicks();
      return res;
    };
    return true;
  }

  if (!installHook()) {
    window.addEventListener("load", installHook);
  }
})();

// ============================================================================
// CHILD SHIELD ENGINE: PROTECT UP TO 5 SURFACE PUPS + COLORED SHIELD DOMES
// ============================================================================
(function installChildShieldEngine() {
  const MAX_PUPS_PER_CHILD = 5;

  const SHIELD_META = {
    silver:  { name: "Glint", target: "coyote", stroke: "#e2e8f0", fill: "rgba(226, 232, 240, 0.22)", glow: "#cbd5e1" },
    gold:    { name: "Sola",  target: "hawk",   stroke: "#fde047", fill: "rgba(253, 224, 71, 0.22)",  glow: "#f59e0b" },
    diamond: { name: "Zeph",  target: "human",  stroke: "#22d3ee", fill: "rgba(34, 211, 238, 0.22)",  glow: "#06b6d4" },
    mythic:  { name: "Ember", target: "any",    stroke: "#f97316", fill: "rgba(249, 115, 22, 0.24)",  glow: "#fbbf24" },
  };

  const shieldFlashFx = []; // { x, y, color, t, dur }
  let lastFrameMs = performance.now();

  function isChildUnlocked(key) {
    if (!state || !state.roost) return false;
    if (state.roost.children && state.roost.children[key]) return true;
    const birds = state.roost.birds || [];
    const b = birds.find((x) => x && (x.tier === key || x.type === key || x.key === key));
    return !!(b && (b.hasChild || b.childUnlocked || b.child));
  }

  function hasPoweredDefense() {
    const treeOk = (state.trees || []).some(
      (t) => t && !t.witchLocked && !t.owlLocked && (t.magicPower === undefined || t.magicPower >= 5)
    );
    const spireOk = (state.spires || []).some(
      (s) => s && !s.witchLocked && !s.owlLocked && (s.energy === undefined || s.energy >= 8)
    );
    return treeOk || spireOk;
  }

  function isSurfacePup(p) {
    if (!p || p.dead) return false;
    if (p.sheltered || p.underground || p.inBurrow || p.hiding) return false;
    if (typeof p.state === "string" && /shelter|burrow|dig|inside|hide|sleep|hosp/i.test(p.state)) return false;
    if (typeof p.y === "number" && typeof layout !== "undefined" && p.y > layout.surfaceHeight + 8) return false;
    return typeof p.x === "number";
  }

  function getActivePredators() {
    const list = [];
    const pools = [state.predators, state.threats, state.enemies];
    for (const pool of pools) {
      if (!Array.isArray(pool)) continue;
      for (const pr of pool) {
        if (!pr || pr.dead || pr.fleeing || pr.retreating || pr.scared) continue;
        list.push(pr);
      }
    }
    return list;
  }

  function matchesPredator(targetType, pred) {
    if (targetType === "any") return true;
    const kind = String(pred.type || pred.kind || pred.name || "").toLowerCase();
    return kind.includes(targetType);
  }

  function updateChildShields(dt) {
    if (typeof state === "undefined" || !state || state.view !== "burrow") return;

    // Advance block flash rings
    for (let i = shieldFlashFx.length - 1; i >= 0; i--) {
      shieldFlashFx[i].t += dt;
      if (shieldFlashFx[i].t >= shieldFlashFx[i].dur) shieldFlashFx.splice(i, 1);
    }

    const pups = state.pups || [];
    // Clear previous frame's shield tags
    for (const p of pups) {
      if (p) p._childShields = null;
    }

    if (!hasPoweredDefense()) return;

    const unlockedKeys = ["silver", "gold", "diamond", "mythic"].filter(isChildUnlocked);
    if (!unlockedKeys.length) return;

    const surfacePups = pups.filter(isSurfacePup);
    if (!surfacePups.length) return;

    const preds = getActivePredators();

    // Assign up to 5 surface pups per unlocked Child (closest to matching predator first)
    for (const key of unlockedKeys) {
      const meta = SHIELD_META[key];
      const matchingPreds = preds.filter((pr) => matchesPredator(meta.target, pr));

      const ranked = surfacePups.slice().sort((a, b) => {
        if (matchingPreds.length) {
          const da = Math.min(...matchingPreds.map((pr) => Math.abs((pr.x ?? 0) - a.x)));
          const db = Math.min(...matchingPreds.map((pr) => Math.abs((pr.x ?? 0) - b.x)));
          return da - db;
        }
        // Prefer pups not yet shielded so multiple Children cover more pups
        const sa = a._childShields ? a._childShields.length : 0;
        const sb = b._childShields ? b._childShields.length : 0;
        return sa - sb;
      });

      const chosen = ranked.slice(0, MAX_PUPS_PER_CHILD);
      for (const p of chosen) {
        if (!p._childShields) p._childShields = [];
        p._childShields.push(key);
        // Keep pup safe from predator bite if the game checks invulnerability flags
        p.childShielded = true;
      }
    }

    // Intercept any predator closing in on a shielded pup
    if (!state.paused && preds.length) {
      for (const pr of preds) {
        if (pr._shieldDeflectCd > 0) {
          pr._shieldDeflectCd -= dt;
          continue;
        }
        const prX = typeof pr.x === "number" ? pr.x : null;
        if (prX === null) continue;

        for (const p of surfacePups) {
          if (!p._childShields || !p._childShields.length) continue;
          const dist = Math.abs(prX - p.x);
          // Trigger deflection before predator reaches bite distance (~1.35 cols)
          if (dist > 1.35) continue;

          const blockingKey = p._childShields.find((k) => matchesPredator(SHIELD_META[k].target, pr));
          if (!blockingKey) continue;

          const meta = SHIELD_META[blockingKey];
          // Repel / deflect predator safely away from the pup
          pr.fleeing = true;
          pr.retreating = true;
          pr.scared = true;
          if (typeof pr.dir === "number") pr.dir = prX >= p.x ? 1 : -1;
          pr._shieldDeflectCd = 2.0;

          const px = typeof layout !== "undefined" ? layout.gridLeft + p.x * layout.tileW : 400;
          const py = typeof layout !== "undefined" ? layout.surfaceHeight - 10 : 180;
          shieldFlashFx.push({ x: px, y: py, color: meta.stroke, t: 0, dur: 0.65 });

          if (typeof spawnParticles === "function") {
            spawnParticles(px, py, [meta.stroke, meta.glow, "#ffffff"], 12, 0.9);
          }
          if (typeof addPopup === "function") {
            addPopup(`🛡️ ${meta.name} shielded pup!`, px, py - 18, meta.stroke);
          }
          break;
        }
      }
    }
  }

  function drawPupShieldDomes() {
    if (typeof state === "undefined" || !state || state.view !== "burrow" || typeof ctx === "undefined" || typeof layout === "undefined") return;
    const now = performance.now() / 1000;
    const pups = state.pups || [];
    const preds = getActivePredators();

    ctx.save();
    for (let i = 0; i < pups.length; i++) {
      const p = pups[i];
      if (!p || !p._childShields || !p._childShields.length) continue;

      // Pick the shield color matching the nearest active predator, or the first assigned Child
      let activeKey = p._childShields[0];
      if (preds.length && p._childShields.length > 1) {
        const hitKey = p._childShields.find((k) => preds.some((pr) => matchesPredator(SHIELD_META[k].target, pr)));
        if (hitKey) activeKey = hitKey;
      }

      const meta = SHIELD_META[activeKey];
      const px = layout.gridLeft + p.x * layout.tileW;
      const py = layout.surfaceHeight - 9;
      const pulse = 0.86 + 0.14 * Math.sin(now * 4.2 + i * 0.9);
      const r = layout.width < 640 ? 10.5 : 13;

      // Translucent colored dome fill
      const grad = ctx.createRadialGradient(px - 2, py - 4, 2, px, py, r);
      grad.addColorStop(0, "rgba(255, 255, 255, 0.25)");
      grad.addColorStop(0.65, meta.fill);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, r, Math.PI, 0, false);
      ctx.lineTo(px + r, py + 4);
      ctx.lineTo(px - r, py + 4);
      ctx.closePath();
      ctx.fill();

      // Crisp glowing colored rim
      ctx.globalAlpha = 0.85 * pulse;
      ctx.strokeStyle = meta.stroke;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.arc(px, py, r, Math.PI * 1.04, -Math.PI * 0.04, false);
      ctx.stroke();

      // Tiny orbiting sparkle along the dome rim
      const ang = Math.PI + ((now * 1.8 + i * 0.7) % 1) * Math.PI;
      const sx = px + Math.cos(ang) * r;
      const sy = py + Math.sin(ang) * r;
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw deflection flash rings
    for (const fx of shieldFlashFx) {
      const p = Math.min(1, fx.t / fx.dur);
      ctx.globalAlpha = (1 - p) * 0.9;
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, 12 + p * 26, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function installHook() {
    const targetFn =
      (typeof window.render === "function" && "render") ||
      (typeof window.draw === "function" && "draw");
    if (!targetFn) return false;
    const orig = window[targetFn];
    window[targetFn] = function wrappedWithChildShields() {
      const now = performance.now();
      const dt = Math.min(0.1, Math.max(0, (now - lastFrameMs) / 1000));
      lastFrameMs = now;
      updateChildShields(dt);
      const res = orig.apply(this, arguments);
      drawPupShieldDomes();
      return res;
    };
    return true;
  }

  if (!installHook()) {
    window.addEventListener("load", installHook);
  }
})();
