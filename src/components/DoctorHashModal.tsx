import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, HeartPulse, Navigation, RefreshCw, Shield, X } from 'lucide-react';
import { DOCTOR_HASH_SPOT } from '../data/cityMap';
import { GameState, SellableProduct } from '../types/game';

interface DoctorHashModalProps {
  open: boolean;
  onClose: () => void;
  state: GameState;
  onFulfillContract: (contractId: string) => void;
  onRefreshContracts: () => void;
  onPinClinicGps: () => void;
}

const PS1_EASE = [0.16, 1, 0.3, 1] as const;

const PRODUCT_META: Record<SellableProduct, { label: string; unit: string }> = {
  driedFlower: { label: 'Dried Flower', unit: 'g' },
  curedFlower: { label: 'Cured Top-Shelf', unit: 'g' },
  oil: { label: 'Rosin Oil', unit: 'g' },
  edibles: { label: 'Artisanal Edibles', unit: 'u' },
};

function getVaultStock(state: GameState, product: SellableProduct): number {
  if (product === 'driedFlower') return state.inventory.driedFlowerGrams;
  if (product === 'curedFlower') return state.inventory.curedFlowerGrams;
  if (product === 'oil') return state.inventory.oilGrams;
  return state.inventory.ediblesUnits;
}

export const DoctorHashModal: React.FC<DoctorHashModalProps> = ({
  open,
  onClose,
  state,
  onFulfillContract,
  onRefreshContracts,
  onPinClinicGps,
}) => {
  const dh = state.doctorHash || {
    contractsCompleted: 0,
    totalGramsSupplied: 0,
    totalHeatRelieved: 0,
    totalDiscountedLTC: 0,
    freeClinicUnlocked: false,
    activeContracts: [],
  };
  const contractsRemainingForFree = Math.max(0, 3 - dh.contractsCompleted);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="doctor-hash-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-3 sm:p-4"
        >
          <motion.div
            key="doctor-hash-panel"
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.16, ease: PS1_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[92dvh] rounded-xl border border-emerald-700/60 bg-[#11151d] shadow-2xl overflow-hidden flex flex-col"
          >
            {/* Top Clinic Terminal Strip */}
            <div className="px-4 sm:px-5 py-1.5 bg-[#0b0e14] border-b border-slate-800 flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
              <span className="truncate text-emerald-300/90">
                {DOCTOR_HASH_SPOT.title} · Compassionate Access
              </span>
              <span className="text-blue-400 font-semibold shrink-0">
                Wallet: {state.balanceLTC.toFixed(4)} LTC
              </span>
            </div>

            {/* Header */}
            <div className="px-4 sm:px-5 py-3.5 bg-[#151c22] border-b border-slate-800 flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                  <HeartPulse className="w-3.5 h-3.5 shrink-0" />
                  <span>Hometown Ally</span>
                  <span aria-hidden="true">·</span>
                  <span>Medical Cannabis Program</span>
                </div>
                <h2 className="text-base font-display font-bold text-slate-100 truncate mt-0.5">
                  {DOCTOR_HASH_SPOT.name}
                </h2>
                <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                  &ldquo;Supply my clinic patients at 60% street rates—keeps families off cult debt, drops your heat, and brings Mercy Street standing up.&rdquo;
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[36px] min-w-[36px] p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center shrink-0"
                aria-label="Close Doctor Hash Clinic"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 min-h-0 overflow-y-auto os-scroll p-4 space-y-3.5">
              {/* 3-Column Metrics */}
              <div className="grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums">
                <div className="p-2.5 rounded border border-slate-800 bg-[#0d1118]">
                  <div className="text-[10px] text-slate-500">Contracts Filled</div>
                  <div className="text-sm font-semibold text-emerald-400 mt-0.5">
                    {dh.contractsCompleted}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {dh.totalGramsSupplied.toFixed(1)}g supplied
                  </div>
                </div>
                <div className="p-2.5 rounded border border-slate-800 bg-[#0d1118]">
                  <div className="text-[10px] text-slate-500">District Heat</div>
                  <div className="text-sm font-semibold text-amber-300 mt-0.5">
                    {Math.round(state.heat)}%
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    -{dh.totalHeatRelieved} relieved total
                  </div>
                </div>
                <div className="p-2.5 rounded border border-slate-800 bg-[#0d1118]">
                  <div className="text-[10px] text-slate-500">Precinct Standing</div>
                  <div className="text-sm font-semibold text-sky-300 mt-0.5">
                    {Math.round(state.policeStanding ?? 78)}%
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    Community shield
                  </div>
                </div>
              </div>

              {/* Mercy Clinic Free Care Perk Banner */}
              <div
                className={`p-3 rounded-lg border text-[11px] flex items-center justify-between gap-2 ${
                  dh.freeClinicUnlocked
                    ? 'border-emerald-700/70 bg-emerald-950/35 text-emerald-200'
                    : 'border-slate-800 bg-[#151a24] text-slate-300'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {dh.freeClinicUnlocked ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <Shield className="w-4 h-4 text-sky-400 shrink-0" />
                  )}
                  <span className="leading-snug">
                    {dh.freeClinicUnlocked
                      ? 'Free Mercy Clinic Trauma Care unlocked: all Trauma Medkit heals now cost 0.00 LTC.'
                      : `Complete ${contractsRemainingForFree} more medical contract${contractsRemainingForFree === 1 ? '' : 's'} to unlock permanently free Mercy Clinic Trauma Care.`}
                  </span>
                </div>
                <span className="font-mono text-[10px] text-emerald-300 tabular-nums whitespace-nowrap shrink-0">
                  {Math.min(3, dh.contractsCompleted)}/3
                </span>
              </div>

              {/* Repeatable Discounted Patient Contracts */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold uppercase tracking-wider text-emerald-300">
                    Active Patient Supply Contracts
                  </span>
                  <button
                    type="button"
                    onClick={onRefreshContracts}
                    className="px-2.5 py-1 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-[11px] font-medium flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Refresh Board</span>
                  </button>
                </div>

                {dh.activeContracts.length === 0 ? (
                  <div className="p-4 rounded border border-slate-800 bg-[#151a24] text-xs text-slate-400">
                    No active patient orders queued. Click Refresh Board to pull fresh clinic requests.
                  </div>
                ) : (
                  dh.activeContracts.map((c) => {
                    const meta = PRODUCT_META[c.product];
                    const inVault = getVaultStock(state, c.product);
                    const hasEnough = inVault >= c.quantity;

                    return (
                      <div
                        key={c.id}
                        className="p-3.5 rounded-lg border border-slate-800 bg-[#161c26] space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-semibold text-slate-100">
                              {c.title}
                            </div>
                            <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                              {c.patientNote}
                            </p>
                          </div>
                          <span className="text-[11px] font-mono tabular-nums text-emerald-300 whitespace-nowrap shrink-0">
                            Tier {c.tier}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] font-mono tabular-nums">
                          <div className="text-slate-300">
                            Request:{' '}
                            <strong className="text-white">
                              {c.quantity}
                              {meta.unit} {meta.label}
                            </strong>
                            <span className="text-slate-500"> · </span>
                            <span className={hasEnough ? 'text-emerald-400' : 'text-rose-400'}>
                              In Vault: {inVault.toFixed(c.product === 'edibles' ? 0 : 1)}
                              {meta.unit}
                            </span>
                          </div>
                          <div className="text-slate-400">
                            Pay:{' '}
                            <span className="text-blue-400 font-semibold">
                              +{c.payoutLTC.toFixed(4)} Ł
                            </span>{' '}
                            <span className="line-through text-slate-500">
                              {c.streetValueLTC.toFixed(3)} Ł
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <div className="text-[11px] font-mono tabular-nums text-sky-300">
                            -{c.heatRelief} Heat · +{c.policeStandingBoost} Precinct Standing
                          </div>
                          <button
                            type="button"
                            disabled={!hasEnough}
                            onClick={() => onFulfillContract(c.id)}
                            className={`min-h-[36px] px-3.5 py-1.5 rounded text-xs font-semibold font-mono tabular-nums whitespace-nowrap shrink-0 transition-colors ${
                              hasEnough
                                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            {hasEnough
                              ? `Supply (${c.quantity}${meta.unit})`
                              : `Need ${c.quantity}${meta.unit}`}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Footer GPS Pin */}
              <div className="pt-1 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onPinClinicGps}
                  className="py-2 px-3 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5"
                >
                  <Navigation className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Pin Mercy Clinic GPS</span>
                </button>
                <span className="text-[11px] font-mono tabular-nums text-slate-400">
                  Total Disbursed: +{dh.totalDiscountedLTC.toFixed(4)} LTC
                </span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
