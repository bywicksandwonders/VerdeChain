import React from 'react';
import { User } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, RotateCcw, ShieldAlert } from 'lucide-react';
import { GameState, SaveSlot } from '../types/game';
import { SaveManagerApp } from './apps/SaveManagerApp';

interface RaidModalProps {
  state: GameState;
  slots: SaveSlot[];
  user?: User | null;
  cloudSyncing?: boolean;
  onSignInGoogle?: () => void;
  onSignOut?: () => void;
  onPayBribe: () => void;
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
  const canAffordBribe = state.balanceLTC >= state.raid.bribeCostLTC + 0.0002;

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
                  className="px-3 py-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 rounded flex items-center gap-1.5 whitespace-nowrap shrink-0"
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
                  <p className="text-xs text-amber-300/85">
                    Heat reached {state.raid.heatAtRaid}%
                  </p>
                </div>
              </div>

              <div className="p-5 space-y-4">
                <p className="text-xs text-slate-300 leading-relaxed">{state.raid.reason}</p>

                <div className="p-3 rounded border border-slate-800 bg-[#171c26] space-y-1.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Off-Ledger Precinct Bribe:</span>
                    <span className="font-mono font-semibold tabular-nums text-amber-400 shrink-0">
                      {state.raid.bribeCostLTC.toFixed(3)} LTC
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Your Electrum-LTC Balance:</span>
                    <span
                      className={`font-mono font-semibold tabular-nums shrink-0 ${
                        canAffordBribe ? 'text-blue-400' : 'text-rose-400'
                      }`}
                    >
                      {state.balanceLTC.toFixed(4)} LTC
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={!canAffordBribe}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onPayBribe();
                    }}
                    className={`w-full py-2.5 px-4 rounded text-xs font-semibold transition-colors ${
                      canAffordBribe
                        ? 'bg-amber-600 hover:bg-amber-500 text-white'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {canAffordBribe
                      ? `Pay ${state.raid.bribeCostLTC.toFixed(3)} LTC Bribe (Clear Heat & Back Off Patrols)`
                      : `Short ${(state.raid.bribeCostLTC + 0.0002 - state.balanceLTC).toFixed(4)} LTC — Insufficient Funds`}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSurrender();
                    }}
                    className="w-full py-2 px-4 rounded text-xs font-medium bg-rose-950/60 hover:bg-rose-900/70 border border-rose-800/70 text-rose-200 transition-colors"
                  >
                    Accept Arrest & Reload Previous Save
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
