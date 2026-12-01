import { CityBusinessId, CityUpgradeId, FacilityTierId } from '../types/game';

export interface CityBuilding {
  id: string;
  name: string;
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color: string;
  roofColor: string;
  accentColor?: string;
  slumStyle?: 'brick' | 'tin' | 'concrete';
}

export interface AABBBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface FacilityPortal {
  tierId: FacilityTierId;
  x: number;
  z: number;
  spawnOutX: number;
  spawnOutZ: number;
  facing: number;
  buildingId: string;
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
  minX: -34,
  maxX: 34,
  minZ: -34,
  maxZ: 34,
};

export const CITY_BUILDINGS: CityBuilding[] = [
  // SW Block (Starter Slum & Bodega / Laundromat row)
  {
    id: 'b_sw_1',
    name: 'Duplex Basement Front',
    x: -14.2,
    z: 9.8,
    w: 5.6,
    h: 5.4,
    d: 5.0,
    color: '#524943',
    roofColor: '#272320',
    slumStyle: 'brick',
  },
  {
    id: 'b_sw_2',
    name: 'West Corner Bodega',
    x: -8.2,
    z: 9.8,
    w: 4.8,
    h: 4.5,
    d: 5.0,
    color: '#6b4738',
    roofColor: '#2c1e18',
    accentColor: '#f59e0b',
    slumStyle: 'brick',
  },
  {
    id: 'b_sw_3',
    name: 'Suds & Spin Laundromat',
    x: -20.8,
    z: 9.8,
    w: 5.0,
    h: 4.4,
    d: 5.0,
    color: '#46545f',
    roofColor: '#1f2937',
    accentColor: '#38bdf8',
    slumStyle: 'concrete',
  },
  {
    id: 'b_sw_4',
    name: 'Crumbling Corner Stack',
    x: -29.2,
    z: 10.4,
    w: 6.0,
    h: 6.4,
    d: 5.6,
    color: '#44403c',
    roofColor: '#1c1917',
    slumStyle: 'brick',
  },

  // NW Block (Auto Shop, Studio Lockup, Lounge, Diner)
  {
    id: 'b_nw_1',
    name: 'Kowalski Auto & Hardware',
    x: -8.6,
    z: -9.8,
    w: 5.2,
    h: 4.8,
    d: 5.0,
    color: '#4f5561',
    roofColor: '#1e2430',
    accentColor: '#fb923c',
    slumStyle: 'tin',
  },
  {
    id: 'b_nw_2',
    name: 'Backroom Lockup & Lounge',
    x: -16.4,
    z: -9.8,
    w: 7.4,
    h: 6.2,
    d: 5.2,
    color: '#57534e',
    roofColor: '#262422',
    accentColor: '#a855f7',
    slumStyle: 'brick',
  },
  {
    id: 'b_nw_3',
    name: 'Midnight Counter Diner',
    x: -8.6,
    z: -19.2,
    w: 5.2,
    h: 4.3,
    d: 4.8,
    color: '#594246',
    roofColor: '#281e20',
    accentColor: '#f43f5e',
    slumStyle: 'tin',
  },
  {
    id: 'b_nw_4',
    name: 'North Tenement Shell',
    x: -29.2,
    z: -10.2,
    w: 6.0,
    h: 7.2,
    d: 5.6,
    color: '#3f3f46',
    roofColor: '#18181b',
    slumStyle: 'concrete',
  },

  // NE Block (Warehouse, Freight Courier, Pharmacy)
  {
    id: 'b_ne_1',
    name: 'Eastside Logistics Warehouse',
    x: 12.6,
    z: -9.8,
    w: 7.6,
    h: 6.6,
    d: 5.4,
    color: '#434b56',
    roofColor: '#1e242c',
    slumStyle: 'tin',
  },
  {
    id: 'b_ne_2',
    name: 'Harbor Freight & Courier',
    x: 21.8,
    z: -9.8,
    w: 6.6,
    h: 5.2,
    d: 5.4,
    color: '#475569',
    roofColor: '#1e293b',
    accentColor: '#0ea5e9',
    slumStyle: 'concrete',
  },
  {
    id: 'b_ne_3',
    name: 'Northside Apothecary',
    x: 8.8,
    z: -19.2,
    w: 5.2,
    h: 4.8,
    d: 4.8,
    color: '#485a54',
    roofColor: '#1d2624',
    accentColor: '#22c55e',
    slumStyle: 'brick',
  },

  // SE Block (Hydro Bunker, Bakery, Vinyl Shop)
  {
    id: 'b_se_1',
    name: 'Concrete Cold-Storage Front',
    x: 12.6,
    z: 9.8,
    w: 7.2,
    h: 6.0,
    d: 5.4,
    color: '#475569',
    roofColor: '#1c2430',
    slumStyle: 'concrete',
  },
  {
    id: 'b_se_2',
    name: 'Eastside Wellness & Bakery',
    x: 21.8,
    z: 9.8,
    w: 6.4,
    h: 5.0,
    d: 5.2,
    color: '#6e5245',
    roofColor: '#2c201a',
    accentColor: '#10b981',
    slumStyle: 'brick',
  },
  {
    id: 'b_se_3',
    name: 'Wax & Decks Vinyl Shop',
    x: 8.8,
    z: 19.2,
    w: 5.2,
    h: 4.7,
    d: 4.8,
    color: '#524961',
    roofColor: '#231f2e',
    accentColor: '#eab308',
    slumStyle: 'brick',
  },
];

