import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Building2,
  Landmark,
  MessageSquare,
  Monitor,
  Network,
  Save,
  ShoppingBag,
  Wallet,
  X,
} from 'lucide-react';
import { getClockInfo } from '../state/timeSystem';
import {
  BribeDurationDays,
  CaliberId,
  CityBusinessId,
  CityUpgradeId,
  GameState,
  GrowPropertyId,
  MapWaypoint,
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

interface ComputerOSProps {
  open: boolean;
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

type DesktopApp =
  | 'electrum'
  | 'market'
  | 'comms'
  | 'economy'
  | 'civic'
  | 'city_status'
  | 'stats'
  | 'rentals'
  | 'guide'
  | 'saves';

const PS1_EASE = [0.16, 1, 0.3, 1] as const;

export const ComputerOS: React.FC<ComputerOSProps> = ({
  open,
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
  const [app, setApp] = useState<DesktopApp>('electrum');
  const clock = getClockInfo(state.dayProgress);

  const navItems: Array<{
    id: DesktopApp;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'electrum', label: 'Electrum-LTC', icon: Wallet },
    { id: 'market', label: 'Supply Drop', icon: ShoppingBag },
    { id: 'comms', label: 'Network & Crew', icon: MessageSquare },
    { id: 'economy', label: 'ChainFlow & P&L', icon: Network },
    { id: 'civic', label: 'Civic & City', icon: Landmark },
    { id: 'city_status', label: 'City Status', icon: Activity },
    { id: 'stats', label: 'Statistics', icon: BarChart3 },
    { id: 'rentals', label: 'Leases', icon: Building2 },
    { id: 'guide', label: 'Field Guide', icon: BookOpen },
    { id: 'saves', label: 'Manual Saves', icon: Save },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="pc-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-3 sm:p-6"
        >
          <motion.div
            key="pc-window"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.18, ease: PS1_EASE }}
            className="w-full max-w-5xl h-[92dvh] sm:h-[84vh] rounded-xl border border-slate-700 bg-[#0d1118] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Desktop Window Bar */}
            <div className="px-4 py-2.5 bg-[#151a24] border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 text-xs font-mono text-slate-300 min-w-0">
                <Monitor className="w-4 h-4 text-blue-400 shrink-0" />
                <span className="truncate">VerdeOS Workstation</span>
                <span className="text-slate-600 shrink-0">·</span>
                <span className="text-slate-400 shrink-0">
                  Day {state.day} · {clock.formattedTime} ({clock.phaseLabel})
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[36px] px-2.5 py-1 text-xs text-slate-300 hover:text-white hover:bg-slate-800 rounded flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <X className="w-3.5 h-3.5 shrink-0" />
                <span>Exit Terminal</span>
              </button>
            </div>

            <div className="flex-1 min-h-0 flex flex-col md:flex-row">
              {/* Sidebar (horizontal scrollable tab bar on phones, vertical sidebar on desktop) */}
              <aside className="w-full md:w-48 border-b md:border-b-0 md:border-r border-slate-800 bg-[#10141c] p-2 flex md:flex-col gap-1 shrink-0 overflow-x-auto md:overflow-y-auto os-scroll">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setApp(item.id)}
                      className={`w-auto md:w-full min-h-[38px] px-2.5 py-2 rounded text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                        app === item.id
                          ? 'bg-[#345D9D] text-white'
                          : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </aside>

              {/* Main App View */}
              <main className="flex-1 min-w-0 min-h-0">
                {app === 'electrum' && (
                  <ElectrumWalletApp
                    state={state}
                    onSendP2P={onSendP2P}
                    onGenerateAddress={onGenerateAddress}
                  />
                )}
                {app === 'market' && (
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
                {app === 'comms' && (
                  <CommsApp
                    state={state}
                    onSellDirect={onSellDirect}
                    onHireEmployee={onHireEmployee}
                    onSwitchSite={onSwitchSite}
                    onToggleAutoRestock={onToggleAutoRestock}
                    onFulfillDoctorHashContract={onFulfillDoctorHashContract}
                    onRefreshDoctorHashContracts={onRefreshDoctorHashContracts}
                    onUpgradeTashaMining={onUpgradeTashaMining}
                    onOpenLeases={() => setApp('rentals')}
                    onOpenBag={onOpenBag}
                    onPinWaypoint={onPinWaypoint}
                  />
                )}
                {app === 'economy' && (
                  <ChainFlowEconomyApp
                    state={state}
                    onOpenCivic={() => setApp('civic')}
                  />
                )}
                {app === 'civic' && (
                  <CivicCityApp
                    state={state}
                    onBuyBusiness={onBuyBusiness}
                    onUpgradeBusiness={onUpgradeBusiness}
                    onBuyCityUpgrade={onBuyCityUpgrade}
                    onPayPoliceRetainer={onPayPoliceRetainer}
                    onUpgradeTashaMining={onUpgradeTashaMining}
                    onOpenEconomy={() => setApp('economy')}
                    onPinWaypoint={onPinWaypoint}
                  />
                )}
                {app === 'city_status' && (
                  <CityStatusApp
                    state={state}
                    onOpenCivic={() => setApp('civic')}
                  />
                )}
                {app === 'stats' && <StatsApp state={state} />}
                {app === 'rentals' && (
                  <RentalsApp
                    state={state}
                    onRentTier={onRentTier}
                    onSwitchSite={onSwitchSite}
                    onPinWaypoint={onPinWaypoint}
                  />
                )}
                {app === 'guide' && <HowToGuide />}
                {app === 'saves' && (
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
              </main>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
