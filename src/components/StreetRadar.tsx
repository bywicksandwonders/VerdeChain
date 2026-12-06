import React from 'react';
import { motion } from 'motion/react';
import { Compass, Map as MapIcon } from 'lucide-react';
import {
  ARMS_DEALER_SPOT,
  CITY_BOUNDS,
  CITY_BUILDINGS,
  CITY_BUSINESS_SPOTS,
  CITY_STREETS,
  CIVIC_SLUM_LOTS,
  DISTRIBUTOR_SPOTS,
  DOCTOR_HASH_SPOT,
  FACILITY_PORTALS,
  TASHA_MINING_SPOT,
} from '../data/cityMap';
import {
  CITY_BUSINESSES,
  DISTRIBUTORS,
  FACILITY_ORDER,
  GROW_PROPERTY_ORDER,
  getGrowPropertyDef,
} from '../data/catalog';
import { getVenueById } from '../data/venues';
import { getHighestUnlockedTierIndex } from '../state/gameReducer';
import { GameState, MapWaypoint, RadarSnapshot } from '../types/game';
import { ArmsCrosshairGlyph } from './ArmsMarkerIcon';
import { PotLeafGlyph } from './PotLeafIcon';

interface StreetRadarProps {
  state: GameState;
  radar: RadarSnapshot;
  waypoint?: MapWaypoint | null;
  compact?: boolean;
  onOpenMap?: () => void;
}

