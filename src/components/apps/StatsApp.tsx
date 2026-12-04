import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Building2,
  Coins,
  Crosshair,
  Flame,
  GraduationCap,
  HeartPulse,
  Landmark,
  ShieldAlert,
  Skull,
  Sprout,
  Trees,
} from 'lucide-react';
import { GROW_PROPERTIES, GROW_PROPERTY_ORDER } from '../../data/catalog';
import { computeDerivedLifetimeStats, getUnlockedSites } from '../../state/gameReducer';
import { GameState } from '../../types/game';

interface StatsAppProps {
  state: GameState;
}

type StatsCategoryFilter = 'all' | 'empire' | 'combat' | 'civic';

export const StatsApp: React.FC<StatsAppProps> = ({ state }) => {
  const [filter, setFilter] = useState<StatsCategoryFilter>('all');
  const d = computeDerivedLifetimeStats(state);
  const unlockedSites = getUnlockedSites(state);
  const totalGrowBays = unlockedSites.reduce(
    (sum, s) => sum + (GROW_PROPERTIES[s.siteId]?.maxGrowSlots ?? 0),
    0
  );

  const showEmpire = filter === 'all' || filter === 'empire';
  const showCombat = filter === 'all' || filter === 'combat';
  const showCivic = filter === 'all' || filter === 'civic';

  return (
    <div className="flex flex-col h-full bg-[#11151d] text-slate-100">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-800 bg-[#151a24] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-slate-100 flex items-center gap-1.5 truncate">
            <BarChart3 className="w-4 h-4 text-violet-400 shrink-0" />
            <span className="truncate">Empire &amp; Civic Statistics</span>
          </div>
          <div className="text-[11px] text-slate-400 truncate">
            Lifetime scorecard · Day {state.day}
          </div>
        </div>
        <span className="px-2 py-1 rounded bg-[#0d1118] border border-slate-700 text-[11px] font-mono tabular-nums text-emerald-300 shrink-0">
          {d.poundsSold.toFixed(2)} lbs
        </span>
      </div>

      {/* Category Filter Bar */}
      <div className="px-3 py-2 border-b border-slate-800 bg-[#131720] flex items-center gap-1 overflow-x-auto os-scroll shrink-0">
        {(
          [
            ['all', 'All Stats'],
            ['empire', 'Empire'],
            ['combat', 'Combat'],
            ['civic', 'Civic Impact'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`px-2.5 py-1 text-[11px] font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
              filter === id
                ? 'bg-[#345D9D] text-white'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/70'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Scrollable Scorecard Body */}
      <div className="flex-1 min-h-0 overflow-y-auto os-scroll p-3 space-y-3">
        {/* Category 1: Empire & Harvest */}
        {showEmpire && (
          <section className="rounded-lg border border-slate-800 bg-[#151a24] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5 uppercase tracking-wider">
                <Sprout className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Empire &amp; Harvest</span>
              </div>
              <span className="text-[10px] font-mono tabular-nums text-slate-400">
                {unlockedSites.length}/{GROW_PROPERTY_ORDER.length} Sites · {totalGrowBays} Bays
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded border border-slate-800/90 bg-[#0f131b] min-w-0">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider truncate">
                  Weed Sold
                </div>
                <div className="text-sm font-mono font-semibold tabular-nums text-emerald-400 mt-0.5 truncate">
                  {d.poundsSold.toFixed(2)} lbs
                </div>
                <div className="text-[10px] font-mono tabular-nums text-slate-400 truncate">
                  {d.totalGramsSold.toFixed(1)} g moved
                </div>
              </div>

              <div className="p-2.5 rounded border border-slate-800/90 bg-[#0f131b] min-w-0">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider truncate">
                  LTC Gained
                </div>
                <div className="text-sm font-mono font-semibold tabular-nums text-blue-400 mt-0.5 truncate">
                  +{d.totalLtcEarned.toFixed(4)} LTC
                </div>
                <div className="text-[10px] font-mono tabular-nums text-slate-400 truncate">
                  Spent {d.totalLtcSpent.toFixed(3)} LTC
                </div>
              </div>

              <div className="p-2.5 rounded border border-slate-800/90 bg-[#0f131b] min-w-0">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider truncate">
                  Plants Harvested
                </div>
                <div className="text-sm font-mono font-semibold tabular-nums text-slate-100 mt-0.5 truncate">
                  {d.plantsHarvested} plants
                </div>
                <div className="text-[10px] font-mono tabular-nums text-slate-400 truncate">
                  {d.batchesTrimmed} batches trimmed
                </div>
              </div>

              <div className="p-2.5 rounded border border-slate-800/90 bg-[#0f131b] min-w-0">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider truncate">
                  Net Cash Flow
                </div>
                <div
                  className={`text-sm font-mono font-semibold tabular-nums mt-0.5 truncate ${
                    d.netLtcFlow >= 0 ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {d.netLtcFlow >= 0 ? '+' : ''}
                  {d.netLtcFlow.toFixed(3)} LTC
                </div>
                <div className="text-[10px] font-mono tabular-nums text-slate-400 truncate">
                  Wallet {state.balanceLTC.toFixed(4)} LTC
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Category 2: Combat & Street Heat */}
        {showCombat && (
          <section className="rounded-lg border border-slate-800 bg-[#151a24] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-rose-300 flex items-center gap-1.5 uppercase tracking-wider">
                <Crosshair className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <span>Combat &amp; Street Heat</span>
              </div>
              <span className="text-[10px] font-mono tabular-nums text-slate-400">
                Heat {Math.round(state.heat)}%
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded border border-slate-800/90 bg-[#0f131b] min-w-0">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider flex items-center gap-1 truncate">
                  <Skull className="w-3 h-3 text-rose-400 shrink-0" />
                  <span>Hitmen Killed</span>
                </div>
                <div className="text-sm font-mono font-semibold tabular-nums text-rose-300 mt-0.5 truncate">
                  {d.hitmenKilled}
                </div>
                <div className="text-[10px] font-mono tabular-nums text-slate-400 truncate">
                  Hollow Veil neutralized
                </div>
              </div>

              <div className="p-2.5 rounded border border-slate-800/90 bg-[#0f131b] min-w-0">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider truncate">
                  Shots Fired
                </div>
                <div className="text-sm font-mono font-semibold tabular-nums text-amber-300 mt-0.5 truncate">
                  {d.shotsFired} rds
                </div>
                <div className="text-[10px] font-mono tabular-nums text-slate-400 truncate">
                  {(state.ownedWeapons || []).length} firearms owned
                </div>
              </div>

              <div className="p-2.5 rounded border border-slate-800/90 bg-[#0f131b] min-w-0">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider flex items-center gap-1 truncate">
                  <ShieldAlert className="w-3 h-3 text-amber-400 shrink-0" />
                  <span>Raids Survived</span>
                </div>
                <div className="text-sm font-mono font-semibold tabular-nums text-slate-100 mt-0.5 truncate">
                  {d.raidsSurvived}
                </div>
                <div className="text-[10px] font-mono tabular-nums text-slate-400 truncate">
                  Cops {Math.round(state.policeStanding ?? 78)}% standing
                </div>
              </div>

              <div className="p-2.5 rounded border border-slate-800/90 bg-[#0f131b] min-w-0">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider truncate">
                  Bribes &amp; Retainers
                </div>
                <div className="text-sm font-mono font-semibold tabular-nums text-sky-300 mt-0.5 truncate">
                  {d.bribesPaidLTC.toFixed(3)} LTC
                </div>
                <div className="text-[10px] font-mono tabular-nums text-slate-400 truncate">
                  Off-ledger protection
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Category 3: Civic & Hometown Impact */}
        {showCivic && (
          <section className="rounded-lg border border-slate-800 bg-[#151a24] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-sky-300 flex items-center gap-1.5 uppercase tracking-wider">
                <Landmark className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>Civic &amp; Hometown Impact</span>
              </div>
              <span className="text-[10px] font-mono tabular-nums text-emerald-400">
                {d.slumTransformationPct}% Rebuilt
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded border border-slate-800/90 bg-[#0f131b] min-w-0">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider flex items-center gap-1 truncate">
                  <Coins className="w-3 h-3 text-amber-400 shrink-0" />
                  <span>Economic Impact</span>
                </div>
                <div className="text-sm font-mono font-semibold tabular-nums text-amber-300 mt-0.5 truncate">
                  {d.economicContributionLTC.toFixed(2)} LTC
                </div>
                <div className="text-[10px] font-mono tabular-nums text-slate-400 truncate">
                  +{d.jobsFunded} jobs funded
                </div>
              </div>

              <div className="p-2.5 rounded border border-slate-800/90 bg-[#0f131b] min-w-0">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider flex items-center gap-1 truncate">
                  <Building2 className="w-3 h-3 text-emerald-400 shrink-0" />
                  <span>Buildings Fixed</span>
                </div>
                <div className="text-sm font-mono font-semibold tabular-nums text-emerald-400 mt-0.5 truncate">
                  {d.buildingsRenovatedCount} / {d.totalRenovatableBuildings}
                </div>
                <div className="text-[10px] font-mono tabular-nums text-slate-400 truncate">
                  {d.civicBuiltCount}/{d.totalCivicProjects} civic · {d.ownedBusinessCount}/{d.totalCityBusinesses} shops
                </div>
              </div>

              <div className="p-2.5 rounded border border-slate-800/90 bg-[#0f131b] min-w-0">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider flex items-center gap-1 truncate">
                  <GraduationCap className="w-3 h-3 text-sky-400 shrink-0" />
                  <span>Kids Educated</span>
                </div>
                <div className="text-sm font-mono font-semibold tabular-nums text-sky-300 mt-0.5 truncate">
                  {d.kidsEducated.toLocaleString()}
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  {(state.civicLevels?.publicSchool ?? 0) > 0
                    ? `Eastside School Lv.${state.civicLevels?.publicSchool}`
                    : 'Build Public School'}
                </div>
              </div>

              <div className="p-2.5 rounded border border-slate-800/90 bg-[#0f131b] min-w-0">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider flex items-center gap-1 truncate">
                  <HeartPulse className="w-3 h-3 text-rose-400 shrink-0" />
                  <span>Patients Treated</span>
                </div>
                <div className="text-sm font-mono font-semibold tabular-nums text-rose-300 mt-0.5 truncate">
                  {d.patientsTreated.toLocaleString()}
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  {(state.civicLevels?.communityHospital ?? 0) > 0
                    ? `Mercy Hospital Lv.${state.civicLevels?.communityHospital}`
                    : 'Build Community Hospital'}
                </div>
              </div>

              <div className="p-2.5 rounded border border-slate-800/90 bg-[#0f131b] min-w-0">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider flex items-center gap-1 truncate">
                  <BookOpen className="w-3 h-3 text-indigo-400 shrink-0" />
                  <span>Library Checkouts</span>
                </div>
                <div className="text-sm font-mono font-semibold tabular-nums text-indigo-300 mt-0.5 truncate">
                  {d.libraryCheckouts.toLocaleString()}
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  {(state.civicLevels?.publicLibrary ?? 0) > 0
                    ? `Carnegie Library Lv.${state.civicLevels?.publicLibrary}`
                    : 'Build Public Library'}
                </div>
              </div>

              <div className="p-2.5 rounded border border-slate-800/90 bg-[#0f131b] min-w-0">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider flex items-center gap-1 truncate">
                  <Trees className="w-3 h-3 text-emerald-400 shrink-0" />
                  <span>Park Visitors</span>
                </div>
                <div className="text-sm font-mono font-semibold tabular-nums text-emerald-300 mt-0.5 truncate">
                  {d.parkVisitors.toLocaleString()}
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  {(state.civicLevels?.greenwayPark ?? 0) > 0
                    ? `Greenway Park Lv.${state.civicLevels?.greenwayPark}`
                    : 'Restore Greenway Park'}
                </div>
              </div>
            </div>

            <div className="px-2.5 py-2 rounded border border-slate-800/90 bg-[#0f131b] flex items-center justify-between gap-2 text-[11px]">
              <span className="text-slate-300 flex items-center gap-1.5 truncate">
                <Flame className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                <span className="truncate">Fires Prevented by Station #4</span>
              </span>
              <span className="font-mono font-semibold tabular-nums text-orange-300 shrink-0">
                {d.firesPrevented.toLocaleString()}
              </span>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
