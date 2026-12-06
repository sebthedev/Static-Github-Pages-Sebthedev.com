import {
  WORLD_COLS,
  WORLD_ROWS,
  BEDROCK_ROW,
  HELL_START_ROW,
  TILE_SIZE,
  FEET_PER_TILE,
  GAME_MODES,
  TILE,
  MINERALS,
  ARTIFACTS,
  UPGRADES,
  RIG_MODULES,
  CONSUMABLES,
  BUILDINGS,
  FUEL_PRICE_PER_LITER,
  REPAIR_PRICE_PER_HP,
  EVOLVED_WARP_CARGO_TAX,
  EVOLVED_SALVAGE_FEE,
  TRANSMISSIONS,
  BOSS_TRANSMISSIONS,
  getMineralValue,
  getArtifactValue,
  getUpgradeTierSpec,
  getConsumablePrice,
  isMineralTile,
  isArtifactTile,
  isSolidTile,
  isBuildingFoundation,
  formatMoney,
} from './constants.js';
import { World } from './world.js';
import { NatasBoss } from './boss.js';
import { saveGame, loadGame, clearSavedGame } from './save.js';
import { generateContractSet, findAlloyRecipe } from './contracts.js';

const GRAVITY = 350;          // px/s^2 downward Martian gravity
const MAX_FALL_SPEED = 375;   // capped terminal velocity px/s for readable mobile descents
const SAFE_LAND_SPEED = 265;  // landing faster than this causes hull fall damage
const POD_HALF_W = 15;
const POD_HALF_H = 16;

const CORE_RELIC_PERKS = [
  { id: 'drill', name: 'Core Drill Resonance', desc: '+12% Drill Speed' },
  { id: 'fuel', name: 'Zero-Point Injector', desc: '-15% Fuel Consumption' },
  { id: 'cooling', name: 'Cryo Lattice', desc: '+18% Heat Dissipation' },
  { id: 'alloy', name: 'Quantum Smelter', desc: '+20% Alloy & Streak Payouts' },
];

export class MotherloadGame {
  constructor(sound, onUiEvent) {
    this.sound = sound;
    this.onUiEvent = onUiEvent;
    this.mode = GAME_MODES.EVOLVED;
    this.world = new World(undefined, this.mode);
    this.boss = new NatasBoss();

    this.paused = false;
    this.activeModal = null;
    this.gameOver = false;
    this.gameOverReason = '';
    this.victory = false;
    this.inHell = false;
    this.altimeterGlitch = false;
    this.hullGlitchTimer = 0;
    this.showMiniMap = false;

    this.particles = [];
    this.floatingTexts = [];
    this.fallingBoulders = [];
    this.drones = [];
    this.droneProjectiles = [];
    this.surge = null; // { col, row, timer, radius }
    this.shake = 0;
    this.quakeTimer = 85;
    this.fuelEmptyCountdown = 0;
    this.lastSurfaceSaveAt = 0;
    this.nearBuilding = null;
    this.elapsedTime = 0;
    this.clankCooldown = 0;
    this.ventHitCooldown = 0;

    this.initFreshState(undefined, GAME_MODES.EVOLVED);
  }

  isEvolved() {
    return this.mode === GAME_MODES.EVOLVED;
  }

  initFreshState(seed = Math.floor(Math.random() * 2147483647), mode = this.mode) {
    this.mode = mode;
    this.world = new World(seed, mode);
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
    this.fallingBoulders = [];
    this.droneProjectiles = [];
    this.surge = null;
    this.shake = 0;
    this.quakeTimer = 100;
    this.fuelEmptyCountdown = 0;
    this.elapsedTime = 0;
    this.ventHitCooldown = 0;

    this.cash = 100;
    this.score = 0;
    this.maxDepthFt = 0;
    this.mineralsSoldCount = 0;
    this.alloysSmeltedTotal = 0;
    this.salvageCount = 0;

    this.upgrades = {
      drill: 0,
      hull: 0,
      engine: 0,
      fuel: 0,
      radiator: 0,
      cargo: 0,
    };

    // Evolved progression state
    this.unlockedModules = [];
    this.activeModule = null;
    this.relicPerks = [];
    this.overclockLevel = 0;
    this.contracts = this.isEvolved() ? generateContractSet(0, []) : [];
    this.nonOreSinceLastMineral = 0;
    this.tripUsedWarp = false;
    this.tripDeepOres = []; // depths of ores collected this trip

    this.cargo = []; // Classic: tileId ints; Evolved: { id, name, value, weight, color, alloyId, isAlloy, isPure, isSurge }
    this.items = {
      updraftJet: 0,
      piton: 0,
      reserveFuel: 0,
      nanobots: 0,
      dynamite: 0,
      plasticExplosives: 0,
      quantumTeleporter: 0,
      matterTransmitter: 0,
    };

    this.seenTransmissions = new Set();
    this.defeatedDrones = new Set();
    this._spawnDronesFromWorld();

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
      facing: 1,
      drillAngle: 'down',
      thrusting: false,
      inUpdraft: false,
      fuel: this.getMaxFuel(),
      hull: this.getMaxHull(),
      heat: 0,
      invulnTimer: 0,
      drilling: null,
      spinPhase: 0,
    };

