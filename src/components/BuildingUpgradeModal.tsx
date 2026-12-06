import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Building2,
  Check,
  Coins,
  DoorOpen,
  Hammer,
  Landmark,
  MapPin,
  Navigation,
  Shield,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import {
  BUILDING_RENOVATIONS,
  CITY_BUSINESSES,
  CITY_UPGRADES,
  getGrowPropertyDef,
} from '../data/catalog';
import { getVenueById } from '../data/venues';
import {
  BUILDING_RENOVATION_SPOTS,
  CITY_BUILDINGS,
  CITY_BUSINESS_SPOTS,
  CIVIC_LOT_SPOTS,
  CIVIC_SLUM_LOTS,
  FACILITY_PORTALS,
} from '../data/cityMap';
import {
  getBusinessUnlockTier,
  getEffectiveBuildingLevel,
  GROWTH_TIER_LABELS,
  isBusinessUnlockedByGrowth,
} from '../state/cityMetrics';
import {
  CityBusinessId,
  CityUpgradeId,
  GameState,
  GrowPropertyId,
  MapWaypoint,
} from '../types/game';

export type BuildingModalTarget =
  | { kind: 'business'; id: CityBusinessId }
  | { kind: 'civic'; id: CityUpgradeId }
  | { kind: 'building'; id: string }
  | { kind: 'grow_property'; id: GrowPropertyId };

interface BuildingUpgradeModalProps {
  target: BuildingModalTarget | null;
  state: GameState;
  onClose: () => void;
  onBuyBusiness: (businessId: CityBusinessId) => void;
  onUpgradeBusiness: (businessId: CityBusinessId) => void;
  onBuyCityUpgrade: (upgradeId: CityUpgradeId) => void;
  onUpgradeBuilding: (buildingId: string) => void;
  onRentProperty?: (propertyId: GrowPropertyId, enterImmediately?: boolean) => void;
  onEnterFacility?: (propertyId: GrowPropertyId) => void;
  onOpenRentalsDirectory?: () => void;
  onSetWaypoint: (wp: MapWaypoint) => void;
  onOpenCivicHub: (tabBusinessId?: CityBusinessId) => void;
  onEnterVenue?: (venueId: string) => void;
}

const PS1_EASE = [0.16, 1, 0.3, 1] as const;

