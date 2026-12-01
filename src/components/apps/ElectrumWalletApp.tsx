import React, { useMemo, useState } from 'react';
import { LTC_USD_RATE } from '../../data/catalog';
import { ElectrumTx, GameState } from '../../types/game';
import { ArrowDownLeft, ArrowUpRight, Check, Copy, RefreshCw, ShieldCheck } from 'lucide-react';

interface ElectrumWalletAppProps {
  state: GameState;
  onSendP2P: (address: string, amountLTC: number, feeLTC: number, label: string) => void;
  onGenerateAddress: () => void;
  compact?: boolean;
}

type WalletTab = 'history' | 'send' | 'receive' | 'coins';

function buildDeterministicQR(text: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const drawFinder = (ox: number, oy: number) => {
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 7; x++) {
        const border = x === 0 || x === 6 || y === 0 || y === 6;
        const inner = x >= 2 && x <= 4 && y >= 2 && y <= 4;
        grid[oy + y][ox + x] = border || inner;
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(size - 7, 0);
  drawFinder(0, size - 7);

  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const inFinder =
        (x < 8 && y < 8) || (x >= size - 8 && y < 8) || (x < 8 && y >= size - 8);
      if (inFinder) continue;
      hash ^= x * 31 + y * 17;
      hash = Math.imul(hash, 16777619);
      grid[y][x] = (hash & 1) === 1;
    }
  }
  return grid;
}

