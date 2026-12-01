import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Briefcase,
  Building,
  Building2,
  Check,
  Coins,
  Flame,
  GraduationCap,
  HeartPulse,
  Landmark,
  Lightbulb,
  Route,
  Shield,
  ShieldCheck,
  Sparkles,
  Store,
  Trees,
} from 'lucide-react';
import { BUILDING_RENOVATIONS, CITY_BUSINESSES, CITY_UPGRADES } from '../../data/catalog';
import { getCityCivicModifiers } from '../../state/gameReducer';
import { CityBusinessId, CityUpgradeId, GameState } from '../../types/game';

interface CivicCityAppProps {
  state: GameState;
  initialBusinessId?: CityBusinessId | null;
  onBuyBusiness: (businessId: CityBusinessId) => void;
  onUpgradeBusiness: (businessId: CityBusinessId) => void;
  onBuyCityUpgrade: (upgradeId: CityUpgradeId) => void;
  onOpenEconomy?: () => void;
}

type CivicTab = 'overview' | 'civic' | 'storefronts';

const UPGRADE_ICONS: Record<CityUpgradeId, React.ComponentType<{ className?: string }>> = {
  streetlights: Lightbulb,
  repavedRoads: Route,
  greenwayPark: Trees,
  transitShelters: Building,
  publicLibrary: BookOpen,
  publicSchool: GraduationCap,
  fireStation: Flame,
  policeStation: Shield,
  communityHospital: HeartPulse,
  newApartments: Building2,
};

