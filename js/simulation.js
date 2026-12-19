// ============================================================================
// 6. MAIN SIMULATION LOOP
// ============================================================================
function updateTownPopulation() {
  let total = state.dogs.length;
  for (let r = 0; r < state.townRows; r++) {
    for (let c = 0; c < state.townCols; c++) {
      if (state.townGrid[r][c].verified) {
        total += Math.floor(state.townGrid[r][c].pop);
      }
    }
  }
  state.townPopulation = total;
  if (state.townPopulation >= TOWN_GOAL) {
    const reached = TOWN_GOAL;
    TOWN_GOAL = Math.round((TOWN_GOAL * 2.2) / 500) * 500;
    state.food += 15;
    state.dirt += 6;
    gain(40, 20);
    for (let r = 0; r < state.townRows; r++) {
      for (let c = 0; c < state.townCols; c++) {
        const cell = state.townGrid[r][c];
        if (!cell.hasMound && Math.random() < 0.3) {
          cell.hasMound = true;
          cell.pop = 18 + Math.floor(Math.random() * 24 * (state.era || 1));
        }
      }
    }
    sfx.playMilestone();
    toast(
      `🏆 Town Milestone ${reached.toLocaleString()} reached! (+15🌾, +6🧱, +20🪙). Next target: ${TOWN_GOAL.toLocaleString()}.`,
    );
  }
}

function updateParticlesAndAmbient(dt) {
  state.particles.forEach((pt) => {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 155 * dt;
    pt.life -= dt;
  });
  state.particles = state.particles.filter((pt) => pt.life > 0);

  state.ambientMotes.forEach((m) => {
    m.x += m.speed * dt;
    m.phase += dt * 2.4;
    if (m.x > 1.04) m.x = -0.04;
  });
}
function getSkyTime() {
  if (!state) return 0;
  return (state.time || 0) + (state.skyTimeOffset || 0);
}

function jumpSkyToNight() {
  if (!state) return;
  const cur = getSkyTime();
  const pos = ((cur % 283) + 283) % 283;
  const NIGHT_START = 214.5; // deep Night immediately (Moon & Condenser active right away)
  const delta = pos < 205 ? (NIGHT_START - pos) : (283 - pos + NIGHT_START);
  state.skyTimeOffset = (state.skyTimeOffset || 0) + delta;
  if (state.sanctuary) {
    state.sanctuary.nextAt = Math.max(
      state.sanctuary.nextAt || 0,
      (state.time || 0) + (283 - NIGHT_START) + 0.5
    );
  }
}

function isNightLockedPhase() {
  if (!state) return false;
  return (getSkyTime() % 283) >= 205;
}

function secondsLeftInNight() {
  if (!isNightLockedPhase()) return 0;
  return Math.max(0, 283 - (getSkyTime() % 283));
}

function update(dt) {
  if (!state || !state.running || state.paused) return;

  updateParticlesAndAmbient(dt);

  if (state.tutorial && state.tutorial.active) {
    if (
      state.bernoulliActive &&
      state.entrances.filter((e) => !e.plugged).length >= 2
    ) {
      if (Math.random() < dt * 8) {
        const sorted = state.entrances
          .filter((e) => !e.plugged)
          .sort((a, b) => a.level - b.level);
        state.airParticles.push({
          progress: 0,
          fromCol: sorted[0].col,
          toCol: sorted[sorted.length - 1].col,
        });
      }
      state.airParticles.forEach((p) => {
        p.progress += dt * 0.65;
      });
      state.airParticles = state.airParticles.filter((p) => p.progress < 1);
    }

    state.predators.forEach((p) => {
      p.walkPhase += dt * (p.purpleBurn ? 3.2 : p.scared ? 14 : 6);
      if (p.scared) {
        p.x += p.vx * dt;
      }
    });
    state.predators = state.predators.filter(
      (p) => p.x > -90 && p.x < layout.width + 90,
    );

    const tutEntrances =
      state.entrances.length > 0 ? state.entrances : [{ col: 6, level: 1 }];
    state.dogs.forEach((dog) => {
      if (dog.role === "sentinel") {
        const bestEnt = [...tutEntrances].sort(
          (a, b) => b.level - a.level,
        )[0] || { col: 6, level: 1 };
        dog.x += (bestEnt.col + 0.5 - dog.x) * Math.min(1, dt * 4);
        dog.y = -0.15 - bestEnt.level * 0.14;
        return;
      }
      if (dog.hideTimer > 0) {
        dog.state = "hiding";
        const ent = tutEntrances.reduce(
          (best, e) =>
            Math.abs(e.col + 0.5 - dog.x) < Math.abs(best.col + 0.5 - dog.x)
              ? e
              : best,
          tutEntrances[0],
        );
        dog.x += (ent.col + 0.5 - dog.x) * Math.min(1, dt * 4.5);
        dog.y += (2.5 - dog.y) * Math.min(1, dt * 4.5);
      } else {
        dog.state = "foraging";
        dog.y += (-0.1 - dog.y) * Math.min(1, dt * 3);
      }
    });

    state.sonarRings.forEach((r) => {
      r.radius += dt * 240;
      r.alpha = Math.max(0, 1 - r.radius / r.maxRadius);
    });
    state.sonarRings = state.sonarRings.filter((r) => r.alpha > 0.02);
    updateArrows(dt);

    state.townRipples.forEach((r) => {
      r.radius += dt * 190;
      r.alpha = Math.max(0, 1 - r.radius / r.maxRadius);
    });
    state.townRipples = state.townRipples.filter((r) => r.alpha > 0.02);

    for (let r = 0; r < state.townRows; r++) {
      for (let c = 0; c < state.townCols; c++) {
        const cell = state.townGrid[r][c];
        if (cell.teethAnim > 0)
          cell.teethAnim = Math.max(0, cell.teethAnim - dt);
      }
    }

    if (typeof updateRoomSynergies === "function") updateRoomSynergies(dt);
  if (typeof updateEraExclusives === "function") updateEraExclusives(dt);
  if (typeof updateMythicChildren === "function") updateMythicChildren(dt);
    if (typeof updateFerret === "function") updateFerret(dt);
    if (typeof updateEraExclusives === "function") updateEraExclusives(dt);

    state.popups.forEach((pop) => {
      pop.y -= dt * 26;
      pop.life -= dt;
    });
    state.popups = state.popups.filter((pop) => pop.life > 0);
    return;
  }

  state.time += dt;
  const pace = getPace(state.time);
  const hdt = dt * pace;
  state.pace = pace;
  const stageMarks = [
    [300, "⏱️ The prairie is waking up. Things start to speed up."],
    [360, "⏱️ Minute 6: storms and predators pick up the pace."],
    [540, "⏱️ Minute 9: the prairie moves at full speed."],
    [900, "⏱️ Minute 15: a harsh season. Everything is faster now."],
  ];
  stageMarks.forEach(([t, msg], i) => {
    if (state.time >= t && (state.paceStage || 0) <= i) {
      state.paceStage = i + 1;
      toast(msg);
    }
  });
  if ((state.era || 1) >= 3) updateSanctuary(dt);
  const rooms = getRoomCounts(false);
  const entrances = state.entrances;

  // 1. Grass Growth (faster during Purple Dome, 2x near Magical Trees, frozen during Winter Sky)
  const winterOn = typeof isWinterSkyActive === "function" && isWinterSkyActive();
  const winterGrassMult = typeof getWinterGrassMult === "function" ? getWinterGrassMult() : 1;
  const baseGrassMult = (sanctuaryProtecting() ? 8 : 1) * winterGrassMult;
  for (let c = 0; c < COLS; c++) {
    if (!entrances.some((e) => e.col === c)) {
      const colCenter = layout.gridLeft + (c + 0.5) * layout.tileW;
      const treeGrassCols = typeof hasDecree === "function" && hasDecree("verdant_canopy") ? 5 : 3;
      const nearTree = (state.trees || []).some(
        (t) =>
          Math.abs(layout.gridLeft + t.x * layout.tileW - colCenter) <=
          layout.tileW * treeGrassCols,
      );
      const colMult = baseGrassMult * (nearTree ? 2 : 1);
      state.grass[c].height = Math.min(
        1,
        state.grass[c].height + dt * 0.014 * colMult,
      );
    } else {
      state.grass[c].height = 0.08;
    }
  }

  // 2. Weather & Tiered Flood Physics (with Sump Catch-Basins)
  const halloweenOn = typeof isHalloweenSkyActive === "function" && isHalloweenSkyActive();
  const starfallOn = typeof isStarfallSkyActive === "function" && isStarfallSkyActive();
  if (
    !(state.sanctuary && state.sanctuary.left > 0 && !state.isStorm) &&
    !(halloweenOn && !state.isStorm) &&
    !(winterOn && !state.isStorm) &&
    !(starfallOn && !state.isStorm)
  )
    state.weatherTimer -= hdt;
  if (state.weatherTimer <= 0) {
    if (!state.isStorm && isNightLockedPhase()) {
      // Let Night finish its full duration before a storm can begin
      state.weatherTimer = secondsLeftInNight() + 1;
    } else {
      state.isStorm = !state.isStorm;
      state.weatherTimer = state.isStorm
        ? 14 + Math.min(10, state.day * 0.25)
        : Math.max(24, 42 - state.day * 0.4);
      if (state.isStorm) {
        addPopup(
          "⛈️ Prairie Rainstorm! Pack Lv.3 Craters or Mud-Plug vents!",
          layout.width * 0.5,
          65,
          "#93c5fd",
        );
        toast(
          "⛈️ Storm! Press B or tap 🏠 Shelter so pups use dry tunnel tiles (10/tile).",
          5500,
        );
      } else {
        state.stats.storms += 1;
        state.dogs.forEach((d) => {
          if (d && d.role !== "sentinel") d.stormsSurvived = (d.stormsSurvived || 0) + 1;
        });
        gain(10, 2);
        const siltGain = scaled(2);
        state.dirt += siltGain;
        addPopup(`🧱 Storm cleared! +${siltGain}🧱 washed-in dirt`, layout.width * 0.5, 86, "#fcd34d");
        const hadPlugged = state.entrances.some((e) => e.plugged);
        state.entrances.forEach((e) => {
          e.plugged = false;
        });
        recalculateAirflow();
        if (!state.sealed) {
          state.dogs.forEach((d) => {
            if (d.role === "forager" && !d.healing) d.hideTimer = 0;
          });
        }
        if (hadPlugged) {
          addPopup(
            "☀️ Sun is back! Pups emerge to forage",
            layout.width * 0.5,
            65,
            "#fde047",
          );
        }
      }
    }
  }

  const sumpCount = getSumpCount();
  const aqOpen = typeof getOpenAquiferCount === "function" ? getOpenAquiferCount() : 0;
  const aqDrainMult = typeof getAquiferDrainMult === "function" ? getAquiferDrainMult() : 1;
  if (state.isStorm) {
    let totalLeak = 0;
    entrances.forEach((e) => {
      if (e.plugged || e.level >= 3) return;
      if (e.level === 0) totalLeak += 4.6;
      else if (e.level === 1) totalLeak += 1.15;
      else if (e.level === 2) totalLeak += 0.45;
    });
    totalLeak += aqOpen * 0.85;

    if (totalLeak > 0) {
      const sumpBuffer = 1 / (1 + sumpCount * 0.08);
      const dialMult = typeof getSundialFloodMult === "function" ? getSundialFloodMult() : 1;
      state.floodLevel = Math.min(
        100,
        state.floodLevel + hdt * totalLeak * sumpBuffer * dialMult,
      );
    } else {
      state.floodLevel = Math.max(
        0,
        state.floodLevel - dt * (3.2 + sumpCount * 0.4) * aqDrainMult,
      );
    }
  } else {
    state.floodLevel = Math.max(
      0,
      state.floodLevel - dt * (5.5 + sumpCount * 0.65) * aqDrainMult,
    );
  }

  if (state.floodLevel > 4)
    hint(
      "leak",
      "💧 Water is leaking in! Low mounds leak fastest and Lv.3 craters keep rain out entirely. (Codex 📚 has details)",
    );
  if (state.floodLevel > 25)
    hint(
      "rising",
      "🌊 Water is rising: pups and diggers retreat to dry tunnels, and diggers stop working in wet rows.",
    );
  const totalRooms = getRoomCounts(true);
  if (
    totalRooms.nursery +
      totalRooms.toilet +
      totalRooms.hospital >
    rooms.nursery + rooms.toilet + rooms.listen + rooms.hospital
  ) {
    hint(
      "roomflood",
      "🚨 A room is flooded and offline: no births, cleaning, healing or warnings from it until the water drains.",
    );
  }
  if (state.floodLevel > 70)
    hint(
      "critical",
      "⚠️ Critical flooding! At 100% the colony drowns. Mud-Plug vents now (Dig tool on the mound).",
    );
  if (state.floodLevel > 25) state.hadFlood = true;
  if (state.hadFlood && !state.isStorm && state.floodLevel < 12) {
    state.hadFlood = false;
    hint(
      "drain",
      "💦 Water is draining. Empty tunnels in the bottom two rows act as sumps that slow flooding and speed this up.",
    );
  }
  if (state.isStorm && entrances.some((e) => e.plugged))
    hint(
      "plug",
      "🪨 Plugged vents stop airflow, so oxygen will fall. Unplug when the sun returns (it happens automatically).",
    );

  // 3. Oxygen & Bernoulli Airflow
  const hO2Gain = typeof getHalloweenO2GainMult === "function" ? getHalloweenO2GainMult() : 1;
  const hO2Drain = typeof getHalloweenO2DrainMult === "function" ? getHalloweenO2DrainMult() : 1;
  if (state.bernoulliActive) {
    state.oxygen = Math.min(100, state.oxygen + dt * 11 * hO2Gain);
    const openEnts = entrances.filter((e) => !e.plugged);
    if (Math.random() < dt * 8 && openEnts.length >= 2) {
      const sorted = [...openEnts].sort((a, b) => a.level - b.level);
      state.airParticles.push({
        progress: 0,
        fromCol: sorted[0].col,
        toCol: sorted[sorted.length - 1].col,
      });
    }
  } else {
    const activeMoss = rooms.mossEff || 0;
    const lv2Moss = typeof getLv2RoomCount === "function" ? getLv2RoomCount("moss") : 0;
    const drainMult = lv2Moss > 0 ? 0.55 : activeMoss > 0 ? 0.65 : 1;
    const mossTrickle = activeMoss * 1.5 + lv2Moss * 0.7;
    const sootDrain = typeof getEraSootO2Drain === "function" ? getEraSootO2Drain() : 0;
    state.oxygen = Math.max(
      0,
      Math.min(100, state.oxygen - hdt * (1.15 + sootDrain) * drainMult * hO2Drain + dt * mossTrickle),
    );
  }

  state.o2WarnCd = Math.max(0, (state.o2WarnCd || 0) - dt);
  if (state.oxygen <= 45 && !state.bernoulliActive) {
    const critical = state.oxygen <= 20;
    if (state.o2WarnCd <= 0) {
      state.o2WarnCd = critical ? 7 : 14;
      const openEnts = entrances.filter((e) => !e.plugged);
      let fix;
      if (entrances.some((e) => e.plugged))
        fix =
          "A vent is mud-plugged: unplug it (Dig tool on the mound) once the rain stops.";
      else if (openEnts.length < 2)
        fix =
          "Dig a 2nd exit on the surface, then shape one mound to Lv.1 and the other to Lv.3.";
      else
        fix =
          "Make two open exits differ by 2+ levels: pack one mound to Lv.3 (Pack D) and flatten another to Lv.1 (Flat S).";
      toast(
        `${critical ? "🚨 OXYGEN CRITICAL" : "⚠️ Oxygen low"} (${Math.round(state.oxygen)}%): at 0% the colony suffocates and the game ends! ${fix}`,
        7500,
      );
      addPopup(
        critical ? "🚨 O₂ CRITICAL!" : "⚠️ O₂ low",
        layout.width * 0.5,
        layout.surfaceHeight - 30,
        critical ? "#fca5a5" : "#fde68a",
      );
    }
  } else if (state.oxygen > 55 || state.bernoulliActive) {
    state.o2WarnCd = 0;
  }

  state.airParticles.forEach((p) => {
    p.progress += dt * 0.65;
  });
  state.airParticles = state.airParticles.filter((p) => p.progress < 1);

  // 4. Hygiene (Toilet Coverage Cap + Nursery Waste), Compost & Coterie Growth
  const toiletCap = rooms.toiletEff * TOILET_PUP_CAP + (typeof getLv2RoomCount === "function" ? getLv2RoomCount("toilet") * 6 : 0);
  const nurseryWaste = rooms.nurseryEff * 0.25;
  if (toiletCap >= state.dogs.length && rooms.toiletEff > 0) {
    state.hygiene = Math.min(
      100,
      state.hygiene + dt * (5.5 * rooms.toiletEff - nurseryWaste * 0.35),
    );
  } else if (rooms.toiletEff > 0) {
    const uncoveredPups = Math.max(0, state.dogs.length - toiletCap);
    state.hygiene = Math.max(
      20,
      state.hygiene +
        dt *
          (2.0 * rooms.toiletEff - uncoveredPups * 0.22 - nurseryWaste * 0.4),
    );
  } else if (state.dogs.length > 3) {
    state.hygiene = Math.max(
      20,
      state.hygiene -
        dt * (0.65 * (state.dogs.length - 3) + nurseryWaste * 0.4),
    );
  }

  // Clean Toilets periodically compost waste into bonus food
  if (rooms.toiletEff > 0 && state.hygiene >= 95) {
    state.compostTimer = (state.compostTimer || 0) + dt;
    if (state.compostTimer >= 20) {
      state.compostTimer = 0;
      const compostGain = Math.max(1, Math.round(2 * rooms.toiletEff * FOOD_INCOME_MULT));
      const dirtCompost = Math.max(1, Math.round(rooms.toiletEff));
      state.food += compostGain;
      state.dirt += dirtCompost;
      addPopup(
        `♻️ Toilet Compost +${compostGain}🌾 +${dirtCompost}🧱`,
        layout.width * 0.5,
        layout.gridTop + 26,
        "#6ee7b7",
      );
    }
  } else {
    state.compostTimer = 0;
  }

  state.hungerTimer += dt;
  if (state.hungerTimer >= 18) {
    state.hungerTimer = 0;
    if (!sanctuaryProtecting() && !halloweenOn && !winterOn) {
      const consumption = Math.max(1, Math.floor(state.dogs.length * 0.25));
      state.food = Math.max(0, state.food - consumption);
    }
  }

  const maxPop = getMaxCoterieCapacity();
  if (rooms.nursery === 0 && state.dogs.length < maxPop && state.food >= 14) {
    state.nurseryHintCd = (state.nurseryHintCd || 0) - dt;
    if (state.nurseryHintCd <= 0) {
      state.nurseryHintCd = 60;
      toast("🪺 No pups without a Nursery! Dig 2m+ deep and build one (F).");
    }
  }
  let birthStatus = "";
  if (rooms.nursery === 0) birthStatus = "needs a Nursery";
  else if (state.dogs.length >= maxPop)
    birthStatus = "colony full: build more nurseries";
  else if (state.food < 14) birthStatus = "needs 14+ food";
  else if (state.oxygen <= 30) birthStatus = "air too stale: open a 2nd exit";
  else if (state.hygiene <= 40) birthStatus = "too dirty: build a Toilet";
  state.birthStatus = birthStatus;
  if (birthStatus && rooms.nursery > 0) {
    state.birthHintCd = (state.birthHintCd || 0) - dt;
    if (state.birthHintCd <= 0) {
      state.birthHintCd = 40;
      toast(`🍼 No pups right now: ${birthStatus}.`, 5000);
    }
  }
  // Calm, steady nursery growth (at most 1 pup per cycle)
  if (
    rooms.nurseryEff > 0 &&
    state.dogs.length < maxPop &&
    state.food >= 16 &&
    state.oxygen > 30 &&
    state.hygiene > 40
  ) {
    const nurseryPace = 0.5 + Math.min(4, rooms.nurseryEff) * 0.3;
    const winterBirthMult = typeof getWinterBirthMult === "function" ? getWinterBirthMult() : 1;
    const breedDur = typeof getNurseryBreedDuration === "function" ? getNurseryBreedDuration() : 20;
    state.breedTimer += dt * nurseryPace * winterBirthMult;
    if (state.breedTimer >= breedDur) {
      state.breedTimer = 0;
      state.food -= cc(6);
      spawnPrairieDog("forager");
      const rainImmSec = typeof getNewbornRainImmunitySec === "function" ? getNewbornRainImmunitySec() : 0;
      const newborn = state.dogs[state.dogs.length - 1];
      if (newborn && rainImmSec > 0) {
        newborn.rainImmune = rainImmSec;
      }
      state.stats.births += 1;
      gain(8, 0);
      sfx.playBuild();
      addPopup(
        rainImmSec > 0
          ? `🍯 Well-Fed Pup Born! (${rainImmSec}s rain immunity)`
          : "🐹 New Pup Born in Nursery!",
        layout.width * 0.5,
        layout.gridTop + 50,
        "#fde047",
      );
    }
  }

  // 5. Prairie Dog AI + 10-Pup-Per-Tile Tunnel Capacity & Overflow
  const speedMult =
    (0.65 + (state.oxygen / 100) * 0.35) * (0.7 + (state.hygiene / 100) * 0.3);
  const waterRowStart = ROWS - (state.floodLevel / 100) * ROWS;
  const dryFloorRow =
    state.floodLevel > 4 ? Math.max(0.45, waterRowStart - 0.75) : ROWS - 0.5;

  const dryTiles = getDryTunnelTiles();
  const tileLoad = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
  const tileBuckets = new Map();
  dryTiles.forEach((t) => tileBuckets.set(`${t.r},${t.c}`, []));

  const activePredatorNow = state.predators.some((p) => !p.scared);
  const hidingForagers = state.dogs.filter((d) => {
    if (d.role !== "forager") return false;
    if (state.sealed && d.lock === "in") d.hideTimer = 9999;
    if (state.sealed && d.lock === "out") d.hideTimer = 0;
    if (
      !state.sealed &&
      !d.healing &&
      !state.isStorm &&
      !activePredatorNow &&
      d.hideTimer > 3.5
    ) {
      d.hideTimer = 3.5;
    }
    if (d.hideTimer > 0) d.hideTimer = Math.max(0, d.hideTimer - dt);
    if (d.hideTimer <= 0) {
      if (d.state === "hiding") d.state = "foraging";
      if (!d.sick) d.healing = false;
      d.assignedTile = null;
      d.targetHideX = undefined;
      d.targetHideY = undefined;
    }
    return d.hideTimer > 0;
  });

  // Assign hiding foragers to dry tunnel tiles (max 10 pups per tile)
  hidingForagers.forEach((dog) => {
    if (state.sealed && dog.lock === "out") {
      dog.state = "foraging";
      dog.overflowed = false;
      return;
    }
    let chosen = null;
    if (dog.assignedTile && isTileOccupiedByRoom(dog.assignedTile.r, dog.assignedTile.c)) {
      dog.assignedTile = null;
    }
    if (dog.assignedTile) {
      const match = dryTiles.find(
        (t) =>
          t.r === dog.assignedTile.r &&
          t.c === dog.assignedTile.c &&
          t.load < TILE_PUP_CAP,
      );
      if (match) chosen = match;
    }
    if (!chosen) {
      const avail = dryTiles.filter((t) => t.load < TILE_PUP_CAP);
      if (avail.length > 0) {
        avail.sort(
          (a, b) =>
            a.load - b.load || Math.abs(a.x - dog.x) - Math.abs(b.x - dog.x),
        );
        chosen = avail[0];
      }
    }
    if (chosen) {
      chosen.load += 1;
      dog.assignedTile = { r: chosen.r, c: chosen.c };
      dog.state = "hiding";
      dog.overflowed = false;
      tileBuckets.get(`${chosen.r},${chosen.c}`)?.push(dog);
    } else {
      // Not enough dry tunnel tiles remaining: forced outside at the entrance
      dog.assignedTile = null;
      dog.state = "foraging";
      dog.hideTimer = 0;
      dog.overflowed = true;
    }
  });

  // Spread pups neatly around their assigned tunnel tile center
  tileBuckets.forEach((group, key) => {
    const [rStr, cStr] = key.split(",");
    const r = Number(rStr),
      c = Number(cStr);
    tileLoad[r][c] = group.length;
    group.forEach((dog, idx) => {
      const jitterX = ((idx % 4) - 1.5) * 0.16;
      const jitterY = (Math.floor(idx / 4) - 0.5) * 0.16;
      dog.targetHideX = c + 0.5 + jitterX;
      dog.targetHideY = r + 0.5 + jitterY;
    });
  });
  state.tileLoad = tileLoad;

  const overflowCount = hidingForagers.filter((d) => d.overflowed).length;
  state.overflowWarnCd = Math.max(0, (state.overflowWarnCd || 0) - dt);
  if (overflowCount > 0 && state.overflowWarnCd <= 0) {
    state.overflowWarnCd = 10;
    toast(
      `⚠️ Tunnel capacity full (${TILE_PUP_CAP}/tile)! ${overflowCount} pup${overflowCount > 1 ? "s" : ""} forced outside—dig more dry tunnels!`,
      5500,
    );
    addPopup(
      `⚠️ ${overflowCount} outside (tunnels full!)`,
      layout.width * 0.5,
      layout.surfaceHeight - 36,
      "#fca5a5",
    );
  }

  state.dogs.forEach((dog) => {
    if (dog.role === "sentinel") {
      const bestEnt = [...entrances].sort((a, b) => b.level - a.level)[0] || {
        col: 6,
        level: 1,
      };
      dog.x += (bestEnt.col + 0.5 - dog.x) * Math.min(1, dt * 4);
      dog.y = -0.15 - bestEnt.level * 0.14;
      return;
    }

    dog.ageSec = (dog.ageSec || 0) + dt;
    if (dog.vetPromoFx > 0) dog.vetPromoFx = Math.max(0, dog.vetPromoFx - dt);
    if (!dog.isVeteran && (dog.ageSec >= 120 || (dog.stormsSurvived || 0) >= 2)) {
      if (typeof promoteToVeteran === "function") promoteToVeteran(dog);
    }

    if (dog.role === "digger") {
      if (state.floodLevel > 8 && dog.y > dryFloorRow) {
        dog.y += (dryFloorRow - dog.y) * Math.min(1, dt * 5);
      }
      dog.biteTimer -= dt;
      if (dog.biteTimer <= 0) {
        dog.biteTimer = 3.2 / (speedMult * (dog.isVeteran ? 1.2 : 1));
        const candidates = [];
        for (let r = 2; r < ROWS; r++) {
          if (state.floodLevel > 25 && r + 0.5 >= waterRowStart) continue;
          for (let c = 1; c < COLS - 1; c++) {
            if (
              state.grid[r][c] === 0 &&
              hasAdjacentTunnel(r, c) &&
              !(typeof isUnrevealedAquifer === "function" && isUnrevealedAquifer(r, c))
            ) {
              candidates.push({ r, c });
            }
          }
        }
        if (candidates.length > 0) {
          const pick =
            candidates[Math.floor(Math.random() * candidates.length)];
          state.grid[pick.r][pick.c] = 1;
          if (typeof revealSubterraneanPocketAt === "function") {
            revealSubterraneanPocketAt(pick.r, pick.c);
          }
          state.dirt += scaled(2);
          dog.x = pick.c + 0.5;
          dog.y = pick.r + 0.5;
          if (state.view === "burrow") sfx.playDig();
        } else {
          // Burrow fully dug: diggers still scrape & reinforce walls for +1 dirt
          state.dirt += scaled(1);
        }
      }
      return;
    }

    if (
      dog.state === "hiding" &&
      dog.hideTimer > 0 &&
      dog.targetHideX !== undefined
    ) {
      const nearVet = dog.isVeteran || state.dogs.some((v) => v && v.isVeteran && v !== dog && Math.abs(v.x - dog.x) <= 2.5);
      const diveRate = nearVet ? 4.5 * 1.35 : 4.5;
      dog.x += (dog.targetHideX - dog.x) * Math.min(1, dt * diveRate);
      dog.y += (dog.targetHideY - dog.y) * Math.min(1, dt * diveRate);
    } else {
      dog.assignedTile = null;
      dog.targetHideX = undefined;
      dog.targetHideY = undefined;
      dog.state = "foraging";
      dog.y += (-0.1 - dog.y) * Math.min(1, dt * 3);
      const dx = dog.targetX - dog.x;
      const dogPx = layout.gridLeft + dog.x * layout.tileW;
      const underTree = (state.trees || []).some(
        (t) =>
          Math.abs(layout.gridLeft + t.x * layout.tileW - dogPx) <=
          layout.tileW * 3,
      );
      const sunBoost = typeof isNearSundialBoost === "function" && isNearSundialBoost(dogPx) ? 1.1 : 1.0;
      const winterWalkMult =
        !(typeof isProtectedFromWinterChill === "function" && isProtectedFromWinterChill(dogPx)) &&
        typeof getWinterForagerSpeedMult === "function"
          ? getWinterForagerSpeedMult()
          : 1.0;
      const dustCol = Math.max(0, Math.min(COLS - 1, Math.floor(dog.x)));
      const eraDustMult = typeof getEraDustSlowMult === "function" ? getEraDustSlowMult(dustCol) : 1;
      const eraWindMult = typeof getEraUpdraftSlowMult === "function" ? getEraUpdraftSlowMult() : 1;
      const shadeSpeed = (underTree ? 1.15 : 1.0) * sunBoost * winterWalkMult * eraDustMult * eraWindMult;

      if (Math.abs(dx) < 0.15) {
        const sanctFoodBoost = sanctuaryProtecting() ? (typeof getSkyScaled === "function" ? getSkyScaled("purple", "forageMult", 2) : 2) : 1;
        dog.biteTimer -= dt * speedMult * sanctFoodBoost * shadeSpeed * (dog.isVeteran ? 1.2 : 1);
        if (dog.biteTimer <= 0) {
          dog.biteTimer = 2.6;
          const col = Math.max(0, Math.min(COLS - 1, Math.floor(dog.x)));
          if (state.grass[col].height > 0.25) {
            state.grass[col].height = Math.max(
              0.15,
              state.grass[col].height - 0.25,
            );
            const hFoodMult = typeof getHalloweenFoodMult === "function" ? getHalloweenFoodMult() : 1;
            const decFoodMult = typeof hasDecree === "function" && hasDecree("deep_foragers") ? 1.2 : 1;
            state.food += levelMult() * sanctFoodBoost * hFoodMult * decFoodMult * FOOD_INCOME_MULT;
          }
          dog.targetX = 1 + Math.random() * (COLS - 2);
        }
      } else {
        dog.x +=
          Math.sign(dx) *
          Math.min(
            Math.abs(dx),
            dt * 2.2 * speedMult * shadeSpeed * (dog.isVeteran ? 1.2 : 1) * (dog.sick > 0 ? 0.45 : 1),
          );
      }
    }
  });

  // 5b. Rain sickness & hospital care (4 beds per Hospital, 4🌾 per pup, hygiene penalty <50%)
  state.sickToastCd = Math.max(0, (state.sickToastCd || 0) - dt);
  state.sickRemindCd = Math.max(0, (state.sickRemindCd || 0) - dt);
  let sickTotal = 0;
  let activeBedsUsed = 0;
  const maxBeds = rooms.hospitalEff * HOSPITAL_BED_CAP + (typeof getLv2RoomCount === "function" ? getLv2RoomCount("hospital") * 2 : 0);
  const hygieneHealMult = state.hygiene < 50 ? 0.5 : 1.0;
  const healCost = typeof getHospitalHealCost === "function" ? getHospitalHealCost() : cc(4);
  const sporeHealMult = typeof getHospitalHealSpeedMult === "function" ? getHospitalHealSpeedMult() : 1.0;
  const caladriusHealMult = typeof getCaladriusHealMult === "function" ? getCaladriusHealMult() : 1.0;
  const maxSickLife = typeof getCaladriusSickLife === "function" ? getCaladriusSickLife() : 13;

  state.dogs.forEach((dog) => {
    if (dog.role === "sentinel") return;
    if (dog.rainImmune > 0) dog.rainImmune = Math.max(0, dog.rainImmune - dt);
    if (dog.sick > 0) {
      sickTotal++;
      if (dog.sickLife === undefined) dog.sickLife = maxSickLife;
      state.hygiene = Math.max(20, state.hygiene - dt * 0.4);
      const underground = dog.y > 1.0 && dog.lock !== "out";
      if (
        state.healOrder &&
        rooms.hospitalEff > 0 &&
        underground &&
        activeBedsUsed < maxBeds
      ) {
        if (!dog.healPaid) {
          if (state.food >= healCost) {
            state.food -= healCost;
            dog.healPaid = true;
            addPopup(
              sporeHealMult > 1 ? `-${healCost}🌾 Purified Heal` : `-${healCost}🌾 Healing`,
              layout.gridLeft + dog.x * layout.tileW,
              layout.gridTop + dog.y * layout.tileH - 16,
              sporeHealMult > 1 ? "#5eead4" : "#fda4af",
            );
          } else {
            dog.healing = false;
            dog.sickLife = Math.max(0, dog.sickLife - dt);
            if (state.sickToastCd <= 0) {
              state.sickToastCd = 10;
              toast(`🌾 Need ${healCost} food per pup to start Hospital healing!`, 2500);
            }
            return;
          }
        }
        activeBedsUsed++;
        dog.sick = Math.max(
          0,
          dog.sick - dt * (1 + rooms.hospitalEff * 3) * hygieneHealMult * sporeHealMult * caladriusHealMult,
        );
        dog.hideTimer = Math.max(dog.hideTimer || 0, 1);
        dog.healing = true;
        if (dog.sick === 0) {
          dog.healing = false;
          dog.healPaid = false;
          dog.sickLife = undefined;
          sickTotal--;
          addPopup(
            "💚 Pup healed!",
            layout.gridLeft + dog.x * layout.tileW,
            layout.surfaceHeight - 20,
            "#86efac",
          );
          gain(3, 0);
        }
      } else {
        dog.healing = false;
        dog.sickLife = Math.max(0, dog.sickLife - dt);
      }
      return;
    }
    dog.healing = false;
    const dogPx = layout.gridLeft + dog.x * layout.tileW;
    const underPurpleDome = sanctuaryProtecting() && sanctuaryZoneHit(dogPx);
    const underUmbrella = typeof isUnderSundialUmbrella === "function" && isUnderSundialUmbrella(dogPx);
    const outside = dog.state !== "hiding" && dog.y < 0.2;
    if (state.isStorm && outside && !underPurpleDome && !underUmbrella && !(dog.rainImmune > 0)) {
      dog.wet = (dog.wet || 0) + hdt;
      if (dog.wet > (dog.isVeteran ? 6 : 3)) {
        dog.sick = 40;
        dog.sickLife = maxSickLife;
        dog.wet = 0;
        if (state.sickToastCd <= 0) {
          state.sickToastCd = 12;
          toast(
            rooms.hospital > 0
              ? `🤢 Pups got sick in the rain! Hospitals treat ${HOSPITAL_BED_CAP} pups per room (${healCost}🌾 each)—shelter them (B) and press V or right-click 🏥.`
              : "🤢 Pups got sick in the rain! Build a 🏥 Hospital (K), shelter pups (B), then press V or right-click 🏥 to heal.",
            8000,
          );
        }
      }
    } else {
      dog.wet = Math.max(0, (dog.wet || 0) - dt);
    }

    const warmCover = typeof isProtectedFromWinterChill === "function" && isProtectedFromWinterChill(dogPx);
    if (winterOn && outside && !warmCover && !(dog.rainImmune > 0)) {
      dog.chill = (dog.chill || 0) + dt;
      const chillLimit = typeof hasDecree === "function" && hasDecree("warm_burrow") ? 13.0 : 6.5;
      const winChillMult = typeof getSkyScaled === "function" ? getSkyScaled("winter", "chillMult", 1) : 1;
      if (dog.chill > chillLimit * winChillMult * (dog.isVeteran ? 2 : 1)) {
        dog.sick = 40;
        dog.sickLife = maxSickLife;
        dog.chill = 0;
        if (state.sickToastCd <= 0) {
          state.sickToastCd = 12;
          toast("🥶 A pup caught Frostbite in the open snow! Shelter pups (B) or keep them near a Tree/Sun-Dial.", 6500);
        }
      }
    } else {
      dog.chill = Math.max(0, (dog.chill || 0) - dt * 1.5);
    }
  });

  const sickDied = state.dogs.filter((d) => d.sick > 0 && d.sickLife <= 0);
  if (sickDied.length > 0) {
    sickDied.forEach((d) => {
      const dx = layout.gridLeft + d.x * layout.tileW;
      const dy = d.y < 0 ? layout.surfaceHeight - 20 : layout.gridTop + d.y * layout.tileH - 12;
      addPopup(d.isVeteran ? `💔 Veteran ${d.name} died from sickness!` : "💀 Pup died from rain sickness!", dx, dy, "#f87171");
      recordPupDeath();
    });
    state.dogs = state.dogs.filter((d) => !(d.sick > 0 && d.sickLife <= 0));
    state.stats.deaths += sickDied.length;
    state.streak = 0;
    sfx.playDanger();
    toast(`💀 ${sickDied.length} sick pup${sickDied.length > 1 ? "s" : ""} died untreated!`, 2500);
    sickTotal = Math.max(0, sickTotal - sickDied.length);
  }

  if (sickTotal === 0) {
    state.healOrder = false;
  } else if (rooms.hospitalEff > 0 && state.autoHeal && !state.healOrder) {
    if (state.dogs.some((d) => d.sick > 0 && d.y > 1.0 && d.lock !== "out")) {
      state.healOrder = true;
      addPopup(
        "🏥 Auto-healing sheltered pups!",
        layout.width * 0.5,
        layout.surfaceHeight - 30,
        "#fda4af",
      );
    }
  } else if (
    !state.healOrder &&
    state.sickRemindCd <= 0 &&
    rooms.hospital > 0
  ) {
    state.sickRemindCd = 30;
    addPopup(
      "🤢 Sick pups: press V or right-click 🏥",
      layout.width * 0.5,
      layout.surfaceHeight - 30,
      "#bef264",
    );
  }

  // Sealed burrow: every hole is Lv.3 -> nobody can enter or leave
  const sealedNow = shelterSealed();
  if (sealedNow && !state.sealed) {
    state.sealed = true;
    let inCount = 0,
      outCount = 0;
    state.dogs.forEach((d) => {
      if (d.role !== "forager") return;
      const inside = d.state === "hiding" || d.y > 0.2 || d.hideTimer > 0;
      d.lock = inside ? "in" : "out";
      d.lockedFor = 0;
      if (inside) {
        d.hideTimer = 9999;
        inCount++;
      } else {
        outCount++;
      }
    });
    if (inCount > 0) {
      state.stats.shelters += 1;
      gain(5, 1);
    }
    toast(
      `🔒 Burrow sealed: nobody goes in or out (even on alarms). ${inCount} pup${inCount === 1 ? "" : "s"} inside, ${outCount} locked outside. Flatten a hole to Lv.2 or lower to reopen.`,
      6500,
    );
  } else if (!sealedNow && state.sealed) {
    state.sealed = false;
    state.dogs.forEach((d) => {
      if (d.lock === "in") d.hideTimer = 0;
      d.lock = null;
      d.lockedFor = 0;
    });
    addPopup(
      "🌾 A hole is open again",
      layout.width * 0.5,
      layout.surfaceHeight - 30,
      "#fde68a",
    );
  }
  state.sheltered = !!state.sealed;
  let hungryCount = 0;
  state.dogs.forEach((d) => {
    if (d.role !== "forager") return;
    if (d.life === undefined) d.life = 100;
    const prevLife = d.life;
    if (state.sealed && d.lock === "in") {
      const larderSave = typeof getLarderEnduranceBonus === "function" ? getLarderEnduranceBonus() : 0;
      const graceSec = 15 + larderSave * 24;
      d.lockedFor = (d.lockedFor || 0) + dt;
      if (d.lockedFor > graceSec) {
        d.life = Math.max(0, d.life - dt * 2.5 * Math.max(0.2, 1 - larderSave));
        if (d.life < prevLife && d.life < 99.5) hungryCount++;
      }
    } else {
      d.lockedFor = 0;
      d.life = Math.min(100, d.life + dt * 6);
    }
  });
  if (hungryCount > 0 && !sanctuaryProtecting()) {
    state.food = Math.max(0, state.food - dt * 0.03 * hungryCount);
    state.shelterWarnCd = (state.shelterWarnCd || 0) - dt;
    if (state.shelterWarnCd <= 0) {
      state.shelterWarnCd = 20;
      toast(
        `🍽️ Hungry pups are losing life! Every hole is a Lv.3 crater (columns ${entrances.map((e) => e.col + 1).join(", ")}). Flatten one with Flat (S) to Lv.2 or lower.`,
        6500,
      );
      addPopup(
        "🍽️ Hungry pups!",
        layout.width * 0.5,
        layout.surfaceHeight - 30,
        "#fca5a5",
      );
    }
  }
  const starved = state.dogs.filter((d) => d.role === "forager" && d.life <= 0);
  if (starved.length) {
    state.dogs = state.dogs.filter(
      (d) => !(d.role === "forager" && d.life <= 0),
    );
    state.stats.deaths += starved.length;
    for (let i = 0; i < starved.length; i++) recordPupDeath();
    state.streak = 0;
    toast(
      `💀 ${starved.length} pup${starved.length > 1 ? "s" : ""} starved inside. Flatten a hole so pups can get out!`,
      5500,
    );
  }
  const shelterBtn = document.getElementById("btn-shelter");
  if (shelterBtn)
    shelterBtn.classList.toggle(
      "storm-pulse",
      state.isStorm &&
        state.dogs.some(
          (d) => d.role === "forager" && d.state !== "hiding" && d.y < 0.2,
        ),
    );

  // 6. Predators (spawn rate reduced by 15%)
  const hSpawnMult = typeof getHalloweenPredatorSpawnMult === "function" ? getHalloweenPredatorSpawnMult() : 1;
  const wSpawnMult = typeof getWinterPredatorSpawnMult === "function" ? getWinterPredatorSpawnMult() : 1;
  state.predatorSpawnTimer -= sanctuaryProtecting() ? dt * 1.8 : hdt * hSpawnMult * wSpawnMult;
  if (state.predatorSpawnTimer <= 0) {
    spawnPredator();
    const rateScale = 1 / 0.85;
    state.predatorSpawnTimer = (sanctuaryProtecting()
      ? 5.5
      : Math.max(5.0, 13.5 - state.dogs.length * 0.25) *
        Math.max(0.55, 1 - (state.day - 1) * 0.01)) * rateScale;
  }

  state.predators.forEach((p) => {
    p.walkPhase += dt * (p.purpleBurn ? 3.2 : p.scared ? 14 : 6);
    let speedFactor = 1;
    if (p.species === "coyote" && !p.scared) {
      const col = Math.max(
        0,
        Math.min(COLS - 1, Math.floor((p.x - layout.gridLeft) / layout.tileW)),
      );
      if (state.grass[col] && state.grass[col].height > 0.65) {
        speedFactor = 1.25;
      }
    }
    const hSpeedMult = !p.scared && typeof getHalloweenPredatorSpeedMult === "function" ? getHalloweenPredatorSpeedMult() : 1;
    const wSpeedMult = !p.scared && typeof getWinterPredatorSpeedMult === "function" ? getWinterPredatorSpeedMult() : 1;
    p.x += p.vx * speedFactor * hSpeedMult * wSpeedMult * dt * (p.scared ? 1 : pace);
            if (!p.scared && sanctuaryProtecting() && !witchEraBusy() && sanctuaryZoneHit(p.x)) banishPredator(p);

    if (!p.scared && !p.attacked) {
      state.dogs.forEach((dog) => {
        if (dog.role === "forager" && dog.state !== "hiding" && dog.y < 0.2) {
          const dogPx = layout.gridLeft + dog.x * layout.tileW;
          if (Math.abs(dogPx - p.x) < 20) {
            if (typeof tryDeflectPredatorWithChildShield === "function" && tryDeflectPredatorWithChildShield(dog, p)) return;
            p.attacked = true;
            sfx.playDanger();
            state.streak = 0;
            if (state.dogs.length > 2) {
              state.dogs = state.dogs.filter((d) => d.id !== dog.id);
              recordPupDeath();
              addPopup(
                dog.isVeteran ? `💔 ${p.species.toUpperCase()} caught Veteran ${dog.name}!` : `💥 ${p.species.toUpperCase()} caught an exposed forager!`,
                dogPx,
                layout.surfaceHeight - 25,
                "#f87171",
              );
            } else {
              state.food = Math.max(0, state.food - 6);
              addPopup(
                `💥 ${p.species.toUpperCase()} raided food (-6🌾)!`,
                dogPx,
                layout.surfaceHeight - 25,
                "#f87171",
              );
            }
          }
        }
      });
    }
  });

  state.predators = state.predators.filter(
    (p) => p.x > -90 && p.x < layout.width + 90,
  );

  // 7. Visual FX
  state.sonarRings.forEach((r) => {
    r.radius += dt * 240;
    r.alpha = Math.max(0, 1 - r.radius / r.maxRadius);
  });
  state.sonarRings = state.sonarRings.filter((r) => r.alpha > 0.02);
  updateArrows(dt);

  if (state.isStorm) {
    state.rainDrops.forEach((d) => {
      d.y += d.speed * dt * 2.2;
      d.x -= dt * 0.18;
      if (d.y > 1) {
        d.y = 0;
        d.x = Math.random();
      }
      if (d.x < 0) d.x += 1;
    });
  }

  state.popups.forEach((pop) => {
    if (pop.life > 2.5) pop.life = 2.5;
    pop.y -= dt * 26;
    pop.life -= dt;
  });
  state.popups = state.popups.filter((pop) => pop.life > 0);

  // 8. Town Map Passive Simulation
  state.townTickTimer += dt;
  if (state.townTickTimer >= 1.5) {
    state.townTickTimer = 0;
    let linkedCount = 0;
    for (let r = 0; r < state.townRows; r++) {
      for (let c = 0; c < state.townCols; c++) {
        const cell = state.townGrid[r][c];
        if (cell.verified) {
          linkedCount++;
          const humaMult = typeof getHumaTownGrowthMult === "function" ? getHumaTownGrowthMult() : 1;
          cell.pop +=
            (0.35 + rooms.nursery * 0.25 + (state.bernoulliActive ? 0.3 : 0)) * humaMult;
        }
      }
    }
    const townFoodMult = sanctuaryProtecting() ? 2 : 1;
    state.food += Math.floor(linkedCount * 0.22 * townFoodMult * FOOD_INCOME_MULT);
    updateTownPopulation();
  }

  state.townRipples.forEach((r) => {
    r.radius += dt * 190;
    r.alpha = Math.max(0, 1 - r.radius / r.maxRadius);
  });
  state.townRipples = state.townRipples.filter((r) => r.alpha > 0.02);

  state.townCoyotes.forEach((coy) => {
    coy.x += coy.vx * dt;
    coy.y += coy.vy * dt;
    if (coy.x < 0.05 || coy.x > 0.95) coy.vx *= -1;
    if (coy.y < 0.12 || coy.y > 0.92) coy.vy *= -1;

    const c = Math.floor(coy.x * state.townCols);
    const r = Math.floor(coy.y * state.townRows);
    if (
      r >= 0 &&
      r < state.townRows &&
      c >= 0 &&
      c < state.townCols &&
      state.townGrid[r][c].verified
    ) {
      coy.vx *= -1;
      coy.vy *= -1;
      coy.x += coy.vx * dt * 4;
      coy.y += coy.vy * dt * 4;
    }
  });

  for (let r = 0; r < state.townRows; r++) {
    for (let c = 0; c < state.townCols; c++) {
      const cell = state.townGrid[r][c];
      if (cell.teethAnim > 0) cell.teethAnim = Math.max(0, cell.teethAnim - dt);
    }
  }

  // 8b. Days & random prairie events (endless)
  state.dayTimer += dt;
  if (state.dayTimer >= 30) {
    state.dayTimer = 0;
    state.day += 1;
    gain(2, 0);
    bestDay = Math.max(bestDay, state.day);
  }
  state.eventTimer -= hdt;
  if (state.eventTimer <= 0) {
    state.eventTimer = 42 + Math.random() * 30;
    runRandomEvent();
  }

  const curEra = state.era || 1;
  if (curEra >= 2) {
    if (typeof updatePhoenixAndBoxes === "function") updatePhoenixAndBoxes(dt);
    if (typeof updateLarders === "function") updateLarders(dt);
    if (typeof updateFerret === "function") updateFerret(dt);
    if (typeof updateHearth === "function") updateHearth(dt);
  }
  if (typeof updateRoomSynergies === "function") updateRoomSynergies(dt);
  if (typeof updateEraExclusives === "function") updateEraExclusives(dt);
  if (curEra >= 3) {
    updateTrees(dt);
    updateCondensers(dt);
    if (typeof updateSundials === "function") updateSundials(dt);
    if (typeof updateSurfaceSynergies === "function") updateSurfaceSynergies(dt);
    if (typeof updateHalloweenSky === "function") updateHalloweenSky(dt);
    if (typeof updateStarfallSky === "function") updateStarfallSky(dt);
  }
  if (curEra >= 4) {
    updateSpires(dt);
    if (typeof updateFairyAndStatue === "function") updateFairyAndStatue(dt);
    if (typeof updateFairyBrotherSky === "function") updateFairyBrotherSky(dt);
    if (typeof updatePrisms === "function") updatePrisms(dt);
    if (typeof updateWinterSky === "function") updateWinterSky(dt);
    updateWitchCycle(dt);
  }
  if (curEra >= 5) {
    if (typeof updateBarnOwl === "function") updateBarnOwl(dt);
    if (typeof updateBarnOwlTargeting === "function") updateBarnOwlTargeting(dt);
    if (typeof updateMythicAvians === "function") updateMythicAvians(dt);
    if (typeof updateMythicChildren === "function") updateMythicChildren(dt);
  }

  // 9. Game Over Checks
  if (state.oxygen <= 0) {
    triggerGameOver(
      "Your burrow ran out of fresh air! Build a Tall Crater (Lv.3) + Low Mound (Lv.1) for Bernoulli airflow.",
    );
  } else if (state.floodLevel >= 100) {
    triggerGameOver(
      "Rainwater flooded your entire burrow! Pack Lv.3 Crater Mounds or Mud-Plug vents during storms.",
    );
  }

  updateHUD();
  updateObjectivesUI();
}

