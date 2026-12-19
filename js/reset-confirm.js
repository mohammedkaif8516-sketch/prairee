// ============================================================================
// RESET CONFIRMATION WARNING MODAL + EXPORT / IMPORT SAVE
// ============================================================================
(function installResetWarning() {
  let bypass = false;
  let pendingBtn = null;
  let wasPausedBefore = false;

  function detectSaveKey() {
    if (typeof SAVE_KEY !== "undefined" && SAVE_KEY) return SAVE_KEY;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && /prairie|burrow|save/i.test(k) && !/best/i.test(k)) return k;
    }
    return "prairie_watch_save";
  }

  function exportSaveFile() {
    try {
      if (typeof saveGame === "function") saveGame();
      const key = detectSaveKey();
      const rawSave = localStorage.getItem(key);
      const payload = {
        game: "Prairie Watch: Burrow & Lookout",
        exportedAt: new Date().toISOString(),
        saveKey: key,
        rawSave: rawSave || (typeof state !== "undefined" ? JSON.stringify(state) : null),
      };
      if (!payload.rawSave) {
        if (typeof toast === "function") toast("⚠️ No active save found to export.", 3000);
        return;
      }

      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const era = (typeof state !== "undefined" && state && state.era) || 1;
      const day = (typeof state !== "undefined" && state && state.day) || 1;
      a.href = url;
      a.download = `prairie-watch-era${era}-day${day}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      if (typeof toast === "function") toast("📤 Save exported!", 3000);
    } catch (err) {
      if (typeof toast === "function") toast("⚠️ Could not export save.", 3500);
    }
  }

  function importSaveFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        const key = parsed.saveKey || detectSaveKey();
        const raw = typeof parsed.rawSave === "string" ? parsed.rawSave : JSON.stringify(parsed);
        // Validate that the inner save is valid JSON
        JSON.parse(raw);
        // Prevent auto-save / beforeunload from overwriting the imported save during reload
        if (typeof state !== "undefined" && state) state.running = false;
        window.saveGame = () => {};
        localStorage.setItem(key, raw);
        if (typeof toast === "function") toast("📥 Save imported! Reloading burrow...", 2000);
        location.reload();
      } catch (err) {
        if (typeof toast === "function") toast("⚠️ Invalid save file.", 3500);
      }
    };
    reader.readAsText(file);
  }

  function isResetButton(el) {
    if (!el || !el.closest) return null;
    const btn = el.closest("button, a");
    if (!btn) return null;
    if (
      btn.id === "reset-confirm-yes" ||
      btn.id === "reset-confirm-no" ||
      btn.id === "reset-export-btn" ||
      btn.id === "reset-import-btn"
    ) {
      return null;
    }
    const id = (btn.id || "").toLowerCase();
    const txt = (btn.textContent || "").toLowerCase();
    if (
      id.includes("reset") ||
      btn.dataset.action === "reset" ||
      (btn.closest("#top-hud, #bottom-bar") && txt.includes("reset"))
    ) {
      return btn;
    }
    return null;
  }

  function ensureModal() {
    let ov = document.getElementById("reset-confirm-overlay");
    if (!ov) {
      ov = document.createElement("div");
      ov.id = "reset-confirm-overlay";
      ov.style.cssText =
        "display:none;position:fixed;inset:0;z-index:95;background:rgba(10,7,5,0.82);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);align-items:center;justify-content:center;padding:16px;";
      ov.innerHTML = `
        <div style="width:min(400px,100%);background:linear-gradient(180deg,#2a221d,#1a1411);border:1.5px solid #ef4444;border-radius:16px;padding:18px 20px;color:#f5ead3;font-family:Nunito,sans-serif;box-shadow:0 20px 50px rgba(0,0,0,0.75);text-align:center;">
          <div style="font-size:28px;line-height:1;margin-bottom:6px;">⚠️</div>
          <h3 style="font-family:'Cormorant Garamond',Georgia,serif;font-size:24px;color:#fecaca;margin:0 0 6px;">Reset Your Burrow?</h3>
          <p style="font-size:13px;line-height:1.45;color:#d6d3d1;margin:0 0 14px;">
            This will wipe your current Era, Decrees, Veteran Pups, buildings, and saved progress. Export a backup first if you want to return later.
          </p>
          <div style="display:flex;gap:8px;justify-content:center;margin-bottom:12px;">
            <button type="button" id="reset-export-btn" style="flex:1;padding:8px 10px;border-radius:10px;border:1px solid rgba(110,231,183,0.45);background:rgba(16,185,129,0.14);color:#a7f3d0;font-weight:800;font-size:12.5px;cursor:pointer;">📤 Export Save</button>
            <button type="button" id="reset-import-btn" style="flex:1;padding:8px 10px;border-radius:10px;border:1px solid rgba(103,232,249,0.45);background:rgba(14,165,233,0.14);color:#bae6fd;font-weight:800;font-size:12.5px;cursor:pointer;">📥 Import Save</button>
            <input type="file" id="reset-import-input" accept=".json,application/json" style="display:none;" />
          </div>
          <div style="display:flex;gap:10px;justify-content:center;">
            <button type="button" id="reset-confirm-no" style="flex:1;padding:9px 12px;border-radius:10px;border:1px solid rgba(217,179,108,0.45);background:rgba(255,248,230,0.08);color:#f5ead3;font-weight:800;cursor:pointer;">Cancel</button>
            <button type="button" id="reset-confirm-yes" style="flex:1;padding:9px 12px;border-radius:10px;border:1px solid #ef4444;background:#b91c1c;color:#fff;font-weight:900;cursor:pointer;">Yes, Reset</button>
          </div>
        </div>
      `;
      document.body.appendChild(ov);

      const close = (resume) => {
        ov.style.display = "none";
        pendingBtn = null;
        if (resume && typeof state !== "undefined" && state) {
          state.paused = wasPausedBefore;
          if (typeof syncPauseUI === "function") syncPauseUI();
        }
      };

      const fileInput = ov.querySelector("#reset-import-input");
      ov.querySelector("#reset-export-btn").addEventListener("click", exportSaveFile);
      ov.querySelector("#reset-import-btn").addEventListener("click", () => {
        fileInput.value = "";
        fileInput.click();
      });
      fileInput.addEventListener("change", () => {
        if (fileInput.files && fileInput.files[0]) importSaveFile(fileInput.files[0]);
      });

      ov.querySelector("#reset-confirm-no").addEventListener("click", () => close(true));
      ov.addEventListener("click", (ev) => {
        if (ev.target === ov) close(true);
      });
      ov.querySelector("#reset-confirm-yes").addEventListener("click", () => {
        const target = pendingBtn;
        close(false);
        if (target) {
          bypass = true;
          target.click();
          bypass = false;
        }
      });
    }
    return ov;
  }

  window.addEventListener(
    "click",
    (e) => {
      if (bypass) return;
      const btn = isResetButton(e.target);
      if (!btn) return;

      e.preventDefault();
      e.stopImmediatePropagation();

      pendingBtn = btn;
      if (typeof state !== "undefined" && state) {
        wasPausedBefore = !!state.paused;
        state.paused = true;
        if (typeof syncPauseUI === "function") syncPauseUI();
      }
      ensureModal().style.display = "flex";
    },
    true
  );
})();