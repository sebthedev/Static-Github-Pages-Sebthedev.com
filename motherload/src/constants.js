// Core game tables for Motherload: Deep Core (Evolved) & Classic 2004 Mode

export const APP_VERSION = 'v10';
export const WORLD_COLS = 34;
export const SURFACE_ROW = 0;       // Row 0 is first underground row; y < 0 is sky/surface
export const BEDROCK_ROW = 576;     // 576 * 12.5 = 7,200 ft
export const HELL_START_ROW = 577;
export const WORLD_ROWS = 602;      // Rows 577..601 form the Hell boss chamber
export const TILE_SIZE = 44;        // Logical canvas pixels per grid tile
export const FEET_PER_TILE = 12.5;  // 8 tiles = 100 ft

export const GAME_MODES = {
  EVOLVED: 'evolved',
  CLASSIC: 'classic',
};

export const TILE = {
  EMPTY: 0,
  DIRT: 1,
  BOULDER: 2,
  LAVA: 3,
  GAS: 4,
  BEDROCK: 5,
  HELLSTONE: 6,
  FOUNDATION: 7,
  GEODE: 8,         // Evolved: cracks open into bonus gems!
  MAGMA_VENT: 9,    // Evolved: rhythmic telegraphed flame geyser
  // Minerals: 10..19
  IRONIUM: 10,
  BRONZIUM: 11,
  SILVERIUM: 12,
  GOLDIUM: 13,
  PLATINIUM: 14,
  EINSTEINIUM: 15,
  EMERALD: 16,
  RUBY: 17,
  DIAMOND: 18,
  AMAZONITE: 19,
  // Rare instant-bonus artifacts: 20..23
  DINO_BONES: 20,
  TREASURE_CHEST: 21,
  MARTIAN_SKELETON: 22,
  RELIGIOUS_ARTIFACT: 23,
  // Evolved special tiles: 24..26
  UNSTABLE_ORE: 24, // Triggers 22s local surge (2.5x value before collapse!)
  CORE_RELIC: 25,   // Grants permanent passive rig perk in Abyssal Core
};

