import React, { useEffect, useState } from 'react';
import {
  BASE_PRICES_LTC,
  DISTRIBUTORS,
  EMPLOYEES,
  FACILITY_ORDER,
  FACILITY_TIERS,
  STRAINS,
} from '../../data/catalog';
import { DISTRIBUTOR_SPOTS } from '../../data/cityMap';
import { getHighestUnlockedTierIndex, getUnlockedSites } from '../../state/gameReducer';
import { FacilityTierId, GameState } from '../../types/game';
import {
  ArrowUpRight,
  CheckCircle2,
  Coins,
  Lock,
  MapPin,
  MessageSquare,
  ShoppingBag,
  Users,
} from 'lucide-react';

type SellableProduct = 'driedFlower' | 'curedFlower' | 'oil' | 'edibles';

interface CommsAppProps {
  state: GameState;
  initialDistributorId?: string | null;
  onFulfillOrder: (orderId: string) => void;
  onSellDirect: (
    distributorId: string,
    product: SellableProduct,
    qty?: number
  ) => void;
  onHireEmployee: (empId: string, siteId?: FacilityTierId) => void;
  onSwitchSite?: (siteId: FacilityTierId) => void;
  onToggleAutoRestock?: () => void;
  onOpenLeases?: () => void;
}

export const CommsApp: React.FC<CommsAppProps> = ({
  state,
  initialDistributorId,
  onFulfillOrder,
  onSellDirect,
  onHireEmployee,
  onSwitchSite,
  onToggleAutoRestock,
  onOpenLeases,
}) => {
  const [tab, setTab] = useState<'distributors' | 'crew'>('distributors');
  const [selectedDistId, setSelectedDistId] = useState<string>(
    initialDistributorId || DISTRIBUTORS[0].id
  );

  useEffect(() => {
    if (initialDistributorId) {
      setSelectedDistId(initialDistributorId);
      setTab('distributors');
    }
  }, [initialDistributorId]);

  const unlockedSites = getUnlockedSites(state);
  const targetSiteId = state.activeSiteId || state.facilityTier;
  const tier = FACILITY_TIERS[targetSiteId];
  const siteEmployees = state.sites?.[targetSiteId]?.employees || state.employees;
  const highestTierIdx = getHighestUnlockedTierIndex(state);

  const activeDist = DISTRIBUTORS.find((d) => d.id === selectedDistId) || DISTRIBUTORS[0];
  const distSpot = DISTRIBUTOR_SPOTS.find((s) => s.distributorId === activeDist.id);
  const distUnlocked = FACILITY_ORDER.indexOf(activeDist.tierRequired) <= highestTierIdx;
  const distOrders = state.activeOrders.filter((o) => o.distributorId === activeDist.id);
  const thread = state.messages[activeDist.id] || [];

  const totalCrewEmpire = unlockedSites.reduce((sum, s) => sum + s.employees.length, 0);

  const getProductQty = (prod: SellableProduct) => {
    if (prod === 'driedFlower') return state.inventory.driedFlowerGrams;
    if (prod === 'curedFlower') return state.inventory.curedFlowerGrams;
    if (prod === 'oil') return state.inventory.oilGrams;
    return state.inventory.ediblesUnits;
  };

  const productLabel: Record<SellableProduct, string> = {
    driedFlower: 'g Dried Flower',
    curedFlower: 'g Cured Top-Shelf',
    oil: 'g Rosin Oil',
    edibles: ' Artisanal Edibles',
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
            Sell Any Product Anytime · Wholesale Buyers & Crew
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
            Buyers ({state.activeOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('crew')}
            className={`px-2.5 py-1 text-xs rounded flex items-center gap-1 whitespace-nowrap ${
              tab === 'crew' ? 'bg-emerald-600 text-white' : 'text-slate-400'
            }`}
          >
            <Users className="w-3 h-3 shrink-0" />
            Crew ({siteEmployees.length}/{tier.maxEmployees})
          </button>
        </div>
      </div>

      {tab === 'distributors' && (
        <div className="flex-1 flex flex-col min-h-0">
          {/* Distributor Selector Strip */}
          <div className="flex items-center gap-1.5 px-3 py-2 border-b border-slate-800 bg-[#131720] overflow-x-auto os-scroll shrink-0">
            {DISTRIBUTORS.map((d) => {
              const unlocked = FACILITY_ORDER.indexOf(d.tierRequired) <= highestTierIdx;
              const ordersCount = state.activeOrders.filter((o) => o.distributorId === d.id).length;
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
                  {ordersCount > 0 && (
                    <span className="font-mono text-[10px] text-emerald-400">({ordersCount})</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Selected Distributor Thread, Direct Sales & Contracts */}
          <div className="flex-1 overflow-y-auto os-scroll p-3 space-y-3">
            <div className="p-2.5 rounded border border-slate-800 bg-[#171c26] space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-100 truncate">{activeDist.name}</span>
                <span className="font-mono tabular-nums text-slate-400 shrink-0">
                  Trust {state.distributorTrust[activeDist.id] || 0}%
                </span>
              </div>
              <div className="text-[11px] text-slate-400 leading-snug">{activeDist.description}</div>

              {!distUnlocked && (
                <div className="p-2.5 rounded border border-amber-800/60 bg-amber-950/25 space-y-2">
                  <div className="text-[11px] font-semibold text-amber-300">
                    Locked — Requires Tier {requiredTierNum}: {requiredTier.name}
                  </div>
                  <div className="text-[11px] text-slate-300 leading-snug">
                    How to reach this tier: open <span className="font-semibold text-white">Leases</span> on
                    your Phone [P] or Workstation PC and pay the{' '}
                    <span className="font-mono text-amber-300">{requiredTier.depositLTC.toFixed(1)} LTC</span>{' '}
                    facility lease deposit (keeps all earlier sites running).
                  </div>
                  <div className="text-[11px] text-emerald-300/90 leading-snug">
                    Tip: You can already sell {productShort[activeDist.preferredProduct].name} anytime via{' '}
                    <span className="font-semibold">Dante &quot;Corner&quot;</span> (Tier 1). Unlocking{' '}
                    {activeDist.name} adds{' '}
                    <span className="font-mono">{activeDist.payoutMultiplier.toFixed(2)}x</span> wholesale payouts.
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

            {/* Direct Counter: Sell ANY Produced Product Anytime */}
            {distUnlocked && (
              <div className="p-3 rounded border border-slate-800 bg-[#151a24] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                    <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    Direct Drop · Sell Any Stash Now
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">
                    Instant P2P LTC
                  </span>
                </div>

                <div className="space-y-1.5">
                  {allProducts.map((prod) => {
                    const qty = getProductQty(prod);
                    const minUnit = prod === 'edibles' ? 1 : 0.5;
                    const canSell = qty >= minUnit;
                    const isSpecialty = prod === activeDist.preferredProduct;
                    const quickQty = Math.min(qty, 5);
                    const unitRate =
                      BASE_PRICES_LTC[prod] *
                      (isSpecialty ? activeDist.payoutMultiplier : 1.0) *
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
                            In stash:{' '}
                            <span className="text-slate-200">
                              {qty.toFixed(prod === 'edibles' ? 0 : 1)}
                              {productShort[prod].unit}
                            </span>{' '}
                            · {unitRate.toFixed(4)} LTC/{productShort[prod].unit}
                          </div>
                        </div>

                        {canSell ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {qty > quickQty && (
                              <button
                                type="button"
                                onClick={() => onSellDirect(activeDist.id, prod, quickQty)}
                                className="px-2 py-1 text-[11px] font-mono font-semibold rounded bg-slate-800 hover:bg-slate-700 text-slate-100 whitespace-nowrap"
                              >
                                Sell {quickQty}
                                {productShort[prod].unit}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onSellDirect(activeDist.id, prod)}
                              className="px-2.5 py-1 text-[11px] font-mono font-semibold rounded bg-emerald-600 hover:bg-emerald-500 text-white whitespace-nowrap"
                            >
                              Sell All (+{calcDirectPayout(prod, qty).toFixed(3)} LTC)
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-500 whitespace-nowrap shrink-0">
                            None in stash
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Active Contracts */}
            {distOrders.map((ord) => {
              const have = getProductQty(ord.product);
              const canFill = have >= ord.quantity;
              return (
                <div
                  key={ord.id}
                  className="p-3 rounded border border-emerald-800/60 bg-emerald-950/20 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-emerald-300 min-w-0 truncate">
                      Open Contract · {ord.quantity}
                      {productLabel[ord.product]}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-blue-400 whitespace-nowrap shrink-0">
                      +{ord.payoutLTC.toFixed(3)} LTC
                    </span>
                  </div>
                  <div className="flex items-center justify-between flex-wrap text-[11px] font-mono text-slate-400 gap-x-2 gap-y-1">
                    <span className="tabular-nums">
                      Stash: {have.toFixed(1)} / {ord.quantity} · Heat +{ord.heatGain} · Exp Day{' '}
                      {ord.expiresDay}
                    </span>
                    {canFill ? (
                      <button
                        type="button"
                        onClick={() => onFulfillOrder(ord.id)}
                        className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-sans font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <MapPin className="w-3 h-3 shrink-0" />
                        Deliver Contract (+{ord.payoutLTC.toFixed(3)} LTC)
                      </button>
                    ) : (
                      <span className="text-amber-300 flex items-center gap-1 shrink-0 font-sans">
                        <MapPin className="w-3 h-3 shrink-0" />
                        {distSpot?.spotName || 'Buyer'} · Pack more product
                      </span>
                    )}
                  </div>
                </div>
              );
            })}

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

      {tab === 'crew' && (
        <div className="flex-1 overflow-y-auto os-scroll p-3 space-y-3">
          {unlockedSites.length > 1 && onSwitchSite && (
            <div className="p-2 rounded border border-slate-800 bg-[#0e1219] flex items-center gap-1.5 overflow-x-auto os-scroll">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 shrink-0">
                Assign Site:
              </span>
              {unlockedSites.map((s) => (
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
                  {FACILITY_TIERS[s.siteId].name} ({s.employees.length}/
                  {FACILITY_TIERS[s.siteId].maxEmployees})
                </button>
              ))}
            </div>
          )}

          <div className="text-[11px] text-slate-400">
            Staff assigned to <span className="text-slate-200 font-semibold">{tier.name}</span>{' '}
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
            const atCap = siteEmployees.length >= tier.maxEmployees;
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
                      <CheckCircle2 className="w-3.5 h-3.5" /> At {tier.name}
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
    </div>
  );
};
