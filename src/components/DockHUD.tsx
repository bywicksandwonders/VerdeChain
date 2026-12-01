import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Droplets,
  Eye,
  FastForward,
  Map as MapIcon,
  Navigation,
  Package,
  Pause,
  Repeat,
  Save,
  Scissors,
  Smartphone,
  Sprout,
  Target,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { FACILITY_TIERS, STRAINS } from '../data/catalog';
import { getVenueById } from '../data/venues';
import { getHeatBreakdown, getUnlockedSites } from '../state/gameReducer';
import { ActiveObjective, getDistrictTaskOverview } from '../state/objectives';
import { CameraViewMode } from '../state/settingsManager';
import { GameState, GrowTool, MapWaypoint, NearbyPrompt, StrainId } from '../types/game';
import { LofiRadioWidget } from './LofiRadioWidget';

interface DockHUDProps {
  state: GameState;
  nearbyPrompt: NearbyPrompt | null;
  activeObjective: ActiveObjective;
  showObjectives: boolean;
  cameraMode: CameraViewMode;
  onToggleCameraMode: () => void;
  onToggleTasksCollapsed: () => void;
  onPinTaskWaypoint: (wp: MapWaypoint) => void;
  onTriggerPrompt: () => void;
  onSelectTool: (t: GrowTool) => void;
  onSelectSeed: (s: StrainId) => void;
  onCycleSeed: () => void;
  onToggleSpeed: () => void;
  onOpenPhone: () => void;
  onOpenMap: () => void;
  onQuickSave: () => void;
  onOpenPause: () => void;
  muted: boolean;
  onToggleMute: () => void;
  lofiEnabled: boolean;
  lofiPlaying: boolean;
  lofiTrackIndex: number;
  lofiAutoMix?: boolean;
  onToggleLofiAutoMix?: () => void;
  onToggleLofi: () => void;
  onPrevLofi: () => void;
  onNextLofi: () => void;
  hudCollapsed: boolean;
  onToggleHud: () => void;
  toastMessage: string | null;
  pointerLocked?: boolean;
  onVirtualMove: (x: number, z: number) => void;
}

const PS1_EASE = [0.16, 1, 0.3, 1] as const;