// Base mineral metadata; valueClassic = 2004 Motherload, valueEvolved = compressed anti-inflation curve
export const MINERALS = {
  [TILE.IRONIUM]: {
    id: TILE.IRONIUM,
    key: 'ironium',
    name: 'Ironium',
    value: 30,
    valueEvolved: 40,
    score: 1500,
    weight: 10,
    minDepth: 25,
    peakDepth: 450,
    maxDepth: 2800,
    color: '#9c7863',
    accent: '#d6b49d',
    shape: 'chunk',
  },
  [TILE.BRONZIUM]: {
    id: TILE.BRONZIUM,
    key: 'bronzium',
    name: 'Bronzium',
    value: 60,
    valueEvolved: 75,
    score: 3000,
    weight: 10,
    minDepth: 50,
    peakDepth: 800,
    maxDepth: 3400,
    color: '#c97834',
    accent: '#f5b772',
    shape: 'chunk',
  },
  [TILE.SILVERIUM]: {
    id: TILE.SILVERIUM,
    key: 'silverium',
    name: 'Silverium',
    value: 100,
    valueEvolved: 135,
    score: 5000,
    weight: 10,
    minDepth: 150,
    peakDepth: 1200,
    maxDepth: 4200,
    color: '#b7c4d0',
    accent: '#eef7ff',
    shape: 'nugget',
  },
  [TILE.GOLDIUM]: {
    id: TILE.GOLDIUM,
    key: 'goldium',
    name: 'Goldium',
    value: 250,
    valueEvolved: 260,
    score: 12500,
    weight: 20,
    minDepth: 450,
    peakDepth: 1800,
    maxDepth: 5000,
    color: '#eab308',
    accent: '#fef08a',
    shape: 'nugget',
  },
  [TILE.PLATINIUM]: {
    id: TILE.PLATINIUM,
    key: 'platinium',
    name: 'Platinium',
    value: 750,
    valueEvolved: 480,
    score: 37500,
    weight: 30,
    minDepth: 1100,
    peakDepth: 2600,
    maxDepth: 5800,
    color: '#9dd5e6',
    accent: '#e0fbff',
    shape: 'bar',
  },
  [TILE.EINSTEINIUM]: {
    id: TILE.EINSTEINIUM,
    key: 'einsteinium',
    name: 'Einsteinium',
    value: 2000,
    valueEvolved: 900,
    score: 100000,
    weight: 40,
    minDepth: 1900,
    peakDepth: 3400,
    maxDepth: 6500,
    color: '#34d399',
    accent: '#bbf7d0',
    glow: '#22c55e',
    shape: 'crystal',
  },
  [TILE.EMERALD]: {
    id: TILE.EMERALD,
    key: 'emerald',
    name: 'Emerald',
    value: 5000,
    valueEvolved: 1650,
    score: 250000,
    weight: 55,
    minDepth: 2700,
    peakDepth: 4200,
    maxDepth: 7100,
    color: '#10b981',
    accent: '#a7f3d0',
    glow: '#059669',
    shape: 'gem',
  },
  [TILE.RUBY]: {
    id: TILE.RUBY,
    key: 'ruby',
    name: 'Ruby',
    value: 20000,
    valueEvolved: 2150,
    score: 1000000,
    weight: 70,
    minDepth: 3600,
    peakDepth: 5100,
    maxDepth: 7180,
    color: '#e11d48',
    accent: '#fda4af',
    glow: '#f43f5e',
    shape: 'gem',
  },
  [TILE.DIAMOND]: {
    id: TILE.DIAMOND,
    key: 'diamond',
    name: 'Diamond',
    value: 100000,
    valueEvolved: 3750,
    score: 5000000,
    weight: 85,
    minDepth: 4600,
    peakDepth: 6100,
    maxDepth: 7180,
    color: '#7dd3fc',
    accent: '#ffffff',
    glow: '#38bdf8',
    shape: 'diamond',
  },
  [TILE.AMAZONITE]: {
    id: TILE.AMAZONITE,
    key: 'amazonite',
    name: 'Amazonite',
    value: 500000,
    valueEvolved: 6200,
    score: 5000000,
    weight: 100,
    minDepth: 5600,
    peakDepth: 6850,
    maxDepth: 7180,
    color: '#14b8a6',
    accent: '#ccfbf1',
    glow: '#2dd4bf',
    shape: 'diamond',
  },
};

export function getMineralValue(tileId, mode = GAME_MODES.EVOLVED) {
  const m = MINERALS[tileId];
  if (!m) return 0;
  return mode === GAME_MODES.EVOLVED ? m.valueEvolved : m.value;
}

// Evolved Mode: Smelting Alloy Recipes (fuses 2 adjacent ores into 1 lighter, higher-value alloy!)
export const ALLOY_RECIPES = [
  {
    id: 'mars_bronze',
    name: 'Mars Bronze',
    inputs: [TILE.IRONIUM, TILE.BRONZIUM],
    bonusMult: 1.65,
    color: '#fb923c',
    desc: 'Ironium + Bronzium (+65%, fuses 2->1 slot)',
  },
  {
    id: 'electrum',
    name: 'Electrum',
    inputs: [TILE.SILVERIUM, TILE.GOLDIUM],
    bonusMult: 1.75,
    color: '#fde047',
    desc: 'Silverium + Goldium (+75%, fuses 2->1 slot)',
  },
  {
    id: 'isotope_alloy',
    name: 'Isotope Alloy',
    inputs: [TILE.PLATINIUM, TILE.EINSTEINIUM],
    bonusMult: 1.85,
    color: '#6ee7b7',
    desc: 'Platinium + Einsteinium (+85%, fuses 2->1 slot)',
  },
  {
    id: 'prism_core',
    name: 'Prism Core',
    inputs: [TILE.EMERALD, TILE.RUBY],
    bonusMult: 1.95,
    color: '#f472b6',
    desc: 'Emerald + Ruby (+95%, fuses 2->1 slot)',
  },
  {
    id: 'starheart',
    name: 'Starheart',
    inputs: [TILE.DIAMOND, TILE.AMAZONITE],
    bonusMult: 2.15,
    color: '#67e8f9',
    desc: 'Diamond + Amazonite (+115%, fuses 2->1 slot)',
  },
];

