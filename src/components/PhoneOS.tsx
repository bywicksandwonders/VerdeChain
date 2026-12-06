import React from 'react';
import { User } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  Backpack,
  BarChart3,
  BookOpen,
  Building2,
  ChevronLeft,
  Landmark,
  MessageSquare,
  Network,
  Save,
  ShoppingBag,
  Wallet,
  X,
} from 'lucide-react';
import { getBackpackSummary } from '../state/gameReducer';
import { getClockInfo } from '../state/timeSystem';
import {
  BribeDurationDays,
  CaliberId,
  CityBusinessId,
  CityUpgradeId,
  GameState,
  GrowPropertyId,
  MapWaypoint,
  PhoneAppId,
  SaveSlot,
  SellableProduct,
  StrainId,
  WeaponId,
} from '../types/game';
import { ChainFlowEconomyApp } from './apps/ChainFlowEconomyApp';
import { CityStatusApp } from './apps/CityStatusApp';
import { CivicCityApp } from './apps/CivicCityApp';
import { CommsApp } from './apps/CommsApp';
import { ElectrumWalletApp } from './apps/ElectrumWalletApp';
import { RentalsApp } from './apps/RentalsApp';
import { SaveManagerApp } from './apps/SaveManagerApp';
import { StatsApp } from './apps/StatsApp';
import { SupplyMarketApp } from './apps/SupplyMarketApp';
import { HowToGuide } from './HowToGuide';

interface PhoneOSProps {
  open: boolean;
  activeApp: PhoneAppId;
  onSelectApp: (app: PhoneAppId) => void;
  onClose: () => void;
  state: GameState;
  slots: SaveSlot[];
  user?: User | null;
  cloudSyncing?: boolean;
  onSignInGoogle?: () => void;
  onSignOut?: () => void;
  onSendP2P: (address: string, amountLTC: number, feeLTC: number, label: string) => void;
  onGenerateAddress: () => void;
  onBuySupply: (type: 'pot' | 'soil' | 'seed', strainId?: StrainId, qty?: number) => void;
  onBuyUpgrade: (upgradeKey: string, siteId?: GrowPropertyId) => void;
  onBuyOrEquipWeapon?: (weaponId: WeaponId | null) => void;
  onBuyWeaponAmmo?: (caliberId: CaliberId, packs?: number) => void;
  onBuyMedkit?: () => void;
  onSellDirect: (
    distributorId: string,
    product: SellableProduct,
    qty?: number
  ) => void;
  initialDistributorId?: string | null;
  initialCommsTab?: 'distributors' | 'crew' | 'allies' | 'intel';
  initialBusinessId?: CityBusinessId | null;
  onHireEmployee: (empId: string, siteId?: GrowPropertyId) => void;
  onSwitchSite?: (siteId: GrowPropertyId) => void;
  onToggleAutoRestock?: () => void;
  onFulfillDoctorHashContract?: (contractId: string) => void;
  onRefreshDoctorHashContracts?: () => void;
  onUpgradeTashaMining?: () => void;
  onOpenBag?: () => void;
  onRentTier: (propertyId: GrowPropertyId) => void;
  onBuyBusiness: (businessId: CityBusinessId) => void;
  onUpgradeBusiness: (businessId: CityBusinessId) => void;
  onBuyCityUpgrade: (upgradeId: CityUpgradeId) => void;
  onPayPoliceRetainer?: (days: BribeDurationDays) => void;
  onCreateSave: (name: string) => void;
  onOverwriteSave: (slotId: string) => void;
  onLoadSave: (slot: SaveSlot) => void;
  onDeleteSave: (slotId: string) => void;
  onExportSave: (slot: SaveSlot) => void;
  onImportSave: (jsonText: string) => void;
  onPinWaypoint?: (wp: MapWaypoint) => void;
}

const APP_LIST: Array<{
  id: Exclude<PhoneAppId, 'home'>;
  name: string;
  subtitle: string;
  color: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'electrum',
    name: 'Electrum-LTC',
    subtitle: 'SPV Wallet',
    color: 'bg-[#345D9D]',
    icon: Wallet,
  },
  {
    id: 'market',
    name: 'Supply Drop',
    subtitle: 'Seeds, Gear & Arms',
    color: 'bg-emerald-600',
    icon: ShoppingBag,
  },
  {
    id: 'comms',
    name: 'Encrypted',
    subtitle: 'Buyers & Intel',
    color: 'bg-sky-600',
    icon: MessageSquare,
  },
  {
    id: 'economy',
    name: 'ChainFlow',
    subtitle: 'Economy & P&L',
    color: 'bg-amber-600',
    icon: Network,
  },
  {
    id: 'civic',
    name: 'Civic & City',
    subtitle: 'City Directory',
    color: 'bg-emerald-700',
    icon: Landmark,
  },
  {
    id: 'city_status',
    name: 'City Status',
    subtitle: 'Growth & Mood',
    color: 'bg-cyan-700',
    icon: Activity,
  },
  {
    id: 'stats',
    name: 'Statistics',
    subtitle: 'Scorecard',
    color: 'bg-violet-600',
    icon: BarChart3,
  },
  {
    id: 'rentals',
    name: 'Leases',
    subtitle: 'GPS Directory',
    color: 'bg-slate-700',
    icon: Building2,
  },
  {
    id: 'guide',
    name: 'Field Guide',
    subtitle: 'Directions',
    color: 'bg-indigo-600',
    icon: BookOpen,
  },
  {
    id: 'saves',
    name: 'Checkpoints',
    subtitle: 'Manual Saves',
    color: 'bg-teal-700',
    icon: Save,
  },
];

