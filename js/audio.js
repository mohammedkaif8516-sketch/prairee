// Safe roundRect polyfill for older sandboxed WebViews
    if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
      CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
        const radii = Array.isArray(r) ? r : [r || 0, r || 0, r || 0, r || 0];
        this.moveTo(x + radii[0], y);
        this.lineTo(x + w - radii[1], y);
        this.quadraticCurveTo(x + w, y, x + w, y + radii[1]);
        this.lineTo(x + w, y + h - radii[2]);
        this.quadraticCurveTo(x + w, y + h, x + w - radii[2], y + h);
        this.lineTo(x + radii[3], y + h);
        this.quadraticCurveTo(x, y + h, x, y + h - radii[3]);
        this.lineTo(x, y + radii[0]);
        this.quadraticCurveTo(x, y, x + radii[0], y);
        this.closePath();
        return this;
      };
    }

    // ============================================================================
    // 1. PROCEDURAL WEB AUDIO SYNTHESIZER (Zero external audio files)
    // ============================================================================
    class SoundEngine {
      constructor() {
        this.ctx = null;
        this.muted = false;
      }

      init() {
        if (!this.ctx) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (AudioCtx) this.ctx = new AudioCtx();
        }
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume();
        }
      }

      playTone(freqStart, freqEnd, duration, type = 'sine', gainVal = 0.14, delay = 0) {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freqStart, now);
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + duration + 0.02);
      }

      playAlarm(species, isCritical = false) {
        if (species === 'hawk') {
          this.playTone(1250, 1950, 0.12, 'triangle', 0.18, 0);
          this.playTone(1450, 2100, 0.14, 'triangle', 0.18, 0.11);
          if (isCritical) this.playTone(1800, 2500, 0.16, 'sine', 0.18, 0.22);
        } else if (species === 'coyote') {
          this.playTone(520, 290, 0.16, 'sawtooth', 0.14, 0);
          this.playTone(460, 250, 0.18, 'sawtooth', 0.14, 0.15);
          if (isCritical) this.playTone(620, 340, 0.18, 'triangle', 0.16, 0.30);
        } else {
          this.playTone(680, 620, 0.10, 'square', 0.10, 0);
          this.playTone(720, 660, 0.10, 'square', 0.10, 0.12);
          this.playTone(760, 700, 0.12, 'square', 0.10, 0.24);
        }
      }

      playChew() {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        // Lazily build and cache a short white-noise buffer for organic foliage snips
        if (!this._noiseBuf) {
          const len = Math.floor(this.ctx.sampleRate * 0.25);
          const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
          const data = buf.getChannelData(0);
          for (let i = 0; i < len; i++) {
            data[i] = Math.random() * 2 - 1;
          }
          this._noiseBuf = buf;
        }

        const now = this.ctx.currentTime;
        const jitter = 0.9 + Math.random() * 0.22;

        const snip = (offset, dur, fStart, fEnd, peakGain) => {
          const t0 = now + offset;
          const src = this.ctx.createBufferSource();
          src.buffer = this._noiseBuf;

          // Trim muddy lows so it reads as crisp grass blades
          const hp = this.ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.setValueAtTime(950, t0);

          // Downward bandpass sweep creates the "shhk-snip" blade-cut texture
          const bp = this.ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.Q.setValueAtTime(2.2, t0);
          bp.frequency.setValueAtTime(fStart * jitter, t0);
          bp.frequency.exponentialRampToValueAtTime(Math.max(400, fEnd * jitter), t0 + dur);

          const gain = this.ctx.createGain();
          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.linearRampToValueAtTime(peakGain, t0 + 0.008);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

          src.connect(hp);
          hp.connect(bp);
          bp.connect(gain);
          gain.connect(this.ctx.destination);

          src.start(t0, Math.random() * 0.12, dur + 0.01);
        };

        // Crisp initial blade cut + softer rustle follow-through
        snip(0, 0.055, 3600, 1700, 0.18);
        snip(0.048, 0.068, 2850, 1250, 0.12);

        // Tiny subtle stem-snap transient underneath
        this.playTone(540 * jitter, 190, 0.026, 'triangle', 0.032, 0.004);
               } 
      playDig() {
        // Earthy thud + crisp dirt-scrape crunch
        this.playTone(240, 110, 0.11, 'triangle', 0.22, 0);
        this.playTone(520, 260, 0.06, 'sawtooth', 0.08, 0.02);
        this.playTone(340, 170, 0.08, 'triangle', 0.14, 0.06);
      }

      playBuild() {
        this.playTone(440, 660, 0.12, 'sine', 0.14, 0);
        this.playTone(660, 880, 0.16, 'sine', 0.14, 0.10);
      }

      playDanger() {
        this.playTone(220, 110, 0.2, 'triangle', 0.06, 0);
      }

      playTeethTouch() {
        this.playTone(740, 980, 0.09, 'sine', 0.14, 0);
        this.playTone(980, 1320, 0.12, 'sine', 0.14, 0.09);
      }

      playMilestone() {
        this.playTone(523.25, 523.25, 0.12, 'triangle', 0.16, 0);
        this.playTone(659.25, 659.25, 0.12, 'triangle', 0.16, 0.11);
        this.playTone(783.99, 783.99, 0.14, 'triangle', 0.16, 0.22);
        this.playTone(1046.5, 1046.5, 0.28, 'triangle', 0.18, 0.34);
      }

      playSanctuaryStart() {
        this.playTone(130.81, 196.00, 1.35, 'sine', 0.13, 0);
        this.playTone(261.63, 261.63, 1.15, 'triangle', 0.08, 0.05);
        const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
        notes.forEach((freq, i) => {
          this.playTone(freq, freq * 1.015, 0.55, 'sine', 0.12, i * 0.09);
          this.playTone(freq * 2, freq * 2, 0.35, 'triangle', 0.04, i * 0.09 + 0.03);
        });
      }

      playSanctuaryAmbient() {
        const scale = [1046.50, 1174.66, 1318.51, 1567.98, 1760.00, 1975.53];
        const f1 = scale[Math.floor(Math.random() * scale.length)];
        const f2 = scale[Math.floor(Math.random() * scale.length)];
        this.playTone(f1, f1 * 1.01, 0.65, 'sine', 0.045, 0);
        this.playTone(f2, f2 * 0.99, 0.75, 'triangle', 0.03, 0.16);
      }

      playSanctuaryEnd() {
        const notes = [1174.66, 987.77, 783.99, 659.25, 523.25];
        notes.forEach((freq, i) => {
          this.playTone(freq, freq * 0.985, 0.45, 'sine', 0.09, i * 0.11);
        });
      }

      playPurpleFire() {
        this.playTone(320, 920, 0.22, 'sawtooth', 0.09, 0);
        this.playTone(783.99, 1318.51, 0.28, 'sine', 0.13, 0.04);
        this.playTone(1567.98, 1174.66, 0.32, 'triangle', 0.08, 0.12);
      }

      playWitchSkyStart() {
        this.playTone(196.00, 98.00, 1.15, 'sawtooth', 0.09, 0);
        this.playTone(277.18, 261.63, 0.85, 'triangle', 0.08, 0.12);
        this.playTone(369.99, 349.23, 0.75, 'sine', 0.07, 0.28);
      }

      playGhostSummon() {
        [587.33, 698.46, 880.00, 1046.50].forEach((freq, i) => {
          this.playTone(freq, freq * 1.02, 0.35, 'sine', 0.06, i * 0.08);
        });
      }

      playWitchHex() {
        this.playTone(740, 220, 0.26, 'sawtooth', 0.11, 0);
        this.playTone(440, 146.83, 0.30, 'triangle', 0.09, 0.06);
      }

      playWitchHit() {
        this.playTone(880, 1244.51, 0.11, 'triangle', 0.10, 0);
      }

      playTalismanWard() {
        this.playTone(587.33, 880.00, 0.14, 'sine', 0.12, 0);
        this.playTone(880.00, 1318.51, 0.20, 'triangle', 0.11, 0.08);
      }

      playCondenserHarvest() {
        // Crystalline high chime for condensed Diamond
        this.playTone(1046.50, 1567.98, 0.16, 'sine', 0.12, 0);
        this.playTone(1318.51, 2093.00, 0.24, 'triangle', 0.10, 0.09);
        this.playTone(2093.00, 2093.00, 0.28, 'sine', 0.08, 0.18);
      }

      playSundialChime() {
        // Warm golden solar bell for daytime food harvest
        this.playTone(523.25, 659.25, 0.14, 'sine', 0.10, 0);
        this.playTone(783.99, 783.99, 0.20, 'triangle', 0.08, 0.08);
      }

      playMossBuild() {
        // Soft bioluminescent hum when planting a Moss Chamber
        this.playTone(293.66, 440.00, 0.22, 'sine', 0.11, 0);
        this.playTone(440.00, 587.33, 0.26, 'triangle', 0.09, 0.10);
      }

      toggleMute() {
        this.muted = !this.muted;
        return this.muted;
      }
    }

    const sfx = new SoundEngine();

  // ============================================================================
