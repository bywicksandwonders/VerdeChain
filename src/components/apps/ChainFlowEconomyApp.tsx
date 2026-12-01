import React, { useState } from 'react';
import { BASE_PRICES_LTC } from '../../data/catalog';
import { EconomySectorId, GameState } from '../../types/game';
import { Activity, ArrowUpRight, BarChart3, Network } from 'lucide-react';

interface ChainFlowEconomyAppProps {
  state: GameState;
  onOpenCivic?: () => void;
}

const NODE_POSITIONS: Record<EconomySectorId, { x: number; y: number; short: string }> = {
  operation: { x: 180, y: 110, short: 'Your Node' },
  hydro_supply: { x: 55, y: 45, short: 'Hydro Supply' },
  freight_hardware: { x: 305, y: 45, short: 'Trades & Gear' },
  utilities: { x: 55, y: 175, short: 'Power Grid' },
  neighborhood: { x: 180, y: 195, short: 'Local Rent/Wages' },
  street_demand: { x: 305, y: 175, short: 'Street Demand' },
  enforcement: { x: 180, y: 26, short: 'Backchannel' },
};

const FLOW_EDGES: Array<[EconomySectorId, EconomySectorId]> = [
  ['operation', 'hydro_supply'],
  ['operation', 'freight_hardware'],
  ['operation', 'utilities'],
  ['operation', 'neighborhood'],
  ['operation', 'enforcement'],
  ['hydro_supply', 'neighborhood'],
  ['freight_hardware', 'neighborhood'],
  ['enforcement', 'neighborhood'],
  ['neighborhood', 'street_demand'],
  ['street_demand', 'operation'],
];