const PACE_POINTS = [
  [0, 0.35],
  [600, 0.35],
  [900, 0.45],
  [1200, 0.55],
  [1500, 0.65],
];
function getPace(t) {
  if (t >= PACE_POINTS[PACE_POINTS.length - 1][0])
    return PACE_POINTS[PACE_POINTS.length - 1][1];
  for (let i = 1; i < PACE_POINTS.length; i++) {
    const [t1, v1] = PACE_POINTS[i];
    if (t < t1) {
      const [t0, v0] = PACE_POINTS[i - 1];
      return v0 + (v1 - v0) * ((t - t0) / (t1 - t0));
    }
  }
  return 1;
}

const FOOD_INCOME_MULT = 0.55; // balanced food income
const DIRT_INCOME_MULT = 0.72; // balanced dirt income
function levelMult() {
  return 1 + Math.min(16, Math.max(0, ((state && state.level) || 1) - 1)) * 0.1;
}
function scaled(n) {
  return Math.max(1, Math.round(n * levelMult() * DIRT_INCOME_MULT));
}
function scaledFood(n) {
  return Math.max(1, Math.round(n * levelMult() * FOOD_INCOME_MULT));
}

function gain(xp, gold) {
  if (!state) return;
  state.xp += xp;
  state.gold += gold;
}
function tradeGold() {
  if (!state || !state.running || state.paused) return;
  const era = Math.max(1, state.era || 1);
  const goldCost = 40 + (era - 1) * 35;
  const foodGain = 20 + (era - 1) * 10;
  const dirtGain = 10 + (era - 1) * 5;
  if (state.gold < goldCost) {
    toast(
      `🪙 You need ${goldCost} gold coins to trade in Era ${era}. Earn them from goals, storms and correct alarms.`,
      3500,
    );
    return;
  }
  state.gold -= goldCost;
  state.food += foodGain;
  state.dirt += dirtGain;
  state.dogs.forEach((d) => {
    d.life = 100;
    d.sick = 0;
    d.sickLife = undefined;
    d.healPaid = false;
  });
  sfx.playBuild();
  toast(`🪙 Traded ${goldCost} gold: +${foodGain}🌾, +${dirtGain}🧱 and every pup is healed.`, 3500);
  updateHUD();
}

function ensureMilestones(s) {
  if (!s.milestones) s.milestones = { everBuilt: {}, everDid: {}, peaks: {} };
  if (!s.milestones.everBuilt) s.milestones.everBuilt = {};
  if (!s.milestones.everDid) s.milestones.everDid = {};
  if (!s.milestones.peaks) s.milestones.peaks = {};
  return s.milestones;
}

function syncEraMilestones(s) {
  const m = ensureMilestones(s);
  const rc = getRoomCounts(true);
  const eb = m.everBuilt, ed = m.everDid, pk = m.peaks;

  if (rc.nursery >= 1) eb.nursery = true;
  if (rc.toilet >= 1) eb.toilet = true;
  if (rc.hospital >= 1) eb.hospital = true;
  if (rc.moss >= 1) eb.moss = true;
  if ((s.larders || []).length >= 1) eb.larder = true;
  if (s.hearth) eb.hearth = true;
  if ((s.prisms || []).length >= 1) eb.prism = true;
  if ((s.trees || []).length >= 1) eb.tree = true;
  if ((s.spires || []).length >= 1) eb.spire = true;
  if ((s.condensers || []).length >= 1) eb.condenser = true;
  if ((s.sundials || []).length >= 1) eb.sundial = true;
  if (typeof getThornGateCount === "function" && getThornGateCount() >= 1) eb.thorngate = true;
  if (s.avianSystem && typeof s.avianSystem.roostCol === "number") eb.roostTree = true;

  if (s.grid[7].some((v) => v === 1)) ed.deep3m = true;
  if (s.bernoulliActive) ed.bernoulli = true;
  if (Array.isArray(s.pockets) && s.pockets.some((p) => p && p.revealed)) ed.pocketRevealed = true;
  if (s.hearth && s.hearth.activeLeft > 0) ed.hearthStoked = true;
  if (
    (typeof getActiveSynergyLinks === "function" && getActiveSynergyLinks().length > 0) ||
    (typeof hasCozyFeastSynergy === "function" && hasCozyFeastSynergy()) ||
    (typeof hasWarmWardSynergy === "function" && hasWarmWardSynergy())
  ) ed.synergyLinked = true;
  if (typeof isEquinoxBridgePaired === "function" && isEquinoxBridgePaired()) ed.equinoxLinked = true;
  if (typeof getActiveSynergyLinks === "function" && getActiveSynergyLinks().some((l) => l.type === "ward")) ed.resonantWard = true;
  if ((s.starfallSky && s.starfallSky.clock > 0) || (s.halloweenSky && s.halloweenSky.clock > 0)) ed.arcaneSkySeen = true;
  if (s.winterSky && s.winterSky.clock > 0 && !s.winterSky.active) ed.winterSurvived = true;
  if (s.barnOwlCycle && s.barnOwlCycle.clock > 0 && !s.barnOwlCycle.active) ed.owlSurvived = true;

  const trimmed = s.grass.filter((g) => g.height < 0.35).length;
  const lv3 = s.entrances.filter((e) => e.level >= 3).length;
  const diggers = s.dogs.filter((d) => d.role === "digger").length;
  const talCount = s.talismans ? s.talismans.flat().filter(Boolean).length : 0;
  const incCount = s.avianSystem && Array.isArray(s.avianSystem.incubators) ? s.avianSystem.incubators.length : 0;
  const birdSet = new Set((s.avianSystem && Array.isArray(s.avianSystem.birds) ? s.avianSystem.birds : []).map((b) => b && b.type).filter(Boolean)).size;

  pk.trimmedGrass = Math.max(pk.trimmedGrass || 0, trimmed);
  pk.dogs = Math.max(pk.dogs || 0, s.dogs.length);
  pk.townPop = Math.max(pk.townPop || 0, s.townPopulation || 0);
  pk.gold = Math.max(pk.gold || 0, Math.floor(s.gold || 0));
  pk.diamonds = Math.max(pk.diamonds || 0, Math.floor(s.diamonds || 0));
  pk.lv3Mounds = Math.max(pk.lv3Mounds || 0, lv3);
  pk.linkedClans = Math.max(pk.linkedClans || 0, s.teethChecksDone || 0);
  pk.diggers = Math.max(pk.diggers || 0, diggers);
  pk.trees = Math.max(pk.trees || 0, (s.trees || []).length);
  pk.talismans = Math.max(pk.talismans || 0, talCount);
  pk.incubators = Math.max(pk.incubators || 0, incCount);
  pk.distinctBirds = Math.max(pk.distinctBirds || 0, birdSet);
}

