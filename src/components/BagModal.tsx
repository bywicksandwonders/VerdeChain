import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Backpack,
  Check,
  Crosshair,
  ShieldCheck,
  Trash2,
  Vault,
  X,
} from 'lucide-react';
import { BASE_PRICES_LTC, getGrowPropertyDef } from '../data/catalog';
import { CALIBER_DEFS, CALIBER_ORDER, WEAPONS } from '../data/weapons';
import { getBackpackSummary } from '../state/gameReducer';
import { CaliberId, GameState, WeaponId } from '../types/game';

interface BagModalProps {
  open: boolean;
  onClose: () => void;
  state: GameState;
  onEquipWeapon: (weaponId: WeaponId | null) => void;
  onDropAmmo: (caliberId: CaliberId, qty?: number) => void;
}

const PS1_EASE = [0.16, 1, 0.3, 1] as const;

export const BagModal: React.FC<BagModalProps> = ({
  open,
  onClose,
  state,
  onEquipWeapon,
  onDropAmmo,
}) => {
  const backpack = getBackpackSummary(state);
  const equippedWeapon = backpack.equippedId ? WEAPONS[backpack.equippedId] : null;
  const activeSiteName = state.activeSiteId
    ? getGrowPropertyDef(state.activeSiteId).name
    : 'Shared Growhouse Vault';

  const vaultProducts = [
    {
      key: 'curedFlower',
      name: 'Cured Top-Shelf',
      qty: state.inventory.curedFlowerGrams,
      unit: 'g',
      price: BASE_PRICES_LTC.curedFlower,
      accent: 'text-teal-300',
    },
    {
      key: 'driedFlower',
      name: 'Dried Flower',
      qty: state.inventory.driedFlowerGrams,
      unit: 'g',
      price: BASE_PRICES_LTC.driedFlower,
      accent: 'text-emerald-300',
    },
    {
      key: 'oil',
      name: 'Rosin Oil',
      qty: state.inventory.oilGrams,
      unit: 'g',
      price: BASE_PRICES_LTC.oil,
      accent: 'text-amber-300',
    },
    {
      key: 'edibles',
      name: 'Artisanal Edibles',
      qty: state.inventory.ediblesUnits,
      unit: 'u',
      price: BASE_PRICES_LTC.edibles,
      accent: 'text-sky-300',
    },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="bag-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-3 sm:p-5"
        >
          <motion.div
            key="bag-panel"
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.18, ease: PS1_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl rounded-xl border border-slate-700 bg-[#0f131b] shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
          >
            {/* Header */}
            <div className="px-4 sm:px-5 py-3 bg-[#151a24] border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-emerald-950/80 border border-emerald-700/70 flex items-center justify-center shrink-0">
                  <Backpack className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-display font-bold text-slate-100 truncate">
                    Tactical Backpack ({backpack.ownedWeapons.length} Firearms · {backpack.totalRounds} Rounds)
                  </h2>
                  <p className="text-[11px] text-slate-400 truncate">
                    Swap holstered &amp; spare weapons or check Growhouse Vault product ready for buyers.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] min-w-[44px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono flex items-center justify-center gap-1.5 shrink-0"
                aria-label="Close Tactical Backpack"
              >
                <X className="w-4 h-4" />
                <span className="hidden sm:inline">Close [B]</span>
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto os-scroll p-4 sm:p-5 space-y-4">
              {/* Active Sidearm Banner */}
              <div className="px-3.5 py-2.5 rounded-lg border border-slate-800 bg-[#151a24] flex items-center justify-between gap-2 flex-wrap text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  {equippedWeapon ? (
                    <Crosshair className="w-4 h-4 text-amber-400 shrink-0" />
                  ) : (
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  )}
                  <span className="truncate text-slate-200">
                    {equippedWeapon
                      ? `Equipped: ${equippedWeapon.name} (${equippedWeapon.damage} DMG · ${backpack.equippedCaliber?.shortLabel || ''})`
                      : 'Hands free — all firearms holstered in your Backpack.'}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {equippedWeapon && (
                    <button
                      type="button"
                      onClick={() => onEquipWeapon(null)}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-mono text-[11px]"
                    >
                      Holster
                    </button>
                  )}
                </div>
              </div>

              {/* Owned Firearms Rack */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-200">
                  Owned Firearms ({backpack.ownedWeapons.length})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {backpack.ownedWeapons.map((wId) => {
                    const w = WEAPONS[wId];
                    const isEquipped = backpack.equippedId === wId;
                    const cal = CALIBER_DEFS[w.caliberId];
                    const rounds = backpack.ammo[w.caliberId] ?? 0;

                    return (
                      <div
                        key={wId}
                        className={`rounded-lg border p-3 flex items-center justify-between gap-3 ${
                          isEquipped
                            ? 'border-emerald-600/80 bg-[#121e1b]'
                            : 'border-slate-800 bg-[#151a24]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-sm border border-white/25 shrink-0"
                              style={{ backgroundColor: w.colorHex }}
                            />
                            <span className="text-xs font-semibold text-slate-100 truncate">
                              {w.name}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5">
                            DMG {w.damage} · {cal.shortLabel} ({rounds} rds)
                          </div>
                        </div>
                        {isEquipped ? (
                          <button
                            type="button"
                            onClick={() => onEquipWeapon(null)}
                            className="min-h-[36px] px-2.5 rounded bg-emerald-950/70 border border-emerald-700/70 text-[11px] font-mono text-emerald-300 flex items-center gap-1 shrink-0"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Equipped
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onEquipWeapon(wId)}
                            className="min-h-[36px] px-3 rounded bg-[#345D9D] hover:bg-[#3f6eb8] text-white text-xs font-semibold shrink-0"
                          >
                            Equip
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Caliber Ammunition Pouches */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-200">
                  Ammunition Reserves ({backpack.totalRounds} total rounds)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {CALIBER_ORDER.map((calId) => {
                    const cal = CALIBER_DEFS[calId];
                    const count = backpack.ammo[calId] ?? 0;
                    return (
                      <div
                        key={calId}
                        className="p-2.5 rounded-lg border border-slate-800 bg-[#141923] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-slate-200 truncate">
                            {cal.name}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-slate-400">
                            {count} rounds
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={count <= 0}
                          onClick={() => onDropAmmo(calId, Math.min(count, 10))}
                          className={`min-h-[32px] px-2 rounded text-[11px] font-mono flex items-center gap-1 shrink-0 ${
                            count > 0
                              ? 'bg-rose-950/60 hover:bg-rose-900/70 border border-rose-800/60 text-rose-200'
                              : 'bg-slate-900 text-slate-600 cursor-not-allowed'
                          }`}
                          title="Discard up to 10 rounds"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Drop</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Shared Growhouse Vault Stock Overview */}
              <div className="rounded-xl border border-slate-800 bg-[#141923] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 min-w-0">
                    <Vault className="w-4 h-4 text-emerald-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-100 truncate">
                        {activeSiteName} Vault Stock
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        Buyers pull directly from your Vault via Comms or street meetups.
                      </div>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {vaultProducts.map((item) => (
                    <div
                      key={item.key}
                      className="p-2.5 rounded-lg border border-slate-800 bg-[#0f131b]"
                    >
                      <div className="text-[11px] text-slate-400 truncate">{item.name}</div>
                      <div className={`text-sm font-mono font-semibold tabular-nums ${item.accent}`}>
                        {item.qty.toFixed(item.unit === 'u' ? 0 : 1)}
                        {item.unit}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500">
                        {item.price.toFixed(3)} LTC/{item.unit}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
