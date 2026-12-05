import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Cpu, Navigation, Sparkles, X, Zap } from 'lucide-react';
import { TASHA_MINING_TIERS } from '../data/catalog';
import { TASHA_MINING_SPOT, TASHA_ROOF_RIG_SPOT } from '../data/cityMap';
import { GameState } from '../types/game';

interface TashaMiningModalProps {
  open: boolean;
  onClose: () => void;
  state: GameState;
  onUpgradeMiningRig: () => void;
  onPinRoofRigGps: () => void;
  onPinKioskGps: () => void;
}

const PS1_EASE = [0.16, 1, 0.3, 1] as const;

function formatHashRate(mhs: number): string {
  if (mhs <= 0) return '0 MH/s';
  if (mhs >= 1000) return `${(mhs / 1000).toFixed(2)} GH/s`;
  return `${mhs} MH/s`;
}

export const TashaMiningModal: React.FC<TashaMiningModalProps> = ({
  open,
  onClose,
  state,
  onUpgradeMiningRig,
  onPinRoofRigGps,
  onPinKioskGps,
}) => {
  const mining = state.tashaMining || {
    tier: 0,
    totalInvestedLTC: 0,
    lifetimeEarnedLTC: 0,
    lastPayoutDay: state.day,
    gridSpilloverLTC: 0,
  };
  const activeTierDef =
    mining.tier > 0 ? TASHA_MINING_TIERS.find((t) => t.tier === mining.tier) ?? null : null;
  const nextTierDef =
    mining.tier < 4 ? TASHA_MINING_TIERS.find((t) => t.tier === mining.tier + 1) ?? null : null;
  const canAffordNext = Boolean(
    nextTierDef && state.balanceLTC >= nextTierDef.upgradeCostLTC + 0.0005
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="tasha-mining-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-3 sm:p-4"
        >
          <motion.div
            key="tasha-mining-panel"
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.16, ease: PS1_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[92dvh] rounded-xl border border-sky-700/60 bg-[#11151d] shadow-2xl overflow-hidden flex flex-col"
          >
            {/* Top Kiosk Strip */}
            <div className="px-4 sm:px-5 py-1.5 bg-[#0b0e14] border-b border-slate-800 flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
              <span className="truncate text-sky-300/90">
                {TASHA_MINING_SPOT.title} · Scrypt Pool Node
              </span>
              <span className="text-blue-400 font-semibold shrink-0">
                Wallet: {state.balanceLTC.toFixed(4)} LTC
              </span>
            </div>

            {/* Header */}
            <div className="px-4 sm:px-5 py-3.5 bg-[#131a26] border-b border-slate-800 flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="text-[11px] font-mono uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 shrink-0" />
                  <span>Hometown Ally</span>
                  <span aria-hidden="true">·</span>
                  <span>Co-Op Litecoin Mining</span>
                </div>
                <h2 className="text-base font-display font-bold text-slate-100 truncate mt-0.5">
                  {TASHA_MINING_SPOT.name} — Foundry Rooftop Pool
                </h2>
                <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                  &ldquo;Back our Scrypt rigs up on Old Foundry Press roof. Every block payout splits clean LTC to your wallet and lowers neighborhood utility strain.&rdquo;
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[36px] min-w-[36px] p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center shrink-0"
                aria-label="Close Tasha Mining Co-Op"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 min-h-0 overflow-y-auto os-scroll p-4 space-y-3.5">
              {/* 4-Metric Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono tabular-nums">
                <div className="p-2.5 rounded border border-slate-800 bg-[#0d1118]">
                  <div className="text-[10px] text-slate-500">Co-Op Tier</div>
                  <div className="text-sm font-semibold text-sky-300 mt-0.5">
                    {mining.tier}/4
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {activeTierDef ? activeTierDef.name : 'Unfunded'}
                  </div>
                </div>
                <div className="p-2.5 rounded border border-slate-800 bg-[#0d1118]">
                  <div className="text-[10px] text-slate-500">Hashrate</div>
                  <div className="text-sm font-semibold text-emerald-400 mt-0.5">
                    {formatHashRate(activeTierDef?.hashRateMHs ?? 0)}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    Scrypt Proof-of-Work
                  </div>
                </div>
                <div className="p-2.5 rounded border border-slate-800 bg-[#0d1118]">
                  <div className="text-[10px] text-slate-500">Daily Payout</div>
                  <div className="text-sm font-semibold text-blue-400 mt-0.5">
                    +{(activeTierDef?.dailyPayoutLTC ?? 0).toFixed(2)} Ł/d
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    Earned {mining.lifetimeEarnedLTC.toFixed(3)} Ł
                  </div>
                </div>
                <div className="p-2.5 rounded border border-slate-800 bg-[#0d1118]">
                  <div className="text-[10px] text-slate-500">City Spillover</div>
                  <div className="text-sm font-semibold text-amber-300 mt-0.5">
                    +{(activeTierDef?.dailyCivicSpilloverLTC ?? 0).toFixed(2)} Ł/d
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    +{activeTierDef?.vitalityBoost ?? 0} vitality
                  </div>
                </div>
              </div>

              {/* 4-Tier Progression List */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                  Foundry Press Rooftop Rig Progression
                </div>
                {TASHA_MINING_TIERS.map((t) => {
                  const built = mining.tier >= t.tier;
                  const isNext = mining.tier + 1 === t.tier;
                  return (
                    <div
                      key={t.tier}
                      className={`p-3 rounded-lg border space-y-1.5 ${
                        built
                          ? 'border-emerald-700/60 bg-[#121e1b]'
                          : isNext
                          ? 'border-sky-600/70 bg-[#131d2b]'
                          : 'border-slate-800 bg-[#151a24] opacity-75'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                            <span>
                              Tier {t.tier}: {t.name}
                            </span>
                            {built && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                          </div>
                          <div className="text-[11px] text-slate-400">{t.subtitle}</div>
                        </div>
                        <span
                          className={`text-[11px] font-mono tabular-nums font-semibold whitespace-nowrap shrink-0 ${
                            built ? 'text-emerald-400' : 'text-blue-400'
                          }`}
                        >
                          {built ? 'Online' : `${t.upgradeCostLTC.toFixed(2)} LTC`}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-300 leading-snug">{t.hardwareSummary}</p>

                      <div className="flex items-center gap-x-3 gap-y-1 flex-wrap text-[11px] font-mono tabular-nums text-slate-400">
                        <span className="text-sky-300">{formatHashRate(t.hashRateMHs)}</span>
                        <span>·</span>
                        <span className="text-emerald-400">+{t.dailyPayoutLTC.toFixed(2)} Ł/day</span>
                        <span>·</span>
                        <span className="text-amber-300">+{t.dailyCivicSpilloverLTC.toFixed(2)} Ł civic/d</span>
                        <span>·</span>
                        <span>
                          +{t.vitalityBoost} vitality · +{t.jobsSupported} jobs ·{' '}
                          {t.heatDelta <= 0 ? `${t.heatDelta} Heat` : `+${t.heatDelta} Heat`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-1">
                {nextTierDef ? (
                  <button
                    type="button"
                    disabled={!canAffordNext}
                    onClick={onUpgradeMiningRig}
                    className={`w-full py-2.5 px-4 rounded text-xs font-semibold font-mono tabular-nums flex items-center justify-center gap-2 transition-colors ${
                      canAffordNext
                        ? 'bg-sky-600 hover:bg-sky-500 text-white'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>
                      {mining.tier === 0
                        ? `Launch Tier 1 Mining Rig (${nextTierDef.upgradeCostLTC.toFixed(2)} LTC)`
                        : `Expand to Tier ${nextTierDef.tier}: ${nextTierDef.name} (${nextTierDef.upgradeCostLTC.toFixed(2)} LTC)`}
                    </span>
                  </button>
                ) : (
                  <div className="w-full py-2.5 px-4 rounded bg-emerald-950/60 border border-emerald-700/60 text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1.5">
                    <Zap className="w-4 h-4 shrink-0" />
                    <span>Oak District Co-Op Pool Online at Max Tier 4</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onPinRoofRigGps}
                    className="py-2 px-3 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5"
                    title={`Foundry Press Roof (${TASHA_ROOF_RIG_SPOT.x}, ${TASHA_ROOF_RIG_SPOT.z})`}
                  >
                    <Navigation className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <span>Pin Rooftop Rig</span>
                  </button>
                  <button
                    type="button"
                    onClick={onPinKioskGps}
                    className="py-2 px-3 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5"
                  >
                    <Navigation className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>Pin Oak Kiosk</span>
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
