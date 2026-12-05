import { GameState, StoryChapterDef, StoryDispatchDef, StoryProgressState } from '../types/game';

export const STORY_INTRO = {
  kicker: 'Homecoming Dossier · Oak & 4th District',
  title: 'Reclaim Your Hometown',
  lead: 'Ten years ago you left your family rowhouse at 208 Maple with nothing—watching local storefronts board up while a secretive syndicate-cult called The Hollow Veil fed on the decay.',
  paragraphs: [
    'In the big city you mastered closed-loop hydroponics, solventless extraction, and bank-free Litecoin commerce. Now you are back inside your cramped 2-plant childhood house with your own seed capital and a compact 9mm sidearm to fix up home and put lights back on across every block.',
    'Every bodega you reopen, building you renovate, and clinic or school you fund weakens The Hollow Veil. They thrive on decay—and as the district heals, they will send armed hitmen to hunt you down. Stay armed at all times.',
  ],
  pillars: [
    {
      label: 'Rebuild The Blocks',
      detail: 'Acquire shops, renovate buildings, and restore civic landmarks.',
    },
    {
      label: 'Holster & Ammo Pack',
      detail: 'Your equipped weapon rides at your right side; keep spare weapons and matching caliber ammo in your Backpack [B] or guns dry-fire!',
    },
    {
      label: 'Precinct Retainers',
      detail: 'Keep your Police Retainer current via Phone or patrolling cops so officers actively defend you against Hollow Veil hitmen.',
    },
  ],
};

export interface IntroSubtitleBeat {
  startSec: number;
  endSec: number;
  line: string;
  location: string;
}

export const STORY_FLYOVER_DURATION_SEC = 32.5;

export const STORY_FLYOVER_BEATS: IntroSubtitleBeat[] = [
  {
    startSec: 0,
    endSec: 5.5,
    location: 'Westside · Maple & Oak Park',
    line: 'Ten years away, and your old brick block still carries the scars—boarded rowhouses, a dry park fountain, and a neighborhood running on fumes.',
  },
  {
    startSec: 5.5,
    endSec: 11.0,
    location: 'Old Foundry Row · Arms Alley',
    line: 'Up along Foundry Row, brick mills sit behind chain-link while The Hollow Veil bleeds every dark corner with street tax and masked collectors.',
  },
  {
    startSec: 11.0,
    endSec: 16.5,
    location: 'Civic Square & Midtown',
    line: 'Civic Square went quiet years ago—yet corner allies like Tasha at the bodega and Dr. Okafor still hold out, waiting for someone to push back.',
  },
  {
    startSec: 16.5,
    endSec: 22.0,
    location: 'Harbor Freight & Metro Precinct',
    line: 'Past the freight docks and the Metro Precinct, patrol captains turn a blind eye for the right retainer—while heavy hardware moves behind Foundry steel.',
  },
  {
    startSec: 22.0,
    endSec: 27.5,
    location: 'Eastside Commons & Mercy Clinic',
    line: 'From Mercy Clinic to the old Carnegie Library, every shopfront you reopen and civic lot you fund steals turf straight out from under the cult.',
  },
  {
    startSec: 27.5,
    endSec: 32.5,
    location: '208 Maple Rowhouse',
    line: 'Two starter pots wait inside your childhood house alongside a cold Litecoin wallet and a compact nine. Reclaim these six blocks—one light at a time.',
  },
];

export const STORY_FLYOVER_SCRIPT = STORY_FLYOVER_BEATS.map((b) => b.line).join(' ');