export const CivicCityApp: React.FC<CivicCityAppProps> = ({
  state,
  initialBusinessId,
  onBuyBusiness,
  onUpgradeBusiness,
  onBuyCityUpgrade,
  onOpenEconomy,
}) => {
  const [tab, setTab] = useState<CivicTab>(initialBusinessId ? 'storefronts' : 'overview');

  useEffect(() => {
    if (initialBusinessId) {
      setTab('storefronts');
    }
  }, [initialBusinessId]);

  const civic = getCityCivicModifiers(state);
  const owned = state.ownedBusinesses || ({} as GameState['ownedBusinesses']);
  const upgrades = state.cityUpgrades || ({} as GameState['cityUpgrades']);
  const civicLevels = state.civicLevels || ({} as GameState['civicLevels']);
  const getCivicLevel = (id: CityUpgradeId) => civicLevels[id] ?? (upgrades[id] ? 1 : 0);
  const buildingUpgrades = state.buildingUpgrades || {};
  const renovatedExteriorsCount = BUILDING_RENOVATIONS.filter(
    (b) => (buildingUpgrades[b.buildingId] ?? 0) > 0
  ).length;

  const landmarkChecklist: Array<{ id: CityUpgradeId; label: string }> = [
    { id: 'greenwayPark', label: 'Park' },
    { id: 'publicLibrary', label: 'Library' },
    { id: 'publicSchool', label: 'School' },
    { id: 'fireStation', label: 'Fire Dept' },
    { id: 'policeStation', label: 'Precinct' },
    { id: 'communityHospital', label: 'Hospital' },
    { id: 'newApartments', label: 'Apartments' },
    { id: 'streetlights', label: 'LED Grid' },
    { id: 'repavedRoads', label: 'Bike Lanes' },
    { id: 'transitShelters', label: 'Transit' },
  ];

  const civicLandmarks = CITY_UPGRADES.filter((u) => u.category === 'civic_landmark');
  const infraWorks = CITY_UPGRADES.filter((u) => u.category === 'infrastructure');

  return (
    <div className="flex flex-col h-full bg-[#11151d] text-slate-100">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-800 bg-[#151a24] flex items-center justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-slate-100 flex items-center gap-1.5 truncate">
            <Landmark className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="truncate">Civic & City Hub</span>
          </div>
          <div className="text-[11px] text-slate-400 truncate">
            7 Landmarks (Lv.1–3) · 9 Businesses · Economic Footprint
          </div>
        </div>
        <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded shrink-0">
          {(
            [
              ['overview', 'Impact Overview'],
              ['civic', 'Civic Builds'],
              ['storefronts', 'Storefronts'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-2 py-1 text-[11px] font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
                tab === id ? 'bg-[#345D9D] text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* 4-Metric District Telemetry Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 px-3 pt-3 shrink-0">
        <div className="p-2.5 rounded border border-slate-800 bg-[#151a24] min-w-0">
          <div className="text-[10px] text-slate-400 uppercase tracking-wider truncate">
            City Rebuilt
          </div>
          <div className="text-xs font-mono font-semibold tabular-nums text-emerald-400 mt-0.5 truncate">
            {civic.slumTransformationPct}% · {civic.vitalityScore}/100
          </div>
        </div>
        <div className="p-2.5 rounded border border-slate-800 bg-[#151a24] min-w-0">
          <div className="text-[10px] text-slate-400 uppercase tracking-wider truncate">
            Jobs Funded
          </div>
          <div className="text-xs font-mono font-semibold tabular-nums text-sky-400 mt-0.5 truncate">
            +{civic.jobsFunded} ({civic.totalBaselineJobs + civic.jobsFunded})
          </div>
        </div>
        <div className="p-2.5 rounded border border-slate-800 bg-[#151a24] min-w-0">
          <div className="text-[10px] text-slate-400 uppercase tracking-wider truncate">
            Daily Shop Profit
          </div>
          <div className="text-xs font-mono font-semibold tabular-nums text-blue-400 mt-0.5 truncate">
            +{civic.dailyProfitLTC.toFixed(2)} LTC/d
          </div>
        </div>
        <div className="p-2.5 rounded border border-slate-800 bg-[#151a24] min-w-0">
          <div className="text-[10px] text-slate-400 uppercase tracking-wider truncate">
            Total Stimulated
          </div>
          <div className="text-xs font-mono font-semibold tabular-nums text-amber-300 mt-0.5 truncate">
            {civic.totalStimulatedLTC.toFixed(2)} LTC
          </div>
        </div>
      </div>

      {/* Scrollable Tab Body */}
      <div className="flex-1 min-h-0 overflow-y-auto os-scroll p-3 space-y-3">
        {tab === 'overview' && (
          <div className="space-y-3">
            {/* Slum-to-Modern Transformation Bar & Landmarks */}
            <div className="p-3 rounded-lg border border-slate-800 bg-[#171c26] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Slum-to-Modern District Progress</span>
                </div>
                <span className="text-xs font-mono font-semibold tabular-nums text-emerald-400 shrink-0">
                  {civic.slumTransformationPct}% Rebuilt
                </span>
              </div>

              <div className="h-2.5 w-full rounded bg-slate-900 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${civic.slumTransformationPct}%` }}
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-[10px] font-mono">
                {landmarkChecklist.map((item) => {
                  const lvl = getCivicLevel(item.id);
                  const built = lvl > 0;
                  return (
                    <div
                      key={item.id}
                      className={`px-2 py-1 rounded border flex items-center justify-between gap-1 ${
                        built
                          ? 'border-emerald-700/70 bg-emerald-950/35 text-emerald-300'
                          : 'border-slate-800 bg-[#11151d] text-slate-500'
                      }`}
                    >
                      <span className="truncate">{item.label}</span>
                      <span className="shrink-0">{built ? `Lv.${lvl}` : '--'}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Your Enterprise vs Greater Economy */}
            <div className="p-3 rounded-lg border border-slate-800 bg-[#171c26] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Your Enterprise vs. Greater Economy</span>
                </div>
                <span className="text-xs font-mono font-semibold tabular-nums text-emerald-400 shrink-0">
                  {civic.enterpriseSharePct.toFixed(1)}% Share
                </span>
              </div>

              <div className="h-3 w-full rounded bg-slate-900 overflow-hidden flex">
                <div
                  className="bg-slate-600 h-full transition-all"
                  style={{ width: `${Math.max(4, 100 - civic.enterpriseSharePct)}%` }}
                  title="Baseline Local District Output"
                />
                <div
                  className="bg-emerald-500 h-full transition-all"
                  style={{ width: `${civic.enterpriseSharePct}%` }}
                  title="Your Enterprise Daily Injection"
                />
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono tabular-nums">
                <div className="p-2 rounded bg-[#0d1118] border border-slate-800/80 min-w-0">
                  <div className="text-[10px] text-slate-400 truncate">Baseline City</div>
                  <div className="text-slate-200 font-semibold mt-0.5 truncate">
                    {civic.baselineDistrictDailyLTC.toFixed(2)} Ł/d
                  </div>
                </div>
                <div className="p-2 rounded bg-[#0d1118] border border-slate-800/80 min-w-0">
                  <div className="text-[10px] text-slate-400 truncate">Your Injection</div>
                  <div className="text-emerald-400 font-semibold mt-0.5 truncate">
                    +{(civic.enterpriseDailyStimulusLTC + civic.dailyProfitLTC).toFixed(2)} Ł/d
                  </div>
                </div>
                <div className="p-2 rounded bg-[#0d1118] border border-slate-800/80 min-w-0">
                  <div className="text-[10px] text-slate-400 truncate">Greater District</div>
                  <div className="text-amber-300 font-semibold mt-0.5 truncate">
                    {civic.greaterDistrictDailyLTC.toFixed(2)} Ł/d
                  </div>
                </div>
              </div>
            </div>

            {/* Plain-English Cash-Flow Loop Breakdown */}
            <div className="p-3 rounded-lg border border-slate-800 bg-[#171c26] space-y-2">
              <div className="text-xs font-semibold text-slate-100">
                How Your Money Moves the City
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Every LTC spent on facility rent, crew payroll, supplies, storefront deeds, and civic reconstruction circulates directly into local households without bank middlemen.
              </p>

              <div className="space-y-1 text-[11px]">
                {[
                  [
                    '1. Daily Ops & Payroll Outflow',
                    `${(civic.dailyRentOutflow + civic.dailyWagesOutflow).toFixed(2)} LTC/d rent + wages`,
                  ],
                  [
                    '2. Owned Storefront Spillover',
                    `+${civic.dailySpilloverLTC.toFixed(2)} LTC/d local wages (${civic.ownedCount}/9 shops)`,
                  ],
                  [
                    '3. Street Buyer Demand Multiplier',
                    `${(state.streetDemandMultiplier * 100).toFixed(0)}% buyer prices (+${Math.round(civic.demandBonus * 100)}% permanent)`,
                  ],
                  [
                    '4. Civic Stealth & Precinct Shield',
                    `-${civic.civicMitigation} heat cover${civic.precinctCover > 0 ? ` (Precinct -${civic.precinctCover}, Raid ${civic.raidThreshold}%)` : civic.fireHeatRelief > 0 ? ` (Fire -${civic.fireHeatRelief})` : ''}`,
                  ],
                  [
                    '5. Cumulative Civic + Supply Spend',
                    `${civic.directSpendStimulusLTC.toFixed(2)} LTC direct + ${civic.cumulativeSpilloverLTC.toFixed(2)} LTC spillover`,
                  ],
                ].map(([step, val]) => (
                  <div
                    key={step}
                    className="flex items-center justify-between gap-2 py-1 border-b border-slate-800/70 last:border-0"
                  >
                    <span className="text-slate-300 truncate">{step}</span>
                    <span className="font-mono tabular-nums text-emerald-300 shrink-0">{val}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Sector Liquidity Snapshot */}
            <div className="p-3 rounded-lg border border-slate-800 bg-[#171c26] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span>District Sector Liquidity</span>
                </span>
                {onOpenEconomy && (
                  <button
                    type="button"
                    onClick={onOpenEconomy}
                    className="text-[11px] text-blue-400 hover:text-blue-300 flex items-center gap-0.5 whitespace-nowrap shrink-0"
                  >
                    <span>ChainFlow</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                )}
              </div>

              {(
                ['neighborhood', 'street_demand', 'hydro_supply', 'freight_hardware', 'utilities'] as const
              ).map((secId) => {
                const sec = state.economySectors[secId];
                if (!sec) return null;
                return (
                  <div key={secId} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] gap-2">
                      <span className="text-slate-300 truncate">{sec.name}</span>
                      <span className="font-mono tabular-nums text-emerald-400 shrink-0">
                        +{sec.inflowLTC.toFixed(2)} Ł · {sec.vitalityIndex.toFixed(0)}/100
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded bg-slate-900 overflow-hidden">
                      <div
                        className="h-full bg-[#345D9D]"
                        style={{ width: `${Math.min(100, sec.vitalityIndex)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'civic' && (
          <div className="space-y-3">
            <div className="p-2.5 rounded border border-slate-800 bg-[#151a24] text-[11px] text-slate-300 flex items-center justify-between gap-2 flex-wrap">
              <span>
                Civic Builds:{' '}
                <strong className="font-mono text-emerald-400">
                  {civic.districtUpgradesCount}/{CITY_UPGRADES.length}
                </strong>
                {' · '}Total Tiers:{' '}
                <strong className="font-mono text-sky-400">
                  {civic.districtCivicLevelsTotal}/{CITY_UPGRADES.length * 3}
                </strong>
              </span>
              <span className="text-slate-400">Upgrades Lv.1 → Lv.3 transform 3D city</span>
            </div>

            {[
              { heading: 'Civic Landmarks (Lv.1–Lv.3 Reconstruction)', items: civicLandmarks },
              { heading: 'District Street Infrastructure (Lv.1–Lv.3)', items: infraWorks },
            ].map((section) => (
              <div key={section.heading} className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-0.5">
                  {section.heading}
                </div>
                {section.items.map((u) => {
                  const lvl = getCivicLevel(u.id);
                  const built = lvl > 0;
                  const isMax = lvl >= 3;
                  const curIdx = built ? Math.min(2, lvl - 1) : 0;
                  const nextIdx = built ? Math.min(2, lvl) : 0;
                  const nextCost = lvl === 0 ? u.costLTC : isMax ? 0 : u.upgradeCosts[lvl - 1];
                  const canAfford = state.balanceLTC >= nextCost + 0.0004;
                  const Icon = UPGRADE_ICONS[u.id] || Building;
                  return (
                    <div
                      key={u.id}
                      className={`p-3 rounded-lg border space-y-2 ${
                        built
                          ? 'border-emerald-700/60 bg-[#121e1b]'
                          : 'border-slate-800 bg-[#171c26]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-100 flex items-center gap-1.5 truncate">
                            <Icon
                              className={`w-3.5 h-3.5 shrink-0 ${
                                built ? 'text-emerald-400' : 'text-amber-400'
                              }`}
                            />
                            <span className="truncate">{u.name}</span>
                          </div>
                          <div className="text-[11px] text-sky-300/90 truncate">
                            {built ? `Lv.${lvl}/3 · ${u.levelNames[curIdx]}` : u.lotLabel}
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-mono font-semibold whitespace-nowrap shrink-0 ${
                            isMax
                              ? 'text-emerald-400'
                              : built
                              ? 'text-sky-300'
                              : 'text-blue-400'
                          }`}
                        >
                          {isMax ? 'Max Lv.3' : `${nextCost.toFixed(2)} LTC`}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-300 leading-snug">{u.description}</p>

                      <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] font-mono tabular-nums text-emerald-300/90">
                        <span>{built ? u.levelPerks[curIdx] : u.levelPerks[0]}</span>
                        <span className="text-slate-400">
                          +{u.jobsLevels[built ? curIdx : 0]} jobs
                        </span>
                      </div>

                      {isMax ? (
                        <div className="py-1.5 px-3 rounded bg-emerald-950/60 border border-emerald-800/60 text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1.5">
                          <Check className="w-3.5 h-3.5 shrink-0" />
                          <span>Flagship Level 3 Active</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onBuyCityUpgrade(u.id)}
                          className="w-full py-2 px-3 rounded bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-semibold font-mono tabular-nums flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                        >
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {built
                              ? `Upgrade Lv.${lvl + 1}: ${u.levelNames[nextIdx]} (${nextCost.toFixed(2)} LTC)`
                              : `Fund Construction → Lv.1 (${nextCost.toFixed(2)} LTC)`}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        )}

        {tab === 'storefronts' && (
          <div className="space-y-2.5">
            <div className="p-2.5 rounded border border-slate-800 bg-[#151a24] text-[11px] text-slate-300 flex items-center justify-between gap-2 flex-wrap">
              <span>
                Owned Storefronts:{' '}
                <strong className="font-mono text-emerald-400">
                  {civic.ownedCount}/{CITY_BUSINESSES.length}
                </strong>
                {' · '}Exteriors:{' '}
                <strong className="font-mono text-amber-300">
                  {renovatedExteriorsCount}/{BUILDING_RENOVATIONS.length}
                </strong>
              </span>
              <span className="font-mono tabular-nums text-slate-400">
                Shop Demand +{Math.round(civic.demandBonus * 100)}% · Heat Cover -{civic.civicMitigation}
              </span>
            </div>

            {CITY_BUSINESSES.map((biz) => {
              const st = owned[biz.id] || {
                level: 0,
                boughtDay: null,
                totalProfitLTC: 0,
                totalSpilloverLTC: 0,
              };
              const isOwned = st.level > 0;
              const isMax = st.level >= 3;
              const isFocused = initialBusinessId === biz.id;
              const nextCost = !isOwned
                ? biz.buyCostLTC
                : isMax
                ? 0
                : biz.upgradeCosts[st.level - 1];
              const canAfford = state.balanceLTC >= nextCost + 0.0004;
              const curIdx = isOwned ? st.level - 1 : 0;

              return (
                <div
                  key={biz.id}
                  className={`p-3 rounded-lg border space-y-2 ${
                    isFocused
                      ? 'border-sky-500/80 bg-[#142030]'
                      : isOwned
                      ? 'border-emerald-700/60 bg-[#121e1b]'
                      : 'border-slate-800 bg-[#171c26]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-100 flex items-center gap-1.5 truncate">
                        <Store
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isOwned ? 'text-emerald-400' : 'text-sky-400'
                          }`}
                        />
                        <span className="truncate">{biz.name}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {biz.category} · Baseline {biz.baselineLocalRevenueLTC.toFixed(2)} LTC/d ·{' '}
                        {biz.baselineJobs} base jobs
                      </div>
                    </div>
                    <span
                      className={`text-[11px] font-mono font-semibold whitespace-nowrap shrink-0 ${
                        isOwned ? 'text-emerald-400' : 'text-slate-400'
                      }`}
                    >
                      {isOwned ? `Level ${st.level}/3` : 'For Sale'}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-300 leading-snug">{biz.description}</p>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px] font-mono tabular-nums pt-0.5">
                    <div className="px-2 py-1 rounded bg-[#0d1118] border border-slate-800/80">
                      <div className="text-[10px] text-slate-500">Profit/Day</div>
                      <div className="text-emerald-400">
                        +{biz.dailyNetProfitLTC[curIdx].toFixed(2)} Ł
                      </div>
                    </div>
                    <div className="px-2 py-1 rounded bg-[#0d1118] border border-slate-800/80">
                      <div className="text-[10px] text-slate-500">Spillover/Day</div>
                      <div className="text-amber-300">
                        +{biz.dailyLocalSpilloverLTC[curIdx].toFixed(2)} Ł
                      </div>
                    </div>
                    <div className="px-2 py-1 rounded bg-[#0d1118] border border-slate-800/80">
                      <div className="text-[10px] text-slate-500">Jobs Funded</div>
                      <div className="text-sky-300">+{biz.jobsSupported[curIdx]}</div>
                    </div>
                    <div className="px-2 py-1 rounded bg-[#0d1118] border border-slate-800/80">
                      <div className="text-[10px] text-slate-500">Demand / Cover</div>
                      <div className="text-slate-200">
                        +{Math.round(biz.demandBonus[curIdx] * 100)}% / -{biz.stealthBonus[curIdx]}
                      </div>
                    </div>
                  </div>

                  {isOwned && (
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-400 pt-0.5">
                      <span>Earned: +{st.totalProfitLTC.toFixed(3)} LTC</span>
                      <span>Local Stimulated: +{st.totalSpilloverLTC.toFixed(3)} LTC</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1">
                    {isMax ? (
                      <div className="w-full py-1.5 px-3 rounded bg-emerald-950/60 border border-emerald-800/60 text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1.5">
                        <Check className="w-3.5 h-3.5 shrink-0" />
                        <span>Flagship Level 3 Active</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() =>
                          isOwned ? onUpgradeBusiness(biz.id) : onBuyBusiness(biz.id)
                        }
                        className="w-full py-2 px-3 rounded bg-[#345D9D] hover:bg-[#3f6eb8] disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-semibold font-mono tabular-nums flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                      >
                        <Coins className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {isOwned
                            ? `Upgrade to Lv.${st.level + 1} (${nextCost.toFixed(2)} LTC)`
                            : `Buy Storefront Deed (${nextCost.toFixed(2)} LTC)`}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
