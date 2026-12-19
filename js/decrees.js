// ============================================================================
// ERA DECREES (Pick 1 of 3 Permanent Colony Traits on Era 2, 3, 4 & 5 Unlock)
// ============================================================================
(function installEraDecrees() {
  const ERA_DECREES = {
    2: {
      title: "Era 2 Decree · Shadows Below",
      subtitle: "Choose one permanent underground doctrine for this run:",
      choices: [
        {
          id: "iron_briars",
          icon: "🌵",
          name: "Iron Briars",
          desc: "Thorn-Plug Gates gain +2 durability (5 uses) and refund 100% cost when removed.",
        },
        {
          id: "deep_foragers",
          icon: "🌾",
          name: "Deep Foragers",
          desc: "Pups gather +20% more food per bite, and Gilded Larder snacks cost 0🌾 during storms.",
        },
        {
          id: "stonewrights",
          icon: "🧱",
          name: "Stonewrights",
          desc: "Packing mounds costs 1🧱 instead of 2🧱, and Undugging tunnels refunds +2🧱.",
        },
      ],
    },
    3: {
      title: "Era 3 Decree · Arcane Skies",
      subtitle: "Choose one permanent celestial focus for this run:",
      choices: [
        {
          id: "twin_equinox",
          icon: "🌅",
          name: "Twin Equinox",
          desc: "Equinox Bridge stays active during full Daytime as well as Dawn & Sunset.",
        },
        {
          id: "star_touched",
          icon: "🌠",
          name: "Star-Touched",
          desc: "Fallen Star-Shards and Halloween Pumpkins last 50% longer before fading.",
        },
        {
          id: "verdant_canopy",
          icon: "🌳",
          name: "Verdant Canopy",
          desc: "Magical Trees recharge 35% faster in Purple Domes and boost grass 2 cols further.",
        },
      ],
    },
    4: {
      title: "Era 4 Decree · The Dark Eclipse",
      subtitle: "Choose one permanent defense doctrine for this run:",
      choices: [
        {
          id: "silver_ink",
          icon: "📕",
          name: "Silver Ink",
          desc: "Talisman Books survive 2 Ghost Pups before vanishing instead of 1.",
        },
        {
          id: "warm_burrow",
          icon: "🔥",
          name: "Warm Burrow",
          desc: "Wintertide Frostbite takes twice as long to set in, and Coterie Hearth burns +10s longer.",
        },
        {
          id: "crystal_focus",
          icon: "💎",
          name: "Crystal Focus",
          desc: "Prism-Shard Piercer fires 20% faster even without adjacent Talisman Books.",
        },
      ],
    },
    5: {
      title: "Era 5 Decree · Mythic Ascension",
      subtitle: "Choose one permanent endgame capstone for this run:",
      choices: [
        {
          id: "swift_hatchery",
          icon: "🪺",
          name: "Swift Hatchery",
          desc: "All Mythic Eggs incubate and hatch 30% faster.",
        },
        {
          id: "gilded_flock",
          icon: "🪙",
          name: "Gilded Flock",
          desc: "Every Mythical Bird predator strike also awards +3🪙 Gold.",
        },
        {
          id: "sovereign_bond",
          icon: "🦅",
          name: "Sovereign Bond",
          desc: "4-Bird Fusion triggers immediately when the Dark Witch arrives (no Ghost Pup wait).",
        },
      ],
    },
  };

  let decreeOpen = false;
  let wasPausedBefore = false;

  function hasDecree(id) {
    return !!(state && state.decrees && state.decrees[id]);
  }

  function ensureOverlay() {
    let ov = document.getElementById("decree-overlay");
    if (!ov) {
      ov = document.createElement("div");
      ov.id = "decree-overlay";
      ov.style.cssText =
        "display:none;position:fixed;inset:0;z-index:80;background:rgba(10,7,5,0.84);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);align-items:center;justify-content:center;padding:14px;";
      ov.innerHTML = `<div id="decree-card" style="width:min(640px,100%);max-height:90dvh;overflow-y:auto;background:linear-gradient(180deg,#2a221d,#1a1411);border:1.5px solid #d9b36c;border-radius:18px;padding:18px 20px;color:#f5ead3;font-family:Nunito,sans-serif;box-shadow:0 20px 50px rgba(0,0,0,0.75);"></div>`;
      document.body.appendChild(ov);
    }
    return ov;
  }

  function pickDecree(era, choice) {
    if (!state) return;
    if (!state.decrees) state.decrees = {};
    state.decrees[choice.id] = true;
    state.decrees[`era_${era}`] = choice.id;

    decreeOpen = false;
    const ov = document.getElementById("decree-overlay");
    if (ov) ov.style.display = "none";

    state.paused = wasPausedBefore;
    if (typeof syncPauseUI === "function") syncPauseUI();
    if (typeof sfx !== "undefined" && sfx.playMilestone) sfx.playMilestone();
    if (typeof toast === "function") {
      toast(`📜 Decree enacted: ${choice.icon} ${choice.name}!`, 4500);
    }
    if (typeof addPopup === "function" && typeof layout !== "undefined") {
      addPopup(`📜 ${choice.icon} ${choice.name}!`, layout.width * 0.5, 56, "#fde047");
    }
    if (typeof saveGame === "function") saveGame();
    if (typeof updateHUD === "function") updateHUD();
    if (typeof startEraTutorial === "function") setTimeout(() => startEraTutorial(era, false), 350);
  }

  function openEraDecreeModal(era) {
    if (!state || !state.running || decreeOpen) return false;
    const cfg = ERA_DECREES[era];
    if (!cfg) return false;
    if (state.decrees && state.decrees[`era_${era}`]) return false;

    decreeOpen = true;
    wasPausedBefore = !!state.paused;
    state.paused = true;
    if (typeof syncPauseUI === "function") syncPauseUI();

    const ov = ensureOverlay();
    const card = document.getElementById("decree-card");
    const cardsHtml = cfg.choices
      .map(
        (c) => `
      <button type="button" data-decree-id="${c.id}" style="flex:1 1 170px;text-align:left;padding:12px 13px;border-radius:12px;border:1px solid rgba(217,179,108,0.45);background:rgba(255,248,230,0.06);color:#f5ead3;cursor:pointer;display:flex;flex-direction:column;gap:6px;transition:transform .12s ease,border-color .15s ease,background .15s ease;">
        <div style="font-size:22px;line-height:1;">${c.icon}</div>
        <div style="font-size:14px;font-weight:900;color:#fde68a;">${c.name}</div>
        <div style="font-size:12px;line-height:1.4;color:#e7e5e4;font-weight:600;">${c.desc}</div>
      </button>`
      )
      .join("");

    card.innerHTML = `
      <div style="font-size:11px;font-weight:900;letter-spacing:0.1em;color:#d9b36c;text-transform:uppercase;">🌟 Era ${era} Unlocked</div>
      <h2 style="font-family:'Cormorant Garamond',Georgia,serif;font-size:25px;color:#fff;margin:2px 0 4px;">${cfg.title}</h2>
      <p style="font-size:12.5px;color:#d6d3d1;margin-bottom:14px;">${cfg.subtitle}</p>
      <div style="display:flex;flex-wrap:wrap;gap:10px;">${cardsHtml}</div>
    `;

    card.querySelectorAll("[data-decree-id]").forEach((btn) => {
      btn.addEventListener("mouseenter", () => {
        btn.style.borderColor = "#fde047";
        btn.style.background = "rgba(251,191,36,0.14)";
        btn.style.transform = "translateY(-2px)";
      });
      btn.addEventListener("mouseleave", () => {
        btn.style.borderColor = "rgba(217,179,108,0.45)";
        btn.style.background = "rgba(255,248,230,0.06)";
        btn.style.transform = "";
      });
      btn.addEventListener("click", () => {
        const picked = cfg.choices.find((c) => c.id === btn.dataset.decreeId);
        if (picked) pickDecree(era, picked);
      });
    });

    ov.style.display = "flex";
    return true;
  }

  window.ERA_DECREES = ERA_DECREES;
  window.hasDecree = hasDecree;
  window.openEraDecreeModal = openEraDecreeModal;
})();