export const ARTIFACTS = {
  [TILE.DINO_BONES]: {
    id: TILE.DINO_BONES,
    name: 'Dinosaur Bones',
    value: 1000,
    valueEvolved: 650,
    score: 5000000,
    minDepth: 300,
    maxDepth: 2800,
    color: '#f5f0dc',
    accent: '#d6ccb2',
  },
  [TILE.TREASURE_CHEST]: {
    id: TILE.TREASURE_CHEST,
    name: 'Treasure Chest',
    value: 5000,
    valueEvolved: 2200,
    score: 5000000,
    minDepth: 1200,
    maxDepth: 4500,
    color: '#b45309',
    accent: '#fbbf24',
  },
  [TILE.MARTIAN_SKELETON]: {
    id: TILE.MARTIAN_SKELETON,
    name: 'Martian Skeleton',
    value: 10000,
    valueEvolved: 5000,
    score: 5000000,
    minDepth: 2400,
    maxDepth: 6000,
    color: '#d9f99d',
    accent: '#84cc16',
  },
  [TILE.RELIGIOUS_ARTIFACT]: {
    id: TILE.RELIGIOUS_ARTIFACT,
    name: 'Religious Artifact',
    value: 50000,
    valueEvolved: 12500,
    score: 5000000,
    minDepth: 4000,
    maxDepth: 7150,
    color: '#facc15',
    accent: '#fef9c3',
  },
};

export function getArtifactValue(tileId, mode = GAME_MODES.EVOLVED) {
  const a = ARTIFACTS[tileId];
  if (!a) return 0;
  return mode === GAME_MODES.EVOLVED ? a.valueEvolved : a.value;
}

