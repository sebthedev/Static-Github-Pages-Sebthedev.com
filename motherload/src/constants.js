// Core game tables faithfully modeled on XGen Studios' Motherload (2004)

export const APP_VERSION = 'v6';
export const WORLD_COLS = 34;
export const SURFACE_ROW = 0;       // Row 0 is the first underground soil row; y < 0 is sky/surface
export const BEDROCK_ROW = 576;     // 576 * 12.5 = 7,200 ft
export const HELL_START_ROW = 577;
export const WORLD_ROWS = 602;      // Rows 577..601 form the Hell boss chamber
export const TILE_SIZE = 44;        // Logical canvas pixels per grid tile
export const FEET_PER_TILE = 12.5;  // 8 tiles = 100 ft

export const TILE = {
  EMPTY: 0,
  DIRT: 1,
  BOULDER: 2,
  LAVA: 3,
  GAS: 4,
  BEDROCK: 5,
  HELLSTONE: 6,
  FOUNDATION: 7,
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
};

export const MINERALS = {
  [TILE.IRONIUM]: {
    id: TILE.IRONIUM,
    key: 'ironium',
    name: 'Ironium',
    value: 30,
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
    score: 3000,
    weight: 10,
    minDepth: 50,
    peakDepth: 750,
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
    score: 5000,
    weight: 10,
    minDepth: 150,
    peakDepth: 1100,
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
    score: 12500,
    weight: 20,
    minDepth: 350,
    peakDepth: 1600,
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
    score: 37500,
    weight: 30,
    minDepth: 900,
    peakDepth: 2400,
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
    score: 100000,
    weight: 40,
    minDepth: 1700,
    peakDepth: 3200,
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
    score: 250000,
    weight: 60,
    minDepth: 2500,
    peakDepth: 4100,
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
    score: 1000000,
    weight: 80,
    minDepth: 3400,
    peakDepth: 5000,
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
    score: 5000000,
    weight: 100,
    minDepth: 4400,
    peakDepth: 6000,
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
    score: 5000000,
    weight: 120,
    minDepth: 5500,
    peakDepth: 6800,
    maxDepth: 7180,
    color: '#14b8a6',
    accent: '#ccfbf1',
    glow: '#2dd4bf',
    shape: 'diamond',
  },
};

export const ARTIFACTS = {
  [TILE.DINO_BONES]: {
    id: TILE.DINO_BONES,
    name: 'Dinosaur Bones',
    value: 1000,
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
    score: 5000000,
    minDepth: 4000,
    maxDepth: 7150,
    color: '#facc15',
    accent: '#fef9c3',
  },
};

export const UPGRADES = {
  drill: {
    label: 'Drill',
    unit: 'ft/s',
    desc: 'Increases digging speed through rock and ore.',
    tiers: [
      { name: 'Stock Drill', price: 0, value: 20, color: '#94a3b8' },
      { name: 'Silvide Drill', price: 750, value: 28, color: '#e2e8f0' },
      { name: 'Goldium Drill', price: 2000, value: 40, color: '#facc15' },
      { name: 'Emerald Drill', price: 5000, value: 50, color: '#10b981' },
      { name: 'Ruby Drill', price: 20000, value: 70, color: '#f43f5e' },
      { name: 'Diamond Drill', price: 100000, value: 95, color: '#7dd3fc' },
      { name: 'Amazonite Drill', price: 500000, value: 120, color: '#2dd4bf' },
    ],
  },
  hull: {
    label: 'Hull',
    unit: 'HP',
    desc: 'Max structural integrity. Upgrading repairs hull to full.',
    tiers: [
      { name: 'Stock Hull', price: 0, value: 10, color: '#d97706' },
      { name: 'Ironium Hull', price: 750, value: 17, color: '#9ca3af' },
      { name: 'Bronzium Hull', price: 2000, value: 30, color: '#c26d2d' },
      { name: 'Steel Hull', price: 5000, value: 50, color: '#64748b' },
      { name: 'Platinium Hull', price: 20000, value: 80, color: '#7dd3fc' },
      { name: 'Einsteinium Hull', price: 100000, value: 120, color: '#34d399' },
      { name: 'Energy-Shielded Hull', price: 500000, value: 180, color: '#a855f7' },
    ],
  },
  engine: {
    label: 'Engine',
    unit: 'HP',
    desc: 'Boosts thruster power, flight speed, and heavy-cargo lift.',
    tiers: [
      { name: 'Stock Engine', price: 0, value: 150 },
      { name: 'V4 1600cc', price: 750, value: 160 },
      { name: 'V4 2.0 Ltr Turbo', price: 2000, value: 170 },
      { name: 'V6 3.8 Ltr', price: 5000, value: 180 },
      { name: 'V8 Supercharged 5.0 Ltr', price: 20000, value: 190 },
      { name: 'V12 6.0 Ltr', price: 100000, value: 200 },
      { name: 'V16 Jag Engine', price: 500000, value: 210 },
    ],
  },
  fuel: {
    label: 'Fuel Tank',
    unit: 'L',
    desc: 'Extends subterranean expedition range before refueling.',
    tiers: [
      { name: 'Micro Tank', price: 0, value: 10 },
      { name: 'Medium Tank', price: 750, value: 15 },
      { name: 'Huge Tank', price: 2000, value: 25 },
      { name: 'Gigantic Tank', price: 5000, value: 40 },
      { name: 'Titanic Tank', price: 20000, value: 60 },
      { name: 'Leviathan Tank', price: 100000, value: 100 },
      { name: 'Liquid Compression Tank', price: 500000, value: 150 },
    ],
  },
  radiator: {
    label: 'Radiator',
    unit: '%',
    desc: 'Dissipates thermal damage from deep Martian lava pockets.',
    tiers: [
      { name: 'Stock Radiator', price: 0, value: 0 },
      { name: 'Dual Fans', price: 2000, value: 10 },
      { name: 'Single Turbine', price: 5000, value: 25 },
      { name: 'Dual Turbines', price: 20000, value: 40 },
      { name: 'Puron Cooling', price: 100000, value: 60 },
      { name: 'Tri-Turbine Freon Array', price: 500000, value: 80 },
    ],
  },
  cargo: {
    label: 'Cargo Bay',
    unit: 'cu ft',
    desc: 'Increases how many minerals your pod can haul per trip.',
    tiers: [
      { name: 'Micro Bay', price: 0, value: 7 },
      { name: 'Medium Bay', price: 750, value: 15 },
      { name: 'Huge Bay', price: 2000, value: 25 },
      { name: 'Gigantic Bay', price: 5000, value: 40 },
      { name: 'Titanic Bay', price: 20000, value: 70 },
      { name: 'Leviathan Bay', price: 100000, value: 120 },
    ],
  },
};

