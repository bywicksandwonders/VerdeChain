import { DISTRICT_TASKS, getGrowPropertyDef } from '../data/catalog';
import { getUnlockedSites } from './gameReducer';
import { DistrictTaskDef, GameState } from '../types/game';

export interface ActiveObjective {
  step: number;
  totalSteps: number;
  title: string;
  detail: string;
}

export interface DistrictTaskOverview {
  completedCount: number;
  totalCount: number;
  currentTask: DistrictTaskDef | null;
  upcomingTasks: DistrictTaskDef[];
  activeHeatPerk: number;
  activeDemandPerkPct: number;
  allDone: boolean;
}

export function getActiveObjective(state: GameState): ActiveObjective {
  const totalSteps = 4;
  const sites = getUnlockedSites(state);
  const allSlots = sites.length > 0 ? sites.flatMap((s) => s.growSlots) : state.growSlots;
  const allBatches =
    sites.length > 0 ? sites.flatMap((s) => s.processingBatches) : state.processingBatches;

  const hasPlantedOrReady = allSlots.some(
    (s) =>
      s.stage === 'seedling' ||
      s.stage === 'veg' ||
      s.stage === 'flowering' ||
      s.stage === 'ready'
  );
  const hasReady = allSlots.some((s) => s.stage === 'ready');
  const hasWetOrDrying = state.inventory.wetBudGrams >= 1 || allBatches.length > 0;
  const hasSellable =
    state.inventory.driedFlowerGrams >= 1 ||
    state.inventory.curedFlowerGrams >= 1 ||
    state.inventory.oilGrams >= 0.5 ||
    state.inventory.ediblesUnits >= 1;

  if (sites.length === 0) {
    return {
      step: 1,
      totalSteps,
      title: 'Lease Your First Grow Op',
      detail:
        'Explore Tier-1 ops (214 Oak Basement, Westside Subway, Foundry Cellar) and walk up to any "FOR LEASE" door to sign in person.',
    };
  }

  if (!hasPlantedOrReady && !hasWetOrDrying && !hasSellable) {
    if (state.activeZone === 'city') {
      const targetName = getGrowPropertyDef(state.activeSiteId || sites[0].siteId).name;
      return {
        step: 1,
        totalSteps,
        title: 'Enter Your Grow Op',
        detail: `Step up to the green door at ${targetName} and press [E] or Click.`,
      };
    }
    return {
      step: 2,
      totalSteps,
      title: 'Plant & Water 2 Starter Pots',
      detail: 'Aim at your 2 Grow Bays at 208 Maple Rowhouse and press [E] to Pot, Soil, Seed & Water.',
    };
  }

  if (hasPlantedOrReady && !hasReady && !hasWetOrDrying && !hasSellable) {
    return {
      step: 2,
      totalSteps,
      title: 'Grow to Harvest',
      detail: 'Plants grow automatically after watering once. Toggle 2x speed on the dock anytime.',
    };
  }

  if ((hasReady || hasWetOrDrying) && !hasSellable) {
    return {
      step: 3,
      totalSteps,
      title: 'Harvest, Dry & Trim',
      detail:
        'Press [E] on ready golden buds, then use the Processing Bench ([E]) to Dry & Trim your first batch.',
    };
  }

  if (state.story?.danteNotified && !state.story?.danteMet) {
    return {
      step: 4,
      totalSteps,
      title: 'Meet Dante Near Gun Shop',
      detail:
        state.activeZone === 'interior'
          ? 'Check Phone [P] -> Buyers for Dante’s invite, then step outside ([E]) to meet him beside Iron & Brass Surplus.'
          : 'Walk to Dante beside Iron & Brass Surplus in Old Foundry Row ([E]) to shake hands and unlock Phone drops.',
    };
  }

  if (!state.story?.danteNotified) {
    return {
      step: 3,
      totalSteps,
      title: 'Finish Drying & Trimming',
      detail:
        'Use the Processing Bench ([E]) inside your grow op to dry and trim a harvest batch so your first buyer reaches out.',
    };
  }

  return {
    step: 4,
    totalSteps,
    title: 'Complete First Direct Sale',
    detail:
      state.activeZone === 'interior'
        ? 'Sell directly in Phone [P] -> Buyers -> Sell Stash Now, or meet Dante by the Gun Shop.'
        : 'Open Phone [P] -> Buyers -> Sell Stash Now, or visit Dante beside Iron & Brass Surplus ([E]).',
  };
}

export function getDistrictTaskOverview(state: GameState): DistrictTaskOverview {
  const completedIds = state.districtTasks?.completedTaskIds || [];
  const completedSet = new Set(completedIds);

  let activeHeatPerk = 0;
  let activeDemandPerk = 0;
  const remaining: DistrictTaskDef[] = [];

  for (const t of DISTRICT_TASKS) {
    if (completedSet.has(t.id)) {
      activeHeatPerk += t.heatReduction;
      activeDemandPerk += t.demandBonus;
    } else {
      remaining.push(t);
    }
  }

  return {
    completedCount: completedIds.length,
    totalCount: DISTRICT_TASKS.length,
    currentTask: remaining[0] ?? null,
    upcomingTasks: remaining.slice(1, 3),
    activeHeatPerk,
    activeDemandPerkPct: Math.round(activeDemandPerk * 100),
    allDone: remaining.length === 0,
  };
}
