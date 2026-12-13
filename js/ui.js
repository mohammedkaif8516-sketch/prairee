(function installFullscreenToggle() {
  const btn = document.getElementById("btn-fullscreen");
  if (!btn) return;

  const isFs = () =>
    !!(document.fullscreenElement || document.webkitFullscreenElement);

  const updateIcon = () => {
    btn.textContent = isFs() ? "🗗" : "⛶";
  };

  async function toggleFullscreen() {
    const el = document.documentElement; // keeps HUD + canvas together
    try {
      if (!isFs()) {
        if (el.requestFullscreen) await el.requestFullscreen();
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      } else {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      }
    } catch (err) {
      if (typeof toast === "function") {
        toast("📱 On iPhone/iPad, use Share → Add to Home Screen for fullscreen.", 4000);
      }
    }
  }

  btn.addEventListener("click", toggleFullscreen);

  const onFsChange = () => {
    updateIcon();
    // Recalculate canvas & layout dimensions after fullscreen settles
    setTimeout(() => window.dispatchEvent(new Event("resize")), 80);
  };
  document.addEventListener("fullscreenchange", onFsChange);
  document.addEventListener("webkitfullscreenchange", onFsChange);

  // Optional desktop hotkey: F
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (typeof codexOpen !== "undefined" && codexOpen) return;
    if (e.key.toLowerCase() === "f") toggleFullscreen();
  });
})();