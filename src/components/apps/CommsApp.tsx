import React, { useEffect, useState } from 'react';
import {
  BASE_PRICES_LTC,
  DISTRIBUTORS,
  EMPLOYEES,
  FACILITY_ORDER,
  FACILITY_TIERS,
  getGrowPropertyDef,
  STRAINS,
} from '../../data/catalog';
import {
  BAG_MAX_SLOTS,
  getBagStockSummary,
  getHighestUnlockedTierIndex,
  getUnlockedSites,
} from '../../state/gameReducer';
import {
  computeRebuildScore,
  getCultThreatTier,
  STORY_CHAPTERS,
  STORY_DISPATCHES,
} from '../../data/story';
import { getDistributorShiftInfo } from '../../state/timeSystem';
import { GameState, GrowPropertyId, SellableProduct } from '../../types/game';
import {
  ArrowUpRight,
  Backpack,
  BookOpen,
  CheckCircle2,
  Clock,
  Coins,
  Lock,
  MessageSquare,
  ShieldAlert,
  ShoppingBag,
  Users,
} from 'lucide-react';

interface CommsAppProps {
  state: GameState;
  initialDistributorId?: string | null;
  initialTab?: 'distributors' | 'crew' | 'intel';
  onSellDirect: (
    distributorId: string,
    product: SellableProduct,
    qty?: number
  ) => void;
  onHireEmployee: (empId: string, siteId?: GrowPropertyId) => void;
  onSwitchSite?: (siteId: GrowPropertyId) => void;
  onToggleAutoRestock?: () => void;
  onOpenLeases?: () => void;
  onOpenBag?: () => void;
}

