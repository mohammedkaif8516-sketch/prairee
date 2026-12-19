// ============================================================================
// TOP-BAR SKY PILL + TAPPABLE 3-LINE UPCOMING SKY FORECAST DRAWER
// ============================================================================
(function installSkyPill() {
  const SKY_CYCLE_LEN = 283;
  const PHASES = [
    { id: "dawn",   icon: "🌅", label: "Dawn",   start: 0,   end: 60,  next: "Day",    accent: "#fbbf24" },
    { id: "day",    icon: "☀️", label: "Day",    start: 60,  end: 140, next: "Sunset", accent: "#fde047" },
    { id: "sunset", icon: "🌇", label: "Sunset", start: 140, end: 205, next: "Night",  accent: "#fb923c" },
    { id: "night",  icon: "🌙", label: "Night",  start: 205, end: 283, next: "Dawn",   accent: "#93c5fd" },
  ];

  let drawerOpen = false;

  function fmtEta(sec) {
    sec = Math.max(0, Math.ceil(sec));
    if (sec < 60) return `${sec}s`;
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}m ${String(s).padStart(2, "0")}s`;
  }

  function getCycleInfo(timeSec) {
    const pos = (((timeSec || 0) % SKY_CYCLE_LEN) + SKY_CYCLE_LEN) % SKY_CYCLE_LEN;
    for (let i = 0; i < PHASES.length; i++) {
      const p = PHASES[i];
      if (pos >= p.start && pos < p.end) {
        return {
          phase: p,
          pos,
          remSec: Math.max(0, Math.ceil(p.end - pos)),
          nextLabel: p.next,
        };
      }
    }
    return { phase: PHASES[0], pos: 0, remSec: 60, nextLabel: "Day" };
  }

  function hasStatuedSisterView() {
    return !!(typeof state !== "undefined" && state && state.fairyStatue && !state.fairyStatue.ascending);
  }

  function getSkyDisplay() {
    if (!state) {
      return {
        icon: "☀️",
        text: "Day · 80s → Sunset",
        title: "Tap to view upcoming sky schedule",
        accent: "#fde047",
      };
    }

    const cycle = getCycleInfo(typeof getSkyTime === "function" ? getSkyTime() : state.time);
    const wc = state.witchCycle;
    const bs = state.brotherSky;
    const hs = state.halloweenSky;
    const ws = state.winterSky;
    const sf = state.starfallSky;

    // 1. Fairy Brother Sky (Wrath Sky vs. Grace Sky)
    if (bs && bs.active) {
      const rem = Math.max(0, Math.ceil(bs.timeLeft || 0));
      const deadly = bs.mode === "deadly";
      return {
        icon: deadly ? "🐍" : "✨",
        text: `${deadly ? "Wrath Sky" : "Grace Sky"} Lv.${typeof getSkyLevel === "function" ? getSkyLevel(deadly ? "wrath" : "grace") : 1} · ${rem}s → ${cycle.phase.label}`,
        title: "Tap for upcoming sky forecast",
        accent: deadly ? "#f87171" : "#fde047",
      };
    }

    // 2. Dark Witch Sky override
    if (wc && wc.active) {
      const rem = Math.max(0, Math.ceil(wc.timeLeft || 0));
      return {
        icon: "🧙‍♀️",
        text: `Witch Sky Lv.${typeof getSkyLevel === "function" ? getSkyLevel("witch") : 1} · ${rem}s → ${cycle.phase.label}`,
        title: "Tap for upcoming sky forecast",
        accent: "#d8b4fe",
      };
    }

    // 2b. All Hallows' Sky override
    if (hs && hs.active) {
      const rem = Math.max(0, Math.ceil(hs.timeLeft || 0));
      return {
        icon: "🎃",
        text: `Halloween Lv.${typeof getSkyLevel === "function" ? getSkyLevel("halloween") : 1} · ${rem}s → ${cycle.phase.label}`,
        title: "Tap for upcoming sky forecast",
        accent: "#fb923c",
      };
    }

    // 2c. Wintertide Solstice override
    if (ws && ws.active) {
      const rem = Math.max(0, Math.ceil(ws.timeLeft || 0));
      return {
        icon: "❄️",
        text: `Wintertide Lv.${typeof getSkyLevel === "function" ? getSkyLevel("winter") : 1} · ${rem}s → ${cycle.phase.label}`,
        title: "Tap for upcoming sky forecast",
        accent: "#bae6fd",
      };
    }

    // 2d. Starfall / Meteor Shower override
    if (sf && sf.active) {
      const rem = Math.max(0, Math.ceil(sf.timeLeft || 0));
      return {
        icon: "☄️",
        text: `Starfall Lv.${typeof getSkyLevel === "function" ? getSkyLevel("starfall") : 1} · ${rem}s → ${cycle.phase.label}`,
        title: "Tap for upcoming sky forecast",
        accent: "#a5b4fc",
      };
    }

    // 3. Purple Sanctuary Dome override
    if (state.sanctuary && state.sanctuary.left > 0) {
      const rem = Math.max(0, Math.ceil(state.sanctuary.left));
      return {
        icon: "🔮",
        text: `Purple Sky Lv.${typeof getSkyLevel === "function" ? getSkyLevel("purple") : 1} · ${rem}s → ${cycle.phase.label}`,
        title: "Tap for upcoming sky forecast",
        accent: "#c084fc",
      };
    }

    // 4. Rainstorm override
    if (state.isStorm) {
      const stormRem = Math.max(0, Math.ceil(state.weatherTimer || 0));
      return {
        icon: "⛈️",
        text: `Storm · ${stormRem}s → ${cycle.phase.label}`,
        title: "Tap for upcoming sky forecast",
        accent: "#93c5fd",
      };
    }

    // 5. Normal sky cycle (with soonest <= 15s special sky or storm hint)
    const now = state.time || 0;
    const brotherSoon = bs && typeof bs.nextTriggerAt === "number" && bs.nextTriggerAt > now && bs.nextTriggerAt - now <= 15;
    const halloweenSoon = hs && typeof hs.nextTriggerAt === "number" && hs.nextTriggerAt > now && hs.nextTriggerAt - now <= 15;
    const winterSoon = ws && typeof ws.nextTriggerAt === "number" && ws.nextTriggerAt > now && ws.nextTriggerAt - now <= 15;
    const starfallSoon = sf && typeof sf.nextTriggerAt === "number" && sf.nextTriggerAt > now && sf.nextTriggerAt - now <= 15;
    const stormSoon = typeof state.weatherTimer === "number" && state.weatherTimer > 0 && state.weatherTimer <= 12;

    let upcoming = cycle.nextLabel;
    if (brotherSoon) {
      const bSec = Math.ceil(bs.nextTriggerAt - now);
      upcoming = hasStatuedSisterView() ? `Wrath Sky (${bSec}s)` : `Grace Sky (${bSec}s)`;
    } else if (halloweenSoon) {
      upcoming = `Halloween (${Math.ceil(hs.nextTriggerAt - now)}s)`;
    } else if (winterSoon) {
      upcoming = `Wintertide (${Math.ceil(ws.nextTriggerAt - now)}s)`;
    } else if (starfallSoon) {
      upcoming = `Starfall (${Math.ceil(sf.nextTriggerAt - now)}s)`;
    } else if (stormSoon) {
      upcoming = `Storm (${Math.ceil(state.weatherTimer)}s)`;
    }

    return {
      icon: cycle.phase.icon,
      text: `${cycle.phase.label} · ${cycle.remSec}s → ${upcoming}`,
      title: "Tap to open upcoming sky forecast",
      accent: cycle.phase.accent,
    };
  }

  function getUpcomingEvents() {
    if (!state) return [];
    const now = state.time || 0;
    const pace = Math.max(0.35, state.pace || 0.35);
    const items = [];

    // 1. Rainstorm (weatherTimer ticks down at `pace` per second)
    if (!state.isStorm && typeof state.weatherTimer === "number" && state.weatherTimer > 0) {
      items.push({
        icon: "⛈️",
        label: "Rainstorm",
        eta: state.weatherTimer / pace,
        color: "#93c5fd",
        approx: true,
      });
    }

    const curEra = state.era || 1;

    // 2. Purple Dome (Era 3+)
    const sc = state.sanctuary;
    if (curEra >= 3 && (!sc || !(sc.left > 0))) {
      const nextDomeAt = sc && typeof sc.nextAt === "number" ? sc.nextAt : (now < 180 ? 180 : now + 250);
      items.push({
        icon: "🔮",
        label: `Purple Dome Lv.${typeof getSkyLevel === "function" ? getSkyLevel("purple") : 1} (${typeof getSkyCycleProgress === "function" ? getSkyCycleProgress("purple") : "0/3"})`,
        eta: Math.max(0, nextDomeAt - now),
        color: "#c084fc",
      });
    }

    // 3. Fairy Brother Sky (Era 4+)
    const bs = state.brotherSky;
    if (curEra >= 4 && (!bs || !bs.active)) {
      const nextBroAt = bs && typeof bs.nextTriggerAt === "number" ? bs.nextTriggerAt : 320;
      const wrath = hasStatuedSisterView();
      items.push({
        icon: wrath ? "🐍" : "✨",
        label: `${wrath ? "Wrath Sky" : "Grace Sky"} Lv.${typeof getSkyLevel === "function" ? getSkyLevel(wrath ? "wrath" : "grace") : 1} (${typeof getSkyCycleProgress === "function" ? getSkyCycleProgress(wrath ? "wrath" : "grace") : "0/3"})`,
        eta: Math.max(0, nextBroAt - now),
        color: wrath ? "#f87171" : "#fde047",
      });
    }

    // 4. All Hallows' Sky (Era 3+)
    const hs = state.halloweenSky;
    if (curEra >= 3 && (!hs || !hs.active)) {
      const nextHalAt = hs && typeof hs.nextTriggerAt === "number" ? hs.nextTriggerAt : 395;
      items.push({
        icon: "🎃",
        label: `Halloween Lv.${typeof getSkyLevel === "function" ? getSkyLevel("halloween") : 1} (${typeof getSkyCycleProgress === "function" ? getSkyCycleProgress("halloween") : "0/3"})`,
        eta: Math.max(0, nextHalAt - now),
        color: "#fb923c",
      });
    }

    // 5. Starfall / Meteor Shower (Era 3+)
    const sf = state.starfallSky;
    if (curEra >= 3 && (!sf || !sf.active)) {
      const nextSfAt = sf && typeof sf.nextTriggerAt === "number" ? sf.nextTriggerAt : 115;
      items.push({
        icon: "☄️",
        label: `Starfall Lv.${typeof getSkyLevel === "function" ? getSkyLevel("starfall") : 1} (${typeof getSkyCycleProgress === "function" ? getSkyCycleProgress("starfall") : "0/3"})`,
        eta: Math.max(0, nextSfAt - now),
        color: "#a5b4fc",
      });
    }

    // 6. Wintertide Solstice (Era 4+)
    const ws = state.winterSky;
    if (curEra >= 4 && (!ws || !ws.active)) {
      const nextWinAt = ws && typeof ws.nextTriggerAt === "number" ? ws.nextTriggerAt : 500;
      items.push({
        icon: "❄️",
        label: `Wintertide Lv.${typeof getSkyLevel === "function" ? getSkyLevel("winter") : 1} (${typeof getSkyCycleProgress === "function" ? getSkyCycleProgress("winter") : "0/3"})`,
        eta: Math.max(0, nextWinAt - now),
        color: "#bae6fd",
      });
    }

    items.sort((a, b) => a.eta - b.eta);
    return items.slice(0, 3);
  }

  function ensureDrawer() {
    let drawer = document.getElementById("sky-forecast-drawer");
    if (!drawer) {
      drawer = document.createElement("div");
      drawer.id = "sky-forecast-drawer";
      drawer.setAttribute("role", "dialog");
      drawer.setAttribute("aria-label", "Upcoming Sky Schedule");
      drawer.style.cssText = [
        "display:none",
        "position:fixed",
        "z-index:65",
        "min-width:215px",
        "max-width:265px",
        "padding:9px 11px",
        "border-radius:12px",
        "background:rgba(20,16,13,0.96)",
        "border:1px solid rgba(217,179,108,0.55)",
        "box-shadow:0 12px 30px rgba(0,0,0,0.68)",
        "backdrop-filter:blur(10px)",
        "-webkit-backdrop-filter:blur(10px)",
        "color:#f5ead3",
        "font-family:Nunito,sans-serif",
        "font-size:11.5px",
      ].join(";");
      document.body.appendChild(drawer);
    }
    return drawer;
  }

  function positionDrawer(pill, drawer) {
    if (!pill || !drawer) return;
    const rect = pill.getBoundingClientRect();
    const dw = drawer.offsetWidth || 225;
    const left = Math.max(8, Math.min(window.innerWidth - dw - 8, rect.left + rect.width * 0.5 - dw * 0.5));
    const top = Math.min(window.innerHeight - 140, rect.bottom + 6);
    drawer.style.left = `${left}px`;
    drawer.style.top = `${top}px`;
  }

  function renderDrawer() {
    const drawer = ensureDrawer();
    const pill = document.getElementById("sky-cycle-pill");
    if (!drawerOpen || !state) {
      drawer.style.display = "none";
      return;
    }

    const cycle = getCycleInfo(typeof getSkyTime === "function" ? getSkyTime() : state.time);
    const inNight = cycle.phase.id === "night";
    const nightStatus = inNight
      ? `<span style="color:#93c5fd">🌙 Night now (${cycle.remSec}s left)</span>`
      : `<span style="color:#cbd5e1">🌙 Next Night in <b>${fmtEta(205 - cycle.pos)}</b></span>`;

    const upcoming = getUpcomingEvents();
    const rowsHtml = upcoming
      .map(
        (ev) =>
          `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:3px 0;border-bottom:1px solid rgba(245,234,211,0.08)">
            <span style="font-weight:800;color:${ev.color}">${ev.icon} ${ev.label}</span>
            <span style="font-weight:900;color:#fef3c7">${ev.approx ? "~" : ""}${fmtEta(ev.eta)}</span>
          </div>`
      )
      .join("");

    const statueHint = hasStatuedSisterView()
      ? `<div style="margin-top:5px;font-size:10px;color:#fca5a5">🗿 Statue active — charge Moon at Night</div>`
      : "";

    drawer.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:5px;font-size:10.5px;font-weight:900;letter-spacing:0.05em;color:#d9b36c">
        <span>🔭 SKY FORECAST</span>
        <span style="opacity:0.75">${cycle.phase.icon} ${cycle.phase.label}</span>
      </div>
      <div>${rowsHtml || '<div style="opacity:0.65;padding:3px 0">Clear skies ahead</div>'}</div>
      <div style="margin-top:6px;font-size:10.5px;font-weight:800">${nightStatus}</div>
      ${statueHint}`;

    drawer.style.display = "block";
    positionDrawer(pill, drawer);
  }

  function closeDrawer() {
    if (!drawerOpen) return;
    drawerOpen = false;
    const drawer = document.getElementById("sky-forecast-drawer");
    if (drawer) drawer.style.display = "none";
    syncSkyPill();
  }

  function findTopBar() {
    const ledgerBtn =
      document.getElementById("btn-ledger") ||
      Array.from(document.querySelectorAll("button, a, span, div")).find(
        (el) => el.children.length <= 2 && /\bLedger\b/i.test((el.textContent || "").trim())
      );
    if (ledgerBtn && ledgerBtn.parentElement) return { bar: ledgerBtn.parentElement, ledgerBtn };

    const fallback = document.querySelector("header, .top-bar, .hud");
    return fallback ? { bar: fallback, ledgerBtn: null } : null;
  }

  function makeBarScrollable(bar) {
    if (!bar || bar.dataset.skyScrollReady === "1") return;
    bar.dataset.skyScrollReady = "1";
    bar.style.overflowX = "auto";
    bar.style.overflowY = "hidden";
    bar.style.flexWrap = "nowrap";
    bar.style.scrollbarWidth = "thin";
    bar.style.maxWidth = "100%";
    bar.style.webkitOverflowScrolling = "touch";

    Array.from(bar.children).forEach((child) => {
      if (child instanceof HTMLElement) {
        child.style.flexShrink = "0";
      }
    });
  }

  function ensurePill() {
    const found = findTopBar();
    if (!found) return null;
    const { bar, ledgerBtn } = found;
    makeBarScrollable(bar);

    let pill = document.getElementById("sky-cycle-pill");
    if (!pill) {
      pill = document.createElement("span");
      pill.id = "sky-cycle-pill";
      pill.setAttribute("role", "button");
      pill.setAttribute("tabindex", "0");
      pill.style.cssText = [
        "display:inline-flex",
        "align-items:center",
        "gap:5px",
        "flex-shrink:0",
        "padding:3px 9px",
        "border-radius:999px",
        "font-size:11.5px",
        "font-weight:800",
        "line-height:1.2",
        "white-space:nowrap",
        "background:rgba(15,23,42,0.78)",
        "border:1px solid rgba(148,163,184,0.28)",
        "color:#f8fafc",
        "margin:0 4px",
        "cursor:pointer",
      ].join(";");

      pill.addEventListener("click", (e) => {
        e.stopPropagation();
        drawerOpen = !drawerOpen;
        syncSkyPill();
        renderDrawer();
      });
      pill.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          drawerOpen = !drawerOpen;
          syncSkyPill();
          renderDrawer();
        }
      });
    }

    if (ledgerBtn && ledgerBtn.parentElement === bar && pill.nextSibling !== ledgerBtn) {
      bar.insertBefore(pill, ledgerBtn);
    } else if (pill.parentElement !== bar) {
      bar.appendChild(pill);
    }

    return pill;
  }

  function syncSkyPill() {
    const pill = ensurePill();
    if (!pill) return;
    const info = getSkyDisplay();
    pill.textContent = `${info.icon} ${info.text} ${drawerOpen ? "▴" : "▾"}`;
    pill.title = info.title;
    pill.style.borderColor = `${info.accent}66`;
    pill.style.color = info.accent;
    if (drawerOpen) renderDrawer();
  }

  document.addEventListener(
    "pointerdown",
    (e) => {
      if (!drawerOpen) return;
      const pill = document.getElementById("sky-cycle-pill");
      const drawer = document.getElementById("sky-forecast-drawer");
      if ((pill && pill.contains(e.target)) || (drawer && drawer.contains(e.target))) return;
      closeDrawer();
    },
    true
  );

  window.addEventListener("keydown", (e) => {
    if (drawerOpen && e.key === "Escape") closeDrawer();
  });
  window.addEventListener("resize", () => {
    if (drawerOpen) renderDrawer();
  });

  window.addEventListener("DOMContentLoaded", syncSkyPill);
  setInterval(syncSkyPill, 250);
})();

