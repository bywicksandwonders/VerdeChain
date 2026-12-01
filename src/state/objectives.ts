import { FACILITY_TIERS } from '../data/catalog';
import { getUnlockedSites } from './gameReducer';
import { GameState } from '../types/game';

export interface ActiveObjective {
  step: number;
  totalSteps: number;
  title: string;
  detail: string;
}

export function getActiveObjective(state: GameState): ActiveObjective {
  const totalSteps = 5;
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
    state.inventory.driedFlowerGrams >= 12 ||
    state.inventory.curedFlowerGrams >= 10 ||
    state.inventory.oilGrams >= 5 ||
    state.inventory.ediblesUnits >= 4;

  if (state.pnl.revenueLTC <= 0) {
    if (!hasPlantedOrReady && !hasWetOrDrying && !hasSellable) {
      if (state.activeZone === 'city') {
        return {
          step: 1,
          totalSteps,
          title: 'Enter Your Starter Grow Op',
          detail: `Look at the green doorway of ${FACILITY_TIERS[state.activeSiteId || state.facilityTier].name} and press [E] or Click.`,
        };
      }
      return {
        step: 2,
        totalSteps,
        title: 'Plant Your First Crop',
        detail: 'Walk up to a Grow Bay and press [E] repeatedly to add Soil, Plant Seed, and Water.',
      };
    }

    if (hasPlantedOrReady && !hasReady && !hasWetOrDrying && !hasSellable) {
      return {
        step: 2,
        totalSteps,
        title: 'Tend Plants Until Harvest',
        detail: 'Keep water above 15% with [E]. Toggle 2x speed on the bottom dock if desired.',
      };
    }

    if (hasReady || hasWetOrDrying) {
      return {
        step: 3,
        totalSteps,
        title: 'Harvest, Dry & Trim',
        detail:
          'Press [E] on ready golden buds, then walk to the Processing Bench ([E]) to Hang, Dry & Trim.',
      };
    }

    if (hasSellable) {
      return {
        step: 4,
        totalSteps,
        title: 'Complete First Street Drop',
        detail:
          state.activeZone === 'interior'
            ? 'Sell Flower, Oil, or Edibles anytime in Phone [P] -> Encrypted Buyers, or exit ([E]) to meet Dante.'
            : 'Follow the gold dot to Dante at West Alley Corner ([E]), or sell anytime in Phone [P] -> Encrypted Buyers.',
      };
    }
  }

  return {
    step: 5,
    totalSteps,
    title: 'Rebuild the District & Scale Multiple Sites',
    detail:
      'Lease additional grow sites simultaneously in Phone [P] -> Leases, buy 9 storefronts & civic builds in Civic & City to transform the slums, and track LTC flow.',
  };
}
