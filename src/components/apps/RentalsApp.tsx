import React from 'react';
import {
  DISTRIBUTORS,
  FACILITY_ORDER,
  FACILITY_TIERS,
  GROW_PROPERTIES,
  GROW_PROPERTY_ORDER,
} from '../../data/catalog';
import { getUnlockedSites } from '../../state/gameReducer';
import { GameState, GrowPropertyId, PropertyKind } from '../../types/game';
import { Building2, Check, Info, Layers, MapPin, Shield, TrainFront, UserCheck } from 'lucide-react';

interface RentalsAppProps {
  state: GameState;
  onRentTier: (propertyId: GrowPropertyId) => void;
  onSwitchSite?: (propertyId: GrowPropertyId) => void;
}

const PRODUCT_LABEL: Record<'driedFlower' | 'curedFlower' | 'oil' | 'edibles', string> = {
  driedFlower: 'Dried Flower',
  curedFlower: 'Cured Top-Shelf',
  oil: 'Rosin Oil',
  edibles: 'Edibles',
};

function getKindBadgeStyle(kind: PropertyKind): string {
  if (kind === 'subway') {
    return 'border-cyan-700/70 bg-cyan-950/50 text-cyan-300';
  }
  if (kind === 'stacked_2f' || kind === 'stacked_3f') {
    return 'border-amber-700/70 bg-amber-950/50 text-amber-300';
  }
  return 'border-slate-700 bg-slate-800/80 text-slate-300';
}

