import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { motion } from 'motion/react';
import {
  BookOpen,
  Cloud,
  FolderOpen,
  LogIn,
  LogOut,
  Play,
  Settings,
  Shield,
  Sprout,
  UserCog,
} from 'lucide-react';
import { GameSettings } from '../state/settingsManager';
import { CharacterAppearance, GameState, SaveSlot } from '../types/game';
import { SaveManagerApp } from './apps/SaveManagerApp';
import { HowToGuide } from './HowToGuide';
import { SettingsPanel } from './SettingsPanel';
import { WardrobePanel } from './WardrobePanel';

interface TitleScreenProps {
  saveSlots: SaveSlot[];
  dummyState: GameState;
  appearance: CharacterAppearance;
  onUpdateAppearance: (next: CharacterAppearance) => void;
  settings: GameSettings;
  user: User | null;
  cloudSyncing: boolean;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  onUpdateSettings: (next: GameSettings) => void;
  onResetSettings: () => void;
  onNewGame: () => void;
  onLoadSave: (slot: SaveSlot) => void;
  onDeleteSave: (slotId: string) => void;
  onExportSave: (slot: SaveSlot) => void;
  onImportSave: (jsonText: string) => void;
}

type TitleView = 'menu' | 'wardrobe' | 'load' | 'settings' | 'controls';

const PS1_EASE = [0.16, 1, 0.3, 1] as const;

