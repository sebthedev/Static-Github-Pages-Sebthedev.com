import {
  WORLD_COLS,
  WORLD_ROWS,
  BEDROCK_ROW,
  HELL_START_ROW,
  TILE_SIZE,
  TILE,
  MINERALS,
  ARTIFACTS,
  BUILDINGS,
  isMineralTile,
  isArtifactTile,
  isSolidTile,
} from './constants.js';

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.zoom = 1;
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.width = Math.max(320, Math.floor(rect.width));
    this.height = Math.max(320, Math.floor(rect.height));
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.zoom = this.width < 520 ? Math.max(0.82, Math.min(1.05, this.width / 420)) : 1.05;
  }

  render(game, settings) {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    const viewW = this.width / this.zoom;
    const viewH = this.height / this.zoom;

    const worldPixelW = WORLD_COLS * TILE_SIZE;
    let camX = game.camera.x;
    if (viewW < worldPixelW) {
      camX = Math.max(viewW / 2, Math.min(worldPixelW - viewW / 2, camX));
    } else {
      camX = worldPixelW / 2;
    }
    const camY = Math.max(-TILE_SIZE * 2.2, game.camera.y);

    let sx = 0;
    let sy = 0;
    if (game.shake > 0.2) {
      sx = (Math.random() - 0.5) * game.shake;
      sy = (Math.random() - 0.5) * game.shake;
    }

    const offsetX = viewW / 2 - camX + sx;
    const offsetY = viewH / 2 - camY + sy;

    ctx.fillStyle = game.inHell ? '#1a0508' : '#1b0d09';
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.save();
    ctx.scale(this.zoom, this.zoom);

    const surfaceScreenY = offsetY;
    if (surfaceScreenY > -40) {
      this._drawSky(ctx, viewW, surfaceScreenY, camX, game.elapsedTime);
    }

    ctx.save();
    ctx.translate(offsetX, offsetY);

    if (surfaceScreenY > -180) {
      this._drawSurfaceBuildings(ctx, game);
    }

    const startCol = Math.max(0, Math.floor((camX - viewW / 2) / TILE_SIZE) - 1);
    const endCol = Math.min(WORLD_COLS - 1, Math.ceil((camX + viewW / 2) / TILE_SIZE) + 1);
    const startRow = Math.max(0, Math.floor((camY - viewH / 2) / TILE_SIZE) - 1);
    const endRow = Math.min(WORLD_ROWS - 1, Math.ceil((camY + viewH / 2) / TILE_SIZE) + 1);

    this._drawTiles(ctx, game, startCol, endCol, startRow, endRow);

    if (game.isEvolved()) {
      this._drawStructures(ctx, game, startCol, endCol, startRow, endRow);
      this._drawMagmaVentJets(ctx, game, startCol, endCol, startRow, endRow);
      this._drawFallingBoulders(ctx, game);
      this._drawDrones(ctx, game);
      if (game.surge) this._drawSurgeZone(ctx, game.surge, game.elapsedTime);
      if (game.activeModule === 'scanner') this._drawScannerOverlay(ctx, game);
    }

    if (game.boss.active && !game.boss.defeated) {
      this._drawBoss(ctx, game.boss, game.elapsedTime);
    }

    this._drawPod(ctx, game);
    this._drawParticles(ctx, game.particles);
    this._drawFloatingTexts(ctx, game.floatingTexts);

    ctx.restore();
    ctx.restore();

    // Underground lighting vignette
    const depthFt = game.getDepthFeet();
    if (depthFt > 350 && !game.inHell) {
      const darkness = Math.min(0.4, ((depthFt - 350) / 5500) * 0.4);
      const podScreenX = (game.player.x + offsetX) * this.zoom;
      const podScreenY = (game.player.y + offsetY) * this.zoom;
      const grad = ctx.createRadialGradient(
        podScreenX,
        podScreenY,
        85,
        podScreenX,
        podScreenY,
        Math.max(this.width, this.height) * 0.72
      );
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(8, 3, 6, ${darkness.toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
    } else if (game.inHell) {
      const pulse = 0.08 + Math.sin(game.elapsedTime * 3) * 0.04;
      ctx.fillStyle = `rgba(180, 20, 20, ${pulse.toFixed(3)})`;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    // Overheat / low-fuel screen warnings
    if (game.isEvolved() && game.player.heat >= 78) {
      const heatAlpha = ((game.player.heat - 78) / 22) * (0.12 + Math.abs(Math.sin(game.elapsedTime * 6)) * 0.14);
      ctx.fillStyle = `rgba(234, 88, 12, ${heatAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, this.width, this.height);
    }
    if (game.fuelEmptyCountdown > 0) {
      const flash = 0.14 + Math.abs(Math.sin(game.elapsedTime * 8)) * 0.2;
      ctx.fillStyle = `rgba(220, 38, 38, ${flash.toFixed(3)})`;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    if (settings.showRadar) {
      this._drawDepthIndicator(ctx, game);
    }
    if (game.showMiniMap) {
      this._drawMiniMap(ctx, game);
    }

    ctx.restore();
  }

  _drawSky(ctx, viewW, surfaceY, camX, time) {
    const skyTop = Math.min(0, surfaceY - 400);
    const grad = ctx.createLinearGradient(0, skyTop, 0, Math.max(10, surfaceY));
    grad.addColorStop(0, '#14070d');
    grad.addColorStop(0.42, '#4a1816');
    grad.addColorStop(0.8, '#9b3720');
    grad.addColorStop(1, '#d96b38');
    ctx.fillStyle = grad;
    ctx.fillRect(0, skyTop, viewW, surfaceY - skyTop + 4);

    ctx.fillStyle = 'rgba(255, 240, 220, 0.55)';
    for (let i = 0; i < 26; i++) {
      const sx = (i * 197 + 43) % Math.max(400, viewW);
      const sy = surfaceY - 170 - ((i * 89) % 160);
      if (sy < surfaceY - 90) {
        const twinkle = 0.5 + 0.5 * Math.sin(time * 2 + i);
        ctx.globalAlpha = 0.25 + twinkle * 0.45;
        ctx.fillRect(sx, sy, 2, 2);
      }
    }
    ctx.globalAlpha = 1;

    const sunX = viewW * 0.78 - camX * 0.04;
    const sunY = surfaceY - 125;
    const sunGrad = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 64);
    sunGrad.addColorStop(0, 'rgba(255, 232, 175, 0.9)');
    sunGrad.addColorStop(0.35, 'rgba(251, 146, 60, 0.35)');
    sunGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 64, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#5c2116';
    ctx.beginPath();
    ctx.moveTo(0, surfaceY + 2);
    for (let x = -40; x <= viewW + 80; x += 65) {
      const worldSample = Math.floor((x + camX * 0.2) / 65);
      const h = 20 + Math.abs(Math.sin(worldSample * 1.7) * 38) + Math.abs(Math.cos(worldSample * 0.7) * 18);
      ctx.lineTo(x, surfaceY - h);
    }
    ctx.lineTo(viewW + 80, surfaceY + 2);
    ctx.closePath();
    ctx.fill();
  }

  _drawSurfaceBuildings(ctx, game) {
    ctx.fillStyle = '#b4532a';
    ctx.fillRect(0, -4, WORLD_COLS * TILE_SIZE, 6);

    for (const b of BUILDINGS) {
      const x = b.colStart * TILE_SIZE;
      const w = (b.colEnd - b.colStart + 1) * TILE_SIZE;
      const h = 84;
      const y = -h;
      const isNear = game.nearBuilding && game.nearBuilding.id === b.id;

      ctx.fillStyle = isNear ? '#fde047' : '#475569';
      ctx.fillRect(x + 6, -5, w - 12, 6);

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x + 6, y + 12, w - 12, h - 16);
      ctx.fillStyle = b.color;
      ctx.fillRect(x + 10, y + 18, w - 20, h - 24);
      ctx.fillStyle = b.roofColor;
      ctx.fillRect(x + 2, y + 8, w - 4, 14);
      ctx.fillStyle = b.accent;
      ctx.fillRect(x + 6, y + 19, w - 12, 3);

      const doorW = Math.min(54, w * 0.36);
      const doorH = 40;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + (w - doorW) / 2, -doorH - 4, doorW, doorH);
      ctx.strokeStyle = isNear ? '#fde047' : '#64748b';
      ctx.lineWidth = isNear ? 2.5 : 1.5;
      ctx.strokeRect(x + (w - doorW) / 2, -doorH - 4, doorW, doorH);

      ctx.fillStyle = '#090d16';
      ctx.fillRect(x + 12, y - 10, w - 24, 20);
      ctx.strokeStyle = b.accent;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 12, y - 10, w - 24, 20);

      ctx.fillStyle = b.accent;
      ctx.font = 'bold 10px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.shortLabel, x + w / 2, y);

      if (isNear) {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.2)';
        ctx.fillRect(x + (w - doorW) / 2, -doorH - 4, doorW, doorH);
      }
    }
  }

  _drawTiles(ctx, game, startCol, endCol, startRow, endRow) {
    const tTime = game.elapsedTime;
    const world = game.world;
    const isEvolved = game.isEvolved();

    for (let r = startRow; r <= endRow; r++) {
      const py = r * TILE_SIZE;
      const biome = world.getBiome(r);
      const isHellRow = r >= HELL_START_ROW;

      for (let c = startCol; c <= endCol; c++) {
        const px = c * TILE_SIZE;
        const t = world.get(c, r);

        if (t === TILE.EMPTY) {
          ctx.fillStyle = isHellRow ? '#22060a' : biome.bg;
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          if (((c * 31 + r * 17) & 7) === 0) {
            ctx.fillStyle = isHellRow ? 'rgba(220, 38, 38, 0.14)' : 'rgba(255, 255, 255, 0.035)';
            ctx.fillRect(px + 10, py + 12, 8, 5);
          }
          continue;
        }

        if (
          t === TILE.DIRT ||
          t === TILE.GAS ||
          t === TILE.GEODE ||
          t === TILE.UNSTABLE_ORE ||
          t === TILE.CORE_RELIC ||
          isMineralTile(t) ||
          isArtifactTile(t)
        ) {
          ctx.fillStyle = biome.fill;
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

          const hash = (c * 73856093 ^ r * 19349663) >>> 0;
          ctx.fillStyle = biome.dark;
          ctx.fillRect(px, py + TILE_SIZE - 3, TILE_SIZE, 3);
          ctx.fillRect(px + TILE_SIZE - 2, py, 2, TILE_SIZE);
          ctx.fillStyle = biome.spec;
          ctx.fillRect(px + 4 + (hash % 18), py + 5 + ((hash >> 4) % 16), 5, 3);
          ctx.fillRect(px + 20 + ((hash >> 8) % 16), py + 24 + ((hash >> 12) % 12), 4, 3);

          // Evolved: Gas pockets adjacent to open air show subtle readable green pressure cracks/hiss!
          if (t === TILE.GAS) {
            const exposed =
              isEvolved &&
              (world.get(c, r - 1) === TILE.EMPTY ||
                world.get(c, r + 1) === TILE.EMPTY ||
                world.get(c - 1, r) === TILE.EMPTY ||
                world.get(c + 1, r) === TILE.EMPTY);
            if (exposed) {
              const pulse = 0.25 + 0.25 * Math.sin(tTime * 5 + hash);
              ctx.strokeStyle = `rgba(163, 230, 53, ${pulse.toFixed(2)})`;
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.moveTo(px + 8, py + 14);
              ctx.lineTo(px + 22, py + 22);
              ctx.lineTo(px + 34, py + 16);
              ctx.stroke();
            } else if (Math.sin(tTime * 2.5 + hash) > 0.88) {
              ctx.fillStyle = 'rgba(163, 230, 53, 0.12)';
              ctx.fillRect(px + 8, py + 8, TILE_SIZE - 16, TILE_SIZE - 16);
            }
          } else if (t === TILE.GEODE) {
            this._drawGeodeSprite(ctx, px, py, tTime);
          } else if (t === TILE.UNSTABLE_ORE) {
            this._drawUnstableSprite(ctx, px, py, tTime);
          } else if (t === TILE.CORE_RELIC) {
            this._drawCoreRelicSprite(ctx, px, py, tTime);
          } else if (isMineralTile(t)) {
            this._drawMineralSprite(ctx, px, py, MINERALS[t], tTime, hash);
          } else if (isArtifactTile(t)) {
            this._drawArtifactSprite(ctx, px, py, ARTIFACTS[t], tTime);
          }
          continue;
        }

        if (t === TILE.BOULDER) {
          // If this boulder is currently rumbling to fall, jitter it visibly!
          const rumbling = game.fallingBoulders.find((b) => !b.falling && b.col === c && b.row === r);
          const jx = rumbling ? (Math.random() - 0.5) * 4 : 0;
          ctx.fillStyle = biome.dark;
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          this._drawBoulderShape(ctx, px + jx, py, Boolean(rumbling));
          continue;
        }

        if (t === TILE.MAGMA_VENT) {
          const state = game.getMagmaVentState(c, r);
          ctx.fillStyle = '#1c1917';
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          ctx.strokeStyle = state === 'active' ? '#f97316' : state === 'warning' ? '#fbbf24' : '#57534e';
          ctx.lineWidth = 2;
          ctx.strokeRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          // Nozzle vent opening on top
          ctx.fillStyle = state === 'active' ? '#fef08a' : state === 'warning' ? '#f59e0b' : '#44403c';
          ctx.fillRect(px + 11, py + 3, 22, 10);
          ctx.fillStyle = '#78716c';
          ctx.fillRect(px + 6, py + 15, 32, 20);
          continue;
        }

        if (t === TILE.LAVA) {
          const pulse = 0.5 + 0.5 * Math.sin(tTime * 4 + c * 0.9 + r * 0.7);
          ctx.fillStyle = '#7f1d1d';
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          ctx.fillStyle = pulse > 0.5 ? '#ea580c' : '#dc2626';
          ctx.fillRect(px + 3, py + 3, TILE_SIZE - 6, TILE_SIZE - 6);
          ctx.fillStyle = `rgba(253, 224, 71, ${(0.45 + pulse * 0.45).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(px + 15 + pulse * 6, py + 16, 6, 0, Math.PI * 2);
          ctx.arc(px + 30 - pulse * 5, py + 29, 5, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }

        if (t === TILE.FOUNDATION) {
          ctx.fillStyle = '#334155';
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          ctx.fillStyle = '#475569';
          ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, 8);
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 2;
          ctx.strokeRect(px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2);
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(px + 4, py + 16, TILE_SIZE - 8, 4);
          ctx.fillRect(px + 4, py + 28, TILE_SIZE - 8, 4);
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(px + 5, py + 5, 3, 3);
          ctx.fillRect(px + TILE_SIZE - 8, py + 5, 3, 3);
          continue;
        }

        if (t === TILE.BEDROCK) {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 2;
          ctx.strokeRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          ctx.fillStyle = '#475569';
          ctx.fillRect(px + 6, py + 6, 4, 4);
          ctx.fillRect(px + TILE_SIZE - 10, py + TILE_SIZE - 10, 4, 4);
          continue;
        }

        if (t === TILE.HELLSTONE) {
          ctx.fillStyle = '#2d080e';
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          ctx.strokeStyle = '#7f1d1d';
          ctx.lineWidth = 2;
          ctx.strokeRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
          ctx.beginPath();
          ctx.moveTo(px + 6, py + 12);
          ctx.lineTo(px + 24, py + 22);
          ctx.lineTo(px + 38, py + 34);
          ctx.stroke();
        }
      }
    }
  }

  _drawBoulderShape(ctx, px, py, highlight = false) {
    ctx.fillStyle = highlight ? '#94a3b8' : '#64748b';
    ctx.beginPath();
    ctx.moveTo(px + 8, py + 4);
    ctx.lineTo(px + 34, py + 6);
    ctx.lineTo(px + 40, py + 20);
    ctx.lineTo(px + 36, py + 38);
    ctx.lineTo(px + 12, py + 40);
    ctx.lineTo(px + 4, py + 24);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(px + 10, py + 8);
    ctx.lineTo(px + 30, py + 9);
    ctx.lineTo(px + 22, py + 20);
    ctx.lineTo(px + 8, py + 20);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = highlight ? '#fbbf24' : '#334155';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  _drawFallingBoulders(ctx, game) {
    for (const b of game.fallingBoulders) {
      if (!b.falling) continue;
      this._drawBoulderShape(ctx, b.x - TILE_SIZE / 2, b.y - TILE_SIZE / 2, true);
    }
  }

  _drawStructures(ctx, game, startCol, endCol, startRow, endRow) {
    const t = game.elapsedTime;
    const world = game.world;
    const scanEndRow = Math.min(WORLD_ROWS - 1, endRow + 21);

    for (let r = startRow; r <= scanEndRow; r++) {
      for (let c = startCol; c <= endCol; c++) {
        const s = world.getStructure(c, r);
        if (!s) continue;
        const px = c * TILE_SIZE;
        const py = r * TILE_SIZE;

        if (s === 'updraft') {
          // Cyan updraft jet base ring
          ctx.fillStyle = 'rgba(6, 182, 212, 0.25)';
          ctx.fillRect(px + 4, py + TILE_SIZE - 12, TILE_SIZE - 8, 10);
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 2;
          ctx.strokeRect(px + 5, py + TILE_SIZE - 11, TILE_SIZE - 10, 8);

          // Animated upward airflow chevrons up to 20 open tiles (250 ft) above!
          for (let dr = 0; dr <= 20; dr++) {
            const airRow = r - dr;
            if (airRow < 0) break;
            if (dr > 0 && isSolidTile(world.get(c, airRow))) break;
            if (airRow < startRow - 1 || airRow > endRow + 1) continue;
            const ay = airRow * TILE_SIZE + TILE_SIZE - ((t * 85 + dr * 19) % TILE_SIZE);
            ctx.strokeStyle = `rgba(34, 211, 238, ${(0.5 - dr * 0.018).toFixed(2)})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(px + 12, ay + 6);
            ctx.lineTo(px + TILE_SIZE / 2, ay);
            ctx.lineTo(px + TILE_SIZE - 12, ay + 6);
            ctx.stroke();
          }
        } else if (s === 'piton') {
          // One-way steel rest platform beam at top of tile
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(px + 2, py + 5, TILE_SIZE - 4, 7);
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(px + 4, py + 6, TILE_SIZE - 8, 2);
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(px + 2, py + 5, TILE_SIZE - 4, 7);
        }
      }
    }
  }

  _drawMagmaVentJets(ctx, game, startCol, endCol, startRow, endRow) {
    const world = game.world;
    const scanEnd = Math.min(WORLD_ROWS - 1, endRow + 3);
    for (let r = startRow; r <= scanEnd; r++) {
      for (let c = startCol; c <= endCol; c++) {
        if (world.get(c, r) !== TILE.MAGMA_VENT) continue;
        const st = game.getMagmaVentState(c, r);
        if (st === 'dormant') continue;
        const px = c * TILE_SIZE;
        const py = r * TILE_SIZE;

        if (st === 'warning') {
          ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
          ctx.fillRect(px + 12, py - 18, 20, 18);
        } else if (st === 'active') {
          const jetH = TILE_SIZE * 2;
          const grad = ctx.createLinearGradient(px, py, px, py - jetH);
          grad.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
          grad.addColorStop(0.5, 'rgba(249, 115, 22, 0.85)');
          grad.addColorStop(1, 'rgba(239, 68, 68, 0.15)');
          ctx.fillStyle = grad;
          ctx.fillRect(px + 10, py - jetH, 24, jetH);
        }
      }
    }
  }

  _drawSurgeZone(ctx, surge, time) {
    const x = (surge.col - surge.radius) * TILE_SIZE;
    const y = (surge.row - surge.radius) * TILE_SIZE;
    const size = (surge.radius * 2 + 1) * TILE_SIZE;
    const pulse = 0.35 + 0.35 * Math.sin(time * 8);
    ctx.strokeStyle = `rgba(253, 224, 71, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(x, y, size, size);
    ctx.setLineDash([]);
  }

  _drawScannerOverlay(ctx, game) {
    const pc = Math.floor(game.player.x / TILE_SIZE);
    const pr = Math.floor(game.player.y / TILE_SIZE);
    const t = game.elapsedTime;
    const pulse = 0.45 + 0.35 * Math.sin(t * 5);

    for (let dr = -4; dr <= 4; dr++) {
      for (let dc = -4; dc <= 4; dc++) {
        if (Math.hypot(dc, dr) > 4.2) continue;
        const c = pc + dc;
        const r = pr + dr;
        const tile = game.world.get(c, r);
        let ringColor = null;
        if (tile === TILE.GAS) ringColor = '#a3e635';
        else if (tile === TILE.GEODE) ringColor = '#e879f9';
        else if (tile === TILE.UNSTABLE_ORE) ringColor = '#fde047';
        else if (tile === TILE.CORE_RELIC) ringColor = '#38bdf8';
        else if (tile >= TILE.EMERALD && tile <= TILE.AMAZONITE) ringColor = '#67e8f9';

        if (ringColor) {
          ctx.strokeStyle = ringColor;
          ctx.globalAlpha = pulse;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc((c + 0.5) * TILE_SIZE, (r + 0.5) * TILE_SIZE, 17, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
    }
  }

  _drawDrones(ctx, game) {
    for (const d of game.drones) {
      if (Math.abs(d.y - game.camera.y) > 700) continue;
      if (d.telegraph > 0) {
        ctx.strokeStyle = `rgba(239, 68, 68, ${(0.35 + d.telegraph * 0.65).toFixed(2)})`;
        ctx.lineWidth = 1.5 + d.telegraph * 1.5;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + Math.cos(d.aimAngle) * 180, d.y + Math.sin(d.aimAngle) * 180);
        ctx.stroke();
      }
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = d.telegraph > 0 ? '#fef08a' : '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const pr of game.droneProjectiles) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawGeodeSprite(ctx, px, py, time) {
    const cx = px + TILE_SIZE / 2;
    const cy = py + TILE_SIZE / 2;
    const glow = 0.35 + 0.25 * Math.sin(time * 4);
    ctx.fillStyle = `rgba(192, 132, 252, ${glow.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(cx, cy, 17, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#4c1d95';
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f5d0fe';
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy - 4);
    ctx.lineTo(cx, cy - 9);
    ctx.lineTo(cx + 6, cy - 2);
    ctx.lineTo(cx + 1, cy + 7);
    ctx.lineTo(cx - 6, cy + 3);
    ctx.closePath();
    ctx.fill();
  }

  _drawUnstableSprite(ctx, px, py, time) {
    const cx = px + TILE_SIZE / 2;
    const cy = py + TILE_SIZE / 2;
    const pulse = 0.5 + 0.5 * Math.sin(time * 9);
    ctx.fillStyle = `rgba(253, 224, 71, ${(0.25 + pulse * 0.4).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pulse > 0.5 ? '#fde047' : '#22d3ee';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 14);
    ctx.lineTo(cx + 12, cy);
    ctx.lineTo(cx, cy + 14);
    ctx.lineTo(cx - 12, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  _drawCoreRelicSprite(ctx, px, py, time) {
    const cx = px + TILE_SIZE / 2;
    const cy = py + TILE_SIZE / 2;
    const pulse = 0.5 + 0.5 * Math.sin(time * 4);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 13 + pulse * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(cx - 4, cy - 9, 8, 18);
  }

  _drawMineralSprite(ctx, px, py, m, time, hash) {
    const cx = px + TILE_SIZE / 2;
    const cy = py + TILE_SIZE / 2;

    if (m.glow) {
      const pulse = 0.2 + 0.14 * Math.sin(time * 3.5 + hash);
      ctx.fillStyle = m.glow;
      ctx.globalAlpha = pulse;
      ctx.beginPath();
      ctx.arc(cx, cy, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = m.color;
    ctx.strokeStyle = '#1f120d';
    ctx.lineWidth = 1.5;

    if (m.shape === 'chunk' || m.shape === 'nugget') {
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy - 3);
      ctx.lineTo(cx - 5, cy - 11);
      ctx.lineTo(cx + 8, cy - 9);
      ctx.lineTo(cx + 13, cy + 2);
      ctx.lineTo(cx + 5, cy + 12);
      ctx.lineTo(cx - 9, cy + 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = m.accent;
      ctx.beginPath();
      ctx.arc(cx - 3, cy - 4, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (m.shape === 'bar') {
      ctx.fillRect(cx - 12, cy - 7, 24, 14);
      ctx.strokeRect(cx - 12, cy - 7, 24, 14);
      ctx.fillStyle = m.accent;
      ctx.fillRect(cx - 9, cy - 4, 18, 4);
    } else if (m.shape === 'crystal') {
      ctx.beginPath();
      ctx.moveTo(cx, cy - 15);
      ctx.lineTo(cx + 7, cy - 3);
      ctx.lineTo(cx + 13, cy + 8);
      ctx.lineTo(cx, cy + 13);
      ctx.lineTo(cx - 13, cy + 7);
      ctx.lineTo(cx - 7, cy - 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = m.accent;
      ctx.fillRect(cx - 2, cy - 10, 4, 14);
    } else {
      ctx.beginPath();
      ctx.moveTo(cx, cy - 14);
      ctx.lineTo(cx + 13, cy - 2);
      ctx.lineTo(cx, cy + 14);
      ctx.lineTo(cx - 13, cy - 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = m.accent;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 10);
      ctx.lineTo(cx + 6, cy - 2);
      ctx.lineTo(cx, cy + 2);
      ctx.lineTo(cx - 6, cy - 2);
      ctx.closePath();
      ctx.fill();
    }
  }

  _drawArtifactSprite(ctx, px, py, a, time) {
    const cx = px + TILE_SIZE / 2;
    const cy = py + TILE_SIZE / 2;
    const sparkle = 0.35 + 0.35 * Math.sin(time * 5);

    ctx.fillStyle = `rgba(253, 224, 71, ${sparkle.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(cx, cy, 17, 0, Math.PI * 2);
    ctx.fill();

    if (a.id === TILE.DINO_BONES) {
      ctx.strokeStyle = a.color;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy - 8);
      ctx.lineTo(cx + 10, cy + 8);
      ctx.moveTo(cx - 10, cy + 8);
      ctx.lineTo(cx + 10, cy - 8);
      ctx.stroke();
    } else if (a.id === TILE.TREASURE_CHEST) {
      ctx.fillStyle = a.color;
      ctx.fillRect(cx - 12, cy - 9, 24, 18);
      ctx.strokeStyle = a.accent;
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - 12, cy - 9, 24, 18);
      ctx.fillStyle = a.accent;
      ctx.fillRect(cx - 3, cy - 2, 6, 5);
    } else if (a.id === TILE.MARTIAN_SKELETON) {
      ctx.fillStyle = a.color;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 2, 10, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(cx - 4, cy - 2, 3, 4, 0.25, 0, Math.PI * 2);
      ctx.ellipse(cx + 4, cy - 2, 3, 4, -0.25, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = a.color;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? 14 : 6;
        const x = cx + Math.cos(ang) * rad;
        const y = cy + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    }
  }

  _drawPod(ctx, game) {
    const p = game.player;
    const hullColor = game.getHullColor();
    const drillColor = game.getDrillColor();

    ctx.save();
    ctx.translate(p.x, p.y);

    if (p.thrusting && !p.drilling) {
      const fLen = (p.inUpdraft ? 18 : 12) + Math.random() * 11;
      ctx.fillStyle = p.inUpdraft ? '#06b6d4' : '#f97316';
      ctx.beginPath();
      ctx.moveTo(-10, 14);
      ctx.lineTo(-5, 14 + fLen);
      ctx.lineTo(0, 14);
      ctx.moveTo(0, 14);
      ctx.lineTo(5, 14 + fLen);
      ctx.lineTo(10, 14);
      ctx.fill();
      ctx.fillStyle = p.inUpdraft ? '#cffafe' : '#fef08a';
      ctx.beginPath();
      ctx.moveTo(-8, 14);
      ctx.lineTo(-5, 14 + fLen * 0.6);
      ctx.lineTo(-2, 14);
      ctx.moveTo(2, 14);
      ctx.lineTo(5, 14 + fLen * 0.6);
      ctx.lineTo(8, 14);
      ctx.fill();
    }

    ctx.save();
    const wobble = p.drilling ? Math.sin(p.spinPhase) * 1.8 : 0;
    if (p.drillAngle === 'down') {
      ctx.translate(0, 14);
      this._drawDrillCone(ctx, drillColor, wobble);
    } else if (p.drillAngle === 'right') {
      ctx.translate(15, 2);
      ctx.rotate(-Math.PI / 2);
      this._drawDrillCone(ctx, drillColor, wobble);
    } else if (p.drillAngle === 'left') {
      ctx.translate(-15, 2);
      ctx.rotate(Math.PI / 2);
      this._drawDrillCone(ctx, drillColor, wobble);
    }
    ctx.restore();

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-16, -2, 5, 17);
    ctx.fillRect(11, -2, 5, 17);

    ctx.fillStyle = hullColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    this._roundRect(ctx, -13, -15, 26, 29, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(-10, -13, 20, 5);

    ctx.fillStyle = '#0ea5e9';
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    this._roundRect(ctx, -8, -8, 16, 12, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(-6, -6, 5, 3);

    if (game.upgrades.hull >= 6) {
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawDrillCone(ctx, color, wobble) {
    ctx.fillStyle = color;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.lineTo(9, 0);
    ctx.lineTo(wobble, 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.beginPath();
    ctx.moveTo(-6, 4);
    ctx.lineTo(5, 6);
    ctx.moveTo(-3, 8);
    ctx.lineTo(3, 10);
    ctx.stroke();
  }

  _drawBoss(ctx, boss, time) {
    ctx.save();
    ctx.translate(boss.x, boss.y);

    const flash = boss.hitFlash > 0;
    const pulse = Math.sin(time * 6) * 4;

    if (boss.phase === 1) {
      ctx.fillStyle = flash ? '#ffffff' : '#334155';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3;
      this._roundRect(ctx, -32, -32, 64, 62, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-20, 4, 40, 22);
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(0, 5);
      ctx.lineTo(6, 15);
      ctx.lineTo(0, 26);
      ctx.lineTo(-6, 15);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-22, -16, 44, 10);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-14, -14, 8, 6);
      ctx.fillRect(6, -14, 8, 6);
    } else {
      const auraGrad = ctx.createRadialGradient(0, 0, boss.radius * 0.5, 0, 0, boss.radius * 1.9);
      auraGrad.addColorStop(0, 'rgba(239, 68, 68, 0.45)');
      auraGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(0, 0, boss.radius * 1.9, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = flash ? '#fca5a5' : '#991b1b';
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-22, -6);
      ctx.lineTo(-76, -34 + pulse);
      ctx.lineTo(-64, 4);
      ctx.lineTo(-72, 26);
      ctx.lineTo(-42, 16);
      ctx.lineTo(-22, 24);
      ctx.closePath();
      ctx.moveTo(22, -6);
      ctx.lineTo(76, -34 + pulse);
      ctx.lineTo(64, 4);
      ctx.lineTo(72, 26);
      ctx.lineTo(42, 16);
      ctx.lineTo(22, 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = flash ? '#f87171' : '#5b0e14';
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -boss.radius);
      ctx.lineTo(boss.radius * 0.88, -boss.radius * 0.35);
      ctx.lineTo(boss.radius * 0.72, boss.radius * 0.75);
      ctx.lineTo(0, boss.radius * 1.05);
      ctx.lineTo(-boss.radius * 0.72, boss.radius * 0.75);
      ctx.lineTo(-boss.radius * 0.88, -boss.radius * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#18181b';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-18, -28);
      ctx.lineTo(-42, -60);
      ctx.lineTo(-26, -24);
      ctx.lineTo(-6, -36);
      ctx.closePath();
      ctx.moveTo(18, -28);
      ctx.lineTo(42, -60);
      ctx.lineTo(26, -24);
      ctx.lineTo(6, -36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(-24, -14);
      ctx.lineTo(-7, -6);
      ctx.lineTo(-20, -2);
      ctx.closePath();
      ctx.moveTo(24, -14);
      ctx.lineTo(7, -6);
      ctx.lineTo(20, -2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#090507';
      ctx.fillRect(-20, 10, 40, 14);
      ctx.fillStyle = '#fef3c7';
      for (let fx = -16; fx <= 12; fx += 8) {
        ctx.beginPath();
        ctx.moveTo(fx, 10);
        ctx.lineTo(fx + 3, 18);
        ctx.lineTo(fx + 6, 10);
        ctx.closePath();
        ctx.fill();
      }
    }

    const barW = 92;
    const pct = Math.max(0, boss.hp / boss.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(-barW / 2, -boss.radius - 24, barW, 10);
    ctx.fillStyle = boss.phase === 1 ? '#f97316' : '#ef4444';
    ctx.fillRect(-barW / 2 + 1, -boss.radius - 23, (barW - 2) * pct, 8);

    ctx.restore();

    for (const pr of boss.projectiles) {
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.radius * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawParticles(ctx, particles) {
    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  _drawFloatingTexts(ctx, texts) {
    ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    for (const ft of texts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#000000';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
  }

  _drawDepthIndicator(ctx, game) {
    const x = this.width - 14;
    const topY = 92;
    const barH = Math.min(190, this.height * 0.32);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.fillRect(x - 3, topY, 6, barH);

    const bedrockFrac = BEDROCK_ROW / WORLD_ROWS;
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(x - 4, topY + bedrockFrac * barH, 8, 2);

    const rowFrac = Math.max(0, Math.min(1, game.player.y / (WORLD_ROWS * TILE_SIZE)));
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(x, topY + rowFrac * barH, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawMiniMap(ctx, game) {
    const cell = 3;
    const w = WORLD_COLS * cell;
    const rowsVisible = 56;
    const h = rowsVisible * cell;
    const x0 = this.width - w - 26;
    const y0 = 92;

    const pCol = Math.floor(game.player.x / TILE_SIZE);
    const pRow = Math.max(0, Math.floor(game.player.y / TILE_SIZE));
    const startR = Math.max(0, Math.min(WORLD_ROWS - rowsVisible, pRow - Math.floor(rowsVisible * 0.45)));

    ctx.fillStyle = 'rgba(10, 14, 22, 0.85)';
    ctx.fillRect(x0 - 4, y0 - 4, w + 8, h + 8);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x0 - 4, y0 - 4, w + 8, h + 8);

    for (let dr = 0; dr < rowsVisible; dr++) {
      const r = startR + dr;
      for (let c = 0; c < WORLD_COLS; c++) {
        const s = game.world.getStructure(c, r);
        const t = game.world.get(c, r);
        if (s === 'updraft') {
          ctx.fillStyle = '#22d3ee';
        } else if (s === 'piton') {
          ctx.fillStyle = '#e2e8f0';
        } else if (t === TILE.EMPTY) {
          ctx.fillStyle = '#0f172a';
        } else if (t === TILE.LAVA || t === TILE.MAGMA_VENT) {
          ctx.fillStyle = '#ea580c';
        } else if (t === TILE.GEODE) {
          ctx.fillStyle = '#e879f9';
        } else if (t === TILE.UNSTABLE_ORE) {
          ctx.fillStyle = '#fde047';
        } else if (t === TILE.CORE_RELIC) {
          ctx.fillStyle = '#38bdf8';
        } else {
          ctx.fillStyle = '#472a20';
        }
        ctx.fillRect(x0 + c * cell, y0 + dr * cell, cell, cell);
      }
    }

    // Player indicator dot
    const py = y0 + Math.max(0, Math.min(rowsVisible - 1, pRow - startR)) * cell;
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(x0 + pCol * cell - 1, py - 1, cell + 2, cell + 2);
  }

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}
