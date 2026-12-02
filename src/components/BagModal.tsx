import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Backpack,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Vault,
  X,
} from 'lucide-react';
import { BASE_PRICES_LTC, getGrowPropertyDef } from '../data/catalog';
import {
  BAG_MAX_SLOTS,
  BAG_STACK_CAPS,
  getAvailableBagCapacityForProduct,
  getBagStockSummary,
} from '../state/gameReducer';
import { GameState, SellableProduct } from '../types/game';

interface BagModalProps {
  open: boolean;
  onClose: () => void;
  state: GameState;
  onPackFromVault: (product: SellableProduct, qty?: number) => void;
  onReturnSlotToVault: (slotId: string) => void;
  onReturnAllToVault: () => void;
  onDiscardSlot: (slotId: string) => void;
  onAutoFillBag: () => void;
}

const PS1_EASE = [0.16, 1, 0.3, 1] as const;

const PRODUCT_META: Record<
  SellableProduct,
  { name: string; unit: string; stepQty: number; accent: string }
> = {
  driedFlower: {
    name: 'Dried Flower',
    unit: 'g',
    stepQty: 5,
    accent: 'text-emerald-300 border-emerald-700/60 bg-emerald-950/35',
  },
  curedFlower: {
    name: 'Cured Top-Shelf',
    unit: 'g',
    stepQty: 5,
    accent: 'text-teal-300 border-teal-700/60 bg-teal-950/35',
  },
  oil: {
    name: 'Rosin Oil',
    unit: 'g',
    stepQty: 5,
    accent: 'text-amber-300 border-amber-700/60 bg-amber-950/35',
  },
  edibles: {
    name: 'Artisanal Edibles',
    unit: 'u',
    stepQty: 5,
    accent: 'text-sky-300 border-sky-700/60 bg-sky-950/35',
  },
};

