import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Building2,
  ChevronDown,
  ChevronUp,
  Compass,
  Cpu,
  Crosshair,
  HeartPulse,
  Landmark,
  Map as MapIcon,
  Navigation,
  Shield,
  Store,
  UserCheck,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ArmsBadgeIcon, ArmsCrosshairGlyph } from './ArmsMarkerIcon';
import { PotLeafGlyph, PotLeafIcon } from './PotLeafIcon';
import {
  BUILDING_RENOVATIONS,
  CITY_BUSINESSES,
  CITY_UPGRADES,
  DISTRIBUTORS,
  FACILITY_ORDER,
  FACILITY_TIERS,
  GROW_PROPERTIES,
  GROW_PROPERTY_ORDER,
  TASHA_MINING_TIERS,
} from '../data/catalog';
import {
  ARMS_DEALER_SPOT,
  BUILDING_RENOVATION_SPOTS,
  CITY_BOUNDS,
  CITY_BUILDINGS,
  CITY_BUSINESS_SPOTS,
  CITY_SECTORS,
  CITY_STREETS,
  CIVIC_LOT_SPOTS,
  CIVIC_SLUM_LOTS,
  DISTRIBUTOR_SPOTS,
  DOCTOR_HASH_SPOT,
  FACILITY_PORTALS,
  TASHA_MINING_SPOT,
  TASHA_ROOF_RIG_SPOT,
} from '../data/cityMap';
import { getVenueById } from '../data/venues';
import {
  getBusinessUnlockTier,
  getEffectiveBuildingLevel,
  isBusinessUnlockedByGrowth,
} from '../state/cityMetrics';
import { getHighestUnlockedTierIndex } from '../state/gameReducer';
import { GameState, GrowPropertyId, MapWaypoint, RadarSnapshot } from '../types/game';
import { BuildingModalTarget } from './BuildingUpgradeModal';

interface CityMapModalProps {
  open: boolean;
  onClose: () => void;
  state: GameState;
  radar: RadarSnapshot;
  waypoint: MapWaypoint | null;
  onSetWaypoint: (wp: MapWaypoint | null) => void;
  onInspectTarget: (target: BuildingModalTarget) => void;
  onOpenAlly?: (ally: 'doctor_hash' | 'tasha_mining') => void;
}

type MapFilter = 'all' | 'ops' | 'allies' | 'businesses' | 'arms' | 'civic' | 'buildings' | 'buyers';

// Crisp inline SVG path constants in centered -4.5..4.5 local marker coordinates
const SHOP_SYMBOL_PATH =
  'M -3.2 -1.1 L 3.2 -1.1 L 3.6 3.4 L -3.6 3.4 Z M -1.6 -1.1 L -1.6 -2.5 C -1.6 -3.3 1.6 -3.3 1.6 -2.5 L 1.6 -1.1';
const CIVIC_SYMBOL_PATH =
  'M 0 -3.8 L -4.1 -1.3 L 4.1 -1.3 Z M -3.3 -0.7 L -2.0 -0.7 L -2.0 2.3 L -3.3 2.3 Z M -0.65 -0.7 L 0.65 -0.7 L 0.65 2.3 L -0.65 2.3 Z M 2.0 -0.7 L 3.3 -0.7 L 3.3 2.3 L 2.0 2.3 Z M -4.1 2.7 L 4.1 2.7 L 4.1 3.7 L -4.1 3.7 Z';
const BUILDING_SYMBOL_PATH =
  'M 0 -3.7 L 3.9 -0.3 L 2.7 -0.3 L 2.7 3.4 L -2.7 3.4 L -2.7 -0.3 L -3.9 -0.3 Z';
const BUYER_SYMBOL_PATH =
  'M -3.6 -1.3 L 3.6 -1.3 L 3.6 3.2 L -3.6 3.2 Z M -1.5 -1.3 L -1.5 -2.8 L 1.5 -2.8 L 1.5 -1.3';

interface MapPoi {
  key: string;
  category: Exclude<MapFilter, 'all'>;
  title: string;
  subtitle: string;
  status: string;
  statusTone: 'emerald' | 'sky' | 'amber' | 'slate' | 'rose';
  x: number;
  z: number;
  isRooftop?: boolean;
  allyTarget?: 'doctor_hash' | 'tasha_mining';
  inspectTarget?: BuildingModalTarget;
}

const PS1_EASE = [0.16, 1, 0.3, 1] as const;
const ZOOM_LEVELS = [1, 1.6, 2.4] as const;