// ============================================================================
// SKY PILL DRAWER: STABLE HOVER + LV.2/LV.3 DIFF NOTES (NO BLINKING)
// ============================================================================
(function installSkyPillLevelDiffs() {
  const KEY_MATCHERS = [
    ["purple", /purple|dome|sanctuary/i],
    ["grace", /grace/i],
    ["starfall", /starfall|meteor/i],
    ["halloween", /hallow|pumpkin/i],
    ["winter", /winter|solstice|snow/i],
    ["witch", /witch/i],
    ["wrath", /wrath/i],
  ];

  function detectSkyKey(txt) {
    for (const [key, rx] of KEY_MATCHERS) {
      if (rx.test(txt)) return key;
    }
    return null;
  }

  function findForecastPopovers() {
    const matches = [];
    const all = document.querySelectorAll("div, section, aside");
    for (const el of all) {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 120 || rect.height < 80) continue;
      const t = el.textContent || "";
      if (!t.includes("SKY FORECAST") || t.length > 1400) continue;
      matches.push(el);
    }
    // Keep only the innermost matching popovers (avoid parent wrappers)
    return matches.filter((el) => !matches.some((other) => other !== el && el.contains(other)));
  }

  let isUpdating = false;

  function decorateSkyDrawer() {
    if (isUpdating || typeof getSkyLevelDiffText !== "function") return;
    const popovers = findForecastPopovers();
    if (!popovers.length) return;

    isUpdating = true;
    try {
      // If two forecast cards are overlapping, hide duplicates so only one shows
      popovers.forEach((p, idx) => {
        if (idx > 0) {
          p.style.display = "none";
          return;
        }
        // Prevent the popover from stealing hover from #sky-cycle-pill (stops rapid blinking)
        p.style.pointerEvents = "none";
      });

      const drawer = popovers[0];

      // Remove native browser tooltip on the pill so it doesn't clash with the card
      const pillEl = document.getElementById("sky-cycle-pill") || document.querySelector("[id*='sky'][id*='pill']");
      if (pillEl && pillEl.hasAttribute("title")) pillEl.removeAttribute("title");

      // 1. Active sky diff box at top (if currently in a Lv.2 or Lv.3 sky)
      const pillTxt = pillEl ? pillEl.textContent || "" : "";
      const pillLvMatch = pillTxt.match(/Lv\.\s*([23])/i);
      const activeKey = pillLvMatch ? detectSkyKey(pillTxt) : null;
      const activeLv = pillLvMatch ? Number(pillLvMatch[1]) : 1;

      let activeNote = drawer.querySelector(".sky-active-diff-note");
      if (activeKey && activeLv >= 2) {
        const diff = getSkyLevelDiffText(activeKey, activeLv);
        if (diff) {
          if (!activeNote) {
            activeNote = document.createElement("div");
            activeNote.className = "sky-active-diff-note";
            activeNote.style.cssText =
              "pointer-events:none;font-size:10.5px;line-height:1.35;color:#e9d5ff;background:rgba(168,85,247,0.18);border:1px solid rgba(192,132,252,0.45);border-radius:7px;padding:5px 7px;margin:4px 0 6px;";
            const firstChild = drawer.firstElementChild;
            if (firstChild) firstChild.insertAdjacentElement("afterend", activeNote);
            else drawer.prepend(activeNote);
          }
          const activeName = pillTxt.split("·")[0].trim();
          const html = `<strong style="color:#f5d0fe;">${activeName || "Active Sky"}</strong><br>${diff}`;
          if (activeNote.innerHTML !== html) activeNote.innerHTML = html;
        }
      } else if (activeNote) {
        activeNote.remove();
      }

      // 2. Upcoming sky rows: match direct/shallow row elements even if they contain child spans/divs
      const candidates = Array.from(drawer.querySelectorAll("div, li, tr"));
      const seenKeys = new Set();

      for (const row of candidates) {
        if (
          row.classList.contains("sky-diff-note") ||
          row.classList.contains("sky-active-diff-note")
        ) continue;

        const txt = (row.textContent || "").trim();
        if (!txt || txt.length > 90 || txt.includes("SKY FORECAST")) continue;

        const key = detectSkyKey(txt);
        if (!key || seenKeys.has(key)) continue;

        // Skip wrapper containers if a direct child already holds the same sky key
        const hasChildWithKey = Array.from(row.children).some(
          (ch) => !ch.classList.contains("sky-diff-note") && detectSkyKey(ch.textContent || "") === key && (ch.textContent || "").includes("Lv.")
        );
        if (hasChildWithKey) continue;

        const lvMatch = txt.match(/Lv\.\s*([23])/i);
        const stateLv =
          typeof state !== "undefined" && state && state.skyLevels && state.skyLevels[key]
            ? state.skyLevels[key].level || 1
            : 1;
        const lv = lvMatch ? Number(lvMatch[1]) : stateLv;

        if (lv < 2) continue;
        const diff = getSkyLevelDiffText(key, lv);
        if (!diff) continue;

        seenKeys.add(key);

        let note = row.nextElementSibling;
        if (!note || !note.classList.contains("sky-diff-note")) {
          note = document.createElement("div");
          note.className = "sky-diff-note";
          note.style.cssText =
            "pointer-events:none;font-size:10px;line-height:1.3;color:#fde68a;opacity:0.95;margin:1px 0 5px 4px;padding-left:6px;border-left:2px solid rgba(253,224,71,0.55);";
          row.insertAdjacentElement("afterend", note);
        }
        if (note.textContent !== diff) note.textContent = diff;
      }
    } finally {
      isUpdating = false;
    }
  }

  // Observe DOM changes smoothly instead of polling blindly
  const obs = new MutationObserver(() => {
    if (!isUpdating) requestAnimationFrame(decorateSkyDrawer);
  });
  obs.observe(document.body, { childList: true, subtree: true });

  window.addEventListener("mouseenter", (e) => {
    if (e.target && e.target.closest && e.target.closest("#sky-cycle-pill, .sky-pill")) {
      requestAnimationFrame(decorateSkyDrawer);
    }
  }, true);
  window.addEventListener("click", (e) => {
    if (e.target && e.target.closest && e.target.closest("#sky-cycle-pill, .sky-pill")) {
      requestAnimationFrame(decorateSkyDrawer);
    }
  }, true);
})();
