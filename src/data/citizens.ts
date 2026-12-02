import {
  CitizenHomeId,
  CitizenProfile,
  CitizenShiftWindow,
  CityBusinessId,
  GameState,
} from '../types/game';

export interface SidewalkNode {
  id: string;
  x: number;
  z: number;
  neighbors: string[];
}

export const RESIDENTIAL_HOME_LABELS: Record<CitizenHomeId, string> = {
  b_sw_1: '214 Oak Duplex',
  b_sw_4: 'Westgate Arms',
  b_nw_4: 'Foundry Lofts',
  b_cn_3: 'St. Jude Terrace',
  newApartments: 'Riverview Apts',
};

export const RESIDENTIAL_DOOR_NODES: Record<CitizenHomeId, string> = {
  b_sw_1: 'sw_oak',
  b_sw_4: 'sw_westgate',
  b_nw_4: 'nw_lofts',
  b_cn_3: 'cn_stjude',
  newApartments: 'sw_riverview',
};

export const BUSINESS_DOOR_NODES: Record<CityBusinessId, string> = {
  biz_bodega: 'sw_bodega',
  biz_laundromat: 'sw_laundry',
  biz_auto: 'nw_auto',
  biz_lounge: 'nw_lounge',
  biz_diner: 'nw_diner',
  biz_records: 'cs_records',
  biz_pharmacy: 'cn_apothecary',
  biz_courier: 'ne_courier',
  biz_bakery: 'se_bakery',
};

