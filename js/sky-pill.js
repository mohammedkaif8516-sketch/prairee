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

    // 1. Dark Witch Sky override
    if (wc && wc.active) {
      const rem = Math.max(0, Math.ceil(wc.timeLeft || 0));
      return {
        icon: "🧙‍♀️",
        text: `Witch Sky · ${rem}s → ${cycle.phase.label}`,
        title: `Dark Witch Sky active for ${rem}s; returns to ${cycle.phase.label} (${cycle.remSec}s left in phase)`,
        accent: "#d8b4fe",
      };
    }

    // 2. Purple Sanctuary Dome override
    if (state.sanctuary && state.sanctuary.left > 0) {
      const rem = Math.max(0, Math.ceil(state.sanctuary.left));
      return {
        icon: "🔮",
        text: `Purple Sky · ${rem}s → ${cycle.phase.label}`,
        title: `Purple Dome active for ${rem}s; returns to ${cycle.phase.label}`,
        accent: "#c084fc",
      };
    }

    // 3. Rainstorm override (shows both storm time left and underlying sky phase)
    if (state.isStorm) {
      const stormRem = Math.max(0, Math.ceil(state.weatherTimer || 0));
      return {
        icon: "⛈️",
        text: `Storm · ${stormRem}s → ${cycle.phase.label}`,
        title: `Storm active for ${stormRem}s; underlying sky is ${cycle.phase.label} (${cycle.remSec}s left, then ${cycle.nextLabel})`,
        accent: "#93c5fd",
      };
    }

    // 4. Normal sky cycle (with upcoming storm hint if < 12s away)
    const stormSoon = typeof state.weatherTimer === "number" && state.weatherTimer > 0 && state.weatherTimer <= 12;
    const upcoming = stormSoon ? `Storm (${Math.ceil(state.weatherTimer)}s)` : cycle.nextLabel;

    return {
      icon: cycle.phase.icon,
      text: `${cycle.phase.label} · ${cycle.remSec}s → ${upcoming}`,
      title: `Current sky: ${cycle.phase.label} (${cycle.remSec}s remaining) · Next: ${cycle.nextLabel}${stormSoon ? ` · Storm in ${Math.ceil(state.weatherTimer)}s` : ""}`,
      accent: cycle.phase.accent,
    };
  }

  function ensurePill() {
    let pill = document.getElementById("sky-cycle-pill");
    if (pill) return pill;

    const candidates = Array.from(document.querySelectorAll("header button, header span, header div, .top-bar button, .top-bar span, .top-bar div, .hud button, .hud span, .hud div"));
    const weatherEl = candidates.find((el) => el.children.length === 0 && /storm|sunny|clear|night|day/i.test((el.textContent || "").trim()) && /\d+s/.test(el.textContent || ""));
    const parent = (weatherEl && weatherEl.parentElement) || document.querySelector("header, .top-bar, .hud");
    if (!parent) return null;

    pill = document.createElement("span");
    pill.id = "sky-cycle-pill";
    pill.style.cssText = [
      "display:inline-flex",
      "align-items:center",
      "gap:5px",
      "padding:3px 9px",
      "border-radius:999px",
      "font-size:11.5px",
      "font-weight:800",
      "line-height:1.2",
      "white-space:nowrap",
      "background:rgba(15,23,42,0.72)",
      "border:1px solid rgba(148,163,184,0.28)",
      "color:#f8fafc",
      "margin:0 4px",
      "cursor:help",
    ].join(";");

    if (weatherEl && weatherEl.parentElement === parent) {
      parent.insertBefore(pill, weatherEl);
    } else {
      parent.appendChild(pill);
    }
    return pill;
  }

  function syncSkyPill() {
    const pill = ensurePill();
    if (!pill) return;
    const info = getSkyDisplay();
    pill.textContent = `${info.icon} ${info.text}`;
    pill.title = info.title;
    pill.style.borderColor = `${info.accent}55`;
    pill.style.color = info.accent;
  }

  window.addEventListener("DOMContentLoaded", syncSkyPill);
  setInterval(syncSkyPill, 250);
})();