// EXTENDED SFX: White Fairy, Moon Charge, Dark Strike, Gilded Larder & Phoenix
// ============================================================================
(function extendSfx() {
  if (typeof sfx === "undefined") return;

  function getAudioCtx() {
    if (sfx.muted || (typeof state !== "undefined" && state && state.muted)) return null;
    const ac =
      sfx.ctx ||
      (typeof audioCtx !== "undefined" ? audioCtx : null) ||
      (sfx._extCtx = sfx._extCtx || new (window.AudioContext || window.webkitAudioContext)());
    if (ac && ac.state === "suspended") ac.resume().catch(() => {});
    return ac;
  }

  function tone(ac, { type = "sine", f0 = 440, f1 = null, start = 0, dur = 0.2, gain = 0.08 }) {
    const now = ac.currentTime + start;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, now);
    if (f1 !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + Math.min(0.02, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  Object.assign(sfx, {
    // Shimmering ascending celesta arpeggio when the White Fairy arrives
    playFairyArrive() {
      const ac = getAudioCtx();
      if (!ac) return;
      [1046.5, 1318.5, 1568.0, 1975.5, 2349.3].forEach((freq, i) => {
        tone(ac, { type: "sine", f0: freq, start: i * 0.065, dur: 0.32, gain: 0.055 });
        tone(ac, { type: "triangle", f0: freq * 2, start: i * 0.065, dur: 0.18, gain: 0.018 });
      });
    },

    // Glassy lunar bell + harmonic shimmer when charging the Moon
    playMoonCharge() {
      const ac = getAudioCtx();
      if (!ac) return;
      tone(ac, { type: "sine", f0: 587.3, f1: 880, start: 0, dur: 0.55, gain: 0.08 });
      tone(ac, { type: "triangle", f0: 1174.6, start: 0.05, dur: 0.65, gain: 0.045 });
      tone(ac, { type: "sine", f0: 1760.0, start: 0.12, dur: 0.7, gain: 0.03 });
    },

    // Radiant upward chord when the healed Fairy ascends back to the sky
    playFairyAscend() {
      const ac = getAudioCtx();
      if (!ac) return;
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
        tone(ac, { type: "sine", f0: freq, f1: freq * 1.015, start: i * 0.08, dur: 0.55, gain: 0.06 });
      });
    },

    // Heavy obsidian-crimson sky-strike impact when the Witch locks a building
    playDarkStrike() {
      const ac = getAudioCtx();
      if (!ac) return;
      tone(ac, { type: "sawtooth", f0: 190, f1: 38, start: 0, dur: 0.42, gain: 0.1 });
      tone(ac, { type: "square", f0: 520, f1: 95, start: 0.02, dur: 0.22, gain: 0.055 });
      tone(ac, { type: "triangle", f0: 95, f1: 32, start: 0.08, dur: 0.48, gain: 0.09 });
    },

    // Soft warm honey-pot double chime when the Gilded Larder feeds underground pups
    playLarderFeed() {
      const ac = getAudioCtx();
      if (!ac) return;
      tone(ac, { type: "triangle", f0: 523.25, start: 0, dur: 0.14, gain: 0.045 });
      tone(ac, { type: "sine", f0: 659.25, start: 0.075, dur: 0.18, gain: 0.045 });
    },

    // Bright soaring golden trill for Golden Phoenix appearance / gold drop
    playPhoenixCry() {
      const ac = getAudioCtx();
      if (!ac) return;
      tone(ac, { type: "triangle", f0: 880, f1: 1480, start: 0, dur: 0.22, gain: 0.06 });
      tone(ac, { type: "sine", f0: 1320, f1: 1760, start: 0.14, dur: 0.26, gain: 0.05 });
     },
    playPrismFire() {
      const ac = getAudioCtx();
      if (!ac) return;
      tone(ac, { type: "sine", f0: 1568, f1: 3136, start: 0, dur: 0.16, gain: 0.065 });
      tone(ac, { type: "triangle", f0: 987.7, f1: 220, start: 0.02, dur: 0.24, gain: 0.06 });
    },
    playListenPing() {
      const ac = getAudioCtx();
      if (!ac) return;
      tone(ac, { type: "sine", f0: 784, f1: 1046.5, start: 0, dur: 0.14, gain: 0.04 });
      tone(ac, { type: "sine", f0: 1046.5, start: 0.09, dur: 0.18, gain: 0.03 });
    },
    playPocketDiscover() {
      const ac = getAudioCtx();
      if (!ac) return;
      tone(ac, { type: "triangle", f0: 659.25, f1: 987.77, start: 0, dur: 0.14, gain: 0.065 });
      tone(ac, { type: "sine", f0: 1318.5, start: 0.09, dur: 0.22, gain: 0.055 });
    },
    playAquiferBreach() {
      const ac = getAudioCtx();
      if (!ac) return;
      tone(ac, { type: "sine", f0: 420, f1: 140, start: 0, dur: 0.26, gain: 0.08 });
      tone(ac, { type: "triangle", f0: 260, f1: 95, start: 0.08, dur: 0.3, gain: 0.07 });
    },
    playFerretWarn() {
      const ac = getAudioCtx();
      if (!ac) return;
      tone(ac, { type: "sawtooth", f0: 420, f1: 280, start: 0, dur: 0.09, gain: 0.06 });
      tone(ac, { type: "sawtooth", f0: 480, f1: 310, start: 0.11, dur: 0.09, gain: 0.06 });
      tone(ac, { type: "triangle", f0: 360, f1: 220, start: 0.22, dur: 0.14, gain: 0.065 });
    },
    playThornSnap() {
      const ac = getAudioCtx();
      if (!ac) return;
      tone(ac, { type: "square", f0: 320, f1: 140, start: 0, dur: 0.08, gain: 0.055 });
      tone(ac, { type: "triangle", f0: 760, f1: 520, start: 0.05, dur: 0.12, gain: 0.05 });
    },
    playSynergyLink() {
      const ac = getAudioCtx();
      if (!ac) return;
      tone(ac, { type: "sine", f0: 587.33, f1: 880, start: 0, dur: 0.16, gain: 0.055 });
      tone(ac, { type: "triangle", f0: 1174.66, start: 0.08, dur: 0.24, gain: 0.05 });
    },
    playEquinoxChime() {
      const ac = getAudioCtx();
      if (!ac) return;
      tone(ac, { type: "sine", f0: 659.25, f1: 783.99, start: 0, dur: 0.18, gain: 0.055 });
      tone(ac, { type: "triangle", f0: 1046.5, start: 0.09, dur: 0.28, gain: 0.05 });
    },
    playHalloweenStart() {
      const ac = getAudioCtx();
      if (!ac) return;
      [293.66, 349.23, 329.63, 277.18, 220.0].forEach((freq, i) => {
        tone(ac, { type: "triangle", f0: freq, f1: freq * 0.98, start: i * 0.11, dur: 0.34, gain: 0.065 });
      });
    },
    playPumpkinPop() {
      const ac = getAudioCtx();
      if (!ac) return;
      tone(ac, { type: "triangle", f0: 440, f1: 784, start: 0, dur: 0.12, gain: 0.06 });
      tone(ac, { type: "sine", f0: 880, f1: 1174.66, start: 0.07, dur: 0.18, gain: 0.055 });
    },
    playWispPop() {
      const ac = getAudioCtx();
      if (!ac) return;
      tone(ac, { type: "sine", f0: 1174.66, f1: 1760, start: 0, dur: 0.13, gain: 0.055 });
    },
    playWinterStart() {
      const ac = getAudioCtx();
      if (!ac) return;
      // Festive sleigh-bell arpeggio
      [783.99, 987.77, 1174.66, 1567.98, 1975.53].forEach((freq, i) => {
        tone(ac, { type: "sine", f0: freq, start: i * 0.075, dur: 0.32, gain: 0.055 });
        tone(ac, { type: "triangle", f0: freq * 2, start: i * 0.075, dur: 0.14, gain: 0.02 });
      });
    },
    playGiftUnwrap() {
      const ac = getAudioCtx();
      if (!ac) return;
      tone(ac, { type: "triangle", f0: 523.25, f1: 1046.5, start: 0, dur: 0.14, gain: 0.065 });
      tone(ac, { type: "sine", f0: 1318.5, start: 0.08, dur: 0.22, gain: 0.06 });
    },
    playSnowShovel() {
      const ac = getAudioCtx();
      if (!ac) return;
      tone(ac, { type: "triangle", f0: 320, f1: 180, start: 0, dur: 0.1, gain: 0.06 });
      tone(ac, { type: "sine", f0: 660, f1: 880, start: 0.06, dur: 0.14, gain: 0.05 });
    },
    playStarfallStart() {
      const ac = getAudioCtx();
      if (!ac) return;
      [659.25, 880.0, 1174.66, 1567.98].forEach((freq, i) => {
        tone(ac, { type: "sine", f0: freq, f1: freq * 1.03, start: i * 0.08, dur: 0.34, gain: 0.055 });
      });
    },
    playStarShard() {
      const ac = getAudioCtx();
      if (!ac) return;
      tone(ac, { type: "sine", f0: 1046.5, f1: 1567.98, start: 0, dur: 0.14, gain: 0.06 });
      tone(ac, { type: "triangle", f0: 1567.98, f1: 2093.0, start: 0.07, dur: 0.2, gain: 0.055 });
    },
    playMeteorImpact() {
      const ac = getAudioCtx();
      if (!ac) return;
      tone(ac, { type: "sawtooth", f0: 180, f1: 42, start: 0, dur: 0.32, gain: 0.095 });
      tone(ac, { type: "triangle", f0: 110, f1: 36, start: 0.05, dur: 0.38, gain: 0.085 });
    },
    playHearthStoke() {
      const ac = getAudioCtx();
      if (!ac) return;
      tone(ac, { type: "triangle", f0: 261.63, f1: 392.0, start: 0, dur: 0.16, gain: 0.065 });
      tone(ac, { type: "sine", f0: 523.25, f1: 659.25, start: 0.08, dur: 0.24, gain: 0.055 });
    },
    playHearthDouse() {
      const ac = getAudioCtx();
      if (!ac) return;
      tone(ac, { type: "sawtooth", f0: 360, f1: 120, start: 0, dur: 0.24, gain: 0.05 });
    },
    playCrownDiamond() {
      const ac = getAudioCtx();
      if (!ac) return;
      tone(ac, { type: "sine", f0: 880, f1: 1318.5, start: 0, dur: 0.16, gain: 0.05 });
      tone(ac, { type: "triangle", f0: 1760, start: 0.08, dur: 0.24, gain: 0.04 });
    },
    playMercyFeather() {
      const ac = getAudioCtx();
      if (!ac) return;
      tone(ac, { type: "sine", f0: 523.25, start: 0, dur: 0.18, gain: 0.045 });
      tone(ac, { type: "sine", f0: 659.25, start: 0.07, dur: 0.2, gain: 0.045 });
      tone(ac, { type: "sine", f0: 783.99, start: 0.14, dur: 0.26, gain: 0.04 });
    },
    playRoyalWard() {
      const ac = getAudioCtx();
      if (!ac) return;
      tone(ac, { type: "triangle", f0: 587.33, f1: 880, start: 0, dur: 0.18, gain: 0.05 });
      tone(ac, { type: "sine", f0: 1174.66, start: 0.08, dur: 0.22, gain: 0.04 });
    },
    playDewSplash() {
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
    playZharFlare() {
      const ac = getAudioCtx();
      if (!ac) return;
      tone(ac, { type: "sawtooth", f0: 420, f1: 160, start: 0, dur: 0.2, gain: 0.055 });
      tone(ac, { type: "triangle", f0: 660, f1: 310, start: 0.05, dur: 0.18, gain: 0.045 });
    },
  });
})();
