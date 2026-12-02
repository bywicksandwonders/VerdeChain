import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import { BookOpen, FolderOpen, LogOut, Play, Settings, UserCog, X } from 'lucide-react';
import { getClockInfo } from '../state/timeSystem';
import { GameSettings } from '../state/settingsManager';
import { CharacterAppearance, GameState, SaveSlot } from '../types/game';
import { SaveManagerApp } from './apps/SaveManagerApp';
import { HowToGuide } from './HowToGuide';
import { SettingsPanel } from './SettingsPanel';
import { WardrobePanel } from './WardrobePanel';

interface PauseModalProps {
  open: boolean;
  onResume: () => void;
  onQuitToTitle: () => void;
  state: GameState;
  appearance: CharacterAppearance;
  onUpdateAppearance: (next: CharacterAppearance) => void;
  slots: SaveSlot[];
  user?: User | null;
  cloudSyncing?: boolean;
  onSignInGoogle?: () => void;
  onSignOut?: () => void;
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onResetSettings: () => void;
  onCreateSave: (name: string) => void;
  onOverwriteSave: (slotId: string) => void;
  onLoadSave: (slot: SaveSlot) => void;
  onDeleteSave: (slotId: string) => void;
  onExportSave: (slot: SaveSlot) => void;
  onImportSave: (jsonText: string) => void;
}

type PauseTab = 'main' | 'wardrobe' | 'guide' | 'saves' | 'settings';

const PS1_EASE = [0.16, 1, 0.3, 1] as const;

export const PauseModal: React.FC<PauseModalProps> = ({
  open,
  onResume,
  onQuitToTitle,
  state,
  appearance,
  onUpdateAppearance,
  slots,
  user,
  cloudSyncing,
  onSignInGoogle,
  onSignOut,
  settings,
  onUpdateSettings,
  onResetSettings,
  onCreateSave,
  onOverwriteSave,
  onLoadSave,
  onDeleteSave,
  onExportSave,
  onImportSave,
}) => {
  const [tab, setTab] = useState<PauseTab>('main');
  const clock = getClockInfo(state.dayProgress);

  const widthClass =
    tab === 'wardrobe' || tab === 'saves' || tab === 'guide' ? 'max-w-2xl' : 'max-w-md';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="pause-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <motion.div
            key="pause-card"
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.18, ease: PS1_EASE }}
            className={`w-full ${widthClass} rounded-xl border border-slate-700 bg-[#10141c] shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] transition-[max-width] duration-150`}
          >
            <div className="px-5 py-3.5 bg-[#151a24] border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h2 className="text-sm font-display font-bold text-white truncate">
                  {tab === 'wardrobe'
                    ? 'Wardrobe & Appearance'
                    : tab === 'guide'
                    ? 'Directions & Field Guide'
                    : tab === 'saves'
                    ? 'Manual Checkpoints'
                    : tab === 'settings'
                    ? 'Game Settings'
                    : 'Game Paused'}
                </h2>
                <div className="text-[11px] text-slate-400 font-mono tabular-nums truncate">
                  Day {state.day} · {clock.formattedTime} ({clock.phaseLabel}) · {state.balanceLTC.toFixed(4)} LTC
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTab('main');
                  onResume();
                }}
                className="p-1.5 text-slate-400 hover:text-white rounded hover:bg-slate-800 shrink-0"
                aria-label="Resume Game"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto os-scroll flex-1 min-h-0">
              {tab === 'main' && (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={onResume}
                    className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-current shrink-0" />
                    <span>Resume Game</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('wardrobe')}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#345D9D] hover:bg-[#3f6eb8] text-white text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <UserCog className="w-4 h-4 shrink-0" />
                    <span>Wardrobe & Appearance</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('guide')}
                    className="w-full py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <BookOpen className="w-4 h-4 shrink-0 text-emerald-400" />
                    <span>Directions & How-To</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('saves')}
                    className="w-full py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <FolderOpen className="w-4 h-4 shrink-0" />
                    <span>Save / Load Checkpoints</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('settings')}
                    className="w-full py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <Settings className="w-4 h-4 shrink-0" />
                    <span>Settings</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('main');
                      onQuitToTitle();
                    }}
                    className="w-full py-2.5 px-4 rounded-lg bg-rose-950/60 hover:bg-rose-900/70 border border-rose-800/70 text-rose-200 text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    <span>Quit to Title Screen</span>
                  </button>
                </div>
              )}

              {tab === 'wardrobe' && (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => setTab('main')}
                    className="text-xs text-blue-400 hover:text-blue-300"
                  >
                    ← Back to Pause Menu
                  </button>
                  <WardrobePanel appearance={appearance} onChange={onUpdateAppearance} />
                </div>
              )}

              {tab === 'guide' && (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => setTab('main')}
                    className="text-xs text-blue-400 hover:text-blue-300"
                  >
                    ← Back to Pause Menu
                  </button>
                  <div className="h-[52dvh] sm:h-[420px] border border-slate-800 rounded-lg overflow-hidden">
                    <HowToGuide compact />
                  </div>
                </div>
              )}

              {tab === 'saves' && (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => setTab('main')}
                    className="text-xs text-blue-400 hover:text-blue-300"
                  >
                    ← Back to Pause Menu
                  </button>
                  <div className="h-[52dvh] sm:h-[400px] border border-slate-800 rounded-lg overflow-hidden">
                    <SaveManagerApp
                      state={state}
                      slots={slots}
                      user={user}
                      cloudSyncing={cloudSyncing}
                      onSignInGoogle={onSignInGoogle}
                      onSignOut={onSignOut}
                      onCreateSave={onCreateSave}
                      onOverwriteSave={onOverwriteSave}
                      onLoadSave={(slot) => {
                        setTab('main');
                        onLoadSave(slot);
                      }}
                      onDeleteSave={onDeleteSave}
                      onExportSave={onExportSave}
                      onImportSave={onImportSave}
                    />
                  </div>
                </div>
              )}

              {tab === 'settings' && (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => setTab('main')}
                    className="text-xs text-blue-400 hover:text-blue-300"
                  >
                    ← Back to Pause Menu
                  </button>
                  <SettingsPanel
                    settings={settings}
                    onChange={onUpdateSettings}
                    onReset={onResetSettings}
                  />
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
