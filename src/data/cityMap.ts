import {
  CityBusinessId,
  CityUpgradeId,
  FacilityTierId,
  GrowPropertyId,
  PropertyKind,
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
    id: 'b_sw_1',
    name: 'Duplex Basement Front',
    x: -24.3,
    z: 10.7,
    w: 6.6,
    h: 7.4,
    d: 5.6,
    color: '#5a4d44',
    upgradedColor: '#c9b39b',
    roofColor: '#29221d',
    accentColor: '#34d399',
    slumStyle: 'brick',
    archStyle: 'duplex_porch',
    signText: '214 OAK DUPLEX',
    signSubtext: 'BASEMENT ACCESS · UNIT B',
    signBg: '#1c2520',
    signFg: '#a7f3d0',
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
    color: '#734836',
    upgradedColor: '#d99b72',
    roofColor: '#2c1e18',
    accentColor: '#f59e0b',
    slumStyle: 'brick',
    archStyle: 'storefront_awning',
    signText: 'WEST CORNER BODEGA',
    signSubtext: 'DELI · COFFEE · OPEN 24H',
    signBg: '#451a03',
    signFg: '#fde68a',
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
    color: '#465866',
    upgradedColor: '#cbd5e1',
    roofColor: '#1e293b',
    accentColor: '#38bdf8',
    slumStyle: 'concrete',
    archStyle: 'storefront_glass',
    signText: 'SUDS & SPIN',
    signSubtext: 'WASH · DRY · FOLD',
    signBg: '#0c2742',
    signFg: '#bae6fd',
    signFacing: 'north',
  },
  {
    id: 'b_sw_4',
    name: 'Westgate Arms Tenement',
    x: -43.6,
    z: 20.8,
    w: 6.4,
    h: 9.8,
    d: 7.2,
    color: '#47423e',
    upgradedColor: '#b5846e',
    roofColor: '#1c1917',
    accentColor: '#fbbf24',
    slumStyle: 'brick',
    archStyle: 'tenement_fire_escape',
    signText: 'WESTGATE ARMS',
    signSubtext: 'RESIDENTIAL WALKUP #4',
    signBg: '#292524',
    signFg: '#fef3c7',
    signFacing: 'east',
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
    color: '#4e5563',
    upgradedColor: '#b8c4d4',
    roofColor: '#1e2430',
    accentColor: '#fb923c',
    slumStyle: 'tin',
    archStyle: 'garage_bay',
    signText: 'KOWALSKI AUTO',
    signSubtext: 'TIRES · HARDWARE · BRAKES',
    signBg: '#431407',
    signFg: '#fed7aa',
    signFacing: 'south',
  },
  {
    id: 'b_nw_2',
    name: 'Backroom Lockup & Lounge',
    x: -31.6,
    z: -10.8,
    w: 8.4,
    h: 8.6,
    d: 5.8,
    color: '#524959',
    upgradedColor: '#a693bd',
    roofColor: '#231f29',
    accentColor: '#a855f7',
    slumStyle: 'brick',
    archStyle: 'club_marquee',
    signText: 'VESPERA LOUNGE',
    signSubtext: 'PRIVATE CLUB · LOCKUP',
    signBg: '#2e1065',
    signFg: '#e9d5ff',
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
    color: '#634349',
    upgradedColor: '#e2d8d6',
    roofColor: '#281e20',
    accentColor: '#f43f5e',
    slumStyle: 'tin',
    archStyle: 'retro_diner',
    signText: 'MIDNIGHT DINER',
    signSubtext: 'GRILL · PIE · ESPRESSO',
    signBg: '#4c0519',
    signFg: '#fecdd3',
    signFacing: 'east',
  },
  {
    id: 'b_nw_4',
    name: 'Foundry Lofts Building',
    x: -42.6,
    z: -19.2,
    w: 6.6,
    h: 10.6,
    d: 7.0,
    color: '#3f3f46',
    upgradedColor: '#9fb2c7',
    roofColor: '#18181b',
    accentColor: '#94a3b8',
    slumStyle: 'concrete',
    archStyle: 'tenement_fire_escape',
    signText: 'FOUNDRY LOFTS',
    signSubtext: 'INDUSTRIAL APTS #9',
    signBg: '#1e293b',
    signFg: '#e2e8f0',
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
    color: '#5c4b43',
    upgradedColor: '#c2937a',
    roofColor: '#29201c',
    accentColor: '#f59e0b',
    slumStyle: 'brick',
    archStyle: 'industrial_sawtooth',
    signText: 'FOUNDRY PRESS',
    signSubtext: 'OFFSET PRINT & CELLAR',
    signBg: '#292524',
    signFg: '#fde68a',
    signFacing: 'south',
  },
  {
    id: 'b_nw_6',
    name: 'Foundry Stacked Lofts',
    x: -21.2,
    z: -31.8,
    w: 5.6,
    h: 10.2,
    d: 6.4,
    color: '#4b4540',
    upgradedColor: '#bf9b86',
    roofColor: '#1f1c1a',
    accentColor: '#38bdf8',
    slumStyle: 'brick',
    archStyle: 'tenement_fire_escape',
    signText: 'FOUNDRY LOFTS 2F',
    signSubtext: 'STACKED APTS · UNIT 2B',
    signBg: '#172554',
    signFg: '#bae6fd',
    signFacing: 'south',
  },

  // ============================================
  // BLOCK 3 — MIDTOWN ARCADE (CS: x -10.5..10.5, z 4..38)
  // ============================================
  {
    id: 'b_cs_1',
    name: 'Wax & Decks Vinyl Shop',
    x: -5.2,
    z: 10.7,
    w: 6.0,
    h: 6.6,
    d: 5.6,
    color: '#534766',
    upgradedColor: '#cab8e0',
    roofColor: '#211d2e',
    accentColor: '#eab308',
    slumStyle: 'brick',
    archStyle: 'storefront_awning',
    signText: 'WAX & DECKS',
    signSubtext: 'VINYL · SYNTHS · SKATE',
    signBg: '#3b2f0b',
    signFg: '#fef08a',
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
    color: '#5c5346',
    upgradedColor: '#d4be98',
    roofColor: '#27221b',
    accentColor: '#fbbf24',
    slumStyle: 'brick',
    archStyle: 'clocktower_gable',
    signText: 'MIDTOWN CLOCK & PAWN',
    signSubtext: 'WATCH REPAIR · ESTATE',
    signBg: '#2e2415',
    signFg: '#fde68a',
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
    color: '#4e3f52',
    upgradedColor: '#d1b5c9',
    roofColor: '#1f1822',
    accentColor: '#fb7185',
    slumStyle: 'concrete',
    archStyle: 'cinema_marquee',
    signText: 'STARLIGHT CINEMA',
    signSubtext: 'DOUBLE FEATURE · 35MM',
    signBg: '#4c0519',
    signFg: '#ffe4e6',
    signFacing: 'north',
  },

  // ============================================
  // BLOCK 4 — CIVIC SQUARE (CN: x -10.5..10.5, z -38..-4)
  // ============================================
  {
    id: 'b_cn_1',
    name: 'Northside Apothecary',
    x: -4.8,
    z: -10.7,
    w: 6.2,
    h: 6.8,
    d: 5.6,
    color: '#455b53',
    upgradedColor: '#b7d4c8',
    roofColor: '#1b2622',
    accentColor: '#22c55e',
    slumStyle: 'brick',
    archStyle: 'apothecary_gable',
    signText: 'NORTHSIDE APOTHECARY',
    signSubtext: 'HERBS · TONICS · COMPOUND',
    signBg: '#064e3b',
    signFg: '#a7f3d0',
    signFacing: 'south',
  },
  {
    id: 'b_cn_2',
    name: 'Local Union Hall 402',
    x: 4.0,
    z: -10.7,
    w: 7.0,
    h: 8.4,
    d: 5.6,
    color: '#5b564e',
    upgradedColor: '#dcd5c9',
    roofColor: '#25231f',
    accentColor: '#38bdf8',
    slumStyle: 'concrete',
    archStyle: 'civic_columns',
    signText: 'UNION HALL #402',
    signSubtext: 'TRADES · LABOR COUNCIL',
    signBg: '#0f172a',
    signFg: '#e0f2fe',
    signFacing: 'south',
  },
  {
    id: 'b_cn_3',
    name: 'St. Jude Brownstones',
    x: -3.6,
    z: -22.4,
    w: 9.2,
    h: 9.2,
    d: 6.0,
    color: '#6b483d',
    upgradedColor: '#bf7963',
    roofColor: '#2b1d19',
    accentColor: '#fbbf24',
    slumStyle: 'brick',
    archStyle: 'brownstone_stoop',
    signText: 'ST. JUDE TERRACE',
    signSubtext: 'HISTORIC BROWNSTONES',
    signBg: '#3b1d14',
    signFg: '#fde68a',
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
    color: '#5e4b40',
    upgradedColor: '#cfa588',
    roofColor: '#261e1a',
    accentColor: '#d97706',
    slumStyle: 'brick',
    archStyle: 'storefront_awning',
    signText: 'COPPER KETTLE',
    signSubtext: 'ROASTERY & COLD BREW',
    signBg: '#451a03',
    signFg: '#fef3c7',
    signFacing: 'east',
  },
  {
    id: 'b_cn_5',
    name: 'Midtown Business Center',
    x: -0.5,
    z: -32.2,
    w: 9.4,
    h: 11.4,
    d: 5.8,
    color: '#3c4858',
    upgradedColor: '#9fb8d4',
    roofColor: '#192230',
    accentColor: '#38bdf8',
    slumStyle: 'concrete',
    archStyle: 'modern_office',
    signText: 'MIDTOWN BIZ CENTER',
    signSubtext: '2F SUITES · 3F PENTHOUSE',
    signBg: '#0f172a',
    signFg: '#bae6fd',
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
    color: '#434b56',
    upgradedColor: '#9fb4cc',
    roofColor: '#1e242c',
    accentColor: '#60a5fa',
    slumStyle: 'tin',
    archStyle: 'industrial_sawtooth',
    signText: 'EASTSIDE LOGISTICS',
    signSubtext: 'BAY 03 · COLD FREIGHT',
    signBg: '#172554',
    signFg: '#bfdbfe',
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
    color: '#475569',
    upgradedColor: '#b9cadc',
    roofColor: '#1e293b',
    accentColor: '#0ea5e9',
    slumStyle: 'concrete',
    archStyle: 'garage_bay',
    signText: 'HARBOR COURIER',
    signSubtext: 'PARCEL & VAN DISPATCH',
    signBg: '#082f49',
    signFg: '#bae6fd',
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
    color: '#4c545e',
    upgradedColor: '#b8c3cf',
    roofColor: '#1f2429',
    accentColor: '#94a3b8',
    slumStyle: 'tin',
    archStyle: 'industrial_sawtooth',
    signText: 'PIER 7 CUSTOMS',
    signSubtext: 'MANIFESTS & BONDED BAY',
    signBg: '#1e293b',
    signFg: '#cbd5e1',
    signFacing: 'west',
  },

  // ============================================
  // BLOCK 6 — EASTSIDE COMMONS (SE: x 17.5..48, z 4..38)
  // ============================================
  {
    id: 'b_se_1',
    name: 'Apex Cold-Storage Front',
    x: 23.4,
    z: 10.8,
    w: 8.2,
    h: 8.8,
    d: 6.0,
    color: '#475569',
    upgradedColor: '#b2ccd6',
    roofColor: '#1c2430',
    accentColor: '#22d3ee',
    slumStyle: 'concrete',
    archStyle: 'bunker_concrete',
    signText: 'APEX COLD STORAGE',
    signSubtext: 'SUB-LEVEL CRYO VAULTS',
    signBg: '#0f172a',
    signFg: '#a5f3fc',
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
    color: '#735344',
    upgradedColor: '#dec8b4',
    roofColor: '#2c201a',
    accentColor: '#10b981',
    slumStyle: 'brick',
    archStyle: 'storefront_awning',
    signText: 'EASTSIDE BAKERY',
    signSubtext: 'SOURDOUGH & WELLNESS',
    signBg: '#064e3b',
    signFg: '#d1fae5',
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
    color: '#544a45',
    upgradedColor: '#c4a695',
    roofColor: '#221e1c',
    accentColor: '#f97316',
    slumStyle: 'brick',
    archStyle: 'industrial_sawtooth',
    signText: 'CANAL BOILER WORKS',
    signSubtext: 'STEAM & IRON FABRICATION',
    signBg: '#292524',
    signFg: '#fed7aa',
    signFacing: 'west',
  },
];

