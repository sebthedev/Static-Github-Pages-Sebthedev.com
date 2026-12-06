import {
  WORLD_COLS,
  WORLD_ROWS,
  BEDROCK_ROW,
  HELL_START_ROW,
  TILE_SIZE,
  FEET_PER_TILE,
  TILE,
  MINERALS,
  ARTIFACTS,
  UPGRADES,
  CONSUMABLES,
  BUILDINGS,
  FUEL_PRICE_PER_LITER,
  REPAIR_PRICE_PER_HP,
  TRANSMISSIONS,
  BOSS_TRANSMISSIONS,
  isMineralTile,
  isArtifactTile,
  isSolidTile,
  isBuildingFoundation,
  formatMoney,
} from './constants.js';
import { World } from './world.js';
import { NatasBoss } from './boss.js';
import { saveGame, loadGame, clearSavedGame } from './save.js';

const GRAVITY = 350;          // px/s^2 downward Martian gravity
const MAX_FALL_SPEED = 375;   // capped terminal velocity px/s for readable mobile descents
const SAFE_LAND_SPEED = 265;  // landing faster than this causes hull fall damage
const POD_HALF_W = 15;
const POD_HALF_H = 16;

export class MotherloadGame {
  constructor(sound, onUiEvent) {
    this.sound = sound;
    this.onUiEvent = onUiEvent;
    this.world = new World();
    this.boss = new NatasBoss();

    this.paused = false;
    this.activeModal = null;
    this.gameOver = false;
    this.gameOverReason = '';
    this.victory = false;
    this.inHell = false;
    this.altimeterGlitch = false;
    this.hullGlitchTimer = 0;

    this.particles = [];
    this.floatingTexts = [];
    this.shake = 0;
    this.quakeTimer = 85;
    this.fuelEmptyCountdown = 0;
    this.lastSurfaceSaveAt = 0;
    this.nearBuilding = null;
    this.elapsedTime = 0;
    this.clankCooldown = 0;

    this.initFreshState();
  }

  initFreshState(seed = Math.floor(Math.random() * 2147483647)) {
    this.world = new World(seed);
    this.boss.reset();
    this.paused = false;
    this.activeModal = null;
    this.gameOver = false;
    this.gameOverReason = '';
    this.victory = false;
    this.inHell = false;
    this.altimeterGlitch = false;
    this.hullGlitchTimer = 0;
    this.particles = [];
    this.floatingTexts = [];
    this.shake = 0;
    this.quakeTimer = 95;
    this.fuelEmptyCountdown = 0;
    this.elapsedTime = 0;

    this.cash = 100; // Small starter balance so player can immediately refuel if needed
    this.score = 0;
    this.maxDepthFt = 0;
    this.mineralsSoldCount = 0;

    this.upgrades = {
      drill: 0,
      hull: 0,
      engine: 0,
      fuel: 0,
      radiator: 0,
      cargo: 0,
    };

    this.cargo = []; // array of mineral tile IDs
    this.items = {
      reserveFuel: 0,
      nanobots: 0,
      dynamite: 0,
      plasticExplosives: 0,
      quantumTeleporter: 0,
      matterTransmitter: 0,
    };

    this.seenTransmissions = new Set();

    // Spawn on surface near center-left (between Fuel Station and Mineral Processor)
    this.player = {
      x: 16.5 * TILE_SIZE,
      y: -POD_HALF_H,
      vx: 0,
      vy: 0,
      onGround: true,
      groundedTime: 0.25,
      drillIntentDir: null,
      drillIntentTimer: 0,
      drillChainDir: null,
      facing: 1, // 1 right, -1 left
      drillAngle: 'down', // 'down' | 'left' | 'right'
      thrusting: false,
      fuel: this.getMaxFuel(),
      hull: this.getMaxHull(),
      invulnTimer: 0,
      drilling: null, // { startX, startY, targetX, targetY, col, row, dir, progress, duration }
      spinPhase: 0,
    };

    this.camera = {
      x: this.player.x,
      y: this.player.y + 80,
    };
  }

  startNewGame() {
    clearSavedGame();
    this.initFreshState();
    this.persistState();
    this.triggerTransmissionById('welcome');
  }

