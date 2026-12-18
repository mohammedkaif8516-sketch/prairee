// ============================================================================
// SURFACE SYNERGIES:
// 1. PASSIVE ROOST AURAS (Active while Roost Tree is planted & bird is perched):
//    - Alicanto    (silver)  : Gilded Retriever -> auto-collects expiring Phoenix Boxes,
//                              Star-Shards, Winter Gifts & Halloween Treats (no Tricks)
//    - Caladrius   (gold)    : Mercy Feather    -> free sick-pup cure every 20s &
//                              -25% White Fairy Moon-charging cost
//    - Huma        (diamond) : Bountiful Wind   -> Larder safe time 75s -> 120s,
//                              Hearth cooldown 45s -> 30s, & permanent Royal Ward
//                              protecting up to 2 random surface buildings from Witch-locks
//    - Zhar-ptitsa (mythic)  : Everflame Core   -> +0.4%/s Tree/Spire power trickle &
//                              scares 1 surface Black-Footed Ferret every 90s
//    - All 4 Perched         : Crown of the Roost -> distills +1💎 every 60s from trunk rune
//
// 2. EQUINOX BRIDGE (Sun-Dial Beacon + Starlight Condenser within 3 columns):
//    - Active during Dawn (0–60s) & Sunset (140–205s) when clear & unlocked
//    - Keeps Condenser running at 35% of Night speed & distills +1🪙 every 20s
// ============================================================================
(function installSurfaceSynergies() {
  const EQUINOX_MAX_COLS = 3.05;
  const EQUINOX_GOLD_INTERVAL = 20;
  const EQUINOX_CONDENSER_RATE_MULT = 0.35;

  const CROWN_DISTILL_SEC = 60;
  const CALADRIUS_CURE_INTERVAL = 20;
  const ZHAR_FERRET_COOLDOWN = 90;
  const ZHAR_REGEN_PER_SEC = 0.4;
  const ALICANTO_SNATCH_WINDOW = 3.2;
  const HUMA_MAX_WARDED = 2;
  const ZHAR_MAX_OWL_WARDED = 2;

  const ROOST_AURA_INFO = {
    silver: {
      name: "Gilded Retriever",
      color: "#cbd5e1",
      accent: "#d97706",
      desc: "Swoops to collect expiring Phoenix Boxes, Star-Shards, Winter Gifts & Halloween Treats (skips Tricks) before they fade.",
    },
    gold: {
      name: "Mercy Feather",
      color: "#fef3c7",
      accent: "#d97706",
      desc: "Sends a healing feather every 20s to cure 1 sick pup for free, flies over the Stone Fairy Statue to moon-charge her +50% even without the Moon, & cuts Moon-charging costs by 25%.",
    },
    diamond: {
      name: "Bountiful Wind & Royal Ward",
      color: "#2dd4bf",
      accent: "#0ea5e9",
      desc: "Extends Larder safe time (75s → 120s), trims Hearth cooldown (45s → 30s), & permanently protects up to 2 random surface buildings from Witch-locks.",
    },
    mythic: {
      name: "Everflame Core & Ember Ward",
      color: "#fb923c",
      accent: "#dc2626",
      desc: "Regenerates unlocked Trees & Spire (+0.4%/s), scares 1 surface Ferret every 90s, & permanently protects up to 2 random Trees/Spires from Barn Owl locks.",
    },
  };

  let synClock = 0;
  let equinoxGoldTimer = 0;
  let equinoxFlash = 0;
  let wasEquinoxPaired = false;

  // Aura runtime timers & detailed animation lists (transient, never saved)
  let crownTimer = 0;
  let caladriusTimer = 4;
  let zharFerretCd = 0;
  let zharRegenTickTimer = 0;
  let humaWardScanTimer = 1.0;
  let zharOwlWardScanTimer = 1.4;

  let retrieverFlights = [];
  let mercyFeathers = [];
  let wardCasts = [];
  let wardDeflects = [];
  let owlWardCasts = [];
  let owlWardDeflects = [];
  let zharFlares = [];
  let scaredFerrets = [];
  let regenTicks = [];
  let crownPops = [];
  let branchFeathers = [];

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  // --------------------------------------------------------------------------
  // 1. PASSIVE ROOST AURA STATE & PUBLIC HELPERS
  // --------------------------------------------------------------------------
  function isRoostAuraActive(birdType) {
    if (!state || !state.avianSystem) return false;
    const av = state.avianSystem;
    if (typeof av.roostCol !== "number" || av.roostCol < 0 || av.roostCol >= COLS) return false;
    if (av.fusion && av.fusion.active) return false;
    const bird = Array.isArray(av.birds) ? av.birds.find((b) => b && b.type === birdType) : null;
    if (!bird) return false;
    return bird.status === "roosting" && !bird.relocateFlight;
  }

  function getRoostAuraInfo(birdType) {
    return ROOST_AURA_INFO[birdType] || null;
  }

  function getActiveRoostAuraList() {
    return ["silver", "gold", "diamond", "mythic"].filter((k) => isRoostAuraActive(k));
  }

  function isCrownOfRoostActive() {
    return getActiveRoostAuraList().length === 4;
  }

  function getCrownProgress() {
    return clamp(crownTimer / CROWN_DISTILL_SEC, 0, 1);
  }

  function getCaladriusMoonCostMult() {
    if (isRoostAuraActive("gold")) return 0.75;
    const av = state && state.avianSystem;
    const cal = av && Array.isArray(av.birds) ? av.birds.find((b) => b && b.type === "gold") : null;
    return cal && cal.status === "blessing_statue" ? 0.75 : 1.0;
  }

  function getHumaLarderSafeSec() {
    return isRoostAuraActive("diamond") ? 120 : 75;
  }

  function getHumaHearthCooldown() {
    return isRoostAuraActive("diamond") ? 30 : 45;
  }

  function isBuildingHumaProtected(obj) {
    return !!(obj && obj.humaProtected);
  }

  function isBuildingOwlProtected(obj) {
    return !!(obj && obj.zharOwlProtected);
  }

  function canOwlLockBuilding(obj) {
    if (!obj) return false;
    if (obj.owlLocked || obj.witchLocked) return false;
    const oc = state && state.barnOwlCycle;
    if (oc && Array.isArray(oc.owlWardBlockedObjs) && oc.owlWardBlockedObjs.includes(obj)) return false;
    return true;
  }

  function getProtectedStructuresForBird(birdType) {
    const all = getAllSurfaceBuildings();
    if (birdType === "diamond") {
      return all
        .filter((b) => b.obj && b.obj.humaProtected)
        .map((b) => ({ label: b.label, col: Math.max(1, Math.floor(b.obj.x) + 1) }));
    }
    if (birdType === "mythic") {
      return all
        .filter((b) => b.obj && b.obj.zharOwlProtected)
        .map((b) => ({ label: b.label, col: Math.max(1, Math.floor(b.obj.x) + 1) }));
    }
    return [];
  }

  // Legacy stubs kept neutral so existing call sites stay clean and error-free
  function applyAlicantoGoldBonus(baseGold) { return Number(baseGold) || 0; }
  function getCaladriusSickLife() { return 13; }
  function getCaladriusHealMult() { return 1.0; }
  function getHumaFoundCost() { return typeof cc === "function" ? cc(10) : 10; }
  function getHumaTownGrowthMult() { return 1.0; }
  function getZharDrainMult() { return 1.0; }
  function getZharRechargeMult() { return 1.0; }

  function getRoostBranchPos(floorIndex) {
    const av = state && state.avianSystem;
    if (!av || typeof av.roostCol !== "number") {
      return { x: layout.width * 0.5, y: layout.surfaceHeight - 40 };
    }
    const width = Math.max(88, Math.min(112, layout.tileW * 2.55));
    const minX = width * 0.5 + 10;
    const x = Math.max(minX, layout.width - width * 0.5 - 14);
    const armX = width * 0.28;
    const slots = [
      { x: x - armX, y: 26 },
      { x: x + armX, y: 26 },
      { x: x - armX, y: 62 },
      { x: x + armX, y: 62 },
    ];
    return slots[clamp(floorIndex, 0, 3)];
  }

  function getAllSurfaceBuildings() {
    if (!state) return [];
    const list = [];
    (state.trees || []).forEach((o) => {
      if (o) list.push({ obj: o, kind: "tree", label: "Magical Tree", yOff: 30 });
    });
    (state.spires || []).forEach((o) => {
      if (o) list.push({ obj: o, kind: "spire", label: "Lookout Spire", yOff: 36 });
    });
    (state.condensers || []).forEach((o) => {
      if (o) list.push({ obj: o, kind: "condenser", label: "Starlight Condenser", yOff: 26 });
    });
    (state.sundials || []).forEach((o) => {
      if (o) list.push({ obj: o, kind: "sundial", label: "Sun-Dial Beacon", yOff: 26 });
    });
    return list;
  }

  // --------------------------------------------------------------------------
  // 2. ALICANTO: GILDED RETRIEVER (EXPIRE-SAFE SURFACE DROP COLLECTION)
  // --------------------------------------------------------------------------
  function getDropRemainingSec(d) {
    if (!d) return Infinity;
    if (typeof d.maxAge === "number" && typeof d.age === "number") return d.maxAge - d.age;
    if (typeof d.timeLeft === "number") return d.timeLeft;
    if (typeof d.life === "number") return d.life;
    if (typeof d.ttl === "number") return d.ttl;
    return Infinity;
  }

  function holdDropAliveWhileFetching(d) {
    if (!d) return;
    if (typeof d.maxAge === "number" && typeof d.age === "number") {
      d.age = Math.min(d.age, d.maxAge - 0.4);
    }
    if (typeof d.timeLeft === "number") d.timeLeft = Math.max(d.timeLeft, 0.4);
    if (typeof d.life === "number") d.life = Math.max(d.life, 0.4);
    if (typeof d.ttl === "number") d.ttl = Math.max(d.ttl, 0.4);
  }

  function collectDropForAlicanto(kind, item, px, py) {
    if (!item || !state) return;

    if (kind === "goldBox") {
      const idx = (state.goldBoxes || []).indexOf(item);
      if (idx === -1) return;
      state.goldBoxes.splice(idx, 1);
      const amt = item.amount || 12;
      state.gold = (state.gold || 0) + amt;
      addPopup(`🥈 Alicanto retrieved +${amt}🪙`, px, py - 16, "#fde68a");
    } else if (kind === "shard") {
      if (item.collected) return;
      item.collected = true;
      const chargeables = [];
      (state.trees || []).forEach((t) => {
        if (t && !t.witchLocked && !t.owlLocked && (t.magicPower ?? 100) < 95) {
          chargeables.push({ obj: t, kind: "tree", px: layout.gridLeft + t.x * layout.tileW });
        }
      });
      (state.spires || []).forEach((s) => {
        if (s && !s.witchLocked && !s.owlLocked && (s.energy ?? 100) < 95) {
          chargeables.push({ obj: s, kind: "spire", px: layout.gridLeft + s.x * layout.tileW });
        }
      });
      chargeables.sort((a, b) => Math.abs(a.px - px) - Math.abs(b.px - px));

      const roll = Math.random();
      if (chargeables.length > 0 && roll < 0.36) {
        const target = chargeables[0];
        if (target.kind === "tree") target.obj.magicPower = Math.min(100, (target.obj.magicPower ?? 0) + 40);
        else target.obj.energy = Math.min(100, (target.obj.energy ?? 0) + 40);
        addPopup(`🥈 Retrieved Shard · +40% ${target.kind === "tree" ? "Tree" : "Spire"}`, px, py - 16, "#a5f3fc");
      } else if (roll < 0.72) {
        const diaAmt = Math.random() < 0.35 ? 3 : 2;
        state.diamonds = (state.diamonds || 0) + diaAmt;
        addPopup(`🥈 Retrieved Shard · +${diaAmt}💎`, px, py - 16, "#67e8f9");
      } else {
        state.gold = (state.gold || 0) + 10;
        addPopup("🥈 Retrieved Shard · +10🪙", px, py - 16, "#fde68a");
      }
    } else if (kind === "gift") {
      if (item.collected) return;
      item.collected = true;
      const hasSick = (state.dogs || []).some((d) => d && d.sick > 0);
      const roll = Math.random();
      if ((hasSick && roll < 0.35) || roll < 0.16) {
        (state.dogs || []).forEach((d) => {
          if (!d) return;
          d.sick = 0;
          d.sickLife = undefined;
          d.healPaid = false;
          d.chill = 0;
        });
        state.oxygen = Math.min(100, (state.oxygen || 100) + 25);
        addPopup("🥈 Retrieved Cocoa · Pups cured & +25% O₂", px, py - 16, "#fde68a");
      } else if (roll < 0.44) {
        const fg = typeof scaledFood === "function" ? scaledFood(28) : 28;
        state.food = (state.food || 0) + fg;
        state.gold = (state.gold || 0) + 6;
        addPopup(`🥈 Retrieved Gift · +${fg}🌾 +6🪙`, px, py - 16, "#fde68a");
      } else if (roll < 0.68) {
        state.gold = (state.gold || 0) + 12;
        addPopup("🥈 Retrieved Gift · +12🪙", px, py - 16, "#fde68a");
      } else if (roll < 0.86) {
        const dg = typeof scaled === "function" ? scaled(16) : 16;
        state.dirt = (state.dirt || 0) + dg;
        addPopup(`🥈 Retrieved Gift · +${dg}🧱`, px, py - 16, "#bae6fd");
      } else {
        state.diamonds = (state.diamonds || 0) + 3;
        addPopup("🥈 Retrieved Gift · +3💎", px, py - 16, "#67e8f9");
      }
    } else if (kind === "pumpkin") {
      // Always collects a pure Treat — skips Tricks!
      if (item.clicked) return;
      item.clicked = true;
      const roll = Math.random();
      if (roll < 0.34) {
        const fg = typeof scaledFood === "function" ? scaledFood(24) : 24;
        state.food = (state.food || 0) + fg;
        state.gold = (state.gold || 0) + 5;
        addPopup(`🥈 Retrieved Treat · +${fg}🌾 +5🪙`, px, py - 16, "#fdba74");
      } else if (roll < 0.62) {
        state.gold = (state.gold || 0) + 10;
        addPopup("🥈 Retrieved Treat · +10🪙", px, py - 16, "#fde68a");
      } else if (roll < 0.84) {
        const dg = typeof scaled === "function" ? scaled(14) : 14;
        state.dirt = (state.dirt || 0) + dg;
        addPopup(`🥈 Retrieved Treat · +${dg}🧱`, px, py - 16, "#fdba74");
      } else {
        state.diamonds = (state.diamonds || 0) + 2;
        addPopup("🥈 Retrieved Treat · +2💎", px, py - 16, "#67e8f9");
      }
    }

    if (typeof sfx !== "undefined" && (sfx.playStarShard || sfx.playEquinoxChime || sfx.playBuild)) {
      (sfx.playStarShard || sfx.playEquinoxChime || sfx.playBuild)();
    }
    if (typeof spawnParticles === "function") {
      spawnParticles(px, py, ["#e2e8f0", "#d97706", "#fde68a"], 10, 0.7);
    }
    if (typeof updateHUD === "function") updateHUD();
  }

  function tickAlicantoRetriever(dt) {
    // Advance in-flight swoops
    retrieverFlights = retrieverFlights.filter((rf) => {
      rf.t += dt;
      if (rf.phase === "out") {
        holdDropAliveWhileFetching(rf.item);
        const u = clamp(rf.t / rf.outDur, 0, 1);
        const ease = u * u * (3 - 2 * u);
        rf.tx = typeof rf.item.x === "number" ? rf.item.x : rf.tx;
        rf.ty = typeof rf.item.y === "number" ? rf.item.y : rf.ty;
        rf.x = lerp(rf.sx, rf.tx, ease);
        rf.y = lerp(rf.sy, rf.ty, ease) - Math.sin(u * Math.PI) * 26;
        rf.trail.push({ x: rf.x, y: rf.y });
        if (rf.trail.length > 14) rf.trail.shift();
        if (u >= 1) {
          collectDropForAlicanto(rf.kind, rf.item, rf.tx, rf.ty);
          rf.phase = "back";
          rf.t = 0;
          rf.sx = rf.tx;
          rf.sy = rf.ty;
        }
        return true;
      } else {
        const home = getRoostBranchPos(0);
        const u = clamp(rf.t / rf.backDur, 0, 1);
        const ease = u * u * (3 - 2 * u);
        rf.x = lerp(rf.sx, home.x, ease);
        rf.y = lerp(rf.sy, home.y, ease) - Math.sin(u * Math.PI) * 22;
        rf.trail.push({ x: rf.x, y: rf.y });
        if (rf.trail.length > 12) rf.trail.shift();
        return u < 1;
      }
    });

    if (!isRoostAuraActive("silver") || retrieverFlights.length >= 2) return;

    const alreadyQueued = (item) => retrieverFlights.some((rf) => rf.item === item);
    const candidates = [];

    (state.goldBoxes || []).forEach((b) => {
      if (!b || alreadyQueued(b)) return;
      const rem = getDropRemainingSec(b);
      if (rem <= ALICANTO_SNATCH_WINDOW) candidates.push({ kind: "goldBox", item: b, x: b.x, y: b.y, col: "#f59e0b" });
    });
    if (state.starfallSky && Array.isArray(state.starfallSky.shards)) {
      state.starfallSky.shards.forEach((s) => {
        if (!s || s.collected || !s.landed || alreadyQueued(s)) return;
        if (getDropRemainingSec(s) <= ALICANTO_SNATCH_WINDOW) {
          candidates.push({ kind: "shard", item: s, x: s.x, y: s.y, col: "#38bdf8" });
        }
      });
    }
    if (state.winterSky && Array.isArray(state.winterSky.gifts)) {
      state.winterSky.gifts.forEach((g) => {
        if (!g || g.collected || alreadyQueued(g)) return;
        if (getDropRemainingSec(g) <= ALICANTO_SNATCH_WINDOW) {
          candidates.push({ kind: "gift", item: g, x: g.x, y: g.y, col: "#dc2626" });
        }
      });
    }
    if (state.halloweenSky && Array.isArray(state.halloweenSky.pumpkins)) {
      state.halloweenSky.pumpkins.forEach((p) => {
        if (!p || p.clicked || alreadyQueued(p)) return;
        if (getDropRemainingSec(p) <= ALICANTO_SNATCH_WINDOW) {
          candidates.push({ kind: "pumpkin", item: p, x: p.x, y: p.y, col: "#ea580c" });
        }
      });
    }

    if (!candidates.length) return;
    const pick = candidates[0];
    const origin = getRoostBranchPos(0);
    const dist = Math.hypot(pick.x - origin.x, pick.y - origin.y);
    const flightDur = clamp(0.45 + dist / 460, 0.48, 0.85);
    retrieverFlights.push({
      kind: pick.kind,
      item: pick.item,
      bundleCol: pick.col,
      phase: "out",
      t: 0,
      outDur: flightDur,
      backDur: flightDur * 0.9,
      sx: origin.x,
      sy: origin.y,
      tx: pick.x,
      ty: pick.y,
      x: origin.x,
      y: origin.y,
      trail: [],
    });
  }

  // --------------------------------------------------------------------------
  // 3. CALADRIUS: MERCY FEATHER (FREE SICK-PUP CURE EVERY 20s)
  // --------------------------------------------------------------------------
  function getDogScreenPos(dog) {
    const x = layout.gridLeft + (dog.x || 0) * layout.tileW;
    const y =
      dog.y < 0
        ? layout.surfaceHeight + dog.y * 55
        : layout.gridTop + (dog.y || 0) * layout.tileH;
    return { x, y };
  }

  function tickCaladriusMercy(dt) {
    mercyFeathers = mercyFeathers.filter((mf) => {
      mf.t += dt;
      if (!mf.landed) {
        const u = clamp(mf.t / mf.dur, 0, 1);
        const ease = u * u * (3 - 2 * u);
        if (mf.dog && (state.dogs || []).includes(mf.dog)) {
          const dp = getDogScreenPos(mf.dog);
          mf.tx = dp.x;
          mf.ty = dp.y - 6;
        }
        const sway = Math.sin(u * Math.PI * 3 + mf.seed) * 18 * (1 - u);
        mf.x = lerp(mf.sx, mf.tx, ease) + sway;
        mf.y = lerp(mf.sy, mf.ty, ease) - Math.sin(u * Math.PI) * 14;
        mf.rot = Math.cos(u * Math.PI * 3 + mf.seed) * 0.55;

        if (u >= 1) {
          mf.landed = true;
          mf.t = 0;
          if (mf.dog && (state.dogs || []).includes(mf.dog) && mf.dog.sick > 0) {
            mf.dog.sick = 0;
            mf.dog.sickLife = undefined;
            mf.dog.healPaid = false;
            mf.dog.wet = 0;
            mf.dog.chill = 0;
            if (typeof mf.dog.life === "number") mf.dog.life = Math.min(100, mf.dog.life + 20);
            if (typeof sfx !== "undefined" && (sfx.playMercyFeather || sfx.playEquinoxChime)) {
              (sfx.playMercyFeather || sfx.playEquinoxChime)();
            }
            if (typeof addPopup === "function") {
              addPopup("🥇 Mercy Feather cured pup! (Free)", mf.tx, mf.ty - 14, "#fef3c7");
            }
            if (typeof updateHUD === "function") updateHUD();
          }
        }
        return true;
      }
      return mf.t < 0.7;
    });

    if (!isRoostAuraActive("gold")) return;
    if (caladriusTimer > 0) {
      caladriusTimer = Math.max(0, caladriusTimer - dt);
      return;
    }

    const sickPups = (state.dogs || [])
      .filter((d) => d && d.role !== "sentinel" && d.sick > 0 && !mercyFeathers.some((m) => !m.landed && m.dog === d))
      .sort((a, b) => (a.sickLife ?? 13) - (b.sickLife ?? 13));

    if (!sickPups.length) return;
    const target = sickPups[0];
    const origin = getRoostBranchPos(1);
    const dp = getDogScreenPos(target);
    caladriusTimer = CALADRIUS_CURE_INTERVAL;

    mercyFeathers.push({
      dog: target,
      sx: origin.x,
      sy: origin.y,
      tx: dp.x,
      ty: dp.y - 6,
      x: origin.x,
      y: origin.y,
      rot: 0,
      t: 0,
      dur: 1.45,
      landed: false,
      seed: Math.random() * 6,
    });
  }

  // --------------------------------------------------------------------------
  // 4. HUMA: BOUNTIFUL WIND (LARDER 120s, HEARTH 30s) & PERMANENT 2-BUILDING WARD
  // --------------------------------------------------------------------------
  function canWitchLockBuilding(obj) {
    if (!obj) return false;
    if (obj.witchLocked || obj.owlLocked) return false;
    const wc = state && state.witchCycle;
    if (wc && Array.isArray(wc.wardBlockedObjs) && wc.wardBlockedObjs.includes(obj)) return false;
    return true;
  }

  function triggerWardDeflect(bInfo) {
    const now = synClock;
    if (bInfo.obj._lastWardDeflect && now - bInfo.obj._lastWardDeflect < 2.0) return;
    bInfo.obj._lastWardDeflect = now;

    // Remember this warded building so the Witch only tests it once this Witch Sky
    const wc = state && state.witchCycle;
    if (wc) {
      if (!Array.isArray(wc.wardBlockedObjs)) wc.wardBlockedObjs = [];
      if (!wc.wardBlockedObjs.includes(bInfo.obj)) wc.wardBlockedObjs.push(bInfo.obj);
    }

    const sf = typeof treeScale === "function" ? treeScale() : 1;
    const bx = layout.gridLeft + bInfo.obj.x * layout.tileW;
    const by = layout.surfaceHeight - bInfo.yOff * sf;
    if (wardDeflects.length >= 3) wardDeflects.shift();
    wardDeflects.push({ x: bx, y: by, t: 0, dur: 0.95 });
    if (typeof sfx !== "undefined" && (sfx.playRoyalWard || sfx.playEquinoxChime)) {
      (sfx.playRoyalWard || sfx.playEquinoxChime)();
    }
    if (typeof addPopup === "function") {
      addPopup(`💎 Royal Ward blocked Witch Lock on ${bInfo.label}!`, bx, by - 26, "#5eead4");
    }
  }

  function tickHumaWindAndWard(dt) {
    wardCasts = wardCasts.filter((wc) => {
      wc.t += dt;
      return wc.t < wc.dur;
    });
    wardDeflects = wardDeflects.filter((wd) => {
      wd.t += dt;
      return wd.t < wd.dur;
    });

    const wc = state && state.witchCycle;
    if (wc && !wc.active && Array.isArray(wc.wardBlockedObjs) && wc.wardBlockedObjs.length) {
      wc.wardBlockedObjs = [];
    }

    // Abort mid-channel if the Barn Owl locks the Witch's target while she is channeling
    if (wc && wc.active && wc.lockTarget && wc.lockTarget.obj && wc.lockTarget.obj.owlLocked) {
      wc.lockTarget = null;
    }

    const buildings = getAllSurfaceBuildings();

    // Permanent Royal Ward protection: let the Witch finish her 3s channel once so her cooldown resets,
    // then immediately shatter the lock and mark it tested for the rest of this Witch Sky
    buildings.forEach((b) => {
      if (!b.obj.humaProtected) return;
      if (b.obj.witchLocked) {
        b.obj.witchLocked = false;
        triggerWardDeflect(b);
      }
    });

    if (!isRoostAuraActive("diamond")) return;

    // 1. Extend Gilded Larder safe duration from 75s -> 120s (net activeSec growth 0.625x below 75s)
    if (Array.isArray(state.larders)) {
      state.larders.forEach((l) => {
        if (!l || typeof l.activeSec !== "number") return;
        if (l.activeSec > 0 && l.activeSec < 74.8 && !l.paused) {
          l.activeSec = Math.max(0, l.activeSec - dt * 0.375);
        }
      });
    }

    // 2. Assign permanent Royal Ward to up to 2 random unlocked surface buildings
    humaWardScanTimer -= dt;
    if (humaWardScanTimer <= 0) {
      humaWardScanTimer = 1.2;
      const wardedCount = buildings.filter((b) => b.obj.humaProtected).length;
      if (wardedCount < HUMA_MAX_WARDED) {
        const eligible = buildings.filter((b) => !b.obj.humaProtected && !b.obj.witchLocked);
        if (eligible.length > 0) {
          const pick = eligible[Math.floor(Math.random() * eligible.length)];
          pick.obj.humaProtected = true;

          const origin = getRoostBranchPos(2);
          const sf = typeof treeScale === "function" ? treeScale() : 1;
          const bx = layout.gridLeft + pick.obj.x * layout.tileW;
          const by = layout.surfaceHeight - pick.yOff * sf;
          wardCasts.push({
            sx: origin.x,
            sy: origin.y,
            tx: bx,
            ty: by,
            t: 0,
            dur: 0.95,
          });
          if (typeof sfx !== "undefined" && (sfx.playRoyalWard || sfx.playEquinoxChime)) {
            (sfx.playRoyalWard || sfx.playEquinoxChime)();
          }
          if (typeof addPopup === "function") {
            addPopup(`💎 Huma's Royal Ward bound to ${pick.label}!`, bx, by - 24, "#5eead4");
          }
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // 5. ZHAR-PTITSA: EVERFLAME CORE (+0.4%/s REGEN, FERRET SCARE & OWL WARD)
  // --------------------------------------------------------------------------
  function triggerOwlWardDeflect(bInfo) {
    const now = synClock;
    if (bInfo.obj._lastOwlWardDeflect && now - bInfo.obj._lastOwlWardDeflect < 2.0) return;
    bInfo.obj._lastOwlWardDeflect = now;

    const oc = state && state.barnOwlCycle;
    if (oc) {
      if (!Array.isArray(oc.owlWardBlockedObjs)) oc.owlWardBlockedObjs = [];
      if (!oc.owlWardBlockedObjs.includes(bInfo.obj)) oc.owlWardBlockedObjs.push(bInfo.obj);
    }

    const sf = typeof treeScale === "function" ? treeScale() : 1;
    const bx = layout.gridLeft + bInfo.obj.x * layout.tileW;
    const by = layout.surfaceHeight - bInfo.yOff * sf;
    if (owlWardDeflects.length >= 3) owlWardDeflects.shift();
    owlWardDeflects.push({ x: bx, y: by, t: 0, dur: 0.95 });
    if (typeof sfx !== "undefined" && (sfx.playZharFlare || sfx.playRoyalWard)) {
      (sfx.playZharFlare || sfx.playRoyalWard)();
    }
    if (typeof addPopup === "function") {
      addPopup(`🔥 Ember Ward blocked Owl Lock on ${bInfo.label}!`, bx, by - 26, "#fb923c");
    }
  }

  function tickZharEverflame(dt) {
    if (zharFerretCd > 0) zharFerretCd = Math.max(0, zharFerretCd - dt);

    owlWardCasts = owlWardCasts.filter((c) => {
      c.t += dt;
      return c.t < c.dur;
    });
    owlWardDeflects = owlWardDeflects.filter((d) => {
      d.t += dt;
      return d.t < d.dur;
    });

    const oc = state && state.barnOwlCycle;
    if (oc && !oc.active && Array.isArray(oc.owlWardBlockedObjs) && oc.owlWardBlockedObjs.length) {
      oc.owlWardBlockedObjs = [];
    }

    // Permanent Owl-Lock immunity on Zhar-warded Trees & Spires
    const owlTargets = getAllSurfaceBuildings().filter((b) => b.kind === "tree" || b.kind === "spire");
    owlTargets.forEach((b) => {
      if (!b.obj.zharOwlProtected) return;
      if (b.obj.owlLocked) {
        b.obj.owlLocked = false;
        triggerOwlWardDeflect(b);
      }
    });

    regenTicks = regenTicks.filter((rt) => {
      rt.age += dt;
      rt.y -= dt * 16;
      return rt.age < rt.maxAge;
    });

    scaredFerrets = scaredFerrets.filter((sf) => {
      sf.t += dt;
      sf.x += sf.vx * dt;
      return sf.t < sf.dur;
    });

    zharFlares = zharFlares.filter((fl) => {
      fl.t += dt;
      if (!fl.hit) {
        const u = clamp(fl.t / fl.dur, 0, 1);
        const ease = u * u * (3 - 2 * u);
        if (state.ferret && state.ferret === fl.ferret) {
          fl.tx = state.ferret.x;
          fl.ty = state.ferret.y;
        }
        fl.x = lerp(fl.sx, fl.tx, ease);
        fl.y = lerp(fl.sy, fl.ty, ease) - Math.sin(u * Math.PI) * 24;
        fl.trail.push({ x: fl.x, y: fl.y });
        if (fl.trail.length > 14) fl.trail.shift();

        if (u >= 1) {
          fl.hit = true;
          fl.t = 0;
          const f = state.ferret;
          if (f && f === fl.ferret) {
            if (f.phase === "warning") {
              // Flee swiftly away across the surface
              const fleeDir = f.x < layout.width * 0.5 ? -1 : 1;
              scaredFerrets.push({
                x: f.x,
                y: layout.surfaceHeight - 7,
                vx: fleeDir * 155,
                dir: fleeDir,
                t: 0,
                dur: 1.5,
              });
              state.ferret = null;
            } else {
              f.phase = "retreating";
              f.path = [];
              f.stepIdx = 0;
              f.recoilFlash = 0.9;
            }
            if (typeof sfx !== "undefined" && (sfx.playZharFlare || sfx.playPurpleFire || sfx.playBuild)) {
              (sfx.playZharFlare || sfx.playPurpleFire || sfx.playBuild)();
            }
            if (typeof spawnParticles === "function") {
              spawnParticles(fl.tx, fl.ty, ["#dc2626", "#f59e0b", "#44403c", "#fde68a"], 16, 0.85);
            }
            if (typeof addPopup === "function") {
              addPopup("🔥 Zhar-ptitsa scared off the Ferret!", fl.tx, fl.ty - 20, "#fb923c");
            }
          }
        }
        return true;
      }
      return fl.t < 0.7;
    });

    if (!isRoostAuraActive("mythic")) return;

    // 0. Assign permanent Ember Ward (Owl-Lock immunity) to up to 2 random Trees/Spires
    zharOwlWardScanTimer -= dt;
    if (zharOwlWardScanTimer <= 0) {
      zharOwlWardScanTimer = 1.2;
      const wardedCount = owlTargets.filter((b) => b.obj.zharOwlProtected).length;
      if (wardedCount < ZHAR_MAX_OWL_WARDED) {
        const eligible = owlTargets.filter((b) => !b.obj.zharOwlProtected && !b.obj.owlLocked);
        if (eligible.length > 0) {
          const pick = eligible[Math.floor(Math.random() * eligible.length)];
          pick.obj.zharOwlProtected = true;

          const origin = getRoostBranchPos(3);
          const sf = typeof treeScale === "function" ? treeScale() : 1;
          const bx = layout.gridLeft + pick.obj.x * layout.tileW;
          const by = layout.surfaceHeight - pick.yOff * sf;
          owlWardCasts.push({ sx: origin.x, sy: origin.y, tx: bx, ty: by, t: 0, dur: 0.95 });
          if (typeof sfx !== "undefined" && (sfx.playZharFlare || sfx.playRoyalWard)) {
            (sfx.playZharFlare || sfx.playRoyalWard)();
          }
          if (typeof addPopup === "function") {
            addPopup(`🔥 Zhar-ptitsa's Ember Ward bound to ${pick.label}!`, bx, by - 24, "#fb923c");
          }
        }
      }
    }

    // 1. Gentle +0.4%/s regeneration on unlocked Trees & Spire
    const sf = typeof treeScale === "function" ? treeScale() : 1;
    let regeneratedAny = false;
    const regenTargets = [];

    (state.trees || []).forEach((t) => {
      if (!t || t.witchLocked || t.owlLocked) return;
      if ((t.sprout ?? 1) < 1) return;
      if (typeof t.magicPower === "number" && t.magicPower < 100) {
        t.magicPower = Math.min(100, t.magicPower + dt * ZHAR_REGEN_PER_SEC);
        regeneratedAny = true;
        regenTargets.push({ x: layout.gridLeft + t.x * layout.tileW, y: layout.surfaceHeight - 40 * sf });
      }
    });

    (state.spires || []).forEach((s) => {
      if (!s || s.witchLocked || s.owlLocked) return;
      if ((s.buildAnim ?? 1) < 1) return;
      if (typeof s.energy === "number" && s.energy < 100) {
        s.energy = Math.min(100, s.energy + dt * ZHAR_REGEN_PER_SEC);
        regeneratedAny = true;
        regenTargets.push({ x: layout.gridLeft + s.x * layout.tileW, y: layout.surfaceHeight - 62 * sf });
      }
    });

    if (regeneratedAny) {
      zharRegenTickTimer -= dt;
      if (zharRegenTickTimer <= 0) {
        zharRegenTickTimer = 1.6;
        regenTargets.forEach((rt) => {
          regenTicks.push({
            x: rt.x + (Math.random() - 0.5) * 16,
            y: rt.y + (Math.random() - 0.5) * 8,
            age: 0,
            maxAge: 1.15,
          });
        });
      }
    }

    // 2. Scare 1 surface Black-Footed Ferret every 90s
    const f = state.ferret;
    if (
      zharFerretCd <= 0 &&
      f &&
      !f.isPractice &&
      !f.zharTargeted &&
      (f.phase === "warning" || (f.phase === "underground" && f.y <= layout.gridTop + layout.tileH * 0.95))
    ) {
      f.zharTargeted = true;
      zharFerretCd = ZHAR_FERRET_COOLDOWN;
      const origin = getRoostBranchPos(3);
      zharFlares.push({
        ferret: f,
        sx: origin.x,
        sy: origin.y,
        tx: f.x,
        ty: f.y,
        x: origin.x,
        y: origin.y,
        t: 0,
        dur: 0.62,
        hit: false,
        trail: [],
      });
    }
  }

  // --------------------------------------------------------------------------
  // 6. CROWN OF THE ROOST (4-BIRD PERCHED CAPSTONE: +1💎 EVERY 60s)
  // --------------------------------------------------------------------------
  function tickCrownOfRoost(dt) {
    crownPops = crownPops.filter((cp) => {
      cp.age += dt;
      return cp.age < cp.dur;
    });

    if (!isCrownOfRoostActive()) return;
    crownTimer += dt;
    if (crownTimer >= CROWN_DISTILL_SEC) {
      crownTimer -= CROWN_DISTILL_SEC;
      state.diamonds = (state.diamonds || 0) + 1;

      const width = Math.max(88, Math.min(112, layout.tileW * 2.55));
      const tx = Math.max(width * 0.5 + 10, layout.width - width * 0.5 - 14);
      const ty = 50;

      crownPops.push({ x: tx, y: ty, age: 0, dur: 1.45 });
      if (typeof sfx !== "undefined" && (sfx.playCrownDiamond || sfx.playStarShard || sfx.playEquinoxChime)) {
        (sfx.playCrownDiamond || sfx.playStarShard || sfx.playEquinoxChime)();
      }
      if (typeof addPopup === "function") {
        addPopup("👑 Crown of the Roost · +1💎", tx - 26, 94, "#67e8f9");
      }
      if (typeof updateHUD === "function") updateHUD();
    }
  }

  // --------------------------------------------------------------------------
  // 7. EQUINOX BRIDGE (SUN-DIAL + STARLIGHT CONDENSER)
  // --------------------------------------------------------------------------
  function isTwilightSkyPhase() {
    if (!state || state.isStorm) return false;
    if (state.sanctuary && state.sanctuary.left > 0) return false;
    if (typeof witchEraBusy === "function" && witchEraBusy()) return false;
    if (state.brotherSky && state.brotherSky.active) return false;
    const cycleSec = (typeof getSkyTime === "function" ? getSkyTime() : (state.time || 0)) % 283;
    if (typeof hasDecree === "function" && hasDecree("twin_equinox")) return cycleSec < 205;
    return cycleSec < 60 || (cycleSec >= 140 && cycleSec < 205);
  }

  function getEquinoxPair(includeDragging = false) {
    if (!state) return null;
    const dials = Array.isArray(state.sundials) ? state.sundials : [];
    const conds = Array.isArray(state.condensers) ? state.condensers : [];
    if (!dials.length || !conds.length) return null;

    for (const d of dials) {
      if (!d || d.witchLocked) continue;
      if (!includeDragging && (d.buildAnim ?? 1) < 1) continue;
      const dxCol =
        includeDragging && state.sundialDrag && state.sundialDrag.sundial === d
          ? (state.sundialDrag.px - layout.gridLeft) / layout.tileW
          : d.x;

      for (const c of conds) {
        if (!c || c.witchLocked) continue;
        if (!includeDragging && (c.buildAnim ?? 1) < 1) continue;
        const cxCol =
          includeDragging && state.condenserDrag && state.condenserDrag.condenser === c
            ? (state.condenserDrag.px - layout.gridLeft) / layout.tileW
            : c.x;

        if (Math.abs(dxCol - cxCol) <= EQUINOX_MAX_COLS) {
          return { sundial: d, condenser: c, dxCol, cxCol };
        }
      }
    }
    return null;
  }

  function isEquinoxBridgePaired() { return !!getEquinoxPair(false); }
  function isEquinoxBridgeActive() { return !!(getEquinoxPair(false) && isTwilightSkyPhase()); }
  function getEquinoxCondenserRateMult() { return isEquinoxBridgeActive() ? EQUINOX_CONDENSER_RATE_MULT : 0; }
  function getEquinoxGoldProgress() { return clamp(equinoxGoldTimer / EQUINOX_GOLD_INTERVAL, 0, 1); }

  // --------------------------------------------------------------------------
  // 8. MAIN SIMULATION TICK
  // --------------------------------------------------------------------------
  function updateSurfaceSynergies(dt) {
    if (!state || !state.running || state.paused) return;
    dt = Math.min(dt, 0.1);
    synClock += dt;
    if (equinoxFlash > 0) equinoxFlash = Math.max(0, equinoxFlash - dt * 1.6);

    // Subtle ambient down-feathers drifting off occupied perches
    branchFeathers = branchFeathers.filter((bf) => {
      bf.age += dt;
      bf.x += Math.sin(synClock * 3 + bf.phase) * 7 * dt;
      bf.y += bf.vy * dt;
      bf.rot += bf.vrot * dt;
      return bf.age < bf.dur;
    });
    const activeAuras = getActiveRoostAuraList();
    if (activeAuras.length && Math.random() < dt * 1.15 && branchFeathers.length < 10) {
      const pickKey = activeAuras[Math.floor(Math.random() * activeAuras.length)];
      const floorIdx = { silver: 0, gold: 1, diamond: 2, mythic: 3 }[pickKey];
      const bp = getRoostBranchPos(floorIdx);
      branchFeathers.push({
        x: bp.x + (Math.random() - 0.5) * 10,
        y: bp.y + 2,
        vy: 8 + Math.random() * 6,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 1.4,
        phase: Math.random() * 6,
        col: ROOST_AURA_INFO[pickKey].color,
        accent: ROOST_AURA_INFO[pickKey].accent,
        age: 0,
        dur: 2.2,
      });
    }

    // Tick all 4 Mythical Bird passives + 4-bird Crown capstone
    tickAlicantoRetriever(dt);
    tickCaladriusMercy(dt);
    tickHumaWindAndWard(dt);
    tickZharEverflame(dt);
    tickCrownOfRoost(dt);

    // Tick Equinox Bridge
    const pair = getEquinoxPair(false);
    const pairedNow = !!pair;
    if (pairedNow && !wasEquinoxPaired) {
      wasEquinoxPaired = true;
      const mx = layout.gridLeft + ((pair.dxCol + pair.cxCol) * 0.5) * layout.tileW;
      const my = layout.surfaceHeight - 54 * (typeof treeScale === "function" ? treeScale() : 1);
      if (typeof sfx !== "undefined" && (sfx.playEquinoxChime || sfx.playSynergyLink || sfx.playBuild)) {
        (sfx.playEquinoxChime || sfx.playSynergyLink || sfx.playBuild)();
      }
      if (typeof spawnParticles === "function") {
        spawnParticles(mx, my, ["#fde047", "#fb923c", "#67e8f9", "#ffffff"], 18, 0.9);
      }
      if (typeof addPopup === "function") {
        addPopup("🌅 Equinox Bridge Linked!", mx, my - 10, "#fde68a");
      }
    } else if (!pairedNow) {
      wasEquinoxPaired = false;
    }

    if (pair && isTwilightSkyPhase()) {
      equinoxGoldTimer += dt;
      if (equinoxGoldTimer >= EQUINOX_GOLD_INTERVAL) {
        equinoxGoldTimer -= EQUINOX_GOLD_INTERVAL;
        equinoxFlash = 1.0;
        state.gold = (state.gold || 0) + 1;

        const sf = typeof treeScale === "function" ? treeScale() : 1;
        const mx = layout.gridLeft + ((pair.dxCol + pair.cxCol) * 0.5) * layout.tileW;
        const my = layout.surfaceHeight - 62 * sf;

        if (typeof sfx !== "undefined" && (sfx.playEquinoxChime || sfx.playSundialChime)) {
          (sfx.playEquinoxChime || sfx.playSundialChime)();
        }
        if (typeof spawnParticles === "function") {
          spawnParticles(mx, my, ["#fde047", "#fb923c", "#67e8f9", "#ffffff"], 14, 0.8);
        }
        if (typeof addPopup === "function") {
          addPopup("🌅 Equinox +1🪙", mx, my - 12, "#fde047");
        }
        if (typeof updateHUD === "function") updateHUD();
      }
    }
  }

  // --------------------------------------------------------------------------
  // 9. DETAILED, NON-GLARE RENDERING HELPERS
  // --------------------------------------------------------------------------
  function drawDetailedFeather(x, y, rot, len, col, accent, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.lineCap = "round";

    // Soft vane silhouette
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(-len * 0.55, 0);
    ctx.quadraticCurveTo(0, -len * 0.34, len * 0.55, 0);
    ctx.quadraticCurveTo(0, len * 0.34, -len * 0.55, 0);
    ctx.closePath();
    ctx.fill();

    // Fine angled barbule notches
    ctx.strokeStyle = accent;
    ctx.lineWidth = 0.7;
    for (let i = -2; i <= 2; i++) {
      const bx = i * (len * 0.16);
      ctx.beginPath();
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx + 1.8, -len * 0.24);
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx + 1.8, len * 0.24);
      ctx.stroke();
    }

    // Crisp central quill shaft (rachis)
    ctx.strokeStyle = "#78350f";
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-len * 0.68, 0);
    ctx.lineTo(len * 0.52, 0);
    ctx.stroke();

    ctx.restore();
  }

  function drawFacetedCrystal(x, y, s, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);

    // Matte-rich cyan-slate crystal facets (crisp geometry, not blinding white)
    ctx.fillStyle = "#0ea5e9";
    ctx.strokeStyle = "#082f49";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.25);
    ctx.lineTo(s * 0.82, -s * 0.15);
    ctx.lineTo(0, s * 1.15);
    ctx.lineTo(-s * 0.82, -s * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Left sunlit facet
    ctx.fillStyle = "#bae6fd";
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.25);
    ctx.lineTo(0, -s * 0.15);
    ctx.lineTo(-s * 0.82, -s * 0.15);
    ctx.closePath();
    ctx.fill();

    // Lower right deep sapphire facet
    ctx.fillStyle = "#0369a1";
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.15);
    ctx.lineTo(s * 0.82, -s * 0.15);
    ctx.lineTo(0, s * 1.15);
    ctx.closePath();
    ctx.fill();

    // Crisp facet ridge lines
    ctx.strokeStyle = "rgba(224, 242, 254, 0.78)";
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(-s * 0.82, -s * 0.15);
    ctx.lineTo(s * 0.82, -s * 0.15);
    ctx.moveTo(0, -s * 1.25);
    ctx.lineTo(0, s * 1.15);
    ctx.stroke();

    ctx.restore();
  }

  function drawHumaWards() {
    const sf = typeof treeScale === "function" ? treeScale() : 1;
    const base = layout.surfaceHeight - 2;
    const buildings = getAllSurfaceBuildings();

    // 1. Permanent braided turquoise-gold ribbon & tassels on each warded building
    buildings.forEach((b, idx) => {
      if (!b.obj.humaProtected) return;
      const bx = layout.gridLeft + b.obj.x * layout.tileW;
      const bandY = base - (b.kind === "spire" ? 13 : b.kind === "tree" ? 12 : 9) * sf;
      const halfW = (b.kind === "spire" ? 13 : b.kind === "tree" ? 8.5 : 10) * sf;
      const sway = Math.sin(synClock * 2.4 + idx * 1.7) * 1.8;

      ctx.save();
      ctx.lineCap = "round";

      // Dark backing outline so the cord reads crisply against stone/bark
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 3.4 * sf;
      ctx.beginPath();
      ctx.moveTo(bx - halfW, bandY);
      ctx.quadraticCurveTo(bx, bandY + 2.4 * sf, bx + halfW, bandY);
      ctx.stroke();

      // Braided turquoise ribbon strand
      ctx.strokeStyle = "#14b8a6";
      ctx.lineWidth = 1.9 * sf;
      ctx.beginPath();
      ctx.moveTo(bx - halfW, bandY);
      ctx.quadraticCurveTo(bx, bandY + 2.4 * sf, bx + halfW, bandY);
      ctx.stroke();

      // Interwoven antique-gold thread stitches
      ctx.strokeStyle = "#eab308";
      ctx.lineWidth = 1.1 * sf;
      ctx.setLineDash([2.5 * sf, 3.2 * sf]);
      ctx.beginPath();
      ctx.moveTo(bx - halfW, bandY);
      ctx.quadraticCurveTo(bx, bandY + 2.4 * sf, bx + halfW, bandY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Two tiny hanging feather tassels swaying in the breeze
      [-1, 1].forEach((side) => {
        const tx = bx + side * halfW * 0.45;
        const ty = bandY + 1.8 * sf;
        ctx.strokeStyle = "#0d9488";
        ctx.lineWidth = 1.0 * sf;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.quadraticCurveTo(tx + sway * 0.5, ty + 3.5 * sf, tx + sway, ty + 6.5 * sf);
        ctx.stroke();

        ctx.fillStyle = side < 0 ? "#2dd4bf" : "#fbbf24";
        ctx.beginPath();
        ctx.ellipse(tx + sway, ty + 7.2 * sf, 1.3 * sf, 2.2 * sf, sway * 0.08, 0, Math.PI * 2);
        ctx.fill();
      });

      // Miniature carved diamond clasp at center knot
      ctx.fillStyle = "#5eead4";
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(bx, bandY - 2.6 * sf);
      ctx.lineTo(bx + 2.6 * sf, bandY + 1.0 * sf);
      ctx.lineTo(bx, bandY + 4.4 * sf);
      ctx.lineTo(bx - 2.6 * sf, bandY + 1.0 * sf);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    });

    // 2. Active Royal Ribbon Cast arc from Huma's branch when binding a new building
    wardCasts.forEach((wc) => {
      const p = clamp(wc.t / wc.dur, 0, 1);
      const cx = (wc.sx + wc.tx) * 0.5;
      const cy = Math.min(wc.sy, wc.ty) - 34;
      ctx.save();
      ctx.lineCap = "round";
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.9;
      ctx.strokeStyle = "#14b8a6";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i <= 20; i++) {
        const u = (i / 20) * Math.min(1, p * 1.25);
        const iu = 1 - u;
        const px = iu * iu * wc.sx + 2 * iu * u * cx + u * u * wc.tx;
        const py = iu * iu * wc.sy + 2 * iu * u * cy + u * u * wc.ty + Math.sin(u * 14 - synClock * 9) * 3;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Leading turquoise feather tip
      const headU = Math.min(1, p * 1.25);
      const ih = 1 - headU;
      const hx = ih * ih * wc.sx + 2 * ih * headU * cx + headU * headU * wc.tx;
      const hy = ih * ih * wc.sy + 2 * ih * headU * cy + headU * headU * wc.ty;
      drawDetailedFeather(hx, hy, Math.atan2(wc.ty - wc.sy, wc.tx - wc.sx), 9, "#5eead4", "#0f766e", 0.95);
      ctx.restore();
    });

    // 3. Ward deflection weave when blocking a Witch-lock attempt
    wardDeflects.forEach((wd) => {
      const p = clamp(wd.t / wd.dur, 0, 1);
      const fade = 1 - p;
      ctx.save();
      ctx.translate(wd.x, wd.y);
      ctx.globalAlpha = fade;
      ctx.strokeStyle = "#2dd4bf";
      ctx.lineWidth = 2.0 * fade + 0.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12 + p * 22, 16 + p * 18, 0, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 4; i++) {
        const a = p * 4 + (i * Math.PI) / 2;
        drawDetailedFeather(Math.cos(a) * (10 + p * 18), Math.sin(a) * (12 + p * 14), a + 1.2, 7.5, "#5eead4", "#eab308", fade);
      }
      ctx.restore();
    });
  }

  function drawZharOwlWards() {
    const sf = typeof treeScale === "function" ? treeScale() : 1;
    const base = layout.surfaceHeight - 2;
    const buildings = getAllSurfaceBuildings().filter((b) => b.kind === "tree" || b.kind === "spire");

    // 1. Permanent braided crimson-gold Ember Cord (offset cleanly above Huma's turquoise cord)
    buildings.forEach((b, idx) => {
      if (!b.obj.zharOwlProtected) return;
      const bx = layout.gridLeft + b.obj.x * layout.tileW;
      const bandY = base - (b.kind === "spire" ? 21 : 19) * sf;
      const halfW = (b.kind === "spire" ? 11.5 : 7.8) * sf;
      const sway = Math.sin(synClock * 2.7 + idx * 1.9) * 1.6;

      ctx.save();
      ctx.lineCap = "round";

      ctx.strokeStyle = "#1c1917";
      ctx.lineWidth = 3.2 * sf;
      ctx.beginPath();
      ctx.moveTo(bx - halfW, bandY);
      ctx.quadraticCurveTo(bx, bandY + 2.0 * sf, bx + halfW, bandY);
      ctx.stroke();

      ctx.strokeStyle = "#dc2626";
      ctx.lineWidth = 1.8 * sf;
      ctx.beginPath();
      ctx.moveTo(bx - halfW, bandY);
      ctx.quadraticCurveTo(bx, bandY + 2.0 * sf, bx + halfW, bandY);
      ctx.stroke();

      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 1.0 * sf;
      ctx.setLineDash([2.2 * sf, 3.0 * sf]);
      ctx.beginPath();
      ctx.moveTo(bx - halfW, bandY);
      ctx.quadraticCurveTo(bx, bandY + 2.0 * sf, bx + halfW, bandY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Twin hanging crimson-amber firebird plume charms
      [-1, 1].forEach((side) => {
        const tx = bx + side * halfW * 0.52;
        const ty = bandY + 1.5 * sf;
        ctx.strokeStyle = "#991b1b";
        ctx.lineWidth = 0.9 * sf;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.quadraticCurveTo(tx + sway * 0.5, ty + 3.0 * sf, tx + sway, ty + 5.6 * sf);
        ctx.stroke();

        ctx.fillStyle = side < 0 ? "#f97316" : "#fde047";
        ctx.beginPath();
        ctx.ellipse(tx + sway, ty + 6.4 * sf, 1.2 * sf, 2.0 * sf, sway * 0.08, 0, Math.PI * 2);
        ctx.fill();
      });

      // Miniature sapphire-eyed flame clasp at center knot
      ctx.fillStyle = "#f59e0b";
      ctx.strokeStyle = "#1c1917";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(bx, bandY + 0.9 * sf, 2.4 * sf, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#0284c7";
      ctx.beginPath();
      ctx.arc(bx, bandY + 0.9 * sf, 1.0 * sf, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // 2. Ember ribbon cast arc when binding a Tree/Spire
    owlWardCasts.forEach((wc) => {
      const p = clamp(wc.t / wc.dur, 0, 1);
      const cx = (wc.sx + wc.tx) * 0.5;
      const cy = Math.min(wc.sy, wc.ty) - 34;
      ctx.save();
      ctx.lineCap = "round";
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.92;
      ctx.strokeStyle = "#ea580c";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i <= 20; i++) {
        const u = (i / 20) * Math.min(1, p * 1.25);
        const iu = 1 - u;
        const px = iu * iu * wc.sx + 2 * iu * u * cx + u * u * wc.tx;
        const py = iu * iu * wc.sy + 2 * iu * u * cy + u * u * wc.ty + Math.sin(u * 14 - synClock * 9) * 3;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      const headU = Math.min(1, p * 1.25);
      const ih = 1 - headU;
      const hx = ih * ih * wc.sx + 2 * ih * headU * cx + headU * headU * wc.tx;
      const hy = ih * ih * wc.sy + 2 * ih * headU * cy + headU * headU * wc.ty;
      drawDetailedFeather(hx, hy, Math.atan2(wc.ty - wc.sy, wc.tx - wc.sx), 9, "#f97316", "#fde047", 0.95);
      ctx.restore();
    });

    // 3. Deflection ring when blocking a Barn Owl feather lock
    owlWardDeflects.forEach((wd) => {
      const p = clamp(wd.t / wd.dur, 0, 1);
      const fade = 1 - p;
      ctx.save();
      ctx.translate(wd.x, wd.y);
      ctx.globalAlpha = fade;
      ctx.strokeStyle = "#ea580c";
      ctx.lineWidth = 2.0 * fade + 0.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12 + p * 22, 16 + p * 18, 0, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = p * 4 + (i * Math.PI) / 2;
        drawDetailedFeather(Math.cos(a) * (10 + p * 18), Math.sin(a) * (12 + p * 14), a + 1.2, 7.5, "#f97316", "#fde047", fade);
      }
      ctx.restore();
    });
  }

  function drawAlicantoRetrievers() {
    retrieverFlights.forEach((rf) => {
      ctx.save();
      ctx.lineCap = "round";

      // Fine twin silver-copper ribbon wake
      for (let i = 1; i < rf.trail.length; i++) {
        const p0 = rf.trail[i - 1];
        const p1 = rf.trail[i];
        const ratio = i / rf.trail.length;
        ctx.globalAlpha = ratio * 0.55;
        ctx.strokeStyle = i % 2 === 0 ? "#cbd5e1" : "#d97706";
        ctx.lineWidth = 1.0 + ratio * 1.6;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }

      // Crisp metallic gliding swoop silhouette
      const last = rf.trail.length >= 2 ? rf.trail[rf.trail.length - 2] : { x: rf.sx, y: rf.sy };
      const ang = Math.atan2(rf.y - last.y, rf.x - last.x);
      const wingSweep = Math.sin(synClock * 20) * 2.4;

      ctx.globalAlpha = 0.96;
      ctx.translate(rf.x, rf.y);
      ctx.rotate(ang);

      // Tapered metallic wings
      ctx.fillStyle = "#e2e8f0";
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(5, 0);
      ctx.quadraticCurveTo(-2, -9 - wingSweep, -8, -4 - wingSweep * 0.5);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-8, 4 + wingSweep * 0.5);
      ctx.quadraticCurveTo(-2, 9 + wingSweep, 5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Copper-gold wing ribs
      ctx.strokeStyle = "#d97706";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(1, 0);
      ctx.lineTo(-5, -4.5);
      ctx.moveTo(1, 0);
      ctx.lineTo(-5, 4.5);
      ctx.stroke();

      // Carried bundle on return leg
      if (rf.phase === "back") {
        ctx.fillStyle = rf.bundleCol || "#f59e0b";
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.roundRect(-2.5, 2.5, 4.6, 4.2, 1.2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    });
  }

  function drawCaladriusMercyFeathers() {
    mercyFeathers.forEach((mf) => {
      if (!mf.landed) {
        drawDetailedFeather(mf.x, mf.y, mf.rot, 12.5, "#fffbeb", "#d97706", 0.95);
      } else {
        const p = clamp(mf.t / 0.7, 0, 1);
        const fade = 1 - p;
        ctx.save();
        ctx.translate(mf.tx, mf.ty);
        ctx.globalAlpha = fade;

        // Crisp 4-petal laurel ring (detailed, matte gold/ivory)
        ctx.strokeStyle = "#d97706";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, 6 + p * 12, 0, Math.PI * 2);
        ctx.stroke();

        // Tiny clean healing cross rising at center
        ctx.fillStyle = "#fef3c7";
        ctx.strokeStyle = "#92400e";
        ctx.lineWidth = 0.7;
        const cy = -4 - p * 10;
        ctx.fillRect(-1.4, cy - 4, 2.8, 8);
        ctx.fillRect(-4, cy - 1.4, 8, 2.8);
        ctx.strokeRect(-1.4, cy - 4, 2.8, 8);

        ctx.restore();
      }
    });
  }

  function drawZharEverflameFx() {
    // 1. Delicate copper-crimson regen ticks on Trees/Spire
    regenTicks.forEach((rt) => {
      const p = clamp(rt.age / rt.maxAge, 0, 1);
      const fade = Math.sin(p * Math.PI);
      ctx.save();
      ctx.globalAlpha = fade * 0.85;
      ctx.translate(rt.x, rt.y);
      ctx.strokeStyle = "#ea580c";
      ctx.lineWidth = 1.25;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-2.6, 1.4);
      ctx.lineTo(0, -1.6);
      ctx.lineTo(2.6, 1.4);
      ctx.stroke();
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(0, 2.2, 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // 2. Fiery peacock-plume flare diving onto a Ferret
    zharFlares.forEach((fl) => {
      ctx.save();
      ctx.lineCap = "round";
      if (!fl.hit) {
        for (let i = 1; i < fl.trail.length; i++) {
          const p0 = fl.trail[i - 1];
          const p1 = fl.trail[i];
          const ratio = i / fl.trail.length;
          ctx.globalAlpha = ratio * 0.65;
          ctx.strokeStyle = i % 2 === 0 ? "#dc2626" : "#f59e0b";
          ctx.lineWidth = 1.2 + ratio * 2.2;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
        const prev = fl.trail.length >= 2 ? fl.trail[fl.trail.length - 2] : { x: fl.sx, y: fl.sy };
        const ang = Math.atan2(fl.y - prev.y, fl.x - prev.x);
        drawDetailedFeather(fl.x, fl.y, ang, 13, "#f97316", "#fde047", 0.96);
        // Signature Firebird sapphire eye-spot on plume tip
        ctx.fillStyle = "#0284c7";
        ctx.beginPath();
        ctx.arc(fl.x + Math.cos(ang) * 4, fl.y + Math.sin(ang) * 4, 1.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Soot ring & scattering crimson feathers at Ferret hole
        const p = clamp(fl.t / 0.7, 0, 1);
        const fade = 1 - p;
        ctx.translate(fl.tx, fl.ty);
        ctx.globalAlpha = fade * 0.85;
        ctx.strokeStyle = "#44403c";
        ctx.lineWidth = 2.0 * fade;
        ctx.beginPath();
        ctx.ellipse(0, 0, 8 + p * 20, 4 + p * 8, 0, 0, Math.PI * 2);
        ctx.stroke();

        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + p * 1.4;
          drawDetailedFeather(
            Math.cos(a) * (6 + p * 18),
            Math.sin(a) * (4 + p * 10) - p * 8,
            a,
            7.5,
            i % 2 === 0 ? "#ea580c" : "#f59e0b",
            "#7f1d1d",
            fade
          );
        }
      }
      ctx.restore();
    });

    // 3. Fleeing scared Ferret bolting off the prairie
    scaredFerrets.forEach((sf) => {
      const fade = clamp(1 - (sf.t / sf.dur) * 0.6, 0, 1);
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(sf.x, sf.y + Math.abs(Math.sin(sf.t * 24)) * -3);
      ctx.scale(sf.dir, 1);

      // Sleek fleeing ferret silhouette
      ctx.fillStyle = "#d6c3a5";
      ctx.strokeStyle = "#451a03";
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.ellipse(0, 0, 8.5, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Black mask & tail tip
      ctx.fillStyle = "#18181b";
      ctx.beginPath();
      ctx.ellipse(6, -0.5, 2.2, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#18181b";
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-7.5, 0);
      ctx.quadraticCurveTo(-13, -3, -15, -1);
      ctx.stroke();

      // Tiny trailing soot puff
      ctx.fillStyle = "rgba(68, 64, 60, 0.55)";
      ctx.beginPath();
      ctx.arc(-16 - Math.sin(sf.t * 20) * 2, -2, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawEquinoxBridge() {
    if (!state || state.view !== "burrow") return;
    const dragging = !!(state.sundialDrag || state.condenserDrag);
    const pair = getEquinoxPair(dragging);
    if (!pair) return;

    const sf = typeof treeScale === "function" ? treeScale() : 1;
    const base = layout.surfaceHeight - 2;
    const x1 = layout.gridLeft + pair.dxCol * layout.tileW;
    const y1 = base - 41 * sf;
    const x2 = layout.gridLeft + pair.cxCol * layout.tileW;
    const y2 = base - 43 * sf;
    const cx = (x1 + x2) * 0.5;
    const cy = Math.min(y1, y2) - 24 * sf;
    const t = state.time || 0;
    const active = !dragging && isTwilightSkyPhase();

    ctx.save();
    ctx.lineCap = "round";

    if (dragging) {
      ctx.strokeStyle = "rgba(253, 224, 71, 0.78)";
      ctx.lineWidth = 2.0 * sf;
      ctx.setLineDash([6, 5]);
      ctx.lineDashOffset = -t * 24;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(cx, cy, x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = "900 8.5px Nunito, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fde68a";
      ctx.fillText("🌅 EQUINOX BRIDGE READY", cx, cy - 4 * sf);
      ctx.restore();
      return;
    }

    if (!active) {
      ctx.globalAlpha = 0.22;
      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 1.2 * sf;
      ctx.setLineDash([4, 7]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(cx, cy, x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      return;
    }

    const pulse = 0.8 + 0.2 * Math.sin(t * 3.4);
    const arcGrad = ctx.createLinearGradient(x1, y1, x2, y2);
    arcGrad.addColorStop(0, "#fbbf24");
    arcGrad.addColorStop(0.5, "#f5d0fe");
    arcGrad.addColorStop(1, "#67e8f9");

    ctx.globalAlpha = (0.24 + equinoxFlash * 0.2) * pulse;
    ctx.strokeStyle = arcGrad;
    ctx.lineWidth = 7.0 * sf;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();

    ctx.globalAlpha = 0.9 * pulse;
    ctx.strokeStyle = arcGrad;
    ctx.lineWidth = 2.0 * sf;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();

    for (let i = 0; i < 4; i++) {
      const u = (t * 0.45 + i * 0.25) % 1;
      const iu = 1 - u;
      const ox = iu * iu * x1 + 2 * iu * u * cx + u * u * x2;
      const oy = iu * iu * y1 + 2 * iu * u * cy + u * u * y2;
      ctx.globalAlpha = Math.sin(u * Math.PI) * 0.9;
      ctx.fillStyle = i % 2 === 0 ? "#fef08a" : "#a5f3fc";
      ctx.beginPath();
      ctx.arc(ox, oy, 2.0 * sf, 0, Math.PI * 2);
      ctx.fill();
    }

    const midX = 0.25 * x1 + 0.5 * cx + 0.25 * x2;
    const midY = 0.25 * y1 + 0.5 * cy + 0.25 * y2;
    const prog = getEquinoxGoldProgress();

    ctx.globalAlpha = 1;
    ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
    ctx.beginPath();
    ctx.arc(midX, midY, 6.2 * sf, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(254, 240, 138, 0.25)";
    ctx.lineWidth = 1.6 * sf;
    ctx.beginPath();
    ctx.arc(midX, midY, 6.2 * sf, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 1.8 * sf;
    ctx.beginPath();
    ctx.arc(midX, midY, 6.2 * sf, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
    ctx.stroke();

    ctx.fillStyle = equinoxFlash > 0 ? "#ffffff" : "#fde047";
    ctx.beginPath();
    ctx.arc(midX, midY, (2.0 + equinoxFlash * 1.4) * sf, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawRoostAuras() {
    if (!state || state.view !== "burrow") return;

    // Permanent Huma & Zhar-ptitsa Wards + all active passive visuals draw even while birds fly
    drawHumaWards();
    drawZharOwlWards();
    drawAlicantoRetrievers();
    drawCaladriusMercyFeathers();
    drawZharEverflameFx();

    // Subtle drifting down-feathers near occupied perches
    branchFeathers.forEach((bf) => {
      const fade = Math.sin(clamp(bf.age / bf.dur, 0, 1) * Math.PI);
      drawDetailedFeather(bf.x, bf.y, bf.rot, 6.2, bf.col, bf.accent, fade * 0.72);
    });

    // Popping Crown of the Roost distilled diamond animation (drifts down into open sky)
    crownPops.forEach((cp) => {
      const p = clamp(cp.age / cp.dur, 0, 1);
      const ease = 1 - Math.pow(1 - p, 2.4);
      const y = cp.y + ease * 26;
      const fade = p > 0.7 ? (1 - p) / 0.3 : 1;
      drawFacetedCrystal(cp.x, y, 5.2 + Math.sin(p * Math.PI) * 1.4, fade);

      // Delicate etched tick marks around the popped gem
      ctx.save();
      ctx.globalAlpha = fade * 0.75;
      ctx.strokeStyle = "#bae6fd";
      ctx.lineWidth = 0.9;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const r0 = 7 + ease * 3;
        const r1 = 10 + ease * 5;
        ctx.beginPath();
        ctx.moveTo(cp.x + Math.cos(a) * r0, y + Math.sin(a) * r0);
        ctx.lineTo(cp.x + Math.cos(a) * r1, y + Math.sin(a) * r1);
        ctx.stroke();
      }
      ctx.restore();
    });

    const av = state.avianSystem;
    if (!av || typeof av.roostCol !== "number" || av.roostCol < 0 || av.roostCol >= COLS) return;
    if (av.fusion && av.fusion.active) return;

    // 4-Bird Capstone: Carved Center-Rod Bezel & Growing Crystal Bud (+1💎/60s)
    if (isCrownOfRoostActive() && !av.roostDrag) {
      const width = Math.max(88, Math.min(112, layout.tileW * 2.55));
      const x = Math.max(width * 0.5 + 10, layout.width - width * 0.5 - 14);
      const ry = 50;
      const prog = getCrownProgress();

      ctx.save();
      // Carved dark-bark & antique-brass socket embedded into the trunk heartwood
      ctx.fillStyle = "#1c1917";
      ctx.strokeStyle = "#b45309";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(x, ry, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Thin etched progress arc (60s fill)
      ctx.strokeStyle = "rgba(186, 230, 253, 0.22)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, ry, 5.6, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(x, ry, 5.6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
      ctx.stroke();

      // Growing faceted diamond bud inside the trunk bezel
      const budSize = 1.6 + prog * 3.1;
      drawFacetedCrystal(x, ry, budSize, 0.55 + prog * 0.45);
      ctx.restore();
    }
  }

  window.isRoostAuraActive = isRoostAuraActive;
  window.getRoostAuraInfo = getRoostAuraInfo;
  window.getActiveRoostAuraList = getActiveRoostAuraList;
  window.isCrownOfRoostActive = isCrownOfRoostActive;
  window.getCrownProgress = getCrownProgress;
  window.getCaladriusMoonCostMult = getCaladriusMoonCostMult;
  window.getHumaLarderSafeSec = getHumaLarderSafeSec;
  window.getHumaHearthCooldown = getHumaHearthCooldown;
  window.isBuildingHumaProtected = isBuildingHumaProtected;
  window.canWitchLockBuilding = canWitchLockBuilding;
  window.notifyRoyalWardDeflect = triggerWardDeflect;
  window.isBuildingOwlProtected = isBuildingOwlProtected;
  window.canOwlLockBuilding = canOwlLockBuilding;
  window.notifyOwlWardDeflect = triggerOwlWardDeflect;
  window.getProtectedStructuresForBird = getProtectedStructuresForBird;
  window.applyAlicantoGoldBonus = applyAlicantoGoldBonus;
  window.getCaladriusSickLife = getCaladriusSickLife;
  window.getCaladriusHealMult = getCaladriusHealMult;
  window.getHumaFoundCost = getHumaFoundCost;
  window.getHumaTownGrowthMult = getHumaTownGrowthMult;
  window.getZharDrainMult = getZharDrainMult;
  window.getZharRechargeMult = getZharRechargeMult;
  window.isTwilightSkyPhase = isTwilightSkyPhase;
  window.isEquinoxBridgePaired = isEquinoxBridgePaired;
  window.isEquinoxBridgeActive = isEquinoxBridgeActive;
  window.getEquinoxCondenserRateMult = getEquinoxCondenserRateMult;
  window.getEquinoxGoldProgress = getEquinoxGoldProgress;
  window.updateSurfaceSynergies = updateSurfaceSynergies;
  window.drawEquinoxBridge = drawEquinoxBridge;
  window.drawRoostAuras = drawRoostAuras;
})();