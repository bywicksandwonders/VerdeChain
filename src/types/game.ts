export type FacilityTierId = 'basement' | 'studio' | 'warehouse' | 'bunker';

export type WorldZone = 'city' | 'interior' | 'venue';

export type StrainId =
  | 'northern_brick'
  | 'emerald_kush'
  | 'silver_haze'
  | 'violet_diesel'
  | 'chrono_og';

export type PlantStage =
  | 'empty'
  | 'pot'
  | 'soil'
  | 'seedling'
  | 'veg'
  | 'flowering'
  | 'ready';

export type GrowTool =
  | 'auto'
  | 'pot'
  | 'soil'
  | 'seed'
  | 'water'
  | 'harvest';

export type PhoneAppId =
  | 'home'
  | 'electrum'
  | 'market'
  | 'comms'
  | 'economy'
  | 'civic'
  | 'city_status'
  | 'rentals'
  | 'stats'
  | 'guide'
  | 'saves';

export type LightingTier = 'cfl' | 'hps' | 'led' | 'led_uvb';
export type ClimateTier = 'none' | 'box_fan' | 'oscillating' | 'carbon' | 'hepa_silent';
export type IrrigationTier = 'manual' | 'drip' | 'hydro';

export interface FacilityTier {
  id: FacilityTierId;
  name: string;
  subtitle: string;
  rentPerDayLTC: number;
  depositLTC: number;
  maxGrowSlots: number;
  maxEmployees: number;
  baseStealth: number;
  roomWidth: number;
  roomDepth: number;
  description: string;
}

export interface StrainDef {
  id: StrainId;
  name: string;
  seedCostLTC: number;
  growSeconds: number;
  baseYieldGrams: number;
  trimRatio: number;
  scentHeat: number;
  qualityBase: number;
  colorHex: string;
  description: string;
}

export interface GrowSlot {
  index: number;
  stage: PlantStage;
  strainId: StrainId | null;
  water: number;
  growth: number;
  qualityScore: number;
}

export interface FacilityUpgrades {
  lighting: LightingTier;
  climate: ClimateTier;
  irrigation: IrrigationTier;
  co2Tank: boolean;
  mylarWalls: boolean;
  nutrientInjector: boolean;
  smartHygrometer: boolean;
  dryingRackLevel: number;
  trimStationLevel: number;
  curingJars: boolean;
  rosinPress: boolean;
  infusionKitchen: boolean;
}

export interface ProcessingBatch {
  id: string;
  strainId: StrainId;
  stage: 'drying' | 'ready_to_trim' | 'curing';
  grams: number;
  progress: number;
  quality: number;
}

export type PropertyKind = 'street' | 'subway' | 'stacked_2f' | 'stacked_3f';

export type SignStyle = 'wood' | 'brass' | 'metal' | 'clinic' | 'awning' | 'uv_neon';

export type GrowPropertyId =
  | 'prop_childhood_home'
  | 'prop_oak_basement'
  | 'prop_canal_subway'
  | 'prop_foundry_cellar'
  | 'prop_vespera_lockup'
  | 'prop_midtown_biz_2f'
  | 'prop_foundry_loft_2f'
  | 'prop_eastside_warehouse'
  | 'prop_metro_depot'
  | 'prop_boiler_annex'
  | 'prop_apex_bunker'
  | 'prop_subrail_vault'
  | 'prop_skyline_penthouse';

export interface GrowPropertyDef {
  id: GrowPropertyId;
  tierId: FacilityTierId;
  name: string;
  subtitle: string;
  kind: PropertyKind;
  kindLabel: string;
  districtLabel: string;
  depositLTC: number;
  rentPerDayLTC: number;
  maxGrowSlots: number;
  maxEmployees: number;
  baseStealth: number;
  roomWidth: number;
  roomDepth: number;
  description: string;
}

export type InteriorItemId =
  | 'growZone'
  | 'bench'
  | 'desk'
  | 'reservoir'
  | 'co2'
  | 'climateFan'
  | 'hygro';

export type InteriorQuarterTurn = 0 | 1 | 2 | 3;

export interface InteriorItemPlacement {
  x: number;
  z: number;
  rot: InteriorQuarterTurn;
}

export type InteriorLayoutMap = Partial<Record<InteriorItemId, InteriorItemPlacement>>;

export interface FacilitySiteState {
  siteId: GrowPropertyId;
  tierId: FacilityTierId;
  unlocked: boolean;
  growSlots: GrowSlot[];
  upgrades: FacilityUpgrades;
  processingBatches: ProcessingBatch[];
  employees: HiredEmployee[];
  interiorPos: { x: number; z: number };
  interiorLayout?: InteriorLayoutMap;
}

