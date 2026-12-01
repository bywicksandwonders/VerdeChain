import React from 'react';
import { LOFI_TRACKS } from '../audio/lofiRadio';
import { GameSettings } from '../state/settingsManager';

interface SettingsPanelProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onReset: () => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  settings,
  onChange,
  onReset,
}) => {
  return (
    <div className="space-y-4 text-xs text-slate-200">
      <div className="flex items-center justify-between gap-4 py-1.5 border-b border-slate-800">
        <div className="min-w-0">
          <div className="font-medium text-slate-100 truncate">Mute All Audio</div>
          <div className="text-[11px] text-slate-400">
            Disable procedural PS1 SFX and lofi radio
          </div>
        </div>
        <button
          type="button"
          onClick={() => onChange({ ...settings, muted: !settings.muted })}
          className={`px-3 py-1.5 rounded font-semibold whitespace-nowrap shrink-0 transition-colors ${
            settings.muted ? 'bg-rose-700 text-white' : 'bg-emerald-600 text-white'
          }`}
        >
          {settings.muted ? 'Muted' : 'Enabled'}
        </button>
      </div>

      <div className="space-y-1.5 py-1 border-b border-slate-800 pb-3">
        <div className="flex justify-between">
          <span className="font-medium text-slate-100">SFX Volume</span>
          <span className="font-mono tabular-nums text-blue-400">
            {Math.round(settings.sfxVolume * 100)}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={settings.sfxVolume}
          onChange={(e) => onChange({ ...settings, sfxVolume: Number(e.target.value) })}
          className="w-full accent-emerald-500"
        />
      </div>

      <div className="space-y-2.5 py-1 border-b border-slate-800 pb-3">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="font-medium text-slate-100 truncate">VerdeFM Multi-Genre Radio</div>
            <div className="text-[11px] text-slate-400">
              12 tracks across Jazz-Hop, Synthwave, G-Funk, Dub &amp; Acoustic
            </div>
          </div>
          <button
            type="button"
            onClick={() => onChange({ ...settings, lofiEnabled: !settings.lofiEnabled })}
            className={`px-3 py-1.5 rounded font-semibold whitespace-nowrap shrink-0 transition-colors ${
              settings.lofiEnabled
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-800 text-slate-300'
            }`}
          >
            {settings.lofiEnabled ? 'On' : 'Off'}
          </button>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between">
            <span className="text-slate-300">Radio Music Volume</span>
            <span className="font-mono tabular-nums text-blue-400">
              {Math.round(settings.musicVolume * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.musicVolume}
            onChange={(e) => onChange({ ...settings, musicVolume: Number(e.target.value) })}
            className="w-full accent-emerald-500"
          />
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <span className="text-slate-300">Station Track</span>
          <select
            value={settings.lofiTrackIndex}
            onChange={(e) =>
              onChange({ ...settings, lofiTrackIndex: Number(e.target.value) })
            }
            className="max-w-[215px] px-2 py-1 text-xs bg-[#171c26] border border-slate-700 rounded text-slate-200 focus:outline-none truncate"
          >
            {LOFI_TRACKS.map((t, idx) => (
              <option key={t.id} value={idx}>
                [{t.genreLabel}] {t.title} ({t.bpm} BPM)
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between gap-4 pt-0.5">
          <div className="min-w-0">
            <div className="text-slate-300 truncate">Auto-Mix Station Rotation</div>
            <div className="text-[10px] text-slate-500">
              Rotates genres automatically every 32 bars
            </div>
          </div>
          <button
            type="button"
            onClick={() => onChange({ ...settings, radioAutoMix: !settings.radioAutoMix })}
            className={`px-2.5 py-1 rounded text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
              settings.radioAutoMix
                ? 'bg-amber-600 text-white'
                : 'bg-slate-800 text-slate-400'
            }`}
          >
            {settings.radioAutoMix ? 'Auto-Mix On' : 'Locked'}
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 py-1.5 border-b border-slate-800">
        <div className="min-w-0">
          <div className="font-medium text-slate-100 truncate">Camera Perspective (V)</div>
          <div className="text-[11px] text-slate-400">
            Switch between first-person eyes and over-the-shoulder 3rd person
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            onChange({
              ...settings,
              cameraMode: settings.cameraMode === 'third' ? 'first' : 'third',
            })
          }
          className={`px-3 py-1.5 rounded font-semibold whitespace-nowrap shrink-0 transition-colors ${
            settings.cameraMode === 'third'
              ? 'bg-[#345D9D] text-white'
              : 'bg-emerald-600 text-white'
          }`}
        >
          {settings.cameraMode === 'third' ? '3rd Person' : '1st Person'}
        </button>
      </div>

      <div className="space-y-1.5 py-1 border-b border-slate-800 pb-3">
        <div className="flex justify-between">
          <span className="font-medium text-slate-100">Camera Zoom Distance</span>
          <span className="font-mono tabular-nums text-blue-400">
            {settings.cameraDistance.toFixed(2)}x
          </span>
        </div>
        <input
          type="range"
          min={0.75}
          max={1.45}
          step={0.05}
          value={settings.cameraDistance}
          onChange={(e) => onChange({ ...settings, cameraDistance: Number(e.target.value) })}
          className="w-full accent-emerald-500"
        />
      </div>

      <div className="space-y-1.5 py-1 border-b border-slate-800 pb-3">
        <div className="flex justify-between">
          <span className="font-medium text-slate-100">Mouse Look / Orbit Sensitivity</span>
          <span className="font-mono tabular-nums text-blue-400">
            {settings.lookSensitivity.toFixed(1)}x
          </span>
        </div>
        <input
          type="range"
          min={0.5}
          max={2.0}
          step={0.1}
          value={settings.lookSensitivity}
          onChange={(e) => onChange({ ...settings, lookSensitivity: Number(e.target.value) })}
          className="w-full accent-emerald-500"
        />
      </div>

      <div className="flex items-center justify-between gap-4 py-1.5 border-b border-slate-800">
        <div className="min-w-0">
          <div className="font-medium text-slate-100 truncate">Transparent Building Cutaway</div>
          <div className="text-[11px] text-slate-400">
            Fade foreground buildings so character is never hidden
          </div>
        </div>
        <button
          type="button"
          onClick={() => onChange({ ...settings, buildingCutaway: !settings.buildingCutaway })}
          className={`px-3 py-1.5 rounded font-semibold whitespace-nowrap shrink-0 transition-colors ${
            settings.buildingCutaway
              ? 'bg-emerald-600 text-white'
              : 'bg-slate-800 text-slate-300'
          }`}
        >
          {settings.buildingCutaway ? 'On' : 'Off'}
        </button>
      </div>

      <div className="flex items-center justify-between gap-4 py-1.5 border-b border-slate-800">
        <div className="min-w-0">
          <div className="font-medium text-slate-100 truncate">Guided Objective Tracker</div>
          <div className="text-[11px] text-slate-400">
            Show step-by-step progression prompts in corner
          </div>
        </div>
        <button
          type="button"
          onClick={() => onChange({ ...settings, showObjectives: !settings.showObjectives })}
          className={`px-3 py-1.5 rounded font-semibold whitespace-nowrap shrink-0 transition-colors ${
            settings.showObjectives
              ? 'bg-emerald-600 text-white'
              : 'bg-slate-800 text-slate-300'
          }`}
        >
          {settings.showObjectives ? 'On' : 'Off'}
        </button>
      </div>

      <div className="flex items-center justify-between gap-3 py-1.5 flex-wrap">
        <div className="min-w-0">
          <div className="font-medium text-slate-100 truncate">Mobile Dual-Thumb Controls</div>
          <div className="text-[11px] text-slate-400">
            Virtual analog joystick &amp; touch interact pad
          </div>
        </div>
        <div className="flex items-center gap-1 p-0.5 rounded bg-[#0b0e14] border border-slate-800 shrink-0">
          {(
            [
              ['auto', 'Auto'],
              ['on', 'On'],
              ['off', 'Off'],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => onChange({ ...settings, touchControls: mode })}
              className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors ${
                settings.touchControls === mode
                  ? 'bg-[#345D9D] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="pt-2 flex justify-end">
        <button
          type="button"
          onClick={onReset}
          className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs"
        >
          Reset Defaults
        </button>
      </div>
    </div>
  );
};