  tryLoadSavedGame() {
    const saved = loadGame();
    if (!saved) return false;
    try {
      this.initFreshState(saved.seed);
      this.world.applyDiffs(saved.worldDiffs || []);
      this.cash = saved.cash ?? 100;
      this.score = saved.score ?? 0;
      this.maxDepthFt = saved.maxDepthFt ?? 0;
      this.mineralsSoldCount = saved.mineralsSoldCount ?? 0;
      this.upgrades = { ...this.upgrades, ...(saved.upgrades || {}) };
      this.cargo = Array.isArray(saved.cargo) ? [...saved.cargo] : [];
      this.items = { ...this.items, ...(saved.items || {}) };
      this.seenTransmissions = new Set(saved.seenTransmissions || []);
      this.victory = Boolean(saved.victory);
      this.boss.defeated = Boolean(saved.bossDefeated);

      const p = saved.player || {};
      this.player.x = typeof p.x === 'number' ? p.x : 16.5 * TILE_SIZE;
      this.player.y = typeof p.y === 'number' ? p.y : -POD_HALF_H;
      // If a saved pod happened to sit inside a newly restored shop foundation cell, lift safely onto the pad
      const savedCol = Math.floor(this.player.x / TILE_SIZE);
      const savedRow = Math.floor(this.player.y / TILE_SIZE);
      if (savedRow === 0 && this.world.get(savedCol, 0) === TILE.FOUNDATION) {
        this.player.y = -POD_HALF_H - 0.01;
      }
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.fuel = Math.min(this.getMaxFuel(), p.fuel ?? this.getMaxFuel());
      this.player.hull = Math.min(this.getMaxHull(), p.hull ?? this.getMaxHull());
      this.player.drilling = null;

      this.camera.x = this.player.x;
      this.camera.y = this.player.y + 40;
      return true;
    } catch (err) {
      console.warn('Corrupt save, falling back to fresh game:', err);
      return false;
    }
  }

  persistState() {
    return saveGame({
      seed: this.world.seed,
      worldDiffs: this.world.serializeDiffs(),
      cash: this.cash,
      score: this.score,
      maxDepthFt: this.maxDepthFt,
      mineralsSoldCount: this.mineralsSoldCount,
      upgrades: this.upgrades,
      cargo: this.cargo,
      items: this.items,
      seenTransmissions: Array.from(this.seenTransmissions),
      victory: this.victory,
      bossDefeated: this.boss.defeated,
      player: {
        x: this.player.x,
        y: this.player.y,
        fuel: this.player.fuel,
        hull: this.player.hull,
      },
    });
  }

  // ---- Computed Specs ----
  getDrillSpeed() {
    return UPGRADES.drill.tiers[this.upgrades.drill].value;
  }

  getDrillColor() {
    return UPGRADES.drill.tiers[this.upgrades.drill].color;
  }

  getMaxHull() {
    return UPGRADES.hull.tiers[this.upgrades.hull].value;
  }

  getHullColor() {
    return UPGRADES.hull.tiers[this.upgrades.hull].color;
  }

  getEngineHP() {
    return UPGRADES.engine.tiers[this.upgrades.engine].value;
  }

  getMaxFuel() {
    return UPGRADES.fuel.tiers[this.upgrades.fuel].value;
  }

  getRadiatorPct() {
    return UPGRADES.radiator.tiers[this.upgrades.radiator].value;
  }

  getMaxCargo() {
    return UPGRADES.cargo.tiers[this.upgrades.cargo].value;
  }

  getCargoWeightKg() {
    let w = 0;
    for (const id of this.cargo) {
      const m = MINERALS[id];
      if (m) w += m.weight;
    }
    return w;
  }

  getCargoValue() {
    let total = 0;
    for (const id of this.cargo) {
      const m = MINERALS[id];
      if (m) total += m.value;
    }
    return total;
  }

  getDepthFeet() {
    const raw = Math.floor((this.player.y / TILE_SIZE) * FEET_PER_TILE);
    return Math.max(0, raw);
  }

  getDisplayDepth() {
    if (this.inHell) return '-66,666 ft';
    if (this.altimeterGlitch) {
      const glitchVal = Math.floor(1000 + Math.random() * 89999);
      return `-${glitchVal.toLocaleString()} ft`;
    }
    const d = this.getDepthFeet();
    return d === 0 ? 'SURFACE' : `-${d.toLocaleString()} ft`;
  }

  isOnSurface() {
    return this.player.y <= 4;
  }

  // ---- Main Simulation Tick ----
  step(dt, input) {
    dt = Math.min(dt, 0.05);
    this.elapsedTime += dt;

    // Decay particles and floating text even during minor transitions
    this._updateParticles(dt);
    this._updateFloatingTexts(dt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 28);
    if (this.clankCooldown > 0) this.clankCooldown = Math.max(0, this.clankCooldown - dt);
    if (this.hullGlitchTimer > 0) this.hullGlitchTimer = Math.max(0, this.hullGlitchTimer - dt);

    if (this.paused || this.activeModal || this.gameOver) {
      this.sound.setContinuous(0, 0);
      return;
    }

    const p = this.player;
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);

    const depthFt = this.getDepthFeet();
    if (depthFt > this.maxDepthFt) this.maxDepthFt = depthFt;

    // Altimeter malfunction past 5,812 ft & Hell chamber detection
    const playerRow = Math.floor(p.y / TILE_SIZE);
    if (playerRow >= HELL_START_ROW) {
      if (!this.inHell) {
        this.inHell = true;
        if (!this.boss.defeated && !this.boss.active) {
          this.boss.start();
          this.emitTransmission(BOSS_TRANSMISSIONS.intro);
        }
      }
    } else {
      this.inHell = false;
      this.altimeterGlitch = depthFt >= 5812;
    }

    // Check depth story transmissions
    this._checkDepthTransmissions(depthFt);