export const CityMapModal: React.FC<CityMapModalProps> = ({
  open,
  onClose,
  state,
  radar,
  waypoint,
  onSetWaypoint,
  onInspectTarget,
  onOpenAlly,
}) => {
  const [filter, setFilter] = useState<MapFilter>('all');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [zoomIdx, setZoomIdx] = useState<number>(0);
  const [viewOrigin, setViewOrigin] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startClientX: number;
    startClientY: number;
    startOriginX: number;
    startOriginY: number;
    movedPx: number;
  }>({
    active: false,
    pointerId: null,
    startClientX: 0,
    startClientY: 0,
    startOriginX: 0,
    startOriginY: 0,
    movedPx: 0,
  });

  const svgW = 650;
  const svgH = 520; // Matches 100 x 80 world span (-50..50, -40..40)
  const minWX = CITY_BOUNDS.minX - 2;
  const maxWX = CITY_BOUNDS.maxX + 2;
  const minWZ = CITY_BOUNDS.minZ - 2;
  const maxWZ = CITY_BOUNDS.maxZ + 2;
  const worldW = maxWX - minWX;
  const worldH = maxWZ - minWZ;
  const toX = useCallback((v: number) => ((v - minWX) / worldW) * svgW, [minWX, worldW]);
  const toY = useCallback((v: number) => ((v - minWZ) / worldH) * svgH, [minWZ, worldH]);
  const toWorldX = useCallback((px: number) => (px / svgW) * worldW + minWX, [minWX, worldW]);
  const toWorldZ = useCallback((py: number) => (py / svgH) * worldH + minWZ, [minWZ, worldH]);

  const focusedSiteId = state.activeSiteId;
  const focusedPortal = focusedSiteId ? FACILITY_PORTALS[focusedSiteId] : null;
  const highestTierIdx = getHighestUnlockedTierIndex(state);
  const activeVenue =
    radar.zone === 'venue' && state.activeVenueId
      ? getVenueById(state.activeVenueId)
      : undefined;
  const playerX =
    radar.zone === 'city'
      ? radar.playerX
      : activeVenue
      ? activeVenue.doorX
      : focusedPortal?.x ?? state.cityPos.x;
  const playerZ =
    radar.zone === 'city'
      ? radar.playerZ
      : activeVenue
      ? activeVenue.doorZ
      : focusedPortal?.z ?? state.cityPos.z;

  const zoom = ZOOM_LEVELS[zoomIdx] || 1;
  const vbW = svgW / zoom;
  const vbH = svgH / zoom;

  const clampOrigin = useCallback(
    (ox: number, oy: number, w: number, h: number) => ({
      x: Math.max(0, Math.min(svgW - w, ox)),
      y: Math.max(0, Math.min(svgH - h, oy)),
    }),
    []
  );

  const centerOnSvgPoint = useCallback(
    (cx: number, cy: number, nextZoomIdx = zoomIdx) => {
      const z = ZOOM_LEVELS[nextZoomIdx] || 1;
      const nextW = svgW / z;
      const nextH = svgH / z;
      setZoomIdx(nextZoomIdx);
      setViewOrigin(clampOrigin(cx - nextW / 2, cy - nextH / 2, nextW, nextH));
    },
    [clampOrigin, zoomIdx]
  );

  const centerOnPlayer = useCallback(
    (nextZoomIdx = zoomIdx) => {
      centerOnSvgPoint(toX(playerX), toY(playerZ), nextZoomIdx);
    },
    [centerOnSvgPoint, playerX, playerZ, toX, toY, zoomIdx]
  );

  // On narrow/mobile screens default to 1.6x centered on player when opening
  useEffect(() => {
    if (!open) return;
    setMobileSheetOpen(false);
    const isNarrow = typeof window !== 'undefined' && window.innerWidth < 768;
    const defaultZoomIdx = isNarrow ? 1 : 0;
    const z = ZOOM_LEVELS[defaultZoomIdx];
    const nextW = svgW / z;
    const nextH = svgH / z;
    setZoomIdx(defaultZoomIdx);
    setViewOrigin(
      clampOrigin(toX(playerX) - nextW / 2, toY(playerZ) - nextH / 2, nextW, nextH)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const pois = useMemo<MapPoi[]>(() => {
    const list: MapPoi[] = [];

    for (const pid of GROW_PROPERTY_ORDER) {
      const portal = FACILITY_PORTALS[pid];
      const prop = GROW_PROPERTIES[pid];
      const unlocked = Boolean(state.sites?.[pid]?.unlocked);
      const isActive = pid === focusedSiteId;
      list.push({
        key: `op:${pid}`,
        category: 'ops',
        title: prop.name,
        subtitle: `${prop.kindLabel} · ${prop.maxGrowSlots} bays · ${prop.maxEmployees} crew · ${prop.baseStealth}% stealth`,
        status: isActive
          ? 'Focused Site'
          : unlocked
          ? 'Unlocked Op'
          : prop.depositLTC <= 0
          ? 'Free Starter (0 Ł)'
          : `Lease ${prop.depositLTC.toFixed(2)} Ł`,
        statusTone: unlocked ? 'emerald' : 'slate',
        x: portal.x,
        z: portal.z,
      });
    }

    for (const spot of CITY_BUSINESS_SPOTS) {
      const def = CITY_BUSINESSES.find((b) => b.id === spot.businessId);
      if (!def) continue;
      const lvl = state.ownedBusinesses?.[spot.businessId]?.level ?? 0;
      const unlocked = isBusinessUnlockedByGrowth(state, spot.businessId);
      const reqTier = getBusinessUnlockTier(spot.businessId);
      const isLocalGrant = def.ownershipModel === 'local_grant';
      list.push({
        key: `biz:${spot.businessId}`,
        category: 'businesses',
        title: def.isRooftop ? `${def.name} (Roof)` : def.name,
        subtitle: `${def.category} · +${def.dailyNetProfitLTC[Math.max(0, lvl - 1)].toFixed(2)} Ł/d`,
        status:
          lvl > 0
            ? isLocalGrant
              ? `Grant Lv.${lvl}/3`
              : `Owned Lv.${lvl}/3`
            : unlocked
            ? isLocalGrant
              ? `Grant ${def.buyCostLTC.toFixed(2)} Ł`
              : `Buy ${def.buyCostLTC.toFixed(2)} Ł`
            : `Unlocks Tier ${reqTier}`,
        statusTone: lvl > 0 ? 'emerald' : unlocked ? (def.isRooftop ? 'amber' : 'sky') : 'slate',
        x: spot.x,
        z: spot.z,
        isRooftop: Boolean(def.isRooftop),
        inspectTarget: { kind: 'business', id: spot.businessId },
      });
    }

    for (const lot of CIVIC_SLUM_LOTS) {
      const def = CITY_UPGRADES.find((u) => u.id === lot.upgradeId);
      const spot = CIVIC_LOT_SPOTS.find((s) => s.upgradeId === lot.upgradeId);
      if (!def) continue;
      const lvl =
        state.civicLevels?.[lot.upgradeId] ?? (state.cityUpgrades?.[lot.upgradeId] ? 1 : 0);
      const built = lvl > 0;
      const nextCost = lvl === 0 ? def.costLTC : lvl < 3 ? def.upgradeCosts[lvl - 1] : 0;
      list.push({
        key: `civic:${lot.upgradeId}`,
        category: 'civic',
        title: built ? def.name : lot.slumName,
        subtitle: built
          ? `Lv.${lvl}/3 · ${def.levelPerks[Math.min(2, lvl - 1)]}`
          : `Rebuild into ${def.name}`,
        status:
          lvl >= 3
            ? 'Max Lv.3'
            : built
            ? `Lv.${lvl}/3 (Next ${nextCost.toFixed(2)} Ł)`
            : `Fund ${nextCost.toFixed(2)} Ł`,
        statusTone: built ? 'emerald' : 'amber',
        x: spot?.x ?? lot.x,
        z: spot?.z ?? lot.z,
        inspectTarget: { kind: 'civic', id: lot.upgradeId },
      });
    }

    for (const spot of BUILDING_RENOVATION_SPOTS) {
      const def = BUILDING_RENOVATIONS.find((b) => b.buildingId === spot.buildingId);
      if (!def) continue;
      const lvl = state.buildingUpgrades?.[spot.buildingId] ?? 0;
      const nextCost = lvl >= 3 ? 0 : def.upgradeCosts[lvl];
      list.push({
        key: `bldg:${spot.buildingId}`,
        category: 'buildings',
        title: def.name,
        subtitle: def.subtitle,
        status:
          lvl >= 3
            ? 'Renovated Lv.3'
            : lvl > 0
            ? `Lv.${lvl}/3 (Next ${nextCost.toFixed(2)} Ł)`
            : `Renovate ${nextCost.toFixed(2)} Ł`,
        statusTone: lvl > 0 ? 'emerald' : 'slate',
        x: spot.x,
        z: spot.z,
        inspectTarget: { kind: 'building', id: spot.buildingId },
      });
    }

    for (const spot of DISTRIBUTOR_SPOTS) {
      const dist = DISTRIBUTORS.find((d) => d.id === spot.distributorId);
      if (!dist) continue;
      const unlocked = FACILITY_ORDER.indexOf(dist.tierRequired) <= highestTierIdx;
      list.push({
        key: `buyer:${spot.distributorId}`,
        category: 'buyers',
        title: dist.name,
        subtitle: `${spot.spotName} · Prefers ${dist.preferredProduct}`,
        status: unlocked
          ? `Direct P2P (${dist.payoutMultiplier.toFixed(2)}x)`
          : `Needs ${FACILITY_TIERS[dist.tierRequired].name}`,
        statusTone: unlocked ? 'amber' : 'slate',
        x: spot.x,
        z: spot.z,
      });
    }

    const dhDone = state.doctorHash?.contractsCompleted ?? 0;
    const dhFree = Boolean(state.doctorHash?.freeClinicUnlocked);
    list.push({
      key: 'ally:doctor_hash',
      category: 'allies',
      title: DOCTOR_HASH_SPOT.name,
      subtitle: `${DOCTOR_HASH_SPOT.title} · Discounted Medical Contracts`,
      status: dhFree ? `Free Clinic (${dhDone} filled)` : `Contracts (${dhDone}/3 Free Care)`,
      statusTone: 'emerald',
      x: DOCTOR_HASH_SPOT.x,
      z: DOCTOR_HASH_SPOT.z,
      allyTarget: 'doctor_hash',
    });

    const tTier = state.tashaMining?.tier ?? 0;
    const tDef = tTier > 0 ? TASHA_MINING_TIERS.find((t) => t.tier === tTier) : null;
    list.push({
      key: 'ally:tasha_mining',
      category: 'allies',
      title: `${TASHA_MINING_SPOT.name} · LTC Mining Co-Op`,
      subtitle: `${TASHA_MINING_SPOT.title} · Roof Rig on Foundry Press`,
      status: tDef ? `Tier ${tTier}/4 (${tDef.hashRateMHs} MH/s)` : 'Launch Co-Op Mining',
      statusTone: 'sky',
      x: TASHA_MINING_SPOT.x,
      z: TASHA_MINING_SPOT.z,
      allyTarget: 'tasha_mining',
    });

    if (tTier > 0) {
      list.push({
        key: 'ally:tasha_roof',
        category: 'allies',
        title: 'Foundry Press Roof Mining Array',
        subtitle: `Tasha Co-Op Tier ${tTier} (${tDef?.dailyPayoutLTC.toFixed(2) ?? '0.00'} Ł/d)`,
        status: 'Walk Stairs to Roof',
        statusTone: 'sky',
        x: TASHA_ROOF_RIG_SPOT.x,
        z: TASHA_ROOF_RIG_SPOT.z,
        isRooftop: true,
        allyTarget: 'tasha_mining',
      });
    }

    list.push({
      key: `arms:${ARMS_DEALER_SPOT.id}`,
      category: 'arms',
      title: ARMS_DEALER_SPOT.shopName,
      subtitle: `${ARMS_DEALER_SPOT.dealerName} · Alley Container Armory`,
      status: 'Firearms & Ammo',
      statusTone: 'rose',
      x: ARMS_DEALER_SPOT.interactX,
      z: ARMS_DEALER_SPOT.interactZ,
    });

    return list;
  }, [state, highestTierIdx, focusedSiteId]);

  const visiblePois = useMemo(
    () => (filter === 'all' ? pois : pois.filter((p) => p.category === filter)),
    [pois, filter]
  );

  const selectedPoi = useMemo(
    () => pois.find((p) => p.key === selectedKey) || null,
    [pois, selectedKey]
  );

  const curDayFloat = state.day + state.dayProgress / 100;
  const waypointDist = waypoint
    ? Math.hypot(waypoint.x - playerX, waypoint.z - playerZ)
    : 0;

  const clampedOrigin = clampOrigin(viewOrigin.x, viewOrigin.y, vbW, vbH);

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startOriginX: clampedOrigin.x,
      startOriginY: clampedOrigin.y,
      movedPx: 0,
    };
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;
    drag.movedPx = Math.max(drag.movedPx, Math.hypot(dx, dy));
    if (drag.movedPx > 4 && zoom > 1) {
      const nextX = drag.startOriginX - (dx / Math.max(1, rect.width)) * vbW;
      const nextY = drag.startOriginY - (dy / Math.max(1, rect.height)) * vbH;
      setViewOrigin(clampOrigin(nextX, nextY, vbW, vbH));
    }
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    drag.active = false;
    drag.pointerId = null;
  };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (dragRef.current.movedPx > 7) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickPxX = clampedOrigin.x + ((e.clientX - rect.left) / rect.width) * vbW;
    const clickPxY = clampedOrigin.y + ((e.clientY - rect.top) / rect.height) * vbH;
    const wx = Math.max(
      CITY_BOUNDS.minX + 1,
      Math.min(CITY_BOUNDS.maxX - 1, +toWorldX(clickPxX).toFixed(1))
    );
    const wz = Math.max(
      CITY_BOUNDS.minZ + 1,
      Math.min(CITY_BOUNDS.maxZ - 1, +toWorldZ(clickPxY).toFixed(1))
    );
    setSelectedKey(null);
    onSetWaypoint({
      x: wx,
      z: wz,
      label: `GPS Pin (${wx.toFixed(0)}, ${wz.toFixed(0)})`,
      color: '#f59e0b',
    });
  };

  const handleStepZoom = (dir: 1 | -1) => {
    const nextIdx = Math.max(0, Math.min(ZOOM_LEVELS.length - 1, zoomIdx + dir));
    if (nextIdx === zoomIdx) return;
    const centerSvgX = clampedOrigin.x + vbW / 2;
    const centerSvgY = clampedOrigin.y + vbH / 2;
    centerOnSvgPoint(centerSvgX, centerSvgY, nextIdx);
  };

  const handleWheelZoom = (e: React.WheelEvent<SVGSVGElement>) => {
    if (Math.abs(e.deltaY) < 4) return;
    handleStepZoom(e.deltaY < 0 ? 1 : -1);
  };

  const selectPoiAndFocus = (poi: MapPoi, fromDirectory = false) => {
    setSelectedKey(poi.key);
    if (zoom > 1) {
      centerOnSvgPoint(toX(poi.x), toY(poi.z), zoomIdx);
    }
    if (fromDirectory) {
      setMobileSheetOpen(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="dds-city-map-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-1.5 sm:p-4"
        >
          <motion.div
            key="dds-city-map-panel"
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.18, ease: PS1_EASE }}
            className="w-full max-w-5xl h-[96dvh] sm:h-[90vh] max-h-[840px] rounded-xl border border-slate-700 bg-[#0d1118] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header Bar */}
            <div className="px-3 sm:px-4 py-2 sm:py-3 border-b border-slate-800 bg-[#131822] flex items-center justify-between gap-2 flex-wrap shrink-0">
              <div className="min-w-0 flex items-center gap-2.5">
                <div className="w-8 h-8 rounded bg-emerald-950/80 border border-emerald-700/70 flex items-center justify-center shrink-0">
                  <MapIcon className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-display font-bold text-slate-100 truncate">
                    District Tactical Map
                  </h2>
                  <p className="text-[11px] text-slate-400 truncate hidden sm:block">
                    Drag to pan when zoomed · Tap markers to inspect · Tap roads for GPS pin
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 w-full lg:w-auto justify-between lg:justify-end">
                <div className="flex items-center gap-1 bg-[#0b0e14] p-1 rounded-lg border border-slate-800 overflow-x-auto max-w-full os-scroll">
                  {(
                    [
                      ['all', 'All'],
                      ['ops', 'Grow Ops'],
                      ['allies', 'Allies'],
                      ['businesses', 'Shops & Roofs'],
                      ['arms', 'Arms'],
                      ['civic', 'Civic'],
                      ['buildings', 'Buildings'],
                      ['buyers', 'Buyers'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setFilter(id)}
                      className={`min-h-[34px] sm:min-h-[30px] px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
                        filter === id
                          ? 'bg-[#345D9D] text-white'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] min-w-[44px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono flex items-center justify-center gap-1.5 shrink-0"
                  aria-label="Close Map"
                >
                  <X className="w-4 h-4" />
                  <span className="hidden sm:inline">Close [M]</span>
                </button>
              </div>
            </div>

            {/* Map Canvas + Desktop Sidebar / Mobile Collapsible Bottom Sheet */}
            <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden relative">
              {/* Interactive Tactical Grid */}
              <div className="flex-1 min-h-0 bg-[#090c12] p-1.5 sm:p-3 flex items-center justify-center relative overflow-hidden">
                <svg
                  ref={svgRef}
                  viewBox={`${clampedOrigin.x} ${clampedOrigin.y} ${vbW} ${vbH}`}
                  onPointerDown={handleSvgPointerDown}
                  onPointerMove={handleSvgPointerMove}
                  onPointerUp={handleSvgPointerUp}
                  onPointerCancel={handleSvgPointerUp}
                  onWheel={handleWheelZoom}
                  onClick={handleSvgClick}
                  className="w-full h-full max-w-[740px] max-h-full rounded-lg border border-slate-800 bg-[#121722] cursor-crosshair shadow-inner select-none touch-none"
                >
                  <defs>
                    <pattern
                      id="dds-grid"
                      width={svgW / 14}
                      height={svgH / 11}
                      patternUnits="userSpaceOnUse"
                    >
                      <path
                        d={`M ${svgW / 14} 0 L 0 0 0 ${svgH / 11}`}
                        fill="none"
                        stroke="#1e293b"
                        strokeWidth="0.6"
                      />
                    </pattern>
                  </defs>

                  <rect x={0} y={0} width={svgW} height={svgH} fill="url(#dds-grid)" />

                  {/* 6 District Sector Blocks */}
                  {CITY_SECTORS.map((sec) => {
                    const x = toX(sec.minX);
                    const y = toY(sec.minZ);
                    const w = toX(sec.maxX) - x;
                    const h = toY(sec.maxZ) - y;
                    return (
                      <g key={sec.id}>
                        <rect
                          x={x}
                          y={y}
                          width={w}
                          height={h}
                          fill={sec.color}
                          fillOpacity={0.045}
                          stroke={sec.color}
                          strokeOpacity={0.22}
                          strokeDasharray="4 4"
                          strokeWidth={1}
                        />
                        <text
                          x={x + 6}
                          y={y + 14}
                          fill={sec.color}
                          fillOpacity={0.78}
                          fontSize="9"
                          fontFamily="monospace"
                          fontWeight="700"
                        >
                          {sec.code} · {sec.name.toUpperCase()}
                        </text>
                      </g>
                    );
                  })}

                  {/* Main Avenues */}
                  {CITY_STREETS.nsAvenues.map((ax) => (
                    <g key={`map-ns-${ax}`}>
                      <rect
                        x={toX(ax - CITY_STREETS.nsWidth / 2)}
                        y={0}
                        width={(CITY_STREETS.nsWidth / worldW) * svgW}
                        height={svgH}
                        fill="#0b0f17"
                      />
                      <line
                        x1={toX(ax)}
                        y1={0}
                        x2={toX(ax)}
                        y2={svgH}
                        stroke="#f59e0b"
                        strokeOpacity={0.35}
                        strokeWidth={1.2}
                        strokeDasharray="8 8"
                      />
                    </g>
                  ))}
                  {CITY_STREETS.ewBoulevards.map((bz) => (
                    <g key={`map-ew-${bz}`}>
                      <rect
                        x={0}
                        y={toY(bz - CITY_STREETS.ewWidth / 2)}
                        width={svgW}
                        height={(CITY_STREETS.ewWidth / worldH) * svgH}
                        fill="#0b0f17"
                      />
                      <line
                        x1={0}
                        y1={toY(bz)}
                        x2={svgW}
                        y2={toY(bz)}
                        stroke="#f59e0b"
                        strokeOpacity={0.35}
                        strokeWidth={1.2}
                        strokeDasharray="8 8"
                      />
                    </g>
                  ))}
                  <text
                    x={toX(-34)}
                    y={toY(-1.0)}
                    fill="#64748b"
                    fontSize="8.5"
                    fontFamily="monospace"
                  >
                    OAK BOULEVARD WEST
                  </text>
                  <text
                    x={toX(22)}
                    y={toY(-1.0)}
                    fill="#64748b"
                    fontSize="8.5"
                    fontFamily="monospace"
                  >
                    HARBOR BOULEVARD
                  </text>

                  {/* Civic Slum Lots / Rebuilt Landmarks */}
                  {CIVIC_SLUM_LOTS.map((lot) => {
                    const lvl =
                      state.civicLevels?.[lot.upgradeId] ??
                      (state.cityUpgrades?.[lot.upgradeId] ? 1 : 0);
                    const built = lvl > 0;
                    const x = toX(lot.x - lot.w / 2);
                    const y = toY(lot.z - lot.d / 2);
                    const w = (lot.w / worldW) * svgW;
                    const h = (lot.d / worldH) * svgH;
                    const isSel = selectedKey === `civic:${lot.upgradeId}`;
                    return (
                      <g
                        key={lot.upgradeId}
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (dragRef.current.movedPx > 7) return;
                          setSelectedKey(`civic:${lot.upgradeId}`);
                        }}
                      >
                        <rect
                          x={x}
                          y={y}
                          width={w}
                          height={h}
                          rx={4}
                          fill={built ? '#0f766e' : '#3b2b22'}
                          fillOpacity={0.85}
                          stroke={isSel ? '#ffffff' : built ? '#2dd4bf' : '#d97706'}
                          strokeWidth={isSel ? 2.4 : 1.2}
                        />
                        <text
                          x={toX(lot.x)}
                          y={toY(lot.z) + 3}
                          textAnchor="middle"
                          fill={built ? '#ccfbf1' : '#fde68a'}
                          fontSize="7.8"
                          fontFamily="monospace"
                          fontWeight="700"
                        >
                          {built ? `${lot.name.split(' ')[0].toUpperCase()} Lv.${lvl}` : 'CIVIC LOT'}
                        </text>
                      </g>
                    );
                  })}

                  {/* City Buildings */}
                  {CITY_BUILDINGS.map((b) => {
                    const x = toX(b.x - b.w / 2);
                    const y = toY(b.z - b.d / 2);
                    const w = (b.w / worldW) * svgW;
                    const h = (b.d / worldH) * svgH;
                    const biz = CITY_BUSINESSES.find((cb) => cb.buildingId === b.id);
                    const bizLvl = biz ? state.ownedBusinesses?.[biz.id]?.level ?? 0 : 0;
                    const effectiveRenoLvl = getEffectiveBuildingLevel(state, b.id);
                    const upgraded = bizLvl > 0 || effectiveRenoLvl > 0;
                    const isSel =
                      (biz && selectedKey === `biz:${biz.id}`) ||
                      selectedKey === `bldg:${b.id}`;
                    return (
                      <g
                        key={b.id}
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (dragRef.current.movedPx > 7) return;
                          if (biz) setSelectedKey(`biz:${biz.id}`);
                          else if (BUILDING_RENOVATIONS.some((r) => r.buildingId === b.id)) {
                            setSelectedKey(`bldg:${b.id}`);
                          }
                        }}
                      >
                        <rect
                          x={x}
                          y={y}
                          width={w}
                          height={h}
                          rx={2}
                          fill={upgraded ? '#1e3a2f' : '#2b3444'}
                          stroke={isSel ? '#ffffff' : upgraded ? '#10b981' : '#64748b'}
                          strokeWidth={isSel ? 2.4 : 1.1}
                        />
                      </g>
                    );
                  })}

                  {/* GPS Waypoint Dashed Line & Beacon */}
                  {waypoint && (
                    <g pointerEvents="none">
                      <line
                        x1={toX(playerX)}
                        y1={toY(playerZ)}
                        x2={toX(waypoint.x)}
                        y2={toY(waypoint.z)}
                        stroke="#f59e0b"
                        strokeWidth={2}
                        strokeDasharray="6 5"
                        strokeOpacity={0.9}
                      />
                      <circle
                        cx={toX(waypoint.x)}
                        cy={toY(waypoint.z)}
                        r={11}
                        fill="none"
                        stroke="#fbbf24"
                        strokeWidth={2.2}
                      />
                      <circle
                        cx={toX(waypoint.x)}
                        cy={toY(waypoint.z)}
                        r={4.5}
                        fill="#f59e0b"
                        stroke="#111827"
                        strokeWidth={1.3}
                      />
                    </g>
                  )}

                  {/* Non-Grow-Op POI Markers (crisp geometric SVG symbols, zero single-letter badges) */}
                  {visiblePois
                    .filter((p) => p.category !== 'ops')
                    .map((poi) => {
                      const px = toX(poi.x);
                      const py = toY(poi.z);
                      const isSel = selectedKey === poi.key;
                      const isArmsDealer = poi.category === 'arms' || poi.key.startsWith('arms:');
                      const color = isArmsDealer
                        ? '#ea580c'
                        : poi.category === 'businesses'
                        ? poi.statusTone === 'emerald'
                          ? '#10b981'
                          : poi.statusTone === 'sky'
                          ? '#38bdf8'
                          : '#64748b'
                        : poi.category === 'civic'
                        ? poi.statusTone === 'emerald'
                          ? '#2dd4bf'
                          : '#f59e0b'
                        : poi.category === 'buildings'
                        ? poi.statusTone === 'emerald'
                          ? '#34d399'
                          : '#cbd5e1'
                        : '#fbbf24';

                      if (isArmsDealer) {
                        return (
                          <g
                            key={poi.key}
                            className="cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (dragRef.current.movedPx > 7) return;
                              setSelectedKey(poi.key);
                            }}
                          >
                            <ArmsCrosshairGlyph
                              x={px}
                              y={py}
                              scale={1.08}
                              selected={isSel}
                            />
                            <rect
                              x={px - 14}
                              y={py + 12.2}
                              width={28}
                              height={9.5}
                              rx={2}
                              fill="#26090b"
                              stroke={isSel ? '#ffffff' : '#f59e0b'}
                              strokeWidth={0.95}
                            />
                            <text
                              x={px}
                              y={py + 19}
                              textAnchor="middle"
                              fill="#fde68a"
                              fontSize="6.4"
                              fontFamily="monospace"
                              fontWeight="900"
                            >
                              ARMS
                            </text>
                          </g>
                        );
                      }

                      if (poi.category === 'allies') {
                        const isHash = poi.key === 'ally:doctor_hash';
                        const isRoofRig = poi.key === 'ally:tasha_roof';
                        const tag = isHash ? 'HASH' : isRoofRig ? 'RIG' : 'CO-OP';
                        return (
                          <g
                            key={poi.key}
                            className="cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (dragRef.current.movedPx > 7) return;
                              setSelectedKey(poi.key);
                            }}
                          >
                            {isSel && (
                              <circle
                                cx={px}
                                cy={py}
                                r={13}
                                fill="none"
                                stroke="#ffffff"
                                strokeWidth={1.8}
                              />
                            )}
                            {isHash ? (
                              <>
                                <circle
                                  cx={px}
                                  cy={py}
                                  r={9}
                                  fill="#064e3b"
                                  stroke={isSel ? '#ffffff' : '#10b981'}
                                  strokeWidth={1.7}
                                />
                                <path
                                  d={`M ${px - 1.4} ${py - 4.5} H ${px + 1.4} V ${py - 1.4} H ${px + 4.5} V ${py + 1.4} H ${px + 1.4} V ${py + 4.5} H ${px - 1.4} V ${py + 1.4} H ${px - 4.5} V ${py - 1.4} H ${px - 1.4} Z`}
                                  fill="#ecfdf5"
                                />
                              </>
                            ) : (
                              <>
                                <polygon
                                  points={`${px},${py - 9.5} ${px + 9.5},${py} ${px},${py + 9.5} ${px - 9.5},${py}`}
                                  fill="#0c4a6e"
                                  stroke={isSel ? '#ffffff' : '#38bdf8'}
                                  strokeWidth={1.6}
                                />
                                <rect
                                  x={px - 3}
                                  y={py - 3}
                                  width={6}
                                  height={6}
                                  fill="#e0f2fe"
                                />
                              </>
                            )}
                            <rect
                              x={px - 14}
                              y={py + 10.5}
                              width={28}
                              height={9}
                              rx={2}
                              fill="#0b1220"
                              stroke={isHash ? '#10b981' : '#38bdf8'}
                              strokeWidth={0.8}
                            />
                            <text
                              x={px}
                              y={py + 17}
                              textAnchor="middle"
                              fill={isHash ? '#a7f3d0' : '#bae6fd'}
                              fontSize="6.1"
                              fontFamily="monospace"
                              fontWeight="800"
                            >
                              {tag}
                            </text>
                          </g>
                        );
                      }

                      const symbolPath =
                        poi.category === 'businesses'
                          ? SHOP_SYMBOL_PATH
                          : poi.category === 'civic'
                          ? CIVIC_SYMBOL_PATH
                          : poi.category === 'buildings'
                          ? BUILDING_SYMBOL_PATH
                          : BUYER_SYMBOL_PATH;

                      return (
                        <g
                          key={poi.key}
                          className="cursor-pointer"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (dragRef.current.movedPx > 7) return;
                            setSelectedKey(poi.key);
                          }}
                        >
                          {poi.isRooftop && (
                            <polygon
                              points={`${px},${py - 11.5} ${px + 5.5},${py - 7} ${px - 5.5},${py - 7}`}
                              fill="#fbbf24"
                              stroke="#090d16"
                              strokeWidth={0.8}
                            />
                          )}
                          <circle
                            cx={px}
                            cy={py}
                            r={isSel ? 9.5 : 7.2}
                            fill={color}
                            stroke={isSel ? '#ffffff' : '#090d16'}
                            strokeWidth={isSel ? 2.4 : 1.4}
                          />
                          <g transform={`translate(${px}, ${py}) scale(0.95)`}>
                            <path
                              d={symbolPath}
                              fill="#090d16"
                              stroke="#090d16"
                              strokeWidth={0.35}
                              strokeLinejoin="round"
                            />
                          </g>
                        </g>
                      );
                    })}

                  {/* DISTINCTIVE Pot Leaf Grow Op Compound Markers (12 properties: street, subway, stacked) */}
                  {visiblePois
                    .filter((p) => p.category === 'ops')
                    .map((poi) => {
                      const pid = poi.key.replace('op:', '') as GrowPropertyId;
                      const prop = GROW_PROPERTIES[pid];
                      const px = toX(poi.x);
                      const py = toY(poi.z);
                      const isSel = selectedKey === poi.key;
                      const unlocked = poi.statusTone === 'emerald';
                      const isFocused = pid === focusedSiteId;
                      const tagLabel = isFocused
                        ? 'ACTIVE'
                        : unlocked
                        ? 'OWNED'
                        : prop.kind === 'subway'
                        ? 'SUBWAY'
                        : prop.kind === 'stacked_2f'
                        ? '2F'
                        : prop.kind === 'stacked_3f'
                        ? '3F'
                        : 'LEASE';

                      return (
                        <g
                          key={poi.key}
                          className="cursor-pointer"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (dragRef.current.movedPx > 7) return;
                            setSelectedKey(poi.key);
                          }}
                        >
                          {/* Active / Selected Outer Compound Halo */}
                          {(isFocused || isSel) && (
                            <circle
                              cx={px}
                              cy={py}
                              r={14}
                              fill="none"
                              stroke={isSel ? '#ffffff' : '#4ade80'}
                              strokeWidth={2}
                            />
                          )}
                          {/* Distinctive Botanical Medallion + Pot Leaf Glyph */}
                          <circle
                            cx={px}
                            cy={py}
                            r={10.5}
                            fill={
                              unlocked
                                ? '#064e3b'
                                : prop.kind === 'subway'
                                ? '#0f2d3d'
                                : '#1e293b'
                            }
                            stroke={
                              unlocked
                                ? '#4ade80'
                                : prop.kind === 'subway'
                                ? '#38bdf8'
                                : '#f59e0b'
                            }
                            strokeWidth={1.7}
                            strokeDasharray={unlocked ? undefined : '3 2'}
                          />
                          <PotLeafGlyph
                            x={px}
                            y={py + 0.5}
                            scale={0.86}
                            fill={
                              unlocked
                                ? '#4ade80'
                                : prop.kind === 'subway'
                                ? '#7dd3fc'
                                : '#fcd34d'
                            }
                            stroke="#052e16"
                            strokeWidth={0.85}
                          />
                          {/* Compact Status Tag */}
                          <rect
                            x={px - 15}
                            y={py + 11.5}
                            width={30}
                            height={9.5}
                            rx={2}
                            fill={unlocked ? '#052e16' : '#0f172a'}
                            stroke={
                              unlocked
                                ? '#22c55e'
                                : prop.kind === 'subway'
                                ? '#38bdf8'
                                : '#f59e0b'
                            }
                            strokeWidth={0.85}
                          />
                          <text
                            x={px}
                            y={py + 18.2}
                            textAnchor="middle"
                            fill={
                              unlocked
                                ? '#86efac'
                                : prop.kind === 'subway'
                                ? '#bae6fd'
                                : '#fde68a'
                            }
                            fontSize="6.2"
                            fontFamily="monospace"
                            fontWeight="800"
                          >
                            {tagLabel}
                          </text>
                        </g>
                      );
                    })}

                  {/* Police Patrols (Fixed Proximity Radius + Overhead Alert !) */}
                  {radar.cops.map((c) => {
                    const cx = toX(c.x);
                    const cy = toY(c.z);
                    const radiusPx = (5.2 / worldW) * svgW;
                    const bribedUntil = state.copBribes?.[c.id] ?? 0;
                    const isBribed = c.bribed || bribedUntil > curDayFloat + 0.05;
                    const isAlerted = !isBribed && Boolean(c.alerted);
                    return (
                      <g key={c.id} pointerEvents="none">
                        <circle
                          cx={cx}
                          cy={cy}
                          r={radiusPx}
                          fill={isAlerted ? '#ef4444' : isBribed ? '#38bdf8' : '#f59e0b'}
                          fillOpacity={isAlerted ? 0.14 : 0.06}
                          stroke={isBribed ? '#38bdf8' : isAlerted ? '#ef4444' : '#facc15'}
                          strokeOpacity={isBribed ? 0.45 : isAlerted ? 0.8 : 0.35}
                          strokeWidth={isAlerted ? 1.6 : 1.1}
                          strokeDasharray={isBribed ? '4 4' : '3 2'}
                        />
                        {/* Police Patrol Badge */}
                        <path
                          d={`M ${cx} ${cy - 5.2} L ${cx + 4.4} ${cy - 3.2} L ${cx + 3.6} ${cy + 2.6} L ${cx} ${cy + 5.4} L ${cx - 3.6} ${cy + 2.6} L ${cx - 4.4} ${cy - 3.2} Z`}
                          fill={isBribed ? '#0284c7' : '#ef4444'}
                          stroke="#f8fafc"
                          strokeWidth={1.2}
                        />
                        {isAlerted && (
                          <g transform={`translate(${cx}, ${cy - 11.5})`}>
                            <polygon
                              points="0,-5 5,4 -5,4"
                              fill="#dc2626"
                              stroke="#fee2e2"
                              strokeWidth={1}
                            />
                          </g>
                        )}
                      </g>
                    );
                  })}

                  {/* Active Hollow Veil Cult Hitmen (Crimson Target Crosshair Diamond) */}
                  {(radar.hitmen || []).map((h) => {
                    const hx = toX(h.x);
                    const hy = toY(h.z);
                    return (
                      <g key={h.id} pointerEvents="none">
                        <polygon
                          points={`${hx},${hy - 8} ${hx + 8},${hy} ${hx},${hy + 8} ${hx - 8},${hy}`}
                          fill="#e11d48"
                          stroke="#ffe4e6"
                          strokeWidth={1.4}
                        />
                        <circle cx={hx} cy={hy} r={2.2} fill="#ffe4e6" />
                      </g>
                    );
                  })}

                  {/* VIBRANT PURPLE PLAYER BEACON + FOV CONE + YOU TAG */}
                  {(() => {
                    const px = toX(playerX);
                    const py = toY(playerZ);
                    const deg = (radar.playerYaw * 180) / Math.PI;
                    return (
                      <g pointerEvents="none">
                        {/* Outer Halo Ring */}
                        <circle
                          cx={px}
                          cy={py}
                          r={15}
                          fill="#a855f7"
                          fillOpacity={0.2}
                          stroke="#c084fc"
                          strokeWidth={1.9}
                        />
                        {/* Heading Arrow + Cone */}
                        <g transform={`translate(${px}, ${py}) rotate(${-deg})`}>
                          <path
                            d="M 0 0 L -24 44 A 48 48 0 0 0 24 44 Z"
                            fill="#c084fc"
                            fillOpacity={0.24}
                          />
                          <polygon
                            points="0,12 -8.5,-7 0,-3 8.5,-7"
                            fill="#a855f7"
                            stroke="#f3e8ff"
                            strokeWidth={2}
                            strokeLinejoin="round"
                          />
                        </g>
                        {/* YOU Chip */}
                        <rect
                          x={px - 14}
                          y={py - 26}
                          width={28}
                          height={11.5}
                          rx={3}
                          fill="#3b0764"
                          stroke="#c084fc"
                          strokeWidth={1.2}
                        />
                        <text
                          x={px}
                          y={py - 18}
                          textAnchor="middle"
                          fill="#f3e8ff"
                          fontSize="7.5"
                          fontFamily="monospace"
                          fontWeight="900"
                        >
                          YOU
                        </text>
                      </g>
                    );
                  })()}
                </svg>

                {/* Floating Map Zoom + Center-On-Player Controls */}
                <div className="absolute top-3 right-3 flex flex-col gap-1.5 z-10">
                  <button
                    type="button"
                    onClick={() => handleStepZoom(1)}
                    disabled={zoomIdx >= ZOOM_LEVELS.length - 1}
                    className="min-h-[44px] min-w-[44px] rounded-lg border border-slate-700 bg-[#10141c]/95 hover:bg-slate-800 disabled:opacity-40 text-slate-100 flex items-center justify-center shadow-lg"
                    title="Zoom In"
                    aria-label="Zoom In"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStepZoom(-1)}
                    disabled={zoomIdx <= 0}
                    className="min-h-[44px] min-w-[44px] rounded-lg border border-slate-700 bg-[#10141c]/95 hover:bg-slate-800 disabled:opacity-40 text-slate-100 flex items-center justify-center shadow-lg"
                    title="Zoom Out"
                    aria-label="Zoom Out"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => centerOnPlayer()}
                    className="min-h-[44px] min-w-[44px] rounded-lg border border-purple-500/80 bg-[#241038]/95 hover:bg-purple-950 text-purple-300 flex items-center justify-center shadow-lg"
                    title="Center on Player"
                    aria-label="Center Map on You"
                  >
                    <Crosshair className="w-4 h-4" />
                  </button>
                  <div className="px-1.5 py-0.5 rounded bg-[#10141c]/95 border border-slate-800 text-[10px] font-mono tabular-nums text-center text-slate-300">
                    {zoom.toFixed(1)}x
                  </div>
                </div>
              </div>

              {/* Mobile Collapsible Bottom Drawer */}
              <div className="lg:hidden border-t border-slate-800 bg-[#11151d] shrink-0">
                <div className="px-3 py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    {selectedPoi ? (
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-100 truncate">
                          {selectedPoi.title}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {selectedPoi.status} · {selectedPoi.subtitle}
                        </div>
                      </div>
                    ) : waypoint ? (
                      <div className="flex items-center gap-2 min-w-0">
                        <Compass className="w-4 h-4 text-amber-400 shrink-0" />
                        <span className="text-xs font-medium text-amber-200 truncate">
                          {waypoint.label} ({waypointDist.toFixed(0)}m)
                        </span>
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-400 truncate">
                        Tap a marker or open directory ({visiblePois.length})
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {selectedPoi && (
                      <button
                        type="button"
                        onClick={() =>
                          onSetWaypoint({
                            x: selectedPoi.x,
                            z: selectedPoi.z,
                            label: selectedPoi.title,
                            color: '#f59e0b',
                          })
                        }
                        className="min-h-[44px] px-3 rounded-lg bg-amber-600 text-white text-xs font-semibold flex items-center gap-1"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>Pin</span>
                      </button>
                    )}
                    {(selectedPoi?.inspectTarget || (selectedPoi?.allyTarget && onOpenAlly)) && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          if (selectedPoi.inspectTarget) {
                            onInspectTarget(selectedPoi.inspectTarget);
                          } else if (selectedPoi.allyTarget && onOpenAlly) {
                            onOpenAlly(selectedPoi.allyTarget);
                          }
                        }}
                        className="min-h-[44px] px-3 rounded-lg bg-[#345D9D] text-white text-xs font-semibold flex items-center gap-1"
                      >
                        <Building2 className="w-3.5 h-3.5" />
                        <span>Open</span>
                      </button>
                    )}
                    {!selectedPoi && waypoint && (
                      <button
                        type="button"
                        onClick={() => onSetWaypoint(null)}
                        className="min-h-[44px] px-2.5 rounded-lg bg-slate-800 text-slate-200 text-xs"
                      >
                        Clear
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setMobileSheetOpen((v) => !v)}
                      className="min-h-[44px] px-3 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-xs font-mono flex items-center gap-1"
                    >
                      <span>List ({visiblePois.length})</span>
                      {mobileSheetOpen ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronUp className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {mobileSheetOpen && (
                  <div className="h-[38dvh] border-t border-slate-800 overflow-y-auto os-scroll p-2.5 space-y-1.5">
                    {visiblePois.map((poi) => {
                      const isSel = selectedKey === poi.key;
                      return (
                        <button
                          key={poi.key}
                          type="button"
                          onClick={() => selectPoiAndFocus(poi, true)}
                          className={`w-full min-h-[44px] text-left p-2.5 rounded-lg border flex items-center justify-between gap-2 ${
                            isSel
                              ? 'border-emerald-500/80 bg-[#152520]'
                              : 'border-slate-800 bg-[#151a24]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-100 truncate">
                              {poi.title}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {poi.subtitle}
                            </div>
                          </div>
                          <span className="text-[11px] font-mono text-emerald-300 shrink-0">
                            {poi.status}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Desktop Right-hand Tactical Dossier Sidebar */}
              <div className="hidden lg:flex w-80 border-l border-slate-800 bg-[#11151d] flex-col shrink-0">
                <div className="p-3 border-b border-slate-800 bg-[#151a24] space-y-2 shrink-0">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-amber-400 flex items-center gap-1.5 font-semibold">
                      <Compass className="w-3.5 h-3.5 shrink-0" />
                      <span>GPS Beacon</span>
                    </span>
                    {waypoint && (
                      <button
                        type="button"
                        onClick={() => onSetWaypoint(null)}
                        className="text-[10px] text-slate-400 hover:text-rose-300 underline"
                      >
                        Clear Pin
                      </button>
                    )}
                  </div>
                  {waypoint ? (
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-100 font-medium truncate">{waypoint.label}</span>
                      <span className="font-mono tabular-nums text-amber-300 shrink-0">
                        {waypointDist.toFixed(0)}m
                      </span>
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-400">
                      No active pin. Select a property or click anywhere on the map grid.
                    </div>
                  )}
                </div>

                {selectedPoi && (
                  <div className="p-3 border-b border-slate-800 bg-[#171d29] space-y-2.5 shrink-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-100 truncate">
                          {selectedPoi.title}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {selectedPoi.subtitle}
                        </div>
                      </div>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-emerald-300 shrink-0">
                        {selectedPoi.status}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onSetWaypoint({
                            x: selectedPoi.x,
                            z: selectedPoi.z,
                            label: selectedPoi.title,
                            color: '#f59e0b',
                          })
                        }
                        className="flex-1 min-h-[38px] py-1.5 px-2.5 rounded bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-semibold flex items-center justify-center gap-1"
                      >
                        <Navigation className="w-3 h-3 shrink-0" />
                        <span>Set GPS Pin</span>
                      </button>
                      {(selectedPoi.inspectTarget || (selectedPoi.allyTarget && onOpenAlly)) && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            if (selectedPoi.inspectTarget) {
                              onInspectTarget(selectedPoi.inspectTarget);
                            } else if (selectedPoi.allyTarget && onOpenAlly) {
                              onOpenAlly(selectedPoi.allyTarget);
                            }
                          }}
                          className="flex-1 min-h-[38px] py-1.5 px-2.5 rounded bg-[#345D9D] hover:bg-[#3f6eb8] text-white text-[11px] font-semibold flex items-center justify-center gap-1"
                        >
                          <Building2 className="w-3 h-3 shrink-0" />
                          <span>{selectedPoi.allyTarget ? 'Open Ally' : 'Upgrade'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex-1 min-h-0 overflow-y-auto os-scroll p-2.5 space-y-1.5">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 px-1">
                    Directory ({visiblePois.length})
                  </div>
                  {visiblePois.map((poi) => {
                    const isSel = selectedKey === poi.key;
                    const Icon =
                      poi.category === 'ops'
                        ? PotLeafIcon
                        : poi.category === 'allies'
                        ? poi.key === 'ally:doctor_hash'
                          ? HeartPulse
                          : Cpu
                        : poi.category === 'arms'
                        ? ArmsBadgeIcon
                        : poi.category === 'businesses'
                        ? Store
                        : poi.category === 'civic'
                        ? Landmark
                        : poi.category === 'buildings'
                        ? Building2
                        : UserCheck;
                    return (
                      <button
                        key={poi.key}
                        type="button"
                        onClick={() => selectPoiAndFocus(poi)}
                        className={`w-full text-left p-2 rounded border transition-colors flex items-center justify-between gap-2 ${
                          isSel
                            ? 'border-emerald-500/80 bg-[#152520]'
                            : 'border-slate-800/90 bg-[#151a24] hover:bg-[#1a202c]'
                        }`}
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              poi.category === 'ops'
                                ? 'text-emerald-400'
                                : poi.category === 'allies'
                                ? poi.key === 'ally:doctor_hash'
                                  ? 'text-emerald-400'
                                  : 'text-sky-400'
                                : poi.category === 'arms'
                                ? 'text-amber-300'
                                : 'text-slate-400'
                            }`}
                          />
                          <div className="min-w-0">
                            <div className="text-[11px] font-semibold text-slate-100 truncate">
                              {poi.title}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate">
                              {poi.subtitle}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-[10px] font-mono whitespace-nowrap shrink-0 ${
                            poi.statusTone === 'emerald'
                              ? 'text-emerald-400'
                              : poi.statusTone === 'sky'
                              ? 'text-sky-400'
                              : poi.statusTone === 'amber'
                              ? 'text-amber-300'
                              : poi.statusTone === 'rose'
                              ? 'text-amber-300'
                              : 'text-slate-400'
                          }`}
                        >
                          {poi.status}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Compact Symbol Legend Footer */}
                <div className="p-2.5 border-t border-slate-800 bg-[#0d1118] grid grid-cols-2 gap-1.5 text-[10px] font-mono text-slate-300 shrink-0">
                  <span className="flex items-center gap-1.5 text-purple-300">
                    <Navigation className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                    You
                  </span>
                  <span className="flex items-center gap-1.5 text-emerald-300">
                    <PotLeafIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    Grow Ops
                  </span>
                  <span className="flex items-center gap-1.5 text-emerald-300">
                    <HeartPulse className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    Doctor Hash
                  </span>
                  <span className="flex items-center gap-1.5 text-sky-300">
                    <Cpu className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    Tasha Mining
                  </span>
                  <span className="flex items-center gap-1.5 text-amber-300">
                    <ArmsBadgeIcon className="w-4 h-4 shrink-0" />
                    Arms Shop
                  </span>
                  <span className="flex items-center gap-1.5 text-sky-300">
                    <Store className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    Shops &amp; Roofs
                  </span>
                  <span className="flex items-center gap-1.5 text-teal-300">
                    <Landmark className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                    Civic Lots
                  </span>
                  <span className="flex items-center gap-1.5 text-rose-300">
                    <Shield className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    Cops &amp; Threats
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