export const CIVIC_SLUM_LOTS: CivicSlumLot[] = [
  {
    upgradeId: 'greenwayPark',
    name: 'Greenway Community Park',
    slumName: 'SW Rubble & Dumpster Lot',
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

export const ELEVATED_DECK_SURFACES: ElevatedDeckSurface[] = [
  // Foundry Stacked Lofts (b_nw_6): East-to-West stair + 2F South balcony
  {
    id: 'b_nw_6_stair',
    minX: -22.2,
    maxX: -18.0,
    minZ: -26.85,
    maxZ: -25.15,
    y: 0.08,
    rampAxis: 'x',
    rampMinCoord: -22.2,
    rampMaxCoord: -18.0,
    rampStartY: 3.15,
    rampEndY: 0.08,
    maxActiveY: 4.2,
  },
  {
    id: 'b_nw_6_balcony',
    minX: -23.8,
    maxX: -18.5,
    minZ: -28.6,
    maxZ: -26.75,
    y: 3.15,
    minActiveY: 1.4,
    maxActiveY: 4.5,
  },

  // Midtown Business Center (b_cn_5): Ground->2F stair, 2F balcony, 2F->3F stair, 3F terrace
  {
    id: 'b_cn_5_stair_2f',
    minX: -5.1,
    maxX: -0.5,
    minZ: -27.55,
    maxZ: -25.95,
    y: 0.08,
    rampAxis: 'x',
    rampMinCoord: -5.1,
    rampMaxCoord: -0.5,
    rampStartY: 0.08,
    rampEndY: 3.15,
    maxActiveY: 4.2,
  },
  {
    id: 'b_cn_5_balcony_2f',
    minX: -2.2,
    maxX: 5.7,
    minZ: -29.3,
    maxZ: -27.45,
    y: 3.15,
    minActiveY: 1.4,
    maxActiveY: 4.8,
  },
  {
    id: 'b_cn_5_stair_3f',
    minX: 4.2,
    maxX: 5.75,
    minZ: -33.4,
    maxZ: -28.6,
    y: 3.15,
    rampAxis: 'z',
    rampMinCoord: -33.4,
    rampMaxCoord: -28.6,
    rampStartY: 6.2,
    rampEndY: 3.15,
    minActiveY: 1.6,
    maxActiveY: 7.5,
  },
  {
    id: 'b_cn_5_terrace_3f',
    minX: 1.4,
    maxX: 5.75,
    minZ: -35.1,
    maxZ: -32.9,
    y: 6.2,
    minActiveY: 4.2,
    maxActiveY: 7.8,
  },

  // Canal Boiler Works (b_se_3): West alley stair + 2F catwalk
  {
    id: 'b_se_3_stair',
    minX: 37.85,
    maxX: 39.4,
    minZ: 7.1,
    maxZ: 11.9,
    y: 0.08,
    rampAxis: 'z',
    rampMinCoord: 7.1,
    rampMaxCoord: 11.9,
    rampStartY: 0.08,
    rampEndY: 3.15,
    maxActiveY: 4.2,
  },
  {
    id: 'b_se_3_catwalk',
    minX: 37.85,
    maxX: 39.4,
    minZ: 11.8,
    maxZ: 15.8,
    y: 3.15,
    minActiveY: 1.4,
    maxActiveY: 4.5,
  },
];

export function getCityGroundElevation(x: number, z: number, currentY = 0.08): number {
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
          return 0.08 + (sub.floorY - 0.08) * t;
        }
        return sub.floorY;
      } else {
        const stairStartZ = zMax - stairLen;
        if (z >= stairStartZ) {
          const t = Math.max(0, Math.min(1, (zMax - z) / stairLen));
          return 0.08 + (sub.floorY - 0.08) * t;
        }
        return sub.floorY;
      }
    }
  }

  // 2. Check elevated stacked stair flights & balconies (pick closest reachable surface >= currentY - 2)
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
      surfY = (deck.rampStartY ?? 0.08) + ((deck.rampEndY ?? 3.15) - (deck.rampStartY ?? 0.08)) * t;
    } else if (
      deck.rampAxis === 'z' &&
      deck.rampMinCoord !== undefined &&
      deck.rampMaxCoord !== undefined
    ) {
      const t = Math.max(
        0,
        Math.min(1, (z - deck.rampMinCoord) / Math.max(0.01, deck.rampMaxCoord - deck.rampMinCoord))
      );
      surfY = (deck.rampStartY ?? 0.08) + ((deck.rampEndY ?? 3.15) - (deck.rampStartY ?? 0.08)) * t;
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

  // Fallback sidewalk/road ground level
  return 0.08;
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
  { x: -29.5, z: 3.35, rotY: Math.PI / 2, paint: '#b45309', variant: 'sedan' },
  { x: 29.5, z: -3.35, rotY: -Math.PI / 2, paint: '#334155', variant: 'van' },
  { x: -17.1, z: 20.5, rotY: 0, paint: '#7f1d1d', variant: 'pickup' },
  { x: 17.1, z: -18.5, rotY: Math.PI, paint: '#1e3a8a', variant: 'sedan' },
  { x: 6.8, z: 3.35, rotY: Math.PI / 2, paint: '#eab308', variant: 'taxi' },
  { x: -6.8, z: -3.35, rotY: -Math.PI / 2, paint: '#4c1d95', variant: 'sedan' },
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

// Greenway Park central fountain / rubble obstacle (r ~ 1.65)
export const GREENWAY_FEATURE_COLLIDERS: AABBBox[] = [
  { minX: -26.75, maxX: -23.25, minZ: 21.05, maxZ: 24.55 },
];

const SUBWAY_FULL_PIT_COLLIDERS: AABBBox[] = SUBWAY_STATIONS.map((sub) => ({
  minX: sub.x - sub.w / 2 - 0.55,
  maxX: sub.x + sub.w / 2 + 0.55,
  minZ: sub.z - sub.d / 2 - 0.55,
  maxZ: sub.z + sub.d / 2 + 0.55,
}));

export const CITY_COLLIDERS: AABBBox[] = [
  ...CITY_BUILDINGS.map((b) => ({
    minX: b.x - b.w / 2 - 0.35,
    maxX: b.x + b.w / 2 + 0.35,
    minZ: b.z - b.d / 2 - 0.35,
    maxZ: b.z + b.d / 2 + 0.35,
  })),
  ...CIVIC_SLUM_LOTS.filter((l) => l.hasCollider).map((l) => ({
    minX: l.x - l.w / 2 + 0.4,
    maxX: l.x + l.w / 2 - 0.4,
    minZ: l.z - l.d / 2 + 0.4,
    maxZ: l.z + l.d / 2 - 0.4,
  })),
  ...SUBWAY_PARAPET_COLLIDERS,
  ...GREENWAY_FEATURE_COLLIDERS,
  ...PARKED_CAR_COLLIDERS,
];

export const CITIZEN_AVOID_COLLIDERS: AABBBox[] = [
  ...CITY_COLLIDERS,
  ...SUBWAY_FULL_PIT_COLLIDERS,
  // Keep pedestrians on perimeter paths around Greenway Park rather than walking over dumpsters/fountain/gazebo
  { minX: -29.4, maxX: -20.6, minZ: 19.3, maxZ: 26.3 },
];

export const FACILITY_PORTALS: Record<GrowPropertyId, FacilityPortal> = {
  // Tier 1 Starters
  prop_oak_basement: {
    propertyId: 'prop_oak_basement',
    tierId: 'basement',
    kind: 'street',
    x: -24.5,
    y: 0.08,
    z: 7.25,
    spawnOutX: -24.5,
    spawnOutY: 0.08,
    spawnOutZ: 5.8,
    facing: Math.PI,
    buildingId: 'b_sw_1',
  },
  prop_canal_subway: {
    propertyId: 'prop_canal_subway',
    tierId: 'basement',
    kind: 'subway',
    x: -34.8,
    y: -1.65,
    z: 22.45,
    spawnOutX: -34.8,
    spawnOutY: -1.65,
    spawnOutZ: 21.4,
    facing: Math.PI,
    buildingId: 'subway_west',
  },
  prop_foundry_cellar: {
    propertyId: 'prop_foundry_cellar',
    tierId: 'basement',
    kind: 'street',
    x: -39.2,
    y: 0.08,
    z: -7.15,
    spawnOutX: -39.2,
    spawnOutY: 0.08,
    spawnOutZ: -5.8,
    facing: 0,
    buildingId: 'b_nw_5',
  },

  // Tier 2 Commercial & Stacked
  prop_vespera_lockup: {
    propertyId: 'prop_vespera_lockup',
    tierId: 'studio',
    kind: 'street',
    x: -29.8,
    y: 0.08,
    z: -7.25,
    spawnOutX: -29.8,
    spawnOutY: 0.08,
    spawnOutZ: -5.8,
    facing: 0,
    buildingId: 'b_nw_2',
  },
  prop_midtown_biz_2f: {
    propertyId: 'prop_midtown_biz_2f',
    tierId: 'studio',
    kind: 'stacked_2f',
    x: -0.8,
    y: 3.15,
    z: -29.15,
    spawnOutX: -0.8,
    spawnOutY: 3.15,
    spawnOutZ: -28.1,
    facing: 0,
    buildingId: 'b_cn_5',
  },
  prop_foundry_loft_2f: {
    propertyId: 'prop_foundry_loft_2f',
    tierId: 'studio',
    kind: 'stacked_2f',
    x: -20.2,
    y: 3.15,
    z: -28.45,
    spawnOutX: -20.2,
    spawnOutY: 3.15,
    spawnOutZ: -27.5,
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
    z: 36.25,
    spawnOutX: 24.5,
    spawnOutY: -1.65,
    spawnOutZ: 35.2,
    facing: Math.PI,
    buildingId: 'subway_commons',
  },
  prop_eastside_warehouse: {
    propertyId: 'prop_eastside_warehouse',
    tierId: 'warehouse',
    kind: 'street',
    x: 21.8,
    y: 0.08,
    z: -7.15,
    spawnOutX: 21.8,
    spawnOutY: 0.08,
    spawnOutZ: -5.7,
    facing: 0,
    buildingId: 'b_ne_1',
  },
  prop_boiler_annex: {
    propertyId: 'prop_boiler_annex',
    tierId: 'warehouse',
    kind: 'stacked_2f',
    x: 39.25,
    y: 3.15,
    z: 13.8,
    spawnOutX: 38.4,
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
    z: -34.05,
    spawnOutX: 42.5,
    spawnOutY: -1.65,
    spawnOutZ: -33.0,
    facing: 0,
    buildingId: 'subway_harbor',
  },
  prop_apex_bunker: {
    propertyId: 'prop_apex_bunker',
    tierId: 'bunker',
    kind: 'street',
    x: 21.7,
    y: 0.08,
    z: 7.15,
    spawnOutX: 21.7,
    spawnOutY: 0.08,
    spawnOutZ: 5.7,
    facing: Math.PI,
    buildingId: 'b_se_1',
  },
  prop_skyline_penthouse: {
    propertyId: 'prop_skyline_penthouse',
    tierId: 'bunker',
    kind: 'stacked_3f',
    x: 1.5,
    y: 6.2,
    z: -33.9,
    spawnOutX: 2.5,
    spawnOutY: 6.2,
    spawnOutZ: -33.9,
    facing: Math.PI / 2,
    buildingId: 'b_cn_5',
  },
};

export const DISTRIBUTOR_SPOTS: DistributorSpot[] = [
  {
    distributorId: 'dist_dante',
    x: -28.25,
    z: 6.1,
    facing: 0.4,
    shirtColor: '#f59e0b',
    spotName: 'West Corner Bodega Alley',
  },
  {
    distributorId: 'dist_vespera',
    x: -37.0,
    z: -6.4,
    facing: 0.2,
    shirtColor: '#a855f7',
    spotName: 'Vespera Side Entrance',
  },
  {
    distributorId: 'dist_harbor',
    x: 38.4,
    z: -6.5,
    facing: -0.4,
    shirtColor: '#0284c7',
    spotName: 'Harbor Loading Dock',
  },
  {
    distributorId: 'dist_apex',
    x: 38.0,
    z: 6.1,
    facing: 3.14,
    shirtColor: '#10b981',
    spotName: 'Eastside Back Arcade',
  },
];

export const CITY_BUSINESS_SPOTS: CityBusinessSpot[] = [
  {
    businessId: 'biz_bodega',
    x: -31.8,
    z: 7.0,
    facadeX: -31.8,
    facadeZ: 7.82,
    facing: Math.PI,
    accentColor: '#f59e0b',
  },
  {
    businessId: 'biz_laundromat',
    x: -39.4,
    z: 7.0,
    facadeX: -39.4,
    facadeZ: 7.82,
    facing: Math.PI,
    accentColor: '#38bdf8',
  },
  {
    businessId: 'biz_auto',
    x: -23.0,
    z: -7.0,
    facadeX: -23.0,
    facadeZ: -7.82,
    facing: 0,
    accentColor: '#fb923c',
  },
  {
    businessId: 'biz_diner',
    x: -18.0,
    z: -20.5,
    facadeX: -19.02,
    facadeZ: -20.5,
    facing: -Math.PI / 2,
    accentColor: '#f43f5e',
  },
  {
    businessId: 'biz_lounge',
    x: -33.6,
    z: -7.0,
    facadeX: -33.6,
    facadeZ: -7.82,
    facing: 0,
    accentColor: '#a855f7',
  },
  {
    businessId: 'biz_records',
    x: -5.2,
    z: 7.0,
    facadeX: -5.2,
    facadeZ: 7.82,
    facing: Math.PI,
    accentColor: '#eab308',
  },
  {
    businessId: 'biz_courier',
    x: 33.5,
    z: -6.9,
    facadeX: 33.5,
    facadeZ: -7.72,
    facing: 0,
    accentColor: '#0ea5e9',
  },
  {
    businessId: 'biz_pharmacy',
    x: -4.8,
    z: -7.0,
    facadeX: -4.8,
    facadeZ: -7.82,
    facing: 0,
    accentColor: '#22c55e',
  },
  {
    businessId: 'biz_bakery',
    x: 33.0,
    z: 7.0,
    facadeX: 33.0,
    facadeZ: 7.82,
    facing: Math.PI,
    accentColor: '#10b981',
  },
];

export const POLICE_PATROLS: PolicePatrolRoute[] = [
  {
    id: 'cop_west_patrol',
    speed: 2.25,
    waypoints: [
      { x: -38, z: -2.2 },
      { x: -12.4, z: -2.2 },
      { x: -12.4, z: 26.0 },
      { x: -15.8, z: 26.0 },
      { x: -15.8, z: 2.2 },
      { x: -38, z: 2.2 },
    ],
  },
  {
    id: 'cop_east_patrol',
    speed: 2.15,
    waypoints: [
      { x: 12.4, z: -26.0 },
      { x: 15.8, z: -26.0 },
      { x: 15.8, z: -2.2 },
      { x: 38, z: -2.2 },
      { x: 38, z: 2.2 },
      { x: 12.4, z: 2.2 },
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
    buildingId: 'b_sw_1',
    x: -22.2,
    z: 7.0,
    facadeX: -22.2,
    facadeZ: 7.82,
    facing: Math.PI,
  },
  {
    buildingId: 'b_sw_4',
    x: -39.3,
    z: 20.6,
    facadeX: -40.32,
    facadeZ: 20.6,
    facing: -Math.PI / 2,
  },
  {
    buildingId: 'b_nw_4',
    x: -38.2,
    z: -19.2,
    facadeX: -39.22,
    facadeZ: -19.2,
    facing: -Math.PI / 2,
  },
  {
    buildingId: 'b_nw_5',
    x: -41.6,
    z: -6.9,
    facadeX: -41.6,
    facadeZ: -7.72,
    facing: 0,
  },
  {
    buildingId: 'b_cs_2',
    x: 3.8,
    z: 7.0,
    facadeX: 3.8,
    facadeZ: 7.82,
    facing: Math.PI,
  },
  {
    buildingId: 'b_cs_3',
    x: 0.0,
    z: 25.6,
    facadeX: 0.0,
    facadeZ: 26.62,
    facing: Math.PI,
  },
  {
    buildingId: 'b_cn_2',
    x: 4.0,
    z: -7.0,
    facadeX: 4.0,
    facadeZ: -7.82,
    facing: 0,
  },
  {
    buildingId: 'b_ne_1',
    x: 25.4,
    z: -6.9,
    facadeX: 25.4,
    facadeZ: -7.72,
    facing: 0,
  },
  {
    buildingId: 'b_se_1',
    x: 25.3,
    z: 6.9,
    facadeX: 25.3,
    facadeZ: 7.72,
    facing: Math.PI,
  },
];

export const CIVIC_LOT_SPOTS: CivicLotSpot[] = [
  { upgradeId: 'greenwayPark', x: -25.0, z: 17.6, facing: Math.PI },
  { upgradeId: 'newApartments', x: -36.5, z: 24.9, facing: Math.PI },
  { upgradeId: 'publicLibrary', x: -6.4, z: 19.6, facing: Math.PI / 2 },
  { upgradeId: 'publicSchool', x: -31.8, z: -21.6, facing: 0 },
  { upgradeId: 'policeStation', x: 30.8, z: -20.0, facing: 0 },
  { upgradeId: 'fireStation', x: 25.8, z: 19.8, facing: Math.PI },
  { upgradeId: 'communityHospital', x: 38.8, z: 19.2, facing: Math.PI },
];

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