export const CIVIC_SLUM_LOTS: CivicSlumLot[] = [
  {
    upgradeId: 'greenwayPark',
    name: 'Greenway Community Park',
    slumName: 'SW Rubble & Dumpster Lot',
    x: -11.4,
    z: 21.8,
    w: 10.6,
    d: 8.6,
    facing: 0,
    hasCollider: false, // walkable park plaza + fenced rubble lot when unbuilt
  },
  {
    upgradeId: 'newApartments',
    name: 'Riverview Modern Apartments',
    slumName: 'SW Tin Shanties & Tenements',
    x: -24.8,
    z: 22.0,
    w: 9.6,
    d: 8.6,
    facing: 0,
    hasCollider: true,
  },
  {
    upgradeId: 'publicSchool',
    name: 'Eastside Public School',
    slumName: 'NW Boarded Graffiti Ruin',
    x: -21.8,
    z: -21.8,
    w: 12.0,
    d: 8.8,
    facing: 0,
    hasCollider: true,
  },
  {
    upgradeId: 'policeStation',
    name: 'Metro Community Precinct',
    slumName: 'NE Barricaded Alley Outpost',
    x: 21.8,
    z: -21.8,
    w: 11.0,
    d: 8.8,
    facing: 0,
    hasCollider: true,
  },
  {
    upgradeId: 'fireStation',
    name: 'District Fire Station #4',
    slumName: 'SE Rusted Tin Chop-Shop',
    x: 17.6,
    z: 23.0,
    w: 8.6,
    d: 7.4,
    facing: 0,
    hasCollider: true,
  },
  {
    upgradeId: 'communityHospital',
    name: 'Mercy Neighborhood Hospital',
    slumName: 'SE Condemned Industrial Lot',
    x: 28.4,
    z: 22.0,
    w: 9.0,
    d: 9.0,
    facing: 0,
    hasCollider: true,
  },
];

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
];

