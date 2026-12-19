const fs = require("fs");

function applyFile(file, replacements) {
  let text = fs.readFileSync(file, "utf8");
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  let out = text.replace(/\r\n/g, "\n");
  let misses = 0;

  for (const [find, rep] of replacements) {
    if (out.includes(rep)) continue;
    if (!out.includes(find)) {
      console.error(`MISS in ${file}: ${find.slice(0, 55).replace(/\n/g, "\\n")}...`);
      misses++;
      continue;
    }
    out = out.replace(find, rep);
  }

  fs.writeFileSync(file, out.replace(/\n/g, eol), "utf8");
  console.log(`Updated ${file}${misses ? ` (${misses} misses)` : " (clean)"}`);
}

// 1. index.html — add 5 Era-exclusive toolbar buttons & load js/era-exclusives.js
applyFile("index.html", [
  [
    `<button id="btn-digger"`,
    `<button id="btn-dewbasin" class="game-btn tool-btn" data-tool="dewbasin" title="Era 1 Exclusive · Dew-Basin (10🌾, 4🧱, max 2): dissolves Dry-Spell Dust Crust within 4 cols.">🪣 Dew-Basin 0/2 ·10🌾</button>\n      <button id="btn-timberbrace" class="game-btn tool-btn hidden" data-tool="timberbrace" title="Era 2 Exclusive · Timber Brace (10🌾, 6🧱, max 3): reinforces a 3×3 tunnel zone against Silt Cave-Ins.">🪵 Brace 0/3 ·10🌾</button>\n      <button id="btn-groundingrod" class="game-btn tool-btn hidden" data-tool="groundingrod" title="Era 3 Exclusive · Grounding Rod (35🌾, 12🧱, max 1): absorbs Sky-Shear Static for +6🪙.">⚡ Rod 0/1 ·35🌾</button>\n      <button id="btn-ashscrubber" class="game-btn tool-btn hidden" data-tool="ashscrubber" title="Era 4 Exclusive · Ash-Scrubber (30🌾, 10🧱, max 2, Row 1): scrubs Eclipse Cinder-Soot into +4🧱.">🏮 Scrubber 0/2 ·30🌾</button>\n      <button id="btn-windanchor" class="game-btn tool-btn hidden" data-tool="windanchor" title="Era 5 Exclusive · Wind-Anchor (40🌾, 15🧱, max 1): calms Updraft Turbulence.">🪁 Anchor 0/1 ·40🌾</button>\n      <button id="btn-digger"`,
  ],
  [
    `<script src="js/tutorial.js"></script>`,
    `<script src="js/era-exclusives.js"></script>\n  <script src="js/tutorial.js"></script>`,
  ],
]);

// 2. styles.css — smooth slide-in animation for tutorial banner steps
applyFile("styles.css", [
  [
    `.tutorial-pulse {`,
    `@keyframes tutSlideIn { from { opacity: 0; transform: translate(-50%, -8px) scale(0.98); } to { opacity: 1; transform: translate(-50%, 0) scale(1); } }\n    .tut-slide-in { animation: tutSlideIn 0.28s cubic-bezier(0.22, 1, 0.36, 1); }\n    .tutorial-pulse {`,
  ],
]);

// 3. js/hud.js — strictly show each Era-exclusive button ONLY in its exact Era (curEra !== X)
applyFile("js/hud.js", [
  [
    `      const curEra = state.era || 1;`,
    `      const curEra = state.era || 1;\n      const setEraBtn = (id, eraReq, icon, name, max, costFood) => {\n        const el = document.getElementById(id);\n        if (!el) return;\n        el.classList.toggle('hidden', curEra !== eraReq);\n        if (typeof getEraBuildingCount === 'function') {\n          const key = el.dataset.tool;\n          const cnt = getEraBuildingCount(key);\n          el.textContent = \`\${icon} \${name} \${cnt}/\${max} ·\${typeof cc === 'function' ? cc(costFood) : costFood}🌾\`;\n        }\n      };\n      setEraBtn('btn-dewbasin', 1, '🪣', 'Dew-Basin', 2, 10);\n      setEraBtn('btn-timberbrace', 2, '🪵', 'Brace', 3, 10);\n      setEraBtn('btn-groundingrod', 3, '⚡', 'Rod', 1, 35);\n      setEraBtn('btn-ashscrubber', 4, '🏮', 'Scrubber', 2, 30);\n      setEraBtn('btn-windanchor', 5, '🪁', 'Anchor', 1, 40);`,
  ],
]);

