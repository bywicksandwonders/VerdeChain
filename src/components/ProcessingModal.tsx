import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  Backpack,
  Coins,
  Flame,
  FlaskConical,
  Scissors,
  Sparkles,
  Wind,
  X,
} from 'lucide-react';
import { BASE_PRICES_LTC, STRAINS } from '../data/catalog';
import { BAG_MAX_SLOTS, getBagStockSummary } from '../state/gameReducer';
import { GameState } from '../types/game';

interface ProcessingModalProps {
  open: boolean;
  onClose: () => void;
  state: GameState;
  onHangWetBud: () => void;
  onTrimBatch: (batchId: string) => void;
  onTrimAll: () => void;
  onCureFlower: (grams?: number) => void;
  onPressOil: (trimGrams?: number) => void;
  onBakeEdibles: (batches?: number) => void;
  onAutoPackBag?: () => void;
  onOpenBag?: () => void;
  onOpenBuyers?: () => void;
}

const PS1_EASE = [0.16, 1, 0.3, 1] as const;

function buildGramTiers(available: number): number[] {
  const candidates = [10, 25, 50, 100, 250, 500];
  const fitting = candidates.filter((n) => n <= available);
  if (fitting.length === 0) return [10];
  if (fitting.length <= 4) return fitting;
  return [fitting[0], ...fitting.slice(-3)];
}

function buildBatchTiers(maxBatches: number): number[] {
  const candidates = [1, 5, 10, 25, 50];
  const fitting = candidates.filter((n) => n <= maxBatches);
  if (fitting.length === 0) return [1];
  if (fitting.length <= 4) return fitting;
  return [fitting[0], ...fitting.slice(-3)];
}