    this.camera = {
      x: this.player.x,
      y: this.player.y + 80,
    };
  }

  _spawnDronesFromWorld() {
    this.drones = [];
    if (!this.isEvolved()) return;
    for (const d of this.world.initialDrones) {
      if (this.defeatedDrones.has(d.id)) continue;
      this.drones.push({
        id: d.id,
        x: (d.col + 0.5) * TILE_SIZE,
        y: (d.row + 0.5) * TILE_SIZE,
        minX: (d.minCol + 0.5) * TILE_SIZE,
        maxX: (d.maxCol + 0.5) * TILE_SIZE,
        vx: 72,
        fireCooldown: 2.2,
        telegraph: 0,
        aimAngle: 0,
      });
    }
  }

  startNewGame(mode = this.mode) {
    clearSavedGame(mode);
    this.initFreshState(undefined, mode);
    this.persistState();
    this.triggerTransmissionById('welcome');
  }

  tryLoadSavedGame(mode = this.mode) {
    const saved = loadGame(mode);
    if (!saved) return false;
    try {
      this.initFreshState(saved.seed, mode);
      this.world.applyDiffs(saved.worldDiffs || []);
      if (this.isEvolved()) {
        this.world.applyStructures(saved.structures || []);
      }
      this.cash = saved.cash ?? 100;
      this.score = saved.score ?? 0;
      this.maxDepthFt = saved.maxDepthFt ?? 0;
      this.mineralsSoldCount = saved.mineralsSoldCount ?? 0;
      this.alloysSmeltedTotal = saved.alloysSmeltedTotal ?? 0;
      this.salvageCount = saved.salvageCount ?? 0;
      this.upgrades = { ...this.upgrades, ...(saved.upgrades || {}) };
      this.unlockedModules = Array.isArray(saved.unlockedModules) ? [...saved.unlockedModules] : [];
      this.activeModule = saved.activeModule || null;
      this.relicPerks = Array.isArray(saved.relicPerks) ? [...saved.relicPerks] : [];
      this.overclockLevel = saved.overclockLevel || 0;
      this.defeatedDrones = new Set(saved.defeatedDrones || []);
      this._spawnDronesFromWorld();

      if (this.isEvolved()) {
        this.contracts = Array.isArray(saved.contracts) && saved.contracts.length > 0
          ? saved.contracts
          : generateContractSet(this.maxDepthFt, []);
      }

      this.cargo = Array.isArray(saved.cargo) ? [...saved.cargo] : [];
      this.items = { ...this.items, ...(saved.items || {}) };
      this.seenTransmissions = new Set(saved.seenTransmissions || []);
      this.victory = Boolean(saved.victory);
      this.boss.defeated = Boolean(saved.bossDefeated);

      const p = saved.player || {};
      this.player.x = typeof p.x === 'number' ? p.x : 16.5 * TILE_SIZE;
      this.player.y = typeof p.y === 'number' ? p.y : -POD_HALF_H;
      const savedCol = Math.floor(this.player.x / TILE_SIZE);
      const savedRow = Math.floor(this.player.y / TILE_SIZE);
      if (savedRow === 0 && this.world.get(savedCol, 0) === TILE.FOUNDATION) {
        this.player.y = -POD_HALF_H - 0.01;
      }
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.fuel = Math.min(this.getMaxFuel(), p.fuel ?? this.getMaxFuel());
      this.player.hull = Math.min(this.getMaxHull(), p.hull ?? this.getMaxHull());
      this.player.heat = Math.max(0, Math.min(100, p.heat ?? 0));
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
    return saveGame(
      {
        seed: this.world.seed,
        worldDiffs: this.world.serializeDiffs(),
        structures: this.isEvolved() ? this.world.serializeStructures() : [],
        cash: this.cash,
        score: this.score,
        maxDepthFt: this.maxDepthFt,
        mineralsSoldCount: this.mineralsSoldCount,
        alloysSmeltedTotal: this.alloysSmeltedTotal,
        salvageCount: this.salvageCount,
        upgrades: this.upgrades,
        unlockedModules: this.unlockedModules,
        activeModule: this.activeModule,
        relicPerks: this.relicPerks,
        overclockLevel: this.overclockLevel,
        contracts: this.contracts,
        defeatedDrones: Array.from(this.defeatedDrones),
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
          heat: this.player.heat,
        },
      },
      this.mode
    );
  }

  // ---- Computed Specs ----
  hasRelic(id) {
    return this.relicPerks.includes(id);
  }

  getOverclockCost() {
    return Math.round(25000 * Math.pow(1.85, this.overclockLevel));
  }

  buyOverclock() {
    if (!this.isEvolved()) return false;
    const cost = this.getOverclockCost();
    if (this.cash < cost) return false;
    this.cash -= cost;
    this.overclockLevel++;
    this.player.hull = this.getMaxHull();
    this.sound.playArtifact();
    this.persistState();
    return true;
  }

  getDrillSpeed() {
    const base = getUpgradeTierSpec('drill', this.upgrades.drill, this.mode).value;
    const mult = (this.hasRelic('drill') ? 1.12 : 1.0) * (1 + this.overclockLevel * 0.06);
    return base * mult;
  }

  getDrillColor() {
    return getUpgradeTierSpec('drill', this.upgrades.drill, this.mode).color;
  }

  getMaxHull() {
    return getUpgradeTierSpec('hull', this.upgrades.hull, this.mode).value + this.overclockLevel * 12;
  }

  getHullColor() {
    return getUpgradeTierSpec('hull', this.upgrades.hull, this.mode).color;
  }

  getEngineHP() {
    return getUpgradeTierSpec('engine', this.upgrades.engine, this.mode).value + this.overclockLevel * 6;
  }

  getMaxFuel() {
    return getUpgradeTierSpec('fuel', this.upgrades.fuel, this.mode).value;
  }

  getRadiatorPct() {
    const base = getUpgradeTierSpec('radiator', this.upgrades.radiator, this.mode).value;
    return Math.min(92, base + (this.hasRelic('cooling') ? 15 : 0));
  }

  getMaxCargo() {
    return getUpgradeTierSpec('cargo', this.upgrades.cargo, this.mode).value;
  }

  getCargoItemInfo(entry) {
    if (typeof entry === 'number') {
      const m = MINERALS[entry];
      return {
        id: entry,
        name: m ? m.name : 'Ore',
        value: getMineralValue(entry, this.mode),
        weight: m ? m.weight : 10,
        color: m ? m.color : '#cbd5e1',
        isAlloy: false,
      };
    }
    return entry;
  }

  getCargoWeightKg() {
    let w = 0;
    for (const entry of this.cargo) {
      w += this.getCargoItemInfo(entry).weight;
    }
    return w;
  }

  getCargoValue() {
    let total = 0;
    for (const entry of this.cargo) {
      total += this.getCargoItemInfo(entry).value;
    }
    return total;
  }

  getDepthFeet() {
    const raw = Math.floor((this.player.y / TILE_SIZE) * FEET_PER_TILE);
    return Math.max(0, raw);
  }

  getCurrentBiome() {
    const row = Math.max(0, Math.floor(this.player.y / TILE_SIZE));
    return this.world.getBiome(row);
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

  // Check if player is currently inside an Updraft Jet beam (at the jet or up to 20 clear tiles / 250 ft above it!)
  _isInUpdraftColumn(col, row) {
    if (!this.isEvolved() || row < 0) return false;
    for (let dr = 0; dr <= 20; dr++) {
      const checkRow = row + dr;
      if (checkRow >= WORLD_ROWS) break;
      if (dr > 0 && isSolidTile(this.world.get(col, checkRow))) break;
      if (this.world.getStructure(col, checkRow) === 'updraft') return true;
    }
    return false;
  }

  // Deterministic Magma Vent state: 'dormant' | 'warning' | 'active'
  getMagmaVentState(col, row) {
    const phase = ((col * 1.17 + row * 0.73) % 3.6);
    const t = (this.elapsedTime + phase) % 3.6;
    if (t < 2.0) return 'dormant';
    if (t < 2.7) return 'warning';
    return 'active';
  }

  // ---- Main Simulation Tick ----
  step(dt, input) {
    dt = Math.min(dt, 0.05);
    this.elapsedTime += dt;

    this._updateParticles(dt);
    this._updateFloatingTexts(dt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 28);
    if (this.clankCooldown > 0) this.clankCooldown = Math.max(0, this.clankCooldown - dt);
    if (this.hullGlitchTimer > 0) this.hullGlitchTimer = Math.max(0, this.hullGlitchTimer - dt);
    if (this.ventHitCooldown > 0) this.ventHitCooldown = Math.max(0, this.ventHitCooldown - dt);

    if (this.paused || this.activeModal || this.gameOver) {
      this.sound.setContinuous(0, 0);
      return;
    }

    const p = this.player;
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);

    const depthFt = this.getDepthFeet();
    if (depthFt > this.maxDepthFt) this.maxDepthFt = depthFt;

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

    this._checkDepthTransmissions(depthFt);

    if ((this.maxDepthFt >= 1000 || this.score >= 100000) && depthFt > 200 && !this.inHell) {
      this.quakeTimer -= dt;
      if (this.quakeTimer <= 0) {
        this.quakeTimer = 100 + Math.random() * 55;
        this._triggerMarsquake();
      }
    }

    // Evolved dynamic world systems
    if (this.isEvolved()) {
      this._stepFallingBoulders(dt);
      this._stepHeatAndVents(dt);
      this._stepSurge(dt);
      this._stepDrones(dt);
    }

    if (p.drilling) {
      this._stepDrilling(dt);
    } else {
      this._stepMovement(dt, input);
    }

    // Fuel checks
    const fuelPct = p.fuel / this.getMaxFuel();
    if (p.fuel <= 0 && !this.isOnSurface()) {
      this.fuelEmptyCountdown += dt;
      this.sound.playWarningBeep();
      if (this.fuelEmptyCountdown >= 5.0) {
        this.triggerFailure('Your mining pod ran out of fuel deep beneath Mars.');
        return;
      }
    } else {
      this.fuelEmptyCountdown = 0;
      if (fuelPct <= 0.18 && !this.isOnSurface()) {
        this.sound.playWarningBeep();
      }
    }

    // Surface building detection
    this.nearBuilding = null;
    if (this.isOnSurface() && p.onGround && !p.drilling) {
      const col = p.x / TILE_SIZE;
      for (const b of BUILDINGS) {
        if (col >= b.colStart && col <= b.colEnd + 1) {
          this.nearBuilding = b;
          break;
        }
      }
      if (this.elapsedTime - this.lastSurfaceSaveAt > 6) {
        this.lastSurfaceSaveAt = this.elapsedTime;
        this.persistState();
      }
      if (this.nearBuilding && input.openBuilding) {
        this.openBuilding(this.nearBuilding.id);
      }
    }

    if (this.inHell && this.boss.active) {
      this.boss.update(dt, p, this);
    }

    const camTargetX = p.x;
    const camTargetY = p.y + (this.isOnSurface() ? -35 : 24);
    this.camera.x += (camTargetX - this.camera.x) * Math.min(1, dt * 8.5);
    this.camera.y += (camTargetY - this.camera.y) * Math.min(1, dt * 8.5);

    this.sound.setContinuous(p.thrusting ? 1 : 0, p.drilling ? 1 : 0);
  }

  _stepMovement(dt, input) {
    const p = this.player;
    const engineHP = this.getEngineHP();
    const cargoWeight = this.getCargoWeightKg();
    const massRatio = 1 + cargoWeight / 650;
    const engineScale = engineHP / 150;

    const curCol = Math.floor(p.x / TILE_SIZE);
    const curRow = Math.floor(p.y / TILE_SIZE);
    p.inUpdraft = this._isInUpdraftColumn(curCol, curRow);

    // Thermal Overdrive active module bonus
    const overdriveBonus =
      this.isEvolved() && this.activeModule === 'overdrive' && p.heat > 15
        ? Math.min(0.4, (p.heat / 100) * 0.45)
        : 0;

    const hasFuel = p.fuel > 0 || p.inUpdraft;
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

    const moveAccel = (p.onGround ? 640 : 430) * engineScale / Math.sqrt(massRatio);
    const maxVx = (178 + (engineHP - 150) * 1.45) / Math.pow(massRatio, 0.35);

    if (Math.abs(horizInput) > 0.08 && (hasFuel || this.isOnSurface())) {
      p.vx += horizInput * moveAccel * dt;
      if (Math.abs(p.vx) > maxVx) p.vx = Math.sign(p.vx) * maxVx;
    } else {
      const drag = p.onGround ? 12.0 : 3.2;
      p.vx *= Math.max(0, 1 - drag * dt);
      if (Math.abs(p.vx) < 4) p.vx = 0;
    }

    // Vertical forces: Gravity + Upward Thruster + Updraft Highway boost
    if (thrustInput) {
      const updraftLiftMult = p.inUpdraft ? 1.65 : 1.0;
      const liftAccel = (600 * engineScale * (1 + overdriveBonus) * updraftLiftMult) / Math.pow(massRatio, 0.42);
      p.vy -= liftAccel * dt;
      const maxRiseSpeed =
        -(215 + (engineHP - 150) * 1.9) * (1 + overdriveBonus * 0.6) * (p.inUpdraft ? 1.45 : 1.0) /
        Math.pow(massRatio, 0.32);
      if (p.vy < maxRiseSpeed) p.vy = maxRiseSpeed;
      p.onGround = false;

      if (Math.random() < 0.85) {
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 14,
          y: p.y + POD_HALF_H + 2,
          vx: (Math.random() - 0.5) * 40 - p.vx * 0.15,
          vy: 110 + Math.random() * 80,
          life: 0.22 + Math.random() * 0.12,
          maxLife: 0.34,
          size: 3 + Math.random() * 3,
          color: p.inUpdraft ? '#22d3ee' : Math.random() < 0.5 ? '#fb923c' : '#fde047',
        });
      }
    }

    p.vy += GRAVITY * dt;
    if (p.vy > MAX_FALL_SPEED) p.vy = MAX_FALL_SPEED;

    // Fuel consumption (zero on surface; zero thrust burn inside player-built Updraft Jets!)
    if (!this.isOnSurface() && p.fuel > 0) {
      const relicFuelMult = this.hasRelic('fuel') ? 0.85 : 1.0;
      const overdriveFuelMult = 1 - overdriveBonus * 0.75;
      const idleBurn = 0.032;
      const thrustBurn =
        thrustInput && !p.inUpdraft
          ? 0.315 * Math.pow(massRatio, 0.35) * overdriveFuelMult
          : 0;
      const driveBurn = Math.abs(horizInput) > 0.1 ? 0.11 : 0;
      p.fuel = Math.max(0, p.fuel - (idleBurn + thrustBurn + driveBurn) * relicFuelMult * dt);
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
          nextX = dir > 0 ? col * TILE_SIZE - POD_HALF_W - 0.01 : (col + 1) * TILE_SIZE + POD_HALF_W + 0.01;
          p.vx = 0;
          hitSideTile = { col, row: Math.floor(p.y / TILE_SIZE), dir };
          break;
        }
      }
    }
    p.x = nextX;

    // ---- Move & Resolve Y ----
    let nextY = p.y + p.vy * dt;
    const minWorldY = -4.5 * TILE_SIZE;
    if (nextY < minWorldY) {
      nextY = minWorldY;
      p.vy = 0;
    }

    const leftCol = Math.floor((p.x - POD_HALF_W + 5) / TILE_SIZE);
    const rightCol = Math.floor((p.x + POD_HALF_W - 5) / TILE_SIZE);
    p.onGround = false;
    let landedOnPiton = false;

    if (p.vy > 0) {
      const prevBot = p.y + POD_HALF_H;
      const nextBot = nextY + POD_HALF_H;
      const botRow = Math.floor(nextBot / TILE_SIZE);

      // Check one-way Shaft Piton platforms (when NOT holding down!)
      if (this.isEvolved() && !downInput && botRow >= 0) {
        const platY = botRow * TILE_SIZE + 8;
        if (prevBot <= platY + 5 && nextBot >= platY) {
          for (let c = leftCol; c <= rightCol; c++) {
            if (this.world.getStructure(c, botRow) === 'piton') {
              nextY = platY - POD_HALF_H - 0.01;
              p.vy = 0;
              p.onGround = true;
              landedOnPiton = true;
              break;
            }
          }
        }
      }

      if (!landedOnPiton) {
        let blocked = false;
        for (let c = leftCol; c <= rightCol; c++) {
          if (botRow >= 0 && isSolidTile(this.world.get(c, botRow))) {
            blocked = true;
            break;
          }
        }
        if (blocked) {
          nextY = botRow * TILE_SIZE - POD_HALF_H - 0.01;
          if (prevVy > SAFE_LAND_SPEED) {
            const excess = prevVy - SAFE_LAND_SPEED;
            const dmg = Math.max(1, Math.round(Math.pow(excess / 42, 1.45) * 2.2));
            this.damagePlayer(dmg, `Hard Landing (-${dmg} HP)`, false);
          }
          p.vy = 0;
          p.onGround = true;
        }
      }
    } else if (p.vy < 0) {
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

    // ---- Track secure grounding ----
    const centerCol = Math.floor(p.x / TILE_SIZE);
    const centerRow = Math.floor(p.y / TILE_SIZE);
    const floorRow = Math.floor((p.y + POD_HALF_H + 2) / TILE_SIZE);
    const centerSupported =
      landedOnPiton || (floorRow >= 0 && isSolidTile(this.world.get(centerCol, floorRow)));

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

    // ---- Initiate Drilling (Only when securely grounded + intentional hold) ----
    const securelyGrounded = p.onGround && !thrustInput && centerSupported && p.fuel > 0;
    let desiredDrill = null;

    if (securelyGrounded) {
      if (downInput && !landedOnPiton && Math.abs(horizInput) < 0.45 && Math.abs(p.vx) < 45) {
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
    if (t === TILE.MAGMA_VENT) {
      if (this.clankCooldown <= 0) {
        this.sound.playClank();
        this.spawnFloatingText(this.player.x, this.player.y - 26, 'Magma Vent! Time your dash', '#fb923c');
        this.clankCooldown = 0.8;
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
    const duration = Math.max(0.1, (FEET_PER_TILE / drillFtSec) * hardness * 0.92);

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

    const relicFuelMult = this.hasRelic('fuel') ? 0.85 : 1.0;
    p.fuel = Math.max(0, p.fuel - 0.34 * relicFuelMult * dt);

    const t = Math.min(1, d.progress);
    const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    p.x = d.startX + (d.targetX - d.startX) * ease;
    p.y = d.startY + (d.targetY - d.startY) * ease;

    if (Math.random() < 0.7) {
      const biome = this.world.getBiome(d.row);
      this.particles.push({
        x: p.x + (d.dir === 'right' ? 14 : d.dir === 'left' ? -14 : (Math.random() - 0.5) * 14),
        y: p.y + (d.dir === 'down' ? 14 : (Math.random() - 0.5) * 12),
        vx: (Math.random() - 0.5) * 110,
        vy: -40 - Math.random() * 80,
        life: 0.28 + Math.random() * 0.2,
        maxLife: 0.48,
        size: 2.5 + Math.random() * 2.5,
        color: biome.spec,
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
      if (this.isEvolved()) {
        this._checkUnstableBouldersAbove(d.col, d.row);
      }
    }
  }

  _collectMineral(tileId, cx, cy, col, row) {
    const m = MINERALS[tileId];
    if (!m) return;

    if (!this.isEvolved()) {
      if (this.cargo.length < this.getMaxCargo()) {
        this.cargo.push(tileId);
        this.score += m.score;
        this.sound.playMineral(tileId - TILE.IRONIUM);
        this.spawnFloatingText(cx, cy - 12, `+${m.name} (${formatMoney(m.value)})`, m.accent);
        this.spawnExplosionParticles(cx, cy, m.color, 10);
      } else {
        this.sound.playClank();
        this.spawnFloatingText(cx, cy - 12, 'CARGO FULL!', '#ef4444');
      }
      return;
    }

    // ---- EVOLVED MODE: Additive Surge + Alloy + Refinery Multipliers (prevents runaway exponential stacking) ----
    const inSurge =
      this.surge &&
      Math.abs(col - this.surge.col) <= this.surge.radius &&
      Math.abs(row - this.surge.row) <= this.surge.radius;
    const rawVal = getMineralValue(tileId, this.mode);
    const surgeBonus = inSurge ? 1.0 : 0; // +100% (2.0x) on raw, additive with alloys!
    const baseVal = Math.round(rawVal * (1 + surgeBonus));

    const maxBridge = this.activeModule === 'refinery' ? 1 : 0;
    const canChain = this.nonOreSinceLastMineral <= maxBridge;
    const refineryAdd = this.activeModule === 'refinery' ? 0.3 : 0;
    const relicAdd = this.hasRelic('alloy') ? 0.2 : 0;

    // 1. Try Alloy Fusion with last cargo item (fuses 2 -> 1 slot, even if cargo is currently full!)
    if (canChain && this.cargo.length >= 1) {
      const prev = this.getCargoItemInfo(this.cargo[this.cargo.length - 1]);
      if (!prev.isAlloy && !prev.isPure) {
        const recipe = findAlloyRecipe(prev.id, tileId);
        if (recipe) {
          const prevRaw = getMineralValue(prev.id, this.mode);
          const totalMult = recipe.bonusMult + refineryAdd + relicAdd + (inSurge || prev.isSurge ? 0.65 : 0);
          const alloyVal = Math.round((prevRaw + rawVal) * totalMult);
          const alloyWeight = Math.max(10, Math.round((prev.weight + m.weight) * 0.65));
          this.cargo[this.cargo.length - 1] = {
            id: tileId,
            name: recipe.name,
            value: alloyVal,
            weight: alloyWeight,
            color: recipe.color,
            alloyId: recipe.id,
            isAlloy: true,
            isSurge: inSurge || prev.isSurge,
          };
          this.nonOreSinceLastMineral = 0;
          this.alloysSmeltedTotal++;
          this._recordAlloyContractProgress();
          this.tripDeepOres.push(Math.floor((row + 1) * FEET_PER_TILE));
          this.score += Math.round(m.score * 1.8);
          this.sound.playArtifact();
          this.spawnFloatingText(cx, cy - 16, `⚡ ${recipe.name}! ${formatMoney(alloyVal)}`, recipe.color);
          this.spawnExplosionParticles(cx, cy, recipe.color, 18);
          return;
        }
      }
    }

    // 2. Try 3-of-a-Kind Pure Vein Streak (fuses 3 -> 2 slots!)
    if (canChain && this.cargo.length >= 2) {
      const p1 = this.getCargoItemInfo(this.cargo[this.cargo.length - 1]);
      const p2 = this.getCargoItemInfo(this.cargo[this.cargo.length - 2]);
      if (!p1.isAlloy && !p2.isAlloy && !p1.isPure && !p2.isPure && p1.id === tileId && p2.id === tileId) {
        const totalMult = 1.45 + refineryAdd + relicAdd + (inSurge ? 0.55 : 0);
        const streakVal = Math.round(rawVal * 3 * totalMult);
        const perSlot = Math.round(streakVal / 2);
        const w = Math.round(m.weight * 0.85);
        this.cargo[this.cargo.length - 2] = {
          id: tileId,
          name: `Pure ${m.name}`,
          value: perSlot,
          weight: w,
          color: m.accent,
          isPure: true,
        };
        this.cargo[this.cargo.length - 1] = {
          id: tileId,
          name: `Pure ${m.name}`,
          value: streakVal - perSlot,
          weight: w,
          color: m.accent,
          isPure: true,
        };
        this.nonOreSinceLastMineral = 0;
        this.alloysSmeltedTotal++;
        this._recordAlloyContractProgress();
        this.tripDeepOres.push(Math.floor((row + 1) * FEET_PER_TILE));
        this.score += Math.round(m.score * 1.5);
        this.sound.playArtifact();
        this.spawnFloatingText(cx, cy - 16, `★ PURE ${m.name.toUpperCase()}! +45%`, '#fde047');
        this.spawnExplosionParticles(cx, cy, '#fde047', 16);
        return;
      }
    }

    // 3. Standard Mineral pickup
    if (this.cargo.length < this.getMaxCargo()) {
      this.cargo.push({
        id: tileId,
        name: inSurge ? `Surged ${m.name}` : m.name,
        value: baseVal,
        weight: m.weight,
        color: m.color,
        isAlloy: false,
        isSurge: inSurge,
      });
      this.nonOreSinceLastMineral = 0;
      this.tripDeepOres.push(Math.floor((row + 1) * FEET_PER_TILE));
      this.score += m.score;
      this.sound.playMineral(tileId - TILE.IRONIUM);
      const tag = inSurge ? `SURGE x2.5 ` : '';
      this.spawnFloatingText(cx, cy - 12, `+${tag}${m.name} (${formatMoney(baseVal)})`, inSurge ? '#fde047' : m.accent);
      this.spawnExplosionParticles(cx, cy, m.color, 10);
    } else {
      this.sound.playClank();
      this.spawnFloatingText(cx, cy - 12, 'CARGO FULL!', '#ef4444');
    }
  }

  _onTileMined(tile, col, row) {
    const cx = (col + 0.5) * TILE_SIZE;
    const cy = (row + 0.5) * TILE_SIZE;

    if (isMineralTile(tile)) {
      this._collectMineral(tile, cx, cy, col, row);
      return;
    }

    // Non-mineral mined increments bridge counter (for Alloy Combo Refinery)
    if (tile === TILE.DIRT) {
      this.nonOreSinceLastMineral++;
      return;
    }

    if (tile === TILE.GEODE && this.isEvolved()) {
      const depthFt = Math.max(0, (row + 1) * FEET_PER_TILE);
      const mineralList = Object.values(MINERALS);
      const rand = () => Math.random();
      this._recordSpecialOpProgress('geodes');
      this.sound.playArtifact();
      this.spawnExplosionParticles(cx, cy, '#c084fc', 24);
      this.spawnFloatingText(cx, cy - 28, 'GEODE CRACKED!', '#e879f9');
      for (let k = 0; k < 2; k++) {
        const gemId = this.world.pickMineralForDepth(depthFt + 400, rand, mineralList) || TILE.GOLDIUM;
        this._collectMineral(gemId, cx + (k === 0 ? -12 : 12), cy - 6, col, row);
      }
      return;
    }

    if (tile === TILE.UNSTABLE_ORE && this.isEvolved()) {
      this.surge = { col, row, timer: 22.0, radius: 4 };
      this._recordSpecialOpProgress('surges');
      this.addShake(12);
      this.sound.playEarthquake();
      this.spawnFloatingText(cx, cy - 22, 'UNSTABLE VEIN! 22s x2 SURGE!', '#fde047');
      this.spawnExplosionParticles(cx, cy, '#fde047', 28);
      // Seed 4 bonus high-value ores right around the pocket!
      const depthFt = Math.max(0, (row + 1) * FEET_PER_TILE);
      const mineralList = Object.values(MINERALS);
      const offsets = [[-1, 0], [1, 0], [0, 1], [-1, 1], [1, 1]];
      for (const [dc, dr] of offsets) {
        const nc = col + dc;
        const nr = row + dr;
        if (this.world.inBounds(nc, nr) && this.world.get(nc, nr) === TILE.DIRT) {
          const picked = this.world.pickMineralForDepth(depthFt + 650, Math.random, mineralList);
          if (picked) this.world.set(nc, nr, picked);
        }
      }
      return;
    }

    if (tile === TILE.CORE_RELIC && this.isEvolved()) {
      const remaining = CORE_RELIC_PERKS.filter((p) => !this.relicPerks.includes(p.id));
      if (remaining.length > 0) {
        const perk = remaining[0];
        this.relicPerks.push(perk.id);
        this.score += 2500000;
        this.sound.playArtifact();
        this.spawnExplosionParticles(cx, cy, '#38bdf8', 35);
        this.spawnFloatingText(cx, cy - 22, `RELIC: ${perk.desc}!`, '#38bdf8');
      } else {
        this.cash += 15000;
        this.sound.playArtifact();
        this.spawnFloatingText(cx, cy - 20, 'Core Relic +$15,000!', '#38bdf8');
      }
      return;
    }

    if (isArtifactTile(tile)) {
      const a = ARTIFACTS[tile];
      const val = getArtifactValue(tile, this.mode);
      this.cash += val;
      this.score += a.score;
      this.sound.playArtifact();
      this.spawnFloatingText(cx, cy - 16, `${a.name}! +${formatMoney(val)}`, '#fde047');
      this.spawnExplosionParticles(cx, cy, '#fde047', 22);
      return;
    }

    if (tile === TILE.LAVA) {
      const radPct = this.getRadiatorPct();
      const dmg = Math.max(4, Math.round(58 * (1 - radPct / 100)));
      if (this.isEvolved()) {
        this.player.heat = Math.min(100, this.player.heat + Math.round(35 * (1 - radPct / 120)));
      }
      this.spawnExplosionParticles(cx, cy, '#f97316', 24);
      this.damagePlayer(dmg, `Lava Pocket! -${dmg} HP`, true);
      return;
    }

    if (tile === TILE.GAS) {
      const depthFt = Math.max(0, (row + 1) * FEET_PER_TILE);
      const dmg = this.isEvolved()
        ? Math.round(28 + depthFt / 170)
        : Math.round(35 + depthFt / 135);
      this.sound.playExplosion(true);
      this.addShake(18);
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

  // ---- Evolved Dynamic Systems: Falling Boulders, Heat/Vents, Surge, Drones ----
  _checkUnstableBouldersAbove(col, row) {
    for (let dc = -1; dc <= 1; dc++) {
      const c = col + dc;
      for (let r = row - 1; r >= Math.max(1, row - 3); r--) {
        if (this.world.get(c, r) === TILE.BOULDER && this.world.get(c, r + 1) === TILE.EMPTY) {
          const already = this.fallingBoulders.some((b) => b.col === c && b.row === r);
          if (!already) {
            this.fallingBoulders.push({
              col: c,
              row: r,
              x: (c + 0.5) * TILE_SIZE,
              y: (r + 0.5) * TILE_SIZE,
              vy: 0,
              rumbleTimer: 0.72,
              falling: false,
            });
          }
        }
      }
    }
  }

  _stepFallingBoulders(dt) {
    const p = this.player;
    for (let i = this.fallingBoulders.length - 1; i >= 0; i--) {
      const b = this.fallingBoulders[i];
      if (!b.falling) {
        // If tile vanished or got supported again, cancel
        if (this.world.get(b.col, b.row) !== TILE.BOULDER || this.world.get(b.col, b.row + 1) !== TILE.EMPTY) {
          this.fallingBoulders.splice(i, 1);
          continue;
        }
        b.rumbleTimer -= dt;
        if (Math.random() < 0.35) {
          this.particles.push({
            x: b.x + (Math.random() - 0.5) * 26,
            y: b.y + 18,
            vx: (Math.random() - 0.5) * 20,
            vy: 40 + Math.random() * 40,
            life: 0.25,
            maxLife: 0.25,
            size: 3,
            color: '#94a3b8',
          });
        }
        if (b.rumbleTimer <= 0) {
          this.world.set(b.col, b.row, TILE.EMPTY);
          b.falling = true;
          b.vy = 40;
          // Check if another boulder sits above this one
          this._checkUnstableBouldersAbove(b.col, b.row);
        }
        continue;
      }

      // Active falling boulder
      b.vy = Math.min(460, b.vy + 520 * dt);
      b.y += b.vy * dt;

      // Hit player?
      if (Math.hypot(p.x - b.x, p.y - b.y) < 30 && p.invulnTimer <= 0) {
        this.damagePlayer(22, 'Falling Boulder! -22 HP', true);
        p.invulnTimer = 0.8;
        p.vx = (p.x >= b.x ? 1 : -1) * 140;
      }

      // Hit drone?
      for (let dIdx = this.drones.length - 1; dIdx >= 0; dIdx--) {
        const dr = this.drones[dIdx];
        if (Math.hypot(dr.x - b.x, dr.y - b.y) < 30) {
          this._destroyDrone(dIdx);
        }
      }

      const nextRow = Math.floor((b.y + TILE_SIZE * 0.48) / TILE_SIZE);
      if (nextRow >= WORLD_ROWS || isSolidTile(this.world.get(b.col, nextRow))) {
        const landRow = Math.max(1, nextRow - 1);
        this.world.set(b.col, landRow, TILE.BOULDER);
        this.sound.playClank();
        this.addShake(5);
        this.spawnExplosionParticles(b.x, (landRow + 0.8) * TILE_SIZE, '#94a3b8', 8);
        this.fallingBoulders.splice(i, 1);
      }
    }
  }

  _stepHeatAndVents(dt) {
    const p = this.player;
    const biome = this.getCurrentBiome();
    const radPct = this.getRadiatorPct();

    if (this.isOnSurface()) {
      p.heat = Math.max(0, p.heat - 45 * dt);
    } else if (p.inUpdraft) {
      // High-velocity updraft airflow rapidly cools overheated rigs!
      p.heat = Math.max(0, p.heat - 26 * dt);
    } else if (biome.ambientHeat > 0 && !this.inHell) {
      const netHeat = biome.ambientHeat * (1 - (radPct / 100) * 0.9);
      p.heat = Math.max(0, Math.min(100, p.heat + netHeat * dt));
    } else {
      p.heat = Math.max(0, p.heat - (18 + radPct * 0.25) * dt);
    }

    if (p.heat >= 99.5) {
      this.damagePlayer(5.5 * dt, null, false);
      this.sound.playWarningBeep();
    }

    // Check nearby active Magma Vents (within 2 tiles below or beside player)
    if (this.ventHitCooldown <= 0 && !this.isOnSurface()) {
      const pc = Math.floor(p.x / TILE_SIZE);
      const pr = Math.floor(p.y / TILE_SIZE);
      for (let dr = 1; dr <= 2; dr++) {
        const vr = pr + dr;
        if (vr < WORLD_ROWS && this.world.get(pc, vr) === TILE.MAGMA_VENT) {
          if (this.getMagmaVentState(pc, vr) === 'active') {
            const dmg = Math.max(4, Math.round(16 * (1 - radPct / 100)));
            p.heat = Math.min(100, p.heat + 26);
            this.damagePlayer(dmg, `Magma Vent! -${dmg} HP`, false);
            this.ventHitCooldown = 0.85;
            break;
          }
        }
      }
    }
  }

  _stepSurge(dt) {
    if (!this.surge) return;
    this.surge.timer -= dt;
    if (this.surge.timer <= 0) {
      const s = this.surge;
      this.surge = null;
      this.addShake(16);
      this.sound.playEarthquake();
      this.spawnFloatingText(this.player.x, this.player.y - 30, 'VEIN COLLAPSED!', '#f97316');

      const pc = Math.floor(this.player.x / TILE_SIZE);
      const pr = Math.floor(this.player.y / TILE_SIZE);
      for (let dr = -s.radius; dr <= s.radius; dr++) {
        for (let dc = -s.radius; dc <= s.radius; dc++) {
          const nc = s.col + dc;
          const nr = s.row + dr;
          if (!this.world.inBounds(nc, nr)) continue;
          if (Math.abs(nc - pc) <= 1 && Math.abs(nr - pr) <= 1) continue; // don't instakill player
          if (this.world.getStructure(nc, nr)) continue;
          const t = this.world.get(nc, nr);
          if (t === TILE.EMPTY && Math.random() < 0.35) {
            this.world.set(nc, nr, TILE.DIRT);
          } else if (isMineralTile(t) && Math.random() < 0.6) {
            this.world.set(nc, nr, TILE.BOULDER);
          }
        }
      }
    }
  }

  _stepDrones(dt) {
    const p = this.player;
    for (const d of this.drones) {
      // Only simulate drones within ~16 tiles of player
      if (Math.abs(d.y - p.y) > 16 * TILE_SIZE) continue;

      d.x += d.vx * dt;
      if (d.x <= d.minX) {
        d.x = d.minX;
        d.vx = Math.abs(d.vx);
      } else if (d.x >= d.maxX) {
        d.x = d.maxX;
        d.vx = -Math.abs(d.vx);
      }

      const dist = Math.hypot(p.x - d.x, p.y - d.y);
      if (dist < 260) {
        d.fireCooldown -= dt;
        if (d.fireCooldown <= 0.65 && d.fireCooldown > 0) {
          d.telegraph = 1 - d.fireCooldown / 0.65;
          d.aimAngle = Math.atan2(p.y - d.y, p.x - d.x);
        } else if (d.fireCooldown <= 0) {
          d.telegraph = 0;
          d.fireCooldown = 2.6;
          this.droneProjectiles.push({
            x: d.x,
            y: d.y,
            vx: Math.cos(d.aimAngle) * 210,
            vy: Math.sin(d.aimAngle) * 210,
            life: 2.5,
          });
        }
      } else {
        d.telegraph = 0;
      }
    }

    for (let i = this.droneProjectiles.length - 1; i >= 0; i--) {
      const pr = this.droneProjectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;

      const c = Math.floor(pr.x / TILE_SIZE);
      const r = Math.floor(pr.y / TILE_SIZE);
      if (pr.life <= 0 || isSolidTile(this.world.get(c, r))) {
        this.spawnExplosionParticles(pr.x, pr.y, '#ef4444', 5);
        this.droneProjectiles.splice(i, 1);
        continue;
      }
      if (Math.hypot(pr.x - p.x, pr.y - p.y) < 20) {
        this.damagePlayer(14, 'Sentinel Laser! -14 HP', false);
        this.spawnExplosionParticles(pr.x, pr.y, '#ef4444', 10);
        this.droneProjectiles.splice(i, 1);
      }
    }
  }

  _destroyDrone(idx) {
    const d = this.drones[idx];
    if (!d) return;
    this.defeatedDrones.add(d.id);
    this.drones.splice(idx, 1);
    this.cash += 3500;
    this.score += 250000;
    this.sound.playExplosion(false);
    this.sound.playCash();
    this.spawnExplosionParticles(d.x, d.y, '#38bdf8', 24);
    this.spawnFloatingText(d.x, d.y - 16, 'Sentinel Destroyed! +$3,500', '#38bdf8');
  }

  // ---- Damage & Failure (Salvage Recovery in Evolved, Game Over in Classic) ----
  damagePlayer(amount, label, heavy = false) {
    if (this.gameOver || amount <= 0) return;
    this.player.hull = Math.max(0, this.player.hull - amount);
    if (label || heavy) {
      this.sound.playDamage(heavy);
      this.addShake(heavy ? 12 : 6);
    }
    if (this.inHell && this.boss.active && Math.random() < 0.45) {
      this.hullGlitchTimer = 1.6;
    }
    if (label) {
      this.spawnFloatingText(this.player.x, this.player.y - 24, label, '#f87171');
      this.spawnExplosionParticles(this.player.x, this.player.y, '#ef4444', heavy ? 14 : 7);
    }

    if (this.player.hull <= 0) {
      this.sound.playExplosion(true);
      this.spawnExplosionParticles(this.player.x, this.player.y, '#fb923c', 45);
      this.triggerFailure(label ? `Hull destroyed: ${label}` : 'Your mining pod hull was destroyed.');
    }
  }

  triggerFailure(reason) {
    if (this.isEvolved()) {
      // Fair Push-Your-Luck Salvage Recovery: lose current cargo + 15% cash fee, keep upgrades & highway!
      const lostCargoVal = this.getCargoValue();
      const lostCargoCount = this.cargo.length;
      const salvageFee = Math.floor(this.cash * EVOLVED_SALVAGE_FEE);
      this.cash = Math.max(0, this.cash - salvageFee);
      this.cargo = [];
      this.tripDeepOres = [];
      this.tripUsedWarp = false;
      this.surge = null;
      this.salvageCount++;

      // Return pod safely to surface next to Fuel Station
      this.player.x = 4.5 * TILE_SIZE;
      this.player.y = -POD_HALF_H - 0.01;
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.onGround = true;
      this.player.drilling = null;
      this.player.hull = this.getMaxHull();
      this.player.fuel = Math.max(this.getMaxFuel() * 0.55, 6);
      this.player.heat = 0;
      this.fuelEmptyCountdown = 0;
      this.inHell = false;
      this.altimeterGlitch = false;
      if (this.boss.active && !this.boss.defeated) this.boss.reset();

      this.persistState();
      this.sound.setContinuous(0, 0);
      if (this.onUiEvent) {
        this.onUiEvent('salvage', {
          reason,
          lostCargoCount,
          lostCargoVal,
          salvageFee,
        });
      }
      return;
    }

    // Classic 2004 Mode: Game Over overlay with Load Last Surface Save
    this.gameOver = true;
    this.gameOverReason = reason;
    this.sound.setContinuous(0, 0);
    if (this.onUiEvent) this.onUiEvent('gameover', { reason });
  }

  // ---- Consumables & Subterranean Engineering ----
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

    // Placeable Shaft Infrastructure (Evolved Mode)
    if (key === 'updraftJet' || key === 'piton') {
      const col = Math.floor(p.x / TILE_SIZE);
      const row = Math.floor(p.y / TILE_SIZE);
      if (row < 0 || row >= BEDROCK_ROW || this.world.get(col, row) !== TILE.EMPTY) {
        this.sound.playClank();
        this.spawnFloatingText(p.x, p.y - 24, 'Deploy inside an open shaft!', '#fbbf24');
        return false;
      }
      const kind = key === 'updraftJet' ? 'updraft' : 'piton';
      if (this.world.getStructure(col, row) === kind) {
        this.spawnFloatingText(p.x, p.y - 24, 'Already installed here!', '#94a3b8');
        return false;
      }
      this.items[key]--;
      this.world.setStructure(col, row, kind);
      this.sound.playCash();
      this.spawnExplosionParticles(p.x, p.y, spec.color, 14);
      this.spawnFloatingText(
        p.x,
        p.y - 24,
        kind === 'updraft' ? 'Updraft Jet Installed!' : 'Rest Piton Installed!',
        spec.color
      );
      return true;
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
      p.hull = Math.min(maxH, p.hull + (this.isEvolved() ? 35 : 30));
      this.sound.playCash();
      this.spawnFloatingText(p.x, p.y - 24, `+${this.isEvolved() ? 35 : 30} HP Repaired!`, '#4ade80');
      return true;
    }

    if (key === 'dynamite' || key === 'plasticExplosives') {
      this.items[key]--;
      const isDemo = this.isEvolved() && this.activeModule === 'demolitionist';
      const rad = spec.radius + (isDemo ? 1 : 0);
      const col = Math.floor(p.x / TILE_SIZE);
      const row = Math.floor(p.y / TILE_SIZE);

      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          const r = row + dr;
          const c = col + dc;
          if (r < 0 || r >= WORLD_ROWS || c < 0 || c >= WORLD_COLS) continue;
          const tt = this.world.get(c, r);
          if (tt === TILE.BEDROCK || tt === TILE.HELLSTONE || tt === TILE.FOUNDATION) continue;
          if (isDemo && isMineralTile(tt)) {
            this._collectMineral(tt, (c + 0.5) * TILE_SIZE, (r + 0.5) * TILE_SIZE, c, r);
          }
          this.world.set(c, r, TILE.EMPTY);
        }
      }

      if (this.isEvolved()) {
        for (let dc = -rad; dc <= rad; dc++) {
          this._checkUnstableBouldersAbove(col + dc, row - rad);
        }
        // Destroy nearby Sentinel Drones!
        const blastPx = (rad + 0.9) * TILE_SIZE;
        for (let i = this.drones.length - 1; i >= 0; i--) {
          if (Math.hypot(this.drones[i].x - p.x, this.drones[i].y - p.y) <= blastPx) {
            this._destroyDrone(i);
          }
        }
      }

      this.sound.playExplosion(key === 'plasticExplosives');
      this.addShake(key === 'plasticExplosives' ? 18 : 11);
      this.spawnExplosionParticles(p.x, p.y, '#f97316', key === 'plasticExplosives' ? 42 : 24);

      if (this.inHell && this.boss.active) {
        this.boss.takeExplosiveDamage(p.x, p.y, (rad + 0.8) * TILE_SIZE, spec.bossDamage, this);
      }
      return true;
    }

    if (key === 'quantumTeleporter') {
      this.items[key]--;
      this.tripUsedWarp = true;
      this.sound.playTeleport();
      this.spawnExplosionParticles(p.x, p.y, '#38bdf8', 26);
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
      this.tripUsedWarp = true;
      this.sound.playTeleport();
      this.spawnExplosionParticles(p.x, p.y, '#a855f7', 30);

      // Evolved Mode: 35% beam mass-tax on cargo value so manual Updraft return stays rewarding!
      if (this.isEvolved() && this.cargo.length > 0) {
        for (const entry of this.cargo) {
          if (typeof entry === 'object' && entry !== null) {
            entry.value = Math.max(1, Math.round(entry.value * (1 - EVOLVED_WARP_CARGO_TAX)));
          }
        }
      }

      p.x = 4.5 * TILE_SIZE;
      p.y = -POD_HALF_H - 0.01;
      p.vx = 0;
      p.vy = 0;
      p.onGround = true;
      p.drilling = null;
      this.inHell = false;
      this.altimeterGlitch = false;
      if (this.boss.active && !this.boss.defeated) this.boss.reset();
      this.spawnFloatingText(
        p.x,
        p.y - 24,
        this.isEvolved() ? 'Emergency Warp (-35% cargo tax)' : 'Beamed to Surface!',
        '#c084fc'
      );
      this.persistState();
      return true;
    }

    return false;
  }

  // ---- Surface Shops, Contracts & Rig Modules ----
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

  _recordAlloyContractProgress() {
    if (!this.isEvolved()) return;
    for (const c of this.contracts) {
      if (c.type === 'alloy_craft') {
        c.count = (c.count || 0) + 1;
      }
    }
  }

  _recordSpecialOpProgress(subtype) {
    if (!this.isEvolved()) return;
    for (const c of this.contracts) {
      if (c.type === 'special_op' && c.subtype === subtype) {
        c.count = (c.count || 0) + 1;
      }
    }
  }

  sellAllCargo() {
    if (this.cargo.length === 0) return 0;
    const earned = this.getCargoValue();
    this.mineralsSoldCount += this.cargo.length;

    let contractBonus = 0;
    if (this.isEvolved()) {
      for (let i = this.contracts.length - 1; i >= 0; i--) {
        const c = this.contracts[i];
        let done = false;

        if (c.type === 'ore_quota') {
          for (const entry of this.cargo) {
            const info = this.getCargoItemInfo(entry);
            if (c.targets[info.id] !== undefined) {
              c.progress[info.id] = (c.progress[info.id] || 0) + 1;
            }
          }
          done = Object.entries(c.targets).every(([tid, req]) => (c.progress[tid] || 0) >= req);
        } else if (c.type === 'alloy_craft') {
          done = (c.count || 0) >= c.targetCount;
        } else if (c.type === 'special_op') {
          if (c.subtype === 'clean_trips') {
            const qualified = this.tripDeepOres.filter((d) => d >= c.reqDepth).length;
            if (!this.tripUsedWarp && qualified >= c.reqOres) {
              c.count = (c.count || 0) + 1;
            }
          }
          done = (c.count || 0) >= c.targetCount;
        }

        if (done) {
          contractBonus += c.reward;
          this.score += c.reward * 25;
          this.contracts.splice(i, 1);
        }
      }

      if (contractBonus > 0) {
        this.contracts = generateContractSet(this.maxDepthFt, this.contracts);
        this.spawnFloatingText(this.player.x, this.player.y - 54, `CONTRACT COMPLETE +${formatMoney(contractBonus)}!`, '#fde047');
      }
    }

    const totalPayout = earned + contractBonus;
    this.cash += totalPayout;
    this.cargo = [];
    this.tripDeepOres = [];
    this.tripUsedWarp = false;
    this.sound.playCash();
    this.spawnFloatingText(this.player.x, this.player.y - 34, `+${formatMoney(earned)}!`, '#4ade80');
    this.persistState();
    return totalPayout;
  }

  jettisonCargoIndex(idx) {
    if (idx < 0 || idx >= this.cargo.length) return false;
    this.cargo.splice(idx, 1);
    return true;
  }

  jettisonMineral(tileId) {
    const idx = this.cargo.findIndex((e) => this.getCargoItemInfo(e).id === tileId);
    if (idx === -1) return false;
    this.cargo.splice(idx, 1);
    return true;
  }

  buyUpgrade(category) {
    const spec = UPGRADES[category];
    if (!spec) return false;
    const curTier = this.upgrades[category];
    const nextTier = getUpgradeTierSpec(category, curTier + 1, this.mode);
    if (!nextTier || this.cash < nextTier.price) return false;

    this.cash -= nextTier.price;
    this.upgrades[category] = curTier + 1;

    if (category === 'hull') {
      this.player.hull = this.getMaxHull();
    }
    this.sound.playCash();
    this.persistState();
    return true;
  }

  buyOrEquipModule(moduleKey) {
    if (!this.isEvolved()) return false;
    const mod = RIG_MODULES[moduleKey];
    if (!mod) return false;

    if (this.unlockedModules.includes(moduleKey)) {
      this.activeModule = this.activeModule === moduleKey ? null : moduleKey;
      this.sound.playMineral(4);
      this.persistState();
      return true;
    }

    if (this.cash < mod.price) return false;
    this.cash -= mod.price;
    this.unlockedModules.push(moduleKey);
    this.activeModule = moduleKey;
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
    if (spec.evolvedOnly && !this.isEvolved()) return 0;
    const price = getConsumablePrice(key, this.mode);
    const maxAffordable = Math.floor(this.cash / price);
    const actual = Math.min(qty, maxAffordable);
    if (actual <= 0) return 0;
    this.cash -= actual * price;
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
        const bonus = this.isEvolved() ? (tr.bonusEvolved ?? tr.bonus) : tr.bonus;
        if (bonus > 0) {
          this.cash += bonus;
          this.score += bonus * 10;
        }
        this.emitTransmission({
          ...tr,
          bonus,
          text: !this.isEvolved() && tr.textClassic ? tr.textClassic : tr.text,
        });
        break;
      }
    }
  }

  triggerTransmissionById(id) {
    const tr = TRANSMISSIONS.find((t) => t.id === id);
    if (!tr || this.seenTransmissions.has(id)) return;
    this.seenTransmissions.add(id);
    this.emitTransmission({
      ...tr,
      bonus: this.isEvolved() ? (tr.bonusEvolved ?? tr.bonus) : tr.bonus,
      text: !this.isEvolved() && tr.textClassic ? tr.textClassic : tr.text,
    });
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
    const bounty = this.isEvolved() ? 250000 : 5000000;
    this.cash += bounty;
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
    this.floatingTexts.push({ x, y, text, color, life: 1.5, maxLife: 1.5 });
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