// Connected sidewalk & crosswalk graph avoiding all scaled building/civic colliders
// Crosswalks at:
//  - Boulevard North-South crossings: x = -28.0, x = -18.5, x = -9.5, x = 9.5, x = 18.5, x = 31.0
//  - West Ave (-14) crossings: z = -19.5, z = -5.6, z = 5.6, z = 19.6
//  - East Ave (+14) crossings: z = -19.5, z = -5.6, z = 5.6, z = 19.6
const RAW_SIDEWALK_NODES: Record<string, { x: number; z: number; neighbors: string[] }> = {
  // SW Block (x < -17.5, z > 4)
  sw_laundry: { x: -39.4, z: 5.8, neighbors: ['sw_bodega', 'sw_corner_w'] },
  sw_corner_w: { x: -39.2, z: 15.2, neighbors: ['sw_laundry', 'sw_westgate'] },
  sw_bodega: { x: -31.8, z: 5.8, neighbors: ['sw_laundry', 'sw_oak', 'nw_lounge_x'] },
  sw_oak: { x: -24.5, z: 5.8, neighbors: ['sw_bodega', 'sw_corner_ne'] },
  sw_corner_ne: { x: -18.5, z: 5.8, neighbors: ['sw_oak', 'nw_corner_se', 'cs_corner_nw', 'sw_east_walk'] },
  sw_east_walk: { x: -18.5, z: 15.5, neighbors: ['sw_corner_ne', 'sw_park_e'] },
  sw_park_e: { x: -18.5, z: 22.8, neighbors: ['sw_east_walk', 'sw_westgate_mid'] },
  sw_westgate: { x: -39.2, z: 22.8, neighbors: ['sw_corner_w', 'sw_riverview', 'sw_westgate_mid'] },
  sw_westgate_mid: { x: -31.2, z: 18.0, neighbors: ['sw_westgate', 'sw_park_e'] },
  sw_riverview: { x: -34.5, z: 24.7, neighbors: ['sw_westgate', 'sw_park_e'] },

  // NW Block (x < -17.5, z < -4)
  nw_press: { x: -39.3, z: -5.8, neighbors: ['nw_lounge', 'nw_alley_w'] },
  nw_alley_w: { x: -37.2, z: -15.2, neighbors: ['nw_press', 'nw_lofts'] },
  nw_lofts: { x: -38.6, z: -18.5, neighbors: ['nw_alley_w', 'nw_diner_w'] },
  nw_diner_w: { x: -26.8, z: -15.6, neighbors: ['nw_lofts', 'nw_diner', 'nw_lounge'] },
  nw_lounge: { x: -33.2, z: -5.8, neighbors: ['nw_press', 'nw_lounge_x', 'nw_diner_w'] },
  nw_lounge_x: { x: -28.4, z: -5.8, neighbors: ['nw_lounge', 'nw_auto', 'sw_bodega'] },
  nw_auto: { x: -22.5, z: -5.8, neighbors: ['nw_lounge_x', 'nw_corner_se'] },
  nw_corner_se: { x: -18.5, z: -5.8, neighbors: ['nw_auto', 'sw_corner_ne', 'cn_corner_sw', 'nw_east_walk'] },
  nw_east_walk: { x: -18.0, z: -15.6, neighbors: ['nw_corner_se', 'nw_diner'] },
  nw_diner: { x: -18.0, z: -20.5, neighbors: ['nw_east_walk', 'nw_diner_w', 'cn_stjude_x'] },

  // Center South Block (x -10.5..10.5, z > 4)
  cs_corner_nw: { x: -9.5, z: 5.8, neighbors: ['sw_corner_ne', 'cs_records', 'cn_corner_sw', 'cs_lib_walk'] },
  cs_records: { x: -5.2, z: 5.8, neighbors: ['cs_corner_nw', 'cs_clock'] },
  cs_clock: { x: 3.8, z: 5.8, neighbors: ['cs_records', 'cs_corner_ne'] },
  cs_corner_ne: { x: 9.5, z: 5.8, neighbors: ['cs_clock', 'cn_corner_se', 'se_corner_nw'] },
  cs_lib_walk: { x: -8.6, z: 18.0, neighbors: ['cs_corner_nw'] },

  // Center North Block (x -10.5..10.5, z < -4)
  cn_corner_sw: { x: -9.5, z: -5.8, neighbors: ['nw_corner_se', 'cn_apothecary', 'cs_corner_nw', 'cn_west_walk'] },
  cn_apothecary: { x: -4.8, z: -5.8, neighbors: ['cn_corner_sw', 'cn_union'] },
  cn_union: { x: 4.0, z: -5.8, neighbors: ['cn_apothecary', 'cn_corner_se'] },
  cn_corner_se: { x: 9.5, z: -5.8, neighbors: ['cn_union', 'cs_corner_ne', 'ne_corner_sw'] },
  cn_west_walk: { x: -9.5, z: -15.6, neighbors: ['cn_corner_sw', 'cn_stjude'] },
  cn_stjude: { x: -9.5, z: -22.2, neighbors: ['cn_west_walk', 'cn_stjude_x'] },
  cn_stjude_x: { x: -12.0, z: -20.5, neighbors: ['cn_stjude', 'nw_diner'] },

  // NE Block (x > 17.5, z < -4)
  ne_corner_sw: { x: 18.5, z: -5.8, neighbors: ['cn_corner_se', 'ne_warehouse', 'se_corner_nw'] },
  ne_warehouse: { x: 23.5, z: -5.8, neighbors: ['ne_corner_sw', 'ne_courier'] },
  ne_courier: { x: 33.5, z: -5.8, neighbors: ['ne_warehouse', 'ne_cross_se'] },
  ne_cross_se: { x: 33.5, z: -5.8, neighbors: ['ne_courier', 'se_bakery'] },

  // SE Block (x > 17.5, z > 4)
  se_corner_nw: { x: 18.5, z: 5.8, neighbors: ['cs_corner_ne', 'se_bunker', 'ne_corner_sw'] },
  se_bunker: { x: 23.4, z: 5.8, neighbors: ['se_corner_nw', 'se_bakery'] },
  se_bakery: { x: 33.0, z: 5.8, neighbors: ['se_bunker', 'ne_courier'] },
};

// Remove duplicate ne_cross_se edge redundancy cleanly and ensure symmetry
RAW_SIDEWALK_NODES.ne_courier.neighbors = ['ne_warehouse', 'se_bakery'];
delete RAW_SIDEWALK_NODES.ne_cross_se;

export const CITY_SIDEWALK_NODES: Record<string, SidewalkNode> = Object.fromEntries(
  Object.entries(RAW_SIDEWALK_NODES).map(([id, node]) => [id, { id, ...node }]),
);

const PATH_CACHE = new Map<string, string[]>();

export function findSidewalkPath(fromNodeId: string, toNodeId: string): string[] {
  if (fromNodeId === toNodeId) return [toNodeId];
  const key = `${fromNodeId}->${toNodeId}`;
  const cached = PATH_CACHE.get(key);
  if (cached) return cached;

  const visited = new Set<string>([fromNodeId]);
  const parent = new Map<string, string>();
  const queue: string[] = [fromNodeId];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur === toNodeId) {
      const path: string[] = [];
      let step: string | undefined = toNodeId;
      while (step) {
        path.push(step);
        step = parent.get(step);
      }
      path.reverse();
      PATH_CACHE.set(key, path);
      return path;
    }
    const node = CITY_SIDEWALK_NODES[cur];
    if (!node) continue;
    for (const next of node.neighbors) {
      if (!visited.has(next) && CITY_SIDEWALK_NODES[next]) {
        visited.add(next);
        parent.set(next, cur);
        queue.push(next);
      }
    }
  }

  return [toNodeId];
}