export const FACILITY_PORTALS: Record<FacilityTierId, FacilityPortal> = {
  basement: {
    tierId: 'basement',
    x: -14.2,
    z: 6.8,
    spawnOutX: -14.2,
    spawnOutZ: 5.5,
    facing: Math.PI,
    buildingId: 'b_sw_1',
  },
  studio: {
    tierId: 'studio',
    x: -14.8,
    z: -6.7,
    spawnOutX: -14.8,
    spawnOutZ: -5.4,
    facing: 0,
    buildingId: 'b_nw_2',
  },
  warehouse: {
    tierId: 'warehouse',
    x: 12.6,
    z: -6.6,
    spawnOutX: 12.6,
    spawnOutZ: -5.3,
    facing: 0,
    buildingId: 'b_ne_1',
  },
  bunker: {
    tierId: 'bunker',
    x: 12.6,
    z: 6.6,
    spawnOutX: 12.6,
    spawnOutZ: 5.3,
    facing: Math.PI,
    buildingId: 'b_se_1',
  },
};

export const DISTRIBUTOR_SPOTS: DistributorSpot[] = [
  {
    distributorId: 'dist_dante',
    x: -6.0,
    z: 5.6,
    facing: 0.65,
    shirtColor: '#f59e0b',
    spotName: 'West Corner Bodega Alley',
  },
  {
    distributorId: 'dist_vespera',
    x: -23.0,
    z: -6.3,
    facing: 0,
    shirtColor: '#a855f7',
    spotName: 'Vespera Side Entrance',
  },
  {
    distributorId: 'dist_harbor',
    x: 26.2,
    z: -6.3,
    facing: -0.4,
    shirtColor: '#0284c7',
    spotName: 'Harbor Loading Dock',
  },
  {
    distributorId: 'dist_apex',
    x: 19.0,
    z: 5.6,
    facing: 3.14,
    shirtColor: '#10b981',
    spotName: 'Eastside Back Arcade',
  },
];

export const CITY_BUSINESS_SPOTS: CityBusinessSpot[] = [
  {
    businessId: 'biz_bodega',
    x: -8.2,
    z: 6.45,
    facadeX: -8.2,
    facadeZ: 7.25,
    facing: Math.PI,
    accentColor: '#f59e0b',
  },
  {
    businessId: 'biz_laundromat',
    x: -20.8,
    z: 6.45,
    facadeX: -20.8,
    facadeZ: 7.25,
    facing: Math.PI,
    accentColor: '#38bdf8',
  },
  {
    businessId: 'biz_auto',
    x: -8.6,
    z: -6.45,
    facadeX: -8.6,
    facadeZ: -7.25,
    facing: 0,
    accentColor: '#fb923c',
  },
  {
    businessId: 'biz_diner',
    x: -5.3,
    z: -19.2,
    facadeX: -5.95,
    facadeZ: -19.2,
    facing: Math.PI / 2,
    accentColor: '#f43f5e',
  },
  {
    businessId: 'biz_lounge',
    x: -18.8,
    z: -6.35,
    facadeX: -18.8,
    facadeZ: -7.15,
    facing: 0,
    accentColor: '#a855f7',
  },
  {
    businessId: 'biz_records',
    x: 5.5,
    z: 19.2,
    facadeX: 6.15,
    facadeZ: 19.2,
    facing: -Math.PI / 2,
    accentColor: '#eab308',
  },
  {
    businessId: 'biz_courier',
    x: 21.8,
    z: -6.25,
    facadeX: 21.8,
    facadeZ: -7.05,
    facing: 0,
    accentColor: '#0ea5e9',
  },
  {
    businessId: 'biz_pharmacy',
    x: 5.5,
    z: -19.2,
    facadeX: 6.15,
    facadeZ: -19.2,
    facing: -Math.PI / 2,
    accentColor: '#22c55e',
  },
  {
    businessId: 'biz_bakery',
    x: 21.8,
    z: 6.35,
    facadeX: 21.8,
    facadeZ: 7.15,
    facing: Math.PI,
    accentColor: '#10b981',
  },
];