// Upgrade trees: Classic uses .price / .value; Evolved overrides priceEvolved / valueEvolved where balanced
export const UPGRADES = {
  drill: {
    label: 'Drill',
    unit: 'ft/s',
    desc: 'Increases digging speed through deeper strata.',
    tiers: [
      { name: 'Stock Drill', price: 0, priceEvolved: 0, value: 20, color: '#94a3b8' },
      { name: 'Silvide Drill', price: 750, priceEvolved: 500, value: 28, color: '#e2e8f0' },
      { name: 'Goldium Drill', price: 2000, priceEvolved: 1600, value: 40, color: '#facc15' },
      { name: 'Emerald Drill', price: 5000, priceEvolved: 4500, value: 52, color: '#10b981' },
      { name: 'Ruby Drill', price: 20000, priceEvolved: 12500, value: 72, color: '#f43f5e' },
      { name: 'Diamond Drill', price: 100000, priceEvolved: 34000, value: 96, color: '#7dd3fc' },
      { name: 'Amazonite Drill', price: 500000, priceEvolved: 88000, value: 125, color: '#2dd4bf' },
    ],
  },
  hull: {
    label: 'Hull',
    unit: 'HP',
    desc: 'Max structural integrity. Upgrading repairs hull to full.',
    tiers: [
      { name: 'Stock Hull', price: 0, priceEvolved: 0, value: 10, valueEvolved: 16, color: '#d97706' },
      { name: 'Ironium Hull', price: 750, priceEvolved: 550, value: 17, valueEvolved: 26, color: '#9ca3af' },
      { name: 'Bronzium Hull', price: 2000, priceEvolved: 1800, value: 30, valueEvolved: 40, color: '#c26d2d' },
      { name: 'Steel Hull', price: 5000, priceEvolved: 5000, value: 50, valueEvolved: 58, color: '#64748b' },
      { name: 'Platinium Hull', price: 20000, priceEvolved: 14500, value: 80, valueEvolved: 82, color: '#7dd3fc' },
      { name: 'Einsteinium Hull', price: 100000, priceEvolved: 38000, value: 120, valueEvolved: 114, color: '#34d399' },
      { name: 'Energy-Shielded Hull', price: 500000, priceEvolved: 95000, value: 180, valueEvolved: 158, color: '#a855f7' },
    ],
  },
  engine: {
    label: 'Engine',
    unit: 'HP',
    desc: 'Boosts thruster power, flight speed, and heavy-cargo lift.',
    tiers: [
      { name: 'Stock Engine', price: 0, priceEvolved: 0, value: 150 },
      { name: 'V4 1600cc', price: 750, priceEvolved: 500, value: 160 },
      { name: 'V4 2.0 Ltr Turbo', price: 2000, priceEvolved: 1600, value: 172 },
      { name: 'V6 3.8 Ltr', price: 5000, priceEvolved: 4500, value: 184 },
      { name: 'V8 Supercharged 5.0 Ltr', price: 20000, priceEvolved: 12500, value: 196 },
      { name: 'V12 6.0 Ltr', price: 100000, priceEvolved: 34000, value: 208 },
      { name: 'V16 Jag Engine', price: 500000, priceEvolved: 88000, value: 222 },
    ],
  },
  fuel: {
    label: 'Fuel Tank',
    unit: 'L',
    desc: 'Extends subterranean expedition range before refueling.',
    tiers: [
      { name: 'Micro Tank', price: 0, priceEvolved: 0, value: 10, valueEvolved: 12 },
      { name: 'Medium Tank', price: 750, priceEvolved: 550, value: 15, valueEvolved: 19 },
      { name: 'Huge Tank', price: 2000, priceEvolved: 1800, value: 25, valueEvolved: 29 },
      { name: 'Gigantic Tank', price: 5000, priceEvolved: 5000, value: 40, valueEvolved: 42 },
      { name: 'Titanic Tank', price: 20000, priceEvolved: 14500, value: 60, valueEvolved: 60 },
      { name: 'Leviathan Tank', price: 100000, priceEvolved: 38000, value: 100, valueEvolved: 84 },
      { name: 'Liquid Compression Tank', price: 500000, priceEvolved: 95000, value: 150, valueEvolved: 112 },
    ],
  },
  radiator: {
    label: 'Radiator',
    unit: '%',
    desc: 'Dissipates mantle heat & lava damage at deep levels.',
    tiers: [
      { name: 'Stock Radiator', price: 0, priceEvolved: 0, value: 0 },
      { name: 'Dual Fans', price: 2000, priceEvolved: 1400, value: 15 },
      { name: 'Single Turbine', price: 5000, priceEvolved: 4200, value: 32 },
      { name: 'Dual Turbines', price: 20000, priceEvolved: 11500, value: 50 },
      { name: 'Puron Cooling', price: 100000, priceEvolved: 30000, value: 68 },
      { name: 'Tri-Turbine Freon Array', price: 500000, priceEvolved: 76000, value: 85 },
    ],
  },
  cargo: {
    label: 'Cargo Bay',
    unit: 'slots',
    desc: 'Increases how many minerals & alloys your pod can haul.',
    tiers: [
      { name: 'Micro Bay', price: 0, priceEvolved: 0, value: 7, valueEvolved: 8 },
      { name: 'Medium Bay', price: 750, priceEvolved: 550, value: 15, valueEvolved: 12 },
      { name: 'Huge Bay', price: 2000, priceEvolved: 1800, value: 25, valueEvolved: 17 },
      { name: 'Gigantic Bay', price: 5000, priceEvolved: 5000, value: 40, valueEvolved: 23 },
      { name: 'Titanic Bay', price: 20000, priceEvolved: 14500, value: 70, valueEvolved: 29 },
      { name: 'Leviathan Bay', price: 100000, priceEvolved: 38000, value: 120, valueEvolved: 36 },
    ],
  },
};

export function getUpgradeTierSpec(cat, tierIdx, mode = GAME_MODES.EVOLVED) {
  const raw = UPGRADES[cat].tiers[tierIdx];
  if (!raw) return null;
  if (mode === GAME_MODES.EVOLVED) {
    return {
      ...raw,
      price: raw.priceEvolved ?? raw.price,
      value: raw.valueEvolved ?? raw.value,
    };
  }
  return raw;
}