export interface ShopProductMenuItem {
  label: string;
  basePriceLTC: number;
  category: string;
}

export const SHOP_CITIZEN_MENU: Record<CityBusinessId, ShopProductMenuItem[]> = {
  biz_bodega: [
    { label: 'Bodega Chopped Cheese & Coffee', basePriceLTC: 0.012, category: 'Groceries' },
    { label: 'Fresh Produce & Pantry Bag', basePriceLTC: 0.018, category: 'Groceries' },
    { label: 'Cold Pressed Juice & Snacks', basePriceLTC: 0.01, category: 'Beverages' },
  ],
  biz_laundromat: [
    { label: 'Wash & Fold Service Bundle', basePriceLTC: 0.014, category: 'Services' },
    { label: 'Triple-Load Coin Cycle + Soap', basePriceLTC: 0.011, category: 'Services' },
    { label: 'Steam Press & Linen Care', basePriceLTC: 0.019, category: 'Services' },
  ],
  biz_auto: [
    { label: 'Shop Wrench Kit & Bulbs', basePriceLTC: 0.022, category: 'Hardware' },
    { label: 'Brake Pad & Oil Tune-Up', basePriceLTC: 0.031, category: 'Auto' },
    { label: 'Tire Patch & Air Valve Check', basePriceLTC: 0.016, category: 'Auto' },
  ],
  biz_diner: [
    { label: 'All-Day Pancakes & Diner Drip', basePriceLTC: 0.015, category: 'Food' },
    { label: 'Late-Shift Patty Melt & Pie', basePriceLTC: 0.019, category: 'Food' },
    { label: 'Double Espresso & Hashbrowns', basePriceLTC: 0.013, category: 'Food' },
  ],
  biz_lounge: [
    { label: 'Velvet Pour-Over & Jazz Pass', basePriceLTC: 0.024, category: 'Hospitality' },
    { label: 'Reserve Tonic & Listening Booth', basePriceLTC: 0.032, category: 'Hospitality' },
    { label: 'Late-Night Espresso Flight', basePriceLTC: 0.021, category: 'Hospitality' },
  ],
  biz_records: [
    { label: '12" Dubplate & Cassette Single', basePriceLTC: 0.023, category: 'Culture' },
    { label: 'Vintage Synth Patch Cable Pack', basePriceLTC: 0.02, category: 'Culture' },
    { label: 'Limited Streetwear Hoodie & LP', basePriceLTC: 0.034, category: 'Culture' },
  ],
  biz_courier: [
    { label: 'Same-Day Local Parcel Drop', basePriceLTC: 0.018, category: 'Logistics' },
    { label: 'Insured Crate Shipping Label', basePriceLTC: 0.027, category: 'Logistics' },
    { label: 'Express Bike Messenger Dispatch', basePriceLTC: 0.022, category: 'Logistics' },
  ],
  biz_pharmacy: [
    { label: 'Chamomile Balm & Herbal Tonic', basePriceLTC: 0.021, category: 'Wellness' },
    { label: 'Botanical Relief Drops', basePriceLTC: 0.029, category: 'Wellness' },
    { label: 'Daily Electrolyte & Vitamin Pack', basePriceLTC: 0.016, category: 'Wellness' },
  ],
  biz_bakery: [
    { label: 'Warm Country Sourdough Loaf', basePriceLTC: 0.015, category: 'Bakery' },
    { label: 'Cardamom Buns & Oat Cortado', basePriceLTC: 0.017, category: 'Bakery' },
    { label: 'Artisan Pastry Box (6-Pack)', basePriceLTC: 0.025, category: 'Bakery' },
  ],
};

