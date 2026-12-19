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

// 1. index.html — load js/upgrades.js
applyFile("index.html", [
  [
    `<script src="js/era-exclusives.js"></script>`,
    `<script src="js/upgrades.js"></script>\n  <script src="js/era-exclusives.js"></script>`,
  ],
]);

// 2. js/burrow.js — Nursery Lv.2 (+3 cap), Tree Lv.2 (10s CD / 6 cols), Spire Lv.2 (8s CD / 6% energy) + menu buttons
applyFile("js/burrow.js", [
  [
    `    function getMaxCoterieCapacity() {\n      const { nursery } = getRoomCounts(true);\n      return Math.min(MAX_COTERIE, BASE_CAPACITY + nursery * NURSERY_CAPACITY);\n    }`,
    `    function getMaxCoterieCapacity() {\n      const { nursery } = getRoomCounts(true);\n      const lv2Bonus = typeof getLv2RoomCount === 'function' ? getLv2RoomCount('nursery') * 3 : 0;\n      return Math.min(MAX_COTERIE, BASE_CAPACITY + nursery * NURSERY_CAPACITY + lv2Bonus);\n    }`,
  ],
  [
    `        const range = layout.tileW * TREE_RANGE_COLS;`,
    `        const range = layout.tileW * (t.lv >= 2 ? TREE_RANGE_COLS + 1 : TREE_RANGE_COLS);`,
  ],
  [
    `        t.magicPower = Math.max(0, t.magicPower - 6);\n        t.cd = TREE_INTERVAL;`,
    `        t.magicPower = Math.max(0, t.magicPower - 6);\n        t.cd = t.lv >= 2 ? 10 : TREE_INTERVAL;`,
  ],
  [
    `        <button type="button" class="rm-cancel" id="rm-remove">🗑️ Remove tree (+\${rf}🌾 +\${rd}🧱)</button>`,
    `        \${(tree.lv || 1) < 2 && typeof formatUpgradeBtnLabel === 'function' ? \`<button type="button" id="rm-upgrade">\${formatUpgradeBtnLabel('tree')}</button>\` : '<div class="rm-sub" style="color:#fde047">⭐ Max Level (Lv.2)</div>'}\n        <button type="button" class="rm-cancel" id="rm-remove">🗑️ Remove tree (+\${rf}🌾 +\${rd}🧱)</button>`,
  ],
  [
    `      document.getElementById('rm-cancel')?.addEventListener('click', closeRoomMenu);\n      const rmBtn = document.getElementById('rm-remove');`,
    `      document.getElementById('rm-cancel')?.addEventListener('click', closeRoomMenu);\n      document.getElementById('rm-upgrade')?.addEventListener('click', () => {\n        if (typeof upgradeObjectBuilding === 'function') upgradeObjectBuilding(tree, 'tree', 'Magical Tree', layout.gridLeft + tree.x * layout.tileW, layout.surfaceHeight - 48);\n      });\n      const rmBtn = document.getElementById('rm-remove');`,
  ],
  [
    `        s.energy = Math.max(0, s.energy - 8);\n        s.cd = SPIRE_INTERVAL;`,
    `        s.energy = Math.max(0, s.energy - (s.lv >= 2 ? 6 : 8));\n        s.cd = s.lv >= 2 ? 8 : SPIRE_INTERVAL;`,
  ],
  [
    `        <button type="button" class="rm-cancel" id="rm-remove">🗑️ Dismantle spire (+\${rf}🌾 +\${rd}🧱)</button>`,
    `        \${(spire.lv || 1) < 2 && typeof formatUpgradeBtnLabel === 'function' ? \`<button type="button" id="rm-upgrade">\${formatUpgradeBtnLabel('spire')}</button>\` : '<div class="rm-sub" style="color:#fde047">⭐ Max Level (Lv.2)</div>'}\n        <button type="button" class="rm-cancel" id="rm-remove">🗑️ Dismantle spire (+\${rf}🌾 +\${rd}🧱)</button>`,
  ],
]);

