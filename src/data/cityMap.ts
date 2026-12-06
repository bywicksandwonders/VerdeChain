import {
  CityBusinessId,
  CityUpgradeId,
  FacilityTierId,
  GrowPropertyId,
  PropertyKind,
  SignStyle,
} from '../types/game';

export type BuildingArchStyle =
  | 'duplex_porch'
  | 'storefront_awning'
  | 'storefront_glass'
  | 'tenement_fire_escape'
  | 'garage_bay'
  | 'club_marquee'
  | 'retro_diner'
  | 'industrial_sawtooth'
  | 'clocktower_gable'
  | 'cinema_marquee'
  | 'apothecary_gable'
  | 'civic_columns'
  | 'brownstone_stoop'
  | 'bunker_concrete'
  | 'modern_office';

export interface CityBuilding {
  id: string;
  name: string;
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color: string;
  upgradedColor?: string;
  roofColor: string;
  accentColor?: string;
  slumStyle?: 'brick' | 'tin' | 'concrete';
  archStyle: BuildingArchStyle;
  signText: string;
  signSubtext?: string;
  signBg?: string;
  signFg?: string;
  signStyle?: SignStyle;
  isMidtownUv?: boolean;
  signFacing?: 'north' | 'south' | 'east' | 'west';
}

export interface AABBBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface FacilityPortal {
  propertyId: GrowPropertyId;
  tierId: FacilityTierId;
  kind: PropertyKind;
  x: number;
  y: number;
  z: number;
  spawnOutX: number;
  spawnOutY: number;
  spawnOutZ: number;
  facing: number;
  buildingId: string;
}

export interface SubwayStationDef {
  id: string;
  propertyId: GrowPropertyId;
  label: string;
  sublabel: string;
  x: number;
  z: number;
  w: number;
  d: number;
  /** 'south' means open stair head at North edge descending South; 'north' means head at South descending North */
  descendDir: 'south' | 'north';
  floorY: number;
  accentColor: string;
}

export interface ElevatedDeckSurface {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Constant Y if flat deck, otherwise linear ramp between startY and endY */
  y: number;
  rampAxis?: 'x' | 'z';
  rampMinCoord?: number;
  rampMaxCoord?: number;
  rampStartY?: number;
  rampEndY?: number;
  minActiveY?: number;
  maxActiveY?: number;
  /** True when the slab rests directly on top of a building roof (uses flush anchors instead of full street columns) */
  isRooftopDeck?: boolean;
  /** Guardrail edges that are intentionally open (e.g. facing a building wall or stair throat) */
  openEdges?: Array<'north' | 'south' | 'east' | 'west'>;
  /** Optional gap along a rail edge where a stair flight connects */
  railGaps?: Array<{ edge: 'north' | 'south' | 'east' | 'west'; min: number; max: number }>;
}

export interface ChainLinkFenceSegment {
  id: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  height?: number;
}

export interface SpecialNpcSpot {
  id: string;
  name: string;
  title: string;
  x: number;
  z: number;
  y: number;
  facing: number;
  accentColor: string;
}

export interface DistributorSpot {
  distributorId: string;
  x: number;
  z: number;
  facing: number;
  shirtColor: string;
  spotName: string;
}

export interface PolicePatrolRoute {
  id: string;
  speed: number;
  waypoints: Array<{ x: number; z: number }>;
}

export interface CityBusinessSpot {
  businessId: CityBusinessId;
  x: number;
  z: number;
  y?: number;
  facadeX: number;
  facadeZ: number;
  facing: number;
  accentColor: string;
}

export interface CivicSlumLot {
  upgradeId: CityUpgradeId;
  name: string;
  slumName: string;
  x: number;
  z: number;
  w: number;
  d: number;
  facing: number;
  hasCollider: boolean;
}

export interface CitySectorDef {
  id: string;
  name: string;
  code: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  color: string;
  vibe: string;
}

export interface BuildingRenovationSpot {
  buildingId: string;
  x: number;
  z: number;
  facadeX: number;
  facadeZ: number;
  facing: number;
}

export interface CivicLotSpot {
  upgradeId: CityUpgradeId;
  x: number;
  z: number;
  facing: number;
}

export interface RooftopStructureSpec {
  id: string;
  venueId: string;
  buildingId: string;
  title: string;
  subtitle: string;
  deckY: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  doorX: number;
  doorZ: number;
  doorFacing: number;
  accentColor: string;
  roofTone: string;
  wallTone: string;
  signStyle?: SignStyle;
  style: 'conservatory' | 'studio' | 'apothecary' | 'skyexchange' | 'nodehouse';
}

export interface CityColliderState {
  civicLevels?: Partial<Record<CityUpgradeId, number>>;
  cityUpgrades?: Partial<Record<CityUpgradeId, boolean>>;
  ownedBusinesses?: Partial<Record<CityBusinessId, { level: number }>>;
  tashaMining?: { tier: number };
}

export const CITY_BOUNDS = {
  minX: -48,
  maxX: 48,
  minZ: -38,
  maxZ: 38,
};

export const CITY_STREETS = {
  nsAvenues: [-14, 14] as readonly number[],
  nsWidth: 7,
  ewBoulevards: [0] as readonly number[],
  ewWidth: 8,
};

export const CITY_BUILDINGS: CityBuilding[] = [
  // ============================================
  // BLOCK 1 — WESTSIDE SLUMS (SW: x -48..-17.5, z 4..38)
  // ============================================
  {
    id: 'b_home_1',
    name: '208 Maple Rowhouse',
    x: -45.2,
    z: 32.2,
    w: 5.0,
    h: 7.4,
    d: 5.8,
    color: '#2b2427',
    upgradedColor: '#3d3338',
    roofColor: '#12151f',
    accentColor: '#5cf2e8',
    slumStyle: 'brick',
    archStyle: 'brownstone_stoop',
    signText: '208 MAPLE ROWHOUSE',
    signSubtext: 'EST. 1964 · FAMILY RESIDENCE',
    signBg: '#2e1f17',
    signFg: '#f5e6d3',
    signStyle: 'wood',
    signFacing: 'north',
  },
  {
    id: 'b_sw_1',
    name: '214 Oak Duplex',
    x: -24.3,
    z: 10.7,
    w: 6.6,
    h: 7.4,
    d: 5.6,
    color: '#26272e',
    upgradedColor: '#3a3c47',
    roofColor: '#12151f',
    accentColor: '#5cf2e8',
    slumStyle: 'brick',
    archStyle: 'duplex_porch',
    signText: '214 OAK DUPLEX',
    signSubtext: 'APARTMENTS A & B',
    signBg: '#2b211a',
    signFg: '#f3e8d2',
    signStyle: 'wood',
    signFacing: 'north',
  },
  {
    id: 'b_sw_2',
    name: 'West Corner Bodega',
    x: -31.8,
    z: 10.7,
    w: 5.8,
    h: 6.4,
    d: 5.6,
    color: '#282429',
    upgradedColor: '#3b343d',
    roofColor: '#11141e',
    accentColor: '#d966ff',
    slumStyle: 'brick',
    archStyle: 'storefront_awning',
    signText: 'WEST CORNER BODEGA',
    signSubtext: 'DELI · COFFEE · OPEN 24H',
    signBg: '#2b1912',
    signFg: '#fde68a',
    signStyle: 'awning',
    signFacing: 'north',
  },
  {
    id: 'b_sw_3',
    name: 'Suds & Spin Laundromat',
    x: -39.4,
    z: 10.7,
    w: 6.2,
    h: 6.1,
    d: 5.6,
    color: '#222834',
    upgradedColor: '#323c4e',
    roofColor: '#101521',
    accentColor: '#5cf2e8',
    slumStyle: 'concrete',
    archStyle: 'storefront_glass',
    signText: 'SUDS & SPIN LAUNDROMAT',
    signSubtext: 'WASH · DRY · FOLD',
    signBg: '#182433',
    signFg: '#e0f2fe',
    signStyle: 'metal',
    signFacing: 'north',
  },
  {
    id: 'b_sw_4',
    name: 'Westgate Arms Tenement',
    x: -43.6,
    z: 20.8,
    w: 6.4,
    h: 18.5,
    d: 7.2,
    color: '#212229',
    upgradedColor: '#323440',
    roofColor: '#0f121a',
    accentColor: '#d966ff',
    slumStyle: 'brick',
    archStyle: 'tenement_fire_escape',
    signText: 'WESTGATE ARMS',
    signSubtext: 'RESIDENTIAL TOWER #4',
    signBg: '#1c1917',
    signFg: '#fef3c7',
    signStyle: 'brass',
    signFacing: 'east',
  },
  {
    id: 'b_sw_5',
    name: 'Canal Horizon Towers',
    x: -24.2,
    z: 33.4,
    w: 6.8,
    h: 21.5,
    d: 5.6,
    color: '#1b212d',
    upgradedColor: '#2a3345',
    roofColor: '#0e131d',
    accentColor: '#5cf2e8',
    slumStyle: 'concrete',
    archStyle: 'tenement_fire_escape',
    signText: 'CANAL NET & CYBER CAFE',
    signSubtext: 'CANAL HORIZON TOWERS',
    signBg: '#090d16',
    signFg: '#5cf2e8',
    signStyle: 'uv_neon',
    signFacing: 'north',
  },

  // ============================================
  // BLOCK 2 — OLD FOUNDRY ROW (NW: x -48..-17.5, z -38..-4)
  // ============================================
  {
    id: 'b_nw_1',
    name: 'Kowalski Auto & Hardware',
    x: -23.0,
    z: -10.7,
    w: 6.4,
    h: 6.5,
    d: 5.6,
    color: '#222630',
    upgradedColor: '#333948',
    roofColor: '#10141c',
    accentColor: '#5cf2e8',
    slumStyle: 'tin',
    archStyle: 'garage_bay',
    signText: 'KOWALSKI AUTO & HARDWARE',
    signSubtext: 'TIRES · HARDWARE · BRAKES',
    signBg: '#27292e',
    signFg: '#fed7aa',
    signStyle: 'metal',
    signFacing: 'south',
  },
  {
    id: 'b_nw_2',
    name: 'Vespera Espresso & Lounge',
    x: -31.6,
    z: -10.8,
    w: 8.4,
    h: 8.6,
    d: 5.8,
    color: '#1b1929',
    upgradedColor: '#28253d',
    roofColor: '#0d0f1a',
    accentColor: '#d966ff',
    slumStyle: 'brick',
    archStyle: 'club_marquee',
    signText: 'VESPERA ESPRESSO & LOUNGE',
    signSubtext: 'COCKTAILS · JAZZ · LATE NIGHT',
    signBg: '#090d16',
    signFg: '#f5d0fe',
    signStyle: 'uv_neon',
    signFacing: 'south',
  },
  {
    id: 'b_nw_3',
    name: 'Midnight Counter Diner',
    x: -22.2,
    z: -20.5,
    w: 6.2,
    h: 6.2,
    d: 5.8,
    color: '#262128',
    upgradedColor: '#39313d',
    roofColor: '#12131d',
    accentColor: '#d966ff',
    slumStyle: 'tin',
    archStyle: 'retro_diner',
    signText: 'MIDNIGHT COUNTER DINER',
    signSubtext: 'GRILL · PIE · ESPRESSO',
    signBg: '#331620',
    signFg: '#ffe4e6',
    signStyle: 'awning',
    signFacing: 'east',
  },
  {
    id: 'b_nw_4',
    name: 'Foundry Lofts Building',
    x: -42.6,
    z: -19.2,
    w: 6.6,
    h: 19.5,
    d: 7.0,
    color: '#20232b',
    upgradedColor: '#303542',
    roofColor: '#0f1219',
    accentColor: '#5cf2e8',
    slumStyle: 'concrete',
    archStyle: 'tenement_fire_escape',
    signText: 'FOUNDRY LOFTS',
    signSubtext: '904 WEST FOUNDRY ROW',
    signBg: '#1e2430',
    signFg: '#e2e8f0',
    signStyle: 'metal',
    signFacing: 'east',
  },
  {
    id: 'b_nw_5',
    name: 'Old Foundry Printing Press',
    x: -41.6,
    z: -10.5,
    w: 6.6,
    h: 7.6,
    d: 5.4,
    color: '#272326',
    upgradedColor: '#3a3439',
    roofColor: '#12141e',
    accentColor: '#5cf2e8',
    slumStyle: 'brick',
    archStyle: 'industrial_sawtooth',
    signText: 'OLD FOUNDRY PRINTING PRESS',
    signSubtext: 'COMMERCIAL PRINT & BINDERY',
    signBg: '#231e18',
    signFg: '#fde68a',
    signStyle: 'brass',
    signFacing: 'south',
  },
  {
    id: 'b_nw_6',
    name: 'Foundry Stacked Lofts',
    x: -21.2,
    z: -31.8,
    w: 5.6,
    h: 15.0,
    d: 6.4,
    color: '#22242d',
    upgradedColor: '#333645',
    roofColor: '#10131c',
    accentColor: '#5cf2e8',
    slumStyle: 'brick',
    archStyle: 'tenement_fire_escape',
    signText: 'FOUNDRY STACKED LOFTS',
    signSubtext: 'BRICKWORKS LOFTS · 412 W',
    signBg: '#1c2432',
    signFg: '#cbd5e1',
    signStyle: 'metal',
    signFacing: 'south',
  },
  {
    id: 'b_nw_7',
    name: 'Foundry Skyline Lofts',
    x: -43.2,
    z: -31.6,
    w: 6.0,
    h: 22.5,
    d: 6.2,
    color: '#21222a',
    upgradedColor: '#323540',
    roofColor: '#101219',
    accentColor: '#d966ff',
    slumStyle: 'brick',
    archStyle: 'tenement_fire_escape',
    signText: 'FOUNDRY INDUSTRIAL HARDWARE',
    signSubtext: 'TOOLS · LUMBER · BALLASTS',
    signBg: '#262320',
    signFg: '#fed7aa',
    signStyle: 'metal',
    signFacing: 'east',
  },

  // ============================================
  // BLOCK 3 — MIDTOWN ARCADE (CS: x -10.5..10.5, z 4..38) — FULL ULTRA VIOLET PLAZA
  // ============================================
  {
    id: 'b_cs_1',
    name: 'Wax & Decks Vinyl Shop',
    x: -5.2,
    z: 10.7,
    w: 6.0,
    h: 6.6,
    d: 5.6,
    color: '#121521',
    upgradedColor: '#1b2033',
    roofColor: '#0b0e17',
    accentColor: '#d966ff',
    isMidtownUv: true,
    slumStyle: 'concrete',
    archStyle: 'storefront_awning',
    signText: 'WAX & DECKS VINYL SHOP',
    signSubtext: 'VINYL · SYNTHS · SKATE',
    signBg: '#090d16',
    signFg: '#5cf2e8',
    signStyle: 'uv_neon',
    signFacing: 'north',
  },
  {
    id: 'b_cs_2',
    name: 'Midtown Clock & Pawn',
    x: 3.8,
    z: 10.7,
    w: 6.6,
    h: 8.4,
    d: 5.6,
    color: '#151824',
    upgradedColor: '#202538',
    roofColor: '#0c0f18',
    accentColor: '#5cf2e8',
    isMidtownUv: true,
    slumStyle: 'concrete',
    archStyle: 'clocktower_gable',
    signText: 'MIDTOWN CLOCK & PAWN',
    signSubtext: 'WATCH REPAIR · ESTATE',
    signBg: '#231c12',
    signFg: '#fde68a',
    signStyle: 'brass',
    signFacing: 'north',
  },
  {
    id: 'b_cs_3',
    name: 'Starlight Twin Cinema',
    x: 0.0,
    z: 30.2,
    w: 12.6,
    h: 9.6,
    d: 7.0,
    color: '#111420',
    upgradedColor: '#1a2033',
    roofColor: '#0a0d16',
    accentColor: '#d966ff',
    isMidtownUv: true,
    slumStyle: 'concrete',
    archStyle: 'cinema_marquee',
    signText: 'STARLIGHT TWIN CINEMA',
    signSubtext: 'DOUBLE FEATURE · 35MM',
    signBg: '#090d16',
    signFg: '#d966ff',
    signStyle: 'uv_neon',
    signFacing: 'north',
  },

  // ============================================
  // BLOCK 4 — CIVIC SQUARE (CN: x -10.5..10.5, z -38..-4) — FULL ULTRA VIOLET PLAZA
  // ============================================
  {
    id: 'b_cn_1',
    name: 'Northside Apothecary',
    x: -4.8,
    z: -10.7,
    w: 6.2,
    h: 6.8,
    d: 5.6,
    color: '#121822',
    upgradedColor: '#1c2636',
    roofColor: '#0b0f18',
    accentColor: '#5cf2e8',
    isMidtownUv: true,
    slumStyle: 'concrete',
    archStyle: 'apothecary_gable',
    signText: 'NORTHSIDE APOTHECARY',
    signSubtext: 'HERBS · TONICS · COMPOUND',
    signBg: '#f1f5f9',
    signFg: '#0f172a',
    signStyle: 'clinic',
    signFacing: 'south',
  },
  {
    id: 'b_cn_2',
    name: 'Local Union Hall #402',
    x: 4.0,
    z: -10.7,
    w: 7.0,
    h: 8.4,
    d: 5.6,
    color: '#141926',
    upgradedColor: '#1f283b',
    roofColor: '#0c101a',
    accentColor: '#5cf2e8',
    isMidtownUv: true,
    slumStyle: 'concrete',
    archStyle: 'civic_columns',
    signText: 'LOCAL UNION HALL #402',
    signSubtext: 'TRADES · LABOR COUNCIL',
    signBg: '#1c1f29',
    signFg: '#fde68a',
    signStyle: 'brass',
    signFacing: 'south',
  },
  {
    id: 'b_cn_3',
    name: 'St. Jude Terrace',
    x: -3.6,
    z: -22.4,
    w: 9.2,
    h: 15.8,
    d: 6.0,
    color: '#171824',
    upgradedColor: '#25273a',
    roofColor: '#0d0e17',
    accentColor: '#d966ff',
    isMidtownUv: true,
    slumStyle: 'concrete',
    archStyle: 'brownstone_stoop',
    signText: 'ST. JUDE TERRACE',
    signSubtext: 'MID-RISE BROWNSTONES',
    signBg: '#241a14',
    signFg: '#fde68a',
    signStyle: 'brass',
    signFacing: 'west',
  },
  {
    id: 'b_cn_4',
    name: 'Copper Kettle Roastery',
    x: 5.5,
    z: -22.4,
    w: 6.0,
    h: 7.2,
    d: 6.0,
    color: '#141723',
    upgradedColor: '#20263a',
    roofColor: '#0b0e18',
    accentColor: '#d966ff',
    isMidtownUv: true,
    slumStyle: 'concrete',
    archStyle: 'storefront_awning',
    signText: 'COPPER KETTLE ROASTERY',
    signSubtext: 'ROASTERY & COLD BREW',
    signBg: '#2b1b12',
    signFg: '#fef3c7',
    signStyle: 'awning',
    signFacing: 'south',
  },
  {
    id: 'b_cn_5',
    name: 'Midtown Business Center',
    x: -0.5,
    z: -32.2,
    w: 9.4,
    h: 14.5,
    d: 5.8,
    color: '#111623',
    upgradedColor: '#1b2438',
    roofColor: '#0a0e18',
    accentColor: '#5cf2e8',
    isMidtownUv: true,
    slumStyle: 'concrete',
    archStyle: 'modern_office',
    signText: 'MIDTOWN BUSINESS CENTER',
    signSubtext: 'COMMERCE & SKYLINE LOFTS',
    signBg: '#090d16',
    signFg: '#5cf2e8',
    signStyle: 'uv_neon',
    signFacing: 'south',
  },

  // ============================================
  // BLOCK 5 — HARBOR FREIGHT DISTRICT (NE: x 17.5..48, z -38..-4)
  // ============================================
  {
    id: 'b_ne_1',
    name: 'Eastside Logistics Warehouse',
    x: 23.5,
    z: -10.8,
    w: 8.6,
    h: 9.6,
    d: 6.0,
    color: '#202630',
    upgradedColor: '#303948',
    roofColor: '#10151d',
    accentColor: '#5cf2e8',
    slumStyle: 'tin',
    archStyle: 'industrial_sawtooth',
    signText: 'EASTSIDE LOGISTICS WAREHOUSE',
    signSubtext: 'BAY 03 · COLD FREIGHT',
    signBg: '#1b2536',
    signFg: '#e2e8f0',
    signStyle: 'metal',
    signFacing: 'south',
  },
  {
    id: 'b_ne_2',
    name: 'Harbor Freight & Courier',
    x: 33.5,
    z: -10.8,
    w: 7.6,
    h: 7.5,
    d: 6.0,
    color: '#212834',
    upgradedColor: '#313c4e',
    roofColor: '#101620',
    accentColor: '#5cf2e8',
    slumStyle: 'concrete',
    archStyle: 'garage_bay',
    signText: 'HARBOR FREIGHT & COURIER',
    signSubtext: 'PARCEL & VAN DISPATCH',
    signBg: '#162838',
    signFg: '#e0f2fe',
    signStyle: 'metal',
    signFacing: 'south',
  },
  {
    id: 'b_ne_3',
    name: 'Pier 7 Customs Annex',
    x: 42.8,
    z: -19.8,
    w: 6.4,
    h: 8.2,
    d: 7.0,
    color: '#222731',
    upgradedColor: '#333b4a',
    roofColor: '#11151d',
    accentColor: '#5cf2e8',
    slumStyle: 'tin',
    archStyle: 'industrial_sawtooth',
    signText: 'PIER 7 CUSTOMS ANNEX',
    signSubtext: 'MANIFESTS & BONDED BAY',
    signBg: '#1e293b',
    signFg: '#cbd5e1',
    signStyle: 'metal',
    signFacing: 'west',
  },
  {
    id: 'b_ne_4',
    name: 'Harbor View High-Rise',
    x: 21.4,
    z: -31.6,
    w: 6.0,
    h: 23.5,
    d: 6.0,
    color: '#1c222d',
    upgradedColor: '#2a3345',
    roofColor: '#0e1219',
    accentColor: '#d966ff',
    slumStyle: 'concrete',
    archStyle: 'tenement_fire_escape',
    signText: 'HARBOR VIEW HIGH-RISE',
    signSubtext: 'WATERFRONT RESIDENCES',
    signBg: '#181c24',
    signFg: '#fde68a',
    signStyle: 'brass',
    signFacing: 'south',
  },

  // ============================================
  // BLOCK 6 — EASTSIDE COMMONS (SE: x 17.5..48, z 4..38)
  // ============================================
  {
    id: 'b_se_1',
    name: 'Apex Cold-Storage',
    x: 23.4,
    z: 10.8,
    w: 8.2,
    h: 8.8,
    d: 6.0,
    color: '#202630',
    upgradedColor: '#2f3847',
    roofColor: '#10141c',
    accentColor: '#5cf2e8',
    slumStyle: 'concrete',
    archStyle: 'bunker_concrete',
    signText: 'APEX COLD-STORAGE',
    signSubtext: 'REFRIGERATED FREIGHT · BAY 01',
    signBg: '#16202e',
    signFg: '#e2e8f0',
    signStyle: 'metal',
    signFacing: 'north',
  },
  {
    id: 'b_se_2',
    name: 'Eastside Wellness & Bakery',
    x: 33.0,
    z: 10.8,
    w: 7.2,
    h: 7.2,
    d: 5.8,
    color: '#292427',
    upgradedColor: '#3c3438',
    roofColor: '#13141c',
    accentColor: '#5cf2e8',
    slumStyle: 'brick',
    archStyle: 'storefront_awning',
    signText: 'EASTSIDE WELLNESS & BAKERY',
    signSubtext: 'SOURDOUGH & WELLNESS',
    signBg: '#241e18',
    signFg: '#fef3c7',
    signStyle: 'awning',
    signFacing: 'north',
  },
  {
    id: 'b_se_3',
    name: 'Canal Boiler Works',
    x: 42.6,
    z: 12.6,
    w: 6.4,
    h: 9.0,
    d: 7.4,
    color: '#242327',
    upgradedColor: '#36353b',
    roofColor: '#111218',
    accentColor: '#d966ff',
    slumStyle: 'brick',
    archStyle: 'industrial_sawtooth',
    signText: 'CANAL BOILER WORKS',
    signSubtext: 'STEAM & IRON FABRICATION',
    signBg: '#272422',
    signFg: '#fed7aa',
    signStyle: 'metal',
    signFacing: 'west',
  },
  {
    id: 'b_se_4',
    name: 'Commons Crest Tower',
    x: 38.8,
    z: 33.4,
    w: 7.2,
    h: 22.0,
    d: 5.8,
    color: '#222129',
    upgradedColor: '#33313d',
    roofColor: '#11121a',
    accentColor: '#d966ff',
    slumStyle: 'brick',
    archStyle: 'tenement_fire_escape',
    signText: 'CRESTVIEW URBAN BISTRO',
    signSubtext: 'COMMONS CREST TOWER',
    signBg: '#2c171b',
    signFg: '#fde68a',
    signStyle: 'awning',
    signFacing: 'north',
  },
];