const COLONY_LEVELS = [
  { title: "Era 1 · Settling In", goals: [
    { label: "Trim 10 tall grass patches for sightlines", test: (s) => (ensureMilestones(s).peaks.trimmedGrass || 0) >= 10, prog: (s) => `${Math.min(10, ensureMilestones(s).peaks.trimmedGrass || 0)}/10` },
    { label: "Dig down to 3m depth (bottom row)", test: (s) => !!ensureMilestones(s).everDid.deep3m },
    { label: "Pack a floodproof Lv.3 Crater Mound", test: (s) => (ensureMilestones(s).peaks.lv3Mounds || 0) >= 1 },
  ]},
  { title: "Era 1 · Fresh Air & Chambers", goals: [
    { label: "Open 2 exits (Lv.1 + Lv.3) for Bernoulli airflow", test: (s) => !!ensureMilestones(s).everDid.bernoulli },
    { label: "Build a Dry-Grass Nursery at 2m+ depth", test: (s) => !!ensureMilestones(s).everBuilt.nursery },
    { label: "Build a Toilet Room to keep hygiene high", test: (s) => !!ensureMilestones(s).everBuilt.toilet },
  ]},
  { title: "Era 1 · Lookout & Family", goals: [
    { label: "Sound 3 accurate predator alarms", test: (s) => (s.stats.alarms || 0) >= 3, prog: (s) => `${Math.min(3, s.stats.alarms || 0)}/3` },
    { label: "Grow the coterie to 6 pups", test: (s) => (ensureMilestones(s).peaks.dogs || 0) >= 6, prog: (s) => `${Math.min(6, ensureMilestones(s).peaks.dogs || 0)}/6` },
    { label: "Unearth a hidden subterranean pocket", test: (s) => !!ensureMilestones(s).everDid.pocketRevealed },
  ]},
  { title: "Era 1 · Weathering the Storm", goals: [
    { label: "Build a Hospital to treat rain sickness", test: (s) => !!ensureMilestones(s).everBuilt.hospital },
    { label: "Survive 2 prairie rainstorms", test: (s) => (s.stats.storms || 0) >= 2, prog: (s) => `${Math.min(2, s.stats.storms || 0)}/2` },
    { label: "Seal pups underground with Shelter + Lv.3 craters", test: (s) => (s.stats.shelters || 0) >= 1 },
  ]},
  { title: "Era 2 · Clan Diplomacy", goals: [
    { label: "Link 3 neighbor clans on the Town Map", test: (s) => (ensureMilestones(s).peaks.linkedClans || 0) >= 3, prog: (s) => `${Math.min(3, ensureMilestones(s).peaks.linkedClans || 0)}/3` },
    { label: "Assign 2 Auto-Diggers (key J)", test: (s) => (ensureMilestones(s).peaks.diggers || 0) >= 2, prog: (s) => `${Math.min(2, ensureMilestones(s).peaks.diggers || 0)}/2` },
    { label: "Grow the coterie to 12 pups", test: (s) => (ensureMilestones(s).peaks.dogs || 0) >= 12, prog: (s) => `${Math.min(12, ensureMilestones(s).peaks.dogs || 0)}/12` },
  ]},
  { title: "Era 2 · Tunnel Defenses", goals: [
    { label: "Place a Thorn-Plug Gate in a tunnel (key N)", test: (s) => !!ensureMilestones(s).everBuilt.thorngate },
    { label: "Hold 30 Gold coins in your treasury", test: (s) => (ensureMilestones(s).peaks.gold || 0) >= 30, prog: (s) => `${Math.min(30, ensureMilestones(s).peaks.gold || 0)}/30` },
    { label: "Defeat 1 Golden Phoenix in the sky", test: (s) => (s.stats.phoenixKills || 0) >= 1 },
  ]},
  { title: "Era 2 · Hearth & Pantry", goals: [
    { label: "Build the Gilded Larder (28🪙, 14🧱, key L)", test: (s) => !!ensureMilestones(s).everBuilt.larder },
    { label: "Build the Coterie Hearth (50🌾, key H)", test: (s) => !!ensureMilestones(s).everBuilt.hearth },
    { label: "Stoke the Coterie Hearth once", test: (s) => !!ensureMilestones(s).everDid.hearthStoked },
  ]},
  { title: "Era 2 · Burrow Harmony", diamonds: 4, goals: [
    { label: "Link any underground room synergy", test: (s) => !!ensureMilestones(s).everDid.synergyLinked },
    { label: "Grow the coterie to 18 pups", test: (s) => (ensureMilestones(s).peaks.dogs || 0) >= 18, prog: (s) => `${Math.min(18, ensureMilestones(s).peaks.dogs || 0)}/18` },
    { label: "Survive 4 prairie rainstorms", test: (s) => (s.stats.storms || 0) >= 4, prog: (s) => `${Math.min(4, s.stats.storms || 0)}/4` },
  ]},
  { title: "Era 3 · Arcane Grove", diamonds: 4, goals: [
    { label: "Unlock & grow a Magical Tree (3 hospitals or 3 nurseries)", test: (s) => !!ensureMilestones(s).everBuilt.tree },
    { label: "Grow the coterie to 22 pups", test: (s) => (ensureMilestones(s).peaks.dogs || 0) >= 22, prog: (s) => `${Math.min(22, ensureMilestones(s).peaks.dogs || 0)}/22` },
    { label: "Reach 1,500 town population", test: (s) => (ensureMilestones(s).peaks.townPop || 0) >= 1500, prog: (s) => `${Math.min(1500, ensureMilestones(s).peaks.townPop || 0).toLocaleString()}/1,500` },
  ]},
  { title: "Era 3 · Solar & Starlight", diamonds: 6, goals: [
    { label: "Build a Sun-Dial Beacon (120🌾, 25🧱, key X)", test: (s) => !!ensureMilestones(s).everBuilt.sundial },
    { label: "Build a Starlight Condenser (150🌾, 35🧱, key Y)", test: (s) => !!ensureMilestones(s).everBuilt.condenser },
    { label: "Link the Equinox Bridge (Sun-Dial + Condenser within 3 cols)", test: (s) => !!ensureMilestones(s).everDid.equinoxLinked },
  ]},
  { title: "Era 3 · Living Burrow", diamonds: 6, goals: [
    { label: "Collect 4 Diamonds (Night, Dome, or Starfall)", test: (s) => (ensureMilestones(s).peaks.diamonds || 0) >= 4 || !!ensureMilestones(s).everBuilt.moss, prog: (s) => `${Math.min(4, ensureMilestones(s).peaks.diamonds || 0)}/4` },
    { label: "Build a Bioluminescent Moss Chamber (key Z)", test: (s) => !!ensureMilestones(s).everBuilt.moss },
    { label: "Repel 2 predators with the Purple Dome", test: (s) => (s.stats.burns || 0) >= 2, prog: (s) => `${Math.min(2, s.stats.burns || 0)}/2` },
  ]},
  { title: "Era 3 · Celestial Wilds", diamonds: 8, goals: [
    { label: "Grow both Magical Trees (3 Hospitals & 3 Nurseries)", test: (s) => (ensureMilestones(s).peaks.trees || 0) >= 2, prog: (s) => `${Math.min(2, ensureMilestones(s).peaks.trees || 0)}/2` },
    { label: "Experience a Starfall or All Hallows' Sky", test: (s) => !!ensureMilestones(s).everDid.arcaneSkySeen },
    { label: "Link 6 clans on the Town Map", test: (s) => (ensureMilestones(s).peaks.linkedClans || 0) >= 6, prog: (s) => `${Math.min(6, ensureMilestones(s).peaks.linkedClans || 0)}/6` },
  ]},
  { title: "Era 4 · Fortress & Radar", diamonds: 10, goals: [
    { label: "Build a Stone Lookout Spire (1,000🌾, key R)", test: (s) => !!ensureMilestones(s).everBuilt.spire },
    { label: "Pack 2 floodproof Lv.3 Crater Mounds", test: (s) => (ensureMilestones(s).peaks.lv3Mounds || 0) >= 2, prog: (s) => `${Math.min(2, ensureMilestones(s).peaks.lv3Mounds || 0)}/2` },
    { label: "Hold 60 Gold coins in your treasury", test: (s) => (ensureMilestones(s).peaks.gold || 0) >= 60, prog: (s) => `${Math.min(60, ensureMilestones(s).peaks.gold || 0)}/60` },
  ]},
  { title: "Era 4 · Arcane Wards", diamonds: 12, goals: [
    { label: "Place 2 Talisman Books in tunnels (key U)", test: (s) => (ensureMilestones(s).peaks.talismans || 0) >= 2, prog: (s) => `${Math.min(2, ensureMilestones(s).peaks.talismans || 0)}/2` },
    { label: "Build the Prism-Shard Piercer at 3m depth (key I)", test: (s) => !!ensureMilestones(s).everBuilt.prism },
    { label: "Link Resonant Ward (Talisman next to Prism)", test: (s) => !!ensureMilestones(s).everDid.resonantWard },
  ]},
  { title: "Era 4 · Eclipse & Frost", diamonds: 15, goals: [
    { label: "Defeat the Dark Witch during a Witch Sky", test: (s) => (s.stats.witchKills || 0) >= 1 },
    { label: "Grow a mega-coterie of 35 pups", test: (s) => (ensureMilestones(s).peaks.dogs || 0) >= 35, prog: (s) => `${Math.min(35, ensureMilestones(s).peaks.dogs || 0)}/35` },
    { label: "Survive 8 total prairie rainstorms", test: (s) => (s.stats.storms || 0) >= 8, prog: (s) => `${Math.min(8, s.stats.storms || 0)}/8` },
  ]},
  { title: "Era 4 · Prairie Metropolis", diamonds: 18, goals: [
    { label: "Link 10 clans on the Town Map", test: (s) => (ensureMilestones(s).peaks.linkedClans || 0) >= 10, prog: (s) => `${Math.min(10, ensureMilestones(s).peaks.linkedClans || 0)}/10` },
    { label: "Reach 5,000 town population", test: (s) => (ensureMilestones(s).peaks.townPop || 0) >= 5000, prog: (s) => `${Math.min(5000, ensureMilestones(s).peaks.townPop || 0).toLocaleString()}/5,000` },
    { label: "Survive a Wintertide Solstice Sky", test: (s) => !!ensureMilestones(s).everDid.winterSurvived },
  ]},
  { title: "Era 5 · The Mythic Roost", diamonds: 20, goals: [
    { label: "Plant the Mythic Roost Tree (80💎)", test: (s) => !!ensureMilestones(s).everBuilt.roostTree },
    { label: "Build a Glowing Nest Incubator in a dug tunnel", test: (s) => (ensureMilestones(s).peaks.incubators || 0) >= 1, prog: (s) => `${Math.min(1, ensureMilestones(s).peaks.incubators || 0)}/1` },
    { label: "Hatch your first Mythical Bird", test: (s) => (ensureMilestones(s).peaks.distinctBirds || 0) >= 1, prog: (s) => `${Math.min(1, ensureMilestones(s).peaks.distinctBirds || 0)}/1` },
  ]},
  { title: "Era 5 · Nocturnal Talon", diamonds: 22, goals: [
    { label: "Drive off or survive a Barn Owl sky cycle", test: (s) => !!ensureMilestones(s).everDid.owlSurvived },
    { label: "Hatch 2 distinct Mythical Birds", test: (s) => (ensureMilestones(s).peaks.distinctBirds || 0) >= 2, prog: (s) => `${Math.min(2, ensureMilestones(s).peaks.distinctBirds || 0)}/2` },
    { label: "Reach 7,500 town population", test: (s) => (ensureMilestones(s).peaks.townPop || 0) >= 7500, prog: (s) => `${Math.min(7500, ensureMilestones(s).peaks.townPop || 0).toLocaleString()}/7,500` },
  ]},
  { title: "Era 5 · Mythic Flock", diamonds: 25, goals: [
    { label: "Build 3 Glowing Nest Incubators", test: (s) => (ensureMilestones(s).peaks.incubators || 0) >= 3, prog: (s) => `${Math.min(3, ensureMilestones(s).peaks.incubators || 0)}/3` },
    { label: "Gather 3 distinct Mythical Birds on the Roost", test: (s) => (ensureMilestones(s).peaks.distinctBirds || 0) >= 3, prog: (s) => `${Math.min(3, ensureMilestones(s).peaks.distinctBirds || 0)}/3` },
    { label: "Link 14 neighbor clans on the Town Map", test: (s) => (ensureMilestones(s).peaks.linkedClans || 0) >= 14, prog: (s) => `${Math.min(14, ensureMilestones(s).peaks.linkedClans || 0)}/14` },
  ]},
  { title: "Era 5 · Four-Wing Ascension", diamonds: 35, goals: [
    { label: "Unite all 4 distinct Mythical Birds on the Roost", test: (s) => (ensureMilestones(s).peaks.distinctBirds || 0) >= 4, prog: (s) => `${Math.min(4, ensureMilestones(s).peaks.distinctBirds || 0)}/4` },
    { label: "Defeat the Dark Witch (2 total Witch kills)", test: (s) => (s.stats.witchKills || 0) >= 2, prog: (s) => `${Math.min(2, s.stats.witchKills || 0)}/2` },
    { label: "Reach 10,000 town population", test: (s) => (ensureMilestones(s).peaks.townPop || 0) >= 10000, prog: (s) => `${Math.min(10000, ensureMilestones(s).peaks.townPop || 0).toLocaleString()}/10,000` },
  ]},
];
function goalsForLevel(n) {
  if (n <= COLONY_LEVELS.length) return COLONY_LEVELS[n - 1];
  const k = n - COLONY_LEVELS.length;
  const targetPop = 10000 * k;
  const targetStorms = 4 + k * 3;
  const targetCoterie = Math.min(80, 35 + k * 8);
  return {
    title: `Prairie Legend ${k}`,
    goals: [
      {
        label: `Reach ${targetPop.toLocaleString()} town population`,
        test: (s) => s.townPopulation >= targetPop,
        prog: (s) =>
          `${Math.min(targetPop, s.townPopulation).toLocaleString()}/${targetPop.toLocaleString()}`,
      },
      {
        label: `Survive ${targetStorms} total storms`,
        test: (s) => s.stats.storms >= targetStorms,
        prog: (s) =>
          `${Math.min(targetStorms, s.stats.storms)}/${targetStorms}`,
      },
      {
        label: `Maintain ${targetCoterie} pups in your coterie`,
        test: (s) => s.dogs.length >= targetCoterie,
        prog: (s) =>
          `${Math.min(targetCoterie, s.dogs.length)}/${targetCoterie}`,
      },
    ],
  };
}
function progressColonyLevel() {
  if (!state.running || (state.tutorial && state.tutorial.active)) return;
  syncEraMilestones(state);
  const L = goalsForLevel(state.level);
  let all = true;
  L.goals.forEach((g, i) => {
    const k = state.level + ":" + i;
    if (!state.goalSticky[k] && g.test(state)) {
      state.goalSticky[k] = true;
      gain(10, 3);
      toast(`✅ Goal complete: ${g.label} (+10 XP, +3 🪙)`, 3500);
    }
    if (!state.goalSticky[k]) all = false;
  });
  if (all) {
    const lv = state.level;
    const xp = 30 + lv * 15,
      gold = 10 + lv * 5,
      dia = L.diamonds || (lv > COLONY_LEVELS.length ? 8 : 0);
    state.level += 1;
    const prevEra = state.era || 1;
    const nextEra = typeof eraForLevel === "function" ? eraForLevel(state.level) : prevEra;
    state.era = Math.max(prevEra, nextEra);
    gain(xp, gold);
    if (dia > 0) state.diamonds = (state.diamonds || 0) + dia;
    sfx.playMilestone();
    const diaTxt = dia > 0 ? `, +${dia} 💎` : "";
    if (state.era > prevEra) {
      if (typeof retireEraExclusives === "function") retireEraExclusives(prevEra);
      const eraTitle = (typeof ERA_NAMES !== "undefined" && ERA_NAMES[state.era]) || `Era ${state.era}`;
      toast(`🌟 ERA ${state.era} UNLOCKED: ${eraTitle}! New buildings & skies are now active.`, 5000);
      addPopup(`🌟 ERA ${state.era}: ${eraTitle}!`, layout.width * 0.5, 48, "#fde047");
      if (typeof openEraDecreeModal === "function") openEraDecreeModal(state.era);
    } else {
      toast(`⭐ Level ${state.level}: ${goalsForLevel(state.level).title}! +${xp} XP, +${gold} 🪙${diaTxt}.`, 2500);
    }
  }
}

function hint(key, msg) {
  if (!state) return;
  state.seen = state.seen || {};
  if (state.seen[key]) return;
  state.seen[key] = true;
  toast(msg, 7000);
}

