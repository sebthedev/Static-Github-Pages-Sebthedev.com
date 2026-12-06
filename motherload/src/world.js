import {
  WORLD_COLS,
  WORLD_ROWS,
  BEDROCK_ROW,
  HELL_START_ROW,
  FEET_PER_TILE,
  GAME_MODES,
  TILE,
  MINERALS,
  ARTIFACTS,
  BIOMES,
  BUILDINGS,
  isBuildingFoundation,
} from './constants.js';

// Mulberry32 deterministic PRNG
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class World {
  constructor(seed = Math.floor(Math.random() * 2147483647), mode = GAME_MODES.EVOLVED) {
    this.seed = seed >>> 0;
    this.mode = mode;
    this.cols = WORLD_COLS;
    this.rows = WORLD_ROWS;
    this.tiles = new Uint8Array(this.cols * this.rows);
    this.baseTiles = new Uint8Array(this.cols * this.rows);
    this.diffs = new Map();       // idx -> tile value
    this.structures = new Map();  // idx -> 'updraft' | 'piton'
    this.initialDrones = [];      // { id, col, row, minCol, maxCol }
    this.generate();
  }

  idx(c, r) {
    return r * this.cols + c;
  }

  inBounds(c, r) {
    return c >= 0 && c < this.cols && r >= 0 && r < this.rows;
  }

  get(c, r) {
    if (c < 0 || c >= this.cols) return TILE.BEDROCK;
    if (r < 0) return TILE.EMPTY;
    if (r >= this.rows) return TILE.BEDROCK;
    return this.tiles[r * this.cols + c];
  }

  set(c, r, val, recordDiff = true) {
    if (!this.inBounds(c, r)) return;
    const i = r * this.cols + c;
    this.tiles[i] = val;
    if (recordDiff) {
      if (this.baseTiles[i] === val) {
        this.diffs.delete(i);
      } else {
        this.diffs.set(i, val);
      }
    }
  }

  getStructure(c, r) {
    if (!this.inBounds(c, r)) return null;
    return this.structures.get(this.idx(c, r)) || null;
  }

  setStructure(c, r, kind) {
    if (!this.inBounds(c, r)) return;
    const i = this.idx(c, r);
    if (!kind) this.structures.delete(i);
    else this.structures.set(i, kind);
  }

  getBiome(row) {
    const depthFt = Math.max(0, (row + 1) * FEET_PER_TILE);
    for (const b of BIOMES) {
      if (depthFt <= b.maxDepth) return b;
    }
    return BIOMES[BIOMES.length - 1];
  }

  getStratum(row) {
    return this.getBiome(row);
  }

  getTileHardness(c, r) {
    const t = this.get(c, r);
    const biome = this.getBiome(r);
    if (
      t === TILE.BOULDER ||
      t === TILE.BEDROCK ||
      t === TILE.HELLSTONE ||
      t === TILE.FOUNDATION ||
      t === TILE.MAGMA_VENT
    ) {
      return Infinity;
    }
    if (t === TILE.EMPTY) return 0;
    if (t === TILE.LAVA || t === TILE.GAS) return biome.hardness * 0.9;
    if (t === TILE.GEODE || t === TILE.UNSTABLE_ORE || t === TILE.CORE_RELIC) {
      return biome.hardness * 1.25;
    }
    if (t >= TILE.DIAMOND && t <= TILE.AMAZONITE) return biome.hardness * 1.35;
    if (t >= TILE.IRONIUM) return biome.hardness * 1.1;
    return biome.hardness;
  }

  generate() {
    const rand = mulberry32(this.seed);
    const isEvolved = this.mode === GAME_MODES.EVOLVED;
    this.tiles.fill(TILE.DIRT);
    this.structures.clear();
    this.initialDrones = [];

    const mineralList = Object.values(MINERALS);
    const artifactList = Object.values(ARTIFACTS);

    for (let r = 0; r < BEDROCK_ROW; r++) {
      const depthFt = (r + 1) * FEET_PER_TILE;

      for (let c = 0; c < this.cols; c++) {
        // Row 0: reinforced foundation under surface shops, normal dirt elsewhere
        if (r === 0) {
          this.tiles[this.idx(c, r)] = isBuildingFoundation(c, r) ? TILE.FOUNDATION : TILE.DIRT;
          continue;
        }

        const roll = rand();

        // 1. Natural empty caverns (larger in Crystal Caverns & Pressurized Vaults in Evolved)
        let emptyChance = r < 3 ? 0.0 : Math.min(0.14, 0.03 + (depthFt / 7200) * 0.09);
        if (isEvolved && ((depthFt >= 1400 && depthFt < 2800) || (depthFt >= 4300 && depthFt < 5800))) {
          emptyChance += 0.04;
        }
        if (roll < emptyChance) {
          this.tiles[this.idx(c, r)] = TILE.EMPTY;
          continue;
        }

        // 2. Hazards: Boulders, Lava, Gas, and Evolved Magma Vents
        const boulderChance = depthFt < 180 ? 0 : Math.min(0.08, 0.015 + (depthFt / 7200) * 0.06);
        const lavaChance = depthFt < 2900 ? 0 : Math.min(0.08, ((depthFt - 2900) / 4300) * 0.075);
        const gasChance = depthFt < 4350 ? 0 : Math.min(0.05, ((depthFt - 4350) / 2850) * 0.045);
        const ventChance = isEvolved && depthFt >= 2850 && depthFt < 5600 ? 0.012 : 0;

        const hazRoll = rand();
        if (hazRoll < boulderChance) {
          this.tiles[this.idx(c, r)] = TILE.BOULDER;
          continue;
        }
        if (hazRoll < boulderChance + lavaChance) {
          this.tiles[this.idx(c, r)] = TILE.LAVA;
          continue;
        }
        if (hazRoll < boulderChance + lavaChance + gasChance) {
          this.tiles[this.idx(c, r)] = TILE.GAS;
          continue;
        }
        if (hazRoll < boulderChance + lavaChance + gasChance + ventChance) {
          this.tiles[this.idx(c, r)] = TILE.MAGMA_VENT;
          continue;
        }

        // 3. Evolved Special Nodes: Geodes (1400-5200 ft) & Unstable Veins (1500-6900 ft)
        if (isEvolved) {
          if (depthFt >= 1400 && depthFt <= 5200 && rand() < 0.009) {
            this.tiles[this.idx(c, r)] = TILE.GEODE;
            continue;
          }
          if (depthFt >= 1550 && depthFt <= 6900 && rand() < 0.0055) {
            this.tiles[this.idx(c, r)] = TILE.UNSTABLE_ORE;
            continue;
          }
        }

        // 4. Rare Artifacts (instant cash + score bonuses)
        if (rand() < 0.0028) {
          const eligibleArt = artifactList.filter(
            (a) => depthFt >= a.minDepth && depthFt <= a.maxDepth
          );
          if (eligibleArt.length > 0) {
            const pick = eligibleArt[Math.floor(rand() * eligibleArt.length)];
            this.tiles[this.idx(c, r)] = pick.id;
            continue;
          }
        }

        // 5. Minerals based on depth-weighted bell curves
        const mineralDensity = Math.min(0.31, 0.175 + (depthFt / 7200) * 0.13);
        if (rand() < mineralDensity) {
          const picked = this.pickMineralForDepth(depthFt, rand, mineralList);
          if (picked !== null) {
            this.tiles[this.idx(c, r)] = picked;
            continue;
          }
        }

        this.tiles[this.idx(c, r)] = TILE.DIRT;
      }
    }

    // Carve organic caves (and wider horizontal vaults in Pressurized Vaults for Sentinel Drones)
    const numCaves = isEvolved ? 130 : 110;
    for (let i = 0; i < numCaves; i++) {
      const cr = 8 + Math.floor(rand() * (BEDROCK_ROW - 20));
      const depthFt = (cr + 1) * FEET_PER_TILE;
      const cc = 2 + Math.floor(rand() * (this.cols - 7));
      const isVault = isEvolved && depthFt >= 4300 && depthFt < 5800 && rand() < 0.45;
      const w = isVault ? 5 + Math.floor(rand() * 3) : 1 + Math.floor(rand() * 3);
      const h = isVault ? 2 : 1 + Math.floor(rand() * 2);

      for (let dr = 0; dr < h; dr++) {
        for (let dc = 0; dc < w; dc++) {
          if (isVault || rand() < 0.78) {
            this.tiles[this.idx(cc + dc, cr + dr)] = TILE.EMPTY;
          }
        }
      }

      // Spawn patrolling Core Sentinel Drone in Pressurized Vault chambers (Evolved Mode)
      if (isVault && this.initialDrones.length < 12) {
        this.initialDrones.push({
          id: `drone_${i}`,
          col: cc + Math.floor(w / 2),
          row: cr,
          minCol: cc,
          maxCol: cc + w - 1,
        });
      }
    }

    // Place 4 rare Core Relics in the Abyssal Core (5,900 - 7,000 ft) in Evolved Mode
    if (isEvolved) {
      for (let k = 0; k < 4; k++) {
        const rr = Math.floor((5900 + k * 280 + rand() * 140) / FEET_PER_TILE);
        const rc = 3 + Math.floor(rand() * (this.cols - 6));
        if (rr < BEDROCK_ROW - 2) {
          this.tiles[this.idx(rc, rr)] = TILE.CORE_RELIC;
        }
      }
    }

    // Seed guaranteed starter veins near surface so player can make early Mars Bronze alloys!
    for (let i = 0; i < 18; i++) {
      const sc = 2 + Math.floor(rand() * (this.cols - 4));
      const sr = 2 + Math.floor(rand() * 10);
      this.tiles[this.idx(sc, sr)] = rand() < 0.55 ? TILE.IRONIUM : TILE.BRONZIUM;
    }

    // Row BEDROCK_ROW (576 = 7,200 ft): Impenetrable Bedrock with far-right breach
    for (let c = 0; c < this.cols; c++) {
      this.tiles[this.idx(c, BEDROCK_ROW)] = TILE.BEDROCK;
    }
    for (let c = this.cols - 5; c <= this.cols - 3; c++) {
      this.tiles[this.idx(c, BEDROCK_ROW)] = TILE.DIRT;
      if (this.tiles[this.idx(c, BEDROCK_ROW - 1)] === TILE.BOULDER) {
        this.tiles[this.idx(c, BEDROCK_ROW - 1)] = TILE.AMAZONITE;
      }
    }

    // Hell Boss Chamber: rows 577..601
    for (let r = HELL_START_ROW; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const isWall = c === 0 || c === this.cols - 1 || r >= this.rows - 2;
        const isCeiling = r === HELL_START_ROW && !(c >= this.cols - 5 && c <= this.cols - 3);
        this.tiles[this.idx(c, r)] = isWall || isCeiling ? TILE.HELLSTONE : TILE.EMPTY;
      }
    }

    for (let c = 7; c <= 11; c++) {
      this.tiles[this.idx(c, this.rows - 7)] = TILE.HELLSTONE;
    }
    for (let c = 21; c <= 25; c++) {
      this.tiles[this.idx(c, this.rows - 7)] = TILE.HELLSTONE;
    }

    this.baseTiles.set(this.tiles);
    this.diffs.clear();
  }

  pickMineralForDepth(depthFt, rand, mineralList) {
    let totalWeight = 0;
    const weights = [];
    for (const m of mineralList) {
      if (depthFt < m.minDepth || depthFt > m.maxDepth) {
        weights.push(0);
        continue;
      }
      const halfSpan = Math.max(400, (m.maxDepth - m.minDepth) * 0.55);
      const dist = Math.abs(depthFt - m.peakDepth);
      const w = Math.max(0.06, 1 - dist / halfSpan);
      const rarityFactor =
        m.id === TILE.AMAZONITE ? 0.35 :
        m.id === TILE.DIAMOND ? 0.52 :
        m.id === TILE.RUBY ? 0.7 :
        1.0;
      const finalW = w * rarityFactor;
      weights.push(finalW);
      totalWeight += finalW;
    }
    if (totalWeight <= 0) return null;
    let pick = rand() * totalWeight;
    for (let i = 0; i < mineralList.length; i++) {
      pick -= weights[i];
      if (pick <= 0) return mineralList[i].id;
    }
    return mineralList[0].id;
  }

  triggerEarthquake(playerCol, playerRow) {
    const rand = mulberry32((this.seed ^ Date.now()) >>> 0);
    const mineralList = Object.values(MINERALS);
    let changed = 0;

    for (let r = 3; r < BEDROCK_ROW - 1; r++) {
      const depthFt = (r + 1) * FEET_PER_TILE;
      for (let c = 0; c < this.cols; c++) {
        if (Math.abs(c - playerCol) <= 4 && Math.abs(r - playerRow) <= 4) continue;
        // Never collapse tiles containing player-engineered Updrafts or Pitons!
        if (this.structures.has(this.idx(c, r))) continue;
        if (rand() > 0.12) continue;

        const cur = this.get(c, r);
        if (
          cur === TILE.BEDROCK ||
          cur === TILE.HELLSTONE ||
          cur === TILE.FOUNDATION ||
          cur === TILE.MAGMA_VENT ||
          cur === TILE.CORE_RELIC
        ) {
          continue;
        }

        if (cur === TILE.EMPTY) {
          if (rand() < 0.2) {
            const m = rand() < 0.38 ? this.pickMineralForDepth(depthFt, rand, mineralList) : TILE.DIRT;
            this.set(c, r, m || TILE.DIRT);
            changed++;
          }
        } else if (cur === TILE.DIRT) {
          const rr = rand();
          if (rr < 0.16) {
            const m = this.pickMineralForDepth(depthFt, rand, mineralList);
            if (m) {
              this.set(c, r, m);
              changed++;
            }
          } else if (rr < 0.21 && depthFt > 300) {
            this.set(c, r, TILE.BOULDER);
            changed++;
          }
        }
      }
    }
    return changed;
  }

  restoreShopFoundations() {
    for (const b of BUILDINGS) {
      for (let c = b.colStart; c <= b.colEnd; c++) {
        const i = this.idx(c, 0);
        this.tiles[i] = TILE.FOUNDATION;
        this.baseTiles[i] = TILE.FOUNDATION;
        this.diffs.delete(i);
      }
    }
  }

  serializeDiffs() {
    const out = [];
    for (const [k, v] of this.diffs.entries()) {
      out.push(k, v);
    }
    return out;
  }

  serializeStructures() {
    const out = [];
    for (const [k, v] of this.structures.entries()) {
      out.push(k, v);
    }
    return out;
  }

  applyDiffs(flatArr) {
    this.tiles.set(this.baseTiles);
    this.diffs.clear();
    if (Array.isArray(flatArr)) {
      for (let i = 0; i < flatArr.length - 1; i += 2) {
        const idx = flatArr[i];
        const val = flatArr[i + 1];
        if (idx >= 0 && idx < this.tiles.length) {
          this.tiles[idx] = val;
          if (this.baseTiles[idx] !== val) {
            this.diffs.set(idx, val);
          }
        }
      }
    }
    this.restoreShopFoundations();
  }

  applyStructures(flatArr) {
    this.structures.clear();
    if (!Array.isArray(flatArr)) return;
    for (let i = 0; i < flatArr.length - 1; i += 2) {
      const idx = flatArr[i];
      const val = flatArr[i + 1];
      if (idx >= 0 && idx < this.tiles.length && (val === 'updraft' || val === 'piton')) {
        this.structures.set(idx, val);
      }
    }
  }
}
