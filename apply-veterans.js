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

// 1. js/state.js — Veteran fields + promotion helper
applyFile("js/state.js", [
  [
    `    biteTimer: Math.random() * 1.5,\n    assignedTile: null,\n  });\n}`,
    `    biteTimer: Math.random() * 1.5,\n    assignedTile: null,\n    ageSec: 0,\n    stormsSurvived: 0,\n    isVeteran: false,\n    name: null,\n    vetPromoFx: 0,\n  });\n}\n\nconst VETERAN_NAMES = ["Clover", "Bramble", "Flint", "Pip", "Willow", "Rusty", "Sage", "Dusty", "Acorn", "Hazel", "Biscuit", "Thistle"];\nfunction promoteToVeteran(dog) {\n  if (!dog || dog.isVeteran || dog.role === "sentinel") return;\n  const used = new Set((state && state.dogs ? state.dogs : []).map((d) => d && d.name).filter(Boolean));\n  const avail = VETERAN_NAMES.filter((n) => !used.has(n));\n  const pool = avail.length ? avail : VETERAN_NAMES;\n  dog.isVeteran = true;\n  dog.name = pool[Math.floor(Math.random() * pool.length)];\n  dog.vetPromoFx = 1.6;\n  if (typeof layout !== "undefined" && layout) {\n    const dx = layout.gridLeft + (dog.x || 0) * layout.tileW;\n    const dy = dog.y < 0 ? layout.surfaceHeight + dog.y * 55 : layout.gridTop + (dog.y || 0) * layout.tileH;\n    if (typeof spawnParticles === "function") spawnParticles(dx, dy - 8, ["#fde047", "#f59e0b", "#ef4444", "#ffffff"], 18, 0.9);\n    if (typeof addPopup === "function") addPopup(\`⭐ \${dog.name} became a Veteran!\`, dx, dy - 22, "#fde047");\n  }\n  if (typeof sfx !== "undefined" && sfx.playMilestone) sfx.playMilestone();\n  if (typeof toast === "function") toast(\`⭐ \${dog.name} became a Veteran Pup! (+20% forage/dig, 2× weather resistance, +35% nearby dive speed)\`, 4200);\n}`,
  ],
]);