export const ProcessingModal: React.FC<ProcessingModalProps> = ({
  open,
  onClose,
  state,
  onHangWetBud,
  onTrimBatch,
  onTrimAll,
  onCureFlower,
  onPressOil,
  onBakeEdibles,
  onAutoPackBag,
  onOpenBag,
  onOpenBuyers,
}) => {
  const { inventory, upgrades, processingBatches } = state;
  const wetStrain =
    STRAINS[inventory.wetBudStrainId || state.selectedSeed] || STRAINS.northern_brick;
  const readyCount = processingBatches.filter((b) => b.stage === 'ready_to_trim').length;
  const hasVaultSellables =
    inventory.driedFlowerGrams >= 0.5 ||
    inventory.curedFlowerGrams >= 0.5 ||
    inventory.oilGrams >= 0.5 ||
    inventory.ediblesUnits >= 1;
  const bagSummary = getBagStockSummary(state.bag);

  const cureTiers = buildGramTiers(inventory.driedFlowerGrams);
  const pressTiers = buildGramTiers(inventory.trimGrams);
  const maxEdibleBatches = Math.floor(inventory.trimGrams / 8);
  const bakeTiers = buildBatchTiers(maxEdibleBatches);
  const allTrimAmt = +inventory.trimGrams.toFixed(1);
  const allOilYield = +(allTrimAmt * 0.45).toFixed(1);
  const allCureAmt = +inventory.driedFlowerGrams.toFixed(1);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="proc-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-40 bg-black/70 flex items-center justify-center p-3 sm:p-4"
        >
          <motion.div
            key="proc-window"
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.18, ease: PS1_EASE }}
            className="w-full max-w-3xl rounded-xl border border-slate-700 bg-[#11151d] shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
          >
            <div className="px-4 sm:px-5 py-3 bg-[#151a24] border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h2 className="text-sm font-display font-semibold text-slate-100 truncate">
                  Processing Bench & Growhouse Vault
                </h2>
                <p className="text-xs text-slate-400 truncate">
                  Dry wet harvest, cure flower, press trim, and pack your 6-slot Carry Bag.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 shrink-0"
                aria-label="Close Processing"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto os-scroll flex-1 min-h-0">
              {/* Vault Readout */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
                {[
                  ['Wet Bud', `${inventory.wetBudGrams.toFixed(1)}g`],
                  ['Vault Flower', `${inventory.driedFlowerGrams.toFixed(1)}g`],
                  ['Vault Cured', `${inventory.curedFlowerGrams.toFixed(1)}g`],
                  ['Sugar Trim', `${inventory.trimGrams.toFixed(1)}g`],
                  ['Oil / Edibles', `${inventory.oilGrams.toFixed(1)}g / ${inventory.ediblesUnits}u`],
                ].map(([label, val]) => (
                  <div key={label} className="p-2.5 rounded border border-slate-800 bg-[#171c26] min-w-0">
                    <div className="text-[11px] text-slate-400 truncate">{label}</div>
                    <div className="text-xs font-mono font-semibold tabular-nums text-slate-100 mt-0.5 truncate">
                      {val}
                    </div>
                  </div>
                ))}
              </div>

              {/* Step 1: Drying Rack */}
              <div className="p-3.5 rounded border border-slate-800 bg-[#171c26] space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 min-w-0">
                    <Wind className="w-4 h-4 text-emerald-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-100">1. Hang & Dry Rack</div>
                      <div className="text-[11px] text-slate-400">
                        {inventory.wetBudGrams >= 1
                          ? `Pending wet harvest: ${wetStrain.name} (${inventory.wetBudGrams.toFixed(1)}g)`
                          : 'Dry freshly harvested wet bud before trimming into Vault stock.'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {readyCount > 0 && (
                      <button
                        type="button"
                        onClick={onTrimAll}
                        className="min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded bg-amber-600 hover:bg-amber-500 text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <Scissors className="w-3.5 h-3.5" />
                        Trim All Ready ({readyCount})
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={inventory.wetBudGrams < 1}
                      onClick={onHangWetBud}
                      className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded whitespace-nowrap shrink-0 ${
                        inventory.wetBudGrams >= 1
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      Hang Wet Bud ({inventory.wetBudGrams.toFixed(1)}g)
                    </button>
                  </div>
                </div>

                {processingBatches.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {processingBatches.map((batch) => {
                      const strainName = STRAINS[batch.strainId]?.name || 'Flower';
                      return (
                        <div
                          key={batch.id}
                          className="p-2.5 rounded border border-slate-700/80 bg-[#10141c] flex items-center justify-between gap-3"
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between gap-2 text-xs">
                              <span className="text-slate-200 font-medium truncate">
                                {strainName} · {batch.grams.toFixed(1)}g
                              </span>
                              <span className="font-mono text-slate-400 shrink-0">
                                {batch.stage === 'ready_to_trim'
                                  ? 'Ready to Trim'
                                  : `Drying ${Math.round(batch.progress)}%`}
                              </span>
                            </div>
                            <div className="h-1.5 bg-slate-800 rounded mt-1.5 overflow-hidden">
                              <div
                                className="h-full bg-emerald-500 transition-all duration-150"
                                style={{ width: `${batch.progress}%` }}
                              />
                            </div>
                          </div>
                          {batch.stage === 'ready_to_trim' && (
                            <button
                              type="button"
                              onClick={() => onTrimBatch(batch.id)}
                              className="min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded flex items-center gap-1.5 whitespace-nowrap shrink-0"
                            >
                              <Scissors className="w-3.5 h-3.5" />
                              Trim Batch
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Step 2: Cure & Value-Add Derivatives */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {/* Cure Jars */}
                <div className="p-3.5 rounded border border-slate-800 bg-[#171c26] flex flex-col justify-between gap-3 min-w-0">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span className="truncate">Cure Top-Shelf</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Converts Dried Flower 1:1 into Cured Top-Shelf (+55% LTC value).
                    </p>
                  </div>
                  {upgrades.curingJars ? (
                    <div className="space-y-1.5">
                      <div className="grid grid-cols-2 gap-1.5">
                        {cureTiers.map((amt) => {
                          const canCure = inventory.driedFlowerGrams >= amt;
                          return (
                            <button
                              key={amt}
                              type="button"
                              disabled={!canCure}
                              onClick={() => onCureFlower(amt)}
                              className={`min-h-[36px] py-1.5 px-2 text-[11px] font-mono font-semibold tabular-nums rounded whitespace-nowrap ${
                                canCure
                                  ? 'bg-slate-800 hover:bg-emerald-700 text-slate-100 border border-slate-700'
                                  : 'bg-slate-900 text-slate-600 cursor-not-allowed'
                              }`}
                            >
                              Cure {amt}g
                            </button>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        disabled={allCureAmt < 1}
                        onClick={() => onCureFlower(allCureAmt)}
                        className={`w-full min-h-[38px] py-1.5 px-2 text-xs font-semibold tabular-nums rounded whitespace-nowrap ${
                          allCureAmt >= 1
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {allCureAmt >= 1 ? `Cure All (${allCureAmt.toFixed(1)}g)` : 'Need Dried Flower'}
                      </button>
                    </div>
                  ) : (
                    <div className="text-[11px] text-amber-400">
                      Buy UV-Glass Curing Jar Rack in Supply Drop.
                    </div>
                  )}
                </div>

                {/* Rosin Oil Press */}
                <div className="p-3.5 rounded border border-slate-800 bg-[#171c26] flex flex-col justify-between gap-3 min-w-0">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                      <FlaskConical className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span className="truncate">Rosin Oil Press</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Extracts 45% weight into Rosin Oil (~4x margin).
                    </p>
                  </div>
                  {upgrades.rosinPress ? (
                    <div className="space-y-1.5">
                      <div className="grid grid-cols-2 gap-1.5">
                        {pressTiers.map((amt) => {
                          const canPress = inventory.trimGrams >= amt;
                          const outOil = +(amt * 0.45).toFixed(1);
                          return (
                            <button
                              key={amt}
                              type="button"
                              disabled={!canPress}
                              onClick={() => onPressOil(amt)}
                              className={`min-h-[36px] py-1.5 px-2 text-[11px] font-mono font-semibold tabular-nums rounded whitespace-nowrap ${
                                canPress
                                  ? 'bg-slate-800 hover:bg-amber-700 text-slate-100 border border-slate-700'
                                  : 'bg-slate-900 text-slate-600 cursor-not-allowed'
                              }`}
                            >
                              {amt}g → {outOil}g
                            </button>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        disabled={allTrimAmt < 1}
                        onClick={() => onPressOil(allTrimAmt)}
                        className={`w-full min-h-[38px] py-1.5 px-2 text-xs font-semibold tabular-nums rounded whitespace-nowrap ${
                          allTrimAmt >= 1
                            ? 'bg-amber-600 hover:bg-amber-500 text-white'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {allTrimAmt >= 1
                          ? `Press All (${allTrimAmt.toFixed(1)}g → ${allOilYield.toFixed(1)}g)`
                          : 'Need Sugar Trim'}
                      </button>
                    </div>
                  ) : (
                    <div className="text-[11px] text-amber-400">
                      Buy Hydraulic Rosin Press in Supply Drop.
                    </div>
                  )}
                </div>

                {/* Infusion Edibles */}
                <div className="p-3.5 rounded border border-slate-800 bg-[#171c26] flex flex-col justify-between gap-3 min-w-0">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                      <Flame className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                      <span className="truncate">Infusion Kitchen</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Bakes 8g Trim per batch into 5 Artisanal Edibles.
                    </p>
                  </div>
                  {upgrades.infusionKitchen ? (
                    <div className="space-y-1.5">
                      <div className="grid grid-cols-2 gap-1.5">
                        {bakeTiers.map((batches) => {
                          const needTrim = batches * 8;
                          const canBake = inventory.trimGrams >= needTrim;
                          return (
                            <button
                              key={batches}
                              type="button"
                              disabled={!canBake}
                              onClick={() => onBakeEdibles(batches)}
                              className={`min-h-[36px] py-1.5 px-2 text-[11px] font-mono font-semibold tabular-nums rounded whitespace-nowrap ${
                                canBake
                                  ? 'bg-slate-800 hover:bg-[#345D9D] text-slate-100 border border-slate-700'
                                  : 'bg-slate-900 text-slate-600 cursor-not-allowed'
                              }`}
                            >
                              {needTrim}g → {batches * 5}u
                            </button>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        disabled={maxEdibleBatches < 1}
                        onClick={() => onBakeEdibles(maxEdibleBatches)}
                        className={`w-full min-h-[38px] py-1.5 px-2 text-xs font-semibold tabular-nums rounded whitespace-nowrap ${
                          maxEdibleBatches >= 1
                            ? 'bg-[#345D9D] hover:bg-[#3f6eb8] text-white'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {maxEdibleBatches >= 1
                          ? `Bake Max (${maxEdibleBatches * 8}g → ${maxEdibleBatches * 5}u)`
                          : 'Need 8g+ Trim'}
                      </button>
                    </div>
                  ) : (
                    <div className="text-[11px] text-amber-400">
                      Buy Infusion Kitchen in Supply Drop.
                    </div>
                  )}
                </div>
              </div>

              {/* Vault -> Carry Bag + Direct Sell Bar */}
              <div className="p-3 rounded border border-slate-800 bg-[#151a24] flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2 text-[11px] text-slate-300 min-w-0 flex-1">
                  <Coins className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    Rates: Flower {BASE_PRICES_LTC.driedFlower.toFixed(3)} · Cured{' '}
                    {BASE_PRICES_LTC.curedFlower.toFixed(3)} · Oil {BASE_PRICES_LTC.oil.toFixed(3)}/g ·
                    Edibles {BASE_PRICES_LTC.edibles.toFixed(3)}/u. Pack your Carry Bag ({bagSummary.usedSlots}/{BAG_MAX_SLOTS}) to sell on streets.
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  {onAutoPackBag && (
                    <button
                      type="button"
                      disabled={!hasVaultSellables || bagSummary.freeSlots === 0}
                      onClick={onAutoPackBag}
                      className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded flex items-center gap-1.5 whitespace-nowrap ${
                        hasVaultSellables && bagSummary.freeSlots > 0
                          ? 'bg-[#345D9D] hover:bg-[#3f6eb8] text-white'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      Auto-Pack Bag
                    </button>
                  )}
                  {onOpenBag && (
                    <button
                      type="button"
                      onClick={onOpenBag}
                      className="min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded bg-slate-800 hover:bg-slate-700 text-slate-100 flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Backpack className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      Bag ({bagSummary.usedSlots}/{BAG_MAX_SLOTS})
                    </button>
                  )}
                  {onOpenBuyers && (
                    <button
                      type="button"
                      onClick={onOpenBuyers}
                      className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded flex items-center gap-1 whitespace-nowrap ${
                        bagSummary.hasContraband
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                      }`}
                    >
                      Sell in Buyers
                      <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