// Evolved Mode: 4 Mutually Exclusive Active Rig Modules (swap freely once unlocked)
export const RIG_MODULES = {
  scanner: {
    key: 'scanner',
    name: 'Seismic Scanner',
    price: 2200,
    color: '#38bdf8',
    desc: 'Reveals hidden gas pockets, geodes, and high-value ore glints 4 tiles through solid rock.',
  },
  demolitionist: {
    key: 'demolitionist',
    name: 'Demolitionist Rig',
    price: 4200,
    color: '#f97316',
    desc: 'Dynamite & C4 collect minerals in the blast radius instead of destroying them (+1 blast range).',
  },
  overdrive: {
    key: 'overdrive',
    name: 'Thermal Overdrive',
    price: 6500,
    color: '#ef4444',
    desc: 'Converts pod heat into up to +40% flight thrust and -30% flying fuel burn.',
  },
  refinery: {
    key: 'refinery',
    name: 'Combo Refinery',
    price: 8500,
    color: '#a855f7',
    desc: 'Boosts all Smelt Alloy & Pure Streak bonuses by +35% and preserves chains through 1 dirt tile.',
  },
};

export const CONSUMABLES = {
  updraftJet: {
    key: 'updraftJet',
    name: 'Updraft Jet',
    shortName: 'UP-JET',
    hotkey: 'U',
    price: 1200,
    priceEvolved: 1200,
    evolvedOnly: true,
    desc: 'Installs a permanent zero-fuel upward boost ring (250 ft / 20-tile airflow column + active heat cooling!).',
    requireGround: false,
    color: '#06b6d4',
  },
  piton: {
    key: 'piton',
    name: 'Shaft Piton',
    shortName: 'PITON',
    hotkey: 'B',
    price: 450,
    priceEvolved: 400,
    evolvedOnly: true,
    desc: 'Installs a permanent one-way rest platform in a shaft (fly up through it, land safely on top).',
    requireGround: false,
    color: '#94a3b8',
  },
  reserveFuel: {
    key: 'reserveFuel',
    name: 'Reserve Fuel Tank',
    shortName: 'FUEL',
    hotkey: 'F',
    price: 2000,
    priceEvolved: 1400,
    desc: 'Adds +25 L of emergency fuel anywhere.',
    requireGround: false,
    color: '#f59e0b',
  },
  nanobots: {
    key: 'nanobots',
    name: 'Hull Repair Nanobots',
    shortName: 'REPAIR',
    hotkey: 'R',
    price: 7500,
    priceEvolved: 3200,
    desc: 'Restores +35 HP of hull integrity anywhere.',
    requireGround: false,
    color: '#22c55e',
  },
  dynamite: {
    key: 'dynamite',
    name: 'Dynamite',
    shortName: 'DYN',
    hotkey: 'X',
    price: 2000,
    priceEvolved: 1200,
    desc: 'Blasts a 3x3 area (clears boulders, gas, drones & damages boss). Must be grounded.',
    requireGround: true,
    radius: 1,
    bossDamage: 90,
    color: '#ef4444',
  },
  plasticExplosives: {
    key: 'plasticExplosives',
    name: 'Plastic Explosives',
    shortName: 'C4',
    hotkey: 'C',
    price: 5000,
    priceEvolved: 3200,
    desc: 'Blasts a 5x5 area (240 boss damage). Must be grounded.',
    requireGround: true,
    radius: 2,
    bossDamage: 240,
    color: '#f97316',
  },
  quantumTeleporter: {
    key: 'quantumTeleporter',
    name: 'Quantum Teleporter',
    shortName: 'Q-WARP',
    hotkey: 'Q',
    price: 2000,
    priceEvolved: 1800,
    desc: 'Unstable emergency jump upward near the surface. Must be grounded.',
    requireGround: true,
    color: '#38bdf8',
  },
  matterTransmitter: {
    key: 'matterTransmitter',
    name: 'Matter Transmitter',
    shortName: 'WARP',
    hotkey: 'M',
    price: 10000,
    priceEvolved: 3800,
    desc: 'Beams you straight to Fuel Station. (Deep Core: 35% cargo beam mass-tax — fly home to keep 100%!)',
    requireGround: true,
    color: '#a855f7',
  },
};

export function getConsumablePrice(key, mode = GAME_MODES.EVOLVED) {
  const c = CONSUMABLES[key];
  if (!c) return 0;
  return mode === GAME_MODES.EVOLVED ? (c.priceEvolved ?? c.price) : c.price;
}