export const STORY_CHAPTERS: StoryChapterDef[] = [
  {
    id: 'ch_homecoming',
    roman: 'Chapter I',
    title: 'Return to 208 Maple',
    subtitle: 'Back in your childhood rowhouse with two starter pots, crypto, and a 9mm.',
    summary:
      'You unlock the dusty front door of 208 Maple Rowhouse where your family used to live. Space only fits 2 plants right now—harvest fast, fix up the stoop, and lease larger grow sites across town.',
    cultNote: 'Hollow Veil scouts are still watching from darkened rooftops—keep low-key while setting up.',
    minRebuildScore: 0,
  },
  {
    id: 'ch_spark',
    roman: 'Chapter II',
    title: 'First Lights Back On',
    subtitle: 'The district notices—and so does The Hollow Veil.',
    summary:
      'Fresh paint, humming storefronts, and circulating LTC signal that the neighborhood is waking up. Locals breathe easier, but the cult views hope as a direct threat to their racket.',
    cultNote: 'Veil Collector hitmen begin patrolling alleys to test your resolve.',
    minRebuildScore: 2,
  },
  {
    id: 'ch_pressure',
    roman: 'Chapter III',
    title: 'Blood on the Pavement',
    subtitle: 'Enforcers escalate as civic institutions return.',
    summary:
      'Libraries, clinics, and buzzing block shops pull citizens out onto safe sidewalks again. Enraged by shrinking extortion turf, The Hollow Veil dispatches heavier armed hitmen.',
    cultNote: 'Upgrade your sidearm in Supply Drop and keep Trauma Medkits in mind when running hot blocks.',
    minRebuildScore: 6,
  },
  {
    id: 'ch_reckoning',
    roman: 'Chapter IV',
    title: 'Breaking the Veil',
    subtitle: 'Neighborhood solidarity outpaces fear.',
    summary:
      'Half the district now runs on revived local commerce and community infrastructure. Cult whispers turn frantic as former victims refuse to pay tribute to masked collectors.',
    cultNote: 'Elite Veil squads strike in pairs—watch your radar and use street cover.',
    minRebuildScore: 12,
  },
  {
    id: 'ch_reclaimed',
    roman: 'Chapter V',
    title: 'Hometown Reclaimed',
    subtitle: 'The six blocks stand proud and self-reliant.',
    summary:
      'Lit avenues, thriving small businesses, and thriving community anchors have transformed the wasteland you left behind. The Hollow Veil can no longer rule a district that refuses to stay broken.',
    cultNote: 'Stragglers still try their luck on late shifts, so keep your piece ready.',
    minRebuildScore: 20,
  },
];

export const STORY_DISPATCHES: StoryDispatchDef[] = [
  {
    id: 'disp_tasha_welcome',
    sender: 'Tasha · Oak Corner Bodega',
    tag: 'Hometown Ally',
    title: 'Good to see lights back on at 208 Maple',
    body: 'Word got around you moved back into your old family brick house with real skills and cold-wallet coin. Folks here are tired of shuttered windows and Hollow Veil goons taxing every porch. Grow what you can inside, fix up the block, and watch yourself out there.',
    unlockChapterId: 'ch_homecoming',
  },
  {
    id: 'disp_veil_01',
    sender: 'INTERCEPT // VEIL-NODE-04',
    tag: 'Cult Intercept',
    title: 'Directive: Extinguish the Oak St. Spark',
    body: 'Someone returned to Ward 6 with outside capital and started flipping dark storefronts back on. A hopeful block stops paying tribute. Put collectors on street rotation and remind them why this district stays bleak.',
    unlockChapterId: 'ch_spark',
  },
  {
    id: 'disp_clinic_doc',
    sender: 'Dr. Okafor · Community Clinic',
    tag: 'Hometown Ally',
    title: 'Backdoor Trauma Protocol Active',
    body: 'If those cult shooters ever clip you bad enough to black out, paramedics will haul you straight to our clinic bay—no police paperwork. Aim high for headshots to drop armored enforcers in a single round, and check your Backpack [B] so you never run dry mid-fight.',
    unlockChapterId: 'ch_spark',
  },
  {
    id: 'disp_veil_02',
    sender: 'INTERCEPT // VEIL-INNER',
    tag: 'Cult Intercept',
    title: 'Escalation Order: Authorized Lethal Force',
    body: 'Citizens are spending Litecoin openly at revived bakeries and cafes instead of bowing to our toll keepers. Double hitman pairs on the avenues. Break their supply lines before the civic lots finish.',
    unlockChapterId: 'ch_pressure',
  },
  {
    id: 'disp_first_kill',
    sender: 'Dante "Corner"',
    tag: 'Street Intel',
    title: 'Word travels fast when a Veil shooter drops',
    body: 'People saw you stand your ground instead of folding. Even beat cops looked away a second longer—half of them hated the Hollow Veil too. Spend the recovered coin well and check Supply Drop -> Armory when you need heavier caliber.',
    unlockChapterId: 'ch_homecoming',
    minHitmenDefeated: 1,
  },
  {
    id: 'disp_veil_03',
    sender: 'INTERCEPT // VEIL-SANCTUM',
    tag: 'Cult Intercept',
    title: 'Containment Failing Across Midtown',
    body: 'Rent is dropping into local hands, streetlamps stay bright past midnight, and two collector units never checked back in. Send our best masked shooters—if this builder finishes the district, the Veil is finished here.',
    unlockChapterId: 'ch_reckoning',
  },
  {
    id: 'disp_hometown_finale',
    sender: 'Oak & 4th Neighborhood Council',
    tag: 'Hometown Ally',
    title: 'You rebuilt what everyone wrote off',
    body: 'Kids walk past lit library windows, storefronts buzz till dusk, and the cult’s fear grip is shattered. You didn’t just survive coming home—you gave the neighborhood its spine back.',
    unlockChapterId: 'ch_reclaimed',
  },
];

