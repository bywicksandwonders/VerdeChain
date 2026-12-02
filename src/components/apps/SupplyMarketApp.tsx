import React, { useState } from 'react';
import { getGrowPropertyDef, STRAINS, SUPPLY_ITEMS, UPGRADE_CATALOG } from '../../data/catalog';
import { getUnlockedSites } from '../../state/gameReducer';
import { GameState, GrowPropertyId, StrainId } from '../../types/game';
import { Check, Package, Sprout, Sun, Wind, Wrench } from 'lucide-react';

interface SupplyMarketAppProps {
  state: GameState;
  onBuySupply: (type: 'pot' | 'soil' | 'seed', strainId?: StrainId, qty?: number) => void;
  onBuyUpgrade: (upgradeKey: string, siteId?: GrowPropertyId) => void;
  onSwitchSite?: (siteId: GrowPropertyId) => void;
}

type MarketCat = 'supplies' | 'lighting' | 'climate' | 'automation' | 'processing';

export const SupplyMarketApp: React.FC<SupplyMarketAppProps> = ({
  state,
  onBuySupply,
  onBuyUpgrade,
  onSwitchSite,
}) => {
  const [cat, setCat] = useState<MarketCat>('supplies');
  const unlockedSites = getUnlockedSites(state);
  const targetSiteId: GrowPropertyId | null =
    state.activeSiteId && state.sites?.[state.activeSiteId]?.unlocked
      ? state.activeSiteId
      : unlockedSites[0]?.siteId || null;
  const targetProp = targetSiteId ? getGrowPropertyDef(targetSiteId) : null;
  const targetSiteUpgrades = targetSiteId
    ? state.sites?.[targetSiteId]?.upgrades || state.upgrades
    : state.upgrades;

  const filteredUpgrades = UPGRADE_CATALOG.filter((u) => {
    if (cat === 'lighting') return u.category === 'lighting';
    if (cat === 'climate') return u.category === 'climate';
    if (cat === 'automation') return u.category === 'irrigation' || u.category === 'room';
    if (cat === 'processing') return u.category === 'processing';
    return false;
  });

  const isOwned = (field: string, val: unknown) =>
    (targetSiteUpgrades as unknown as Record<string, unknown>)[field] === val;

  return (
    <div className="flex flex-col h-full bg-[#11151d] text-slate-100">
      <div className="px-4 py-3 border-b border-slate-800 bg-[#151a24] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-slate-100 truncate">Direct Supply Drop</div>
          <div className="text-[11px] text-slate-400 truncate">
            {cat === 'supplies'
              ? 'Shared Empire Stash · Available at all grow sites'
              : targetProp
              ? `Installing into ${targetProp.name}`
              : 'Lease a starter grow op first in Leases'}
          </div>
        </div>
        <div className="text-xs font-mono font-semibold tabular-nums text-blue-400 whitespace-nowrap shrink-0">
          {state.balanceLTC.toFixed(3)} LTC
        </div>
      </div>

      {/* Category Filter Bar */}
      <div className="flex items-center gap-1 px-3 py-2 border-b border-slate-800 bg-[#131720] overflow-x-auto os-scroll shrink-0">
        {(
          [
            { id: 'supplies', label: 'Seeds & Pots', icon: Sprout },
            { id: 'lighting', label: 'Lights', icon: Sun },
            { id: 'climate', label: 'Air & Scent', icon: Wind },
            { id: 'automation', label: 'Auto & Room', icon: Wrench },
            { id: 'processing', label: 'Processing', icon: Package },
          ] as const
        ).map((c) => {
          const Icon = c.icon;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setCat(c.id)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                cat === c.id
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/70'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {c.label}
            </button>
          );
        })}
      </div>

      {/* Multi-Site Target Selector on Hardware Tabs */}
      {cat !== 'supplies' && unlockedSites.length > 1 && onSwitchSite && (
        <div className="px-3 py-2 border-b border-slate-800 bg-[#0e1219] flex items-center gap-1.5 overflow-x-auto os-scroll shrink-0">
          <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 shrink-0">
            Target Site:
          </span>
          {unlockedSites.map((s) => (
            <button
              key={s.siteId}
              type="button"
              onClick={() => onSwitchSite(s.siteId)}
              className={`px-2 py-1 text-[11px] font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
                s.siteId === targetSiteId
                  ? 'bg-[#345D9D] text-white'
                  : 'bg-slate-800/80 text-slate-300 hover:text-white'
              }`}
            >
              {getGrowPropertyDef(s.siteId).name}
            </button>
          ))}
        </div>
      )}

      <div className="flex-1 overflow-y-auto os-scroll p-3 space-y-3">
        {cat === 'supplies' && (
          <>
            {/* Pots & Soil */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-300">
                Containers & Substrate (Shared Stash)
              </div>
              <div className="p-3 rounded border border-slate-800 bg-[#171c26] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-100">
                    {SUPPLY_ITEMS.pot.name}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    In stash:{' '}
                    <span className="font-mono text-slate-200">{state.inventory.emptyPots}</span> ·{' '}
                    {SUPPLY_ITEMS.pot.costLTC.toFixed(3)} LTC each
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onBuySupply('pot', undefined, 1)}
                    className="px-2.5 py-1.5 text-xs font-mono bg-slate-800 hover:bg-slate-700 rounded text-slate-100"
                  >
                    +1
                  </button>
                  <button
                    type="button"
                    onClick={() => onBuySupply('pot', undefined, 4)}
                    className="px-2.5 py-1.5 text-xs font-mono bg-emerald-700 hover:bg-emerald-600 rounded text-white"
                  >
                    +4
                  </button>
                </div>
              </div>

              <div className="p-3 rounded border border-slate-800 bg-[#171c26] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-100">
                    {SUPPLY_ITEMS.soil.name}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    In stash:{' '}
                    <span className="font-mono text-slate-200">{state.inventory.soilBags}</span> ·{' '}
                    {SUPPLY_ITEMS.soil.costLTC.toFixed(3)} LTC each
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onBuySupply('soil', undefined, 1)}
                    className="px-2.5 py-1.5 text-xs font-mono bg-slate-800 hover:bg-slate-700 rounded text-slate-100"
                  >
                    +1
                  </button>
                  <button
                    type="button"
                    onClick={() => onBuySupply('soil', undefined, 4)}
                    className="px-2.5 py-1.5 text-xs font-mono bg-emerald-700 hover:bg-emerald-600 rounded text-white"
                  >
                    +4
                  </button>
                </div>
              </div>
            </div>

            {/* Seeds */}
            <div className="space-y-2 pt-1">
              <div className="text-xs font-semibold text-slate-300">Cultivar Genetics</div>
              {(Object.keys(STRAINS) as StrainId[]).map((sid) => {
                const s = STRAINS[sid];
                const count = state.inventory.seeds[sid] || 0;
                return (
                  <div
                    key={sid}
                    className="p-3 rounded border border-slate-800 bg-[#171c26] space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-100 truncate">{s.name}</div>
                        <div className="text-[11px] text-slate-400 leading-snug">{s.description}</div>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-blue-400 whitespace-nowrap shrink-0">
                        {s.seedCostLTC.toFixed(2)} LTC
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] font-mono text-slate-400">
                      <span className="tabular-nums">
                        Yield {s.baseYieldGrams}g · {s.growSeconds}s · Owned {count}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onBuySupply('seed', sid, 1)}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded text-slate-100 whitespace-nowrap"
                        >
                          Buy 1
                        </button>
                        <button
                          type="button"
                          onClick={() => onBuySupply('seed', sid, 4)}
                          className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-600 rounded text-white whitespace-nowrap"
                        >
                          Buy 4
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {cat !== 'supplies' && !targetSiteId && (
          <div className="p-4 rounded border border-amber-700/60 bg-amber-950/25 text-xs text-amber-200 leading-relaxed">
            Lease your starter grow property first (open <span className="font-semibold text-white">Leases</span> or inspect any amber doorway on the map) before installing room lights, filters, or processing hardware.
          </div>
        )}

        {cat !== 'supplies' && targetSiteId && (
          <div className="space-y-2.5">
            {filteredUpgrades.map((u) => {
              const owned = isOwned(u.upgradeField, u.tierValue);
              const affordable = state.balanceLTC >= u.costLTC + 0.0003;
              return (
                <div
                  key={u.key}
                  className="p-3 rounded border border-slate-800 bg-[#171c26] space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-100">{u.name}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                        {u.description}
                      </div>
                    </div>
                    {owned ? (
                      <span className="text-[11px] font-medium text-emerald-400 flex items-center gap-1 whitespace-nowrap shrink-0">
                        <Check className="w-3.5 h-3.5" /> Installed
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!affordable}
                        onClick={() => onBuyUpgrade(u.key, targetSiteId)}
                        className={`px-3 py-1.5 text-xs font-mono font-semibold rounded whitespace-nowrap shrink-0 transition-colors ${
                          affordable
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {u.costLTC.toFixed(2)} LTC
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-x-2.5 gap-y-1 flex-wrap text-[11px] font-mono tabular-nums text-slate-400">
                    <span>Speed +{Math.round(u.speedBonus * 100)}%</span>
                    <span>·</span>
                    <span>Yield +{Math.round(u.yieldBonus * 100)}%</span>
                    <span>·</span>
                    <span className={u.heatDelta <= 0 ? 'text-emerald-400' : 'text-amber-400'}>
                      Heat {u.heatDelta > 0 ? `+${u.heatDelta}` : u.heatDelta}
                    </span>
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