    // Check periodic Marsquakes (starts after 1,000 ft or 100,000 score)
    if ((this.maxDepthFt >= 1000 || this.score >= 100000) && depthFt > 200 && !this.inHell) {
      this.quakeTimer -= dt;
      if (this.quakeTimer <= 0) {
        this.quakeTimer = 95 + Math.random() * 55;
        this._triggerMarsquake();
      }
    }

    // Handle active drilling animation OR free movement/flight
    if (p.drilling) {
      this._stepDrilling(dt);
    } else {
      this._stepMovement(dt, input);
    }

    // Fuel checks & low-fuel warning
    const fuelPct = p.fuel / this.getMaxFuel();
    if (p.fuel <= 0 && !this.isOnSurface()) {
      this.fuelEmptyCountdown += dt;
      this.sound.playWarningBeep();
      if (this.fuelEmptyCountdown >= 5.0) {
        this.triggerGameOver('Your mining pod ran out of fuel deep beneath Mars and self-destructed.');
        return;
      }
    } else {
      this.fuelEmptyCountdown = 0;
      if (fuelPct <= 0.18 && !this.isOnSurface()) {
        this.sound.playWarningBeep();
      }
    }

    // Detect surface buildings
    this.nearBuilding = null;
    if (this.isOnSurface() && p.onGround && !p.drilling) {
      const col = p.x / TILE_SIZE;
      for (const b of BUILDINGS) {
        if (col >= b.colStart && col <= b.colEnd + 1) {
          this.nearBuilding = b;
          break;
        }
      }
      // Auto-save occasionally upon returning to surface
      if (this.elapsedTime - this.lastSurfaceSaveAt > 6) {
        this.lastSurfaceSaveAt = this.elapsedTime;
        this.persistState();
      }
      // Pressing Up on a building opens it (classic Motherload!)
      if (this.nearBuilding && input.openBuilding) {
        this.openBuilding(this.nearBuilding.id);
      }
    }

    // Update boss if active in Hell
    if (this.inHell && this.boss.active) {
      this.boss.update(dt, p, this);
    }

    // Smooth camera follow
    const camTargetX = p.x;
    const camTargetY = p.y + (this.isOnSurface() ? -35 : 24);
    this.camera.x += (camTargetX - this.camera.x) * Math.min(1, dt * 8.5);
    this.camera.y += (camTargetY - this.camera.y) * Math.min(1, dt * 8.5);

