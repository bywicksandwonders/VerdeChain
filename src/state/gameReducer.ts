import { loadSavedAppearance, sanitizeAppearance } from '../data/appearance';
import {
  BASE_PRICES_LTC,
  BUILDING_RENOVATIONS,
  CITY_BUSINESSES,
  CITY_UPGRADES,
  DISTRIBUTORS,
  DISTRICT_TASKS,
  EMPLOYEES,
  FACILITY_ORDER,
  FACILITY_TIERS,
  GROW_PROPERTIES,
  GROW_PROPERTY_ORDER,
  INITIAL_ECONOMY_SECTORS,
  STRAINS,
  SUPPLY_ITEMS,
  TASHA_MINING_TIERS,
  TIER_DEFAULT_PROPERTY,
  UPGRADE_CATALOG,
} from '../data/catalog';
import {
  CITY_BOUNDS,
  CITY_COLLIDERS,
  getActiveCityColliders,
  POLICE_PATROLS,
  resolveCircleCollisions,
} from '../data/cityMap';
import {
  getEffectiveCitizenBudget,
  INITIAL_CITIZENS,
  isShiftActiveForProgress,
  MOVE_IN_CITIZENS_POOL,
  SHOP_CITIZEN_MENU,
} from '../data/citizens';
import { getVenueById, getVenueLevel } from '../data/venues';
import {
  CALIBER_DEFS,
  CALIBER_ORDER,
  getWeaponCaliber,
  getWeaponDef,
  MEDKIT_COST_LTC,
  MEDKIT_HEAL_AMOUNT,
  WEAPONS,
  WEAPON_ORDER,
} from '../data/weapons';
import { createDefaultStoryState, syncStoryProgress } from '../data/story';
import {
  getBusinessUnlockTier,
  getTownGrowthTier,
  GROWTH_TIER_LABELS,
  isBusinessUnlockedByGrowth,
} from './cityMetrics';
import {
  BagSlot,
  BribeDurationDays,
  BribeTierOption,
  CaliberId,
  CitizenActivityState,
  CitizenProfile,
  CitizenTransaction,
  CityBusinessId,
  CityUpgradeId,
  DistrictTasksState,
  DoctorHashContract,
  DoctorHashState,
  EconomySectorId,
  ElectrumTx,
  FacilitySiteState,
  FacilityTierId,
  FacilityUpgrades,
  GameState,
  GrowPropertyId,
  GrowSlot,
  GrowTool,
  InteriorItemId,
  InteriorItemPlacement,
  InteriorLayoutMap,
  InteriorQuarterTurn,
  LifetimeStats,
  OwnedBusinessState,
  PlantStage,
  SellableProduct,
  StrainId,
  SupplyPreferences,
  TashaMiningState,
  TxCategory,
  WeaponId,
} from '../types/game';
import { DAY_DURATION_SECONDS, getClockInfo, getDistributorShiftInfo } from './timeSystem';

export function createDefaultWeaponAmmo(ownedWeapons: WeaponId[] = ['compact_9mm']): Record<CaliberId, number> {
  const ammo: Record<CaliberId, number> = {
    '9mm': 36,
    '45acp': 0,
    '57pdw': 0,
    '12g': 0,
    rifle_556: 0,
    dmr_762: 0,
    lmg_556: 0,
  };
  for (const wId of ownedWeapons) {
    const cal = getWeaponDef(wId).caliberId;
    if (ammo[cal] <= 0) {
      ammo[cal] = CALIBER_DEFS[cal].packSize;
    }
  }
  return ammo;
}

export function normalizeWeaponAmmo(
  rawAmmo?: Partial<Record<CaliberId, number>> | null,
  ownedWeapons: WeaponId[] = ['compact_9mm']
): Record<CaliberId, number> {
  if (!rawAmmo || typeof rawAmmo !== 'object') {
    return createDefaultWeaponAmmo(ownedWeapons);
  }
  const out: Record<CaliberId, number> = {
    '9mm': 0,
    '45acp': 0,
    '57pdw': 0,
    '12g': 0,
    rifle_556: 0,
    dmr_762: 0,
    lmg_556: 0,
  };
  for (const cal of CALIBER_ORDER) {
    const v = rawAmmo[cal];
    out[cal] = typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
  }
  return out;
}

export function getWeaponAmmoCount(state: GameState, weaponId?: WeaponId | null): number {
  if (!weaponId) return 0;
  const cal = getWeaponDef(weaponId).caliberId;
  return Math.max(0, Math.floor(state.weaponAmmo?.[cal] ?? 0));
}

export function getBackpackSummary(state: GameState) {
  const ownedSet = new Set<WeaponId>(['compact_9mm', ...(state.ownedWeapons || [])]);
  const ownedList = WEAPON_ORDER.filter((w) => ownedSet.has(w));
  const equippedId = state.equippedWeaponId ?? null;
  const spareWeapons = ownedList.filter((w) => w !== equippedId);
  const ammo = normalizeWeaponAmmo(state.weaponAmmo, ownedList);
  const totalRounds = CALIBER_ORDER.reduce((sum, cal) => sum + ammo[cal], 0);
  const equippedCaliber = equippedId ? getWeaponCaliber(equippedId) : null;
  const equippedRounds = equippedCaliber ? ammo[equippedCaliber.id] ?? 0 : 0;
  return {
    equippedId,
    equippedCaliber,
    equippedRounds,
    spareWeapons,
    ownedWeapons: ownedList,
    ammo,
    totalRounds,
  };
}

export function buyWeaponAmmo(
  state: GameState,
  caliberId: CaliberId,
  packs = 1
): { state: GameState; ok: boolean; message: string } {
  const cal = CALIBER_DEFS[caliberId];
  if (!cal) {
    return { state, ok: false, message: 'Caliber not found.' };
  }
  const count = Math.max(1, Math.floor(packs));
  const rounds = cal.packSize * count;
  const totalCost = +(cal.packCostLTC * count).toFixed(4);
  const fee = 0.0002;
  if (state.balanceLTC < totalCost + fee) {
    return {
      state,
      ok: false,
      message: `Need ${(totalCost + fee).toFixed(4)} LTC for ${rounds}x ${cal.shortLabel} rounds.`,
    };
  }
  const ammo = normalizeWeaponAmmo(state.weaponAmmo, state.ownedWeapons);
  ammo[caliberId] = (ammo[caliberId] ?? 0) + rounds;

  const next = recordTransaction(
    {
      ...state,
      weaponAmmo: ammo,
    },
    {
      amountLTC: -totalCost,
      feeLTC: fee,
      label: `Ammunition Purchase: ${rounds}x ${cal.shortLabel}`,
      category: 'supplies',
      sector: 'operation',
    }
  );
  return {
    state: next,
    ok: true,
    message: `Packed +${rounds} ${cal.shortLabel} rounds into Backpack (${ammo[caliberId]} total).`,
  };
}

export function consumeWeaponAmmo(
  state: GameState,
  weaponId: WeaponId
): { state: GameState; fired: boolean } {
  const calId = getWeaponDef(weaponId).caliberId;
  const ammo = normalizeWeaponAmmo(state.weaponAmmo, state.ownedWeapons);
  if ((ammo[calId] ?? 0) <= 0) {
    return { state, fired: false };
  }
  ammo[calId] = Math.max(0, ammo[calId] - 1);
  const prevStats = state.stats || createDefaultStats();
  return {
    state: {
      ...state,
      weaponAmmo: ammo,
      stats: {
        ...prevStats,
        shotsFired: prevStats.shotsFired + 1,
      },
    },
    fired: true,
  };
}

export function dropWeaponAmmo(
  state: GameState,
  caliberId: CaliberId,
  amount?: number
): { state: GameState; ok: boolean; message: string } {
  const cal = CALIBER_DEFS[caliberId];
  const ammo = normalizeWeaponAmmo(state.weaponAmmo, state.ownedWeapons);
  const cur = ammo[caliberId] ?? 0;
  if (!cal || cur <= 0) {
    return { state, ok: false, message: 'No rounds of that caliber in your Backpack.' };
  }
  const dropQty = amount ? Math.min(cur, Math.max(1, Math.floor(amount))) : cur;
  ammo[caliberId] = Math.max(0, cur - dropQty);
  return {
    state: {
      ...state,
      weaponAmmo: ammo,
    },
    ok: true,
    message: `Discarded ${dropQty}x ${cal.shortLabel} rounds from Backpack.`,
  };
}

function getVaultProductAmount(inv: GameState['inventory'], product: SellableProduct): number {
  if (product === 'driedFlower') return inv.driedFlowerGrams;
  if (product === 'curedFlower') return inv.curedFlowerGrams;
  if (product === 'oil') return inv.oilGrams;
  return inv.ediblesUnits;
}

function setVaultProductAmount(
  inv: GameState['inventory'],
  product: SellableProduct,
  nextQty: number
): GameState['inventory'] {
  const next = { ...inv };
  if (product === 'driedFlower') next.driedFlowerGrams = Math.max(0, +nextQty.toFixed(1));
  else if (product === 'curedFlower') next.curedFlowerGrams = Math.max(0, +nextQty.toFixed(1));
  else if (product === 'oil') next.oilGrams = Math.max(0, +nextQty.toFixed(1));
  else next.ediblesUnits = Math.max(0, Math.floor(nextQty));
  return next;
}

function makeTxId(): string {
  const chars = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < 64; i++) {
    out += chars[Math.floor(Math.random() * 16)];
  }
  return out;
}

function makeLtcAddress(seedPrefix = 'ltc1q'): string {
  const chars = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
  let out = seedPrefix;
  for (let i = 0; i < 34; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function createEmptySlots(count: number, starterPot = false): GrowSlot[] {
  return Array.from({ length: count }, (_, index) => ({
    index,
    stage: starterPot && index === 0 ? 'pot' : 'empty',
    strainId: null,
    water: 0,
    growth: 0,
    qualityScore: 1.0,
  }));
}

export function createDefaultUpgrades(): FacilityUpgrades {
  return {
    lighting: 'cfl',
    climate: 'none',
    irrigation: 'manual',
    co2Tank: false,
    mylarWalls: false,
    nutrientInjector: false,
    smartHygrometer: false,
    dryingRackLevel: 1,
    trimStationLevel: 1,
    curingJars: false,
    rosinPress: false,
    infusionKitchen: false,
  };
}

export function resolvePropertyId(id: string | null | undefined): GrowPropertyId {
  if (id && id in GROW_PROPERTIES) {
    return id as GrowPropertyId;
  }
  if (id && id in TIER_DEFAULT_PROPERTY) {
    return TIER_DEFAULT_PROPERTY[id as FacilityTierId];
  }
  return 'prop_childhood_home';
}

const VALID_INTERIOR_ITEM_IDS = new Set<InteriorItemId>([
  'growZone',
  'bench',
  'desk',
  'reservoir',
  'co2',
  'climateFan',
  'hygro',
]);

export function sanitizeInteriorLayout(raw?: unknown): InteriorLayoutMap {
  if (!raw || typeof raw !== 'object') return {};
  const out: InteriorLayoutMap = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!VALID_INTERIOR_ITEM_IDS.has(key as InteriorItemId) || !val || typeof val !== 'object') {
      continue;
    }
    const candidate = val as Partial<InteriorItemPlacement>;
    if (
      typeof candidate.x !== 'number' ||
      !Number.isFinite(candidate.x) ||
      typeof candidate.z !== 'number' ||
      !Number.isFinite(candidate.z)
    ) {
      continue;
    }
    const rotNum = typeof candidate.rot === 'number' && Number.isFinite(candidate.rot)
      ? (((Math.round(candidate.rot) % 4) + 4) % 4)
      : 0;
    out[key as InteriorItemId] = {
      x: Math.max(-18, Math.min(18, Math.round(candidate.x * 2) / 2)),
      z: Math.max(-18, Math.min(18, Math.round(candidate.z * 2) / 2)),
      rot: rotNum as InteriorQuarterTurn,
    };
  }
  return out;
}

export function createSiteState(
  siteId: GrowPropertyId | FacilityTierId,
  unlocked: boolean,
  starterPot = false
): FacilitySiteState {
  const propId = resolvePropertyId(siteId);
  const prop = GROW_PROPERTIES[propId];
  const spawnZ = (prop.roomDepth + 2) / 2 - 1.65;
  return {
    siteId: prop.id,
    tierId: prop.tierId,
    unlocked,
    growSlots: createEmptySlots(prop.maxGrowSlots, starterPot),
    upgrades: createDefaultUpgrades(),
    processingBatches: [],
    employees: [],
    interiorPos: { x: 0, z: spawnZ },
    interiorLayout: {},
  };
}

export function createDefaultSites(
  unlockedSiteId: GrowPropertyId | FacilityTierId | null = null
): Record<string, FacilitySiteState> {
  const resolved = unlockedSiteId ? resolvePropertyId(unlockedSiteId) : null;
  const out: Record<string, FacilitySiteState> = {};
  for (const propId of GROW_PROPERTY_ORDER) {
    out[propId] = createSiteState(propId, resolved === propId, false);
  }
  return out;
}

export function createDefaultOwnedBusinesses(): Record<CityBusinessId, OwnedBusinessState> {
  return {
    biz_bodega: { level: 0, boughtDay: null, totalProfitLTC: 0, totalSpilloverLTC: 0, citizenVisitsToday: 0, citizenRevenueTodayLTC: 0, citizenRevenueTotalLTC: 0 },
    biz_laundromat: { level: 0, boughtDay: null, totalProfitLTC: 0, totalSpilloverLTC: 0, citizenVisitsToday: 0, citizenRevenueTodayLTC: 0, citizenRevenueTotalLTC: 0 },
    biz_auto: { level: 0, boughtDay: null, totalProfitLTC: 0, totalSpilloverLTC: 0, citizenVisitsToday: 0, citizenRevenueTodayLTC: 0, citizenRevenueTotalLTC: 0 },
    biz_diner: { level: 0, boughtDay: null, totalProfitLTC: 0, totalSpilloverLTC: 0, citizenVisitsToday: 0, citizenRevenueTodayLTC: 0, citizenRevenueTotalLTC: 0 },
    biz_lounge: { level: 0, boughtDay: null, totalProfitLTC: 0, totalSpilloverLTC: 0, citizenVisitsToday: 0, citizenRevenueTodayLTC: 0, citizenRevenueTotalLTC: 0 },
    biz_records: { level: 0, boughtDay: null, totalProfitLTC: 0, totalSpilloverLTC: 0, citizenVisitsToday: 0, citizenRevenueTodayLTC: 0, citizenRevenueTotalLTC: 0 },
    biz_courier: { level: 0, boughtDay: null, totalProfitLTC: 0, totalSpilloverLTC: 0, citizenVisitsToday: 0, citizenRevenueTodayLTC: 0, citizenRevenueTotalLTC: 0 },
    biz_pharmacy: { level: 0, boughtDay: null, totalProfitLTC: 0, totalSpilloverLTC: 0, citizenVisitsToday: 0, citizenRevenueTodayLTC: 0, citizenRevenueTotalLTC: 0 },
    biz_bakery: { level: 0, boughtDay: null, totalProfitLTC: 0, totalSpilloverLTC: 0, citizenVisitsToday: 0, citizenRevenueTodayLTC: 0, citizenRevenueTotalLTC: 0 },
    biz_cybercafe: { level: 0, boughtDay: null, totalProfitLTC: 0, totalSpilloverLTC: 0, citizenVisitsToday: 0, citizenRevenueTodayLTC: 0, citizenRevenueTotalLTC: 0 },
    biz_roastery: { level: 0, boughtDay: null, totalProfitLTC: 0, totalSpilloverLTC: 0, citizenVisitsToday: 0, citizenRevenueTodayLTC: 0, citizenRevenueTotalLTC: 0 },
    biz_hardware: { level: 0, boughtDay: null, totalProfitLTC: 0, totalSpilloverLTC: 0, citizenVisitsToday: 0, citizenRevenueTodayLTC: 0, citizenRevenueTotalLTC: 0 },
    biz_bistro: { level: 0, boughtDay: null, totalProfitLTC: 0, totalSpilloverLTC: 0, citizenVisitsToday: 0, citizenRevenueTodayLTC: 0, citizenRevenueTotalLTC: 0 },
    biz_roof_hydro: { level: 0, boughtDay: null, totalProfitLTC: 0, totalSpilloverLTC: 0, citizenVisitsToday: 0, citizenRevenueTodayLTC: 0, citizenRevenueTotalLTC: 0 },
    biz_roof_lounge: { level: 0, boughtDay: null, totalProfitLTC: 0, totalSpilloverLTC: 0, citizenVisitsToday: 0, citizenRevenueTodayLTC: 0, citizenRevenueTotalLTC: 0 },
    biz_roof_apothecary: { level: 0, boughtDay: null, totalProfitLTC: 0, totalSpilloverLTC: 0, citizenVisitsToday: 0, citizenRevenueTodayLTC: 0, citizenRevenueTotalLTC: 0 },
    biz_roof_skyexchange: { level: 0, boughtDay: null, totalProfitLTC: 0, totalSpilloverLTC: 0, citizenVisitsToday: 0, citizenRevenueTodayLTC: 0, citizenRevenueTotalLTC: 0 },
  };
}

const DOCTOR_HASH_TEMPLATES: Record<
  1 | 2 | 3,
  Array<{ title: string; patientNote: string; product: SellableProduct; qty: number; heatRelief: number; policeBoost: number }>
> = {
  1: [
    {
      title: 'Outpatient Pain Relief Batch',
      patientNote: 'Mercy Clinic neuropathy patients need clean dried flower at compassionate co-op pricing.',
      product: 'driedFlower',
      qty: 14,
      heatRelief: 7,
      policeBoost: 3,
    },
    {
      title: 'Foundry Shift Muscle Recovery',
      patientNote: 'Evening clinic walk-ins from Old Foundry Row need reliable non-opioid analgesic flower.',
      product: 'driedFlower',
      qty: 18,
      heatRelief: 8,
      policeBoost: 4,
    },
  ],
  2: [
    {
      title: 'Oncology Terpene Reserve',
      patientNote: 'Doctor Hash requests cured top-shelf jars for Mercy Clinic appetite & nausea patients.',
      product: 'curedFlower',
      qty: 18,
      heatRelief: 12,
      policeBoost: 5,
    },
    {
      title: 'Community Hospice Flower Supply',
      patientNote: 'Discounted bulk flower supply keeps Mercy’s subsidized shelf full all week.',
      product: 'driedFlower',
      qty: 28,
      heatRelief: 11,
      policeBoost: 5,
    },
  ],
  3: [
    {
      title: 'Solventless Clinical Rosin Drops',
      patientNote: 'Pure solventless rosin oil for pediatric & chronic epilepsy tincture compounding.',
      product: 'oil',
      qty: 10,
      heatRelief: 16,
      policeBoost: 7,
    },
    {
      title: 'Micro-Dosed Sleep & Trauma Chews',
      patientNote: 'Measured-dose artisanal edibles for Mercy outpatient sleep & anxiety support.',
      product: 'edibles',
      qty: 8,
      heatRelief: 15,
      policeBoost: 7,
    },
  ],
};

