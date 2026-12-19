// ============================================================================
    // 8. RENDERING (Split-Screen Burrow & Top-Down Texas Town Map)
    // ============================================================================
    function draw() {
      if (!state || !ctx) return;
      const W = layout.width;
      const H = layout.height;
      ctx.clearRect(0, 0, W, H);

      if (state.view === 'town') {
        drawTownView(W, H);
        drawPopups();
        return;
      }

      // --- 1. DYNAMIC SKY & PRAIRIE SURFACE (283s Cycle: 60s Dawn, 80s Day, 65s Sunset, 78s Night) ---
      const cycleSec = (typeof getSkyTime === 'function' ? getSkyTime() : state.time) % 283;
      const nightFactor = cycleSec >= 205
        ? Math.sin(((cycleSec - 205) / 78) * Math.PI)
        : 0;
      const sunsetFactor = cycleSec >= 140 && cycleSec < 205
        ? Math.sin(((cycleSec - 140) / 65) * Math.PI)
        : cycleSec < 60
        ? Math.sin((cycleSec / 60) * Math.PI) * 0.75
        : 0;

      const stormApproach = !state.isStorm && state.weatherTimer <= 10
        ? Math.max(0, Math.min(1, (10 - state.weatherTimer) / 10))
        : 0;
      const skyGrad = ctx.createLinearGradient(0, 0, 0, layout.surfaceHeight);
      if (state.isStorm) {
        skyGrad.addColorStop(0, '#0f172a');
        skyGrad.addColorStop(0.55, '#1e293b');
        skyGrad.addColorStop(1, '#475569');
      } else if (stormApproach > 0.35) {
        skyGrad.addColorStop(0, '#1e3a5f');
        skyGrad.addColorStop(0.55, '#475569');
        skyGrad.addColorStop(1, '#94a3b8');
      } else if (nightFactor > 0.35) {
        skyGrad.addColorStop(0, '#090d1f');
        skyGrad.addColorStop(0.55, '#172554');
        skyGrad.addColorStop(1, '#312e81');
      } else if (sunsetFactor > 0.25) {
        skyGrad.addColorStop(0, '#1e3a8a');
        skyGrad.addColorStop(0.5, '#c2410c');
        skyGrad.addColorStop(1, '#fde047');
      } else {
        skyGrad.addColorStop(0, '#0369a1');
        skyGrad.addColorStop(0.58, '#38bdf8');
        skyGrad.addColorStop(1, '#e0f2fe');
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, W, layout.surfaceHeight);

      const wc = state.witchCycle || {};
      const witchFade = wc.skyFade || 0;
      if (witchFade > 0.01) {
        ctx.save();
        ctx.globalAlpha = witchFade;
        const wg = ctx.createLinearGradient(0, 0, 0, layout.surfaceHeight);
        wg.addColorStop(0, '#06020d');
        wg.addColorStop(0.52, '#240b4c');
        wg.addColorStop(1, '#581c87');
        ctx.fillStyle = wg;
        ctx.fillRect(0, 0, W, layout.surfaceHeight);

        for (let i = 0; i < 10; i++) {
          const sx = (((i * 89 + state.time * (10 + (i % 4) * 3)) % (W + 40)) + (W + 40)) % (W + 40) - 20;
          const sy = 12 + ((i * 37) % 100) / 100 * (layout.surfaceHeight - 24);
          const tw = 0.35 + 0.65 * Math.abs(Math.sin(state.time * 2.2 + i));
          ctx.fillStyle = i % 2 === 0 ? `rgba(232, 121, 249, ${tw * 0.38})` : `rgba(103, 232, 249, ${tw * 0.32})`;
          ctx.beginPath();
          ctx.arc(sx, sy, (i % 3 === 0) ? 1.5 : 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      const sanct = sanctuaryFactor();
      if (sanct > 0) {
        const pg = ctx.createLinearGradient(0, 0, 0, layout.surfaceHeight);
        pg.addColorStop(0, '#16072b');
        pg.addColorStop(0.5, '#3b1775');
        pg.addColorStop(0.86, '#7e22ce');
        pg.addColorStop(1, '#c084fc');
        ctx.save();
        ctx.globalAlpha = sanct * (state.isStorm ? 0.58 : 0.72);
        ctx.fillStyle = pg;
        ctx.fillRect(0, 0, W, layout.surfaceHeight);

        const aurGrad = ctx.createLinearGradient(0, layout.surfaceHeight * 0.1, W, layout.surfaceHeight * 0.65);
        aurGrad.addColorStop(0, 'rgba(192, 132, 252, 0)');
        aurGrad.addColorStop(0.35, 'rgba(192, 132, 252, 0.11)');
        aurGrad.addColorStop(0.65, 'rgba(129, 140, 248, 0.10)');
        aurGrad.addColorStop(1, 'rgba(192, 132, 252, 0)');
        ctx.fillStyle = aurGrad;
        ctx.beginPath();
        ctx.moveTo(0, layout.surfaceHeight * 0.55);
        for (let ax = 0; ax <= W; ax += 28) {
          const ay = layout.surfaceHeight * 0.34 + Math.sin(ax * 0.014 + state.time * 0.9) * 12;
          ctx.lineTo(ax, ay);
        }
        ctx.lineTo(W, layout.surfaceHeight * 0.72);
        ctx.lineTo(0, layout.surfaceHeight * 0.72);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      drawSkyAtmosphere(W, layout.surfaceHeight, state.isStorm || stormApproach > 0.55, state.time, nightFactor, sunsetFactor, sanct);
      if (typeof drawHalloweenSkyBackdrop === "function") drawHalloweenSkyBackdrop();
      if (typeof drawWinterSkyBackdrop === "function") drawWinterSkyBackdrop();
      if (typeof drawStarfallSkyBackdrop === "function") drawStarfallSkyBackdrop();

      ctx.fillStyle = sanct > 0.35
        ? 'rgba(88, 28, 135, 0.6)'
        : state.isStorm
        ? 'rgba(30, 41, 59, 0.7)'
        : nightFactor > 0.35
        ? 'rgba(30, 27, 75, 0.65)'
        : sunsetFactor > 0.25
        ? 'rgba(124, 45, 18, 0.42)'
        : 'rgba(14, 116, 144, 0.24)';
      ctx.beginPath();
      ctx.moveTo(0, layout.surfaceHeight);
      ctx.lineTo(0, layout.surfaceHeight - 26);
      ctx.lineTo(W * 0.14, layout.surfaceHeight - 26);
      ctx.lineTo(W * 0.18, layout.surfaceHeight - 36);
      ctx.lineTo(W * 0.31, layout.surfaceHeight - 36);
      ctx.lineTo(W * 0.35, layout.surfaceHeight - 22);
      ctx.lineTo(W * 0.64, layout.surfaceHeight - 22);
      ctx.lineTo(W * 0.68, layout.surfaceHeight - 34);
      ctx.lineTo(W * 0.80, layout.surfaceHeight - 34);
      ctx.lineTo(W * 0.84, layout.surfaceHeight - 24);
      ctx.lineTo(W, layout.surfaceHeight - 28);
      ctx.lineTo(W, layout.surfaceHeight);
      ctx.closePath();
      ctx.fill();

      const hillGrad = ctx.createLinearGradient(0, layout.surfaceHeight - 26, 0, layout.surfaceHeight);
      if (sanct > 0.35) {
        hillGrad.addColorStop(0, '#6b46c1');
        hillGrad.addColorStop(1, '#3b1d6e');
      } else if (state.isStorm) {
        hillGrad.addColorStop(0, '#365314');
        hillGrad.addColorStop(1, '#1a2e05');
      } else if (nightFactor > 0.35) {
        hillGrad.addColorStop(0, '#1e3a2f');
        hillGrad.addColorStop(1, '#0f291e');
      } else {
        hillGrad.addColorStop(0, '#65a30d');
        hillGrad.addColorStop(1, '#3f6212');
      }
      ctx.fillStyle = hillGrad;
      ctx.beginPath();
      ctx.moveTo(0, layout.surfaceHeight);
      for (let x = 0; x <= W; x += 32) {
        ctx.lineTo(x, layout.surfaceHeight - 15 - Math.sin(x * 0.011 + 0.6) * 7 - Math.cos(x * 0.025) * 3);
      }
      ctx.lineTo(W, layout.surfaceHeight);
      ctx.closePath();
      ctx.fill();

      if (!state.isStorm) {
        state.ambientMotes.forEach((m, idx) => {
          const mx = m.x * W;
          const my = layout.surfaceHeight - 10 - m.y * (layout.surfaceHeight * 0.55) + Math.sin(m.phase) * 6;
          if (nightFactor > 0.25 || sunsetFactor > 0.35 || sanct > 0.3) {
            const glowAlpha = (0.45 + 0.55 * Math.sin(m.phase * 2.1)) * Math.max(nightFactor, sunsetFactor, sanct);
            ctx.save();
            ctx.fillStyle = sanct > 0.3 ? `rgba(216, 180, 254, ${glowAlpha * 0.4})` : `rgba(253, 224, 71, ${glowAlpha * 0.35})`;
            ctx.beginPath();
            ctx.arc(mx, my, m.size * 3.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = `rgba(254, 249, 195, ${glowAlpha})`;
            ctx.beginPath();
            ctx.arc(mx, my, m.size * 0.9, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          } else if (idx % 2 === 0) {
            const wingFlap = Math.abs(Math.sin(m.phase * 5)) * 3.5;
            ctx.fillStyle = m.hue;
            ctx.beginPath();
            ctx.ellipse(mx - 1.5, my, 2.4, 1.2 + wingFlap * 0.5, -0.3, 0, Math.PI * 2);
            ctx.ellipse(mx + 1.5, my, 2.4, 1.2 + wingFlap * 0.5, 0.3, 0, Math.PI * 2);
            ctx.fill();
          }
        });
      }

      if (state.isStorm) {
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        state.rainDrops.forEach(d => {
          const rx = d.x * W;
          const ry = d.y * layout.surfaceHeight;
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 4, ry + 11);
        });
        ctx.stroke();
      }

      const windSpeed = state.isStorm ? 4.4 : 2.4 + stormApproach * 1.4;
      const windAmp = state.isStorm ? 4.2 : 2.5 + stormApproach * 1.2;
      for (let c = 0; c < COLS; c++) {
        const gx = layout.gridLeft + c * layout.tileW;
        const gHeightNorm = state.grass[c].height;
        const gh = gHeightNorm * 36;
        const sway = Math.sin(state.time * windSpeed + c * 0.65) * (windAmp * gHeightNorm);

        for (let b = 0; b < 5; b++) {
          const bx = gx + (b + 0.5) * (layout.tileW / 5);
          const bladeH = gh * (0.78 + ((b * 17 + c * 7) % 10) * 0.03);
          ctx.fillStyle = b % 2 === 0
            ? (gHeightNorm > 0.55 ? '#4d7c0f' : '#65a30d')
            : (gHeightNorm > 0.55 ? '#65a30d' : '#84cc16');
          ctx.beginPath();
          ctx.moveTo(bx - 2.2, layout.surfaceHeight);
          ctx.quadraticCurveTo(bx + sway * 0.4, layout.surfaceHeight - bladeH * 0.55, bx + sway, layout.surfaceHeight - bladeH);
          ctx.quadraticCurveTo(bx + 1.5 + sway * 0.4, layout.surfaceHeight - bladeH * 0.5, bx + 2.2, layout.surfaceHeight);
          ctx.closePath();
          ctx.fill();

          if (gHeightNorm > 0.68 && b % 2 === 1) {
            ctx.fillStyle = '#eab308';
            ctx.beginPath();
            ctx.ellipse(bx + sway, layout.surfaceHeight - bladeH - 2, 1.5, 3.5, 0.15, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      state.entrances.forEach(ent => {
        const cx = layout.gridLeft + (ent.col + 0.5) * layout.tileW;
        const baseY = layout.surfaceHeight;
        if (ent.level > 0) {
          const moundH = ent.level * 11;
          const moundW = layout.tileW * (0.7 + ent.level * 0.15);
          const moundGrad = ctx.createLinearGradient(cx - moundW, baseY - moundH, cx + moundW, baseY);
          moundGrad.addColorStop(0, ent.level === 3 ? '#b45309' : '#d97706');
          moundGrad.addColorStop(1, '#78350f');
          ctx.fillStyle = moundGrad;
          ctx.beginPath();
          ctx.moveTo(cx - moundW, baseY);
          ctx.quadraticCurveTo(cx - moundW * 0.65, baseY - moundH * 0.95, cx - moundW * 0.42, baseY - moundH);
          ctx.lineTo(cx + moundW * 0.42, baseY - moundH);
          ctx.quadraticCurveTo(cx + moundW * 0.65, baseY - moundH * 0.95, cx + moundW, baseY);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = ent.plugged ? '#93c5fd' : '#fef3c7';
          ctx.font = '800 9px Nunito, sans-serif';
          ctx.textAlign = 'center';
          const tag = ent.plugged ? 'PLUGGED' : ent.level === 3 ? 'CRATER' : `Lv.${ent.level}`;
          ctx.fillText(tag, cx, baseY - moundH - 4);
        } else if (ent.plugged) {
          ctx.fillStyle = '#93c5fd';
          ctx.font = '800 9px Nunito, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('PLUGGED', cx, baseY - 10);
        }

        ctx.fillStyle = ent.plugged ? '#78350f' : '#1c1917';
        ctx.beginPath();
        ctx.ellipse(cx, baseY, Math.max(4, layout.tileW * 0.34), 5, 0, 0, Math.PI * 2);
        ctx.fill();
        if (ent.plugged) {
          ctx.strokeStyle = '#93c5fd';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        if (!state.isStorm && stormApproach > 0 && ent.level < 3 && !ent.plugged) {
          const arrowBob = Math.sin(state.time * 8) * 4;
          const warnY = baseY - (ent.level * 11) - 22 + arrowBob;
          ctx.save();
          ctx.fillStyle = ent.level === 0 ? '#60a5fa' : '#93c5fd';
          ctx.beginPath();
          ctx.moveTo(cx, warnY + 8);
          ctx.lineTo(cx - 6, warnY);
          ctx.lineTo(cx + 6, warnY);
          ctx.closePath();
          ctx.fill();

          ctx.font = '900 8px Nunito, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(ent.level === 0 ? 'FLOODS!' : 'TRICKLE', cx, warnY - 4);
          ctx.restore();
        }
      });

      // --- 2. STRATIFIED EARTH, SOD TURF & ORGANIC BURROW TUNNELS ---
      const ERA_SOIL = {
        1: { s0: '#6b3410', s1: '#54260b', s2: '#3b1906', s3: '#240e03', rim: '#2d1609', bg: '#170f0a' },
        2: { s0: '#5e3418', s1: '#492816', s2: '#331c12', s3: '#1e110c', rim: '#291912', bg: '#150e0b' },
        3: { s0: '#593222', s1: '#432421', s2: '#2d181e', s3: '#1a0e16', rim: '#261621', bg: '#130c14' },
        4: { s0: '#4e2a26', s1: '#3b1e21', s2: '#281319', s3: '#160a10', rim: '#23121a', bg: '#11090e' },
        5: { s0: '#5c3818', s1: '#452912', s2: '#2f1b0d', s3: '#1b1008', rim: '#2b1c0e', bg: '#160f09' },
        6: { s0: '#522e24', s1: '#3d2022', s2: '#28141c', s3: '#150a12', rim: '#241420', bg: '#110912' },
      };
      const soilPal = ERA_SOIL[Math.min(6, Math.max(1, state.era || 1))] || ERA_SOIL[1];
      const soilGrad = ctx.createLinearGradient(0, layout.gridTop, 0, H);
      soilGrad.addColorStop(0, soilPal.s0);
      soilGrad.addColorStop(0.28, soilPal.s1);
      soilGrad.addColorStop(0.68, soilPal.s2);
      soilGrad.addColorStop(1, soilPal.s3);
      ctx.fillStyle = soilGrad;
      ctx.fillRect(0, layout.gridTop, W, H - layout.gridTop);

      ctx.fillStyle = 'rgba(251, 191, 36, 0.035)';
      ctx.fillRect(0, layout.gridTop + layout.gridHeight * 0.34, W, layout.gridHeight * 0.16);
      ctx.fillStyle = 'rgba(12, 10, 9, 0.18)';
      ctx.fillRect(0, layout.gridTop + layout.gridHeight * 0.74, W, layout.gridHeight * 0.26);

      const sodGrad = ctx.createLinearGradient(0, layout.gridTop, 0, layout.gridTop + 7);
      sodGrad.addColorStop(0, '#4d7c0f');
      sodGrad.addColorStop(0.55, '#365314');
      sodGrad.addColorStop(1, 'rgba(54, 83, 20, 0)');
      ctx.fillStyle = sodGrad;
      ctx.fillRect(0, layout.gridTop, W, 7);

      ctx.fillStyle = '#fcd34d';
      ctx.font = '800 10px Nunito, sans-serif';
      ctx.textAlign = 'right';
      ['0m', '1m', '2m', '3m'].forEach((label, idx) => {
        const ry = layout.gridTop + (idx / 3) * (layout.gridHeight - 12) + 10;
        ctx.fillText(label, layout.gridLeft - 6, ry);
      });

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (state.grid[r][c] === 1) continue;
          const tx = layout.gridLeft + c * layout.tileW;
          const ty = layout.gridTop + r * layout.tileH;
          ctx.strokeStyle = 'rgba(0, 0, 0, 0.12)';
          ctx.strokeRect(tx, ty, layout.tileW, layout.tileH);

          const hash = (r * 31 + c * 17) % 13;
          if (hash === 2 || hash === 8) {
            ctx.fillStyle = 'rgba(254, 243, 199, 0.08)';
            ctx.beginPath();
            ctx.ellipse(tx + layout.tileW * 0.36, ty + layout.tileH * 0.58, 2.8, 1.7, 0.25, 0, Math.PI * 2);
            ctx.fill();
          } else if (hash === 5 && r >= 5) {
            ctx.fillStyle = 'rgba(214, 211, 209, 0.09)';
            ctx.beginPath();
            ctx.ellipse(tx + layout.tileW * 0.65, ty + layout.tileH * 0.42, 3.4, 2.0, -0.2, 0, Math.PI * 2);
            ctx.fill();
          } else if (r === 0 && hash % 3 === 0) {
            ctx.strokeStyle = 'rgba(163, 230, 53, 0.2)';
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(tx + layout.tileW * 0.5, ty);
            ctx.quadraticCurveTo(tx + layout.tileW * 0.38, ty + 9, tx + layout.tileW * 0.62, ty + 16);
            ctx.stroke();
          }
        }
      }

      const radCorner = Math.max(4, Math.min(10, Math.min(layout.tileW, layout.tileH) * 0.26));
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (state.grid[r][c] !== 1) continue;
          const tx = layout.gridLeft + c * layout.tileW;
          const ty = layout.gridTop + r * layout.tileH;

          const openTop = r > 0 && state.grid[r - 1][c] === 1;
          const openBottom = r < ROWS - 1 && state.grid[r + 1][c] === 1;
          const openLeft = c > 0 && state.grid[r][c - 1] === 1;
          const openRight = c < COLS - 1 && state.grid[r][c + 1] === 1;

          const radii = [
            (!openTop && !openLeft) ? radCorner : 0,
            (!openTop && !openRight) ? radCorner : 0,
            (!openBottom && !openRight) ? radCorner : 0,
            (!openBottom && !openLeft) ? radCorner : 0
          ];

          ctx.fillStyle = soilPal.rim;
          ctx.beginPath();
          ctx.roundRect(tx - 1, ty - 1, layout.tileW + 2, layout.tileH + 2, radii);
          ctx.fill();
        }
      }

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (state.grid[r][c] !== 1) continue;
          const tx = layout.gridLeft + c * layout.tileW;
          const ty = layout.gridTop + r * layout.tileH;

          const openTop = r > 0 && state.grid[r - 1][c] === 1;
          const openBottom = r < ROWS - 1 && state.grid[r + 1][c] === 1;
          const openLeft = c > 0 && state.grid[r][c - 1] === 1;
          const openRight = c < COLS - 1 && state.grid[r][c + 1] === 1;

          const insetT = openTop || r === 0 ? 0 : 2;
          const insetB = openBottom ? 0 : 2;
          const insetL = openLeft ? 0 : 2;
          const insetR = openRight ? 0 : 2;

          const radii = [
            (!openTop && !openLeft && r > 0) ? radCorner : 0,
            (!openTop && !openRight && r > 0) ? radCorner : 0,
            (!openBottom && !openRight) ? radCorner : 0,
            (!openBottom && !openLeft) ? radCorner : 0
          ];

          ctx.fillStyle = soilPal.bg;
          ctx.beginPath();
          ctx.roundRect(
            tx + insetL,
            ty + insetT,
            layout.tileW - insetL - insetR + 0.5,
            layout.tileH - insetT - insetB + 0.5,
            radii
          );
          ctx.fill();

          const room = state.rooms[r][c];
          if (room) {
            drawIllustratedRoom(room, tx, ty, layout.tileW, layout.tileH, isTileFlooded(r, c), getRoomEfficiency(r, c) < 1);
          } else if (state.talismans && state.talismans[r][c]) {
            drawTalismans();
          } else if (r > 0 && state.tileLoad && state.tileLoad[r][c] > 0) {
            const occ = state.tileLoad[r][c];
            ctx.save();
            ctx.font = '800 8px Nunito, sans-serif';
            ctx.textAlign = 'right';
            ctx.fillStyle = occ >= TILE_PUP_CAP ? '#fca5a5' : 'rgba(253, 230, 138, 0.55)';
            ctx.fillText(`${occ}/${TILE_PUP_CAP}`, tx + layout.tileW - 3, ty + layout.tileH - 4);
            ctx.restore();
          }
        }
      }

      if (typeof drawSubterraneanPockets === "function") {
        drawSubterraneanPockets("underWater");
      }

      if (state.floodLevel > 0 || state.isStorm) {
        const waterTopY = layout.gridTop + layout.gridHeight * (1 - state.floodLevel / 100);

        if (state.isStorm) {
          state.entrances.forEach(ent => {
            if (ent.plugged || ent.level >= 3) return;
            const streamX = layout.gridLeft + (ent.col + 0.5) * layout.tileW;
            const streamW = ent.level === 0 ? 7 : ent.level === 1 ? 3.5 : 2;
            const targetY = state.floodLevel > 0
              ? Math.min(layout.gridTop + layout.gridHeight, waterTopY + 4)
              : layout.gridTop + layout.gridHeight * 0.45;

            ctx.save();
            ctx.strokeStyle = 'rgba(96, 165, 250, 0.72)';
            ctx.lineWidth = streamW;
            ctx.setLineDash([8, 5]);
            ctx.lineDashOffset = -state.time * 110;
            ctx.beginPath();
            ctx.moveTo(streamX, layout.surfaceHeight + 2);
            ctx.lineTo(streamX, targetY);
            ctx.stroke();
            ctx.restore();
          });
        }

        if (state.floodLevel > 0) {
          for (let r = 0; r < ROWS; r++) {
            const tileTop = layout.gridTop + r * layout.tileH;
            const tileBottom = tileTop + layout.tileH;
            if (tileBottom <= waterTopY) continue;

            const fillTop = Math.max(tileTop, waterTopY);
            const fillH = tileBottom - fillTop;

            for (let c = 0; c < COLS; c++) {
              if (state.grid[r][c] !== 1) continue;
              if (typeof isTileRootStabilized === "function" && isTileRootStabilized(r, c)) continue;
              const tx = layout.gridLeft + c * layout.tileW;

              ctx.fillStyle = 'rgba(29, 78, 216, 0.56)';
              ctx.fillRect(tx, fillTop, layout.tileW + 0.5, fillH + 0.5);

              if (waterTopY >= tileTop && waterTopY < tileBottom) {
                const wave = Math.sin(state.time * 6 + c * 1.1) * 1.6;
                ctx.strokeStyle = 'rgba(147, 197, 253, 0.9)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(tx, waterTopY + wave);
                ctx.lineTo(tx + layout.tileW, waterTopY - wave);
                ctx.stroke();
              }
            }
          }
        }
      }

      if (typeof drawSubterraneanPockets === "function") {
        drawSubterraneanPockets("overWater");
      }

      state.airParticles.forEach(p => {
        const startX = layout.gridLeft + (p.fromCol + 0.5) * layout.tileW;
        const endX = layout.gridLeft + (p.toCol + 0.5) * layout.tileW;
        const px = startX + (endX - startX) * p.progress;
        const dip = Math.sin(p.progress * Math.PI) * (layout.gridHeight * 0.55);
        const py = layout.surfaceHeight + dip;

        ctx.fillStyle = 'rgba(103, 232, 249, 0.85)';
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });

      if (sanct > 0) {
        const tg = ctx.createLinearGradient(0, 0, 0, H);
        const sy = Math.min(1, layout.surfaceHeight / H);
        tg.addColorStop(0, 'rgba(147, 51, 234, 0.16)');
        tg.addColorStop(sy, 'rgba(126, 34, 206, 0.12)');
        tg.addColorStop(1, 'rgba(88, 28, 135, 0.07)');
        ctx.save(); ctx.globalAlpha = sanct * 0.78; ctx.fillStyle = tg; ctx.fillRect(0, 0, W, H); ctx.restore();
      }
      drawTrees();
      drawSpires();
      drawCondensers();
      if (typeof drawSundials === 'function') drawSundials();
      if (typeof drawEquinoxBridge === 'function') drawEquinoxBridge();
      if (typeof drawHearth === 'function') drawHearth();
      if (typeof drawAllWitchLocks === 'function') drawAllWitchLocks();
      drawTalismans();
      drawWitchAndGhosts();
      if (typeof drawPhoenixAndBoxes === 'function') drawPhoenixAndBoxes();
      if (typeof drawFairyAndStatue === 'function') drawFairyAndStatue();
      if (typeof drawLarders === 'function') drawLarders();
      if (typeof drawPrisms === "function") drawPrisms();
      if (typeof drawThornGates === "function") drawThornGates();
      if (typeof drawFerret === "function") drawFerret();
      if (typeof drawRoomSynergies === "function") drawRoomSynergies();
      if (!(wc && wc.active) && typeof drawFairyBrotherSky === "function") drawFairyBrotherSky();
      if (typeof drawHalloweenSkyEntities === "function") drawHalloweenSkyEntities();
      if (typeof drawWinterSkyEntities === "function") drawWinterSkyEntities();
      if (typeof drawStarfallSkyEntities === "function") drawStarfallSkyEntities();
      if (typeof drawBarnOwl === "function") drawBarnOwl();
      if (typeof drawMythicAvians === "function") drawMythicAvians();
      if (typeof drawRoostAuras === "function") drawRoostAuras();
      if (typeof drawEraExclusives === "function") drawEraExclusives();
      if (typeof drawLv2Badges === "function") drawLv2Badges();
      if (typeof drawMythicChildren === "function") drawMythicChildren();

      // --- 3. REALISTIC VECTOR PRAIRIE DOGS ---
      const hasUnalarmedPredator = state.predators.some(p => !p.scared);
      state.dogs.forEach(dog => {
        const dx = layout.gridLeft + dog.x * layout.tileW;
        const dy = dog.y < 0
          ? layout.surfaceHeight + dog.y * 55
          : layout.gridTop + dog.y * layout.tileH;
        let facing = dog.targetX >= dog.x ? 1 : -1;
        const isShoo = dog.role === 'sentinel' && state.shoo && state.shoo.t > 0;
        if (isShoo) {
          const k = state.shoo.t / state.shoo.max;
          facing = state.shoo.dir;
          ctx.save();
          ctx.globalAlpha = 0.18 + 0.4 * k;
          ctx.fillStyle = state.shoo.color;
          ctx.beginPath();
          ctx.arc(dx, dy - 12, 15 + (1 - k) * 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          ctx.save();
          const sc = 1 + 0.13 * Math.abs(Math.sin(k * Math.PI * 3));
          ctx.translate(dx, dy);
          ctx.scale(sc, sc);
          ctx.translate(-dx, -dy);
        }
        drawRealisticPrairieDog(dx, dy, dog.role, dog.state, facing, state.time + dog.id * 10, !!dog.isVeteran);
        if (dog.vetPromoFx > 0) {
          const vp = 1 - Math.min(1, dog.vetPromoFx / 1.6);
          ctx.save();
          ctx.globalAlpha = 1 - vp;
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2.2 * (1 - vp) + 0.5;
          ctx.beginPath();
          ctx.arc(dx, dy - 8, 8 + vp * 22, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        if (dog.isVeteran && state.hoverPos && Math.hypot(state.hoverPos.x - dx, state.hoverPos.y - (dy - 8)) <= 18) {
          const label = `⭐ ${dog.name || 'Veteran'} · ${dog.stormsSurvived || 0}⛈️`;
          ctx.save();
          ctx.font = '900 9.5px Nunito, sans-serif';
          const lw = ctx.measureText(label).width + 12;
          ctx.fillStyle = 'rgba(18, 14, 11, 0.9)';
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.roundRect(dx - lw * 0.5, dy - 38, lw, 16, 7);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fef08a';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, dx, dy - 30);
          ctx.restore();
        }
        if (isShoo) ctx.restore();
        if (dog.role === 'forager' && dog.life !== undefined && dog.life < 99) {
          const bw = 24;
          ctx.save();
          ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
          ctx.fillRect(dx - bw / 2 - 1, dy - 39, bw + 2, 6);
          ctx.fillStyle = dog.life > 50 ? '#4ade80' : dog.life > 25 ? '#facc15' : '#ef4444';
          ctx.fillRect(dx - bw / 2, dy - 38, bw * Math.max(0, dog.life) / 100, 4);
          ctx.restore();
        }
        if (dog.sick > 0) drawHealBadge(dx, dy, dog);

        if (hasUnalarmedPredator && dog.role === 'forager' && dog.state !== 'hiding' && dog.y < 0.2) {
          const bob = Math.sin(state.time * 12) * 3;
          ctx.fillStyle = dog.overflowed ? '#fb923c' : '#ef4444';
          ctx.font = '900 13px Nunito, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(dog.overflowed ? '!' : '!', dx, dy - 26 + bob);
        }
      });

      if (typeof drawPupRainShields === "function") drawPupRainShields();

      // --- 4. REALISTIC VECTOR PREDATORS ---
      state.predators.forEach(p => {
        const dir = p.vx >= 0 ? 1 : -1;
        if (p.purpleBurn && !state.paused && Math.random() < 0.45) {
          const flameX = p.species === 'hawk'
            ? p.x - dir * 14
            : p.species === 'coyote'
            ? p.x - dir * 26
            : p.x + dir * 1;
          const flameY = p.species === 'hawk'
            ? p.y - 6
            : p.species === 'coyote'
            ? layout.surfaceHeight - 10
            : layout.surfaceHeight - 40;
          state.particles.push({
            x: flameX + (Math.random() - 0.5) * 6,
            y: flameY + (Math.random() - 0.5) * 4,
            vx: -dir * (18 + Math.random() * 25),
            vy: -175 - Math.random() * 35,
            size: 2.2 + Math.random() * 2.2,
            color: Math.random() < 0.5 ? '#c084fc' : '#f5d0fe',
            life: 0.35,
            maxLife: 0.35
          });
        }
        if (p.species === 'hawk') {
          drawRealisticHawk(p.x, p.y, layout.surfaceHeight, dir, state.time, p.scared, p.purpleBurn);
        } else if (p.species === 'coyote') {
          drawRealisticCoyote(p.x, layout.surfaceHeight, dir, p.walkPhase, p.scared, 1.0, p.purpleBurn);
        } else {
          drawRealisticHuman(p.x, layout.surfaceHeight, dir, p.walkPhase, p.scared, p.purpleBurn);
        }

        ctx.fillStyle = p.purpleBurn ? '#f0abfc' : p.scared ? '#6ee7b7' : '#fef08a';
        ctx.font = '800 9px Nunito, sans-serif';
        ctx.textAlign = 'center';
        const tagY = p.species === 'hawk' ? p.y - 20 : layout.surfaceHeight - 46;
        const statusTag = p.purpleBurn ? '🔥 WEAKENED • LIMPING!' : p.scared ? 'FLEEING!' : `${p.species.toUpperCase()} • ${p.trait}`;
        ctx.fillText(statusTag, p.x, tagY);
      });

      // --- 5. ALARM SONAR RINGS ---
      state.sonarRings.forEach(ring => {
        ctx.strokeStyle = ring.color;
        ctx.globalAlpha = ring.alpha;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      });
      drawShooArrows();

      drawTutorialHighlights(W, H);
      drawHoverPreview(W, H);
      drawParticles();
      drawPopups();
    }

    function drawIllustratedRoom(room, tx, ty, w, h, roomFlooded, penalized = false) {
      const cx = tx + w * 0.5;
      const cy = ty + h * 0.5;

      ctx.save();
      if (room === 'nursery') {
        const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, Math.max(w, h) * 0.65);
        glow.addColorStop(0, roomFlooded ? 'rgba(239, 68, 68, 0.35)' : 'rgba(251, 191, 36, 0.34)');
        glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(tx + 1, ty + 1, w - 2, h - 2);

        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.ellipse(cx, ty + h - 5, w * 0.38, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx - w * 0.28, ty + h - 6);
        ctx.lineTo(cx + w * 0.25, ty + h - 4);
        ctx.stroke();
      } else if (room === 'toilet') {
        const t = state.time;
        const s = Math.min(w, h);

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(tx + 1, ty + 1, w - 2, h - 2, 4);
        ctx.clip();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // 1. Clean warm sandstone backing (replaces murky green glow)
        const glow = ctx.createRadialGradient(cx, cy, s * 0.08, cx, cy, Math.max(w, h) * 0.65);
        if (roomFlooded) {
          glow.addColorStop(0, 'rgba(239, 68, 68, 0.36)');
          glow.addColorStop(1, 'rgba(185, 28, 28, 0)');
        } else if (penalized) {
          glow.addColorStop(0, 'rgba(217, 119, 6, 0.24)');
          glow.addColorStop(1, 'rgba(68, 64, 60, 0)');
        } else {
          glow.addColorStop(0, 'rgba(186, 230, 253, 0.18)');
          glow.addColorStop(0.65, 'rgba(120, 113, 108, 0.12)');
          glow.addColorStop(1, 'rgba(28, 25, 23, 0)');
        }
        ctx.fillStyle = glow;
        ctx.fillRect(tx + 1, ty + 1, w - 2, h - 2);

        // Recessed stone tile alcove
        ctx.fillStyle = '#292524';
        ctx.strokeStyle = roomFlooded ? '#ef4444' : '#57534e';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.roundRect(tx + w * 0.1, ty + h * 0.16, w * 0.8, h * 0.72, 5);
        ctx.fill();
        ctx.stroke();

        // 2. Smooth ivory-stone sand-bath basin
        const bx = cx - s * 0.07;
        const by = cy + s * 0.11;
        const rx = s * 0.29;
        const ry = s * 0.17;

        ctx.fillStyle = '#d6d3d1';
        ctx.strokeStyle = '#44403c';
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.ellipse(bx, by, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Neat raked cream dry sand inside basin
        const sandG = ctx.createLinearGradient(bx - rx, by - ry, bx + rx, by + ry);
        sandG.addColorStop(0, '#fef9c3');
        sandG.addColorStop(0.6, '#fde68a');
        sandG.addColorStop(1, '#d6b98c');
        ctx.fillStyle = sandG;
        ctx.beginPath();
        ctx.ellipse(bx, by, rx * 0.78, ry * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();

        // Zen-raked sand ridges
        ctx.strokeStyle = 'rgba(180, 130, 70, 0.5)';
        ctx.lineWidth = 0.75;
        [-0.3, 0, 0.3].forEach((off) => {
          ctx.beginPath();
          ctx.moveTo(bx - rx * 0.52, by + ry * off);
          ctx.quadraticCurveTo(bx, by + ry * (off - 0.14), bx + rx * 0.52, by + ry * off);
          ctx.stroke();
        });

        // 3. Terracotta pot with fresh mint & lavender herb sprigs
        const px = cx + s * 0.25;
        const py = cy + s * 0.15;
        ctx.fillStyle = '#b45309';
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(px - s * 0.085, py - s * 0.04);
        ctx.lineTo(px + s * 0.085, py - s * 0.04);
        ctx.lineTo(px + s * 0.058, py + s * 0.1);
        ctx.lineTo(px - s * 0.058, py + s * 0.1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Mint leaves
        ctx.fillStyle = penalized ? '#a8a29e' : '#34d399';
        ctx.strokeStyle = penalized ? '#57534e' : '#065f46';
        ctx.lineWidth = 0.65;
        [
          [-0.06, -0.1, -0.5],
          [0.06, -0.1, 0.5],
        ].forEach(([ox, oy, rot]) => {
          ctx.save();
          ctx.translate(px + s * ox, py + s * oy);
          ctx.rotate(rot);
          ctx.beginPath();
          ctx.ellipse(0, 0, s * 0.058, s * 0.032, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        });

        // Lavender deodorizer stem
        ctx.strokeStyle = penalized ? '#78716c' : '#059669';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(px, py - s * 0.04);
        ctx.lineTo(px, py - s * 0.24);
        ctx.stroke();

        ctx.fillStyle = penalized ? '#a8a29e' : '#c4b5fd';
        [-0.24, -0.19, -0.14].forEach((oy, idx) => {
          ctx.beginPath();
          ctx.arc(px + (idx % 2 === 0 ? -1.1 : 1.1), py + s * oy, 1.35, 0, Math.PI * 2);
          ctx.fill();
        });

        // 4. Crisp pale-blue fresh-air curls when clean & unflooded
        if (!roomFlooded && !penalized) {
          ctx.strokeStyle = 'rgba(186, 230, 253, 0.62)';
          ctx.lineWidth = 0.95;
          for (let i = 0; i < 2; i++) {
            const drift = (t * 0.42 + i * 0.5 + tx * 0.02) % 1;
            const wy = by - ry - 1 - drift * (s * 0.24);
            const wx = bx + (i === 0 ? -s * 0.09 : s * 0.08) + Math.sin(t * 2.4 + i * 2) * 2.0;
            ctx.globalAlpha = Math.sin(drift * Math.PI) * 0.72;
            ctx.beginPath();
            ctx.moveTo(wx - 3.4, wy);
            ctx.quadraticCurveTo(wx, wy - 2.1, wx + 3.4, wy);
            ctx.stroke();
          }
        }

        ctx.restore();
      } else if (room === 'hospital') {
        const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, Math.max(w, h) * 0.6);
        glow.addColorStop(0, roomFlooded ? 'rgba(239, 68, 68, 0.35)' : 'rgba(251, 113, 133, 0.32)');
        glow.addColorStop(1, 'rgba(251, 113, 133, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(tx + 1, ty + 1, w - 2, h - 2);
      } else if (room === 'listen') {
        const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, Math.max(w, h) * 0.6);
        glow.addColorStop(0, roomFlooded ? 'rgba(239, 68, 68, 0.35)' : 'rgba(56, 189, 248, 0.3)');
        glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(tx + 1, ty + 1, w - 2, h - 2);

        ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx, ty + 5, w * 0.28, 0.2 * Math.PI, 0.8 * Math.PI);
        ctx.stroke();
      } else if (room === 'moss') {
        const t = state.time;
        const activeBoost = !state.bernoulliActive && !roomFlooded && !penalized;
        const breath = 0.78 + 0.22 * Math.sin(t * (activeBoost ? 3.8 : 1.9) + tx * 0.08);

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(tx + 1, ty + 1, w - 2, h - 2, 4);
        ctx.clip();

        // 1. Deep, cozy bioluminescent cavern glow (shifts to bright cyan when actively supplying O2)
        const glow = ctx.createRadialGradient(cx, cy - h * 0.05, 1, cx, cy, Math.max(w, h) * 0.72);
        if (roomFlooded) {
          glow.addColorStop(0, 'rgba(239, 68, 68, 0.38)');
          glow.addColorStop(1, 'rgba(185, 28, 28, 0)');
        } else if (penalized) {
          glow.addColorStop(0, 'rgba(161, 98, 7, 0.28)');
          glow.addColorStop(1, 'rgba(120, 113, 108, 0)');
        } else if (activeBoost) {
          glow.addColorStop(0, `rgba(103, 232, 249, ${0.42 * breath})`);
          glow.addColorStop(0.55, `rgba(20, 184, 166, ${0.26 * breath})`);
          glow.addColorStop(1, 'rgba(6, 78, 59, 0)');
        } else {
          glow.addColorStop(0, `rgba(45, 212, 191, ${0.30 * breath})`);
          glow.addColorStop(0.55, `rgba(16, 185, 129, ${0.18 * breath})`);
          glow.addColorStop(1, 'rgba(6, 78, 59, 0)');
        }
        ctx.fillStyle = glow;
        ctx.fillRect(tx + 1, ty + 1, w - 2, h - 2);

        // 2. Back-layer deep moss vines for depth
        const backStrands = 4;
        for (let i = 0; i < backStrands; i++) {
          const fx = tx + (i + 0.7) * (w / (backStrands + 0.4));
          const len = h * (0.34 + ((i * 5 + 1) % 3) * 0.12);
          const sway = Math.sin(t * 1.3 + i * 1.7 + tx) * 1.8;
          ctx.strokeStyle = penalized ? 'rgba(87, 83, 78, 0.7)' : 'rgba(6, 95, 70, 0.85)';
          ctx.lineWidth = Math.max(1.4, w * 0.065);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(fx, ty + 2);
          ctx.quadraticCurveTo(fx + sway * 0.8, ty + len * 0.55, fx + sway, ty + len);
          ctx.stroke();
        }

        // 3. Soft scalloped moss canopy along the ceiling
        ctx.fillStyle = penalized ? '#57534e' : '#065f46';
        for (let i = 0; i < 5; i++) {
          const mx = tx + (i + 0.5) * (w / 5);
          const mr = Math.max(3.5, w * 0.14);
          ctx.beginPath();
          ctx.arc(mx, ty + 2.5, mr, 0, Math.PI);
          ctx.fill();
        }
        ctx.fillStyle = penalized ? '#78716c' : activeBoost ? '#2dd4bf' : '#10b981';
        for (let i = 0; i < 4; i++) {
          const mx = tx + (i + 0.75) * (w / 4.5);
          const mr = Math.max(2.4, w * 0.095);
          ctx.beginPath();
          ctx.arc(mx, ty + 2, mr, 0, Math.PI);
          ctx.fill();
        }

        // 4. Front-layer swaying teal & emerald curtains with glowing dew-drop tips
        const frontStrands = 5;
        for (let i = 0; i < frontStrands; i++) {
          const fx = tx + (i + 0.5) * (w / frontStrands);
          const len = h * (0.32 + ((i * 7 + 2) % 3) * 0.15);
          const sway = Math.sin(t * 1.8 + i * 1.35 + tx) * 2.2;
          const endX = fx + sway * 0.85;
          const endY = ty + len;

          const vineGrad = ctx.createLinearGradient(fx, ty + 2, endX, endY);
          if (penalized) {
            vineGrad.addColorStop(0, '#57534e');
            vineGrad.addColorStop(1, '#a8a29e');
          } else {
            vineGrad.addColorStop(0, i % 2 === 0 ? '#059669' : '#0d9488');
            vineGrad.addColorStop(1, activeBoost ? '#67e8f9' : '#5eead4');
          }
          ctx.strokeStyle = vineGrad;
          ctx.lineWidth = Math.max(1.5, w * 0.068);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(fx, ty + 2);
          ctx.quadraticCurveTo(fx + sway * 1.1, ty + len * 0.55, endX, endY);
          ctx.stroke();

          // Glowing bioluminescent dew-bulb at the tip of each vine
          if (!roomFlooded && !penalized) {
            const tipPulse = 0.65 + 0.35 * Math.sin(t * (activeBoost ? 4.5 : 2.6) + i * 2.1);
            ctx.fillStyle = activeBoost ? `rgba(103, 232, 249, ${0.38 * tipPulse})` : `rgba(45, 212, 191, ${0.32 * tipPulse})`;
            ctx.beginPath();
            ctx.arc(endX, endY, activeBoost ? 3.4 : 2.6, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = activeBoost ? `rgba(236, 254, 255, ${0.95 * tipPulse})` : `rgba(204, 251, 241, ${0.85 * tipPulse})`;
            ctx.beginPath();
            ctx.arc(endX, endY, activeBoost ? 1.35 : 1.05, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // 5. Cozy mossy floor tufts in the bottom corners
        ctx.fillStyle = penalized ? '#57534e' : '#064e3b';
        ctx.beginPath();
        ctx.ellipse(tx + w * 0.22, ty + h - 1, w * 0.24, 4.2, 0, Math.PI, Math.PI * 2);
        ctx.ellipse(tx + w * 0.78, ty + h - 1, w * 0.26, 4.8, 0, Math.PI, Math.PI * 2);
        ctx.fill();

        if (!roomFlooded && !penalized) {
          ctx.fillStyle = activeBoost ? '#5eead4' : '#34d399';
          ctx.beginPath();
          ctx.arc(tx + w * 0.22, ty + h - 4.2, 1.3, 0, Math.PI * 2);
          ctx.arc(tx + w * 0.74, ty + h - 4.8, 1.5, 0, Math.PI * 2);
          ctx.arc(tx + w * 0.82, ty + h - 3.6, 1.1, 0, Math.PI * 2);
          ctx.fill();

          // 6. Gentle bioluminescent spores drifting upward
          for (let i = 0; i < 4; i++) {
            const u = (t * (activeBoost ? 0.28 : 0.16) + i * 0.25 + tx * 0.03) % 1;
            const sx = tx + 5 + ((i * 19 + 5) % 10) / 10 * (w - 10) + Math.sin(t * 1.8 + i * 1.4) * 2.0;
            const sy = ty + h - 5 - u * (h - 11);
            const sa = Math.sin(u * Math.PI) * (activeBoost ? 0.55 : 0.42);
            const coreR = activeBoost ? 1.2 : 1.0;

            ctx.fillStyle = activeBoost ? `rgba(103, 232, 249, ${sa})` : `rgba(94, 234, 212, ${sa})`;
            ctx.beginPath();
            ctx.arc(sx, sy, coreR, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        ctx.restore();
      }

      if (room !== 'moss' && room !== 'toilet') {
        ctx.font = `${Math.max(12, Math.floor(h * 0.48))}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const icon = room === 'nursery' ? '🪺' : room === 'hospital' ? '🏥' : '👂';
        ctx.fillText(icon, cx, cy - 1);
      }
      if (roomFlooded) {
        ctx.fillStyle = 'rgba(185, 28, 28, 0.92)';
        ctx.fillRect(tx + 2, ty + 2, w - 4, 11);
        ctx.fillStyle = '#fef2f2';
        ctx.font = '900 7px Nunito, sans-serif';
        ctx.fillText('FLOODED', cx, ty + 8);
      } else if (penalized) {
        ctx.fillStyle = 'rgba(180, 83, 9, 0.88)';
        ctx.fillRect(tx + 2, ty + 2, w - 4, 10);
        ctx.fillStyle = '#fef3c7';
        ctx.font = '900 6.5px Nunito, sans-serif';
        ctx.fillText('50% ODOR', cx, ty + 7.5);
      }
      ctx.restore();
    }

    function drawHoverPreview(W, H) {
      if (!state || !state.hoverPos || state.paused) return;
      const { x, y } = state.hoverPos;

      if (state.view === 'town') {
        const padX = Math.max(24, W * 0.08);
        const padY = 64;
        const mapW = W - padX * 2;
        const mapH = H - padY - 24;
        const cellW = mapW / state.townCols;
        const cellH = mapH / state.townRows;
        const c = Math.floor((x - padX) / cellW);
        const r = Math.floor((y - padY) / cellH);
        if (c >= 0 && c < state.townCols && r >= 0 && r < state.townRows) {
          ctx.save();
          ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(padX + c * cellW + 2, padY + r * cellH + 2, cellW - 4, cellH - 4, 8);
          ctx.stroke();
          ctx.restore();
        }
        return;
      }

      const col = Math.floor((x - layout.gridLeft) / layout.tileW);
      if (col < 0 || col >= COLS) return;

      if (y < layout.surfaceHeight) {
        if (
          state.tool !== "roostTree" &&
          typeof roostFloorAtLocal === "function" &&
          roostFloorAtLocal(x, y) !== null
        ) {
          return;
        }
        const gx = layout.gridLeft + col * layout.tileW;
        ctx.save();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(gx + 2, layout.surfaceHeight - 34, layout.tileW - 4, 34, 6);
        ctx.stroke();
        ctx.restore();
        return;
      }

      const row = Math.floor((y - layout.gridTop) / layout.tileH);
      if (row < 0 || row >= ROWS) return;
      const tx = layout.gridLeft + col * layout.tileW;
      const ty = layout.gridTop + row * layout.tileH;

      let valid = false;
      if (state.tool === 'dig') {
        valid = state.grid[row][col] === 0 && hasAdjacentTunnel(row, col);
      } else if (state.tool === 'nursery') {
        valid = roomPlacementValid('nursery', row, col);
      } else if (state.tool === 'toilet') {
        valid = roomPlacementValid('toilet', row, col);
      } else if (state.tool === 'hospital') {
        valid = roomPlacementValid('hospital', row, col);
      } else if (state.tool === 'listen') {
        valid = roomPlacementValid('listen', row, col);
      } else if (state.tool === 'moss') {
        valid = roomPlacementValid('moss', row, col);
      } else if (state.tool === 'talisman') {
        valid = row >= 1 && state.grid[row][col] === 1 && !state.rooms[row][col] && !(state.talismans && state.talismans[row][col]);
      } else if (state.tool === 'thorngate') {
        valid = typeof thornGateDropValid === "function" ? thornGateDropValid(row, col) : false;
      }

      ctx.save();
      ctx.strokeStyle = valid ? 'rgba(110, 231, 183, 0.85)' : 'rgba(252, 165, 165, 0.45)';
      ctx.fillStyle = valid ? 'rgba(110, 231, 183, 0.14)' : 'rgba(252, 165, 165, 0.08)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(tx + 2, ty + 2, layout.tileW - 4, layout.tileH - 4, 6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    function drawParticles() {
      if (!state || !state.particles) return;
      state.particles.forEach(pt => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    function drawTutorialHighlights(W, H) {
      if (!state || !state.tutorial || !state.tutorial.active) return;
      if (typeof drawAnimatedTutorialOverlay === "function") { drawAnimatedTutorialOverlay(W, H); return; }
      const stepId = typeof getTutorialStepId === 'function' ? getTutorialStepId() : null;
      if (!stepId) return;
      const pulse = 0.55 + 0.45 * Math.sin((performance.now() / 1000) * 6);

      const boxTile = (r, c, label, color = '#fde047') => {
        const tx = layout.gridLeft + c * layout.tileW;
        const ty = layout.gridTop + r * layout.tileH;
        ctx.strokeStyle = color;
        ctx.fillStyle = color === '#fde047'
          ? `rgba(253, 224, 71, ${pulse * 0.18})`
          : `rgba(110, 231, 183, ${pulse * 0.18})`;
        ctx.strokeRect(tx + 2, ty + 2, layout.tileW - 4, layout.tileH - 4);
        ctx.fillRect(tx + 2, ty + 2, layout.tileW - 4, layout.tileH - 4);
        ctx.setLineDash([]);
        ctx.fillStyle = color;
        ctx.font = '900 10px Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, tx + layout.tileW * 0.5, ty - 4);
      };

      ctx.save();
      ctx.strokeStyle = `rgba(253, 224, 71, ${pulse})`;
      ctx.fillStyle = `rgba(253, 224, 71, ${pulse * 0.18})`;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);

      if (stepId === 'chew_grass') {
        let targetCol = 10;
        for (let c = 0; c < COLS; c++) {
          if (state.grass[c].height > 0.5 && !state.entrances.some(e => e.col === c)) {
            targetCol = c;
            break;
          }
        }
        const gx = layout.gridLeft + targetCol * layout.tileW;
        ctx.strokeRect(gx - 2, layout.surfaceHeight - 36, layout.tileW + 4, 36);
        ctx.fillRect(gx - 2, layout.surfaceHeight - 36, layout.tileW + 4, 36);
        ctx.setLineDash([]);
        ctx.fillStyle = '#fde047';
        ctx.font = '900 10px Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('CLICK GRASS', gx + layout.tileW * 0.5, layout.surfaceHeight - 42);
      } else if (stepId === 'dig_pocket') {
        let tr = 3, tc = 6;
        if (state.tutorial.pocketCell && state.grid[state.tutorial.pocketCell.r]?.[state.tutorial.pocketCell.c] === 0) {
          tr = state.tutorial.pocketCell.r;
          tc = state.tutorial.pocketCell.c;
        } else {
          outer: for (let r = 1; r < ROWS; r++) {
            for (let c = 1; c < COLS - 1; c++) {
              if (state.grid[r][c] === 0 && hasAdjacentTunnel(r, c)) {
                tr = r; tc = c;
                break outer;
              }
            }
          }
        }
        boxTile(tr, tc, 'DIG SHIMMER', '#fde047');
      } else if (stepId === 'inspect_pocket') {
        const pc = state.tutorial.pocketCell ||
          (typeof ensureSubterraneanPockets === 'function' && ensureSubterraneanPockets().find(p => p.revealed && state.grid[p.r]?.[p.c] === 1));
        if (pc) boxTile(pc.r, pc.c, '2× RIGHT-CLICK', '#fde047');
      } else if (stepId === 'pack_crater') {
        const ent = state.entrances.find(e => e.level < 3) || state.entrances[0];
        if (ent) {
          const ex = layout.gridLeft + ent.col * layout.tileW;
          ctx.strokeRect(ex - 4, layout.surfaceHeight - 38, layout.tileW + 8, 44);
          ctx.setLineDash([]);
          ctx.fillStyle = '#fde047';
          ctx.font = '900 10px Nunito, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('PACK CRATER (Lv.3)', ex + layout.tileW * 0.5, layout.surfaceHeight - 44);
        }
      } else if (stepId === 'bernoulli') {
        const targetCol = 8;
        let targetRow = 0;
        for (let r = 2; r >= 0; r--) {
          if (state.grid[r][targetCol] === 0) targetRow = r;
        }
        boxTile(targetRow, targetCol, targetRow === 0 ? 'DIG 2ND EXIT' : 'DIG TOWARD SURFACE', '#6ee7b7');
      } else if (stepId === 'toilet' || stepId === 'hospital') {
        outerRoom: for (let r = 1; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (state.grid[r][c] === 1 && !state.rooms[r][c]) {
              boxTile(r, c, stepId === 'toilet' ? 'PLACE TOILET' : 'PLACE HOSPITAL', '#6ee7b7');
              break outerRoom;
            }
          }
        }
      } else if (stepId === 'nursery') {
        outerNur: for (let r = 4; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (roomPlacementValid('nursery', r, c)) {
              boxTile(r, c, 'PLACE NURSERY', '#fde047');
              break outerNur;
            }
          }
        }
      } else if (stepId === 'synergy') {
        // Prefer highlighting a valid Moss tile right beside a Hospital; else any valid Moss tile
        let picked = null;
        for (let r = 1; r <= 3 && !picked; r++) {
          for (let c = 0; c < COLS && !picked; c++) {
            if (roomPlacementValid('moss', r, c) && hasAdjacentRoomOfType(r, c, 'hospital')) {
              picked = { r, c, label: 'PLACE MOSS HERE!' };
            }
          }
        }
        if (!picked) {
          for (let r = 1; r <= 3 && !picked; r++) {
            for (let c = 0; c < COLS && !picked; c++) {
              if (roomPlacementValid('moss', r, c)) {
                picked = { r, c, label: 'PLACE MOSS, THEN DRAG 🏥' };
              }
            }
          }
        }
        if (picked) boxTile(picked.r, picked.c, picked.label, '#6ee7b7');
      } else if (stepId === 'talisman') {
        outerTal: for (let r = 1; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (state.grid[r][c] === 1 && !state.rooms[r][c] && !(state.talismans && state.talismans[r][c])) {
              boxTile(r, c, 'PLACE TALISMAN', '#fde047');
              break outerTal;
            }
          }
        }
      } else if (stepId === 'ferret_gate') {
        const targetCol = state.ferret ? state.ferret.entryCol : (state.entrances[0]?.col ?? 6);
        let best = null;
        let bestDist = Infinity;
        for (let r = 1; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (typeof thornGateDropValid === 'function' && thornGateDropValid(r, c)) {
              const d = Math.abs(c - targetCol) + r;
              if (d < bestDist) { bestDist = d; best = { r, c }; }
            }
          }
        }
        if (best) boxTile(best.r, best.c, 'PLACE GATE [N]', '#6ee7b7');
      } else if (stepId === 'undug_trap') {
        outerUndug: for (let r = ROWS - 1; r >= 1; r--) {
          for (let c = 0; c < COLS; c++) {
            if (
              state.grid[r][c] === 1 &&
              typeof isDugTileOccupied === 'function' && !isDugTileOccupied(r, c) &&
              typeof wouldOrphanTunnels === 'function' && !wouldOrphanTunnels(r, c)
            ) {
              boxTile(r, c, 'RIGHT-CLICK → UNDUG', '#fde047');
              break outerUndug;
            }
          }
        }
      }

      ctx.restore();
    }