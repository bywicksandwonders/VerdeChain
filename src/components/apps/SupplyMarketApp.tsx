import React, { useState } from 'react';
import { getGrowPropertyDef, STRAINS, SUPPLY_ITEMS, UPGRADE_CATALOG } from '../../data/catalog';
import {
  CALIBER_DEFS,
  CALIBER_ORDER,
  COURIER_WEAPON_IDS,
  MEDKIT_COST_LTC,
  MEDKIT_HEAL_AMOUNT,
  WEAPONS,
} from '../../data/weapons';
import { getUnlockedSites } from '../../state/gameReducer';
import { CaliberId, GameState, GrowPropertyId, StrainId, WeaponId } from '../../types/game';
import {
  Backpack,
  Check,
  Crosshair,
  HeartPulse,
  Package,
  Sprout,
  Sun,
  Wind,
  Wrench,
} from 'lucide-react';

interface SupplyMarketAppProps {
  state: GameState;
  onBuySupply: (type: 'pot' | 'soil' | 'seed', strainId?: StrainId, qty?: number) => void;
  onBuyUpgrade: (upgradeKey: string, siteId?: GrowPropertyId) => void;
  onSwitchSite?: (siteId: GrowPropertyId) => void;
  onBuyOrEquipWeapon?: (weaponId: WeaponId | null) => void;
  onBuyWeaponAmmo?: (caliberId: CaliberId, packs?: number) => void;
  onBuyMedkit?: () => void;
}

type MarketCat = 'supplies' | 'lighting' | 'climate' | 'automation' | 'processing' | 'armory';