export const BUILDINGS = [
  {
    id: 'fuel',
    name: 'Propellant Vendor 12000',
    shortLabel: 'FUEL STATION',
    colStart: 2,
    colEnd: 6,
    color: '#d97706',
    roofColor: '#92400e',
    accent: '#fbbf24',
  },
  {
    id: 'mineral',
    name: 'Mineral Processor 3000',
    shortLabel: 'SELL MINERALS',
    colStart: 9,
    colEnd: 14,
    color: '#0284c7',
    roofColor: '#075985',
    accent: '#38bdf8',
  },
  {
    id: 'upgrade',
    name: 'Autobuy 2000',
    shortLabel: 'UPGRADES',
    colStart: 19,
    colEnd: 24,
    color: '#16a34a',
    roofColor: '#166534',
    accent: '#4ade80',
  },
  {
    id: 'repair',
    name: 'Emendation Station 3500',
    shortLabel: 'REPAIR & ITEMS',
    colStart: 27,
    colEnd: 31,
    color: '#dc2626',
    roofColor: '#991b1b',
    accent: '#f87171',
  },
];

export const FUEL_PRICE_PER_LITER = 2;
export const REPAIR_PRICE_PER_HP = 15;
export const EVOLVED_WARP_CARGO_TAX = 0.35; // 35% mass-tax on cargo when emergency-warping in Evolved Mode
export const EVOLVED_SALVAGE_FEE = 0.15;    // 15% cash salvage fee on pod destruction in Evolved Mode

// 5 Distinct Martian Biomes
export const BIOMES = [
  {
    id: 'rust_basin',
    name: 'Rust Basin',
    minDepth: 0,
    maxDepth: 1400,
    fill: '#8b3e24',
    dark: '#6d2d18',
    spec: '#a65032',
    bg: '#21100c',
    hardness: 1.0,
    ambientHeat: 0,
  },
  {
    id: 'crystal_caverns',
    name: 'Crystal Caverns',
    minDepth: 1400,
    maxDepth: 2800,
    fill: '#6b3248',
    dark: '#4d2033',
    spec: '#8d4862',
    bg: '#1c0e18',
    hardness: 1.22,
    ambientHeat: 0,
  },
  {
    id: 'thermal_mantle',
    name: 'Thermal Mantle',
    minDepth: 2800,
    maxDepth: 4300,
    fill: '#5c241c',
    dark: '#3f1510',
    spec: '#853626',
    bg: '#210c09',
    hardness: 1.45,
    ambientHeat: 4.2,
  },
  {
    id: 'pressurized_vaults',
    name: 'Pressurized Vaults',
    minDepth: 4300,
    maxDepth: 5800,
    fill: '#2b3938',
    dark: '#1b2626',
    spec: '#3f5755',
    bg: '#0d1516',
    hardness: 1.7,
    ambientHeat: 5.8,
  },
  {
    id: 'abyssal_core',
    name: 'Abyssal Core',
    minDepth: 5800,
    maxDepth: 99999,
    fill: '#2e1320',
    dark: '#1a0811',
    spec: '#522136',
    bg: '#15060b',
    hardness: 1.95,
    ambientHeat: 7.4,
  },
];

// Kept for Classic Mode compatibility
export const SOIL_STRATA = BIOMES;