export const INITIAL_CITIZENS: CitizenProfile[] = [
  // 214 Oak Duplex (2 residents)
  {
    id: 'cit_01',
    name: 'Elena Alvarez',
    age: 62,
    occupation: 'Retired Seamstress',
    homeBuildingId: 'b_sw_1',
    homeLabel: '214 Oak Duplex',
    bio: 'Watches the front stoop and grabs warm sourdough and chamomile every morning.',
    shift: 'early',
    favoriteBusinesses: ['biz_bodega', 'biz_bakery', 'biz_pharmacy'],
    dailyBudgetLTC: 0.042,
    spentTodayLTC: 0,
    lifetimeSpentLTC: 0,
    tripsToday: 0,
    activity: 'at_home',
    targetBusinessId: null,
    lastShopId: null,
    lastPurchaseLabel: null,
    shirtColor: '#10b981',
    pantsColor: '#1e293b',
    skinTone: '#d4996a',
    hairColor: '#94a3b8',
    hasHat: false,
  },
  {
    id: 'cit_02',
    name: 'Tomas Alvarez',
    age: 29,
    occupation: 'Line Cook',
    homeBuildingId: 'b_sw_1',
    homeLabel: '214 Oak Duplex',
    bio: 'Elena’s nephew. Works double shifts and drops laundry and diner orders late.',
    shift: 'evening',
    favoriteBusinesses: ['biz_diner', 'biz_laundromat', 'biz_records'],
    dailyBudgetLTC: 0.052,
    spentTodayLTC: 0,
    lifetimeSpentLTC: 0,
    tripsToday: 0,
    activity: 'at_home',
    targetBusinessId: null,
    lastShopId: null,
    lastPurchaseLabel: null,
    shirtColor: '#f59e0b',
    pantsColor: '#0f172a',
    skinTone: '#c6885a',
    hairColor: '#18181b',
    hasHat: true,
  },

  // Westgate Arms Tenement (6 residents)
  {
    id: 'cit_03',
    name: 'Raymond Turner',
    age: 54,
    occupation: 'Building Super',
    homeBuildingId: 'b_sw_4',
    homeLabel: 'Westgate Arms',
    bio: 'Fixes Westgate radiators; regular at Kowalski Auto and the corner bodega.',
    shift: 'early',
    favoriteBusinesses: ['biz_auto', 'biz_bodega', 'biz_diner'],
    dailyBudgetLTC: 0.055,
    spentTodayLTC: 0,
    lifetimeSpentLTC: 0,
    tripsToday: 0,
    activity: 'at_home',
    targetBusinessId: null,
    lastShopId: null,
    lastPurchaseLabel: null,
    shirtColor: '#d97706',
    pantsColor: '#1e293b',
    skinTone: '#84502e',
    hairColor: '#1e293b',
    hasHat: true,
  },
  {
    id: 'cit_04',
    name: 'Brianna Cho',
    age: 24,
    occupation: 'Graphic Illustrator',
    homeBuildingId: 'b_sw_4',
    homeLabel: 'Westgate Arms',
    bio: 'Freelances from her fire-escape window; lives on pastries, vinyl, and pour-over.',
    shift: 'midday',
    favoriteBusinesses: ['biz_bakery', 'biz_records', 'biz_lounge'],
    dailyBudgetLTC: 0.058,
    spentTodayLTC: 0,
    lifetimeSpentLTC: 0,
    tripsToday: 0,
    activity: 'at_home',
    targetBusinessId: null,
    lastShopId: null,
    lastPurchaseLabel: null,
    shirtColor: '#ec4899',
    pantsColor: '#334155',
    skinTone: '#f1c7a6',
    hairColor: '#0f172a',
    hasHat: false,
  },
  {
    id: 'cit_05',
    name: 'Malik Brooks',
    age: 31,
    occupation: 'Bike Courier',
    homeBuildingId: 'b_sw_4',
    homeLabel: 'Westgate Arms',
    bio: 'Rides packages across both avenues and fuels up at Midnight Diner.',
    shift: 'midday',
    favoriteBusinesses: ['biz_courier', 'biz_diner', 'biz_bodega'],
    dailyBudgetLTC: 0.049,
    spentTodayLTC: 0,
    lifetimeSpentLTC: 0,
    tripsToday: 0,
    activity: 'at_home',
    targetBusinessId: null,
    lastShopId: null,
    lastPurchaseLabel: null,
    shirtColor: '#0ea5e9',
    pantsColor: '#171717',
    skinTone: '#7c4828',
    hairColor: '#09090b',
    hasHat: true,
  },
  {
    id: 'cit_06',
    name: 'Nadia Kowalczyk',
    age: 41,
    occupation: 'Night Nurse',
    homeBuildingId: 'b_sw_4',
    homeLabel: 'Westgate Arms',
    bio: 'Works overnight shifts; picks up herbal tonics and clean scrubs every dusk.',
    shift: 'night',
    favoriteBusinesses: ['biz_pharmacy', 'biz_laundromat', 'biz_bakery'],
    dailyBudgetLTC: 0.062,
    spentTodayLTC: 0,
    lifetimeSpentLTC: 0,
    tripsToday: 0,
    activity: 'at_home',
    targetBusinessId: null,
    lastShopId: null,
    lastPurchaseLabel: null,
    shirtColor: '#14b8a6',
    pantsColor: '#1e293b',
    skinTone: '#f2c9a5',
    hairColor: '#7c2d12',
    hasHat: false,
  },
  {
    id: 'cit_07',
    name: 'Darius Vance',
    age: 36,
    occupation: 'Sound Tech',
    homeBuildingId: 'b_sw_4',
    homeLabel: 'Westgate Arms',
    bio: 'Wires PA systems for Vespera Lounge and digs through Wax & Decks crates.',
    shift: 'evening',
    favoriteBusinesses: ['biz_lounge', 'biz_records', 'biz_diner'],
    dailyBudgetLTC: 0.064,
    spentTodayLTC: 0,
    lifetimeSpentLTC: 0,
    tripsToday: 0,
    activity: 'at_home',
    targetBusinessId: null,
    lastShopId: null,
    lastPurchaseLabel: null,
    shirtColor: '#a855f7',
    pantsColor: '#0f172a',
    skinTone: '#965c37',
    hairColor: '#171717',
    hasHat: false,
  },
  {
    id: 'cit_08',
    name: 'Rosa Delgado',
    age: 48,
    occupation: 'Cafeteria Cook',
    homeBuildingId: 'b_sw_4',
    homeLabel: 'Westgate Arms',
    bio: 'Shops West Corner Bodega daily for fresh greens and drops off family laundry.',
    shift: 'early',
    favoriteBusinesses: ['biz_bodega', 'biz_laundromat', 'biz_pharmacy'],
    dailyBudgetLTC: 0.044,
    spentTodayLTC: 0,
    lifetimeSpentLTC: 0,
    tripsToday: 0,
    activity: 'at_home',
    targetBusinessId: null,
    lastShopId: null,
    lastPurchaseLabel: null,
    shirtColor: '#f43f5e',
    pantsColor: '#334155',
    skinTone: '#d4996a',
    hairColor: '#27272a',
    hasHat: false,
  },

  // Foundry Lofts (6 residents)
  {
    id: 'cit_09',
    name: 'Maya Lin',
    age: 27,
    occupation: 'UI Engineer',
    homeBuildingId: 'b_nw_4',
    homeLabel: 'Foundry Lofts',
    bio: 'Remote tech worker in Loft 3B who keeps local bakeries and lounges humming.',
    shift: 'midday',
    favoriteBusinesses: ['biz_bakery', 'biz_lounge', 'biz_courier'],
    dailyBudgetLTC: 0.082,
    spentTodayLTC: 0,
    lifetimeSpentLTC: 0,
    tripsToday: 0,
    activity: 'at_home',
    targetBusinessId: null,
    lastShopId: null,
    lastPurchaseLabel: null,
    shirtColor: '#6366f1',
    pantsColor: '#1e293b',
    skinTone: '#f0c5a0',
    hairColor: '#18181b',
    hasHat: false,
  },
  {
    id: 'cit_10',
    name: 'Julian Mercer',
    age: 34,
    occupation: 'Offset Printer',
    homeBuildingId: 'b_nw_4',
    homeLabel: 'Foundry Lofts',
    bio: 'Runs presses down the street; stops at Midnight Diner and Kowalski Auto.',
    shift: 'early',
    favoriteBusinesses: ['biz_diner', 'biz_auto', 'biz_bodega'],
    dailyBudgetLTC: 0.058,
    spentTodayLTC: 0,
    lifetimeSpentLTC: 0,
    tripsToday: 0,
    activity: 'at_home',
    targetBusinessId: null,
    lastShopId: null,
    lastPurchaseLabel: null,
    shirtColor: '#475569',
    pantsColor: '#0f172a',
    skinTone: '#eab68d',
    hairColor: '#523421',
    hasHat: true,
  },
  {
    id: 'cit_11',
    name: 'Sasha Petrov',
    age: 30,
    occupation: 'Synth Restorer',
    homeBuildingId: 'b_nw_4',
    homeLabel: 'Foundry Lofts',
    bio: 'Ships vintage drum machines out of Harbor Courier and hangs at Wax & Decks.',
    shift: 'evening',
    favoriteBusinesses: ['biz_records', 'biz_courier', 'biz_lounge'],
    dailyBudgetLTC: 0.071,
    spentTodayLTC: 0,
    lifetimeSpentLTC: 0,
    tripsToday: 0,
    activity: 'at_home',
    targetBusinessId: null,
    lastShopId: null,
    lastPurchaseLabel: null,
    shirtColor: '#eab308',
    pantsColor: '#18181b',
    skinTone: '#f5d2b3',
    hairColor: '#92400e',
    hasHat: true,
  },
  {
    id: 'cit_12',
    name: 'Andre Washington',
    age: 44,
    occupation: 'Union Electrician',
    homeBuildingId: 'b_nw_4',
    homeLabel: 'Foundry Lofts',
    bio: 'Picks up hardware at Kowalski’s and dinner at the corner grill.',
    shift: 'early',
    favoriteBusinesses: ['biz_auto', 'biz_diner', 'biz_pharmacy'],
    dailyBudgetLTC: 0.068,
    spentTodayLTC: 0,
    lifetimeSpentLTC: 0,
    tripsToday: 0,
    activity: 'at_home',
    targetBusinessId: null,
    lastShopId: null,
    lastPurchaseLabel: null,
    shirtColor: '#2563eb',
    pantsColor: '#1e293b',
    skinTone: '#7d4927',
    hairColor: '#09090b',
    hasHat: true,
  },
  {
    id: 'cit_13',
    name: 'Chloe Moreau',
    age: 26,
    occupation: 'Botanical Archivist',
    homeBuildingId: 'b_nw_4',
    homeLabel: 'Foundry Lofts',
    bio: 'Studies herbal extracts with Northside Apothecary and loves Eastside pastries.',
    shift: 'midday',
    favoriteBusinesses: ['biz_pharmacy', 'biz_bakery', 'biz_bodega'],
    dailyBudgetLTC: 0.056,
    spentTodayLTC: 0,
    lifetimeSpentLTC: 0,
    tripsToday: 0,
    activity: 'at_home',
    targetBusinessId: null,
    lastShopId: null,
    lastPurchaseLabel: null,
    shirtColor: '#22c55e',
    pantsColor: '#334155',
    skinTone: '#f2c9a5',
    hairColor: '#451a03',
    hasHat: false,
  },
  {
    id: 'cit_14',
    name: 'Oscar Ruiz',
    age: 39,
    occupation: 'Night Dispatch',
    homeBuildingId: 'b_nw_4',
    homeLabel: 'Foundry Lofts',
    bio: 'Keeps Harbor Freight routes moving overnight; grabs espresso before midnight.',
    shift: 'night',
    favoriteBusinesses: ['biz_courier', 'biz_diner', 'biz_laundromat'],
    dailyBudgetLTC: 0.06,
    spentTodayLTC: 0,
    lifetimeSpentLTC: 0,
    tripsToday: 0,
    activity: 'at_home',
    targetBusinessId: null,
    lastShopId: null,
    lastPurchaseLabel: null,
    shirtColor: '#0284c7',
    pantsColor: '#0f172a',
    skinTone: '#c6885a',
    hairColor: '#1e293b',
    hasHat: true,
  },

  // St. Jude Terrace Brownstones (5 residents)
  {
    id: 'cit_15',
    name: 'Arthur Pendelton',
    age: 58,
    occupation: 'Estate Horologist',
    homeBuildingId: 'b_cn_3',
    homeLabel: 'St. Jude Terrace',
    bio: 'Repairs pocket watches in Midtown; shops apothecary tonics and fine pastries.',
    shift: 'early',
    favoriteBusinesses: ['biz_pharmacy', 'biz_bakery', 'biz_records'],
    dailyBudgetLTC: 0.075,
    spentTodayLTC: 0,
    lifetimeSpentLTC: 0,
    tripsToday: 0,
    activity: 'at_home',
    targetBusinessId: null,
    lastShopId: null,
    lastPurchaseLabel: null,
    shirtColor: '#78350f',
    pantsColor: '#1c1917',
    skinTone: '#eab68d',
    hairColor: '#cbd5e1',
    hasHat: false,
  },
  {
    id: 'cit_16',
    name: 'Simone Baptiste',
    age: 33,
    occupation: 'Jazz Vocalist',
    homeBuildingId: 'b_cn_3',
    homeLabel: 'St. Jude Terrace',
    bio: 'Headlines evening sets at Vespera Lounge and collects vinyl dubplates.',
    shift: 'night',
    favoriteBusinesses: ['biz_lounge', 'biz_records', 'biz_bakery'],
    dailyBudgetLTC: 0.078,
    spentTodayLTC: 0,
    lifetimeSpentLTC: 0,
    tripsToday: 0,
    activity: 'at_home',
    targetBusinessId: null,
    lastShopId: null,
    lastPurchaseLabel: null,
    shirtColor: '#9333ea',
    pantsColor: '#0f172a',
    skinTone: '#84502e',
    hairColor: '#171717',
    hasHat: false,
  },
  {
    id: 'cit_17',
    name: 'David Goldstein',
    age: 46,
    occupation: 'Bookbinder',
    homeBuildingId: 'b_cn_3',
    homeLabel: 'St. Jude Terrace',
    bio: 'Walks daily across Civic Square for apothecary tea, groceries, and diner lunch.',
    shift: 'midday',
    favoriteBusinesses: ['biz_bodega', 'biz_pharmacy', 'biz_diner'],
    dailyBudgetLTC: 0.064,
    spentTodayLTC: 0,
    lifetimeSpentLTC: 0,
    tripsToday: 0,
    activity: 'at_home',
    targetBusinessId: null,
    lastShopId: null,
    lastPurchaseLabel: null,
    shirtColor: '#0f766e',
    pantsColor: '#334155',
    skinTone: '#f2c9a5',
    hairColor: '#475569',
    hasHat: false,
  },
  {
    id: 'cit_18',
    name: 'Kendra Okafor',
    age: 29,
    occupation: 'Physical Therapist',
    homeBuildingId: 'b_cn_3',
    homeLabel: 'St. Jude Terrace',
    bio: 'Lives in Brownstone #2; relies on Harbor Courier and Eastside Bakery.',
    shift: 'midday',
    favoriteBusinesses: ['biz_bakery', 'biz_pharmacy', 'biz_courier'],
    dailyBudgetLTC: 0.074,
    spentTodayLTC: 0,
    lifetimeSpentLTC: 0,
    tripsToday: 0,
    activity: 'at_home',
    targetBusinessId: null,
    lastShopId: null,
    lastPurchaseLabel: null,
    shirtColor: '#059669',
    pantsColor: '#1e293b',
    skinTone: '#7a4424',
    hairColor: '#09090b',
    hasHat: false,
  },
  {
    id: 'cit_19',
    name: 'Leo Takahashi',
    age: 35,
    occupation: 'Film Projectionist',
    homeBuildingId: 'b_cn_3',
    homeLabel: 'St. Jude Terrace',
    bio: 'Splices 35mm reels at Starlight Cinema and hits the diner after last screening.',
    shift: 'evening',
    favoriteBusinesses: ['biz_diner', 'biz_records', 'biz_lounge'],
    dailyBudgetLTC: 0.066,
    spentTodayLTC: 0,
    lifetimeSpentLTC: 0,
    tripsToday: 0,
    activity: 'at_home',
    targetBusinessId: null,
    lastShopId: null,
    lastPurchaseLabel: null,
    shirtColor: '#be123c',
    pantsColor: '#18181b',
    skinTone: '#f1c7a6',
    hairColor: '#0f172a',
    hasHat: true,
  },

  // Riverview Shanties -> Riverview Modern Apartments (5 residents)
  {
    id: 'cit_20',
    name: 'Keisha Williams',
    age: 32,
    occupation: 'Property Concierge',
    homeBuildingId: 'newApartments',
    homeLabel: 'Riverview Apts',
    bio: 'Coordinates tenant mail and package deliveries across the block.',
    shift: 'early',
    favoriteBusinesses: ['biz_courier', 'biz_bakery', 'biz_bodega'],
    dailyBudgetLTC: 0.048,
    spentTodayLTC: 0,
    lifetimeSpentLTC: 0,
    tripsToday: 0,
    activity: 'at_home',
    targetBusinessId: null,
    lastShopId: null,
    lastPurchaseLabel: null,
    shirtColor: '#0284c7',
    pantsColor: '#1e293b',
    skinTone: '#84502e',
    hairColor: '#0f172a',
    hasHat: false,
  },
  {
    id: 'cit_21',
    name: 'Marcus Bell',
    age: 28,
    occupation: 'Delivery Van Driver',
    homeBuildingId: 'newApartments',
    homeLabel: 'Riverview Apts',
    bio: 'Keeps his van tuned at Kowalski Auto and stops at the corner bodega every dawn.',
    shift: 'early',
    favoriteBusinesses: ['biz_auto', 'biz_bodega', 'biz_diner'],
    dailyBudgetLTC: 0.052,
    spentTodayLTC: 0,
    lifetimeSpentLTC: 0,
    tripsToday: 0,
    activity: 'at_home',
    targetBusinessId: null,
    lastShopId: null,
    lastPurchaseLabel: null,
    shirtColor: '#ea580c',
    pantsColor: '#0f172a',
    skinTone: '#9c6038',
    hairColor: '#18181b',
    hasHat: true,
  },
  {
    id: 'cit_22',
    name: 'Hannah Park',
    age: 25,
    occupation: 'Botany Graduate',
    homeBuildingId: 'newApartments',
    homeLabel: 'Riverview Apts',
    bio: 'Volunteers near Greenway Park and picks up tonics and sourdough regularly.',
    shift: 'midday',
    favoriteBusinesses: ['biz_pharmacy', 'biz_bakery', 'biz_laundromat'],
    dailyBudgetLTC: 0.054,
    spentTodayLTC: 0,
    lifetimeSpentLTC: 0,
    tripsToday: 0,
    activity: 'at_home',
    targetBusinessId: null,
    lastShopId: null,
    lastPurchaseLabel: null,
    shirtColor: '#16a34a',
    pantsColor: '#334155',
    skinTone: '#f0c5a0',
    hairColor: '#18181b',
    hasHat: false,
  },
  {
    id: 'cit_23',
    name: 'Victor Santos',
    age: 43,
    occupation: 'Machinist',
    homeBuildingId: 'newApartments',
    homeLabel: 'Riverview Apts',
    bio: 'Works Canal Boiler shifts; keeps fresh workwear washed at Suds & Spin.',
    shift: 'evening',
    favoriteBusinesses: ['biz_laundromat', 'biz_auto', 'biz_bodega'],
    dailyBudgetLTC: 0.056,
    spentTodayLTC: 0,
    lifetimeSpentLTC: 0,
    tripsToday: 0,
    activity: 'at_home',
    targetBusinessId: null,
    lastShopId: null,
    lastPurchaseLabel: null,
    shirtColor: '#3b82f6',
    pantsColor: '#171717',
    skinTone: '#c6885a',
    hairColor: '#27272a',
    hasHat: true,
  },
  {
    id: 'cit_24',
    name: 'Talia Jenkins',
    age: 31,
    occupation: 'DJ & Promoter',
    homeBuildingId: 'newApartments',
    homeLabel: 'Riverview Apts',
    bio: 'Spins late sets across Midtown; buys vinyl crates, espresso, and late diner plates.',
    shift: 'night',
    favoriteBusinesses: ['biz_records', 'biz_lounge', 'biz_diner'],
    dailyBudgetLTC: 0.062,
    spentTodayLTC: 0,
    lifetimeSpentLTC: 0,
    tripsToday: 0,
    activity: 'at_home',
    targetBusinessId: null,
    lastShopId: null,
    lastPurchaseLabel: null,
    shirtColor: '#e11d48',
    pantsColor: '#0f172a',
    skinTone: '#7d4927',
    hairColor: '#4c1d95',
    hasHat: false,
  },
];