export interface Inventory {
  emptyPots: number;
  soilBags: number;
  seeds: Record<StrainId, number>;
  wetBudGrams: number;
  wetBudStrainId?: StrainId;
  wetBudQuality?: number;
  driedFlowerGrams: number;
  curedFlowerGrams: number;
  trimGrams: number;
  oilGrams: number;
  ediblesUnits: number;
}

export interface EmployeeDef {
  id: string;
  name: string;
  role: string;
  hireCostLTC: number;
  wagePerDayLTC: number;
  plantCap: number;
  cycleSeconds: number;
  gramsPerCycle: number;
  stealthFactor: number;
  bio: string;
}

export interface HiredEmployee {
  defId: string;
  hiredDay: number;
  cycleProgress: number;
  totalDeliveredGrams: number;
  lastTaskLabel?: string;
  assignedBayIndex?: number | null;
}

export interface DistributorDef {
  id: string;
  handle: string;
  name: string;
  tierRequired: FacilityTierId;
  preferredProduct: 'driedFlower' | 'curedFlower' | 'oil' | 'edibles';
  minOrderGrams: number;
  maxOrderGrams: number;
  payoutMultiplier: number;
  heatImpact: number;
  description: string;
}

export interface ActiveOrder {
  id: string;
  distributorId: string;
  product: 'driedFlower' | 'curedFlower' | 'oil' | 'edibles';
  quantity: number;
  payoutLTC: number;
  expiresDay: number;
  heatGain: number;
  message: string;
}

export interface ChatMessage {
  id: string;
  sender: string;
  body: string;
  day: number;
  isPlayer: boolean;
}

export type TxCategory =
  | 'sale'
  | 'business'
  | 'civic'
  | 'supplies'
  | 'upgrade'
  | 'rent'
  | 'wages'
  | 'bribe'
  | 'p2p_send'
  | 'p2p_receive';

export type EconomySectorId =
  | 'operation'
  | 'hydro_supply'
  | 'utilities'
  | 'freight_hardware'
  | 'neighborhood'
  | 'street_demand'
  | 'enforcement';

export type CityBusinessId =
  | 'biz_bodega'
  | 'biz_auto'
  | 'biz_lounge'
  | 'biz_courier'
  | 'biz_bakery'
  | 'biz_laundromat'
  | 'biz_diner'
  | 'biz_pharmacy'
  | 'biz_records'
  | 'biz_cybercafe'
  | 'biz_roastery'
  | 'biz_hardware'
  | 'biz_bistro'
  | 'biz_roof_hydro'
  | 'biz_roof_lounge'
  | 'biz_roof_apothecary'
  | 'biz_roof_skyexchange';

export type CityUpgradeId =
  | 'streetlights'
  | 'repavedRoads'
  | 'greenwayPark'
  | 'transitShelters'
  | 'publicLibrary'
  | 'publicSchool'
  | 'fireStation'
  | 'policeStation'
  | 'communityHospital'
  | 'newApartments';

export type BusinessOwnershipModel = 'buyout' | 'local_grant';

export interface CityBusinessDef {
  id: CityBusinessId;
  name: string;
  category: string;
  buildingId: string;
  ownershipModel?: BusinessOwnershipModel;
  ownerName?: string;
  isRooftop?: boolean;
  elevationY?: number;
  vitalityBonus?: [number, number, number];
  heatReliefBonus?: [number, number, number];
  buyCostLTC: number;
  upgradeCosts: [number, number];
  dailyNetProfitLTC: [number, number, number];
  dailyLocalSpilloverLTC: [number, number, number];
  jobsSupported: [number, number, number];
  demandBonus: [number, number, number];
  stealthBonus: [number, number, number];
  baselineLocalRevenueLTC: number;
  baselineJobs: number;
  sector: EconomySectorId;
  description: string;
}

export interface OwnedBusinessState {
  level: 0 | 1 | 2 | 3;
  boughtDay: number | null;
  totalProfitLTC: number;
  totalSpilloverLTC: number;
  citizenVisitsToday?: number;
  citizenRevenueTodayLTC?: number;
  citizenRevenueTotalLTC?: number;
}

export interface CityUpgradeDef {
  id: CityUpgradeId;
  name: string;
  category: 'infrastructure' | 'civic_landmark';
  lotLabel: string;
  perkLabel: string;
  costLTC: number;
  upgradeCosts: [number, number];
  levelNames: [string, string, string];
  levelPerks: [string, string, string];
  vitalityBoost: number;
  vitalityLevels: [number, number, number];
  demandBonus: number;
  demandBonusLevels: [number, number, number];
  stealthBonus: number;
  stealthBonusLevels: [number, number, number];
  jobsSupported: number;
  jobsLevels: [number, number, number];
  heatReliefLevels: [number, number, number];
  sector: EconomySectorId;
  description: string;
}

