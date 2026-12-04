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
        this.playTone(320, 520, 0.06, 'triangle', 0.09, 0);
        this.playTone(380, 580, 0.06, 'triangle', 0.09, 0.07);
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

