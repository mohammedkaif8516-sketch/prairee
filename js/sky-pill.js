// ============================================================================
// TOP-BAR SKY PILL (Active Sky, Remaining Seconds & Upcoming Sky)
// ============================================================================
(function installSkyPill() {
  const SKY_CYCLE_LEN = 283;
  const PHASES = [
    { id: "dawn",   icon: "🌅", label: "Dawn",   start: 0,   end: 60,  next: "Day",    accent: "#fbbf24" },
    { id: "day",    icon: "☀️", label: "Day",    start: 60,  end: 140, next: "Sunset", accent: "#fde047" },
    { id: "sunset", icon: "🌇", label: "Sunset", start: 140, end: 205, next: "Night",  accent: "#fb923c" },
    { id: "night",  icon: "🌙", label: "Night",  start: 205, end: 283, next: "Dawn",   accent: "#93c5fd" },
  ];

  function getCycleInfo(timeSec) {
    const pos = (((timeSec || 0) % SKY_CYCLE_LEN) + SKY_CYCLE_LEN) % SKY_CYCLE_LEN;
    for (let i = 0; i < PHASES.length; i++) {
      const p = PHASES[i];
      if (pos >= p.start && pos < p.end) {
        return {
          phase: p,
          remSec: Math.max(0, Math.ceil(p.end - pos)),
          nextLabel: p.next,
        };
      }
    }
    return { phase: PHASES[0], remSec: 60, nextLabel: "Day" };
  }

  function getSkyDisplay() {
    if (!state) {
      return { icon: "☀️", text: "Day · 80s → Sunset", title: "Active sky, remaining time, and upcoming sky", accent: "#fde047" };
    }

    const cycle = getCycleInfo(state.time);
    const wc = state.witchCycle;

    if (wc && wc.active) {
      const rem = Math.max(0, Math.ceil(wc.timeLeft || 0));
      return {
        icon: "🧙‍♀️",
        text: `Witch Sky · ${rem}s → ${cycle.phase.label}`,
        title: `Dark Witch Sky active for ${rem}s; returns to ${cycle.phase.label} (${cycle.remSec}s left in phase)`,
        accent: "#d8b4fe",
      };
    }

    if (state.sanctuary && state.sanctuary.left > 0) {
      const rem = Math.max(0, Math.ceil(state.sanctuary.left));
      return {
        icon: "🔮",
        text: `Purple Sky · ${rem}s → ${cycle.phase.label}`,
        title: `Purple Dome active for ${rem}s; returns to ${cycle.phase.label}`,
        accent: "#c084fc",
      };
    }

    if (state.isStorm) {
      const stormRem = Math.max(0, Math.ceil(state.weatherTimer || 0));
      return {
        icon: "⛈️",
        text: `Storm · ${stormRem}s → ${cycle.phase.label}`,
        title: `Storm active for ${stormRem}s; underlying sky is ${cycle.phase.label} (${cycle.remSec}s left, then ${cycle.nextLabel})`,
        accent: "#93c5fd",
      };
    }

    const stormSoon = typeof state.weatherTimer === "number" && state.weatherTimer > 0 && state.weatherTimer <= 12;
    const upcoming = stormSoon ? `Storm (${Math.ceil(state.weatherTimer)}s)` : cycle.nextLabel;

    return {
      icon: cycle.phase.icon,
      text: `${cycle.phase.label} · ${cycle.remSec}s → ${upcoming}`,
      title: `Current sky: ${cycle.phase.label} (${cycle.remSec}s remaining) · Next: ${cycle.nextLabel}${stormSoon ? ` · Storm in ${Math.ceil(state.weatherTimer)}s` : ""}`,
      accent: cycle.phase.accent,
    };
  }

  function findTopBar() {
    const ledgerBtn = document.getElementById("btn-ledger") || Array.from(document.querySelectorAll("button, a, span, div")).find(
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
        "cursor:help",
      ].join(";");
    }

    // Place right before Ledger (immediately after the aura % and weather pill)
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
    pill.textContent = `${info.icon} ${info.text}`;
    pill.title = info.title;
    pill.style.borderColor = `${info.accent}66`;
    pill.style.color = info.accent;
  }

  window.addEventListener("DOMContentLoaded", syncSkyPill);
  setInterval(syncSkyPill, 250);
})();