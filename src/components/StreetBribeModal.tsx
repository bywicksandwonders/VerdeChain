import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Clock, ShieldCheck, Siren, X } from 'lucide-react';
import { getStreetCopBribeOptions } from '../state/gameReducer';
import { BribeDurationDays, GameState } from '../types/game';

interface StreetBribeModalProps {
  copId: string | null;
  state: GameState;
  onClose: () => void;
  onConfirmBribe: (copId: string, days: BribeDurationDays) => void;
}

const PS1_EASE = [0.16, 1, 0.3, 1] as const;

export const StreetBribeModal: React.FC<StreetBribeModalProps> = ({
  copId,
  state,
  onClose,
  onConfirmBribe,
}) => {
  const options = getStreetCopBribeOptions(state);
  const precinctLevel =
    state.civicLevels?.policeStation ?? (state.cityUpgrades?.policeStation ? 1 : 0);

  return (
    <AnimatePresence>
      {copId && (
        <motion.div
          key="street-bribe-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
        >
          <motion.div
            key="street-bribe-card"
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.18, ease: PS1_EASE }}
            className="w-full max-w-md rounded-xl border border-amber-700/80 bg-[#11151d] shadow-2xl overflow-hidden"
          >
            <div className="px-4 sm:px-5 py-3.5 bg-amber-950/35 border-b border-amber-800/60 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Siren className="w-5 h-5 text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <h2 className="text-sm font-display font-bold text-amber-200 truncate">
                    Precinct Protection Retainer
                  </h2>
                  <p className="text-[11px] font-mono text-amber-300/80 truncate">
                    Unit {copId.toUpperCase()} · Standing {Math.round(state.policeStanding ?? 78)}% · {state.balanceLTC.toFixed(3)} LTC
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 shrink-0"
                aria-label="Cancel Bribe"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3">
              <p className="text-xs text-slate-300 leading-relaxed">
                Local officers generally back your neighborhood revival and engage Hollow Veil hitmen on sight. Keep your Precinct Retainer funded to boost Police Standing and secure guaranteed street protection.
              </p>

              {precinctLevel > 0 && (
                <div className="px-3 py-2 rounded-lg border border-emerald-800/60 bg-emerald-950/30 text-[11px] text-emerald-300 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>
                    Metro Precinct Payroll Lv.{precinctLevel} active — reduced retainer rates applied.
                  </span>
                </div>
              )}

              <div className="space-y-2">
                {options.map((opt) => {
                  const canAfford = state.balanceLTC >= opt.costLTC + 0.0002;
                  return (
                    <button
                      key={opt.days}
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onConfirmBribe(copId, opt.days)}
                      className={`w-full min-h-[56px] p-3 rounded-lg border text-left flex items-center justify-between gap-3 transition-colors ${
                        canAfford
                          ? 'border-amber-700/70 bg-[#171c26] hover:bg-[#1f2634] hover:border-amber-500'
                          : 'border-slate-800 bg-[#12161f] opacity-55 cursor-not-allowed'
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span>{opt.label}</span>
                        </div>
                        <div className="text-[11px] font-mono text-emerald-300">
                          -{opt.heatReduction}% Heat · {opt.days}{' '}
                          {opt.days === 1 ? 'day' : 'days'} street protection
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums shrink-0">
                        <div
                          className={`text-xs font-bold ${
                            canAfford ? 'text-amber-300' : 'text-rose-400'
                          }`}
                        >
                          {opt.costLTC.toFixed(3)} LTC
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {canAfford ? 'Tap to Pay' : 'Insufficient LTC'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[44px] rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition-colors"
              >
                Walk Away
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