export const RentalsApp: React.FC<RentalsAppProps> = ({
  state,
  onRentTier,
  onSwitchSite,
}) => {
  const unlockedSites = getUnlockedSites(state);
  const totalBays = unlockedSites.reduce(
    (sum, s) => sum + (GROW_PROPERTIES[s.siteId]?.maxGrowSlots ?? 0),
    0
  );
  const totalCrew = unlockedSites.reduce((sum, s) => sum + s.employees.length, 0);
  const totalDailyRent = unlockedSites.reduce(
    (sum, s) => sum + (GROW_PROPERTIES[s.siteId]?.rentPerDayLTC ?? 0),
    0
  );

  return (
    <div className="flex flex-col h-full bg-[#11151d] text-slate-100">
      <div className="px-4 py-3 border-b border-slate-800 bg-[#151a24] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-slate-100 truncate">
            Multi-Site Grow Leases
          </div>
          <div className="text-[11px] text-slate-400 truncate">
            {unlockedSites.length}/{GROW_PROPERTY_ORDER.length} Properties · {totalBays} Total Bays ·{' '}
            {totalDailyRent.toFixed(2)} LTC/d
          </div>
        </div>
        <Building2 className="w-4 h-4 text-emerald-400 shrink-0" />
      </div>

      <div className="flex-1 overflow-y-auto os-scroll p-3 space-y-3">
        {unlockedSites.length <= 1 && state.sites?.prop_childhood_home?.unlocked ? (
          <div className="p-2.5 rounded border border-emerald-700/60 bg-emerald-950/25 flex items-start gap-2 text-[11px] text-emerald-100 leading-snug">
            <MapPin className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-emerald-300">
                Childhood House Active (208 Maple Rowhouse · 2 Bays):
              </span>{' '}
              Grow rent-free at home, then expand by leasing 214 Oak Duplex Basement, Westside
              Subway, or Tier 2–4 properties below. All unlocked sites run simultaneously.
            </div>
          </div>
        ) : unlockedSites.length === 0 ? (
          <div className="p-3 rounded border border-amber-600/70 bg-amber-950/30 flex items-start gap-2 text-[11px] text-amber-100 leading-snug">
            <MapPin className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-amber-300">
                Choose your starter grow op!
              </span>{' '}
              Pick any Tier 1 space below or walk up to any amber door on the map.
            </div>
          </div>
        ) : (
          <div className="p-2.5 rounded border border-blue-800/50 bg-[#131b2b] flex items-start gap-2 text-[11px] text-slate-300 leading-snug">
            <Info className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-slate-100">Own &amp; operate every site at once:</span>{' '}
              Leasing a new property never replaces earlier facilities. All unlocked houses,
              subways, and stacked lofts keep running simultaneously while sharing your empire stash.
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono tabular-nums">
          <div className="p-2 rounded border border-slate-800 bg-[#151a24] min-w-0">
            <div className="text-[10px] text-slate-400 truncate">Active Ops</div>
            <div className="text-emerald-400 font-semibold">
              {unlockedSites.length} / {GROW_PROPERTY_ORDER.length}
            </div>
          </div>
          <div className="p-2 rounded border border-slate-800 bg-[#151a24] min-w-0">
            <div className="text-[10px] text-slate-400 truncate">Empire Bays</div>
            <div className="text-sky-300 font-semibold">{totalBays} bays</div>
          </div>
          <div className="p-2 rounded border border-slate-800 bg-[#151a24] min-w-0">
            <div className="text-[10px] text-slate-400 truncate">Assigned Crew</div>
            <div className="text-amber-300 font-semibold">{totalCrew} staff</div>
          </div>
        </div>

        {FACILITY_ORDER.map((tid, tierIdx) => {
          const tierMeta = FACILITY_TIERS[tid];
          const propsInTier = GROW_PROPERTY_ORDER.map((pid) => GROW_PROPERTIES[pid]).filter(
            (p) => p.tierId === tid
          );
          const unlockedBuyer = DISTRIBUTORS.find((d) => d.tierRequired === tid);

          return (
            <div key={tid} className="space-y-2 pt-1">
              <div className="px-2 py-1.5 rounded bg-[#141923] border border-slate-800/90 flex items-center justify-between gap-2 flex-wrap">
                <div className="min-w-0">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-400 font-semibold">
                    Tier {tierIdx + 1} · {tierMeta.name} Class
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">{tierMeta.subtitle}</div>
                </div>
                {unlockedBuyer && (
                  <span className="text-[10px] font-mono text-amber-300 flex items-center gap-1 shrink-0">
                    <UserCheck className="w-3 h-3 text-amber-400 shrink-0" />
                    Unlocks {unlockedBuyer.name} ({unlockedBuyer.payoutMultiplier.toFixed(2)}x{' '}
                    {PRODUCT_LABEL[unlockedBuyer.preferredProduct]})
                  </span>
                )}
              </div>

              {propsInTier.map((prop) => {
                const siteState = state.sites?.[prop.id];
                const isOwned = Boolean(siteState?.unlocked);
                const isFocused = prop.id === state.activeSiteId;
                const plantedCount =
                  siteState?.growSlots.filter(
                    (s) =>
                      s.stage === 'seedling' ||
                      s.stage === 'veg' ||
                      s.stage === 'flowering' ||
                      s.stage === 'ready'
                  ).length ?? 0;
                const crewCount = siteState?.employees.length ?? 0;

                const fee = prop.depositLTC > 0 ? 0.0005 : 0;
                const neededLTC = +(prop.depositLTC + fee - state.balanceLTC).toFixed(2);
                const canAfford = neededLTC <= 0;

                return (
                  <div
                    key={prop.id}
                    className={`p-3 rounded border space-y-2 ${
                      isFocused
                        ? 'border-emerald-500/80 bg-emerald-950/25'
                        : isOwned
                        ? 'border-emerald-800/50 bg-[#141c20]'
                        : 'border-slate-800 bg-[#171c26]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="text-xs font-semibold text-slate-100 truncate">
                          {prop.name}
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded border inline-flex items-center gap-1 ${getKindBadgeStyle(
                              prop.kind
                            )}`}
                          >
                            {prop.kind === 'subway' ? (
                              <TrainFront className="w-2.5 h-2.5 shrink-0" />
                            ) : prop.kind === 'stacked_2f' || prop.kind === 'stacked_3f' ? (
                              <Layers className="w-2.5 h-2.5 shrink-0" />
                            ) : (
                              <Building2 className="w-2.5 h-2.5 shrink-0" />
                            )}
                            <span>{prop.kindLabel}</span>
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">
                            {prop.districtLabel}
                          </span>
                        </div>
                      </div>

                      {isOwned ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isFocused ? (
                            <span className="text-[11px] font-medium text-emerald-400 flex items-center gap-1 whitespace-nowrap">
                              <Check className="w-3.5 h-3.5" /> Focused
                            </span>
                          ) : onSwitchSite ? (
                            <button
                              type="button"
                              onClick={() => onSwitchSite(prop.id)}
                              className="px-2.5 py-1 text-[11px] font-semibold rounded bg-emerald-700 hover:bg-emerald-600 text-white whitespace-nowrap"
                            >
                              Manage Site
                            </button>
                          ) : (
                            <span className="text-[11px] font-medium text-emerald-400 flex items-center gap-1 whitespace-nowrap">
                              <Check className="w-3.5 h-3.5" /> Running
                            </span>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onRentTier(prop.id)}
                          className={`px-3 py-1.5 text-xs font-mono font-semibold rounded whitespace-nowrap shrink-0 ${
                            canAfford
                              ? 'bg-[#345D9D] hover:bg-[#3f6eb8] text-white'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                          title={
                            canAfford
                              ? `Lease ${prop.name}`
                              : `Need ${neededLTC.toFixed(2)} more LTC to lease`
                          }
                        >
                          {prop.depositLTC <= 0
                            ? 'Lease Free (0 Ł)'
                            : canAfford
                            ? `Lease ${prop.depositLTC.toFixed(2)} LTC`
                            : `Need ${prop.depositLTC.toFixed(2)} LTC`}
                        </button>
                      )}
                    </div>

                    <div className="text-[11px] text-slate-400 leading-snug">
                      {prop.description}
                    </div>

                    {isOwned && (
                      <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums text-emerald-300 bg-[#0e1418] px-2.5 py-1.5 rounded border border-emerald-900/50">
                        <span>
                          Plants: {plantedCount}/{prop.maxGrowSlots}
                        </span>
                        <span>·</span>
                        <span>
                          Crew: {crewCount}/{prop.maxEmployees}
                        </span>
                        <span>·</span>
                        <span>Running Simultaneously</span>
                      </div>
                    )}

                    <div className="flex items-center flex-wrap gap-x-2.5 gap-y-1 text-[11px] font-mono tabular-nums text-slate-300 pt-0.5">
                      <span>{prop.maxGrowSlots} Grow Bays</span>
                      <span>·</span>
                      <span>Max {prop.maxEmployees} Crew</span>
                      <span>·</span>
                      <span>{prop.rentPerDayLTC.toFixed(2)} LTC/day</span>
                      <span>·</span>
                      <span className="flex items-center gap-1 text-emerald-400">
                        <Shield className="w-3 h-3 shrink-0" /> Stealth {prop.baseStealth}%
                      </span>
                    </div>

                    {!isOwned && !canAfford && (
                      <div className="text-[11px] font-mono tabular-nums text-slate-400">
                        Need {neededLTC.toFixed(2)} more LTC to lease {prop.name}.
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
};