// 4. js/burrow.js — prevent pups from sheltering inside Timber Braces, Ash-Scrubbers, or Silt Rubble
applyFile("js/burrow.js", [
  [
    `      if (typeof hearthAtCell === "function" && hearthAtCell(r, c)) return true;`,
    `      if (typeof hearthAtCell === "function" && hearthAtCell(r, c)) return true;\n      if (typeof hasTimberBraceAt === "function" && hasTimberBraceAt(r, c)) return true;\n      if (typeof hasAshScrubberAt === "function" && hasAshScrubberAt(r, c)) return true;\n      if (typeof hasSiltRubbleAt === "function" && hasSiltRubbleAt(r, c)) return true;`,
  ],
]);

// 5. js/simulation.js — updateEraExclusives (live + tutorial), retireEraExclusives on Era-up, Dust/Soot/Updraft effects
applyFile("js/simulation.js", [
  [
    `    if (typeof updateFerret === "function") updateFerret(dt);`,
    `    if (typeof updateFerret === "function") updateFerret(dt);\n    if (typeof updateEraExclusives === "function") updateEraExclusives(dt);`,
  ],
  [
    `    const mossTrickle = activeMoss * 1.5;\n    state.oxygen = Math.max(\n      0,\n      Math.min(100, state.oxygen - hdt * 1.15 * drainMult * hO2Drain + dt * mossTrickle),\n    );`,
    `    const mossTrickle = activeMoss * 1.5;\n    const sootDrain = typeof getEraSootO2Drain === "function" ? getEraSootO2Drain() : 0;\n    state.oxygen = Math.max(\n      0,\n      Math.min(100, state.oxygen - hdt * (1.15 + sootDrain) * drainMult * hO2Drain + dt * mossTrickle),\n    );`,
  ],
  [
    `      const shadeSpeed = (underTree ? 1.15 : 1.0) * sunBoost * winterWalkMult;`,
    `      const dustCol = Math.max(0, Math.min(COLS - 1, Math.floor(dog.x)));\n      const eraDustMult = typeof getEraDustSlowMult === "function" ? getEraDustSlowMult(dustCol) : 1;\n      const eraWindMult = typeof getEraUpdraftSlowMult === "function" ? getEraUpdraftSlowMult() : 1;\n      const shadeSpeed = (underTree ? 1.15 : 1.0) * sunBoost * winterWalkMult * eraDustMult * eraWindMult;`,
  ],
  [
    `  if (typeof updateRoomSynergies === "function") updateRoomSynergies(dt);`,
    `  if (typeof updateRoomSynergies === "function") updateRoomSynergies(dt);\n  if (typeof updateEraExclusives === "function") updateEraExclusives(dt);`,
  ],
  [
    `    if (state.era > prevEra) {\n      const eraTitle = (typeof ERA_NAMES !== "undefined" && ERA_NAMES[state.era]) || \`Era \${state.era}\`;`,
    `    if (state.era > prevEra) {\n      if (typeof retireEraExclusives === "function") retireEraExclusives(prevEra);\n      const eraTitle = (typeof ERA_NAMES !== "undefined" && ERA_NAMES[state.era]) || \`Era \${state.era}\`;`,
  ],
]);

// 6. js/render-world.js — drawEraExclusives + delegate drawTutorialHighlights to animated overlay
applyFile("js/render-world.js", [
  [
    `      if (typeof drawRoostAuras === "function") drawRoostAuras();`,
    `      if (typeof drawRoostAuras === "function") drawRoostAuras();\n      if (typeof drawEraExclusives === "function") drawEraExclusives();`,
  ],
  [
    `    function drawTutorialHighlights(W, H) {\n      if (!state || !state.tutorial || !state.tutorial.active) return;`,
    `    function drawTutorialHighlights(W, H) {\n      if (!state || !state.tutorial || !state.tutorial.active) return;\n      if (typeof drawAnimatedTutorialOverlay === "function") { drawAnimatedTutorialOverlay(W, H); return; }`,
  ],
]);

// 7. js/decrees.js — launch the new Era's interactive tutorial right after picking a Decree
applyFile("js/decrees.js", [
  [
    `    if (typeof updateHUD === "function") updateHUD();\n  }`,
    `    if (typeof updateHUD === "function") updateHUD();\n    if (typeof startEraTutorial === "function") setTimeout(() => startEraTutorial(era, false), 350);\n  }`,
  ],
]);