export const CIVIC_SLUM_LOTS: CivicSlumLot[] = [
  {
    upgradeId: 'greenwayPark',
    name: 'Greenway Community Park',
    slumName: 'SW Neglected Park Lot',
    x: -25.0,
    z: 22.8,
    w: 10.6,
    d: 8.4,
    facing: 0,
    hasCollider: false,
  },
  {
    upgradeId: 'newApartments',
    name: 'Riverview Modern Apartments',
    slumName: 'SW Tin Shanties & Tenements',
    x: -36.5,
    z: 30.0,
    w: 9.8,
    d: 8.2,
    facing: 0,
    hasCollider: true,
  },
  {
    upgradeId: 'publicLibrary',
    name: 'Carnegie Public Library',
    slumName: 'Midtown Boarded Reading Hall',
    x: 0.0,
    z: 19.6,
    w: 11.0,
    d: 7.4,
    facing: Math.PI / 2,
    hasCollider: true,
  },
  {
    upgradeId: 'publicSchool',
    name: 'Eastside Public School',
    slumName: 'NW Boarded Graffiti Ruin',
    x: -31.8,
    z: -26.8,
    w: 12.0,
    d: 8.6,
    facing: 0,
    hasCollider: true,
  },
  {
    upgradeId: 'policeStation',
    name: 'Metro Community Precinct',
    slumName: 'NE Barricaded Alley Outpost',
    x: 30.8,
    z: -25.4,
    w: 11.4,
    d: 8.8,
    facing: 0,
    hasCollider: true,
  },
  {
    upgradeId: 'fireStation',
    name: 'District Fire Station #4',
    slumName: 'SE Rusted Tin Chop-Shop',
    x: 25.8,
    z: 24.4,
    w: 8.8,
    d: 7.6,
    facing: 0,
    hasCollider: true,
  },
  {
    upgradeId: 'communityHospital',
    name: 'Mercy Neighborhood Hospital',
    slumName: 'SE Condemned Industrial Lot',
    x: 38.8,
    z: 24.4,
    w: 9.8,
    d: 8.8,
    facing: 0,
    hasCollider: true,
  },
];

export const SUBWAY_STATIONS: SubwayStationDef[] = [
  {
    id: 'subway_west',
    propertyId: 'prop_canal_subway',
    label: 'WESTSIDE METRO',
    sublabel: 'ABANDONED LINE A',
    x: -34.8,
    z: 19.6,
    w: 4.4,
    d: 6.4,
    descendDir: 'south',
    floorY: -1.65,
    accentColor: '#34d399',
  },
  {
    id: 'subway_commons',
    propertyId: 'prop_metro_depot',
    label: 'COMMONS DEPOT',
    sublabel: 'SUB-RAIL PLATFORM',
    x: 24.5,
    z: 33.4,
    w: 4.4,
    d: 6.4,
    descendDir: 'south',
    floorY: -1.65,
    accentColor: '#38bdf8',
  },
  {
    id: 'subway_harbor',
    propertyId: 'prop_subrail_vault',
    label: 'HARBOR SUB-RAIL',
    sublabel: 'DEEP SWITCH VAULT',
    x: 42.5,
    z: -31.2,
    w: 4.4,
    d: 6.4,
    descendDir: 'north',
    floorY: -1.65,
    accentColor: '#22d3ee',
  },
];

export function subtractRailGaps(
  start: number,
  end: number,
  gaps: Array<{ min: number; max: number }>
): Array<[number, number]> {
  let segs: Array<[number, number]> = [[start, end]];
  for (const g of gaps) {
    const next: Array<[number, number]> = [];
    for (const [a, b] of segs) {
      if (g.max <= a || g.min >= b) {
        next.push([a, b]);
      } else {
        if (g.min > a + 0.12) next.push([a, g.min]);
        if (g.max < b - 0.12) next.push([g.max, b]);
      }
    }
    segs = next;
  }
  return segs;
}