// 3. js/simulation.js — Toilet/Hospital/Moss Lv.2 perks + Room Menu Upgrade Button + Reset roomLevels on remove
applyFile("js/simulation.js", [
  [
    `    const drainMult = activeMoss > 0 ? 0.65 : 1;\n    const mossTrickle = activeMoss * 1.5;`,
    `    const lv2Moss = typeof getLv2RoomCount === "function" ? getLv2RoomCount("moss") : 0;\n    const drainMult = lv2Moss > 0 ? 0.55 : activeMoss > 0 ? 0.65 : 1;\n    const mossTrickle = activeMoss * 1.5 + lv2Moss * 0.7;`,
  ],
  [
    `  const toiletCap = rooms.toiletEff * TOILET_PUP_CAP;`,
    `  const toiletCap = rooms.toiletEff * TOILET_PUP_CAP + (typeof getLv2RoomCount === "function" ? getLv2RoomCount("toilet") * 6 : 0);`,
  ],
  [
    `  const maxBeds = rooms.hospitalEff * HOSPITAL_BED_CAP;`,
    `  const maxBeds = rooms.hospitalEff * HOSPITAL_BED_CAP + (typeof getLv2RoomCount === "function" ? getLv2RoomCount("hospital") * 2 : 0);`,
  ],
  [
    `  state.rooms[row][col] = null;`,
    `  state.rooms[row][col] = null;\n  if (state.roomLevels && state.roomLevels[row]) state.roomLevels[row][col] = 1;`,
  ],
  [
    `  html += \`<button type="button" class="rm-cancel" id="rm-remove">🗑️ Remove room (+\${rf}🌾 +\${rd}🧱)</button>\`;`,
    `  if (typeof isRoomLv2 === "function" && !isRoomLv2(cell.row, cell.col) && typeof formatUpgradeBtnLabel === "function") {\n    html += \`<button type="button" id="rm-upgrade" style="margin-bottom:6px">\${formatUpgradeBtnLabel(room)}</button>\`;\n  } else if (typeof isRoomLv2 === "function" && isRoomLv2(cell.row, cell.col)) {\n    html += '<div class="rm-sub" style="color:#fde047">⭐ Upgraded to Lv.2</div>';\n  }\n  html += \`<button type="button" class="rm-cancel" id="rm-remove">🗑️ Remove room (+\${rf}🌾 +\${rd}🧱)</button>\`;`,
  ],
  [
    `  document\n    .getElementById("rm-cancel")\n    ?.addEventListener("click", closeRoomMenu);`,
    `  document.getElementById("rm-upgrade")?.addEventListener("click", () => {\n    if (typeof upgradeRoomAt === "function") upgradeRoomAt(cell.row, cell.col);\n  });\n  document\n    .getElementById("rm-cancel")\n    ?.addEventListener("click", closeRoomMenu);`,
  ],
]);

// 4. js/larder.js — Lv.2 feeds 5 pups + menu upgrade button
applyFile("js/larder.js", [
  [
    `          const fedPups = undergroundPups.slice(0, 3);`,
    `          const fedPups = undergroundPups.slice(0, room.lv >= 2 ? 5 : 3);`,
  ],
  [
    `    <button type="button" class="rm-cancel" id="rm-remove">🗑️ Remove Larder (+\${rGold}🪙 +\${rDirt}🧱)</button>`,
    `    \${(room.lv || 1) < 2 && typeof formatUpgradeBtnLabel === "function" ? \`<button type="button" id="rm-upgrade">\${formatUpgradeBtnLabel("larder")}</button>\` : '<div class="rm-sub" style="color:#fde047">⭐ Max Level (Lv.2)</div>'}\n    <button type="button" class="rm-cancel" id="rm-remove">🗑️ Remove Larder (+\${rGold}🪙 +\${rDirt}🧱)</button>`,
  ],
  [
    `  document.getElementById("rm-cancel")?.addEventListener("click", closeRoomMenu);`,
    `  document.getElementById("rm-upgrade")?.addEventListener("click", () => {\n    if (typeof upgradeObjectBuilding === "function") upgradeObjectBuilding(room, "larder", "Gilded Larder", layout.gridLeft + (room.c + 0.5) * layout.tileW, layout.gridTop + (room.r + 0.5) * layout.tileH);\n  });\n  document.getElementById("rm-cancel")?.addEventListener("click", closeRoomMenu);`,
  ],
]);

