import React from 'react';
import { FastForward, MapPin, Volume2, VolumeX } from 'lucide-react';
import { STORY_FLYOVER_BEATS, STORY_FLYOVER_DURATION_SEC } from '../data/story';

interface IntroFlyoverOverlayProps {
  elapsedSec: number;
  totalSec: number;
  muted: boolean;
  hasVoiceAudio: boolean;
  onToggleMute: () => void;
  onSkip: () => void;
}

export const IntroFlyoverOverlay: React.FC<IntroFlyoverOverlayProps> = ({
  elapsedSec,
  totalSec,
  muted,
  hasVoiceAudio,
  onToggleMute,
  onSkip,
}) => {
  const safeTotal = Math.max(1, totalSec);
  const pct = Math.min(100, Math.max(0, (elapsedSec / safeTotal) * 100));
  const scaledSec = (pct / 100) * STORY_FLYOVER_DURATION_SEC;

  const beatIndex = Math.max(
    0,
    STORY_FLYOVER_BEATS.findIndex((b) => scaledSec >= b.startSec && scaledSec < b.endSec)
  );
  const currentBeat =
    scaledSec >= STORY_FLYOVER_DURATION_SEC
      ? STORY_FLYOVER_BEATS[STORY_FLYOVER_BEATS.length - 1]
      : STORY_FLYOVER_BEATS[beatIndex] || STORY_FLYOVER_BEATS[0];
  const displayBeatNum =
    scaledSec >= STORY_FLYOVER_DURATION_SEC ? STORY_FLYOVER_BEATS.length : beatIndex + 1;

  const formatSec = (s: number) => {
    const clamped = Math.max(0, Math.floor(s));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-40 pointer-events-none flex flex-col justify-between select-none">
      {/* Top Cinematic Scrim & Location Header */}
      <div className="bg-gradient-to-b from-[#0b0e14]/95 via-[#0b0e14]/70 to-transparent px-4 sm:px-8 pt-4 sm:pt-6 pb-8 flex items-center justify-between gap-3 pointer-events-auto">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="px-3 py-1.5 rounded-lg border border-emerald-500/40 bg-[#10141c] flex items-center gap-2 min-w-0 shadow-lg">
            <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="text-xs font-mono uppercase tracking-wider text-emerald-200 truncate">
              {currentBeat.location}
            </span>
          </div>
          <span className="hidden sm:inline-block text-[11px] font-mono tabular-nums text-slate-300 bg-[#10141c] border border-slate-800 px-2.5 py-1.5 rounded-lg">
            {formatSec(elapsedSec)} / {formatSec(safeTotal)}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hasVoiceAudio && (
            <button
              type="button"
              onClick={onToggleMute}
              className="min-h-[44px] min-w-[44px] px-3 rounded-lg border border-slate-700 bg-[#10141c] hover:bg-slate-800 text-slate-200 flex items-center justify-center transition-colors"
              title={muted ? 'Unmute Voiceover' : 'Mute Voiceover'}
              aria-label={muted ? 'Unmute Voiceover' : 'Mute Voiceover'}
            >
              {muted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            </button>
          )}
          <button
            type="button"
            onClick={onSkip}
            className="min-h-[44px] px-4 py-2 rounded-lg border border-emerald-500/60 bg-emerald-700 hover:bg-emerald-600 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 shadow-lg transition-colors whitespace-nowrap"
          >
            <span>Skip Intro</span>
            <FastForward className="w-4 h-4 shrink-0" />
          </button>
        </div>
      </div>

      {/* Bottom Cinematic Lower-Third Subtitle Bar */}
      <div className="bg-gradient-to-t from-[#0b0e14] via-[#0b0e14]/90 to-transparent px-4 sm:px-8 pt-10 pb-5 sm:pb-8 flex flex-col items-center pointer-events-auto">
        <div className="w-full max-w-3xl rounded-xl border border-slate-800 bg-[#10141c]/95 px-4 sm:px-6 py-3.5 sm:py-4 shadow-2xl space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-wider text-amber-300">
            <span>Oak &amp; 4th District · Part {displayBeatNum}/{STORY_FLYOVER_BEATS.length}</span>
            <span className="text-slate-400 tabular-nums sm:hidden">
              {formatSec(elapsedSec)} / {formatSec(safeTotal)}
            </span>
          </div>
          <p className="text-sm sm:text-base text-slate-100 font-medium leading-relaxed">
            &ldquo;{currentBeat.line}&rdquo;
          </p>
          <div className="h-1 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-emerald-400 transition-[width] duration-150"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