export function generateDoctorHashContract(
  tier: 1 | 2 | 3,
  seedHint = Math.floor(Math.random() * 10)
): DoctorHashContract {
  const pool = DOCTOR_HASH_TEMPLATES[tier];
  const tpl = pool[Math.abs(seedHint) % pool.length];
  const streetValueLTC = +(tpl.qty * BASE_PRICES_LTC[tpl.product]).toFixed(4);
  const payoutLTC = +(streetValueLTC * 0.6).toFixed(4);
  return {
    id: `dh_${tier}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    title: tpl.title,
    patientNote: tpl.patientNote,
    product: tpl.product,
    quantity: tpl.qty,
    payoutLTC,
    streetValueLTC,
    heatRelief: tpl.heatRelief,
    policeStandingBoost: tpl.policeBoost,
    tier,
  };
}

export function createDefaultDoctorHashState(): DoctorHashState {
  return {
    contractsCompleted: 0,
    totalGramsSupplied: 0,
    totalHeatRelieved: 0,
    totalDiscountedLTC: 0,
    freeClinicUnlocked: false,
    activeContracts: [
      generateDoctorHashContract(1, 0),
      generateDoctorHashContract(2, 0),
      generateDoctorHashContract(3, 0),
    ],
  };
}

export function createDefaultTashaMiningState(): TashaMiningState {
  return {
    tier: 0,
    totalInvestedLTC: 0,
    lifetimeEarnedLTC: 0,
    lastPayoutDay: 0,
    gridSpilloverLTC: 0,
  };
}

export function createDefaultCityUpgrades(): Record<CityUpgradeId, boolean> {
  return {
    streetlights: false,
    repavedRoads: false,
    greenwayPark: false,
    transitShelters: false,
    publicLibrary: false,
    publicSchool: false,
    fireStation: false,
    policeStation: false,
    communityHospital: false,
    newApartments: false,
  };
}

export function createDefaultCivicLevels(): Record<CityUpgradeId, number> {
  return {
    streetlights: 0,
    repavedRoads: 0,
    greenwayPark: 0,
    transitShelters: 0,
    publicLibrary: 0,
    publicSchool: 0,
    fireStation: 0,
    policeStation: 0,
    communityHospital: 0,
    newApartments: 0,
  };
}

export function createDefaultDistrictTasksState(): DistrictTasksState {
  return {
    startupCompleted: false,
    completedTaskIds: [],
    panelCollapsed: false,
  };
}

export function createDefaultBuildingUpgrades(): Record<string, number> {
  return {
    b_home_1: 0,
    b_sw_1: 0,
    b_sw_4: 0,
    b_nw_4: 0,
    b_nw_5: 0,
    b_cs_2: 0,
    b_cs_3: 0,
    b_cn_2: 0,
    b_cn_3: 0,
    b_ne_1: 0,
    b_ne_4: 0,
    b_se_1: 0,
  };
}

export function createDefaultStats(): LifetimeStats {
  return {
    totalGramsSold: 0,
    totalLtcEarned: 0,
    totalLtcSpent: 0,
    plantsHarvested: 0,
    batchesTrimmed: 0,
    shotsFired: 0,
    hitmenKilled: 0,
    raidsSurvived: 0,
    bribesPaidLTC: 0,
    kidsEducated: 0,
    patientsTreated: 0,
    libraryCheckouts: 0,
    parkVisitors: 0,
    firesPrevented: 0,
  };
}

export function computeDerivedLifetimeStats(state: GameState) {
  const s = state.stats || createDefaultStats();
  const civic = getCityCivicModifiers(state);
  const poundsSold = +(s.totalGramsSold / 453.59237).toFixed(3);
  const bUpgrades = state.buildingUpgrades || createDefaultBuildingUpgrades();
  const buildingsRenovatedCount = BUILDING_RENOVATIONS.reduce(
    (acc, r) => acc + ((bUpgrades[r.buildingId] ?? 0) >= 1 ? 1 : 0),
    0
  );
  const buildingLevelsTotal = civic.buildingLevelsTotal;
  const civicLevels = state.civicLevels || createDefaultCivicLevels();
  const upgrades = state.cityUpgrades || createDefaultCityUpgrades();
  const civicBuiltCount = CITY_UPGRADES.reduce(
    (acc, u) => acc + ((civicLevels[u.id] ?? (upgrades[u.id] ? 1 : 0)) >= 1 ? 1 : 0),
    0
  );
  const ownedBusinessCount = civic.ownedCount;
  const economicContributionLTC = +(
    civic.totalStimulatedLTC + (state.pnl?.revenueLTC ?? 0) * 0.35
  ).toFixed(4);
  const netLtcFlow = +(s.totalLtcEarned - s.totalLtcSpent).toFixed(4);

  return {
    ...s,
    poundsSold,
    netLtcFlow,
    buildingsRenovatedCount,
    totalRenovatableBuildings: BUILDING_RENOVATIONS.length,
    buildingLevelsTotal,
    civicBuiltCount,
    totalCivicProjects: CITY_UPGRADES.length,
    ownedBusinessCount,
    totalCityBusinesses: CITY_BUSINESSES.length,
    jobsFunded: civic.jobsFunded,
    slumTransformationPct: civic.slumTransformationPct,
    vitalityScore: civic.vitalityScore,
    economicContributionLTC,
    directSpendStimulusLTC: civic.directSpendStimulusLTC,
    cumulativeSpilloverLTC: civic.cumulativeSpilloverLTC,
    civicInvestedLTC: +(state.pnl?.civicInvestedLTC ?? 0).toFixed(4),
  };
}

export function createDefaultSupplyPreferences(
  selectedSeed: StrainId = 'northern_brick'
): SupplyPreferences {
  return {
    autoRestockEnabled: true,
    lastPotBatchQty: 2,
    lastSoilBatchQty: 4,
    lastSeedStrainId: selectedSeed,
    lastSeedBatchQty: 4,
    totalAutoSpentLTC: 0,
    lastAutoRestockLabel: null,
    autoRestockCooldown: 0,
  };
}

export function syncActiveSiteToRoot(state: GameState): GameState {
  const unlocked = getUnlockedSites(state);
  let targetId: GrowPropertyId | null = null;
  if (state.activeSiteId && state.sites?.[state.activeSiteId]?.unlocked) {
    targetId = state.activeSiteId;
  } else if (unlocked.length > 0) {
    targetId = unlocked[0].siteId;
  }

  if (!targetId) {
    return {
      ...state,
      activeSiteId: null,
      facilityTier: 'basement',
      growSlots: [],
      upgrades: createDefaultUpgrades(),
      processingBatches: [],
      employees: [],
    };
  }

  const site = state.sites[targetId];
  return {
    ...state,
    activeSiteId: targetId,
    facilityTier: site.tierId || GROW_PROPERTIES[targetId].tierId,
    growSlots: site.growSlots,
    upgrades: site.upgrades,
    processingBatches: site.processingBatches,
    employees: site.employees,
    interiorPos: site.interiorPos,
  };
}

export function updateSiteAndSync(
  state: GameState,
  siteId: GrowPropertyId | FacilityTierId,
  updater: (site: FacilitySiteState) => FacilitySiteState
): GameState {
  const propId = resolvePropertyId(siteId);
  const curSite = state.sites?.[propId] || createSiteState(propId, true, false);
  const updated = updater(curSite);
  const nextSites = {
    ...(state.sites || createDefaultSites(null)),
    [propId]: updated,
  };
  return syncActiveSiteToRoot({
    ...state,
    sites: nextSites,
  });
}

export function getUnlockedSites(state: GameState): FacilitySiteState[] {
  if (!state.sites) return [];
  return GROW_PROPERTY_ORDER.map((id) => state.sites[id]).filter(
    (s): s is FacilitySiteState => Boolean(s && s.unlocked)
  );
}

export function getHighestUnlockedTierIndex(state: GameState): number {
  const unlocked = getUnlockedSites(state);
  if (unlocked.length === 0) return -1;
  return Math.max(
    ...unlocked.map((s) =>
      FACILITY_ORDER.indexOf(s.tierId || GROW_PROPERTIES[s.siteId]?.tierId || 'basement')
    )
  );
}

export function hasAnyUpgradeAcrossEmpire(
  state: GameState,
  pred: (u: FacilityUpgrades) => boolean
): boolean {
  const sites = getUnlockedSites(state);
  if (sites.length === 0) return false;
  return sites.some((s) => pred(s.upgrades));
}

export function hydrateGameState(raw: GameState): GameState {
  const defaultBiz = createDefaultOwnedBusinesses();
  const defaultUpgrades = createDefaultCityUpgrades();
  const defaultPrefs = createDefaultSupplyPreferences(raw.selectedSeed || 'northern_brick');

  const baseSites = createDefaultSites(null);
  const hydratedSites: Record<string, FacilitySiteState> = { ...baseSites };

  if (raw.sites) {
    for (const [rawKey, existing] of Object.entries(raw.sites)) {
      if (!existing) continue;
      const mappedId = resolvePropertyId(rawKey);
      const fallback = baseSites[mappedId];
      hydratedSites[mappedId] = {
        siteId: mappedId,
        tierId: GROW_PROPERTIES[mappedId].tierId,
        unlocked: Boolean(existing.unlocked),
        growSlots: existing.growSlots?.length ? existing.growSlots : fallback.growSlots,
        upgrades: { ...createDefaultUpgrades(), ...(existing.upgrades || {}) },
        processingBatches: existing.processingBatches || [],
        employees: existing.employees || [],
        interiorPos: existing.interiorPos || fallback.interiorPos,
        interiorLayout: sanitizeInteriorLayout(existing.interiorLayout),
      };
    }
  } else {
    // Legacy single-site save migration
    const legacyPropId = resolvePropertyId(raw.activeSiteId || raw.facilityTier || 'basement');
    hydratedSites[legacyPropId] = {
      siteId: legacyPropId,
      tierId: GROW_PROPERTIES[legacyPropId].tierId,
      unlocked: true,
      growSlots: raw.growSlots?.length
        ? raw.growSlots
        : createEmptySlots(GROW_PROPERTIES[legacyPropId].maxGrowSlots, false),
      upgrades: { ...createDefaultUpgrades(), ...(raw.upgrades || {}) },
      processingBatches: raw.processingBatches || [],
      employees: raw.employees || [],
      interiorPos: raw.interiorPos || baseSites[legacyPropId].interiorPos,
      interiorLayout: {},
    };
  }

  let activeId: GrowPropertyId | null = null;
  if (raw.activeSiteId) {
    const candidate = resolvePropertyId(raw.activeSiteId);
    if (hydratedSites[candidate]?.unlocked) {
      activeId = candidate;
    }
  }
  if (!activeId) {
    const firstUnlocked = GROW_PROPERTY_ORDER.find((id) => hydratedSites[id]?.unlocked);
    activeId = firstUnlocked ?? null;
  }

  const mergedUpgrades: Record<CityUpgradeId, boolean> = {
    ...defaultUpgrades,
    ...(raw.cityUpgrades || {}),
  };
  const baseCivicLevels = createDefaultCivicLevels();
  const hydratedCivicLevels: Record<CityUpgradeId, number> = { ...baseCivicLevels };
  for (const key of Object.keys(baseCivicLevels) as CityUpgradeId[]) {
    const rawLevel = raw.civicLevels?.[key];
    if (typeof rawLevel === 'number' && rawLevel >= 0) {
      hydratedCivicLevels[key] = Math.min(3, Math.floor(rawLevel));
    } else if (mergedUpgrades[key]) {
      hydratedCivicLevels[key] = 1;
    }
    mergedUpgrades[key] = hydratedCivicLevels[key] > 0;
  }

  const safeCityY = typeof raw.cityY === 'number' ? raw.cityY : 0.08;
  const safeCityPos = raw.cityPos
    ? resolveCircleCollisions(
        raw.cityPos.x,
        raw.cityPos.z,
        0.45,
        getActiveCityColliders(safeCityY, true),
        CITY_BOUNDS
      )
    : { x: -24.5, z: 5.8 };

  const startupDone =
    raw.districtTasks?.startupCompleted ?? (raw.pnl?.revenueLTC ?? 0) > 0;

  const rawVenue = raw.activeVenueId ? getVenueById(raw.activeVenueId) : null;
  const resolvedZone =
    raw.activeZone === 'venue' && (!rawVenue || rawVenue.openAirOnly)
      ? 'city'
      : raw.activeZone || 'city';

  const hydratedOwnedBiz = { ...defaultBiz };
  for (const key of Object.keys(defaultBiz) as CityBusinessId[]) {
    const existing = raw.ownedBusinesses?.[key];
    hydratedOwnedBiz[key] = {
      ...defaultBiz[key],
      ...(existing || {}),
      citizenVisitsToday: existing?.citizenVisitsToday ?? 0,
      citizenRevenueTodayLTC: existing?.citizenRevenueTodayLTC ?? 0,
      citizenRevenueTotalLTC: existing?.citizenRevenueTotalLTC ?? 0,
    };
  }

  const rawCitizenMap = new Map<string, Partial<CitizenProfile>>(
    Array.isArray(raw.citizens) ? raw.citizens.map((c) => [c.id, c]) : []
  );
  const hydrateCitizen = (base: CitizenProfile): CitizenProfile => {
    const saved = rawCitizenMap.get(base.id);
    if (!saved) {
      return { ...base, favoriteBusinesses: [...base.favoriteBusinesses] };
    }
    return {
      ...base,
      favoriteBusinesses: [...base.favoriteBusinesses],
      spentTodayLTC: typeof saved.spentTodayLTC === 'number' ? saved.spentTodayLTC : 0,
      lifetimeSpentLTC: typeof saved.lifetimeSpentLTC === 'number' ? saved.lifetimeSpentLTC : 0,
      tripsToday: typeof saved.tripsToday === 'number' ? saved.tripsToday : 0,
      activity: saved.activity || 'at_home',
      targetBusinessId: saved.targetBusinessId ?? null,
      lastShopId: saved.lastShopId ?? null,
      lastPurchaseLabel: saved.lastPurchaseLabel ?? null,
    };
  };
  const hydratedCitizens: CitizenProfile[] = INITIAL_CITIZENS.map(hydrateCitizen);
  for (const tmpl of MOVE_IN_CITIZENS_POOL) {
    if (rawCitizenMap.has(tmpl.id)) {
      hydratedCitizens.push(hydrateCitizen(tmpl));
    }
  }

  const activeTierId: FacilityTierId = activeId
    ? hydratedSites[activeId].tierId || GROW_PROPERTIES[activeId].tierId
    : 'basement';

  const validWeaponSet = new Set<WeaponId>(WEAPON_ORDER);
  const ownedWeapons: WeaponId[] = Array.isArray(raw.ownedWeapons)
    ? Array.from(
        new Set<WeaponId>([
          'compact_9mm',
          ...raw.ownedWeapons.filter((w): w is WeaponId => validWeaponSet.has(w)),
        ])
      )
    : ['compact_9mm'];
  const equippedWeaponId: WeaponId | null =
    raw.equippedWeaponId === null
      ? null
      : raw.equippedWeaponId && ownedWeapons.includes(raw.equippedWeaponId)
      ? raw.equippedWeaponId
      : 'compact_9mm';
  const maxPlayerHP =
    typeof raw.maxPlayerHP === 'number' && raw.maxPlayerHP >= 50 ? raw.maxPlayerHP : 100;
  const playerHP =
    typeof raw.playerHP === 'number' && raw.playerHP > 0
      ? Math.min(maxPlayerHP, +raw.playerHP.toFixed(2))
      : maxPlayerHP;
  const outOfCombatSeconds =
    typeof raw.outOfCombatSeconds === 'number' && raw.outOfCombatSeconds >= 0
      ? raw.outOfCombatSeconds
      : 15;
  const legacySeen = (raw.day ?? 1) > 1 || (raw.pnl?.revenueLTC ?? 0) > 0;
  const baseStory = {
    ...createDefaultStoryState(),
    ...(raw.story || {}),
    introSeen: raw.story?.introSeen ?? legacySeen,
    pendingClinicNotice: raw.story?.pendingClinicNotice ?? null,
    lastHitmanAmbushDayFloat:
      typeof raw.story?.lastHitmanAmbushDayFloat === 'number'
        ? raw.story.lastHitmanAmbushDayFloat
        : -2.0,
  };

  const rawLegacyBag: BagSlot[] = Array.isArray(raw.bag) ? raw.bag : [];
  let migratedInv = {
    ...(raw.inventory || {
      emptyPots: 4,
      soilBags: 4,
      seeds: {
        northern_brick: 4,
        emerald_kush: 0,
        silver_haze: 0,
        violet_diesel: 0,
        chrono_og: 0,
      },
      wetBudGrams: 0,
      driedFlowerGrams: 0,
      curedFlowerGrams: 0,
      trimGrams: 0,
      oilGrams: 0,
      ediblesUnits: 0,
    }),
  };
  for (const slot of rawLegacyBag) {
    if (!slot || typeof slot.quantity !== 'number' || slot.quantity <= 0) continue;
    if (
      slot.product === 'driedFlower' ||
      slot.product === 'curedFlower' ||
      slot.product === 'oil' ||
      slot.product === 'edibles'
    ) {
      migratedInv = setVaultProductAmount(
        migratedInv,
        slot.product,
        getVaultProductAmount(migratedInv, slot.product) + slot.quantity
      );
    }
  }

  const weaponAmmo = normalizeWeaponAmmo(raw.weaponAmmo, ownedWeapons);
  const curDayFloat = (raw.day ?? 1) + (raw.dayProgress ?? 0) / 100;
  const policeStanding =
    typeof raw.policeStanding === 'number' && Number.isFinite(raw.policeStanding)
      ? Math.max(0, Math.min(100, +raw.policeStanding.toFixed(1)))
      : 78;
  const retainerPaidUntilDay =
    typeof raw.retainerPaidUntilDay === 'number' && Number.isFinite(raw.retainerPaidUntilDay)
      ? raw.retainerPaidUntilDay
      : +(curDayFloat + 1.5).toFixed(3);

  const baseStats = createDefaultStats();
  const legacyEarned = +(
    (raw.pnl?.revenueLTC ?? 0) + (raw.pnl?.businessRevenueLTC ?? 0)
  ).toFixed(4);
  const legacySpent = +(
    (raw.pnl?.seedSoilCostLTC ?? 0) +
    (raw.pnl?.upgradesCostLTC ?? 0) +
    (raw.pnl?.rentCostLTC ?? 0) +
    (raw.pnl?.wagesCostLTC ?? 0) +
    (raw.pnl?.bribesCostLTC ?? 0) +
    (raw.pnl?.civicInvestedLTC ?? 0) +
    (raw.pnl?.networkFeesLTC ?? 0)
  ).toFixed(4);
  const hydratedStats: LifetimeStats = {
    totalGramsSold:
      typeof raw.stats?.totalGramsSold === 'number'
        ? raw.stats.totalGramsSold
        : +((raw.pnl?.revenueLTC ?? 0) / 0.018).toFixed(1),
    totalLtcEarned:
      typeof raw.stats?.totalLtcEarned === 'number' ? raw.stats.totalLtcEarned : legacyEarned,
    totalLtcSpent:
      typeof raw.stats?.totalLtcSpent === 'number' ? raw.stats.totalLtcSpent : legacySpent,
    plantsHarvested:
      typeof raw.stats?.plantsHarvested === 'number' ? raw.stats.plantsHarvested : 0,
    batchesTrimmed:
      typeof raw.stats?.batchesTrimmed === 'number' ? raw.stats.batchesTrimmed : 0,
    shotsFired:
      typeof raw.stats?.shotsFired === 'number' ? raw.stats.shotsFired : 0,
    hitmenKilled:
      typeof raw.stats?.hitmenKilled === 'number'
        ? raw.stats.hitmenKilled
        : raw.story?.hitmenDefeated ?? 0,
    raidsSurvived:
      typeof raw.stats?.raidsSurvived === 'number' ? raw.stats.raidsSurvived : 0,
    bribesPaidLTC:
      typeof raw.stats?.bribesPaidLTC === 'number'
        ? raw.stats.bribesPaidLTC
        : raw.pnl?.bribesCostLTC ?? 0,
    kidsEducated:
      typeof raw.stats?.kidsEducated === 'number' ? raw.stats.kidsEducated : 0,
    patientsTreated:
      typeof raw.stats?.patientsTreated === 'number'
        ? raw.stats.patientsTreated
        : raw.story?.clinicVisits ?? baseStats.patientsTreated,
    libraryCheckouts:
      typeof raw.stats?.libraryCheckouts === 'number' ? raw.stats.libraryCheckouts : 0,
    parkVisitors:
      typeof raw.stats?.parkVisitors === 'number' ? raw.stats.parkVisitors : 0,
    firesPrevented:
      typeof raw.stats?.firesPrevented === 'number' ? raw.stats.firesPrevented : 0,
  };

  const legacyDanteReady =
    Boolean(raw.story?.danteNotified) ||
    (hydratedStats.batchesTrimmed ?? 0) > 0 ||
    migratedInv.driedFlowerGrams >= 0.5 ||
    migratedInv.curedFlowerGrams >= 0.5 ||
    migratedInv.oilGrams >= 0.5 ||
    (raw.pnl?.revenueLTC ?? 0) > 0 ||
    (raw.day ?? 1) > 1;
  const hydratedDanteMet =
    raw.story?.danteMet ??
    ((raw.pnl?.revenueLTC ?? 0) > 0 ||
      (raw.day ?? 1) > 1 ||
      (raw.distributorTrust?.dist_dante ?? 15) > 15);
  const hydratedMessages = { ...(raw.messages || {}) };
  if (legacyDanteReady && (!hydratedMessages.dist_dante || hydratedMessages.dist_dante.length === 0)) {
    hydratedMessages.dist_dante = [
      {
        id: 'msg_dante_intro',
        sender: 'Dante "Corner"',
        body: 'Word moves fast—heard your first batch just finished drying and trimming. Meet me in person beside Iron & Brass Surplus in Old Foundry Row before we run deals over encrypted comms.',
        day: raw.day ?? 1,
        isPlayer: false,
      },
    ];
  } else if (!legacyDanteReady && hydratedMessages.dist_dante?.some((m) => m.id === 'msg_init_1')) {
    hydratedMessages.dist_dante = hydratedMessages.dist_dante.filter((m) => m.id !== 'msg_init_1');
  }

  const hydrated: GameState = {
    ...raw,
    activeZone: resolvedZone === 'interior' && !activeId ? 'city' : resolvedZone,
    cityPos: safeCityPos,
    cityY: safeCityY,
    interiorPos: activeId ? hydratedSites[activeId].interiorPos : { x: 0, z: 2.85 },
    activeVenueId: resolvedZone === 'venue' ? raw.activeVenueId || null : null,
    venuePos: raw.venuePos || { x: 0, z: 2.8 },
    venuePerkUsedDay: { ...(raw.venuePerkUsedDay || {}) },
    activeSiteId: activeId,
    facilityTier: activeTierId,
    sites: hydratedSites,
    playerHP,
    maxPlayerHP,
    outOfCombatSeconds,
    ownedWeapons,
    equippedWeaponId,
    weaponAmmo,
    policeStanding,
    retainerPaidUntilDay,
    inventory: migratedInv,
    messages: hydratedMessages,
    story: {
      ...baseStory,
      danteNotified: raw.story?.danteNotified ?? legacyDanteReady,
      danteMet: hydratedDanteMet,
    },
    bag: [],
    activeOrders: [],
    appearance: sanitizeAppearance(raw.appearance),
    pnl: {
      revenueLTC: raw.pnl?.revenueLTC ?? 0,
      businessRevenueLTC: raw.pnl?.businessRevenueLTC ?? 0,
      citizenRetailLTC: raw.pnl?.citizenRetailLTC ?? 0,
      seedSoilCostLTC: raw.pnl?.seedSoilCostLTC ?? 0,
      upgradesCostLTC: raw.pnl?.upgradesCostLTC ?? 0,
      rentCostLTC: raw.pnl?.rentCostLTC ?? 0,
      wagesCostLTC: raw.pnl?.wagesCostLTC ?? 0,
      bribesCostLTC: raw.pnl?.bribesCostLTC ?? 0,
      civicInvestedLTC: raw.pnl?.civicInvestedLTC ?? 0,
      networkFeesLTC: raw.pnl?.networkFeesLTC ?? 0.0001,
    },
    stats: hydratedStats,
    ownedBusinesses: hydratedOwnedBiz,
    cityUpgrades: mergedUpgrades,
    civicLevels: hydratedCivicLevels,
    buildingUpgrades: {
      ...createDefaultBuildingUpgrades(),
      ...(raw.buildingUpgrades || {}),
    },
    districtTasks: {
      startupCompleted: startupDone,
      completedTaskIds: Array.isArray(raw.districtTasks?.completedTaskIds)
        ? raw.districtTasks.completedTaskIds
        : [],
      panelCollapsed: Boolean(raw.districtTasks?.panelCollapsed),
    },
    doctorHash: (() => {
      const def = createDefaultDoctorHashState();
      const existing = raw.doctorHash;
      if (!existing) return def;
      const contracts =
        Array.isArray(existing.activeContracts) && existing.activeContracts.length >= 3
          ? existing.activeContracts.slice(0, 3)
          : def.activeContracts;
      const completed = typeof existing.contractsCompleted === 'number' ? existing.contractsCompleted : 0;
      return {
        ...def,
        ...existing,
        contractsCompleted: completed,
        freeClinicUnlocked: Boolean(existing.freeClinicUnlocked) || completed >= 3,
        activeContracts: contracts,
      };
    })(),
    tashaMining: {
      ...createDefaultTashaMiningState(),
      ...(raw.tashaMining || {}),
    },
    copBribes: {
      ...(raw.copBribes || {}),
    },
    citizens: hydratedCitizens,
    citizenTransactions: Array.isArray(raw.citizenTransactions)
      ? raw.citizenTransactions.slice(0, 40)
      : [],
    supplyPreferences: {
      ...defaultPrefs,
      ...(raw.supplyPreferences || {}),
      lastSeedStrainId:
        raw.supplyPreferences?.lastSeedStrainId &&
        STRAINS[raw.supplyPreferences.lastSeedStrainId]
          ? raw.supplyPreferences.lastSeedStrainId
          : defaultPrefs.lastSeedStrainId,
    },
  };

  const storySync = syncStoryProgress(hydrated);
  return syncTownGrowthState(
    syncActiveSiteToRoot({
      ...hydrated,
      story: {
        ...storySync.story,
        unreadChapterId: raw.story?.unreadChapterId ?? null,
      },
    }),
    true
  ).state;
}

export function syncTownGrowthState(
  state: GameState,
  silent = false
): { state: GameState; movedInNames: string[]; growthTier: 0 | 1 | 2 | 3 | 4 } {
  const growthTier = getTownGrowthTier(state);
  const existing = Array.isArray(state.citizens) ? state.citizens : [];
  const existingIds = new Set(existing.map((c) => c.id));
  const newlyAdded: CitizenProfile[] = [];

  for (const tmpl of MOVE_IN_CITIZENS_POOL) {
    if (tmpl.unlockGrowthTier <= growthTier && !existingIds.has(tmpl.id)) {
      const { unlockGrowthTier: _ignore, ...profile } = tmpl;
      newlyAdded.push({
        ...profile,
        favoriteBusinesses: [...profile.favoriteBusinesses],
      });
    }
  }

  if (newlyAdded.length === 0) {
    return { state, movedInNames: [], growthTier };
  }

  const nextCitizens = [...existing, ...newlyAdded];
  const movedInNames = newlyAdded.map((c) => c.name);
  let nextRippleLog = state.rippleLog;

  if (!silent) {
    const tierLabel = GROWTH_TIER_LABELS[growthTier];
    const buildingsSet = Array.from(new Set(newlyAdded.map((c) => c.homeLabel))).join(', ');
    nextRippleLog = [
      {
        id: `rip_growth_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        day: state.day,
        sourceTxLabel: `Town Growth Tier ${growthTier}: ${tierLabel}`,
        amountLTC: 0,
        path: ['Civic Renewal', buildingsSet, 'New Residents & Storefronts'],
        summary: `${newlyAdded.length} new residents moved into ${buildingsSet} as district towers expanded and new storefronts opened!`,
      },
      ...state.rippleLog,
    ].slice(0, 28);
  }

  return {
    state: {
      ...state,
      citizens: nextCitizens,
      rippleLog: nextRippleLog,
    },
    movedInNames,
    growthTier,
  };
}

