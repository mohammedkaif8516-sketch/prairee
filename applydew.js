const fs = require("fs");

// 1. Add playDewSplash() to js/audio.js
let aud = fs.readFileSync("js/audio.js", "utf8");
const audEol = aud.includes("\r\n") ? "\r\n" : "\n";
aud = aud.replace(/\r\n/g, "\n");

const audAnchor = `    playZharFlare() {`;
const dewMethod = `    playDewSplash() {
      const ac = getAudioCtx();
      if (!ac) return;
      // Soft bubbly water droplets (rising sine plips)
      tone(ac, { type: "sine", f0: 360, f1: 780, start: 0, dur: 0.11, gain: 0.065 });
      tone(ac, { type: "sine", f0: 520, f1: 1080, start: 0.055, dur: 0.12, gain: 0.05 });
      tone(ac, { type: "triangle", f0: 740, f1: 1240, start: 0.11, dur: 0.14, gain: 0.032 });
      // Gentle mist splash burst using filtered white noise
      const len = Math.floor(ac.sampleRate * 0.16);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = ac.createBufferSource();
      src.buffer = buf;
      const bp = ac.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1800, ac.currentTime);
      bp.Q.setValueAtTime(1.4, ac.currentTime);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, ac.currentTime);
      g.gain.linearRampToValueAtTime(0.045, ac.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.15);
      src.connect(bp);
      bp.connect(g);
      g.connect(ac.destination);
      src.start(ac.currentTime);
    },
    playZharFlare() {`;

if (!aud.includes("playDewSplash()")) {
  if (aud.includes(audAnchor)) {
    aud = aud.replace(audAnchor, dewMethod);
    fs.writeFileSync("js/audio.js", aud.replace(/\n/g, audEol), "utf8");
    console.log("Updated js/audio.js (added playDewSplash)");
  } else {
    console.error("MISS in js/audio.js");
  }
} else {
  console.log("js/audio.js already has playDewSplash");
}

// 2. Wire sfx.playDewSplash() into js/era-exclusives.js
let ex = fs.readFileSync("js/era-exclusives.js", "utf8");
const exEol = ex.includes("\r\n") ? "\r\n" : "\n";
ex = ex.replace(/\r\n/g, "\n");

const oldSfx = `if (typeof sfx !== "undefined") { if (typeof sfx.playPop === "function") sfx.playPop(); else if (typeof sfx.playBuild === "function") sfx.playBuild(); }`;
const newSfx = `if (typeof sfx !== "undefined" && typeof sfx.playDewSplash === "function") sfx.playDewSplash();`;

if (ex.includes(oldSfx)) {
  ex = ex.replace(oldSfx, newSfx);
  fs.writeFileSync("js/era-exclusives.js", ex.replace(/\n/g, exEol), "utf8");
  console.log("Updated js/era-exclusives.js (wired playDewSplash)");
} else {
  console.error("MISS in js/era-exclusives.js");
}