// 2. js/simulation.js — age/storm tracking, perks, meaningful loss popups & Codex entry
applyFile("js/simulation.js", [
  [
    `        state.stats.storms += 1;`,
    `        state.stats.storms += 1;\n        state.dogs.forEach((d) => {\n          if (d && d.role !== "sentinel") d.stormsSurvived = (d.stormsSurvived || 0) + 1;\n        });`,
  ],
  [
    `    if (dog.role === "digger") {`,
    `    dog.ageSec = (dog.ageSec || 0) + dt;\n    if (dog.vetPromoFx > 0) dog.vetPromoFx = Math.max(0, dog.vetPromoFx - dt);\n    if (!dog.isVeteran && (dog.ageSec >= 120 || (dog.stormsSurvived || 0) >= 2)) {\n      if (typeof promoteToVeteran === "function") promoteToVeteran(dog);\n    }\n\n    if (dog.role === "digger") {`,
  ],
  [
    `      if (dog.biteTimer <= 0) {\n        dog.biteTimer = 3.2 / speedMult;`,
    `      if (dog.biteTimer <= 0) {\n        dog.biteTimer = 3.2 / (speedMult * (dog.isVeteran ? 1.2 : 1));`,
  ],
  [
    `    if (\n      dog.state === "hiding" &&\n      dog.hideTimer > 0 &&\n      dog.targetHideX !== undefined\n    ) {\n      dog.x += (dog.targetHideX - dog.x) * Math.min(1, dt * 4.5);\n      dog.y += (dog.targetHideY - dog.y) * Math.min(1, dt * 4.5);`,
    `    if (\n      dog.state === "hiding" &&\n      dog.hideTimer > 0 &&\n      dog.targetHideX !== undefined\n    ) {\n      const nearVet = dog.isVeteran || state.dogs.some((v) => v && v.isVeteran && v !== dog && Math.abs(v.x - dog.x) <= 2.5);\n      const diveRate = nearVet ? 4.5 * 1.35 : 4.5;\n      dog.x += (dog.targetHideX - dog.x) * Math.min(1, dt * diveRate);\n      dog.y += (dog.targetHideY - dog.y) * Math.min(1, dt * diveRate);`,
  ],
  [
    `        dog.biteTimer -= dt * speedMult * sanctFoodBoost * shadeSpeed;`,
    `        dog.biteTimer -= dt * speedMult * sanctFoodBoost * shadeSpeed * (dog.isVeteran ? 1.2 : 1);`,
  ],
  [
    `            dt * 2.2 * speedMult * shadeSpeed * (dog.sick > 0 ? 0.45 : 1),`,
    `            dt * 2.2 * speedMult * shadeSpeed * (dog.isVeteran ? 1.2 : 1) * (dog.sick > 0 ? 0.45 : 1),`,
  ],
  [
    `      dog.wet = (dog.wet || 0) + hdt;\n      if (dog.wet > 3) {`,
    `      dog.wet = (dog.wet || 0) + hdt;\n      if (dog.wet > (dog.isVeteran ? 6 : 3)) {`,
  ],
  [
    `      if (dog.chill > chillLimit) {`,
    `      if (dog.chill > chillLimit * (dog.isVeteran ? 2 : 1)) {`,
  ],
  [
    `      addPopup("💀 Pup died from rain sickness!", dx, dy, "#f87171");`,
    `      addPopup(d.isVeteran ? \`💔 Veteran \${d.name} died from sickness!\` : "💀 Pup died from rain sickness!", dx, dy, "#f87171");`,
  ],
  [
    `                \`💥 \${p.species.toUpperCase()} caught an exposed forager!\`,`,
    `                dog.isVeteran ? \`💔 \${p.species.toUpperCase()} caught Veteran \${dog.name}!\` : \`💥 \${p.species.toUpperCase()} caught an exposed forager!\`,`,
  ],
  [
    `  [\n    "⌨️ Keyboard shortcuts",`,
    `  [\n    "⭐ Veteran Pups",\n    \`<p>Any forager or digger who survives <b>4 days (120s)</b> or <b>2 rainstorms</b> is promoted to a named <b>Veteran Pup</b> wearing a crimson-and-gold scarf.</p>\n        <ul><li><b>+20% speed:</b> Veterans forage, chew grass, and auto-dig 20% faster.</li>\n        <li><b>2× weather toughness:</b> take twice as long to catch rain sickness or Wintertide Frostbite.</li>\n        <li><b>Shelter Guide Aura:</b> pups within 2.5 columns of a Veteran dive underground <b>35% faster</b> on alarms or Shelter.</li></ul>\`,\n  ],\n  [\n    "⌨️ Keyboard shortcuts",`,
  ],
]);

// 3. js/render-entities.js — Crimson-and-gold scarf + golden ear-tuft on Veterans
applyFile("js/render-entities.js", [
  [
    `    function drawRealisticPrairieDog(x, y, role, dogState, dir, phase) {`,
    `    function drawRealisticPrairieDog(x, y, role, dogState, dir, phase, isVeteran = false) {`,
  ],
  [
    `      if (role === 'digger') {\n        ctx.fillStyle = '#facc15';\n        ctx.beginPath();\n        ctx.arc(headX, headY - 1.8, 5.1, Math.PI, 0);\n        ctx.fill();\n        ctx.fillRect(headX - 5.5, headY - 2.2, 11.5, 1.6);\n      }`,
    `      if (isVeteran && !isSentinel) {\n        // Woven crimson-and-gold Veteran scarf with fluttering tail\n        const scarfFlutter = Math.sin(phase * 9) * 1.4;\n        ctx.strokeStyle = '#b91c1c';\n        ctx.lineWidth = 2.6;\n        ctx.lineCap = 'round';\n        ctx.beginPath();\n        ctx.moveTo(headX - 3.6, headY + 3.2);\n        ctx.quadraticCurveTo(headX - 0.5, headY + 5.0, headX + 2.8, headY + 3.2);\n        ctx.stroke();\n        ctx.strokeStyle = '#fde047';\n        ctx.lineWidth = 0.9;\n        ctx.beginPath();\n        ctx.moveTo(headX - 3.2, headY + 3.2);\n        ctx.quadraticCurveTo(headX - 0.5, headY + 4.7, headX + 2.2, headY + 3.2);\n        ctx.stroke();\n        // Fluttering scarf tail\n        ctx.strokeStyle = '#dc2626';\n        ctx.lineWidth = 2.0;\n        ctx.beginPath();\n        ctx.moveTo(headX - 3.2, headY + 3.4);\n        ctx.quadraticCurveTo(headX - 7.0, headY + 3.0 + scarfFlutter, headX - 9.2, headY + 5.2 + scarfFlutter);\n        ctx.stroke();\n        // Subtle golden ear-tuft\n        ctx.fillStyle = '#fde047';\n        ctx.beginPath();\n        ctx.arc(headX - 2.5, headY - 5.6, 1.15, 0, Math.PI * 2);\n        ctx.fill();\n      }\n\n      if (role === 'digger') {\n        ctx.fillStyle = '#facc15';\n        ctx.beginPath();\n        ctx.arc(headX, headY - 1.8, 5.1, Math.PI, 0);\n        ctx.fill();\n        ctx.fillRect(headX - 5.5, headY - 2.2, 11.5, 1.6);\n      }`,
  ],
]);

