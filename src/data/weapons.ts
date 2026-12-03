import { WeaponDef, WeaponId } from '../types/game';

export const WEAPON_ORDER: WeaponId[] = [
  'compact_9mm',
  'suppressed_spec9',
  'tactical_45',
  'micro_pdw',
];

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  compact_9mm: {
    id: 'compact_9mm',
    name: 'Compact 9mm',
    subtitle: 'Starter Sidearm',
    costLTC: 0,
    damage: 55,
    cooldownSec: 0.36,
    range: 26,
    colorHex: '#334155',
    tracerColor: '#fbbf24',
    description:
      'Reliable matte-steel 9mm you carried back from the big city. Drops light cult scouts quickly when lined up cleanly.',
  },
  suppressed_spec9: {
    id: 'suppressed_spec9',
    name: 'Suppressed Spec-9',
    subtitle: 'Damped Operator Pistol',
    costLTC: 0.85,
    damage: 78,
    cooldownSec: 0.3,
    range: 30,
    colorHex: '#0f766e',
    tracerColor: '#34d399',
    description:
      'Integrated baffle suppressor delivers crisp accuracy, fast follow-up shots, and heavy street-stopping punch.',
  },
  tactical_45: {
    id: 'tactical_45',
    name: 'Tactical .45 Heavy',
    subtitle: 'High-Impact Sidearm',
    costLTC: 1.9,
    damage: 115,
    cooldownSec: 0.4,
    range: 32,
    colorHex: '#b45309',
    tracerColor: '#fb923c',
    description:
      'Heavy-frame .45 ACP engineered to drop armored Hollow Veil enforcers in one or two devastating hits.',
  },
  micro_pdw: {
    id: 'micro_pdw',
    name: 'Viper Micro-PDW',
    subtitle: 'Rapid Defense Carbine',
    costLTC: 3.6,
    damage: 85,
    cooldownSec: 0.19,
    range: 29,
    colorHex: '#7e22ce',
    tracerColor: '#c084fc',
    description:
      'High-rate compact sub-carbine tuned for late-game cult hit squads closing in from multiple avenues.',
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