export const POLICE_PATROLS: PolicePatrolRoute[] = [
  {
    id: 'cop_main_ew',
    speed: 2.35,
    waypoints: [
      { x: -24, z: -2.0 },
      { x: 24, z: -2.0 },
      { x: 24, z: 2.0 },
      { x: -24, z: 2.0 },
    ],
  },
  {
    id: 'cop_main_ns',
    speed: 2.15,
    waypoints: [
      { x: -2.0, z: -26 },
      { x: -2.0, z: 26 },
      { x: 2.0, z: 26 },
      { x: 2.0, z: -26 },
    ],
  },
  {
    id: 'cop_outer_loop',
    speed: 1.95,
    waypoints: [
      { x: -25.5, z: -15.0 },
      { x: -4.2, z: -15.0 },
      { x: -4.2, z: 15.0 },
      { x: -25.5, z: 15.0 },
    ],
  },
];

export const CITY_SECTORS: CitySectorDef[] = [
  {
    id: 'sec_sw',
    name: 'Westside Slums',
    code: 'SEC-01',
    minX: -34,
    maxX: -4,
    minZ: 4,
    maxZ: 34,
    color: '#f59e0b',
    vibe: 'Starter duplex basement, tin shanties, corner bodega & rubble lots',
  },
  {
    id: 'sec_nw',
    name: 'Old Foundry Row',
    code: 'SEC-02',
    minX: -34,
    maxX: -4,
    minZ: -34,
    maxZ: -4,
    color: '#a855f7',
    vibe: 'Alley lockup, neon midnight diner, auto garage & graffiti ruins',
  },
  {
    id: 'sec_ne',
    name: 'Harbor Freight District',
    code: 'SEC-03',
    minX: 4,
    maxX: 34,
    minZ: -34,
    maxZ: -4,
    color: '#38bdf8',
    vibe: 'Logistics warehouse, freight couriers, apothecary & police precinct yard',
  },
  {
    id: 'sec_se',
    name: 'Eastside Commons',
    code: 'SEC-04',
    minX: 4,
    maxX: 34,
    minZ: 4,
    maxZ: 34,
    color: '#10b981',
    vibe: 'Cold-storage bunker, wellness bakery, vinyl shop, hospital & fire hall',
  },
];

export const BUILDING_RENOVATION_SPOTS: BuildingRenovationSpot[] = [
  {
    buildingId: 'b_sw_1',
    x: -11.9,
    z: 6.55,
    facadeX: -11.9,
    facadeZ: 7.25,
    facing: Math.PI,
  },
  {
    buildingId: 'b_sw_4',
    x: -29.2,
    z: 6.7,
    facadeX: -29.2,
    facadeZ: 7.55,
    facing: Math.PI,
  },
  {
    buildingId: 'b_nw_4',
    x: -29.2,
    z: -6.5,
    facadeX: -29.2,
    facadeZ: -7.35,
    facing: 0,
  },
  {
    buildingId: 'b_ne_1',
    x: 15.3,
    z: -6.35,
    facadeX: 15.3,
    facadeZ: -7.05,
    facing: 0,
  },
  {
    buildingId: 'b_se_1',
    x: 15.3,
    z: 6.35,
    facadeX: 15.3,
    facadeZ: 7.05,
    facing: Math.PI,
  },
];

export const CIVIC_LOT_SPOTS: CivicLotSpot[] = [
  { upgradeId: 'greenwayPark', x: -11.4, z: 16.9, facing: Math.PI },
  { upgradeId: 'newApartments', x: -24.8, z: 17.0, facing: Math.PI },
  { upgradeId: 'publicSchool', x: -21.8, z: -16.7, facing: 0 },
  { upgradeId: 'policeStation', x: 21.8, z: -16.7, facing: 0 },
  { upgradeId: 'fireStation', x: 17.6, z: 18.6, facing: Math.PI },
  { upgradeId: 'communityHospital', x: 28.4, z: 16.8, facing: Math.PI },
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

  for (let pass = 0; pass < 2; pass++) {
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
          // Inside box: push along shallowest axis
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
  }

  rx = Math.max(bounds.minX + radius, Math.min(bounds.maxX - radius, rx));
  rz = Math.max(bounds.minZ + radius, Math.min(bounds.maxZ - radius, rz));
  return { x: rx, z: rz };
}