// 5. js/condenser.js — Lv.2 15% faster + menu upgrade button
applyFile("js/condenser.js", [
  [
    `    c.progress = (c.progress || 0) + dt * rate;`,
    `    c.progress = (c.progress || 0) + dt * rate * (c.lv >= 2 ? 1.15 : 1);`,
  ],
  [
    `    <button type="button" class="rm-cancel" id="rm-remove">🗑️ Dismantle (+\${rf}🌾 +\${rd}🧱)</button>`,
    `    \${(condenser.lv || 1) < 2 && typeof formatUpgradeBtnLabel === 'function' ? \`<button type="button" id="rm-upgrade">\${formatUpgradeBtnLabel('condenser')}</button>\` : '<div class="rm-sub" style="color:#fde047">⭐ Max Level (Lv.2)</div>'}\n    <button type="button" class="rm-cancel" id="rm-remove">🗑️ Dismantle (+\${rf}🌾 +\${rd}🧱)</button>`,
  ],
  [
    `  document.getElementById('rm-cancel')?.addEventListener('click', closeRoomMenu);`,
    `  document.getElementById('rm-upgrade')?.addEventListener('click', () => {\n    if (typeof upgradeObjectBuilding === 'function') upgradeObjectBuilding(condenser, 'condenser', 'Starlight Condenser', layout.gridLeft + condenser.x * layout.tileW, layout.surfaceHeight - 48);\n  });\n  document.getElementById('rm-cancel')?.addEventListener('click', closeRoomMenu);`,
  ],
]);

// 6. js/sundial.js — Lv.2 +4🌾 & 2.2-col umbrella + menu upgrade button
applyFile("js/sundial.js", [
  [
    `      const gainFood = scaledFood(SUNDIAL_FOOD_GAIN);`,
    `      const gainFood = scaledFood(s.lv >= 2 ? 4 : SUNDIAL_FOOD_GAIN);`,
  ],
  [
    `    <button type="button" class="rm-cancel" id="rm-remove">🗑️ Dismantle (+\${rf}🌾 +\${rd}🧱)</button>`,
    `    \${(sundial.lv || 1) < 2 && typeof formatUpgradeBtnLabel === 'function' ? \`<button type="button" id="rm-upgrade">\${formatUpgradeBtnLabel('sundial')}</button>\` : '<div class="rm-sub" style="color:#fde047">⭐ Max Level (Lv.2)</div>'}\n    <button type="button" class="rm-cancel" id="rm-remove">🗑️ Dismantle (+\${rf}🌾 +\${rd}🧱)</button>`,
  ],
  [
    `  document.getElementById('rm-cancel')?.addEventListener('click', closeRoomMenu);`,
    `  document.getElementById('rm-upgrade')?.addEventListener('click', () => {\n    if (typeof upgradeObjectBuilding === 'function') upgradeObjectBuilding(sundial, 'sundial', 'Sun-Dial Beacon', layout.gridLeft + sundial.x * layout.tileW, layout.surfaceHeight - 44);\n  });\n  document.getElementById('rm-cancel')?.addEventListener('click', closeRoomMenu);`,
  ],
]);

// 7. js/render-world.js — Draw gilded ★2 badges
applyFile("js/render-world.js", [
  [
    `      if (typeof drawEraExclusives === "function") drawEraExclusives();`,
    `      if (typeof drawEraExclusives === "function") drawEraExclusives();\n      if (typeof drawLv2Badges === "function") drawLv2Badges();`,
  ],
]);