import React from 'react';
import { User } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, Clock, RotateCcw, ShieldAlert } from 'lucide-react';
import { getRaidBribeOptions } from '../state/gameReducer';
import { BribeDurationDays, GameState, SaveSlot } from '../types/game';
import { SaveManagerApp } from './apps/SaveManagerApp';

interface RaidModalProps {
  state: GameState;
  slots: SaveSlot[];
  user?: User | null;
  cloudSyncing?: boolean;
  onSignInGoogle?: () => void;
  onSignOut?: () => void;
  onPayBribe: (durationDays: BribeDurationDays) => void;
  onSurrender: () => void;
  onLoadSave: (slot: SaveSlot) => void;
  onDeleteSave: (slotId: string) => void;
  onExportSave: (slot: SaveSlot) => void;
  onImportSave: (jsonText: string) => void;
  onNewGame: () => void;
}

const PS1_EASE = [0.16, 1, 0.3, 1] as const;

export const RaidModal: React.FC<RaidModalProps> = ({
  state,
  slots,
  user,
  cloudSyncing,
  onSignInGoogle,
  onSignOut,
  onPayBribe,
  onSurrender,
  onLoadSave,
  onDeleteSave,
  onExportSave,
  onImportSave,
  onNewGame,
}) => {
  const isVisible = state.raid.active || state.isArrested;
  const bribeOptions = getRaidBribeOptions(state);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          key="raid-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
        >
          {state.isArrested ? (
            <motion.div
              key="arrested-card"
              initial={{ opacity: 0, y: 14, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.97 }}
              transition={{ duration: 0.18, ease: PS1_EASE }}
              className="w-full max-w-xl rounded-xl border border-rose-800/70 bg-[#11151d] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
            >
              <div className="px-5 py-4 bg-rose-950/50 border-b border-rose-900/60 flex items-center gap-3">
                <ShieldAlert className="w-6 h-6 text-rose-400 shrink-0" />
                <div className="min-w-0">
                  <h2 className="text-base font-display font-bold text-rose-200 truncate">
                    Busted & Arrested — Facility Seized
                  </h2>
                  <p className="text-xs text-rose-300/90 mt-0.5">{state.arrestReason}</p>
                </div>
              </div>

              <div className="p-4 text-xs text-slate-300 border-b border-slate-800 bg-[#151a24] flex items-center justify-between gap-3 flex-wrap">
                <span className="min-w-0 flex-1">
                  You must reload from a previous manual save checkpoint to continue this empire.
                </span>
                <button
                  type="button"
                  onClick={onNewGame}
                  className="min-h-[44px] px-3 py-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 rounded flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Fresh Run
                </button>
              </div>

              <div className="flex-1 min-h-0">
                <SaveManagerApp
                  state={state}
                  slots={slots}
                  allowSave={false}
                  user={user}
                  cloudSyncing={cloudSyncing}
                  onSignInGoogle={onSignInGoogle}
                  onSignOut={onSignOut}
                  onCreateSave={() => {}}
                  onOverwriteSave={() => {}}
                  onLoadSave={onLoadSave}
                  onDeleteSave={onDeleteSave}
                  onExportSave={onExportSave}
                  onImportSave={onImportSave}
                />
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="raid-card"
              initial={{ opacity: 0, y: 14, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.97 }}
              transition={{ duration: 0.18, ease: PS1_EASE }}
              className="w-full max-w-md rounded-xl border border-amber-700/80 bg-[#11151d] shadow-2xl overflow-hidden"
            >
              <div className="px-5 py-4 bg-amber-950/40 border-b border-amber-800/60 flex items-center gap-3">
                <AlertTriangle className="w-6 h-6 text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <h2 className="text-base font-display font-bold text-amber-200 truncate">
                    Enforcement Perimeter Breach
                  </h2>
                  <p className="text-xs font-mono text-amber-300/85">
                    Heat {state.raid.heatAtRaid}% · Balance {state.balanceLTC.toFixed(4)} LTC
                  </p>
                </div>
              </div>

              <div className="p-4 sm:p-5 space-y-3.5">
                <p className="text-xs text-slate-300 leading-relaxed">{state.raid.reason}</p>

                <div className="space-y-2">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                    Select Precinct Immunity Term
                  </div>
                  {bribeOptions.map((opt) => {
                    const canAfford = state.balanceLTC >= opt.costLTC + 0.0002;
                    return (
                      <button
                        key={opt.days}
                        type="button"
                        disabled={!canAfford}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onPayBribe(opt.days);
                        }}
                        className={`w-full min-h-[54px] p-3 rounded-lg border text-left flex items-center justify-between gap-3 transition-colors ${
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
                            -{opt.heatReduction}% Heat · All patrols stand down {opt.days}d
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
                            {canAfford ? 'Pay Bribe' : 'Short LTC'}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSurrender();
                  }}
                  className="w-full min-h-[44px] py-2 px-4 rounded-lg text-xs font-medium bg-rose-950/60 hover:bg-rose-900/70 border border-rose-800/70 text-rose-200 transition-colors"
                >
                  Accept Arrest & Reload Previous Save
                </button>
              </div>
            </motion.div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