export const ELEVATED_DECK_SURFACES: ElevatedDeckSurface[] = [
  // 1. Foundry Stacked Lofts (b_nw_6): East-to-West stair + full guarded top landing + 2F South balcony
  {
    id: 'b_nw_6_stair',
    minX: -22.6,
    maxX: -18.2,
    minZ: -26.8,
    maxZ: -25.2,
    y: 0.09,
    rampAxis: 'x',
    rampMinCoord: -22.6,
    rampMaxCoord: -18.2,
    rampStartY: 3.15,
    rampEndY: 0.09,
    maxActiveY: 4.3,
  },
  {
    id: 'b_nw_6_top_landing',
    minX: -24.0,
    maxX: -22.6,
    minZ: -26.8,
    maxZ: -25.2,
    y: 3.15,
    minActiveY: 1.4,
    maxActiveY: 4.8,
    openEdges: ['north'],
    railGaps: [{ edge: 'east', min: -26.8, max: -25.2 }],
  },
  {
    id: 'b_nw_6_balcony',
    minX: -24.0,
    maxX: -18.4,
    minZ: -28.6,
    maxZ: -26.8,
    y: 3.15,
    minActiveY: 1.4,
    maxActiveY: 4.8,
    openEdges: ['north'],
    railGaps: [{ edge: 'south', min: -24.0, max: -22.6 }],
  },

  // 2. Midtown Business Center (b_cn_5): Ground->2F stair, guarded top landing, 2F balcony, 2F->3F stair, 3F terrace
  {
    id: 'b_cn_5_stair_2f',
    minX: -5.1,
    maxX: -0.6,
    minZ: -27.5,
    maxZ: -25.9,
    y: 0.09,
    rampAxis: 'x',
    rampMinCoord: -5.1,
    rampMaxCoord: -0.6,
    rampStartY: 0.09,
    rampEndY: 3.15,
    maxActiveY: 4.3,
  },
  {
    id: 'b_cn_5_landing_2f',
    minX: -0.6,
    maxX: 1.4,
    minZ: -27.5,
    maxZ: -25.9,
    y: 3.15,
    minActiveY: 1.4,
    maxActiveY: 4.8,
    openEdges: ['north'],
    railGaps: [{ edge: 'west', min: -27.5, max: -25.9 }],
  },
  {
    id: 'b_cn_5_balcony_2f',
    minX: -2.2,
    maxX: 5.75,
    minZ: -29.3,
    maxZ: -27.5,
    y: 3.15,
    minActiveY: 1.4,
    maxActiveY: 4.8,
    openEdges: ['north'],
    railGaps: [
      { edge: 'south', min: -0.6, max: 1.4 },
      { edge: 'north', min: 4.2, max: 5.75 },
    ],
  },
  {
    id: 'b_cn_5_stair_3f',
    minX: 4.2,
    maxX: 5.75,
    minZ: -32.6,
    maxZ: -29.1,
    y: 3.15,
    rampAxis: 'z',
    rampMinCoord: -32.6,
    rampMaxCoord: -29.1,
    rampStartY: 6.2,
    rampEndY: 3.15,
    minActiveY: 1.6,
    maxActiveY: 7.6,
  },
  {
    id: 'b_cn_5_terrace_3f',
    minX: 1.4,
    maxX: 5.75,
    minZ: -35.1,
    maxZ: -32.6,
    y: 6.2,
    minActiveY: 4.2,
    maxActiveY: 7.8,
    openEdges: ['west'],
    railGaps: [{ edge: 'south', min: 4.2, max: 5.75 }],
  },

  // 3. Canal Boiler Works (b_se_3): West alley stair + full guarded 2F catwalk landing flush against wall x=39.4
  {
    id: 'b_se_3_stair',
    minX: 37.75,
    maxX: 39.4,
    minZ: 7.2,
    maxZ: 11.9,
    y: 0.09,
    rampAxis: 'z',
    rampMinCoord: 7.2,
    rampMaxCoord: 11.9,
    rampStartY: 0.09,
    rampEndY: 3.15,
    maxActiveY: 4.3,
  },
  {
    id: 'b_se_3_catwalk',
    minX: 37.55,
    maxX: 39.4,
    minZ: 11.9,
    maxZ: 15.8,
    y: 3.15,
    minActiveY: 1.4,
    maxActiveY: 4.8,
    openEdges: ['east'],
    railGaps: [{ edge: 'north', min: 37.75, max: 39.4 }],
  },

  // 4. Rooftop #1 — West Corner Bodega Roof (b_sw_2, h=6.4 -> deck y=6.66) -> Oak Rooftop Hydro & Garden
  {
    id: 'b_sw_2_stair_1',
    minX: -33.2,
    maxX: -29.2,
    minZ: 14.8,
    maxZ: 16.05,
    y: 0.09,
    rampAxis: 'x',
    rampMinCoord: -33.2,
    rampMaxCoord: -29.2,
    rampStartY: 3.38,
    rampEndY: 0.09,
    maxActiveY: 4.2,
  },
  {
    id: 'b_sw_2_mid',
    minX: -34.7,
    maxX: -33.2,
    minZ: 13.5,
    maxZ: 16.05,
    y: 3.38,
    minActiveY: 1.6,
    maxActiveY: 4.8,
    railGaps: [{ edge: 'east', min: 13.5, max: 16.05 }],
  },
  {
    id: 'b_sw_2_stair_2',
    minX: -33.2,
    maxX: -30.3,
    minZ: 13.5,
    maxZ: 14.8,
    y: 3.38,
    rampAxis: 'x',
    rampMinCoord: -33.2,
    rampMaxCoord: -30.3,
    rampStartY: 3.38,
    rampEndY: 6.66,
    minActiveY: 1.8,
    maxActiveY: 7.9,
  },
  {
    id: 'b_sw_2_top_landing',
    minX: -30.3,
    maxX: -28.9,
    minZ: 13.5,
    maxZ: 14.8,
    y: 6.66,
    minActiveY: 4.9,
    maxActiveY: 8.4,
    openEdges: ['north'],
    railGaps: [{ edge: 'west', min: 13.5, max: 14.8 }],
  },
  {
    id: 'b_sw_2_roof',
    minX: -34.7,
    maxX: -28.9,
    minZ: 7.9,
    maxZ: 13.5,
    y: 6.66,
    minActiveY: 5.0,
    maxActiveY: 8.6,
    isRooftopDeck: true,
    railGaps: [{ edge: 'south', min: -30.3, max: -28.9 }],
  },

  // 5. Rooftop #2 — Wax & Decks Vinyl Shop Roof (b_cs_1, h=6.6 -> deck y=6.86) -> Vinyl & Sky Rooftop Lounge
  {
    id: 'b_cs_1_stair_1',
    minX: -6.7,
    maxX: -2.5,
    minZ: 14.68,
    maxZ: 15.85,
    y: 0.09,
    rampAxis: 'x',
    rampMinCoord: -6.7,
    rampMaxCoord: -2.5,
    rampStartY: 3.48,
    rampEndY: 0.09,
    maxActiveY: 4.2,
  },
  {
    id: 'b_cs_1_mid',
    minX: -8.2,
    maxX: -6.7,
    minZ: 13.5,
    maxZ: 15.85,
    y: 3.48,
    minActiveY: 1.6,
    maxActiveY: 4.9,
    railGaps: [{ edge: 'east', min: 13.5, max: 15.85 }],
  },
  {
    id: 'b_cs_1_stair_2',
    minX: -6.7,
    maxX: -3.7,
    minZ: 13.5,
    maxZ: 14.68,
    y: 3.48,
    rampAxis: 'x',
    rampMinCoord: -6.7,
    rampMaxCoord: -3.7,
    rampStartY: 3.48,
    rampEndY: 6.86,
    minActiveY: 1.9,
    maxActiveY: 8.1,
  },
  {
    id: 'b_cs_1_top_landing',
    minX: -3.7,
    maxX: -2.2,
    minZ: 13.5,
    maxZ: 14.68,
    y: 6.86,
    minActiveY: 5.1,
    maxActiveY: 8.6,
    openEdges: ['north'],
    railGaps: [{ edge: 'west', min: 13.5, max: 14.68 }],
  },
  {
    id: 'b_cs_1_roof',
    minX: -8.2,
    maxX: -2.2,
    minZ: 7.9,
    maxZ: 13.5,
    y: 6.86,
    minActiveY: 5.2,
    maxActiveY: 8.8,
    isRooftopDeck: true,
    railGaps: [{ edge: 'south', min: -3.7, max: -2.2 }],
  },

  // 6. Rooftop #3 — Eastside Wellness Roof (b_se_2, h=7.2 -> deck y=7.46) -> Commons Rooftop Apothecary
  {
    id: 'b_se_2_stair_1',
    minX: 31.0,
    maxX: 36.2,
    minZ: 14.95,
    maxZ: 16.2,
    y: 0.09,
    rampAxis: 'x',
    rampMinCoord: 31.0,
    rampMaxCoord: 36.2,
    rampStartY: 3.78,
    rampEndY: 0.09,
    maxActiveY: 4.5,
  },
  {
    id: 'b_se_2_mid',
    minX: 29.4,
    maxX: 31.0,
    minZ: 13.7,
    maxZ: 16.2,
    y: 3.78,
    minActiveY: 1.9,
    maxActiveY: 5.2,
    railGaps: [{ edge: 'east', min: 13.7, max: 16.2 }],
  },
  {
    id: 'b_se_2_stair_2',
    minX: 31.0,
    maxX: 35.0,
    minZ: 13.7,
    maxZ: 14.95,
    y: 3.78,
    rampAxis: 'x',
    rampMinCoord: 31.0,
    rampMaxCoord: 35.0,
    rampStartY: 3.78,
    rampEndY: 7.46,
    minActiveY: 2.1,
    maxActiveY: 8.7,
  },
  {
    id: 'b_se_2_top_landing',
    minX: 35.0,
    maxX: 36.6,
    minZ: 13.7,
    maxZ: 14.95,
    y: 7.46,
    minActiveY: 5.6,
    maxActiveY: 9.2,
    openEdges: ['north'],
    railGaps: [{ edge: 'west', min: 13.7, max: 14.95 }],
  },
  {
    id: 'b_se_2_roof',
    minX: 29.4,
    maxX: 36.6,
    minZ: 7.9,
    maxZ: 13.7,
    y: 7.46,
    minActiveY: 5.8,
    maxActiveY: 9.4,
    isRooftopDeck: true,
    railGaps: [{ edge: 'south', min: 35.0, max: 36.6 }],
  },

  // 7. Rooftop #4 — Copper Kettle Roof (b_cn_4, h=7.2 -> deck y=7.46) -> Copper Kettle Sky Terrace
  {
    id: 'b_cn_4_stair_1',
    minX: 2.7,
    maxX: 7.0,
    minZ: -27.4,
    maxZ: -26.4,
    y: 0.09,
    rampAxis: 'x',
    rampMinCoord: 2.7,
    rampMaxCoord: 7.0,
    rampStartY: 0.09,
    rampEndY: 3.78,
    maxActiveY: 4.6,
  },
  {
    id: 'b_cn_4_mid',
    minX: 7.0,
    maxX: 8.5,
    minZ: -27.4,
    maxZ: -25.4,
    y: 3.78,
    minActiveY: 1.9,
    maxActiveY: 5.2,
    railGaps: [{ edge: 'west', min: -27.4, max: -25.4 }],
  },
  {
    id: 'b_cn_4_stair_2',
    minX: 4.0,
    maxX: 7.0,
    minZ: -26.4,
    maxZ: -25.4,
    y: 3.78,
    rampAxis: 'x',
    rampMinCoord: 4.0,
    rampMaxCoord: 7.0,
    rampStartY: 7.46,
    rampEndY: 3.78,
    minActiveY: 2.1,
    maxActiveY: 8.7,
  },
  {
    id: 'b_cn_4_top_landing',
    minX: 2.5,
    maxX: 4.0,
    minZ: -26.4,
    maxZ: -25.4,
    y: 7.46,
    minActiveY: 5.6,
    maxActiveY: 9.2,
    openEdges: ['south'],
    railGaps: [{ edge: 'east', min: -26.4, max: -25.4 }],
  },
  {
    id: 'b_cn_4_roof',
    minX: 2.5,
    maxX: 8.5,
    minZ: -25.4,
    maxZ: -19.4,
    y: 7.46,
    minActiveY: 5.8,
    maxActiveY: 9.4,
    isRooftopDeck: true,
    railGaps: [{ edge: 'north', min: 2.5, max: 4.0 }],
  },

  // 8. Rooftop #5 — Old Foundry Printing Press Roof (b_nw_5, h=7.6 -> deck y=7.86) -> Tasha's Mining Array Roof
  {
    id: 'b_nw_5_stair_1',
    minX: -43.3,
    maxX: -38.8,
    minZ: -15.25,
    maxZ: -14.22,
    y: 0.09,
    rampAxis: 'x',
    rampMinCoord: -43.3,
    rampMaxCoord: -38.8,
    rampStartY: 3.98,
    rampEndY: 0.09,
    maxActiveY: 4.7,
  },
  {
    id: 'b_nw_5_mid',
    minX: -44.9,
    maxX: -43.3,
    minZ: -15.25,
    maxZ: -13.2,
    y: 3.98,
    minActiveY: 2.1,
    maxActiveY: 5.4,
    railGaps: [{ edge: 'east', min: -15.25, max: -13.2 }],
  },
  {
    id: 'b_nw_5_stair_2',
    minX: -43.3,
    maxX: -39.8,
    minZ: -14.22,
    maxZ: -13.2,
    y: 3.98,
    rampAxis: 'x',
    rampMinCoord: -43.3,
    rampMaxCoord: -39.8,
    rampStartY: 3.98,
    rampEndY: 7.86,
    minActiveY: 2.2,
    maxActiveY: 9.1,
  },
  {
    id: 'b_nw_5_top_landing',
    minX: -39.8,
    maxX: -38.3,
    minZ: -14.22,
    maxZ: -13.2,
    y: 7.86,
    minActiveY: 6.0,
    maxActiveY: 9.6,
    openEdges: ['south'],
    railGaps: [{ edge: 'west', min: -14.22, max: -13.2 }],
  },
  {
    id: 'b_nw_5_roof',
    minX: -44.9,
    maxX: -38.3,
    minZ: -13.2,
    maxZ: -7.8,
    y: 7.86,
    minActiveY: 6.1,
    maxActiveY: 9.8,
    isRooftopDeck: true,
    railGaps: [{ edge: 'north', min: -39.8, max: -38.3 }],
  },
];

export const SIDEWALK_BLOCKS: ReadonlyArray<AABBBox> = [
  { minX: -48.0, maxX: -17.5, minZ: 4.0, maxZ: 38.0 },
  { minX: -48.0, maxX: -17.5, minZ: -38.0, maxZ: -4.0 },
  { minX: -10.5, maxX: 10.5, minZ: 4.0, maxZ: 38.0 },
  { minX: -10.5, maxX: 10.5, minZ: -38.0, maxZ: -4.0 },
  { minX: 17.5, maxX: 48.0, minZ: -38.0, maxZ: -4.0 },
  { minX: 17.5, maxX: 48.0, minZ: 4.0, maxZ: 38.0 },
];

export function isPointOnSidewalk(x: number, z: number): boolean {
  for (const b of SIDEWALK_BLOCKS) {
    if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
      return true;
    }
  }
  return false;
}

export function getWalkableCarTopY(x: number, z: number, feetY: number): number | null {
  if (feetY < 0.45) return null;
  for (const car of PARKED_CAR_SPECS) {
    const dx = x - car.x;
    const dz = z - car.z;
    const cos = Math.cos(-car.rotY);
    const sin = Math.sin(-car.rotY);
    const lx = dx * cos + dz * sin;
    const lz = -dx * sin + dz * cos;
    const hw = 0.84;
    const hl = car.variant === 'van' ? 1.88 : 1.72;
    if (Math.abs(lx) > hw || Math.abs(lz) > hl) continue;

    let topY = 0.78;
    if (car.variant === 'van') {
      topY = lz <= 0.95 ? 1.59 : 0.78;
    } else if (car.variant === 'pickup') {
      topY = lz >= -0.25 && lz <= 0.96 ? 1.26 : 0.78;
    } else {
      topY = lz >= -0.98 && lz <= 0.78 ? 1.22 : 0.78;
    }
    if (feetY >= topY - 0.36) {
      return topY;
    }
  }
  return null;
}

