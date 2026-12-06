import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Briefcase,
  Building,
  Building2,
  Check,
  Clock,
  Cpu,
  Flame,
  GraduationCap,
  HeartPulse,
  Landmark,
  Lightbulb,
  Navigation,
  Route,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Trees,
  Users,
} from 'lucide-react';
import {
  BUILDING_RENOVATIONS,
  CITY_BUSINESSES,
  CITY_UPGRADES,
  TASHA_MINING_TIERS,
} from '../../data/catalog';
import { CITY_BUSINESS_SPOTS, CIVIC_LOT_SPOTS } from '../../data/cityMap';
import { getEffectiveCitizenBudget, RESIDENTIAL_HOME_LABELS } from '../../data/citizens';
import {
  getBusinessUnlockTier,
  GROWTH_TIER_LABELS,
  isBusinessUnlockedByGrowth,
} from '../../state/cityMetrics';
import { getCityCivicModifiers, getPoliceRetainerOptions } from '../../state/gameReducer';
import {
  BribeDurationDays,
  CitizenHomeId,
  CityBusinessId,
  CityUpgradeId,
  GameState,
  MapWaypoint,
} from '../../types/game';

interface CivicCityAppProps {
  state: GameState;
  initialBusinessId?: CityBusinessId | null;
  onBuyBusiness?: (businessId: CityBusinessId) => void;
  onUpgradeBusiness?: (businessId: CityBusinessId) => void;
  onBuyCityUpgrade?: (upgradeId: CityUpgradeId) => void;
  onPayPoliceRetainer?: (days: BribeDurationDays) => void;
  onUpgradeTashaMining?: () => void;
  onOpenEconomy?: () => void;
  onPinWaypoint?: (wp: MapWaypoint) => void;
}

type CivicTab = 'overview' | 'civic' | 'storefronts' | 'citizens';
type CitizenFilter = 'all' | 'outdoors' | CitizenHomeId;

