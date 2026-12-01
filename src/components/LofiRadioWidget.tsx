import React from 'react';
import { Pause, Play, Radio, SkipBack, SkipForward, VolumeX } from 'lucide-react';
import { LOFI_TRACKS } from '../audio/lofiRadio';

interface LofiRadioWidgetProps {
  enabled: boolean;
  playing: boolean;
  muted: boolean;
  trackIndex: number;
  onTogglePlay: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
}

export const LofiRadioWidget: React.FC<LofiRadioWidgetProps> = ({
  enabled,
  playing,
  muted,
  trackIndex,
  onTogglePlay,
  onPrevTrack,
  onNextTrack,
}) => {
  const track = LOFI_TRACKS[trackIndex % LOFI_TRACKS.length] || LOFI_TRACKS[0];
  const isActive = enabled && !muted;

  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-800 bg-[#10141c]/95 shadow-lg text-xs max-w-full">
      <Radio
        className={`w-3.5 h-3.5 shrink-0 ${
          isActive && playing ? 'text-emerald-400' : 'text-slate-500'
        }`}
      />
      <div className="min-w-0 w-[124px]">
        <div className="text-[11px] font-medium text-slate-100 truncate leading-tight">
          {track.title}
        </div>
        <div className="text-[10px] font-mono tabular-nums text-slate-400 leading-tight flex items-center gap-1 truncate">
          {muted ? (
            <>
              <VolumeX className="w-2.5 h-2.5 text-rose-400 shrink-0" />
              <span>Muted</span>
            </>
          ) : (
            <span className="truncate">
              Lofi · {track.bpm} BPM {!enabled ? '(Paused)' : playing ? '' : '· Tap'}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-0.5 pl-1 border-l border-slate-800">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onPrevTrack();
          }}
          className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-colors"
          title="Previous Lofi Track"
          aria-label="Previous Track"
        >
          <SkipBack className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onTogglePlay();
          }}
          className={`p-1 rounded transition-colors ${
            isActive
              ? 'text-emerald-400 hover:text-emerald-300 hover:bg-slate-800'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
          title={enabled ? 'Pause Lofi Radio' : 'Play Lofi Radio'}
          aria-label={enabled ? 'Pause Lofi Radio' : 'Play Lofi Radio'}
        >
          {enabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onNextTrack();
          }}
          className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-colors"
          title="Next Lofi Track"
          aria-label="Next Track"
        >
          <SkipForward className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
