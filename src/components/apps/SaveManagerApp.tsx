import React, { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { Cloud, Download, FolderOpen, HardDrive, LogIn, LogOut, Save, Trash2, Upload } from 'lucide-react';
import { FACILITY_TIERS, getGrowPropertyDef } from '../../data/catalog';
import { GameState, SaveSlot } from '../../types/game';

interface SaveManagerAppProps {
  state: GameState;
  slots: SaveSlot[];
  onCreateSave: (name: string) => void;
  onOverwriteSave: (slotId: string) => void;
  onLoadSave: (slot: SaveSlot) => void;
  onDeleteSave: (slotId: string) => void;
  onExportSave: (slot: SaveSlot) => void;
  onImportSave: (jsonText: string) => void;
  allowSave?: boolean;
  user?: User | null;
  cloudSyncing?: boolean;
  onSignInGoogle?: () => void;
  onSignOut?: () => void;
}

export const SaveManagerApp: React.FC<SaveManagerAppProps> = ({
  state,
  slots,
  onCreateSave,
  onOverwriteSave,
  onLoadSave,
  onDeleteSave,
  onExportSave,
  onImportSave,
  allowSave = true,
  user = null,
  cloudSyncing = false,
  onSignInGoogle,
  onSignOut,
}) => {
  const siteLabel = state.activeSiteId
    ? getGrowPropertyDef(state.activeSiteId).name
    : 'Choosing Starter Op';
  const defaultLabel = `Day ${state.day} — ${siteLabel}`;
  const [slotName, setSlotName] = useState(defaultLabel);
  const [customEdited, setCustomEdited] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!customEdited) {
      setSlotName(`Day ${state.day} — ${siteLabel}`);
    }
  }, [state.day, siteLabel, customEdited]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!allowSave) return;
    onCreateSave(slotName.trim() || defaultLabel);
    setCustomEdited(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportSave(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="flex flex-col h-full bg-[#11151d] text-slate-100">
      <div className="px-4 py-3 border-b border-slate-800 bg-[#151a24] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-slate-100 truncate">Manual Checkpoints</div>
          <div className="text-[11px] text-slate-400 truncate">
            Manual save only · Required to recover if arrested
          </div>
        </div>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="px-2.5 py-1.5 text-xs bg-slate-800 hover:bg-slate-700 rounded text-slate-200 flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Upload className="w-3.5 h-3.5 shrink-0" />
          Import JSON
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>

      {(onSignInGoogle || user) && (
        <div className="px-4 py-2 border-b border-slate-800 bg-[#131822] flex items-center justify-between gap-2 text-[11px] flex-wrap">
          {user ? (
            <>
              <div className="flex items-center gap-1.5 text-emerald-400 min-w-0 flex-1">
                <Cloud className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {cloudSyncing
                    ? 'Syncing cloud checkpoints...'
                    : `Cloud Sync: ${user.email || user.displayName || 'Signed In'}`}
                </span>
              </div>
              {onSignOut && (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3 h-3 shrink-0" />
                  Sign Out
                </button>
              )}
            </>
          ) : (
            <>
              <div className="flex items-center gap-1.5 text-slate-400 min-w-0 flex-1">
                <HardDrive className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Saved locally on this browser</span>
              </div>
              {onSignInGoogle && (
                <button
                  type="button"
                  onClick={onSignInGoogle}
                  className="px-2.5 py-1 rounded bg-[#345D9D] hover:bg-[#3f6eb8] text-white font-medium flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-3 h-3 shrink-0" />
                  Sync with Google
                </button>
              )}
            </>
          )}
        </div>
      )}

      <div className="flex-1 overflow-y-auto os-scroll p-3 space-y-3">
        {allowSave && (
          <form
            onSubmit={handleSave}
            className="p-3 rounded border border-slate-800 bg-[#171c26] space-y-2"
          >
            <label className="block text-xs font-medium text-slate-300">
              Create New Manual Save
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={slotName}
                onChange={(e) => {
                  setCustomEdited(true);
                  setSlotName(e.target.value);
                }}
                placeholder="Save label..."
                className="flex-1 min-w-0 px-3 py-1.5 text-xs bg-[#0d1017] border border-slate-700 rounded text-slate-100 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Save className="w-3.5 h-3.5" />
                Save Now
              </button>
            </div>
          </form>
        )}

        {slots.length === 0 ? (
          <div className="p-6 text-center rounded border border-dashed border-slate-800 text-xs text-slate-400">
            No manual saves recorded yet. Save from your Phone or Operations PC before running high-heat drops.
          </div>
        ) : (
          <div className="space-y-2">
            {slots.map((slot) => (
              <div
                key={slot.id}
                className="p-3 rounded border border-slate-800 bg-[#171c26] space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-semibold text-slate-100 truncate">
                        {slot.name}
                      </div>
                      <span
                        className={`text-[10px] font-mono shrink-0 ${
                          slot.source === 'synced' || slot.source === 'cloud'
                            ? 'text-blue-400'
                            : 'text-slate-500'
                        }`}
                      >
                        {slot.source === 'synced'
                          ? 'Cloud + Local'
                          : slot.source === 'cloud'
                          ? 'Cloud'
                          : 'Local'}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-400">
                      Day {slot.day} ·{' '}
                      {slot.state?.activeSiteId
                        ? getGrowPropertyDef(slot.state.activeSiteId).name
                        : FACILITY_TIERS[slot.facilityTier]?.name || 'Grow Op'}{' '}
                      · {slot.balanceLTC.toFixed(3)} LTC · Heat {Math.round(slot.heat)}%
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      Saved {new Date(slot.savedAt).toLocaleString()}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 pt-1 flex-wrap">
                  <button
                    type="button"
                    onClick={() => onLoadSave(slot)}
                    className="px-2.5 py-1 text-xs font-medium bg-[#345D9D] hover:bg-[#3f6eb8] text-white rounded flex items-center gap-1"
                  >
                    <FolderOpen className="w-3 h-3" />
                    Load
                  </button>
                  {allowSave && (
                    <button
                      type="button"
                      onClick={() => onOverwriteSave(slot.id)}
                      className="px-2.5 py-1 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded"
                    >
                      Overwrite
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onExportSave(slot)}
                    className="px-2.5 py-1 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded flex items-center gap-1"
                  >
                    <Download className="w-3 h-3" />
                    Export
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSave(slot.id)}
                    className="ml-auto px-2 py-1 text-xs text-rose-400 hover:bg-rose-950/50 rounded flex items-center gap-1"
                    title="Delete Save"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