export const CommsApp: React.FC<CommsAppProps> = ({
  state,
  initialDistributorId,
  initialTab,
  onSellDirect,
  onHireEmployee,
  onSwitchSite,
  onToggleAutoRestock,
  onOpenLeases,
  onOpenBag,
}) => {
  const [tab, setTab] = useState<'distributors' | 'crew' | 'intel'>(initialTab || 'distributors');
  const [selectedDistId, setSelectedDistId] = useState<string>(
    initialDistributorId || DISTRIBUTORS[0].id
  );

  useEffect(() => {
    if (initialDistributorId) {
      setSelectedDistId(initialDistributorId);
      setTab('distributors');
    }
  }, [initialDistributorId]);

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

  const activeDist = DISTRIBUTORS.find((d) => d.id === selectedDistId) || DISTRIBUTORS[0];
  const distUnlocked = FACILITY_ORDER.indexOf(activeDist.tierRequired) <= highestTierIdx;
  const shiftInfo = getDistributorShiftInfo(activeDist.id, state.dayProgress);
  const thread = state.messages[activeDist.id] || [];

  const totalCrewEmpire = unlockedSites.reduce((sum, s) => sum + s.employees.length, 0);
  const bagSummary = getBagStockSummary(state.bag);

  const getBagQty = (prod: SellableProduct) => bagSummary[prod];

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
            Deals pull from your Carry Bag ({bagSummary.usedSlots}/{BAG_MAX_SLOTS}) · Shift windows +15%
          </div>
        </div>
        <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded shrink-0">
          <button
            type="button"
            onClick={() => setTab('distributors')}
            className={`px-2.5 py-1 text-xs rounded flex items-center gap-1 whitespace-nowrap ${
              tab === 'distributors' ? 'bg-emerald-600 text-white' : 'text-slate-400'
            }`}
          >
            <MessageSquare className="w-3 h-3 shrink-0" />
            Buyers
          </button>
          <button
            type="button"
            onClick={() => setTab('crew')}
            className={`px-2.5 py-1 text-xs rounded flex items-center gap-1 whitespace-nowrap ${
              tab === 'crew' ? 'bg-emerald-600 text-white' : 'text-slate-400'
            }`}
          >
            <Users className="w-3 h-3 shrink-0" />
            Crew ({siteEmployees.length}/{targetProp ? targetProp.maxEmployees : 0})
          </button>
          <button
            type="button"
            onClick={() => setTab('intel')}
            className={`px-2.5 py-1 text-xs rounded flex items-center gap-1 whitespace-nowrap ${
              tab === 'intel' ? 'bg-rose-600 text-white' : 'text-slate-400'
            }`}
          >
            <BookOpen className="w-3 h-3 shrink-0" />
            Story &amp; Cult
          </button>
        </div>
      </div>

      {tab === 'distributors' && (
        <div className="flex-1 flex flex-col min-h-0">
          {/* Distributor Selector Strip */}
          <div className="flex items-center gap-1.5 px-3 py-2 border-b border-slate-800 bg-[#131720] overflow-x-auto os-scroll shrink-0">
            {DISTRIBUTORS.map((d) => {
              const unlocked = FACILITY_ORDER.indexOf(d.tierRequired) <= highestTierIdx;
              const dShift = getDistributorShiftInfo(d.id, state.dayProgress);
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
                  {unlocked && dShift.isOnShift && (
                    <span className="text-[10px] font-mono text-emerald-400">+15%</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Selected Distributor Thread & Direct Sales */}
          <div className="flex-1 overflow-y-auto os-scroll p-3 space-y-3">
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

              {!distUnlocked && (
                <div className="p-2.5 rounded border border-amber-800/60 bg-amber-950/25 space-y-2">
                  <div className="text-[11px] font-semibold text-amber-300">
                    Locked — Requires Any Tier {requiredTierNum} ({requiredTier.name} Class) Property
                  </div>
                  <div className="text-[11px] text-slate-300 leading-snug">
                    How to reach this tier: open <span className="font-semibold text-white">Leases</span> on
                    your Phone [P] or inspect a Tier {requiredTierNum} doorway (from{' '}
                    <span className="font-mono text-amber-300">{requiredTier.depositLTC.toFixed(1)} LTC</span>{' '}
                    deposit — keeps all earlier sites running).
                  </div>
                  <div className="flex items-center gap-2 flex-wrap pt-0.5">
                    {onOpenLeases && (
                      <button
                        type="button"
                        onClick={onOpenLeases}
                        className="px-2.5 py-1 text-[11px] font-semibold rounded bg-[#345D9D] hover:bg-[#3f6eb8] text-white flex items-center gap-1 whitespace-nowrap"
                      >
                        Go to Leases (Expand Empire)
                        <ArrowUpRight className="w-3 h-3 shrink-0" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedDistId('dist_dante')}
                      className="px-2.5 py-1 text-[11px] font-semibold rounded bg-emerald-700 hover:bg-emerald-600 text-white whitespace-nowrap"
                    >
                      Sell via Dante Now
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Direct Counter: Sells Carry Bag items */}
            {distUnlocked && (
              <div className="p-3 rounded border border-slate-800 bg-[#151a24] space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                    <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    Direct Drop · Sell Carry Bag ({bagSummary.usedSlots}/{BAG_MAX_SLOTS})
                  </span>
                  {onOpenBag && (
                    <button
                      type="button"
                      onClick={onOpenBag}
                      className="px-2 py-1 text-[11px] font-mono rounded bg-slate-800 hover:bg-slate-700 text-emerald-300 flex items-center gap-1"
                    >
                      <Backpack className="w-3 h-3" />
                      Manage Bag
                    </button>
                  )}
                </div>

                <div className="space-y-1.5">
                  {allProducts.map((prod) => {
                    const bagQty = getBagQty(prod);
                    const vaultQty = getVaultQty(prod);
                    const minUnit = prod === 'edibles' ? 1 : 0.5;
                    const canSell = bagQty >= minUnit;
                    const isSpecialty = prod === activeDist.preferredProduct;
                    const quickQty = Math.min(bagQty, 5);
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
                            Bag:{' '}
                            <span className={canSell ? 'text-emerald-300 font-semibold' : 'text-slate-300'}>
                              {bagQty.toFixed(prod === 'edibles' ? 0 : 1)}
                              {productShort[prod].unit}
                            </span>
                            {' · '}
                            Vault: {vaultQty.toFixed(prod === 'edibles' ? 0 : 1)}
                            {productShort[prod].unit}
                            {' · '}
                            {unitRate.toFixed(4)} LTC/{productShort[prod].unit}
                          </div>
                        </div>

                        {canSell ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {bagQty > quickQty && (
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
                              Sell Bag (+{calcDirectPayout(prod, bagQty).toFixed(3)} LTC)
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-amber-300/80 whitespace-nowrap shrink-0">
                            {vaultQty >= minUnit ? 'In Vault — Pack indoors' : 'None carried'}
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
