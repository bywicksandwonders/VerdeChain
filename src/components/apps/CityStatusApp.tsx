import React from 'react';
import {
  Activity,
  ArrowUpRight,
  Building2,
  Check,
  Coins,
  Landmark,
  Lock,
  Smile,
  Store,
  TrendingUp,
  Users,
} from 'lucide-react';
import { BUSINESS_UNLOCK_GROWTH_TIER, CITY_BUSINESSES } from '../../data/catalog';
import {
  getCityStatusMetrics,
  GROWTH_TIER_THRESHOLDS,
  isBusinessUnlockedByGrowth,
} from '../../state/cityMetrics';
import { CityBusinessId, GameState } from '../../types/game';

interface CityStatusAppProps {
  state: GameState;
  onOpenCivic?: () => void;
}

const EXPANSION_SHOPS: CityBusinessId[] = [
  'biz_cybercafe',
  'biz_roastery',
  'biz_hardware',
  'biz_bistro',
];

export const CityStatusApp: React.FC<CityStatusAppProps> = ({ state, onOpenCivic }) => {
  const metrics = getCityStatusMetrics(state);
  const occupancyPct = Math.min(
    100,
    Math.round((metrics.population / Math.max(1, metrics.housingCapacity)) * 100)
  );
  const happinessColor =
    metrics.happinessPct >= 75
      ? 'text-emerald-400'
      : metrics.happinessPct >= 50
      ? 'text-amber-300'
      : 'text-rose-400';
  const happinessBar =
    metrics.happinessPct >= 75
      ? 'bg-emerald-500'
      : metrics.happinessPct >= 50
      ? 'bg-amber-400'
      : 'bg-rose-500';

  return (
    <div className="flex flex-col h-full bg-[#11151d] text-slate-100">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-800 bg-[#151a24] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-slate-100 flex items-center gap-1.5 truncate">
            <Activity className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="truncate">District City Status</span>
          </div>
          <div className="text-[11px] text-slate-400 truncate">
            Tier {metrics.growthTier}/4 · {metrics.growthTierLabel}
          </div>
        </div>
        <span className="px-2 py-1 rounded bg-[#0d1118] border border-slate-700 text-[11px] font-mono tabular-nums text-emerald-300 shrink-0">
          Day {state.day}
        </span>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto os-scroll p-3 space-y-3">
        {/* 4 Core KPI Tiles */}
        <div className="grid grid-cols-2 gap-2">
          {/* Happiness */}
          <div className="p-3 rounded-lg border border-slate-800 bg-[#151a24] space-y-1.5 min-w-0">
            <div className="flex items-center justify-between gap-1 text-[10px] text-slate-400 uppercase tracking-wider">
              <span className="flex items-center gap-1 truncate">
                <Smile className="w-3 h-3 text-emerald-400 shrink-0" />
                Happiness
              </span>
              <span className={`font-mono font-semibold tabular-nums ${happinessColor}`}>
                {metrics.happinessPct}%
              </span>
            </div>
            <div className="h-1.5 w-full rounded bg-slate-900 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${happinessBar}`}
                style={{ width: `${metrics.happinessPct}%` }}
              />
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              {metrics.happinessPct >= 80
                ? 'Thriving civic morale'
                : metrics.happinessPct >= 60
                ? 'Steady recovery'
                : 'Needs parks, care & safety'}
            </div>
          </div>

          {/* Population */}
          <div className="p-3 rounded-lg border border-slate-800 bg-[#151a24] space-y-1.5 min-w-0">
            <div className="flex items-center justify-between gap-1 text-[10px] text-slate-400 uppercase tracking-wider">
              <span className="flex items-center gap-1 truncate">
                <Users className="w-3 h-3 text-sky-400 shrink-0" />
                Population
              </span>
              <span className="font-mono font-semibold tabular-nums text-sky-300">
                {metrics.population}/{metrics.housingCapacity}
              </span>
            </div>
            <div className="h-1.5 w-full rounded bg-slate-900 overflow-hidden">
              <div
                className="h-full bg-sky-500 transition-all duration-300"
                style={{ width: `${occupancyPct}%` }}
              />
            </div>
            <div className="text-[10px] font-mono tabular-nums text-slate-400 truncate">
              +{metrics.movedInCount} new move-in residents
            </div>
          </div>

          {/* Economic Value */}
          <div className="p-3 rounded-lg border border-slate-800 bg-[#151a24] space-y-1 min-w-0">
            <div className="flex items-center gap-1 text-[10px] text-slate-400 uppercase tracking-wider truncate">
              <Coins className="w-3 h-3 text-amber-400 shrink-0" />
              <span>Economic Value</span>
            </div>
            <div className="text-sm font-mono font-semibold tabular-nums text-amber-300 truncate">
              {metrics.economicValueLTC.toFixed(2)} LTC
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              Assets, deeds & wallet
            </div>
          </div>

          {/* Daily GDP */}
          <div className="p-3 rounded-lg border border-slate-800 bg-[#151a24] space-y-1 min-w-0">
            <div className="flex items-center gap-1 text-[10px] text-slate-400 uppercase tracking-wider truncate">
              <TrendingUp className="w-3 h-3 text-emerald-400 shrink-0" />
              <span>Daily GDP</span>
            </div>
            <div className="text-sm font-mono font-semibold tabular-nums text-emerald-400 truncate">
              {metrics.dailyGDP_LTC.toFixed(2)} Ł/d
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              {metrics.unlockedBusinessCount}/{metrics.totalBusinessCount} shops active
            </div>
          </div>
        </div>

        {/* Town Growth & Skyline Expansion Progress */}
        <div className="p-3 rounded-lg border border-slate-800 bg-[#171c26] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-semibold text-slate-100 flex items-center gap-1.5 truncate">
              <Building2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">Skyline & Town Growth</span>
            </div>
            <span className="text-xs font-mono font-semibold tabular-nums text-emerald-400 shrink-0">
              {metrics.growthPct}% · Tier {metrics.growthTier}/4
            </span>
          </div>

          <div className="h-2.5 w-full rounded bg-slate-900 overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${metrics.growthPct}%` }}
            />
          </div>

          <div className="grid grid-cols-4 gap-1 text-[10px] font-mono tabular-nums">
            {([1, 2, 3, 4] as const).map((tier) => {
              const reached = metrics.growthTier >= tier;
              const req = GROWTH_TIER_THRESHOLDS[tier];
              return (
                <div
                  key={tier}
                  className={`px-1.5 py-1 rounded border text-center ${
                    reached
                      ? 'border-emerald-700/70 bg-emerald-950/40 text-emerald-300'
                      : 'border-slate-800 bg-[#11151d] text-slate-500'
                  }`}
                >
                  T{tier} · {req}%
                </div>
              );
            })}
          </div>

          <div className="px-2.5 py-2 rounded border border-slate-800/90 bg-[#11151d] flex items-center justify-between gap-2 text-[11px]">
            <span className="text-slate-300">Auto Skyline Upgrades</span>
            <span className="font-mono font-semibold text-sky-300 shrink-0">
              Lv.{metrics.autoBuildingBonusLevel}/3 Active
            </span>
          </div>

          <p className="text-[11px] text-slate-300 leading-snug">{metrics.nextMilestoneLabel}</p>
        </div>

        {/* Happiness & Livability Drivers */}
        <div className="p-3 rounded-lg border border-slate-800 bg-[#171c26] space-y-2">
          <div className="text-xs font-semibold text-slate-100">
            Happiness & Livability Drivers
          </div>
          <div className="space-y-1.5 text-[11px]">
            {metrics.drivers.map((d) => (
              <div
                key={d.label}
                className="flex items-center justify-between gap-2 py-1 border-b border-slate-800/70 last:border-0"
              >
                <span className="text-slate-300 truncate">{d.label}</span>
                <span
                  className={`font-mono font-semibold tabular-nums shrink-0 ${
                    d.delta < 0
                      ? 'text-rose-400'
                      : d.delta > 0
                      ? 'text-emerald-400'
                      : 'text-slate-400'
                  }`}
                >
                  {d.delta > 0 ? `+${d.delta}%` : `${d.delta}%`}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* District Expansion Storefronts */}
        <div className="p-3 rounded-lg border border-slate-800 bg-[#171c26] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
              <Store className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>Expansion Businesses</span>
            </span>
            {onOpenCivic && (
              <button
                type="button"
                onClick={onOpenCivic}
                className="text-[11px] text-blue-400 hover:text-blue-300 flex items-center gap-0.5 whitespace-nowrap shrink-0"
              >
                <Landmark className="w-3 h-3" />
                <span>Civic Hub</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            {EXPANSION_SHOPS.map((bizId) => {
              const def = CITY_BUSINESSES.find((b) => b.id === bizId);
              if (!def) return null;
              const reqTier = BUSINESS_UNLOCK_GROWTH_TIER[bizId];
              const unlocked = isBusinessUnlockedByGrowth(state, bizId);
              const ownedLvl = state.ownedBusinesses?.[bizId]?.level ?? 0;

              return (
                <div
                  key={bizId}
                  className={`px-2.5 py-2 rounded border flex items-center justify-between gap-2 text-[11px] ${
                    unlocked
                      ? 'border-emerald-800/50 bg-[#111c19]'
                      : 'border-slate-800 bg-[#11151d]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-medium text-slate-100 truncate">{def.name}</div>
                    <div className="text-[10px] text-slate-400 truncate">{def.category}</div>
                  </div>
                  <span
                    className={`font-mono text-[10px] font-semibold flex items-center gap-1 shrink-0 ${
                      ownedLvl > 0
                        ? 'text-emerald-400'
                        : unlocked
                        ? 'text-sky-300'
                        : 'text-slate-500'
                    }`}
                  >
                    {ownedLvl > 0 ? (
                      <>
                        <Check className="w-3 h-3" />
                        Lv.{ownedLvl}/3
                      </>
                    ) : unlocked ? (
                      'Open'
                    ) : (
                      <>
                        <Lock className="w-3 h-3" />
                        Tier {reqTier}
                      </>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
