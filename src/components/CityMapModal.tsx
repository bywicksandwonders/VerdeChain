import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Building2,
  Compass,
  Landmark,
  Map as MapIcon,
  MapPin,
  Navigation,
  Shield,
  Store,
  UserCheck,
  X,
} from 'lucide-react';
import {
  BUILDING_RENOVATIONS,
  CITY_BUSINESSES,
  CITY_UPGRADES,
  DISTRIBUTORS,
  FACILITY_ORDER,
  FACILITY_TIERS,
} from '../data/catalog';
import {
  BUILDING_RENOVATION_SPOTS,
  CITY_BOUNDS,
  CITY_BUILDINGS,
  CITY_BUSINESS_SPOTS,
  CITY_SECTORS,
  CITY_STREETS,
  CIVIC_LOT_SPOTS,
  CIVIC_SLUM_LOTS,
  DISTRIBUTOR_SPOTS,
  FACILITY_PORTALS,
} from '../data/cityMap';
import { getVenueById } from '../data/venues';
import { getHighestUnlockedTierIndex } from '../state/gameReducer';
import { GameState, MapWaypoint, RadarSnapshot } from '../types/game';
import { BuildingModalTarget } from './BuildingUpgradeModal';

interface CityMapModalProps {
  open: boolean;
  onClose: () => void;
  state: GameState;
  radar: RadarSnapshot;
  waypoint: MapWaypoint | null;
  onSetWaypoint: (wp: MapWaypoint | null) => void;
  onInspectTarget: (target: BuildingModalTarget) => void;
}

type MapFilter = 'all' | 'ops' | 'businesses' | 'civic' | 'buildings' | 'buyers';

interface MapPoi {
  key: string;
  category: Exclude<MapFilter, 'all'>;
  title: string;
  subtitle: string;
  status: string;
  statusTone: 'emerald' | 'sky' | 'amber' | 'slate' | 'rose';
  x: number;
  z: number;
  inspectTarget?: BuildingModalTarget;
}

const PS1_EASE = [0.16, 1, 0.3, 1] as const;