export function createInitialGameState(): GameState {
  const starterAddr1 = 'ltc1qverde8x4k9m2p7a0w3n5z6c8y1r4t2u7e9h3k';
  const starterAddr2 = 'ltc1qvault3m9n2v5c8x0z7l4k6j1h9g3f2d5s8a4q';
  const starterTxId = makeTxId();

  const sectors = JSON.parse(JSON.stringify(INITIAL_ECONOMY_SECTORS));
  sectors.operation.inflowLTC = 1.5;

  const sites = createDefaultSites('prop_childhood_home');
  const homeSite = sites.prop_childhood_home;

  return {
    version: 4,
    day: 1,
    dayProgress: 0,
    simSpeed: 1,
    paused: false,
    activeZone: 'interior',
    cityPos: { x: -45.2, z: 27.6 },
    cityY: 0.09,
    interiorPos: { ...homeSite.interiorPos },
    activeVenueId: null,
    venuePos: { x: 0, z: 2.8 },
    venuePerkUsedDay: {},
    facilityTier: 'basement',
    activeSiteId: 'prop_childhood_home',
    sites,
    lastRentPaidDay: 1,
    heat: 4,
    playerHP: 100,
    maxPlayerHP: 100,
    outOfCombatSeconds: 15,
    equippedWeaponId: null,
    ownedWeapons: ['compact_9mm'],
    weaponAmmo: createDefaultWeaponAmmo(['compact_9mm']),
    policeStanding: 78,
    retainerPaidUntilDay: 2.5,
    story: createDefaultStoryState(),
    selectedTool: 'auto',
    selectedSeed: 'northern_brick',
    appearance: loadSavedAppearance(),
    growSlots: homeSite.growSlots,
    upgrades: homeSite.upgrades,
    inventory: {
      emptyPots: 2,
      soilBags: 2,
      seeds: {
        northern_brick: 2,
        emerald_kush: 0,
        silver_haze: 0,
        violet_diesel: 0,
        chrono_og: 0,
      },
      wetBudGrams: 0,
      wetBudStrainId: 'northern_brick',
      wetBudQuality: 1.0,
      driedFlowerGrams: 0,
      curedFlowerGrams: 0,
      trimGrams: 0,
      oilGrams: 0,
      ediblesUnits: 0,
    },
    bag: [],
    processingBatches: [],
    employees: [],
    activeOrders: [],
    distributorTrust: {
      dist_dante: 15,
      dist_vespera: 0,
      dist_harbor: 0,
      dist_apex: 0,
    },
    messages: {
      dist_dante: [],
      dist_vespera: [
        {
          id: 'msg_init_2',
          sender: 'Vespera Private Club',
          body: 'We source cured top-shelf batches once you lease any Tier 2 commercial lockup, business suite, or stacked loft.',
          day: 1,
          isPlayer: false,
        },
      ],
      dist_harbor: [
        {
          id: 'msg_init_3',
          sender: 'Harbor Syndicate',
          body: 'Bulk rosin oil contracts open once you add any Tier 3 warehouse, metro depot, or boiler annex.',
          day: 1,
          isPlayer: false,
        },
      ],
      dist_apex: [
        {
          id: 'msg_init_4',
          sender: 'Atelier Dispensary Net',
          body: 'Gourmet infused edibles move at peak margins once you unlock a Tier 4 bunker, sub-rail vault, or 3F penthouse.',
          day: 1,
          isPlayer: false,
        },
      ],
    },
    balanceLTC: 1.5,
    unconfirmedLTC: 0,
    blockHeight: 2891420,
    receiveAddresses: [starterAddr1, starterAddr2],
    utxos: [
      {
        id: 'utxo_genesis',
        address: starterAddr1,
        amountLTC: 1.5,
        confirmations: 18,
        label: 'Initial Self-Custody Stake',
      },
    ],
    transactions: [
      {
        txid: starterTxId,
        day: 1,
        timestamp: 'Day 1 · 08:00',
        amountLTC: 1.5,
        feeLTC: 0.0001,
        confirmations: 18,
        blockHeight: 2891402,
        address: starterAddr1,
        label: 'Initial Cold-Wallet Transfer (No Bank)',
        category: 'p2p_receive',
        downstreamSector: 'operation',
      },
    ],
    economySectors: sectors,
    rippleLog: [
      {
        id: 'rip_init',
        day: 1,
        sourceTxLabel: 'Childhood House Ops Online',
        amountLTC: 1.5,
        path: ['Cold Storage', '208 Maple Rowhouse', 'Street Operations'],
        summary:
          '1.5000 LTC loaded into your cold wallet with 2 starter pots, soil, and Northern Brick seeds at 208 Maple Rowhouse.',
      },
    ],
    streetDemandMultiplier: 1.0,
    pnl: {
      revenueLTC: 0,
      businessRevenueLTC: 0,
      citizenRetailLTC: 0,
      seedSoilCostLTC: 0,
      upgradesCostLTC: 0,
      rentCostLTC: 0,
      wagesCostLTC: 0,
      bribesCostLTC: 0,
      civicInvestedLTC: 0,
      networkFeesLTC: 0.0001,
    },
    stats: createDefaultStats(),
    ownedBusinesses: createDefaultOwnedBusinesses(),
    cityUpgrades: createDefaultCityUpgrades(),
    civicLevels: createDefaultCivicLevels(),
    buildingUpgrades: createDefaultBuildingUpgrades(),
    districtTasks: createDefaultDistrictTasksState(),
    doctorHash: createDefaultDoctorHashState(),
    tashaMining: createDefaultTashaMiningState(),
    copBribes: {},
    citizens: INITIAL_CITIZENS.map((c) => ({
      ...c,
      favoriteBusinesses: [...c.favoriteBusinesses],
    })),
    citizenTransactions: [],
    supplyPreferences: createDefaultSupplyPreferences('northern_brick'),
    raid: {
      active: false,
      reason: '',
      bribeCostLTC: 0,
      heatAtRaid: 0,
    },
    isArrested: false,
    arrestReason: '',
    lastSavedLabel: null,
  };
}

export function getGrowthModifiers(state: GameState, upgradesOverride?: FacilityUpgrades) {
  let speedBonus = 0;
  let yieldBonus = 0;
  let heatDelta = 0;

  const upgrades = upgradesOverride || state.upgrades;

  if (upgrades.lighting === 'hps') {
    speedBonus += 0.25;
    yieldBonus += 0.25;
    heatDelta += 6;
  } else if (upgrades.lighting === 'led') {
    speedBonus += 0.45;
    yieldBonus += 0.45;
    heatDelta -= 8;
  } else if (upgrades.lighting === 'led_uvb') {
    speedBonus += 0.6;
    yieldBonus += 0.7;
    heatDelta -= 10;
  }

  if (upgrades.climate === 'box_fan') {
    speedBonus += 0.08;
    yieldBonus += 0.05;
    heatDelta -= 4;
  } else if (upgrades.climate === 'oscillating') {
    speedBonus += 0.14;
    yieldBonus += 0.12;
    heatDelta -= 8;
  } else if (upgrades.climate === 'carbon') {
    speedBonus += 0.18;
    yieldBonus += 0.15;
    heatDelta -= 22;
  } else if (upgrades.climate === 'hepa_silent') {
    speedBonus += 0.25;
    yieldBonus += 0.22;
    heatDelta -= 34;
  }

  if (upgrades.irrigation === 'drip') {
    speedBonus += 0.15;
    yieldBonus += 0.1;
    heatDelta += 1;
  } else if (upgrades.irrigation === 'hydro') {
    speedBonus += 0.35;
    yieldBonus += 0.3;
    heatDelta -= 2;
  }

  if (upgrades.mylarWalls) {
    speedBonus += 0.1;
    yieldBonus += 0.18;
    heatDelta -= 3;
  }
  if (upgrades.co2Tank) {
    speedBonus += 0.28;
    yieldBonus += 0.32;
    heatDelta += 2;
  }
  if (upgrades.nutrientInjector) {
    speedBonus += 0.15;
    yieldBonus += 0.25;
  }
  if (upgrades.smartHygrometer) {
    speedBonus += 0.12;
    yieldBonus += 0.12;
    heatDelta -= 5;
  }

  return {
    speedMult: 1 + speedBonus,
    yieldMult: 1 + yieldBonus,
    heatDelta,
  };
}

export function getCityCivicModifiers(state: GameState) {
  let ownedCount = 0;
  let businessLevelsTotal = 0;
  let dailyProfitLTC = 0;
  let dailySpilloverLTC = 0;
  let demandBonus = 0;
  let stealthBonus = 0;
  let jobsFunded = 0;
  let cumulativeSpilloverLTC = 0;
  let totalBaselineLocalDailyLTC = 0;
  let totalBaselineJobs = 0;

  let districtVitality = 0;
  let civicHeatRelief = 0;
  const owned = state.ownedBusinesses || createDefaultOwnedBusinesses();
  for (const def of CITY_BUSINESSES) {
    totalBaselineLocalDailyLTC += def.baselineLocalRevenueLTC;
    totalBaselineJobs += def.baselineJobs;
    const st = owned[def.id];
    if (st && st.level > 0) {
      const idx = Math.min(2, Math.max(0, st.level - 1));
      ownedCount += 1;
      businessLevelsTotal += st.level;
      dailyProfitLTC += def.dailyNetProfitLTC[idx];
      dailySpilloverLTC += def.dailyLocalSpilloverLTC[idx];
      demandBonus += def.demandBonus[idx];
      stealthBonus += def.stealthBonus[idx];
      jobsFunded += def.jobsSupported[idx];
      cumulativeSpilloverLTC += st.totalSpilloverLTC;
      if (def.vitalityBonus) districtVitality += def.vitalityBonus[idx];
      if (def.heatReliefBonus) civicHeatRelief += def.heatReliefBonus[idx];
    }
  }

  const tashaTier = state.tashaMining?.tier ?? 0;
  const tashaDef =
    tashaTier > 0 ? TASHA_MINING_TIERS.find((t) => t.tier === tashaTier) ?? null : null;
  if (tashaDef) {
    districtVitality += tashaDef.vitalityBoost;
    jobsFunded += tashaDef.jobsSupported;
  }

  let districtUpgradesCount = 0;
  let districtCivicLevelsTotal = 0;
  const upgrades = state.cityUpgrades || createDefaultCityUpgrades();
  const civicLevels = state.civicLevels || createDefaultCivicLevels();
  for (const u of CITY_UPGRADES) {
    const lvl = civicLevels[u.id] ?? (upgrades[u.id] ? 1 : 0);
    if (lvl > 0) {
      const idx = Math.min(2, Math.max(0, lvl - 1));
      districtUpgradesCount += 1;
      districtCivicLevelsTotal += lvl;
      districtVitality += u.vitalityLevels[idx];
      demandBonus += u.demandBonusLevels[idx];
      stealthBonus += u.stealthBonusLevels[idx];
      jobsFunded += u.jobsLevels[idx];
      civicHeatRelief += u.heatReliefLevels[idx];
    }
  }

  let buildingLevelsTotal = 0;
  let buildingDailyRentLTC = 0;
  const bUpgrades = state.buildingUpgrades || createDefaultBuildingUpgrades();
  for (const bDef of BUILDING_RENOVATIONS) {
    const lvl = bUpgrades[bDef.buildingId] ?? 0;
    if (lvl > 0) {
      const idx = Math.min(2, Math.max(0, lvl - 1));
      buildingLevelsTotal += lvl;
      buildingDailyRentLTC += bDef.dailyRentLTC[idx];
      dailyProfitLTC += bDef.dailyRentLTC[idx];
      dailySpilloverLTC += +(bDef.dailyRentLTC[idx] * 0.7).toFixed(3);
      stealthBonus += bDef.stealthBonus[idx];
      jobsFunded += bDef.jobsSupported[idx];
      demandBonus += 0.02 * lvl;
    }
  }

  let taskHeatReduction = 0;
  const completedTaskSet = new Set(state.districtTasks?.completedTaskIds || []);
  for (const t of DISTRICT_TASKS) {
    if (completedTaskSet.has(t.id)) {
      taskHeatReduction += t.heatReduction;
      demandBonus += t.demandBonus;
    }
  }

  const precinctLevel = civicLevels.policeStation ?? (upgrades.policeStation ? 1 : 0);
  const fireStationLevel = civicLevels.fireStation ?? (upgrades.fireStation ? 1 : 0);
  const raidThreshold =
    precinctLevel >= 3 ? 96 : precinctLevel === 2 ? 94 : precinctLevel === 1 ? 92 : 88;
  const tashaHeatDelta = tashaDef?.heatDelta ?? 0;
  const civicMitigation = +(
    stealthBonus * 0.5 +
    civicHeatRelief +
    taskHeatReduction -
    tashaHeatDelta
  ).toFixed(1);

  const pnl = state.pnl;
  const directSpendStimulusLTC =
    pnl.seedSoilCostLTC +
    pnl.upgradesCostLTC +
    pnl.rentCostLTC +
    pnl.wagesCostLTC +
    pnl.bribesCostLTC +
    (pnl.civicInvestedLTC ?? 0);
  const totalStimulatedLTC = +(directSpendStimulusLTC + cumulativeSpilloverLTC).toFixed(4);

  const maxLevels = CITY_BUSINESSES.length * 3 + BUILDING_RENOVATIONS.length * 3;
  const bizPct =
    maxLevels > 0 ? ((businessLevelsTotal + buildingLevelsTotal) / maxLevels) * 40 : 0;
  const maxCivicLevels = CITY_UPGRADES.length * 3;
  const civicPct = maxCivicLevels > 0 ? (districtCivicLevelsTotal / maxCivicLevels) * 60 : 0;
  const slumTransformationPct = Math.min(100, Math.round(bizPct + civicPct));

  const vitalityScore = Math.min(
    100,
    Math.round(
      24 +
        slumTransformationPct * 0.62 +
        Math.min(14, districtVitality * 0.08 + totalStimulatedLTC * 0.4)
    )
  );

  // Greater city daily output comparison (plain-English economic share telemetry)
  const unlockedSites = getUnlockedSites(state);
  const dailyRentOutflow = unlockedSites.reduce(
    (sum, s) => sum + GROW_PROPERTIES[s.siteId].rentPerDayLTC,
    0
  );
  const dailyWagesOutflow = unlockedSites.reduce(
    (sum, s) =>
      sum +
      s.employees.reduce((w, emp) => {
        const def = EMPLOYEES.find((e) => e.id === emp.defId);
        return w + (def ? def.wagePerDayLTC : 0);
      }, 0),
    0
  );
  const avgDailyOpsSpend =
    state.day > 0
      ? (pnl.seedSoilCostLTC + pnl.upgradesCostLTC + (pnl.civicInvestedLTC ?? 0)) /
        Math.max(1, state.day)
      : 0;
  const enterpriseDailyStimulusLTC = +(
    dailyRentOutflow +
    dailyWagesOutflow +
    dailySpilloverLTC +
    avgDailyOpsSpend
  ).toFixed(3);
  const baselineDistrictDailyLTC = +(totalBaselineLocalDailyLTC * 1.45).toFixed(2);
  const greaterDistrictDailyLTC = +(
    baselineDistrictDailyLTC +
    enterpriseDailyStimulusLTC +
    dailyProfitLTC
  ).toFixed(2);
  const enterpriseSharePct = Math.min(
    95,
    Math.round(
      ((enterpriseDailyStimulusLTC + dailyProfitLTC) / Math.max(0.1, greaterDistrictDailyLTC)) * 100
    )
  );

  return {
    ownedCount,
    businessLevelsTotal,
    buildingLevelsTotal,
    buildingDailyRentLTC: +buildingDailyRentLTC.toFixed(3),
    districtUpgradesCount,
    districtCivicLevelsTotal,
    precinctLevel,
    fireStationLevel,
    raidThreshold,
    civicHeatRelief,
    taskHeatReduction,
    dailyProfitLTC: +dailyProfitLTC.toFixed(4),
    dailySpilloverLTC: +dailySpilloverLTC.toFixed(4),
    demandBonus: +demandBonus.toFixed(3),
    stealthBonus,
    civicMitigation,
    fireHeatRelief:
      fireStationLevel > 0
        ? CITY_UPGRADES.find((u) => u.id === 'fireStation')?.heatReliefLevels[
            Math.min(2, fireStationLevel - 1)
          ] ?? 12
        : 0,
    precinctCover:
      precinctLevel > 0
        ? CITY_UPGRADES.find((u) => u.id === 'policeStation')?.heatReliefLevels[
            Math.min(2, precinctLevel - 1)
          ] ?? 16
        : 0,
    jobsFunded,
    totalBaselineJobs,
    totalBaselineLocalDailyLTC: +totalBaselineLocalDailyLTC.toFixed(2),
    directSpendStimulusLTC: +directSpendStimulusLTC.toFixed(4),
    cumulativeSpilloverLTC: +cumulativeSpilloverLTC.toFixed(4),
    totalStimulatedLTC,
    slumTransformationPct,
    vitalityScore,
    enterpriseDailyStimulusLTC,
    baselineDistrictDailyLTC,
    greaterDistrictDailyLTC,
    enterpriseSharePct,
    dailyRentOutflow: +dailyRentOutflow.toFixed(3),
    dailyWagesOutflow: +dailyWagesOutflow.toFixed(3),
  };
}

export function getHeatBreakdown(state: GameState) {
  const civic = getCityCivicModifiers(state);
  const sites = getUnlockedSites(state);

  let activePlants = 0;
  let scentHeat = 0;
  let staffHeat = 0;
  let hardwareDelta = 0;
  let facilityMitigation = 0;

  for (const site of sites) {
    const mods = getGrowthModifiers(state, site.upgrades);
    hardwareDelta += mods.heatDelta;
    facilityMitigation += GROW_PROPERTIES[site.siteId].baseStealth * 0.38;

    for (const s of site.growSlots) {
      if (
        s.strainId &&
        (s.stage === 'seedling' ||
          s.stage === 'veg' ||
          s.stage === 'flowering' ||
          s.stage === 'ready')
      ) {
        activePlants += 1;
        scentHeat += STRAINS[s.strainId].scentHeat;
      }
    }

    for (const emp of site.employees) {
      const def = EMPLOYEES.find((e) => e.id === emp.defId);
      if (def) staffHeat += def.plantCap * 0.65 * def.stealthFactor;
    }
  }

  const targetHeat =
    sites.length === 0
      ? 2
      : Math.max(
          4,
          scentHeat +
            staffHeat +
            activePlants * 1.1 +
            hardwareDelta -
            facilityMitigation -
            civic.civicMitigation
        );
  return {
    activePlants,
    scentHeat: +scentHeat.toFixed(1),
    staffHeat: +staffHeat.toFixed(1),
    hardwareDelta: +hardwareDelta.toFixed(1),
    facilityMitigation: +facilityMitigation.toFixed(1),
    civicMitigation: civic.civicMitigation,
    targetHeat: Math.round(Math.min(100, targetHeat)),
  };
}