    // Continuous audio modulation
    this.sound.setContinuous(p.thrusting ? 1 : 0, p.drilling ? 1 : 0);
  }

  _stepMovement(dt, input) {
    const p = this.player;
    const engineHP = this.getEngineHP();
    const cargoWeight = this.getCargoWeightKg();
    // Weight factor slows upward thrust & horizontal zip when loaded with heavy gems
    const massRatio = 1 + cargoWeight / 650;
    const engineScale = engineHP / 150; // 1.0 (Stock) -> 1.4 (V16 Jag)

    const hasFuel = p.fuel > 0;
    const horizInput = Math.max(-1, Math.min(1, input.x || 0));
    const thrustInput = Boolean(input.up) && hasFuel;
    const downInput = Boolean(input.down);

    p.thrusting = thrustInput;
    if (Math.abs(horizInput) > 0.12) {
      p.facing = horizInput > 0 ? 1 : -1;
      p.drillAngle = horizInput > 0 ? 'right' : 'left';
    } else if (downInput) {
      p.drillAngle = 'down';
    }

    // Horizontal acceleration
    const moveAccel = (p.onGround ? 640 : 420) * engineScale / Math.sqrt(massRatio);
    const maxVx = (175 + (engineHP - 150) * 1.45) / Math.pow(massRatio, 0.35);

    if (Math.abs(horizInput) > 0.08 && (hasFuel || this.isOnSurface())) {
      p.vx += horizInput * moveAccel * dt;
      if (Math.abs(p.vx) > maxVx) p.vx = Math.sign(p.vx) * maxVx;
    } else {
      // Friction / air drag
      const drag = p.onGround ? 12.0 : 3.2;
      p.vx *= Math.max(0, 1 - drag * dt);
      if (Math.abs(p.vx) < 4) p.vx = 0;
    }

    // Vertical forces: Gravity + Upward Thruster
    if (thrustInput) {
      const liftAccel = (600 * engineScale) / Math.pow(massRatio, 0.42);
      p.vy -= liftAccel * dt;
      const maxRiseSpeed = -(210 + (engineHP - 150) * 1.9) / Math.pow(massRatio, 0.32);
      if (p.vy < maxRiseSpeed) p.vy = maxRiseSpeed;
      p.onGround = false;

      // Thruster flame particles
      if (Math.random() < 0.85) {
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 14,
          y: p.y + POD_HALF_H + 2,
          vx: (Math.random() - 0.5) * 40 - p.vx * 0.15,
          vy: 110 + Math.random() * 80,
          life: 0.22 + Math.random() * 0.12,
          maxLife: 0.34,
          size: 3 + Math.random() * 3,
          color: Math.random() < 0.5 ? '#fb923c' : '#fde047',
        });
      }
    }

    p.vy += GRAVITY * dt;
    if (p.vy > MAX_FALL_SPEED) p.vy = MAX_FALL_SPEED;

    // Fuel consumption (no burn while parked on surface)
    if (!this.isOnSurface() && p.fuel > 0) {
      const idleBurn = 0.032;
      // Reduced flying fuel burn by 25% (0.42 -> 0.315) for smoother deep-mining runs
      const thrustBurn = thrustInput ? (0.315 * Math.pow(massRatio, 0.35)) : 0;
      const driveBurn = Math.abs(horizInput) > 0.1 ? 0.11 : 0;
      p.fuel = Math.max(0, p.fuel - (idleBurn + thrustBurn + driveBurn) * dt);
    }

    // ---- Move & Resolve X ----
    const prevVy = p.vy;
    let nextX = p.x + p.vx * dt;
    const minWorldX = POD_HALF_W + 2;
    const maxWorldX = WORLD_COLS * TILE_SIZE - POD_HALF_W - 2;
    if (nextX < minWorldX) {
      nextX = minWorldX;
      p.vx = 0;
    } else if (nextX > maxWorldX) {
      nextX = maxWorldX;
      p.vx = 0;
    }

    let hitSideTile = null;
    if (p.vx !== 0) {
      const dir = Math.sign(p.vx);
      const probeX = nextX + dir * POD_HALF_W;
      const col = Math.floor(probeX / TILE_SIZE);
      const topRow = Math.floor((p.y - POD_HALF_H + 5) / TILE_SIZE);
      const botRow = Math.floor((p.y + POD_HALF_H - 5) / TILE_SIZE);

      for (let r = topRow; r <= botRow; r++) {
        if (r >= 0 && isSolidTile(this.world.get(col, r))) {
          if (dir > 0) {
            nextX = col * TILE_SIZE - POD_HALF_W - 0.01;
          } else {
            nextX = (col + 1) * TILE_SIZE + POD_HALF_W + 0.01;
          }
          p.vx = 0;
          hitSideTile = { col, row: Math.floor(p.y / TILE_SIZE), dir };
          break;
        }
      }
    }
    p.x = nextX;

    // ---- Move & Resolve Y ----
    let nextY = p.y + p.vy * dt;
    const minWorldY = -4.5 * TILE_SIZE; // Martian sky ceiling
    if (nextY < minWorldY) {
      nextY = minWorldY;
      p.vy = 0;
    }

    const leftCol = Math.floor((p.x - POD_HALF_W + 5) / TILE_SIZE);
    const rightCol = Math.floor((p.x + POD_HALF_W - 5) / TILE_SIZE);
    p.onGround = false;

    if (p.vy > 0) {
      // Moving down: check floor
      const botRow = Math.floor((nextY + POD_HALF_H) / TILE_SIZE);
      let blocked = false;
      for (let c = leftCol; c <= rightCol; c++) {
        if (botRow >= 0 && isSolidTile(this.world.get(c, botRow))) {
          blocked = true;
          break;
        }
      }
      if (blocked) {
        nextY = botRow * TILE_SIZE - POD_HALF_H - 0.01;
        // Fall damage check!
        if (prevVy > SAFE_LAND_SPEED) {
          const excess = prevVy - SAFE_LAND_SPEED;
          const dmg = Math.max(1, Math.round(Math.pow(excess / 42, 1.45) * 2.2));
          this.damagePlayer(dmg, `Hard Landing (-${dmg} HP)`, false);
        }
        p.vy = 0;
        p.onGround = true;
      }
    } else if (p.vy < 0) {
      // Moving up: NEVER drill upward (iconic Motherload rule)
      const topRow = Math.floor((nextY - POD_HALF_H) / TILE_SIZE);
      let blocked = false;
      for (let c = leftCol; c <= rightCol; c++) {
        if (topRow >= 0 && isSolidTile(this.world.get(c, topRow))) {
          blocked = true;
          break;
        }
      }
      if (blocked) {
        nextY = (topRow + 1) * TILE_SIZE + POD_HALF_H + 0.01;
        p.vy = 0;
      }
    }
    p.y = nextY;

    // ---- Track secure grounding (prevents accidental drilling while flying/landing) ----
    const centerCol = Math.floor(p.x / TILE_SIZE);
    const centerRow = Math.floor(p.y / TILE_SIZE);
    const floorRow = Math.floor((p.y + POD_HALF_H + 2) / TILE_SIZE);
    const centerSupported = floorRow >= 0 && isSolidTile(this.world.get(centerCol, floorRow));

    if (p.onGround && !thrustInput && centerSupported && prevVy <= 35) {
      p.groundedTime += dt;
    } else {
      p.groundedTime = 0;
      if (thrustInput || !p.onGround) {
        p.drillIntentDir = null;
        p.drillIntentTimer = 0;
        if (thrustInput || prevVy > 110) {
          p.drillChainDir = null;
        }
      }
    }

    // ---- Initiate Drilling (Only when securely grounded + intentional direction hold) ----
    const securelyGrounded = p.onGround && !thrustInput && centerSupported && hasFuel;
    let desiredDrill = null;

    if (securelyGrounded) {
      if (downInput && Math.abs(horizInput) < 0.45 && Math.abs(p.vx) < 45) {
        const targetRow = floorRow;
        if (targetRow >= 0 && targetRow < WORLD_ROWS && isSolidTile(this.world.get(centerCol, targetRow))) {
          desiredDrill = { col: centerCol, row: targetRow, dir: 'down' };
        }
      } else if (hitSideTile && Math.abs(horizInput) > 0.55) {
        const targetRow = centerRow;
        if (targetRow >= 0 && targetRow < WORLD_ROWS && isSolidTile(this.world.get(hitSideTile.col, targetRow))) {
          desiredDrill = { col: hitSideTile.col, row: targetRow, dir: hitSideTile.dir > 0 ? 'right' : 'left' };
        }
      }
    }

    if (desiredDrill) {
      const isChaining = p.drillChainDir === desiredDrill.dir && p.groundedTime >= 0.02;
      if (isChaining) {
        this._tryStartDrill(desiredDrill.col, desiredDrill.row, desiredDrill.dir);
      } else if (p.groundedTime >= 0.14) {
        if (p.drillIntentDir === desiredDrill.dir) {
          p.drillIntentTimer += dt;
        } else {
          p.drillIntentDir = desiredDrill.dir;
          p.drillIntentTimer = dt;
        }
        if (p.drillIntentTimer >= 0.12) {
          this._tryStartDrill(desiredDrill.col, desiredDrill.row, desiredDrill.dir);
        }
      }
    } else {
      p.drillIntentDir = null;
      p.drillIntentTimer = 0;
      if (!downInput && Math.abs(horizInput) < 0.35) {
        p.drillChainDir = null;
      }
    }
  }

  _tryStartDrill(col, row, dir) {
    const t = this.world.get(col, row);
    if (t === TILE.BOULDER) {
      if (this.clankCooldown <= 0) {
        this.sound.playClank();
        this.spawnFloatingText(this.player.x, this.player.y - 26, 'Boulder! Use Explosives', '#cbd5e1');
        this.clankCooldown = 0.7;
      }
      return;
    }
    if (t === TILE.FOUNDATION || isBuildingFoundation(col, row)) {
      if (this.clankCooldown <= 0) {
        this.sound.playClank();
        this.spawnFloatingText(this.player.x, this.player.y - 26, 'Shop Foundation!', '#94a3b8');
        this.clankCooldown = 0.8;
      }
      return;
    }
    if (t === TILE.BEDROCK || t === TILE.HELLSTONE) {
      if (this.clankCooldown <= 0) {
        this.sound.playClank();
        const hint = t === TILE.BEDROCK ? 'Impenetrable Bedrock... check far right!' : 'Impenetrable Hellstone';
        this.spawnFloatingText(this.player.x, this.player.y - 26, hint, '#f87171');
        this.clankCooldown = 1.0;
      }
      return;
    }

    const hardness = this.world.getTileHardness(col, row);
    const drillFtSec = this.getDrillSpeed();
    // Base duration: Stock drill (20 ft/s) digs 12.5ft dirt in ~0.58s; Amazonite (120 ft/s) in ~0.12s
    const duration = Math.max(0.11, (FEET_PER_TILE / drillFtSec) * hardness * 0.92);

    this.player.drillAngle = dir;
    this.player.drillIntentDir = null;
    this.player.drillIntentTimer = 0;
    this.player.drillChainDir = dir;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.thrusting = false;
    this.player.drilling = {
      startX: this.player.x,
      startY: this.player.y,
      targetX: (col + 0.5) * TILE_SIZE,
      targetY: (row + 0.5) * TILE_SIZE,
      col,
      row,
      dir,
      progress: 0,
      duration,
    };
  }

  _stepDrilling(dt) {
    const p = this.player;
    const d = p.drilling;
    d.progress += dt / d.duration;
    p.spinPhase += dt * 36;

    // Drilling consumes fuel
    p.fuel = Math.max(0, p.fuel - 0.36 * dt);

    const t = Math.min(1, d.progress);
    // Smooth ease-in-out movement into the dug cell
    const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    p.x = d.startX + (d.targetX - d.startX) * ease;
    p.y = d.startY + (d.targetY - d.startY) * ease;

    // Dirt/rock sparks while drilling
    if (Math.random() < 0.7) {
      const stratum = this.world.getStratum(d.row);
      this.particles.push({
        x: p.x + (d.dir === 'right' ? 14 : d.dir === 'left' ? -14 : (Math.random() - 0.5) * 14),
        y: p.y + (d.dir === 'down' ? 14 : (Math.random() - 0.5) * 12),
        vx: (Math.random() - 0.5) * 110,
        vy: -40 - Math.random() * 80,
        life: 0.28 + Math.random() * 0.2,
        maxLife: 0.48,
        size: 2.5 + Math.random() * 2.5,
        color: stratum.spec,
      });
    }

    if (d.progress >= 1) {
      p.x = d.targetX;
      const belowSolid = d.row + 1 < WORLD_ROWS && isSolidTile(this.world.get(d.col, d.row + 1));
      if (belowSolid) {
        p.y = (d.row + 1) * TILE_SIZE - POD_HALF_H - 0.01;
        p.onGround = true;
      } else {
        p.y = d.targetY;
        p.onGround = false;
        p.groundedTime = 0;
        p.drillChainDir = null;
      }
      const tile = this.world.get(d.col, d.row);
      this.world.set(d.col, d.row, TILE.EMPTY);
      p.drilling = null;
      this._onTileMined(tile, d.col, d.row);
    }
  }

  _onTileMined(tile, col, row) {
    const cx = (col + 0.5) * TILE_SIZE;
    const cy = (row + 0.5) * TILE_SIZE;

    if (isMineralTile(tile)) {
      const m = MINERALS[tile];
      if (this.cargo.length < this.getMaxCargo()) {
        this.cargo.push(tile);
        this.score += m.score;
        this.sound.playMineral(tile - TILE.IRONIUM);
        this.spawnFloatingText(cx, cy - 12, `+${m.name} (${formatMoney(m.value)})`, m.accent);
        this.spawnExplosionParticles(cx, cy, m.color, 10);
      } else {
        this.sound.playClank();
        this.spawnFloatingText(cx, cy - 12, 'CARGO FULL!', '#ef4444');
      }
      return;
    }

    if (isArtifactTile(tile)) {
      const a = ARTIFACTS[tile];
      this.cash += a.value;
      this.score += a.score;
      this.sound.playArtifact();
      this.spawnFloatingText(cx, cy - 16, `${a.name}! +${formatMoney(a.value)}`, '#fde047');
      this.spawnExplosionParticles(cx, cy, '#fde047', 22);
      return;
    }

    if (tile === TILE.LAVA) {
      const radPct = this.getRadiatorPct();
      const dmg = Math.max(4, Math.round(58 * (1 - radPct / 100)));
      this.spawnExplosionParticles(cx, cy, '#f97316', 24);
      this.damagePlayer(dmg, `Lava Pocket! -${dmg} HP`, true);
      return;
    }

    if (tile === TILE.GAS) {
      // Natural Gas Pocket explodes violently!
      const depthFt = Math.max(0, (row + 1) * FEET_PER_TILE);
      const dmg = Math.round(35 + depthFt / 135);
      this.sound.playExplosion(true);
      this.addShake(18);
      // Blow out immediate 3x3 around gas pocket
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const tt = this.world.get(col + dc, row + dr);
          if (tt !== TILE.BEDROCK && tt !== TILE.HELLSTONE && tt !== TILE.FOUNDATION) {
            this.world.set(col + dc, row + dr, TILE.EMPTY);
          }
        }
      }
      this.spawnExplosionParticles(cx, cy, '#a3e635', 30);
      this.damagePlayer(dmg, `GAS EXPLOSION! -${dmg} HP`, true);
    }
  }

  // ---- Damage & Game Over ----
  damagePlayer(amount, label, heavy = false) {
    if (this.gameOver || amount <= 0) return;
    this.player.hull = Math.max(0, this.player.hull - amount);
    this.sound.playDamage(heavy);
    this.addShake(heavy ? 12 : 6);
    if (this.inHell && this.boss.active && Math.random() < 0.45) {
      // Classic Motherload Natas white-hull-bar UI glitch!
      this.hullGlitchTimer = 1.6;
    }
    if (label) {
      this.spawnFloatingText(this.player.x, this.player.y - 24, label, '#f87171');
    }
    this.spawnExplosionParticles(this.player.x, this.player.y, '#ef4444', heavy ? 14 : 7);

    if (this.player.hull <= 0) {
      this.sound.playExplosion(true);
      this.spawnExplosionParticles(this.player.x, this.player.y, '#fb923c', 45);
      this.triggerGameOver(label ? `Hull destroyed: ${label}` : 'Your mining pod hull was destroyed.');
    }
  }

  triggerGameOver(reason) {
    this.gameOver = true;
    this.gameOverReason = reason;
    this.sound.setContinuous(0, 0);
    if (this.onUiEvent) this.onUiEvent('gameover', { reason });
  }

  // ---- Consumables ----
  useConsumable(key) {
    if (this.gameOver || this.activeModal || this.paused) return false;
    if ((this.items[key] || 0) <= 0) {
      this.spawnFloatingText(this.player.x, this.player.y - 24, `No ${CONSUMABLES[key].shortName}!`, '#94a3b8');
      return false;
    }

    const spec = CONSUMABLES[key];
    const p = this.player;

    if (spec.requireGround && (!p.onGround || p.drilling)) {
      this.sound.playClank();
      this.spawnFloatingText(p.x, p.y - 24, 'Must be on ground!', '#fbbf24');
      return false;
    }

    if (key === 'reserveFuel') {
      const maxF = this.getMaxFuel();
      if (p.fuel >= maxF - 0.1) {
        this.spawnFloatingText(p.x, p.y - 24, 'Fuel Tank Full!', '#fbbf24');
        return false;
      }
      this.items[key]--;
      p.fuel = Math.min(maxF, p.fuel + 25);
      this.fuelEmptyCountdown = 0;
      this.sound.playCash();
      this.spawnFloatingText(p.x, p.y - 24, '+25L Fuel!', '#fbbf24');
      return true;
    }

    if (key === 'nanobots') {
      const maxH = this.getMaxHull();
      if (p.hull >= maxH) {
        this.spawnFloatingText(p.x, p.y - 24, 'Hull Full!', '#4ade80');
        return false;
      }
      this.items[key]--;
      p.hull = Math.min(maxH, p.hull + 30);
      this.sound.playCash();
      this.spawnFloatingText(p.x, p.y - 24, '+30 HP Repaired!', '#4ade80');
      return true;
    }

    if (key === 'dynamite' || key === 'plasticExplosives') {
      this.items[key]--;
      const rad = spec.radius; // 1 => 3x3, 2 => 5x5
      const col = Math.floor(p.x / TILE_SIZE);
      const row = Math.floor(p.y / TILE_SIZE);

      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          const r = row + dr;
          const c = col + dc;
          if (r < 0 || r >= WORLD_ROWS || c < 0 || c >= WORLD_COLS) continue;
          const tt = this.world.get(c, r);
          if (tt !== TILE.BEDROCK && tt !== TILE.HELLSTONE && tt !== TILE.FOUNDATION) {
            this.world.set(c, r, TILE.EMPTY);
          }
        }
      }

      this.sound.playExplosion(key === 'plasticExplosives');
      this.addShake(key === 'plasticExplosives' ? 18 : 11);
      this.spawnExplosionParticles(p.x, p.y, '#f97316', key === 'plasticExplosives' ? 42 : 24);

      // Damage boss if in Hell!
      if (this.inHell && this.boss.active) {
        this.boss.takeExplosiveDamage(p.x, p.y, (rad + 0.8) * TILE_SIZE, spec.bossDamage, this);
      }
      return true;
    }

    if (key === 'quantumTeleporter') {
      this.items[key]--;
      this.sound.playTeleport();
      this.spawnExplosionParticles(p.x, p.y, '#38bdf8', 26);
      // Authentic quirky teleport: launches you near upper Mars with slight random horizontal shift
      const targetCol = 3 + Math.floor(Math.random() * (WORLD_COLS - 6));
      p.x = (targetCol + 0.5) * TILE_SIZE;
      p.y = -TILE_SIZE * (1.2 + Math.random() * 1.4);
      p.vx = (Math.random() - 0.5) * 160;
      p.vy = -80;
      p.drilling = null;
      this.inHell = false;
      this.altimeterGlitch = false;
      if (this.boss.active && !this.boss.defeated) this.boss.reset();
      this.spawnFloatingText(p.x, p.y - 24, 'Quantum Warp!', '#38bdf8');
      return true;
    }

    if (key === 'matterTransmitter') {
      this.items[key]--;
      this.sound.playTeleport();
      this.spawnExplosionParticles(p.x, p.y, '#a855f7', 30);
      // Safe warp straight beside Fuel Station!
      p.x = 4.5 * TILE_SIZE;
      p.y = -POD_HALF_H;
      p.vx = 0;
      p.vy = 0;
      p.onGround = true;
      p.drilling = null;
      this.inHell = false;
      this.altimeterGlitch = false;
      if (this.boss.active && !this.boss.defeated) this.boss.reset();
      this.spawnFloatingText(p.x, p.y - 24, 'Beamed to Surface!', '#c084fc');
      this.persistState();
      return true;
    }

    return false;
  }

  // ---- Surface Shops & Economy ----
  openBuilding(buildingId) {
    if (this.gameOver) return;
    this.activeModal = buildingId;
    this.sound.setContinuous(0, 0);
    if (this.onUiEvent) this.onUiEvent('openModal', { modal: buildingId });
  }

  closeModal() {
    this.activeModal = null;
    if (this.isOnSurface()) this.persistState();
    if (this.onUiEvent) this.onUiEvent('closeModal', {});
  }

  buyFuel(dollarBudget) {
    const missingL = this.getMaxFuel() - this.player.fuel;
    if (missingL <= 0.01) return 0;
    const maxCost = Math.ceil(missingL * FUEL_PRICE_PER_LITER);
    const spend = Math.min(this.cash, dollarBudget === 'full' ? maxCost : dollarBudget, maxCost);
    if (spend <= 0) return 0;

    const litersAdded = Math.min(missingL, spend / FUEL_PRICE_PER_LITER);
    this.cash -= spend;
    this.player.fuel = Math.min(this.getMaxFuel(), this.player.fuel + litersAdded);
    this.sound.playCash();
    this.persistState();
    return litersAdded;
  }

  sellAllCargo() {
    if (this.cargo.length === 0) return 0;
    const earned = this.getCargoValue();
    this.mineralsSoldCount += this.cargo.length;
    this.cash += earned;
    this.cargo = [];
    this.sound.playCash();
    this.spawnFloatingText(this.player.x, this.player.y - 34, `+${formatMoney(earned)}!`, '#4ade80');
    this.persistState();
    return earned;
  }

  jettisonMineral(tileId) {
    const idx = this.cargo.indexOf(tileId);
    if (idx === -1) return false;
    this.cargo.splice(idx, 1);
    return true;
  }

  buyUpgrade(category) {
    const spec = UPGRADES[category];
    if (!spec) return false;
    const curTier = this.upgrades[category];
    const nextTier = spec.tiers[curTier + 1];
    if (!nextTier || this.cash < nextTier.price) return false;

    this.cash -= nextTier.price;
    this.upgrades[category] = curTier + 1;

    // Faithful Motherload perk: buying a new Hull repairs to full; buying Fuel Tank keeps ratio + small bonus
    if (category === 'hull') {
      this.player.hull = this.getMaxHull();
    }
    this.sound.playCash();
    this.persistState();
    return true;
  }

  repairHull(amountHp = 'full') {
    const missing = Math.ceil(this.getMaxHull() - this.player.hull);
    if (missing <= 0) return 0;
    const targetHp = amountHp === 'full' ? missing : Math.min(missing, amountHp);
    const affordableHp = Math.floor(this.cash / REPAIR_PRICE_PER_HP);
    const actualHp = Math.min(targetHp, affordableHp);
    if (actualHp <= 0) return 0;

    this.cash -= actualHp * REPAIR_PRICE_PER_HP;
    this.player.hull = Math.min(this.getMaxHull(), this.player.hull + actualHp);
    this.sound.playCash();
    this.persistState();
    return actualHp;
  }

  buyConsumable(key, qty = 1) {
    const spec = CONSUMABLES[key];
    if (!spec) return 0;
    const maxAffordable = Math.floor(this.cash / spec.price);
    const actual = Math.min(qty, maxAffordable);
    if (actual <= 0) return 0;
    this.cash -= actual * spec.price;
    this.items[key] = (this.items[key] || 0) + actual;
    this.sound.playCash();
    this.persistState();
    return actual;
  }

  // ---- Story, Earthquakes, Boss Events ----
  _checkDepthTransmissions(depthFt) {
    for (const tr of TRANSMISSIONS) {
      if (tr.depth > 0 && depthFt >= tr.depth && !this.seenTransmissions.has(tr.id)) {
        this.seenTransmissions.add(tr.id);
        if (tr.bonus > 0) {
          this.cash += tr.bonus;
          this.score += tr.bonus * 10;
        }
        this.emitTransmission(tr);
        break;
      }
    }
  }

  triggerTransmissionById(id) {
    const tr = TRANSMISSIONS.find((t) => t.id === id);
    if (!tr || this.seenTransmissions.has(id)) return;
    this.seenTransmissions.add(id);
    this.emitTransmission(tr);
  }

  emitTransmission(tr) {
    this.sound.playTransmission(Boolean(tr.eerie));
    if (this.onUiEvent) this.onUiEvent('transmission', tr);
  }

  _triggerMarsquake() {
    const col = Math.floor(this.player.x / TILE_SIZE);
    const row = Math.floor(this.player.y / TILE_SIZE);
    this.world.triggerEarthquake(col, row);
    this.addShake(20);
    this.sound.playEarthquake();
    this.spawnFloatingText(this.player.x, this.player.y - 36, 'MARSQUAKE!', '#f97316');
  }

  onBossPhase2() {
    this.addShake(22);
    this.sound.playExplosion(true);
    this.spawnExplosionParticles(this.boss.x, this.boss.y, '#ef4444', 50);
    this.emitTransmission(BOSS_TRANSMISSIONS.phase2);
  }

  onBossDefeated() {
    this.victory = true;
    this.cash += 5000000;
    this.score += 10000000;
    this.addShake(28);
    this.sound.playExplosion(true);
    this.sound.playArtifact();
    this.spawnExplosionParticles(this.boss.x, this.boss.y, '#fde047', 80);
    this.persistState();
    this.emitTransmission(BOSS_TRANSMISSIONS.victory);
  }

  // ---- FX Helpers ----
  addShake(amount) {
    this.shake = Math.min(26, Math.max(this.shake, amount));
  }

  spawnFloatingText(x, y, text, color = '#ffffff') {
    this.floatingTexts.push({ x, y, text, color, life: 1.45, maxLife: 1.45 });
  }

  spawnExplosionParticles(x, y, color, count = 16) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 190;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 30,
        life: 0.3 + Math.random() * 0.45,
        maxLife: 0.75,
        size: 2.5 + Math.random() * 4.5,
        color,
      });
    }
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 260 * dt;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
  }

  _updateFloatingTexts(dt) {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 34 * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }
}