export function getCityGroundElevation(
  x: number,
  z: number,
  currentY = 0.09,
  includeCarTops = false
): number {
  // 1. Check sunken subway pits & stairways
  for (const sub of SUBWAY_STATIONS) {
    const hw = sub.w / 2;
    const hd = sub.d / 2;
    if (x >= sub.x - hw && x <= sub.x + hw && z >= sub.z - hd && z <= sub.z + hd) {
      const zMin = sub.z - hd;
      const zMax = sub.z + hd;
      const stairLen = sub.d * 0.66;
      if (sub.descendDir === 'south') {
        const stairEndZ = zMin + stairLen;
        if (z <= stairEndZ) {
          const t = Math.max(0, Math.min(1, (z - zMin) / stairLen));
          return 0.09 + (sub.floorY - 0.09) * t;
        }
        return sub.floorY;
      } else {
        const stairStartZ = zMax - stairLen;
        if (z >= stairStartZ) {
          const t = Math.max(0, Math.min(1, (zMax - z) / stairLen));
          return 0.09 + (sub.floorY - 0.09) * t;
        }
        return sub.floorY;
      }
    }
  }

  // 2. Check elevated stacked stair flights & balconies
  let bestDeckY: number | null = null;
  let bestDelta = Infinity;
  for (const deck of ELEVATED_DECK_SURFACES) {
    if (x < deck.minX || x > deck.maxX || z < deck.minZ || z > deck.maxZ) continue;
    if (deck.minActiveY !== undefined && currentY < deck.minActiveY) continue;
    if (deck.maxActiveY !== undefined && currentY > deck.maxActiveY) continue;

    let surfY = deck.y;
    if (deck.rampAxis === 'x' && deck.rampMinCoord !== undefined && deck.rampMaxCoord !== undefined) {
      const t = Math.max(
        0,
        Math.min(1, (x - deck.rampMinCoord) / Math.max(0.01, deck.rampMaxCoord - deck.rampMinCoord))
      );
      surfY = (deck.rampStartY ?? 0.09) + ((deck.rampEndY ?? 3.15) - (deck.rampStartY ?? 0.09)) * t;
    } else if (
      deck.rampAxis === 'z' &&
      deck.rampMinCoord !== undefined &&
      deck.rampMaxCoord !== undefined
    ) {
      const t = Math.max(
        0,
        Math.min(1, (z - deck.rampMinCoord) / Math.max(0.01, deck.rampMaxCoord - deck.rampMinCoord))
      );
      surfY = (deck.rampStartY ?? 0.09) + ((deck.rampEndY ?? 3.15) - (deck.rampStartY ?? 0.09)) * t;
    }

    const delta = Math.abs(surfY - currentY);
    if (delta < 1.35 && delta < bestDelta) {
      bestDelta = delta;
      bestDeckY = surfY;
    }
  }

  if (bestDeckY !== null) {
    return bestDeckY;
  }

  // 3. Optional walkable parked vehicle roofs/hoods when airborne above chassis height
  if (includeCarTops) {
    const carTop = getWalkableCarTopY(x, z, currentY);
    if (carTop !== null) {
      return carTop;
    }
  }

  // 4. Sidewalk slab vs asphalt road elevation
  return isPointOnSidewalk(x, z) ? 0.09 : 0.02;
}

const SUBWAY_PARAPET_COLLIDERS: AABBBox[] = SUBWAY_STATIONS.flatMap((sub) => {
  const hw = sub.w / 2;
  const hd = sub.d / 2;
  const wallT = 0.28;
  const walls: AABBBox[] = [
    // West parapet
    { minX: sub.x - hw - wallT, maxX: sub.x - hw + 0.05, minZ: sub.z - hd, maxZ: sub.z + hd },
    // East parapet
    { minX: sub.x + hw - 0.05, maxX: sub.x + hw + wallT, minZ: sub.z - hd, maxZ: sub.z + hd },
  ];
  if (sub.descendDir === 'south') {
    // South back parapet (open North stair head)
    walls.push({
      minX: sub.x - hw - wallT,
      maxX: sub.x + hw + wallT,
      minZ: sub.z + hd - 0.05,
      maxZ: sub.z + hd + wallT,
    });
  } else {
    // North back parapet (open South stair head)
    walls.push({
      minX: sub.x - hw - wallT,
      maxX: sub.x + hw + wallT,
      minZ: sub.z - hd - wallT,
      maxZ: sub.z - hd + 0.05,
    });
  }
  return walls;
});

export interface ParkedCarSpec {
  x: number;
  z: number;
  rotY: number;
  paint: string;
  variant: 'sedan' | 'taxi' | 'van' | 'pickup';
}

export const PARKED_CAR_SPECS: ParkedCarSpec[] = [
  { x: -32.6, z: 3.35, rotY: Math.PI / 2, paint: '#b45309', variant: 'sedan' },
  { x: 29.5, z: -3.35, rotY: -Math.PI / 2, paint: '#334155', variant: 'van' },
  { x: -17.1, z: 20.5, rotY: 0, paint: '#7f1d1d', variant: 'pickup' },
  { x: 17.1, z: -18.5, rotY: Math.PI, paint: '#1e3a8a', variant: 'sedan' },
  { x: 6.2, z: 3.35, rotY: Math.PI / 2, paint: '#eab308', variant: 'taxi' },
  { x: -6.2, z: -3.35, rotY: -Math.PI / 2, paint: '#4c1d95', variant: 'sedan' },
  { x: -43.2, z: -3.35, rotY: Math.PI / 2, paint: '#0f766e', variant: 'pickup' },
  { x: 42.5, z: 3.35, rotY: -Math.PI / 2, paint: '#dc2626', variant: 'van' },
];

export const PARKED_CAR_COLLIDERS: AABBBox[] = PARKED_CAR_SPECS.map((car) => {
  const isEW = Math.abs(Math.sin(car.rotY)) > 0.7;
  const hw = isEW ? 1.85 : 0.92;
  const hd = isEW ? 0.92 : 1.85;
  return {
    minX: car.x - hw,
    maxX: car.x + hw,
    minZ: car.z - hd,
    maxZ: car.z + hd,
  };
});

// Greenway Park central fountain, Lv.2 West Gazebo, corner trees, benches, sign posts, and Lv.3 East Trellis corner planter posts
export const GREENWAY_FEATURE_COLLIDERS: AABBBox[] = [
  // Central fountain / Lv.0 rubble mound
  { minX: -26.75, maxX: -23.25, minZ: 21.05, maxZ: 24.55 },
  // West bandstand gazebo / Lv.0 rubble cluster
  { minX: -29.55, maxX: -26.35, minZ: 21.25, maxZ: 24.35 },
  // East trellis corner planter posts (center pergola walkway stays clear)
  { minX: -23.5, maxX: -22.98, minZ: 21.4, maxZ: 21.92 },
  { minX: -21.22, maxX: -20.7, minZ: 21.4, maxZ: 21.92 },
  { minX: -23.5, maxX: -22.98, minZ: 23.68, maxZ: 24.2 },
  { minX: -21.22, maxX: -20.7, minZ: 23.68, maxZ: 24.2 },
  // 4 Park corner trees
  { minX: -28.94, maxX: -28.26, minZ: 19.66, maxZ: 20.34 },
  { minX: -21.74, maxX: -21.06, minZ: 19.66, maxZ: 20.34 },
  { minX: -28.94, maxX: -28.26, minZ: 25.26, maxZ: 25.94 },
  { minX: -21.74, maxX: -21.06, minZ: 25.26, maxZ: 25.94 },
  // Park benches & north sign posts
  { minX: -28.12, maxX: -26.68, minZ: 23.45, maxZ: 24.05 },
  { minX: -23.32, maxX: -21.88, minZ: 21.55, maxZ: 22.15 },
  { minX: -28.65, maxX: -26.55, minZ: 18.62, maxZ: 18.92 },
];

interface HeightAABBCollider {
  box: AABBBox;
  minY?: number;
  maxY: number;
}

function getColliderCivicLevel(state: CityColliderState | undefined, id: CityUpgradeId): number {
  if (!state) return 0;
  return state.civicLevels?.[id] ?? (state.cityUpgrades?.[id] ? 1 : 0);
}

export const ROOFTOP_STRUCTURES: RooftopStructureSpec[] = [
  {
    id: 'roof_struct_hydro',
    venueId: 'biz_roof_hydro',
    buildingId: 'b_sw_2',
    title: 'OAK ROOFTOP HYDRO & GARDEN',
    subtitle: 'ROOFTOP CONSERVATORY · LOCAL CO-OP',
    deckY: 6.66,
    minX: -34.2,
    maxX: -31.2,
    minZ: 8.4,
    maxZ: 11.4,
    height: 2.45,
    doorX: -31.18,
    doorZ: 9.9,
    doorFacing: Math.PI / 2,
    accentColor: '#5cf2e8',
    roofTone: '#0b0f18',
    wallTone: '#121824',
    signStyle: 'uv_neon',
    style: 'conservatory',
  },
  {
    id: 'roof_struct_lounge',
    venueId: 'biz_roof_lounge',
    buildingId: 'b_cs_1',
    title: 'VINYL & SKY ROOFTOP LOUNGE',
    subtitle: 'ACOUSTIC TERRACE · ULTRA VIOLET',
    deckY: 6.86,
    minX: -7.7,
    maxX: -4.7,
    minZ: 8.4,
    maxZ: 11.4,
    height: 2.5,
    doorX: -4.68,
    doorZ: 9.9,
    doorFacing: Math.PI / 2,
    accentColor: '#d966ff',
    roofTone: '#0b0e18',
    wallTone: '#131624',
    signStyle: 'uv_neon',
    style: 'studio',
  },
  {
    id: 'roof_struct_apothecary',
    venueId: 'biz_roof_apothecary',
    buildingId: 'b_se_2',
    title: 'COMMONS ROOFTOP APOTHECARY',
    subtitle: 'BOTANICAL PAVILION · WELLNESS',
    deckY: 7.46,
    minX: 29.9,
    maxX: 33.3,
    minZ: 8.4,
    maxZ: 11.4,
    height: 2.5,
    doorX: 33.32,
    doorZ: 9.9,
    doorFacing: Math.PI / 2,
    accentColor: '#5cf2e8',
    roofTone: '#0c111a',
    wallTone: '#151c28',
    signStyle: 'clinic',
    style: 'apothecary',
  },
  {
    id: 'roof_struct_skyexchange',
    venueId: 'biz_roof_skyexchange',
    buildingId: 'b_cn_4',
    title: 'COPPER KETTLE SKY TERRACE',
    subtitle: 'PENTHOUSE ROASTERY & BAR',
    deckY: 7.46,
    minX: 5.0,
    maxX: 8.0,
    minZ: -23.0,
    maxZ: -19.9,
    height: 2.5,
    doorX: 4.98,
    doorZ: -21.45,
    doorFacing: -Math.PI / 2,
    accentColor: '#d966ff',
    roofTone: '#0c0f19',
    wallTone: '#151826',
    signStyle: 'uv_neon',
    style: 'skyexchange',
  },
  {
    id: 'roof_struct_tasha',
    venueId: 'roof_tasha_coop',
    buildingId: 'b_nw_5',
    title: 'OAK CO-OP ROOF NODE HOUSE',
    subtitle: 'FOUNDRY PRESS · LTC MINING POOL',
    deckY: 7.86,
    minX: -44.4,
    maxX: -41.2,
    minZ: -12.6,
    maxZ: -9.5,
    height: 2.45,
    doorX: -41.18,
    doorZ: -11.05,
    doorFacing: Math.PI / 2,
    accentColor: '#5cf2e8',
    roofTone: '#0b0f1a',
    wallTone: '#121926',
    signStyle: 'uv_neon',
    style: 'nodehouse',
  },
];

// Ground-level civic landmark colliders (used when civic lot >= Lv.1; fallback for static checks includes main footprints)
const CIVIC_LANDMARK_HEIGHT_COLLIDERS: HeightAABBCollider[] = [
  // newApartments towers & lobby podium
  { box: { minX: -41.0, maxX: -32.0, minZ: 27.1, maxZ: 31.8 }, maxY: 11.0 },
  // publicLibrary reading hall, porch benches & portico columns (West entrance steps at x=-2.5 stay clear!)
  { box: { minX: -2.2, maxX: 4.1, minZ: 17.0, maxZ: 22.25 }, maxY: 7.8 },
  { box: { minX: -3.96, maxX: -3.24, minZ: 16.44, maxZ: 17.76 }, maxY: 1.4 },
  { box: { minX: -3.96, maxX: -3.24, minZ: 21.44, maxZ: 22.76 }, maxY: 1.4 },
  { box: { minX: -2.98, maxX: -2.52, minZ: 17.78, maxZ: 18.22 }, maxY: 4.0 },
  { box: { minX: -2.98, maxX: -2.52, minZ: 18.83, maxZ: 19.27 }, maxY: 4.0 },
  { box: { minX: -2.98, maxX: -2.52, minZ: 19.93, maxZ: 20.37 }, maxY: 4.0 },
  { box: { minX: -2.98, maxX: -2.52, minZ: 20.98, maxZ: 21.42 }, maxY: 4.0 },
  // publicSchool main hall + STEM wing + portico + bleachers + flagpole + hoop post
  { box: { minX: -37.25, maxX: -28.05, minZ: -30.25, maxZ: -25.75 }, maxY: 10.5 },
  { box: { minX: -35.0, maxX: -32.6, minZ: -25.8, maxZ: -25.0 }, maxY: 3.0 },
  { box: { minX: -26.7, maxX: -25.7, minZ: -28.25, maxZ: -24.55 }, maxY: 1.8 },
  { box: { minX: -36.32, maxX: -35.88, minZ: -25.12, maxZ: -24.68 }, maxY: 4.6 },
  { box: { minX: -28.32, maxX: -27.88, minZ: -29.72, maxZ: -29.28 }, maxY: 3.0 },
  // policeStation precinct building + lamp posts + parked patrol cruisers
  { box: { minX: 26.65, maxX: 34.95, minZ: -29.05, maxZ: -24.18 }, maxY: 8.2 },
  { box: { minX: 32.5, maxX: 34.7, minZ: -24.3, maxZ: -21.6 }, maxY: 1.6 },
  { box: { minX: 26.65, maxX: 28.75, minZ: -24.25, maxZ: -21.6 }, maxY: 1.6 },
  { box: { minX: 28.88, maxX: 29.32, minZ: -24.87, maxZ: -24.43 }, maxY: 2.1 },
  { box: { minX: 32.28, maxX: 32.72, minZ: -24.87, maxZ: -24.43 }, maxY: 2.1 },
  // fireStation hall + hose tower + parked fire engine
  { box: { minX: 21.95, maxX: 29.75, minZ: 21.5, maxZ: 25.75 }, maxY: 9.6 },
  { box: { minX: 22.4, maxX: 25.1, minZ: 20.0, maxZ: 21.55 }, maxY: 1.9 },
  // communityHospital main wing + solarium pier + parked ambulance
  { box: { minX: 35.35, maxX: 42.25, minZ: 20.7, maxZ: 25.95 }, maxY: 10.2 },
  { box: { minX: 35.25, maxX: 35.95, minZ: 23.05, maxZ: 23.75 }, maxY: 4.0 },
  { box: { minX: 39.85, maxX: 42.35, minZ: 19.55, maxZ: 21.05 }, maxY: 1.6 },
];