export const SupplyMarketApp: React.FC<SupplyMarketAppProps> = ({
  state,
  onBuySupply,
  onBuyUpgrade,
  onSwitchSite,
  onBuyOrEquipWeapon,
  onBuyWeaponAmmo,
  onBuyMedkit,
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
              : cat === 'armory'
              ? 'Sidearms & Trauma Medkits · Defend against Hollow Veil hitmen'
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
            { id: 'armory', label: 'Armory', icon: Crosshair },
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
                  ? c.id === 'armory'
                    ? 'bg-rose-600 text-white'
                    : 'bg-emerald-600 text-white'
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
      {cat !== 'supplies' && cat !== 'armory' && unlockedSites.length > 1 && onSwitchSite && (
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

        {cat !== 'supplies' && cat !== 'armory' && !targetSiteId && (
          <div className="p-4 rounded border border-amber-700/60 bg-amber-950/25 text-xs text-amber-200 leading-relaxed">
            Lease your starter grow property first (open <span className="font-semibold text-white">Leases</span> or inspect any amber doorway on the map) before installing room lights, filters, or processing hardware.
          </div>
        )}

        {cat === 'armory' && (
          <div className="space-y-3">
            {/* Field Trauma Medkit */}
            {(() => {
              const hp = Math.round(state.playerHP ?? 100);
              const maxHp = Math.round(state.maxPlayerHP ?? 100);
              const hpPct = Math.min(100, Math.round((hp / Math.max(1, maxHp)) * 100));
              const freeClinic = Boolean(state.doctorHash?.freeClinicUnlocked);
              const canHeal =
                hp < maxHp && (freeClinic || state.balanceLTC >= MEDKIT_COST_LTC + 0.0003);
              return (
                <div className="p-3 rounded border border-rose-900/60 bg-[#18141c] space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-rose-300 flex items-center gap-1.5">
                        <HeartPulse className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {freeClinic
                            ? 'Mercy Clinic Trauma Care (Full Heal)'
                            : `Trauma Medkit (+${MEDKIT_HEAL_AMOUNT} HP)`}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                        {freeClinic
                          ? 'Doctor Hash compassionate care active: restores 100% HP at zero LTC cost.'
                          : 'Patches bullet and melee wounds on the spot. Keeps your Carry Bag out of Mercy Clinic extraction.'}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!canHeal || !onBuyMedkit}
                      onClick={() => onBuyMedkit?.()}
                      className={`px-3 py-1.5 text-xs font-mono font-semibold rounded whitespace-nowrap shrink-0 transition-colors ${
                        canHeal
                          ? 'bg-rose-600 hover:bg-rose-500 text-white'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {hp >= maxHp ? 'Full HP' : freeClinic ? 'Free (Clinic)' : `${MEDKIT_COST_LTC.toFixed(2)} LTC`}
                    </button>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-300">
                      <span>Current Health</span>
                      <span>
                        {hp}/{maxHp} HP
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-rose-500 transition-all duration-150"
                        style={{ width: `${hpPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Backpack Ammunition Packs */}
            <div className="p-3 rounded border border-slate-800 bg-[#141923] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                  <Backpack className="w-3.5 h-3.5 shrink-0" />
                  <span>Backpack Ammunition Packs</span>
                </div>
                <span className="text-[10px] font-mono text-slate-400">
                  Required in bag to fire
                </span>
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {CALIBER_ORDER.filter((calId) => {
                  const cal = CALIBER_DEFS[calId];
                  if (!cal.dealerOnly) return true;
                  return (state.ownedWeapons || []).some(
                    (wid) => WEAPONS[wid]?.caliberId === calId
                  );
                }).map((calId) => {
                  const cal = CALIBER_DEFS[calId];
                  const rounds = state.weaponAmmo?.[calId] ?? 0;
                  const canAffordAmmo =
                    Boolean(onBuyWeaponAmmo) && state.balanceLTC >= cal.packCostLTC + 0.0003;
                  return (
                    <div
                      key={calId}
                      className="p-2 rounded border border-slate-800 bg-[#10141c] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-100">
                          <span
                            className="w-2 h-2 rounded-sm shrink-0"
                            style={{ backgroundColor: cal.ammoBoxColor }}
                          />
                          <span className="truncate">{cal.name}</span>
                        </div>
                        <div className="text-[10px] font-mono tabular-nums text-slate-400">
                          In Bag:{' '}
                          <span className={rounds > 0 ? 'text-emerald-300' : 'text-rose-400'}>
                            {rounds} rds
                          </span>{' '}
                          · {cal.packSize} rds/pack
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!canAffordAmmo}
                        onClick={() => onBuyWeaponAmmo?.(calId, 1)}
                        className={`px-2.5 py-1 text-[11px] font-mono font-semibold rounded whitespace-nowrap shrink-0 transition-colors ${
                          canAffordAmmo
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        +{cal.packSize} · {cal.packCostLTC.toFixed(2)} Ł
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Sidearms & Upgrades */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-300">
                  Courier Sidearms (Scroll / 1-9 to Draw, RMB Aim)
                </div>
                {state.equippedWeaponId !== null && (
                  <button
                    type="button"
                    onClick={() => onBuyOrEquipWeapon?.(null)}
                    className="px-2 py-1 text-[10px] font-mono font-semibold rounded bg-slate-800 hover:bg-slate-700 text-slate-300 whitespace-nowrap shrink-0"
                  >
                    Holster Gun
                  </button>
                )}
              </div>
              <div className="px-2.5 py-2 rounded border border-amber-700/50 bg-amber-950/20 text-[11px] text-amber-200/90 leading-snug">
                Looking for heavy 12G Shotguns, AK/M4 Rifles, DMRs, or Squad LMGs? Visit{' '}
                <strong className="text-amber-300">Vance &ldquo;Iron&rdquo; Krell</strong> at{' '}
                <strong className="text-white">Iron &amp; Brass Surplus</strong> in the Old Foundry Row Alley.
              </div>
              {COURIER_WEAPON_IDS.map((wid) => {
                const w = WEAPONS[wid];
                const cal = CALIBER_DEFS[w.caliberId];
                const rounds = state.weaponAmmo?.[w.caliberId] ?? 0;
                const owned = (state.ownedWeapons || ['compact_9mm']).includes(wid);
                const equipped = state.equippedWeaponId === wid;
                const affordable = state.balanceLTC >= w.costLTC + 0.0003;
                const rps = (1 / w.cooldownSec).toFixed(1);

                return (
                  <div
                    key={wid}
                    className={`p-3 rounded border space-y-2 ${
                      equipped
                        ? 'border-emerald-600/80 bg-[#131d1b]'
                        : 'border-slate-800 bg-[#171c26]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-100 flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-sm border border-white/25 shrink-0"
                            style={{ backgroundColor: w.colorHex }}
                          />
                          <span>{w.name}</span>
                          <span className="text-[10px] font-mono text-slate-400">{w.subtitle}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                          {w.description}
                        </div>
                      </div>

                      {equipped ? (
                        <button
                          type="button"
                          onClick={() => onBuyOrEquipWeapon?.(null)}
                          className="text-[11px] font-medium text-emerald-400 hover:text-emerald-300 flex items-center gap-1 whitespace-nowrap shrink-0"
                          title="Click to holster"
                        >
                          <Check className="w-3.5 h-3.5" /> Equipped
                        </button>
                      ) : owned ? (
                        <button
                          type="button"
                          onClick={() => onBuyOrEquipWeapon?.(wid)}
                          className="px-3 py-1.5 text-xs font-semibold rounded bg-[#345D9D] hover:bg-[#3f6eb8] text-white whitespace-nowrap shrink-0"
                        >
                          Equip
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!affordable || !onBuyOrEquipWeapon}
                          onClick={() => onBuyOrEquipWeapon?.(wid)}
                          className={`px-3 py-1.5 text-xs font-mono font-semibold rounded whitespace-nowrap shrink-0 transition-colors ${
                            affordable
                              ? 'bg-rose-600 hover:bg-rose-500 text-white'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {w.costLTC.toFixed(2)} LTC
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-x-2.5 gap-y-1 flex-wrap text-[11px] font-mono tabular-nums text-slate-400">
                      <span className="text-rose-300">Damage {w.damage}</span>
                      <span>·</span>
                      <span>Rate {rps}/s</span>
                      <span>·</span>
                      <span>Range {w.range}m</span>
                      <span>·</span>
                      <span className={rounds > 0 ? 'text-emerald-300' : 'text-amber-300'}>
                        {cal.shortLabel} ({rounds} rds)
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {cat !== 'supplies' && cat !== 'armory' && targetSiteId && (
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
