// Spending ledger: records every decrease of food / dirt / gold / diamonds
(function () {
  const KEY = "pd_ledger_v1";
  const RES = {
    food: { icon: "🌾", name: "Food" },
    dirt: { icon: "🧱", name: "Bricks" },
    gold: { icon: "🪙", name: "Coins" },
    diamonds: { icon: "💎", name: "Diamonds" },
  };
  const TOOL_LABEL = {
    nursery: "🪺 Nursery built",
    toilet: "🚽 Toilet built",
    prism: "💎 Prism-Shard Piercer built",
    hospital: "🏥 Hospital built",
    talisman: "📕 Talisman Book",
    thorngate: "🌵 Thorn-Plug Gate",
    tree: "🌳 Magical Tree",
    spire: "🗼 Stone Lookout Spire",
    condenser: "🔭 Starlight Condenser",
    sundial: "☀️ Sun-Dial Beacon",
    moss: "🌿 Moss Chamber built",
    larder: "🍯 Gilded Larder built",
    hearth: "🔥 Coterie Hearth built",
    incubator: "🪺 Mythic Egg Incubator",
    roostTree: "🌳 Mythic Roost Tree",
    pack: "⛰️ Packing mounds",
    flatten: "🧹 Flattening mounds",
    dig: "⛏️ Dig tool",
  };
  const fresh = () => ({ totals: { food: {}, dirt: {}, gold: {}, diamonds: {} }, log: [] });
  let L = fresh(), tracked = null, pending = [], lastBirths = 0, dirty = false, tab = "food", smallBuf = {};

  function load() {
    try {
      const r = JSON.parse(localStorage.getItem(KEY));
      if (r && r.totals && r.log) {
        L = r;
        const remap = {
          "Other (placeLarderAt)": TOOL_LABEL.larder,
          "Other (updateLarders)": "🍯 Gilded Larder feeding",
          "Other (placePrismAt)": TOOL_LABEL.prism,
          "Other (placeThornGateAt)": TOOL_LABEL.thorngate,
          "Other (plantRoostTreeAt)": TOOL_LABEL.roostTree,
          "Other (placeIncubatorAndEgg)": TOOL_LABEL.incubator,
          "Other (clearPocketFromTile)": "⛏️ Cleared subterranean pocket",
          "Other (handleTownClick)": "🏘️ Founded Town Map mound",
          "Other (runRandomEvent)": "🪰 Flea outbreak (event)",
        };
        let changed = false;
        L.log.forEach((e) => {
          if (remap[e.reason]) { e.reason = remap[e.reason]; changed = true; }
          else if (e.reason === "Other (unknown)" && ((e.res === "gold" && e.amt === 20) || (e.res === "diamonds" && e.amt === 4) || (e.res === "food" && e.amt === 300))) {
            e.reason = "🌙 Charged Moon for Fairy Statue";
            changed = true;
          }
        });
        Object.keys(L.totals).forEach((res) => {
          const t = L.totals[res];
          Object.keys(remap).forEach((oldK) => {
            if (t[oldK]) { t[remap[oldK]] = (t[remap[oldK]] || 0) + t[oldK]; delete t[oldK]; changed = true; }
          });
          if (t["Other (unknown)"] && (res === "gold" || res === "diamonds")) {
            const moonK = "🌙 Charged Moon for Fairy Statue";
            t[moonK] = (t[moonK] || 0) + t["Other (unknown)"];
            delete t["Other (unknown)"];
            changed = true;
          }
        });
        if (changed) { dirty = true; save(); }
      }
    } catch (e) {}
  }
  function save() {
    if (!dirty) return;
    dirty = false;
    try { localStorage.setItem(KEY, JSON.stringify(L)); } catch (e) {}
  }
  const fmtT = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
  const fmtN = (n) => (n >= 10 ? String(Math.round(n)) : n.toFixed(1).replace(/\.0$/, ""));

  function record(res, amt, reason) {
    L.totals[res][reason] = (L.totals[res][reason] || 0) + amt;
    dirty = true;
    // tiny continuous drains are logged only once they add up to 1
    const k = res + "|" + reason;
    if (amt < 1) {
      smallBuf[k] = (smallBuf[k] || 0) + amt;
      if (smallBuf[k] < 1) return;
      amt = smallBuf[k];
      smallBuf[k] = 0;
    }
    L.log.push({ t: state.time || 0, res, amt, reason });
    if (L.log.length > 300) L.log.shift();
  }

  function stackName() {
    const lines = (new Error().stack || "").split("\n");
    for (const ln of lines) {
      if (/ledger|^Error|\bset\b|Object\.set|defineProperty|Array\.|forEach/i.test(ln)) continue;
      const m = ln.match(/at\s+(?:async\s+)?([\w$.<>]+)\s*\(/) || ln.match(/^\s*([\w$.<>]+)@/);
      if (m) return m[1].replace(/^Object\./, "");
      if (/fairy\.js/i.test(ln)) return "installFairyInput";
      if (/larder\.js/i.test(ln)) return "placeLarderAt";
      if (/hearth\.js/i.test(ln)) return "placeHearthAt";
      if (/prism\.js/i.test(ln)) return "placePrismAt";
      if (/ferret\.js/i.test(ln)) return "placeThornGateAt";
      if (/subterranean\.js/i.test(ln)) return "clearPocketFromTile";
      if (/mythic-avians\.js/i.test(ln)) return "placeIncubatorAndEgg";
    }
    return "";
  }

  function onSpend(res, amt) {
    const name = stackName();
    if (name === "update") { pending.push({ res, amt }); return; }
    let reason;
    if (/placeTreeAt/i.test(name)) reason = TOOL_LABEL.tree;
    else if (/placeSpireAt/i.test(name)) reason = TOOL_LABEL.spire;
    else if (/placeCondenserAt/i.test(name)) reason = TOOL_LABEL.condenser;
    else if (/placeSundialAt/i.test(name)) reason = TOOL_LABEL.sundial;
    else if (/placeLarderAt/i.test(name)) reason = TOOL_LABEL.larder;
    else if (/placeHearthAt/i.test(name)) reason = TOOL_LABEL.hearth;
    else if (/stokeHearth/i.test(name)) reason = "🔥 Coterie Hearth stoked";
    else if (/placePrismAt/i.test(name)) reason = TOOL_LABEL.prism;
    else if (/placeThornGateAt/i.test(name)) reason = TOOL_LABEL.thorngate;
    else if (/plantRoostTreeAt/i.test(name)) reason = TOOL_LABEL.roostTree;
    else if (/placeIncubatorAndEgg/i.test(name)) reason = TOOL_LABEL.incubator;
    else if (/clearPocketFromTile/i.test(name)) reason = "⛏️ Cleared subterranean pocket";
    else if (/handleTownClick/i.test(name)) reason = "🏘️ Founded Town Map mound";
    else if (/runRandomEvent/i.test(name)) reason = "🪰 Flea outbreak (event)";
    else if (/updateLarders/i.test(name)) {
      const rapid = (state.larders || []).some((l) => (l.activeSec || 0) >= 75);
      reason = rapid ? "🍯 Gilded Larder (rapid drain ⚡)" : "🍯 Gilded Larder feeding";
    }
    else if (/installFairyInput/i.test(name)) reason = "🌙 Charged Moon for Fairy Statue";
    else if (/tradeGold/i.test(name)) reason = "🪙 Gold trade-in (+20🌾 +10🧱, heal all)";
    else if (/digger/i.test(name)) reason = "👷 Auto-Digger assignment";
    else if (/click|place|build|tool|pointer|input|handle|mouse|touch/i.test(name) && TOOL_LABEL[state.tool])
      reason = TOOL_LABEL[state.tool];
    else reason = "Other (" + (name || "unknown") + ")";
    record(res, amt, reason);
  }

  // Spending done inside update() can't be told apart by stack, so classify it here
  function flushPending() {
    if (!pending.length) return;
    const b = (state.stats && state.stats.births) || 0;
    let nb = b - lastBirths;
    lastBirths = b;
    const activeHealCost = typeof getHospitalHealCost === "function" ? getHospitalHealCost() : cc(4);
    const sporesOn = typeof hasPurifiedSporesSynergy === "function" && hasPurifiedSporesSynergy();
    pending.forEach((p) => {
      let r;
      if (p.res === "food") {
        if (nb > 0 && Math.abs(p.amt - cc(6)) < 0.01) {
          nb--;
          r = "🪺 Pup births (Nursery)";
        } else if (
          state.healOrder &&
          (Math.abs(p.amt - activeHealCost) < 0.01 || Math.abs(p.amt - cc(4)) < 0.01)
        ) {
          r = sporesOn && Math.abs(p.amt - activeHealCost) < 0.01
            ? "🏥 Hospital healing — Purified Spores (" + activeHealCost + "🌾/pup)"
            : "🏥 Hospital healing (" + cc(4) + "🌾/pup)";
        } else if (p.amt < 1) {
          r = "🍽️ Starving sealed pups";
        } else {
          r = "🐹 Colony eating (every 18s)";
        }
      } else {
        r = "Other (simulation)";
      }
      record(p.res, p.amt, r);
    });
    pending = [];
  }

  function install() {
    const first = tracked === null;
    tracked = state;
    if (first) { load(); if ((state.time || 0) < 2) L = fresh(); }
    else L = fresh(); // new run
    smallBuf = {}; pending = []; dirty = true;
    lastBirths = (state.stats && state.stats.births) || 0;
    Object.keys(RES).forEach((key) => {
      let v = state[key];
      Object.defineProperty(state, key, {
        enumerable: true, configurable: true,
        get() { return v; },
        set(n) {
          if (typeof n === "number" && typeof v === "number" && n < v) onSpend(key, v - n);
          v = n;
        },
      });
    });
  }

  // ---- UI ----
  function build() {
    const grp = document.querySelectorAll("#top-hud .hud-group");
    const host = grp[grp.length - 1];
    if (!host || document.getElementById("btn-ledger")) return;
    const btn = document.createElement("button");
    btn.id = "btn-ledger"; btn.className = "game-btn"; btn.textContent = "📊 Ledger";
    btn.title = "Where your food, bricks, coins and diamonds were spent";
    host.insertBefore(btn, host.firstChild);
    const ov = document.createElement("div");
    ov.id = "ledger-overlay";
    ov.style.cssText = "display:none;position:fixed;inset:0;z-index:60;background:rgba(10,7,5,.78);align-items:center;justify-content:center;padding:12px";
    ov.innerHTML = '<div id="ledger-card" style="background:#1c1511;border:2px solid #92400e;border-radius:14px;color:#f5e9d8;width:min(520px,100%);max-height:88vh;overflow:auto;padding:14px;font-weight:700"></div>';
    document.body.appendChild(ov);
    btn.addEventListener("click", () => { ov.style.display = "flex"; render(); });
    ov.addEventListener("click", (e) => {
      if (e.target === ov || e.target.id === "ledger-close") ov.style.display = "none";
      const t = e.target.closest && e.target.closest("[data-ltab]");
      if (t) { tab = t.dataset.ltab; render(); }
    });
    setInterval(() => { if (ov.style.display === "flex") render(); }, 1000);
  }
  function render() {
    const card = document.getElementById("ledger-card");
    if (!card) return;
    const tabs = Object.keys(RES).map((k) => {
      const tot = Object.values(L.totals[k]).reduce((a, b) => a + b, 0);
      const on = k === tab;
      return `<button data-ltab="${k}" style="flex:1;padding:6px 4px;border-radius:8px;border:1px solid ${on ? "#fbbf24" : "#57534e"};background:${on ? "#78350f" : "#292524"};color:#fff;font-weight:800;font-size:12px;cursor:pointer">${RES[k].icon} ${fmtN(tot)}</button>`;
    }).join("");
    const rows = Object.entries(L.totals[tab]).sort((a, b) => b[1] - a[1]);
    const total = rows.reduce((a, r) => a + r[1], 0);
    const breakdown = rows.length
      ? rows.map(([r, v]) => `<div style="display:flex;justify-content:space-between;gap:8px;padding:3px 0;font-size:12px"><span>${r}</span><span>${fmtN(v)} <span style="opacity:.6">(${Math.round((v / total) * 100)}%)</span></span></div>`).join("")
      : '<div style="opacity:.6;font-size:12px;padding:6px 0">Nothing spent yet.</div>';
    const recent = L.log.filter((e) => e.res === tab).slice(-25).reverse()
      .map((e) => `<div style="display:flex;justify-content:space-between;gap:8px;font-size:11px;opacity:.85;padding:1px 0"><span>${fmtT(e.t)} · ${e.reason}</span><span>-${fmtN(e.amt)}</span></div>`).join("");
    card.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><span style="font-size:15px;font-weight:900;color:#fcd34d">📊 SPENDING LEDGER</span><button id="ledger-close" class="game-btn">✕</button></div>
      <div style="display:flex;gap:6px;margin-bottom:10px">${tabs}</div>
      <div style="font-size:13px;margin-bottom:4px">${RES[tab].icon} ${RES[tab].name} spent: <b>${fmtN(total)}</b></div>
      ${breakdown}
      <div style="margin-top:10px;font-size:12px;color:#fcd34d">Recent spending (time into run)</div>${recent || '<div style="opacity:.6;font-size:11px">No entries.</div>'}`;
  }

  setInterval(() => {
    if (typeof state === "undefined" || !state) return;
    if (state !== tracked) { install(); build(); }
    flushPending();
    save();
  }, 200);
})();