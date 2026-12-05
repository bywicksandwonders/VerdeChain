import {
  BUILDING_RENOVATIONS,
  BUSINESS_UNLOCK_GROWTH_TIER,
  CITY_BUSINESSES,
  CITY_UPGRADES,
  GROW_PROPERTIES,
  GROW_PROPERTY_ORDER,
  TASHA_MINING_TIERS,
} from '../data/catalog';
import { INITIAL_CITIZENS, MOVE_IN_CITIZENS_POOL } from '../data/citizens';
import {
  CityBusinessId,
  CityStatusDriver,
  CityStatusMetrics,
  CityUpgradeId,
  GameState,
} from '../types/game';

export const GROWTH_TIER_LABELS = [
  'Distressed District',
  'First Revival',
  'Booming Commerce',
  'Skyline Expansion',
  'Metropolis Renaissance',
] as const;

export const GROWTH_TIER_THRESHOLDS = [0, 12, 32, 56, 80] as const;

const BUSINESS_HOST_BUILDING_MAP: Record<string, CityBusinessId> = {
  b_sw_2: 'biz_bodega',
  b_sw_3: 'biz_laundromat',
  b_nw_1: 'biz_auto',
  b_nw_2: 'biz_lounge',
  b_nw_3: 'biz_diner',
  b_cs_1: 'biz_records',
  b_cn_1: 'biz_pharmacy',
  b_ne_2: 'biz_courier',
  b_se_2: 'biz_bakery',
  b_sw_5: 'biz_cybercafe',
  b_cn_4: 'biz_roastery',
  b_nw_7: 'biz_hardware',
  b_se_4: 'biz_bistro',
};

function countCivicLevels(state: GameState): {
  totalCivicLevels: number;
  builtCount: number;
  maxCivicLevels: number;
  getLevel: (id: CityUpgradeId) => number;
} {
  const upgrades = state.cityUpgrades || ({} as Record<CityUpgradeId, boolean>);
  const levels = state.civicLevels || ({} as Record<CityUpgradeId, number>);
  let totalCivicLevels = 0;
  let builtCount = 0;
  const getLevel = (id: CityUpgradeId) => levels[id] ?? (upgrades[id] ? 1 : 0);
  for (const u of CITY_UPGRADES) {
    const lvl = getLevel(u.id);
    totalCivicLevels += lvl;
    if (lvl > 0) builtCount += 1;
  }
  return {
    totalCivicLevels,
    builtCount,
    maxCivicLevels: CITY_UPGRADES.length * 3,
    getLevel,
  };
}

export function getTownGrowthScorePct(state: GameState): number {
  const civic = countCivicLevels(state);

  let bizLevels = 0;
  const owned = state.ownedBusinesses || {};
  for (const b of CITY_BUSINESSES) {
    bizLevels += owned[b.id]?.level ?? 0;
  }

  let renoLevels = 0;
  const bUpgrades = state.buildingUpgrades || {};
  for (const r of BUILDING_RENOVATIONS) {
    renoLevels += bUpgrades[r.buildingId] ?? 0;
  }

  let unlockedSites = 0;
  if (state.sites) {
    for (const id of GROW_PROPERTY_ORDER) {
      if (state.sites[id]?.unlocked) unlockedSites += 1;
    }
  }

  const tashaTier = state.tashaMining?.tier ?? 0;
  const civicRatio = civic.maxCivicLevels > 0 ? civic.totalCivicLevels / civic.maxCivicLevels : 0;
  const bizMax = 13 * 3;
  const renoMax = BUILDING_RENOVATIONS.length * 3;
  const privateRatio =
    bizMax + renoMax > 0
      ? Math.min(1, (bizLevels + renoLevels + tashaTier * 1.25) / (bizMax + renoMax))
      : 0;
  const siteBonus = Math.min(12, unlockedSites * 2.5);

  const raw = civicRatio * 52 + privateRatio * 38 + siteBonus;
  return Math.max(0, Math.min(100, Math.round(raw)));
}

export function getTownGrowthTier(state: GameState): 0 | 1 | 2 | 3 | 4 {
  const pct = getTownGrowthScorePct(state);
  if (pct >= GROWTH_TIER_THRESHOLDS[4]) return 4;
  if (pct >= GROWTH_TIER_THRESHOLDS[3]) return 3;
  if (pct >= GROWTH_TIER_THRESHOLDS[2]) return 2;
  if (pct >= GROWTH_TIER_THRESHOLDS[1]) return 1;
  return 0;
}

export function getAutoGrowthBuildingLevel(state: GameState): 0 | 1 | 2 | 3 {
  const tier = getTownGrowthTier(state);
  if (tier >= 4) return 3;
  if (tier >= 2) return 2;
  if (tier >= 1) return 1;
  return 0;
}

