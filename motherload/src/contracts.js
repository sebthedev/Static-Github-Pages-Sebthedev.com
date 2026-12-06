import { TILE, MINERALS, ALLOY_RECIPES, formatMoney } from './constants.js';

// Mars Corp Surface Contracts for Evolved Mode
// Varied multi-trip objectives (~10-16 per full 50-trip campaign) that reward exploration,
// alloy smelting, geode hunting, surge veins, and manual Updraft returns

let _contractSeq = 1;

export function generateContractSet(maxDepthFt = 0, existing = []) {
  const out = [...existing];
  const hasType = (type) => out.some((c) => c.type === type);

  if (!hasType('ore_quota')) {
    out.push(makeOreQuotaContract(maxDepthFt));
  }
  if (!hasType('alloy_craft')) {
    out.push(makeAlloyContract(maxDepthFt));
  }
  if (!hasType('special_op')) {
    out.push(makeSpecialOpContract(maxDepthFt));
  }
  return out.slice(0, 3);
}

function makeOreQuotaContract(maxDepthFt) {
  const id = `c_${Date.now()}_${_contractSeq++}`;
  if (maxDepthFt < 1000) {
    return {
      id,
      type: 'ore_quota',
      title: 'Rust Basin Survey',
      desc: 'Sell 10 Ironium + 6 Bronzium (cumulative)',
      targets: { [TILE.IRONIUM]: 10, [TILE.BRONZIUM]: 6 },
      progress: { [TILE.IRONIUM]: 0, [TILE.BRONZIUM]: 0 },
      reward: 750,
    };
  }
  if (maxDepthFt < 2600) {
    return {
      id,
      type: 'ore_quota',
      title: 'Mid-Strata Extraction',
      desc: 'Sell 10 Silverium + 7 Goldium',
      targets: { [TILE.SILVERIUM]: 10, [TILE.GOLDIUM]: 7 },
      progress: { [TILE.SILVERIUM]: 0, [TILE.GOLDIUM]: 0 },
      reward: 2400,
    };
  }
  if (maxDepthFt < 4400) {
    return {
      id,
      type: 'ore_quota',
      title: 'Mantle Assay',
      desc: 'Sell 8 Platinium + 6 Einsteinium',
      targets: { [TILE.PLATINIUM]: 8, [TILE.EINSTEINIUM]: 6 },
      progress: { [TILE.PLATINIUM]: 0, [TILE.EINSTEINIUM]: 0 },
      reward: 6500,
    };
  }
  return {
    id,
    type: 'ore_quota',
    title: 'Abyssal Gem Order',
    desc: 'Sell 7 Emerald + 6 Ruby',
    targets: { [TILE.EMERALD]: 7, [TILE.RUBY]: 6 },
    progress: { [TILE.EMERALD]: 0, [TILE.RUBY]: 0 },
    reward: 17500,
  };
}

function makeAlloyContract(maxDepthFt) {
  const id = `c_${Date.now()}_${_contractSeq++}`;
  if (maxDepthFt < 1400) {
    return {
      id,
      type: 'alloy_craft',
      title: 'Foundry Apprentice',
      desc: 'Smelt 5 Alloys (mine complementary ores consecutively)',
      targetCount: 5,
      count: 0,
      reward: 950,
    };
  }
  if (maxDepthFt < 3600) {
    return {
      id,
      type: 'alloy_craft',
      title: 'Alloy Specialist',
      desc: 'Smelt 9 Alloys or Pure Veins',
      targetCount: 9,
      count: 0,
      reward: 3800,
    };
  }
  return {
    id,
    type: 'alloy_craft',
    title: 'Master Metallurgist',
    desc: 'Smelt 12 High-Grade Alloys',
    targetCount: 12,
    count: 0,
    reward: 13500,
  };
}

function makeSpecialOpContract(maxDepthFt) {
  const id = `c_${Date.now()}_${_contractSeq++}`;
  if (maxDepthFt < 1400) {
    return {
      id,
      type: 'special_op',
      subtype: 'clean_trips',
      title: 'Manual Ascent Mastery',
      desc: 'Complete 2 manual climbs with 6+ ores below -450 ft (no Warp)',
      reqDepth: 450,
      reqOres: 6,
      targetCount: 2,
      count: 0,
      reward: 1100,
    };
  }
  if (maxDepthFt < 3200) {
    return {
      id,
      type: 'special_op',
      subtype: 'geodes',
      title: 'Geode Prospector',
      desc: 'Crack open 3 Crystal Geodes in the caverns',
      targetCount: 3,
      count: 0,
      reward: 3400,
    };
  }
  if (maxDepthFt < 4800) {
    return {
      id,
      type: 'special_op',
      subtype: 'surges',
      title: 'Surge Extractor',
      desc: 'Trigger & harvest from 2 Unstable Motherlode Veins',
      targetCount: 2,
      count: 0,
      reward: 7800,
    };
  }
  return {
    id,
    type: 'special_op',
    subtype: 'clean_trips',
    title: 'Abyssal Highway Ace',
    desc: 'Complete 2 manual climbs with 12+ ores below -4,500 ft (no Warp)',
    reqDepth: 4500,
    reqOres: 12,
    targetCount: 2,
    count: 0,
    reward: 19500,
  };
}

export function formatContractProgress(c) {
  if (c.type === 'ore_quota') {
    const parts = Object.entries(c.targets).map(([tid, req]) => {
      const m = MINERALS[Number(tid)];
      const cur = Math.min(req, c.progress[tid] || 0);
      return `${m ? m.name : 'Ore'} ${cur}/${req}`;
    });
    return parts.join(' • ');
  }
  if (c.type === 'alloy_craft') {
    return `${Math.min(c.targetCount, c.count || 0)}/${c.targetCount} Alloys`;
  }
  if (c.type === 'special_op') {
    const label =
      c.subtype === 'geodes' ? 'Geodes' :
      c.subtype === 'surges' ? 'Surges' :
      'Clean Trips';
    return `${Math.min(c.targetCount, c.count || 0)}/${c.targetCount} ${label}`;
  }
  return '';
}

export function findAlloyRecipe(tileA, tileB) {
  for (const r of ALLOY_RECIPES) {
    if (
      (r.inputs[0] === tileA && r.inputs[1] === tileB) ||
      (r.inputs[0] === tileB && r.inputs[1] === tileA)
    ) {
      return r;
    }
  }
  return null;
}
