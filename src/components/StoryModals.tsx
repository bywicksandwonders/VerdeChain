import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  BookOpen,
  Crosshair,
  HeartPulse,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { STORY_CHAPTERS, STORY_INTRO } from '../data/story';
import { GameState } from '../types/game';

interface StoryModalsProps {
  open: boolean;
  state: GameState;
  onDismissIntro: () => void;
  onDismissChapter: () => void;
  onOpenIntel: () => void;
  onDismissClinic: () => void;
}

const PS1_EASE = [0.16, 1, 0.3, 1] as const;

export const StoryModals: React.FC<StoryModalsProps> = ({
  open,
  state,
  onDismissIntro,
  onDismissChapter,
  onOpenIntel,
  onDismissClinic,
}) => {
  if (!open) return null;

  const showIntro = !state.story?.introSeen;
  const clinicNotice = state.story?.pendingClinicNotice ?? null;
  const unreadChapter =
    !showIntro && !clinicNotice && !state.raid.active && !state.isArrested && state.story?.unreadChapterId
      ? STORY_CHAPTERS.find((c) => c.id === state.story.unreadChapterId) || null
      : null;

  return (
    <>
      {/* Homecoming Intro Briefing */}
      <AnimatePresence>
        {showIntro && (
          <motion.div
            key="story-intro-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6"
          >
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.97 }}
              transition={{ duration: 0.22, ease: PS1_EASE }}
              className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto os-scroll rounded-2xl border border-slate-700 bg-[#10141c] shadow-2xl p-5 sm:p-6 space-y-4"
            >
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>{STORY_INTRO.kicker}</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-display font-bold text-white tracking-tight">
                  {STORY_INTRO.title}
                </h2>
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed font-medium">
                  {STORY_INTRO.lead}
                </p>
              </div>

              <div className="space-y-2.5 text-xs text-slate-300 leading-relaxed border-y border-slate-800 py-3.5">
                {STORY_INTRO.paragraphs.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {STORY_INTRO.pillars.map((pillar, idx) => (
                  <div
                    key={pillar.label}
                    className="p-3 rounded-lg border border-slate-800 bg-[#151a24] space-y-1"
                  >
                    <div
                      className={`text-xs font-semibold flex items-center gap-1.5 ${
                        idx === 0
                          ? 'text-emerald-400'
                          : idx === 1
                          ? 'text-rose-400'
                          : 'text-amber-400'
                      }`}
                    >
                      {idx === 0 ? (
                        <BookOpen className="w-3.5 h-3.5 shrink-0" />
                      ) : idx === 1 ? (
                        <Crosshair className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{pillar.label}</span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-snug">{pillar.detail}</p>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
                <span className="text-[11px] font-mono text-slate-400">
                  Compact 9mm holstered · Carry Bag 0/6 · 1.50 LTC ready
                </span>
                <button
                  type="button"
                  onClick={onDismissIntro}
                  className="min-h-[44px] px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  Hit Oak Street
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Clinic Emergency Extraction Notice (0 HP Rescue) */}
      <AnimatePresence>
        {clinicNotice && (
          <motion.div
            key="clinic-recovery-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-[2px] flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.97 }}
              transition={{ duration: 0.2, ease: PS1_EASE }}
              className="w-full max-w-md rounded-2xl border border-rose-700/80 bg-[#141016] shadow-2xl p-5 space-y-4"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-950/90 border border-rose-700/80 flex items-center justify-center shrink-0 text-rose-400">
                  <HeartPulse className="w-5 h-5" />
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-rose-400">
                    Emergency Extraction · 0 HP
                  </div>
                  <h3 className="text-lg font-display font-bold text-white leading-tight">
                    Stabilized at {clinicNotice.locationLabel}
                  </h3>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                Local paramedics pulled you off the pavement after a Hollow Veil ambush and patched
                you up outside Mercy Community Clinic—no police report filed.
              </p>

              <div className="p-3 rounded-lg border border-slate-800 bg-[#1a151d] space-y-1.5 text-xs font-mono tabular-nums">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Health Restored:</span>
                  <span className="text-emerald-400 font-semibold">
                    {state.playerHP}/{state.maxPlayerHP} HP
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Carry Bag Lost:</span>
                  <span className="text-rose-400 font-semibold">
                    {clinicNotice.lostBagItems > 0
                      ? `${clinicNotice.lostBagItems.toFixed(1)} units lost`
                      : 'Bag was empty'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Vault, Properties & LTC:</span>
                  <span className="text-emerald-300 font-semibold">100% Intact</span>
                </div>
              </div>

              <button
                type="button"
                onClick={onDismissClinic}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold transition-colors"
              >
                Step Back Outside
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Non-Blocking Milestone Chapter Banner */}
      <AnimatePresence>
        {unreadChapter && (
          <motion.div
            key={`chapter-banner-${unreadChapter.id}`}
            initial={{ opacity: 0, y: -18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -14, scale: 0.97 }}
            transition={{ duration: 0.22, ease: PS1_EASE }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-30 w-[92vw] max-w-lg rounded-xl border border-emerald-600/80 bg-[#0e1519]/95 shadow-2xl p-4 space-y-2.5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-400">
                  {unreadChapter.roman} Unlocked · District Story
                </div>
                <div className="text-sm font-display font-bold text-white leading-snug">
                  {unreadChapter.title}
                </div>
                <div className="text-[11px] text-slate-300">{unreadChapter.subtitle}</div>
              </div>
              <span className="px-2 py-0.5 rounded bg-rose-950/70 border border-rose-700/60 text-[10px] font-mono text-rose-300 whitespace-nowrap shrink-0 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" />
                Cult Alert
              </span>
            </div>

            <p className="text-[11px] text-slate-300 leading-relaxed">{unreadChapter.summary}</p>
            <div className="px-2.5 py-1.5 rounded border border-rose-900/60 bg-rose-950/30 text-[11px] text-rose-200 leading-snug">
              {unreadChapter.cultNote}
            </div>

            <div className="flex items-center justify-end gap-2 pt-0.5">
              <button
                type="button"
                onClick={onOpenIntel}
                className="min-h-[34px] px-3 py-1 rounded bg-[#345D9D] hover:bg-[#3f6eb8] text-white text-xs font-semibold transition-colors"
              >
                Read Dispatches
              </button>
              <button
                type="button"
                onClick={onDismissChapter}
                className="min-h-[34px] px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors"
              >
                Dismiss
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