export interface DistrictTaskDef {
  id: string;
  title: string;
  description: string;
  rewardLTC: number;
  perkLabel: string;
  heatReduction: number;
  demandBonus: number;
  waypoint?: { x: number; z: number; label: string };
}

export interface DistrictTasksState {
  startupCompleted: boolean;
  completedTaskIds: string[];
  panelCollapsed: boolean;
}

export interface BuildingRenovationDef {
  buildingId: string;
  name: string;
  subtitle: string;
  upgradeCosts: [number, number, number];
  dailyRentLTC: [number, number, number];
  stealthBonus: [number, number, number];
  jobsSupported: [number, number, number];
  description: string;
}

export interface MapWaypoint {
  x: number;
  z: number;
  label: string;
  color?: string;
}

export interface ElectrumTx {
  txid: string;
  day: number;
  timestamp: string;
  amountLTC: number;
  feeLTC: number;
  confirmations: number;
  blockHeight: number;
  address: string;
  label: string;
  category: TxCategory;
  downstreamSector: EconomySectorId;
}

export interface UTXO {
  id: string;
  address: string;
  amountLTC: number;
  confirmations: number;
  label: string;
}

export interface EconomySector {
  id: EconomySectorId;
  name: string;
  inflowLTC: number;
  outflowLTC: number;
  vitalityIndex: number;
  description: string;
}

export interface RippleEvent {
  id: string;
  day: number;
  sourceTxLabel: string;
  amountLTC: number;
  path: string[];
  summary: string;
}

export interface PnLSummary {
  revenueLTC: number;
  businessRevenueLTC: number;
  citizenRetailLTC?: number;
  seedSoilCostLTC: number;
  upgradesCostLTC: number;
  rentCostLTC: number;
  wagesCostLTC: number;
  bribesCostLTC: number;
  civicInvestedLTC: number;
  networkFeesLTC: number;
}

export interface RaidState {
  active: boolean;
  reason: string;
  bribeCostLTC: number;
  heatAtRaid: number;
}

export type Gender = 'male' | 'female';

export type HairOrHatStyle =
  | 'beanie'
  | 'cap'
  | 'bucket'
  | 'short_hair'
  | 'afro'
  | 'buzz'
  | 'long_waves'
  | 'ponytail'
  | 'bob_cut'
  | 'braided_bun';

export type EyeStyle = 'focused' | 'chill' | 'wide' | 'cyber';

export type FacialHairStyle = 'none' | 'stubble' | 'goatee' | 'full_beard';

export type GlassesStyle = 'none' | 'aviators' | 'shades' | 'round';

export type AccessoryStyle = 'none' | 'backpack' | 'satchel' | 'headphones' | 'coffee';

export interface CharacterAppearance {
  gender?: Gender;
  skinTone: string;
  hairOrHat: HairOrHatStyle;
  hairColor: string;
  eyeStyle: EyeStyle;
  facialHair: FacialHairStyle;
  glasses: GlassesStyle;
  outfitColor: string;
  accessory?: AccessoryStyle;
}

export interface SupplyPreferences {
  autoRestockEnabled: boolean;
  lastPotBatchQty: number;
  lastSoilBatchQty: number;
  lastSeedStrainId: StrainId;
  lastSeedBatchQty: number;
  totalAutoSpentLTC: number;
  lastAutoRestockLabel: string | null;
  autoRestockCooldown: number;
}

export type SellableProduct = 'driedFlower' | 'curedFlower' | 'oil' | 'edibles';

export interface BagSlot {
  id: string;
  product: SellableProduct;
  quantity: number;
}

export type BribeDurationDays = 1 | 3 | 7;

export interface BribeTierOption {
  days: BribeDurationDays;
  label: string;
  costLTC: number;
  heatReduction: number;
}

export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night';

export type CitizenActivityState =
  | 'at_home'
  | 'walking_to_shop'
  | 'shopping'
  | 'walking_home';

export type CitizenShiftWindow = 'early' | 'midday' | 'evening' | 'night';

export type CitizenHomeId =
  | 'b_sw_1'
  | 'b_sw_4'
  | 'b_nw_4'
  | 'b_cn_3'
  | 'newApartments'
  | 'b_sw_5'
  | 'b_nw_7'
  | 'b_ne_4'
  | 'b_se_4';