export const BagModal: React.FC<BagModalProps> = ({
  open,
  onClose,
  state,
  onPackFromVault,
  onReturnSlotToVault,
  onReturnAllToVault,
  onDiscardSlot,
  onAutoFillBag,
}) => {
  const bag = state.bag || [];
  const summary = getBagStockSummary(bag);
  const inGrowhouse = state.activeZone === 'interior';
  const activeSiteName = state.activeSiteId
    ? getGrowPropertyDef(state.activeSiteId).name
    : 'Growhouse Vault';

  const getVaultQty = (prod: SellableProduct) => {
    if (prod === 'driedFlower') return state.inventory.driedFlowerGrams;
    if (prod === 'curedFlower') return state.inventory.curedFlowerGrams;
    if (prod === 'oil') return state.inventory.oilGrams;
    return state.inventory.ediblesUnits;
  };

  const products: SellableProduct[] = ['curedFlower', 'driedFlower', 'oil', 'edibles'];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="bag-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-3 sm:p-5"
        >
          <motion.div
            key="bag-panel"
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.18, ease: PS1_EASE }}
            className="w-full max-w-3xl rounded-xl border border-slate-700 bg-[#0f131b] shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
          >
            {/* Header */}
            <div className="px-4 sm:px-5 py-3 bg-[#151a24] border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-emerald-950/80 border border-emerald-700/70 flex items-center justify-center shrink-0">
                  <Backpack className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-display font-bold text-slate-100 truncate">
                    Personal Carry Bag ({summary.usedSlots}/{BAG_MAX_SLOTS} Slots)
                  </h2>
                  <p className="text-[11px] text-slate-400 truncate">
                    Only Carry Bag items can be sold on the street or detected by patrols.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] min-w-[44px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono flex items-center justify-center gap-1.5 shrink-0"
                aria-label="Close Carry Bag"
              >
                <X className="w-4 h-4" />
                <span className="hidden sm:inline">Close [B]</span>
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto os-scroll p-4 sm:p-5 space-y-4">
              {/* Street Patrol Risk Banner */}
              <div
                className={`px-3.5 py-2.5 rounded-lg border flex items-center justify-between gap-2 flex-wrap text-xs ${
                  summary.hasContraband
                    ? 'border-amber-700/70 bg-amber-950/30 text-amber-200'
                    : 'border-emerald-800/60 bg-emerald-950/25 text-emerald-200'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {summary.hasContraband ? (
                    <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
                  ) : (
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  )}
                  <span className="truncate">
                    {summary.hasContraband
                      ? 'Carrying product on your person — patrol sightlines will trigger stops.'
                      : 'Carry Bag is clean — patrols will wave you through unless Heat hits 60%+.'}
                  </span>
                </div>
                <span className="font-mono tabular-nums text-[11px] shrink-0">
                  {summary.totalUnits.toFixed(1)} units carried
                </span>
              </div>

              {/* 6-Slot Carry Bag Grid */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-xs font-semibold text-slate-200">
                    Carry Slots ({summary.usedSlots} used · {summary.freeSlots} open)
                  </div>
                  {inGrowhouse && bag.length > 0 && (
                    <button
                      type="button"
                      onClick={onReturnAllToVault}
                      className="min-h-[44px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5"
                    >
                      <ArrowDownToLine className="w-3.5 h-3.5 text-emerald-400" />
                      Store All in Vault
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {Array.from({ length: BAG_MAX_SLOTS }, (_, idx) => {
                    const slot = bag[idx];
                    if (!slot) {
                      return (
                        <div
                          key={`empty-${idx}`}
                          className="min-h-[104px] rounded-lg border border-dashed border-slate-800 bg-[#0b0e14]/70 p-3 flex flex-col items-center justify-center text-center"
                        >
                          <div className="text-[11px] font-mono text-slate-500">
                            SLOT {idx + 1} · EMPTY
                          </div>
                          <div className="text-[10px] text-slate-600 mt-0.5">
                            Cap: 25g flower/oil · 15u edibles
                          </div>
                        </div>
                      );
                    }

                    const meta = PRODUCT_META[slot.product];
                    const cap = BAG_STACK_CAPS[slot.product];
                    const pct = Math.min(100, Math.round((slot.quantity / cap) * 100));

                    return (
                      <div
                        key={slot.id}
                        className="rounded-lg border border-slate-700/90 bg-[#151a24] p-3 flex flex-col justify-between gap-2.5"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${meta.accent}`}
                            >
                              SLOT {idx + 1}
                            </span>
                            <span className="text-xs font-mono font-semibold tabular-nums text-slate-100">
                              {slot.quantity}
                              {meta.unit} / {cap}
                              {meta.unit}
                            </span>
                          </div>
                          <div className="text-xs font-semibold text-slate-100 truncate">
                            {meta.name}
                          </div>
                          <div className="h-1.5 rounded bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-emerald-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {inGrowhouse && (
                            <button
                              type="button"
                              onClick={() => onReturnSlotToVault(slot.id)}
                              className="flex-1 min-h-[44px] px-2.5 rounded bg-slate-800 hover:bg-emerald-700 text-slate-100 text-[11px] font-medium flex items-center justify-center gap-1 transition-colors"
                            >
                              <ArrowDownToLine className="w-3.5 h-3.5 shrink-0" />
                              <span>To Vault</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onDiscardSlot(slot.id)}
                            className={`${
                              inGrowhouse ? 'px-2.5' : 'flex-1 px-2.5'
                            } min-h-[44px] rounded bg-rose-950/60 hover:bg-rose-900/70 border border-rose-800/60 text-rose-200 text-[11px] font-medium flex items-center justify-center gap-1 transition-colors`}
                            title="Drop slot on ground to dump contraband"
                          >
                            <Trash2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Drop</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Shared Growhouse Vault Section */}
              <div className="rounded-xl border border-slate-800 bg-[#141923] p-3.5 sm:p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 min-w-0">
                    <Vault className="w-4 h-4 text-emerald-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-100 truncate">
                        Shared Growhouse Vault
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {inGrowhouse
                          ? `Unlocked inside ${activeSiteName} · Safe from street patrols`
                          : 'Locked on streets · Step inside any unlocked growhouse to pack'}
                      </div>
                    </div>
                  </div>

                  {inGrowhouse ? (
                    <button
                      type="button"
                      onClick={onAutoFillBag}
                      className="min-h-[44px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Auto-Pack Best Stock
                    </button>
                  ) : (
                    <span className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-800 text-[11px] font-mono text-amber-300 flex items-center gap-1.5 shrink-0">
                      <Lock className="w-3.5 h-3.5" />
                      Growhouse Required
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {products.map((prod) => {
                    const meta = PRODUCT_META[prod];
                    const vaultQty = getVaultQty(prod);
                    const cap = BAG_STACK_CAPS[prod];
                    const space = getAvailableBagCapacityForProduct(bag, prod);
                    const minUnit = prod === 'edibles' ? 1 : 0.5;
                    const canPack = inGrowhouse && vaultQty >= minUnit && space >= minUnit;
                    const stepMove = Math.min(vaultQty, space, meta.stepQty);
                    const slotMove = Math.min(vaultQty, space, cap);

                    return (
                      <div
                        key={prod}
                        className="p-3 rounded-lg border border-slate-800 bg-[#0f131b] flex flex-col justify-between gap-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-100 truncate">
                              {meta.name}
                            </div>
                            <div className="text-[11px] font-mono tabular-nums text-slate-400">
                              Base {BASE_PRICES_LTC[prod].toFixed(3)} LTC/{meta.unit}
                            </div>
                          </div>
                          <div className="text-right font-mono tabular-nums shrink-0">
                            <div className="text-xs font-semibold text-emerald-300">
                              Vault {vaultQty.toFixed(prod === 'edibles' ? 0 : 1)}
                              {meta.unit}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              Bag {summary[prod].toFixed(prod === 'edibles' ? 0 : 1)}
                              {meta.unit}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={!canPack}
                            onClick={() => onPackFromVault(prod, stepMove)}
                            className={`flex-1 min-h-[44px] px-2.5 rounded text-[11px] font-mono font-semibold flex items-center justify-center gap-1 transition-colors ${
                              canPack
                                ? 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700'
                                : 'bg-slate-900 text-slate-600 cursor-not-allowed'
                            }`}
                          >
                            <ArrowUpFromLine className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              +{stepMove.toFixed(prod === 'edibles' ? 0 : 1)}
                              {meta.unit}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={!canPack}
                            onClick={() => onPackFromVault(prod, slotMove)}
                            className={`flex-1 min-h-[44px] px-2.5 rounded text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors ${
                              canPack
                                ? 'bg-[#345D9D] hover:bg-[#3f6eb8] text-white'
                                : 'bg-slate-900 text-slate-600 cursor-not-allowed'
                            }`}
                          >
                            <span>
                              Pack {slotMove.toFixed(prod === 'edibles' ? 0 : 1)}
                              {meta.unit}
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
