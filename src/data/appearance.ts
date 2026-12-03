import {
  CharacterAppearance,
  EyeStyle,
  FacialHairStyle,
  Gender,
  GlassesStyle,
  HairOrHatStyle,
} from '../types/game';

const APPEARANCE_STORAGE_KEY = 'verdechain_appearance_v1';

export const DEFAULT_APPEARANCE: CharacterAppearance = {
  gender: 'male',
  skinTone: '#eab68d',
  hairOrHat: 'beanie',
  hairColor: '#0f172a',
  eyeStyle: 'focused',
  facialHair: 'stubble',
  glasses: 'none',
  outfitColor: '#10b981',
};

export const GENDER_OPTIONS: Array<{ id: Gender; label: string }> = [
  { id: 'male', label: 'Male' },
  { id: 'female', label: 'Female' },
];

export const SKIN_TONES: Array<{ label: string; hex: string }> = [
  { label: 'Fair', hex: '#f2c9a5' },
  { label: 'Light Warm', hex: '#eab68d' },
  { label: 'Tan', hex: '#d4996a' },
  { label: 'Medium Brown', hex: '#b07246' },
  { label: 'Deep Brown', hex: '#84502e' },
  { label: 'Dark Espresso', hex: '#57331c' },
];

export const HAIR_COLORS: Array<{ label: string; hex: string }> = [
  { label: 'Obsidian', hex: '#0f172a' },
  { label: 'Espresso', hex: '#3f2a1d' },
  { label: 'Chestnut', hex: '#92400e' },
  { label: 'Bleach Blonde', hex: '#ca8a04' },
  { label: 'Slate Gray', hex: '#475569' },
  { label: 'Emerald Dye', hex: '#10b981' },
];

export const OUTFIT_COLORS: Array<{ label: string; hex: string }> = [
  { label: 'Emerald Parka', hex: '#10b981' },
  { label: 'Electrum Cobalt', hex: '#2563eb' },
  { label: 'Street Amber', hex: '#d97706' },
  { label: 'Violet Syndicate', hex: '#7c3aed' },
  { label: 'Crimson Bomber', hex: '#e11d48' },
  { label: 'Stealth Charcoal', hex: '#334155' },
];

export const HAIR_OR_HAT_OPTIONS: Array<{ id: HairOrHatStyle; label: string }> = [
  { id: 'beanie', label: 'Knit Beanie' },
  { id: 'cap', label: 'Street Cap' },
  { id: 'bucket', label: 'Bucket Hat' },
  { id: 'short_hair', label: 'Tapered Cut' },
  { id: 'afro', label: 'Full Crown' },
  { id: 'buzz', label: 'Close Buzz' },
  { id: 'long_waves', label: 'Long Waves' },
  { id: 'ponytail', label: 'High Ponytail' },
  { id: 'bob_cut', label: 'Sleek Bob' },
  { id: 'braided_bun', label: 'Braided Bun' },
];

export const FEMININE_HAIR_STYLES: HairOrHatStyle[] = [
  'long_waves',
  'ponytail',
  'bob_cut',
  'braided_bun',
  'afro',
  'beanie',
  'cap',
  'bucket',
  'short_hair',
];

export const MASCULINE_HAIR_STYLES: HairOrHatStyle[] = [
  'beanie',
  'cap',
  'bucket',
  'short_hair',
  'afro',
  'buzz',
  'ponytail',
  'braided_bun',
];

export const EYE_STYLE_OPTIONS: Array<{ id: EyeStyle; label: string }> = [
  { id: 'focused', label: 'Focused' },
  { id: 'chill', label: 'Relaxed' },
  { id: 'wide', label: 'Alert' },
  { id: 'cyber', label: 'Night Visor' },
];

export const FACIAL_HAIR_OPTIONS: Array<{ id: FacialHairStyle; label: string }> = [
  { id: 'none', label: 'Clean' },
  { id: 'stubble', label: 'Stubble' },
  { id: 'goatee', label: 'Goatee' },
  { id: 'full_beard', label: 'Full Beard' },
];

export const GLASSES_OPTIONS: Array<{ id: GlassesStyle; label: string }> = [
  { id: 'none', label: 'No Eyewear' },
  { id: 'aviators', label: 'Aviators' },
  { id: 'shades', label: 'Dark Shades' },
  { id: 'round', label: 'Round Wire' },
];

export function sanitizeAppearance(
  raw?: Partial<CharacterAppearance> | null
): CharacterAppearance {
  const gender: Gender = raw?.gender === 'female' ? 'female' : 'male';
  const validHair = new Set(HAIR_OR_HAT_OPTIONS.map((o) => o.id));
  const hairOrHat =
    raw?.hairOrHat && validHair.has(raw.hairOrHat)
      ? raw.hairOrHat
      : gender === 'female'
      ? 'long_waves'
      : DEFAULT_APPEARANCE.hairOrHat;
  return {
    gender,
    skinTone: raw?.skinTone || DEFAULT_APPEARANCE.skinTone,
    hairOrHat,
    hairColor: raw?.hairColor || DEFAULT_APPEARANCE.hairColor,
    eyeStyle: raw?.eyeStyle || DEFAULT_APPEARANCE.eyeStyle,
    facialHair:
      raw?.facialHair || (gender === 'female' ? 'none' : DEFAULT_APPEARANCE.facialHair),
    glasses: raw?.glasses || DEFAULT_APPEARANCE.glasses,
    outfitColor: raw?.outfitColor || DEFAULT_APPEARANCE.outfitColor,
    accessory: raw?.accessory,
  };
}

export function loadSavedAppearance(): CharacterAppearance {
  try {
    const raw = localStorage.getItem(APPEARANCE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_APPEARANCE };
    return sanitizeAppearance(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_APPEARANCE };
  }
}

export function saveDefaultAppearance(appearance: CharacterAppearance): void {
  try {
    localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(appearance));
  } catch {
    // ignore storage quota errors
  }
}

export function randomizeAppearance(genderOverride?: Gender): CharacterAppearance {
  const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
  const gender: Gender = genderOverride ?? pick(['male', 'female']);
  const hairPool = gender === 'female' ? FEMININE_HAIR_STYLES : MASCULINE_HAIR_STYLES;
  return {
    gender,
    skinTone: pick(SKIN_TONES).hex,
    hairOrHat: pick(hairPool),
    hairColor: pick(HAIR_COLORS).hex,
    eyeStyle: pick(EYE_STYLE_OPTIONS).id,
    facialHair: gender === 'female' ? 'none' : pick(FACIAL_HAIR_OPTIONS).id,
    glasses: pick(GLASSES_OPTIONS).id,
    outfitColor: pick(OUTFIT_COLORS).hex,
  };
}