// 4. js/render-world.js — Pass isVeteran, draw promotion ring & hover nameplate
applyFile("js/render-world.js", [
  [
    `        drawRealisticPrairieDog(dx, dy, dog.role, dog.state, facing, state.time + dog.id * 10);`,
    `        drawRealisticPrairieDog(dx, dy, dog.role, dog.state, facing, state.time + dog.id * 10, !!dog.isVeteran);\n        if (dog.vetPromoFx > 0) {\n          const vp = 1 - Math.min(1, dog.vetPromoFx / 1.6);\n          ctx.save();\n          ctx.globalAlpha = 1 - vp;\n          ctx.strokeStyle = '#fde047';\n          ctx.lineWidth = 2.2 * (1 - vp) + 0.5;\n          ctx.beginPath();\n          ctx.arc(dx, dy - 8, 8 + vp * 22, 0, Math.PI * 2);\n          ctx.stroke();\n          ctx.restore();\n        }\n        if (dog.isVeteran && state.hoverPos && Math.hypot(state.hoverPos.x - dx, state.hoverPos.y - (dy - 8)) <= 18) {\n          const label = \`⭐ \${dog.name || 'Veteran'} · \${dog.stormsSurvived || 0}⛈️\`;\n          ctx.save();\n          ctx.font = '900 9.5px Nunito, sans-serif';\n          const lw = ctx.measureText(label).width + 12;\n          ctx.fillStyle = 'rgba(18, 14, 11, 0.9)';\n          ctx.strokeStyle = '#fde047';\n          ctx.lineWidth = 1.1;\n          ctx.beginPath();\n          ctx.roundRect(dx - lw * 0.5, dy - 38, lw, 16, 7);\n          ctx.fill();\n          ctx.stroke();\n          ctx.fillStyle = '#fef08a';\n          ctx.textAlign = 'center';\n          ctx.textBaseline = 'middle';\n          ctx.fillText(label, dx, dy - 30);\n          ctx.restore();\n        }`,
  ],
]);

// 5. js/hud.js — Show ⭐ Veteran count in population pill & list names in tooltip
applyFile("js/hud.js", [
  [
    `      const tunnelCap = getTunnelShelterCapacity();\n      setText('hud-pop', \`\${state.dogs.length}/\${getMaxCoterieCapacity()} · 🕳️\${tunnelCap}\` + (shortBirth ? \` · 🍼 \${shortBirth}\` : ''));\n      const popPill = document.getElementById('hud-pop')?.parentElement;\n      if (popPill) popPill.title = \`Coterie: \${state.dogs.length}/\${getMaxCoterieCapacity()} | Dry tunnel shelter capacity: \${tunnelCap} (\${TILE_PUP_CAP}/tile)\${state.birthStatus ? ' | ' + state.birthStatus : ''}\`;`,
    `      const tunnelCap = getTunnelShelterCapacity();\n      const vets = state.dogs.filter(d => d && d.isVeteran);\n      const vetTag = vets.length ? \` · ⭐\${vets.length}\` : '';\n      setText('hud-pop', \`\${state.dogs.length}/\${getMaxCoterieCapacity()} · 🕳️\${tunnelCap}\${vetTag}\` + (shortBirth ? \` · 🍼 \${shortBirth}\` : ''));\n      const popPill = document.getElementById('hud-pop')?.parentElement;\n      if (popPill) popPill.title = \`Coterie: \${state.dogs.length}/\${getMaxCoterieCapacity()} | Dry tunnel shelter capacity: \${tunnelCap} (\${TILE_PUP_CAP}/tile)\${vets.length ? ' | Veterans: ' + vets.map(v => v.name).join(', ') : ''}\${state.birthStatus ? ' | ' + state.birthStatus : ''}\`;`,
  ],
]);