export const CityMapModal: React.FC<CityMapModalProps> = ({
  open,
  onClose,
  state,
  radar,
  waypoint,
  onSetWaypoint,
  onInspectTarget,
}) => {
  const [filter, setFilter] = useState<MapFilter>('all');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const svgW = 650;
  const svgH = 520; // Matches 100 x 80 world span (-50..50, -40..40)
  const minWX = CITY_BOUNDS.minX - 2;
  const maxWX = CITY_BOUNDS.maxX + 2;
  const minWZ = CITY_BOUNDS.minZ - 2;
  const maxWZ = CITY_BOUNDS.maxZ + 2;
  const worldW = maxWX - minWX;
  const worldH = maxWZ - minWZ;
  const toX = (v: number) => ((v - minWX) / worldW) * svgW;
  const toY = (v: number) => ((v - minWZ) / worldH) * svgH;
  const toWorldX = (px: number) => (px / svgW) * worldW + minWX;
  const toWorldZ = (py: number) => (py / svgH) * worldH + minWZ;

  const focusedSiteId = state.activeSiteId || state.facilityTier;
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
      : FACILITY_PORTALS[focusedSiteId].x;
  const playerZ =
    radar.zone === 'city'
      ? radar.playerZ
      : activeVenue
      ? activeVenue.doorZ
      : FACILITY_PORTALS[focusedSiteId].z;

  const pois = useMemo<MapPoi[]>(() => {
    const list: MapPoi[] = [];

    for (const tid of FACILITY_ORDER) {
      const portal = FACILITY_PORTALS[tid];
      const tier = FACILITY_TIERS[tid];
      const unlocked = Boolean(state.sites?.[tid]?.unlocked || tid === state.facilityTier);
      list.push({
        key: `op:${tid}`,
        category: 'ops',
        title: tier.name,
        subtitle: `Grow Site · ${tier.maxGrowSlots} bays · ${tier.maxEmployees} crew`,
        status: unlocked ? 'Active Site' : `Lease ${tier.depositLTC.toFixed(2)} Ł`,
        statusTone: unlocked ? 'emerald' : 'slate',
        x: portal.x,
        z: portal.z,
      });
    }

    for (const spot of CITY_BUSINESS_SPOTS) {
      const def = CITY_BUSINESSES.find((b) => b.id === spot.businessId);
      if (!def) continue;
      const lvl = state.ownedBusinesses?.[spot.businessId]?.level ?? 0;
      list.push({
        key: `biz:${spot.businessId}`,
        category: 'businesses',
        title: def.name,
        subtitle: `${def.category} · +${def.dailyNetProfitLTC[Math.max(0, lvl - 1)].toFixed(2)} Ł/d`,
        status: lvl > 0 ? `Owned Lv.${lvl}/3` : `Buy ${def.buyCostLTC.toFixed(2)} Ł`,
        statusTone: lvl > 0 ? 'emerald' : 'sky',
        x: spot.x,
        z: spot.z,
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
        subtitle: built ? `Lv.${lvl}/3 · ${def.levelPerks[Math.min(2, lvl - 1)]}` : `Rebuild into ${def.name}`,
        status: lvl >= 3 ? 'Max Lv.3' : built ? `Lv.${lvl}/3 (Next ${nextCost.toFixed(2)} Ł)` : `Fund ${nextCost.toFixed(2)} Ł`,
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
        status: lvl >= 3 ? 'Renovated Lv.3' : lvl > 0 ? `Lv.${lvl}/3 (Next ${nextCost.toFixed(2)} Ł)` : `Renovate ${nextCost.toFixed(2)} Ł`,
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

    return list;
  }, [state, highestTierIdx]);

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

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickPxX = ((e.clientX - rect.left) / rect.width) * svgW;
    const clickPxY = ((e.clientY - rect.top) / rect.height) * svgH;
    const wx = Math.max(CITY_BOUNDS.minX + 1, Math.min(CITY_BOUNDS.maxX - 1, +toWorldX(clickPxX).toFixed(1)));
    const wz = Math.max(CITY_BOUNDS.minZ + 1, Math.min(CITY_BOUNDS.maxZ - 1, +toWorldZ(clickPxY).toFixed(1)));
    setSelectedKey(null);
    onSetWaypoint({
      x: wx,
      z: wz,
      label: `GPS Pin (${wx.toFixed(0)}, ${wz.toFixed(0)})`,
      color: '#f59e0b',
    });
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
          className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-3 sm:p-5"
        >
          <motion.div
            key="dds-city-map-panel"
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.18, ease: PS1_EASE }}
            className="w-full max-w-5xl h-[94dvh] sm:h-[90vh] max-h-[820px] rounded-xl border border-slate-700 bg-[#0d1118] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header Bar */}
            <div className="px-3 sm:px-4 py-2.5 sm:py-3 border-b border-slate-800 bg-[#131822] flex items-center justify-between gap-2 sm:gap-3 flex-wrap shrink-0">
              <div className="min-w-0 flex items-center gap-2.5">
                <div className="w-8 h-8 rounded bg-emerald-950/80 border border-emerald-700/70 flex items-center justify-center shrink-0">
                  <MapIcon className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-display font-bold text-slate-100 truncate">
                    VerdeChain Tactical District Map
                  </h2>
                  <p className="text-[11px] text-slate-400 truncate">
                    Tap any building/marker to inspect · Tap roads to pin GPS beacon
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
                <div className="flex items-center gap-1 bg-[#0b0e14] p-1 rounded border border-slate-800 overflow-x-auto max-w-full os-scroll">
                  {(
                    [
                      ['all', 'All'],
                      ['ops', 'Grow Sites'],
                      ['businesses', 'Shops (9)'],
                      ['civic', 'Civic Lots (7)'],
                      ['buildings', 'Exteriors (9)'],
                      ['buyers', 'Buyers'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setFilter(id)}
                      className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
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
                  className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono flex items-center gap-1 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Close (M)</span>
                </button>
              </div>
            </div>

            {/* Map + Sidebar Body */}
            <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
              {/* Interactive Tactical Grid */}
              <div className="flex-1 min-h-[220px] bg-[#090c12] p-2 sm:p-3 flex items-center justify-center relative overflow-hidden">
                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  onClick={handleSvgClick}
                  className="w-full h-full max-w-[680px] max-h-[550px] rounded-lg border border-slate-800 bg-[#121722] cursor-crosshair shadow-inner select-none"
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

                  {/* Main Avenues (2 N-S + 1 E-W Boulevard) */}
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
                    const renoLvl = state.buildingUpgrades?.[b.id] ?? 0;
                    const upgraded = bizLvl > 0 || renoLvl > 0;
                    const isSel =
                      (biz && selectedKey === `biz:${biz.id}`) ||
                      selectedKey === `bldg:${b.id}`;
                    return (
                      <g
                        key={b.id}
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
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
                        strokeWidth={1.8}
                        strokeDasharray="6 5"
                        strokeOpacity={0.85}
                      />
                      <circle
                        cx={toX(waypoint.x)}
                        cy={toY(waypoint.z)}
                        r={10}
                        fill="none"
                        stroke="#fbbf24"
                        strokeWidth={2}
                      />
                      <circle
                        cx={toX(waypoint.x)}
                        cy={toY(waypoint.z)}
                        r={4}
                        fill="#f59e0b"
                        stroke="#111827"
                        strokeWidth={1.2}
                      />
                    </g>
                  )}

                  {/* Filtered POI Markers */}
                  {visiblePois.map((poi) => {
                    const px = toX(poi.x);
                    const py = toY(poi.z);
                    const isSel = selectedKey === poi.key;
                    const color =
                      poi.category === 'ops'
                        ? poi.statusTone === 'emerald'
                          ? '#22c55e'
                          : '#94a3b8'
                        : poi.category === 'businesses'
                        ? poi.statusTone === 'emerald'
                          ? '#10b981'
                          : '#38bdf8'
                        : poi.category === 'civic'
                        ? poi.statusTone === 'emerald'
                          ? '#2dd4bf'
                          : '#f59e0b'
                        : poi.category === 'buildings'
                        ? poi.statusTone === 'emerald'
                          ? '#34d399'
                          : '#cbd5e1'
                        : '#fbbf24';

                    return (
                      <g
                        key={poi.key}
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedKey(poi.key);
                        }}
                      >
                        <circle
                          cx={px}
                          cy={py}
                          r={isSel ? 8.5 : 6}
                          fill={color}
                          stroke={isSel ? '#ffffff' : '#090d16'}
                          strokeWidth={isSel ? 2.4 : 1.4}
                        />
                        <text
                          x={px}
                          y={py + 2.8}
                          textAnchor="middle"
                          fill="#090d16"
                          fontSize="7"
                          fontFamily="monospace"
                          fontWeight="800"
                        >
                          {poi.category === 'ops'
                            ? 'G'
                            : poi.category === 'businesses'
                            ? '$'
                            : poi.category === 'civic'
                            ? 'C'
                            : poi.category === 'buildings'
                            ? 'B'
                            : 'D'}
                        </text>
                      </g>
                    );
                  })}

                  {/* Police Patrols (Sky Blue if Bribed, Yellow/Blue if Active) */}
                  {radar.cops.map((c) => {
                    const cx = toX(c.x);
                    const cy = toY(c.z);
                    const fx = Math.sin(c.yaw) * 24;
                    const fz = Math.cos(c.yaw) * 24;
                    const bribedUntil = state.copBribes?.[c.id] ?? 0;
                    const isBribed = c.bribed || bribedUntil > curDayFloat + 0.05;
                    return (
                      <g key={c.id} pointerEvents="none">
                        <line
                          x1={cx}
                          y1={cy}
                          x2={cx + fx}
                          y2={cy + fz}
                          stroke={isBribed ? '#38bdf8' : '#facc15'}
                          strokeWidth={4}
                          strokeOpacity={0.35}
                        />
                        <circle
                          cx={cx}
                          cy={cy}
                          r={5}
                          fill={isBribed ? '#0284c7' : '#ef4444'}
                          stroke="#f8fafc"
                          strokeWidth={1.2}
                        />
                      </g>
                    );
                  })}

                  {/* Player + FOV Cone */}
                  {(() => {
                    const px = toX(playerX);
                    const py = toY(playerZ);
                    const deg = (radar.playerYaw * 180) / Math.PI;
                    return (
                      <g transform={`translate(${px}, ${py}) rotate(${-deg})`} pointerEvents="none">
                        <path
                          d="M 0 0 L -22 40 A 45 45 0 0 0 22 40 Z"
                          fill="#34d399"
                          fillOpacity={0.18}
                        />
                        <polygon
                          points="0,8.5 -6,-6 6,-6"
                          fill="#34d399"
                          stroke="#022c22"
                          strokeWidth={1.5}
                        />
                      </g>
                    );
                  })()}
                </svg>
              </div>

              {/* Right-hand Tactical Dossier Sidebar */}
              <div className="w-full lg:w-80 border-t lg:border-t-0 lg:border-l border-slate-800 bg-[#11151d] flex flex-col shrink-0 max-h-[38dvh] lg:max-h-none">
                {/* Active Waypoint Bar */}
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

                {/* Selected POI Detail */}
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
                        className="flex-1 py-1.5 px-2.5 rounded bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-semibold flex items-center justify-center gap-1"
                      >
                        <Navigation className="w-3 h-3 shrink-0" />
                        <span>Set GPS Pin</span>
                      </button>
                      {selectedPoi.inspectTarget && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onInspectTarget(selectedPoi.inspectTarget!);
                          }}
                          className="flex-1 py-1.5 px-2.5 rounded bg-[#345D9D] hover:bg-[#3f6eb8] text-white text-[11px] font-semibold flex items-center justify-center gap-1"
                        >
                          <Building2 className="w-3 h-3 shrink-0" />
                          <span>Upgrade</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Scrollable Directory */}
                <div className="flex-1 min-h-0 overflow-y-auto os-scroll p-2.5 space-y-1.5">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 px-1">
                    Directory ({visiblePois.length})
                  </div>
                  {visiblePois.map((poi) => {
                    const isSel = selectedKey === poi.key;
                    const Icon =
                      poi.category === 'ops'
                        ? Shield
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
                        onClick={() => setSelectedKey(poi.key)}
                        className={`w-full text-left p-2 rounded border transition-colors flex items-center justify-between gap-2 ${
                          isSel
                            ? 'border-emerald-500/80 bg-[#152520]'
                            : 'border-slate-800/90 bg-[#151a24] hover:bg-[#1a202c]'
                        }`}
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <Icon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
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
                              : 'text-slate-400'
                          }`}
                        >
                          {poi.status}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Legend Footer */}
                <div className="p-2.5 border-t border-slate-800 bg-[#0d1118] grid grid-cols-2 gap-1 text-[10px] font-mono text-slate-400 shrink-0">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-emerald-400" /> G: Grow Ops
                  </span>
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-sky-400" /> $: Storefronts
                  </span>
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-teal-400" /> C: Civic Lots
                  </span>
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-amber-400" /> D: Buyers / GPS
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