const CODEX = [
  [
    "🕳️ Tunnel capacity & overflow",
    `<p>Each <b>empty dry tunnel tile</b> (excluding surface holes and flooded rows) holds up to <b>${TILE_PUP_CAP} sheltering pups</b>.</p>
        <ul><li>Pups spread across available dry tunnel tiles when hiding or sheltering.</li>
        <li>If dry tunnel space runs out, <b>excess pups are forced outside</b> and stay exposed to predators and rain sickness.</li>
        <li>Dig more connected tunnels or clear flooded water to restore shelter capacity.</li></ul>`,
  ],
  [
    "🪺 Pups, nurseries & spacing",
    `<p>Pups are born <b>only if you own at least one Nursery</b> (2m+ deep) and have room under your population cap, 16+ food, fresh air, and decent hygiene.</p>
        <ul><li><b>Spacing rule:</b> leave at least <b>1 empty tunnel tile</b> between Nurseries.</li>
        <li><b>Parallel births:</b> each active Nursery incubates up to 1 pup at a time and adds <b>+9 capacity</b> (6🌾 per birth), while adding slight waste to hygiene.</li>
        <li>Colony food drain is small every 18s and paused completely during the purple Magic Sanctuary.</li></ul>`,
  ],
  [
    "🚽 Toilets & 🏥 Hospitals",
    `<ul><li><b>🚽 Toilet:</b> services up to <b>${TOILET_PUP_CAP} pups</b> each and composts <b>+2🌾</b> every 20s when clean (95%+ hygiene). Placing a Toilet directly next to a Nursery or Hospital cuts its efficiency to 50%.</li>
        <li><b>🏥 Hospital:</b> holds <b>${HOSPITAL_BED_CAP} treatment beds</b> per room and cures sick sheltered pups for <b>4🌾 each</b> (50% slower if hygiene is below 50%).</li></ul>`,
  ],
  [
    "🌧️ How flooding works",
    `<p>Storms warn you on the weather pill, then rain pours into every <b>open surface hole</b>. The water gauge fills the pill and the burrow floods from the <b>bottom up</b>.</p>
        <ul><li><b>Lv.0 hole:</b> leaks very fast.</li><li><b>Lv.1 low mound:</b> leaks steadily.</li><li><b>Lv.2 mound:</b> leaks slowly.</li><li><b>Lv.3 crater:</b> rain cannot get in.</li></ul>
        <p>Submerged tiles lose shelter capacity and flooded rooms go offline until water drains.</p>`,
  ],
  [
    "🛡️ Flood defenses",
    `<ul><li><b>Pack craters to Lv.3</b> before the storm.</li>
        <li><b>Mud-Plug:</b> during a storm, click a Lv.1–2 mound with the Dig tool to block it. The plug opens when the sun returns.</li>
        <li><b>Sumps:</b> empty dug tunnels in the bottom two rows catch water and slow flooding.</li></ul>`,
  ],
  [
    "🤢 Rain sickness & shelter seal",
    `<p>Pups outside in a storm for ~3s get <b>sick</b> (slower speed, hygiene drain) and die after <b>13 seconds</b> if left untreated.</p>
        <ul><li>Press <b>B</b> or tap <b>🏠 Shelter</b> to send pups into dry tunnel tiles.</li>
        <li>With <b>Auto-heal</b> ON (or via <b>V</b> / right-click / long-press on 🏥), sheltered sick pups are treated for 4🌾 each.</li>
        <li><b>Sealed burrow rule:</b> when <b>every hole is Lv.3</b>, nobody can enter or leave; sealed pups get hungry after 15s and lose life unless fed by a <b>🍯 Gilded Larder</b> or until a hole is flattened to Lv.2 or lower.</li></ul>`,
  ],
  [
    "💨 Oxygen (O₂)",
    `<p>The O₂ bar drains without airflow; at <b>0%</b> the colony ends.</p>
        <ul><li>Keep two <b>open</b> exits differing by 2+ mound levels (for example Lv.1 + Lv.3) for Bernoulli airflow.</li>
        <li>Mud-plugged vents pause airflow until reopened.</li></ul>`,
  ],
  [
    "🌟 Era-Exclusive Threats & Counter-Buildings",
    `<p>Each Era (1–5) introduces a unique threat and a dedicated counter-building. All Era-exclusive buildings can be <b>dragged to move</b>, <b>right-clicked to upgrade to Lv.2</b>, and automatically retire with a <b>50% refund</b> when you advance to the next Era:</p>
        <ul><li><b>Era 1 — 🪣 Dew-Basin:</b> splashes cyan water arcs to dissolve <b>Dry-Spell Dust Crust</b>.</li>
        <li><b>Era 2 — 🪵 Timber Brace:</b> reinforces a visible <b>3×3</b> (<b>5×3</b> at Lv.2) tunnel zone against <b>Silt Cave-Ins</b>.</li>
        <li><b>Era 3 — ⚡ Grounding Rod:</b> absorbs <b>Sky-Shear Static</b> surges for <b>+6🪙</b> (<b>+9🪙</b> at Lv.2).</li>
        <li><b>Era 4 — 🏮 Ash-Scrubber:</b> placed in Row 1 to filter <b>Eclipse Cinder-Soot</b> into <b>+4🧱</b> (<b>+6🧱</b> at Lv.2).</li>
        <li><b>Era 5 — 🪁 Wind-Anchor:</b> calms <b>Updraft Turbulence</b> (and boosts forager speed at Lv.2).</li></ul>`,
  ],
  [
    "📜 Era Decrees & ⬆️ Building Lv.2 Upgrades",
    `<ul><li><b>📜 Era Decrees:</b> unlocking Era 2, 3, 4, or 5 lets you choose <b>1 of 3 permanent Decrees</b> to customize your colony's playstyle.</li>
        <li><b>⬆️ Lv.2 Upgrades:</b> right-click (or long-press) any room, surface structure, Prism, or Era-exclusive building to preview its exact <b>✨ Lv.2 perk</b> and upgrade it using 🌾, 🧱, 💎, and Era-scaled 🪙 Gold.</li>
        <li>Upgraded structures display a gilded <b>★2</b> badge and stronger stats (including <b>twin arrows/lances</b> against the Dark Witch).</li></ul>`,
  ],
  [
    "🌳 Magical Trees & 🔮 Purple Dome",
    `<p>Build <b>3 hospitals or 3 nurseries</b> to unlock a <b>Magical Tree</b> (max 2; keep 2+ cols from holes and 4+ cols apart).</p>
        <ul><li>Boosts nearby grass growth <b>2×</b> and zaps a predator within 5 cols every 12s while it has Magic Power.</li>
        <li><b>Lv.2 Magical Trees</b> fire <b>2 arrows per shot</b> at the Dark Witch.</li>
        <li>Every <b>3 minutes</b> (with a 3-2-1 countdown), the <b>50-second purple sky</b> arrives: grass grows <b>8× faster</b>, foragers gather bonus food, no food is eaten, and predators touching the dome catch <b>purple fire</b> and flee slowly!</li>
        <li><b>The Witch overrides the dome:</b> while a Dark Witch Sky is pending, active, or within 5s after it ends, the purple sky is cancelled and returns <b>45 seconds</b> after she is gone.</li></ul>`,
  ],
  [
    "🗼 Stone Lookout Spire",
    `<p>Unlocks at <b>600🌾</b> and costs <b>1,000🌾 & 50🧱</b> (key <b>R</b>, max 1; keep 2+ cols from holes).</p>
        <ul><li>Auto-alarms predators in radar range (12 cols, or 7 cols if grass beside it is &gt;80% tall), spending 8% energy per alarm.</li>
        <li><b>Lv.2 Lookout Spire</b> fires <b>2 arrows per shot</b> at the Dark Witch.</li>
        <li>Drains slowly in normal skies and recharges from the purple dome <b>only when positioned inside a Magical Tree's dome range</b>.</li></ul>`,
  ],
  [
    "💎 Prism-Shard Piercer (3m Depth)",
    `<p>Underground crystalline crossbow (key <b>I</b>, max 1) built on the <b>3m bottom row</b>.</p>
        <ul><li>Fires piercing crystal lances upward through the burrow to damage the <b>Dark Witch</b> and strike the <b>Barn Owl</b>.</li>
        <li><b>📕 + 💎 Resonant Ward:</b> each adjacent Talisman Book (up to 3) speeds up its Witch and Owl fire rate.</li>
        <li><b>⭐ Lv.2 Upgrade (Twin Crystal Lances):</b> right-click to upgrade—gains orbiting crystal motes and fires <b>2 staggered crystal lances</b> per shot at the Witch!</li></ul>`,
  ],
  [
    "🦉 Barn Owl & Feather Locks",
    `<p>Every <b>180s</b> for <b>24s</b>, a brooding <b>Barn Owl (6 HP)</b> enters the sky with a right-side countdown timer.</p>
        <ul><li>She hunts up to <b>2 ground pups</b>, then perches on unlocked attacking structures (Magical Trees & Stone Lookout Spires) to wrap them in layered feathers over <b>9s</b>.</li>
        <li>Feather-locked structures cannot fire or auto-alarm while locked. Trees, Spires, and the underground <b>Prism-Shard Piercer</b> can target her, and clicking her with the Dig tool also deals damage.</li>
        <li>During <b>Grace Sky</b>, after dropping all gift boxes, the <b>Good Fairy Brother</b> slowly purifies owl feathers over <b>6.5s</b> per structure.</li></ul>`,
  ],
  [
    "🪶 4-Floor Roost, Incubators & 4-Bird Fusion",
    `<p>Build up to <b>4 glowing nest Incubators</b> in empty dug underground tunnels (1 egg per incubator; no duplicate birds) and rest hatched birds on the <b>4-floor Bird Roost</b> (drag to move; right-click a floor to remove its bird).</p>
        <ul><li><b>🥈 Silver Egg (20💎, 18s):</b> hatches <b>Alicanto</b> (targets <b>coyotes</b>).</li>
        <li><b>🥇 Gold Egg (60💎, 36s):</b> hatches <b>Caladrius</b> (targets <b>hawks</b> in the sky).</li>
        <li><b>💎 Diamond Egg (80💎, 66s):</b> hatches <b>Huma</b> (targets <b>humans</b>).</li>
        <li><b>🔥 Mythic Egg (100💎, 120s):</b> hatches <b>Zhar-ptitsa / Firebird</b> (targets <b>owls</b>).</li>
        <li>Birds only leave their floor to hunt their assigned target when <b>all</b> attacking structures (Trees & Spires) are drained or Witch/Owl-locked, earning 🌾 food & 🧱 dirt on strikes.</li>
        <li><b>4-Bird Fusion:</b> once a Witch Sky is active and at least <b>1 Ghost Pup</b> is summoned, if <b>all 4 birds</b> are present, they fuse into one giant bird with all four birds' features, coil around the Witch for <b>12s</b>, and eliminate her to end her sky.</li></ul>`,
  ],
  [
    "🐣 Mythical Children (Fledgling Shields)",
    `<p>Right-click your planted <b>Mythic Roost Tree</b> to upgrade each hatched bird (<b>50🌾 · 20🧱 · 180🪙 · 8💎</b>) and hatch its smaller Child:</p>
        <ul><li><b>🥈 Glint</b> (Alicanto) shields pups vs Coyotes · <b>🥇 Sola</b> (Caladrius) vs Hawks · <b>💎 Zeph</b> (Huma) vs Humans · <b>🔥 Ember</b> (Zhar-ptitsa) vs any predator.</li>
        <li><b>Duty Switch:</b> while any attacking building (Tree/Spire) is powered &amp; unlocked, <b>Children are active</b> (swooping down to shield 3–4 surface pups) and Parents roost. If all attacking buildings are drained or locked, <b>Children roost</b> and <b>Parents launch</b> to attack.</li></ul>`,
  ],
  [
    "🧙‍♀️ Dark Witch Sky & 📕 Talismans",
    `<p>Losing <b>10 pups</b> in a cycle queues a <b>25s</b> countdown (with a 10s warning) before the <b>Dark Witch Sky</b> begins. The death count is saved, so refreshing the page won't reset it.</p>
        <ul><li>A broom-riding Witch glides in slowly, hexes exposed pups within <b>3 columns</b>, and summons <b>1 fast-diving Ghost Pup per Nursery</b> (up to <b>8</b>) moving through dug tunnels toward your Nurseries.</li>
        <li>After summoning ghosts, she channels a <b>3s Dark Sky-Strike</b> (<b>6s cooldown</b> between locks) onto nearby surface buildings, sealing them with thorny <b>W-runes</b> until unlocked by the <b>White Fairy</b>.</li>
        <li>Magical Trees, Spires (firing <b>2 arrows/shot at Lv.2</b>), and the underground <b>Prism-Shard Piercer</b> shoot at her; defeating her awards <b>💎 Diamonds</b> (25–50💎 by Sky Level) and resets the death count to 0.</li>
        <li>Place a <b>📕 Talisman Book</b> (<b>20🌾, 6🧱</b>, key <b>U</b>) in a tunnel—when a Ghost Pup enters it, the ghost is banished and fires a <b>golden ward ribbon</b> straight at the Witch for <b>-1 HP</b>!</li>
        <li><b>Drag &amp; drop</b> a Talisman to move it, or <b>right-click / long-press</b> to remove it for a half refund (10🌾, 3🧱).</li></ul>`,
  ],
  [
    "🔭 Starlight Condenser (Diamonds)",
    `<p>Surface structure (<b>150🌾, 35🧱</b>, key <b>Y</b>, max 1; keep 2+ cols from holes) that passively mines <b>💎 Diamonds</b>.</p>
        <ul><li><b>Night (78s):</b> condenses <b>1💎 every 30s</b> (~2💎 per full night).</li>
        <li><b>Purple Dome (50s):</b> condenses <b>1💎 every 16.5s</b> (~3💎) when placed inside a Magical Tree's dome.</li>
        <li>Pauses during daytime and rainstorms without losing progress. Drag to move; right-click to upgrade or dismantle.</li></ul>`,
  ],
  [
    "🌿 Bioluminescent Moss Chamber",
    `<p>Underground Air Lung (<b>16🌾, 6🧱, 4💎</b>, key <b>Z</b>) built in shallow <b>rows 1–3</b> (cannot be placed next to a Toilet).</p>
        <ul><li>When Bernoulli airflow is off—even if vents are mud-plugged or every hole is a Lv.3 crater—it slows O₂ drain by <b>35%</b> and trickles <b>+1.5 O₂/s</b>.</li>
        <li>Glows brighter cyan whenever it is actively keeping the colony breathing.</li></ul>`,
  ],
  [
    "🍯 Gilded Larder",
    `<p>Underground golden pantry (<b>65🪙, 14🧱</b>, key <b>L</b>, max <b>1</b>) built in any dug tunnel tile below the surface.</p>
        <ul><li>Periodically snacks from your food supply every 4s to feed up to 3 underground pups and steadily restore their life.</li>
        <li>Extends how long pups survive when all holes are sealed at <b>Lv.3 Craters</b> (longer grace window + slower hunger drain).</li>
        <li><b>Drag &amp; drop</b> to move to another empty dug tile; <b>right-click</b> (or long-press) for stats, Lv.2 upgrade, or half-refund removal.</li></ul>`,
  ],
  [
    "⛏️ Hidden Subterranean Discoveries",
    `<p>Every burrow hides underground pockets that glimmer faintly on adjacent dirt walls before you dig into them. Auto-diggers skip unrevealed Aquifers.</p>
        <ul><li><b>🌱 Rich Loam:</b> boosts any adjacent <b>Nursery</b> or <b>Moss Chamber</b> efficiency by <b>+35%</b> while dug (draggable; clear for 10🌾).</li>
        <li><b>🪙 Amber Gold Vein:</b> awards <b>+10–15🪙</b> immediately when unearthed (clear leftover flecks for 6🌾).</li>
        <li><b>🪵 Ancient Roots:</b> keeps that tile <b>flood-proof</b> so rooms and sheltering pups stay dry during storms (draggable; clear for 10🌾).</li>
        <li><b>💧 Natural Aquifer:</b> surges water when breached, leaks in storms, and slows drainage by <b>45%</b> while open. Right-click to <b>Undug</b> and seal it, or right-click twice to drain it permanently for <b>18🌾</b>.</li>
        <li><b>Tip:</b> on any dug discovery tile, the <b>1st right-click</b> opens Undug and the <b>2nd right-click</b> shows its info &amp; removal menu.</li></ul>`,
  ],
  [
    "🦡 Black-Footed Ferret & 🌵 Thorn-Plug Gates",
    `<p>Ferrets prowl unplugged <b>Lv.0–Lv.1</b> surface holes with a <b>3.5s warning</b>—packing the mound to Lv.2+ or mud-plugging scares them off (+2🪙). Inside, they hunt up to <b>2 sheltered pups</b>.</p>
        <ul><li><b>🌵 Thorn-Plug Gate (12🌾, 6🧱, key N, max 4):</b> placed in empty dug tunnels (rows 1–7). Pups and Bernoulli airflow pass freely, while Ferrets get repelled (<b>3 uses</b>, +4🪙) or cornered (+6🪙). Drag to move; right-click for half refund.</li>
        <li><b>Dead-End Collapse Trap:</b> lure a Ferret into an empty dead-end branch and <b>right-click → Undug</b> the choke-point tile behind it to collapse the pocket and capture it for <b>+8🪙</b>.</li></ul>`,
  ],
  [
    "✨ Underground Room Synergies",
    `<p>Placing matching rooms side by side links them with a glowing wall bridge and unlocks bonus effects while both tiles remain active and unflooded:</p>
        <ul><li><b>🏥 + 🌿 Purified Spores (Hospital + Moss Chamber):</b> cuts healing cost from <b>4🌾 → 2🌾</b> per pup and heals <b>25% faster</b>.</li>
        <li><b>🪺 + 🍯 Well-Fed Litter (Nursery + Gilded Larder):</b> cuts Nursery birth time by <b>20%</b> (20s → 16s) and grants newborn pups <b>45s of rain-sickness immunity</b>.</li>
        <li><b>📕 + 💎 Resonant Ward (Talisman + Prism-Shard Piercer):</b> each adjacent Talisman (up to 3) trims <b>1.1s</b> off Witch lance cooldown and <b>0.4s</b> off Barn Owl cooldown.</li>
        <li><b>🔥 + 🍯 Cozy Feast (Coterie Hearth + Gilded Larder):</b> boosts Hearth hold from <b>75% → 90%</b> and burn time from <b>30s → 40s</b>.</li>
        <li><b>🔥 + 🏥 Warm Ward (Coterie Hearth + Hospital):</b> pauses sheltered sick-pup death countdowns while the Hearth is lit.</li></ul>`,
  ],
  [
    "🔥 Coterie Hearth (Stay-Inside Chamber)",
    `<p>Build once underground in <b>rows 1–4</b> (<b>50🌾</b>, max 1, draggable). Press <b>H</b> or tap the Hearth button/tile to stoke it for <b>6🌾</b> (<b>45s cooldown</b> after burn):</p>
        <ul><li>Keeps <b>75% of foragers</b> cozily inside dry tunnels for <b>30s</b> even when surface holes are completely unpacked—so <b>Bernoulli O₂ airflow never stops</b>.</li>
        <li>The remaining 25% keep gathering food outside, while sheltered pups stay warm against Winter Frostbite.</li>
        <li>Goes offline if flooded (unless built on <b>🪵 Ancient Roots</b>).</li></ul>`,
  ],
  [
    "🪶 Passive Roost Auras & Crown of the Roost",
    `<p>Whenever a hatched Mythical Bird is perched on the planted <b>Roost Tree</b>, it provides an endgame passive perk (pauses while flying or if the tree is removed):</p>
        <ul><li><b>🥈 Alicanto — Gilded Retriever:</b> swoops to auto-collect expiring Phoenix Gold Boxes, Star-Shards, Winter Gifts, and Halloween Treats (skipping Tricks) right before they fade.</li>
        <li><b>🥇 Caladrius — Mercy Feather:</b> sends a healing feather every <b>20s</b> to cure 1 sick pup for free (0🌾), flies over a petrified <b>Stone Fairy Statue</b> to Moon-charge her by <b>+50% even without the Moon</b>, and cuts Moon-charging costs by <b>25%</b> (3💎·15🪙·225🌾).</li>
        <li><b>💎 Huma — Bountiful Wind &amp; Royal Ward:</b> extends Gilded Larder safe time (<b>75s → 120s</b>), trims Coterie Hearth cooldown (<b>45s → 30s</b>), and permanently binds up to <b>2 random surface buildings</b> against Witch-locks.</li>
        <li><b>🔥 Zhar-ptitsa — Everflame Core:</b> gently regenerates unlocked Magical Trees &amp; Lookout Spire (<b>+0.4%/s</b>) and scares away 1 surface Black-Footed Ferret every <b>90s</b>.</li>
        <li><b>👑 Crown of the Roost (All 4 Perched):</b> distills <b>+1💎 every 60s</b> directly from the carved trunk heartwood bezel.</li></ul>`,
  ],
  [
    "🌅 Equinox Bridge (Sun-Dial + Condenser)",
    `<p>Position your <b>☀️ Sun-Dial Beacon</b> and <b>🔭 Starlight Condenser</b> within <b>3 columns</b> of each other (both unlocked) to form a golden-cyan twilight arc.</p>
        <ul><li>Activates automatically during <b>Dawn (0–60s)</b> and <b>Sunset (140–205s)</b> when skies are clear.</li>
        <li><b>Twilight Condensing:</b> keeps the Condenser mining Diamonds at <b>35% of Night speed</b> instead of sitting idle.</li>
        <li><b>Equinox Glint:</b> distills <b>+1🪙 every 20s</b> at the center of the arc (boosted by Alicanto's Gilded Eye).</li></ul>`,
  ],
  [
    "🌌 Evolving Sky Levels (Lv.1 → Lv.3)",
    `<p>Every special sky (Purple Dome, Grace, Starfall, All Hallows', Wintertide, Dark Witch, and Wrath) evolves by <b>+1 Level every 3 completed cycles</b> (up to <b>Lv.3</b>):</p>
        <ul><li><b>Good Skies</b> grant stronger buffs, richer gifts, and extra perks (e.g., Purple Dome Lv.3 auto-heals all sick pups).</li>
        <li><b>Deadly &amp; Mixed Skies</b> scale up both danger and rewards.</li>
        <li>Tap the top <b>Sky Pill</b> anytime to view upcoming timers and exact <b>⬆️ Lv.2 vs Lv.1</b> / <b>Lv.3 vs Lv.2</b> changes.</li></ul>`,
  ],
  [
    "🎃 All Hallows' Sky (Temporary Event)",
    `<p>First at <b>395s</b> and then every <b>380s</b> when skies are clear, a <b>55-second</b> Harvest Moon Halloween Sky descends—bringing both perks and hazards that end cleanly when the sky lifts:</p>
        <ul><li><b>Good — 🎃 Trick-or-Treat Pumpkins:</b> click glowing pumpkins for Treats (🌾, 🧱, 🪙, or 💎) with a 25% Trick-Treat jump-scare that still awards +8🪙.</li>
        <li><b>Good — 🍬 Harvest Bounty:</b> <b>2×</b> alarm food &amp; gold, <b>1.5×</b> foraging, paused hunger drain, and <b>2× faster</b> Mythic Egg hatching.</li>
        <li><b>Bad — 🦇 Haunted Predators &amp; 🌫️ Graveyard Fog:</b> predators move <b>28% faster</b> and arrive <b>30% more often</b>, while fog slows Bernoulli O₂ refill by 40% and drains stale air 35% faster.</li>
        <li><b>Bad — 👻 Will-o'-Wisps:</b> haunt Magical Trees &amp; the Spire (+50% power drain)—click wisps to pop them for <b>+3🪙</b>!</li></ul>`,
  ],
  [
    "❄️ Wintertide Solstice Sky (Temporary Event)",
    `<p>Every <b>500s</b> when skies are clear, a <b>60-second</b> snowy Christmas sky arrives with Northern Lights and Santa's sleigh—every effect ends cleanly when the snow melts:</p>
        <ul><li><b>Good — 🎁 Sleigh Gift Drops:</b> click falling presents for festive rewards (🌾, 🧱, 🪙, +3💎, or <b>☕ Warm Cocoa</b> curing all sick pups &amp; +25% O₂).</li>
        <li><b>Good — 🎄 Cozy Burrow &amp; 🌌 Aurora:</b> predators arrive <b>35% less often</b> and move <b>20% slower</b>, hunger pauses, Nursery births run <b>30% faster</b>, and the Starlight Condenser mines at <b>50% Night speed</b>.</li>
        <li><b>Bad — 🧊 Frozen Prairie &amp; 🥶 Frostbite:</b> grass stops growing (0×), open-snow foragers walk <b>25% slower</b>, and pups outside away from Trees/Sun-Dial catch chill after ~6.5s.</li>
        <li><b>Bad — ❄️ Snow-Clogged Vents:</b> snowdrifts cap open burrow holes and pause Bernoulli airflow—click any snowdrift to shovel it off for <b>+4🧱 &amp; +2🪙</b>.</li></ul>`,
  ],
  [
    "☄️ Starfall / Meteor Shower (Temporary Event)",
    `<p>First at <b>115s</b> and then every <b>260s</b> when skies are clear, a <b>45-second</b> cosmic indigo meteor shower lights up the prairie (tap the top <b>Sky Pill</b> anytime to check upcoming timers):</p>
        <ul><li><b>Good — 🌠 Fallen Star-Shards:</b> tap or swipe landed shards before they cool for <b>+2–3💎</b>, <b>+10🪙</b>, or an instant <b>+40% power/energy overcharge</b> to your nearest Magical Tree or Stone Lookout Spire.</li>
        <li><b>Good — 🔮 Purple Charged Shards:</b> slowly descend directly onto your lowest-power unlocked Magical Tree or Lookout Spire (up to twice per shower), automatically recharging it by <b>+60%</b>.</li>
        <li><b>Good — 🔓 Golden Cleansing Shard:</b> up to <b>1 per shower</b>—if any surface building is <b>Owl-locked</b> or <b>Witch-locked</b>, a golden shard descends directly onto it and breaks the lock.</li>
        <li><b>Good — 🔭 Starfall Overdrive:</b> the Starlight Condenser mines Diamonds at <b>1.5× Night speed</b> throughout the shower.</li>
        <li><b>Bad — ☄️ Rogue Micro-Meteors:</b> flaming micro-meteors target surface mounds (Lv.1+) with a 3s reticle—tap to deflect them for <b>+4🧱 &amp; +3🪙</b>, or they chip the mound down by 1 level.</li></ul>`,
  ],
  [
    "☀️ Sun-Dial Beacon",
    `<p>Surface utility structure (<b>120🌾, 25🧱</b>, key <b>X</b>, max 1; keep 2+ cols from holes) synced to the sky cycle.</p>
        <ul><li><b>Daytime (80s):</b> generates <b>+3🌾 every 15s</b> and speeds up nearby foragers by <b>+10%</b> (within 3 cols).</li>
        <li><b>Rainstorms:</b> cuts burrow flood rise by <b>15%</b> and acts as a <b>1.5-column umbrella</b> shielding outside pups from rain sickness.</li></ul>`,
  ],
  [
    "🧚‍♀️ White Fairy & 🌙 Moon Healing",
    `<p>During a <b>Purple Dome</b>, if any surface building is Witch-locked, a <b>White Fairy</b> glides in from the right (<b>28s</b>) to unlock buildings one by one (<b>6s</b> each).</p>
        <ul><li>If she unlocks <b>more than 3 buildings</b>, she exhausts her magic and turns into a <b>🗿 Petrified Stone Statue</b> on the ground.</li>
        <li><b>How to heal her (2 nights):</b> drag the statue directly under the <b>Moon</b>, then at <b>Night</b> tap the Moon (<b>4💎, 20🪙, 300🌾</b>) to charge it. Each charged night heals <b>50%</b>; at 100% she ascends back to the sky.</li>
        <li><b>Right-click</b> (or long-press) the Fairy or Statue anytime to check her live healing checklist.</li></ul>`,
  ],
  [
    "🧚‍♀️ Why Heal the Stone Fairy (Statue Risk)",
    `<p>When the White Fairy exhausts her magic and turns into a <b>Petrified Stone Statue</b> on the ground, healing her over <b>2 charged nights</b> (<b>50% per night</b> under the Moon for <b>4💎, 20🪙, 300🌾</b>) is vital for your colony's survival:</p>
        <ul><li><b>Why heal her:</b> restoring her at 100% sends her ascending back to the sky and keeps your sister-fairy lineage alive—preventing <b>Wrath Sky</b> when the Fairy Brother arrives every 280s.</li>
        <li><b>If she stays a stone statue:</b> the next <b>Fairy Brother Sky (48s)</b> triggers the deadly <b>Wrath Sky</b> theme instead of Grace Sky.</li>
        <li><b>The Wrath Sky danger:</b> her brother enters angrily, hurls his war-wand to become a shadow-serpent after 2.5s, slips through any hole (even Lv.3 packed craters), devours <b>Talisman Books</b> in its path without stopping, ignores above-ground pups, and eliminates up to <b>3 sheltered underground pups</b> before returning to his wand.</li></ul>`,
  ],
  [
    "🔥 Golden Phoenix & 🪙 Gold",
    `<p>Every ~50s, a radiant <b>Golden Phoenix (3 HP)</b> soars across the sky.</p>
        <ul><li><b>Magical Trees</b> and the <b>Stone Lookout Spire</b> automatically fire arrows at it.</li>
        <li>Defeating it drops a glowing <b>Gold Box (+12🪙)</b> on the prairie that fades after 18s—tap it quickly to collect.</li></ul>`,
  ],
  [
    "🌅 Sky cycle, pace & eras",
    `<p>The sky loops every <b>283 seconds</b> through <b>dawn (60s), day (80s), sunset (65s), and night (78s)</b>, overridden during the 50s purple sky, the Witch sky, or storms.</p>
        <ul><li>Hazard pace starts gentle (0.35×) and scales gradually.</li>
        <li>Predators arrive sooner and more often as your coterie and the days grow.</li>
        <li>Complete Colony Levels to advance through all <b>5 Eras</b> and unlock new buildings, skies, and Decrees.</li></ul>`,
  ],
  [
    "⭐ Levels, XP, gold & diamonds",
    `<p>Finish a Colony Level's goals to level up, earn XP &amp; 🪙 Gold, and boost resource harvests. Clearing harder milestone levels also awards bonus <b>💎 Diamonds</b>.</p>
        <ul><li>Tap the 🪙 pill to trade gold (<b>40–180🪙</b> scaling by Era) for bonus 🌾 Food, 🧱 Dirt, and full pup healing.</li>
        <li><b>💾 Save Backups:</b> click the <b>Reset</b> button anytime to <b>📤 Export</b> your burrow as a <code>.json</code> file or <b>📥 Import</b> a saved backup.</li></ul>`,
  ],
  [
    "⭐ Veteran Pups",
    `<p>Any forager or digger who survives <b>4 days (120s)</b> or <b>2 rainstorms</b> is promoted to a named <b>Veteran Pup</b> wearing a crimson-and-gold scarf.</p>
        <ul><li><b>+20% speed:</b> Veterans forage, chew grass, and auto-dig 20% faster.</li>
        <li><b>2× weather toughness:</b> take twice as long to catch rain sickness or Wintertide Frostbite.</li>
        <li><b>Shelter Guide Aura:</b> pups within 2.5 columns of a Veteran dive underground <b>35% faster</b> on alarms or Shelter.</li></ul>`,
  ],
  [
    "⌨️ Keyboard shortcuts",
    `<ul><li><b>A</b> Dig · <b>S</b> Flat · <b>D</b> Pack</li>
        <li><b>F</b> Nursery · <b>G</b> Toilet · <b>K</b> Hospital · <b>Z</b> Moss · <b>L</b> Larder · <b>H</b> Hearth · <b>I</b> Prism · <b>J</b> Diggers</li>
        <li><b>T</b> Tree · <b>R</b> Spire · <b>Y</b> Condenser · <b>X</b> Sun-Dial · <b>U</b> Talisman · <b>N</b> Thorn-Plug Gate</li>
        <li><b>1 / 2 / 3</b> Hawk, Coyote, Human alarms · <b>V</b> Heal sick pups</li>
        <li><b>Drag &amp; drop</b> any room, surface structure, or Era-exclusive building to move it; <b>right-click</b> (or <b>long-press</b> on mobile) for info, <b>Lv.2 upgrade</b>, <b>Undug</b>, or removal.</li>
        <li><b>B</b> Shelter · <b>M</b> Town map · <b>P</b> Pause · <b>C</b> Codex</li></ul>`,
  ],
];
let codexOpen = false,
  codexPage = 0,
  codexWasPaused = false;
function renderCodex() {
  const [t, body] = CODEX[codexPage];
  setText("codex-count", `FIELD GUIDE ${codexPage + 1}/${CODEX.length}`);
  setText("codex-title", t);
  document.getElementById("codex-body").innerHTML = body;
  document.getElementById("codex-body").scrollTop = 0;
  document.getElementById("codex-dots").innerHTML = CODEX.map(
    (_, i) => `<i class="${i === codexPage ? "on" : ""}"></i>`,
  ).join("");
  document.getElementById("codex-prev").style.visibility =
    codexPage === 0 ? "hidden" : "visible";
  document.getElementById("codex-next").textContent =
    codexPage === CODEX.length - 1 ? "Done ✓" : "Next ▶";
}
function openCodex(page) {
  if (!state) return;
  if (!codexOpen) {
    codexWasPaused = state.paused;
    state.paused = true;
    syncPauseUI();
  }
  codexOpen = true;
  codexPage = page || 0;
  document.getElementById("codex-overlay").classList.remove("hidden");
  renderCodex();
}
function closeCodex() {
  if (!codexOpen) return;
  codexOpen = false;
  document.getElementById("codex-overlay").classList.add("hidden");
  if (state) {
    state.paused = codexWasPaused;
    syncPauseUI();
  }
}
function stepCodex(d) {
  const n = codexPage + d;
  if (n >= CODEX.length) return closeCodex();
  codexPage = Math.max(0, n);
  renderCodex();
}

function shelterSealed() {
  return (
    state.entrances.length > 0 && state.entrances.every((e) => e.level >= 3)
  );
}

const ROOM_COST = {
  nursery: { food: cc(12), dirt: cc(4) },
  toilet: { food: cc(8), dirt: cc(4) },
  hospital: { food: cc(10), dirt: cc(5) },
  moss: { food: cc(16), dirt: cc(6), diamonds: 4 },
};
const ROOM_NAMES = {
  nursery: "🪺 Nursery",
  toilet: "🚽 Toilet",
  hospital: "🏥 Hospital",
  moss: "🌿 Moss Chamber",
};
let menuCtx = null;

