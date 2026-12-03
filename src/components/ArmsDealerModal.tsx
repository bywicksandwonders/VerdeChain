import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Crosshair, HeartPulse, ShieldAlert, X } from 'lucide-react';
import {
  ARMS_DEALER_SPOT,
} from '../data/cityMap';
import {
  ARMS_DEALER_WEAPON_IDS,
  MEDKIT_COST_LTC,
  MEDKIT_HEAL_AMOUNT,
  WEAPONS,
} from '../data/weapons';
import { GameState, WeaponClass, WeaponId } from '../types/game';

interface ArmsDealerModalProps {
  open: boolean;
  onClose: () => void;
  state: GameState;
  onBuyOrEquipWeapon: (weaponId: WeaponId | null) => void;
  onBuyMedkit: () => void;
}

const PS1_EASE = [0.16, 1, 0.3, 1] as const;

const CLASS_BADGES: Record<WeaponClass, { label: string; tone: string }> = {
  pistol: { label: 'PISTOL', tone: 'bg-slate-800 text-slate-300 border-slate-700' },
  pdw: { label: 'PDW', tone: 'bg-purple-950/70 text-purple-300 border-purple-700/70' },
  shotgun: { label: '12G SHOTGUN', tone: 'bg-amber-950/70 text-amber-300 border-amber-700/70' },
  rifle: { label: 'ASSAULT RIFLE', tone: 'bg-rose-950/70 text-rose-300 border-rose-700/70' },
  dmr: { label: 'MARKSMAN DMR', tone: 'bg-cyan-950/70 text-cyan-300 border-cyan-700/70' },
  lmg: { label: 'SQUAD LMG', tone: 'bg-yellow-950/70 text-yellow-300 border-yellow-700/70' },
};