const CIVIC_LANDMARK_COLLIDERS: AABBBox[] = CIVIC_LANDMARK_HEIGHT_COLLIDERS.map((c) => c.box);

// Exact Lv.0 slum-lot & greenway-park colliders when a civic lot is at Lv.0 (matches buildSlumLotDecals in WorldEngine.ts)
function getCivicSlumLotColliders(lot: CivicSlumLot): HeightAABBCollider[] {
  const hw = lot.w / 2;
  const hd = lot.d / 2;
  const res: HeightAABBCollider[] = [];
  // 4 steel perimeter posts on all slum lots
  for (const px of [-hw + 0.4, hw - 0.4]) {
    for (const pz of [-hd + 0.4, hd - 0.4]) {
      res.push({
        box: { minX: lot.x + px - 0.14, maxX: lot.x + px + 0.14, minZ: lot.z + pz - 0.14, maxZ: lot.z + pz + 0.14 },
        maxY: 1.9,
      });
    }
  }
  if (lot.upgradeId === 'greenwayPark') {
    for (const box of GREENWAY_FEATURE_COLLIDERS) {
      res.push({ box, maxY: 3.1 });
    }
    return res;
  }
  if (lot.upgradeId === 'newApartments') {
    // Shanty 1 & Shanty 2 + burn barrel + sign posts
    res.push(
      { box: { minX: lot.x - 3.85, maxX: lot.x - 0.15, minZ: lot.z - 2.85, maxZ: lot.z + 0.45 }, maxY: 2.6 },
      { box: { minX: lot.x + 0.35, maxX: lot.x + 3.65, minZ: lot.z - 1.85, maxZ: lot.z + 1.25 }, maxY: 2.5 },
      { box: { minX: lot.x + 1.25, maxX: lot.x + 1.95, minZ: lot.z - 2.55, maxZ: lot.z - 1.85 }, maxY: 1.2 }
    );
  } else {
    const sw = lot.w * 0.72;
    const sd = lot.d * 0.66;
    const sh = lot.upgradeId === 'communityHospital' ? 4.0 : 3.5;
    // Condemned brick/tin shell + rubble barrier + chemical drum
    res.push(
      { box: { minX: lot.x - sw / 2 - 0.1, maxX: lot.x + sw / 2 + 0.1, minZ: lot.z - sd / 2 - 0.1, maxZ: lot.z + sd / 2 + 0.1 }, maxY: sh },
      { box: { minX: lot.x - sw * 0.2 - 1.22, maxX: lot.x - sw * 0.2 + 1.22, minZ: lot.z + sd / 2 + 0.66, maxZ: lot.z + sd / 2 + 1.14 }, maxY: 1.0 },
      { box: { minX: lot.x + sw * 0.32 - 0.3, maxX: lot.x + sw * 0.32 + 0.3, minZ: lot.z + sd / 2 + 0.55, maxZ: lot.z + sd / 2 + 1.15 }, maxY: 1.1 }
    );
  }
  return res;
}

function getCivicActiveHeightColliders(state: CityColliderState | undefined, feetY: number): AABBBox[] {
  const out: AABBBox[] = [];
  for (const lot of CIVIC_SLUM_LOTS) {
    const lvl = getColliderCivicLevel(state, lot.upgradeId);
    if (lvl <= 0) {
      for (const c of getCivicSlumLotColliders(lot)) {
        if (feetY < c.maxY - 0.1 && (c.minY === undefined || feetY >= c.minY)) {
          out.push(c.box);
        }
      }
      continue;
    }

    if (lot.upgradeId === 'greenwayPark') {
      for (const box of GREENWAY_FEATURE_COLLIDERS) {
        if (feetY < 3.1) out.push(box);
      }
      // East pergola only built at Lv.3, fountain/trees/benches at Lv.1, gazebo at Lv.2+
      continue;
    }

    if (lot.upgradeId === 'newApartments') {
      const hLimit = lvl >= 3 ? 11.0 : 8.2;
      if (feetY < hLimit) out.push({ minX: -41.0, maxX: -32.0, minZ: 27.1, maxZ: 31.8 });
    } else if (lot.upgradeId === 'publicLibrary') {
      if (feetY < (lvl >= 3 ? 7.8 : 5.2)) out.push({ minX: -2.2, maxX: 4.1, minZ: 17.0, maxZ: 22.25 });
      if (lvl >= 2 && feetY < 4.1) {
        out.push(
          { minX: -3.96, maxX: -3.24, minZ: 16.44, maxZ: 17.76 },
          { minX: -3.96, maxX: -3.24, minZ: 21.44, maxZ: 22.76 },
          { minX: -2.98, maxX: -2.52, minZ: 17.78, maxZ: 18.22 },
          { minX: -2.98, maxX: -2.52, minZ: 18.83, maxZ: 19.27 },
          { minX: -2.98, maxX: -2.52, minZ: 19.93, maxZ: 20.37 },
          { minX: -2.98, maxX: -2.52, minZ: 20.98, maxZ: 21.42 }
        );
      }
    } else if (lot.upgradeId === 'publicSchool') {
      if (feetY < (lvl >= 3 ? 10.5 : 7.0)) out.push({ minX: -37.25, maxX: -28.05, minZ: -30.25, maxZ: -25.75 });
      if (feetY < 3.0) {
        out.push(
          { minX: -35.0, maxX: -32.6, minZ: -25.8, maxZ: -25.0 },
          { minX: -28.32, maxX: -27.88, minZ: -29.72, maxZ: -29.28 }
        );
      }
      if (feetY < 4.6) out.push({ minX: -36.32, maxX: -35.88, minZ: -25.12, maxZ: -24.68 });
      if (lvl >= 2 && feetY < 4.4) {
        out.push({ minX: -26.7, maxX: -25.7, minZ: -28.25, maxZ: -24.55 });
      }
    } else if (lot.upgradeId === 'policeStation') {
      if (feetY < (lvl >= 3 ? 8.2 : 6.0)) out.push({ minX: 26.65, maxX: 34.95, minZ: -29.05, maxZ: -24.18 });
      if (feetY < 1.6) out.push({ minX: 32.5, maxX: 34.7, minZ: -24.3, maxZ: -21.6 });
      if (lvl >= 2 && feetY < 1.6) out.push({ minX: 26.65, maxX: 28.75, minZ: -24.25, maxZ: -21.6 });
      if (feetY < 2.1) {
        out.push(
          { minX: 28.88, maxX: 29.32, minZ: -24.87, maxZ: -24.43 },
          { minX: 32.28, maxX: 32.72, minZ: -24.87, maxZ: -24.43 }
        );
      }
    } else if (lot.upgradeId === 'fireStation') {
      if (feetY < (lvl >= 2 ? 9.6 : 8.0)) out.push({ minX: 21.95, maxX: 29.75, minZ: 21.5, maxZ: 25.75 });
      if (feetY < 1.9) out.push({ minX: 22.4, maxX: 25.1, minZ: 20.0, maxZ: 21.55 });
    } else if (lot.upgradeId === 'communityHospital') {
      if (feetY < (lvl >= 3 ? 10.2 : 7.6)) out.push({ minX: 35.35, maxX: 42.25, minZ: 20.7, maxZ: 25.95 });
      if (lvl >= 2 && feetY < 4.0) out.push({ minX: 35.25, maxX: 35.95, minZ: 23.05, maxZ: 23.75 });
      if (feetY < 1.6) out.push({ minX: 39.85, maxX: 42.35, minZ: 19.55, maxZ: 21.05 });
    }
  }
  return out;
}

const STREET_PROP_COLLIDERS: AABBBox[] = [
  // Dumpsters (placed neatly in alleys clear of sidewalk walking lanes)
  { minX: -47.2, maxX: -45.7, minZ: 14.3, maxZ: 15.3 },
  { minX: -46.4, maxX: -45.2, minZ: -14.9, maxZ: -13.5 },
  { minX: 28.0, maxX: 29.4, minZ: -13.1, maxZ: -12.1 },
  { minX: 44.7, maxX: 45.7, minZ: 5.1, maxZ: 6.5 },
  { minX: -10.2, maxX: -8.8, minZ: 28.7, maxZ: 29.7 },
  // Street crates
  { minX: -46.2, maxX: -45.4, minZ: -8.9, maxZ: -8.1 },
  { minX: 28.35, maxX: 29.15, minZ: -8.75, maxZ: -7.95 },
  { minX: 44.4, maxX: 45.2, minZ: -13.4, maxZ: -12.6 },
  { minX: 27.6, maxX: 28.4, minZ: 10.2, maxZ: 11.0 },
  // Sidewalk trees
  { minX: -28.15, maxX: -27.45, minZ: 4.5, maxZ: 5.2 },
  { minX: -1.15, maxX: -0.45, minZ: 4.85, maxZ: 5.55 },
  { minX: 0.45, maxX: 1.15, minZ: -5.55, maxZ: -4.85 },
  { minX: 27.15, maxX: 27.85, minZ: -5.2, maxZ: -4.5 },
  { minX: -17.95, maxX: -17.25, minZ: -24.85, maxZ: -24.15 },
  { minX: 17.25, maxX: 17.95, minZ: 24.15, maxZ: 24.85 },
  // Curb fire hydrants
  { minX: -21.45, maxX: -20.95, minZ: 4.3, maxZ: 4.8 },
  { minX: -8.05, maxX: -7.55, minZ: 4.3, maxZ: 4.8 },
  { minX: 7.55, maxX: 8.05, minZ: 4.3, maxZ: 4.8 },
  { minX: 20.95, maxX: 21.45, minZ: 4.3, maxZ: 4.8 },
  { minX: -21.45, maxX: -20.95, minZ: -4.8, maxZ: -4.3 },
  { minX: 20.95, maxX: 21.45, minZ: -4.8, maxZ: -4.3 },
  // Curbside newspaper dispenser boxes (aligned along outer curb strip z = ±4.7, clear of crosswalks)
  { minX: -19.76, maxX: -19.24, minZ: 4.44, maxZ: 4.96 },
  { minX: -6.66, maxX: -6.14, minZ: -4.96, maxZ: -4.44 },
  { minX: 19.24, maxX: 19.76, minZ: -4.96, maxZ: -4.44 },
  { minX: 6.14, maxX: 6.66, minZ: 4.44, maxZ: 4.96 },
  // Utility poles along outer blocks
  { minX: -46.42, maxX: -45.98, minZ: 4.33, maxZ: 4.77 },
  { minX: -29.42, maxX: -28.98, minZ: 4.33, maxZ: 4.77 },
  { minX: -46.42, maxX: -45.98, minZ: -4.77, maxZ: -4.33 },
  { minX: -29.42, maxX: -28.98, minZ: -4.77, maxZ: -4.33 },
  { minX: 28.98, maxX: 29.42, minZ: 4.33, maxZ: 4.77 },
  { minX: 45.98, maxX: 46.42, minZ: 4.33, maxZ: 4.77 },
  { minX: 28.98, maxX: 29.42, minZ: -4.77, maxZ: -4.33 },
  { minX: 45.98, maxX: 46.42, minZ: -4.77, maxZ: -4.33 },
  // Crossroads streetlight poles (curb-aligned so sidewalk lanes stay unobstructed)
  { minX: -17.87, maxX: -17.43, minZ: 8.98, maxZ: 9.42 },
  { minX: -10.57, maxX: -10.13, minZ: 8.98, maxZ: 9.42 },
  { minX: -17.87, maxX: -17.43, minZ: -9.42, maxZ: -8.98 },
  { minX: -10.57, maxX: -10.13, minZ: -9.42, maxZ: -8.98 },
  { minX: 10.13, maxX: 10.57, minZ: 8.98, maxZ: 9.42 },
  { minX: 17.43, maxX: 17.87, minZ: 8.98, maxZ: 9.42 },
  { minX: 10.13, maxX: 10.57, minZ: -9.42, maxZ: -8.98 },
  { minX: 17.43, maxX: 17.87, minZ: -9.42, maxZ: -8.98 },
  // Traffic signal masts at both main intersections
  { minX: -18.12, maxX: -17.68, minZ: -4.62, maxZ: -4.18 },
  { minX: -10.32, maxX: -9.88, minZ: 4.18, maxZ: 4.62 },
  { minX: 9.88, maxX: 10.32, minZ: -4.62, maxZ: -4.18 },
  { minX: 17.68, maxX: 18.12, minZ: 4.18, maxZ: 4.62 },
  // Garage bollards & cinema protruding box office
  { minX: -24.8, maxX: -24.44, minZ: -7.66, maxZ: -7.3 },
  { minX: -21.56, maxX: -21.2, minZ: -7.66, maxZ: -7.3 },
  { minX: 31.7, maxX: 32.06, minZ: -7.56, maxZ: -7.2 },
  { minX: 34.94, maxX: 35.3, minZ: -7.56, maxZ: -7.2 },
  { minX: 1.45, maxX: 2.75, minZ: 25.88, maxZ: 26.76 },
];

const SUBWAY_FULL_PIT_COLLIDERS: AABBBox[] = SUBWAY_STATIONS.map((sub) => ({
  minX: sub.x - sub.w / 2 - 0.55,
  maxX: sub.x + sub.w / 2 + 0.55,
  minZ: sub.z - sub.d / 2 - 0.55,
  maxZ: sub.z + sub.d / 2 + 0.55,
}));

export interface ArmsDealerSpot {
  id: string;
  dealerName: string;
  shopName: string;
  x: number;
  z: number;
  interactX: number;
  interactZ: number;
  facing: number;
}

export const ARMS_DEALER_SPOT: ArmsDealerSpot = {
  id: 'arms_foundry_alley',
  dealerName: 'Vance "Iron" Krell',
  shopName: 'Iron & Brass Surplus',
  x: -32.8,
  z: -19.8,
  interactX: -32.8,
  interactZ: -17.3,
  facing: 0,
};

const ARMS_BOOTH_COLLIDERS: AABBBox[] = [
  { minX: -34.85, maxX: -30.75, minZ: -21.15, maxZ: -18.55 },
  // Privacy fence & cargo crates concealing the unmarked alley container (entry open around x=-30.2..-26.4 & West x=-37)
  { minX: -35.8, maxX: -32.2, minZ: -16.25, maxZ: -15.35 },
];