export const ElectrumWalletApp: React.FC<ElectrumWalletAppProps> = ({
  state,
  onSendP2P,
  onGenerateAddress,
  compact = false,
}) => {
  const [tab, setTab] = useState<WalletTab>('history');
  const [selectedTx, setSelectedTx] = useState<ElectrumTx | null>(null);
  const [payTo, setPayTo] = useState('ltc1qlocal9merchant5x8k2v3m7p4n6q9z8w1r2t');
  const [desc, setDesc] = useState('Local Hardware / Peer Transfer');
  const [amountStr, setAmountStr] = useState('0.10');
  const [satPerByte, setSatPerByte] = useState(4);
  const [reqAmount, setReqAmount] = useState('0.25');
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const activeAddress = state.receiveAddresses[0] || 'ltc1qverde8x4k9m2p7a0w3n5z6c8y1r4t2u7e9h3k';
  const feeLTC = +((satPerByte * 220) / 100_000_000).toFixed(6);
  const qrGrid = useMemo(
    () => buildDeterministicQR(`litecoin:${activeAddress}?amount=${reqAmount}`),
    [activeAddress, reqAmount]
  );

  const handleCopy = (txt: string) => {
    navigator.clipboard?.writeText(txt).catch(() => {});
    setCopiedAddr(true);
    setTimeout(() => setCopiedAddr(false), 1500);
  };

  const handleSendSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSendError(null);
    const amt = parseFloat(amountStr);
    if (!payTo.trim().startsWith('ltc1') && !payTo.trim().startsWith('L') && !payTo.trim().startsWith('M')) {
      setSendError('Enter a valid Litecoin address (ltc1q..., L..., or M...).');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      setSendError('Enter a valid positive LTC amount.');
      return;
    }
    if (amt + feeLTC > state.balanceLTC) {
      setSendError('Insufficient confirmed LTC balance.');
      return;
    }
    onSendP2P(payTo.trim(), amt, feeLTC, desc.trim() || 'Electrum P2P Transfer');
    setAmountStr('0.05');
    setTab('history');
  };

  return (
    <div className="flex flex-col h-full bg-[#11151d] text-slate-100 select-none">
      {/* Electrum-LTC Header Bar */}
      <div className="px-4 py-3 border-b border-slate-800 bg-[#151a24] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded bg-[#345D9D] flex items-center justify-center font-mono font-bold text-sm text-white shrink-0">
            Ł
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold tracking-tight text-slate-100 truncate">
              Electrum-LTC
            </div>
            <div className="text-[11px] text-slate-400 font-mono tabular-nums truncate">
              SPV Wallet · No Bank Required
            </div>
          </div>
        </div>

        <div className="text-right shrink-0">
          <div className="text-sm font-mono font-semibold tabular-nums text-blue-400">
            {state.balanceLTC.toFixed(4)} LTC
          </div>
          <div className="text-[11px] font-mono tabular-nums text-slate-400">
            ≈ ${(state.balanceLTC * LTC_USD_RATE).toFixed(2)} USD
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 px-3 py-2 border-b border-slate-800 bg-[#131720] overflow-x-auto os-scroll">
        {(['history', 'send', 'receive', 'coins'] as WalletTab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 capitalize ${
              tab === t
                ? 'bg-[#345D9D] text-white'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/70'
            }`}
          >
            {t === 'coins' ? 'Coins / UTXO' : t}
          </button>
        ))}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto os-scroll p-3 space-y-3">
        {tab === 'history' && (
          <div className="space-y-2">
            {state.transactions.map((tx) => {
              const isIn = tx.amountLTC >= 0;
              const expanded = selectedTx?.txid === tx.txid;
              return (
                <div
                  key={tx.txid}
                  onClick={() => setSelectedTx(expanded ? null : tx)}
                  className="p-2.5 rounded border border-slate-800 bg-[#171c26] hover:border-slate-700 cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`p-1 rounded ${
                          isIn ? 'bg-emerald-950/80 text-emerald-400' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {isIn ? <ArrowDownLeft className="w-3.5 h-3.5" /> : <ArrowUpRight className="w-3.5 h-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-100 truncate">
                          {tx.label}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                          {tx.timestamp} · {tx.confirmations} conf
                        </div>
                      </div>
                    </div>
                    <div
                      className={`text-xs font-mono font-semibold tabular-nums shrink-0 ${
                        isIn ? 'text-emerald-400' : 'text-slate-200'
                      }`}
                    >
                      {isIn ? '+' : ''}
                      {tx.amountLTC.toFixed(4)} LTC
                    </div>
                  </div>
                  {expanded && (
                    <div className="mt-2 pt-2 border-t border-slate-800/80 text-[11px] font-mono text-slate-400 space-y-1 break-all">
                      <div>TXID: {tx.txid.slice(0, 28)}...</div>
                      <div>
                        Block #{tx.blockHeight.toLocaleString()} · Fee {tx.feeLTC.toFixed(5)} LTC
                      </div>
                      <div>Address: {tx.address}</div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {tab === 'send' && (
          <form onSubmit={handleSendSubmit} className="space-y-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Pay to (Litecoin Address)</label>
              <input
                type="text"
                value={payTo}
                onChange={(e) => setPayTo(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-[#0d1017] border border-slate-700 rounded text-slate-100 focus:outline-none focus:border-blue-500"
                placeholder="ltc1q..."
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Description (Local Ledger)</label>
              <input
                type="text"
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#0d1017] border border-slate-700 rounded text-slate-100 focus:outline-none focus:border-blue-500"
                placeholder="Peer payment..."
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Amount (LTC)</label>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-[#0d1017] border border-slate-700 rounded text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Fee ({satPerByte} sat/vB)
                </label>
                <input
                  type="range"
                  min={1}
                  max={25}
                  value={satPerByte}
                  onChange={(e) => setSatPerByte(Number(e.target.value))}
                  className="w-full accent-blue-500 mt-2"
                />
                <div className="text-[11px] font-mono tabular-nums text-slate-400">
                  {feeLTC.toFixed(6)} LTC
                </div>
              </div>
            </div>

            {sendError && (
              <div className="text-xs text-rose-400 bg-rose-950/40 border border-rose-900/60 px-3 py-2 rounded">
                {sendError}
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2.5 px-4 bg-[#345D9D] hover:bg-[#3f6eb8] text-white text-xs font-semibold rounded transition-colors"
            >
              Sign & Broadcast LTC Transaction
            </button>
          </form>
        )}

        {tab === 'receive' && (
          <div className="space-y-3">
            <div className="p-3 rounded border border-slate-800 bg-[#171c26] flex flex-col items-center gap-3">
              <div className="p-2 bg-white rounded">
                <svg
                  width={compact ? 112 : 136}
                  height={compact ? 112 : 136}
                  viewBox="0 0 21 21"
                  shapeRendering="crispEdges"
                >
                  {qrGrid.map((row, y) =>
                    row.map((cell, x) =>
                      cell ? (
                        <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#0f172a" />
                      ) : null
                    )
                  )}
                </svg>
              </div>
              <div className="w-full">
                <div className="text-[11px] text-slate-400 mb-1">SegWit Receiving Address</div>
                <div className="flex items-center gap-1.5">
                  <code className="flex-1 text-[11px] font-mono bg-[#0d1017] px-2.5 py-2 rounded border border-slate-800 text-blue-300 truncate">
                    {activeAddress}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopy(activeAddress)}
                    className="p-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
                    title="Copy Address"
                  >
                    {copiedAddr ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="w-full flex items-end justify-between gap-2 flex-wrap">
                <div className="flex-1 min-w-[130px]">
                  <label className="block text-[11px] text-slate-400 mb-1">Request Amount (LTC)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={reqAmount}
                    onChange={(e) => setReqAmount(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#0d1017] border border-slate-700 rounded text-slate-100"
                  />
                </div>
                <button
                  type="button"
                  onClick={onGenerateAddress}
                  className="px-3 py-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 rounded flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="w-3 h-3" />
                  New Address
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'coins' && (
          <div className="space-y-2">
            {state.utxos.map((u) => (
              <div
                key={u.id}
                className="p-2.5 rounded border border-slate-800 bg-[#171c26] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-200 truncate">{u.label}</div>
                  <div className="text-[11px] font-mono text-slate-400 truncate">{u.address}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-mono font-semibold tabular-nums text-blue-400">
                    {u.amountLTC.toFixed(4)} LTC
                  </div>
                  <div className="text-[11px] font-mono text-slate-500">
                    {u.confirmations} conf
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SPV Footer Status Bar */}
      <div className="px-4 py-2 border-t border-slate-800 bg-[#0d1017] flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
        <span className="flex items-center gap-1.5 text-emerald-400">
          <ShieldCheck className="w-3.5 h-3.5" />
          SPV Synced
        </span>
        <span>Height #{state.blockHeight.toLocaleString()}</span>
      </div>
    </div>
  );
};
