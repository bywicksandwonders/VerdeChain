import { DayPhase } from '../types/game';

export const DAY_DURATION_SECONDS = 90;

export interface ClockInfo {
  hour24: number;
  minute: number;
  formattedTime: string;
  formattedCompact: string;
  phase: DayPhase;
  phaseLabel: string;
  isNightShift: boolean;
  normalized24h: number; // 0 = midnight (00:00), 0.5 = noon (12:00)
}

/**
 * Maps dayProgress [0..100) to a 24-hour clock starting at 06:00 AM.
 */
export function getClockInfo(dayProgress: number): ClockInfo {
  const clamped = ((dayProgress % 100) + 100) % 100;
  const totalMinutes = Math.floor((clamped / 100) * 1440 + 360) % 1440;
  const hour24 = Math.floor(totalMinutes / 60);
  const minute = totalMinutes % 60;
  const ampm = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const mm = String(minute).padStart(2, '0');
  const formattedTime = `${String(hour12).padStart(2, '0')}:${mm} ${ampm}`;
  const formattedCompact = `${hour12}:${mm}${ampm.toLowerCase()}`;

  let phase: DayPhase = 'day';
  let phaseLabel = 'Day';
  if (hour24 >= 5 && hour24 < 8) {
    phase = 'dawn';
    phaseLabel = 'Dawn';
  } else if (hour24 >= 8 && hour24 < 18) {
    phase = 'day';
    phaseLabel = 'Day';
  } else if (hour24 >= 18 && hour24 < 21) {
    phase = 'dusk';
    phaseLabel = 'Dusk';
  } else {
    phase = 'night';
    phaseLabel = 'Night';
  }

  const isNightShift = hour24 >= 20 || hour24 < 5;
  const normalized24h = totalMinutes / 1440;

  return {
    hour24,
    minute,
    formattedTime,
    formattedCompact,
    phase,
    phaseLabel,
    isNightShift,
    normalized24h,
  };
}

export interface ShiftBonusInfo {
  preferredShift: 'day' | 'night';
  isOnShift: boolean;
  bonusMult: number;
  badgeLabel: string;
  windowLabel: string;
}

const NIGHT_BUYERS = new Set(['dist_vespera', 'dist_apex']);

export function getDistributorShiftInfo(
  distributorId: string,
  dayProgress: number
): ShiftBonusInfo {
  const clock = getClockInfo(dayProgress);
  const prefersNight = NIGHT_BUYERS.has(distributorId);
  const isOnShift = prefersNight ? clock.isNightShift : !clock.isNightShift;

  return {
    preferredShift: prefersNight ? 'night' : 'day',
    isOnShift,
    bonusMult: isOnShift ? 1.15 : 1.0,
    badgeLabel: prefersNight
      ? isOnShift
        ? 'Night Shift +15%'
        : 'Night Market (8 PM–5 AM)'
      : isOnShift
      ? 'Day Shift +15%'
      : 'Day Route (5 AM–8 PM)',
    windowLabel: prefersNight ? 'Peak 08:00 PM – 05:00 AM (+15% LTC)' : 'Peak 05:00 AM – 08:00 PM (+15% LTC)',
  };
}
