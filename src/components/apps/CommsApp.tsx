import React, { useEffect, useState } from 'react';
import {
  BASE_PRICES_LTC,
  DISTRIBUTORS,
  EMPLOYEES,
  FACILITY_ORDER,
  FACILITY_TIERS,
  getGrowPropertyDef,
  STRAINS,
  TASHA_MINING_TIERS,
} from '../../data/catalog';
import {
  getHighestUnlockedTierIndex,
  getUnlockedSites,
} from '../../state/gameReducer';
import {
  computeRebuildScore,
  getCultThreatTier,
  STORY_CHAPTERS,
  STORY_DISPATCHES,
} from '../../data/story';
import { DISTRIBUTOR_SPOTS } from '../../data/cityMap';
import { getDistributorShiftInfo } from '../../state/timeSystem';
import { GameState, GrowPropertyId, MapWaypoint, SellableProduct } from '../../types/game';
import {
  ArrowUpRight,
  Backpack,
  BookOpen,
  CheckCircle2,
  Clock,
  Coins,
  Cpu,
  HeartPulse,
  Lock,
  MessageSquare,
  Navigation,
  RefreshCw,
  ShieldAlert,
  ShoppingBag,
  Users,
} from 'lucide-react';

interface CommsAppProps {
  state: GameState;
  initialDistributorId?: string | null;
  initialTab?: 'distributors' | 'crew' | 'allies' | 'intel';
  onSellDirect: (
    distributorId: string,
    product: SellableProduct,
    qty?: number
  ) => void;
  onHireEmployee: (empId: string, siteId?: GrowPropertyId) => void;
  onSwitchSite?: (siteId: GrowPropertyId) => void;
  onToggleAutoRestock?: () => void;
  onFulfillDoctorHashContract?: (contractId: string) => void;
  onRefreshDoctorHashContracts?: () => void;
  onUpgradeTashaMining?: () => void;
  onOpenLeases?: () => void;
  onOpenBag?: () => void;
  onPinWaypoint?: (wp: MapWaypoint) => void;
}