export function isShiftActiveForProgress(
  shift: CitizenShiftWindow,
  dayProgress: number
): boolean {
  // dayProgress: 0 = 06:00, 25 = 12:00, 50 = 18:00, 75 = 00:00
  const p = ((dayProgress % 100) + 100) % 100;
  if (shift === 'early') return p >= 0 && p < 48;
  if (shift === 'midday') return p >= 16 && p < 72;
  if (shift === 'evening') return p >= 38 && p < 92;
  return p >= 62 || p < 18;
}

export function getEffectiveCitizenBudget(
  citizen: CitizenProfile,
  state: GameState
): number {
  const aptLvl =
    state.civicLevels?.newApartments ?? (state.cityUpgrades?.newApartments ? 1 : 0);
  let housingMult = 1.0;
  if (citizen.homeBuildingId === 'newApartments') {
    housingMult = aptLvl === 0 ? 0.58 : aptLvl === 1 ? 1.1 : aptLvl === 2 ? 1.45 : 1.85;
  } else {
    const bLvl = state.buildingUpgrades?.[citizen.homeBuildingId] ?? 0;
    housingMult = 1.0 + bLvl * 0.16;
  }
  const demandLift = Math.max(0.85, Math.min(2.2, state.streetDemandMultiplier || 1));
  return +(citizen.dailyBudgetLTC * housingMult * demandLift).toFixed(4);
}
