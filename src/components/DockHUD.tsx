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
  LayoutGrid,
  Map as MapIcon,
  Navigation,
  Package,
  Pause,
  Repeat,
  RotateCcw,
  RotateCw,
  Save,
  Scissors,
  Shield,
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
  getBackpackSummary,
  getHeatBreakdown,
  getUnlockedSites,
} from '../state/gameReducer';
import { ActiveObjective, getDistrictTaskOverview } from '../state/objectives';
import { CameraViewMode } from '../state/settingsManager';
import { getClockInfo } from '../state/timeSystem';
import {
  GameState,
  GrowTool,
  InteriorItemId,
  InteriorQuarterTurn,
  MapWaypoint,
  NearbyPrompt,
  StrainId,
} from '../types/game';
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
  interiorLayoutMode?: boolean;
  layoutItems?: Array<{ id: InteriorItemId; label: string }>;
  selectedLayoutItem?: InteriorItemId | null;
  selectedLayoutRot?: InteriorQuarterTurn;
  onToggleLayoutMode?: () => void;
  onSelectLayoutItem?: (itemId: InteriorItemId) => void;
  onRotateLayoutItem?: () => void;
  onNudgeLayoutItem?: (dx: number, dz: number) => void;
  onResetLayout?: () => void;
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
  interiorLayoutMode = false,
  layoutItems = [],
  selectedLayoutItem = null,
  selectedLayoutRot = 0,
  onToggleLayoutMode,
  onSelectLayoutItem,
  onRotateLayoutItem,
  onNudgeLayoutItem,
  onResetLayout,
}) => {
  const [heatDetailOpen, setHeatDetailOpen] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(true);

  const activeProp = state.activeSiteId ? getGrowPropertyDef(state.activeSiteId) : null;
  const unlockedOpsCount = getUnlockedSites(state).length;
  const clock = getClockInfo(state.dayProgress);
  const backpack = getBackpackSummary(state);
  const playerHP = Math.max(0, Math.round(state.playerHP ?? 100));
  const maxHP = Math.max(1, Math.round(state.maxPlayerHP ?? 100));
  const hpPct = Math.min(100, Math.round((playerHP / maxHP) * 100));
  const isRegeneratingHP = (state.outOfCombatSeconds ?? 15) >= 15 && playerHP > 0 && playerHP < maxHP;
  const hpColor =
    hpPct <= 25 ? 'bg-rose-500' : hpPct <= 55 ? 'bg-amber-400' : 'bg-emerald-400';
  const hpTextColor =
    hpPct <= 25 ? 'text-rose-400' : hpPct <= 55 ? 'text-amber-300' : 'text-emerald-300';
  const equippedWeapon = getEquippedWeaponDef(state.equippedWeaponId);
  const equippedRounds = backpack.equippedRounds;
  const equippedEmpty = Boolean(equippedWeapon) && equippedRounds <= 0;
  const policeStanding = Math.round(state.policeStanding ?? 78);
  const curDayFloat = state.day + state.dayProgress / 100;
  const retainerActive = (state.retainerPaidUntilDay ?? 0) > curDayFloat + 0.02;
  const copStandingColor =
    policeStanding >= 65
      ? 'text-sky-300'
      : policeStanding >= 45
      ? 'text-amber-300'
      : 'text-rose-400';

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
  const bagTooltip = `Backpack: ${backpack.ownedWeapons.length} firearms · ${backpack.totalRounds} rounds | Vault: ${vaultGrams.toFixed(1)}g & ${state.inventory.ediblesUnits} edibles`;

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

  const danteUnread = Boolean(state.story?.danteNotified && !state.story?.danteMet);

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
          isMobileMode
            ? 'max-w-[calc(100vw-9.5rem)]'
            : 'max-w-[calc(100vw-13.5rem)] 2xl:max-w-[calc(100vw-42rem)]'
        }`}
      >
        <div className="flex flex-wrap lg:flex-nowrap items-center gap-x-3 gap-y-1.5 px-2.5 sm:px-3.5 py-2 rounded-lg border border-slate-800 bg-[#10141c]/95 shadow-lg max-w-full">
          {/* Time & Location Cell */}
          <div className="min-w-[138px] max-w-[210px] shrink-0">
            <div className="text-xs font-display font-bold tracking-tight text-slate-100 whitespace-nowrap flex items-center gap-1.5">
              <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono tabular-nums text-slate-200">
                Day {state.day}
              </span>
              <span className={`font-mono tabular-nums text-[11px] ${phaseColor}`}>
                {clock.formattedCompact}
              </span>
              <span className="text-[10px] font-normal text-slate-400">{clock.phaseLabel}</span>
            </div>
            <div className="text-[11px] font-mono text-slate-300 whitespace-nowrap truncate mt-0.5">
              {zoneLabel}
            </div>
          </div>

          <div className="hidden lg:block h-7 w-px bg-slate-800 shrink-0" />

          {/* Wallet & Heat Cell */}
          <div className="font-mono tabular-nums min-w-[116px] shrink-0">
            <div className="text-xs font-semibold text-blue-400 whitespace-nowrap">
              {state.balanceLTC.toFixed(4)} LTC
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setHeatDetailOpen((v) => !v);
              }}
              className={`text-[11px] whitespace-nowrap hover:underline text-left mt-0.5 block ${heatTextColor}`}
              title="Click for Heat Breakdown"
            >
              Heat {Math.round(state.heat)}% · {heatStatus}
            </button>
          </div>

          <div className="hidden lg:block h-7 w-px bg-slate-800 shrink-0" />

          {/* Health & Sidearm Cell */}
          <div className="font-mono tabular-nums shrink-0 min-w-[126px]">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className={`flex items-center gap-1 font-semibold whitespace-nowrap ${hpTextColor}`}>
                <HeartPulse
                  className={`w-3 h-3 shrink-0 ${
                    isRegeneratingHP ? 'text-emerald-400' : ''
                  }`}
                />
                <span>
                  {playerHP}/{maxHP}
                </span>
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onCycleWeapon(1);
                }}
                className={`text-[10px] truncate max-w-[96px] px-1.5 py-0.5 rounded transition-colors ${
                  equippedWeapon
                    ? equippedEmpty
                      ? 'text-rose-300 bg-rose-950/60 hover:bg-rose-900/70'
                      : 'text-amber-300 bg-amber-950/50 hover:bg-amber-900/60'
                    : 'text-slate-400 bg-slate-800/80 hover:bg-slate-800'
                }`}
                title="Cycle Holstered / Sidearms (Scroll Wheel or Q)"
              >
                {equippedWeapon
                  ? `${equippedWeapon.name.split(' ')[0]} · ${equippedEmpty ? 'EMPTY' : `${equippedRounds}r`}`
                  : 'Holstered'}
              </button>
            </div>
            <div className="h-1.5 w-full rounded-sm bg-slate-800 overflow-hidden mt-1">
              <div
                className={`h-full transition-all duration-150 ${hpColor}`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
          </div>

          <div className="hidden lg:block h-7 w-px bg-slate-800 shrink-0" />

          {/* Police Standing Cell */}
          <div
            className="font-mono tabular-nums shrink-0 min-w-[78px] text-[10px] leading-tight"
            title={
              retainerActive
                ? `Precinct Retainer Active · Cops shoot hitmen on sight (${policeStanding}% Standing)`
                : `Police Standing ${policeStanding}% · Pay Precinct Retainer in Civic Hub or talk to any officer`
            }
          >
            <div className={`flex items-center gap-1 font-semibold whitespace-nowrap ${copStandingColor}`}>
              <Shield className="w-3 h-3 shrink-0" />
              <span>Cops {policeStanding}%</span>
            </div>
            <div className={`mt-0.5 whitespace-nowrap ${retainerActive ? 'text-emerald-400' : 'text-slate-400'}`}>
              {retainerActive ? 'Retainer ON' : 'Friendly'}
            </div>
          </div>

          {!isMobileMode && (
            <>
              <div className="hidden lg:block h-7 w-px bg-slate-800 shrink-0" />
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenBag();
                }}
                title={bagTooltip}
                className={`px-2 py-1 rounded font-mono tabular-nums text-[11px] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  equippedWeapon
                    ? 'bg-amber-950/60 hover:bg-amber-900/70 border border-amber-700/70 text-amber-200'
                    : 'bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-slate-200'
                }`}
              >
                <Backpack className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                <span>
                  {backpack.ownedWeapons.length}w · {backpack.totalRounds}r
                </span>
              </button>
            </>
          )}

          <div className="hidden lg:block h-7 w-px bg-slate-800 shrink-0" />

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="min-h-[32px] min-w-[32px] p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-colors flex items-center justify-center shrink-0"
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
        {/* Mobile Compact Objective / District Task Strip */}
        {isMobileMode && showObjectives && (
          <div className="w-full max-w-[260px] pointer-events-auto">
            {!taskOverview ? (
              <div className="px-2.5 py-1 rounded-lg border border-slate-800 bg-[#10141c]/95 shadow-lg">
                <div className="text-[10px] font-mono text-emerald-400 flex items-center gap-1 truncate">
                  <Target className="w-3 h-3 shrink-0" />
                  <span className="truncate">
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
                  className="px-2.5 py-1 flex items-center justify-between gap-2 text-left w-full"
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
                        className="px-2 py-0.5 rounded bg-amber-600 text-white text-[10px] font-semibold flex items-center gap-0.5 shrink-0"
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
      </motion.div>

      {/* Top-Right Controls Bar + Guided Objective / District Tasks Tracker */}
      <motion.div
        initial={{ opacity: 0, x: 16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.2, ease: PS1_EASE }}
        className={`fixed top-2.5 right-2.5 sm:top-4 sm:right-4 z-20 flex flex-col items-end gap-2 ${
          isMobileMode ? 'max-w-[172px]' : 'max-w-[calc(100vw-1.5rem)]'
        }`}
      >
        <div className="flex items-center justify-end flex-wrap gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-1 sm:py-1.5 rounded-lg border border-slate-800 bg-[#10141c]/95 text-[10px] text-slate-300 shadow-lg max-w-full">
          <div className="hidden 2xl:flex items-center gap-1.5 whitespace-nowrap font-mono pr-1 border-r border-slate-800">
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
            <span className="text-amber-300">Scroll/Click</span>
            <span>Gun</span>
            <span className="text-slate-600">·</span>
            <span className="text-amber-300">RMB</span>
            <span>Aim</span>
            <span className="text-slate-600">·</span>
            <span className="text-emerald-400">B</span>
            <span>Bag</span>
            <span className="text-slate-600">·</span>
            <span className="text-emerald-400">P</span>
            <span>Phone</span>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCameraMode();
            }}
            className={`flex items-center justify-center gap-1 rounded font-mono font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isMobileMode ? 'min-h-[38px] min-w-[38px] px-2' : 'px-2 py-0.5 text-[11px]'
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
              isMobileMode ? 'min-h-[38px] min-w-[38px] px-2' : 'px-2 py-0.5 text-[11px]'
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
              isMobileMode ? 'min-h-[38px] min-w-[38px] px-2' : 'px-2 py-0.5 text-[11px]'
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
              className="hidden sm:block w-[300px] sm:w-[348px] max-w-full px-3.5 py-2.5 rounded-lg border border-slate-800 bg-[#10141c]/95 shadow-lg space-y-1"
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
              className="hidden sm:block w-[300px] sm:w-[348px] max-w-full rounded-lg border border-slate-700/90 bg-[#10141c]/95 shadow-lg overflow-hidden"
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

      {/* Toast + Nearby Prompt Corridor */}
      {isMobileMode ? (
        <>
          <div className="fixed bottom-[104px] left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 pointer-events-none max-w-[52vw]">
            <AnimatePresence>
              {toastMessage && (
                <motion.div
                  key={toastMessage}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.16, ease: PS1_EASE }}
                  className="px-3 py-1 rounded-md border border-slate-700 bg-[#10141c]/95 text-[11px] text-slate-100 shadow-lg max-w-full truncate"
                >
                  {toastMessage}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Left-Thumb Floating Virtual Analog Joystick */}
          <div className="fixed bottom-2.5 left-2.5 z-20 pb-safe flex flex-col items-start gap-1">
            <MobileJoystick
              onMove={onVirtualMove}
              onSprintChange={onTouchSprintChange}
            />
          </div>

          {/* Right-Thumb Action Hub & Primary Buttons (tuned for mobile horizontal play) */}
          <div className="fixed bottom-2 right-2.5 z-20 pb-safe flex flex-col items-end gap-1 max-w-[68vw]">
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
                  className={`min-h-[40px] max-w-full px-3 py-1.5 rounded-xl border-2 shadow-2xl flex items-center gap-2 active:scale-[0.97] transition-transform ${
                    nearbyPrompt.inReach === false
                      ? 'border-amber-500/85 bg-[#1a150b]/95'
                      : 'border-emerald-400/90 bg-[#0d1f18]/95'
                  }`}
                >
                  <span
                    className={`px-1.5 py-0.5 rounded font-mono font-bold text-[11px] whitespace-nowrap shrink-0 ${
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
                    <div className="text-[11px] font-semibold text-white truncate">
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
                <div className="flex items-center gap-1.5 flex-wrap justify-end">
                  {onToggleLayoutMode && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onToggleLayoutMode();
                      }}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap transition-colors ${
                        interiorLayoutMode
                          ? 'border-emerald-400 bg-emerald-600 text-white shadow-lg'
                          : 'border-slate-700 bg-[#10141c]/95 text-emerald-300'
                      }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
                      <span>{interiorLayoutMode ? 'Done' : 'Layout'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onCycleSeed();
                    }}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-700 bg-[#10141c]/95 text-[11px] font-medium text-slate-100 flex items-center gap-1.5 max-w-[165px]"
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
                    className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-700 bg-[#10141c]/95 text-[10px] font-mono text-slate-300 whitespace-nowrap"
                  >
                    {mobileToolsOpen ? 'Tools ▼' : 'Tools ▲'}
                  </button>
                </div>

                {interiorLayoutMode ? (
                  <div className="p-1.5 rounded-xl border border-emerald-500/60 bg-[#0d1614]/95 shadow-2xl flex flex-col gap-1.5 max-w-full">
                    <div className="flex flex-wrap justify-end gap-1">
                      {layoutItems.map((it) => (
                        <button
                          key={it.id}
                          type="button"
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onSelectLayoutItem?.(it.id);
                          }}
                          className={`min-h-[30px] px-2 py-0.5 rounded text-[10px] font-medium whitespace-nowrap ${
                            selectedLayoutItem === it.id
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {it.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center justify-end gap-1 flex-wrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onRotateLayoutItem?.();
                        }}
                        className="min-h-[32px] px-2 py-0.5 rounded bg-amber-600/90 text-white text-[10px] font-semibold flex items-center gap-1"
                      >
                        <RotateCw className="w-3 h-3" />
                        <span>{selectedLayoutRot * 90}°</span>
                      </button>
                      {(
                        [
                          ['←', -1, 0],
                          ['↑', 0, -1],
                          ['↓', 0, 1],
                          ['→', 1, 0],
                        ] as const
                      ).map(([arrow, dx, dz]) => (
                        <button
                          key={`mob-nudge-${arrow}`}
                          type="button"
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onNudgeLayoutItem?.(dx, dz);
                          }}
                          className="min-w-[30px] min-h-[32px] rounded bg-slate-800 text-slate-200 text-xs font-mono"
                        >
                          {arrow}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onResetLayout?.();
                        }}
                        className="min-h-[32px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  mobileToolsOpen && (
                    <div className="p-1 rounded-xl border border-slate-800 bg-[#10141c]/95 shadow-xl flex flex-wrap justify-end gap-1 max-w-full">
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
                            className={`min-h-[32px] px-2 py-0.5 rounded-md text-[10px] font-medium flex items-center justify-center gap-1 whitespace-nowrap ${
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
                  )
                )}
              </div>
            )}

            <div className="flex items-center justify-end flex-wrap gap-1.5">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onJump();
                }}
                className="min-h-[40px] px-2.5 py-1.5 rounded-xl border border-emerald-500/60 bg-emerald-950/90 active:bg-emerald-800 active:scale-[0.97] text-emerald-200 font-mono font-bold text-[11px] shadow-xl flex items-center gap-1 whitespace-nowrap"
                aria-label="Jump"
              >
                <ArrowUp className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                <span>JUMP</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onCycleWeapon(1);
                }}
                className="min-h-[40px] px-2.5 py-1.5 rounded-xl border border-slate-700 bg-[#10141c]/95 active:bg-slate-800 text-slate-200 font-mono text-[11px] shadow-xl flex items-center gap-1 whitespace-nowrap"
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
                  className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border font-mono font-bold text-[11px] shadow-xl flex items-center gap-1 whitespace-nowrap transition-colors ${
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
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl border font-mono font-bold text-[11px] shadow-2xl flex items-center gap-1.5 whitespace-nowrap transition-transform ${
                  equippedWeapon
                    ? equippedEmpty
                      ? 'border-amber-500/70 bg-amber-950/90 text-amber-200'
                      : 'border-rose-400/70 bg-rose-600/95 active:bg-rose-500 active:scale-[0.97] text-white'
                    : 'border-slate-700 bg-slate-800/90 text-slate-400'
                }`}
                aria-label={equippedWeapon ? `Fire ${equippedWeapon.name}` : 'Draw sidearm first'}
              >
                <Crosshair className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {equippedWeapon
                    ? equippedEmpty
                      ? '0 ROUNDS'
                      : `SHOOT (${equippedRounds})`
                    : 'UNARMED'}
                </span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 px-2 py-1 rounded-xl border border-slate-800 bg-[#10141c]/95 shadow-2xl">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleSpeed();
                }}
                className={`min-h-[36px] min-w-[40px] px-2 py-1 rounded-lg text-[11px] font-mono font-semibold flex items-center justify-center gap-1 whitespace-nowrap ${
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
                className={`min-h-[36px] min-w-[40px] px-2 py-1 rounded-lg text-[11px] font-mono font-semibold flex items-center justify-center gap-1 whitespace-nowrap ${
                  equippedWeapon
                    ? 'bg-amber-900/80 border border-amber-600 text-amber-100'
                    : 'bg-slate-800 text-slate-200'
                }`}
              >
                <Backpack className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                <span>
                  {backpack.ownedWeapons.length}w · {backpack.totalRounds}r
                </span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenPhone();
                }}
                className="relative min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-600 active:bg-emerald-500 text-white flex items-center gap-1 whitespace-nowrap"
              >
                <Smartphone className="w-3.5 h-3.5 shrink-0" />
                Phone
                {danteUnread && (
                  <span
                    className="w-2 h-2 rounded-full bg-amber-300 animate-pulse ring-2 ring-emerald-950 shrink-0"
                    title="New message from Dante"
                  />
                )}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onQuickSave();
                }}
                className="min-h-[36px] min-w-[38px] px-2 py-1 rounded-lg text-[11px] font-medium bg-[#345D9D] active:bg-[#3f6eb8] text-white flex items-center justify-center gap-1 whitespace-nowrap"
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
            className="fixed bottom-3 right-3 sm:bottom-4 sm:right-4 z-20 flex flex-col items-end w-[336px] max-w-[calc(100vw-1.5rem)]"
          >
            <div className="flex items-end gap-1.5 flex-wrap justify-end w-full">
              {state.activeZone === 'interior' && onToggleLayoutMode && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleLayoutMode();
                  }}
                  className={`px-2.5 py-1 border text-[11px] font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    interiorLayoutMode
                      ? 'border-emerald-400 bg-emerald-600 hover:bg-emerald-500 text-white'
                      : 'border-slate-700 bg-[#10141c]/95 hover:bg-[#18202c] text-emerald-300'
                  } ${hudCollapsed ? 'rounded-md shadow-lg' : 'rounded-t-md border-b-0'}`}
                  title="Customize Grow Room Floorplan (L)"
                >
                  <LayoutGrid className="w-3 h-3 shrink-0" />
                  <span>{interiorLayoutMode ? 'Done Layout (L)' : 'Layout (L)'}</span>
                </button>
              )}

              {state.activeZone === 'interior' && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onCycleSeed();
                  }}
                  className={`px-2.5 py-1 border border-slate-700 bg-[#10141c]/95 hover:bg-[#18202c] text-[11px] font-medium text-slate-100 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    hudCollapsed ? 'rounded-md shadow-lg' : 'rounded-t-md border-b-0'
                  }`}
                  title="Switch active seed strain (works anytime inside grow room)"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-[2px] border border-white/25 shrink-0"
                    style={{ backgroundColor: activeStrain.colorHex }}
                  />
                  <span className="truncate max-w-[136px]">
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
                className={`px-2.5 py-1 border border-slate-800 bg-[#10141c]/95 text-[11px] font-medium text-slate-400 hover:text-slate-100 flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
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
                  className="w-full p-2 rounded-xl rounded-tr-none border border-slate-800 bg-[#10141c]/95 shadow-2xl flex flex-col gap-1.5 overflow-hidden"
                >
                  {state.activeZone === 'interior' && interiorLayoutMode && (
                    <div className="p-2 rounded-lg border border-emerald-500/40 bg-[#0d1915] space-y-1.5 w-full">
                      <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                        <span className="text-emerald-300 font-semibold uppercase tracking-wider flex items-center gap-1">
                          <LayoutGrid className="w-3 h-3" />
                          Room Layout Mode
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onResetLayout?.();
                          }}
                          className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center gap-1"
                        >
                          <RotateCcw className="w-2.5 h-2.5" />
                          <span>Reset</span>
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1">
                        {layoutItems.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={(e) => {
                              e.currentTarget.blur();
                              onSelectLayoutItem?.(item.id);
                            }}
                            className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${
                              selectedLayoutItem === item.id
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300'
                            }`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center justify-between gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onRotateLayoutItem?.();
                          }}
                          className="px-2 py-1 rounded bg-amber-600/90 hover:bg-amber-500 text-white text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap"
                          title="Rotate Selected Station 90° (R)"
                        >
                          <RotateCw className="w-3 h-3" />
                          <span>Rotate 90° [R] ({selectedLayoutRot * 90}°)</span>
                        </button>
                        <div className="flex items-center gap-0.5">
                          {(
                            [
                              ['←', -1, 0],
                              ['↑', 0, -1],
                              ['↓', 0, 1],
                              ['→', 1, 0],
                            ] as const
                          ).map(([arrow, dx, dz]) => (
                            <button
                              key={`desk-nudge-${arrow}`}
                              type="button"
                              onClick={(e) => {
                                e.currentTarget.blur();
                                onNudgeLayoutItem?.(dx, dz);
                              }}
                              className="w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-mono"
                              title="Nudge 0.5m"
                            >
                              {arrow}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Click a station or floor tile to snap-move (0.5m). Right-drag to look.
                      </div>
                    </div>
                  )}

                  {state.activeZone === 'interior' && !interiorLayoutMode && (
                    <div className="grid grid-cols-3 gap-1 pb-1.5 border-b border-slate-800/80 w-full">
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
                            className={`px-1.5 py-1 rounded text-[10px] font-medium flex items-center justify-center gap-1 whitespace-nowrap transition-colors ${
                              state.selectedTool === t.id
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-800/60 text-slate-300 hover:bg-slate-800'
                            }`}
                          >
                            <Icon className="w-2.5 h-2.5 shrink-0" />
                            <span className="truncate">{t.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Row 1: Directional Walkpad + Active Seed Cultivar */}
                  <div className="flex items-center gap-1.5 w-full min-w-0">
                    <div className="flex items-center gap-0.5 pr-1.5 border-r border-slate-800 select-none shrink-0">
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
                          className="w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 active:bg-emerald-600 text-[11px] font-mono text-slate-200 flex items-center justify-center"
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
                      className="flex-1 min-w-0 px-2 py-1 text-[10px] bg-[#171c26] border border-slate-700 rounded text-slate-200 focus:outline-none truncate"
                      title="Active Seed Cultivar"
                    >
                      {(Object.keys(STRAINS) as StrainId[]).map((sid) => (
                        <option key={sid} value={sid}>
                          {STRAINS[sid].name} ({state.inventory.seeds[sid] || 0})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Row 2: Combat & System Actions (cleanly wrapped inside container bounds) */}
                  <div className="flex items-center justify-end flex-wrap gap-1 w-full">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onCycleWeapon(1);
                      }}
                      className="px-2 py-1 rounded text-[10px] font-mono bg-slate-800 hover:bg-slate-700 text-amber-300 flex items-center gap-1 whitespace-nowrap"
                      title="Cycle Holstered / Sidearms (Scroll Wheel or Q)"
                    >
                      <Repeat className="w-2.5 h-2.5 shrink-0" />
                      <span>{equippedWeapon ? equippedWeapon.name.split(' ')[0] : 'Holster'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onFireWeapon();
                      }}
                      className={`px-2 py-1 rounded text-[10px] font-mono font-semibold flex items-center gap-1 whitespace-nowrap ${
                        equippedWeapon
                          ? equippedEmpty
                            ? 'bg-amber-900/90 text-amber-200'
                            : 'bg-rose-700 hover:bg-rose-600 text-white'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                      title={equippedWeapon ? `Fire ${equippedWeapon.name} (Click / F)` : 'Scroll to Draw Sidearm'}
                    >
                      <Crosshair className="w-2.5 h-2.5 shrink-0" />
                      <span>
                        {equippedWeapon
                          ? equippedEmpty
                            ? 'Empty'
                            : `Fire (${equippedRounds})`
                          : 'Unarmed'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onToggleSpeed();
                      }}
                      className={`px-2 py-1 rounded text-[10px] font-mono font-semibold flex items-center gap-1 whitespace-nowrap ${
                        state.simSpeed === 2
                          ? 'bg-amber-600 text-white'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                      }`}
                      title="Simulation Speed"
                    >
                      <FastForward className="w-2.5 h-2.5 shrink-0" />
                      <span>{state.simSpeed}x</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onOpenBag();
                      }}
                      className="px-2 py-1 rounded text-[10px] font-mono font-medium bg-slate-800 hover:bg-slate-700 text-emerald-300 flex items-center gap-1 whitespace-nowrap"
                      title="Open Tactical Backpack (B)"
                    >
                      <Backpack className="w-2.5 h-2.5 shrink-0" />
                      <span>
                        {backpack.ownedWeapons.length}w · {backpack.totalRounds}r
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onOpenPhone();
                      }}
                      className="relative px-2 py-1 rounded text-[10px] font-semibold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1 whitespace-nowrap"
                      title={danteUnread ? 'Open Smartphone (P) — New Message from Dante' : 'Open Smartphone (P)'}
                    >
                      <Smartphone className="w-2.5 h-2.5 shrink-0" />
                      <span>Phone</span>
                      {danteUnread && (
                        <span className="w-2 h-2 rounded-full bg-amber-300 animate-pulse shrink-0" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onQuickSave();
                      }}
                      className="px-2 py-1 rounded text-[10px] font-medium bg-[#345D9D] hover:bg-[#3f6eb8] text-white flex items-center gap-1 whitespace-nowrap"
                      title="Quick Save Checkpoint"
                    >
                      <Save className="w-2.5 h-2.5 shrink-0" />
                      <span>Save</span>
                    </button>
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