export function getEffectiveBuildingLevel(state: GameState, buildingId: string): number {
  const direct = state.buildingUpgrades?.[buildingId] ?? 0;
  const bizId = BUSINESS_HOST_BUILDING_MAP[buildingId];
  const bizLevel = bizId ? state.ownedBusinesses?.[bizId]?.level ?? 0 : 0;
  const autoLevel = getAutoGrowthBuildingLevel(state);
  return Math.max(0, Math.min(3, Math.max(direct, bizLevel, autoLevel)));
}

export function getBusinessUnlockTier(businessId: CityBusinessId): 0 | 1 | 2 | 3 {
  return BUSINESS_UNLOCK_GROWTH_TIER[businessId] ?? 0;
}

export function isBusinessUnlockedByGrowth(
  state: GameState,
  businessId: CityBusinessId
): boolean {
  const ownedLevel = state.ownedBusinesses?.[businessId]?.level ?? 0;
  if (ownedLevel > 0) return true;
  return getTownGrowthTier(state) >= getBusinessUnlockTier(businessId);
}

export function getCityStatusMetrics(state: GameState): CityStatusMetrics {
  const growthPct = getTownGrowthScorePct(state);
  const growthTier = getTownGrowthTier(state);
  const growthTierLabel = GROWTH_TIER_LABELS[growthTier];
  const autoBuildingBonusLevel = getAutoGrowthBuildingLevel(state);

  const civic = countCivicLevels(state);
  const parkLvl = civic.getLevel('greenwayPark');
  const libraryLvl = civic.getLevel('publicLibrary');
  const schoolLvl = civic.getLevel('publicSchool');
  const hospitalLvl = civic.getLevel('communityHospital');
  const fireLvl = civic.getLevel('fireStation');
  const policeLvl = civic.getLevel('policeStation');
  const lightsLvl = civic.getLevel('streetlights');
  const roadsLvl = civic.getLevel('repavedRoads');
  const transitLvl = civic.getLevel('transitShelters');
  const aptLvl = civic.getLevel('newApartments');

  let ownedBizCount = 0;
  let rooftopGrantsCount = 0;
  let rooftopVitalityBonus = 0;
  let bizLevelsTotal = 0;
  let dailyBizProfit = 0;
  let dailyBizSpillover = 0;
  let businessAssetValue = 0;
  let unlockedBusinessCount = 0;
  let baselineDistrictDaily = 0;

  const owned = state.ownedBusinesses || {};
  for (const def of CITY_BUSINESSES) {
    baselineDistrictDaily += def.baselineLocalRevenueLTC;
    if (isBusinessUnlockedByGrowth(state, def.id)) {
      unlockedBusinessCount += 1;
    }
    const st = owned[def.id];
    if (st && st.level > 0) {
      const idx = Math.min(2, Math.max(0, st.level - 1));
      ownedBizCount += 1;
      if (def.ownershipModel === 'local_grant') {
        rooftopGrantsCount += 1;
      }
      if (def.vitalityBonus) {
        rooftopVitalityBonus += def.vitalityBonus[idx];
      }
      bizLevelsTotal += st.level;
      dailyBizProfit += def.dailyNetProfitLTC[idx];
      dailyBizSpillover += def.dailyLocalSpilloverLTC[idx];
      businessAssetValue +=
        def.buyCostLTC +
        (st.level >= 2 ? def.upgradeCosts[0] : 0) +
        (st.level >= 3 ? def.upgradeCosts[1] : 0);
    }
  }

  const tashaMiningTier = state.tashaMining?.tier ?? 0;
  const tashaDef =
    tashaMiningTier > 0
      ? TASHA_MINING_TIERS.find((t) => t.tier === tashaMiningTier) ?? null
      : null;
  const tashaDailyLTC = tashaDef ? tashaDef.dailyPayoutLTC + tashaDef.dailyCivicSpilloverLTC : 0;
  const tashaAssetValue = state.tashaMining?.totalInvestedLTC ?? 0;

  let renoLevelsTotal = 0;
  let renoAssetValue = 0;
  let renoDailyRent = 0;
  const bUpgrades = state.buildingUpgrades || {};
  for (const r of BUILDING_RENOVATIONS) {
    const lvl = bUpgrades[r.buildingId] ?? 0;
    if (lvl > 0) {
      const idx = Math.min(2, Math.max(0, lvl - 1));
      renoLevelsTotal += lvl;
      renoDailyRent += r.dailyRentLTC[idx];
      for (let i = 0; i < lvl; i++) {
        renoAssetValue += r.upgradeCosts[i];
      }
    }
  }

  let civicAssetValue = 0;
  for (const u of CITY_UPGRADES) {
    const lvl = civic.getLevel(u.id);
    if (lvl >= 1) civicAssetValue += u.costLTC;
    if (lvl >= 2) civicAssetValue += u.upgradeCosts[0];
    if (lvl >= 3) civicAssetValue += u.upgradeCosts[1];
  }

  let siteAssetValue = 0;
  if (state.sites) {
    for (const id of GROW_PROPERTY_ORDER) {
      const s = state.sites[id];
      if (s?.unlocked) {
        siteAssetValue += Math.max(0.4, GROW_PROPERTIES[s.siteId].depositLTC);
      }
    }
  }

  // Population & housing capacity
  const baseCapacity = INITIAL_CITIZENS.length + aptLvl * 3;
  const towerCapacityBonus =
    (growthTier >= 1 ? 4 : 0) +
    (growthTier >= 2 ? 4 : 0) +
    (growthTier >= 3 ? 4 : 0) +
    (growthTier >= 4 ? 4 : 0);
  const maxPool = INITIAL_CITIZENS.length + MOVE_IN_CITIZENS_POOL.length;
  const housingCapacity = Math.min(maxPool + 9, baseCapacity + towerCapacityBonus);
  const population = (state.citizens || INITIAL_CITIZENS).length;
  const movedInCount = Math.max(0, population - INITIAL_CITIZENS.length);

  // Happiness Drivers & Total (0 - 100%)
  const parkCultureBoost = parkLvl * 4 + libraryLvl * 4 + schoolLvl * 3;
  const safetyCareBoost = hospitalLvl * 4 + fireLvl * 3 + policeLvl * 3;
  const infrastructureBoost =
    lightsLvl * 2 +
    roadsLvl * 2 +
    transitLvl * 2 +
    aptLvl * 3 +
    Math.round((tashaDef?.vitalityBoost ?? 0) * 0.35);
  const commerceBoost = Math.min(
    24,
    ownedBizCount * 2 +
      Math.round((bizLevelsTotal + renoLevelsTotal) * 0.45) +
      Math.round(rooftopVitalityBonus * 0.25)
  );
  const heatDrag = Math.round(Math.max(0, (state.heat - 24) * 0.35));

  const rawHappiness =
    42 + parkCultureBoost + safetyCareBoost + infrastructureBoost + commerceBoost - heatDrag;
  const happinessPct = Math.max(15, Math.min(100, Math.round(rawHappiness)));

  const drivers: CityStatusDriver[] = [
    {
      label: 'Parks, Schools & Library',
      delta: parkCultureBoost,
      positive: true,
    },
    {
      label: 'Hospital, Fire & Precinct',
      delta: safetyCareBoost,
      positive: true,
    },
    {
      label: 'Transit, Lights & Solar Pool',
      delta: infrastructureBoost,
      positive: true,
    },
    {
      label: 'Open Shops, Rooftops & Blocks',
      delta: commerceBoost,
      positive: true,
    },
    {
      label: 'Street Heat & Scrutiny Drag',
      delta: -heatDrag,
      positive: heatDrag === 0,
    },
  ];

  // Economic Valuation & Daily GDP
  const citizenLifetimeLTC = (state.citizens || []).reduce(
    (sum, c) => sum + (c.lifetimeSpentLTC || 0),
    0
  );
  const economicValueLTC = +(
    state.balanceLTC +
    businessAssetValue * 1.15 +
    civicAssetValue * 1.1 +
    renoAssetValue * 1.1 +
    tashaAssetValue * 1.15 +
    siteAssetValue +
    citizenLifetimeLTC * 2.5 +
    (state.pnl?.revenueLTC ?? 0) * 0.4
  ).toFixed(2);

  const citizenDailySpending = (state.citizens || []).reduce(
    (sum, c) => sum + (c.dailyBudgetLTC || 0.055),
    0
  );
  const dailyGDP_LTC = +(
    baselineDistrictDaily * (0.85 + growthTier * 0.14) +
    dailyBizProfit +
    dailyBizSpillover +
    renoDailyRent +
    tashaDailyLTC +
    citizenDailySpending
  ).toFixed(2);

  let nextMilestoneLabel = 'District at peak Renaissance! All towers & shops unlocked.';
  if (growthTier === 0) {
    nextMilestoneLabel = `Reach ${GROWTH_TIER_THRESHOLDS[1]}% Growth for Tier 1: unlocks Canal Net Cafe, Copper Kettle & +4 new residents.`;
  } else if (growthTier === 1) {
    nextMilestoneLabel = `Reach ${GROWTH_TIER_THRESHOLDS[2]}% Growth for Tier 2: unlocks Foundry Hardware, Lv.2 skyline upgrades & +4 residents.`;
  } else if (growthTier === 2) {
    nextMilestoneLabel = `Reach ${GROWTH_TIER_THRESHOLDS[3]}% Growth for Tier 3: unlocks Crestview Bistro & Harbor High-Rise residents.`;
  } else if (growthTier === 3) {
    nextMilestoneLabel = `Reach ${GROWTH_TIER_THRESHOLDS[4]}% Growth for Tier 4: unlocks Metropolis skyline & full 40-citizen capacity.`;
  }

  return {
    happinessPct,
    population,
    housingCapacity,
    movedInCount,
    economicValueLTC,
    dailyGDP_LTC,
    growthTier,
    growthTierLabel,
    growthPct,
    nextMilestoneLabel,
    autoBuildingBonusLevel,
    unlockedBusinessCount,
    totalBusinessCount: CITY_BUSINESSES.length,
    rooftopGrantsCount,
    tashaMiningTier,
    drivers,
  };
}