export const DockHUD: React.FC<DockHUDProps> = ({
  state,
  nearbyPrompt,
  activeObjective,
  showObjectives,
  cameraMode,
  onToggleCameraMode,
  onToggleTasksCollapsed,
  onPinTaskWaypoint,
  onTriggerPrompt,
  onSelectTool,
  onSelectSeed,
  onCycleSeed,
  onToggleSpeed,
  onOpenPhone,
  onOpenMap,
  onQuickSave,
  onOpenPause,
  muted,
  onToggleMute,
  lofiEnabled,
  lofiPlaying,
  lofiTrackIndex,
  lofiAutoMix = true,
  onToggleLofiAutoMix,
  onToggleLofi,
  onPrevLofi,
  onNextLofi,
  hudCollapsed,
  onToggleHud,
  toastMessage,
  pointerLocked = false,
  onVirtualMove,
}) => {
  const [heatDetailOpen, setHeatDetailOpen] = useState(false);

  const tier = FACILITY_TIERS[state.activeSiteId || state.facilityTier];
  const unlockedOpsCount = getUnlockedSites(state).length;
  const heatStatus =
    state.heat < 35 ? 'Low-Key' : state.heat < 70 ? 'Elevated' : 'Critical';
  const heatTextColor =
    state.heat < 35
      ? 'text-emerald-400'
      : state.heat < 70
      ? 'text-amber-400'
      : 'text-rose-400';

  const heatBreakdown = heatDetailOpen ? getHeatBreakdown(state) : null;

  const cannabisGrams =
    state.inventory.driedFlowerGrams +
    state.inventory.curedFlowerGrams +
    state.inventory.oilGrams +
    state.inventory.wetBudGrams;
  const cannabisWeightLabel =
    cannabisGrams >= 28
      ? `${(cannabisGrams / 28.3495).toFixed(2)} oz`
      : `${cannabisGrams.toFixed(1)}g`;
  const hasStash = cannabisGrams > 0 || state.inventory.ediblesUnits > 0;
  const stashTooltip = `Dried: ${state.inventory.driedFlowerGrams.toFixed(1)}g · Cured: ${state.inventory.curedFlowerGrams.toFixed(1)}g · Oil: ${state.inventory.oilGrams.toFixed(1)}g · Wet: ${state.inventory.wetBudGrams.toFixed(1)}g`;

  const activeStrain = STRAINS[state.selectedSeed] || STRAINS.northern_brick;
  const activeSeedCount = state.inventory.seeds[state.selectedSeed] || 0;

  const reticleColor = nearbyPrompt
    ? nearbyPrompt.inReach === false
      ? 'bg-amber-400'
      : 'bg-emerald-400'
    : 'bg-white/75';

  const taskOverview = state.districtTasks?.startupCompleted
    ? getDistrictTaskOverview(state)
    : null;
  const tasksCollapsed = Boolean(state.districtTasks?.panelCollapsed);

  return (
    <>
      {/* Center Crosshair Reticle */}
      <div
        aria-hidden="true"
        className={`fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-10 w-5 h-5 flex items-center justify-center ${
          cameraMode === 'third' ? 'opacity-65' : ''
        }`}
      >
        <span className={`w-1 h-1 rounded-full ${reticleColor} shadow`} />
        <span className={`absolute top-0 w-0.5 h-1 ${reticleColor} opacity-80`} />
        <span className={`absolute bottom-0 w-0.5 h-1 ${reticleColor} opacity-80`} />
        <span className={`absolute left-0 h-0.5 w-1 ${reticleColor} opacity-80`} />
        <span className={`absolute right-0 h-0.5 w-1 ${reticleColor} opacity-80`} />
      </div>

      {/* Top-Left Spec Strip + Lofi Radio */}
      <motion.div
        initial={{ opacity: 0, x: -16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.2, ease: PS1_EASE }}
        className="fixed top-3 left-3 sm:top-4 sm:left-4 z-20 flex flex-col items-start gap-2 max-w-[calc(100vw-6.5rem)] sm:max-w-[calc(100vw-2rem)]"
      >
        <div className="flex items-center gap-2.5 sm:gap-3 px-3 sm:px-3.5 py-2 rounded-lg border border-slate-800 bg-[#10141c]/95 shadow-lg max-w-full overflow-x-auto os-scroll">
          <div className="min-w-0">
            <div className="text-sm font-display font-bold tracking-tight text-slate-100 whitespace-nowrap">
              VerdeChain
            </div>
            <div className="text-[11px] text-slate-400 whitespace-nowrap truncate max-w-[175px] sm:max-w-none">
              {state.activeZone === 'city'
                ? unlockedOpsCount > 1
                  ? `City District · ${unlockedOpsCount} Ops`
                  : 'City District'
                : state.activeZone === 'venue'
                ? getVenueById(state.activeVenueId)?.name || 'Renovated Venue'
                : tier.name}{' '}
              · Day {state.day}
            </div>
          </div>
          <div className="h-7 w-px bg-slate-800 shrink-0" />
          <div className="font-mono tabular-nums shrink-0">
            <div className="text-xs font-semibold text-blue-400 whitespace-nowrap">
              {state.balanceLTC.toFixed(4)} LTC
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setHeatDetailOpen((v) => !v);
              }}
              className={`text-[11px] whitespace-nowrap hover:underline text-left ${heatTextColor}`}
              title="Click for Heat Breakdown"
            >
              Heat {Math.round(state.heat)}% ({heatStatus})
            </button>
          </div>
          {hasStash && (
            <>
              <div className="h-7 w-px bg-slate-800 shrink-0" />
              <div
                className="font-mono tabular-nums text-[11px] text-amber-300 whitespace-nowrap shrink-0"
                title={stashTooltip}
              >
                {cannabisGrams > 0 ? `Stash ${cannabisWeightLabel}` : ''}
                {cannabisGrams > 0 && state.inventory.ediblesUnits > 0 ? ' · ' : ''}
                {state.inventory.ediblesUnits > 0 ? `${state.inventory.ediblesUnits} edibles` : ''}
              </div>
            </>
          )}
          <div className="h-7 w-px bg-slate-800 shrink-0" />
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="p-1.5 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-colors shrink-0"
            aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>

        <LofiRadioWidget
          enabled={lofiEnabled}
          playing={lofiPlaying}
          muted={muted}
          trackIndex={lofiTrackIndex}
          autoMix={lofiAutoMix}
          onToggleAutoMix={onToggleLofiAutoMix}
          onTogglePlay={onToggleLofi}
          onPrevTrack={onPrevLofi}
          onNextTrack={onNextLofi}
        />

        <AnimatePresence>
          {heatDetailOpen && heatBreakdown && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: PS1_EASE }}
              className="w-64 max-w-full p-3 rounded-lg border border-slate-700 bg-[#10141c]/95 shadow-xl text-[11px] space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-slate-200 font-semibold">
                <span className="truncate">Heat Footprint Breakdown</span>
                <span className="font-mono tabular-nums text-slate-400 shrink-0">
                  Target {heatBreakdown.targetHeat}%
                </span>
              </div>
              <div className="space-y-1 font-mono tabular-nums text-slate-400">
                <div className="flex justify-between gap-2">
                  <span className="truncate">Plants ({heatBreakdown.activePlants} active):</span>
                  <span className="text-amber-300 shrink-0">+{heatBreakdown.scentHeat}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="truncate">Crew Footprint:</span>
                  <span className="text-amber-300 shrink-0">+{heatBreakdown.staffHeat}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="truncate">Gear & Scrubbers:</span>
                  <span
                    className={`shrink-0 ${
                      heatBreakdown.hardwareDelta <= 0 ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {heatBreakdown.hardwareDelta > 0
                      ? `+${heatBreakdown.hardwareDelta}`
                      : heatBreakdown.hardwareDelta}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="truncate">Room Stealth Cover:</span>
                  <span className="text-emerald-400 shrink-0">
                    -{heatBreakdown.facilityMitigation}
                  </span>
                </div>
                {heatBreakdown.civicMitigation > 0 && (
                  <div className="flex justify-between gap-2">
                    <span className="truncate">City Storefront Cover:</span>
                    <span className="text-emerald-400 shrink-0">
                      -{heatBreakdown.civicMitigation}
                    </span>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Top-Right Controls Bar + Guided Objective / District Tasks Tracker */}
      <motion.div
        initial={{ opacity: 0, x: 16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.2, ease: PS1_EASE }}
        className="fixed top-3 right-3 sm:top-4 sm:right-4 z-20 flex flex-col items-end gap-2 max-w-[300px] sm:max-w-[340px]"
      >
        <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-800 bg-[#10141c]/95 text-[11px] text-slate-300 shadow-lg">
          <div className="hidden xl:flex items-center gap-1.5 whitespace-nowrap">
            <span className="font-mono text-emerald-400">WASD</span>
            <span>Walk</span>
            <span className="text-slate-600">·</span>
            <span className="font-mono text-emerald-400">
              {pointerLocked ? 'FPS Lock' : 'Click/Drag'}
            </span>
            <span>{pointerLocked ? 'Esc Free' : 'Look'}</span>
            <span className="text-slate-600">·</span>
            <span className="font-mono text-emerald-400">E</span>
            <span>Act</span>
            <span className="text-slate-600">·</span>
            <span className="font-mono text-emerald-400">P</span>
            <span>Phone</span>
            <span className="text-slate-700 mx-0.5">|</span>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCameraMode();
            }}
            className={`flex items-center gap-1 px-2 py-0.5 rounded font-mono font-semibold transition-colors whitespace-nowrap shrink-0 ${
              cameraMode === 'third'
                ? 'bg-[#345D9D] hover:bg-[#3f6eb8] text-white'
                : 'bg-slate-800 hover:bg-slate-700 text-sky-300'
            }`}
            title="Switch First-Person / Third-Person View (V)"
          >
            <Eye className="w-3 h-3 shrink-0" />
            <span>{cameraMode === 'third' ? '3P (V)' : '1P (V)'}</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenMap();
            }}
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-emerald-300 font-semibold transition-colors whitespace-nowrap shrink-0"
            title="Tactical District Map (M)"
          >
            <MapIcon className="w-3 h-3" />
            <span>M</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenPause();
            }}
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold transition-colors whitespace-nowrap shrink-0"
            title="Pause Menu (Esc)"
          >
            <Pause className="w-3 h-3" />
            <span>Esc</span>
          </button>
        </div>

        <AnimatePresence>
          {showObjectives && !taskOverview && (
            <motion.div
              key="startup-objective-card"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.17, ease: PS1_EASE }}
              className="hidden sm:block w-full px-3.5 py-2.5 rounded-lg border border-slate-800 bg-[#10141c]/95 shadow-lg space-y-1"
            >
              <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-wider">
                <span className="text-emerald-400 flex items-center gap-1 truncate">
                  <Target className="w-3 h-3 shrink-0" />
                  Objective {activeObjective.step}/{activeObjective.totalSteps}
                </span>
                <span className="text-slate-500 shrink-0">Startup</span>
              </div>
              <div className="text-xs font-semibold text-slate-100 leading-snug">
                {activeObjective.title}
              </div>
              <p className="text-[11px] text-slate-400 leading-snug">{activeObjective.detail}</p>
            </motion.div>
          )}

          {showObjectives && taskOverview && (
            <motion.div
              key="district-tasks-card"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.17, ease: PS1_EASE }}
              className="hidden sm:block w-full rounded-lg border border-slate-700/90 bg-[#10141c]/95 shadow-lg overflow-hidden"
            >
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleTasksCollapsed();
                }}
                className="w-full px-3.5 py-2 flex items-center justify-between gap-2 text-left hover:bg-slate-800/40 transition-colors"
                title={tasksCollapsed ? 'Expand District Tasks' : 'Collapse District Tasks'}
              >
                <div className="min-w-0 flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider">
                  {taskOverview.allDone ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <Target className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  )}
                  <span className="text-slate-100 font-semibold truncate">
                    District Tasks ({taskOverview.completedCount}/{taskOverview.totalCount})
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 text-[10px] font-mono text-emerald-300">
                  {taskOverview.activeHeatPerk > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-950/70 border border-emerald-800/60 tabular-nums">
                      -{taskOverview.activeHeatPerk} Heat
                    </span>
                  )}
                  {tasksCollapsed ? (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                  ) : (
                    <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                  )}
                </div>
              </button>

              {!tasksCollapsed && (
                <div className="px-3.5 pb-2.5 pt-1 border-t border-slate-800/80 space-y-2">
                  {taskOverview.currentTask ? (
                    <>
                      <div className="space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-100 leading-snug">
                            {taskOverview.currentTask.title}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 leading-snug">
                          {taskOverview.currentTask.description}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span className="text-[10px] font-mono tabular-nums text-emerald-300 truncate">
                          {taskOverview.currentTask.perkLabel}
                        </span>
                        {taskOverview.currentTask.waypoint && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.currentTarget.blur();
                              onPinTaskWaypoint({
                                x: taskOverview.currentTask!.waypoint!.x,
                                z: taskOverview.currentTask!.waypoint!.z,
                                label: taskOverview.currentTask!.waypoint!.label,
                                color: '#f59e0b',
                              });
                            }}
                            className="px-2 py-0.5 rounded bg-amber-600/90 hover:bg-amber-500 text-white text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                          >
                            <Navigation className="w-2.5 h-2.5 shrink-0" />
                            <span>GPS</span>
                          </button>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="text-[11px] text-emerald-300 font-medium">
                      All {taskOverview.totalCount} district tasks completed! Active perks: -
                      {taskOverview.activeHeatPerk} Heat, +{taskOverview.activeDemandPerkPct}%
                      Demand.
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Hover / Proximity Action Banner + Toast (Bottom-Center, unobstructed corridor) */}
      <div
        className={`fixed left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 pointer-events-none max-w-[92vw] sm:max-w-[340px] md:max-w-[260px] lg:max-w-[360px] transition-[bottom] duration-150 ${
          hudCollapsed ? 'bottom-16 md:bottom-5' : 'bottom-[138px] md:bottom-5'
        }`}
      >
        <AnimatePresence>
          {toastMessage && (
            <motion.div
              key={toastMessage}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.16, ease: PS1_EASE }}
              className="px-3.5 py-1.5 rounded-md border border-slate-700 bg-[#10141c]/95 text-xs text-slate-100 shadow-lg max-w-[90vw] truncate"
            >
              {toastMessage}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {nearbyPrompt && (
            <motion.button
              key={`${nearbyPrompt.type}-${nearbyPrompt.id}-${nearbyPrompt.inReach}`}
              type="button"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.15, ease: PS1_EASE }}
              onClick={(e) => {
                e.currentTarget.blur();
                onTriggerPrompt();
              }}
              className={`pointer-events-auto max-w-[90vw] px-4 py-2 rounded-lg border shadow-xl flex items-center gap-3 transition-colors ${
                nearbyPrompt.inReach === false
                  ? 'border-amber-500/80 bg-[#1a150b]/95 hover:bg-[#231b0e]'
                  : 'border-emerald-500/80 bg-[#0d1814]/95 hover:bg-[#12261f]'
              }`}
            >
              <span
                className={`px-2 py-0.5 rounded font-mono font-bold text-xs whitespace-nowrap shrink-0 ${
                  nearbyPrompt.inReach === false
                    ? 'bg-amber-500 text-[#181004]'
                    : 'bg-emerald-500 text-[#04140d]'
                }`}
              >
                {nearbyPrompt.inReach === false
                  ? `${(nearbyPrompt.distanceMeters ?? 2).toFixed(1)}m`
                  : nearbyPrompt.hovered
                  ? 'Click / E'
                  : 'E'}
              </span>
              <div className="text-left min-w-0">
                <div className="text-xs font-semibold text-white truncate">
                  {nearbyPrompt.actionText}
                </div>
                {nearbyPrompt.subText && (
                  <div
                    className={`text-[11px] truncate ${
                      nearbyPrompt.inReach === false
                        ? 'text-amber-300/90'
                        : 'text-emerald-300/85'
                    }`}
                  >
                    {nearbyPrompt.subText}
                  </div>
                )}
              </div>
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* Collapsible Bottom-Right Control Dock (Compact corner footprint, zero overlap with E prompt) */}
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: PS1_EASE }}
        className="fixed bottom-3 right-3 sm:bottom-4 sm:right-4 z-20 flex flex-col items-end max-w-[272px] sm:max-w-[276px]"
      >
        <div className="flex items-end gap-1.5 flex-wrap justify-end">
          {state.activeZone === 'interior' && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleSeed();
              }}
              className={`px-3 py-1 border border-slate-700 bg-[#10141c]/95 hover:bg-[#18202c] text-[11px] font-medium text-slate-100 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                hudCollapsed ? 'rounded-md shadow-lg' : 'rounded-t-md border-b-0'
              }`}
              title="Switch active seed strain (works anytime inside grow room)"
            >
              <span
                className="w-2.5 h-2.5 rounded-[2px] border border-white/25 shrink-0"
                style={{ backgroundColor: activeStrain.colorHex }}
              />
              <span className="truncate max-w-[140px]">
                Strain: {activeStrain.name} ({activeSeedCount})
              </span>
              <Repeat className="w-3 h-3 text-emerald-400 shrink-0" />
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleHud();
            }}
            className={`px-3 py-1 border border-slate-800 bg-[#10141c]/95 text-[11px] font-medium text-slate-400 hover:text-slate-100 flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
              hudCollapsed ? 'rounded-md shadow-lg' : 'rounded-t-md border-b-0'
            }`}
          >
            {hudCollapsed ? (
              <>
                <ChevronUp className="w-3 h-3" /> Show Controls (H)
              </>
            ) : (
              <>
                <ChevronDown className="w-3 h-3" /> Hide Controls (H)
              </>
            )}
          </button>
        </div>

        <AnimatePresence initial={false}>
          {!hudCollapsed && (
            <motion.div
              key="dock-body"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.17, ease: PS1_EASE }}
              className="px-2 py-1.5 rounded-xl rounded-tr-none border border-slate-800 bg-[#10141c]/95 shadow-2xl flex flex-col items-end gap-1.5 max-w-full"
            >
              {/* Grow Tools row (helpful inside Grow Op) */}
              {state.activeZone === 'interior' && (
                <div className="flex items-center gap-1 flex-wrap justify-end pb-1 border-b border-slate-800/80 w-full">
                  {(
                    [
                      { id: 'auto', label: 'Smart', icon: Wrench },
                      { id: 'pot', label: `Pot (${state.inventory.emptyPots})`, icon: Package },
                      { id: 'soil', label: `Soil (${state.inventory.soilBags})`, icon: Sprout },
                      { id: 'seed', label: 'Seed', icon: Sprout },
                      { id: 'water', label: 'Water', icon: Droplets },
                      { id: 'harvest', label: 'Harvest', icon: Scissors },
                    ] as const
                  ).map((t) => {
                    const Icon = t.icon;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onSelectTool(t.id);
                        }}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                          state.selectedTool === t.id
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        <Icon className="w-2.5 h-2.5 shrink-0" />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Movement D-Pad + Strain Select + Speed/Phone/Save */}
              <div className="flex items-center gap-1 flex-wrap justify-end w-full">
                <div className="flex items-center gap-0.5 pr-1 border-r border-slate-800 select-none shrink-0">
                  {(
                    [
                      ['←', -1, 0],
                      ['↑', 0, -1],
                      ['↓', 0, 1],
                      ['→', 1, 0],
                    ] as const
                  ).map(([arrow, vx, vz]) => (
                    <button
                      key={arrow}
                      type="button"
                      onPointerDown={() => onVirtualMove(vx, vz)}
                      onPointerUp={(e) => {
                        e.currentTarget.blur();
                        onVirtualMove(0, 0);
                      }}
                      onPointerLeave={() => onVirtualMove(0, 0)}
                      onPointerCancel={() => onVirtualMove(0, 0)}
                      className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 active:bg-emerald-600 text-[11px] font-mono text-slate-200 flex items-center justify-center"
                      title="Hold to Walk"
                    >
                      {arrow}
                    </button>
                  ))}
                </div>

                <select
                  value={state.selectedSeed}
                  onChange={(e) => {
                    onSelectSeed(e.target.value as StrainId);
                    e.currentTarget.blur();
                  }}
                  className="max-w-[104px] px-1.5 py-0.5 text-[10px] bg-[#171c26] border border-slate-700 rounded text-slate-200 focus:outline-none truncate shrink-0"
                  title="Active Seed Cultivar"
                >
                  {(Object.keys(STRAINS) as StrainId[]).map((sid) => (
                    <option key={sid} value={sid}>
                      {STRAINS[sid].name} ({state.inventory.seeds[sid] || 0})
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onToggleSpeed();
                    }}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold flex items-center gap-0.5 whitespace-nowrap shrink-0 ${
                      state.simSpeed === 2
                        ? 'bg-amber-600 text-white'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                    }`}
                    title="Simulation Speed"
                  >
                    <FastForward className="w-2.5 h-2.5 shrink-0" />
                    {state.simSpeed}x
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onOpenPhone();
                    }}
                    className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1 whitespace-nowrap shrink-0"
                    title="Open Smartphone (P)"
                  >
                    <Smartphone className="w-2.5 h-2.5 shrink-0" />
                    Phone
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onQuickSave();
                    }}
                    className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#345D9D] hover:bg-[#3f6eb8] text-white flex items-center gap-0.5 whitespace-nowrap shrink-0"
                    title="Quick Save Checkpoint"
                  >
                    <Save className="w-2.5 h-2.5 shrink-0" />
                    Save
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </>
  );
};