export const FOUNDRY_CHAIN_FENCES: ChainLinkFenceSegment[] = [
  // Old Foundry Printing Press (b_nw_5) yard chain-link perimeter (leaves door -40.05,-7.76 & North stairs -38.8,-14.7 open)
  { id: 'fence_nw5_south_w', x1: -47.2, z1: -7.35, x2: -44.2, z2: -7.35, height: 2.15 },
  { id: 'fence_nw5_west', x1: -47.2, z1: -15.3, x2: -47.2, z2: -7.35, height: 2.15 },
  { id: 'fence_nw5_north_w', x1: -47.2, z1: -15.5, x2: -45.0, z2: -15.5, height: 2.15 },

  // Vespera Lockup & Lounge (b_nw_2) brick mill yard fences (leaves dist_vespera -37,-6.4, biz_lounge -33.2,-6.95, & Vance gate -31.2..-27.1 open)
  { id: 'fence_nw2_west_alley', x1: -36.1, z1: -13.7, x2: -36.1, z2: -8.2, height: 2.2 },
  { id: 'fence_nw2_east_alley', x1: -27.1, z1: -13.7, x2: -27.1, z2: -8.2, height: 2.2 },
  { id: 'fence_nw2_north_gate_w', x1: -36.1, z1: -14.1, x2: -31.2, z2: -14.1, height: 2.2 },

  // Foundry Stacked Lofts (b_nw_6) mill yard perimeter (leaves stair & West walkway -28.2..-25.2 clear)
  { id: 'fence_nw6_west', x1: -24.6, z1: -35.6, x2: -24.6, z2: -28.2, height: 2.15 },
  { id: 'fence_nw6_north', x1: -24.6, z1: -35.6, x2: -18.0, z2: -35.6, height: 2.15 },
  { id: 'fence_nw6_east', x1: -18.0, z1: -35.6, x2: -18.0, z2: -31.5, height: 2.15 },

  // Foundry Skyline Lofts (b_nw_7) brick mill perimeter (leaves biz_hardware -39.25,-31.6 & pedestrian gate open)
  { id: 'fence_nw7_south_w', x1: -46.8, z1: -27.4, x2: -42.8, z2: -27.4, height: 2.15 },
  { id: 'fence_nw7_west', x1: -46.8, z1: -35.4, x2: -46.8, z2: -27.4, height: 2.15 },
  { id: 'fence_nw7_north', x1: -46.8, z1: -35.4, x2: -39.8, z2: -35.4, height: 2.15 },
];

export const FOUNDRY_FENCE_COLLIDERS: AABBBox[] = FOUNDRY_CHAIN_FENCES.map((f) => ({
  minX: Math.min(f.x1, f.x2) - 0.1,
  maxX: Math.max(f.x1, f.x2) + 0.1,
  minZ: Math.min(f.z1, f.z2) - 0.1,
  maxZ: Math.max(f.z1, f.z2) + 0.1,
}));

export const DOCTOR_HASH_SPOT: SpecialNpcSpot = {
  id: 'npc_doctor_hash',
  name: 'Doctor Hash',
  title: 'Mercy Street Clinic',
  x: 37.2,
  z: 19.3,
  y: 0.09,
  facing: Math.PI,
  accentColor: '#10b981',
};

export const TASHA_MINING_SPOT: SpecialNpcSpot = {
  id: 'npc_tasha_mining',
  name: 'Tasha',
  title: 'Oak & 4th LTC Mining Co-Op',
  x: -35.4,
  z: 7.2,
  y: 0.09,
  facing: Math.PI,
  accentColor: '#38bdf8',
};

export const TASHA_ROOF_RIG_SPOT = {
  x: -42.5,
  z: -8.65,
  y: 7.86,
};

// Brownstone stoops (two-step front porches + railings on 208 Maple & St. Jude Terrace)
const BROWNSTONE_STOOP_COLLIDERS: AABBBox[] = [
  { minX: -46.28, maxX: -44.12, minZ: 28.18, maxZ: 29.32 },
  { minX: -9.3, maxX: -8.18, minZ: -23.48, maxZ: -21.32 },
];

// Ground-level NPC stands, crates, kiosks, and steel stair support columns
const GROUND_PROP_AND_NPC_COLLIDERS: HeightAABBCollider[] = [
  // Doctor Hash NPC + Mercy Clinic medical crate + grounded clinic sign stand (safely right of NPC torso)
  { box: { minX: 36.88, maxX: 37.52, minZ: 18.98, maxZ: 19.62 }, maxY: 2.0 },
  { box: { minX: 37.62, maxX: 38.18, minZ: 18.95, maxZ: 19.49 }, maxY: 1.5 },
  { box: { minX: 38.24, maxX: 38.84, minZ: 18.96, maxZ: 19.44 }, maxY: 1.85 },
  // Tasha NPC + Co-Op ASIC kiosk
  { box: { minX: -35.72, maxX: -35.08, minZ: 6.88, maxZ: 7.52 }, maxY: 2.0 },
  { box: { minX: -36.52, maxX: -35.8, minZ: 6.88, maxZ: 7.36 }, maxY: 1.8 },
  // Brownstone stoops
  ...BROWNSTONE_STOOP_COLLIDERS.map((box) => ({ box, maxY: 1.6 })),
];

// Structural steel support columns beneath elevated landings & balconies
const ELEVATED_DECK_POST_COLLIDERS: HeightAABBCollider[] = (() => {
  const posts: HeightAABBCollider[] = [];
  for (const surf of ELEVATED_DECK_SURFACES) {
    if (surf.rampAxis || surf.isRooftopDeck) continue;
    if (surf.id === 'b_cn_5_terrace_3f') {
      const px = surf.maxX - 0.18;
      const pz = surf.minZ + 0.18;
      posts.push({
        box: { minX: px - 0.11, maxX: px + 0.11, minZ: pz - 0.11, maxZ: pz + 0.11 },
        maxY: surf.y - 0.48,
      });
    } else {
      for (const px of [surf.minX + 0.16, surf.maxX - 0.16]) {
        for (const pz of [surf.minZ + 0.16, surf.maxZ - 0.16]) {
          posts.push({
            box: { minX: px - 0.1, maxX: px + 0.1, minZ: pz - 0.1, maxZ: pz + 0.1 },
            maxY: surf.y - 0.48,
          });
        }
      }
    }
  }
  return posts;
})();

const BASE_STATIC_CITY_COLLIDERS: AABBBox[] = [
  ...CIVIC_LANDMARK_COLLIDERS,
  ...SUBWAY_PARAPET_COLLIDERS,
  ...GREENWAY_FEATURE_COLLIDERS,
  ...STREET_PROP_COLLIDERS,
  ...ARMS_BOOTH_COLLIDERS,
  ...BROWNSTONE_STOOP_COLLIDERS,
];

export const CITY_COLLIDERS: AABBBox[] = [
  ...CITY_BUILDINGS.map((b) => ({
    minX: b.x - b.w / 2 - 0.25,
    maxX: b.x + b.w / 2 + 0.25,
    minZ: b.z - b.d / 2 - 0.25,
    maxZ: b.z + b.d / 2 + 0.25,
  })),
  ...BASE_STATIC_CITY_COLLIDERS,
  ...FOUNDRY_FENCE_COLLIDERS,
  ...PARKED_CAR_COLLIDERS,
];

export function getElevatedGuardrailColliders(feetY: number): AABBBox[] {
  const boxes: AABBBox[] = [];
  const edges: Array<'north' | 'south' | 'west' | 'east'> = ['north', 'south', 'west', 'east'];

  for (const surf of ELEVATED_DECK_SURFACES) {
    if (surf.rampAxis) {
      const loY = Math.min(surf.rampStartY ?? surf.y, surf.rampEndY ?? surf.y);
      const hiY = Math.max(surf.rampStartY ?? surf.y, surf.rampEndY ?? surf.y);
      // Only enforce stair side rails while the player is ascending/descending on or above stair height (never block street sidewalk around stair undersides!)
      if (feetY < Math.max(0.28, loY + 0.15) || feetY > hiY + 1.0) continue;

      if (surf.rampAxis === 'x') {
        const minX = surf.minX + 0.08;
        const maxX = surf.maxX - 0.08;
        boxes.push(
          { minX, maxX, minZ: surf.minZ - 0.04, maxZ: surf.minZ + 0.14 },
          { minX, maxX, minZ: surf.maxZ - 0.14, maxZ: surf.maxZ + 0.04 }
        );
      } else {
        const minZ = surf.minZ + 0.08;
        const maxZ = surf.maxZ - 0.08;
        boxes.push(
          { minX: surf.minX - 0.04, maxX: surf.minX + 0.14, minZ, maxZ },
          { minX: surf.maxX - 0.14, maxX: surf.maxX + 0.04, minZ, maxZ }
        );
      }
      continue;
    }

    if (feetY < 1.4) continue;
    if (Math.abs(feetY - surf.y) > 1.15) continue;

    const openSet = new Set(surf.openEdges || []);
    for (const edge of edges) {
      if (openSet.has(edge)) continue;
      const isNS = edge === 'north' || edge === 'south';
      const rangeMin = isNS ? surf.minX : surf.minZ;
      const rangeMax = isNS ? surf.maxX : surf.maxZ;
      const matchingGaps = (surf.railGaps || []).filter((g) => g.edge === edge);
      const segs = subtractRailGaps(rangeMin, rangeMax, matchingGaps);
      const fixedCoord =
        edge === 'north'
          ? surf.minZ + 0.06
          : edge === 'south'
          ? surf.maxZ - 0.06
          : edge === 'west'
          ? surf.minX + 0.06
          : surf.maxX - 0.06;

      for (const [sA, sB] of segs) {
        if (sB - sA < 0.2) continue;
        if (isNS) {
          boxes.push({
            minX: sA,
            maxX: sB,
            minZ: fixedCoord - 0.08,
            maxZ: fixedCoord + 0.08,
          });
        } else {
          boxes.push({
            minX: fixedCoord - 0.08,
            maxX: fixedCoord + 0.08,
            minZ: sA,
            maxZ: sB,
          });
        }
      }
    }
  }
  return boxes;
}

export const CITY_COLLIDERS_2F: AABBBox[] = [
  ...CITY_BUILDINGS.map((b) => ({
    minX: b.x - b.w / 2 - 0.02,
    maxX: b.x + b.w / 2 + 0.02,
    minZ: b.z - b.d / 2 - 0.02,
    maxZ: b.z + b.d / 2 + 0.02,
  })),
  ...BASE_STATIC_CITY_COLLIDERS,
];

export const CITY_COLLIDERS_3F: AABBBox[] = CITY_COLLIDERS_2F.map((box) => {
  // Replace full b_cn_5 footprint with upper setback tower (x: -5.2..1.4, z: -35.1..-29.3) for 3F rooftop terrace
  if (
    Math.abs(box.minX - (-0.5 - 9.4 / 2 - 0.02)) < 0.05 &&
    Math.abs(box.minZ - (-32.2 - 5.8 / 2 - 0.02)) < 0.05
  ) {
    return { minX: -5.22, maxX: 1.42, minZ: -35.12, maxZ: -29.28 };
  }
  return box;
});

function getDynamicUpgradeGroundColliders(state: CityColliderState | undefined): AABBBox[] {
  if (!state) return [];
  const boxes: AABBBox[] = [];

  // Solar LED streetlights (mirrors build/syncCityCivic tier1..3)
  const lightsLvl = getColliderCivicLevel(state, 'streetlights');
  if (lightsLvl > 0) {
    const lamps: Array<[number, number]> = [
      [-28.5, 4.6],
      [28.5, -4.6],
      [-1.5, 4.6],
      [1.5, -4.6],
      [-17.9, -16.5],
      [17.9, 16.5],
      ...(lightsLvl >= 2
        ? ([
            [-37.8, -4.55],
            [37.8, 4.55],
            [-10.1, 18.5],
            [10.1, -18.5],
          ] as Array<[number, number]>)
        : []),
      ...(lightsLvl >= 3
        ? ([
            [-17.9, 26.5],
            [17.9, -26.5],
            [-10.1, -28.0],
            [10.1, 28.0],
          ] as Array<[number, number]>)
        : []),
    ];
    for (const [lx, lz] of lamps) {
      boxes.push({ minX: lx - 0.16, maxX: lx + 0.16, minZ: lz - 0.16, maxZ: lz + 0.16 });
    }
  }

  // Smart Transit Shelters (mirrors build/syncCityCivic tier1..3 back panel + seat/post + route sign)
  const transitLvl = getColliderCivicLevel(state, 'transitShelters');
  if (transitLvl > 0) {
    const shelters: Array<[number, number, number]> = [
      [-18.0, 14.2, Math.PI / 2],
      [18.15, -22.4, -Math.PI / 2],
      ...(transitLvl >= 2
        ? ([
            [-10.0, 15.6, -Math.PI / 2],
            [10.0, -15.2, Math.PI / 2],
          ] as Array<[number, number, number]>)
        : []),
      ...(transitLvl >= 3
        ? ([
            [-41.2, 4.65, Math.PI],
            [36.2, -4.65, 0],
          ] as Array<[number, number, number]>)
        : []),
    ];
    for (const [sx, sz, rot] of shelters) {
      // Transform back panel, bench seat, and glowing route sign post safely by rot
      const cos = Math.cos(rot);
      const sin = Math.sin(rot);
      const corners = [
        [-1.32, -0.52],
        [1.45, -0.52],
        [1.45, 0.38],
        [-1.32, 0.38],
      ];
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (const [lx, lz] of corners) {
        const wx = sx + lx * cos + lz * sin;
        const wz = sz - lx * sin + lz * cos;
        if (wx < minX) minX = wx;
        if (wx > maxX) maxX = wx;
        if (wz < minZ) minZ = wz;
        if (wz > maxZ) maxZ = wz;
      }
      boxes.push({ minX, maxX, minZ, maxZ });
    }
  }

  return boxes;
}

export function getRooftopColliders(feetY: number, state?: CityColliderState): AABBBox[] {
  if (feetY < 4.5) return [];
  const boxes: AABBBox[] = [];

  for (const st of ROOFTOP_STRUCTURES) {
    if (feetY >= st.deckY - 1.6 && feetY <= st.deckY + st.height + 0.5) {
      boxes.push({ minX: st.minX, maxX: st.maxX, minZ: st.minZ, maxZ: st.maxZ });
    }
  }

  // Rooftop grant/deed pedestals & proprietor hosts (at CITY_BUSINESS_SPOTS where y !== undefined)
  for (const spot of CITY_BUSINESS_SPOTS) {
    if (spot.y === undefined || Math.abs(feetY - spot.y) > 1.8) continue;
    // Pedestal sits at (spot.x, spot.z - 0.78), host NPC at (spot.x - 0.92, spot.z - 0.62)
    boxes.push(
      { minX: spot.x - 0.3, maxX: spot.x + 0.3, minZ: spot.z - 1.02, maxZ: spot.z - 0.54 },
      { minX: spot.x - 1.24, maxX: spot.x - 0.6, minZ: spot.z - 0.94, maxZ: spot.z - 0.3 }
    );

    const level = state?.ownedBusinesses?.[spot.businessId]?.level ?? 0;
    if (level <= 0) continue;

    if (spot.businessId === 'biz_roof_hydro') {
      // Planters neatly tucked along East edge leaving East promenade unobstructed
      boxes.push({ minX: -29.88, maxX: -29.02, minZ: 8.15, maxZ: 9.25 });
      if (level >= 2) {
        boxes.push({ minX: -29.88, maxX: -29.02, minZ: 10.85, maxZ: 11.95 });
      }
    } else if (spot.businessId === 'biz_roof_lounge') {
      // NE DJ booth + SE cafe tables tucked cleanly along East wall
      boxes.push(
        { minX: -3.78, maxX: -2.42, minZ: 8.18, maxZ: 8.92 },
        { minX: -3.26, maxX: -2.54, minZ: 11.04, maxZ: 11.76 }
      );
      if (level >= 2) {
        boxes.push({ minX: -3.26, maxX: -2.54, minZ: 9.54, maxZ: 10.26 });
      }
    } else if (spot.businessId === 'biz_roof_apothecary') {
      // North apothecary counter + East drying racks
      boxes.push(
        { minX: 33.85, maxX: 35.25, minZ: 8.12, maxZ: 8.78 },
        { minX: 35.48, maxX: 36.22, minZ: 9.58, maxZ: 10.62 }
      );
      if (level >= 2) {
        boxes.push({ minX: 35.48, maxX: 36.22, minZ: 11.08, maxZ: 12.12 });
      }
    } else if (spot.businessId === 'biz_roof_skyexchange') {
      // South ticker bar + West terrace cafe tables
      boxes.push(
        { minX: 3.18, maxX: 4.52, minZ: -20.36, maxZ: -19.72 },
        { minX: 2.75, maxX: 3.55, minZ: -23.25, maxZ: -22.45 }
      );
      if (level >= 2) {
        boxes.push({ minX: 2.75, maxX: 3.55, minZ: -21.25, maxZ: -20.45 });
      }
    }
  }

  // Tasha's Roof ASIC Array on Foundry Press (b_nw_5, deckY = 7.86)
  const tashaTier = state?.tashaMining?.tier ?? 0;
  if (tashaTier > 0 && Math.abs(feetY - 7.86) <= 1.8) {
    const southRacks = [-44.0, -42.85, -41.7, -40.55];
    const activeSouth = Math.min(4, tashaTier * 2);
    for (let i = 0; i < activeSouth; i++) {
      const rx = southRacks[i];
      boxes.push({ minX: rx - 0.42, maxX: rx + 0.42, minZ: -8.55, maxZ: -7.95 });
    }
    if (tashaTier >= 3) {
      // East wing racks + cryo cooler
      boxes.push(
        { minX: -39.25, maxX: -38.45, minZ: -8.65, maxZ: -7.95 },
        { minX: -39.25, maxX: -38.45, minZ: -9.8, maxZ: -9.1 },
        { minX: -44.32, maxX: -43.48, minZ: -13.15, maxZ: -12.66 }
      );
    }
    if (tashaTier >= 4) {
      boxes.push({ minX: -39.1, maxX: -38.55, minZ: -11.3, maxZ: -10.75 });
    }
  }

  return boxes;
}

