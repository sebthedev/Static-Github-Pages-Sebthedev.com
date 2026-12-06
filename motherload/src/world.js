import {
  WORLD_COLS,
  WORLD_ROWS,
  BEDROCK_ROW,
  HELL_START_ROW,
  FEET_PER_TILE,
  TILE,
  MINERALS,
  ARTIFACTS,
  SOIL_STRATA,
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
  constructor(seed = Math.floor(Math.random() * 2147483647)) {
    this.seed = seed >>> 0;
    this.cols = WORLD_COLS;
    this.rows = WORLD_ROWS;
    this.tiles = new Uint8Array(this.cols * this.rows);
    this.baseTiles = new Uint8Array(this.cols * this.rows);
    this.diffs = new Map(); // idx -> tile value (compact save diff)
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

  getStratum(row) {
    const depthFt = Math.max(0, (row + 1) * FEET_PER_TILE);
    for (const s of SOIL_STRATA) {
      if (depthFt <= s.maxDepth) return s;
    }
    return SOIL_STRATA[SOIL_STRATA.length - 1];
  }

  getTileHardness(c, r) {
    const t = this.get(c, r);
    const stratum = this.getStratum(r);
    if (t === TILE.BOULDER || t === TILE.BEDROCK || t === TILE.HELLSTONE || t === TILE.FOUNDATION) return Infinity;
    if (t === TILE.EMPTY) return 0;
    if (t === TILE.LAVA || t === TILE.GAS) return stratum.hardness * 0.9;
    if (t >= TILE.DIAMOND && t <= TILE.AMAZONITE) return stratum.hardness * 1.35;
    if (t >= TILE.IRONIUM) return stratum.hardness * 1.1;
    return stratum.hardness;
  }

  generate() {
    const rand = mulberry32(this.seed);
    this.tiles.fill(TILE.DIRT);

    // Smooth noise helper for cave pockets & mineral veins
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

        // Shallow opening rows: friendly early ironium/bronzium so first runs feel rewarding!
        const roll = rand();

        // 1. Natural empty caverns (more common deeper down, never row 1)
        const emptyChance = r < 3 ? 0.0 : Math.min(0.14, 0.03 + (depthFt / 7200) * 0.09);
        if (roll < emptyChance) {
          this.tiles[this.idx(c, r)] = TILE.EMPTY;
          continue;
        }

        // 2. Hazards: Boulders (from 200 ft), Lava (from 3,100 ft), Gas (from 4,500 ft)
        const boulderChance = depthFt < 180 ? 0 : Math.min(0.085, 0.015 + (depthFt / 7200) * 0.065);
        const lavaChance = depthFt < 3100 ? 0 : Math.min(0.09, ((depthFt - 3100) / 4100) * 0.085);
        const gasChance = depthFt < 4500 ? 0 : Math.min(0.055, ((depthFt - 4500) / 2700) * 0.05);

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

        // 3. Rare Artifacts (very rare instant-cash bonuses)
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

        // 4. Minerals based on depth-weighted bell curves
        const mineralDensity = Math.min(0.32, 0.17 + (depthFt / 7200) * 0.14);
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

    // Carve a few organic small caves (2-3 tiles wide) for authentic subterranean pockets
    const numCaves = 110;
    for (let i = 0; i < numCaves; i++) {
      const cr = 8 + Math.floor(rand() * (BEDROCK_ROW - 20));
      const cc = 2 + Math.floor(rand() * (this.cols - 4));
      const w = 1 + Math.floor(rand() * 3);
      const h = 1 + Math.floor(rand() * 2);
      for (let dr = 0; dr < h; dr++) {
        for (let dc = 0; dc < w; dc++) {
          if (rand() < 0.75) {
            this.tiles[this.idx(cc + dc, cr + dr)] = TILE.EMPTY;
          }
        }
      }
    }

    // Seed guaranteed friendly starter veins right beneath the surface (rows 2..12)
    // so the player immediately hits Ironium & Bronzium in the first 30 seconds!
    for (let i = 0; i < 16; i++) {
      const sc = 2 + Math.floor(rand() * (this.cols - 4));
      const sr = 2 + Math.floor(rand() * 10);
      this.tiles[this.idx(sc, sr)] = rand() < 0.6 ? TILE.IRONIUM : TILE.BRONZIUM;
    }

    // Row BEDROCK_ROW (576 = 7,200 ft): Impenetrable Bedrock barrier with hidden breach on the far right!
    for (let c = 0; c < this.cols; c++) {
      this.tiles[this.idx(c, BEDROCK_ROW)] = TILE.BEDROCK;
    }
    // Hidden 3-tile breach on the far right (cols 29..31) — classic Motherload secret!
    for (let c = this.cols - 5; c <= this.cols - 3; c++) {
      this.tiles[this.idx(c, BEDROCK_ROW)] = TILE.DIRT;
      // Clear a couple tiles right above it so it's findable without boulders blocking
      if (this.tiles[this.idx(c, BEDROCK_ROW - 1)] === TILE.BOULDER) {
        this.tiles[this.idx(c, BEDROCK_ROW - 1)] = TILE.AMAZONITE;
      }
    }

    // Hell Boss Chamber: rows HELL_START_ROW (577) .. WORLD_ROWS - 1 (601)
    // Hollow arena surrounded by indestructible HELLSTONE walls and a solid HELLSTONE floor
    for (let r = HELL_START_ROW; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const isWall = c === 0 || c === this.cols - 1 || r >= this.rows - 2;
        const isCeiling = r === HELL_START_ROW && !(c >= this.cols - 5 && c <= this.cols - 3);
        if (isWall || isCeiling) {
          this.tiles[this.idx(c, r)] = TILE.HELLSTONE;
        } else {
          this.tiles[this.idx(c, r)] = TILE.EMPTY;
        }
      }
    }

    // A couple tactical stone ledges inside the Hell arena for vertical cover/positioning
    for (let c = 7; c <= 11; c++) {
      this.tiles[this.idx(c, this.rows - 7)] = TILE.HELLSTONE;
    }
    for (let c = 21; c <= 25; c++) {
      this.tiles[this.idx(c, this.rows - 7)] = TILE.HELLSTONE;
    }

    // Snapshot baseTiles for compact diff saving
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
      // Bell-like triangular affinity centered on peakDepth
      const halfSpan = Math.max(400, (m.maxDepth - m.minDepth) * 0.55);
      const dist = Math.abs(depthFt - m.peakDepth);
      const w = Math.max(0.06, 1 - dist / halfSpan);
      // Slight scarcity for ultra-high value gems so economy pacing stays crisp
      const rarityFactor =
        m.id === TILE.AMAZONITE ? 0.35 :
        m.id === TILE.DIAMOND ? 0.5 :
        m.id === TILE.RUBY ? 0.68 :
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

  // Trigger a Marsquake: reshuffles a portion of tiles outside a safe bubble around the player
  triggerEarthquake(playerCol, playerRow) {
    const rand = mulberry32((this.seed ^ Date.now()) >>> 0);
    const mineralList = Object.values(MINERALS);
    let changed = 0;

    for (let r = 3; r < BEDROCK_ROW - 1; r++) {
      const depthFt = (r + 1) * FEET_PER_TILE;
      for (let c = 0; c < this.cols; c++) {
        // Protect a generous radius around player so earthquakes feel tense without cheap instakills
        if (Math.abs(c - playerCol) <= 4 && Math.abs(r - playerRow) <= 4) continue;
        // Only mutate ~14% of distant tiles to partially shift caves and refresh ores
        if (rand() > 0.14) continue;

        const cur = this.get(c, r);
        if (cur === TILE.BEDROCK || cur === TILE.HELLSTONE || cur === TILE.FOUNDATION) continue;

        if (cur === TILE.EMPTY) {
          // Some distant tunnels collapse back into dirt or fresh ore
          if (rand() < 0.25) {
            const m = rand() < 0.35 ? this.pickMineralForDepth(depthFt, rand, mineralList) : TILE.DIRT;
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
          } else if (rr < 0.22 && depthFt > 300) {
            this.set(c, r, TILE.BOULDER);
            changed++;
          }
        }
      }
    }
    return changed;
  }

  serializeDiffs() {
    // Store as flat array [idx, val, idx, val, ...] for ultra-compact JSON
    const out = [];
    for (const [k, v] of this.diffs.entries()) {
      out.push(k, v);
    }
    return out;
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
    // Always ensure cells directly underneath surface shops are intact foundations
    this.restoreShopFoundations();
  }
}
