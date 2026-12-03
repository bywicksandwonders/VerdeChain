import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUp,
  Backpack,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Droplets,
  Eye,
  FastForward,
  HeartPulse,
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
import { getGrowPropertyDef, STRAINS } from '../data/catalog';
import { getVenueById } from '../data/venues';
import { getEquippedWeaponDef } from '../data/weapons';
import {
  BAG_MAX_SLOTS,
  getBagStockSummary,
  getHeatBreakdown,
  getUnlockedSites,
} from '../state/gameReducer';
import { ActiveObjective, getDistrictTaskOverview } from '../state/objectives';
import { CameraViewMode } from '../state/settingsManager';
import { getClockInfo } from '../state/timeSystem';
import { GameState, GrowTool, MapWaypoint, NearbyPrompt, StrainId } from '../types/game';
import { LofiRadioWidget } from './LofiRadioWidget';
import { MobileJoystick } from './MobileJoystick';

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
  onOpenBag: () => void;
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
  isMobileMode?: boolean;
  onVirtualMove: (x: number, z: number) => void;
  onTouchSprintChange?: (sprinting: boolean) => void;
  onFireWeapon: () => void;
  onCycleWeapon: (direction: 1 | -1) => void;
  onJump: () => void;
  mobileAimActive?: boolean;
  onToggleMobileAim?: () => void;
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
  onOpenBag,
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
  isMobileMode = false,
  onVirtualMove,
  onTouchSprintChange,
  onFireWeapon,
  onCycleWeapon,
  onJump,
  mobileAimActive = false,
  onToggleMobileAim,
}) => {
  const [heatDetailOpen, setHeatDetailOpen] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(true);

  const activeProp = state.activeSiteId ? getGrowPropertyDef(state.activeSiteId) : null;
  const unlockedOpsCount = getUnlockedSites(state).length;
  const clock = getClockInfo(state.dayProgress);
  const bagSummary = getBagStockSummary(state.bag);
  const playerHP = Math.max(0, Math.round(state.playerHP ?? 100));
  const maxHP = Math.max(1, Math.round(state.maxPlayerHP ?? 100));
  const hpPct = Math.min(100, Math.round((playerHP / maxHP) * 100));
  const isRegeneratingHP = (state.outOfCombatSeconds ?? 15) >= 15 && playerHP > 0 && playerHP < maxHP;
  const hpColor =
    hpPct <= 25 ? 'bg-rose-500' : hpPct <= 55 ? 'bg-amber-400' : 'bg-emerald-400';
  const hpTextColor =
    hpPct <= 25 ? 'text-rose-400' : hpPct <= 55 ? 'text-amber-300' : 'text-emerald-300';
  const equippedWeapon = getEquippedWeaponDef(state.equippedWeaponId);

  const heatStatus =
    state.heat < 35 ? 'Low-Key' : state.heat < 70 ? 'Elevated' : 'Critical';
  const heatTextColor =
    state.heat < 35
      ? 'text-emerald-400'
      : state.heat < 70
      ? 'text-amber-400'
      : 'text-rose-400';

  const phaseColor =
    clock.phase === 'night'
      ? 'text-sky-300'
      : clock.phase === 'dusk' || clock.phase === 'dawn'
      ? 'text-amber-300'
      : 'text-emerald-300';

  const heatBreakdown = heatDetailOpen ? getHeatBreakdown(state) : null;

  const vaultGrams =
    state.inventory.driedFlowerGrams +
    state.inventory.curedFlowerGrams +
    state.inventory.oilGrams;
  const bagTooltip = bagSummary.hasContraband
    ? `Bag: ${bagSummary.driedFlower}g flower · ${bagSummary.curedFlower}g cured · ${bagSummary.oil}g oil · ${bagSummary.edibles} edibles | Vault: ${vaultGrams.toFixed(1)}g`
    : `Carry Bag empty · Vault: ${vaultGrams.toFixed(1)}g & ${state.inventory.ediblesUnits} edibles`;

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

  const zoneLabel =
    state.activeZone === 'city'
      ? unlockedOpsCount === 0
        ? 'City · No Op Leased'
        : unlockedOpsCount > 1
        ? `City · ${unlockedOpsCount} Ops`
        : 'City'
      : state.activeZone === 'venue'
      ? getVenueById(state.activeVenueId)?.name || 'Venue'
      : activeProp?.name || 'Grow Op';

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
        className={`fixed top-2.5 left-2.5 sm:top-4 sm:left-4 z-20 flex flex-col items-start gap-1.5 ${
          isMobileMode ? 'max-w-[calc(100vw-9.5rem)]' : 'max-w-[calc(100vw-11rem)] sm:max-w-[calc(100vw-2rem)]'
        }`}
      >
        <div className="flex items-center gap-2 sm:gap-3 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg border border-slate-800 bg-[#10141c]/95 shadow-lg max-w-full overflow-x-auto os-scroll">
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-display font-bold tracking-tight text-slate-100 whitespace-nowrap flex items-center gap-1.5">
              <span>VerdeChain</span>
              <span className="text-slate-600">·</span>
              <span className={`font-mono tabular-nums text-[11px] sm:text-xs ${phaseColor}`}>
                {clock.formattedCompact} {clock.phaseLabel}
              </span>
            </div>
            <div className="text-[11px] font-mono tabular-nums text-slate-400 whitespace-nowrap truncate max-w-[190px] sm:max-w-none">
              {zoneLabel} · Day {state.day}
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

          <div className="h-7 w-px bg-slate-800 shrink-0" />

          <div className="font-mono tabular-nums shrink-0 min-w-[84px] sm:min-w-[104px]">
            <div className="flex items-center justify-between gap-1.5 text-[11px]">
              <span className={`flex items-center gap-1 font-semibold ${hpTextColor}`}>
                <HeartPulse className={`w-3 h-3 shrink-0 ${isRegeneratingHP ? 'animate-pulse text-emerald-400' : ''}`} />
                <span>{playerHP}</span>
                {isRegeneratingHP && (
                  <span className="text-[9px] text-emerald-400">+</span>
                )}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onCycleWeapon(1);
                }}
                className={`text-[10px] truncate max-w-[78px] px-1 rounded transition-colors ${
                  equippedWeapon
                    ? 'text-amber-300 bg-amber-950/50 hover:bg-amber-900/60'
                    : 'text-slate-400 bg-slate-800/80 hover:bg-slate-800'
                }`}
                title="Cycle Holstered / Sidearms (Scroll Wheel or Q)"
              >
                {equippedWeapon ? equippedWeapon.name : 'Holstered'}
              </button>
            </div>
            <div className="h-1.5 w-full rounded-sm bg-slate-800 overflow-hidden mt-1">
              <div
                className={`h-full transition-all duration-150 ${hpColor}`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
          </div>

          {!isMobileMode && (
            <>
              <div className="h-7 w-px bg-slate-800 shrink-0" />
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenBag();
                }}
                title={bagTooltip}
                className={`px-2 py-1 rounded font-mono tabular-nums text-[11px] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  bagSummary.hasContraband
                    ? 'bg-amber-950/60 hover:bg-amber-900/70 border border-amber-700/70 text-amber-200'
                    : 'bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-slate-200'
                }`}
              >
                <Backpack className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                <span>
                  Bag {bagSummary.usedSlots}/{BAG_MAX_SLOTS}
                </span>
              </button>
            </>
          )}

          <div className="h-7 w-px bg-slate-800 shrink-0" />

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="min-h-[34px] min-w-[34px] p-1.5 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-colors flex items-center justify-center shrink-0"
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
        className={`fixed top-2.5 right-2.5 sm:top-4 sm:right-4 z-20 flex flex-col items-end gap-2 ${
          isMobileMode ? 'max-w-[164px]' : 'max-w-[300px] sm:max-w-[380px]'
        }`}
      >
        <div className="flex items-center gap-1 sm:gap-2 px-1.5 sm:px-3 py-1 sm:py-1.5 rounded-lg border border-slate-800 bg-[#10141c]/95 text-[11px] text-slate-300 shadow-lg">
          <div className="hidden xl:flex items-center gap-1.5 whitespace-nowrap font-mono">
            <span className="text-emerald-400">WASD</span>
            <span>Walk</span>
            <span className="text-slate-600">·</span>
            <span className="text-emerald-400">Space</span>
            <span>Jump</span>
            <span className="text-slate-600">·</span>
            <span className="text-emerald-400">
              {pointerLocked ? 'FPS Lock' : 'Drag Look'}
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-emerald-400">E</span>
            <span>Act</span>
            <span className="text-slate-600">·</span>
            <span className="text-amber-300">Scroll</span>
            <span>Arm</span>
            <span className="text-slate-600">·</span>
            <span className="text-amber-300">RMB</span>
            <span>Aim</span>
            <span className="text-slate-600">·</span>
            <span className="text-rose-400">Click</span>
            <span>Fire</span>
            <span className="text-slate-600">·</span>
            <span className="text-emerald-400">B</span>
            <span>Bag</span>
            <span className="text-slate-600">·</span>
            <span className="text-emerald-400">P</span>
            <span>Phone</span>
            <span className="text-slate-700 mx-0.5">|</span>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCameraMode();
            }}
            className={`flex items-center justify-center gap-1 rounded font-mono font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isMobileMode ? 'min-h-[40px] min-w-[40px] px-2' : 'px-2 py-0.5'
            } ${
              cameraMode === 'third'
                ? 'bg-[#345D9D] hover:bg-[#3f6eb8] text-white'
                : 'bg-slate-800 hover:bg-slate-700 text-sky-300'
            }`}
            title="Switch First-Person / Third-Person View (V)"
          >
            <Eye className="w-3.5 h-3.5 shrink-0" />
            <span>{cameraMode === 'third' ? (isMobileMode ? '3P' : '3P (V)') : isMobileMode ? '1P' : '1P (V)'}</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenMap();
            }}
            className={`flex items-center justify-center gap-1 rounded bg-slate-800 hover:bg-slate-700 text-emerald-300 font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isMobileMode ? 'min-h-[40px] min-w-[40px] px-2' : 'px-2 py-0.5'
            }`}
            title="Tactical District Map (M)"
            aria-label="Open District Map"
          >
            <MapIcon className="w-3.5 h-3.5" />
            <span>{isMobileMode ? 'Map' : 'M'}</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenPause();
            }}
            className={`flex items-center justify-center gap-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isMobileMode ? 'min-h-[40px] min-w-[40px] px-2' : 'px-2 py-0.5'
            }`}
            title="Pause Menu (Esc)"
            aria-label="Pause Game"
          >
            <Pause className="w-3.5 h-3.5" />
            {!isMobileMode && <span>Esc</span>}
          </button>
        </div>

        <AnimatePresence>
          {showObjectives && !taskOverview && !isMobileMode && (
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

          {showObjectives && taskOverview && !isMobileMode && (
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

      {/* Mobile Compact Objective / District Task Strip */}
      {isMobileMode && showObjectives && (
        <div className="fixed top-[108px] left-2.5 z-20 max-w-[calc(100vw-9.5rem)] pointer-events-auto">
          {!taskOverview ? (
            <div className="px-2.5 py-1.5 rounded-lg border border-slate-800 bg-[#10141c]/95 shadow-lg">
              <div className="text-[10px] font-mono text-emerald-400 flex items-center gap-1 truncate">
                <Target className="w-3 h-3 shrink-0" />
                <span>
                  Goal {activeObjective.step}/{activeObjective.totalSteps}: {activeObjective.title}
                </span>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-slate-700/90 bg-[#10141c]/95 shadow-lg overflow-hidden">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleTasksCollapsed();
                }}
                className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-left w-full"
              >
                <span className="text-[10px] font-mono text-amber-300 flex items-center gap-1 truncate">
                  <Target className="w-3 h-3 shrink-0" />
                  <span className="truncate">
                    Tasks ({taskOverview.completedCount}/{taskOverview.totalCount})
                  </span>
                </span>
                {tasksCollapsed ? (
                  <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
                ) : (
                  <ChevronUp className="w-3 h-3 text-slate-400 shrink-0" />
                )}
              </button>
              {!tasksCollapsed && taskOverview.currentTask && (
                <div className="px-2.5 pb-1.5 pt-1 border-t border-slate-800/80 flex items-center justify-between gap-2">
                  <span className="text-[10px] text-slate-200 truncate">
                    {taskOverview.currentTask.title}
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
                      className="px-2 py-1 rounded bg-amber-600 text-white text-[10px] font-semibold flex items-center gap-0.5 shrink-0"
                    >
                      <Navigation className="w-2.5 h-2.5" />
                      GPS
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Toast + Nearby Prompt Corridor */}
      {isMobileMode ? (
        <>
          <div className="fixed bottom-[154px] left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 pointer-events-none max-w-[90vw]">
            <AnimatePresence>
              {toastMessage && (
                <motion.div
                  key={toastMessage}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.16, ease: PS1_EASE }}
                  className="px-3.5 py-1.5 rounded-md border border-slate-700 bg-[#10141c]/95 text-xs text-slate-100 shadow-lg max-w-[88vw] truncate"
                >
                  {toastMessage}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Left-Thumb Floating Virtual Analog Joystick */}
          <div className="fixed bottom-4 left-3 z-20 pb-safe flex flex-col items-start gap-1.5">
            <MobileJoystick
              onMove={onVirtualMove}
              onSprintChange={onTouchSprintChange}
            />
          </div>

          {/* Right-Thumb Action Hub & Primary Buttons */}
          <div className="fixed bottom-3 right-3 z-20 pb-safe flex flex-col items-end gap-2 max-w-[66vw]">
            <AnimatePresence>
              {nearbyPrompt && (
                <motion.button
                  key={`mobile-${nearbyPrompt.type}-${nearbyPrompt.id}-${nearbyPrompt.inReach}`}
                  type="button"
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.96 }}
                  transition={{ duration: 0.14, ease: PS1_EASE }}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onTriggerPrompt();
                  }}
                  className={`min-h-[48px] max-w-full px-3.5 py-2 rounded-xl border-2 shadow-2xl flex items-center gap-2.5 active:scale-[0.97] transition-transform ${
                    nearbyPrompt.inReach === false
                      ? 'border-amber-500/85 bg-[#1a150b]/95'
                      : 'border-emerald-400/90 bg-[#0d1f18]/95'
                  }`}
                >
                  <span
                    className={`px-2 py-1 rounded-md font-mono font-bold text-xs whitespace-nowrap shrink-0 ${
                      nearbyPrompt.inReach === false
                        ? 'bg-amber-500 text-[#181004]'
                        : 'bg-emerald-500 text-[#04140d]'
                    }`}
                  >
                    {nearbyPrompt.inReach === false
                      ? `${(nearbyPrompt.distanceMeters ?? 2).toFixed(1)}m`
                      : 'ACT'}
                  </span>
                  <div className="text-left min-w-0">
                    <div className="text-xs font-semibold text-white truncate">
                      {nearbyPrompt.actionText}
                    </div>
                    {nearbyPrompt.subText && (
                      <div
                        className={`text-[10px] truncate ${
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

            {state.activeZone === 'interior' && (
              <div className="flex flex-col items-end gap-1 max-w-full">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onCycleSeed();
                    }}
                    className="min-h-[38px] px-2.5 py-1 rounded-lg border border-slate-700 bg-[#10141c]/95 text-[11px] font-medium text-slate-100 flex items-center gap-1.5 max-w-[175px]"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-[2px] border border-white/25 shrink-0"
                      style={{ backgroundColor: activeStrain.colorHex }}
                    />
                    <span className="truncate">
                      {activeStrain.name} ({activeSeedCount})
                    </span>
                    <Repeat className="w-3 h-3 text-emerald-400 shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      setMobileToolsOpen((o) => !o);
                    }}
                    className="min-h-[38px] px-2.5 py-1 rounded-lg border border-slate-700 bg-[#10141c]/95 text-[10px] font-mono text-slate-300"
                  >
                    {mobileToolsOpen ? 'Tools ▼' : 'Tools ▲'}
                  </button>
                </div>

                {mobileToolsOpen && (
                  <div className="p-1.5 rounded-xl border border-slate-800 bg-[#10141c]/95 shadow-xl grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'auto', label: 'Smart', icon: Wrench },
                        { id: 'pot', label: `Pot ${state.inventory.emptyPots}`, icon: Package },
                        { id: 'soil', label: `Soil ${state.inventory.soilBags}`, icon: Sprout },
                        { id: 'seed', label: 'Seed', icon: Sprout },
                        { id: 'water', label: 'Water', icon: Droplets },
                        { id: 'harvest', label: 'Cut', icon: Scissors },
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
                          className={`min-h-[38px] px-2 py-1 rounded-md text-[10px] font-medium flex items-center justify-center gap-1 whitespace-nowrap ${
                            state.selectedTool === t.id
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-800/80 text-slate-300'
                          }`}
                        >
                          <Icon className="w-3 h-3 shrink-0" />
                          <span>{t.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onJump();
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl border border-emerald-500/60 bg-emerald-950/90 active:bg-emerald-800 active:scale-[0.97] text-emerald-200 font-mono font-bold text-xs shadow-xl flex items-center gap-1 whitespace-nowrap"
                aria-label="Jump"
              >
                <ArrowUp className="w-4 h-4 shrink-0 text-emerald-400" />
                <span>JUMP</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onCycleWeapon(1);
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl border border-slate-700 bg-[#10141c]/95 active:bg-slate-800 text-slate-200 font-mono text-[11px] shadow-xl flex items-center gap-1 whitespace-nowrap"
                title="Switch Holstered / Sidearm"
              >
                <Repeat className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>{equippedWeapon ? equippedWeapon.name.split(' ')[0] : 'Holster'}</span>
              </button>
              {equippedWeapon && onToggleMobileAim && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleMobileAim();
                  }}
                  className={`min-h-[48px] px-3 py-2 rounded-xl border font-mono font-bold text-xs shadow-xl flex items-center gap-1 whitespace-nowrap transition-colors ${
                    mobileAimActive
                      ? 'border-amber-400 bg-amber-600 text-white'
                      : 'border-slate-700 bg-[#10141c]/95 text-amber-300'
                  }`}
                  aria-label="Toggle Weapon Aim"
                >
                  <Target className="w-3.5 h-3.5 shrink-0" />
                  <span>{mobileAimActive ? 'AIMING' : 'AIM'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onFireWeapon();
                }}
                className={`min-h-[48px] px-4 py-2 rounded-xl border font-mono font-bold text-xs shadow-2xl flex items-center gap-1.5 whitespace-nowrap transition-transform ${
                  equippedWeapon
                    ? 'border-rose-400/70 bg-rose-600/95 active:bg-rose-500 active:scale-[0.97] text-white'
                    : 'border-slate-700 bg-slate-800/90 text-slate-400'
                }`}
                aria-label={equippedWeapon ? `Fire ${equippedWeapon.name}` : 'Draw sidearm first'}
              >
                <Crosshair className="w-4 h-4 shrink-0" />
                <span>{equippedWeapon ? 'SHOOT' : 'UNARMED'}</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-xl border border-slate-800 bg-[#10141c]/95 shadow-2xl">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleSpeed();
                }}
                className={`min-h-[44px] min-w-[44px] px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold flex items-center justify-center gap-1 whitespace-nowrap ${
                  state.simSpeed === 2
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-800 text-slate-200'
                }`}
              >
                <FastForward className="w-3.5 h-3.5 shrink-0" />
                {state.simSpeed}x
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenBag();
                }}
                className={`min-h-[44px] min-w-[44px] px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold flex items-center justify-center gap-1 whitespace-nowrap ${
                  bagSummary.hasContraband
                    ? 'bg-amber-900/80 border border-amber-600 text-amber-100'
                    : 'bg-slate-800 text-slate-200'
                }`}
              >
                <Backpack className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                <span>
                  {bagSummary.usedSlots}/{BAG_MAX_SLOTS}
                </span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenPhone();
                }}
                className="min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 active:bg-emerald-500 text-white flex items-center gap-1.5 whitespace-nowrap"
              >
                <Smartphone className="w-3.5 h-3.5 shrink-0" />
                Phone
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onQuickSave();
                }}
                className="min-h-[44px] min-w-[44px] px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#345D9D] active:bg-[#3f6eb8] text-white flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5 shrink-0" />
              </button>
            </div>
          </div>
        </>
      ) : (
        <>
          {/* Hover / Proximity Action Banner + Toast */}
          <div
            className={`fixed left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 pointer-events-none max-w-[92vw] sm:max-w-[340px] md:max-w-[280px] lg:max-w-[360px] transition-[bottom] duration-150 ${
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

          {/* Collapsible Bottom-Right Control Dock */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: PS1_EASE }}
            className="fixed bottom-3 right-3 sm:bottom-4 sm:right-4 z-20 flex flex-col items-end max-w-[290px] sm:max-w-[300px]"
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
                      className="max-w-[94px] px-1.5 py-0.5 text-[10px] bg-[#171c26] border border-slate-700 rounded text-slate-200 focus:outline-none truncate shrink-0"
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
                          onCycleWeapon(1);
                        }}
                        className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-800 hover:bg-slate-700 text-amber-300 flex items-center gap-0.5 whitespace-nowrap shrink-0"
                        title="Cycle Holstered / Sidearms (Scroll Wheel or Q)"
                      >
                        <Repeat className="w-2.5 h-2.5 shrink-0" />
                        {equippedWeapon ? equippedWeapon.name.split(' ')[0] : 'Holster'}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onFireWeapon();
                        }}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold flex items-center gap-0.5 whitespace-nowrap shrink-0 ${
                          equippedWeapon
                            ? 'bg-rose-700 hover:bg-rose-600 text-white'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                        title={equippedWeapon ? `Fire ${equippedWeapon.name} (Click / F)` : 'Scroll to Draw Sidearm'}
                      >
                        <Crosshair className="w-2.5 h-2.5 shrink-0" />
                        {equippedWeapon ? 'Fire' : 'Unarmed'}
                      </button>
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
                          onOpenBag();
                        }}
                        className="px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-slate-800 hover:bg-slate-700 text-emerald-300 flex items-center gap-0.5 whitespace-nowrap shrink-0"
                        title="Open Carry Bag (B)"
                      >
                        <Backpack className="w-2.5 h-2.5 shrink-0" />
                        {bagSummary.usedSlots}/{BAG_MAX_SLOTS}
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
      )}
    </>
  );
};