function applyEconomyRipple(
  state: GameState,
  amountLTC: number,
  sector: EconomySectorId,
  label: string,
  isIncoming: boolean,
  category?: TxCategory
): Pick<GameState, 'economySectors' | 'rippleLog' | 'streetDemandMultiplier'> {
  const sectors = { ...state.economySectors };
  const abs = Math.abs(amountLTC);
  const civic = getCityCivicModifiers(state);
  const demandFloor = +(0.88 + civic.demandBonus).toFixed(3);
  const demandCeil = +(1.48 + civic.demandBonus).toFixed(3);

  const cloneSector = (id: EconomySectorId) => ({ ...sectors[id] });

  if (isIncoming && category === 'business') {
    const op = cloneSector('operation');
    const nb = cloneSector('neighborhood');
    op.inflowLTC = +(op.inflowLTC + abs).toFixed(4);
    op.vitalityIndex = Math.min(100, +(op.vitalityIndex + abs * 2.0).toFixed(1));
    nb.outflowLTC = +(nb.outflowLTC + abs).toFixed(4);
    sectors.operation = op;
    sectors.neighborhood = nb;

    const ripple = {
      id: `rip_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      day: state.day,
      sourceTxLabel: label,
      amountLTC: +abs.toFixed(4),
      path: ['District Customers', 'Your City Storefronts', 'Your Electrum-LTC Node'],
      summary: `${abs.toFixed(3)} LTC net daily profit settled from your city storefronts while local payrolls kept cash circulating.`,
    };

    return {
      economySectors: sectors,
      rippleLog: [ripple, ...state.rippleLog].slice(0, 28),
      streetDemandMultiplier: Math.max(
        demandFloor,
        Math.min(demandCeil, state.streetDemandMultiplier)
      ),
    };
  }

  if (isIncoming) {
    const op = cloneSector('operation');
    const street = cloneSector('street_demand');
    op.inflowLTC = +(op.inflowLTC + abs).toFixed(4);
    op.vitalityIndex = Math.min(100, +(op.vitalityIndex + abs * 2.5).toFixed(1));
    street.outflowLTC = +(street.outflowLTC + abs).toFixed(4);
    sectors.operation = op;
    sectors.street_demand = street;

    const ripple = {
      id: `rip_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      day: state.day,
      sourceTxLabel: label,
      amountLTC: +abs.toFixed(4),
      path: ['Street Buyers', 'Distributor Escrow', 'Your Electrum-LTC Node'],
      summary: `${abs.toFixed(3)} LTC settled directly peer-to-peer into your wallet.`,
    };

    return {
      economySectors: sectors,
      rippleLog: [ripple, ...state.rippleLog].slice(0, 28),
      streetDemandMultiplier: Math.max(
        demandFloor,
        +(state.streetDemandMultiplier - abs * 0.012).toFixed(3)
      ),
    };
  }

  const op = cloneSector('operation');
  op.outflowLTC = +(op.outflowLTC + abs).toFixed(4);
  sectors.operation = op;

  const target = cloneSector(sector);
  target.inflowLTC = +(target.inflowLTC + abs).toFixed(4);
  target.vitalityIndex = Math.min(100, +(target.vitalityIndex + abs * 4.2).toFixed(1));
  sectors[sector] = target;

  const toNeighborhood = +(abs * 0.42).toFixed(4);
  const toUtilities = +(abs * 0.18).toFixed(4);
  const backToStreet = +(abs * 0.24).toFixed(4);

  if (sector !== 'neighborhood') {
    const nb = cloneSector('neighborhood');
    nb.inflowLTC = +(nb.inflowLTC + toNeighborhood).toFixed(4);
    nb.vitalityIndex = Math.min(100, +(nb.vitalityIndex + toNeighborhood * 3.5).toFixed(1));
    sectors.neighborhood = nb;
  }

  if (sector !== 'utilities') {
    const ut = cloneSector('utilities');
    ut.inflowLTC = +(ut.inflowLTC + toUtilities).toFixed(4);
    ut.vitalityIndex = Math.min(100, +(ut.vitalityIndex + toUtilities * 2.5).toFixed(1));
    sectors.utilities = ut;
  }

  const street = cloneSector('street_demand');
  street.inflowLTC = +(street.inflowLTC + backToStreet).toFixed(4);
  street.vitalityIndex = Math.min(100, +(street.vitalityIndex + backToStreet * 4.0).toFixed(1));
  sectors.street_demand = street;

  const path =
    sector === 'enforcement'
      ? ['Your Wallet', 'Precinct Backchannel', 'Local Diners & Gear', 'Street Demand']
      : [
          'Your Wallet',
          sectors[sector].name,
          'Local Wages & Rent',
          'Street Retail Demand',
        ];

  const ripple = {
    id: `rip_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    day: state.day,
    sourceTxLabel: label,
    amountLTC: +abs.toFixed(4),
    path,
    summary: `Paid ${abs.toFixed(3)} LTC to ${sectors[sector].name} -> ~${toNeighborhood.toFixed(3)} LTC flowed into local wages/rent -> ~${backToStreet.toFixed(3)} LTC returned as local consumer demand.`,
  };

  return {
    economySectors: sectors,
    rippleLog: [ripple, ...state.rippleLog].slice(0, 28),
    streetDemandMultiplier: Math.min(
      demandCeil,
      +(state.streetDemandMultiplier + abs * 0.025).toFixed(3)
    ),
  };
}

export function recordTransaction(
  state: GameState,
  opts: {
    amountLTC: number;
    feeLTC?: number;
    address?: string;
    label: string;
    category: TxCategory;
    sector: EconomySectorId;
  }
): GameState {
  const fee = opts.feeLTC ?? 0.0002;
  const isIncoming = opts.amountLTC >= 0;
  const netDelta = isIncoming ? opts.amountLTC : opts.amountLTC - fee;
  const newBalance = Math.max(0, +(state.balanceLTC + netDelta).toFixed(5));
  const clockLabel = getClockInfo(state.dayProgress).formattedTime;

  const tx: ElectrumTx = {
    txid: makeTxId(),
    day: state.day,
    timestamp: `Day ${state.day} · ${clockLabel}`,
    amountLTC: +opts.amountLTC.toFixed(5),
    feeLTC: isIncoming ? 0 : fee,
    confirmations: 1,
    blockHeight: state.blockHeight + 1,
    address: opts.address || makeLtcAddress(),
    label: opts.label,
    category: opts.category,
    downstreamSector: opts.sector,
  };

  const pnl = { ...state.pnl };
  if (isIncoming && opts.category === 'sale') {
    pnl.revenueLTC = +(pnl.revenueLTC + opts.amountLTC).toFixed(4);
  } else if (isIncoming && opts.category === 'business') {
    pnl.businessRevenueLTC = +((pnl.businessRevenueLTC ?? 0) + opts.amountLTC).toFixed(4);
  } else if (!isIncoming) {
    const abs = Math.abs(opts.amountLTC);
    if (opts.category === 'supplies') pnl.seedSoilCostLTC = +(pnl.seedSoilCostLTC + abs).toFixed(4);
    if (opts.category === 'upgrade') pnl.upgradesCostLTC = +(pnl.upgradesCostLTC + abs).toFixed(4);
    if (opts.category === 'rent') pnl.rentCostLTC = +(pnl.rentCostLTC + abs).toFixed(4);
    if (opts.category === 'wages') pnl.wagesCostLTC = +(pnl.wagesCostLTC + abs).toFixed(4);
    if (opts.category === 'bribe') pnl.bribesCostLTC = +(pnl.bribesCostLTC + abs).toFixed(4);
    if (opts.category === 'civic') pnl.civicInvestedLTC = +((pnl.civicInvestedLTC ?? 0) + abs).toFixed(4);
    pnl.networkFeesLTC = +(pnl.networkFeesLTC + fee).toFixed(5);
  }

  const economyUpdate = applyEconomyRipple(
    state,
    opts.amountLTC,
    opts.sector,
    opts.label,
    isIncoming,
    opts.category
  );

  const utxos = [...state.utxos];
  if (isIncoming) {
    utxos.unshift({
      id: `utxo_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      address: tx.address,
      amountLTC: +opts.amountLTC.toFixed(5),
      confirmations: 1,
      label: opts.label,
    });
  } else if (utxos.length > 0) {
    utxos[0] = {
      ...utxos[0],
      amountLTC: Math.max(0, +newBalance.toFixed(5)),
    };
  }

  const stats = { ...(state.stats || createDefaultStats()) };
  if (isIncoming && opts.amountLTC > 0) {
    stats.totalLtcEarned = +(stats.totalLtcEarned + opts.amountLTC).toFixed(4);
  } else if (!isIncoming) {
    stats.totalLtcSpent = +(stats.totalLtcSpent + Math.abs(opts.amountLTC) + fee).toFixed(4);
  }

  return {
    ...state,
    balanceLTC: newBalance,
    blockHeight: state.blockHeight + 1,
    transactions: [tx, ...state.transactions].slice(0, 60),
    utxos: utxos.filter((u) => u.amountLTC > 0.00001).slice(0, 12),
    pnl,
    stats,
    ...economyUpdate,
  };
}

export function triggerRaidIfNeeded(state: GameState, reason: string): GameState {
  if (state.raid.active || state.isArrested) return state;
  const tierIdx = getHighestUnlockedTierIndex(state);
  const baseBribe = [0.24, 0.75, 1.65, 3.4][tierIdx] ?? 0.25;
  const pLvl = state.civicLevels?.policeStation ?? (state.cityUpgrades?.policeStation ? 1 : 0);
  const precinctDiscount = pLvl >= 3 ? 0.35 : pLvl === 2 ? 0.5 : pLvl === 1 ? 0.7 : 1.0;
  const rawCost = +(baseBribe * (0.85 + state.heat / 150) * precinctDiscount).toFixed(3);
  const walletCap = Math.max(0.06, +(state.balanceLTC * 0.72).toFixed(3));
  const bribeCostLTC = state.balanceLTC >= 0.08 ? Math.min(rawCost, walletCap) : rawCost;
  return {
    ...state,
    paused: true,
    raid: {
      active: true,
      reason,
      bribeCostLTC,
      heatAtRaid: Math.round(state.heat),
    },
  };
}

export function getRaidBribeOptions(state: GameState): BribeTierOption[] {
  const base1Day = Math.max(0.06, state.raid.bribeCostLTC || 0.25);
  return [
    { days: 1, label: '1 Day Truce', costLTC: +base1Day.toFixed(3), heatReduction: 35 },
    { days: 3, label: '3 Day Immunity', costLTC: +(base1Day * 2.35).toFixed(3), heatReduction: 55 },
    { days: 7, label: '7 Day Precinct Shield', costLTC: +(base1Day * 4.5).toFixed(3), heatReduction: 80 },
  ];
}

export function getStreetCopBribeCost(state: GameState): number {
  const tierIdx = getHighestUnlockedTierIndex(state);
  const base = [0.1, 0.19, 0.32, 0.5][tierIdx] ?? 0.1;
  const pLvl = state.civicLevels?.policeStation ?? (state.cityUpgrades?.policeStation ? 1 : 0);
  const discount = pLvl >= 3 ? 0.35 : pLvl === 2 ? 0.52 : pLvl === 1 ? 0.72 : 1.0;
  return +(base * discount).toFixed(3);
}

export function getStreetCopBribeOptions(state: GameState): BribeTierOption[] {
  const base1Day = getStreetCopBribeCost(state);
  return [
    { days: 1, label: '1 Day Pass', costLTC: +base1Day.toFixed(3), heatReduction: 12 },
    { days: 3, label: '3 Day Lookaway', costLTC: +(base1Day * 2.35).toFixed(3), heatReduction: 20 },
    { days: 7, label: '7 Day Backchannel', costLTC: +(base1Day * 4.5).toFixed(3), heatReduction: 30 },
  ];
}

export function payRaidBribe(
  state: GameState,
  durationDays: BribeDurationDays = 1
): { state: GameState; ok: boolean; message: string } {
  if (!state.raid.active) {
    return { state, ok: false, message: 'No active raid to settle.' };
  }
  const tier =
    getRaidBribeOptions(state).find((o) => o.days === durationDays) || getRaidBribeOptions(state)[0];
  const cost = tier.costLTC;
  const fee = 0.0002;
  if (state.balanceLTC < cost + fee) {
    return {
      state,
      ok: false,
      message: `Need ${(cost + fee).toFixed(4)} LTC to settle ${tier.days}-day bribe.`,
    };
  }

  const curDayFloat = state.day + state.dayProgress / 100;
  const graceUntil = +(curDayFloat + tier.days).toFixed(3);
  const nextBribes: Record<string, number> = { ...(state.copBribes || {}) };
  for (const cop of POLICE_PATROLS) {
    nextBribes[cop.id] = Math.max(nextBribes[cop.id] ?? 0, graceUntil);
  }

  let next = recordTransaction(state, {
    amountLTC: -cost,
    feeLTC: fee,
    label: `Off-Ledger Enforcement Bribe (${tier.days}d)`,
    category: 'bribe',
    sector: 'enforcement',
  });
  const raidStats = next.stats || createDefaultStats();
  next = {
    ...next,
    paused: false,
    heat: Math.max(4, next.heat - tier.heatReduction),
    copBribes: nextBribes,
    stats: {
      ...raidStats,
      raidsSurvived: raidStats.raidsSurvived + 1,
      bribesPaidLTC: +(raidStats.bribesPaidLTC + cost).toFixed(4),
    },
    raid: { active: false, reason: '', bribeCostLTC: 0, heatAtRaid: 0 },
  };
  return {
    state: next,
    ok: true,
    message: `Paid ${cost.toFixed(3)} LTC for ${tier.days}-day immunity (-${tier.heatReduction}% Heat).`,
  };
}

export function getPoliceRetainerOptions(state: GameState): BribeTierOption[] {
  const base1Day = getStreetCopBribeCost(state);
  return [
    { days: 1, label: '1 Day Retainer', costLTC: +base1Day.toFixed(3), heatReduction: 14 },
    { days: 3, label: '3 Day Precinct Pact', costLTC: +(base1Day * 2.35).toFixed(3), heatReduction: 24 },
    { days: 7, label: '7 Day Full Shield', costLTC: +(base1Day * 4.5).toFixed(3), heatReduction: 38 },
  ];
}

export function payPoliceRetainer(
  state: GameState,
  durationDays: BribeDurationDays = 1
): { state: GameState; ok: boolean; message: string } {
  const tier =
    getPoliceRetainerOptions(state).find((o) => o.days === durationDays) ||
    getPoliceRetainerOptions(state)[0];
  const cost = tier.costLTC;
  const fee = 0.0002;
  if (state.balanceLTC < cost + fee) {
    return {
      state,
      ok: false,
      message: `Need ${(cost + fee).toFixed(4)} LTC for ${tier.days}-day Precinct Retainer.`,
    };
  }

  const curDayFloat = state.day + state.dayProgress / 100;
  const baseUntil = Math.max(curDayFloat, state.retainerPaidUntilDay ?? curDayFloat);
  const nextUntil = +(baseUntil + tier.days).toFixed(3);
  const standingBoost = durationDays === 7 ? 45 : durationDays === 3 ? 30 : 18;
  const nextStanding = Math.min(100, Math.round((state.policeStanding ?? 75) + standingBoost));

  const nextBribes: Record<string, number> = { ...(state.copBribes || {}) };
  for (const cop of POLICE_PATROLS) {
    nextBribes[cop.id] = Math.max(nextBribes[cop.id] ?? 0, nextUntil);
  }

  let next = recordTransaction(state, {
    amountLTC: -cost,
    feeLTC: fee,
    label: `Precinct Protection Retainer (${tier.days}d)`,
    category: 'bribe',
    sector: 'enforcement',
  });
  const retStats = next.stats || createDefaultStats();
  next = {
    ...next,
    heat: Math.max(2, next.heat - tier.heatReduction),
    policeStanding: nextStanding,
    retainerPaidUntilDay: nextUntil,
    copBribes: nextBribes,
    stats: {
      ...retStats,
      bribesPaidLTC: +(retStats.bribesPaidLTC + cost).toFixed(4),
    },
  };
  return {
    state: next,
    ok: true,
    message: `Paid ${cost.toFixed(3)} LTC Precinct Retainer (+${tier.days}d · Standing ${nextStanding}% · Officers actively defend you vs Hollow Veil).`,
  };
}

export function bribeStreetCop(
  state: GameState,
  copId: string,
  durationDays: BribeDurationDays = 1
): { state: GameState; ok: boolean; message: string } {
  const curDayFloat = state.day + state.dayProgress / 100;
  const tier =
    getStreetCopBribeOptions(state).find((o) => o.days === durationDays) ||
    getStreetCopBribeOptions(state)[0];
  const cost = tier.costLTC;
  const fee = 0.0002;
  if (state.balanceLTC < cost + fee) {
    return {
      state,
      ok: false,
      message: `Need ${(cost + fee).toFixed(4)} LTC for ${tier.days}-day street retainer.`,
    };
  }

  const baseUntil = Math.max(curDayFloat, state.retainerPaidUntilDay ?? curDayFloat);
  const nextUntil = +(baseUntil + tier.days).toFixed(3);
  const standingBoost = durationDays === 7 ? 42 : durationDays === 3 ? 28 : 16;
  const nextStanding = Math.min(100, Math.round((state.policeStanding ?? 75) + standingBoost));

  let next = recordTransaction(state, {
    amountLTC: -cost,
    feeLTC: fee,
    label: `Street Patrol Retainer (${copId} · ${tier.days}d)`,
    category: 'bribe',
    sector: 'enforcement',
  });
  const copStats = next.stats || createDefaultStats();
  next = {
    ...next,
    heat: Math.max(2, next.heat - tier.heatReduction),
    policeStanding: nextStanding,
    retainerPaidUntilDay: nextUntil,
    stats: {
      ...copStats,
      bribesPaidLTC: +(copStats.bribesPaidLTC + cost).toFixed(4),
    },
    copBribes: {
      ...(next.copBribes || {}),
      [copId]: +(curDayFloat + tier.days).toFixed(3),
    },
  };
  return {
    state: next,
    ok: true,
    message: `Paid officer ${cost.toFixed(3)} LTC — Precinct Standing ${nextStanding}% for +${tier.days}d (cops defend you against hitmen).`,
  };
}

