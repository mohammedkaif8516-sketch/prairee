    // ============================================================================
    // 8B. REALISTIC VECTOR ENTITY RENDERERS
    // ============================================================================
    function drawSkyAtmosphere(W, surfH, isStorm, time, nightFactor = 0, sunsetFactor = 0, sanct = 0) {
      const starLevel = Math.max(nightFactor, sanct * 0.9);
      if (!isStorm && starLevel > 0.15) {
        ctx.save();
        for (let i = 0; i < 26; i++) {
          const sx = ((i * 73 + 19) % 100) / 100 * W;
          const sy = 10 + ((i * 41 + 7) % 100) / 100 * (surfH * 0.52);
          const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(time * 2.2 + i * 1.7));
          ctx.fillStyle = `rgba(254, 249, 195, ${starLevel * twinkle})`;
          ctx.beginPath();
          ctx.arc(sx, sy, (i % 3 === 0) ? 1.6 : 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
        if (nightFactor > 0.15) {
          const moonX = W * 0.18;
          const moonY = 32;
          ctx.globalAlpha = 1 - sanct;
          ctx.fillStyle = `rgba(254, 240, 138, ${nightFactor * 0.9})`;
          ctx.beginPath();
          ctx.arc(moonX, moonY, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(moonX + 5, moonY - 3, 10, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (!isStorm && nightFactor < 0.65) {
        const sunX = W * 0.85;
        const sunY = 34 + sunsetFactor * 28;
        const sunAlpha = Math.max(0, 1 - nightFactor * 1.4) * (1 - sanct);
        const sunGlow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 42 + sunsetFactor * 18);
        sunGlow.addColorStop(0, `rgba(254, 240, 138, ${0.95 * sunAlpha})`);
        sunGlow.addColorStop(0.5, sunsetFactor > 0.3
          ? `rgba(251, 146, 60, ${0.42 * sunAlpha})`
          : `rgba(253, 224, 71, ${0.35 * sunAlpha})`);
        sunGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = sunGlow;
        ctx.beginPath();
        ctx.arc(sunX, sunY, 42 + sunsetFactor * 18, 0, Math.PI * 2);
        ctx.fill();
      }

      const cloudColor = sanct > 0.4
        ? 'rgba(233, 213, 255, 0.4)'
        : isStorm
        ? 'rgba(30, 41, 59, 0.82)'
        : nightFactor > 0.4
        ? 'rgba(30, 27, 75, 0.5)'
        : sunsetFactor > 0.3
        ? 'rgba(253, 186, 116, 0.55)'
        : 'rgba(255, 255, 255, 0.55)';
      const cloudHighlight = sanct > 0.4
        ? 'rgba(245, 230, 255, 0.7)'
        : isStorm
        ? 'rgba(71, 85, 105, 0.65)'
        : nightFactor > 0.4
        ? 'rgba(67, 56, 202, 0.4)'
        : 'rgba(255, 255, 255, 0.82)';
      [0.18, 0.54, 0.82].forEach((offset, i) => {
        const cx = ((offset * W + time * (4 + i * 1.5)) % (W + 140)) - 70;
        const cy = 24 + (i % 2) * 16;
        ctx.fillStyle = cloudColor;
        ctx.beginPath();
        ctx.arc(cx, cy, 16, 0, Math.PI * 2);
        ctx.arc(cx + 16, cy - 4, 20, 0, Math.PI * 2);
        ctx.arc(cx + 34, cy, 15, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = cloudHighlight;
        ctx.beginPath();
        ctx.arc(cx + 14, cy - 6, 13, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    function getMobileEntityScale() {
      if (typeof layout === 'undefined' || !layout) return 1;
      const isCompact = layout.width <= 720 || (layout.surfaceHeight || 180) <= 135;
      if (!isCompact) return 1;
      const wRatio = Math.max(0, Math.min(1, (layout.width - 300) / 420));
      return 0.58 + (0.78 - 0.58) * wRatio;
    }

    const SICK_MAX = 40;
    function healStage(dog) {
      const p = Math.max(0, Math.min(1, 1 - dog.sick / SICK_MAX));
      return { p, stage: p < 0.25 ? 0 : p < 0.5 ? 1 : p < 0.75 ? 2 : 3 };
    }
    function drawYellowHeart(cx, cy, size, filled) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.beginPath();
      ctx.moveTo(0, size * 0.35);
      ctx.bezierCurveTo(-size, -size * 0.35, -size * 0.55, -size * 1.05, 0, -size * 0.35);
      ctx.bezierCurveTo(size * 0.55, -size * 1.05, size, -size * 0.35, 0, size * 0.35);
      ctx.closePath();
      ctx.fillStyle = filled ? '#facc15' : 'rgba(15, 23, 42, 0.55)';
      ctx.fill();
      ctx.strokeStyle = filled ? '#854d0e' : 'rgba(250, 204, 21, 0.35)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();
    }

    function drawHealBadge(x, y, dog) {
      const { stage } = healStage(dog);
      const by = y - 28 + Math.sin(state.time * 4 + dog.id * 9) * 1.5;
      const maxLife = typeof getCaladriusSickLife === "function" ? getCaladriusSickLife() : 13;
      const lifeLeft = dog.sickLife === undefined ? maxLife : dog.sickLife;
      const heartsLeft = Math.max(0, Math.min(3, Math.ceil((lifeLeft / maxLife) * 3)));
      const heartY = stage === 0 ? by : by - 14;
      const urgentPulse = heartsLeft === 1 && !dog.healing ? 0.55 + 0.45 * Math.sin(state.time * 12) : 1;

      const badgeS = getMobileEntityScale();
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(badgeS, badgeS);
      ctx.translate(-x, -y);
      ctx.fillStyle = stage === 0 ? 'rgba(250, 204, 21, 0.26)' : 'rgba(74, 222, 128, 0.26)';
      ctx.beginPath();
      ctx.arc(x, y - 6, 14, 0, Math.PI * 2);
      ctx.fill();

      // 3 Yellow Hearts (3 -> 2 -> 1 over 13s; pauses while healing)
      ctx.save();
      ctx.globalAlpha = urgentPulse;
      for (let i = 0; i < 3; i++) {
        drawYellowHeart(x + (i - 1) * 10, heartY, 4.6, i < heartsLeft);
      }
      ctx.restore();

      if (stage > 0) {
        const w = 36, h = 14;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
        ctx.beginPath();
        ctx.moveTo(x - w / 2 + 6, by - h / 2);
        ctx.lineTo(x + w / 2 - 6, by - h / 2);
        ctx.arcTo(x + w / 2, by - h / 2, x + w / 2, by, 6);
        ctx.arcTo(x + w / 2, by + h / 2, x + w / 2 - 6, by + h / 2, 6);
        ctx.lineTo(x - w / 2 + 6, by + h / 2);
        ctx.arcTo(x - w / 2, by + h / 2, x - w / 2, by, 6);
        ctx.arcTo(x - w / 2, by - h / 2, x - w / 2 + 6, by - h / 2, 6);
        ctx.closePath();
        ctx.fill();
        ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          const cx = x + (i - 1) * 11;
          const on = i < stage;
          if (on) {
            ctx.strokeStyle = '#052e16'; ctx.lineWidth = 4.4;
            ctx.beginPath(); ctx.moveTo(cx - 4, by); ctx.lineTo(cx + 4, by); ctx.moveTo(cx, by - 4); ctx.lineTo(cx, by + 4); ctx.stroke();
          }
          ctx.strokeStyle = on ? '#4ade80' : 'rgba(255,255,255,0.22)';
          ctx.lineWidth = on ? 2.6 : 1.6;
          ctx.beginPath(); ctx.moveTo(cx - 4, by); ctx.lineTo(cx + 4, by); ctx.moveTo(cx, by - 4); ctx.lineTo(cx, by + 4); ctx.stroke();
        }
      }
      ctx.restore();
    }

    function drawRealisticPrairieDog(x, y, role, dogState, dir, phase, isVeteran = false) {
      const s = getMobileEntityScale();
      ctx.save();
      ctx.translate(x, y);
      if (dogState === 'hiding') ctx.globalAlpha = 0.72;
      ctx.scale(dir * s, s);

      const isSentinel = role === 'sentinel';
      const bob = dogState === 'foraging' ? Math.sin(phase * 7) * 1.2 : 0;

      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 9, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.moveTo(-7, -4 + bob);
      ctx.quadraticCurveTo(-14, -7 + bob, -15, -3 + bob);
      ctx.quadraticCurveTo(-12, -1 + bob, -7, -2 + bob);
      ctx.fill();
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.arc(-14.5, -4 + bob, 1.8, 0, Math.PI * 2);
      ctx.fill();

      const furGrad = ctx.createLinearGradient(0, isSentinel ? -20 : -14, 0, 0);
      furGrad.addColorStop(0, '#eab308');
      furGrad.addColorStop(0.55, '#ca8a04');
      furGrad.addColorStop(1, '#854d0e');
      ctx.fillStyle = furGrad;

      ctx.beginPath();
      if (isSentinel) {
        ctx.ellipse(0, -10, 6.2, 10.5, 0, 0, Math.PI * 2);
      } else {
        ctx.ellipse(0, -6.5 + bob, 8.2, 6.5, -0.15, 0, Math.PI * 2);
      }
      ctx.fill();

      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      if (isSentinel) {
        ctx.ellipse(2.5, -10, 3.2, 7.5, 0, 0, Math.PI * 2);
      } else {
        ctx.ellipse(2, -4.5 + bob, 5, 3.2, 0, 0, Math.PI * 2);
      }
      ctx.fill();

      const headX = isSentinel ? 1.5 : 6.5;
      const headY = isSentinel ? -20.5 : -10.5 + bob;
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.arc(headX, headY, 4.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.ellipse(headX - 2.5, headY - 3.8, 1.6, 2.2, -0.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0c0a09';
      ctx.beginPath();
      ctx.arc(headX + 1.8, headY - 0.8, 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(headX + 2.2, headY - 1.2, 0.45, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.arc(headX + 4.4, headY + 0.5, 1.1, 0, Math.PI * 2);
      ctx.fill();

      if (isVeteran && !isSentinel) {
        // Woven crimson-and-gold Veteran scarf with fluttering tail
        const scarfFlutter = Math.sin(phase * 9) * 1.4;
        ctx.strokeStyle = '#b91c1c';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(headX - 3.6, headY + 3.2);
        ctx.quadraticCurveTo(headX - 0.5, headY + 5.0, headX + 2.8, headY + 3.2);
        ctx.stroke();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(headX - 3.2, headY + 3.2);
        ctx.quadraticCurveTo(headX - 0.5, headY + 4.7, headX + 2.2, headY + 3.2);
        ctx.stroke();
        // Fluttering scarf tail
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(headX - 3.2, headY + 3.4);
        ctx.quadraticCurveTo(headX - 7.0, headY + 3.0 + scarfFlutter, headX - 9.2, headY + 5.2 + scarfFlutter);
        ctx.stroke();
        // Subtle golden ear-tuft
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(headX - 2.5, headY - 5.6, 1.15, 0, Math.PI * 2);
        ctx.fill();
      }

      if (role === 'digger') {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(headX, headY - 1.8, 5.1, Math.PI, 0);
        ctx.fill();
        ctx.fillRect(headX - 5.5, headY - 2.2, 11.5, 1.6);
      }

      ctx.restore();
    }

    function drawPurpleFlame(fx, fy, time, scale = 1.0) {
      const flicker = Math.sin(time * 28 + fx * 0.2) * 2.2 * scale;
      const sway = Math.cos(time * 22 + fy * 0.2) * 1.8 * scale;
      ctx.save();
      ctx.translate(fx, fy);

      const aura = ctx.createRadialGradient(0, -4 * scale, 1, 0, -4 * scale, 16 * scale);
      aura.addColorStop(0, 'rgba(216, 180, 254, 0.85)');
      aura.addColorStop(0.55, 'rgba(147, 51, 234, 0.48)');
      aura.addColorStop(1, 'rgba(126, 34, 206, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -4 * scale, 16 * scale, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#9333ea';
      ctx.beginPath();
      ctx.moveTo(-5.5 * scale, 2 * scale);
      ctx.quadraticCurveTo(-7 * scale, -7 * scale, sway, (-16 - flicker) * scale);
      ctx.quadraticCurveTo(7 * scale, -7 * scale, 5.5 * scale, 2 * scale);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#d946ef';
      ctx.beginPath();
      ctx.moveTo(-3.6 * scale, 1.5 * scale);
      ctx.quadraticCurveTo(-4.5 * scale, -5 * scale, sway * 0.7, (-11.5 - flicker * 0.7) * scale);
      ctx.quadraticCurveTo(4.5 * scale, -5 * scale, 3.6 * scale, 1.5 * scale);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fdf4ff';
      ctx.beginPath();
      ctx.moveTo(-1.8 * scale, 1 * scale);
      ctx.quadraticCurveTo(-2 * scale, -3 * scale, sway * 0.4, (-6.5 - flicker * 0.4) * scale);
      ctx.quadraticCurveTo(2 * scale, -3 * scale, 1.8 * scale, 1 * scale);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    function drawRealisticHawk(x, y, surfY, dir, time, scared, purpleBurn = false) {
      const s = getMobileEntityScale();
      const flap = Math.sin(time * (purpleBurn ? 4.2 : scared ? 18 : 7.5)) * (purpleBurn ? 0.55 : 1);
      const hoverY = y + (purpleBurn ? 10 * s : 0) + Math.sin(time * (purpleBurn ? 2.0 : 3.5)) * 4 * s;

      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
      ctx.beginPath();
      ctx.ellipse(x, surfY - 2, (24 - flap * 4) * s, 4.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(x, hoverY);
      ctx.scale(dir * s, s);

      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.moveTo(-4, -2);
      ctx.quadraticCurveTo(-18, -22 + flap * 14, -32, -16 + flap * 18);
      ctx.quadraticCurveTo(-16, -6 + flap * 8, -2, 1);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#b91c1c';
      ctx.beginPath();
      ctx.moveTo(-14, 1);
      ctx.lineTo(-29, -4);
      ctx.lineTo(-27, 6);
      ctx.closePath();
      ctx.fill();

      const bodyGrad = ctx.createLinearGradient(0, -6, 0, 6);
      bodyGrad.addColorStop(0, '#573018');
      bodyGrad.addColorStop(0.6, '#78350f');
      bodyGrad.addColorStop(1, '#fef3c7');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(0, 1, 16, 6.2, -0.08, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.moveTo(4, 5);
      ctx.lineTo(1, 10);
      ctx.lineTo(7, 9);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = '#f5f5f4';
      ctx.beginPath();
      ctx.arc(15, -1.5, 5.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(19, -3);
      ctx.quadraticCurveTo(25, -2, 23.5, 3);
      ctx.lineTo(19, 1);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.arc(16.2, -2, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(16.5, -2, 0.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.moveTo(2, 0);
      ctx.quadraticCurveTo(-12, -16 - flap * 16, -26, -10 - flap * 20);
      ctx.quadraticCurveTo(-12, 2 - flap * 8, 4, 3);
      ctx.closePath();
      ctx.fill();

      if (purpleBurn) {
        drawPurpleFlame(-16, -12 + flap * 12, time, 0.95);
        drawPurpleFlame(-12, -10 - flap * 14, time + 1.3, 1.05);
      }

      ctx.restore();
    }

    function drawRealisticCoyote(x, surfY, dir, walkPhase, scared, scale = 1.0, purpleBurn = false) {
      const s = scale * getMobileEntityScale();
      ctx.save();
      ctx.translate(x, surfY);
      ctx.scale(dir * s, s);

      const stride = Math.sin(walkPhase) * 6;
      const crouch = scared ? -2 : 2;

      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, -1, 24, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#57534e';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-12, -11 + crouch);
      ctx.lineTo(-14 - stride * 0.8, -1);
      ctx.moveTo(11, -11 + crouch);
      ctx.lineTo(12 - stride * 0.8, -1);
      ctx.stroke();

      ctx.fillStyle = '#78716c';
      ctx.beginPath();
      ctx.moveTo(-18, -15 + crouch);
      ctx.quadraticCurveTo(-31, -10 + crouch, -29, -3);
      ctx.quadraticCurveTo(-22, -6 + crouch, -16, -12 + crouch);
      ctx.fill();
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.arc(-29, -4, 2.4, 0, Math.PI * 2);
      ctx.fill();

      const coatGrad = ctx.createLinearGradient(0, -21 + crouch, 0, -9 + crouch);
      coatGrad.addColorStop(0, '#57534e');
      coatGrad.addColorStop(0.55, '#a8a29e');
      coatGrad.addColorStop(1, '#e7e5e4');
      ctx.fillStyle = coatGrad;
      ctx.beginPath();
      ctx.ellipse(0, -14 + crouch, 17, 6.8, -0.05, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#a8a29e';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-11, -11 + crouch);
      ctx.lineTo(-10 + stride, -1);
      ctx.moveTo(12, -11 + crouch);
      ctx.lineTo(14 + stride, -1);
      ctx.stroke();

      ctx.fillStyle = '#78716c';
      ctx.beginPath();
      ctx.arc(17, -18 + crouch, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#57534e';
      ctx.beginPath();
      ctx.moveTo(14, -22 + crouch);
      ctx.lineTo(12, -30 + crouch);
      ctx.lineTo(17, -23 + crouch);
      ctx.moveTo(17, -22 + crouch);
      ctx.lineTo(17, -30 + crouch);
      ctx.lineTo(20, -22 + crouch);
      ctx.fill();

      ctx.fillStyle = '#d6d3d1';
      ctx.beginPath();
      ctx.moveTo(21, -20 + crouch);
      ctx.lineTo(29, -17.5 + crouch);
      ctx.lineTo(29, -15 + crouch);
      ctx.lineTo(20, -14.5 + crouch);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(29, -17.2 + crouch, 1.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(19.5, -19 + crouch, 1.3, 0, Math.PI * 2);
      ctx.fill();

      if (purpleBurn) {
        drawPurpleFlame(-27, -6 + crouch * 0.4, walkPhase * 0.25, 1.05);
      }

      ctx.restore();
    }

    function drawRealisticHuman(x, surfY, dir, walkPhase, scared, purpleBurn = false) {
      const s = getMobileEntityScale();
      ctx.save();
      ctx.translate(x, surfY);
      ctx.scale(dir * s, s);

      const swing = Math.sin(walkPhase) * 6;

      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, -1, 13, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#1e3a8a';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-2, -16);
      ctx.lineTo(-4 - swing, -3);
      ctx.stroke();

      ctx.fillStyle = '#451a03';
      ctx.fillRect(-6 - swing, -4, 6.5, 3.5);

      ctx.fillStyle = '#065f46';
      ctx.beginPath();
      ctx.roundRect(-10, -32, 6, 14, 3);
      ctx.fill();

      ctx.fillStyle = '#b91c1c';
      ctx.beginPath();
      ctx.roundRect(-5, -33, 10, 18, 3);
      ctx.fill();

      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 4.4;
      ctx.beginPath();
      ctx.moveTo(1, -16);
      ctx.lineTo(2 + swing, -3);
      ctx.stroke();

      ctx.fillStyle = '#78350f';
      ctx.fillRect(0 + swing, -4, 7, 3.5);

      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.lineTo(-swing * 0.9, -18);
      ctx.stroke();

      ctx.fillStyle = '#fed7aa';
      ctx.beginPath();
      ctx.arc(1, -37.5, 4.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.ellipse(1, -40.5, 9.5, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.arc(1, -40.5, 4.8, Math.PI, 0);
      ctx.fill();

      if (purpleBurn) {
        drawPurpleFlame(1, -42.5, walkPhase * 0.25, 1.0);
      }

      ctx.restore();
    }

    function drawTownView(W, H) {
      const prairieGrad = ctx.createLinearGradient(0, 0, 0, H);
      prairieGrad.addColorStop(0, '#3f6212');
      prairieGrad.addColorStop(0.5, '#365314');
      prairieGrad.addColorStop(1, '#1a2e05');
      ctx.fillStyle = prairieGrad;
      ctx.fillRect(0, 0, W, H);

      const padX = Math.max(24, W * 0.08);
      const padY = 64;
      const mapW = W - padX * 2;
      const mapH = H - padY - 24;
      const cellW = mapW / state.townCols;
      const cellH = mapH / state.townRows;

      const pct = Math.min(100, (state.townPopulation / TOWN_GOAL) * 100);
      const barW = Math.min(360, W - 32);
      const barX = W * 0.5 - barW * 0.5;
      ctx.fillStyle = 'rgba(28, 20, 13, 0.88)';
      ctx.fillRect(barX, 12, barW, 38);
      ctx.fillStyle = state.townGoalReached ? 'rgba(16, 185, 129, 0.35)' : 'rgba(245, 158, 11, 0.3)';
      ctx.fillRect(barX, 12, barW * (pct / 100), 38);
      ctx.strokeStyle = state.townGoalReached ? '#34d399' : '#fbbf24';
      ctx.strokeRect(barX, 12, barW, 38);

      ctx.fillStyle = state.townGoalReached ? '#6ee7b7' : '#fde047';
      ctx.font = '900 12px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`ERA ${state.era} · TOWN ${state.townPopulation.toLocaleString()} / ${TOWN_GOAL.toLocaleString()} (${pct.toFixed(0)}%)`, W * 0.5, 31);

      for (let r = 0; r < state.townRows; r++) {
        for (let c = 0; c < state.townCols; c++) {
          if (!state.townGrid[r][c].verified) continue;
          const cx = padX + (c + 0.5) * cellW;
          const cy = padY + (r + 0.5) * cellH;
          const links = [];
          if (c + 1 < state.townCols && state.townGrid[r][c + 1].verified) links.push([cx + cellW, cy]);
          if (r + 1 < state.townRows && state.townGrid[r + 1][c].verified) links.push([cx, cy + cellH]);

          links.forEach(([tx, ty]) => {
            ctx.strokeStyle = 'rgba(69, 26, 3, 0.75)';
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(tx, ty);
            ctx.stroke();

            ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(tx, ty);
            ctx.stroke();
          });
        }
      }

      for (let r = 0; r < state.townRows; r++) {
        for (let c = 0; c < state.townCols; c++) {
          const cell = state.townGrid[r][c];
          const x = padX + c * cellW;
          const y = padY + r * cellH;
          const cx = x + cellW * 0.5;
          const cy = y + cellH * 0.5;

          ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
          ctx.strokeRect(x, y, cellW, cellH);

          if (!cell.hasMound) {
            const seed = (r * 19 + c * 11) % 7;
            ctx.fillStyle = seed % 2 === 0 ? 'rgba(253, 224, 71, 0.45)' : 'rgba(244, 114, 182, 0.4)';
            ctx.beginPath();
            ctx.arc(x + cellW * 0.3, y + cellH * 0.65, 2.2, 0, Math.PI * 2);
            ctx.arc(x + cellW * 0.72, y + cellH * 0.35, 1.8, 0, Math.PI * 2);
            ctx.fill();
            continue;
          }

          if (cell.hasMound) {
            const rad = Math.max(8, Math.min(cellW, cellH) * 0.29);
            ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
            ctx.beginPath();
            ctx.ellipse(cx + 2, cy + 4, rad * 1.05, rad * 0.85, 0, 0, Math.PI * 2);
            ctx.fill();

            const mGrad = ctx.createRadialGradient(cx - rad * 0.3, cy - rad * 0.3, 2, cx, cy, rad);
            if (cell.verified) {
              mGrad.addColorStop(0, '#fbbf24');
              mGrad.addColorStop(0.65, '#b45309');
              mGrad.addColorStop(1, '#78350f');
            } else {
              mGrad.addColorStop(0, '#a16207');
              mGrad.addColorStop(0.7, '#78350f');
              mGrad.addColorStop(1, '#451a03');
            }
            ctx.fillStyle = mGrad;
            ctx.beginPath();
            ctx.arc(cx, cy, rad, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#1c1917';
            ctx.beginPath();
            ctx.arc(cx, cy, rad * 0.42, 0, Math.PI * 2);
            ctx.fill();

            if (cell.teethAnim > 0) {
              const kissOffset = Math.abs(Math.sin(state.time * 18)) * 3;
              ctx.fillStyle = '#fde68a';
              ctx.beginPath();
              ctx.arc(cx - 5 + kissOffset, cy - rad - 4, 3.2, 0, Math.PI * 2);
              ctx.arc(cx + 5 - kissOffset, cy - rad - 4, 3.2, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(cx - 1, cy - rad - 5, 2, 2);
            }

            ctx.fillStyle = cell.verified ? '#fef3c7' : '#fcd34d';
            ctx.font = '800 10px Nunito, sans-serif';
            ctx.textAlign = 'center';
            const label = (c === 5 && r === 3)
              ? '🏠 HOME'
              : cell.verified
              ? `🐹 ${Math.floor(cell.pop)}`
              : '🦷 Check?';
            ctx.fillText(label, cx, cy + rad + 11);
          }
        }
      }

      state.townRipples.forEach(rip => {
        ctx.strokeStyle = '#6ee7b7';
        ctx.globalAlpha = rip.alpha;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(rip.x, rip.y, rip.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      });

      state.townCoyotes.forEach(coy => {
        drawRealisticCoyote(
          coy.x * W,
          coy.y * H + 8,
          coy.vx >= 0 ? 1 : -1,
          state.time * 7,
          false,
          0.55
        );
      });

      drawHoverPreview(W, H);
      drawParticles();
    }

    function drawPopups() {
      if (state.sealed && state.view === 'burrow') {
        ctx.save();
        ctx.font = '16px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        state.entrances.forEach(e => ctx.fillText('🔒', layout.gridLeft + (e.col + 0.5) * layout.tileW, layout.surfaceHeight - 44));
        ctx.restore();
      }
      if (state.drag && state.view === 'burrow') {
        const d = state.drag;
        const tw = layout.tileW, th = layout.tileH;
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.9)';
        ctx.lineWidth = 2;
        ctx.strokeRect(layout.gridLeft + d.from.col * tw + 1, layout.gridTop + d.from.row * th + 1, tw - 2, th - 2);
        ctx.setLineDash([]);
        const col = Math.floor((d.x - layout.gridLeft) / tw);
        const row = Math.floor((d.y - layout.gridTop) / th);
        if (row >= 0 && row < ROWS && col >= 0 && col < COLS) {
          ctx.fillStyle = roomPlacementValid(d.room, row, col, d.from) ? 'rgba(110, 231, 183, 0.32)' : 'rgba(248, 113, 113, 0.3)';
          ctx.fillRect(layout.gridLeft + col * tw, layout.gridTop + row * th, tw, th);
        }
        ctx.font = '26px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.globalAlpha = 0.92;
        ctx.fillText(ROOM_ICONS[d.room], d.x, d.y - 16);
        ctx.restore();
      }
      const isMobile = window.innerWidth <= 640 || (typeof isTouchDevice === 'function' && isTouchDevice());
      const popSize = isMobile ? 6.5 : 12;
      const maxW = isMobile ? Math.max(72, layout.width * 0.36) : layout.width * 0.75;

      state.popups.forEach(pop => {
        ctx.save();
        ctx.globalAlpha = Math.min(1, pop.life);
        ctx.font = `800 ${popSize}px Nunito, sans-serif`;
        ctx.textAlign = 'center';
        const textW = Math.min(maxW, ctx.measureText(pop.text).width);
        const halfW = textW * 0.5 + 6;
        const drawX = Math.max(halfW, Math.min(layout.width - halfW, pop.x));
        ctx.fillStyle = '#0c0a09';
        ctx.fillText(pop.text, drawX + 0.8, pop.y + 0.8, maxW);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, drawX, pop.y, maxW);
        ctx.restore();
      });
    }