export const CONSUMABLES = {
  reserveFuel: {
    key: 'reserveFuel',
    name: 'Reserve Fuel Tank',
    shortName: 'FUEL',
    hotkey: 'F',
    price: 2000,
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
    desc: 'Restores +30 HP of hull integrity anywhere.',
    requireGround: false,
    color: '#22c55e',
  },
  dynamite: {
    key: 'dynamite',
    name: 'Dynamite',
    shortName: 'DYN',
    hotkey: 'X',
    price: 2000,
    desc: 'Blasts a 3x3 area (clears boulders & damages boss). Must be grounded.',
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
    desc: 'Unstable warp upward near the surface. Must be grounded.',
    requireGround: true,
    color: '#38bdf8',
  },
  matterTransmitter: {
    key: 'matterTransmitter',
    name: 'Matter Transmitter',
    shortName: 'SURFACE',
    hotkey: 'M',
    price: 10000,
    desc: 'Safely teleports pod straight to the Fuel Station. Must be grounded.',
    requireGround: true,
    color: '#a855f7',
  },
};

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

export const TRANSMISSIONS = [
  {
    id: 'welcome',
    depth: 0,
    sender: 'Mr. Natas',
    bonus: 0,
    text: "Welcome to Mars, miner. You've been hired to harvest the rich mineral deposits beneath the Martian surface. Drive onto the buildings above ground to refuel, sell minerals, upgrade your pod, and buy emergency supplies. Keep an eye on your fuel gauge, and good luck!",
  },
  {
    id: 'depth_500',
    depth: 500,
    sender: 'Mr. Natas',
    bonus: 1000,
    text: "Congratulations on reaching a depth of 500 ft! I've wired a $1,000 bonus to your account for your early progress. Keep hauling those minerals back to the surface.",
  },
  {
    id: 'depth_1000',
    depth: 1000,
    sender: 'Mr. Natas',
    bonus: 3000,
    text: "Congratulations on reaching 1,000 ft! Here is a $3,000 bonus for your excellent work. We're picking up heavy vibrations from the planetary core causing occasional Marsquakes and garbled misdirected transmissions. Just ignore them and keep digging!",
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
    text: "I'm surprised to find another signal down here... I'm the only miner who hasn't disappeared in the past three years. Next week I finally get to retire wealthy to the moons of Jupiter with my wife and three daughters.",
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
    text: "How are you making out, kid? Thought I'd give you a tip: don't neglect your radiator. I ran into a Lava pocket a moment ago, and my turbine cooling dissipated the heat enough to save my hull.",
  },
  {
    id: 'depth_3500',
    depth: 3500,
    sender: 'Mr. Natas',
    bonus: 25000,
    text: "Exceptional depth ratings, miner! I've wired a $25,000 bonus. Be advised: our sensors detect volatile natural gas pockets accumulating deeper down. Exercise extreme caution, and DO NOT under any circumstances venture past 6,000 feet. Your contract does not cover it.",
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
    text: "Unbelievable! You defeated Mr. Natas and shattered the hellish core beneath Mars! A $5,000,000 heroism bounty has been wired to your account. You can return to the surface to keep mining in endless mode anytime.",
  },
};

export const SOIL_STRATA = [
  { maxDepth: 600,  fill: '#8b3e24', dark: '#6d2d18', spec: '#a65032', hardness: 1.0 },
  { maxDepth: 1500, fill: '#7c341f', dark: '#5e2313', spec: '#98472e', hardness: 1.12 },
  { maxDepth: 2600, fill: '#692b1e', dark: '#4d1d13', spec: '#813827', hardness: 1.25 },
  { maxDepth: 3800, fill: '#552524', dark: '#3d1717', spec: '#6c3231', hardness: 1.4 },
  { maxDepth: 5000, fill: '#432028', dark: '#2d141a', spec: '#592d37', hardness: 1.58 },
  { maxDepth: 6200, fill: '#351b26', dark: '#220f18', spec: '#4a2635', hardness: 1.75 },
  { maxDepth: 99999, fill: '#2c141d', dark: '#1c0a11', spec: '#471d29', hardness: 1.95 },
];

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