const SHIFT_LABELS: Record<string, string> = {
  early: 'Morning (06–17h)',
  midday: 'Midday (10–23h)',
  evening: 'Evening (15–04h)',
  night: 'Night Owl (21–10h)',
};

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
  onPayPoliceRetainer,
  onUpgradeTashaMining,
  onOpenEconomy,
  onPinWaypoint,
}) => {
  const [tab, setTab] = useState<CivicTab>(initialBusinessId ? 'storefronts' : 'overview');
  const [citizenFilter, setCitizenFilter] = useState<CitizenFilter>('all');

  useEffect(() => {
    if (initialBusinessId) {
      setTab('storefronts');
    }
  }, [initialBusinessId]);

  const civic = getCityCivicModifiers(state);
  const retainerOptions = getPoliceRetainerOptions(state);
  const policeStanding = Math.round(state.policeStanding ?? 78);
  const curDayFloat = state.day + state.dayProgress / 100;
  const retainerDaysLeft = Math.max(0, (state.retainerPaidUntilDay ?? 0) - curDayFloat);
  const retainerActive = retainerDaysLeft > 0.02;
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

  const citizens = state.citizens || [];
  const citizenTxs = state.citizenTransactions || [];
  const outdoorsCount = citizens.filter((c) => c.activity !== 'at_home').length;
  const citizenSpendTodayLTC = citizens.reduce((sum, c) => sum + c.spentTodayLTC, 0);
  const citizenLifetimeLTC = citizens.reduce((sum, c) => sum + c.lifetimeSpentLTC, 0);
  const bizNameMap = new Map<CityBusinessId, string>(CITY_BUSINESSES.map((b) => [b.id, b.name]));

  const filteredCitizens = citizens.filter((c) => {
    if (citizenFilter === 'all') return true;
    if (citizenFilter === 'outdoors') return c.activity !== 'at_home';
    return c.homeBuildingId === citizenFilter;
  });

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
            {citizens.length} Citizens · {CITY_UPGRADES.length} Landmarks · {CITY_BUSINESSES.length} Storefronts
          </div>
        </div>
        <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded flex-wrap">
          {(
            [
              ['overview', 'Overview'],
              ['civic', 'Civic'],
              ['storefronts', 'Shops'],
              ['citizens', `Citizens (${citizens.length})`],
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
          <div className="text-sm font-mono font-semibold tabular-nums text-emerald-400 mt-0.5 truncate">
            {civic.slumTransformationPct}%
          </div>
          <div className="text-[10px] font-mono tabular-nums text-slate-400 truncate">
            Vitality {civic.vitalityScore}/100
          </div>
        </div>
        <div className="p-2.5 rounded border border-slate-800 bg-[#151a24] min-w-0">
          <div className="text-[10px] text-slate-400 uppercase tracking-wider truncate">
            Jobs Funded
          </div>
          <div className="text-sm font-mono font-semibold tabular-nums text-sky-400 mt-0.5 truncate">
            +{civic.jobsFunded}
          </div>
          <div className="text-[10px] font-mono tabular-nums text-slate-400 truncate">
            {civic.totalBaselineJobs + civic.jobsFunded} total jobs
          </div>
        </div>
        <div className="p-2.5 rounded border border-slate-800 bg-[#151a24] min-w-0">
          <div className="text-[10px] text-slate-400 uppercase tracking-wider truncate">
            Daily Profit
          </div>
          <div className="text-sm font-mono font-semibold tabular-nums text-blue-400 mt-0.5 truncate">
            +{civic.dailyProfitLTC.toFixed(2)} LTC/d
          </div>
          <div className="text-[10px] font-mono tabular-nums text-slate-400 truncate">
            {civic.ownedCount}/{CITY_BUSINESSES.length} shops
          </div>
        </div>
        <div className="p-2.5 rounded border border-slate-800 bg-[#151a24] min-w-0">
          <div className="text-[10px] text-slate-400 uppercase tracking-wider truncate">
            Stimulated
          </div>
          <div className="text-sm font-mono font-semibold tabular-nums text-amber-300 mt-0.5 truncate">
            {civic.totalStimulatedLTC.toFixed(2)} LTC
          </div>
          <div className="text-[10px] font-mono tabular-nums text-slate-400 truncate">
            Local impact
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

            {/* Metro Precinct Protection & Bribe Retainer */}
            <div className="p-3 rounded-lg border border-sky-800/70 bg-[#141b27] space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="text-xs font-semibold text-sky-200 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span>Metro Precinct Protection &amp; Retainer</span>
                </div>
                <span
                  className={`text-xs font-mono font-semibold tabular-nums shrink-0 ${
                    policeStanding >= 65
                      ? 'text-emerald-400'
                      : policeStanding >= 45
                      ? 'text-amber-300'
                      : 'text-rose-400'
                  }`}
                >
                  Standing {policeStanding}%{retainerActive ? ` · ${retainerDaysLeft.toFixed(1)}d Active` : ''}
                </span>
              </div>
              <div className="h-2 w-full rounded bg-slate-900 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    policeStanding >= 65
                      ? 'bg-sky-400'
                      : policeStanding >= 45
                      ? 'bg-amber-400'
                      : 'bg-rose-500'
                  }`}
                  style={{ width: `${policeStanding}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-300 leading-snug">
                Patrol officers support district reconstruction and shoot Hollow Veil hitmen on sight. Keep a regular Precinct Retainer paid to maintain high standing and guaranteed street protection.
              </p>
              {onPayPoliceRetainer && (
                <div className="grid grid-cols-3 gap-1.5">
                  {retainerOptions.map((opt) => {
                    const affordable = state.balanceLTC >= opt.costLTC + 0.0002;
                    return (
                      <button
                        key={opt.days}
                        type="button"
                        disabled={!affordable}
                        onClick={() => onPayPoliceRetainer(opt.days)}
                        className={`p-2 rounded border text-left transition-colors ${
                          affordable
                            ? 'border-sky-700/70 bg-[#101622] hover:bg-[#192335] text-slate-100'
                            : 'border-slate-800 bg-[#0d1118] text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <div className="text-[11px] font-semibold truncate">{opt.days}d Retainer</div>
                        <div className="text-[10px] font-mono tabular-nums text-sky-300">
                          {opt.costLTC.toFixed(3)} Ł · -{opt.heatReduction}% Heat
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Tasha's Oak & 4th LTC Mining Co-Op */}
            {(() => {
              const mining = state.tashaMining || {
                tier: 0,
                totalInvestedLTC: 0,
                lifetimeEarnedLTC: 0,
                lastPayoutDay: state.day,
                gridSpilloverLTC: 0,
              };
              const curTier =
                mining.tier > 0
                  ? TASHA_MINING_TIERS.find((t) => t.tier === mining.tier) ?? null
                  : null;
              const nextTier =
                mining.tier < 4
                  ? TASHA_MINING_TIERS.find((t) => t.tier === mining.tier + 1) ?? null
                  : null;
              const canFund = Boolean(
                onUpgradeTashaMining &&
                  nextTier &&
                  state.balanceLTC >= nextTier.upgradeCostLTC + 0.0005
              );

              return (
                <div className="p-3 rounded-lg border border-sky-800/60 bg-[#141b25] space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="text-xs font-semibold text-sky-200 flex items-center gap-1.5">
                      <Cpu className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                      <span>Tasha Oak &amp; 4th LTC Mining Co-Op</span>
                    </div>
                    <span className="text-xs font-mono font-semibold tabular-nums text-emerald-400 shrink-0">
                      Tier {mining.tier}/4 · {curTier ? `${curTier.hashRateMHs} MH/s` : 'Unfunded'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono tabular-nums">
                    <div className="p-1.5 rounded bg-[#0d1118] border border-slate-800">
                      <div className="text-slate-500">Your Share</div>
                      <div className="text-blue-400 font-semibold">
                        +{(curTier?.dailyPayoutLTC ?? 0).toFixed(2)} Ł/d
                      </div>
                    </div>
                    <div className="p-1.5 rounded bg-[#0d1118] border border-slate-800">
                      <div className="text-slate-500">Civic Grid</div>
                      <div className="text-amber-300 font-semibold">
                        +{(curTier?.dailyCivicSpilloverLTC ?? 0).toFixed(2)} Ł/d
                      </div>
                    </div>
                    <div className="p-1.5 rounded bg-[#0d1118] border border-slate-800">
                      <div className="text-slate-500">Lifetime</div>
                      <div className="text-emerald-400 font-semibold">
                        {mining.lifetimeEarnedLTC.toFixed(3)} Ł
                      </div>
                    </div>
                  </div>
                  {onUpgradeTashaMining && nextTier && (
                    <button
                      type="button"
                      disabled={!canFund}
                      onClick={onUpgradeTashaMining}
                      className={`w-full py-2 px-3 rounded text-xs font-semibold font-mono tabular-nums flex items-center justify-center gap-1.5 transition-colors ${
                        canFund
                          ? 'bg-sky-600 hover:bg-sky-500 text-white'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {mining.tier === 0
                          ? `Launch Tier 1 Mining Rig (${nextTier.upgradeCostLTC.toFixed(2)} LTC)`
                          : `Upgrade Co-Op → Tier ${nextTier.tier} (${nextTier.upgradeCostLTC.toFixed(2)} LTC)`}
                      </span>
                    </button>
                  )}
                </div>
              );
            })()}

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
                    `+${civic.dailySpilloverLTC.toFixed(2)} LTC/d local wages (${civic.ownedCount}/${CITY_BUSINESSES.length} shops)`,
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
              <span className="text-amber-300/90">Fund &amp; upgrade at physical lots &amp; kiosks</span>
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
                  const lotSpot = CIVIC_LOT_SPOTS.find((s) => s.upgradeId === u.id);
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
                        <div className="flex items-center justify-between gap-2 pt-0.5 flex-wrap">
                          <span className="text-[11px] font-mono text-slate-300">
                            {built
                              ? `Next Lv.${lvl + 1}: ${u.levelNames[nextIdx]} (${nextCost.toFixed(2)} Ł)`
                              : `Build On-Site (${nextCost.toFixed(2)} Ł)`}
                            {!canAfford ? ' · Low LTC' : ''}
                          </span>
                          {onPinWaypoint && lotSpot ? (
                            <button
                              type="button"
                              onClick={() =>
                                onPinWaypoint({
                                  x: lotSpot.x,
                                  z: lotSpot.z,
                                  label: u.name,
                                  color: '#2dd4bf',
                                })
                              }
                              className="min-h-[36px] px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-white text-xs font-mono font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors"
                            >
                              <Navigation className="w-3.5 h-3.5 shrink-0" />
                              <span>Pin GPS</span>
                            </button>
                          ) : (
                            <span className="text-[10px] font-mono text-amber-300">
                              Sign at Site
                            </span>
                          )}
                        </div>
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
              const isUnlocked = isBusinessUnlockedByGrowth(state, biz.id);
              const reqTier = getBusinessUnlockTier(biz.id);
              const isFocused = initialBusinessId === biz.id;
              const nextCost = !isOwned
                ? biz.buyCostLTC
                : isMax
                ? 0
                : biz.upgradeCosts[st.level - 1];
              const canAfford = isUnlocked && state.balanceLTC >= nextCost + 0.0004;
              const curIdx = isOwned ? st.level - 1 : 0;

              const isLocalGrant = biz.ownershipModel === 'local_grant';

              return (
                <div
                  key={biz.id}
                  className={`p-3 rounded-lg border space-y-2 ${
                    isFocused
                      ? 'border-sky-500/80 bg-[#142030]'
                      : isOwned
                      ? 'border-emerald-700/60 bg-[#121e1b]'
                      : !isUnlocked
                      ? 'border-slate-800/80 bg-[#12161f] opacity-85'
                      : 'border-slate-800 bg-[#171c26]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-100 flex items-center gap-1.5 truncate">
                        <Store
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isOwned ? 'text-emerald-400' : isUnlocked ? 'text-sky-400' : 'text-slate-500'
                          }`}
                        />
                        <span className="truncate">{biz.name}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {biz.isRooftop ? 'Rooftop · ' : ''}
                        {biz.ownerName ? `Partner: ${biz.ownerName} · ` : `${biz.category} · `}
                        Baseline {biz.baselineLocalRevenueLTC.toFixed(2)} LTC/d · {biz.baselineJobs} base jobs
                      </div>
                    </div>
                    <span
                      className={`text-[11px] font-mono font-semibold whitespace-nowrap shrink-0 ${
                        isOwned ? 'text-emerald-400' : isUnlocked ? 'text-slate-400' : 'text-amber-300/90'
                      }`}
                    >
                      {isOwned
                        ? isLocalGrant
                          ? `Grant Lv.${st.level}/3`
                          : `Level ${st.level}/3`
                        : isUnlocked
                        ? isLocalGrant
                          ? 'Micro-Grant'
                          : 'For Sale'
                        : `Tier ${reqTier} Lock`}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-300 leading-snug">{biz.description}</p>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px] font-mono tabular-nums pt-0.5">
                    <div className="px-2 py-1 rounded bg-[#0d1118] border border-slate-800/80">
                      <div className="text-[10px] text-slate-500">
                        {isLocalGrant ? 'Share/Day' : 'Profit/Day'}
                      </div>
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
                      <div className="text-[10px] text-slate-500">
                        {biz.vitalityBonus ? 'Vitality / Jobs' : 'Jobs Funded'}
                      </div>
                      <div className="text-sky-300">
                        {biz.vitalityBonus
                          ? `+${biz.vitalityBonus[curIdx]} / +${biz.jobsSupported[curIdx]}`
                          : `+${biz.jobsSupported[curIdx]}`}
                      </div>
                    </div>
                    <div className="px-2 py-1 rounded bg-[#0d1118] border border-slate-800/80">
                      <div className="text-[10px] text-slate-500">Demand / Cover</div>
                      <div className="text-slate-200">
                        +{Math.round(biz.demandBonus[curIdx] * 100)}% / -{biz.stealthBonus[curIdx]}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-400 pt-0.5 flex-wrap">
                    <span>
                      Today: {st.citizenVisitsToday ?? 0} shoppers ({(st.citizenRevenueTodayLTC ?? 0).toFixed(3)} Ł)
                    </span>
                    <span>
                      Total Retail: {(st.citizenRevenueTotalLTC ?? 0).toFixed(3)} Ł
                    </span>
                  </div>

                  {isOwned && (
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-emerald-300/90 pt-0.5">
                      <span>Your Net Earned: +{st.totalProfitLTC.toFixed(3)} LTC</span>
                      <span>Local Stimulated: +{st.totalSpilloverLTC.toFixed(3)} LTC</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                    {isMax ? (
                      <div className="w-full py-1.5 px-3 rounded bg-emerald-950/60 border border-emerald-800/60 text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1.5">
                        <Check className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {isLocalGrant ? 'Partner Co-Op Level 3 Active' : 'Flagship Level 3 Active'}
                        </span>
                      </div>
                    ) : !isUnlocked && !isOwned ? (
                      <div className="w-full flex items-center justify-between gap-2 py-1.5 px-2.5 rounded bg-slate-800/90 border border-slate-700 text-amber-200/90 text-[11px] font-mono">
                        <span className="truncate">
                          Unlocks at Growth Tier {reqTier} ({GROWTH_TIER_LABELS[reqTier]})
                        </span>
                        {onPinWaypoint && (() => {
                          const bizSpot = CITY_BUSINESS_SPOTS.find((s) => s.businessId === biz.id);
                          return bizSpot ? (
                            <button
                              type="button"
                              onClick={() =>
                                onPinWaypoint({
                                  x: bizSpot.x,
                                  z: bizSpot.z,
                                  label: biz.name,
                                  color: '#38bdf8',
                                })
                              }
                              className="px-2 py-1 rounded bg-slate-700 hover:bg-slate-600 text-white text-[10px] font-semibold flex items-center gap-1 shrink-0"
                            >
                              <Navigation className="w-3 h-3 shrink-0" />
                              <span>Pin GPS</span>
                            </button>
                          ) : null;
                        })()}
                      </div>
                    ) : (
                      (() => {
                        const bizSpot = CITY_BUSINESS_SPOTS.find((s) => s.businessId === biz.id);
                        return (
                          <div className="w-full flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-[11px] font-mono text-slate-300">
                              {isOwned
                                ? `Next Lv.${st.level + 1} at Storefront (${nextCost.toFixed(2)} Ł)`
                                : isLocalGrant
                                ? `Grant at Site (${nextCost.toFixed(2)} Ł)`
                                : `Deed at Storefront (${nextCost.toFixed(2)} Ł)`}
                              {!canAfford ? ' · Low LTC' : ''}
                            </span>
                            {onPinWaypoint && bizSpot ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onPinWaypoint({
                                    x: bizSpot.x,
                                    z: bizSpot.z,
                                    label: biz.name,
                                    color: '#38bdf8',
                                  })
                                }
                                className="min-h-[36px] px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-white text-xs font-mono font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors"
                              >
                                <Navigation className="w-3.5 h-3.5 shrink-0" />
                                <span>Pin GPS</span>
                              </button>
                            ) : (
                              <span className="text-[10px] font-mono text-sky-300">
                                Buy / Upgrade On-Site
                              </span>
                            )}
                          </div>
                        );
                      })()
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'citizens' && (
          <div className="space-y-3">
            {/* Neighborhood Citizen KPIs */}
            <div className="grid grid-cols-3 gap-2">
              <div className="p-2.5 rounded border border-slate-800 bg-[#171c26] min-w-0">
                <div className="text-[10px] text-slate-400 uppercase truncate">Population</div>
                <div className="text-xs font-mono font-semibold tabular-nums text-slate-100 mt-0.5 truncate">
                  {citizens.length} ({outdoorsCount} out)
                </div>
              </div>
              <div className="p-2.5 rounded border border-slate-800 bg-[#171c26] min-w-0">
                <div className="text-[10px] text-slate-400 uppercase truncate">Today Spend</div>
                <div className="text-xs font-mono font-semibold tabular-nums text-emerald-400 mt-0.5 truncate">
                  {citizenSpendTodayLTC.toFixed(3)} Ł
                </div>
              </div>
              <div className="p-2.5 rounded border border-slate-800 bg-[#171c26] min-w-0">
                <div className="text-[10px] text-slate-400 uppercase truncate">Total Retail</div>
                <div className="text-xs font-mono font-semibold tabular-nums text-amber-300 mt-0.5 truncate">
                  {citizenLifetimeLTC.toFixed(3)} Ł
                </div>
              </div>
            </div>

            {/* Live Shopping Feed */}
            <div className="p-3 rounded-lg border border-slate-800 bg-[#171c26] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                  <ShoppingBag className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Live Citizen Shopping Feed</span>
                </div>
                <span className="text-[10px] font-mono tabular-nums text-slate-400">
                  {citizenTxs.length} recent
                </span>
              </div>
              {citizenTxs.length === 0 ? (
                <div className="text-[11px] text-slate-400 py-2">
                  Citizens are heading onto the sidewalks now. Purchases appear here in real time as residents reach neighborhood storefronts.
                </div>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto os-scroll pr-1">
                  {citizenTxs.slice(0, 12).map((tx) => (
                    <div
                      key={tx.id}
                      className="px-2.5 py-1.5 rounded border border-slate-800/80 bg-[#11151d] flex items-center justify-between gap-2 text-[11px]"
                    >
                      <div className="min-w-0">
                        <div className="text-slate-100 font-medium truncate">
                          {tx.citizenName}{' '}
                          <span className="text-slate-400 font-normal">at {tx.businessName}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {tx.itemLabel} · Day {tx.day} {tx.timeLabel}
                        </div>
                      </div>
                      <div className="text-right shrink-0 font-mono tabular-nums">
                        <div className="text-slate-200">{tx.amountLTC.toFixed(4)} Ł</div>
                        {tx.playerOwnedShop && (
                          <div className="text-[10px] text-emerald-400">
                            +{tx.playerNetLTC.toFixed(4)} net
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Residence & Activity Filter */}
            <div className="flex items-center gap-1 flex-wrap">
              {(
                [
                  ['all', `All (${citizens.length})`],
                  ['outdoors', `Outdoors (${outdoorsCount})`],
                  ...(Object.keys(RESIDENTIAL_HOME_LABELS) as CitizenHomeId[])
                    .filter((hid) => citizens.some((c) => c.homeBuildingId === hid))
                    .map((hid) => [hid, RESIDENTIAL_HOME_LABELS[hid]] as const),
                ] as Array<readonly [CitizenFilter, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCitizenFilter(id)}
                  className={`px-2 py-1 rounded text-[10px] font-medium border transition-colors ${
                    citizenFilter === id
                      ? 'border-sky-500 bg-[#1a2942] text-white'
                      : 'border-slate-800 bg-[#151a24] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* 24-Resident Roster */}
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 px-0.5">
                <Users className="w-3.5 h-3.5 text-sky-400" />
                <span>District Resident Roster</span>
              </div>
              {filteredCitizens.map((cit) => {
                const effBudget = getEffectiveCitizenBudget(cit, state);
                const spendPct = Math.min(100, Math.round((cit.spentTodayLTC / Math.max(0.01, effBudget)) * 100));
                const targetShopName = cit.targetBusinessId
                  ? bizNameMap.get(cit.targetBusinessId) || 'Local Shop'
                  : '';
                const activityText =
                  cit.activity === 'shopping'
                    ? `Shopping at ${targetShopName}`
                    : cit.activity === 'walking_to_shop'
                    ? `Walking to ${targetShopName}`
                    : cit.activity === 'walking_home'
                    ? `Walking home to ${cit.homeLabel}`
                    : `Home at ${cit.homeLabel}`;
                const favLabels = cit.favoriteBusinesses
                  .map((bid) => bizNameMap.get(bid) || bid)
                  .join(' · ');

                return (
                  <div
                    key={cit.id}
                    className="p-2.5 rounded-lg border border-slate-800 bg-[#171c26] space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-3 h-3 rounded-sm border border-white/25 shrink-0"
                          style={{ backgroundColor: cit.shirtColor }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-100 truncate">
                            {cit.name}{' '}
                            <span className="text-[11px] font-normal text-slate-400">
                              ({cit.age}) · {cit.occupation}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {cit.homeLabel} · <Clock className="inline w-2.5 h-2.5 mr-0.5" />
                            {SHIFT_LABELS[cit.shift] || cit.shift}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-mono shrink-0 ${
                          cit.activity === 'at_home' ? 'text-slate-500' : 'text-emerald-400'
                        }`}
                      >
                        {cit.activity === 'at_home' ? 'At Home' : 'Out'}
                      </span>
                    </div>

                    <div className="text-[11px] text-sky-300/90 truncate">{activityText}</div>
                    <div className="text-[10px] text-slate-400 leading-snug">{cit.bio}</div>

                    <div className="space-y-1 pt-0.5">
                      <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-300">
                        <span>Today: {cit.spentTodayLTC.toFixed(3)} / {effBudget.toFixed(3)} Ł</span>
                        <span>Lifetime: {cit.lifetimeSpentLTC.toFixed(3)} Ł ({cit.tripsToday} trips)</span>
                      </div>
                      <div className="h-1.5 w-full rounded bg-slate-900 overflow-hidden">
                        <div
                          className="h-full bg-emerald-500"
                          style={{ width: `${spendPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="text-[10px] text-slate-400 truncate">
                      Shops: <span className="text-slate-300">{favLabels}</span>
                      {cit.lastPurchaseLabel ? ` · Last: ${cit.lastPurchaseLabel}` : ''}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