export const TitleScreen: React.FC<TitleScreenProps> = ({
  saveSlots,
  dummyState,
  appearance,
  onUpdateAppearance,
  settings,
  user,
  cloudSyncing,
  onSignInGoogle,
  onSignOut,
  onUpdateSettings,
  onResetSettings,
  onNewGame,
  onLoadSave,
  onDeleteSave,
  onExportSave,
  onImportSave,
}) => {
  const [view, setView] = useState<TitleView>('menu');

  return (
    <div className="fixed inset-0 z-50 bg-[#0b0e14]/90 flex items-center justify-center p-3 sm:p-6">
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.22, ease: PS1_EASE }}
        className="w-full max-w-4xl max-h-[94dvh] rounded-2xl border border-slate-700/90 bg-[#10141c] shadow-2xl overflow-y-auto sm:overflow-hidden flex flex-col sm:grid sm:grid-cols-12 os-scroll"
      >
        {/* Left Navigation Column */}
        <div className="sm:col-span-5 md:col-span-4 p-3.5 sm:p-4 md:p-5 bg-[#131822] border-b sm:border-b-0 sm:border-r border-slate-800 flex flex-col justify-between gap-3 sm:max-h-[92dvh] sm:overflow-y-auto os-scroll shrink-0">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-emerald-400">
              <Sprout className="w-5 h-5 shrink-0" />
              <span className="text-[11px] font-mono tracking-wider uppercase text-slate-400 truncate">
                PS1 City Crime & LTC Sim
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-white">
              VerdeChain
            </h1>
            <p className="text-xs text-slate-400 leading-relaxed">
              Return home to rebuild your neglected 6-block district. Cultivate craft cannabis, circulate Litecoin without banks, evade police alerts, and stay armed against Hollow Veil hitmen.
            </p>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={onNewGame}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current shrink-0" />
              <span>New Game</span>
            </button>

            <button
              type="button"
              onClick={() => setView('wardrobe')}
              className={`w-full min-h-[42px] py-2.5 px-4 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap ${
                view === 'wardrobe'
                  ? 'bg-[#345D9D] text-white'
                  : 'bg-slate-800/90 hover:bg-slate-800 text-slate-200'
              }`}
            >
              <UserCog className="w-4 h-4 shrink-0" />
              <span className="truncate">Character Wardrobe</span>
            </button>

            <button
              type="button"
              onClick={() => setView('load')}
              className={`w-full min-h-[42px] py-2.5 px-4 rounded-lg text-xs font-semibold flex items-center justify-between gap-2 transition-colors whitespace-nowrap ${
                view === 'load'
                  ? 'bg-[#345D9D] text-white'
                  : 'bg-slate-800/90 hover:bg-slate-800 text-slate-200'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <FolderOpen className="w-4 h-4 shrink-0" />
                <span className="truncate">Load Manual Save</span>
              </span>
              <span className="font-mono text-[11px] opacity-80 shrink-0">{saveSlots.length}</span>
            </button>

            <button
              type="button"
              onClick={() => setView('settings')}
              className={`w-full min-h-[42px] py-2.5 px-4 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap ${
                view === 'settings'
                  ? 'bg-[#345D9D] text-white'
                  : 'bg-slate-800/90 hover:bg-slate-800 text-slate-200'
              }`}
            >
              <Settings className="w-4 h-4 shrink-0" />
              <span>Settings</span>
            </button>

            <button
              type="button"
              onClick={() => setView('controls')}
              className={`w-full min-h-[42px] py-2.5 px-4 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap ${
                view === 'controls'
                  ? 'bg-[#345D9D] text-white'
                  : 'bg-slate-800/90 hover:bg-slate-800 text-slate-200'
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span className="truncate">Directions & How-To</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {user ? (
              <div className="p-2.5 rounded-lg border border-emerald-900/60 bg-[#0d1713] flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-2 min-w-0">
                  <Cloud className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-emerald-300 font-medium truncate">
                      {user.displayName || user.email}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {cloudSyncing ? 'Syncing cloud saves...' : 'Cloud saves synced'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 shrink-0"
                  title="Sign Out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onSignInGoogle}
                className="w-full py-2 px-3 rounded-lg border border-slate-700 bg-[#171e2b] hover:bg-[#1e2738] text-slate-200 text-xs font-medium flex items-center justify-center gap-2 transition-colors"
              >
                <LogIn className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span className="truncate">Sign in with Google to Sync Saves</span>
              </button>
            )}

            <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>Manual checkpoints only — save before risky street drops.</span>
            </div>
          </div>
        </div>

        {/* Right Detail Panel */}
        <div className="sm:col-span-7 md:col-span-8 p-3.5 sm:p-5 md:p-6 bg-[#0e1219] flex flex-col min-h-0 sm:max-h-[92dvh] sm:overflow-y-auto os-scroll">
          {view === 'menu' && (
            <motion.div
              key="title-menu"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.16, ease: PS1_EASE }}
              className="flex-1 flex flex-col justify-between space-y-5"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h2 className="text-sm font-display font-semibold text-slate-100">
                    How the Streets Work
                  </h2>
                  <button
                    type="button"
                    onClick={() => setView('wardrobe')}
                    className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 shrink-0"
                  >
                    <UserCog className="w-3.5 h-3.5" />
                    Customize Look
                  </button>
                </div>

                <div className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
                  <div className="p-3 rounded-lg border border-slate-800 bg-[#151a24]">
                    <div className="font-semibold text-emerald-400 mb-0.5">
                      1. Rebuild Your Hometown & Scale Multi-Level
                    </div>
                    Start with 1.50 LTC, lease a starter grow site (marked with pot-leaf icons on the map), then reopen local storefronts and fund civic landmarks to bring these six blocks back to life.
                  </div>
                  <div className="p-3 rounded-lg border border-slate-800 bg-[#151a24]">
                    <div className="font-semibold text-amber-400 mb-0.5">
                      2. Stay Armed vs. Hollow Veil Hitmen & Patrol Alerts
                    </div>
                    Police spot Carry Bag stock inside a proximity radius and flash a red <span className="text-rose-400 font-bold">!</span> over their heads. Meanwhile, The Hollow Veil cult sends hitmen as you rebuild—press <span className="font-mono text-white">[F]</span> or tap <span className="font-mono text-white">SHOOT</span> to drop them.
                  </div>
                  <div className="p-3 rounded-lg border border-slate-800 bg-[#151a24]">
                    <div className="font-semibold text-blue-400 mb-0.5">
                      3. Pure Litecoin Economy (Electrum-LTC)
                    </div>
                    Order gear, upgrade sidearms in Supply Drop, pay bribes, and settle drops in LTC with zero banks. Follow Chapters &amp; Lore Dispatches inside Encrypted Network.
                  </div>
                </div>
              </div>

              {saveSlots.length > 0 && (
                <div className="p-3 rounded-lg border border-slate-800 bg-[#151a24] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-400">Latest Checkpoint</div>
                    <div className="text-xs font-semibold text-slate-100 truncate">
                      {saveSlots[0].name}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLoadSave(saveSlots[0])}
                    className="px-3 py-1.5 rounded bg-[#345D9D] hover:bg-[#3f6eb8] text-white text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    Continue
                  </button>
                </div>
              )}
            </motion.div>
          )}

          {view === 'wardrobe' && (
            <motion.div
              key="title-wardrobe"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.16, ease: PS1_EASE }}
              className="space-y-4"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h2 className="text-sm font-display font-semibold text-slate-100">
                    Character Wardrobe
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Customize facial features, eyewear, headwear & jacket before hitting the block.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setView('menu')}
                  className="text-xs text-blue-400 hover:text-blue-300 whitespace-nowrap shrink-0"
                >
                  ← Overview
                </button>
              </div>
              <WardrobePanel appearance={appearance} onChange={onUpdateAppearance} />
            </motion.div>
          )}

          {view === 'load' && (
            <motion.div
              key="title-load"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.16, ease: PS1_EASE }}
              className="flex-1 min-h-[380px] flex flex-col border border-slate-800 rounded-xl overflow-hidden"
            >
              <SaveManagerApp
                state={dummyState}
                slots={saveSlots}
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
            </motion.div>
          )}

          {view === 'settings' && (
            <motion.div
              key="title-settings"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.16, ease: PS1_EASE }}
              className="space-y-4"
            >
              <h2 className="text-sm font-display font-semibold text-slate-100">
                Game Settings
              </h2>
              <SettingsPanel
                settings={settings}
                onChange={onUpdateSettings}
                onReset={onResetSettings}
              />
            </motion.div>
          )}

          {view === 'controls' && (
            <motion.div
              key="title-controls"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.16, ease: PS1_EASE }}
              className="flex-1 min-h-0 flex flex-col space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-display font-semibold text-slate-100">
                  Directions & Field Guide
                </h2>
                <button
                  type="button"
                  onClick={() => setView('menu')}
                  className="text-xs text-blue-400 hover:text-blue-300 whitespace-nowrap shrink-0"
                >
                  ← Overview
                </button>
              </div>
              <div className="flex-1 min-h-[340px] rounded-xl border border-slate-800 overflow-hidden">
                <HowToGuide compact />
              </div>
            </motion.div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