const PS1_EASE = [0.16, 1, 0.3, 1] as const;

export const PhoneOS: React.FC<PhoneOSProps> = ({
  open,
  activeApp,
  onSelectApp,
  onClose,
  state,
  slots,
  user,
  cloudSyncing,
  onSignInGoogle,
  onSignOut,
  onSendP2P,
  onGenerateAddress,
  onBuySupply,
  onBuyUpgrade,
  onBuyOrEquipWeapon,
  onBuyWeaponAmmo,
  onBuyMedkit,
  onSellDirect,
  initialDistributorId,
  initialCommsTab,
  initialBusinessId,
  onHireEmployee,
  onSwitchSite,
  onToggleAutoRestock,
  onFulfillDoctorHashContract,
  onRefreshDoctorHashContracts,
  onUpgradeTashaMining,
  onOpenBag,
  onRentTier,
  onBuyBusiness,
  onUpgradeBusiness,
  onBuyCityUpgrade,
  onPayPoliceRetainer,
  onCreateSave,
  onOverwriteSave,
  onLoadSave,
  onDeleteSave,
  onExportSave,
  onImportSave,
  onPinWaypoint,
}) => {
  const clock = getClockInfo(state.dayProgress);
  const backpack = getBackpackSummary(state);
  const hasDanteUnread = Boolean(state.story?.danteNotified && !state.story?.danteMet);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="phone-drawer"
          initial={{ opacity: 0, x: 24, y: 28, scale: 0.97 }}
          animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
          exit={{ opacity: 0, x: 20, y: 24, scale: 0.97 }}
          transition={{ duration: 0.2, ease: PS1_EASE }}
          className="fixed inset-2 sm:inset-auto sm:right-5 sm:top-4 sm:bottom-6 z-30 sm:w-[375px] flex flex-col rounded-2xl sm:rounded-[26px] border-2 border-slate-700 bg-[#0b0e14] shadow-2xl overflow-hidden pb-safe"
        >
          {/* Clean Modern Phone Top Bar */}
          <div className="px-3.5 py-2 bg-[#0f131b] border-b border-slate-800 flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-300 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              {activeApp !== 'home' ? (
                <button
                  type="button"
                  onClick={() => onSelectApp('home')}
                  className="min-h-[34px] pr-2 flex items-center gap-0.5 text-blue-400 hover:text-blue-300 font-sans font-medium whitespace-nowrap shrink-0"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Home
                </button>
              ) : (
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200 shrink-0">
                    D{state.day}
                  </span>
                  <span className="truncate">{clock.formattedCompact}</span>
                </div>
              )}
            </div>
            <span className="text-blue-400 font-semibold shrink-0">
              {state.balanceLTC.toFixed(4)} LTC
            </span>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[34px] min-w-[34px] flex items-center justify-center text-slate-400 hover:text-white rounded shrink-0"
              aria-label="Close Phone"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* App Content with Directional PS1 Slide */}
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeApp}
                initial={{ opacity: 0, x: activeApp === 'home' ? -14 : 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: activeApp === 'home' ? 14 : -14 }}
                transition={{ duration: 0.14, ease: PS1_EASE }}
                className="flex-1 min-h-0 flex flex-col"
              >
                {activeApp === 'home' && (
                  <div className="flex-1 min-h-0 overflow-y-auto os-scroll p-4 flex flex-col justify-between gap-4 bg-[#0f131b]">
                    <div className="space-y-4">
                      <div className="p-3.5 rounded-xl border border-slate-800 bg-[#151a24] flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-[11px] text-slate-400 truncate">
                            Electrum-LTC · {clock.phaseLabel} ({clock.formattedTime})
                          </div>
                          <div className="text-lg font-mono font-semibold tabular-nums text-blue-400 truncate">
                            {state.balanceLTC.toFixed(4)} LTC
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-[11px] text-slate-400">Street Rate</div>
                          <div className="text-sm font-mono font-semibold tabular-nums text-emerald-400">
                            {(state.streetDemandMultiplier * 100).toFixed(0)}% P2P
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2.5">
                        {APP_LIST.map((app) => {
                          const Icon = app.icon;
                          return (
                            <button
                              key={app.id}
                              type="button"
                              onClick={() => onSelectApp(app.id)}
                              className="flex flex-col items-center gap-1.5 p-2 rounded-xl hover:bg-slate-800/70 transition-colors min-w-0"
                            >
                              <div
                                className={`relative w-11 h-11 rounded-xl ${app.color} flex items-center justify-center text-white shadow shrink-0`}
                              >
                                <Icon className="w-5 h-5" />
                                {app.id === 'comms' && hasDanteUnread && (
                                  <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-amber-400 border-2 border-[#0f131b]" />
                                )}
                              </div>
                              <div className="text-center w-full min-w-0">
                                <div className="text-[11px] font-medium text-slate-100 leading-tight truncate">
                                  {app.name}
                                </div>
                                <div className="text-[10px] text-slate-500 leading-tight truncate">
                                  {app.subtitle}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl border border-slate-800 bg-[#151a24] text-[11px] text-slate-400 space-y-1.5 shrink-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-emerald-300">
                          Backpack: {backpack.ownedWeapons.length}w · {backpack.totalRounds} rds
                        </span>
                        {onOpenBag && (
                          <button
                            type="button"
                            onClick={onOpenBag}
                            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 font-mono flex items-center gap-1"
                          >
                            <Backpack className="w-3 h-3 text-emerald-400" />
                            <span>Open Pack</span>
                          </button>
                        )}
                      </div>
                      <div className="flex justify-between gap-2 font-mono tabular-nums">
                        <span className="truncate">Vault (Flower / Cured):</span>
                        <span className="text-slate-200 shrink-0">
                          {state.inventory.driedFlowerGrams.toFixed(1)}g /{' '}
                          {state.inventory.curedFlowerGrams.toFixed(1)}g
                        </span>
                      </div>
                      <div className="flex justify-between gap-2 font-mono tabular-nums">
                        <span className="truncate">Vault (Trim / Oil / Edibles):</span>
                        <span className="text-slate-200 shrink-0">
                          {state.inventory.trimGrams.toFixed(1)}g /{' '}
                          {state.inventory.oilGrams.toFixed(1)}g / {state.inventory.ediblesUnits}u
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {activeApp === 'electrum' && (
                  <ElectrumWalletApp
                    state={state}
                    onSendP2P={onSendP2P}
                    onGenerateAddress={onGenerateAddress}
                    compact
                  />
                )}
                {activeApp === 'market' && (
                  <SupplyMarketApp
                    state={state}
                    onBuySupply={onBuySupply}
                    onBuyUpgrade={onBuyUpgrade}
                    onSwitchSite={onSwitchSite}
                    onBuyOrEquipWeapon={onBuyOrEquipWeapon}
                    onBuyWeaponAmmo={onBuyWeaponAmmo}
                    onBuyMedkit={onBuyMedkit}
                  />
                )}
                {activeApp === 'comms' && (
                  <CommsApp
                    state={state}
                    initialDistributorId={initialDistributorId}
                    initialTab={initialCommsTab}
                    onSellDirect={onSellDirect}
                    onHireEmployee={onHireEmployee}
                    onSwitchSite={onSwitchSite}
                    onToggleAutoRestock={onToggleAutoRestock}
                    onFulfillDoctorHashContract={onFulfillDoctorHashContract}
                    onRefreshDoctorHashContracts={onRefreshDoctorHashContracts}
                    onUpgradeTashaMining={onUpgradeTashaMining}
                    onOpenLeases={() => onSelectApp('rentals')}
                    onOpenBag={onOpenBag}
                    onPinWaypoint={onPinWaypoint}
                  />
                )}
                {activeApp === 'economy' && (
                  <ChainFlowEconomyApp
                    state={state}
                    onOpenCivic={() => onSelectApp('civic')}
                  />
                )}
                {activeApp === 'civic' && (
                  <CivicCityApp
                    state={state}
                    initialBusinessId={initialBusinessId}
                    onBuyBusiness={onBuyBusiness}
                    onUpgradeBusiness={onUpgradeBusiness}
                    onBuyCityUpgrade={onBuyCityUpgrade}
                    onPayPoliceRetainer={onPayPoliceRetainer}
                    onUpgradeTashaMining={onUpgradeTashaMining}
                    onOpenEconomy={() => onSelectApp('economy')}
                    onPinWaypoint={onPinWaypoint}
                  />
                )}
                {activeApp === 'city_status' && (
                  <CityStatusApp
                    state={state}
                    onOpenCivic={() => onSelectApp('civic')}
                  />
                )}
                {activeApp === 'stats' && <StatsApp state={state} />}
                {activeApp === 'rentals' && (
                  <RentalsApp
                    state={state}
                    onRentTier={onRentTier}
                    onSwitchSite={onSwitchSite}
                    onPinWaypoint={onPinWaypoint}
                  />
                )}
                {activeApp === 'guide' && <HowToGuide />}
                {activeApp === 'saves' && (
                  <SaveManagerApp
                    state={state}
                    slots={slots}
                    user={user}
                    cloudSyncing={cloudSyncing}
                    onSignInGoogle={onSignInGoogle}
                    onSignOut={onSignOut}
                    onCreateSave={onCreateSave}
                    onOverwriteSave={onOverwriteSave}
                    onLoadSave={onLoadSave}
                    onDeleteSave={onDeleteSave}
                    onExportSave={onExportSave}
                    onImportSave={onImportSave}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