export const ArmsDealerModal: React.FC<ArmsDealerModalProps> = ({
  open,
  onClose,
  state,
  onBuyOrEquipWeapon,
  onBuyMedkit,
}) => {
  const hp = Math.round(state.playerHP ?? 100);
  const maxHp = Math.round(state.maxPlayerHP ?? 100);
  const hpPct = Math.min(100, Math.round((hp / Math.max(1, maxHp)) * 100));
  const canHeal = hp < maxHp && state.balanceLTC >= MEDKIT_COST_LTC + 0.0003;
  const ownedWeapons = state.ownedWeapons || ['compact_9mm'];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="arms-dealer-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-3 sm:p-4"
        >
          <motion.div
            key="arms-dealer-panel"
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.16, ease: PS1_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[92dvh] rounded-xl border border-amber-700/60 bg-[#11151d] shadow-2xl overflow-hidden flex flex-col"
          >
            {/* Top Alley Terminal Strip */}
            <div className="px-4 sm:px-5 py-1.5 bg-[#0b0e14] border-b border-slate-800 flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
              <span className="truncate text-amber-300/90">
                Old Foundry Alley · Off-Ledger Surplus
              </span>
              <span className="text-blue-400 font-semibold shrink-0">
                Wallet: {state.balanceLTC.toFixed(4)} LTC
              </span>
            </div>

            {/* Header */}
            <div className="px-4 sm:px-5 py-3.5 bg-[#171820] border-b border-slate-800 flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="text-[11px] font-mono uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <Crosshair className="w-3.5 h-3.5 shrink-0" />
                  <span>{ARMS_DEALER_SPOT.dealerName}</span>
                </div>
                <h2 className="text-base font-display font-bold text-slate-100 truncate mt-0.5">
                  {ARMS_DEALER_SPOT.shopName}
                </h2>
                <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                  &ldquo;Keep the heavy iron slung low till you line up the shot. No serials, LTC direct.&rdquo;
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {state.equippedWeaponId !== null && (
                  <button
                    type="button"
                    onClick={() => onBuyOrEquipWeapon(null)}
                    className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-mono"
                  >
                    Holster
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[36px] min-w-[36px] p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center"
                  aria-label="Close Arms Dealer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Arsenal */}
            <div className="flex-1 min-h-0 overflow-y-auto os-scroll p-4 space-y-3">
              {/* Field Trauma Medkit */}
              <div className="p-3 rounded-lg border border-rose-900/60 bg-[#18141c] space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-rose-300 flex items-center gap-1.5">
                      <HeartPulse className="w-3.5 h-3.5 shrink-0" />
                      <span>Surplus Trauma Kit (+{MEDKIT_HEAL_AMOUNT} HP)</span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                      Immediate combat dressing before taking on Hollow Veil squads.
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!canHeal}
                    onClick={onBuyMedkit}
                    className={`min-h-[36px] px-3 py-1.5 text-xs font-mono font-semibold rounded whitespace-nowrap shrink-0 transition-colors ${
                      canHeal
                        ? 'bg-rose-600 hover:bg-rose-500 text-white'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {hp >= maxHp ? 'Full HP' : `${MEDKIT_COST_LTC.toFixed(2)} LTC`}
                  </button>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-300">
                    <span>Player Health</span>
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

              {/* Heavy Weapons Rack */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span className="font-semibold uppercase tracking-wider text-amber-300/90 flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Heavy Firearms Crate
                  </span>
                  <span className="font-mono">RMB to Aim · LMB / F to Fire</span>
                </div>

                {ARMS_DEALER_WEAPON_IDS.map((wid) => {
                  const w = WEAPONS[wid];
                  const owned = ownedWeapons.includes(wid);
                  const equipped = state.equippedWeaponId === wid;
                  const affordable = state.balanceLTC >= w.costLTC + 0.0003;
                  const rps = (1 / w.cooldownSec).toFixed(1);
                  const badge = CLASS_BADGES[w.weaponClass];

                  return (
                    <div
                      key={wid}
                      className={`p-3.5 rounded-lg border space-y-2 ${
                        equipped
                          ? 'border-emerald-600/80 bg-[#121e1b]'
                          : owned
                          ? 'border-sky-800/60 bg-[#131b26]'
                          : 'border-slate-800 bg-[#171c26]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className="w-2.5 h-2.5 rounded-sm border border-white/25 shrink-0"
                              style={{ backgroundColor: w.colorHex }}
                            />
                            <span className="text-xs sm:text-sm font-semibold text-slate-100">
                              {w.name}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded border text-[9px] font-mono font-bold ${badge.tone}`}
                            >
                              {badge.label}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-1 leading-snug">
                            {w.description}
                          </div>
                        </div>

                        {equipped ? (
                          <button
                            type="button"
                            onClick={() => onBuyOrEquipWeapon(null)}
                            className="min-h-[36px] px-3 py-1.5 rounded bg-emerald-950/70 border border-emerald-700/70 text-[11px] font-medium text-emerald-300 hover:text-emerald-200 flex items-center gap-1 whitespace-nowrap shrink-0"
                            title="Click to holster"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Equipped</span>
                          </button>
                        ) : owned ? (
                          <button
                            type="button"
                            onClick={() => onBuyOrEquipWeapon(wid)}
                            className="min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded bg-[#345D9D] hover:bg-[#3f6eb8] text-white whitespace-nowrap shrink-0"
                          >
                            Equip
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!affordable}
                            onClick={() => onBuyOrEquipWeapon(wid)}
                            className={`min-h-[36px] px-3.5 py-1.5 text-xs font-mono font-semibold rounded whitespace-nowrap shrink-0 transition-colors ${
                              affordable
                                ? 'bg-amber-600 hover:bg-amber-500 text-white'
                                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            Buy {w.costLTC.toFixed(2)} LTC
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-x-3 gap-y-1 flex-wrap text-[11px] font-mono tabular-nums text-slate-400 pt-0.5">
                        <span className="text-rose-300 font-semibold">DMG {w.damage}</span>
                        <span>·</span>
                        <span>Rate {rps}/s</span>
                        <span>·</span>
                        <span>Range {w.range}m</span>
                        <span>·</span>
                        <span className="text-slate-300">{w.subtitle}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
