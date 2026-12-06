import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  Coins,
  Handshake,
  MessageSquare,
  ShieldCheck,
  Smartphone,
  UserCheck,
  X,
} from 'lucide-react';
import { BASE_PRICES_LTC, DISTRIBUTORS } from '../data/catalog';
import { DISTRIBUTOR_SPOTS } from '../data/cityMap';
import { getDistributorShiftInfo } from '../state/timeSystem';
import { GameState, SellableProduct } from '../types/game';

interface DanteMeetupModalProps {
  open: boolean;
  state: GameState;
  onClose: () => void;
  onCompleteMeetup: () => void;
  onSellDirect: (
    distributorId: string,
    product: SellableProduct,
    qty?: number
  ) => void;
  onOpenPhoneComms: () => void;
}

const PS1_EASE = [0.16, 1, 0.3, 1] as const;

export const DanteMeetupModal: React.FC<DanteMeetupModalProps> = ({
  open,
  state,
  onClose,
  onCompleteMeetup,
  onSellDirect,
  onOpenPhoneComms,
}) => {
  const dante = DISTRIBUTORS.find((d) => d.id === 'dist_dante');
  const spot = DISTRIBUTOR_SPOTS.find((s) => s.distributorId === 'dist_dante');
  const danteMet = Boolean(state.story?.danteMet);
  const shiftInfo = getDistributorShiftInfo('dist_dante', state.dayProgress);

  const products: Array<{ id: SellableProduct; name: string; unit: string; min: number; qty: number }> = [
    {
      id: 'driedFlower',
      name: 'Dried Flower',
      unit: 'g',
      min: 0.5,
      qty: state.inventory.driedFlowerGrams,
    },
    {
      id: 'curedFlower',
      name: 'Top-Shelf Cured',
      unit: 'g',
      min: 0.5,
      qty: state.inventory.curedFlowerGrams,
    },
    {
      id: 'oil',
      name: 'Rosin Oil',
      unit: 'g',
      min: 0.5,
      qty: state.inventory.oilGrams,
    },
    {
      id: 'edibles',
      name: 'Edibles',
      unit: 'u',
      min: 1,
      qty: state.inventory.ediblesUnits,
    },
  ];

  const totalSellableCount = products.filter((p) => p.qty >= p.min).length;

  return (
    <AnimatePresence>
      {open && dante && (
        <motion.div
          key="dante-meetup-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/70 flex items-center justify-center p-4"
        >
          <motion.div
            key="dante-meetup-panel"
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.16, ease: PS1_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[92dvh] rounded-xl border border-amber-600/50 bg-[#11151d] shadow-2xl overflow-hidden flex flex-col"
          >
            {/* Top Bar */}
            <div className="px-4 sm:px-5 py-2 bg-[#0b0e14] border-b border-slate-800 flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
              <span className="text-amber-300 font-semibold truncate flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 shrink-0" />
                <span>In-Person Buyer Intro · {spot?.spotName || 'Foundry Gun Shop Alley'}</span>
              </span>
              <button
                type="button"
                onClick={onClose}
                className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white shrink-0"
                aria-label="Close Dante Meetup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto os-scroll p-5 space-y-4">
              {/* Contact Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                    <span>{dante.handle}</span>
                    <span className="text-slate-600">·</span>
                    <span className={danteMet ? 'text-emerald-400' : 'text-amber-300'}>
                      {danteMet ? 'Trusted Street Connect' : 'First Face-to-Face'}
                    </span>
                  </div>
                  <h2 className="text-lg font-display font-bold text-slate-100 mt-0.5">
                    {dante.name}
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">{dante.description}</p>
                </div>
                <span className="px-2.5 py-1 rounded bg-amber-950/60 border border-amber-700/60 text-amber-300 font-mono text-[11px] font-semibold shrink-0">
                  {dante.payoutMultiplier.toFixed(2)}x Flower
                </span>
              </div>

              {/* Dialogue Box */}
              <div className="p-3.5 rounded-lg border border-slate-800 bg-[#151a24] space-y-2">
                <div className="text-[11px] font-mono text-emerald-400 flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                  <span>{danteMet ? 'Channel Verified' : 'Dante leans against the surplus fence:'}</span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {danteMet
                    ? '"Good seeing you out by Iron & Brass Surplus. My encrypted phone line is wide open for your Growhouse Vault drops now—push product here or from your phone whenever you want clean Litecoin."'
                    : '"Word travels fast once somebody pulls a clean trimmed batch in this town. I keep my spot tucked right here beside Iron & Brass Surplus—out of Hollow Veil sightlines. Shake hands with me here once, and you can push dried flower to me straight from your encrypted phone."'}
                </p>
              </div>

              {!danteMet ? (
                <div className="space-y-2.5">
                  <div className="px-3 py-2 rounded border border-amber-800/50 bg-amber-950/25 text-[11px] text-amber-200 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>
                      Shaking hands verifies your signal and unlocks{' '}
                      <strong className="text-white">Direct Phone Selling</strong> to Dante.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onCompleteMeetup}
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <Handshake className="w-4 h-4 shrink-0" />
                    <span>Shake Hands &amp; Unlock Phone Selling</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="px-3 py-2 rounded border border-emerald-700/60 bg-emerald-950/35 text-[11px] text-emerald-300 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      Phone Selling Unlocked — open <strong className="text-white">Encrypted Comms</strong> anytime to sell directly to {dante.name}.
                    </span>
                  </div>

                  {/* Optional Quick First Drop */}
                  <div className="p-3 rounded-lg border border-slate-800 bg-[#0d1118] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                        <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>Hand Off Stock Now (Optional)</span>
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">
                        {shiftInfo.badgeLabel} ({shiftInfo.bonusMult.toFixed(2)}x)
                      </span>
                    </div>

                    {totalSellableCount === 0 ? (
                      <div className="text-[11px] text-slate-400 py-1">
                        No trimmed flower or processed stock ready in Vault right now. Trim dried batches at your Processing Bench, then sell from your Phone!
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {products.map((prod) => {
                          const canSell = prod.qty >= prod.min;
                          const isSpecialty = prod.id === dante.preferredProduct;
                          const unitRate =
                            BASE_PRICES_LTC[prod.id] *
                            (isSpecialty ? dante.payoutMultiplier : 1.0) *
                            shiftInfo.bonusMult *
                            state.streetDemandMultiplier;
                          if (!canSell) return null;
                          return (
                            <div
                              key={prod.id}
                              className="px-2.5 py-2 rounded border border-slate-800 bg-[#151a24] flex items-center justify-between gap-2 flex-wrap"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-medium text-slate-100 flex items-center gap-1.5">
                                  <span>{prod.name}</span>
                                  {isSpecialty && (
                                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-950/70 border border-emerald-700/60 text-emerald-300">
                                      Specialty
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] font-mono tabular-nums text-slate-400">
                                  Vault: <span className="text-emerald-300">{prod.qty.toFixed(prod.id === 'edibles' ? 0 : 1)}{prod.unit}</span> · {unitRate.toFixed(4)} Ł/{prod.unit}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => onSellDirect('dist_dante', prod.id)}
                                className="min-h-[34px] px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-mono font-semibold whitespace-nowrap"
                              >
                                Sell All (+{(prod.qty * unitRate).toFixed(3)} Ł)
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={onOpenPhoneComms}
                      className="min-h-[40px] py-2 px-3 rounded-lg bg-[#345D9D] hover:bg-[#3f6eb8] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                    >
                      <Smartphone className="w-3.5 h-3.5 shrink-0" />
                      <span>Open Phone Comms</span>
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      className="min-h-[40px] py-2 px-3 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium"
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