export const ChainFlowEconomyApp: React.FC<ChainFlowEconomyAppProps> = ({
  state,
  onOpenCivic,
}) => {
  const [view, setView] = useState<'flow' | 'ledger'>('flow');
  const [selectedSector, setSelectedSector] = useState<EconomySectorId>('neighborhood');

  const activeSector = state.economySectors[selectedSector];
  const { pnl } = state;
  const businessRev = pnl.businessRevenueLTC ?? 0;
  const civicInvested = pnl.civicInvestedLTC ?? 0;
  const grossRevenue = pnl.revenueLTC + businessRev;
  const totalExpenses =
    pnl.seedSoilCostLTC +
    pnl.upgradesCostLTC +
    pnl.rentCostLTC +
    pnl.wagesCostLTC +
    pnl.bribesCostLTC +
    civicInvested +
    pnl.networkFeesLTC;
  const netProfit = grossRevenue - totalExpenses;
  const marginPct = grossRevenue > 0 ? (netProfit / grossRevenue) * 100 : 0;

  return (
    <div className="flex flex-col h-full bg-[#11151d] text-slate-100">
      <div className="px-4 py-3 border-b border-slate-800 bg-[#151a24] flex items-center justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-slate-100 truncate">ChainFlow & P&L</div>
          <div className="text-[11px] text-slate-400 truncate">
            LTC Local Economy Circulation & Margin Ledger
          </div>
        </div>
        <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded shrink-0">
          <button
            type="button"
            onClick={() => setView('flow')}
            className={`px-2.5 py-1 text-xs rounded flex items-center gap-1 whitespace-nowrap ${
              view === 'flow' ? 'bg-[#345D9D] text-white' : 'text-slate-400'
            }`}
          >
            <Network className="w-3 h-3 shrink-0" />
            Flow Map
          </button>
          <button
            type="button"
            onClick={() => setView('ledger')}
            className={`px-2.5 py-1 text-xs rounded flex items-center gap-1 whitespace-nowrap ${
              view === 'ledger' ? 'bg-[#345D9D] text-white' : 'text-slate-400'
            }`}
          >
            <BarChart3 className="w-3 h-3 shrink-0" />
            P&L Ledger
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto os-scroll p-3 space-y-3">
        {view === 'flow' && (
          <>
            {/* Interactive SVG Flow Map */}
            <div className="rounded border border-slate-800 bg-[#0d1017] p-2">
              <div className="text-[11px] text-slate-400 mb-1 px-1">
                Click any node to inspect post-purchase LTC circulation
              </div>
              <svg viewBox="0 0 360 225" className="w-full h-48 select-none">
                {FLOW_EDGES.map(([from, to]) => {
                  const p1 = NODE_POSITIONS[from];
                  const p2 = NODE_POSITIONS[to];
                  const isHighlighted = from === selectedSector || to === selectedSector;
                  return (
                    <line
                      key={`${from}-${to}`}
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke={isHighlighted ? '#60a5fa' : '#334155'}
                      strokeWidth={isHighlighted ? 2.2 : 1.2}
                      strokeDasharray={from === 'street_demand' ? '4 2' : undefined}
                    />
                  );
                })}
                {(Object.keys(NODE_POSITIONS) as EconomySectorId[]).map((id) => {
                  const pos = NODE_POSITIONS[id];
                  const sec = state.economySectors[id];
                  const isSel = selectedSector === id;
                  const fill =
                    id === 'operation'
                      ? '#345D9D'
                      : id === 'street_demand'
                      ? '#10b981'
                      : id === 'enforcement'
                      ? '#d97706'
                      : '#1e293b';

                  return (
                    <g
                      key={id}
                      className="cursor-pointer"
                      onClick={() => setSelectedSector(id)}
                    >
                      <rect
                        x={pos.x - 46}
                        y={pos.y - 16}
                        width={92}
                        height={32}
                        rx={5}
                        fill={fill}
                        stroke={isSel ? '#93c5fd' : '#475569'}
                        strokeWidth={isSel ? 2 : 1}
                      />
                      <text
                        x={pos.x}
                        y={pos.y - 2}
                        textAnchor="middle"
                        fill="#f8fafc"
                        fontSize="8.5"
                        fontWeight="600"
                      >
                        {pos.short}
                      </text>
                      <text
                        x={pos.x}
                        y={pos.y + 9}
                        textAnchor="middle"
                        fill="#cbd5e1"
                        fontSize="7.5"
                        fontFamily="monospace"
                      >
                        +{sec.inflowLTC.toFixed(2)} Ł
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Selected Node Detail */}
            <div className="p-3 rounded border border-slate-800 bg-[#171c26] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-100 truncate">{activeSector.name}</span>
                <span className="text-xs font-mono tabular-nums text-emerald-400 whitespace-nowrap shrink-0">
                  Vitality {activeSector.vitalityIndex.toFixed(0)}/100
                </span>
              </div>
              <div className="text-[11px] text-slate-400 leading-snug">{activeSector.description}</div>
              <div className="flex items-center gap-x-3 gap-y-1 flex-wrap pt-1 text-[11px] font-mono tabular-nums text-slate-300">
                <span>Received: {activeSector.inflowLTC.toFixed(4)} LTC</span>
                <span>·</span>
                <span>Circulated: {activeSector.outflowLTC.toFixed(4)} LTC</span>
              </div>
            </div>

            {/* Downstream Ripple Log */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span>Where Your LTC Went Beyond Purchase</span>
              </div>
              {state.rippleLog.slice(0, 8).map((r) => (
                <div
                  key={r.id}
                  className="p-2.5 rounded border border-slate-800 bg-[#171c26] space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-200 truncate">{r.sourceTxLabel}</span>
                    <span className="font-mono text-blue-400 whitespace-nowrap shrink-0">Day {r.day}</span>
                  </div>
                  <div className="text-[11px] font-mono text-emerald-400 break-words">
                    {r.path.join(' -> ')}
                  </div>
                  <div className="text-[11px] text-slate-400">{r.summary}</div>
                </div>
              ))}
            </div>
          </>
        )}

        {view === 'ledger' && (
          <div className="space-y-3">
            {/* Net Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="p-2.5 rounded border border-slate-800 bg-[#171c26] min-w-0">
                <div className="text-[11px] text-slate-400 truncate">Gross Revenue</div>
                <div className="text-xs font-mono font-semibold tabular-nums text-emerald-400 mt-0.5 truncate">
                  +{grossRevenue.toFixed(3)} LTC
                </div>
              </div>
              <div className="p-2.5 rounded border border-slate-800 bg-[#171c26] min-w-0">
                <div className="text-[11px] text-slate-400 truncate">Total Outflow</div>
                <div className="text-xs font-mono font-semibold tabular-nums text-rose-400 mt-0.5 truncate">
                  -{totalExpenses.toFixed(3)} LTC
                </div>
              </div>
              <div className="p-2.5 rounded border border-slate-800 bg-[#171c26] min-w-0">
                <div className="text-[11px] text-slate-400 truncate">Net Profit</div>
                <div
                  className={`text-xs font-mono font-semibold tabular-nums mt-0.5 truncate ${
                    netProfit >= 0 ? 'text-blue-400' : 'text-amber-400'
                  }`}
                >
                  {netProfit >= 0 ? '+' : ''}
                  {netProfit.toFixed(3)} LTC
                </div>
              </div>
            </div>

            {onOpenCivic && (
              <button
                type="button"
                onClick={onOpenCivic}
                className="w-full py-2 px-3 rounded border border-emerald-700/60 bg-[#111e1a] hover:bg-[#162923] text-xs font-medium text-emerald-300 flex items-center justify-between gap-2 transition-colors"
              >
                <span>Inspect City Storefronts & District Economic Impact</span>
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            )}

            {/* Revenue & Expenditure Breakdown */}
            <div className="p-3 rounded border border-slate-800 bg-[#171c26] space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
                <span>Cash-Flow & Expenditure Ledger</span>
                <span className="font-mono text-slate-400">Margin {marginPct.toFixed(1)}%</span>
              </div>
              {[
                ['Product Sales Revenue', pnl.revenueLTC, true],
                ['City Storefront Net Profit', businessRev, true],
                ['Seeds, Pots & Soil', pnl.seedSoilCostLTC, false],
                ['Grow Room & Processing Gear', pnl.upgradesCostLTC, false],
                ['Facility Rent & Leases', pnl.rentCostLTC, false],
                ['Crew Payroll (Capped)', pnl.wagesCostLTC, false],
                ['Storefront Deeds & Civic Works', civicInvested, false],
                ['Enforcement Bribes', pnl.bribesCostLTC, false],
                ['Litecoin Network Fees', pnl.networkFeesLTC, false],
              ].map(([label, val, isRev]) => (
                <div
                  key={String(label)}
                  className="flex items-center justify-between text-xs py-1 border-b border-slate-800/70 last:border-0"
                >
                  <span className="text-slate-300">{label}</span>
                  <span
                    className={`font-mono tabular-nums ${
                      isRev ? 'text-emerald-400' : 'text-slate-200'
                    }`}
                  >
                    {isRev ? '+' : '-'}
                    {Number(val).toFixed(4)} LTC
                  </span>
                </div>
              ))}
            </div>

            {/* Dynamic Local Street Price Index */}
            <div className="p-3 rounded border border-slate-800 bg-[#171c26] space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
                <span>Local Street Price Index</span>
                <span className="font-mono text-emerald-400">
                  Liquidity {(state.streetDemandMultiplier * 100).toFixed(0)}%
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                Local purchases circulate LTC into consumer pockets, lifting street demand; heavy product dumps soften rates temporarily.
              </div>
              {(
                [
                  ['Dried Flower (per g)', BASE_PRICES_LTC.driedFlower],
                  ['Cured Top-Shelf (per g)', BASE_PRICES_LTC.curedFlower],
                  ['Rosin Oil (per g)', BASE_PRICES_LTC.oil],
                  ['Infused Edibles (per unit)', BASE_PRICES_LTC.edibles],
                ] as const
              ).map(([name, base]) => (
                <div
                  key={name}
                  className="flex items-center justify-between text-xs py-1 border-b border-slate-800/70 last:border-0"
                >
                  <span className="text-slate-300">{name}</span>
                  <span className="font-mono tabular-nums text-blue-400">
                    {(base * state.streetDemandMultiplier).toFixed(4)} LTC
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
