import React from 'react';
import { motion } from 'motion/react';
import { Compass, Map as MapIcon } from 'lucide-react';
import {
  CITY_BUILDINGS,
  CITY_BUSINESS_SPOTS,
  CIVIC_SLUM_LOTS,
  DISTRIBUTOR_SPOTS,
  FACILITY_PORTALS,
} from '../data/cityMap';
import { CITY_BUSINESSES, FACILITY_ORDER, FACILITY_TIERS } from '../data/catalog';
import { GameState, MapWaypoint, RadarSnapshot } from '../types/game';

interface StreetRadarProps {
  state: GameState;
  radar: RadarSnapshot;
  waypoint?: MapWaypoint | null;
  onOpenMap?: () => void;
}

export const StreetRadar: React.FC<StreetRadarProps> = ({
  state,
  radar,
  waypoint = null,
  onOpenMap,
}) => {
  const size = 160;
  const worldSpan = 72; // -36..36 covers -34..34 city bounds
  const toPx = (v: number) => ((v + 36) / worldSpan) * size;

  const focusedSiteId = state.activeSiteId || state.facilityTier;
  const activePortal = FACILITY_PORTALS[focusedSiteId];
  const px = radar.zone === 'city' ? toPx(radar.playerX) : toPx(activePortal.x);
  const py = radar.zone === 'city' ? toPx(radar.playerZ) : toPx(activePortal.z);
  const playerXWorld = radar.zone === 'city' ? radar.playerX : activePortal.x;
  const playerZWorld = radar.zone === 'city' ? radar.playerZ : activePortal.z;
  const curDayFloat = state.day + state.dayProgress / 100;

  const waypointDist = waypoint
    ? Math.hypot(waypoint.x - playerXWorld, waypoint.z - playerZWorld)
    : 0;

  return (
    <motion.div
      initial={{ opacity: 0, x: -16 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="fixed bottom-4 left-4 z-20 hidden sm:flex flex-col gap-1.5 select-none"
    >
      {radar.copSuspicion > 4 && (
        <div className="px-2.5 py-1 rounded border border-rose-700/80 bg-rose-950/90 text-[11px] font-mono tabular-nums text-rose-200 flex items-center justify-between pointer-events-none">
          <span>Patrol Alert</span>
          <span>{Math.round(radar.copSuspicion)}%</span>
        </div>
      )}

      {waypoint && (
        <div className="px-2.5 py-1 rounded border border-amber-600/70 bg-[#1a1409]/95 text-[10px] font-mono tabular-nums text-amber-200 flex items-center justify-between gap-2 pointer-events-none max-w-[168px]">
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
        className="w-[168px] text-left rounded-lg border border-slate-700 hover:border-emerald-500/70 bg-[#0d1118]/95 p-1 shadow-xl transition-colors group"
      >
        <div className="relative">
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className="rounded bg-[#131823] block"
          >
            {/* Central crossroad lines */}
            <rect x={toPx(-4)} y={0} width={(8 / worldSpan) * size} height={size} fill="#0c1018" />
            <rect x={0} y={toPx(-4)} width={size} height={(8 / worldSpan) * size} fill="#0c1018" />
            <line
              x1={toPx(0)}
              y1={0}
              x2={toPx(0)}
              y2={size}
              stroke="#f59e0b"
              strokeOpacity={0.22}
              strokeWidth={0.8}
              strokeDasharray="4 4"
            />
            <line
              x1={0}
              y1={toPx(0)}
              x2={size}
              y2={toPx(0)}
              stroke="#f59e0b"
              strokeOpacity={0.22}
              strokeWidth={0.8}
              strokeDasharray="4 4"
            />

            {/* Civic Slum Lots -> Modern Civic Landmarks */}
            {CIVIC_SLUM_LOTS.map((lot) => {
              const built = Boolean(state.cityUpgrades?.[lot.upgradeId]);
              const x = toPx(lot.x - lot.w / 2);
              const y = toPx(lot.z - lot.d / 2);
              const w = (lot.w / worldSpan) * size;
              const h = (lot.d / worldSpan) * size;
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
              const x = toPx(b.x - b.w / 2);
              const y = toPx(b.z - b.d / 2);
              const w = (b.w / worldSpan) * size;
              const h = (b.d / worldSpan) * size;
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
                  strokeWidth={0.8}
                />
              );
            })}

            {/* Facility Portals (Green = Unlocked/Active, Slate = Leasable) */}
            {FACILITY_ORDER.map((tid) => {
              const portal = FACILITY_PORTALS[tid];
              const unlocked = Boolean(state.sites?.[tid]?.unlocked || tid === state.facilityTier);
              const isFocused = tid === focusedSiteId;
              return (
                <rect
                  key={tid}
                  x={toPx(portal.x) - 3.5}
                  y={toPx(portal.z) - 3.5}
                  width={7}
                  height={7}
                  rx={1.2}
                  fill={unlocked ? '#22c55e' : '#64748b'}
                  stroke={isFocused ? '#ffffff' : '#052e16'}
                  strokeWidth={isFocused ? 1.2 : 0.8}
                />
              );
            })}

            {/* Storefronts (Sky = Buyable, Emerald = Owned) */}
            {CITY_BUSINESS_SPOTS.map((spot) => {
              const owned = (state.ownedBusinesses?.[spot.businessId]?.level ?? 0) > 0;
              const bx = toPx(spot.x);
              const by = toPx(spot.z);
              return (
                <rect
                  key={spot.businessId}
                  x={bx - 2.3}
                  y={by - 2.3}
                  width={4.6}
                  height={4.6}
                  rx={0.9}
                  fill={owned ? '#10b981' : '#38bdf8'}
                  stroke="#0f172a"
                  strokeWidth={0.7}
                />
              );
            })}

            {/* Distributors with active orders (Gold circles) */}
            {DISTRIBUTOR_SPOTS.map((spot) => {
              const hasOrder = state.activeOrders.some(
                (o) => o.distributorId === spot.distributorId
              );
              if (!hasOrder) return null;
              const sx = toPx(spot.x);
              const sy = toPx(spot.z);
              return (
                <circle
                  key={spot.distributorId}
                  cx={sx}
                  cy={sy}
                  r={3.2}
                  fill="#f59e0b"
                  stroke="#451a03"
                  strokeWidth={0.9}
                />
              );
            })}

            {/* GPS Waypoint Dashed Route & Pin */}
            {waypoint && (
              <g>
                <line
                  x1={px}
                  y1={py}
                  x2={toPx(waypoint.x)}
                  y2={toPx(waypoint.z)}
                  stroke="#f59e0b"
                  strokeWidth={1.1}
                  strokeDasharray="3 2.5"
                  strokeOpacity={0.8}
                />
                <polygon
                  points={`${toPx(waypoint.x)},${toPx(waypoint.z) - 4} ${toPx(waypoint.x) + 4},${toPx(waypoint.z)} ${toPx(waypoint.x)},${toPx(waypoint.z) + 4} ${toPx(waypoint.x) - 4},${toPx(waypoint.z)}`}
                  fill="#fbbf24"
                  stroke="#1c1917"
                  strokeWidth={0.8}
                />
              </g>
            )}

            {/* Police Patrols (Sky Blue when Bribed, Yellow/Red when Active) */}
            {radar.cops.map((c, idx) => {
              const cx = toPx(c.x);
              const cy = toPx(c.z);
              const fx = Math.sin(c.yaw) * 10;
              const fz = Math.cos(c.yaw) * 10;
              const isBribed =
                c.bribed || (state.copBribes?.[c.id] ?? 0) > curDayFloat + 0.05;
              return (
                <g key={c.id || idx}>
                  <line
                    x1={cx}
                    y1={cy}
                    x2={cx + fx}
                    y2={cy + fz}
                    stroke={isBribed ? '#38bdf8' : '#facc15'}
                    strokeWidth={2}
                    strokeOpacity={0.6}
                  />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={2.9}
                    fill={isBribed ? '#0284c7' : '#ef4444'}
                    stroke="#eff6ff"
                    strokeWidth={0.7}
                  />
                </g>
              );
            })}

            {/* Player Marker + Live FOV Wedge */}
            {(() => {
              const deg = (radar.playerYaw * 180) / Math.PI;
              return (
                <g transform={`translate(${px}, ${py}) rotate(${-deg})`}>
                  <path
                    d="M 0 0 L -8 15 A 17 17 0 0 0 8 15 Z"
                    fill="#34d399"
                    fillOpacity={0.22}
                  />
                  <polygon
                    points="0,4.8 -3.3,-3.6 3.3,-3.6"
                    fill="#34d399"
                    stroke="#022c22"
                    strokeWidth={0.9}
                  />
                </g>
              );
            })()}
          </svg>

          <span className="absolute top-1 left-1.5 px-1 rounded bg-[#0b0e14]/85 text-[9px] font-mono text-slate-400">
            N
          </span>
        </div>

        <div className="mt-1 px-1 flex items-center justify-between gap-1.5 text-[10px] font-mono text-slate-400">
          <span className="truncate">
            {radar.zone === 'city'
              ? 'City Streets'
              : FACILITY_TIERS[focusedSiteId].name}
          </span>
          <span className="text-emerald-400 group-hover:text-emerald-300 flex items-center gap-1 shrink-0">
            <MapIcon className="w-2.5 h-2.5" />
            <span>Map [M]</span>
          </span>
        </div>
      </button>
    </motion.div>
  );
};
