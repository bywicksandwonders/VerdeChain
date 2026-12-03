import { CaliberDef, CaliberId, WeaponDef, WeaponId } from '../types/game';

export const WEAPON_ORDER: WeaponId[] = [
  'compact_9mm',
  'suppressed_spec9',
  'tactical_45',
  'micro_pdw',
  'sawed_trench_12g',
  'ak_krinkov',
  'm4_carbine',
  'marksman_dmr',
  'vulcan_saw',
];

export const COURIER_WEAPON_IDS: WeaponId[] = [
  'compact_9mm',
  'suppressed_spec9',
  'tactical_45',
  'micro_pdw',
];

export const ARMS_DEALER_WEAPON_IDS: WeaponId[] = [
  'sawed_trench_12g',
  'ak_krinkov',
  'm4_carbine',
  'marksman_dmr',
  'vulcan_saw',
];

export const CALIBER_ORDER: CaliberId[] = [
  '9mm',
  '45acp',
  '57pdw',
  '12g',
  'rifle_556',
  'dmr_762',
  'lmg_556',
];

export const CALIBER_DEFS: Record<CaliberId, CaliberDef> = {
  '9mm': {
    id: '9mm',
    name: '9×19mm Parabellum',
    shortLabel: '9mm',
    packSize: 24,
    packCostLTC: 0.06,
    ammoBoxColor: '#fbbf24',
    description: 'Standard pistol ammunition for the Compact 9mm and Suppressed Spec-9.',
  },
  '45acp': {
    id: '45acp',
    name: '.45 ACP Heavy',
    shortLabel: '.45 ACP',
    packSize: 18,
    packCostLTC: 0.085,
    ammoBoxColor: '#fb923c',
    description: 'Heavy subsonic jacketed hollow-points for the Tactical .45 Heavy.',
  },
  '57pdw': {
    id: '57pdw',
    name: '5.7×28mm High-Vel',
    shortLabel: '5.7 PDW',
    packSize: 30,
    packCostLTC: 0.11,
    ammoBoxColor: '#c084fc',
    description: 'Armor-piercing compact carbine cartridges for the Viper Micro-PDW.',
  },
  '12g': {
    id: '12g',
    name: '12-Gauge 00 Buckshot',
    shortLabel: '12G Buck',
    packSize: 12,
    packCostLTC: 0.12,
    ammoBoxColor: '#f97316',
    dealerOnly: true,
    description: 'High-brass 12-gauge combat shells for the Ironwood 12G Trench.',
  },
  rifle_556: {
    id: 'rifle_556',
    name: '5.56 / 5.45mm Carbine',
    shortLabel: '5.56mm',
    packSize: 30,
    packCostLTC: 0.15,
    ammoBoxColor: '#38bdf8',
    dealerOnly: true,
    description: 'Full-metal-jacket carbine cartridges for Foundry AKS-74U and Apex M4A1.',
  },
  dmr_762: {
    id: 'dmr_762',
    name: '7.62×51mm Match NATO',
    shortLabel: '7.62 Match',
    packSize: 16,
    packCostLTC: 0.2,
    ammoBoxColor: '#22d3ee',
    dealerOnly: true,
    description: 'Precision match-grade sniper rounds for the Longbow M110 DMR.',
  },
  lmg_556: {
    id: 'lmg_556',
    name: '5.56mm Linked Belt',
    shortLabel: '5.56 Belt',
    packSize: 60,
    packCostLTC: 0.26,
    ammoBoxColor: '#fde047',
    dealerOnly: true,
    description: 'Disintegrating-link squad ammo box for the Vanguard M249 SAW.',
  },
};

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  compact_9mm: {
    id: 'compact_9mm',
    name: 'Compact 9mm',
    subtitle: 'Starter Sidearm',
    weaponClass: 'pistol',
    caliberId: '9mm',
    costLTC: 0,
    damage: 52,
    cooldownSec: 0.36,
    range: 26,
    colorHex: '#334155',
    tracerColor: '#fbbf24',
    description:
      'Reliable matte-steel 9mm you carried back from the big city. Requires 9mm rounds in your Backpack; headshots drop any hitman instantly.',
  },
  suppressed_spec9: {
    id: 'suppressed_spec9',
    name: 'Suppressed Spec-9',
    subtitle: 'Damped Operator Pistol',
    weaponClass: 'pistol',
    caliberId: '9mm',
    costLTC: 0.85,
    damage: 68,
    cooldownSec: 0.3,
    range: 30,
    colorHex: '#0f766e',
    tracerColor: '#34d399',
    description:
      'Integrated baffle suppressor delivers crisp accuracy, fast follow-up shots, and shares 9mm ammo with your starter sidearm.',
  },
  tactical_45: {
    id: 'tactical_45',
    name: 'Tactical .45 Heavy',
    subtitle: 'High-Impact Sidearm',
    weaponClass: 'pistol',
    caliberId: '45acp',
    costLTC: 1.9,
    damage: 86,
    cooldownSec: 0.4,
    range: 32,
    colorHex: '#b45309',
    tracerColor: '#fb923c',
    description:
      'Heavy-frame .45 ACP engineered to stagger armored Hollow Veil enforcers with heavy torso punch or lethal headshots.',
  },
  micro_pdw: {
    id: 'micro_pdw',
    name: 'Viper Micro-PDW',
    subtitle: 'Rapid Defense Carbine',
    weaponClass: 'pdw',
    caliberId: '57pdw',
    costLTC: 3.6,
    damage: 62,
    cooldownSec: 0.19,
    range: 29,
    colorHex: '#7e22ce',
    tracerColor: '#c084fc',
    description:
      'High-rate compact sub-carbine tuned for late-game cult hit squads closing in from multiple avenues.',
  },
  sawed_trench_12g: {
    id: 'sawed_trench_12g',
    name: 'Ironwood 12G Trench',
    subtitle: 'Heavy Pump Combat Shotgun',
    weaponClass: 'shotgun',
    caliberId: '12g',
    dealerOnly: true,
    costLTC: 4.4,
    damage: 112,
    cooldownSec: 0.62,
    range: 22,
    colorHex: '#78350f',
    tracerColor: '#f97316',
    description:
      'Short-stocked 12-gauge combat pump stocked by Vance in Foundry Alley. Shreds armored ambushers up close.',
  },
  ak_krinkov: {
    id: 'ak_krinkov',
    name: 'Foundry AKS-74U',
    subtitle: 'Stamped-Steel Assault Carbine',
    weaponClass: 'rifle',
    caliberId: 'rifle_556',
    dealerOnly: true,
    costLTC: 6.2,
    damage: 88,
    cooldownSec: 0.21,
    range: 36,
    colorHex: '#991b1b',
    tracerColor: '#f59e0b',
    description:
      'Bakelite-handguard Kalashnikov carbine with fierce automatic punch across full city blocks.',
  },
  m4_carbine: {
    id: 'm4_carbine',
    name: 'Apex M4A1 Tactical',
    subtitle: 'Modular Battle Rifle',
    weaponClass: 'rifle',
    caliberId: 'rifle_556',
    dealerOnly: true,
    costLTC: 8.5,
    damage: 102,
    cooldownSec: 0.2,
    range: 42,
    colorHex: '#1e293b',
    tracerColor: '#38bdf8',
    description:
      'Flat-top tactical carbine with red-dot rail and match barrel. Clears multiple syndicate enforcers smoothly.',
  },
  marksman_dmr: {
    id: 'marksman_dmr',
    name: 'Longbow M110 DMR',
    subtitle: 'Scoped Precision Marksman Rifle',
    weaponClass: 'dmr',
    caliberId: 'dmr_762',
    dealerOnly: true,
    costLTC: 11.4,
    damage: 118,
    cooldownSec: 0.52,
    range: 56,
    colorHex: '#065f46',
    tracerColor: '#22d3ee',
    description:
      'Long-barrel 7.62 NATO semi-auto sniper rifle with 4x optic. Line up clean headshots to drop targets from down the avenue.',
  },
  vulcan_saw: {
    id: 'vulcan_saw',
    name: 'Vanguard M249 SAW',
    subtitle: 'Belt-Fed Squad Automatic',
    weaponClass: 'lmg',
    caliberId: 'lmg_556',
    dealerOnly: true,
    costLTC: 15.8,
    damage: 84,
    cooldownSec: 0.13,
    range: 44,
    colorHex: '#ca8a04',
    tracerColor: '#fde047',
    description:
      'Heavy box-fed squad machine gun from Vance’s backroom crate. Unrivaled suppressive firepower against any squad.',
  },
};

export const MEDKIT_COST_LTC = 0.12;
export const MEDKIT_HEAL_AMOUNT = 50;

export function getWeaponDef(id?: WeaponId | null): WeaponDef {
  if (id && WEAPONS[id]) return WEAPONS[id];
  return WEAPONS.compact_9mm;
}

export function getEquippedWeaponDef(id?: WeaponId | null): WeaponDef | null {
  if (!id) return null;
  return WEAPONS[id] || null;
}

export function getWeaponCaliber(id?: WeaponId | null): CaliberDef {
  const w = getWeaponDef(id);
  return CALIBER_DEFS[w.caliberId];
}

export function getAmmoPackCost(caliberId: CaliberId): number {
  return CALIBER_DEFS[caliberId]?.packCostLTC ?? 0.08;
}

export function isTwoHandedWeapon(id?: WeaponId | null): boolean {
  const def = getEquippedWeaponDef(id);
  if (!def) return false;
  return (
    def.weaponClass === 'shotgun' ||
    def.weaponClass === 'rifle' ||
    def.weaponClass === 'dmr' ||
    def.weaponClass === 'lmg'
  );
}