export interface CitizenProfile {
  id: string;
  name: string;
  gender?: Gender;
  age: number;
  occupation: string;
  homeBuildingId: CitizenHomeId;
  homeLabel: string;
  bio: string;
  shift: CitizenShiftWindow;
  favoriteBusinesses: CityBusinessId[];
  dailyBudgetLTC: number;
  spentTodayLTC: number;
  lifetimeSpentLTC: number;
  tripsToday: number;
  activity: CitizenActivityState;
  targetBusinessId: CityBusinessId | null;
  lastShopId: CityBusinessId | null;
  lastPurchaseLabel: string | null;
  shirtColor: string;
  pantsColor: string;
  skinTone: string;
  hairColor: string;
  hasHat: boolean;
  hairOrHat?: HairOrHatStyle;
  eyeStyle?: EyeStyle;
  facialHair?: FacialHairStyle;
  glasses?: GlassesStyle;
  accessory?: AccessoryStyle;
}

export interface CitizenTransaction {
  id: string;
  day: number;
  timeLabel: string;
  citizenId: string;
  citizenName: string;
  homeLabel: string;
  businessId: CityBusinessId;
  businessName: string;
  itemLabel: string;
  amountLTC: number;
  playerOwnedShop: boolean;
  playerNetLTC: number;
}

export type WeaponClass = 'pistol' | 'pdw' | 'shotgun' | 'rifle' | 'dmr' | 'lmg';

export type CaliberId =
  | '9mm'
  | '45acp'
  | '57pdw'
  | '12g'
  | 'rifle_556'
  | 'dmr_762'
  | 'lmg_556';

export interface CaliberDef {
  id: CaliberId;
  name: string;
  shortLabel: string;
  packSize: number;
  packCostLTC: number;
  ammoBoxColor: string;
  dealerOnly?: boolean;
  description: string;
}

export type WeaponId =
  | 'compact_9mm'
  | 'suppressed_spec9'
  | 'tactical_45'
  | 'micro_pdw'
  | 'sawed_trench_12g'
  | 'm4_carbine'
  | 'ak_krinkov'
  | 'marksman_dmr'
  | 'vulcan_saw';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  subtitle: string;
  weaponClass: WeaponClass;
  caliberId: CaliberId;
  dealerOnly?: boolean;
  costLTC: number;
  damage: number;
  cooldownSec: number;
  range: number;
  colorHex: string;
  tracerColor: string;
  description: string;
}

export interface CityStatusDriver {
  label: string;
  delta: number;
  positive: boolean;
}

export interface CityStatusMetrics {
  happinessPct: number;
  population: number;
  housingCapacity: number;
  movedInCount: number;
  economicValueLTC: number;
  dailyGDP_LTC: number;
  growthTier: 0 | 1 | 2 | 3 | 4;
  growthTierLabel: string;
  growthPct: number;
  nextMilestoneLabel: string;
  autoBuildingBonusLevel: 0 | 1 | 2 | 3;
  unlockedBusinessCount: number;
  totalBusinessCount: number;
  rooftopGrantsCount?: number;
  tashaMiningTier?: number;
  drivers: CityStatusDriver[];
}

export interface DoctorHashContract {
  id: string;
  title: string;
  patientNote: string;
  product: SellableProduct;
  quantity: number;
  payoutLTC: number;
  streetValueLTC: number;
  heatRelief: number;
  policeStandingBoost: number;
  tier: 1 | 2 | 3;
}

export interface DoctorHashState {
  contractsCompleted: number;
  totalGramsSupplied: number;
  totalHeatRelieved: number;
  totalDiscountedLTC: number;
  freeClinicUnlocked: boolean;
  activeContracts: DoctorHashContract[];
}

export interface TashaMiningState {
  tier: 0 | 1 | 2 | 3 | 4;
  totalInvestedLTC: number;
  lifetimeEarnedLTC: number;
  lastPayoutDay: number;
  gridSpilloverLTC: number;
}

export interface StoryChapterDef {
  id: string;
  roman: string;
  title: string;
  subtitle: string;
  summary: string;
  cultNote: string;
  minRebuildScore: number;
  minHitmenDefeated?: number;
}

export interface StoryDispatchDef {
  id: string;
  sender: string;
  tag: 'Cult Intercept' | 'Hometown Ally' | 'Street Intel';
  title: string;
  body: string;
  unlockChapterId: string;
  minHitmenDefeated?: number;
}

export interface ClinicRecoveryNotice {
  lostBagItems: number;
  locationLabel: string;
}