export function getActiveCityColliders(
  feetY: number,
  includeCars = true,
  state?: CityColliderState
): AABBBox[] {
  const buildingBoxes: AABBBox[] = [];
  const streetPad = feetY < 1.35 ? 0.25 : 0.04;

  for (const b of CITY_BUILDINGS) {
    if (b.id === 'b_cn_5' && feetY >= 5.0) {
      if (b.h > feetY - 0.12) {
        buildingBoxes.push({ minX: -5.22, maxX: 1.42, minZ: -35.12, maxZ: -29.28 });
      }
      continue;
    }
    if (b.h > feetY - 0.12) {
      buildingBoxes.push({
        minX: b.x - b.w / 2 - streetPad,
        maxX: b.x + b.w / 2 + streetPad,
        minZ: b.z - b.d / 2 - streetPad,
        maxZ: b.z + b.d / 2 + streetPad,
      });
    }
  }

  const out: AABBBox[] = [
    ...buildingBoxes,
    ...getCivicActiveHeightColliders(state, feetY),
    ...getRooftopColliders(feetY, state),
    ...getElevatedGuardrailColliders(feetY),
  ];

  // Elevated support posts
  for (const pc of ELEVATED_DECK_POST_COLLIDERS) {
    if (feetY < pc.maxY) out.push(pc.box);
  }

  // Ground-height props, subway parapets, NPCs, signposts, trees, and dynamic civic infrastructure
  if (feetY < 3.4) {
    out.push(...SUBWAY_PARAPET_COLLIDERS, ...STREET_PROP_COLLIDERS, ...ARMS_BOOTH_COLLIDERS);
    for (const c of GROUND_PROP_AND_NPC_COLLIDERS) {
      if (feetY < c.maxY - 0.1) out.push(c.box);
    }
    for (const dSpot of DISTRIBUTOR_SPOTS) {
      if (feetY < 2.0) {
        out.push({
          minX: dSpot.x - 0.28,
          maxX: dSpot.x + 0.28,
          minZ: dSpot.z - 0.28,
          maxZ: dSpot.z + 0.28,
        });
      }
    }
    for (const cSpot of CIVIC_LOT_SPOTS) {
      if (feetY < 1.9) {
        out.push({
          minX: cSpot.x - 0.24,
          maxX: cSpot.x + 0.24,
          minZ: cSpot.z - 0.24,
          maxZ: cSpot.z + 0.24,
        });
      }
    }
    for (const rSpot of BUILDING_RENOVATION_SPOTS) {
      if (feetY < 1.9) {
        const offX =
          rSpot.buildingId === 'b_home_1'
            ? 1.9
            : rSpot.buildingId === 'b_sw_1'
            ? 2.65
            : rSpot.buildingId === 'b_nw_5' || rSpot.buildingId === 'b_ne_1' || rSpot.buildingId === 'b_se_1'
            ? 0
            : rSpot.buildingId === 'b_cn_2'
            ? 2.45
            : rSpot.buildingId === 'b_cs_2'
            ? 0.55
            : 1.45;
        const cos = Math.cos(rSpot.facing);
        const sin = Math.sin(rSpot.facing);
        const lx = offX;
        const lz = 0.18;
        const wx = rSpot.facadeX + lx * cos + lz * sin;
        const wz = rSpot.facadeZ - lx * sin + lz * cos;
        const hw = rSpot.buildingId === 'b_home_1' ? 0.18 : Math.abs(cos) * 0.56 + Math.abs(sin) * 0.16;
        const hd = rSpot.buildingId === 'b_home_1' ? 0.18 : Math.abs(sin) * 0.56 + Math.abs(cos) * 0.16;
        out.push({ minX: wx - hw, maxX: wx + hw, minZ: wz - hd, maxZ: wz + hd });
      }
    }
    out.push(...getDynamicUpgradeGroundColliders(state));
  }

  if (feetY < 2.35) {
    out.push(...FOUNDRY_FENCE_COLLIDERS);
  }

  if (includeCars && feetY < 1.45) {
    out.push(...PARKED_CAR_COLLIDERS);
  }

  return out;
}


export const FACILITY_PORTALS: Record<GrowPropertyId, FacilityPortal> = {
  // Childhood Home + Tier 1 Starters
  prop_childhood_home: {
    propertyId: 'prop_childhood_home',
    tierId: 'basement',
    kind: 'street',
    x: -45.2,
    y: 0.09,
    z: 29.24,
    spawnOutX: -45.2,
    spawnOutY: 0.09,
    spawnOutZ: 27.6,
    facing: Math.PI,
    buildingId: 'b_home_1',
  },
  prop_oak_basement: {
    propertyId: 'prop_oak_basement',
    tierId: 'basement',
    kind: 'street',
    x: -22.95,
    y: 0.09,
    z: 7.86,
    spawnOutX: -22.95,
    spawnOutY: 0.09,
    spawnOutZ: 6.45,
    facing: Math.PI,
    buildingId: 'b_sw_1',
  },
  prop_canal_subway: {
    propertyId: 'prop_canal_subway',
    tierId: 'basement',
    kind: 'subway',
    x: -34.8,
    y: -1.65,
    z: 22.76,
    spawnOutX: -34.8,
    spawnOutY: -1.65,
    spawnOutZ: 21.55,
    facing: Math.PI,
    buildingId: 'subway_west',
  },
  prop_foundry_cellar: {
    propertyId: 'prop_foundry_cellar',
    tierId: 'basement',
    kind: 'street',
    x: -40.05,
    y: 0.09,
    z: -7.76,
    spawnOutX: -40.05,
    spawnOutY: 0.09,
    spawnOutZ: -6.35,
    facing: 0,
    buildingId: 'b_nw_5',
  },

  // Tier 2 Commercial & Stacked
  prop_vespera_lockup: {
    propertyId: 'prop_vespera_lockup',
    tierId: 'studio',
    kind: 'street',
    x: -29.8,
    y: 0.09,
    z: -7.86,
    spawnOutX: -29.8,
    spawnOutY: 0.09,
    spawnOutZ: -6.45,
    facing: 0,
    buildingId: 'b_nw_2',
  },
  prop_midtown_biz_2f: {
    propertyId: 'prop_midtown_biz_2f',
    tierId: 'studio',
    kind: 'stacked_2f',
    x: -0.5,
    y: 3.15,
    z: -29.26,
    spawnOutX: -0.5,
    spawnOutY: 3.15,
    spawnOutZ: -28.15,
    facing: 0,
    buildingId: 'b_cn_5',
  },
  prop_foundry_loft_2f: {
    propertyId: 'prop_foundry_loft_2f',
    tierId: 'studio',
    kind: 'stacked_2f',
    x: -21.2,
    y: 3.15,
    z: -28.56,
    spawnOutX: -21.2,
    spawnOutY: 3.15,
    spawnOutZ: -27.55,
    facing: 0,
    buildingId: 'b_nw_6',
  },

  // Tier 3 Industrial & Metro Depot
  prop_metro_depot: {
    propertyId: 'prop_metro_depot',
    tierId: 'warehouse',
    kind: 'subway',
    x: 24.5,
    y: -1.65,
    z: 36.56,
    spawnOutX: 24.5,
    spawnOutY: -1.65,
    spawnOutZ: 35.35,
    facing: Math.PI,
    buildingId: 'subway_commons',
  },
  prop_eastside_warehouse: {
    propertyId: 'prop_eastside_warehouse',
    tierId: 'warehouse',
    kind: 'street',
    x: 21.8,
    y: 0.09,
    z: -7.76,
    spawnOutX: 21.8,
    spawnOutY: 0.09,
    spawnOutZ: -6.35,
    facing: 0,
    buildingId: 'b_ne_1',
  },
  prop_boiler_annex: {
    propertyId: 'prop_boiler_annex',
    tierId: 'warehouse',
    kind: 'stacked_2f',
    x: 39.36,
    y: 3.15,
    z: 13.8,
    spawnOutX: 38.45,
    spawnOutY: 3.15,
    spawnOutZ: 13.8,
    facing: -Math.PI / 2,
    buildingId: 'b_se_3',
  },

  // Tier 4 Flagship Vaults & Rooftop
  prop_subrail_vault: {
    propertyId: 'prop_subrail_vault',
    tierId: 'bunker',
    kind: 'subway',
    x: 42.5,
    y: -1.65,
    z: -34.36,
    spawnOutX: 42.5,
    spawnOutY: -1.65,
    spawnOutZ: -33.15,
    facing: 0,
    buildingId: 'subway_harbor',
  },
  prop_apex_bunker: {
    propertyId: 'prop_apex_bunker',
    tierId: 'bunker',
    kind: 'street',
    x: 21.7,
    y: 0.09,
    z: 7.76,
    spawnOutX: 21.7,
    spawnOutY: 0.09,
    spawnOutZ: 6.35,
    facing: Math.PI,
    buildingId: 'b_se_1',
  },
  prop_skyline_penthouse: {
    propertyId: 'prop_skyline_penthouse',
    tierId: 'bunker',
    kind: 'stacked_3f',
    x: 1.44,
    y: 6.2,
    z: -33.85,
    spawnOutX: 2.5,
    spawnOutY: 6.2,
    spawnOutZ: -33.85,
    facing: Math.PI / 2,
    buildingId: 'b_cn_5',
  },
};

export const DISTRIBUTOR_SPOTS: DistributorSpot[] = [
  {
    distributorId: 'dist_dante',
    x: -29.8,
    z: -17.1,
    facing: -Math.PI / 2,
    shirtColor: '#f59e0b',
    spotName: 'Foundry Gun Shop Alley',
  },
  {
    distributorId: 'dist_vespera',
    x: -36.65,
    z: -9.2,
    facing: -Math.PI / 2,
    shirtColor: '#a855f7',
    spotName: 'Vespera Side Entrance',
  },
  {
    distributorId: 'dist_harbor',
    x: 37.95,
    z: -9.4,
    facing: Math.PI / 2,
    shirtColor: '#0284c7',
    spotName: 'Harbor Loading Dock',
  },
  {
    distributorId: 'dist_apex',
    x: 37.35,
    z: 9.2,
    facing: Math.PI / 2,
    shirtColor: '#10b981',
    spotName: 'Eastside Back Arcade',
  },
];

export const CITY_BUSINESS_SPOTS: CityBusinessSpot[] = [
  {
    businessId: 'biz_bodega',
    x: -30.35,
    z: 6.95,
    facadeX: -31.8,
    facadeZ: 7.9,
    facing: Math.PI,
    accentColor: '#f59e0b',
  },
  {
    businessId: 'biz_laundromat',
    x: -37.85,
    z: 6.95,
    facadeX: -39.4,
    facadeZ: 7.9,
    facing: Math.PI,
    accentColor: '#38bdf8',
  },
  {
    businessId: 'biz_auto',
    x: -23.0,
    z: -6.95,
    facadeX: -23.0,
    facadeZ: -7.9,
    facing: 0,
    accentColor: '#fb923c',
  },
  {
    businessId: 'biz_diner',
    x: -18.15,
    z: -19.05,
    facadeX: -19.1,
    facadeZ: -20.5,
    facing: Math.PI / 2,
    accentColor: '#f43f5e',
  },
  {
    businessId: 'biz_lounge',
    x: -33.2,
    z: -6.95,
    facadeX: -31.6,
    facadeZ: -7.9,
    facing: 0,
    accentColor: '#a855f7',
  },
  {
    businessId: 'biz_records',
    x: -3.75,
    z: 6.95,
    facadeX: -5.2,
    facadeZ: 7.9,
    facing: Math.PI,
    accentColor: '#eab308',
  },
  {
    businessId: 'biz_courier',
    x: 33.5,
    z: -6.85,
    facadeX: 33.5,
    facadeZ: -7.8,
    facing: 0,
    accentColor: '#0ea5e9',
  },
  {
    businessId: 'biz_pharmacy',
    x: -5.9,
    z: -6.95,
    facadeX: -4.8,
    facadeZ: -7.9,
    facing: 0,
    accentColor: '#22c55e',
  },
  {
    businessId: 'biz_bakery',
    x: 34.45,
    z: 6.95,
    facadeX: 33.0,
    facadeZ: 7.9,
    facing: Math.PI,
    accentColor: '#10b981',
  },
  {
    businessId: 'biz_cybercafe',
    x: -24.2,
    z: 29.65,
    facadeX: -24.2,
    facadeZ: 30.6,
    facing: Math.PI,
    accentColor: '#38bdf8',
  },
  {
    businessId: 'biz_roastery',
    x: 5.5,
    z: -18.45,
    facadeX: 5.5,
    facadeZ: -19.4,
    facing: 0,
    accentColor: '#d97706',
  },
  {
    businessId: 'biz_hardware',
    x: -39.25,
    z: -31.6,
    facadeX: -40.2,
    facadeZ: -31.6,
    facing: Math.PI / 2,
    accentColor: '#f97316',
  },
  {
    businessId: 'biz_bistro',
    x: 38.8,
    z: 29.55,
    facadeX: 38.8,
    facadeZ: 30.5,
    facing: Math.PI,
    accentColor: '#f43f5e',
  },
  // Curated Rooftop Businesses (Permanent Rooftop Buildings & Grant Kiosks)
  {
    businessId: 'biz_roof_hydro',
    x: -32.7,
    z: 12.45,
    y: 6.66,
    facadeX: -32.7,
    facadeZ: 11.4,
    facing: Math.PI,
    accentColor: '#22c55e',
  },
  {
    businessId: 'biz_roof_lounge',
    x: -6.2,
    z: 12.45,
    y: 6.86,
    facadeX: -6.2,
    facadeZ: 11.4,
    facing: Math.PI,
    accentColor: '#a855f7',
  },
  {
    businessId: 'biz_roof_apothecary',
    x: 31.6,
    z: 12.5,
    y: 7.46,
    facadeX: 31.6,
    facadeZ: 11.4,
    facing: Math.PI,
    accentColor: '#14b8a6',
  },
  {
    businessId: 'biz_roof_skyexchange',
    x: 6.5,
    z: -24.15,
    y: 7.46,
    facadeX: 6.5,
    facadeZ: -23.0,
    facing: 0,
    accentColor: '#f59e0b',
  },
];