export function computeRebuildScore(state: GameState): number {
  let score = 0;
  for (const biz of Object.values(state.ownedBusinesses || {})) {
    if (biz && biz.level > 0) score += biz.level;
  }
  for (const lvl of Object.values(state.civicLevels || {})) {
    if (typeof lvl === 'number' && lvl > 0) score += lvl;
  }
  for (const lvl of Object.values(state.buildingUpgrades || {})) {
    if (typeof lvl === 'number' && lvl > 0) score += lvl;
  }
  return score;
}

export function getCultThreatTier(state: GameState): {
  tier: 0 | 1 | 2 | 3 | 4;
  label: string;
  squadMax: number;
  intervalSec: number;
  hitmanHP: number;
  hitmanDamage: number;
  bountyLTC: number;
} {
  const score = computeRebuildScore(state);
  const unlockedOps = Object.values(state.sites || {}).filter((s) => s?.unlocked).length;
  const effective = score + Math.max(0, unlockedOps - 1) * 2;

  if (effective < 2) {
    return {
      tier: 0,
      label: 'Watchful (Quiet)',
      squadMax: 1,
      intervalSec: 72,
      hitmanHP: 175,
      hitmanDamage: 12,
      bountyLTC: 0.08,
    };
  }
  if (effective < 6) {
    return {
      tier: 1,
      label: 'Scout Teams',
      squadMax: 1,
      intervalSec: 52,
      hitmanHP: 225,
      hitmanDamage: 15,
      bountyLTC: 0.14,
    };
  }
  if (effective < 12) {
    return {
      tier: 2,
      label: 'Armed Collectors',
      squadMax: 2,
      intervalSec: 42,
      hitmanHP: 285,
      hitmanDamage: 18,
      bountyLTC: 0.22,
    };
  }
  if (effective < 20) {
    return {
      tier: 3,
      label: 'Veil Hit Squads',
      squadMax: 2,
      intervalSec: 34,
      hitmanHP: 355,
      hitmanDamage: 22,
      bountyLTC: 0.34,
    };
  }
  return {
    tier: 4,
    label: 'Desperate Retaliation',
    squadMax: 3,
    intervalSec: 28,
    hitmanHP: 430,
    hitmanDamage: 25,
    bountyLTC: 0.48,
  };
}

export function createDefaultStoryState(): StoryProgressState {
  return {
    introSeen: false,
    unlockedChapterIds: ['ch_homecoming'],
    unreadChapterId: null,
    unlockedDispatchIds: ['disp_tasha_welcome'],
    hitmenDefeated: 0,
    clinicVisits: 0,
    pendingClinicNotice: null,
    lastHitmanAmbushDayFloat: -2.0,
  };
}

export function syncStoryProgress(state: GameState): {
  story: StoryProgressState;
  newlyUnlockedChapter: StoryChapterDef | null;
} {
  const cur: StoryProgressState = {
    ...createDefaultStoryState(),
    ...(state.story || {}),
    unlockedChapterIds: Array.isArray(state.story?.unlockedChapterIds)
      ? [...state.story.unlockedChapterIds]
      : ['ch_homecoming'],
    unlockedDispatchIds: Array.isArray(state.story?.unlockedDispatchIds)
      ? [...state.story.unlockedDispatchIds]
      : ['disp_tasha_welcome'],
    lastHitmanAmbushDayFloat:
      typeof state.story?.lastHitmanAmbushDayFloat === 'number'
        ? state.story.lastHitmanAmbushDayFloat
        : -2.0,
  };

  const score = computeRebuildScore(state);
  const chapterSet = new Set(cur.unlockedChapterIds);
  let newlyUnlockedChapter: StoryChapterDef | null = null;

  for (const ch of STORY_CHAPTERS) {
    const killsOk = (ch.minHitmenDefeated ?? 0) <= cur.hitmenDefeated;
    if (score >= ch.minRebuildScore && killsOk && !chapterSet.has(ch.id)) {
      chapterSet.add(ch.id);
      newlyUnlockedChapter = ch;
    }
  }

  const dispatchSet = new Set(cur.unlockedDispatchIds);
  for (const disp of STORY_DISPATCHES) {
    const chOk = chapterSet.has(disp.unlockChapterId);
    const killOk = (disp.minHitmenDefeated ?? 0) <= cur.hitmenDefeated;
    if (chOk && killOk && !dispatchSet.has(disp.id)) {
      dispatchSet.add(disp.id);
    }
  }

  return {
    story: {
      ...cur,
      unlockedChapterIds: STORY_CHAPTERS.filter((c) => chapterSet.has(c.id)).map((c) => c.id),
      unlockedDispatchIds: STORY_DISPATCHES.filter((d) => dispatchSet.has(d.id)).map((d) => d.id),
      unreadChapterId: newlyUnlockedChapter ? newlyUnlockedChapter.id : cur.unreadChapterId,
    },
    newlyUnlockedChapter,
  };
}