export const StreetRadar: React.FC<StreetRadarProps> = ({
  state,
  radar,
  waypoint = null,
  compact = false,
  onOpenMap,
}) => {
  const wPx = 176;
  const hPx = 141; // 100:80 aspect ratio matching -50..50 x -40..40
  const minWX = CITY_BOUNDS.minX - 2;
  const maxWX = CITY_BOUNDS.maxX + 2;
  const minWZ = CITY_BOUNDS.minZ - 2;
  const maxWZ = CITY_BOUNDS.maxZ + 2;
  const worldW = maxWX - minWX;
  const worldH = maxWZ - minWZ;
  const toX = (v: number) => ((v - minWX) / worldW) * wPx;
  const toY = (v: number) => ((v - minWZ) / worldH) * hPx;

  const focusedSiteId = state.activeSiteId;
  const activePortal = focusedSiteId ? FACILITY_PORTALS[focusedSiteId] : null;
  const activeVenue = radar.zone === 'venue' ? getVenueById(state.activeVenueId) : null;
  const playerXWorld =
    radar.zone === 'city'
      ? radar.playerX
      : activeVenue
      ? activeVenue.doorX
      : activePortal?.x ?? state.cityPos.x;
  const playerZWorld =
    radar.zone === 'city'
      ? radar.playerZ
      : activeVenue
      ? activeVenue.doorZ
      : activePortal?.z ?? state.cityPos.z;
  const px = toX(playerXWorld);
  const py = toY(playerZWorld);
  const curDayFloat = state.day + state.dayProgress / 100;
  const highestTierIdx = getHighestUnlockedTierIndex(state);

  const waypointDist = waypoint
    ? Math.hypot(waypoint.x - playerXWorld, waypoint.z - playerZWorld)
    : 0;

  return (
    <motion.div
      initial={{ opacity: 0, x: compact ? 14 : -16 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className={
        compact
          ? 'fixed top-[54px] right-2.5 z-20 flex flex-col items-end gap-1 select-none'
          : 'fixed bottom-4 left-4 z-20 hidden sm:flex flex-col gap-1.5 select-none'
      }
    >
      {radar.copSuspicion > 4 && (
        <div className="px-2.5 py-1 rounded border border-rose-700/80 bg-rose-950/90 text-[11px] font-mono tabular-nums text-rose-200 flex items-center justify-between gap-2 pointer-events-none">
          <span>Alert</span>
          <span>{Math.round(radar.copSuspicion)}%</span>
        </div>
      )}

      {waypoint && (
        <div
          className={`px-2 py-0.5 rounded border border-amber-600/70 bg-[#1a1409]/95 text-[10px] font-mono tabular-nums text-amber-200 flex items-center justify-between gap-1.5 pointer-events-none ${
            compact ? 'max-w-[114px]' : 'max-w-[184px]'
          }`}
        >
          <span className="flex items-center gap-1 truncate">
            <Compass className="w-3 h-3 text-amber-400 shrink-0" />
            <span className="truncate">{waypoint.label}</span>
          </span>
          <span className="text-amber-400 shrink-0">{waypointDist.toFixed(0)}m</span>
        </div>
      )}

      <button
        type="button"
        onClick={(e) => {
          e.currentTarget.blur();
          onOpenMap?.();
        }}
        title="Open Full Tactical District Map (M)"
        className={`${
          compact ? 'w-[114px]' : 'w-[184px]'
        } text-left rounded-lg border border-slate-700 hover:border-emerald-500/70 bg-[#0d1118]/95 p-1 shadow-xl transition-colors group`}
      >
        <div className="relative">
          <svg
            width={wPx}
            height={hPx}
            viewBox={`0 0 ${wPx} ${hPx}`}
            className="rounded bg-[#131823] block w-full h-auto"
          >
            {/* 6-Block Road Grid */}
            {CITY_STREETS.nsAvenues.map((ax) => (
              <g key={`ns-${ax}`}>
                <rect
                  x={toX(ax - CITY_STREETS.nsWidth / 2)}
                  y={0}
                  width={(CITY_STREETS.nsWidth / worldW) * wPx}
                  height={hPx}
                  fill="#0c1018"
                />
                <line
                  x1={toX(ax)}
                  y1={0}
                  x2={toX(ax)}
                  y2={hPx}
                  stroke="#f59e0b"
                  strokeOpacity={0.22}
                  strokeWidth={0.8}
                  strokeDasharray="4 4"
                />
              </g>
            ))}
            {CITY_STREETS.ewBoulevards.map((bz) => (
              <g key={`ew-${bz}`}>
                <rect
                  x={0}
                  y={toY(bz - CITY_STREETS.ewWidth / 2)}
                  width={wPx}
                  height={(CITY_STREETS.ewWidth / worldH) * hPx}
                  fill="#0c1018"
                />
                <line
                  x1={0}
                  y1={toY(bz)}
                  x2={wPx}
                  y2={toY(bz)}
                  stroke="#f59e0b"
                  strokeOpacity={0.22}
                  strokeWidth={0.8}
                  strokeDasharray="4 4"
                />
              </g>
            ))}

            {/* Civic Landmarks */}
            {CIVIC_SLUM_LOTS.map((lot) => {
              const lvl =
                state.civicLevels?.[lot.upgradeId] ??
                (state.cityUpgrades?.[lot.upgradeId] ? 1 : 0);
              const built = lvl > 0;
              const x = toX(lot.x - lot.w / 2);
              const y = toY(lot.z - lot.d / 2);
              const w = (lot.w / worldW) * wPx;
              const h = (lot.d / worldH) * hPx;
              return (
                <rect
                  key={lot.upgradeId}
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  rx={1.5}
                  fill={built ? '#0f766e' : '#2d231d'}
                  stroke={built ? '#2dd4bf' : '#78716c'}
                  strokeWidth={0.8}
                />
              );
            })}

            {/* Buildings */}
            {CITY_BUILDINGS.map((b) => {
              const x = toX(b.x - b.w / 2);
              const y = toY(b.z - b.d / 2);
              const w = (b.w / worldW) * wPx;
              const h = (b.d / worldH) * hPx;
              const biz = CITY_BUSINESSES.find((cb) => cb.buildingId === b.id);
              const upgraded =
                (biz && (state.ownedBusinesses?.[biz.id]?.level ?? 0) > 0) ||
                (state.buildingUpgrades?.[b.id] ?? 0) > 0;
              return (
                <rect
                  key={b.id}
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  fill={upgraded ? '#1f3f33' : '#334155'}
                  stroke={upgraded ? '#34d399' : '#475569'}
                  strokeWidth={0.75}
                />
              );
            })}

            {/* Storefronts & Rooftop Venues */}
            {CITY_BUSINESS_SPOTS.map((spot) => {
              const owned = (state.ownedBusinesses?.[spot.businessId]?.level ?? 0) > 0;
              const def = CITY_BUSINESSES.find((b) => b.id === spot.businessId);
              const bx = toX(spot.x);
              const by = toY(spot.z);
              if (def?.isRooftop) {
                return (
                  <polygon
                    key={spot.businessId}
                    points={`${bx},${by - 2.6} ${bx + 2.6},${by} ${bx},${by + 2.6} ${bx - 2.6},${by}`}
                    fill={owned ? '#10b981' : '#f59e0b'}
                    stroke="#0f172a"
                    strokeWidth={0.6}
                  />
                );
              }
              return (
                <rect
                  key={spot.businessId}
                  x={bx - 1.8}
                  y={by - 1.8}
                  width={3.6}
                  height={3.6}
                  rx={0.8}
                  fill={owned ? '#10b981' : '#38bdf8'}
                  stroke="#0f172a"
                  strokeWidth={0.6}
                />
              );
            })}

            {/* Doctor Hash (Emerald Medical Cross) */}
            {(() => {
              const dx = toX(DOCTOR_HASH_SPOT.x);
              const dy = toY(DOCTOR_HASH_SPOT.z);
              return (
                <g>
                  <circle
                    cx={dx}
                    cy={dy}
                    r={3.5}
                    fill="#064e3b"
                    stroke="#10b981"
                    strokeWidth={0.85}
                  />
                  <path
                    d={`M ${dx - 0.7} ${dy - 2.0} H ${dx + 0.7} V ${dy - 0.7} H ${dx + 2.0} V ${dy + 0.7} H ${dx + 0.7} V ${dy + 2.0} H ${dx - 0.7} V ${dy + 0.7} H ${dx - 2.0} V ${dy - 0.7} H ${dx - 0.7} Z`}
                    fill="#ecfdf5"
                  />
                </g>
              );
            })()}

            {/* Tasha Mining Co-Op (Sky Cyan LTC Node) */}
            {(() => {
              const tx = toX(TASHA_MINING_SPOT.x);
              const ty = toY(TASHA_MINING_SPOT.z);
              return (
                <g>
                  <polygon
                    points={`${tx},${ty - 3.6} ${tx + 3.6},${ty} ${tx},${ty + 3.6} ${tx - 3.6},${ty}`}
                    fill="#0c4a6e"
                    stroke="#38bdf8"
                    strokeWidth={0.85}
                  />
                  <rect
                    x={tx - 1.3}
                    y={ty - 1.3}
                    width={2.6}
                    height={2.6}
                    fill="#e0f2fe"
                  />
                </g>
              );
            })()}

            {/* Hidden Back-Alley Arms Container (Crimson-Amber Crosshair Reticle) */}
            <ArmsCrosshairGlyph
              x={toX(ARMS_DEALER_SPOT.interactX)}
              y={toY(ARMS_DEALER_SPOT.interactZ)}
              scale={0.48}
            />

            {/* Direct-Sale Street Buyers */}
            {DISTRIBUTOR_SPOTS.map((spot) => {
              const dist = DISTRIBUTORS.find((d) => d.id === spot.distributorId);
              if (!dist || FACILITY_ORDER.indexOf(dist.tierRequired) > highestTierIdx) {
                return null;
              }
              if (spot.distributorId === 'dist_dante' && !state.story?.danteNotified) {
                return null;
              }
              const isDanteIntroPending =
                spot.distributorId === 'dist_dante' && !state.story?.danteMet;
              const sx = toX(spot.x);
              const sy = toY(spot.z);
              return (
                <g key={spot.distributorId}>
                  {isDanteIntroPending && (
                    <circle
                      cx={sx}
                      cy={sy}
                      r={5.2}
                      fill="none"
                      stroke="#fbbf24"
                      strokeWidth={0.9}
                    />
                  )}
                  <circle
                    cx={sx}
                    cy={sy}
                    r={isDanteIntroPending ? 3.2 : 2.8}
                    fill="#f59e0b"
                    stroke="#451a03"
                    strokeWidth={0.8}
                  />
                </g>
              );
            })}

            {/* Distinctive Pot Leaf Grow Op Markers */}
            {GROW_PROPERTY_ORDER.map((pid) => {
              const portal = FACILITY_PORTALS[pid];
              const unlocked = Boolean(state.sites?.[pid]?.unlocked);
              const isFocused = pid === focusedSiteId;
              const gx = toX(portal.x);
              const gy = toY(portal.z);
              return (
                <g key={pid}>
                  <circle
                    cx={gx}
                    cy={gy}
                    r={4.8}
                    fill={
                      unlocked
                        ? '#064e3b'
                        : portal.kind === 'subway'
                        ? '#0c4a6e'
                        : '#1e293b'
                    }
                    stroke={
                      isFocused
                        ? '#ffffff'
                        : unlocked
                        ? '#4ade80'
                        : portal.kind === 'subway'
                        ? '#38bdf8'
                        : '#f59e0b'
                    }
                    strokeWidth={isFocused ? 1.25 : 0.85}
                  />
                  <PotLeafGlyph
                    x={gx}
                    y={gy + 0.3}
                    scale={0.39}
                    fill={
                      unlocked
                        ? '#4ade80'
                        : portal.kind === 'subway'
                        ? '#7dd3fc'
                        : '#fbbf24'
                    }
                    stroke="#052e16"
                    strokeWidth={0.9}
                  />
                </g>
              );
            })}

            {/* GPS Waypoint Dashed Route & Pin */}
            {waypoint && (
              <g>
                <line
                  x1={px}
                  y1={py}
                  x2={toX(waypoint.x)}
                  y2={toY(waypoint.z)}
                  stroke="#f59e0b"
                  strokeWidth={1.2}
                  strokeDasharray="3 2.5"
                  strokeOpacity={0.85}
                />
                <polygon
                  points={`${toX(waypoint.x)},${toY(waypoint.z) - 4} ${toX(waypoint.x) + 4},${toY(waypoint.z)} ${toX(waypoint.x)},${toY(waypoint.z) + 4} ${toX(waypoint.x) - 4},${toY(waypoint.z)}`}
                  fill="#fbbf24"
                  stroke="#1c1917"
                  strokeWidth={0.8}
                />
              </g>
            )}

            {/* Police Patrols (Fixed Proximity Radius + Overhead Alert !) */}
            {radar.cops.map((c, idx) => {
              const cx = toX(c.x);
              const cy = toY(c.z);
              const radiusPx = (5.2 / worldW) * wPx;
              const isBribed =
                c.bribed || (state.copBribes?.[c.id] ?? 0) > curDayFloat + 0.05;
              const isAlerted = !isBribed && Boolean(c.alerted);
              return (
                <g key={c.id || idx}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={radiusPx}
                    fill={isAlerted ? '#ef4444' : isBribed ? '#38bdf8' : '#f59e0b'}
                    fillOpacity={isAlerted ? 0.14 : 0.05}
                    stroke={isBribed ? '#38bdf8' : isAlerted ? '#ef4444' : '#fbbf24'}
                    strokeOpacity={isBribed ? 0.45 : isAlerted ? 0.78 : 0.42}
                    strokeWidth={isAlerted ? 1 : 0.75}
                    strokeDasharray={isBribed ? '2 2' : undefined}
                  />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={2.6}
                    fill={isBribed ? '#0284c7' : '#ef4444'}
                    stroke="#eff6ff"
                    strokeWidth={0.7}
                  />
                  {isAlerted && (
                    <text
                      x={cx}
                      y={cy - 4.2}
                      textAnchor="middle"
                      fill="#f87171"
                      fontSize="7"
                      fontFamily="monospace"
                      fontWeight="900"
                    >
                      !
                    </text>
                  )}
                </g>
              );
            })}

            {/* Active Hollow Veil Cult Hitmen */}
            {(radar.hitmen || []).map((h) => {
              const hx = toX(h.x);
              const hy = toY(h.z);
              return (
                <g key={h.id}>
                  <polygon
                    points={`${hx},${hy - 3.6} ${hx + 3.6},${hy} ${hx},${hy + 3.6} ${hx - 3.6},${hy}`}
                    fill="#e11d48"
                    stroke="#ffe4e6"
                    strokeWidth={0.8}
                  />
                </g>
              );
            })}

            {/* Vibrant Purple Player Beacon + FOV Wedge */}
            {(() => {
              const deg = (radar.playerYaw * 180) / Math.PI;
              return (
                <g>
                  <circle
                    cx={px}
                    cy={py}
                    r={6.4}
                    fill="#a855f7"
                    fillOpacity={0.22}
                    stroke="#c084fc"
                    strokeWidth={1.1}
                  />
                  <g transform={`translate(${px}, ${py}) rotate(${-deg})`}>
                    <path
                      d="M 0 0 L -8.5 16 A 18 18 0 0 0 8.5 16 Z"
                      fill="#c084fc"
                      fillOpacity={0.28}
                    />
                    <polygon
                      points="0,5.2 -3.6,-3.6 0,-1.4 3.6,-3.6"
                      fill="#a855f7"
                      stroke="#f3e8ff"
                      strokeWidth={1}
                      strokeLinejoin="round"
                    />
                  </g>
                </g>
              );
            })()}
          </svg>

          <span className="absolute top-1 left-1.5 px-1 rounded bg-[#0b0e14]/85 text-[9px] font-mono text-slate-400">
            N
          </span>
        </div>

        <div className="mt-1 px-1 flex items-center justify-between gap-1 text-[10px] font-mono text-slate-400">
          <span className="truncate">
            {radar.zone === 'city'
              ? compact
                ? 'Streets'
                : 'City Streets'
              : radar.zone === 'venue'
              ? activeVenue?.name || 'Venue'
              : focusedSiteId
              ? getGrowPropertyDef(focusedSiteId).name
              : 'Grow Op'}
          </span>
          <span className="text-emerald-400 group-hover:text-emerald-300 flex items-center gap-0.5 shrink-0">
            <MapIcon className="w-2.5 h-2.5" />
            <span>{compact ? 'Map' : 'Map [M]'}</span>
          </span>
        </div>
      </button>
    </motion.div>
  );
};