function closeRoomMenu() {
  menuCtx = null;
  const m = document.getElementById("room-menu");
  if (m) m.classList.remove("show");
}
function roomCellAt(clientX, clientY) {
  if (!state || state.view !== "burrow") return null;
  const cell = burrowCellAt(clientX, clientY);
  return cell && state.rooms[cell.row][cell.col] ? cell : null;
}
function startHealOrder() {
  closeRoomMenu();
  if (!state || !state.running || state.paused) return;
  const rooms = getRoomCounts(false);
  if (rooms.hospital === 0) {
    toast(
      "🌊 Your hospital is flooded and offline. Wait for the water to drain.",
      4500,
    );
    return;
  }
  const sick = state.dogs.filter((d) => d.sick > 0);
  if (sick.length === 0) {
    toast("💚 No sick pups right now.", 2500);
    return;
  }
  state.healOrder = true;
  const healCostNow = typeof getHospitalHealCost === "function" ? getHospitalHealCost() : cc(4);
  const outside = sick.filter((d) => !(d.y > 1.0 && d.lock !== "out")).length;
  if (outside > 0) {
    toast(
      `💊 Healing ordered (${healCostNow}🌾/pup). ${outside} sick pup${outside > 1 ? "s are" : " is"} still outside: press 🏠 Shelter (B) to bring them in.`,
      7000,
    );
  } else {
    toast(
      `💊 Healing started (${healCostNow}🌾/pup): sick pups are being treated in the shelter.`,
      4000,
    );
  }
  sfx.playBuild();
  addPopup(
    "💊 Healing!",
    layout.width * 0.5,
    layout.surfaceHeight - 30,
    "#fda4af",
  );
}
function removeRoomAt(row, col) {
  closeRoomMenu();
  if (!state || !state.running || state.paused) return;
  const room = state.rooms[row][col];
  if (!room) return;
  const cost = ROOM_COST[room];
  const rf = Math.floor(cost.food / 2),
    rd = Math.floor(cost.dirt / 2),
    rdia = Math.floor((cost.diamonds || 0) / 2);
  state.rooms[row][col] = null;
  if (state.roomLevels && state.roomLevels[row]) state.roomLevels[row][col] = 1;
  state.food += rf;
  state.dirt += rd;
  if (rdia > 0) state.diamonds = (state.diamonds || 0) + rdia;
  const px = layout.gridLeft + (col + 0.5) * layout.tileW,
    py = layout.gridTop + (row + 0.5) * layout.tileH;
  sfx.playBuild();
  spawnParticles(px, py, ["#a8a29e", "#d6d3d1", "#78716c"], 12, 0.9);
  addPopup(
    `Removed ${ROOM_NAMES[room]} (+${rf}🌾 +${rd}🧱)`,
    px,
    py,
    "#fde68a",
  );
  updateHUD();
  updateObjectivesUI();
}
function healProgressHtml() {
  const sickEntries = state.dogs
    .map((d, idx) => ({ d, pupNum: idx + 1 }))
    .filter(({ d }) => d.sick > 0);
  if (!sickEntries.length) return "";
  return sickEntries
    .map(({ d, pupNum }) => {
      const { p, stage } = healStage(d);
      const mark =
        stage === 0
          ? '<span style="color:#facc15;font-size:15px;line-height:1">●</span>'
          : `<span style="color:#4ade80;font-weight:900;letter-spacing:1px">${"+".repeat(stage)}</span>`;
      const underground = d.y > 1.0 && d.lock !== "out";
      const status = d.healing
        ? "healing"
        : !underground
          ? "outside: needs shelter"
          : state.healOrder
            ? "waiting/bed cap"
            : "sick";
      return `<div style="display:flex;justify-content:space-between;gap:8px;font-weight:800;font-size:11px;padding:2px 0"><span>🤒 Pup #${pupNum} ${mark}</span><span style="opacity:.75">${Math.round(p * 100)}% · ${status}</span></div>`;
    })
    .join("");
}
function refreshRoomMenuProgress() {
  if (!menuCtx || !state) return;
  if (state.rooms[menuCtx.row][menuCtx.col] !== menuCtx.room) {
    closeRoomMenu();
    return;
  }
  const el = document.getElementById("rm-progress");
  if (el) el.innerHTML = healProgressHtml();
}
function roomInfoText(room) {
  const rooms = getRoomCounts(true);
  const live = getRoomCounts(false);
  const off = live[room] < rooms[room] ? " (some are flooded and offline)" : "";
  if (room === "nursery") {
    const syn = typeof hasWellFedLitterSynergy === "function" && hasWellFedLitterSynergy()
      ? " 🍯 Well-Fed Litter active (-20% birth time + 45s newborn rain immunity)."
      : "";
    return `Houses ${NURSERY_CAPACITY} pups each (1 incubator/room, leave 1 tile gap). Colony ${state.dogs.length}/${getMaxCoterieCapacity()} with ${rooms.nursery} nurser${rooms.nursery === 1 ? "y" : "ies"}.${state.birthStatus ? " Births: " + state.birthStatus + "." : " Births are on."}${syn}${off}`;
  }
  if (room === "toilet")
    return `Services up to ${TOILET_PUP_CAP} pups each (${rooms.toiletEff * TOILET_PUP_CAP} total) & composts +2🌾 when 95%+ clean. Hygiene: ${Math.round(state.hygiene)}%.${off}`;
  if (room === "hospital") {
    const hCost = typeof getHospitalHealCost === "function" ? getHospitalHealCost() : cc(4);
    const syn = typeof hasPurifiedSporesSynergy === "function" && hasPurifiedSporesSynergy()
      ? " 🌿 Purified Spores active (+25% heal speed)."
      : "";
    return `${HOSPITAL_BED_CAP} beds per room (${live.hospitalEff * HOSPITAL_BED_CAP} active beds). Heals sheltered sick pups for ${hCost}🌾 each${state.hygiene < 50 ? " (50% speed: low hygiene)" : ""}.${syn}${off}`;
  }
  if (room === "moss") {
    const syn = typeof hasPurifiedSporesSynergy === "function" && hasPurifiedSporesSynergy()
      ? " 🏥 Purified Spores active with adjacent Hospital."
      : "";
    return `Air Lung (rows 1–3, away from Toilets): slows O₂ drain by 35% & trickles +1.5 O₂/s even when vents are plugged or all holes are Lv.3.${syn}${off}`;
  }
  return "";
}
function openRoomMenu(clientX, clientY, cell) {
  if (
    !state ||
    !state.running ||
    state.paused ||
    state.view !== "burrow" ||
    !cell
  )
    return false;
  const room = state.rooms[cell.row][cell.col];
  const menu = document.getElementById("room-menu");
  if (!room || !menu) return false;
  menuCtx = { room, row: cell.row, col: cell.col };
  const cost = ROOM_COST[room];
  const rf = Math.floor(cost.food / 2),
    rd = Math.floor(cost.dirt / 2);
  let html = `<div class="rm-title">${ROOM_NAMES[room]}</div><div class="rm-sub">${roomInfoText(room)}</div>`;
  if (room === "hospital") {
    const sick = state.dogs.filter((d) => d.sick > 0);
    const flooded = getRoomCounts(false).hospital === 0;
    html += `<button type="button" id="rm-heal" style="margin-bottom:6px" ${flooded || sick.length === 0 ? "disabled" : ""}>💊 Heal pups [V]${sick.length ? ` (${sick.length})` : ""}${state.healOrder ? " · active" : ""}</button>`;
    html += `<button type="button" id="rm-autoheal" class="rm-cancel" style="margin-bottom:6px">🩺 Auto-heal in shelter: ${state.autoHeal ? "ON" : "OFF"}</button>`;
    if (sick.length === 0)
      html += '<div class="rm-sub">No sick pups right now.</div>';
    html += `<div id="rm-progress" style="max-height:130px;overflow-y:auto;margin-bottom:4px;padding-right:2px">${healProgressHtml()}</div>`;
  }
  if (typeof isRoomLv2 === "function" && !isRoomLv2(cell.row, cell.col) && typeof formatUpgradeBtnLabel === "function") {
    html += `<button type="button" id="rm-upgrade" style="margin-bottom:6px">${formatUpgradeBtnLabel(room)}</button>`;
  } else if (typeof isRoomLv2 === "function" && isRoomLv2(cell.row, cell.col)) {
    html += '<div class="rm-sub" style="color:#fde047">⭐ Upgraded to Lv.2</div>';
  }
  html += `<button type="button" class="rm-cancel" id="rm-remove">🗑️ Remove room (+${rf}🌾 +${rd}🧱)</button>`;
  html +=
    '<button type="button" class="rm-cancel" id="rm-cancel">Close</button>';
  menu.innerHTML = html;
  menu.classList.add("show");
  const mw = menu.offsetWidth,
    mh = menu.offsetHeight;
  menu.style.left =
    Math.max(8, Math.min(window.innerWidth - mw - 8, clientX - mw / 2)) + "px";
  menu.style.top =
    Math.max(
      8,
      Math.min(
        window.innerHeight - mh - 8,
        clientY - mh - 12 < 8 ? clientY + 12 : clientY - mh - 12,
      ),
    ) + "px";
  document.getElementById("rm-heal")?.addEventListener("click", startHealOrder);
  document.getElementById("rm-autoheal")?.addEventListener("click", () => {
    state.autoHeal = !state.autoHeal;
    toast(
      `🩺 Hospital Auto-Heal ${state.autoHeal ? "enabled" : "disabled"}.`,
      2500,
    );
    openRoomMenu(clientX, clientY, cell);
  });
  document.getElementById("rm-upgrade")?.addEventListener("click", () => {
    if (typeof upgradeRoomAt === "function") upgradeRoomAt(cell.row, cell.col);
  });
  document
    .getElementById("rm-cancel")
    ?.addEventListener("click", closeRoomMenu);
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
    removeRoomAt(cell.row, cell.col);
  });
  return true;
}

function shelterPups() {
  if (!state || !state.running || state.paused) return;
  if (state.sealed) {
    toast(
      "🔒 Every hole is a Lv.3 crater: nobody can go in or out. Flatten one hole to Lv.2 or lower (S) to reopen.",
      5000,
    );
    return;
  }
  const foragers = state.dogs.filter((d) => d.role === "forager");
  if (foragers.length === 0) {
    addPopup(
      "No foragers outside to shelter",
      layout.width * 0.5,
      layout.surfaceHeight - 20,
      "#fca5a5",
    );
    return;
  }
  const stormSecs = state.isStorm
    ? state.weatherTimer / Math.max(0.3, state.pace || 1) + 1
    : 0;
  const duration = Math.min(24, Math.max(6, stormSecs));
  foragers.forEach((d) => {
    d.state = "hiding";
    d.hideTimer = duration;
  });
  sfx.playAlarm("human", false);
  const sentinel = state.dogs.find((d) => d.role === "sentinel");
  const sx = sentinel
    ? layout.gridLeft + sentinel.x * layout.tileW
    : layout.width * 0.5;
  state.sonarRings.push({
    x: sx,
    y: layout.surfaceHeight - 14,
    radius: 8,
    maxRadius: 190,
    color: "#60a5fa",
    alpha: 0.95,
  });
  const cap = getTunnelShelterCapacity();
  addPopup(
    `🏠 Sheltering (${foragers.length} pups / ${cap} tunnel slots)`,
    sx,
    layout.surfaceHeight - 34,
    "#93c5fd",
  );
  if (state.tutorial)
    state.tutorial.shelterCount = (state.tutorial.shelterCount || 0) + 1;
  updateHUD();
  checkTutorialProgress();
}

// ---- Dark Witch Sky, Witch Boss, Ghost Pups & Talisman Books ----
function findTunnelPathToNursery(startCol, targetR, targetC) {
  if (!state || state.grid[0][startCol] !== 1) return null;
  const queue = [{ r: 0, c: startCol, path: [{ r: 0, c: startCol }] }];
  const visited = new Set([`0,${startCol}`]);
  const dirs = [
    [1, 0],
    [0, -1],
    [0, 1],
    [-1, 0],
  ];
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.r === targetR && cur.c === targetC) return cur.path;
    for (const [dr, dc] of dirs) {
      const nr = cur.r + dr,
        nc = cur.c + dc;
      const key = `${nr},${nc}`;
      if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS || visited.has(key))
        continue;
      if (state.grid[nr][nc] !== 1) continue;
      const room = state.rooms[nr][nc];
      if (room && !(nr === targetR && nc === targetC)) continue;
      visited.add(key);
      queue.push({ r: nr, c: nc, path: [...cur.path, { r: nr, c: nc }] });
    }
  }
  return null;
}

function getNurseryTargets() {
  const list = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (state.rooms[r][c] === "nursery") list.push({ r, c });
    }
  }
  return list;
}

function isWitchSuppressingStructure(worldX) {
  const wc = state && state.witchCycle;
  if (!wc || !wc.active || !wc.witch || wc.witch.hp <= 0) return false;
  const witchCol = Math.floor((wc.witch.x - layout.gridLeft) / layout.tileW);
  const structCol = Math.floor((worldX - layout.gridLeft) / layout.tileW);
  return Math.abs(structCol - witchCol) <= WITCH_RANGE_COLS;
}

function fireStructureArrowAtWitch(fromX, fromY, color = "#fde047", delay = 0) {
  const wc = state && state.witchCycle;
  if (!wc || !wc.active || !wc.witch || wc.witch.hp <= 0) return;
  state.arrows = state.arrows || [];
  state.arrows.push({
    x: fromX,
    y: fromY,
    sx: fromX,
    sy: fromY,
    angle: 0,
    pid: "witch",
    species: "witch-hunter",
    color,
    tx: wc.witch.x,
    ty: wc.witch.y,
    delay,
    t: 0,
    dur: 0.45,
    arc: -28,
    trail: [],
    hit: false,
    hitWitch: true,
  });
}

function fireStructureArrowAtOwl(fromX, fromY, color = "#fbbf24") {
  const owl = typeof getActiveBarnOwl === "function" ? getActiveBarnOwl() : null;
  if (!owl) return;
  state.arrows = state.arrows || [];
  state.arrows.push({
    x: fromX,
    y: fromY,
    sx: fromX,
    sy: fromY,
    angle: 0,
    pid: "owl",
    species: "owl-hunter",
    color,
    tx: owl.x,
    ty: owl.y,
    delay: 0,
    t: 0,
    dur: 0.45,
    arc: -24,
    trail: [],
    hit: false,
    hitOwl: true,
  });
}

function updateBarnOwlTargeting(dt) {
  const owl = typeof getActiveBarnOwl === "function" ? getActiveBarnOwl() : null;
  if (!owl) return;

  const owlCol = Math.floor((owl.x - layout.gridLeft) / layout.tileW);

  // Magical Trees target Barn Owl within 5 columns when not owl-locked or witch-locked
  (state.trees || []).forEach((t) => {
    if (!t || t.owlLocked || t.witchLocked) return;
    if (t.magicPower !== undefined && t.magicPower <= 0) return;
    const treeCol = Math.floor(t.x);
    if (Math.abs(treeCol - owlCol) > 5) return;
    t.owlCd = Math.max(0, (t.owlCd || 0) - dt);
    if (t.owlCd <= 0) {
      t.owlCd = 3.2;
      fireStructureArrowAtOwl(layout.gridLeft + t.x * layout.tileW, layout.surfaceHeight - 54, "#c4b5fd");
    }
  });

  // Stone Lookout Spires target Barn Owl within 12 columns when not owl-locked or witch-locked
  (state.spires || []).forEach((s) => {
    if (!s || s.owlLocked || s.witchLocked) return;
    if (s.energy !== undefined && s.energy <= 0) return;
    const spireCol = Math.floor(s.x);
    if (Math.abs(spireCol - owlCol) > 12) return;
    s.owlCd = Math.max(0, (s.owlCd || 0) - dt);
    if (s.owlCd <= 0) {
      s.owlCd = 3.5;
      fireStructureArrowAtOwl(layout.gridLeft + s.x * layout.tileW, layout.surfaceHeight - 74, "#fbbf24");
    }
  });
}

function damageWitch(amount = 1) {
  const wc = state && state.witchCycle;
  if (!wc || !wc.active || !wc.witch || wc.witch.hp <= 0) return;
  wc.witch.hp = Math.max(0, wc.witch.hp - amount);
  spawnParticles(
    wc.witch.x,
    wc.witch.y,
    ["#fde047", "#c084fc", "#ffffff"],
    10,
    0.8,
  );
  if (wc.witch.hp <= 0) {
    wc.active = false;
    wc.timeLeft = 0;
    wc.ghosts = [];
    wc.cycleDeaths = 0;
    wc.pendingTimer = 0;
    wc.warned10s = false;
    const wDia = typeof getSkyScaled === "function" ? getSkyScaled("witch", "rewardDia", 25) : 25;
    state.diamonds = (state.diamonds || 0) + wDia;
    if (typeof recordSkyCycleComplete === "function") recordSkyCycleComplete("witch");
    wc.lockTarget = null;
    wc.summon = null;
    wc.summonDone = false;
wc.witchEndAt = state.time;
    state.stats.witchKills = (state.stats.witchKills || 0) + 1;
    if (typeof sfx !== "undefined" && sfx.playMilestone) sfx.playMilestone();
    spawnParticles(
      wc.witch.x,
      wc.witch.y,
      ["#67e8f9", "#fde047", "#f0abfc", "#ffffff"],
      28,
      1.2,
    );
    addPopup(
      "💎 Witch Defeated! +25 Diamonds!",
      wc.witch.x,
      wc.witch.y - 16,
      "#67e8f9",
    );
    toast(
      "💎 The Witch is defeated! +25 Diamonds earned and death counter reset to 0.",
      7500,
    );
    updateHUD();
  }
}

function getSurfaceBuildings() {
  const list = [];
  (state.trees || []).forEach((obj) => list.push({ type: "tree", label: "Magical Tree", obj, yOff: 42 }));
  (state.spires || []).forEach((obj) => list.push({ type: "spire", label: "Lookout Spire", obj, yOff: 52 }));
  (state.condensers || []).forEach((obj) => list.push({ type: "condenser", label: "Starlight Condenser", obj, yOff: 38 }));
  (state.sundials || []).forEach((obj) => list.push({ type: "sundial", label: "Sun-Dial Beacon", obj, yOff: 36 }));
  return list;
}

function drawWitchLockSeal(x, y, sf) {
  const t = state.time;
  const pulse = 0.85 + 0.15 * Math.sin(t * 4.5 + x * 0.05);
  const r = 13.5 * sf;

  ctx.save();
  ctx.translate(x, y);

  // Dark cursed aura behind the seal
  const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 2.1);
  aura.addColorStop(0, "rgba(15, 5, 24, 0.72)");
  aura.addColorStop(0.55, `rgba(126, 34, 206, ${0.32 * pulse})`);
  aura.addColorStop(1, "rgba(15, 5, 24, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.1, 0, Math.PI * 2);
  ctx.fill();

  // Black devilish thorny roots wrapped like a necklace around the seal
  ctx.strokeStyle = "#09070c";
  ctx.lineWidth = 3.2 * sf;
  ctx.lineCap = "round";
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.25) {
      const wobble = Math.sin(a * 6 + i * 2.4) * 2.4 * sf;
      const rx = Math.cos(a) * (r + 3.2 * sf + wobble);
      const ry = Math.sin(a) * (r + 2.2 * sf + wobble * 0.8);
      if (a === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.closePath();
    ctx.stroke();
  }

  // Devilish jagged thorns & hanging root tendrils
  ctx.fillStyle = "#09070c";
  ctx.strokeStyle = "#1e1b2e";
  ctx.lineWidth = 1.0 * sf;
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI * 2) / 8 + 0.2;
    const bx = Math.cos(ang) * (r + 2.8 * sf);
    const by = Math.sin(ang) * (r + 2.2 * sf);
    const tx = Math.cos(ang + 0.18) * (r + 9.5 * sf);
    const ty = Math.sin(ang + 0.18) * (r + 8.5 * sf);
    const px = Math.cos(ang - 0.18) * (r + 5.0 * sf);
    const py = Math.sin(ang - 0.18) * (r + 4.5 * sf);
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(tx, ty);
    ctx.lineTo(px, py);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Circle medallion
  ctx.fillStyle = "rgba(18, 6, 30, 0.92)";
  ctx.strokeStyle = `rgba(216, 180, 254, ${0.85 * pulse})`;
  ctx.lineWidth = 2.0 * sf;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner crimson-violet ring
  ctx.strokeStyle = "rgba(244, 63, 94, 0.7)";
  ctx.lineWidth = 1.0 * sf;
  ctx.beginPath();
  ctx.arc(0, 0, r - 2.6 * sf, 0, Math.PI * 2);
  ctx.stroke();

  // Sharp stylized "W" rune inside the circle
  ctx.strokeStyle = "#f5d0fe";
  ctx.lineWidth = 2.4 * sf;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-6.5 * sf, -4.5 * sf);
  ctx.lineTo(-3.4 * sf, 5.0 * sf);
  ctx.lineTo(0, -1.5 * sf);
  ctx.lineTo(3.4 * sf, 5.0 * sf);
  ctx.lineTo(6.5 * sf, -4.5 * sf);
  ctx.stroke();

  ctx.restore();
}

function drawAllWitchLocks() {
  if (!state || state.view !== "burrow") return;
  const sf = treeScale();
  const base = layout.surfaceHeight - 2;
  getSurfaceBuildings().forEach((b) => {
    if (!b.obj.witchLocked) return;
    const bx = layout.gridLeft + b.obj.x * layout.tileW;
    drawWitchLockSeal(bx, base - b.yOff * sf, sf);
  });
}

