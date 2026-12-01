import React from 'react';
import { DISTRIBUTORS, FACILITY_ORDER, FACILITY_TIERS } from '../../data/catalog';
import { getUnlockedSites } from '../../state/gameReducer';
import { FacilityTierId, GameState } from '../../types/game';
import { Building2, Check, Info, Shield, UserCheck } from 'lucide-react';

interface RentalsAppProps {
  state: GameState;
  onRentTier: (tierId: FacilityTierId) => void;
  onSwitchSite?: (tierId: FacilityTierId) => void;
}

const PRODUCT_LABEL: Record<'driedFlower' | 'curedFlower' | 'oil' | 'edibles', string> = {
  driedFlower: 'Dried Flower',
  curedFlower: 'Cured Top-Shelf',
  oil: 'Rosin Oil',
  edibles: 'Edibles',
};

export const RentalsApp: React.FC<RentalsAppProps> = ({
  state,
  onRentTier,
  onSwitchSite,
}) => {
  const unlockedSites = getUnlockedSites(state);
  const totalBays = unlockedSites.reduce(
    (sum, s) => sum + FACILITY_TIERS[s.siteId].maxGrowSlots,
    0
  );
  const totalCrew = unlockedSites.reduce((sum, s) => sum + s.employees.length, 0);
  const totalDailyRent = unlockedSites.reduce(
    (sum, s) => sum + FACILITY_TIERS[s.siteId].rentPerDayLTC,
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
            {unlockedSites.length}/{FACILITY_ORDER.length} Sites Active · {totalBays} Total Bays ·{' '}
            {totalDailyRent.toFixed(2)} LTC/d
          </div>
        </div>
        <Building2 className="w-4 h-4 text-emerald-400 shrink-0" />
      </div>

      <div className="flex-1 overflow-y-auto os-scroll p-3 space-y-3">
        <div className="p-2.5 rounded border border-blue-800/50 bg-[#131b2b] flex items-start gap-2 text-[11px] text-slate-300 leading-snug">
          <Info className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-slate-100">Own & operate every site at once:</span>{' '}
            Leasing a new property never replaces earlier facilities. All unlocked rooms keep
            growing, drying, and running crew simultaneously while sharing your empire stash.
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono tabular-nums">
          <div className="p-2 rounded border border-slate-800 bg-[#151a24] min-w-0">
            <div className="text-[10px] text-slate-400 truncate">Active Ops</div>
            <div className="text-emerald-400 font-semibold">{unlockedSites.length} / 4</div>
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

        {FACILITY_ORDER.map((tid, idx) => {
          const tier = FACILITY_TIERS[tid];
          const siteState = state.sites?.[tid];
          const isOwned = Boolean(siteState?.unlocked || tid === state.facilityTier);
          const isFocused = tid === state.activeSiteId;
          const plantedCount =
            siteState?.growSlots.filter(
              (s) =>
                s.stage === 'seedling' ||
                s.stage === 'veg' ||
                s.stage === 'flowering' ||
                s.stage === 'ready'
            ).length ?? 0;
          const crewCount = siteState?.employees.length ?? 0;

          const neededLTC = +(tier.depositLTC + 0.0005 - state.balanceLTC).toFixed(2);
          const canAfford = neededLTC <= 0;
          const unlockedBuyer = DISTRIBUTORS.find((d) => d.tierRequired === tid);

          return (
            <div
              key={tid}
              className={`p-3 rounded border space-y-2 ${
                isFocused
                  ? 'border-emerald-500/80 bg-emerald-950/25'
                  : isOwned
                  ? 'border-emerald-800/50 bg-[#141c20]'
                  : 'border-slate-800 bg-[#171c26]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-100 truncate">{tier.name}</div>
                  <div className="text-[11px] text-slate-400 truncate">{tier.subtitle}</div>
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
                        onClick={() => onSwitchSite(tid)}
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
                    onClick={() => onRentTier(tid)}
                    className={`px-3 py-1.5 text-xs font-mono font-semibold rounded whitespace-nowrap shrink-0 ${
                      canAfford
                        ? 'bg-[#345D9D] hover:bg-[#3f6eb8] text-white'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                    title={
                      canAfford
                        ? `Lease ${tier.name} alongside existing facilities`
                        : `Need ${neededLTC.toFixed(2)} more LTC to lease`
                    }
                  >
                    {canAfford
                      ? `Lease ${tier.depositLTC.toFixed(1)} LTC`
                      : `Need ${tier.depositLTC.toFixed(1)} LTC`}
                  </button>
                )}
              </div>

              <div className="text-[11px] text-slate-400 leading-snug">{tier.description}</div>

              {isOwned && (
                <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums text-emerald-300 bg-[#0e1418] px-2.5 py-1.5 rounded border border-emerald-900/50">
                  <span>
                    Active Plants: {plantedCount}/{tier.maxGrowSlots}
                  </span>
                  <span>·</span>
                  <span>
                    Crew: {crewCount}/{tier.maxEmployees}
                  </span>
                  <span>·</span>
                  <span>Running Simultaneously</span>
                </div>
              )}

              <div className="flex items-center flex-wrap gap-x-2.5 gap-y-1 text-[11px] font-mono tabular-nums text-slate-300 pt-1">
                <span>{tier.maxGrowSlots} Grow Bays</span>
                <span>·</span>
                <span>Max {tier.maxEmployees} Crew</span>
                <span>·</span>
                <span>{tier.rentPerDayLTC.toFixed(2)} LTC/day</span>
                <span>·</span>
                <span className="flex items-center gap-1 text-emerald-400">
                  <Shield className="w-3 h-3 shrink-0" /> Stealth {tier.baseStealth}%
                </span>
              </div>

              {unlockedBuyer && (
                <div className="pt-1 border-t border-slate-800/80 flex items-center justify-between gap-2 flex-wrap text-[11px]">
                  <span className="text-slate-300 flex items-center gap-1">
                    <UserCheck className="w-3 h-3 text-amber-400 shrink-0" />
                    Unlocks Buyer:{' '}
                    <span className="font-semibold text-white">{unlockedBuyer.name}</span>
                  </span>
                  <span className="font-mono text-amber-300 tabular-nums">
                    {unlockedBuyer.payoutMultiplier.toFixed(2)}x{' '}
                    {PRODUCT_LABEL[unlockedBuyer.preferredProduct]}
                  </span>
                </div>
              )}

              {!isOwned && !canAfford && (
                <div className="text-[11px] font-mono tabular-nums text-slate-400">
                  Need {neededLTC.toFixed(2)} more LTC to lease Site #{idx + 1} (keeps earlier sites running).
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