export function tickGame(state: GameState, rawDeltaSeconds: number): GameState {
  if (state.paused || state.raid.active || state.isArrested) return state;

  const realDt = Math.min(rawDeltaSeconds, 0.25);
  const dt = realDt * state.simSpeed;

  // 0. 15-second out-of-combat smooth health regeneration
  let outOfCombatSeconds = (state.outOfCombatSeconds ?? 15) + realDt;
  let playerHP = state.playerHP ?? state.maxPlayerHP ?? 100;
  if (outOfCombatSeconds >= 15 && playerHP > 0 && playerHP < state.maxPlayerHP) {
    playerHP = Math.min(state.maxPlayerHP, +(playerHP + 7.5 * realDt).toFixed(2));
  }

  // 1. Day clock (1 in-game day = ~90 real seconds at 1x)
  let day = state.day;
  let dayProgress = state.dayProgress + dt * (100 / DAY_DURATION_SECONDS);
  let newDayTriggered = false;
  if (dayProgress >= 100) {
    dayProgress -= 100;
    day += 1;
    newDayTriggered = true;
  }

  let sharedInv = { ...state.inventory, seeds: { ...state.inventory.seeds } };
  const activePrefs =
    state.supplyPreferences || createDefaultSupplyPreferences(state.selectedSeed);

  const pickAvailableSeed = (): StrainId | null => {
    const pref = activePrefs.lastSeedStrainId;
    if (pref && STRAINS[pref] && (sharedInv.seeds[pref] || 0) > 0) return pref;
    if ((sharedInv.seeds[state.selectedSeed] || 0) > 0) return state.selectedSeed;
    const anyId = (Object.keys(sharedInv.seeds) as StrainId[]).find(
      (id) => STRAINS[id] && (sharedInv.seeds[id] || 0) > 0
    );
    return anyId ?? null;
  };

  let totalActivePlants = 0;
  let totalScentHeat = 0;
  let totalEmpHeat = 0;
  let totalHardwareDelta = 0;
  let totalFacilityMitigation = 0;
  let totalEmployeesCount = 0;
  let totalDailyRent = 0;
  let totalDailyWages = 0;
  let totalEmptyBaysAcrossEmpire = 0;

  let crewPlantsHarvested = 0;
  let crewBatchesTrimmed = 0;

  const nextSites = { ...state.sites };

  // 2-4. Tick ALL unlocked grow sites concurrently!
  for (const siteId of GROW_PROPERTY_ORDER) {
    const site = nextSites[siteId];
    if (!site || !site.unlocked) continue;

    const mods = getGrowthModifiers(state, site.upgrades);
    const prop = GROW_PROPERTIES[site.siteId];
    totalHardwareDelta += mods.heatDelta;
    totalFacilityMitigation += prop.baseStealth * 0.38;
    totalDailyRent += prop.rentPerDayLTC;

    const autoWater =
      site.upgrades.irrigation === 'drip' || site.upgrades.irrigation === 'hydro';

    let workSlots = site.growSlots.map((slot) => {
      if (slot.stage === 'empty') {
        totalEmptyBaysAcrossEmpire += 1;
        return slot;
      }
      if (slot.stage === 'pot' || slot.stage === 'soil' || slot.stage === 'ready' || !slot.strainId) {
        return slot;
      }

      totalActivePlants += 1;
      const strain = STRAINS[slot.strainId];
      totalScentHeat += strain.scentHeat;

      const water = autoWater ? Math.max(85, slot.water) : Math.max(0, slot.water - dt * 0.42);
      const waterFactor = water > 15 ? 1.0 : 0.25;
      const growthRate = (100 / strain.growSeconds) * mods.speedMult * waterFactor;
      const growth = Math.min(100, slot.growth + dt * growthRate);

      let stage: PlantStage = slot.stage;
      if (growth >= 100) stage = 'ready';
      else if (growth >= 62) stage = 'flowering';
      else if (growth >= 25) stage = 'veg';
      else stage = 'seedling';

      const qualityBoost = site.upgrades.nutrientInjector ? dt * 0.008 : 0;
      const qualityPenalty = water < 10 ? dt * 0.01 : 0;
      const qualityScore = Math.max(
        0.7,
        Math.min(1.85, slot.qualityScore + qualityBoost - qualityPenalty)
      );

      return { ...slot, water, growth, stage, qualityScore };
    });

    const drySpeedMult = site.upgrades.dryingRackLevel >= 2 ? 1.9 : 1.0;
    let workBatches = site.processingBatches.map((batch) => {
      if (batch.stage === 'drying') {
        const next = Math.min(100, batch.progress + dt * 8.5 * drySpeedMult);
        return {
          ...batch,
          progress: next,
          stage: next >= 100 ? ('ready_to_trim' as const) : ('drying' as const),
        };
      }
      if (batch.stage === 'curing') {
        return { ...batch, progress: Math.min(100, batch.progress + dt * 10) };
      }
      return batch;
    });

    // Crew actively tend bays, hang, and trim within THIS grow site
    const nextEmployees = site.employees.map((emp) => {
      const def = EMPLOYEES.find((e) => e.id === emp.defId);
      if (!def) return emp;
      totalEmployeesCount += 1;
      totalDailyWages += def.wagePerDayLTC;
      totalEmpHeat += def.plantCap * 0.65 * def.stealthFactor;

      const taskIntervalSec = Math.max(1.8, def.cycleSeconds / 11);
      let progress = emp.cycleProgress + dt * (100 / taskIntervalSec);
      let delivered = emp.totalDeliveredGrams;
      let lastTaskLabel = emp.lastTaskLabel || 'Scanning grow bays';
      let assignedBayIndex: number | null = emp.assignedBayIndex ?? null;

      if (progress >= 100) {
        progress -= 100;
        const tempState: GameState = {
          ...state,
          activeSiteId: siteId,
          facilityTier: prop.tierId,
          growSlots: workSlots,
          upgrades: site.upgrades,
          inventory: sharedInv,
          processingBatches: workBatches,
        };

        const readyBay = workSlots.find((s) => s.stage === 'ready' && s.strainId);
        const readyTrimBatchIdx = workBatches.findIndex((b) => b.stage === 'ready_to_trim');
        const thirstyBay = workSlots.find(
          (s) =>
            (s.stage === 'seedling' || s.stage === 'veg' || s.stage === 'flowering') &&
            s.water < 40
        );
        const soilBay = workSlots.find((s) => s.stage === 'soil');
        const potBay = workSlots.find((s) => s.stage === 'pot');
        const emptyBay = workSlots.find((s) => s.stage === 'empty');
        const seedToPlant = soilBay ? pickAvailableSeed() : null;

        if (readyBay) {
          const res = performPotInteraction(tempState, readyBay.index, 'harvest');
          workSlots = res.state.growSlots;
          sharedInv = res.state.inventory;
          crewPlantsHarvested += 1;
          assignedBayIndex = readyBay.index;
          lastTaskLabel = `Harvested Bay #${readyBay.index + 1}`;
        } else if (sharedInv.wetBudGrams >= 1) {
          const hangGrams = sharedInv.wetBudGrams;
          const hangStrain = sharedInv.wetBudStrainId || state.selectedSeed;
          const hangQuality = sharedInv.wetBudQuality ?? 1.0;
          sharedInv = { ...sharedInv, wetBudGrams: 0 };
          workBatches = [
            ...workBatches,
            {
              id: `batch_crew_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
              strainId: hangStrain,
              stage: 'drying',
              grams: hangGrams,
              progress: 0,
              quality: hangQuality,
            },
          ];
          assignedBayIndex = -1;
          lastTaskLabel = `Hung ${hangGrams.toFixed(1)}g on Dry Rack`;
        } else if (readyTrimBatchIdx >= 0) {
          const batch = workBatches[readyTrimBatchIdx];
          const flowerOut = +(batch.grams * 0.62).toFixed(1);
          const trimOut = +(batch.grams * 0.34).toFixed(1);
          workBatches = workBatches.filter((_, idx) => idx !== readyTrimBatchIdx);
          sharedInv = {
            ...sharedInv,
            driedFlowerGrams: +(sharedInv.driedFlowerGrams + flowerOut).toFixed(1),
            trimGrams: +(sharedInv.trimGrams + trimOut).toFixed(1),
          };
          crewBatchesTrimmed += 1;
          delivered = +(delivered + flowerOut + trimOut).toFixed(1);
          assignedBayIndex = -1;
          lastTaskLabel = `Trimmed ${flowerOut.toFixed(1)}g bud + ${trimOut.toFixed(1)}g trim`;
        } else if (thirstyBay) {
          const res = performPotInteraction(tempState, thirstyBay.index, 'water');
          workSlots = res.state.growSlots;
          assignedBayIndex = thirstyBay.index;
          lastTaskLabel = `Watered Bay #${thirstyBay.index + 1}`;
        } else if (soilBay && seedToPlant) {
          const res = performPotInteraction(tempState, soilBay.index, 'seed', seedToPlant);
          workSlots = res.state.growSlots;
          sharedInv = res.state.inventory;
          assignedBayIndex = soilBay.index;
          lastTaskLabel = `Planted ${STRAINS[seedToPlant].name} · Bay #${soilBay.index + 1}`;
        } else if (potBay && sharedInv.soilBags > 0) {
          const res = performPotInteraction(tempState, potBay.index, 'soil');
          workSlots = res.state.growSlots;
          sharedInv = res.state.inventory;
          assignedBayIndex = potBay.index;
          lastTaskLabel = `Added Soil · Bay #${potBay.index + 1}`;
        } else if (emptyBay && sharedInv.emptyPots > 0) {
          const res = performPotInteraction(tempState, emptyBay.index, 'pot');
          workSlots = res.state.growSlots;
          sharedInv = res.state.inventory;
          assignedBayIndex = emptyBay.index;
          lastTaskLabel = `Placed Pot · Bay #${emptyBay.index + 1}`;
        } else if (
          def.id === 'emp_tomas' &&
          site.upgrades.curingJars &&
          sharedInv.driedFlowerGrams >= 10
        ) {
          sharedInv = {
            ...sharedInv,
            driedFlowerGrams: +(sharedInv.driedFlowerGrams - 10).toFixed(1),
            curedFlowerGrams: +(sharedInv.curedFlowerGrams + 10).toFixed(1),
          };
          delivered = +(delivered + 10).toFixed(1);
          assignedBayIndex = -1;
          lastTaskLabel = 'Cured 10g Top-Shelf Jars';
        } else if (
          def.id === 'emp_naya' &&
          site.upgrades.rosinPress &&
          sharedInv.trimGrams >= 10
        ) {
          sharedInv = {
            ...sharedInv,
            trimGrams: +(sharedInv.trimGrams - 10).toFixed(1),
            oilGrams: +(sharedInv.oilGrams + 4.5).toFixed(1),
          };
          delivered = +(delivered + 4.5).toFixed(1);
          assignedBayIndex = -1;
          lastTaskLabel = 'Pressed 10g Trim → 4.5g Oil';
        } else {
          const growingIdx = workSlots.findIndex(
            (s) => s.stage === 'seedling' || s.stage === 'veg' || s.stage === 'flowering'
          );
          if (growingIdx >= 0) {
            const gSlot = workSlots[growingIdx];
            workSlots[growingIdx] = {
              ...gSlot,
              qualityScore: Math.min(1.85, +(gSlot.qualityScore + 0.015).toFixed(3)),
              growth: Math.min(100, gSlot.growth + 0.8),
            };
            assignedBayIndex = growingIdx;
            const strainName = gSlot.strainId ? STRAINS[gSlot.strainId].name : 'Canopy';
            lastTaskLabel = `Tending ${strainName} · Bay #${growingIdx + 1}`;
          } else if (emptyBay || potBay || soilBay) {
            assignedBayIndex = (emptyBay || potBay || soilBay)!.index;
            lastTaskLabel = 'Waiting for pots, soil, or seeds';
          } else {
            assignedBayIndex = -1;
            lastTaskLabel = 'Monitoring drying rack';
          }
        }
      }

      return {
        ...emp,
        cycleProgress: progress,
        totalDeliveredGrams: delivered,
        lastTaskLabel,
        assignedBayIndex,
      };
    });

    nextSites[siteId] = {
      ...site,
      growSlots: workSlots,
      processingBatches: workBatches,
      employees: nextEmployees,
    };
  }

  // 5. Heat calculation across entire multi-site empire
  const civic = getCityCivicModifiers(state);
  const unlockedAtTick = getUnlockedSites({ ...state, sites: nextSites });
  const rawHeatTarget =
    unlockedAtTick.length === 0
      ? 2
      : Math.max(
          4,
          totalScentHeat +
            totalEmpHeat +
            totalActivePlants * 1.1 +
            totalHardwareDelta -
            totalFacilityMitigation -
            civic.civicMitigation
        );
  const heatDrift = (rawHeatTarget - state.heat) * dt * 0.08;
  let heat = Math.max(2, Math.min(100, state.heat + heatDrift));

  let blockHeight = state.blockHeight;
  let transactions = state.transactions;
  if (Math.random() < dt * 0.25) {
    blockHeight += 1;
    transactions = state.transactions.map((t) => ({
      ...t,
      confirmations: Math.min(99, t.confirmations + 1),
    }));
  }

  // 5b. Police standing & retainer tracking
  const curDayFloat = day + dayProgress / 100;
  const retainerUntil = state.retainerPaidUntilDay ?? 2.5;
  let policeStanding = state.policeStanding ?? 78;
  const precinctBoost = civic.precinctLevel * 0.25;
  if (curDayFloat <= retainerUntil) {
    policeStanding = Math.min(100, +(policeStanding + (0.35 + precinctBoost) * dt).toFixed(2));
  } else {
    const decayRate = Math.max(0.35, 1.15 - civic.precinctLevel * 0.25);
    policeStanding = Math.max(12, +(policeStanding - decayRate * dt).toFixed(2));
  }

  const baseTickStats = state.stats || createDefaultStats();
  const nextTickStats: LifetimeStats =
    crewPlantsHarvested > 0 || crewBatchesTrimmed > 0
      ? {
          ...baseTickStats,
          plantsHarvested: baseTickStats.plantsHarvested + crewPlantsHarvested,
          batchesTrimmed: baseTickStats.batchesTrimmed + crewBatchesTrimmed,
        }
      : baseTickStats;

  let nextState: GameState = syncActiveSiteToRoot({
    ...state,
    day,
    dayProgress,
    playerHP,
    outOfCombatSeconds,
    sites: nextSites,
    inventory: sharedInv,
    heat,
    policeStanding,
    retainerPaidUntilDay: retainerUntil,
    blockHeight,
    transactions,
    stats: nextTickStats,
  });

  if (
    !nextState.story?.danteNotified &&
    (crewBatchesTrimmed > 0 || (nextState.stats?.batchesTrimmed ?? 0) > 0) &&
    nextState.inventory.driedFlowerGrams >= 0.5
  ) {
    nextState = applyDanteTrimInvite(nextState);
  }

  // 6. Daily rent, wages, civic social impact, and storefront settlements
  if (newDayTriggered) {
    nextState.activeOrders = [];
    const cLvl = nextState.civicLevels || createDefaultCivicLevels();
    const cUp = nextState.cityUpgrades || createDefaultCityUpgrades();
    const civicLvl = (id: CityUpgradeId) => cLvl[id] ?? (cUp[id] ? 1 : 0);
    const schoolLvl = civicLvl('publicSchool');
    const hospLvl = civicLvl('communityHospital');
    const libLvl = civicLvl('publicLibrary');
    const parkLvl = civicLvl('greenwayPark');
    const fireLvl = civicLvl('fireStation');
    if (schoolLvl > 0 || hospLvl > 0 || libLvl > 0 || parkLvl > 0 || fireLvl > 0) {
      const ds = nextState.stats || createDefaultStats();
      nextState = {
        ...nextState,
        stats: {
          ...ds,
          kidsEducated: ds.kidsEducated + (schoolLvl > 0 ? [35, 75, 130][Math.min(2, schoolLvl - 1)] : 0),
          patientsTreated: ds.patientsTreated + (hospLvl > 0 ? [18, 42, 85][Math.min(2, hospLvl - 1)] : 0),
          libraryCheckouts: ds.libraryCheckouts + (libLvl > 0 ? [40, 85, 150][Math.min(2, libLvl - 1)] : 0),
          parkVisitors: ds.parkVisitors + (parkLvl > 0 ? [55, 120, 220][Math.min(2, parkLvl - 1)] : 0),
          firesPrevented: ds.firesPrevented + (fireLvl > 0 ? [1, 2, 4][Math.min(2, fireLvl - 1)] : 0),
        },
      };
    }

    const unlockedCount = getUnlockedSites(nextState).length;
    if (totalDailyRent > 0) {
      if (nextState.balanceLTC >= totalDailyRent) {
        const singleSiteName = nextState.activeSiteId
          ? GROW_PROPERTIES[nextState.activeSiteId].name
          : 'Facility';
        nextState = recordTransaction(nextState, {
          amountLTC: -totalDailyRent,
          feeLTC: 0.0001,
          label:
            unlockedCount > 1
              ? `Daily Rent (${unlockedCount} Grow Sites)`
              : `Daily Facility Rent — ${singleSiteName}`,
          category: 'rent',
          sector: 'neighborhood',
        });
        nextState.lastRentPaidDay = day;
      } else {
        nextState.heat = Math.min(100, nextState.heat + 12);
      }
    }

    if (totalDailyWages > 0) {
      if (nextState.balanceLTC >= totalDailyWages) {
        nextState = recordTransaction(nextState, {
          amountLTC: -totalDailyWages,
          feeLTC: 0.0001,
          label: `Crew Daily Payroll (${totalEmployeesCount} staff)`,
          category: 'wages',
          sector: 'neighborhood',
        });
      } else {
        nextState.heat = Math.min(100, nextState.heat + 10);
      }
    }

    // Reset citizen daily spend & per-business daily retail counters
    if (Array.isArray(nextState.citizens)) {
      nextState = {
        ...nextState,
        citizens: nextState.citizens.map((c) => ({
          ...c,
          spentTodayLTC: 0,
          tripsToday: 0,
        })),
      };
    }
    const resetDailyBiz = { ...nextState.ownedBusinesses };
    for (const def of CITY_BUSINESSES) {
      const st = resetDailyBiz[def.id];
      if (st) {
        resetDailyBiz[def.id] = {
          ...st,
          citizenVisitsToday: 0,
          citizenRevenueTodayLTC: 0,
        };
      }
    }
    nextState = {
      ...nextState,
      ownedBusinesses: resetDailyBiz,
    };

    const dailyCivic = getCityCivicModifiers(nextState);
    if (dailyCivic.dailyProfitLTC > 0) {
      const updatedBiz = { ...nextState.ownedBusinesses };
      for (const def of CITY_BUSINESSES) {
        const st = updatedBiz[def.id];
        if (st && st.level > 0) {
          const idx = Math.min(2, Math.max(0, st.level - 1));
          updatedBiz[def.id] = {
            ...st,
            totalProfitLTC: +(st.totalProfitLTC + def.dailyNetProfitLTC[idx]).toFixed(4),
            totalSpilloverLTC: +(st.totalSpilloverLTC + def.dailyLocalSpilloverLTC[idx]).toFixed(4),
          };
        }
      }
      nextState.ownedBusinesses = updatedBiz;

      nextState = recordTransaction(nextState, {
        amountLTC: dailyCivic.dailyProfitLTC,
        label:
          dailyCivic.ownedCount > 0
            ? `City Storefronts & Properties Net (${dailyCivic.ownedCount} shops)`
            : 'Renovated Properties Daily Rent Net',
        category: 'business',
        sector: 'neighborhood',
      });

      const nb = { ...nextState.economySectors.neighborhood };
      const stSec = { ...nextState.economySectors.street_demand };
      const toNb = +(dailyCivic.dailySpilloverLTC * 0.6).toFixed(4);
      const toSt = +(dailyCivic.dailySpilloverLTC * 0.4).toFixed(4);
      nb.inflowLTC = +(nb.inflowLTC + toNb).toFixed(4);
      nb.vitalityIndex = Math.min(100, +(nb.vitalityIndex + toNb * 2.5).toFixed(1));
      stSec.inflowLTC = +(stSec.inflowLTC + toSt).toFixed(4);
      stSec.vitalityIndex = Math.min(100, +(stSec.vitalityIndex + toSt * 3.0).toFixed(1));
      nextState = {
        ...nextState,
        economySectors: {
          ...nextState.economySectors,
          neighborhood: nb,
          street_demand: stSec,
        },
      };
    }

    const tashaCur = nextState.tashaMining || createDefaultTashaMiningState();
    if (tashaCur.tier > 0) {
      const tashaDef = TASHA_MINING_TIERS.find((t) => t.tier === tashaCur.tier);
      if (tashaDef) {
        nextState = recordTransaction(nextState, {
          amountLTC: tashaDef.dailyPayoutLTC,
          label: `Tasha Co-Op Mining Yield (Tier ${tashaDef.tier} · ${tashaDef.hashRateMHs} MH/s)`,
          category: 'business',
          sector: 'utilities',
        });
        const utilSec = { ...nextState.economySectors.utilities };
        const nbSec = { ...nextState.economySectors.neighborhood };
        const toUtil = +(tashaDef.dailyCivicSpilloverLTC * 0.65).toFixed(4);
        const toNb = +(tashaDef.dailyCivicSpilloverLTC * 0.35).toFixed(4);
        utilSec.inflowLTC = +(utilSec.inflowLTC + toUtil).toFixed(4);
        utilSec.vitalityIndex = Math.min(100, +(utilSec.vitalityIndex + toUtil * 2.8).toFixed(1));
        nbSec.inflowLTC = +(nbSec.inflowLTC + toNb).toFixed(4);
        nbSec.vitalityIndex = Math.min(100, +(nbSec.vitalityIndex + toNb * 2.5).toFixed(1));
        nextState = {
          ...nextState,
          tashaMining: {
            ...tashaCur,
            lifetimeEarnedLTC: +(tashaCur.lifetimeEarnedLTC + tashaDef.dailyPayoutLTC).toFixed(4),
            lastPayoutDay: day,
            gridSpilloverLTC: +(tashaCur.gridSpilloverLTC + tashaDef.dailyCivicSpilloverLTC).toFixed(4),
          },
          economySectors: {
            ...nextState.economySectors,
            utilities: utilSec,
            neighborhood: nbSec,
          },
        };
      }
    }

    nextState = syncTownGrowthState(nextState).state;
  }

  // 6a. Off-camera citizen shopping simulation while player is indoors (grow rooms or venues)
  if (nextState.activeZone !== 'city' && Array.isArray(nextState.citizens) && Math.random() < dt * 0.16) {
    const eligible = nextState.citizens.filter((c) => {
      if (!isShiftActiveForProgress(c.shift, nextState.dayProgress)) return false;
      const budget = getEffectiveCitizenBudget(c, nextState);
      return c.spentTodayLTC < budget * 0.96;
    });
    if (eligible.length > 0) {
      const picked = eligible[Math.floor(Math.random() * eligible.length)];
      const openFavs = picked.favoriteBusinesses.filter((b) =>
        isBusinessUnlockedByGrowth(nextState, b)
      );
      const pool = openFavs.length > 0 ? openFavs : (['biz_bodega', 'biz_diner', 'biz_bakery'] as CityBusinessId[]);
      const favBiz = pool[Math.floor(Math.random() * pool.length)];
      nextState = recordCitizenPurchase(nextState, picked.id, favBiz);
    }
  }

  // 6b. Crew auto-purchasing across empire
  const prefs =
    nextState.supplyPreferences || createDefaultSupplyPreferences(nextState.selectedSeed);
  let nextCooldown = Math.max(0, (prefs.autoRestockCooldown ?? 0) - dt);
  if (totalEmployeesCount > 0 && prefs.autoRestockEnabled && nextCooldown <= 0) {
    nextCooldown = 8;
    const reserveLTC = Math.max(0.15, +(totalDailyRent * 0.5).toFixed(2));
    const potTarget = Math.max(1, Math.min(4, totalEmptyBaysAcrossEmpire));
    const needPots = totalEmptyBaysAcrossEmpire > 0 && nextState.inventory.emptyPots < potTarget;
    const needSoil = nextState.inventory.soilBags < 2;
    const prefStrain = STRAINS[prefs.lastSeedStrainId]
      ? prefs.lastSeedStrainId
      : nextState.selectedSeed;
    const needSeeds = (nextState.inventory.seeds[prefStrain] || 0) < 2;

    const autoBoughtNotes: string[] = [];
    let autoSpentDelta = 0;

    const tryAutoBuy = (
      itemType: 'pot' | 'soil' | 'seed',
      desiredQty: number,
      strainId?: StrainId
    ) => {
      const unitCost =
        itemType === 'pot'
          ? SUPPLY_ITEMS.pot.costLTC
          : itemType === 'soil'
          ? SUPPLY_ITEMS.soil.costLTC
          : strainId
          ? STRAINS[strainId].seedCostLTC
          : 0;
      if (unitCost <= 0) return;
      const fee = 0.0002;
      const spendable = nextState.balanceLTC - reserveLTC - fee;
      if (spendable < unitCost) return;
      const maxAffordable = Math.floor(spendable / unitCost);
      const qty = Math.min(Math.max(1, desiredQty), maxAffordable);
      if (qty < 1) return;
      const res = buySupplyOrder(nextState, itemType, strainId, qty, true);
      if (res.ok) {
        nextState = res.state;
        autoSpentDelta += +(unitCost * qty).toFixed(4);
        if (itemType === 'pot') autoBoughtNotes.push(`${qty}x pots`);
        else if (itemType === 'soil') autoBoughtNotes.push(`${qty}x soil`);
        else if (strainId) autoBoughtNotes.push(`${qty}x ${STRAINS[strainId].name}`);
      }
    };

    if (needPots) tryAutoBuy('pot', prefs.lastPotBatchQty);
    if (needSoil) tryAutoBuy('soil', prefs.lastSoilBatchQty);
    if (needSeeds) tryAutoBuy('seed', prefs.lastSeedBatchQty, prefStrain);

    if (autoBoughtNotes.length > 0) {
      const latestPrefs = nextState.supplyPreferences || prefs;
      nextState = {
        ...nextState,
        supplyPreferences: {
          ...latestPrefs,
          totalAutoSpentLTC: +((latestPrefs.totalAutoSpentLTC ?? 0) + autoSpentDelta).toFixed(4),
          lastAutoRestockLabel: `Day ${nextState.day}: ${autoBoughtNotes.join(', ')}`,
          autoRestockCooldown: nextCooldown,
        },
      };
    } else {
      nextState = {
        ...nextState,
        supplyPreferences: {
          ...(nextState.supplyPreferences || prefs),
          autoRestockCooldown: nextCooldown,
        },
      };
    }
  } else if (nextCooldown !== prefs.autoRestockCooldown) {
    nextState = {
      ...nextState,
      supplyPreferences: {
        ...prefs,
        autoRestockCooldown: nextCooldown,
      },
    };
  }

  // 7. Raid check if heat spikes critical (88% base, raised to 92/94/96% with Precinct Lv.1-3)
  const latestCivic = getCityCivicModifiers(nextState);
  if (nextState.heat >= latestCivic.raidThreshold) {
    nextState = triggerRaidIfNeeded(
      nextState,
      'Thermal and odor spikes triggered a municipal inspection warrant across your grow sites!'
    );
  }

  return evaluateDistrictTasks(nextState).state;
}

export function enterFacilitySite(
  state: GameState,
  siteId: GrowPropertyId | FacilityTierId
): GameState {
  const propId = resolvePropertyId(siteId);
  const prop = GROW_PROPERTIES[propId];
  const spawnZ = (prop.roomDepth + 2) / 2 - 1.65;
  const site = state.sites?.[propId] || createSiteState(propId, true, false);
  const nextSites = {
    ...(state.sites || createDefaultSites(null)),
    [propId]: {
      ...site,
      siteId: propId,
      tierId: prop.tierId,
      unlocked: true,
      interiorPos: { x: 0, z: spawnZ },
    },
  };
  return syncActiveSiteToRoot({
    ...state,
    activeZone: 'interior',
    activeSiteId: propId,
    facilityTier: prop.tierId,
    sites: nextSites,
  });
}

export function switchActiveSite(
  state: GameState,
  siteId: GrowPropertyId | FacilityTierId
): GameState {
  const propId = resolvePropertyId(siteId);
  const site = state.sites?.[propId];
  if (!site?.unlocked) return state;
  return syncActiveSiteToRoot({
    ...state,
    activeSiteId: propId,
    facilityTier: site.tierId || GROW_PROPERTIES[propId].tierId,
  });
}

export function performPotInteraction(
  state: GameState,
  slotIndex: number,
  forcedTool?: GrowTool,
  seedOverride?: StrainId
): { state: GameState; feedback: string; sfx: 'soil' | 'seed' | 'water' | 'harvest' | 'click' | 'error' } {
  const slot = state.growSlots[slotIndex];
  if (!slot) return { state, feedback: 'Invalid bay.', sfx: 'error' };

  const tool = forcedTool ?? state.selectedTool;
  const resolvedTool: Exclude<GrowTool, 'auto'> =
    tool !== 'auto'
      ? tool
      : slot.stage === 'empty'
      ? 'pot'
      : slot.stage === 'pot'
      ? 'soil'
      : slot.stage === 'soil'
      ? 'seed'
      : slot.stage === 'ready'
      ? 'harvest'
      : 'water';

  const slots = [...state.growSlots];
  const inv = { ...state.inventory, seeds: { ...state.inventory.seeds } };

  const wrap = (
    nextSlots: GrowSlot[],
    nextInv = inv
  ): GameState => {
    if (!state.sites || !state.activeSiteId) {
      return { ...state, growSlots: nextSlots, inventory: nextInv };
    }
    return updateSiteAndSync(
      { ...state, inventory: nextInv },
      state.activeSiteId,
      (site) => ({ ...site, growSlots: nextSlots })
    );
  };

  if (resolvedTool === 'pot') {
    if (slot.stage !== 'empty') {
      return { state, feedback: 'Bay already holds a pot.', sfx: 'error' };
    }
    if (inv.emptyPots <= 0) {
      return { state, feedback: 'No empty pots left — order more from Phone or PC.', sfx: 'error' };
    }
    inv.emptyPots -= 1;
    slots[slotIndex] = { ...slot, stage: 'pot' };
    return {
      state: wrap(slots),
      feedback: `Placed grow pot in Bay #${slotIndex + 1}.`,
      sfx: 'click',
    };
  }

  if (resolvedTool === 'soil') {
    if (slot.stage !== 'pot') {
      return { state, feedback: 'Place an empty pot here first.', sfx: 'error' };
    }
    if (inv.soilBags <= 0) {
      return { state, feedback: 'Out of soil bags — order Living Coco-Loam.', sfx: 'error' };
    }
    inv.soilBags -= 1;
    slots[slotIndex] = { ...slot, stage: 'soil' };
    return {
      state: wrap(slots),
      feedback: `Filled Bay #${slotIndex + 1} with organic soil.`,
      sfx: 'soil',
    };
  }

  if (resolvedTool === 'seed') {
    if (slot.stage !== 'soil') {
      return { state, feedback: 'Fill the pot with soil before planting a seed.', sfx: 'error' };
    }
    const seedId = seedOverride ?? state.selectedSeed;
    if ((inv.seeds[seedId] || 0) <= 0) {
      return {
        state,
        feedback: `Out of ${STRAINS[seedId].name} seeds — order seeds on your Phone.`,
        sfx: 'error',
      };
    }
    inv.seeds[seedId] -= 1;
    const autoWater =
      state.upgrades.irrigation === 'drip' || state.upgrades.irrigation === 'hydro';
    slots[slotIndex] = {
      ...slot,
      stage: 'seedling',
      strainId: seedId,
      growth: 1,
      water: autoWater ? 95 : 15,
      qualityScore: STRAINS[seedId].qualityBase,
    };
    return {
      state: wrap(slots),
      feedback: autoWater
        ? `Planted ${STRAINS[seedId].name} in Bay #${slotIndex + 1} (Auto-irrigated).`
        : `Planted ${STRAINS[seedId].name} in Bay #${slotIndex + 1}. Water once to finish grow.`,
      sfx: 'seed',
    };
  }

  if (resolvedTool === 'water') {
    if (
      slot.stage !== 'seedling' &&
      slot.stage !== 'veg' &&
      slot.stage !== 'flowering'
    ) {
      return { state, feedback: 'Nothing growing here needs water.', sfx: 'error' };
    }
    slots[slotIndex] = { ...slot, water: 100 };
    return {
      state: wrap(slots),
      feedback: `Watered Bay #${slotIndex + 1} to 100%.`,
      sfx: 'water',
    };
  }

  if (resolvedTool === 'harvest') {
    if (slot.stage !== 'ready' || !slot.strainId) {
      return { state, feedback: 'Plant is not ready for harvest yet.', sfx: 'error' };
    }
    const strain = STRAINS[slot.strainId];
    const mods = getGrowthModifiers(state);
    const grams = +(
      strain.baseYieldGrams *
      mods.yieldMult *
      (0.8 + slot.qualityScore * 0.25)
    ).toFixed(1);

    const prevWet = inv.wetBudGrams;
    const prevQ = inv.wetBudQuality ?? 1.0;
    const newTotal = +(prevWet + grams).toFixed(1);
    inv.wetBudGrams = newTotal;
    inv.wetBudStrainId = slot.strainId;
    inv.wetBudQuality =
      newTotal > 0
        ? +(((prevWet * prevQ + grams * slot.qualityScore) / newTotal).toFixed(2))
        : slot.qualityScore;
    slots[slotIndex] = {
      index: slotIndex,
      stage: 'pot',
      strainId: null,
      water: 0,
      growth: 0,
      qualityScore: 1.0,
    };

    const prevStats = state.stats || createDefaultStats();
    const harvestedState = wrap(slots);
    return {
      state: {
        ...harvestedState,
        stats: {
          ...prevStats,
          plantsHarvested: prevStats.plantsHarvested + 1,
        },
      },
      feedback: `Harvested ${grams}g wet ${strain.name}! Send it to the Dry Rack.`,
      sfx: 'harvest',
    };
  }

  return { state, feedback: 'Action complete.', sfx: 'click' };
}

export function hangWetBudInActiveSite(state: GameState): GameState {
  if (state.inventory.wetBudGrams < 1 || !state.activeSiteId) return state;
  const grams = state.inventory.wetBudGrams;
  const strainId = state.inventory.wetBudStrainId || state.selectedSeed;
  const quality = state.inventory.wetBudQuality ?? 1.0;
  return updateSiteAndSync(
    {
      ...state,
      inventory: { ...state.inventory, wetBudGrams: 0 },
    },
    state.activeSiteId,
    (site) => ({
      ...site,
      processingBatches: [
        ...site.processingBatches,
        {
          id: `batch_${Date.now()}`,
          strainId,
          stage: 'drying',
          grams,
          progress: 0,
          quality,
        },
      ],
    })
  );
}

export function applyDanteTrimInvite(state: GameState): GameState {
  if (state.story?.danteNotified) return state;
  const curStory = state.story || createDefaultStoryState();
  const prevThread = state.messages?.dist_dante || [];
  const hasInviteMsg = prevThread.some((m) => m.id === 'msg_dante_intro');
  return {
    ...state,
    story: {
      ...curStory,
      danteNotified: true,
    },
    messages: {
      ...state.messages,
      dist_dante: hasInviteMsg
        ? prevThread
        : [
            ...prevThread,
            {
              id: 'msg_dante_intro',
              sender: 'Dante "Corner"',
              body: 'Word moves fast—heard your first batch just finished drying and trimming. Meet me in person beside Iron & Brass Surplus in Old Foundry Row before we run deals over encrypted comms.',
              day: state.day,
              isPlayer: false,
            },
          ],
    },
  };
}

export function completeDanteMeetup(state: GameState): { state: GameState; firstTime: boolean } {
  const curStory = state.story || createDefaultStoryState();
  if (curStory.danteMet) {
    return { state, firstTime: false };
  }
  const prevThread = state.messages?.dist_dante || [];
  const hasWelcomeBack = prevThread.some((m) => m.id === 'msg_dante_met');
  return {
    firstTime: true,
    state: {
      ...state,
      story: {
        ...curStory,
        danteNotified: true,
        danteMet: true,
      },
      messages: {
        ...state.messages,
        dist_dante: hasWelcomeBack
          ? prevThread
          : [
              ...prevThread,
              {
                id: 'msg_dante_met',
                sender: 'Dante "Corner"',
                body: 'Good shaking hands by Foundry Row. Encrypted direct drops are now live on your phone anytime you want to move dried flower—or catch me here by the surplus fence.',
                day: state.day,
                isPlayer: false,
              },
            ],
      },
    },
  };
}

export function trimBatchInActiveSite(state: GameState, batchId: string): GameState {
  if (!state.activeSiteId) return state;
  const site = state.sites[state.activeSiteId];
  const batch = site?.processingBatches.find((b) => b.id === batchId);
  if (!batch || batch.stage !== 'ready_to_trim') return state;
  const flowerOut = +(batch.grams * 0.62).toFixed(1);
  const trimOut = +(batch.grams * 0.34).toFixed(1);
  const prevStats = state.stats || createDefaultStats();
  const next = updateSiteAndSync(
    {
      ...state,
      inventory: {
        ...state.inventory,
        driedFlowerGrams: +(state.inventory.driedFlowerGrams + flowerOut).toFixed(1),
        trimGrams: +(state.inventory.trimGrams + trimOut).toFixed(1),
      },
      stats: {
        ...prevStats,
        batchesTrimmed: prevStats.batchesTrimmed + 1,
      },
    },
    state.activeSiteId,
    (s) => ({
      ...s,
      processingBatches: s.processingBatches.filter((b) => b.id !== batchId),
    })
  );
  return applyDanteTrimInvite(next);
}

export function trimAllBatchesInActiveSite(state: GameState): GameState {
  if (!state.activeSiteId) return state;
  const site = state.sites[state.activeSiteId];
  const readyList = site?.processingBatches.filter((b) => b.stage === 'ready_to_trim') || [];
  if (readyList.length === 0) return state;
  let totalFlower = 0;
  let totalTrim = 0;
  for (const b of readyList) {
    totalFlower += b.grams * 0.62;
    totalTrim += b.grams * 0.34;
  }
  const prevStats = state.stats || createDefaultStats();
  const next = updateSiteAndSync(
    {
      ...state,
      inventory: {
        ...state.inventory,
        driedFlowerGrams: +(state.inventory.driedFlowerGrams + totalFlower).toFixed(1),
        trimGrams: +(state.inventory.trimGrams + totalTrim).toFixed(1),
      },
      stats: {
        ...prevStats,
        batchesTrimmed: prevStats.batchesTrimmed + readyList.length,
      },
    },
    state.activeSiteId,
    (s) => ({
      ...s,
      processingBatches: s.processingBatches.filter((b) => b.stage !== 'ready_to_trim'),
    })
  );
  return applyDanteTrimInvite(next);
}

export function toggleCrewAutoRestock(state: GameState): GameState {
  const prefs = state.supplyPreferences || createDefaultSupplyPreferences(state.selectedSeed);
  return {
    ...state,
    supplyPreferences: {
      ...prefs,
      autoRestockEnabled: !prefs.autoRestockEnabled,
      autoRestockCooldown: 0,
    },
  };
}

export function buySupplyOrder(
  state: GameState,
  itemType: 'pot' | 'soil' | 'seed',
  strainId?: StrainId,
  quantity = 1,
  isAutoRestock = false
): { state: GameState; ok: boolean; message: string } {
  let unitCost = 0;
  let label = '';
  const sector: EconomySectorId = 'hydro_supply';
  const txPrefix = isAutoRestock ? 'Crew Auto-Restock' : 'Supply Delivery';

  if (itemType === 'pot') {
    unitCost = SUPPLY_ITEMS.pot.costLTC;
    label = `${txPrefix}: ${quantity}x Grow Pot`;
  } else if (itemType === 'soil') {
    unitCost = SUPPLY_ITEMS.soil.costLTC;
    label = `${txPrefix}: ${quantity}x Soil Bag`;
  } else if (itemType === 'seed' && strainId) {
    unitCost = STRAINS[strainId].seedCostLTC;
    label = `${isAutoRestock ? 'Crew Auto-Restock' : 'Seed Delivery'}: ${quantity}x ${STRAINS[strainId].name}`;
  }

  const totalCost = +(unitCost * quantity).toFixed(4);
  const fee = 0.0002;
  if (state.balanceLTC < totalCost + fee) {
    return { state, ok: false, message: 'Insufficient LTC in Electrum wallet.' };
  }

  const inv = { ...state.inventory, seeds: { ...state.inventory.seeds } };
  if (itemType === 'pot') inv.emptyPots += quantity;
  if (itemType === 'soil') inv.soilBags += quantity;
  if (itemType === 'seed' && strainId) {
    inv.seeds[strainId] = (inv.seeds[strainId] || 0) + quantity;
  }

  const prevPrefs = state.supplyPreferences || createDefaultSupplyPreferences(state.selectedSeed);
  const supplyPreferences: SupplyPreferences = isAutoRestock
    ? prevPrefs
    : {
        ...prevPrefs,
        lastPotBatchQty: itemType === 'pot' ? Math.max(1, quantity) : prevPrefs.lastPotBatchQty,
        lastSoilBatchQty: itemType === 'soil' ? Math.max(1, quantity) : prevPrefs.lastSoilBatchQty,
        lastSeedStrainId:
          itemType === 'seed' && strainId ? strainId : prevPrefs.lastSeedStrainId,
        lastSeedBatchQty:
          itemType === 'seed' ? Math.max(1, quantity) : prevPrefs.lastSeedBatchQty,
      };

  const next = recordTransaction(
    { ...state, inventory: inv, supplyPreferences },
    {
      amountLTC: -totalCost,
      feeLTC: fee,
      label,
      category: 'supplies',
      sector,
    }
  );

  return {
    state: next,
    ok: true,
    message: `Delivered ${label} to shared empire stash.`,
  };
}

export function buyFacilityUpgrade(
  state: GameState,
  upgradeKey: string,
  targetSiteId?: GrowPropertyId | FacilityTierId
): { state: GameState; ok: boolean; message: string } {
  const item = UPGRADE_CATALOG.find((u) => u.key === upgradeKey);
  if (!item) return { state, ok: false, message: 'Upgrade not found.' };

  const unlocked = getUnlockedSites(state);
  const rawSiteId = targetSiteId || state.activeSiteId || unlocked[0]?.siteId;
  if (!rawSiteId) {
    return { state, ok: false, message: 'Lease a grow property first in Phone -> Leases.' };
  }
  const siteId = resolvePropertyId(rawSiteId);
  const prop = GROW_PROPERTIES[siteId];
  const site = state.sites?.[siteId];
  if (!site?.unlocked) {
    return { state, ok: false, message: `Lease ${prop.name} first before installing hardware.` };
  }
  const curUpgrades = site.upgrades;

  const currentVal = (curUpgrades as unknown as Record<string, unknown>)[item.upgradeField];
  if (currentVal === item.tierValue) {
    return {
      state,
      ok: false,
      message: `Already installed in ${prop.name}.`,
    };
  }

  const fee = 0.0003;
  if (state.balanceLTC < item.costLTC + fee) {
    return { state, ok: false, message: 'Insufficient LTC balance.' };
  }

  const upgrades = {
    ...curUpgrades,
    [item.upgradeField]: item.tierValue,
  };

  let next = updateSiteAndSync(state, siteId, (s) => ({ ...s, upgrades }));

  next = recordTransaction(next, {
    amountLTC: -item.costLTC,
    feeLTC: fee,
    label: `Hardware Install (${prop.name}): ${item.name}`,
    category: 'upgrade',
    sector: item.sector,
  });

  return {
    state: next,
    ok: true,
    message: `Installed ${item.name} in ${prop.name}.`,
  };
}

export function rentFacilityTier(
  state: GameState,
  siteOrTierId: GrowPropertyId | FacilityTierId
): { state: GameState; ok: boolean; message: string } {
  const propId = resolvePropertyId(siteOrTierId);
  const target = GROW_PROPERTIES[propId];
  const existingSite = state.sites?.[propId];

  if (existingSite?.unlocked) {
    return {
      state: switchActiveSite(state, propId),
      ok: true,
      message: `Switched management focus to ${target.name} (already leased).`,
    };
  }

  const fee = target.depositLTC > 0 ? 0.0005 : 0;
  if (state.balanceLTC < target.depositLTC + fee) {
    return {
      state,
      ok: false,
      message: `Need ${target.depositLTC.toFixed(2)} LTC lease deposit.`,
    };
  }

  const newSite = createSiteState(propId, true, false);
  const nextSites = {
    ...(state.sites || createDefaultSites(null)),
    [propId]: newSite,
  };

  let next = syncActiveSiteToRoot({
    ...state,
    activeSiteId: propId,
    facilityTier: target.tierId,
    sites: nextSites,
    heat: Math.max(4, state.heat - 4),
  });

  if (target.depositLTC > 0) {
    next = recordTransaction(next, {
      amountLTC: -target.depositLTC,
      feeLTC: fee,
      label: `Grow Site Lease: ${target.name}`,
      category: 'rent',
      sector: 'neighborhood',
    });
  }

  const storySync = syncStoryProgress(next);
  next = { ...next, story: storySync.story };

  const unlockedCount = getUnlockedSites(next).length;
  return {
    state: next,
    ok: true,
    message:
      unlockedCount === 1
        ? `Leased ${target.name} (${target.maxGrowSlots} bays)! Step inside its door to plant.`
        : `Leased ${target.name} (+${target.maxGrowSlots} bays)! Operating ${unlockedCount} grow sites simultaneously.`,
  };
}

export function hireEmployee(
  state: GameState,
  empId: string,
  targetSiteId?: GrowPropertyId | FacilityTierId
): { state: GameState; ok: boolean; message: string } {
  const unlocked = getUnlockedSites(state);
  const rawSiteId = targetSiteId || state.activeSiteId || unlocked[0]?.siteId;
  if (!rawSiteId) {
    return { state, ok: false, message: 'Lease a grow property first before hiring crew.' };
  }
  const siteId = resolvePropertyId(rawSiteId);
  const prop = GROW_PROPERTIES[siteId];
  const site = state.sites?.[siteId];
  if (!site?.unlocked) {
    return { state, ok: false, message: `Lease ${prop.name} first before hiring crew.` };
  }
  const siteEmployees = site.employees;

  if (siteEmployees.length >= prop.maxEmployees) {
    return {
      state,
      ok: false,
      message: `${prop.name} supports max ${prop.maxEmployees} crew. Lease or pick a larger site.`,
    };
  }
  if (siteEmployees.some((e) => e.defId === empId)) {
    return { state, ok: false, message: `Already assigned to ${prop.name}.` };
  }
  const def = EMPLOYEES.find((e) => e.id === empId);
  if (!def) return { state, ok: false, message: 'Unknown candidate.' };

  const fee = 0.0002;
  if (state.balanceLTC < def.hireCostLTC + fee) {
    return { state, ok: false, message: 'Insufficient LTC for signing bonus.' };
  }

  const nextEmp = {
    defId: def.id,
    hiredDay: state.day,
    cycleProgress: 70,
    totalDeliveredGrams: 0,
    lastTaskLabel: 'Starting shift — scanning bays',
    assignedBayIndex: null,
  };

  let next = updateSiteAndSync(state, siteId, (s) => ({
    ...s,
    employees: [...s.employees, nextEmp],
  }));

  next = recordTransaction(next, {
    amountLTC: -def.hireCostLTC,
    feeLTC: fee,
    label: `Crew Onboarding (${prop.name}): ${def.name}`,
    category: 'wages',
    sector: 'neighborhood',
  });

  return {
    state: next,
    ok: true,
    message: `Hired ${def.name} for ${prop.name} (actively plants, harvests & trims!).`,
  };
}

export function sellProductDirect(
  state: GameState,
  distributorId: string,
  product: SellableProduct,
  requestedQty?: number
): { state: GameState; ok: boolean; message: string } {
  const dist = DISTRIBUTORS.find((d) => d.id === distributorId);
  if (!dist) return { state, ok: false, message: 'Buyer not found.' };

  if (distributorId === 'dist_dante' && !state.story?.danteMet) {
    return {
      state,
      ok: false,
      message: state.story?.danteNotified
        ? 'Meet Dante in person beside Iron & Brass Surplus in Old Foundry Row first to unlock direct phone drops.'
        : 'Dry and trim your first harvest batch first—Dante will text you once flower is cured and trimmed.',
    };
  }

  const tierIdx = getHighestUnlockedTierIndex(state);
  const reqIdx = FACILITY_ORDER.indexOf(dist.tierRequired);
  if (reqIdx > tierIdx) {
    return {
      state,
      ok: false,
      message:
        tierIdx < 0
          ? `Walk to any Tier 1 grow property door and sign the lease in person to unlock ${dist.name}.`
          : `Walk up to any Tier ${reqIdx + 1} (${FACILITY_TIERS[dist.tierRequired].name} tier) property door and sign the lease on-site to unlock ${dist.name}.`,
    };
  }

  const avail = getVaultProductAmount(state.inventory, product);

  const minUnit = product === 'edibles' ? 1 : 0.5;
  if (avail < minUnit) {
    return { state, ok: false, message: 'No stock of this product in your Growhouse Vault.' };
  }

  const sellQty =
    requestedQty !== undefined
      ? Math.min(avail, product === 'edibles' ? Math.floor(requestedQty) : +requestedQty.toFixed(1))
      : product === 'edibles'
      ? Math.floor(avail)
      : +avail.toFixed(1);

  if (sellQty < minUnit) {
    return { state, ok: false, message: 'Select a valid quantity to sell.' };
  }

  const nextInv = setVaultProductAmount(state.inventory, product, avail - sellQty);

  const specialtyMult = product === dist.preferredProduct ? dist.payoutMultiplier : 1.0;
  const shiftInfo = getDistributorShiftInfo(dist.id, state.dayProgress);
  const trustBonus = 1 + (state.distributorTrust[dist.id] || 0) * 0.0015;
  const payoutLTC = Math.max(
    0.001,
    +(
      sellQty *
      BASE_PRICES_LTC[product] *
      specialtyMult *
      shiftInfo.bonusMult *
      state.streetDemandMultiplier *
      trustBonus
    ).toFixed(4)
  );

  const productNames = {
    driedFlower: 'g Dried Flower',
    curedFlower: 'g Cured Top-Shelf',
    oil: 'g Rosin Oil',
    edibles: ' Edibles',
  };

  const heatGain = Math.max(1, Math.round(dist.heatImpact * 0.5));
  const trust = {
    ...state.distributorTrust,
    [dist.id]: Math.min(100, (state.distributorTrust[dist.id] || 0) + 3),
  };

  const saleStats = state.stats || createDefaultStats();
  const gramsEquivalent = product === 'edibles' ? sellQty * 2 : sellQty;

  let next = recordTransaction(
    {
      ...state,
      inventory: nextInv,
      distributorTrust: trust,
      heat: Math.min(100, state.heat + heatGain),
      stats: {
        ...saleStats,
        totalGramsSold: +(saleStats.totalGramsSold + gramsEquivalent).toFixed(1),
      },
      districtTasks: {
        ...(state.districtTasks || createDefaultDistrictTasksState()),
        startupCompleted: true,
      },
    },
    {
      amountLTC: payoutLTC,
      label: `Direct Sale to ${dist.name} (${sellQty}${productNames[product]})${
        shiftInfo.isOnShift ? ' [Shift +15%]' : ''
      }`,
      category: 'sale',
      sector: 'street_demand',
    }
  );

  const prevMsgs = next.messages[dist.id] || [];
  next.messages = {
    ...next.messages,
    [dist.id]: [
      ...prevMsgs,
      {
        id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        sender: 'You',
        body: `Sold ${sellQty}${productNames[product]} directly for ${payoutLTC.toFixed(4)} LTC${
          shiftInfo.isOnShift ? ' (Shift +15%)' : ''
        }.`,
        day: next.day,
        isPlayer: true,
      },
    ].slice(-20),
  };

  const civicAfterSale = getCityCivicModifiers(next);
  if (next.heat >= civicAfterSale.raidThreshold) {
    next = triggerRaidIfNeeded(
      next,
      'Frequent direct street drops flagged a municipal inspection warrant!'
    );
  }

  const evalRes = evaluateDistrictTasks(next);
  next = evalRes.state;
  const taskSuffix =
    evalRes.completedNames.length > 0
      ? ` · Task Complete: ${evalRes.completedNames.join(', ')}!`
      : '';

  return {
    state: next,
    ok: true,
    message: `Sold ${sellQty}${productNames[product]} to ${dist.name} for +${payoutLTC.toFixed(4)} LTC!${
      shiftInfo.isOnShift ? ' (Peak Shift +15%)' : ''
    }${taskSuffix}`,
  };
}

export function buyCityBusiness(
  state: GameState,
  businessId: CityBusinessId
): { state: GameState; ok: boolean; message: string } {
  const def = CITY_BUSINESSES.find((b) => b.id === businessId);
  if (!def) return { state, ok: false, message: 'Business property not found.' };

  if (!isBusinessUnlockedByGrowth(state, businessId)) {
    const reqTier = getBusinessUnlockTier(businessId);
    return {
      state,
      ok: false,
      message: `${def.name} opens at Town Growth Tier ${reqTier} (${GROWTH_TIER_LABELS[reqTier]}). Repair civic landmarks or buildings to attract new residents first.`,
    };
  }

  const owned = state.ownedBusinesses || createDefaultOwnedBusinesses();
  const cur = owned[businessId];
  if (cur && cur.level > 0) {
    return { state, ok: false, message: `${def.name} is already owned (Level ${cur.level}).` };
  }

  const isLocalGrant = def.ownershipModel === 'local_grant';
  const fee = 0.0004;
  if (state.balanceLTC < def.buyCostLTC + fee) {
    return {
      state,
      ok: false,
      message: `Need ${def.buyCostLTC.toFixed(2)} LTC to ${isLocalGrant ? 'fund Tier 1 grant for' : 'acquire'} ${def.name}.`,
    };
  }

  const nextOwned: Record<CityBusinessId, OwnedBusinessState> = {
    ...owned,
    [businessId]: {
      level: 1,
      boughtDay: state.day,
      totalProfitLTC: 0,
      totalSpilloverLTC: 0,
    },
  };

  const instantHeatDrop = def.heatReliefBonus?.[0] ? Math.max(1, Math.round(def.heatReliefBonus[0] * 0.5)) : 0;
  let next = recordTransaction(
    {
      ...state,
      heat: Math.max(2, +(state.heat - instantHeatDrop).toFixed(1)),
      ownedBusinesses: nextOwned,
      streetDemandMultiplier: +(state.streetDemandMultiplier + def.demandBonus[0]).toFixed(3),
    },
    {
      amountLTC: -def.buyCostLTC,
      feeLTC: fee,
      label: isLocalGrant
        ? `Local Micro-Grant Tier 1: ${def.name}`
        : `Acquired Storefront Deed: ${def.name}`,
      category: 'civic',
      sector: def.sector,
    }
  );

  const evalRes = evaluateDistrictTasks(next);
  next = evalRes.state;
  const storySync = syncStoryProgress(next);
  next = { ...next, story: storySync.story };
  const growthSync = syncTownGrowthState(next);
  next = growthSync.state;

  const taskSuffix =
    evalRes.completedNames.length > 0
      ? ` · Task Complete: ${evalRes.completedNames.join(', ')}!`
      : '';
  const moveInSuffix =
    growthSync.movedInNames.length > 0
      ? ` · +${growthSync.movedInNames.length} New Residents Moved In!`
      : '';

  return {
    state: next,
    ok: true,
    message: isLocalGrant
      ? `Funded ${def.name} (${def.ownerName || 'Local Owner'})! Your share: +${def.dailyNetProfitLTC[0].toFixed(2)} LTC/day · +${def.vitalityBonus?.[0] ?? 5} Vitality · ${def.jobsSupported[0]} local jobs.${moveInSuffix}${taskSuffix}`
      : `Acquired ${def.name}! Generates +${def.dailyNetProfitLTC[0].toFixed(2)} LTC/day and funds ${def.jobsSupported[0]} local jobs.${moveInSuffix}${taskSuffix}`,
  };
}

export function upgradeCityBusiness(
  state: GameState,
  businessId: CityBusinessId
): { state: GameState; ok: boolean; message: string } {
  const def = CITY_BUSINESSES.find((b) => b.id === businessId);
  if (!def) return { state, ok: false, message: 'Business property not found.' };

  const owned = state.ownedBusinesses || createDefaultOwnedBusinesses();
  const cur = owned[businessId];
  if (!cur || cur.level === 0) {
    return { state, ok: false, message: `Acquire ${def.name} first before upgrading.` };
  }
  if (cur.level >= 3) {
    return { state, ok: false, message: `${def.name} is already at max Level 3.` };
  }

  const isLocalGrant = def.ownershipModel === 'local_grant';
  const nextLevel = (cur.level + 1) as 2 | 3;
  const costLTC = def.upgradeCosts[cur.level - 1];
  const fee = 0.0004;
  if (state.balanceLTC < costLTC + fee) {
    return {
      state,
      ok: false,
      message: `Need ${costLTC.toFixed(2)} LTC to ${isLocalGrant ? `fund Tier ${nextLevel} grant for` : 'upgrade'} ${def.name}.`,
    };
  }

  const demandDelta = def.demandBonus[nextLevel - 1] - def.demandBonus[cur.level - 1];
  const heatDrop = def.heatReliefBonus
    ? Math.max(0, Math.round((def.heatReliefBonus[nextLevel - 1] - def.heatReliefBonus[cur.level - 1]) * 0.5))
    : 0;
  const nextOwned: Record<CityBusinessId, OwnedBusinessState> = {
    ...owned,
    [businessId]: {
      ...cur,
      level: nextLevel,
    },
  };

  let next = recordTransaction(
    {
      ...state,
      heat: Math.max(2, +(state.heat - heatDrop).toFixed(1)),
      ownedBusinesses: nextOwned,
      streetDemandMultiplier: +(state.streetDemandMultiplier + demandDelta).toFixed(3),
    },
    {
      amountLTC: -costLTC,
      feeLTC: fee,
      label: isLocalGrant
        ? `Micro-Grant Tier ${nextLevel}: ${def.name}`
        : `Storefront Expansion Lv.${nextLevel}: ${def.name}`,
      category: 'civic',
      sector: def.sector,
    }
  );

  next = evaluateDistrictTasks(next).state;
  next = { ...next, story: syncStoryProgress(next).story };
  const growthSync = syncTownGrowthState(next);
  next = growthSync.state;
  const moveInSuffix =
    growthSync.movedInNames.length > 0
      ? ` · +${growthSync.movedInNames.length} New Residents Moved In!`
      : '';

  return {
    state: next,
    ok: true,
    message: isLocalGrant
      ? `Funded Tier ${nextLevel} Micro-Grant for ${def.name}! Share now +${def.dailyNetProfitLTC[nextLevel - 1].toFixed(2)} LTC/day · +${def.vitalityBonus?.[nextLevel - 1] ?? 8} Vitality.${moveInSuffix}`
      : `Upgraded ${def.name} to Level ${nextLevel} (+${def.dailyNetProfitLTC[nextLevel - 1].toFixed(2)} LTC/day).${moveInSuffix}`,
  };
}

export function buyCityDistrictUpgrade(
  state: GameState,
  upgradeId: CityUpgradeId
): { state: GameState; ok: boolean; message: string } {
  const def = CITY_UPGRADES.find((u) => u.id === upgradeId);
  if (!def) return { state, ok: false, message: 'Civic build not found.' };

  const upgrades = state.cityUpgrades || createDefaultCityUpgrades();
  const civicLevels = state.civicLevels || createDefaultCivicLevels();
  const curLevel = civicLevels[upgradeId] ?? (upgrades[upgradeId] ? 1 : 0);

  if (curLevel >= 3) {
    return { state, ok: false, message: `${def.name} is already at max Level 3.` };
  }

  const nextLevel = curLevel + 1;
  const costLTC = curLevel === 0 ? def.costLTC : def.upgradeCosts[curLevel - 1];
  const fee = 0.0004;
  if (state.balanceLTC < costLTC + fee) {
    return {
      state,
      ok: false,
      message: `Need ${costLTC.toFixed(2)} LTC to ${curLevel === 0 ? 'build' : `upgrade`} ${def.name}${curLevel > 0 ? ` to Lv.${nextLevel}` : ''}.`,
    };
  }

  const prevDemand = curLevel > 0 ? def.demandBonusLevels[curLevel - 1] : 0;
  const nextDemand = def.demandBonusLevels[nextLevel - 1];
  const demandDelta = +(nextDemand - prevDemand).toFixed(3);

  const prevHeatRelief = curLevel > 0 ? def.heatReliefLevels[curLevel - 1] : 0;
  const nextHeatRelief = def.heatReliefLevels[nextLevel - 1];
  const instantHeatDrop = Math.max(0, Math.round((nextHeatRelief - prevHeatRelief) * 0.65));

  const nextUpgrades: Record<CityUpgradeId, boolean> = {
    ...upgrades,
    [upgradeId]: true,
  };
  const nextLevels: Record<CityUpgradeId, number> = {
    ...civicLevels,
    [upgradeId]: nextLevel,
  };

  let next = recordTransaction(
    {
      ...state,
      cityUpgrades: nextUpgrades,
      civicLevels: nextLevels,
      heat: Math.max(2, state.heat - instantHeatDrop),
      streetDemandMultiplier: +(state.streetDemandMultiplier + demandDelta).toFixed(3),
    },
    {
      amountLTC: -costLTC,
      feeLTC: fee,
      label:
        curLevel === 0
          ? `Civic Build: ${def.name}`
          : `Civic Expansion Lv.${nextLevel}: ${def.name}`,
      category: 'civic',
      sector: def.sector,
    }
  );

  // Opening-day civic impact milestone so stats reflect newly built institutions immediately
  if (curLevel === 0) {
    const cs = next.stats || createDefaultStats();
    next = {
      ...next,
      stats: {
        ...cs,
        kidsEducated: cs.kidsEducated + (upgradeId === 'publicSchool' ? 24 : 0),
        patientsTreated: cs.patientsTreated + (upgradeId === 'communityHospital' ? 14 : 0),
        libraryCheckouts: cs.libraryCheckouts + (upgradeId === 'publicLibrary' ? 30 : 0),
        parkVisitors: cs.parkVisitors + (upgradeId === 'greenwayPark' ? 40 : 0),
        firesPrevented: cs.firesPrevented + (upgradeId === 'fireStation' ? 1 : 0),
      },
    };
  }

  const evalRes = evaluateDistrictTasks(next);
  next = evalRes.state;
  next = { ...next, story: syncStoryProgress(next).story };
  const growthSync = syncTownGrowthState(next);
  next = growthSync.state;
  const taskSuffix =
    evalRes.completedNames.length > 0
      ? ` · Task Complete: ${evalRes.completedNames.join(', ')}!`
      : '';
  const moveInSuffix =
    growthSync.movedInNames.length > 0
      ? ` · +${growthSync.movedInNames.length} New Residents Moved In!`
      : '';

  const tierTitle = def.levelNames[nextLevel - 1];
  const heatMsg = instantHeatDrop > 0 ? ` · Heat -${instantHeatDrop}%` : '';

  return {
    state: next,
    ok: true,
    message:
      curLevel === 0
        ? `Built ${def.name} (${tierTitle})!${heatMsg}${moveInSuffix}${taskSuffix}`
        : `Upgraded ${def.name} to Lv.${nextLevel} (${tierTitle})!${heatMsg}${moveInSuffix}${taskSuffix}`,
  };
}

export function upgradeBuildingExterior(
  state: GameState,
  buildingId: string
): { state: GameState; ok: boolean; message: string } {
  const def = BUILDING_RENOVATIONS.find((b) => b.buildingId === buildingId);
  if (!def) {
    return { state, ok: false, message: 'Building exterior plan not found.' };
  }
  const curMap = state.buildingUpgrades || createDefaultBuildingUpgrades();
  const curLevel = curMap[buildingId] ?? 0;
  if (curLevel >= 3) {
    return { state, ok: false, message: `${def.name} is already fully renovated (Lv 3).` };
  }
  const nextLevel = (curLevel + 1) as 1 | 2 | 3;
  const costLTC = def.upgradeCosts[curLevel];
  const fee = 0.0004;
  if (state.balanceLTC < costLTC + fee) {
    return {
      state,
      ok: false,
      message: `Need ${costLTC.toFixed(2)} LTC to renovate ${def.name} to Lv ${nextLevel}.`,
    };
  }

  const nextMap = {
    ...curMap,
    [buildingId]: nextLevel,
  };

  let next = recordTransaction(
    {
      ...state,
      buildingUpgrades: nextMap,
      streetDemandMultiplier: +(state.streetDemandMultiplier + 0.02).toFixed(3),
    },
    {
      amountLTC: -costLTC,
      feeLTC: fee,
      label: `Exterior Renovation Lv.${nextLevel}: ${def.name}`,
      category: 'civic',
      sector: 'neighborhood',
    }
  );

  const evalRes = evaluateDistrictTasks(next);
  next = evalRes.state;
  next = { ...next, story: syncStoryProgress(next).story };
  const growthSync = syncTownGrowthState(next);
  next = growthSync.state;
  const taskSuffix =
    evalRes.completedNames.length > 0
      ? ` · Task Complete: ${evalRes.completedNames.join(', ')}!`
      : '';
  const moveInSuffix =
    growthSync.movedInNames.length > 0
      ? ` · +${growthSync.movedInNames.length} New Residents Moved In!`
      : '';

  return {
    state: next,
    ok: true,
    message: `Renovated ${def.name} to Lv.${nextLevel} (+${def.dailyRentLTC[nextLevel - 1].toFixed(2)} LTC/day rent & +${def.stealthBonus[nextLevel - 1]} cover)!${moveInSuffix}${taskSuffix}`,
  };
}

function isDistrictTaskSatisfied(state: GameState, taskId: string): boolean {
  const civicLevels = state.civicLevels || createDefaultCivicLevels();
  const upgrades = state.cityUpgrades || createDefaultCityUpgrades();
  const getCivicLvl = (id: CityUpgradeId) => civicLevels[id] ?? (upgrades[id] ? 1 : 0);

  switch (taskId) {
    case 'task_renovate_home':
      return (state.buildingUpgrades?.b_home_1 ?? 0) >= 1;
    case 'task_renovate_duplex':
      return (state.buildingUpgrades?.b_sw_1 ?? 0) >= 1;
    case 'task_buy_bodega':
      return (state.ownedBusinesses?.biz_bodega?.level ?? 0) >= 1;
    case 'task_build_park':
      return getCivicLvl('greenwayPark') >= 1;
    case 'task_build_library':
      return getCivicLvl('publicLibrary') >= 1;
    case 'task_build_precinct':
      return getCivicLvl('policeStation') >= 1;
    case 'task_renovate_midtown':
      return (state.buildingUpgrades?.b_cs_3 ?? 0) >= 1;
    case 'task_upgrade_civic_lv2':
      return (Object.keys(civicLevels) as CityUpgradeId[]).some((k) => getCivicLvl(k) >= 2);
    case 'task_upgrade_precinct_lv2':
      return getCivicLvl('policeStation') >= 2;
    default:
      return false;
  }
}

export function evaluateDistrictTasks(state: GameState): {
  state: GameState;
  completedNames: string[];
} {
  const dt = state.districtTasks || createDefaultDistrictTasksState();
  if (!dt.startupCompleted) {
    return { state, completedNames: [] };
  }

  const completedSet = new Set(dt.completedTaskIds);
  const completedNames: string[] = [];
  let next = state;

  for (const task of DISTRICT_TASKS) {
    if (completedSet.has(task.id)) continue;
    if (!isDistrictTaskSatisfied(next, task.id)) continue;

    completedSet.add(task.id);
    completedNames.push(task.title);

    next = recordTransaction(
      {
        ...next,
        heat: Math.max(2, next.heat - task.heatReduction),
        streetDemandMultiplier: +(next.streetDemandMultiplier + task.demandBonus).toFixed(3),
      },
      {
        amountLTC: task.rewardLTC,
        label: `District Task Bonus: ${task.title}`,
        category: 'business',
        sector: 'neighborhood',
      }
    );
  }

  if (completedNames.length > 0) {
    next = {
      ...next,
      districtTasks: {
        ...(next.districtTasks || dt),
        startupCompleted: true,
        completedTaskIds: Array.from(completedSet),
      },
    };
  }

  return { state: next, completedNames };
}

export function toggleDistrictTasksCollapsed(state: GameState): GameState {
  const dt = state.districtTasks || createDefaultDistrictTasksState();
  return {
    ...state,
    districtTasks: {
      ...dt,
      panelCollapsed: !dt.panelCollapsed,
    },
  };
}

export function enterVenue(
  state: GameState,
  venueId: string
): { state: GameState; ok: boolean; message: string } {
  const venue = getVenueById(venueId);
  if (!venue) {
    return { state, ok: false, message: 'Venue not found.' };
  }
  if (venue.openAirOnly) {
    return { state, ok: false, message: `${venue.name} is an open-air plaza.` };
  }
  const lvl = getVenueLevel(state, venue);
  if (lvl < 1 && !venue.alwaysEnterable) {
    return {
      state,
      ok: false,
      message: `Renovate or acquire ${venue.name} first to unlock interior access.`,
    };
  }
  const spawnZ = venue.roomDepth / 2 - 1.65;
  return {
    state: {
      ...state,
      activeZone: 'venue',
      activeVenueId: venue.id,
      venuePos: { x: 0, z: spawnZ },
    },
    ok: true,
    message:
      lvl >= 1
        ? `Entered ${venue.name} (Lv.${lvl})`
        : `Entered ${venue.name} (Starter Deck — Upgrade inside)`,
  };
}

export function exitVenue(state: GameState): GameState {
  const venue = getVenueById(state.activeVenueId);
  const outPos = venue
    ? { x: venue.spawnOutX, z: venue.spawnOutZ }
    : state.cityPos;
  const outY = venue?.spawnOutY ?? state.cityY ?? 0.09;
  return {
    ...state,
    activeZone: 'city',
    activeVenueId: null,
    cityPos: outPos,
    cityY: outY,
  };
}

export function claimVenuePerk(
  state: GameState,
  venueId: string
): { state: GameState; ok: boolean; message: string } {
  const venue = getVenueById(venueId);
  if (!venue) {
    return { state, ok: false, message: 'Venue perk station not found.' };
  }
  const lvl = getVenueLevel(state, venue);
  if (lvl < 1) {
    return {
      state,
      ok: false,
      message:
        venue.sourceKind === 'tasha'
          ? 'Activate Oak Co-Op Mining Tier 1 at the terminal or with Tasha downstairs first.'
          : venue.isRooftop
          ? `Fund or renovate ${venue.name} to Lv.1 at the terminal first.`
          : `Build or renovate ${venue.name} to Lv.1 first.`,
    };
  }
  const usedDay = state.venuePerkUsedDay?.[venue.id];
  if (usedDay === state.day) {
    return {
      state,
      ok: false,
      message: `Daily perk for ${venue.name} already claimed today (Day ${state.day}). Check back tomorrow.`,
    };
  }

  const nextUsed = {
    ...(state.venuePerkUsedDay || {}),
    [venue.id]: state.day,
  };

  if (venue.perkType === 'ltc_bonus') {
    const bonusLTC = +(0.12 * lvl + (venue.sourceKind === 'civic' ? 0.1 : 0)).toFixed(2);
    const next = recordTransaction(
      {
        ...state,
        venuePerkUsedDay: nextUsed,
      },
      {
        amountLTC: bonusLTC,
        label: `Daily Venue Draw: ${venue.name} (Lv.${lvl})`,
        category: 'business',
        sector: 'neighborhood',
      }
    );
    return {
      state: next,
      ok: true,
      message: `${venue.npcName}: Collected +${bonusLTC.toFixed(2)} LTC from ${venue.name}!`,
    };
  }

  if (venue.perkType === 'heat_drop') {
    const heatDrop = 4 + lvl * 3 + (venue.id === 'policeStation' ? 4 : 0);
    const demandUp = venue.id === 'greenwayPark' ? 0.02 * lvl : 0;
    const next: GameState = {
      ...state,
      heat: Math.max(2, state.heat - heatDrop),
      streetDemandMultiplier: +(state.streetDemandMultiplier + demandUp).toFixed(3),
      venuePerkUsedDay: nextUsed,
    };
    return {
      state: next,
      ok: true,
      message: `${venue.npcName}: ${venue.name} cleared -${heatDrop}% Heat${
        demandUp > 0 ? ` and +${Math.round(demandUp * 100)}% Street Demand` : ''
      }!`,
    };
  }

  if (venue.perkType === 'demand_boost') {
    const boost = +(0.03 * lvl).toFixed(3);
    const next: GameState = {
      ...state,
      streetDemandMultiplier: +(state.streetDemandMultiplier + boost).toFixed(3),
      venuePerkUsedDay: nextUsed,
    };
    return {
      state: next,
      ok: true,
      message: `${venue.npcName}: Street buzz boosted buyer demand +${Math.round(boost * 100)}%!`,
    };
  }

  // supply_pack
  const pots = lvl;
  const soil = lvl + 1;
  const seeds = lvl;
  const strain = state.selectedSeed || 'northern_brick';
  const next: GameState = {
    ...state,
    inventory: {
      ...state.inventory,
      emptyPots: state.inventory.emptyPots + pots,
      soilBags: state.inventory.soilBags + soil,
      seeds: {
        ...state.inventory.seeds,
        [strain]: (state.inventory.seeds[strain] || 0) + seeds,
      },
    },
    venuePerkUsedDay: nextUsed,
  };
  return {
    state: next,
    ok: true,
    message: `${venue.npcName}: Stashed +${pots} pots, +${soil} soil & +${seeds} ${STRAINS[strain].name} seeds!`,
  };
}

export function recordCitizenPurchase(
  state: GameState,
  citizenId: string,
  businessId: CityBusinessId
): GameState {
  const citizens = state.citizens || [];
  const citizenIdx = citizens.findIndex((c) => c.id === citizenId);
  if (citizenIdx < 0) return state;

  const citizen = citizens[citizenIdx];
  const bizDef = CITY_BUSINESSES.find((b) => b.id === businessId);
  const menu = SHOP_CITIZEN_MENU[businessId];
  if (!bizDef || !menu || menu.length === 0) return state;

  const budget = getEffectiveCitizenBudget(citizen, state);
  if (citizen.spentTodayLTC >= budget * 1.15) {
    return state;
  }

  const bizState = state.ownedBusinesses?.[businessId] || {
    level: 0,
    boughtDay: null,
    totalProfitLTC: 0,
    totalSpilloverLTC: 0,
    citizenVisitsToday: 0,
    citizenRevenueTodayLTC: 0,
    citizenRevenueTotalLTC: 0,
  };
  const bizLevel = bizState.level ?? 0;
  const isOwned = bizLevel > 0;

  const item = menu[(citizen.tripsToday + Math.floor(Math.random() * menu.length)) % menu.length];
  const levelMult = 1 + bizLevel * 0.14;
  const demandLift = Math.max(0.88, Math.min(1.65, state.streetDemandMultiplier || 1));
  const rawPrice = +(item.basePriceLTC * levelMult * demandLift).toFixed(4);
  const remainingRoom = Math.max(0.006, +(budget * 1.15 - citizen.spentTodayLTC).toFixed(4));
  const amountLTC = +Math.min(rawPrice, remainingRoom).toFixed(4);
  if (amountLTC < 0.005) return state;

  const playerMarginLTC = isOwned ? +(amountLTC * 0.62).toFixed(4) : 0;
  const clockLabel = getClockInfo(state.dayProgress).formattedTime;

  const tx: CitizenTransaction = {
    id: `ctx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    day: state.day,
    timeLabel: clockLabel,
    citizenId: citizen.id,
    citizenName: citizen.name,
    homeLabel: citizen.homeLabel,
    businessId,
    businessName: bizDef.name,
    itemLabel: item.label,
    amountLTC,
    playerOwnedShop: isOwned,
    playerNetLTC: playerMarginLTC,
  };

  const nextCitizens = [...citizens];
  nextCitizens[citizenIdx] = {
    ...citizen,
    spentTodayLTC: +(citizen.spentTodayLTC + amountLTC).toFixed(4),
    lifetimeSpentLTC: +(citizen.lifetimeSpentLTC + amountLTC).toFixed(4),
    tripsToday: citizen.tripsToday + 1,
    lastShopId: businessId,
    lastPurchaseLabel: item.label,
  };

  const nextOwned = {
    ...state.ownedBusinesses,
    [businessId]: {
      ...bizState,
      totalProfitLTC: +(bizState.totalProfitLTC + playerMarginLTC).toFixed(4),
      totalSpilloverLTC: +(bizState.totalSpilloverLTC + (amountLTC - playerMarginLTC)).toFixed(4),
      citizenVisitsToday: (bizState.citizenVisitsToday ?? 0) + 1,
      citizenRevenueTodayLTC: +((bizState.citizenRevenueTodayLTC ?? 0) + amountLTC).toFixed(4),
      citizenRevenueTotalLTC: +((bizState.citizenRevenueTotalLTC ?? 0) + amountLTC).toFixed(4),
    },
  };

  const sectors = { ...state.economySectors };
  const streetSec = { ...sectors.street_demand };
  streetSec.outflowLTC = +(streetSec.outflowLTC + amountLTC).toFixed(4);
  streetSec.vitalityIndex = Math.min(100, +(streetSec.vitalityIndex + amountLTC * 1.4).toFixed(1));
  sectors.street_demand = streetSec;

  const nbSec = { ...sectors.neighborhood };
  const nbShare = isOwned ? amountLTC - playerMarginLTC : amountLTC * 0.72;
  nbSec.inflowLTC = +(nbSec.inflowLTC + nbShare).toFixed(4);
  nbSec.vitalityIndex = Math.min(100, +(nbSec.vitalityIndex + nbShare * 1.8).toFixed(1));
  sectors.neighborhood = nbSec;

  let nextBalance = state.balanceLTC;
  const nextPnl = { ...state.pnl };
  const nextUtxos = [...state.utxos];
  if (playerMarginLTC > 0) {
    const opSec = { ...sectors.operation };
    opSec.inflowLTC = +(opSec.inflowLTC + playerMarginLTC).toFixed(4);
    opSec.vitalityIndex = Math.min(100, +(opSec.vitalityIndex + playerMarginLTC * 1.5).toFixed(1));
    sectors.operation = opSec;

    nextBalance = +(state.balanceLTC + playerMarginLTC).toFixed(5);
    nextPnl.businessRevenueLTC = +((nextPnl.businessRevenueLTC ?? 0) + playerMarginLTC).toFixed(4);
    nextPnl.citizenRetailLTC = +((nextPnl.citizenRetailLTC ?? 0) + playerMarginLTC).toFixed(4);
    if (nextUtxos.length > 0) {
      nextUtxos[0] = {
        ...nextUtxos[0],
        amountLTC: +(nextUtxos[0].amountLTC + playerMarginLTC).toFixed(5),
      };
    }
  }

  const civic = getCityCivicModifiers(state);
  const demandFloor = +(0.88 + civic.demandBonus).toFixed(3);
  const demandCeil = +(1.52 + civic.demandBonus).toFixed(3);
  const nextDemand = Math.max(
    demandFloor,
    Math.min(demandCeil, +(state.streetDemandMultiplier + amountLTC * 0.015).toFixed(3))
  );

  const nextStats = state.stats || createDefaultStats();
  const updatedStats: LifetimeStats =
    playerMarginLTC > 0
      ? {
          ...nextStats,
          totalLtcEarned: +(nextStats.totalLtcEarned + playerMarginLTC).toFixed(4),
        }
      : nextStats;

  return {
    ...state,
    balanceLTC: nextBalance,
    utxos: nextUtxos,
    pnl: nextPnl,
    stats: updatedStats,
    citizens: nextCitizens,
    citizenTransactions: [tx, ...(state.citizenTransactions || [])].slice(0, 40),
    ownedBusinesses: nextOwned,
    economySectors: sectors,
    streetDemandMultiplier: nextDemand,
  };
}

export function syncCitizenActivities(
  state: GameState,
  updates: Array<{
    id: string;
    activity: CitizenActivityState;
    targetBusinessId: CityBusinessId | null;
  }>
): GameState {
  if (!updates.length || !Array.isArray(state.citizens)) return state;
  const updateMap = new Map(updates.map((u) => [u.id, u]));
  let changed = false;
  const nextCitizens = state.citizens.map((c) => {
    const u = updateMap.get(c.id);
    if (!u) return c;
    if (c.activity === u.activity && c.targetBusinessId === u.targetBusinessId) {
      return c;
    }
    changed = true;
    return {
      ...c,
      activity: u.activity,
      targetBusinessId: u.targetBusinessId,
    };
  });
  return changed ? { ...state, citizens: nextCitizens } : state;
}

export function buyOrEquipWeapon(
  state: GameState,
  weaponId: WeaponId | null
): { state: GameState; ok: boolean; message: string } {
  const owned = Array.from(
    new Set<WeaponId>(['compact_9mm', ...(state.ownedWeapons || [])])
  );
  if (weaponId === null) {
    return {
      state: {
        ...state,
        ownedWeapons: owned,
        equippedWeaponId: null,
      },
      ok: true,
      message: 'Sidearm holstered.',
    };
  }
  const weapon = WEAPONS[weaponId];
  if (!weapon) {
    return { state, ok: false, message: 'Firearm model not found.' };
  }
  if (owned.includes(weaponId)) {
    return {
      state: {
        ...state,
        ownedWeapons: owned,
        equippedWeaponId: weaponId,
      },
      ok: true,
      message: `Equipped ${weapon.name}.`,
    };
  }

  const fee = 0.0002;
  if (state.balanceLTC < weapon.costLTC + fee) {
    return {
      state,
      ok: false,
      message: `Need ${(weapon.costLTC + fee).toFixed(4)} LTC for ${weapon.name}.`,
    };
  }

  const next = recordTransaction(state, {
    amountLTC: -weapon.costLTC,
    feeLTC: fee,
    label: `Armory Drop: ${weapon.name}`,
    category: 'supplies',
    sector: 'operation',
  });
  owned.push(weaponId);
  const nextAmmo = normalizeWeaponAmmo(next.weaponAmmo, owned);
  const starterRounds = CALIBER_DEFS[weapon.caliberId]?.packSize ?? 24;
  nextAmmo[weapon.caliberId] = (nextAmmo[weapon.caliberId] ?? 0) + starterRounds;

  return {
    state: {
      ...next,
      ownedWeapons: owned,
      equippedWeaponId: weaponId,
      weaponAmmo: nextAmmo,
    },
    ok: true,
    message: `Purchased & equipped ${weapon.name} (+${starterRounds} ${CALIBER_DEFS[weapon.caliberId].shortLabel} rds in Backpack).`,
  };
}

export function cycleEquippedWeapon(
  state: GameState,
  direction: 1 | -1
): { state: GameState; label: string } {
  const ownedSet = new Set<WeaponId>(['compact_9mm', ...(state.ownedWeapons || [])]);
  const owned = WEAPON_ORDER.filter((w) => ownedSet.has(w));
  const slots: Array<WeaponId | null> = [null, ...owned];
  const curIdx = slots.indexOf(state.equippedWeaponId ?? null);
  const safeIdx = curIdx >= 0 ? curIdx : 0;
  const nextIdx = (safeIdx + direction + slots.length) % slots.length;
  const nextWeaponId = slots[nextIdx];
  const label = nextWeaponId ? WEAPONS[nextWeaponId].name : 'Holstered';
  return {
    state: {
      ...state,
      ownedWeapons: owned,
      equippedWeaponId: nextWeaponId,
    },
    label,
  };
}

export function buyMedkitHeal(state: GameState): { state: GameState; ok: boolean; message: string } {
  if (state.playerHP >= state.maxPlayerHP) {
    return { state, ok: false, message: 'Health is already at 100%.' };
  }
  if (state.doctorHash?.freeClinicUnlocked) {
    const nextHP = state.maxPlayerHP;
    return {
      state: {
        ...state,
        playerHP: nextHP,
        outOfCombatSeconds: 15,
      },
      ok: true,
      message: `Mercy Clinic Ally Trauma Care: Restored to ${nextHP}/${nextHP} HP (Free via Doctor Hash)!`,
    };
  }
  const fee = 0.0002;
  if (state.balanceLTC < MEDKIT_COST_LTC + fee) {
    return {
      state,
      ok: false,
      message: `Need ${(MEDKIT_COST_LTC + fee).toFixed(4)} LTC for Trauma Medkit.`,
    };
  }
  const next = recordTransaction(state, {
    amountLTC: -MEDKIT_COST_LTC,
    feeLTC: fee,
    label: 'Armory Drop: Trauma Medkit',
    category: 'supplies',
    sector: 'operation',
  });
  const nextHP = Math.min(next.maxPlayerHP, +(next.playerHP + MEDKIT_HEAL_AMOUNT).toFixed(2));
  return {
    state: {
      ...next,
      playerHP: nextHP,
    },
    ok: true,
    message: `Applied Trauma Medkit (${Math.round(nextHP)}/${next.maxPlayerHP} HP).`,
  };
}

export function applyPlayerCombatDamage(
  state: GameState,
  damage: number
): { state: GameState; downed: boolean } {
  if (state.paused || state.raid.active || state.isArrested || state.story?.pendingClinicNotice) {
    return { state, downed: false };
  }
  const nextHP = Math.max(0, +(state.playerHP - Math.max(1, damage)).toFixed(2));
  if (nextHP > 0) {
    return {
      state: {
        ...state,
        playerHP: nextHP,
        outOfCombatSeconds: 0,
      },
      downed: false,
    };
  }

  // 0 HP -> Clinic Rescue: restore HP, move safely outside Mercy Hospital
  const clinicPos = resolveCircleCollisions(38.8, 18.2, 0.45, CITY_COLLIDERS, CITY_BOUNDS);
  const nextStory = {
    ...(state.story || createDefaultStoryState()),
    clinicVisits: (state.story?.clinicVisits ?? 0) + 1,
    pendingClinicNotice: {
      lostBagItems: 0,
      locationLabel: 'Mercy Community Clinic',
    },
  };

  const cStats = state.story ? state.stats || createDefaultStats() : createDefaultStats();
  return {
    state: {
      ...state,
      paused: true,
      activeZone: 'city',
      activeVenueId: null,
      cityPos: clinicPos,
      cityY: 0.08,
      playerHP: state.maxPlayerHP,
      outOfCombatSeconds: 15,
      story: nextStory,
      stats: {
        ...cStats,
        patientsTreated: cStats.patientsTreated + 1,
      },
    },
    downed: true,
  };
}

export function recordHitmanAmbush(state: GameState): GameState {
  const curDayFloat = +(state.day + state.dayProgress / 100).toFixed(3);
  return {
    ...state,
    story: {
      ...(state.story || createDefaultStoryState()),
      lastHitmanAmbushDayFloat: curDayFloat,
    },
  };
}

export function rewardHitmanDefeat(
  state: GameState,
  bountyLTC: number
): { state: GameState; unlockedChapterTitle: string | null } {
  let next = recordTransaction(state, {
    amountLTC: bountyLTC,
    feeLTC: 0,
    label: 'Neutralized Hollow Veil Hitman (Recovered LTC)',
    category: 'p2p_receive',
    sector: 'operation',
  });
  const baseStory = next.story || createDefaultStoryState();
  const prevStats = next.stats || createDefaultStats();
  next = {
    ...next,
    heat: Math.max(2, +(next.heat - 3).toFixed(1)),
    story: {
      ...baseStory,
      hitmenDefeated: (baseStory.hitmenDefeated ?? 0) + 1,
    },
    stats: {
      ...prevStats,
      hitmenKilled: prevStats.hitmenKilled + 1,
    },
  };
  const sync = syncStoryProgress(next);
  next = { ...next, story: sync.story };
  return {
    state: next,
    unlockedChapterTitle: sync.newlyUnlockedChapter?.title || null,
  };
}

export function dismissStoryIntro(state: GameState): GameState {
  return {
    ...state,
    paused: false,
    story: {
      ...(state.story || createDefaultStoryState()),
      introSeen: true,
    },
  };
}

export function dismissUnreadChapter(state: GameState): GameState {
  return {
    ...state,
    story: {
      ...(state.story || createDefaultStoryState()),
      unreadChapterId: null,
    },
  };
}

export function dismissClinicNotice(state: GameState): GameState {
  return {
    ...state,
    paused: false,
    outOfCombatSeconds: 15,
    story: {
      ...(state.story || createDefaultStoryState()),
      pendingClinicNotice: null,
    },
  };
}

export function updateActiveSiteInteriorLayout(
  state: GameState,
  itemId: InteriorItemId,
  placement: InteriorItemPlacement
): GameState {
  if (!state.activeSiteId || !VALID_INTERIOR_ITEM_IDS.has(itemId)) return state;
  const curSite = state.sites?.[state.activeSiteId];
  if (!curSite) return state;
  const rotNorm = (((Math.round(placement.rot) % 4) + 4) % 4) as InteriorQuarterTurn;
  const nextPlacement: InteriorItemPlacement = {
    x: Math.round(placement.x * 2) / 2,
    z: Math.round(placement.z * 2) / 2,
    rot: rotNorm,
  };
  return updateSiteAndSync(state, state.activeSiteId, (site) => ({
    ...site,
    interiorLayout: {
      ...(site.interiorLayout || {}),
      [itemId]: nextPlacement,
    },
  }));
}

export function resetActiveSiteInteriorLayout(state: GameState): GameState {
  if (!state.activeSiteId) return state;
  const curSite = state.sites?.[state.activeSiteId];
  if (!curSite) return state;
  return updateSiteAndSync(state, state.activeSiteId, (site) => ({
    ...site,
    interiorLayout: {},
  }));
}

export function fulfillDoctorHashContract(
  state: GameState,
  contractId: string
): { state: GameState; ok: boolean; message: string } {
  const dh = state.doctorHash || createDefaultDoctorHashState();
  const idx = dh.activeContracts.findIndex((c) => c.id === contractId);
  if (idx < 0) {
    return { state, ok: false, message: 'Medical supply contract no longer active.' };
  }
  const contract = dh.activeContracts[idx];
  const available = getVaultProductAmount(state.inventory, contract.product);
  if (available < contract.quantity) {
    return {
      state,
      ok: false,
      message: `Need ${contract.quantity} ${contract.product === 'edibles' ? 'units' : 'g'} in vault (${available.toFixed(1)} available).`,
    };
  }

  const nextInv = setVaultProductAmount(
    state.inventory,
    contract.product,
    available - contract.quantity
  );
  const completedCount = dh.contractsCompleted + 1;
  const unlockedPerkNow = !dh.freeClinicUnlocked && completedCount >= 3;
  const replacement = generateDoctorHashContract(contract.tier, completedCount + idx);
  const nextContracts = dh.activeContracts.map((c, i) => (i === idx ? replacement : c));

  const nextHeat = Math.max(2, +(state.heat - contract.heatRelief).toFixed(1));
  const nextPolice = Math.min(100, +(state.policeStanding + contract.policeStandingBoost).toFixed(1));
  const prevStats = state.stats || createDefaultStats();

  let next = recordTransaction(
    {
      ...state,
      inventory: nextInv,
      heat: nextHeat,
      policeStanding: nextPolice,
      stats: {
        ...prevStats,
        totalGramsSold: +(prevStats.totalGramsSold + contract.quantity).toFixed(1),
        patientsTreated: prevStats.patientsTreated + Math.max(4, Math.round(contract.quantity * 0.5)),
      },
      doctorHash: {
        contractsCompleted: completedCount,
        totalGramsSupplied: +(dh.totalGramsSupplied + contract.quantity).toFixed(1),
        totalHeatRelieved: dh.totalHeatRelieved + contract.heatRelief,
        totalDiscountedLTC: +(dh.totalDiscountedLTC + contract.payoutLTC).toFixed(4),
        freeClinicUnlocked: dh.freeClinicUnlocked || completedCount >= 3,
        activeContracts: nextContracts,
      },
    },
    {
      amountLTC: contract.payoutLTC,
      label: `Mercy Clinic Co-Op: ${contract.title} (Discounted Medical Supply)`,
      category: 'sale',
      sector: 'neighborhood',
    }
  );

  next = evaluateDistrictTasks(next).state;
  next = { ...next, story: syncStoryProgress(next).story };

  return {
    state: next,
    ok: true,
    message: `Supplied Doctor Hash (+${contract.payoutLTC.toFixed(4)} LTC · -${contract.heatRelief} Heat · +${contract.policeStandingBoost} Precinct Standing)${unlockedPerkNow ? ' · Unlocked Free Mercy Clinic Trauma Care!' : ''}`,
  };
}

export function refreshDoctorHashContracts(state: GameState): GameState {
  const dh = state.doctorHash || createDefaultDoctorHashState();
  const seed = dh.contractsCompleted + state.day;
  return {
    ...state,
    doctorHash: {
      ...dh,
      activeContracts: [
        generateDoctorHashContract(1, seed + 1),
        generateDoctorHashContract(2, seed + 2),
        generateDoctorHashContract(3, seed + 3),
      ],
    },
  };
}

export function upgradeTashaMiningRig(
  state: GameState
): { state: GameState; ok: boolean; message: string } {
  const cur = state.tashaMining || createDefaultTashaMiningState();
  if (cur.tier >= 4) {
    return { state, ok: false, message: 'Oak District Co-Op Pool is already at max Tier 4.' };
  }
  const nextTierNum = (cur.tier + 1) as 1 | 2 | 3 | 4;
  const tierDef = TASHA_MINING_TIERS.find((t) => t.tier === nextTierNum);
  if (!tierDef) {
    return { state, ok: false, message: 'Mining tier definition not found.' };
  }
  const fee = 0.0004;
  if (state.balanceLTC < tierDef.upgradeCostLTC + fee) {
    return {
      state,
      ok: false,
      message: `Need ${tierDef.upgradeCostLTC.toFixed(2)} LTC to fund Tier ${nextTierNum}: ${tierDef.name}.`,
    };
  }

  let next = recordTransaction(
    {
      ...state,
      tashaMining: {
        ...cur,
        tier: nextTierNum,
        totalInvestedLTC: +(cur.totalInvestedLTC + tierDef.upgradeCostLTC).toFixed(4),
      },
    },
    {
      amountLTC: -tierDef.upgradeCostLTC,
      feeLTC: fee,
      label: `Tasha Co-Op LTC Mining Rig Tier ${nextTierNum}: ${tierDef.name}`,
      category: 'civic',
      sector: 'utilities',
    }
  );

  next = evaluateDistrictTasks(next).state;
  next = { ...next, story: syncStoryProgress(next).story };
  next = syncTownGrowthState(next).state;

  return {
    state: next,
    ok: true,
    message: `Funded ${tierDef.name} (${tierDef.hashRateMHs} MH/s)! Earns +${tierDef.dailyPayoutLTC.toFixed(2)} LTC/day + ${tierDef.vitalityBoost} grid vitality.`,
  };
}