const WITCH_ANIM_SPEED = 0.55; // 1 = original speed, lower = slower
function getMobileWitchScale() {
  if (typeof layout === "undefined" || !layout) return 1;
  const isCompact = layout.width <= 720 || (layout.surfaceHeight || 180) <= 135;
  if (!isCompact) return 1;
  const wRatio = Math.max(0, Math.min(1, (layout.width - 300) / 420));
  return 0.58 + (0.78 - 0.58) * wRatio;
}
function scaledWitchHandPositions(w) {
  const hands = witchHandPositions(w);
  const ws = getMobileWitchScale();
  if (ws === 1) return hands;
  return hands.map((h) => ({
    x: w.x + (h.x - w.x) * ws,
    y: w.y + (h.y - w.y) * ws,
  }));
}
function updateWitchCycle(dt) {
  if (!state.witchCycle) {
    state.witchCycle = {
      cycleDeaths: 0,
      pendingTimer: 0,
      warned10s: false,
      active: false,
      timeLeft: 0,
      witch: null,
      ghosts: [],
      ghostSummoned: false,
      skyFade: 0,
      fx: [],
      summon: null,
      flashT: 0,
      nextFlash: 3,
    };
  }
  const wc = state.witchCycle;
  if (!wc.fx) wc.fx = [];

  const suppressBrotherSkyForWitch = (shatterActive) => {
    const bs = state.brotherSky;
    if (!bs) return;
    const now = state.time || 0;
    if (shatterActive && bs.active) {
      const wasWrath = bs.mode === "deadly" || !!state.fairyStatue;
      bs.active = false;
      bs.timeLeft = 0;
      bs.skyAlpha = 0;
      bs.brother = null;
      if (Array.isArray(bs.snakes)) bs.snakes = [];
      if (Array.isArray(bs.bolts)) bs.bolts = [];
      if (Array.isArray(bs.beams)) bs.beams = [];
      if (Array.isArray(bs.blessings)) bs.blessings = [];
      if (Array.isArray(bs.fx)) bs.fx = [];
      if (Array.isArray(bs.particles)) bs.particles = [];
      bs.nextTriggerAt = Math.max(bs.nextTriggerAt || 0, now + 90);
      toast(
        wasWrath
          ? "🧙‍♀️ The Witch's darkness overrides and shatters Wrath Sky!"
          : "🧙‍♀️ The Witch's darkness overrides and shatters Grace Sky!",
        4500,
      );
      addPopup(
        wasWrath ? "🧙‍♀️ Wrath Sky shattered!" : "🧙‍♀️ Grace Sky shattered!",
        layout.width * 0.5,
        64,
        "#c084fc",
      );
    } else if (!bs.active) {
      bs.nextTriggerAt = Math.max(bs.nextTriggerAt || 0, now + 15);
    }
  };
  const targetFade = wc.active ? 1 : 0;
  wc.skyFade =
    (wc.skyFade || 0) +
    (targetFade - (wc.skyFade || 0)) * Math.min(1, dt * 1.6);

  if (wc.pendingTimer > 0 && !wc.active) {
    suppressBrotherSkyForWitch(false);
    // Hold countdown while Night is active so Night finishes its full duration first
    if (!isNightLockedPhase()) {
      wc.pendingTimer = Math.max(0, wc.pendingTimer - dt);
    }
    if (!wc.warned10s && wc.pendingTimer <= WITCH_WARN_BEFORE && !isNightLockedPhase()) {
      wc.warned10s = true;
      toast(
        "⚠️ SHELTER ALL PUPS UNDERGROUND! Dark Witch Sky & Witch arrive in 10s—pups outside will be killed!",
        8000,
      );
      addPopup(
        "⚠️ SHELTER ALL PUPS UNDERGROUND!",
        layout.width * 0.5,
        48,
        "#f87171",
      );
    }
    // Omen: dark wisps creep in from the left during the warning
    if (wc.warned10s && !isNightLockedPhase() && Math.random() < dt * 6) {
      wc.fx.push({
        type: "wisp",
        x: -10,
        y: 20 + Math.random() * (layout.surfaceHeight - 40),
        vx: 30 + Math.random() * 40,
        vy: (Math.random() - 0.5) * 10,
        t: 0,
        dur: 2.2,
        r: 2 + Math.random() * 2,
        color: "#a855f7",
      });
    }
    if (wc.fx.length) {
      wc.fx.forEach((f) => {
        f.t += dt;
        if (f.type === "wisp") {
          f.x += f.vx * dt;
          f.y += f.vy * dt;
        }
      });
      wc.fx = wc.fx.filter((f) => f.t < f.dur);
    }
    if (wc.pendingTimer <= 0 && !isNightLockedPhase()) {
      wc.active = true;
      wc.timeLeft = WITCH_SKY_DURATION;
      suppressBrotherSkyForWitch(true);
      wc.lockTarget = null;
      wc.wardBlockedObjs = [];
      wc.summonDone = false;
      wc.ghostSummoned = false;
      wc.ghosts = [];
      wc.summon = null;
      wc.fx = [];
      wc.flashT = 0;
      wc.nextFlash = 2.5;
      wc.witch = {
        x: -90,
        y: -40,
        startX: -90,
        startY: -40,
        entryT: 0,
        appear: 0,
        sweepPhase: -Math.PI / 2,
        hp: typeof getSkyScaled === "function" ? getSkyScaled("witch", "hp", WITCH_MAX_HP) : WITCH_MAX_HP,
        maxHp: typeof getSkyScaled === "function" ? getSkyScaled("witch", "hp", WITCH_MAX_HP) : WITCH_MAX_HP,
        attackCd: 3.0,
        phase: 0,
        hitFlash: 0,
        castAnim: 0,
        castGlow: 0,
        casting: false,
        castWait: 0,
        dir: 1,
        tilt: 0,
      };
      wc.fx.push({
        type: "ring",
        x: layout.gridLeft + layout.tileW * 0.75,
        y: Math.max(36, layout.surfaceHeight - 56),
        t: 0,
        dur: 2.4,
        maxR: 120,
        color: "#c084fc",
      });
      if (typeof sfx !== "undefined" && sfx.playWitchSkyStart)
        sfx.playWitchSkyStart();
      toast(
        "🧙‍♀️ Dark Witch Sky! A Witch glides in on her broom and will summon up to 4 Ghost Pups toward Nurseries!",
        8000,
      );
      addPopup("🧙‍♀️ DARK WITCH SKY!", layout.width * 0.5, 42, "#c084fc");
    }
    return;
  }

  if (!wc.active) {
    if (wc.fx.length) wc.fx.length = 0;
    return;
  }

  wc.timeLeft = Math.max(0, wc.timeLeft - dt);
  if (wc.timeLeft <= 0 || !wc.witch || wc.witch.hp <= 0) {
    if (wc.active && (!wc.witch || wc.witch.hp > 0)) {
      wc.cycleDeaths = 0;
      wc.pendingTimer = 0;
      wc.warned10s = false;
      if (typeof recordSkyCycleComplete === "function") recordSkyCycleComplete("witch");
      toast('🌅 Dark Witch Sky ended. Normal sky returns and death count resets to 0.', 6500);
      addPopup('🌅 Normal sky · Deaths reset to 0', layout.width * 0.5, 44, '#fde68a');
    }
    wc.active = false;
    wc.witchEndAt = state.time;
    wc.witch = null;
    wc.lockTarget = null;
    wc.wardBlockedObjs = [];
    wc.summonDone = false;
    wc.ghosts = [];
    wc.summon = null;
    wc.fx = [];
    return;
  }

  suppressBrotherSkyForWitch(true);
  const w = wc.witch;
  const wdt = dt * WITCH_ANIM_SPEED;
  w.phase += wdt * 2.6;
  w.hitFlash = Math.max(0, (w.hitFlash || 0) - dt);
  w.castAnim = Math.max(0, (w.castAnim || 0) - wdt);
  w.entryT = Math.min(1, (w.entryT || 0) + wdt / WITCH_ENTRY_DUR);
  w.appear = Math.min(1, w.entryT * 3);

  // ---- Slow graceful patrol (slower still while casting) ----
  w.sweepPhase += wdt * WITCH_SWEEP_SPEED * (w.casting ? 0.3 : 1);
  const spanW = Math.max(120, layout.gridWidth - layout.tileW * 1.5);
  const patrolX =
    layout.gridLeft +
    layout.tileW * 0.75 +
    (Math.sin(w.sweepPhase) + 1) * 0.5 * spanW;
  const patrolY = Math.max(
    34,
    layout.surfaceHeight - 54 + Math.sin(w.phase * 0.8) * 7,
  );
  const prevX = w.x;
  if (w.entryT < 1) {
    const e = easeInOut(w.entryT);
    w.x = w.startX + (patrolX - w.startX) * e;
    w.y = w.startY + (patrolY - w.startY) * e - Math.sin(e * Math.PI) * 18;
  } else {
    w.x = patrolX;
    w.y = patrolY;
  }
  const vxNow = (w.x - prevX) / Math.max(dt, 0.001);
  if (Math.abs(vxNow) > 3) w.dir = vxNow >= 0 ? 1 : -1;
  w.tilt +=
    (Math.max(-0.22, Math.min(0.22, vxNow / 160)) - w.tilt) *
    Math.min(1, dt * 3);
  w.castGlow += ((w.casting ? 1 : 0) - w.castGlow) * Math.min(1, dt * 3.5);

  // Broom trail: subtle magic dust
  if (!state.paused && Math.random() < dt * 7) {
    state.particles.push({
      x: w.x - w.dir * 24,
      y: w.y + 9 + (Math.random() - 0.5) * 4,
      vx: -w.dir * (8 + Math.random() * 12),
      vy: 8 + Math.random() * 12,
      size: 1.3 + Math.random() * 1.1,
      color:
        Math.random() < 0.55
          ? "#c084fc"
          : Math.random() < 0.5
            ? "#67e8f9"
            : "#fde047",
      life: 0.55,
      maxLife: 0.55,
    });
  }
  if (w.entryT < 1 && Math.random() < dt * 14) {
    wc.fx.push({
      type: "wisp",
      x: w.x - w.dir * 20,
      y: w.y + 4,
      vx: -w.dir * 14,
      vy: -6 - Math.random() * 10,
      t: 0,
      dur: 1.2,
      r: 2.2,
      color: "#e879f9",
    });
  }

  // ---- Summoning ritual: arrive, pause, raise hands, ghosts appear one by one ----
  if (w.entryT >= 1) w.castWait += wdt;
  if (!wc.ghostSummoned && w.entryT >= 1 && w.castWait >= WITCH_CAST_WAIT) {
    wc.ghostSummoned = true;
    const nurseries = getNurseryTargets();
    const openEntrances = state.entrances.filter((e) => !e.plugged);
    const entryPool = openEntrances.length > 0 ? openEntrances : state.entrances;
    const usedNurseries = new Set();
    const plan = [];
    if (nurseries.length >= 1 && entryPool.length > 0) {
      const count = Math.min(8, nurseries.length);
      for (let i = 0; i < count; i++) {
        let path = null;
        let target = null;
        for (let k = 0; k < nurseries.length && !path; k++) {
          const cand = nurseries[(i + k) % nurseries.length];
          const nKey = `${cand.r},${cand.c}`;
          if (usedNurseries.has(nKey) && usedNurseries.size < nurseries.length) continue;
          const sortedEnts = [...entryPool].sort(
            (a, b) => Math.abs(a.col - cand.c) - Math.abs(b.col - cand.c),
          );
          for (const ent of sortedEnts) {
            const p = findTunnelPathToNursery(ent.col, cand.r, cand.c);
            if (p && p.length > 0) {
              path = p;
              target = cand;
              usedNurseries.add(nKey);
              break;
            }
          }
        }
        if (path && path.length > 0) {
          const randCol = Math.max(
            1,
            Math.min(COLS - 2, Math.floor(Math.random() * COLS)),
          );
          plan.push({
            target,
            path,
            gx: layout.gridLeft + (randCol + 0.5) * layout.tileW,
            gy: Math.max(30, layout.surfaceHeight - 30 - Math.random() * 18),
            spawnAt: GHOST_RUNE_WARMUP + plan.length * GHOST_SPAWN_GAP,
            warmed: false,
            spawned: false,
          });
        }
      }
    }
    if (plan.length) {
      wc.summon = {
        clock: 0,
        plan,
        endAt: plan[plan.length - 1].spawnAt + 0.9,
      };
      w.casting = true;
      w.castAnim = 1.2;
      addPopup("🔮 The Witch raises her hands...", w.x, w.y - 26, "#f0abfc");
    } else {
      wc.summonDone = true;
      w.lockCd = 1.2;
      addPopup("🧙‍♀️ No reachable Nurseries: no ghosts this time", w.x, w.y - 26, "#f0abfc");
    }
  }

  if (wc.summon) {
    const s = wc.summon;
    s.clock += wdt;
    const hands = scaledWitchHandPositions(w);
    s.plan.forEach((p, idx) => {
      if (!p.warmed && s.clock >= p.spawnAt - GHOST_RUNE_WARMUP) {
        p.warmed = true;
        wc.fx.push({
          type: "rune",
          x: p.gx,
          y: p.gy,
          t: 0,
          dur: GHOST_RUNE_WARMUP + 1.1,
          r: 26,
        });
        const h = hands[idx % 2];
        wc.fx.push({
          type: "ring",
          x: h.x,
          y: h.y,
          t: 0,
          dur: 0.7,
          maxR: 22,
          color: "#f0abfc",
        });
      }
      if (!p.spawned && s.clock >= p.spawnAt) {
        p.spawned = true;
        w.castAnim = 0.8;
        spawnParticles(
          p.gx,
          p.gy,
          ["#67e8f9", "#e0f2fe", "#c084fc", "#ffffff"],
          18,
          0.8,
        );
        wc.fx.push({
          type: "ring",
          x: p.gx,
          y: p.gy,
          t: 0,
          dur: 1.0,
          maxR: 48,
          color: "#67e8f9",
        });
        wc.ghosts.push({
          id: Math.random(),
          x: p.gx,
          y: p.gy,
          path: p.path,
          stepIdx: 0,
          targetNursery: p.target,
          speed: (GHOST_SPEED_MIN + Math.random() * GHOST_SPEED_VAR) * 1.35,
          bobPhase: Math.random() * Math.PI * 2,
          appear: 0,
          moveMul: 0,
          trailCd: 0,
        });
        if (typeof sfx !== "undefined" && sfx.playGhostSummon)
          sfx.playGhostSummon();
        if (wc.ghosts.length === s.plan.length)
          addPopup(
            `👻 Witch summoned ${wc.ghosts.length} Ghost Pups!`,
            w.x,
            w.y - 26,
            "#a5f3fc",
          );
      }
    });
    if (s.clock >= s.endAt) {
      w.casting = false;
      wc.summon = null;
      wc.summonDone = true;
      w.lockCd = 1.5;
    }
  }

  // ---- Target closest unlocked surface building & channel 3s sky strike ----
  if (wc.ghostSummoned && wc.summonDone && !wc.summon && w.entryT >= 1) {
    w.lockCd = Math.max(0, (w.lockCd || 0) - dt);
    if (!wc.lockTarget && w.lockCd <= 0) {
      const unlocked = getSurfaceBuildings().filter((b) =>
        typeof canWitchLockBuilding === "function"
          ? canWitchLockBuilding(b.obj)
          : !b.obj.witchLocked &&
            !b.obj.owlLocked &&
            !(Array.isArray(wc.wardBlockedObjs) && wc.wardBlockedObjs.includes(b.obj))
      );
      if (unlocked.length > 0) {
        unlocked.sort((a, b) => {
          const ax = layout.gridLeft + a.obj.x * layout.tileW;
          const bx = layout.gridLeft + b.obj.x * layout.tileW;
          return Math.abs(ax - w.x) - Math.abs(bx - w.x);
        });
        const pick = unlocked[0];
        const lockDur = typeof getSkyScaled === "function" ? getSkyScaled("witch", "lockSec", 3.0) : 3.0;
        wc.lockTarget = { type: pick.type, label: pick.label, obj: pick.obj, yOff: pick.yOff, timer: 0, dur: lockDur };
        w.casting = true;
        w.castAnim = 3.0;
        const tx = layout.gridLeft + pick.obj.x * layout.tileW;
        addPopup(`🧙‍♀️ Witch targeting ${pick.label}...`, tx, layout.surfaceHeight - 78, "#f0abfc");
      }
    } else if (wc.lockTarget) {
      const lt = wc.lockTarget;
      const stillExists = getSurfaceBuildings().some(
        (b) => b.obj === lt.obj && !b.obj.witchLocked && !b.obj.owlLocked
      );
      if (!stillExists) {
        wc.lockTarget = null;
        w.casting = false;
      } else {
        w.casting = true;
        lt.timer += dt;
        if (lt.timer >= lt.dur) {
          const tx = layout.gridLeft + lt.obj.x * layout.tileW;
          const ty = layout.surfaceHeight - lt.yOff * treeScale();
          wc.fx.push({ type: "darkStrike", x: tx, y: ty, t: 0, dur: 0.95, seed: Math.random() * 100 });

          if (lt.obj.humaProtected) {
            if (!Array.isArray(wc.wardBlockedObjs)) wc.wardBlockedObjs = [];
            if (!wc.wardBlockedObjs.includes(lt.obj)) wc.wardBlockedObjs.push(lt.obj);
            wc.fx.push({ type: "ring", x: tx, y: ty, t: 0, dur: 1.0, maxR: 54, color: "#2dd4bf" });
            if (typeof notifyRoyalWardDeflect === "function") {
              notifyRoyalWardDeflect({ obj: lt.obj, label: lt.label, yOff: lt.yOff });
            } else {
              if (typeof sfx !== "undefined" && (sfx.playRoyalWard || sfx.playEquinoxChime)) {
                (sfx.playRoyalWard || sfx.playEquinoxChime)();
              }
              spawnParticles(tx, ty, ["#2dd4bf", "#fde68a", "#5eead4", "#ffffff"], 18, 0.9);
              addPopup(`💎 Royal Ward blocked Witch Lock on ${lt.label}!`, tx, ty - 26, "#5eead4");
            }
          } else {
            lt.obj.witchLocked = true;
            wc.fx.push({ type: "ring", x: tx, y: ty, t: 0, dur: 1.1, maxR: 62, color: "#f43f5e" });
            wc.flashT = 0.45;
            if (typeof sfx !== "undefined" && sfx.playDarkStrike) sfx.playDarkStrike();
            else if (typeof sfx !== "undefined" && sfx.playWitchHex) sfx.playWitchHex();
            spawnParticles(tx, ty, ["#09070c", "#a855f7", "#f43f5e", "#f5d0fe"], 24, 1.05);
            addPopup(`🔒 ${lt.label} LOCKED by Witch!`, tx, ty - 26, "#f43f5e");
            toast(`🔒 The Witch locked your ${lt.label}! Its abilities are disabled.`, 2500);
          }

          wc.lockTarget = null;
          w.casting = false;
          w.lockCd = 6.0;
        }
      }
    }
  }

  // ---- Hex attack (bolt drawn as an FX in the draw function) ----
  w.attackCd = Math.max(0, (w.attackCd || 0) - dt);
  if (w.attackCd <= 0 && w.entryT >= 0.95) {
    const witchCol = Math.floor((w.x - layout.gridLeft) / layout.tileW);
    const exposedPups = state.dogs.filter((d) => {
      if (d.role !== "forager" || d.state === "hiding" || d.y > 0.2)
        return false;
      const dCol = Math.floor(d.x);
      return Math.abs(dCol - witchCol) <= WITCH_RANGE_COLS;
    });
    if (exposedPups.length > 0) {
      w.attackCd = 2.4;
      w.castAnim = 0.9;
      const victim = exposedPups[0];
      const vx = layout.gridLeft + victim.x * layout.tileW;
      const vy = layout.surfaceHeight - 10;
      const h = scaledWitchHandPositions(w)[1];
      wc.fx.push({
        type: "bolt",
        x1: h.x,
        y1: h.y,
        x2: vx,
        y2: vy - 8,
        t: 0,
        dur: 0.45,
        seed: Math.random() * 100,
      });
      if (typeof sfx !== "undefined" && sfx.playDarkStrike) sfx.playDarkStrike();
      else if (typeof sfx !== "undefined" && sfx.playWitchHex) sfx.playWitchHex();
      spawnParticles(vx, vy, ["#c084fc", "#ef4444", "#ffffff"], 14, 0.9);
      addPopup("⚡ Witch hexed an exposed pup!", vx, vy - 18, "#f87171");
      state.dogs = state.dogs.filter((d) => d.id !== victim.id);
      if (typeof recordPupDeath === "function") recordPupDeath();
      else state.stats.deaths = (state.stats.deaths || 0) + 1;
      state.streak = 0;
    }
  }

  // ---- Structures outside the Witch's range shoot at her (only once she's on screen) ----
  if (w.entryT >= 0.5) {
    (state.trees || []).forEach((t) => {
      if (t.witchLocked || t.owlLocked) return;
      const tx = layout.gridLeft + t.x * layout.tileW;
      if (isWitchSuppressingStructure(tx)) return;
      t.witchCd = Math.max(0, (t.witchCd || 0) - dt);
      if (t.witchCd <= 0 && (t.magicPower === undefined || t.magicPower > 0)) {
        t.witchCd = 2.4;
        fireStructureArrowAtWitch(tx, layout.surfaceHeight - 54, "#c4b5fd", 0);
        if ((t.lv || 1) >= 2) {
          fireStructureArrowAtWitch(tx + 6, layout.surfaceHeight - 58, "#e9d5ff", 0.14);
        }
      }
    });
    (state.spires || []).forEach((s) => {
      if (s.witchLocked || s.owlLocked) return;
      const sx = layout.gridLeft + s.x * layout.tileW;
      if (isWitchSuppressingStructure(sx)) return;
      s.witchCd = Math.max(0, (s.witchCd || 0) - dt);
      if (s.witchCd <= 0 && (s.energy === undefined || s.energy > 0)) {
        s.witchCd = 2.2;
        fireStructureArrowAtWitch(sx, layout.surfaceHeight - 74, "#fbbf24", 0);
        if ((s.lv || 1) >= 2) {
          fireStructureArrowAtWitch(sx + 6, layout.surfaceHeight - 78, "#fef08a", 0.14);
        }
      }
    });
  }

  // ---- Ghost pups: materialize, then follow tunnel path (your original logic + moveMul) ----
  const survivingGhosts = [];
  wc.ghosts.forEach((g) => {
    if (g.appear === undefined) {
      g.appear = 1;
      g.moveMul = 1;
      g.trailCd = 0;
    }
    g.appear = Math.min(1, g.appear + wdt / GHOST_FADE_IN);
    g.moveMul = easeInOut(Math.max(0, (g.appear - 0.55) / 0.45)); // can't move until mostly solid
    g.bobPhase = (g.bobPhase || 0) + wdt * 2.4;
    g.trailCd -= dt;
    if (g.trailCd <= 0 && g.appear > 0.3) {
      g.trailCd = 0.1;
      wc.fx.push({
        type: "wisp",
        x: g.x + (Math.random() - 0.5) * 6,
        y: g.y + 4,
        vx: (Math.random() - 0.5) * 6,
        vy: 6 + Math.random() * 8,
        t: 0,
        dur: 0.9,
        r: 1.8 + Math.random() * 1.4,
        color: Math.random() < 0.6 ? "#a5f3fc" : "#c4b5fd",
      });
    }

    const node = g.path[g.stepIdx];
    if (!node) return;
    const goalX = layout.gridLeft + (node.c + 0.5) * layout.tileW;
    const goalY =
      node.r === 0 &&
      g.stepIdx === 0 &&
      Math.abs(g.x - goalX) > layout.tileW * 0.6
        ? Math.max(24, layout.surfaceHeight - 24)
        : node.r === 0
          ? layout.surfaceHeight + 4
          : layout.gridTop + (node.r + 0.5) * layout.tileH;

    const dx = goalX - g.x;
    const dy = goalY - g.y;
    const dist = Math.hypot(dx, dy);
    const moveStep = g.speed * g.moveMul * layout.tileW * wdt;

    if (dist <= Math.max(4, moveStep) && g.moveMul > 0) {
      g.x = goalX;
      g.y = goalY;

      if (
        state.talismans &&
        state.talismans[node.r] &&
        state.talismans[node.r][node.c]
      ) {
        const silverInk = typeof hasDecree === "function" && hasDecree("silver_ink");
        if (silverInk && state.talismans[node.r][node.c] === true) {
          state.talismans[node.r][node.c] = 1;
        } else {
          state.talismans[node.r][node.c] = false;
        }
        if (typeof sfx !== "undefined" && sfx.playTalismanWard)
          sfx.playTalismanWard();
        spawnParticles(
          g.x,
          g.y,
          ["#fde047", "#67e8f9", "#f59e0b", "#ffffff"],
          22,
          1.05,
        );
        wc.fx.push({
          type: "ring",
          x: g.x,
          y: g.y,
          t: 0,
          dur: 0.9,
          maxR: 40,
          color: "#fde047",
        });
        if (wc.witch && wc.witch.hp > 0) {
          wc.fx.push({
            type: "talismanWard",
            x1: g.x,
            y1: g.y,
            x2: wc.witch.x,
            y2: wc.witch.y,
            t: 0,
            dur: 0.85,
            seed: Math.random() * 100,
          });
          damageWitch(1);
        }
        addPopup(
          "📕 Talisman sealed Ghost! Witch -1 HP",
          g.x,
          g.y - 12,
          "#fde047",
        );
        return;
      }

      if (node.r === g.targetNursery.r && node.c === g.targetNursery.c) {
        if (state.rooms[node.r][node.c] === "nursery") {
          state.rooms[node.r][node.c] = null;
          recalculateAirflow();
          spawnParticles(g.x, g.y, ["#a855f7", "#78350f", "#fca5a5"], 18, 0.95);
          wc.fx.push({
            type: "ring",
            x: g.x,
            y: g.y,
            t: 0,
            dur: 1.0,
            maxR: 52,
            color: "#f87171",
          });
          addPopup(
            "👻 Ghost Pup destroyed a Nursery!",
            g.x,
            g.y - 12,
            "#f87171",
          );
          toast(
            "👻 A Ghost Pup reached and destroyed a Nursery! Place a 📕 Talisman (U) in a tunnel before Nurseries to stop them.",
            6500,
          );
        }
        return;
      }

      g.stepIdx = Math.min(g.path.length - 1, g.stepIdx + 1);
    } else if (dist > 0) {
      g.x += (dx / dist) * moveStep;
      g.y += (dy / dist) * moveStep;
    }

    survivingGhosts.push(g);
  });
  wc.ghosts = survivingGhosts;

  // ---- Ambient sky: lightning flashes ----
  wc.flashT = Math.max(0, (wc.flashT || 0) - dt);
  wc.nextFlash -= dt;
  if (wc.nextFlash <= 0) {
    wc.flashT = 0.4;
    wc.nextFlash = 4 + Math.random() * 5;
  }

  // ---- FX integration ----
  wc.fx.forEach((f) => {
    f.t += wdt;
    if (f.type === "wisp") {
      f.x += f.vx * wdt;
      f.y += f.vy * wdt;
    }
  });
  wc.fx = wc.fx.filter((f) => f.t < f.dur);
}
// ============================================================================
// DARK WITCH BODY (v2, devilish)
// Draws: bat wings, barbed tail, charred ember broom, tattered cloak, hooved
// legs, clawed arms + wand, hellfire orbs, horned/fanged face and a crooked hat.
//
// Call it inside drawWitchAndGhosts, right after the first `ctx.scale(dir, 1);`
// (the one before "// broom (bristles flutter)"), in place of all the old
// broom / cloak / arms / orbs / head / hat code.
//
//     drawWitchBody(w, t, cast, ap);
//
// Hand positions come from witchHandPositions(w), so summoning beams and the
// sky-strike ribbon still start at her hands.
// ============================================================================
function drawWitchBody(w, t, cast, ap) {
  const hit = (w.hitFlash || 0) > 0;
  const dir = w.dir || 1;
  const flap = Math.sin(t * 3.5) * 2.2;     // cloak flap (same rate as before)
  const beat = Math.sin(t * 5.2);           // wing beat
  const flick = Math.sin(t * 8) * 1.4;      // bristle flutter
  const sw = Math.sin(t * 4.1) * 1.5;       // hair sway
  const pulse = 0.8 + 0.2 * Math.sin(t * 6);

  const hands = witchHandPositions(w);
  const hL = { x: (hands[0].x - w.x) * dir, y: hands[0].y - w.y };
  const hR = { x: (hands[1].x - w.x) * dir, y: hands[1].y - w.y };

  const SK = hit ? "#ffffff" : "#cdb4db";
  const SK_SH = hit ? "#f1f5f9" : "#9f7fb8";
  const INK = "#12031a";

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // ---- 1. Leathery bat wings (behind everything) ---------------------------
  const batWing = (sx, sy, sc, rot, a) => {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rot);
    ctx.scale(sc, sc);
    ctx.globalAlpha *= a;
    const W = [-13, -17], T1 = [-25, -27], T2 = [-31, -12], T3 = [-24, -1], B = [-5, 7];
    const mg = ctx.createLinearGradient(0, 0, -30, -12);
    mg.addColorStop(0, hit ? "#fecdd3" : "#7f1d3a");
    mg.addColorStop(1, hit ? "#e9d5ff" : "#1e0a2e");
    ctx.fillStyle = mg;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(W[0], W[1]);
    ctx.lineTo(T1[0], T1[1]);
    ctx.quadraticCurveTo(-21, -18, T2[0], T2[1]);
    ctx.quadraticCurveTo(-23, -7, T3[0], T3[1]);
    ctx.quadraticCurveTo(-15, 2, B[0], B[1]);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Wing bones
    ctx.strokeStyle = "#0a0210";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(W[0], W[1]);
    ctx.moveTo(W[0], W[1]); ctx.lineTo(T1[0], T1[1]);
    ctx.moveTo(W[0], W[1]); ctx.lineTo(T2[0], T2[1]);
    ctx.moveTo(W[0], W[1]); ctx.lineTo(T3[0], T3[1]);
    ctx.stroke();
    // Wrist claw
    ctx.fillStyle = "#0a0210";
    ctx.beginPath();
    ctx.moveTo(W[0] - 1.2, W[1] - 1);
    ctx.lineTo(W[0] + 0.5, W[1] - 5.5);
    ctx.lineTo(W[0] + 1.6, W[1] - 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  batWing(-1.5, -5, 0.78, 0.22 + beat * 0.25, 0.7);
  batWing(-2.5, -4, 1.0, beat * 0.28, 0.95);

  // ---- 2. Barbed devil tail ------------------------------------------------
  const ts = Math.sin(t * 3.1);
  const tex = -23 + ts * 1.5;
  const tey = 5 + Math.cos(t * 2.7) * 2;
  const tailPath = () => {
    ctx.beginPath();
    ctx.moveTo(-4, 5);
    ctx.bezierCurveTo(-12, 10 + ts * 2, -24, 16, tex, tey);
  };
  ctx.strokeStyle = "#2a0614";
  ctx.lineWidth = 2.8;
  tailPath();
  ctx.stroke();
  ctx.strokeStyle = hit ? "#ffffff" : "#be123c";
  ctx.lineWidth = 1.1;
  tailPath();
  ctx.stroke();
  ctx.save();
  ctx.translate(tex, tey);
  ctx.rotate(-0.5 + ts * 0.25);
  ctx.fillStyle = hit ? "#ffffff" : "#be123c";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-2.6, -2.8);
  ctx.lineTo(0, -6.4);
  ctx.lineTo(2.6, -2.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // ---- 3. Charred broom with ember binding and burning bristles ------------
  ctx.strokeStyle = "#241008";
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(-22, 10);
  ctx.lineTo(19, 6);
  ctx.stroke();
  ctx.strokeStyle = "#5b2a14";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-21, 9.1);
  ctx.lineTo(18, 5.2);
  ctx.stroke();
  ctx.fillStyle = "#120804";
  ctx.beginPath();
  ctx.arc(-6, 8.7, 1.1, 0, Math.PI * 2);
  ctx.arc(8, 7.1, 1.0, 0, Math.PI * 2);
  ctx.fill();
  // Sharpened tip
  ctx.fillStyle = "#241008";
  ctx.beginPath();
  ctx.moveTo(18, 4.4);
  ctx.lineTo(24, 5.7);
  ctx.lineTo(18, 7.6);
  ctx.closePath();
  ctx.fill();
  // Ember binding ring
  const bind = ctx.createRadialGradient(-18.5, 9.6, 0.5, -18.5, 9.6, 7);
  bind.addColorStop(0, `rgba(239,68,68,${0.5 * pulse})`);
  bind.addColorStop(1, "rgba(239,68,68,0)");
  ctx.fillStyle = bind;
  ctx.beginPath();
  ctx.arc(-18.5, 9.6, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#b91c1c";
  ctx.fillRect(-19.8, 7.8, 2.6, 4.2);
  ctx.fillStyle = "#fb923c";
  ctx.fillRect(-19.8, 9.2, 2.6, 0.8);
  // Charred bristles
  ctx.fillStyle = "#1c1917";
  ctx.beginPath();
  ctx.moveTo(-21, 10);
  ctx.lineTo(-31, 5.5 + flick);
  ctx.lineTo(-28, 10.2);
  ctx.lineTo(-33, 9.6);
  ctx.lineTo(-28.5, 11.4);
  ctx.lineTo(-32, 14.5 - flick);
  ctx.lineTo(-21, 11.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#44403c";
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(-21, 10.4); ctx.lineTo(-31, 5.5 + flick);
  ctx.moveTo(-21, 10.8); ctx.lineTo(-33, 9.6);
  ctx.moveTo(-21, 11.2); ctx.lineTo(-32, 14.5 - flick);
  ctx.stroke();
  // Flames licking off the bristle tips
  const flameBase = [[-31, 5.5 + flick], [-33, 9.6], [-32, 14.5 - flick]];
  flameBase.forEach(([bx, by], i) => {
    const len = 6 + Math.sin(t * 10 + i * 2) * 2.2;
    ctx.fillStyle = "rgba(249,115,22,0.85)";
    ctx.beginPath();
    ctx.moveTo(bx, by - 1.5);
    ctx.quadraticCurveTo(bx - len * 0.6, by - 2.6, bx - len, by + Math.sin(t * 9 + i) * 1.5);
    ctx.quadraticCurveTo(bx - len * 0.6, by + 2, bx, by + 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(253,224,71,0.9)";
    ctx.beginPath();
    ctx.moveTo(bx, by - 0.7);
    ctx.quadraticCurveTo(bx - len * 0.35, by - 1.2, bx - len * 0.6, by);
    ctx.quadraticCurveTo(bx - len * 0.35, by + 1, bx, by + 0.7);
    ctx.closePath();
    ctx.fill();
  });

  // ---- 4. Dangling legs with cloven hooves ---------------------------------
  const legs = [
    [-3, 10.5, -4.5 + flap * 0.4, 16.2],
    [1, 10.5, 2.4 - flap * 0.4, 15.6],
  ];
  ctx.strokeStyle = "#2b1038";
  ctx.lineWidth = 1.7;
  legs.forEach(([lx, ly, fx, fy]) => {
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(fx, fy);
    ctx.stroke();
  });
  legs.forEach(([, , fx, fy]) => {
    ctx.fillStyle = "#0f0610";
    ctx.beginPath();
    ctx.ellipse(fx + 0.5, fy + 0.8, 2.0, 1.5, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#be123c";
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(fx + 0.5, fy - 0.2);
    ctx.lineTo(fx + 0.5, fy + 2.0);
    ctx.stroke();
  });

  // ---- 5. Wild spiky hair streaming behind the head ------------------------
  ctx.fillStyle = "#1a0626";
  ctx.strokeStyle = "rgba(190,18,60,0.7)";
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(-1, -13.5);
  ctx.lineTo(-8 - sw, -14.8);
  ctx.lineTo(-5, -12.2);
  ctx.lineTo(-12 - sw * 1.3, -10);
  ctx.lineTo(-6, -9.2);
  ctx.lineTo(-13.5 - sw * 1.6, -5.2);
  ctx.lineTo(-5, -6.8);
  ctx.lineTo(-3, -6);
  ctx.lineTo(0, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // ---- 6. Tattered cloak ---------------------------------------------------
  const hemEdge = -9 - flap * 1.4;
  const cloakPath = () => {
    ctx.beginPath();
    ctx.moveTo(-5, -5);
    ctx.quadraticCurveTo(-11 - flap, 4, hemEdge, 11);
    ctx.lineTo(-7.5, 8.6);
    ctx.lineTo(-6.3, 12.8);
    ctx.lineTo(-4, 9.2);
    ctx.lineTo(-2.4, 13.6);
    ctx.lineTo(0, 9.6);
    ctx.lineTo(2, 13);
    ctx.lineTo(4, 9.4);
    ctx.lineTo(6, 11);
    ctx.quadraticCurveTo(7.5, 1, 4, -5);
    ctx.closePath();
  };
  // Crimson lining peeking at the flapping back edge
  ctx.fillStyle = hit ? "#fecdd3" : "#9f1239";
  ctx.beginPath();
  ctx.moveTo(-5, -4.5);
  ctx.quadraticCurveTo(-13 - flap * 1.3, 4, hemEdge - 2.4, 12.4);
  ctx.lineTo(-6, 9);
  ctx.closePath();
  ctx.fill();
  // Spiked collar behind the neck
  ctx.fillStyle = "#1a0626";
  ctx.beginPath();
  ctx.moveTo(-4, -5.5);
  ctx.lineTo(-9.5, -14.5);
  ctx.lineTo(-1.2, -8);
  ctx.closePath();
  ctx.fill();
  // Main cloak
  const cloakGrad = ctx.createLinearGradient(0, -6, -6, 12);
  cloakGrad.addColorStop(0, hit ? "#ffffff" : "#2b0a3d");
  cloakGrad.addColorStop(1, "#12031a");
  ctx.fillStyle = cloakGrad;
  cloakPath();
  ctx.fill();
  ctx.strokeStyle = "rgba(190,18,60,0.65)";
  ctx.lineWidth = 0.8;
  cloakPath();
  ctx.stroke();
  // Torn fold lines
  ctx.strokeStyle = "rgba(0,0,0,0.45)";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(-1, -2); ctx.lineTo(-3.4, 9);
  ctx.moveTo(2, -2); ctx.lineTo(1.6, 9.5);
  ctx.stroke();

  // ---- 7. Clawed arms ------------------------------------------------------
  const arm = (sx, sy, h) => {
    ctx.strokeStyle = "#2b0a3d";
    ctx.lineWidth = 2.6; // sleeve
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (h.x - sx) * 0.62, sy + (h.y - sy) * 0.62);
    ctx.stroke();
    ctx.strokeStyle = SK_SH; // bony forearm
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sx + (h.x - sx) * 0.55, sy + (h.y - sy) * 0.55);
    ctx.lineTo(h.x, h.y);
    ctx.stroke();
    ctx.fillStyle = SK;
    ctx.beginPath();
    ctx.arc(h.x, h.y, 1.7, 0, Math.PI * 2);
    ctx.fill();
    // Three black talons
    const ang = Math.atan2(h.y - sy, h.x - sx);
    ctx.fillStyle = "#0a0210";
    [-0.6, 0, 0.6].forEach((o) => {
      const a = ang + o;
      const bx = h.x + Math.cos(a) * 1.4;
      const by = h.y + Math.sin(a) * 1.4;
      ctx.beginPath();
      ctx.moveTo(bx + Math.cos(a + 1.57) * 0.7, by + Math.sin(a + 1.57) * 0.7);
      ctx.lineTo(h.x + Math.cos(a) * 4.6, h.y + Math.sin(a) * 4.6);
      ctx.lineTo(bx + Math.cos(a - 1.57) * 0.7, by + Math.sin(a - 1.57) * 0.7);
      ctx.closePath();
      ctx.fill();
    });
  };
  arm(-1, -3, hL);
  arm(3, -3, hR);

  // Twisted wand with a blood-red crystal
  const wtx = hR.x + 5;
  const wty = hR.y - 6 - cast * 3;
  ctx.strokeStyle = "#0a0210";
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(hR.x, hR.y);
  ctx.quadraticCurveTo(hR.x + 3.6, hR.y - 1.2, wtx, wty);
  ctx.stroke();
  ctx.strokeStyle = "#7f1d3a";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(hR.x, hR.y);
  ctx.quadraticCurveTo(hR.x + 3.6, hR.y - 1.2, wtx, wty);
  ctx.stroke();
  const wg = ctx.createRadialGradient(wtx, wty, 0, wtx, wty, 4.5);
  wg.addColorStop(0, `rgba(251,113,133,${0.28 * pulse})`);
  wg.addColorStop(1, "rgba(244,63,94,0)");
  ctx.fillStyle = wg;
  ctx.beginPath();
  ctx.arc(wtx, wty, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fb7185";
  ctx.beginPath();
  ctx.moveTo(wtx, wty - 2.6);
  ctx.lineTo(wtx + 1.5, wty);
  ctx.lineTo(wtx, wty + 2.6);
  ctx.lineTo(wtx - 1.5, wty);
  ctx.closePath();
  ctx.fill();

  // ---- 8. Soft hand embers ------------------------------------------------
  [hL, hR].forEach((h, i) => {
    const og = (3.5 + cast * 5 + (w.castAnim > 0 ? 2 : 0)) * (0.9 + 0.1 * Math.sin(t * 6 + i));
    const hg = ctx.createRadialGradient(h.x, h.y - 2, 0.5, h.x, h.y - 2, og);
    hg.addColorStop(0, "rgba(254,205,211,0.38)");
    hg.addColorStop(0.45, "rgba(244,63,94,0.24)");
    hg.addColorStop(1, "rgba(88,28,135,0)");
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(h.x, h.y - 2, og, 0, Math.PI * 2);
    ctx.fill();
  });
  if (cast > 0.1) {
    ctx.save();
    for (let k = 0; k < 8; k++) {
      const a = t * 3 + k * 0.785;
      const rr = 9 + (k % 3) * 3;
      const h = k % 2 ? hR : hL;
      ctx.globalAlpha = cast * 0.7 * ap;
      ctx.fillStyle = k % 2 ? "#fb923c" : "#f43f5e";
      ctx.beginPath();
      ctx.arc(h.x + Math.cos(a) * rr, h.y - 2 + Math.sin(a) * rr * 0.6, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---- 9. Head: horns, face, hat -------------------------------------------
  // Curved horns (drawn first so the hat brim overlaps their roots)
  const hornG = ctx.createLinearGradient(-4, -13, -9, -24);
  hornG.addColorStop(0, "#1c0a16");
  hornG.addColorStop(0.7, "#7f1d1d");
  hornG.addColorStop(1, "#f87171");
  ctx.fillStyle = hornG;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(-4.4, -12.6);
  ctx.quadraticCurveTo(-12, -15.5, -8.8, -23.5);
  ctx.quadraticCurveTo(-8.6, -17.5, -1.8, -13.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const hornG2 = ctx.createLinearGradient(6, -13, 11, -23);
  hornG2.addColorStop(0, "#1c0a16");
  hornG2.addColorStop(0.7, "#7f1d1d");
  hornG2.addColorStop(1, "#f87171");
  ctx.fillStyle = hornG2;
  ctx.beginPath();
  ctx.moveTo(6.0, -13.4);
  ctx.quadraticCurveTo(14, -15, 11.4, -22.6);
  ctx.quadraticCurveTo(10, -17, 3.6, -13.0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gaunt head
  const headG = ctx.createRadialGradient(3, -10.5, 0.5, 2, -9.5, 5.2);
  headG.addColorStop(0, hit ? "#ffffff" : "#e4d3f0");
  headG.addColorStop(1, SK_SH);
  ctx.fillStyle = headG;
  ctx.beginPath();
  ctx.arc(2, -9.5, 4.8, 0, Math.PI * 2);
  ctx.fill();
  // Pointed chin spike
  ctx.fillStyle = SK_SH;
  ctx.beginPath();
  ctx.moveTo(3.2, -5.2);
  ctx.lineTo(4.6, -2.6);
  ctx.lineTo(5.6, -5.4);
  ctx.closePath();
  ctx.fill();
  // Hollow cheek
  ctx.strokeStyle = "rgba(60,20,90,0.4)";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(3.2, -7.4, 2.6, 0.3, 1.6);
  ctx.stroke();
  // Pointed ear
  ctx.fillStyle = SK;
  ctx.beginPath();
  ctx.moveTo(-2.2, -11);
  ctx.lineTo(-8.4, -13.4);
  ctx.lineTo(-2.4, -8);
  ctx.closePath();
  ctx.fill();
  // Long hooked nose
  ctx.fillStyle = SK;
  ctx.strokeStyle = SK_SH;
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(5.0, -11.2);
  ctx.quadraticCurveTo(11.6, -9.6, 9.8, -6.6);
  ctx.quadraticCurveTo(8.2, -7.6, 6.0, -7.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Brim shadow across the upper face
  const shade = ctx.createLinearGradient(0, -14.5, 0, -8.5);
  shade.addColorStop(0, "rgba(10,2,18,0.6)");
  shade.addColorStop(1, "rgba(10,2,18,0)");
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(2, -9.5, 4.8, 0, Math.PI * 2);
  ctx.fill();

  // Slit eye + angry brow
  const eyeCol = cast > 0.3 ? "#fde047" : "#ef4444";
  const eg = ctx.createRadialGradient(4.2, -10.2, 0, 4.2, -10.2, 3.2);
  eg.addColorStop(0, cast > 0.3 ? "rgba(253,224,71,0.28)" : "rgba(239,68,68,0.24)");
  eg.addColorStop(1, "rgba(239,68,68,0)");
  ctx.fillStyle = eg;
  ctx.beginPath();
  ctx.arc(4.2, -10.2, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = eyeCol;
  ctx.beginPath();
  ctx.ellipse(4.2, -10.2, 1.8, 1.0, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(4.3, -10.2, 0.35, 0.95, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(3.7, -10.55, 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(2.0, -12.5);
  ctx.lineTo(6.0, -11.1);
  ctx.stroke();

  // Wicked grin with fangs (opens wider while casting)
  const mOpen = cast > 0.3 ? 1.6 : 0.5;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(1.6, -6.8);
  ctx.quadraticCurveTo(4.6, -6.4, 7.6, -7.2);
  ctx.quadraticCurveTo(4.8, -3.6 - mOpen, 1.6, -6.8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(2.8, -6.7); ctx.lineTo(3.6, -6.6); ctx.lineTo(3.1, -5.1);
  ctx.moveTo(5.2, -6.9); ctx.lineTo(6.1, -6.9); ctx.lineTo(5.7, -5.2);
  ctx.fill();

  // Crooked, tattered hat with a bent tip
  const wob = Math.sin(t * 4) * 0.8;
  ctx.fillStyle = "#12031a";
  ctx.strokeStyle = "rgba(190,18,60,0.7)";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.ellipse(1, -13, 10.5, 2.4, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  const hatG = ctx.createLinearGradient(0, -29, 0, -13);
  hatG.addColorStop(0, "#0c0212");
  hatG.addColorStop(1, "#2a0b3f");
  ctx.fillStyle = hatG;
  ctx.beginPath();
  ctx.moveTo(-6, -13);
  ctx.quadraticCurveTo(-3.5, -20, -0.5, -25.5);
  ctx.quadraticCurveTo(-3, -28.5 + wob, -8.5, -28 + wob); // tip curls backward
  ctx.quadraticCurveTo(4.6, -23, 7.5, -13);
  ctx.closePath();
  ctx.fill();
  // Crimson band
  ctx.fillStyle = "#9f1239";
  ctx.fillRect(-5.2, -15.6, 12.2, 2.2);
  // Inverted pentagram buckle
  ctx.strokeStyle = "#fde047";
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = Math.PI / 2 + (i * 4 * Math.PI) / 5;
    const px = 2.4 + Math.cos(a) * 1.5;
    const py = -14.5 + Math.sin(a) * 1.5;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  ctx.restore();
}

function drawWitchAndGhosts() {
  const wc = state && state.witchCycle;
  if (!wc) return;
  const t = state.time;

  // Omen wisps during the pre-arrival warning
  if (!wc.active) {
    (wc.fx || []).forEach((f) => {
      if (f.type !== "wisp") return;
      const p = Math.min(1, f.t / f.dur);
      ctx.save();
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.7;
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    return;
  }

  // ---- Sky: drifting fog + lightning flash ----
  ctx.save();
  const fogA = 0.16 * (wc.skyFade || 0);
  for (let i = 0; i < 3; i++) {
    const fy = layout.surfaceHeight - 14 - i * 22;
    const off = ((t * (6 + i * 3) + i * 160) % (layout.width + 240)) - 120;
    const fg = ctx.createRadialGradient(off, fy, 4, off, fy, 150);
    fg.addColorStop(0, `rgba(168, 85, 247, ${fogA})`);
    fg.addColorStop(1, "rgba(88, 28, 135, 0)");
    ctx.fillStyle = fg;
    ctx.fillRect(off - 150, fy - 40, 300, 80);
  }
  if (wc.flashT > 0) {
    ctx.fillStyle = `rgba(233, 213, 255, ${Math.min(0.28, wc.flashT * 0.8) * Math.abs(Math.sin(wc.flashT * 28))})`;
    ctx.fillRect(0, 0, layout.width, layout.surfaceHeight);
  }
  ctx.restore();

  // ---- Summoning beams from her hands to each opening rune ----
  if (wc.witch && wc.summon) {
    const hands = scaledWitchHandPositions(wc.witch);
    wc.summon.plan.forEach((p, idx) => {
      if (!p.warmed || p.spawned) return;
      const h = hands[idx % 2];
      const prog = Math.min(
        1,
        (wc.summon.clock - (p.spawnAt - GHOST_RUNE_WARMUP)) / GHOST_RUNE_WARMUP,
      );
      const cx = (h.x + p.gx) * 0.5,
        cy = Math.min(h.y, p.gy) - 20;
      ctx.save();
      ctx.globalAlpha = 0.25 + 0.5 * prog;
      ctx.strokeStyle = "#f0abfc";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 5]);
      ctx.lineDashOffset = -t * 40;
      ctx.beginPath();
      ctx.moveTo(h.x, h.y);
      ctx.quadraticCurveTo(cx, cy, p.gx, p.gy);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let k = 0; k < 3; k++) {
        const u = (t * 0.9 + k / 3 + idx * 0.2) % 1,
          iu = 1 - u;
        const bx = iu * iu * h.x + 2 * iu * u * cx + u * u * p.gx;
        const by = iu * iu * h.y + 2 * iu * u * cy + u * u * p.gy;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  // ---- 3-second Sky Strike Channeling Telegraph ----
  if (wc.witch && wc.lockTarget && wc.summonDone) {
    const lt = wc.lockTarget;
    const prog = Math.min(1, lt.timer / lt.dur);
    const sf = treeScale();
    const tx = layout.gridLeft + lt.obj.x * layout.tileW;
    const ty = layout.surfaceHeight - lt.yOff * sf;
    const wandHand = scaledWitchHandPositions(wc.witch)[1];
    const riftY = 12;

    ctx.save();

    // 1. Dark-crimson energy ribbon curving from her raised wand into the sky rift
    const ctrlX = (wandHand.x + tx) * 0.5 + Math.sin(t * 9) * 14;
    const ctrlY = Math.min(wandHand.y, riftY) - 18;
    const skyBeam = ctx.createLinearGradient(wandHand.x, wandHand.y, tx, riftY);
    skyBeam.addColorStop(0, "rgba(244, 63, 94, 0.92)");
    skyBeam.addColorStop(0.5, "rgba(168, 85, 247, 0.72)");
    skyBeam.addColorStop(1, "rgba(15, 5, 24, 0.9)");
    ctx.strokeStyle = skyBeam;
    ctx.lineWidth = (2.2 + prog * 2.8) * sf;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(wandHand.x, wandHand.y - 4);
    ctx.quadraticCurveTo(ctrlX, ctrlY, tx, riftY);
    ctx.stroke();

    // Pulsing energy beads racing up the wand ribbon
    for (let k = 0; k < 3; k++) {
      const u = (t * 1.4 + k / 3) % 1, iu = 1 - u;
      const bx = iu * iu * wandHand.x + 2 * iu * u * ctrlX + u * u * tx;
      const by = iu * iu * (wandHand.y - 4) + 2 * iu * u * ctrlY + u * u * riftY;
      ctx.fillStyle = k % 2 === 0 ? "#fda4af" : "#f0abfc";
      ctx.beginPath();
      ctx.arc(bx, by, (2.2 + prog) * sf, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Swirling Obsidian & Crimson Sky Rift opening directly above the building
    const riftRx = (12 + prog * 26) * sf;
    const riftRy = (4 + prog * 7.5) * sf;
    const riftGlow = ctx.createRadialGradient(tx, riftY, 2, tx, riftY, riftRx * 1.45);
    riftGlow.addColorStop(0, "rgba(9, 5, 16, 0.96)");
    riftGlow.addColorStop(0.55, `rgba(147, 51, 234, ${0.55 * prog})`);
    riftGlow.addColorStop(0.8, `rgba(244, 63, 94, ${0.38 * prog})`);
    riftGlow.addColorStop(1, "rgba(15, 5, 24, 0)");
    ctx.fillStyle = riftGlow;
    ctx.beginPath();
    ctx.ellipse(tx, riftY, riftRx * 1.45, riftRy * 2.1, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dark void core + spinning rift rim
    ctx.fillStyle = "#06020a";
    ctx.beginPath();
    ctx.ellipse(tx, riftY, riftRx * 0.72, riftRy * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(244, 63, 94, ${0.5 + 0.5 * prog})`;
    ctx.lineWidth = 1.6 * sf;
    ctx.setLineDash([6, 4]);
    ctx.lineDashOffset = -t * 42;
    ctx.beginPath();
    ctx.ellipse(tx, riftY, riftRx * 0.95, riftRy * 0.85, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 3. Narrowing Dark Storm Funnel + Crackling Pre-Strike Tendrils
    const colW = (20 - prog * 11) * sf;
    const colGrad = ctx.createLinearGradient(tx, riftY, tx, ty);
    colGrad.addColorStop(0, `rgba(9, 5, 16, ${0.65 * prog})`);
    colGrad.addColorStop(0.6, `rgba(126, 34, 206, ${0.28 * prog})`);
    colGrad.addColorStop(1, `rgba(244, 63, 94, ${0.52 * prog})`);
    ctx.fillStyle = colGrad;
    ctx.beginPath();
    ctx.moveTo(tx - colW * 1.15, riftY);
    ctx.lineTo(tx + colW * 1.15, riftY);
    ctx.lineTo(tx + colW * 0.55, ty);
    ctx.lineTo(tx - colW * 0.55, ty);
    ctx.closePath();
    ctx.fill();

    // Jagged pre-strike arcs snapping down from the rift as tension peaks
    if (prog > 0.25) {
      const arcCount = prog > 0.7 ? 3 : 2;
      for (let a = 0; a < arcCount; a++) {
        ctx.strokeStyle = a === 0 ? `rgba(251, 113, 133, ${0.45 + prog * 0.45})` : `rgba(216, 180, 254, ${0.35 + prog * 0.4})`;
        ctx.lineWidth = (1.1 + prog * 0.8) * sf;
        ctx.beginPath();
        ctx.moveTo(tx + (a - 0.5) * 8 * sf, riftY);
        const reach = riftY + (ty - riftY) * Math.min(1, prog * 1.12);
        for (let s = 1; s <= 6; s++) {
          const u = s / 6;
          const jx = Math.sin(t * 28 + s * 9.3 + a * 5) * (6 + prog * 6) * sf;
          ctx.lineTo(tx + jx, riftY + (reach - riftY) * u);
        }
        ctx.stroke();
      }
    }

    // 4. Rising Cursed Embers pulled upward from the building
    for (let i = 0; i < 6; i++) {
      const u = (t * (0.7 + prog * 0.9) + i * 0.17) % 1;
      const ex = tx + Math.sin(t * 5 + i * 2.3) * (14 - u * 8) * sf;
      const ey = ty - u * (ty - riftY);
      ctx.fillStyle = i % 2 === 0 ? `rgba(244, 63, 94, ${Math.sin(u * Math.PI) * 0.9})` : `rgba(216, 180, 254, ${Math.sin(u * Math.PI) * 0.85})`;
      ctx.beginPath();
      ctx.arc(ex, ey, (1.4 + prog * 1.1) * sf, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Tightening Double Cursed Seal Ring on the Building
    const lockR = (30 - prog * 15) * sf;
    ctx.strokeStyle = "#f43f5e";
    ctx.lineWidth = 2.2;
    ctx.setLineDash([5, 4]);
    ctx.lineDashOffset = -t * 48;
    ctx.beginPath();
    ctx.arc(tx, ty, lockR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Solid inner charge progress arc
    ctx.strokeStyle = "#f5d0fe";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(tx, ty, Math.max(8 * sf, lockR - 5 * sf), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
    ctx.stroke();

    ctx.restore();
  }

  // ---- FX: runes, rings, wisps, bolts ----
  (wc.fx || []).forEach((f) => {
    const p = Math.min(1, f.t / f.dur);
    ctx.save();
    if (f.type === "rune") {
      const grow = easeOutCubic(Math.min(1, p * 2.2));
      const a = Math.sin(p * Math.PI) * 0.95;
      const r = f.r * grow;
      ctx.globalAlpha = a;
      ctx.translate(f.x, f.y);
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.4);
      glow.addColorStop(0, "rgba(165, 243, 252, 0.45)");
      glow.addColorStop(1, "rgba(168, 85, 247, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#e9d5ff";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = "#67e8f9";
      ctx.save();
      ctx.rotate(-t * 1.6);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.setLineDash([]);
      ctx.save();
      ctx.rotate(t * 1.1);
      ctx.strokeStyle = "#f0abfc";
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const ang = -Math.PI / 2 + (i * 4 * Math.PI) / 5;
        const px = Math.cos(ang) * r * 0.7,
          py = Math.sin(ang) * r * 0.7;
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    } else if (f.type === "ring") {
      ctx.globalAlpha = (1 - p) * 0.85;
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 2.4 * (1 - p) + 0.5;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.maxR * easeOutCubic(p), 0, Math.PI * 2);
      ctx.stroke();
    } else if (f.type === "wisp") {
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.8;
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r * (1 - p * 0.5), 0, Math.PI * 2);
      ctx.fill();
    } else if (f.type === "darkStrike") {
      const fade = Math.max(0, 1 - p);
      const sharp = Math.pow(fade, 0.55);
      const sf = treeScale();
      const topY = 0;

      // 1. Wide crimson-violet outer plasma glow
      ctx.globalAlpha = sharp * 0.85;
      const glowW = (26 * sharp + 6) * sf;
      const beamG = ctx.createLinearGradient(f.x - glowW, 0, f.x + glowW, 0);
      beamG.addColorStop(0, "rgba(88, 28, 135, 0)");
      beamG.addColorStop(0.28, "rgba(168, 85, 247, 0.55)");
      beamG.addColorStop(0.5, "rgba(244, 63, 94, 0.92)");
      beamG.addColorStop(0.72, "rgba(168, 85, 247, 0.55)");
      beamG.addColorStop(1, "rgba(88, 28, 135, 0)");
      ctx.fillStyle = beamG;
      ctx.fillRect(f.x - glowW, topY, glowW * 2, f.y - topY + 12 * sf);

      // 2. Jagged multi-layered dark lightning bolt (Magenta aura -> Black obsidian core -> White-violet flash)
      const segs = 10;
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const jitter = (i === 0 || i === segs) ? 0 : Math.sin(f.seed + i * 17.3 + Math.floor(t * 24)) * 11 * sf;
        pts.push({ x: f.x + jitter, y: topY + (f.y - topY) * u });
      }

      const layers = [
        [14 * sharp * sf, "rgba(244, 63, 94, 0.55)"],
        [8 * sharp * sf, "#09040f"],
        [2.6 * sharp * sf, p < 0.25 ? "#ffffff" : "#f5d0fe"]
      ];
      layers.forEach(([lw, col]) => {
        if (lw < 0.4) return;
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.beginPath();
        pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();
      });

      // 3. Forked side-bolts crackling off the main strike
      if (p < 0.65) {
        ctx.globalAlpha = (1 - p / 0.65) * 0.9;
        [3, 6].forEach((idx, fi) => {
          const origin = pts[idx];
          const side = fi === 0 ? -1 : 1;
          ctx.strokeStyle = "#f43f5e";
          ctx.lineWidth = 2.0 * sf;
          ctx.beginPath();
          ctx.moveTo(origin.x, origin.y);
          ctx.lineTo(origin.x + side * 16 * sf, origin.y + 14 * sf);
          ctx.lineTo(origin.x + side * 26 * sf, origin.y + 28 * sf);
          ctx.stroke();
        });
      }

      // 4. Impact shockwave ellipse + erupting black thorny spikes
      ctx.globalAlpha = sharp;
      const shockR = (10 + easeOutCubic(p) * 38) * sf;
      const impGlow = ctx.createRadialGradient(f.x, f.y, 2, f.x, f.y, shockR);
      impGlow.addColorStop(0, "rgba(255, 255, 255, 0.9)");
      impGlow.addColorStop(0.35, "rgba(244, 63, 94, 0.65)");
      impGlow.addColorStop(0.7, "rgba(15, 5, 24, 0.5)");
      impGlow.addColorStop(1, "rgba(15, 5, 24, 0)");
      ctx.fillStyle = impGlow;
      ctx.beginPath();
      ctx.arc(f.x, f.y, shockR, 0, Math.PI * 2);
      ctx.fill();

      // Ground shockwave ring
      ctx.strokeStyle = "#f43f5e";
      ctx.lineWidth = 2.4 * sharp * sf;
      ctx.beginPath();
      ctx.ellipse(f.x, layout.surfaceHeight - 2, shockR * 1.15, 5.5 * sf, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (f.type === "talismanWard") {
      // Steady curved golden ward ribbon from Talisman -> Witch
      const fade = Math.sin(Math.min(1, p) * Math.PI);
      const ease = easeOutCubic(Math.min(1, p * 1.6));
      const cx = (f.x1 + f.x2) * 0.5 + Math.sin(f.seed) * 26;
      const cy = Math.min(f.y1, f.y2) - 36;

      ctx.lineCap = "round";
      const grad = ctx.createLinearGradient(f.x1, f.y1, f.x2, f.y2);
      grad.addColorStop(0, "rgba(245, 158, 11, 0.25)");
      grad.addColorStop(0.5, "rgba(253, 224, 71, 0.92)");
      grad.addColorStop(1, "rgba(254, 249, 195, 0.98)");

      // Soft outer amber glow
      ctx.globalAlpha = fade * 0.45;
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(f.x1, f.y1);
      ctx.quadraticCurveTo(cx, cy, f.x2, f.y2);
      ctx.stroke();

      // Steady inner golden ribbon
      ctx.globalAlpha = fade * 0.95;
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(f.x1, f.y1);
      ctx.quadraticCurveTo(cx, cy, f.x2, f.y2);
      ctx.stroke();

      // Gliding golden ward beads along the arc
      for (let k = 0; k < 4; k++) {
        const u = Math.min(1, Math.max(0, ease - k * 0.14));
        const iu = 1 - u;
        const bx = iu * iu * f.x1 + 2 * iu * u * cx + u * u * f.x2;
        const by = iu * iu * f.y1 + 2 * iu * u * cy + u * u * f.y2;
        ctx.globalAlpha = fade * (1 - k * 0.18);
        ctx.fillStyle = k === 0 ? "#ffffff" : "#fde047";
        ctx.beginPath();
        ctx.arc(bx, by, 3.2 - k * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }

      // Golden sealing ring blooming around the Witch
      ctx.globalAlpha = (1 - p) * 0.85;
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(f.x2, f.y2, 8 + ease * 26, 0, Math.PI * 2);
      ctx.stroke();
    } else if (f.type === "prismTwin") {
      // Steady, razor-clean cyan-white crystalline lance from Lv.2 Prism -> Witch
      const fade = Math.pow(Math.max(0, 1 - p), 0.7);
      const ease = easeOutCubic(Math.min(1, p * 2.1));

      ctx.lineCap = "round";
      const beamG = ctx.createLinearGradient(f.x1, f.y1, f.x2, f.y2);
      beamG.addColorStop(0, "rgba(103, 232, 249, 0.35)");
      beamG.addColorStop(0.5, "rgba(165, 243, 252, 0.95)");
      beamG.addColorStop(1, "rgba(255, 255, 255, 1)");

      // Soft prismatic outer halo
      ctx.globalAlpha = fade * 0.42;
      ctx.strokeStyle = "#22d3ee";
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(f.x1, f.y1);
      ctx.lineTo(f.x2, f.y2);
      ctx.stroke();

      // Clean white-cyan core shaft
      ctx.globalAlpha = fade * 0.96;
      ctx.strokeStyle = beamG;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(f.x1, f.y1);
      ctx.lineTo(f.x2, f.y2);
      ctx.stroke();

      // Rising crystal diamond glints along the shaft
      for (let k = 0; k < 3; k++) {
        const u = Math.min(1, Math.max(0, ease - k * 0.18));
        const gx = f.x1 + (f.x2 - f.x1) * u;
        const gy = f.y1 + (f.y2 - f.y1) * u;
        const r = 3.6 - k * 0.7;
        ctx.globalAlpha = fade * 0.9;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(gx, gy - r);
        ctx.lineTo(gx + r * 0.65, gy);
        ctx.lineTo(gx, gy + r);
        ctx.lineTo(gx - r * 0.65, gy);
        ctx.closePath();
        ctx.fill();
      }

      // Crisp cyan impact ring on the Witch
      ctx.globalAlpha = (1 - p) * 0.9;
      ctx.strokeStyle = "#67e8f9";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(f.x2, f.y2, 6 + ease * 22, 0, Math.PI * 2);
      ctx.stroke();
    } else if (f.type === "bolt") {
      ctx.globalAlpha = 1 - p;
      const segs = 7;
      for (const [lw, col] of [
        [5, "rgba(192,132,252,0.5)"],
        [1.8, "#ffffff"],
      ]) {
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(f.x1, f.y1);
        for (let i = 1; i <= segs; i++) {
          const u = i / segs;
          const jx =
            i === segs
              ? 0
              : Math.sin(f.seed + i * 12.9 + Math.floor(t * 30)) * 7;
          const jy =
            i === segs
              ? 0
              : Math.cos(f.seed + i * 7.3 + Math.floor(t * 30)) * 7;
          ctx.lineTo(
            f.x1 + (f.x2 - f.x1) * u + jx,
            f.y1 + (f.y2 - f.y1) * u + jy,
          );
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  });

  // ---- Witch ----
  if (wc.witch && wc.witch.hp > 0) {
    const w = wc.witch;
    const dir = w.dir || 1;
    const rangePx = layout.tileW * (WITCH_RANGE_COLS + 0.5);
    const pulse = 0.88 + 0.12 * Math.sin(t * 5);
    const cast = w.castGlow || 0;
    const ap = w.appear === undefined ? 1 : w.appear;

    ctx.save();
    ctx.globalAlpha = ap;

    if (w.entryT >= 0.9) {
      // danger zone only once she's in position
      const zoneGrad = ctx.createLinearGradient(0, 0, 0, layout.surfaceHeight);
      zoneGrad.addColorStop(0, "rgba(147, 51, 234, 0.24)");
      zoneGrad.addColorStop(0.75, "rgba(217, 70, 239, 0.12)");
      zoneGrad.addColorStop(1, "rgba(239, 68, 68, 0.22)");
      ctx.fillStyle = zoneGrad;
      ctx.fillRect(w.x - rangePx, 0, rangePx * 2, layout.surfaceHeight);
      ctx.strokeStyle = "rgba(232, 121, 249, 0.45)";
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(w.x - rangePx, 8);
      ctx.lineTo(w.x - rangePx, layout.surfaceHeight);
      ctx.moveTo(w.x + rangePx, 8);
      ctx.lineTo(w.x + rangePx, layout.surfaceHeight);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const ws = getMobileWitchScale();
    ctx.translate(w.x, w.y);
    ctx.rotate(w.tilt || 0);

    // Subtle aura behind the witch
    const auraR = (26 + cast * 10) * pulse * ws;
    const aura = ctx.createRadialGradient(0, -4 * ws, 3 * ws, 0, -4 * ws, auraR);
    aura.addColorStop(
      0,
      w.hitFlash > 0
        ? "rgba(245,208,254,0.36)"
        : `rgba(192, 132, 252, ${0.20 + cast * 0.12})`,
    );
    aura.addColorStop(0.6, "rgba(107, 33, 168, 0.08)");
    aura.addColorStop(1, "rgba(59, 7, 100, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -4 * ws, auraR, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.scale(dir * ws, ws);
    drawWitchBody(w, t, cast, ap);
    ctx.restore();

    ctx.rotate(-(w.tilt || 0)); // keep the HP bar level and readable

    if (w.entryT >= 0.6) {
      const barS = Math.max(0.76, ws);
      const bw = 42;
      ctx.save();
      ctx.translate(0, -37 * ws);
      ctx.scale(barS, barS);
      ctx.fillStyle = "rgba(15, 7, 28, 0.85)";
      ctx.beginPath();
      ctx.roundRect(-bw / 2 - 2, 0, bw + 4, 7, 3.5);
      ctx.fill();
      const hpGrad = ctx.createLinearGradient(-bw / 2, 0, bw / 2, 0);
      hpGrad.addColorStop(0, "#c084fc");
      hpGrad.addColorStop(1, "#f472b6");
      ctx.fillStyle = hpGrad;
      ctx.beginPath();
      ctx.roundRect(-bw / 2, 1.2, bw * Math.max(0, w.hp / w.maxHp), 4.6, 2.3);
      ctx.fill();
      ctx.fillStyle = "#f5d0fe";
      ctx.font = "900 9px Nunito, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        `🧙‍♀️ ${w.hp}/${w.maxHp} · ${Math.ceil(wc.timeLeft)}s`,
        0,
        -5,
      );
      ctx.restore();
    }
    ctx.restore();
  }

  // ---- Ghost pups: fade/scale in, flicker while materializing, wavering tails ----
  const ghostMobScale = getMobileWitchScale();
  (wc.ghosts || []).forEach((g) => {
    const ap = g.appear === undefined ? 1 : g.appear;
    const e = easeOutCubic(ap);
    const bob = Math.sin(g.bobPhase || t * 5) * 3 * ghostMobScale;
    const wave = Math.sin((g.bobPhase || t * 6) * 1.4) * 1.6;
    const flicker = ap < 1 ? 0.6 + 0.4 * Math.sin(t * 40 + g.id * 9) : 1;
    const gScale = (0.45 + 0.55 * e) * ghostMobScale;
    ctx.save();
    ctx.globalAlpha = 0.84 * e * flicker;
    ctx.translate(g.x, g.y + bob);
    ctx.scale(gScale, gScale);

    const gr = 15 + (1 - ap) * 10;
    const wispGlow = ctx.createRadialGradient(0, -3, 1, 0, -3, gr);
    wispGlow.addColorStop(0, "rgba(165, 243, 252, 0.55)");
    wispGlow.addColorStop(0.55, "rgba(168, 85, 247, 0.24)");
    wispGlow.addColorStop(1, "rgba(103, 232, 249, 0)");
    ctx.fillStyle = wispGlow;
    ctx.beginPath();
    ctx.arc(0, -3, gr, 0, Math.PI * 2);
    ctx.fill();

    const bodyGrad = ctx.createLinearGradient(0, -12, 0, 6);
    bodyGrad.addColorStop(0, "#e0f2fe");
    bodyGrad.addColorStop(0.65, "#bae6fd");
    bodyGrad.addColorStop(1, "rgba(192, 132, 252, 0.2)");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(0, -5, 7.5, Math.PI, 0);
    ctx.lineTo(7.5, 2);
    ctx.quadraticCurveTo(5 + wave, 6, 3.5, 2.5);
    ctx.quadraticCurveTo(1.5 - wave, 7, 0, 3);
    ctx.quadraticCurveTo(-2 + wave, 7, -3.5, 2.5);
    ctx.quadraticCurveTo(-5.5 - wave, 6, -7.5, 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#bae6fd";
    ctx.beginPath();
    ctx.ellipse(-4.5, -11.5, 1.8, 2.6, -0.25, 0, Math.PI * 2);
    ctx.ellipse(2.5, -11.5, 1.8, 2.6, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(-2, -6, 1.8, 0, Math.PI * 2);
    ctx.arc(3.2, -6, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#67e8f9";
    ctx.beginPath();
    ctx.arc(-1.7, -6.3, 0.65, 0, Math.PI * 2);
    ctx.arc(3.5, -6.3, 0.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}
window.drawWitchAndGhosts = drawWitchAndGhosts;

function drawTalismans() {
  if (!state || state.view !== "burrow" || !state.talismans) return;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (!state.talismans[r][c]) continue;
      const dragT = state.talismanDrag;
      const isDragged = dragT && dragT.r === r && dragT.c === c;
      const tx = isDragged ? dragT.px : layout.gridLeft + (c + 0.5) * layout.tileW;
      const ty = isDragged ? dragT.py : layout.gridTop + (r + 0.5) * layout.tileH;
      const pulse = 0.85 + 0.15 * Math.sin(state.time * 4 + r * 3 + c);
      const bw = Math.max(12, Math.min(20, layout.tileW * 0.44));
      const bh = Math.max(14, Math.min(22, layout.tileH * 0.52));

      ctx.save();
      if (isDragged) ctx.globalAlpha = 0.8;
      ctx.translate(tx, ty);

      const wardGlow = ctx.createRadialGradient(
        0,
        0,
        2,
        0,
        0,
        Math.min(layout.tileW, layout.tileH) * 0.42 * pulse,
      );
      wardGlow.addColorStop(0, "rgba(253, 224, 71, 0.18)");
      wardGlow.addColorStop(0.65, "rgba(245, 158, 11, 0.08)");
      wardGlow.addColorStop(1, "rgba(253, 224, 71, 0)");
      ctx.fillStyle = wardGlow;
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        Math.min(layout.tileW, layout.tileH) * 0.48 * pulse,
        0,
        Math.PI * 2,
      );
      ctx.fill();

      ctx.fillStyle = "#7f1d1d";
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-bw * 0.5, -bh * 0.5, bw, bh, 2.5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fef3c7";
      ctx.fillRect(bw * 0.5 - 2.4, -bh * 0.5 + 1.5, 1.5, bh - 3);

      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(-0.8, 0, 2.4 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }
}
// ---- Talisman drag & drop, right-click menu, long-press ----
function talismanCellAt(clientX, clientY) {
  if (!state || state.view !== "burrow" || !state.talismans) return null;
  const cell = burrowCellAt(clientX, clientY);
  if (!cell || !state.talismans[cell.row] || !state.talismans[cell.row][cell.col])
    return null;
  return cell;
}
function talismanDropValid(r, c, fromR, fromC) {
  if (r < 1 || r >= ROWS || c < 0 || c >= COLS) return false;
  if (state.grid[r][c] !== 1) return false;
  if (state.rooms[r][c]) return false;
  if (state.talismans[r][c] && !(r === fromR && c === fromC)) return false;
  return true;
}
function openTalismanMenu(clientX, clientY, cell) {
  if (!state || !state.running || state.paused || !cell) return false;
  const menu = document.getElementById("room-menu");
  if (!menu) return false;
  menuCtx = null;
  const rf = Math.floor(TALISMAN_COST.food / 2), rd = Math.floor(TALISMAN_COST.dirt / 2);
  menu.innerHTML = `<div class="rm-title">📕 Talisman Book</div>
    <div class="rm-sub">Seals the next Ghost Pup that enters this tunnel tile (both vanish). Drag it to move it.</div>
    <button type="button" class="rm-cancel" id="rm-remove">🗑️ Remove talisman (+${rf}🌾 +${rd}🧱)</button>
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
    closeRoomMenu();
    if (!state.talismans[cell.row][cell.col]) return;
    state.talismans[cell.row][cell.col] = false;
    state.food += rf;
    state.dirt += rd;
    addPopup(
      `Removed 📕 (+${rf}🌾 +${rd}🧱)`,
      layout.gridLeft + (cell.col + 0.5) * layout.tileW,
      layout.gridTop + (cell.row + 0.5) * layout.tileH,
      "#fde68a",
    );
    sfx.playBuild();
    updateHUD();
  });
  return true;
}
(function installTalismanInput() {
  let pending = null; // {r, c, sx, sy, id, timer}
  const isCanvas = (e) => typeof canvas !== "undefined" && e.target === canvas;
  const clearPending = () => {
    if (pending && pending.timer) clearTimeout(pending.timer);
    pending = null;
  };

  window.addEventListener("pointerdown", (e) => {
    if (!isCanvas(e) || e.button > 0 || !state || !state.running || state.paused) return;
    const cell = talismanCellAt(e.clientX, e.clientY);
    if (!cell) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    closeRoomMenu();
    pending = { r: cell.row, c: cell.col, sx: e.clientX, sy: e.clientY, id: e.pointerId };
    if (e.pointerType === "touch") {
      pending.timer = setTimeout(() => {
        if (pending && !state.talismanDrag) {
          const p = pending;
          pending = null;
          openTalismanMenu(p.sx, p.sy, { row: p.r, col: p.c });
        }
      }, 500);
    }
  }, true);

  window.addEventListener("pointermove", (e) => {
    if (!pending || e.pointerId !== pending.id) return;
    const rect = canvas.getBoundingClientRect();
    if (!state.talismanDrag) {
      if (Math.hypot(e.clientX - pending.sx, e.clientY - pending.sy) < 6) return;
      clearTimeout(pending.timer);
      state.talismanDrag = { r: pending.r, c: pending.c, px: 0, py: 0, valid: true };
    }
    const d = state.talismanDrag;
    d.px = e.clientX - rect.left;
    d.py = e.clientY - rect.top;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);

  window.addEventListener("pointerup", (e) => {
    if (!pending || e.pointerId !== pending.id) return;
    const d = state.talismanDrag;
    const p = pending;
    clearPending();
    if (!d) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    state.talismanDrag = null;
    const cell = burrowCellAt(e.clientX, e.clientY);
    if (cell && talismanDropValid(cell.row, cell.col, p.r, p.c)) {
      if (cell.row !== p.r || cell.col !== p.c) {
        state.talismans[p.r][p.c] = false;
        state.talismans[cell.row][cell.col] = true;
        sfx.playBuild();
        addPopup("📕 Talisman moved", layout.gridLeft + (cell.col + 0.5) * layout.tileW, layout.gridTop + (cell.row + 0.5) * layout.tileH - 14, "#fde047");
      }
    } else {
      addPopup("Needs an empty tunnel tile", e.clientX - canvas.getBoundingClientRect().left, e.clientY - canvas.getBoundingClientRect().top, "#fca5a5");
    }
  }, true);

  window.addEventListener("pointercancel", () => {
    clearPending();
    if (state) state.talismanDrag = null;
  }, true);

  window.addEventListener("contextmenu", (e) => {
    if (!isCanvas(e)) return;
    const cell = talismanCellAt(e.clientX, e.clientY);
    if (!cell) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    openTalismanMenu(e.clientX, e.clientY, cell);
  }, true);
})();

const ROOM_ICONS = {
  nursery: "🪺",
  toilet: "🚽",
  hospital: "🏥",
  moss: "🌿",
};
function roomPlacementValid(type, r, c, ignoreCell = null) {
  if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return false;
  if (state.grid[r][c] !== 1) return false;
  const existing = state.rooms[r][c];
  if (existing && !(ignoreCell && ignoreCell.row === r && ignoreCell.col === c))
    return false;
  if (type === "nursery") {
    if (r < 4) return false;
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    const touchesNursery = dirs.some(([dr, dc]) => {
      const nr = r + dr,
        nc = c + dc;
      if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) return false;
      if (ignoreCell && ignoreCell.row === nr && ignoreCell.col === nc)
        return false;
      return state.rooms[nr][nc] === "nursery";
    });
    if (touchesNursery) return false;
    return true;
  }
  if (type === "moss") {
    if (r < 1 || r > 3) return false;
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    return !dirs.some(([dr, dc]) => {
      const nr = r + dr, nc = c + dc;
      return nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && state.rooms[nr][nc] === "toilet";
    });
  }
  return r >= 1;
}
function burrowCellAt(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const col = Math.floor(
    (clientX - rect.left - layout.gridLeft) / layout.tileW,
  );
  const row = Math.floor((clientY - rect.top - layout.gridTop) / layout.tileH);
  return row < 0 || row >= ROWS || col < 0 || col >= COLS ? null : { row, col };
}

function runRandomEvent() {
  const events = [
    () => {
      state.food += 15 + state.era * 5;
      toast("🌼 Clover bloom! Fresh forage: bonus food.");
    },
    () => {
      if (state.dogs.length < getMaxCoterieCapacity()) {
        spawnPrairieDog("forager");
        toast("🐹 A wandering pup joins your coterie.");
      } else {
        state.dirt += 6;
        toast("⛏️ Loose soil after a gopher visit: +6 dirt.");
      }
    },
    () => {
      spawnPredator();
      spawnPredator();
      toast("⚠️ Hunting party! Two predators at once. Sound the alarms.");
    },
    () => {
      state.oxygen = Math.max(20, state.oxygen - 18);
      toast("🌪️ Dust devil! Burrow air is thinner for a moment.");
    },
    () => {
      state.floodLevel = Math.max(0, state.floodLevel - 30);
      state.oxygen = Math.min(100, state.oxygen + 15);
      toast("🍃 Cool breeze clears the tunnels.");
    },
    () => {
      state.hygiene = Math.max(25, state.hygiene - 22);
      state.food = Math.max(0, state.food - 6);
      toast("🪰 Flea outbreak! A Toilet Room helps you recover.");
    },
    () => {
      state.weatherTimer = Math.min(state.weatherTimer, 3);
      if (!state.isStorm) toast("🌩️ Sudden front rolling in. Storm imminent.");
    },
    () => {
      state.streak += 3;
      state.dirt += 4;
      toast("📣 Neighbor clans echo your calls: streak +3.");
    },
  ];
  events[Math.floor(Math.random() * events.length)]();
}

function triggerGameOver(reason) {
  bestDay = Math.max(bestDay, state.day);
  reason += `  You lasted ${state.day} days and reached Era ${state.era}. Best run: Day ${bestDay}.`;
  state.running = false;
  clearSave();
  lsSet(BEST_KEY, String(bestDay));
  sfx.playDanger();
  const reasonEl = document.getElementById("gameover-reason");
  if (reasonEl) reasonEl.textContent = reason;
  document.getElementById("gameover-overlay")?.classList.remove("hidden");
}


function isDugTileOccupied(row, col) {
  if (!state) return true;
  if (state.rooms?.[row]?.[col]) return true;
  if (state.talismans?.[row]?.[col]) return true;
  if (typeof hasThornGateAt === "function" && hasThornGateAt(row, col)) return true;
  if (typeof larderAtCell === "function" && larderAtCell(row, col)) return true;
  if (Array.isArray(state.larders) && state.larders.some((l) => l && l.r === row && l.c === col)) return true;
  const av = state.avianSystem;
  if (av && Array.isArray(av.incubators) && av.incubators.some((inc) => inc && inc.r === row && inc.c === col)) {
    return true;
  }
  return false;
}

function wouldOrphanTunnels(row, col) {
  const dugTiles = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (r === row && c === col) continue;
      if (state.grid[r][c] === 1) dugTiles.push(`${r},${c}`);
    }
  }
  if (dugTiles.length <= 1) return false;

  const startKey = dugTiles[0];
  const queue = [startKey];
  const seen = new Set([startKey]);
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  while (queue.length > 0) {
    const [cr, cc] = queue.shift().split(",").map(Number);
    for (const [dr, dc] of dirs) {
      const nr = cr + dr;
      const nc = cc + dc;
      if (nr === row && nc === col) continue;
      if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
      if (state.grid[nr][nc] !== 1) continue;
      const k = `${nr},${nc}`;
      if (!seen.has(k)) {
        seen.add(k);
        queue.push(k);
      }
    }
  }

  return seen.size < dugTiles.length;
}

function undugTileAt(row, col) {
  closeRoomMenu();
  if (!state || !state.running || state.paused) return false;
  const px = layout.gridLeft + (col + 0.5) * layout.tileW;
  const py =
    row === 0
      ? layout.surfaceHeight - 10
      : layout.gridTop + (row + 0.5) * layout.tileH;

  if (state.grid[row][col] !== 1) {
    addPopup("Tile is already solid dirt!", px, py, "#a8a29e");
    return false;
  }
  if (row === 0 && (!Array.isArray(state.entrances) || state.entrances.length <= 1)) {
    addPopup("Need at least 1 surface hole!", px, py, "#fca5a5");
    return false;
  }
  if (isDugTileOccupied(row, col)) {
    addPopup("Remove the room/item in this tile first!", px, py, "#fca5a5");
    return false;
  }
  if (typeof tryCollapseTrapFerret === "function" && tryCollapseTrapFerret(row, col)) {
    const refundDirt = typeof scaled === "function" ? scaled(1) : 1;
    state.dirt = (state.dirt || 0) + refundDirt;
    updateHUD();
    updateObjectivesUI();
    return true;
  }
  if (wouldOrphanTunnels(row, col)) {
    addPopup("Cannot cut off connected tunnels!", px, py, "#fca5a5");
    return false;
  }

  state.grid[row][col] = 0;
  if (typeof onSubterraneanTileUndug === "function") {
    onSubterraneanTileUndug(row, col);
  }
  if (state.tileLoad?.[row]) state.tileLoad[row][col] = 0;

  if (row === 0) {
    if (typeof syncEntrances === "function") syncEntrances();
    else recalculateAirflow();
    if (state.grass?.[col] && state.grass[col].height < 0.25) {
      state.grass[col].height = 0.25;
    }
  } else {
    recalculateAirflow();
  }

  const refundDirt = typeof hasDecree === "function" && hasDecree("stonewrights") ? 2 : (typeof scaled === "function" ? scaled(1) : 1);
  state.dirt = (state.dirt || 0) + refundDirt;

  if (typeof sfx !== "undefined" && sfx.playDig) sfx.playDig();
  if (typeof spawnParticles === "function") {
    spawnParticles(px, py, ["#78350f", "#92400e", "#d97706"], 12, 0.85);
  }
  addPopup(
    row === 0 ? `🧱 Hole undug (+${refundDirt}🧱)` : `🧱 Undug tile (+${refundDirt}🧱)`,
    px,
    py,
    "#fcd34d"
  );
  if (state.tutorial && state.tutorial.active) {
    state.tutorial.undugCount = (state.tutorial.undugCount || 0) + 1;
    if (typeof checkTutorialProgress === "function") checkTutorialProgress();
  }
  updateHUD();
  updateObjectivesUI();
  return true;
}

let _lastUndugMenuCell = null;

function openUndugTileMenu(clientX, clientY, cell) {
  if (!state || !state.running || state.paused || state.view !== "burrow" || !cell) return false;
  if (cell.row < 0 || cell.row >= ROWS || state.grid[cell.row]?.[cell.col] !== 1) return false;
  if (isDugTileOccupied(cell.row, cell.col)) return false;

  const pocket = typeof getPocketAt === "function" ? getPocketAt(cell.row, cell.col) : null;
  const hasRevealedPocket = !!(pocket && pocket.revealed);
  const now = Date.now();
  const isSecondRightClick = !!(
    hasRevealedPocket &&
    _lastUndugMenuCell &&
    _lastUndugMenuCell.r === cell.row &&
    _lastUndugMenuCell.c === cell.col &&
    _lastUndugMenuCell.mode === "undug" &&
    now - _lastUndugMenuCell.at < 8000
  );

  if (isSecondRightClick && typeof openPocketMenu === "function") {
    _lastUndugMenuCell = { r: cell.row, c: cell.col, mode: "pocket", at: now };
    return openPocketMenu(clientX, clientY, pocket);
  }

  _lastUndugMenuCell = hasRevealedPocket
    ? { r: cell.row, c: cell.col, mode: "undug", at: now }
    : null;

  const menu = document.getElementById("room-menu");
  if (!menu) return false;
  menuCtx = null;
  const refundDirt = typeof scaled === "function" ? scaled(1) : 1;
  const isHole = cell.row === 0;
  const pocketHint = hasRevealedPocket
    ? `<br><span style="color:#fde68a;opacity:0.9;">Right-click again to see this feature's function or remove it.</span>`
    : "";

  menu.innerHTML = `<div class="rm-title">${isHole ? "🕳️ Surface Hole" : "🧱 Dug Tunnel Tile"}</div>
    <div class="rm-sub">${
      isHole
        ? `Fill this surface hole back in with dirt (+${refundDirt}🧱).`
        : `Fill this empty tunnel tile back in with dirt (+${refundDirt}🧱).${pocketHint}`
    }</div>
    <button type="button" id="rm-undug" style="margin-bottom:6px">🧱 ${isHole ? "Undug hole" : "Undug tile"} (+${refundDirt}🧱)</button>
    <button type="button" class="rm-cancel" id="rm-cancel">Close</button>`;
  menu.classList.add("show");

  const mw = menu.offsetWidth || 190;
  const mh = menu.offsetHeight || 110;
  menu.style.left = Math.max(8, Math.min(window.innerWidth - mw - 8, clientX - mw / 2)) + "px";
  menu.style.top =
    Math.max(
      8,
      Math.min(window.innerHeight - mh - 8, clientY - mh - 12 < 8 ? clientY + 12 : clientY - mh - 12)
    ) + "px";

  document.getElementById("rm-cancel")?.addEventListener("click", closeRoomMenu);
  document.getElementById("rm-undug")?.addEventListener("click", () => undugTileAt(cell.row, cell.col));
  return true;
}

(function installUndugTileInput() {
  let lpTimer = null;
  const clearLP = () => {
    if (lpTimer) {
      clearTimeout(lpTimer);
      lpTimer = null;
    }
  };
  const isCanvas = (e) => typeof canvas !== "undefined" && e.target === canvas;

  window.addEventListener(
    "contextmenu",
    (e) => {
      if (!isCanvas(e) || !state || state.view !== "burrow") return;
      const cell = burrowCellAt(e.clientX, e.clientY);
      if (!cell || state.grid[cell.row]?.[cell.col] !== 1) return;
      if (isDugTileOccupied(cell.row, cell.col)) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      openUndugTileMenu(e.clientX, e.clientY, cell);
    },
    true
  );

  window.addEventListener(
    "pointerdown",
    (e) => {
      clearLP();
      if (!isCanvas(e) || !state || !state.running || state.paused || state.view !== "burrow") return;
      if (e.pointerType !== "touch" || e.button > 0) return;
      const cell = burrowCellAt(e.clientX, e.clientY);
      if (!cell || state.grid[cell.row]?.[cell.col] !== 1) return;
      if (isDugTileOccupied(cell.row, cell.col)) return;
      const lx = e.clientX;
      const ly = e.clientY;
      lpTimer = setTimeout(() => {
        lpTimer = null;
        openUndugTileMenu(lx, ly, cell);
      }, 500);
    },
    true
  );

  window.addEventListener("pointermove", clearLP, true);
  window.addEventListener("pointerup", clearLP, true);
  window.addEventListener("pointercancel", clearLP, true);
})();