export const CommsApp: React.FC<CommsAppProps> = ({
  state,
  initialDistributorId,
  initialTab,
  onSellDirect,
  onHireEmployee,
  onSwitchSite,
  onToggleAutoRestock,
  onFulfillDoctorHashContract,
  onRefreshDoctorHashContracts,
  onUpgradeTashaMining,
  onOpenLeases,
  onOpenBag,
  onPinWaypoint,
}) => {
  const danteNotified = Boolean(state.story?.danteNotified);
  const danteMet = Boolean(state.story?.danteMet);
  const visibleDistributors = DISTRIBUTORS.filter(
    (d) => d.id !== 'dist_dante' || danteNotified
  );
  const [tab, setTab] = useState<'distributors' | 'crew' | 'allies' | 'intel'>(
    initialTab || 'distributors'
  );
  const [selectedDistId, setSelectedDistId] = useState<string>(() => {
    if (initialDistributorId && (initialDistributorId !== 'dist_dante' || danteNotified)) {
      return initialDistributorId;
    }
    return visibleDistributors[0]?.id || 'dist_vespera';
  });

  useEffect(() => {
    if (initialDistributorId && (initialDistributorId !== 'dist_dante' || danteNotified)) {
      setSelectedDistId(initialDistributorId);
      setTab('distributors');
    }
  }, [initialDistributorId, danteNotified]);

  useEffect(() => {
    if (!danteNotified && selectedDistId === 'dist_dante' && visibleDistributors[0]) {
      setSelectedDistId(visibleDistributors[0].id);
    }
  }, [danteNotified, selectedDistId, visibleDistributors]);

  useEffect(() => {
    if (initialTab) {
      setTab(initialTab);
    }
  }, [initialTab]);

  const unlockedSites = getUnlockedSites(state);
  const targetSiteId: GrowPropertyId | null =
    state.activeSiteId && state.sites?.[state.activeSiteId]?.unlocked
      ? state.activeSiteId
      : unlockedSites[0]?.siteId || null;
  const targetProp = targetSiteId ? getGrowPropertyDef(targetSiteId) : null;
  const siteEmployees = targetSiteId ? state.sites?.[targetSiteId]?.employees || [] : [];
  const highestTierIdx = getHighestUnlockedTierIndex(state);

  const activeDist =
    visibleDistributors.find((d) => d.id === selectedDistId) ||
    visibleDistributors[0] ||
    DISTRIBUTORS[0];
  const distUnlocked = FACILITY_ORDER.indexOf(activeDist.tierRequired) <= highestTierIdx;
  const canSellToActiveDist =
    distUnlocked && (activeDist.id !== 'dist_dante' || danteMet);
  const danteSpot = DISTRIBUTOR_SPOTS.find((s) => s.distributorId === 'dist_dante');
  const shiftInfo = getDistributorShiftInfo(activeDist.id, state.dayProgress);
  const thread = state.messages[activeDist.id] || [];

  const totalCrewEmpire = unlockedSites.reduce((sum, s) => sum + s.employees.length, 0);

  const getVaultQty = (prod: SellableProduct) => {
    if (prod === 'driedFlower') return state.inventory.driedFlowerGrams;
    if (prod === 'curedFlower') return state.inventory.curedFlowerGrams;
    if (prod === 'oil') return state.inventory.oilGrams;
    return state.inventory.ediblesUnits;
  };

  const productShort: Record<SellableProduct, { name: string; unit: string }> = {
    driedFlower: { name: 'Dried Flower', unit: 'g' },
    curedFlower: { name: 'Cured Top-Shelf', unit: 'g' },
    oil: { name: 'Rosin Oil', unit: 'g' },
    edibles: { name: 'Artisanal Edibles', unit: 'u' },
  };

  const calcDirectPayout = (prod: SellableProduct, qty: number) => {
    const specialtyMult = prod === activeDist.preferredProduct ? activeDist.payoutMultiplier : 1.0;
    const trustBonus = 1 + (state.distributorTrust[activeDist.id] || 0) * 0.0015;
    return Math.max(
      0.001,
      +(
        qty *
        BASE_PRICES_LTC[prod] *
        specialtyMult *
        shiftInfo.bonusMult *
        state.streetDemandMultiplier *
        trustBonus
      ).toFixed(4)
    );
  };

  const allProducts: SellableProduct[] = ['driedFlower', 'curedFlower', 'oil', 'edibles'];
  const requiredTier = FACILITY_TIERS[activeDist.tierRequired];
  const requiredTierNum = FACILITY_ORDER.indexOf(activeDist.tierRequired) + 1;

  return (
    <div className="flex flex-col h-full bg-[#11151d] text-slate-100">
      <div className="px-4 py-3 border-b border-slate-800 bg-[#151a24] flex items-center justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-slate-100 truncate">Encrypted Network</div>
          <div className="text-[11px] text-slate-400 truncate">
            Deals pull directly from your Growhouse Vault · Shift windows +15%
          </div>
        </div>
        <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => setTab('distributors')}
            className={`px-2 py-1 text-xs rounded flex items-center gap-1 whitespace-nowrap ${
              tab === 'distributors' ? 'bg-emerald-600 text-white' : 'text-slate-400'
            }`}
          >
            <MessageSquare className="w-3 h-3 shrink-0" />
            Buyers
          </button>
          <button
            type="button"
            onClick={() => setTab('crew')}
            className={`px-2 py-1 text-xs rounded flex items-center gap-1 whitespace-nowrap ${
              tab === 'crew' ? 'bg-emerald-600 text-white' : 'text-slate-400'
            }`}
          >
            <Users className="w-3 h-3 shrink-0" />
            Crew ({siteEmployees.length}/{targetProp ? targetProp.maxEmployees : 0})
          </button>
          <button
            type="button"
            onClick={() => setTab('allies')}
            className={`px-2 py-1 text-xs rounded flex items-center gap-1 whitespace-nowrap ${
              tab === 'allies' ? 'bg-sky-600 text-white' : 'text-slate-400'
            }`}
          >
            <HeartPulse className="w-3 h-3 shrink-0" />
            Allies
          </button>
          <button
            type="button"
            onClick={() => setTab('intel')}
            className={`px-2 py-1 text-xs rounded flex items-center gap-1 whitespace-nowrap ${
              tab === 'intel' ? 'bg-rose-600 text-white' : 'text-slate-400'
            }`}
          >
            <BookOpen className="w-3 h-3 shrink-0" />
            Story
          </button>
        </div>
      </div>

      {tab === 'distributors' && (
        <div className="flex-1 flex flex-col min-h-0">
          {/* Distributor Selector Strip */}
          <div className="flex items-center gap-1.5 px-3 py-2 border-b border-slate-800 bg-[#131720] overflow-x-auto os-scroll shrink-0">
            {visibleDistributors.map((d) => {
              const unlocked = FACILITY_ORDER.indexOf(d.tierRequired) <= highestTierIdx;
              const dShift = getDistributorShiftInfo(d.id, state.dayProgress);
              const dIntroPending = d.id === 'dist_dante' && !danteMet;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setSelectedDistId(d.id)}
                  className={`px-2.5 py-1.5 text-xs rounded whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors ${
                    selectedDistId === d.id
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:bg-slate-800/80'
                  }`}
                >
                  {!unlocked && <Lock className="w-3 h-3 text-slate-500 shrink-0" />}
                  <span>{d.name}</span>
                  {dIntroPending ? (
                    <span className="text-[10px] font-mono text-amber-300">Meetup</span>
                  ) : (
                    unlocked &&
                    dShift.isOnShift && (
                      <span className="text-[10px] font-mono text-emerald-400">+15%</span>
                    )
                  )}
                </button>
              );
            })}
          </div>

          {/* Selected Distributor Thread & Direct Sales */}
          <div className="flex-1 overflow-y-auto os-scroll p-3 space-y-3">
            {!danteNotified && (
              <div className="p-2.5 rounded border border-amber-700/60 bg-amber-950/25 text-[11px] text-amber-100 leading-snug">
                <span className="font-semibold text-amber-300">First Buyer Contact Pending:</span>{' '}
                Grow, harvest, dry, and trim your first batch at the Processing Bench indoors. A
                local street buyer will message you as soon as your flower is trimmed.
              </div>
            )}

            <div className="p-2.5 rounded border border-slate-800 bg-[#171c26] space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-100 truncate">{activeDist.name}</span>
                <span className="font-mono tabular-nums text-slate-400 shrink-0">
                  Trust {state.distributorTrust[activeDist.id] || 0}%
                </span>
              </div>
              <div className="text-[11px] text-slate-400 leading-snug">{activeDist.description}</div>

              <div
                className={`px-2.5 py-1.5 rounded border text-[11px] font-mono flex items-center justify-between gap-2 flex-wrap ${
                  shiftInfo.isOnShift
                    ? 'border-emerald-700/60 bg-emerald-950/35 text-emerald-300'
                    : 'border-slate-700 bg-[#12161f] text-slate-400'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>{shiftInfo.badgeLabel}</span>
                </span>
                <span className="text-[10px]">{shiftInfo.windowLabel}</span>
              </div>

              {activeDist.id === 'dist_dante' && danteNotified && !danteMet && (
                <div className="p-2.5 rounded border border-amber-600/70 bg-amber-950/30 space-y-2">
                  <div className="text-[11px] font-semibold text-amber-300">
                    In-Person Intro Needed — Near Iron &amp; Brass Surplus (Gun Shop)
                  </div>
                  <div className="text-[11px] text-slate-200 leading-snug">
                    Dante won&apos;t run encrypted drops until you shake hands face-to-face beside
                    the gun shop in Old Foundry Row.
                  </div>
                  {onPinWaypoint && danteSpot && (
                    <button
                      type="button"
                      onClick={() =>
                        onPinWaypoint({
                          x: danteSpot.x,
                          z: danteSpot.z,
                          label: 'Dante (Gun Shop Alley)',
                          color: '#f59e0b',
                        })
                      }
                      className="px-3 py-1.5 text-[11px] font-semibold rounded bg-amber-600 hover:bg-amber-500 text-white inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Navigation className="w-3.5 h-3.5 shrink-0" />
                      <span>Pin GPS to Gun Shop</span>
                    </button>
                  )}
                </div>
              )}

              {!distUnlocked && (
                <div className="p-2.5 rounded border border-amber-800/60 bg-amber-950/25 space-y-2">
                  <div className="text-[11px] font-semibold text-amber-300">
                    Locked — Requires Any Tier {requiredTierNum} ({requiredTier.name} Class) Property
                  </div>
                  <div className="text-[11px] text-slate-300 leading-snug">
                    How to reach this tier: scout buildings in{' '}
                    <span className="font-semibold text-white">Leases</span> to pin GPS, then walk
                    to a Tier {requiredTierNum} doorway (from{' '}
                    <span className="font-mono text-amber-300">{requiredTier.depositLTC.toFixed(1)} LTC</span>{' '}
                    deposit) to sign the lease on-site.
                  </div>
                  <div className="flex items-center gap-2 flex-wrap pt-0.5">
                    {onOpenLeases && (
                      <button
                        type="button"
                        onClick={onOpenLeases}
                        className="px-2.5 py-1 text-[11px] font-semibold rounded bg-[#345D9D] hover:bg-[#3f6eb8] text-white flex items-center gap-1 whitespace-nowrap"
                      >
                        View Leases &amp; Pin GPS
                        <ArrowUpRight className="w-3 h-3 shrink-0" />
                      </button>
                    )}
                    {danteNotified && (
                      <button
                        type="button"
                        onClick={() => setSelectedDistId('dist_dante')}
                        className="px-2.5 py-1 text-[11px] font-semibold rounded bg-emerald-700 hover:bg-emerald-600 text-white whitespace-nowrap"
                      >
                        {danteMet ? 'Sell via Dante Now' : 'Check Dante Invite'}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Direct Counter: Sells Growhouse Vault stock */}
            {canSellToActiveDist && (
              <div className="p-3 rounded border border-slate-800 bg-[#151a24] space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                    <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    Direct Drop · Sell Growhouse Vault
                  </span>
                  {onOpenBag && (
                    <button
                      type="button"
                      onClick={onOpenBag}
                      className="px-2 py-1 text-[11px] font-mono rounded bg-slate-800 hover:bg-slate-700 text-emerald-300 flex items-center gap-1"
                    >
                      <Backpack className="w-3 h-3" />
                      Backpack
                    </button>
                  )}
                </div>

                <div className="space-y-1.5">
                  {allProducts.map((prod) => {
                    const vaultQty = getVaultQty(prod);
                    const minUnit = prod === 'edibles' ? 1 : 0.5;
                    const canSell = vaultQty >= minUnit;
                    const isSpecialty = prod === activeDist.preferredProduct;
                    const quickQty = Math.min(vaultQty, 5);
                    const unitRate =
                      BASE_PRICES_LTC[prod] *
                      (isSpecialty ? activeDist.payoutMultiplier : 1.0) *
                      shiftInfo.bonusMult *
                      state.streetDemandMultiplier;

                    return (
                      <div
                        key={prod}
                        className="px-2.5 py-2 rounded border border-slate-800/90 bg-[#11151d] flex items-center justify-between gap-2 flex-wrap"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-medium text-slate-200">
                              {productShort[prod].name}
                            </span>
                            {isSpecialty && activeDist.payoutMultiplier > 1 && (
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-950/70 border border-emerald-700/60 text-emerald-300">
                                {activeDist.payoutMultiplier.toFixed(2)}x Specialty
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-slate-400">
                            Vault:{' '}
                            <span className={canSell ? 'text-emerald-300 font-semibold' : 'text-slate-300'}>
                              {vaultQty.toFixed(prod === 'edibles' ? 0 : 1)}
                              {productShort[prod].unit}
                            </span>
                            {' · '}
                            {unitRate.toFixed(4)} LTC/{productShort[prod].unit}
                          </div>
                        </div>

                        {canSell ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {vaultQty > quickQty && (
                              <button
                                type="button"
                                onClick={() => onSellDirect(activeDist.id, prod, quickQty)}
                                className="min-h-[34px] px-2.5 py-1 text-[11px] font-mono font-semibold rounded bg-slate-800 hover:bg-slate-700 text-slate-100 whitespace-nowrap"
                              >
                                Sell {quickQty}
                                {productShort[prod].unit}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onSellDirect(activeDist.id, prod)}
                              className="min-h-[34px] px-2.5 py-1 text-[11px] font-mono font-semibold rounded bg-emerald-600 hover:bg-emerald-500 text-white whitespace-nowrap"
                            >
                              Sell All (+{calcDirectPayout(prod, vaultQty).toFixed(3)} LTC)
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-500 whitespace-nowrap shrink-0">
                            No Vault stock
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Messages */}
            <div className="space-y-2 pt-1">
              {thread.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-2.5 rounded text-xs max-w-[90%] ${
                    msg.isPlayer
                      ? 'ml-auto bg-[#345D9D]/40 border border-blue-800/50 text-slate-100'
                      : 'bg-[#171c26] border border-slate-800 text-slate-200'
                  }`}
                >
                  <div className="text-[10px] font-mono text-slate-400 mb-0.5">
                    {msg.sender} · Day {msg.day}
                  </div>
                  <div>{msg.body}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'crew' && !targetProp && (
        <div className="flex-1 overflow-y-auto os-scroll p-4 space-y-3">
          <div className="p-4 rounded border border-amber-700/60 bg-amber-950/25 space-y-2.5 text-xs text-slate-200">
            <div className="font-semibold text-amber-300">Lease a Grow Property First</div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              You haven&apos;t leased your starter operation yet. Pick a ground basement, abandoned
              subway, or Foundry boiler cellar in Leases before hiring crew.
            </p>
            {onOpenLeases && (
              <button
                type="button"
                onClick={onOpenLeases}
                className="px-3 py-1.5 text-xs font-semibold rounded bg-[#345D9D] hover:bg-[#3f6eb8] text-white inline-flex items-center gap-1.5"
              >
                <span>Open Leases</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {tab === 'crew' && targetProp && targetSiteId && (
        <div className="flex-1 overflow-y-auto os-scroll p-3 space-y-3">
          {unlockedSites.length > 1 && onSwitchSite && (
            <div className="p-2 rounded border border-slate-800 bg-[#0e1219] flex items-center gap-1.5 overflow-x-auto os-scroll">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 shrink-0">
                Assign Site:
              </span>
              {unlockedSites.map((s) => {
                const sProp = getGrowPropertyDef(s.siteId);
                return (
                  <button
                    key={s.siteId}
                    type="button"
                    onClick={() => onSwitchSite(s.siteId)}
                    className={`px-2 py-1 text-[11px] font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
                      s.siteId === targetSiteId
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-800/80 text-slate-300 hover:text-white'
                    }`}
                  >
                    {sProp.name} ({s.employees.length}/{sProp.maxEmployees})
                  </button>
                );
              })}
            </div>
          )}

          <div className="text-[11px] text-slate-400">
            Staff assigned to <span className="text-slate-200 font-semibold">{targetProp.name}</span>{' '}
            actively walk the bays to place pots, fill soil, plant seeds, water plants, harvest
            ready buds, hang wet harvest, and trim dried batches.
          </div>

          {(() => {
            const prefs = state.supplyPreferences;
            const prefStrainName =
              STRAINS[prefs?.lastSeedStrainId || state.selectedSeed]?.name || 'Northern Brick';
            const autoActive =
              totalCrewEmpire > 0 && (prefs?.autoRestockEnabled ?? true);
            return (
              <div className="p-3 rounded border border-slate-800 bg-[#151a24] space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100 min-w-0">
                    <ShoppingBag className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="truncate">Crew Auto-Purchasing</span>
                  </div>
                  {onToggleAutoRestock && (
                    <button
                      type="button"
                      onClick={onToggleAutoRestock}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded whitespace-nowrap shrink-0 ${
                        prefs?.autoRestockEnabled ?? true
                          ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                      }`}
                    >
                      {prefs?.autoRestockEnabled ?? true ? 'Auto-Buy: ON' : 'Auto-Buy: PAUSED'}
                    </button>
                  )}
                </div>

                <div className="text-[11px] text-slate-400 leading-snug">
                  {totalCrewEmpire === 0
                    ? 'Hire at least 1 crew member at any site to automatically restock low pots, soil bags, and your last-ordered seeds.'
                    : autoActive
                    ? 'Active across all sites — crew replenish low pots, soil (<2), and preferred seeds (<2) while keeping a rent reserve.'
                    : 'Paused — crew will not place automatic supply orders.'}
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono tabular-nums">
                  <div className="p-1.5 rounded bg-[#11151d] border border-slate-800/80 min-w-0">
                    <div className="text-slate-500">Pots Batch</div>
                    <div className="text-slate-200 font-semibold truncate">
                      {prefs?.lastPotBatchQty ?? 2}x pots
                    </div>
                  </div>
                  <div className="p-1.5 rounded bg-[#11151d] border border-slate-800/80 min-w-0">
                    <div className="text-slate-500">Soil Batch</div>
                    <div className="text-slate-200 font-semibold truncate">
                      {prefs?.lastSoilBatchQty ?? 4}x bags
                    </div>
                  </div>
                  <div className="p-1.5 rounded bg-[#11151d] border border-slate-800/80 min-w-0">
                    <div className="text-slate-500">Last Seeds</div>
                    <div className="text-emerald-300 font-semibold truncate">
                      {prefs?.lastSeedBatchQty ?? 4}x {prefStrainName}
                    </div>
                  </div>
                </div>

                {(prefs?.lastAutoRestockLabel || (prefs?.totalAutoSpentLTC ?? 0) > 0) && (
                  <div className="flex items-center justify-between gap-2 flex-wrap text-[10px] font-mono tabular-nums text-slate-400 pt-0.5">
                    <span className="truncate">
                      Last: {prefs?.lastAutoRestockLabel || 'Pending'}
                    </span>
                    <span className="text-blue-400 shrink-0">
                      Auto-spent: {(prefs?.totalAutoSpentLTC ?? 0).toFixed(3)} LTC
                    </span>
                  </div>
                )}
              </div>
            );
          })()}

          {EMPLOYEES.map((emp) => {
            const hired = siteEmployees.find((e) => e.defId === emp.id);
            const atCap = siteEmployees.length >= targetProp.maxEmployees;
            const affordable = state.balanceLTC >= emp.hireCostLTC + 0.0003;

            return (
              <div
                key={emp.id}
                className="p-3 rounded border border-slate-800 bg-[#171c26] space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-100 truncate">
                      {emp.name} — {emp.role}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">{emp.bio}</div>
                  </div>
                  {hired ? (
                    <span className="text-[11px] font-medium text-emerald-400 flex items-center gap-1 whitespace-nowrap shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" /> At {targetProp.name}
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={atCap || !affordable}
                      onClick={() => onHireEmployee(emp.id, targetSiteId)}
                      className={`px-3 py-1.5 text-xs font-mono font-semibold rounded whitespace-nowrap shrink-0 ${
                        !atCap && affordable
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      Hire {emp.hireCostLTC.toFixed(2)} LTC
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between flex-wrap gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums text-slate-400">
                  <span>
                    Cap: {emp.plantCap} plants · +{emp.gramsPerCycle}g / {emp.cycleSeconds}s
                  </span>
                  <span>Wage: {emp.wagePerDayLTC.toFixed(2)} LTC/day</span>
                </div>

                {hired && (
                  <div className="space-y-1">
                    <div className="flex justify-between gap-2 flex-wrap text-[11px] font-mono text-emerald-400">
                      <span className="truncate">
                        {hired.lastTaskLabel || 'Scanning grow bays...'}
                      </span>
                      <span className="tabular-nums shrink-0">
                        {Math.round(hired.cycleProgress)}% · Processed{' '}
                        {hired.totalDeliveredGrams.toFixed(1)}g
                      </span>
                    </div>
                    <div className="h-1.5 bg-slate-800 rounded overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 transition-all duration-150"
                        style={{ width: `${hired.cycleProgress}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === 'allies' && (() => {
        const dh = state.doctorHash || {
          contractsCompleted: 0,
          totalGramsSupplied: 0,
          totalHeatRelieved: 0,
          totalDiscountedLTC: 0,
          freeClinicUnlocked: false,
          activeContracts: [],
        };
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
        const canFundNext = Boolean(
          onUpgradeTashaMining &&
            nextTier &&
            state.balanceLTC >= nextTier.upgradeCostLTC + 0.0005
        );

        return (
          <div className="flex-1 overflow-y-auto os-scroll p-3 space-y-3">
            {/* Doctor Hash Medical Contracts */}
            <div className="p-3 rounded-lg border border-emerald-700/60 bg-[#131d1b] space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                    <HeartPulse className="w-3.5 h-3.5 shrink-0" />
                    <span>Doctor Hash · Mercy Clinic Contracts</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                    Filled {dh.contractsCompleted} contracts ·{' '}
                    {dh.freeClinicUnlocked
                      ? 'Free Mercy Clinic Care Unlocked'
                      : `${Math.max(0, 3 - dh.contractsCompleted)} more for Free Trauma Healing`}
                  </div>
                </div>
                {onRefreshDoctorHashContracts && (
                  <button
                    type="button"
                    onClick={onRefreshDoctorHashContracts}
                    className="px-2 py-1 rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-medium flex items-center gap-1 shrink-0"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Refresh</span>
                  </button>
                )}
              </div>

              {dh.activeContracts.map((c) => {
                const meta = productShort[c.product];
                const inVault = getVaultQty(c.product);
                const hasEnough = inVault >= c.quantity;
                return (
                  <div
                    key={c.id}
                    className="p-2.5 rounded border border-slate-800 bg-[#10141c] space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-100 truncate">{c.title}</span>
                      <span className="font-mono text-[11px] text-blue-400 shrink-0">
                        +{c.payoutLTC.toFixed(4)} Ł
                      </span>
                    </div>
                    <div className="text-[10px] font-mono tabular-nums text-slate-400 flex items-center justify-between gap-2 flex-wrap">
                      <span>
                        Need {c.quantity}
                        {meta.unit} {meta.name} (Vault {inVault.toFixed(c.product === 'edibles' ? 0 : 1)}
                        {meta.unit})
                      </span>
                      <span className="text-sky-300">
                        -{c.heatRelief} Heat · +{c.policeStandingBoost} Standing
                      </span>
                    </div>
                    {onFulfillDoctorHashContract && (
                      <button
                        type="button"
                        disabled={!hasEnough}
                        onClick={() => onFulfillDoctorHashContract(c.id)}
                        className={`w-full py-1.5 px-3 rounded text-[11px] font-mono font-semibold transition-colors ${
                          hasEnough
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {hasEnough
                          ? `Fulfill Medical Supply (${c.quantity}${meta.unit})`
                          : `Need ${c.quantity}${meta.unit} in Vault`}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Tasha Mining Co-Op */}
            <div className="p-3 rounded-lg border border-sky-700/60 bg-[#131a26] space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-sky-300 flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 shrink-0" />
                    <span>Tasha · Oak &amp; 4th LTC Mining Co-Op</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                    {curTier
                      ? `Tier ${curTier.tier}: ${curTier.name} (${curTier.hashRateMHs} MH/s)`
                      : 'Launch Foundry Press rooftop Scrypt rigs for daily passive LTC'}
                  </div>
                </div>
                <span className="text-[11px] font-mono text-emerald-400 shrink-0">
                  +{(curTier?.dailyPayoutLTC ?? 0).toFixed(2)} Ł/d
                </span>
              </div>

              <div className="text-[11px] font-mono tabular-nums text-slate-300 flex items-center justify-between gap-2">
                <span>Lifetime Mined: {mining.lifetimeEarnedLTC.toFixed(3)} Ł</span>
                <span>City Spillover: {mining.gridSpilloverLTC.toFixed(3)} Ł</span>
              </div>

              {onUpgradeTashaMining && nextTier && (
                <button
                  type="button"
                  disabled={!canFundNext}
                  onClick={onUpgradeTashaMining}
                  className={`w-full py-2 px-3 rounded text-xs font-mono font-semibold transition-colors ${
                    canFundNext
                      ? 'bg-sky-600 hover:bg-sky-500 text-white'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {mining.tier === 0
                    ? `Launch Tier 1 Mining Rig (${nextTier.upgradeCostLTC.toFixed(2)} LTC)`
                    : `Expand → Tier ${nextTier.tier}: ${nextTier.name} (${nextTier.upgradeCostLTC.toFixed(2)} LTC)`}
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {tab === 'intel' && (() => {
        const rebuildScore = computeRebuildScore(state);
        const threat = getCultThreatTier(state);
        const unlockedChapters = new Set(state.story?.unlockedChapterIds || ['ch_homecoming']);
        const unlockedDispatches = new Set(state.story?.unlockedDispatchIds || ['disp_tasha_welcome']);
        const dispatchesList = STORY_DISPATCHES.filter((d) => unlockedDispatches.has(d.id)).reverse();
        const chaptersList = STORY_CHAPTERS.filter((c) => unlockedChapters.has(c.id)).reverse();

        return (
          <div className="flex-1 overflow-y-auto os-scroll p-3 space-y-3">
            <div className="p-3 rounded border border-slate-800 bg-[#151a24] grid grid-cols-3 gap-2 text-center font-mono tabular-nums">
              <div className="p-2 rounded bg-[#10141c] border border-slate-800/80">
                <div className="text-[10px] text-slate-400">Rebuild Score</div>
                <div className="text-sm font-bold text-emerald-400">{rebuildScore}</div>
              </div>
              <div className="p-2 rounded bg-[#10141c] border border-slate-800/80">
                <div className="text-[10px] text-slate-400">Cult Threat</div>
                <div className="text-xs font-semibold text-rose-400 truncate mt-0.5">
                  {threat.label}
                </div>
              </div>
              <div className="p-2 rounded bg-[#10141c] border border-slate-800/80">
                <div className="text-[10px] text-slate-400">Hitmen Dropped</div>
                <div className="text-sm font-bold text-amber-300">
                  {state.story?.hitmenDefeated ?? 0}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span>Encrypted Dispatches &amp; Intercepts ({dispatchesList.length}/{STORY_DISPATCHES.length})</span>
              </div>
              {dispatchesList.map((d) => {
                const tagStyle =
                  d.tag === 'Cult Intercept'
                    ? 'border-rose-700/70 bg-rose-950/60 text-rose-300'
                    : d.tag === 'Hometown Ally'
                    ? 'border-emerald-700/70 bg-emerald-950/60 text-emerald-300'
                    : 'border-amber-700/70 bg-amber-950/60 text-amber-300';
                return (
                  <div
                    key={d.id}
                    className="p-3 rounded border border-slate-800 bg-[#171c26] space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[11px] font-mono text-slate-300 truncate">{d.sender}</span>
                      <span className={`px-1.5 py-0.5 rounded border text-[10px] font-mono ${tagStyle}`}>
                        {d.tag}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-white">{d.title}</div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">{d.body}</p>
                  </div>
                );
              })}
            </div>

            <div className="space-y-2 pt-1">
              <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span>Rebuilding Chapters ({chaptersList.length}/{STORY_CHAPTERS.length})</span>
              </div>
              {chaptersList.map((ch) => (
                <div
                  key={ch.id}
                  className="p-3 rounded border border-slate-800 bg-[#151a24] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-emerald-300">
                      {ch.roman}: {ch.title}
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">
                      Score {ch.minRebuildScore}+
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-200 font-medium">{ch.subtitle}</div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{ch.summary}</p>
                  <div className="px-2 py-1 rounded border border-rose-900/50 bg-rose-950/25 text-[10px] text-rose-200">
                    {ch.cultNote}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })()}
    </div>
  );
};