export const POLICE_PATROLS: PolicePatrolRoute[] = [
  {
    id: 'cop_west_patrol',
    speed: 2.25,
    waypoints: [
      { x: -38.8, z: -5.85 },
      { x: -9.2, z: -5.85 },
      { x: -9.2, z: 12.9 },
      { x: -11.15, z: 13.8 },
      { x: -11.15, z: 19.2 },
      { x: -9.2, z: 19.8 },
      { x: -9.2, z: 25.0 },
      { x: -19.35, z: 25.0 },
      { x: -19.35, z: 5.95 },
      { x: -38.8, z: 5.95 },
    ],
  },
  {
    id: 'cop_east_patrol',
    speed: 2.15,
    waypoints: [
      { x: 9.52, z: -26.5 },
      { x: 16.85, z: -25.4 },
      { x: 19.55, z: -25.4 },
      { x: 19.55, z: -15.6 },
      { x: 16.85, z: -15.0 },
      { x: 16.85, z: -5.85 },
      { x: 38.8, z: -5.85 },
      { x: 38.8, z: 5.9 },
      { x: 9.25, z: 5.9 },
      { x: 8.72, z: -13.0 },
      { x: 8.72, z: -15.6 },
      { x: 9.15, z: -17.6 },
      { x: 9.48, z: -19.6 },
    ],
  },
];

export const CITY_SECTORS: CitySectorDef[] = [
  {
    id: 'sec_sw',
    name: 'Westside Slums',
    code: 'SEC-01',
    minX: -48,
    maxX: -17.5,
    minZ: 4,
    maxZ: 38,
    color: '#f59e0b',
    vibe: 'Starter oak duplex basement, corner bodega, greenway rubble lot & tenements',
  },
  {
    id: 'sec_nw',
    name: 'Old Foundry Row',
    code: 'SEC-02',
    minX: -48,
    maxX: -17.5,
    minZ: -38,
    maxZ: -4,
    color: '#a855f7',
    vibe: 'Vespera alley lockup, auto garage, midnight diner, printing press & school lot',
  },
  {
    id: 'sec_cs',
    name: 'Midtown Arcade',
    code: 'SEC-03',
    minX: -10.5,
    maxX: 10.5,
    minZ: 4,
    maxZ: 38,
    color: '#eab308',
    vibe: 'Wax & Decks vinyl shop, clock & pawn, Carnegie Library & Starlight Cinema',
  },
  {
    id: 'sec_cn',
    name: 'Civic Square',
    code: 'SEC-04',
    minX: -10.5,
    maxX: 10.5,
    minZ: -38,
    maxZ: -4,
    color: '#22c55e',
    vibe: 'Northside Apothecary, Union Hall #402, St. Jude brownstones & roastery',
  },
  {
    id: 'sec_ne',
    name: 'Harbor Freight District',
    code: 'SEC-05',
    minX: 17.5,
    maxX: 48,
    minZ: -38,
    maxZ: -4,
    color: '#38bdf8',
    vibe: 'Eastside Logistics warehouse, Harbor Courier, customs annex & Metro Precinct',
  },
  {
    id: 'sec_se',
    name: 'Eastside Commons',
    code: 'SEC-06',
    minX: 17.5,
    maxX: 48,
    minZ: 4,
    maxZ: 38,
    color: '#10b981',
    vibe: 'Apex cold-storage bunker, wellness bakery, boiler works, fire hall & hospital',
  },
];

export const BUILDING_RENOVATION_SPOTS: BuildingRenovationSpot[] = [
  {
    buildingId: 'b_home_1',
    x: -43.2,
    z: 28.1,
    facadeX: -45.2,
    facadeZ: 29.28,
    facing: Math.PI,
  },
  {
    buildingId: 'b_sw_1',
    x: -25.65,
    z: 6.95,
    facadeX: -24.3,
    facadeZ: 7.9,
    facing: Math.PI,
  },
  {
    buildingId: 'b_sw_4',
    x: -39.45,
    z: 20.8,
    facadeX: -40.4,
    facadeZ: 20.8,
    facing: Math.PI / 2,
  },
  {
    buildingId: 'b_nw_4',
    x: -38.35,
    z: -19.2,
    facadeX: -39.3,
    facadeZ: -19.2,
    facing: Math.PI / 2,
  },
  {
    buildingId: 'b_nw_5',
    x: -42.95,
    z: -6.85,
    facadeX: -41.6,
    facadeZ: -7.8,
    facing: 0,
  },
  {
    buildingId: 'b_cs_2',
    x: 4.9,
    z: 6.95,
    facadeX: 3.8,
    facadeZ: 7.9,
    facing: Math.PI,
  },
  {
    buildingId: 'b_cs_3',
    x: 0.0,
    z: 25.55,
    facadeX: 0.0,
    facadeZ: 26.7,
    facing: Math.PI,
  },
  {
    buildingId: 'b_cn_2',
    x: 4.0,
    z: -6.85,
    facadeX: 4.0,
    facadeZ: -7.9,
    facing: 0,
  },
  {
    buildingId: 'b_ne_1',
    x: 25.4,
    z: -6.85,
    facadeX: 23.5,
    facadeZ: -7.8,
    facing: 0,
  },
  {
    buildingId: 'b_se_1',
    x: 25.1,
    z: 6.85,
    facadeX: 23.4,
    facadeZ: 7.8,
    facing: Math.PI,
  },
  {
    buildingId: 'b_cn_3',
    x: -9.55,
    z: -20.95,
    facadeX: -8.2,
    facadeZ: -22.4,
    facing: -Math.PI / 2,
  },
  {
    buildingId: 'b_ne_4',
    x: 21.4,
    z: -27.65,
    facadeX: 21.4,
    facadeZ: -28.6,
    facing: 0,
  },
];

export const CIVIC_LOT_SPOTS: CivicLotSpot[] = [
  { upgradeId: 'greenwayPark', x: -25.0, z: 17.6, facing: Math.PI },
  { upgradeId: 'newApartments', x: -33.2, z: 25.1, facing: Math.PI },
  { upgradeId: 'publicLibrary', x: -5.2, z: 17.4, facing: -Math.PI / 2 },
  { upgradeId: 'publicSchool', x: -28.4, z: -22.8, facing: 0 },
  { upgradeId: 'policeStation', x: 26.2, z: -21.2, facing: 0 },
  { upgradeId: 'fireStation', x: 22.0, z: 19.6, facing: Math.PI },
  { upgradeId: 'communityHospital', x: 35.0, z: 19.4, facing: Math.PI },
  { upgradeId: 'streetlights', x: -0.6, z: -7.1, facing: 0 },
  { upgradeId: 'repavedRoads', x: -0.9, z: 7.1, facing: Math.PI },
  { upgradeId: 'transitShelters', x: 28.8, z: -6.85, facing: 0 },
];

const GROUND_STAIR_FOOTPRINT_COLLIDERS: AABBBox[] = ELEVATED_DECK_SURFACES.filter(
  (s) => s.rampAxis && Math.min(s.rampStartY ?? s.y, s.rampEndY ?? s.y) < 0.3
).map((s) => ({
  minX: s.minX - 0.2,
  maxX: s.maxX + 0.2,
  minZ: s.minZ - 0.2,
  maxZ: s.maxZ + 0.2,
}));

export const CITIZEN_AVOID_COLLIDERS: AABBBox[] = [
  ...CITY_COLLIDERS,
  ...SUBWAY_FULL_PIT_COLLIDERS,
  ...GROUND_STAIR_FOOTPRINT_COLLIDERS,
  ...GROUND_PROP_AND_NPC_COLLIDERS.map((c) => c.box),
  ...ELEVATED_DECK_POST_COLLIDERS.map((c) => c.box),
  ...DISTRIBUTOR_SPOTS.map((d) => ({
    minX: d.x - 0.38,
    maxX: d.x + 0.38,
    minZ: d.z - 0.38,
    maxZ: d.z + 0.38,
  })),
  ...CIVIC_LOT_SPOTS.map((c) => ({
    minX: c.x - 0.34,
    maxX: c.x + 0.34,
    minZ: c.z - 0.34,
    maxZ: c.z + 0.34,
  })),
];

export function getCitizenAvoidColliders(state?: CityColliderState): AABBBox[] {
  return [
    ...getActiveCityColliders(0.09, true, state),
    ...SUBWAY_FULL_PIT_COLLIDERS,
    ...GROUND_STAIR_FOOTPRINT_COLLIDERS,
  ];
}

export function resolveCircleCollisions(
  x: number,
  z: number,
  radius: number,
  colliders: AABBBox[],
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
): { x: number; z: number } {
  let rx = Math.max(bounds.minX + radius, Math.min(bounds.maxX - radius, x));
  let rz = Math.max(bounds.minZ + radius, Math.min(bounds.maxZ - radius, z));

  for (let pass = 0; pass < 3; pass++) {
    for (const box of colliders) {
      const closestX = Math.max(box.minX, Math.min(rx, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(rz, box.maxZ));
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          rx += (dx / dist) * push;
          rz += (dz / dist) * push;
        } else {
          const penLeft = Math.abs(rx - box.minX);
          const penRight = Math.abs(box.maxX - rx);
          const penTop = Math.abs(rz - box.minZ);
          const penBottom = Math.abs(box.maxZ - rz);
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);
          if (minPen === penLeft) rx = box.minX - radius;
          else if (minPen === penRight) rx = box.maxX + radius;
          else if (minPen === penTop) rz = box.minZ - radius;
          else rz = box.maxZ + radius;
        }
      }
    }
    rx = Math.max(bounds.minX + radius, Math.min(bounds.maxX - radius, rx));
    rz = Math.max(bounds.minZ + radius, Math.min(bounds.maxZ - radius, rz));
  }

  return { x: rx, z: rz };
}

export function isPointClearOfColliders(
  x: number,
  z: number,
  clearance: number,
  colliders: AABBBox[],
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
): boolean {
  if (
    x < bounds.minX + clearance ||
    x > bounds.maxX - clearance ||
    z < bounds.minZ + clearance ||
    z > bounds.maxZ - clearance
  ) {
    return false;
  }
  const cSq = clearance * clearance;
  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    const cx = x < b.minX ? b.minX : x > b.maxX ? b.maxX : x;
    const cz = z < b.minZ ? b.minZ : z > b.maxZ ? b.maxZ : z;
    const dx = x - cx;
    const dz = z - cz;
    if (dx * dx + dz * dz < cSq) {
      return false;
    }
  }
  return true;
}

const STEER_OFFSETS = [0, 0.3, -0.3, 0.62, -0.62, 0.96, -0.96, 1.32, -1.32, 1.72, -1.72];

export function steerClearStep(
  x: number,
  z: number,
  targetX: number,
  targetZ: number,
  stepDist: number,
  radius: number,
  colliders: AABBBox[],
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
  detourBias = 1,
  dynamicCircles: Array<{ x: number; z: number; r: number }> = []
): { x: number; z: number; dirX: number; dirZ: number; blockedAhead: boolean } {
  const toX = targetX - x;
  const toZ = targetZ - z;
  const distToTarget = Math.hypot(toX, toZ);
  if (distToTarget < 0.0001 || stepDist <= 0) {
    return { x, z, dirX: 0, dirZ: 1, blockedAhead: false };
  }

  const baseAngle = Math.atan2(toX, toZ);
  const probeNear = Math.min(0.45, Math.max(stepDist, Math.min(distToTarget, 0.45)));
  const probeMid = Math.min(0.95, Math.max(stepDist * 1.6, Math.min(distToTarget, 0.95)));
  const probeFar = Math.min(1.65, Math.max(stepDist * 2.5, Math.min(distToTarget, 1.65)));
  const avoidClearance = radius + 0.18;

  let bestScore = -Infinity;
  let bestAngle = baseAngle;
  let straightBlocked = false;

  for (let idx = 0; idx < STEER_OFFSETS.length; idx++) {
    const rawOff = STEER_OFFSETS[idx];
    const off = rawOff === 0 ? 0 : rawOff * (detourBias >= 0 ? 1 : -1);
    const ang = baseAngle + off;
    const ux = Math.sin(ang);
    const uz = Math.cos(ang);

    const p1x = x + ux * probeNear;
    const p1z = z + uz * probeNear;
    const p2x = x + ux * probeMid;
    const p2z = z + uz * probeMid;
    const p3x = x + ux * probeFar;
    const p3z = z + uz * probeFar;

    const clearNear = isPointClearOfColliders(p1x, p1z, avoidClearance, colliders, bounds);
    const clearMid =
      probeMid <= probeNear + 0.05 ||
      isPointClearOfColliders(p2x, p2z, radius + 0.14, colliders, bounds);
    const clearFar =
      probeFar <= probeMid + 0.05 ||
      isPointClearOfColliders(p3x, p3z, radius + 0.1, colliders, bounds);

    if (idx === 0 && (!clearNear || !clearMid || !clearFar)) {
      straightBlocked = true;
    }

    let dynPenalty = 0;
    for (let j = 0; j < dynamicCircles.length; j++) {
      const dc = dynamicCircles[j];
      const d1 = Math.hypot(p1x - dc.x, p1z - dc.z);
      const minD = radius + dc.r + 0.25;
      if (d1 < minD) {
        dynPenalty += (minD - d1) * 4.5;
      }
      if (probeMid > probeNear + 0.05) {
        const d2 = Math.hypot(p2x - dc.x, p2z - dc.z);
        if (d2 < minD) {
          dynPenalty += (minD - d2) * 2.2;
        }
      }
    }

    const goalAlign = Math.cos(off);
    const score =
      (clearNear ? 6.0 : -9.0) +
      (clearMid ? 4.2 : -5.5) +
      (clearFar ? 2.8 : -2.6) +
      goalAlign * 2.3 -
      Math.abs(off) * 0.42 -
      dynPenalty;

    if (score > bestScore) {
      bestScore = score;
      bestAngle = ang;
    }
    if (idx === 0 && clearNear && clearMid && clearFar && dynPenalty === 0) {
      bestAngle = ang;
      break;
    }
  }

  const chosenUx = Math.sin(bestAngle);
  const chosenUz = Math.cos(bestAngle);
  const rawNextX = x + chosenUx * stepDist;
  const rawNextZ = z + chosenUz * stepDist;
  const resolved = resolveCircleCollisions(rawNextX, rawNextZ, radius, colliders, bounds);

  return {
    x: resolved.x,
    z: resolved.z,
    dirX: chosenUx,
    dirZ: chosenUz,
    blockedAhead: straightBlocked,
  };
}