export const TRANSMISSIONS = [
  {
    id: 'welcome',
    depth: 0,
    sender: 'Mr. Natas',
    bonus: 0,
    bonusEvolved: 0,
    text: "Welcome to Mars, miner. Harvest minerals beneath the Martian crust, chain complementary ores into high-value Alloys, and build Updraft Jets in your main shaft so you can rocket home without paying warp taxes. Watch your fuel and heat — good luck!",
    textClassic: "Welcome to Mars, miner. You've been hired to harvest the rich mineral deposits beneath the Martian surface. Drive onto the buildings above ground to refuel, sell minerals, upgrade your pod, and buy emergency supplies. Keep an eye on your fuel gauge, and good luck!",
  },
  {
    id: 'depth_500',
    depth: 500,
    sender: 'Mr. Natas',
    bonus: 1000,
    bonusEvolved: 450,
    text: "Congratulations on reaching a depth of 500 ft! I've wired a bonus for your early progress. Check the Mineral Processor for active Mars Corp Contracts to multiply your payouts.",
  },
  {
    id: 'depth_1000',
    depth: 1000,
    sender: 'Mr. Natas',
    bonus: 3000,
    bonusEvolved: 1200,
    text: "Congratulations on reaching 1,000 ft! Here is a milestone bonus. We're picking up heavy vibrations from the planetary core causing occasional Marsquakes and garbled transmissions. Just ignore them and keep digging!",
  },
  {
    id: 'depth_1750',
    depth: 1750,
    sender: 'Unidentified Source',
    bonus: 0,
    eerie: true,
    text: 'The eyes... oh my god, THE EYES!!!',
  },
  {
    id: 'depth_2100',
    depth: 2100,
    sender: 'Martian Digging Pod #3422-2',
    bonus: 0,
    text: "I'm surprised to find another signal down here in the Crystal Caverns... Crack open the purple Geodes when you spot them, and if you hit a pulsing Unstable Vein, grab what you can and get out before it collapses!",
  },
  {
    id: 'depth_2500',
    depth: 2500,
    sender: 'Unidentified Source',
    bonus: 0,
    eerie: true,
    text: "Is anyone there?! I need help badly!! I can't feel my legs — oh god, he's coming back... OH NO!! PLEASE HELP ME!!!",
  },
  {
    id: 'depth_3100',
    depth: 3100,
    sender: 'Martian Digging Pod #3422-2',
    bonus: 0,
    text: "Welcome to the Thermal Mantle, kid. Upgrade your Radiator to keep your hull cool down here, and time your dashes past the rhythmic Magma Vents while they're dormant.",
  },
  {
    id: 'depth_3500',
    depth: 3500,
    sender: 'Mr. Natas',
    bonus: 25000,
    bonusEvolved: 6000,
    text: "Exceptional depth ratings, miner! I've wired a substantial bonus. Be advised: our sensors detect pressurized gas pockets and rogue sentinel drones below 4,300 ft. DO NOT venture past 6,000 feet. Your contract does not cover it.",
  },
  {
    id: 'depth_4100',
    depth: 4100,
    sender: 'Martian Digging Pod #3422-2',
    bonus: 0,
    eerie: true,
    text: "I shouldn't have come this far down. My engine is fried, my reserves are empty, and the walls are whispering. If anyone reads this... tell my family I'm sorry.",
  },
  {
    id: 'depth_4500',
    depth: 4500,
    sender: 'Martian Digging Pod #10043',
    bonus: 0,
    eerie: true,
    text: "THIS IS IT! I'VE HIT THE MOTHERLOAD! UNTOLD WEALTH IS RIGHT HERE—WAIT... NO! WHAT IS THAT THING?! GET AWAY FROM ME—AAAAARGH!",
  },
  {
    id: 'depth_6200',
    depth: 6200,
    sender: 'Mr. Natas',
    bonus: 0,
    eerie: true,
    text: 'You are violating the terms of your employment! Your altimeter is failing for a reason. Turn back immediately!',
  },
];

export const BOSS_TRANSMISSIONS = {
  intro: {
    sender: 'Mr. Natas',
    eerie: true,
    text: "I told you to turn back... now I have no choice but to kill you. You've served my factories well, but I think I'll take my machine, my money, and your pathetic life now. SEE YOU IN HELL!!!",
  },
  phase2: {
    sender: 'Mr. Natas (True Form)',
    eerie: true,
    text: "Impressive... you dismantled my corporate mech. Now witness my TRUE FORM at the gates of the Martian abyss! Drop your explosives if you dare!",
  },
  victory: {
    sender: 'Mars Orbital Command',
    eerie: false,
    text: "Unbelievable! You defeated Mr. Natas and shattered the hellish core beneath Mars! A heroism bounty has been wired to your account. You can return to the surface to keep mining in endless mode anytime.",
  },
};

export function isMineralTile(t) {
  return t >= TILE.IRONIUM && t <= TILE.AMAZONITE;
}

export function isArtifactTile(t) {
  return t >= TILE.DINO_BONES && t <= TILE.RELIGIOUS_ARTIFACT;
}

export function isSolidTile(t) {
  return t !== TILE.EMPTY;
}

export function isBuildingFoundation(col, row) {
  if (row !== 0) return false;
  for (const b of BUILDINGS) {
    if (col >= b.colStart && col <= b.colEnd) return true;
  }
  return false;
}

export function formatMoney(n) {
  return '$' + Math.floor(n).toLocaleString('en-US');
}