export const BuildingUpgradeModal: React.FC<BuildingUpgradeModalProps> = ({
  target,
  state,
  onClose,
  onBuyBusiness,
  onUpgradeBusiness,
  onBuyCityUpgrade,
  onUpgradeBuilding,
  onRentProperty,
  onEnterFacility,
  onOpenRentalsDirectory,
  onSetWaypoint,
  onOpenCivicHub,
  onEnterVenue,
}) => {
  const renderBusinessContent = (businessId: CityBusinessId) => {
    const def = CITY_BUSINESSES.find((b) => b.id === businessId);
    const spot = CITY_BUSINESS_SPOTS.find((s) => s.businessId === businessId);
    if (!def) return null;

    const st = state.ownedBusinesses?.[businessId] || {
      level: 0 as const,
      boughtDay: null,
      totalProfitLTC: 0,
      totalSpilloverLTC: 0,
    };
    const isOwned = st.level > 0;
    const isMax = st.level >= 3;
    const isUnlocked = isBusinessUnlockedByGrowth(state, businessId);
    const reqTier = getBusinessUnlockTier(businessId);
    const nextCost = !isOwned ? def.buyCostLTC : isMax ? 0 : def.upgradeCosts[st.level - 1];
    const canAfford = isUnlocked && state.balanceLTC >= nextCost + 0.0004;
    const curIdx = isOwned ? st.level - 1 : 0;
    const nextIdx = isOwned ? Math.min(2, st.level) : 0;

    const isLocalGrant = def.ownershipModel === 'local_grant';

    return (
      <>
        <div className="px-5 py-4 bg-[#151a24] border-b border-slate-800 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider text-sky-400 flex items-center gap-1.5 flex-wrap">
              <Store className="w-3.5 h-3.5 shrink-0" />
              <span>{def.category}</span>
              {def.isRooftop && (
                <>
                  <span className="text-slate-600">·</span>
                  <span className="text-amber-300">Rooftop</span>
                </>
              )}
              <span className="text-slate-600">·</span>
              <span className={isOwned ? 'text-emerald-400' : 'text-amber-300'}>
                {isOwned
                  ? isLocalGrant
                    ? `Partner Grant Lv.${st.level}/3`
                    : `Owned Level ${st.level}/3`
                  : isLocalGrant
                  ? `Needs Micro-Grant`
                  : 'For Sale'}
              </span>
            </div>
            <h2 className="text-base font-display font-bold text-slate-100 truncate mt-0.5">
              {def.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white shrink-0"
            aria-label="Close Property Card"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-slate-300 leading-relaxed">{def.description}</p>

          {isLocalGrant && def.ownerName && (
            <div className="px-3 py-2 rounded border border-sky-800/60 bg-sky-950/30 text-[11px] text-sky-200 leading-snug">
              Owned &amp; operated by <strong className="text-white">{def.ownerName}</strong>. Your micro-grant leaves ownership in local hands while returning a daily profit share plus{' '}
              <span className="text-emerald-300 font-mono">
                +{def.vitalityBonus?.[curIdx] ?? 0} vitality
              </span>{' '}
              and{' '}
              <span className="text-emerald-300 font-mono">
                -{def.heatReliefBonus?.[curIdx] ?? 0} heat
              </span>.
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono tabular-nums">
            <div className="p-2.5 rounded border border-slate-800 bg-[#0d1118]">
              <div className="text-[10px] text-slate-500">
                {isOwned && !isMax
                  ? `Lv.${st.level} → Lv.${st.level + 1} ${isLocalGrant ? 'Share' : 'Profit'}`
                  : isLocalGrant
                  ? 'Profit Share'
                  : 'Daily Profit'}
              </div>
              <div className="text-emerald-400 font-semibold mt-0.5">
                +{def.dailyNetProfitLTC[curIdx].toFixed(2)}
                {isOwned && !isMax ? ` → ${def.dailyNetProfitLTC[nextIdx].toFixed(2)}` : ''} Ł/d
              </div>
            </div>
            <div className="p-2.5 rounded border border-slate-800 bg-[#0d1118]">
              <div className="text-[10px] text-slate-500">Street Cover</div>
              <div className="text-sky-300 font-semibold mt-0.5">
                -{def.stealthBonus[curIdx]}
                {isOwned && !isMax ? ` → -${def.stealthBonus[nextIdx]}` : ''} Heat
              </div>
            </div>
            <div className="p-2.5 rounded border border-slate-800 bg-[#0d1118]">
              <div className="text-[10px] text-slate-500">Local Demand</div>
              <div className="text-amber-300 font-semibold mt-0.5">
                +{Math.round(def.demandBonus[curIdx] * 100)}%
                {isOwned && !isMax ? ` → +${Math.round(def.demandBonus[nextIdx] * 100)}%` : ''}
              </div>
            </div>
            <div className="p-2.5 rounded border border-slate-800 bg-[#0d1118]">
              <div className="text-[10px] text-slate-500">Jobs Funded</div>
              <div className="text-slate-100 font-semibold mt-0.5">
                +{def.jobsSupported[curIdx]}
                {isOwned && !isMax ? ` → +${def.jobsSupported[nextIdx]}` : ''}
              </div>
            </div>
          </div>

          {isOwned && (
            <div className="px-3 py-2 rounded border border-emerald-800/50 bg-emerald-950/30 flex items-center justify-between text-[11px] font-mono tabular-nums text-emerald-300">
              <span>Earned Lifetime: +{st.totalProfitLTC.toFixed(3)} LTC</span>
              <span>Local Spillover: +{st.totalSpilloverLTC.toFixed(3)} LTC</span>
            </div>
          )}

          {!isUnlocked && !isOwned && (
            <div className="px-3 py-2 rounded border border-amber-700/60 bg-amber-950/30 text-[11px] text-amber-200 leading-snug">
              Locked until <strong className="text-amber-300">Town Growth Tier {reqTier} ({GROWTH_TIER_LABELS[reqTier]})</strong>. Repair civic landmarks or apartment blocks to attract residents and open this storefront.
            </div>
          )}

          <div className="flex flex-col gap-2">
            {isMax ? (
              <div className="w-full py-2.5 px-4 rounded bg-emerald-950/60 border border-emerald-700/60 text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1.5">
                <Check className="w-4 h-4 shrink-0" />
                <span>
                  {isLocalGrant ? 'Flagship Local Co-Op Level 3 Active' : 'Flagship Level 3 Active'}
                </span>
              </div>
            ) : !isUnlocked && !isOwned ? (
              <button
                type="button"
                disabled
                className="w-full py-2.5 px-4 rounded bg-slate-800 text-slate-400 text-xs font-semibold font-mono tabular-nums flex items-center justify-center gap-2 cursor-not-allowed"
              >
                <span>Opens at Town Growth Tier {reqTier}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!canAfford}
                onClick={() => (isOwned ? onUpgradeBusiness(businessId) : onBuyBusiness(businessId))}
                className="w-full py-2.5 px-4 rounded bg-[#345D9D] hover:bg-[#3f6eb8] disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-semibold font-mono tabular-nums flex items-center justify-center gap-2 transition-colors"
              >
                <Coins className="w-4 h-4 shrink-0" />
                <span>
                  {isOwned
                    ? isLocalGrant
                      ? `Expand Partner Grant to Lv.${st.level + 1} (${nextCost.toFixed(2)} LTC)`
                      : `Renovate Storefront to Lv.${st.level + 1} (${nextCost.toFixed(2)} LTC)`
                    : isLocalGrant
                    ? `Fund Micro-Grant (${nextCost.toFixed(2)} LTC)`
                    : `Buy Storefront Deed (${nextCost.toFixed(2)} LTC)`}
                </span>
              </button>
            )}

            {(() => {
              const venue = getVenueById(businessId);
              if ((!isOwned && !venue?.alwaysEnterable) || !venue || venue.openAirOnly || !onEnterVenue) {
                return null;
              }
              return (
                <button
                  type="button"
                  onClick={() => onEnterVenue(venue.id)}
                  className="w-full py-2.5 px-4 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <DoorOpen className="w-4 h-4 shrink-0" />
                  <span>Enter Building ({venue.name})</span>
                </button>
              );
            })()}

            <div className="grid grid-cols-2 gap-2">
              {spot && (
                <button
                  type="button"
                  onClick={() => {
                    onSetWaypoint({
                      x: spot.x,
                      z: spot.z,
                      label: def.name,
                      color: spot.accentColor,
                    });
                    onClose();
                  }}
                  className="py-2 px-3 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <Navigation className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Pin GPS</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCivicHub(businessId);
                }}
                className="py-2 px-3 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5"
              >
                <Landmark className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Civic Hub</span>
              </button>
            </div>
          </div>
        </div>
      </>
    );
  };

  const renderCivicContent = (upgradeId: CityUpgradeId) => {
    const def = CITY_UPGRADES.find((u) => u.id === upgradeId);
    const slum = CIVIC_SLUM_LOTS.find((l) => l.upgradeId === upgradeId);
    const spot = CIVIC_LOT_SPOTS.find((s) => s.upgradeId === upgradeId);
    if (!def) return null;

    const level = state.civicLevels?.[upgradeId] ?? (state.cityUpgrades?.[upgradeId] ? 1 : 0);
    const built = level > 0;
    const isMax = level >= 3;
    const curIdx = built ? Math.min(2, level - 1) : 0;
    const nextIdx = built ? Math.min(2, level) : 0;
    const nextCost = level === 0 ? def.costLTC : isMax ? 0 : def.upgradeCosts[level - 1];
    const canAfford = state.balanceLTC >= nextCost + 0.0004;
    const raidThresholds = [92, 94, 96];

    return (
      <>
        <div className="px-5 py-4 bg-[#151a24] border-b border-slate-800 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
              <Landmark className="w-3.5 h-3.5 shrink-0" />
              <span>{slum ? `Site: ${slum.slumName}` : def.lotLabel}</span>
              <span className="text-slate-600">·</span>
              <span className={built ? 'text-emerald-300' : 'text-amber-300'}>
                {built ? `Lv.${level}/3 · ${def.levelNames[curIdx]}` : 'Unbuilt Lot'}
              </span>
            </div>
            <h2 className="text-base font-display font-bold text-slate-100 truncate mt-0.5">
              {def.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white shrink-0"
            aria-label="Close Civic Lot Card"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-slate-300 leading-relaxed">{def.description}</p>

          <div className="grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums">
            <div className="p-2.5 rounded border border-slate-800 bg-[#0d1118]">
              <div className="text-[10px] text-slate-500">Buyer Demand</div>
              <div className="text-amber-300 font-semibold mt-0.5">
                {built ? `+${Math.round(def.demandBonusLevels[curIdx] * 100)}%` : '0%'}
                {!isMax ? ` → +${Math.round(def.demandBonusLevels[nextIdx] * 100)}%` : ''}
              </div>
            </div>
            <div className="p-2.5 rounded border border-slate-800 bg-[#0d1118]">
              <div className="text-[10px] text-slate-500">
                {def.heatReliefLevels[nextIdx] > 0 ? 'Heat Relief' : 'Civic Cover'}
              </div>
              <div className="text-emerald-400 font-semibold mt-0.5">
                {def.heatReliefLevels[nextIdx] > 0
                  ? `${built ? `-${def.heatReliefLevels[curIdx]}` : '0'}${!isMax ? ` → -${def.heatReliefLevels[nextIdx]}` : ''}`
                  : `${built ? `+${def.stealthBonusLevels[curIdx]}` : '0'}${!isMax ? ` → +${def.stealthBonusLevels[nextIdx]}` : ''}`}
              </div>
            </div>
            <div className="p-2.5 rounded border border-slate-800 bg-[#0d1118]">
              <div className="text-[10px] text-slate-500">Jobs Created</div>
              <div className="text-sky-300 font-semibold mt-0.5">
                {built ? `+${def.jobsLevels[curIdx]}` : '0'}
                {!isMax ? ` → +${def.jobsLevels[nextIdx]}` : ''}
              </div>
            </div>
          </div>

          {upgradeId === 'policeStation' && (
            <div className="px-3 py-2 rounded border border-sky-800/60 bg-sky-950/30 text-[11px] text-sky-200 flex items-center gap-2">
              <Shield className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>
                Police Payroll Shield:{' '}
                {built
                  ? `Active Lv.${level} (-${def.heatReliefLevels[curIdx]} Heat, Raid Threshold ${raidThresholds[curIdx]}%, lower cop suspicion & bribes)`
                  : 'Cops rarely target the benefactor funding their precinct—cuts Heat by -16/-28/-42 and raises Raid Threshold.'}
              </span>
            </div>
          )}

          <div className="px-3 py-2 rounded border border-slate-800 bg-[#171c26] text-[11px] text-emerald-300 font-mono">
            {isMax
              ? `Active Lv.3 Perk: ${def.levelPerks[2]}`
              : `${built ? `Next Lv.${level + 1}` : 'Lv.1'} (${def.levelNames[nextIdx]}): ${def.levelPerks[nextIdx]}`}
          </div>

          <div className="flex flex-col gap-2">
            {isMax ? (
              <div className="w-full py-2.5 px-4 rounded bg-emerald-950/60 border border-emerald-700/60 text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1.5">
                <Check className="w-4 h-4 shrink-0" />
                <span>Flagship Level 3 Active ({def.levelNames[2]})</span>
              </div>
            ) : (
              <button
                type="button"
                disabled={!canAfford}
                onClick={() => onBuyCityUpgrade(upgradeId)}
                className="w-full py-2.5 px-4 rounded bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-semibold font-mono tabular-nums flex items-center justify-center gap-2 transition-colors"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>
                  {built
                    ? `Expand to Lv.${level + 1}: ${def.levelNames[nextIdx]} (${nextCost.toFixed(2)} LTC)`
                    : `Rebuild Slum Lot → Lv.1 (${nextCost.toFixed(2)} LTC)`}
                </span>
              </button>
            )}

            {(() => {
              const venue = getVenueById(upgradeId);
              if (!built || !venue || venue.openAirOnly || !onEnterVenue) return null;
              return (
                <button
                  type="button"
                  onClick={() => onEnterVenue(venue.id)}
                  className="w-full py-2.5 px-4 rounded bg-[#345D9D] hover:bg-[#3f6eb8] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <DoorOpen className="w-4 h-4 shrink-0" />
                  <span>Enter Building ({venue.name})</span>
                </button>
              );
            })()}

            <div className="grid grid-cols-2 gap-2">
              {spot && (
                <button
                  type="button"
                  onClick={() => {
                    onSetWaypoint({
                      x: spot.x,
                      z: spot.z,
                      label: def.name,
                      color: '#2dd4bf',
                    });
                    onClose();
                  }}
                  className="py-2 px-3 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <Navigation className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Pin GPS</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCivicHub();
                }}
                className="py-2 px-3 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5"
              >
                <Landmark className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Civic Hub</span>
              </button>
            </div>
          </div>
        </div>
      </>
    );
  };

  const renderBuildingContent = (buildingId: string) => {
    const def = BUILDING_RENOVATIONS.find((b) => b.buildingId === buildingId);
    const bldg = CITY_BUILDINGS.find((b) => b.id === buildingId);
    const spot = BUILDING_RENOVATION_SPOTS.find((s) => s.buildingId === buildingId);
    if (!def) return null;

    const lvl = state.buildingUpgrades?.[buildingId] ?? 0;
    const effectiveLvl = getEffectiveBuildingLevel(state, buildingId);
    const isMax = lvl >= 3;
    const curIdx = lvl > 0 ? lvl - 1 : 0;
    const nextIdx = lvl > 0 ? Math.min(2, lvl) : 0;
    const nextCost = isMax ? 0 : def.upgradeCosts[lvl];
    const canAfford = state.balanceLTC >= nextCost + 0.0004;

    const linkedPortals = Object.values(FACILITY_PORTALS).filter(
      (p) => p.buildingId === buildingId
    );
    const linkedProps = linkedPortals.map((p) => getGrowPropertyDef(p.propertyId));

    return (
      <>
        <div className="px-5 py-4 bg-[#151a24] border-b border-slate-800 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 shrink-0" />
              <span>{def.subtitle}</span>
              <span className="text-slate-600">·</span>
              <span className={effectiveLvl > 0 ? 'text-emerald-400' : 'text-slate-400'}>
                {effectiveLvl === 0
                  ? 'Unrenovated Shell'
                  : effectiveLvl > lvl
                  ? `Skyline Lv.${effectiveLvl}/3 (Direct Lv.${lvl})`
                  : `Renovated Lv.${lvl}/3`}
              </span>
            </div>
            <h2 className="text-base font-display font-bold text-slate-100 truncate mt-0.5">
              {def.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white shrink-0"
            aria-label="Close Building Exterior Card"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-slate-300 leading-relaxed">{def.description}</p>

          {effectiveLvl > lvl && (
            <div className="px-3 py-2 rounded border border-sky-800/50 bg-sky-950/25 text-[11px] text-sky-200 leading-snug">
              Town Growth has automatically expanded this building’s skyline to{' '}
              <strong className="text-sky-300">Lv.{effectiveLvl}/3</strong>. Direct renovation still adds daily rent income, stealth cover, and local jobs.
            </div>
          )}

          {linkedProps.length > 0 && (
            <div className="px-3 py-2 rounded border border-emerald-800/50 bg-emerald-950/25 text-[11px] text-emerald-300 flex items-center gap-2">
              <Shield className="w-3.5 h-3.5 shrink-0" />
              <span>
                Covers street facade of{' '}
                <strong>{linkedProps.map((p) => p.name).join(' & ')}</strong> — upgrading hides
                heat and adds clean residential/commercial windows.
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono tabular-nums">
            <div className="p-2.5 rounded border border-slate-800 bg-[#0d1118]">
              <div className="text-[10px] text-slate-500">Daily Rent</div>
              <div className="text-emerald-400 font-semibold mt-0.5">
                {lvl > 0 ? `+${def.dailyRentLTC[curIdx].toFixed(2)}` : '0.00'}
                {!isMax ? ` → +${def.dailyRentLTC[nextIdx].toFixed(2)}` : ''} Ł/d
              </div>
            </div>
            <div className="p-2.5 rounded border border-slate-800 bg-[#0d1118]">
              <div className="text-[10px] text-slate-500">Stealth Cover</div>
              <div className="text-sky-300 font-semibold mt-0.5">
                {lvl > 0 ? `+${def.stealthBonus[curIdx]}` : '0'}
                {!isMax ? ` → +${def.stealthBonus[nextIdx]}` : ''}
              </div>
            </div>
            <div className="p-2.5 rounded border border-slate-800 bg-[#0d1118]">
              <div className="text-[10px] text-slate-500">Local Demand</div>
              <div className="text-amber-300 font-semibold mt-0.5">
                +{lvl * 2}%{!isMax ? ` → +${(lvl + 1) * 2}%` : ''}
              </div>
            </div>
            <div className="p-2.5 rounded border border-slate-800 bg-[#0d1118]">
              <div className="text-[10px] text-slate-500">Local Jobs</div>
              <div className="text-slate-100 font-semibold mt-0.5">
                {lvl > 0 ? `+${def.jobsSupported[curIdx]}` : '0'}
                {!isMax ? ` → +${def.jobsSupported[nextIdx]}` : ''}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            {isMax ? (
              <div className="w-full py-2.5 px-4 rounded bg-emerald-950/60 border border-emerald-700/60 text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1.5">
                <Check className="w-4 h-4 shrink-0" />
                <span>Fully Renovated Level 3 Exterior</span>
              </div>
            ) : (
              <button
                type="button"
                disabled={!canAfford}
                onClick={() => onUpgradeBuilding(buildingId)}
                className="w-full py-2.5 px-4 rounded bg-amber-600 hover:bg-amber-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-semibold font-mono tabular-nums flex items-center justify-center gap-2 transition-colors"
              >
                <Hammer className="w-4 h-4 shrink-0" />
                <span>
                  Renovate {bldg?.name || 'Building'} to Lv.{lvl + 1} ({nextCost.toFixed(2)} LTC)
                </span>
              </button>
            )}

            {(() => {
              const venue = getVenueById(buildingId);
              if (lvl < 1 || !venue || venue.openAirOnly || !onEnterVenue) return null;
              return (
                <button
                  type="button"
                  onClick={() => onEnterVenue(venue.id)}
                  className="w-full py-2.5 px-4 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <DoorOpen className="w-4 h-4 shrink-0" />
                  <span>Enter Building ({venue.name})</span>
                </button>
              );
            })()}

            <div className="grid grid-cols-2 gap-2">
              {spot && (
                <button
                  type="button"
                  onClick={() => {
                    onSetWaypoint({
                      x: spot.x,
                      z: spot.z,
                      label: def.name,
                      color: '#f59e0b',
                    });
                    onClose();
                  }}
                  className="py-2 px-3 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Pin GPS</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCivicHub();
                }}
                className="py-2 px-3 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5"
              >
                <Landmark className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>City Impact</span>
              </button>
            </div>
          </div>
        </div>
      </>
    );
  };

  const renderGrowPropertyContent = (propertyId: GrowPropertyId) => {
    const def = getGrowPropertyDef(propertyId);
    const portal = FACILITY_PORTALS[propertyId];
    const site = state.sites?.[propertyId];
    const isLeased = Boolean(site?.unlocked);
    const fee = def.depositLTC > 0 ? 0.0005 : 0;
    const canAfford = state.balanceLTC >= def.depositLTC + fee;

    return (
      <>
        <div className="px-5 py-4 bg-[#151a24] border-b border-slate-800 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-400 flex items-center gap-1.5 flex-wrap">
              <DoorOpen className="w-3.5 h-3.5 shrink-0" />
              <span>{def.kindLabel}</span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-300">{def.districtLabel}</span>
              <span className="text-slate-600">·</span>
              <span className={isLeased ? 'text-emerald-300' : 'text-amber-300'}>
                {isLeased ? 'Active Lease' : 'For Lease On-Site'}
              </span>
            </div>
            <h2 className="text-base font-display font-bold text-slate-100 truncate mt-0.5">
              {def.name}
            </h2>
            <div className="text-[11px] text-slate-400 truncate">{def.subtitle}</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white shrink-0"
            aria-label="Close Property Lease Card"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-slate-300 leading-relaxed">{def.description}</p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono tabular-nums">
            <div className="p-2.5 rounded border border-slate-800 bg-[#0d1118]">
              <div className="text-[10px] text-slate-500">Lease Deposit</div>
              <div className="text-amber-300 font-semibold mt-0.5">
                {def.depositLTC > 0 ? `${def.depositLTC.toFixed(2)} LTC` : '0.00 LTC'}
              </div>
            </div>
            <div className="p-2.5 rounded border border-slate-800 bg-[#0d1118]">
              <div className="text-[10px] text-slate-500">Daily Rent</div>
              <div className="text-slate-100 font-semibold mt-0.5">
                {def.rentPerDayLTC > 0 ? `${def.rentPerDayLTC.toFixed(2)} Ł/d` : 'Free'}
              </div>
            </div>
            <div className="p-2.5 rounded border border-slate-800 bg-[#0d1118]">
              <div className="text-[10px] text-slate-500">Grow Capacity</div>
              <div className="text-emerald-400 font-semibold mt-0.5">
                {def.maxGrowSlots} Pots
              </div>
            </div>
            <div className="p-2.5 rounded border border-slate-800 bg-[#0d1118]">
              <div className="text-[10px] text-slate-500">Crew Cap</div>
              <div className="text-sky-300 font-semibold mt-0.5">
                {def.maxEmployees} Staff
              </div>
            </div>
          </div>

          <div className="px-3 py-2 rounded border border-slate-800 bg-[#171c26] flex items-center justify-between text-[11px] font-mono text-slate-300">
            <span>Floor Footprint: {def.roomWidth}m × {def.roomDepth}m</span>
            <span className="text-sky-300">Base Stealth: {def.baseStealth}</span>
          </div>

          <div className="flex flex-col gap-2">
            {isLeased ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEnterFacility?.(propertyId);
                }}
                className="w-full min-h-[42px] py-2.5 px-4 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <DoorOpen className="w-4 h-4 shrink-0" />
                <span>Enter {def.name}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onRentProperty?.(propertyId, true)}
                  className="w-full min-h-[42px] py-2.5 px-4 rounded bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-semibold font-mono tabular-nums flex items-center justify-center gap-2 transition-colors"
                >
                  <Coins className="w-4 h-4 shrink-0" />
                  <span>
                    {def.depositLTC > 0
                      ? `Sign Lease & Enter (${def.depositLTC.toFixed(2)} LTC)`
                      : 'Sign Free Lease & Enter'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onRentProperty?.(propertyId, false)}
                  className="w-full py-2 px-4 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700 disabled:opacity-50 text-slate-200 text-xs font-mono tabular-nums flex items-center justify-center gap-2 transition-colors"
                >
                  <span>Sign Lease Only (Stay Outside)</span>
                </button>
                {!canAfford && (
                  <div className="text-[11px] text-amber-300/90 text-center font-mono">
                    Need {(def.depositLTC + fee).toFixed(4)} LTC in Electrum Wallet to sign this lease.
                  </div>
                )}
              </>
            )}

            <div className="grid grid-cols-2 gap-2">
              {portal && (
                <button
                  type="button"
                  onClick={() => {
                    onSetWaypoint({
                      x: portal.x,
                      z: portal.z,
                      label: def.name,
                      color: '#34d399',
                    });
                    onClose();
                  }}
                  className="py-2 px-3 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <Navigation className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Pin GPS</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenRentalsDirectory?.();
                }}
                className="py-2 px-3 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5"
              >
                <Building2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Leases Directory</span>
              </button>
            </div>
          </div>
        </div>
      </>
    );
  };

  return (
    <AnimatePresence>
      {target && (
        <motion.div
          key="building-upgrade-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/65 flex items-center justify-center p-4"
        >
          <motion.div
            key={`${target.kind}-${target.id}`}
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.16, ease: PS1_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[92dvh] rounded-xl border border-slate-700 bg-[#11151d] shadow-2xl overflow-hidden flex flex-col"
          >
            <div className="px-4 sm:px-5 py-1.5 bg-[#0b0e14] border-b border-slate-800/90 flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
              <span className="truncate">
                {target.kind === 'grow_property'
                  ? 'Curbside Property Lease Terminal'
                  : 'Curbside Property Deed Terminal'}
              </span>
              <span className="text-blue-400 font-semibold shrink-0">
                Wallet: {state.balanceLTC.toFixed(4)} LTC
              </span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto os-scroll">
              {target.kind === 'business' && renderBusinessContent(target.id)}
              {target.kind === 'civic' && renderCivicContent(target.id)}
              {target.kind === 'building' && renderBuildingContent(target.id)}
              {target.kind === 'grow_property' && renderGrowPropertyContent(target.id)}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