export interface LifetimeStats {
  totalGramsSold: number;
  totalLtcEarned: number;
  totalLtcSpent: number;
  plantsHarvested: number;
  batchesTrimmed: number;
  shotsFired: number;
  hitmenKilled: number;
  raidsSurvived: number;
  bribesPaidLTC: number;
  kidsEducated: number;
  patientsTreated: number;
  libraryCheckouts: number;
  parkVisitors: number;
  firesPrevented: number;
}

export interface StoryProgressState {
  introSeen: boolean;
  danteNotified?: boolean;
  danteMet?: boolean;
  unlockedChapterIds: string[];
  unreadChapterId: string | null;
  unlockedDispatchIds: string[];
  hitmenDefeated: number;
  clinicVisits: number;
  pendingClinicNotice: ClinicRecoveryNotice | null;
  lastHitmanAmbushDayFloat: number;
}

export interface GameState {
  version: number;
  day: number;
  dayProgress: number;
  simSpeed: 1 | 2;
  paused: boolean;
  activeZone: WorldZone;
  cityPos: { x: number; z: number };
  cityY?: number;
  interiorPos: { x: number; z: number };
  activeVenueId: string | null;
  venuePos: { x: number; z: number };
  venuePerkUsedDay: Record<string, number>;
  facilityTier: FacilityTierId;
  activeSiteId: GrowPropertyId | null;
  sites: Record<string, FacilitySiteState>;
  lastRentPaidDay: number;
  heat: number;
  playerHP: number;
  maxPlayerHP: number;
  outOfCombatSeconds: number;
  equippedWeaponId: WeaponId | null;
  ownedWeapons: WeaponId[];
  weaponAmmo: Record<CaliberId, number>;
  policeStanding: number;
  retainerPaidUntilDay: number;
  story: StoryProgressState;
  stats: LifetimeStats;
  selectedTool: GrowTool;
  selectedSeed: StrainId;
  appearance: CharacterAppearance;
  growSlots: GrowSlot[];
  upgrades: FacilityUpgrades;
  inventory: Inventory;
  bag: BagSlot[];
  processingBatches: ProcessingBatch[];
  employees: HiredEmployee[];
  activeOrders: ActiveOrder[];
  distributorTrust: Record<string, number>;
  messages: Record<string, ChatMessage[]>;
  balanceLTC: number;
  unconfirmedLTC: number;
  blockHeight: number;
  receiveAddresses: string[];
  utxos: UTXO[];
  transactions: ElectrumTx[];
  economySectors: Record<EconomySectorId, EconomySector>;
  rippleLog: RippleEvent[];
  streetDemandMultiplier: number;
  pnl: PnLSummary;
  ownedBusinesses: Record<CityBusinessId, OwnedBusinessState>;
  cityUpgrades: Record<CityUpgradeId, boolean>;
  civicLevels: Record<CityUpgradeId, number>;
  buildingUpgrades: Record<string, number>;
  districtTasks: DistrictTasksState;
  doctorHash?: DoctorHashState;
  tashaMining?: TashaMiningState;
  copBribes: Record<string, number>;
  supplyPreferences: SupplyPreferences;
  citizens: CitizenProfile[];
  citizenTransactions: CitizenTransaction[];
  raid: RaidState;
  isArrested: boolean;
  arrestReason: string;
  lastSavedLabel: string | null;
}

export interface SaveSlot {
  id: string;
  name: string;
  savedAt: string;
  day: number;
  facilityTier: FacilityTierId;
  balanceLTC: number;
  heat: number;
  state: GameState;
  source?: 'local' | 'cloud' | 'synced';
}

export interface NearbyPrompt {
  type:
    | 'enter_facility'
    | 'exit_facility'
    | 'enter_venue'
    | 'exit_venue'
    | 'venue_perk'
    | 'venue_upgrade'
    | 'grow_slot'
    | 'processing'
    | 'office_pc'
    | 'distributor'
    | 'city_business'
    | 'civic_lot'
    | 'building_renovation'
    | 'arms_dealer'
    | 'police_cop'
    | 'doctor_hash'
    | 'tasha_mining';
  id: string | number;
  actionText: string;
  subText?: string;
  hovered?: boolean;
  inReach?: boolean;
  distanceMeters?: number;
}

export interface RadarSnapshot {
  zone: WorldZone;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  copSuspicion: number;
  cops: Array<{
    id: string;
    x: number;
    z: number;
    yaw: number;
    bribed: boolean;
    alerted?: boolean;
  }>;
  hitmen?: Array<{
    id: string;
    x: number;
    z: number;
    hp: number;
    maxHp: number;
  }>;
}
