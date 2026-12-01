export type RadioGenre = 'jazzhop' | 'synthwave' | 'funk' | 'dub' | 'acoustic';

export const RADIO_GENRE_LABELS: Record<RadioGenre, string> = {
  jazzhop: 'Jazz-Hop',
  synthwave: 'Synthwave',
  funk: 'G-Funk',
  dub: 'Dub Reggae',
  acoustic: 'Acoustic',
};

export interface LofiTrackDef {
  id: string;
  title: string;
  artist: string;
  genre: RadioGenre;
  genreLabel: string;
  bpm: number;
  swing: number;
  chordsA: number[][]; // 4-bar MIDI chord voicings (Section A)
  chordsB: number[][]; // 4-bar contrasting bridge/turnaround voicings (Section B)
  bassA: number[];
  bassB: number[];
  melodyPool: number[];
  ambientBedFreq: number;
}

export const LOFI_TRACKS: LofiTrackDef[] = [
  {
    id: 'late_night_hydro',
    title: 'Late Night Hydro',
    artist: 'Basement Tape #01',
    genre: 'jazzhop',
    genreLabel: 'Jazz-Hop',
    bpm: 72,
    swing: 0.13,
    chordsA: [
      [53, 57, 60, 64], // Fmaj7
      [52, 55, 59, 62], // Em7
      [50, 53, 57, 60], // Dm7
      [48, 52, 55, 59], // Cmaj7
    ],
    chordsB: [
      [50, 53, 57, 60, 64], // Dm9
      [55, 59, 62, 65], // G13
      [52, 55, 59, 64], // Em7add11
      [45, 52, 55, 60], // Am7
    ],
    bassA: [41, 40, 38, 36],
    bassB: [38, 43, 40, 45],
    melodyPool: [69, 71, 72, 74, 76, 79, 81],
    ambientBedFreq: 174.6,
  },
  {
    id: 'chrome_boulevard',
    title: 'Chrome Boulevard',
    artist: 'Outrun 1986',
    genre: 'synthwave',
    genreLabel: 'Synthwave',
    bpm: 94,
    swing: 0.0,
    chordsA: [
      [57, 60, 64, 69], // Am
      [53, 57, 60, 65], // F
      [48, 52, 55, 60], // C
      [55, 59, 62, 67], // G
    ],
    chordsB: [
      [50, 53, 57, 60], // Dm7
      [53, 57, 60, 64], // Fmaj7
      [57, 60, 64, 67], // Am7
      [52, 56, 59, 64], // E
    ],
    bassA: [33, 41, 36, 43],
    bassB: [38, 41, 33, 40],
    melodyPool: [69, 72, 74, 76, 79, 81, 84],
    ambientBedFreq: 110.0,
  },
  {
    id: 'westside_stride',
    title: 'Westside Stride',
    artist: 'Los Santos Wax',
    genre: 'funk',
    genreLabel: 'G-Funk',
    bpm: 96,
    swing: 0.08,
    chordsA: [
      [55, 58, 62, 65], // Gm7
      [48, 52, 55, 58], // C9
      [53, 57, 60, 63], // F7
      [50, 53, 57, 60], // Dm7
    ],
    chordsB: [
      [51, 55, 58, 62], // Ebmaj7
      [50, 53, 57, 60], // Dm7
      [48, 51, 55, 58], // Cm7
      [50, 54, 57, 60], // D7
    ],
    bassA: [43, 36, 41, 38],
    bassB: [39, 38, 36, 38],
    melodyPool: [67, 70, 72, 74, 75, 79, 82],
    ambientBedFreq: 196.0,
  },
  {
    id: 'concrete_echo_dub',
    title: 'Concrete Echo Dub',
    artist: 'King Tubby Alley',
    genre: 'dub',
    genreLabel: 'Dub Reggae',
    bpm: 76,
    swing: 0.05,
    chordsA: [
      [57, 60, 64], // Am
      [57, 60, 64], // Am
      [50, 53, 57], // Dm
      [52, 55, 59], // Em
    ],
    chordsB: [
      [53, 57, 60], // F
      [52, 55, 59], // Em
      [50, 53, 57], // Dm
      [52, 56, 59], // E
    ],
    bassA: [45, 45, 38, 40],
    bassB: [41, 40, 38, 40],
    melodyPool: [69, 72, 74, 76, 79, 81],
    ambientBedFreq: 110.0,
  },
  {
    id: 'southside_porch',
    title: 'Southside Porch',
    artist: 'Cedar & Steel',
    genre: 'acoustic',
    genreLabel: 'Acoustic',
    bpm: 82,
    swing: 0.04,
    chordsA: [
      [48, 52, 55, 60, 64], // C
      [55, 59, 62, 67, 71], // G
      [57, 60, 64, 69, 72], // Am
      [53, 57, 60, 65, 69], // F
    ],
    chordsB: [
      [50, 53, 57, 62, 65], // Dm
      [57, 60, 64, 69, 72], // Am
      [53, 57, 60, 65, 69], // F
      [55, 59, 62, 67, 71], // G
    ],
    bassA: [36, 43, 45, 41],
    bassB: [38, 45, 41, 43],
    melodyPool: [67, 69, 71, 72, 74, 76, 79],
    ambientBedFreq: 130.8,
  },
  {
    id: 'velvet_basement',
    title: 'Velvet Basement',
    artist: 'SPV Beats',
    genre: 'jazzhop',
    genreLabel: 'Jazz-Hop',
    bpm: 68,
    swing: 0.14,
    chordsA: [
      [57, 60, 64, 67, 71], // Am9
      [53, 57, 60, 64], // Fmaj7
      [50, 53, 57, 60, 64], // Dm9
      [52, 56, 59, 62], // E7
    ],
    chordsB: [
      [48, 52, 55, 59, 62], // Cmaj9
      [55, 59, 62, 66], // Gmaj7
      [53, 57, 60, 64], // Fmaj7
      [52, 56, 59, 64], // E7sus4
    ],
    bassA: [45, 41, 38, 40],
    bassB: [36, 43, 41, 40],
    melodyPool: [69, 72, 74, 76, 79, 81, 83],
    ambientBedFreq: 220.0,
  },
  {
    id: 'neon_overpass',
    title: "Neon Overpass '84",
    artist: 'Laser Dusk',
    genre: 'synthwave',
    genreLabel: 'Synthwave',
    bpm: 98,
    swing: 0.0,
    chordsA: [
      [50, 53, 57, 62], // Dm
      [58, 62, 65, 70], // Bb
      [48, 52, 55, 60], // C
      [57, 60, 64, 69], // Am
    ],
    chordsB: [
      [55, 58, 62, 67], // Gm
      [50, 53, 57, 62], // Dm
      [58, 62, 65, 70], // Bb
      [57, 61, 64, 69], // A
    ],
    bassA: [38, 46, 36, 45],
    bassB: [43, 38, 46, 45],
    melodyPool: [69, 70, 72, 74, 77, 79, 81],
    ambientBedFreq: 146.8,
  },
  {
    id: 'velvet_slap_88',
    title: 'Velvet Slap 88',
    artist: 'Crenshaw Brass',
    genre: 'funk',
    genreLabel: 'G-Funk',
    bpm: 100,
    swing: 0.07,
    chordsA: [
      [52, 55, 59, 62], // Em7
      [57, 61, 64, 67], // A13
      [50, 54, 57, 61], // Dmaj7
      [59, 62, 66, 69], // Bm7
    ],
    chordsB: [
      [48, 52, 55, 59], // Cmaj7
      [59, 62, 66, 69], // Bm7
      [57, 60, 64, 67], // Am7
      [59, 63, 66, 69], // B7
    ],
    bassA: [40, 45, 38, 47],
    bassB: [36, 47, 45, 47],
    melodyPool: [71, 74, 76, 78, 79, 83, 86],
    ambientBedFreq: 164.8,
  },
  {
    id: 'harbor_skank',
    title: 'Harbor Skank',
    artist: 'Dockside Sound',
    genre: 'dub',
    genreLabel: 'Dub Reggae',
    bpm: 78,
    swing: 0.06,
    chordsA: [
      [48, 51, 55], // Cm
      [55, 58, 62], // Gm
      [56, 60, 63], // Ab
      [55, 58, 62], // Gm
    ],
    chordsB: [
      [53, 56, 60], // Fm
      [48, 51, 55], // Cm
      [56, 60, 63], // Ab
      [55, 59, 62], // G
    ],
    bassA: [36, 43, 44, 43],
    bassB: [41, 36, 44, 43],
    melodyPool: [67, 70, 72, 74, 75, 79],
    ambientBedFreq: 130.8,
  },
  {
    id: 'cedar_alley_strum',
    title: 'Cedar Alley Strum',
    artist: 'Hollowbody Duo',
    genre: 'acoustic',
    genreLabel: 'Acoustic',
    bpm: 86,
    swing: 0.05,
    chordsA: [
      [55, 59, 62, 67, 71], // G
      [50, 54, 57, 62, 66], // D
      [52, 55, 59, 64, 67], // Em
      [48, 52, 55, 60, 64], // C
    ],
    chordsB: [
      [57, 60, 64, 69, 72], // Am
      [52, 55, 59, 64, 67], // Em
      [48, 52, 55, 60, 64], // C
      [50, 54, 57, 62, 66], // D
    ],
    bassA: [43, 38, 40, 36],
    bassB: [45, 40, 36, 38],
    melodyPool: [67, 69, 71, 74, 76, 78, 79],
    ambientBedFreq: 196.0,
  },
  {
    id: 'blockchain_drizzle',
    title: 'Blockchain Drizzle',
    artist: 'Electrum Dust',
    genre: 'jazzhop',
    genreLabel: 'Jazz-Hop',
    bpm: 74,
    swing: 0.12,
    chordsA: [
      [51, 55, 58, 62], // Ebmaj7
      [48, 51, 55, 58, 62], // Cm9
      [56, 60, 63, 67], // Abmaj7
      [58, 62, 65, 67], // Bb6
    ],
    chordsB: [
      [53, 56, 60, 63], // Fm7
      [58, 62, 65, 68], // Bb9
      [55, 58, 62, 65], // Gm7
      [48, 55, 58, 62], // Cm9
    ],
    bassA: [39, 36, 44, 46],
    bassB: [41, 46, 43, 36],
    melodyPool: [67, 70, 72, 74, 75, 79, 82],
    ambientBedFreq: 155.6,
  },
  {
    id: 'midnight_ledger',
    title: 'Midnight Ledger',
    artist: 'Harbor Tape #04',
    genre: 'jazzhop',
    genreLabel: 'Jazz-Hop',
    bpm: 76,
    swing: 0.12,
    chordsA: [
      [49, 53, 56, 60], // Dbmaj7
      [54, 58, 61, 65], // Gbmaj7
      [51, 54, 58, 61], // Ebm7
      [56, 60, 63, 66], // Ab7
    ],
    chordsB: [
      [58, 61, 65, 68], // Bbm7
      [51, 54, 58, 61], // Ebm7
      [56, 60, 63, 68], // Ab13
      [49, 56, 60, 65], // Dbmaj9
    ],
    bassA: [37, 42, 39, 44],
    bassB: [46, 39, 44, 37],
    melodyPool: [68, 70, 73, 75, 77, 80, 82],
    ambientBedFreq: 138.6,
  },
];

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class LofiRadioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private echoSend: GainNode | null = null;
  private crackleBuffer: AudioBuffer | null = null;
  private crackleSource: AudioBufferSourceNode | null = null;
  private crackleGain: GainNode | null = null;
  private rainBedSource: AudioBufferSourceNode | null = null;

  private timerId: number | null = null;
  private step = 0; // 128-step (16-bar) evolving form
  private barsPlayedInTrack = 0;
  private unlocked = false;
  private dropoutBar = false;
  private lastPhraseStep = -99;
  private phraseInterval = 0;
  private arpStep = 0;

  public enabled = true;
  public muted = false;
  public volume = 0.45;
  public trackIndex = 0;
  public autoMix = true;

  private onAutoAdvanceTrack: ((nextIdx: number) => void) | null = null;
  private listeners = new Set<() => void>();

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  public setAutoAdvanceCallback(cb: ((nextIdx: number) => void) | null) {
    this.onAutoAdvanceTrack = cb;
  }

  private emit() {
    this.listeners.forEach((fn) => fn());
  }

  public getCurrentTrack(): LofiTrackDef {
    return LOFI_TRACKS[((this.trackIndex % LOFI_TRACKS.length) + LOFI_TRACKS.length) % LOFI_TRACKS.length];
  }

  private ensureGraph(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.effectiveGain();
      this.masterGain.connect(this.ctx.destination);

      // Tape-echo delay bus for Dub & Synthwave richness
      const delay = this.ctx.createDelay(1.0);
      delay.delayTime.value = 0.31;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 1850;
      const feedback = this.ctx.createGain();
      feedback.gain.value = 0.36;
      const wetGain = this.ctx.createGain();
      wetGain.gain.value = 0.42;

      this.echoSend = this.ctx.createGain();
      this.echoSend.gain.value = 1.0;
      this.echoSend.connect(delay);
      delay.connect(delayFilter);
      delayFilter.connect(feedback);
      feedback.connect(delay);
      delayFilter.connect(wetGain);
      wetGain.connect(this.masterGain);

      this.buildCrackleBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private buildCrackleBuffer() {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 3;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const r = Math.random();
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.03 * white) / 1.03;
      const pop = r < 0.0018 ? (Math.random() * 2 - 1) * 0.36 : 0;
      data[i] = lastOut * 0.65 + white * 0.018 + pop;
    }
    this.crackleBuffer = buf;
  }

  private startCrackle() {
    if (!this.ctx || !this.masterGain || !this.crackleBuffer || this.crackleSource) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.crackleBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400;
    filter.Q.value = 0.6;

    const gain = this.ctx.createGain();
    gain.gain.value = this.getCurrentTrack().genre === 'jazzhop' ? 0.05 : 0.014;
    this.crackleGain = gain;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start();
    this.crackleSource = src;

    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = this.crackleBuffer;
    rainSrc.loop = true;
    rainSrc.playbackRate.value = 0.55;

    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'lowpass';
    rainFilter.frequency.value = 420;

    const rainGain = this.ctx.createGain();
    rainGain.gain.value = 0.032;

    rainSrc.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(this.masterGain);
    rainSrc.start();
    this.rainBedSource = rainSrc;
  }

  private syncGenreNoiseFloor() {
    if (this.crackleGain && this.ctx) {
      const genre = this.getCurrentTrack().genre;
      const target = genre === 'jazzhop' ? 0.05 : genre === 'dub' ? 0.025 : 0.012;
      this.crackleGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
    }
  }

  private stopCrackle() {
    if (this.crackleSource) {
      try {
        this.crackleSource.stop();
        this.crackleSource.disconnect();
      } catch {
        // ignore
      }
      this.crackleSource = null;
      this.crackleGain = null;
    }
    if (this.rainBedSource) {
      try {
        this.rainBedSource.stop();
        this.rainBedSource.disconnect();
      } catch {
        // ignore
      }
      this.rainBedSource = null;
    }
  }

  private effectiveGain(): number {
    if (!this.enabled || this.muted || this.volume <= 0.01) return 0;
    return this.volume * 0.55;
  }

  private syncMasterGain() {
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.effectiveGain(), this.ctx.currentTime, 0.08);
    }
  }

  public unlock() {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    this.unlocked = true;
    const ctx = this.ensureGraph();
    if (ctx && this.enabled && !this.muted) {
      this.startLoop();
    }
  }

  public applySettings(opts: {
    enabled: boolean;
    muted: boolean;
    volume: number;
    trackIndex: number;
    autoMix?: boolean;
  }) {
    const nextIdx = ((opts.trackIndex % LOFI_TRACKS.length) + LOFI_TRACKS.length) % LOFI_TRACKS.length;
    if (nextIdx !== this.trackIndex) {
      this.trackIndex = nextIdx;
      this.step = 0;
      this.barsPlayedInTrack = 0;
    }
    this.enabled = opts.enabled;
    this.muted = opts.muted;
    this.volume = opts.volume;
    if (opts.autoMix !== undefined) {
      this.autoMix = opts.autoMix;
    }

    if (this.unlocked) {
      this.ensureGraph();
      this.syncMasterGain();
      this.syncGenreNoiseFloor();
      if (this.enabled && !this.muted && this.volume > 0.01) {
        this.startLoop();
      } else {
        this.stopLoop();
      }
    }
    this.emit();
  }

  public togglePlay() {
    this.unlocked = true;
    this.enabled = !this.enabled;
    this.ensureGraph();
    this.syncMasterGain();
    if (this.enabled && !this.muted) {
      this.startLoop();
    } else {
      this.stopLoop();
    }
    this.emit();
  }

  public nextTrack() {
    this.unlocked = true;
    this.trackIndex = (this.trackIndex + 1) % LOFI_TRACKS.length;
    this.step = 0;
    this.barsPlayedInTrack = 0;
    this.enabled = true;
    this.ensureGraph();
    this.syncMasterGain();
    this.syncGenreNoiseFloor();
    if (!this.muted) this.startLoop();
    this.emit();
  }

  public prevTrack() {
    this.unlocked = true;
    this.trackIndex = (this.trackIndex - 1 + LOFI_TRACKS.length) % LOFI_TRACKS.length;
    this.step = 0;
    this.barsPlayedInTrack = 0;
    this.enabled = true;
    this.ensureGraph();
    this.syncMasterGain();
    this.syncGenreNoiseFloor();
    if (!this.muted) this.startLoop();
    this.emit();
  }

  public isPlaying(): boolean {
    return this.timerId !== null;
  }

  private pickNextAutoMixIndex(): number {
    const curGenre = this.getCurrentTrack().genre;
    const diffGenreIndices = LOFI_TRACKS
      .map((t, idx) => ({ t, idx }))
      .filter(({ t, idx }) => idx !== this.trackIndex && t.genre !== curGenre);
    if (diffGenreIndices.length > 0) {
      return diffGenreIndices[Math.floor(Math.random() * diffGenreIndices.length)].idx;
    }
    return (this.trackIndex + 1) % LOFI_TRACKS.length;
  }

  private startLoop() {
    if (this.timerId !== null) return;
    const ctx = this.ensureGraph();
    if (!ctx) return;
    this.startCrackle();

    const tickStep = () => {
      if (!this.enabled || this.muted || this.volume <= 0.01) {
        this.stopLoop();
        return;
      }

      if (this.step % 8 === 0) {
        if (this.barsPlayedInTrack >= 32 && this.autoMix) {
          const nextIdx = this.pickNextAutoMixIndex();
          this.trackIndex = nextIdx;
          this.step = 0;
          this.barsPlayedInTrack = 0;
          this.syncGenreNoiseFloor();
          this.onAutoAdvanceTrack?.(nextIdx);
          this.emit();
        }
        this.barsPlayedInTrack += 1;
      }

      const track = this.getCurrentTrack();
      this.scheduleStep(track, this.step);
      this.step = (this.step + 1) % 128;

      const eighthMs = (60 / track.bpm / 2) * 1000;
      const sw = track.swing;
      const swingMs = this.step % 2 === 1 ? eighthMs * (1 + sw) : eighthMs * (1 - sw);
      this.timerId = window.setTimeout(tickStep, swingMs);
    };

    tickStep();
  }

  private stopLoop() {
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
    this.stopCrackle();
  }

  private scheduleStep(track: LofiTrackDef, step: number) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const barTotal = Math.floor(step / 8); // 0..15 across 16 bars
    const section = Math.floor(barTotal / 4); // 0=A, 1=A', 2=B, 3=A''
    const barInSec = barTotal % 4;
    const beatInBar = step % 8;
    const eighthSec = 60 / track.bpm / 2;

    const useSectionB = section === 2;
    const baseChord = (useSectionB ? track.chordsB : track.chordsA)[barInSec];
    const baseBass = (useSectionB ? track.bassB : track.bassA)[barInSec];

    const chord =
      section === 1
        ? baseChord.map((n, idx) => (idx === 0 ? n + 12 : n))
        : section === 3
        ? baseChord.map((n, idx) => (idx === baseChord.length - 1 ? n - 12 : n))
        : baseChord;

    if (beatInBar === 0) {
      if (barTotal === 8 || barTotal === 12) {
        this.dropoutBar = Math.random() < (track.genre === 'jazzhop' ? 0.45 : 0.25);
      } else if (barTotal === 0 || barTotal === 4 || barTotal === 10 || barTotal === 14) {
        this.dropoutBar = false;
      }
    }

    if (track.genre === 'synthwave') {
      this.scheduleSynthwaveStep(track, chord, baseBass, section, barInSec, beatInBar, step, now, eighthSec);
      return;
    }
    if (track.genre === 'funk') {
      this.scheduleFunkStep(track, chord, baseBass, section, barInSec, beatInBar, step, now, eighthSec);
      return;
    }
    if (track.genre === 'dub') {
      this.scheduleDubStep(track, chord, baseBass, section, barInSec, beatInBar, step, now, eighthSec);
      return;
    }
    if (track.genre === 'acoustic') {
      this.scheduleAcousticStep(track, chord, baseBass, section, barInSec, beatInBar, step, now, eighthSec);
      return;
    }

    // Default: Dusty Jazz-Hop
    const filterCeiling = 960 + Math.sin(step * 0.14) * 280 + (section === 2 ? 220 : 0);
    if (beatInBar === 0) {
      this.playChord(chord, now, eighthSec * 6.9, section === 2 ? 0.088 : 0.078, filterCeiling);
      this.playBass(baseBass, now, eighthSec * 4.6, 0.135);
      if (barInSec === 0) {
        this.playPadSwell(baseChord[0] - 12, now, eighthSec * 15, 0.032);
      }
    } else if (beatInBar === 5 && (section !== 1 || barInSec % 2 === 1)) {
      this.playChord(chord, now, eighthSec * 2.2, 0.04, filterCeiling * 0.85);
    }

    if (beatInBar === 6 && barInSec % 2 === 1) {
      const walkNote = baseBass + (Math.random() < 0.5 ? 7 : 5);
      this.playBass(walkNote, now, eighthSec * 1.7, 0.095);
    }

    if (beatInBar === 1 || beatInBar === 2 || beatInBar === 4 || beatInBar === 6 || beatInBar === 7) {
      const melodyChance = this.dropoutBar ? 0.65 : section === 2 ? 0.55 : 0.42;
      if (Math.random() < melodyChance && step - this.lastPhraseStep >= 2) {
        this.lastPhraseStep = step;
        const pool = track.melodyPool;
        const idx = (this.phraseInterval + (beatInBar % 3)) % pool.length;
        this.phraseInterval = (this.phraseInterval + 1 + Math.floor(Math.random() * 2)) % pool.length;
        const note = pool[idx] + (section === 3 && Math.random() < 0.3 ? 12 : 0);
        const isBell = section === 2 && beatInBar === 4;
        this.playMelodicNote(note, now, eighthSec * (isBell ? 2.8 : 1.7), isBell ? 0.038 : 0.046, isBell);
      }
    }

    if (!this.dropoutBar) {
      const isTurnaroundBar = barInSec === 3;
      const kickPattern =
        section === 2
          ? beatInBar === 0 || beatInBar === 3 || beatInBar === 4
          : beatInBar === 0 || beatInBar === 3 || (beatInBar === 5 && barInSec % 2 === 1);
      if (kickPattern) this.playKick(now, beatInBar === 0 ? 0.23 : 0.14);
      if (beatInBar === 2 || beatInBar === 6) this.playSnare(now, 0.082);
      else if (isTurnaroundBar && beatInBar === 7 && Math.random() < 0.65) this.playSnare(now, 0.042);
      const hatAmp = beatInBar === 0 ? 0.03 : beatInBar % 2 === 0 ? 0.025 : 0.015;
      this.playHat(now, hatAmp, isTurnaroundBar && beatInBar === 7);
    } else if (beatInBar % 2 === 0) {
      this.playHat(now, 0.012, false);
    }
  }

  private scheduleSynthwaveStep(
    track: LofiTrackDef,
    chord: number[],
    baseBass: number,
    section: number,
    barInSec: number,
    beatInBar: number,
    step: number,
    now: number,
    eighthSec: number
  ) {
    // Driving 8th-note analog saw bass pulse
    const bassNote = beatInBar % 4 === 3 && barInSec % 2 === 1 ? baseBass + 12 : baseBass;
    this.playSawBass(bassNote, now, eighthSec * 0.85, beatInBar % 2 === 0 ? 0.11 : 0.075);

    if (beatInBar === 0) {
      const sweep = 1350 + Math.sin(step * 0.12) * 350;
      this.playSynthPadChord(chord, now, eighthSec * 7.6, 0.068, sweep);
    }

    // Neon 8th-note arpeggio
    if (!this.dropoutBar || beatInBar % 2 === 0) {
      const arpNote = chord[this.arpStep % chord.length] + (section >= 2 ? 12 : 0);
      this.arpStep = (this.arpStep + 1) % chord.length;
      this.playPluck(arpNote, now, eighthSec * 1.1, section === 2 ? 0.048 : 0.038, 0.35);
    }

    // Hero synthwave lead phrase on B/A'' sections
    if (section >= 1 && (beatInBar === 0 || beatInBar === 3 || beatInBar === 6)) {
      if (Math.random() < 0.58 && step - this.lastPhraseStep >= 2) {
        this.lastPhraseStep = step;
        const pool = track.melodyPool;
        const note = pool[(this.phraseInterval + barInSec) % pool.length];
        this.phraseInterval = (this.phraseInterval + 1) % pool.length;
        this.playMelodicNote(note, now, eighthSec * 2.4, 0.042, true, 0.45);
      }
    }

    // Four-on-the-floor 80s kick + gated snare on 2 & 4
    if (!this.dropoutBar) {
      if (beatInBar % 2 === 0) this.playKick(now, beatInBar === 0 ? 0.24 : 0.18);
      if (beatInBar === 2 || beatInBar === 6) this.playSnare(now, 0.105, 1650);
      this.playHat(now, beatInBar % 2 === 1 ? 0.026 : 0.012, beatInBar === 7);
    }
  }

  private scheduleFunkStep(
    track: LofiTrackDef,
    chord: number[],
    baseBass: number,
    section: number,
    barInSec: number,
    beatInBar: number,
    step: number,
    now: number,
    eighthSec: number
  ) {
    // Syncopated electric funk clav/keys stabs
    if (beatInBar === 0 || beatInBar === 3 || (beatInBar === 6 && barInSec % 2 === 0)) {
      this.playChord(chord, now, eighthSec * 1.8, 0.072, 1650);
    }
    // Bouncy slap octave bass groove
    if (beatInBar === 0) {
      this.playSawBass(baseBass, now, eighthSec * 1.6, 0.13);
    } else if (beatInBar === 3) {
      this.playSawBass(baseBass + 12, now, eighthSec * 0.9, 0.095);
    } else if (beatInBar === 5) {
      this.playBass(baseBass + 7, now, eighthSec * 1.1, 0.11);
    } else if (beatInBar === 7 && barInSec === 3) {
      this.playBass(baseBass + 10, now, eighthSec * 0.8, 0.09);
    }

    // G-Funk high sine whistle lead
    if (section >= 1 && (beatInBar === 1 || beatInBar === 4 || beatInBar === 6)) {
      if (Math.random() < 0.6 && step - this.lastPhraseStep >= 2) {
        this.lastPhraseStep = step;
        const pool = track.melodyPool;
        const idx = (this.phraseInterval + beatInBar) % pool.length;
        this.phraseInterval = (this.phraseInterval + 1) % pool.length;
        this.playWhistle(pool[idx] + 12, now, eighthSec * 2.2, 0.036);
      }
    }

    if (!this.dropoutBar) {
      if (beatInBar === 0 || beatInBar === 3 || beatInBar === 4) {
        this.playKick(now, beatInBar === 0 ? 0.24 : 0.16);
      }
      if (beatInBar === 2 || beatInBar === 6) {
        this.playSnare(now, 0.092, 1450);
      }
      this.playHat(now, beatInBar % 2 === 0 ? 0.028 : 0.018, beatInBar === 6 && barInSec === 3);
    }
  }

  private scheduleDubStep(
    track: LofiTrackDef,
    chord: number[],
    baseBass: number,
    section: number,
    barInSec: number,
    beatInBar: number,
    step: number,
    now: number,
    eighthSec: number
  ) {
    // Classic off-beat dub reggae skank fed into tape echo!
    if (beatInBar === 1 || beatInBar === 3 || beatInBar === 5 || beatInBar === 7) {
      if (beatInBar !== 7 || barInSec % 2 === 1) {
        this.playPluckChord(chord, now, eighthSec * 0.55, 0.068, 0.72);
      }
    }

    // Heavy sub-bass dub drop
    if (beatInBar === 0) {
      this.playBass(baseBass, now, eighthSec * 2.4, 0.185);
    } else if (beatInBar === 4 || (beatInBar === 6 && barInSec % 2 === 0)) {
      this.playBass(baseBass + (beatInBar === 6 ? 7 : 0), now, eighthSec * 1.6, 0.145);
    }

    // Echoed dub melodica / horn calls
    if (beatInBar === 0 || beatInBar === 3 || beatInBar === 5) {
      if (Math.random() < (section === 2 ? 0.58 : 0.36) && step - this.lastPhraseStep >= 3) {
        this.lastPhraseStep = step;
        const pool = track.melodyPool;
        const note = pool[(this.phraseInterval + barInSec) % pool.length];
        this.phraseInterval = (this.phraseInterval + 2) % pool.length;
        this.playMelodicNote(note, now, eighthSec * 1.4, 0.044, false, 0.78);
      }
    }

    // One-drop drum groove (kick + echoing rimshot on beat 3 / step 4)
    if (!this.dropoutBar) {
      if (beatInBar === 4 || (beatInBar === 0 && section === 2)) {
        this.playKick(now, 0.25);
      }
      if (beatInBar === 4 || (beatInBar === 2 && barInSec === 3)) {
        this.playSnare(now, 0.088, 1750, 0.55);
      }
      this.playHat(now, beatInBar % 2 === 1 ? 0.026 : 0.014, beatInBar === 5 && barInSec === 3);
    }
  }

  private scheduleAcousticStep(
    track: LofiTrackDef,
    chord: number[],
    baseBass: number,
    section: number,
    barInSec: number,
    beatInBar: number,
    step: number,
    now: number,
    eighthSec: number
  ) {
    // Fingerpicked acoustic chord pattern across all 8 steps
    const pattern = [0, 2, 1, 3, 2, 1, 3, 2];
    const note = chord[pattern[beatInBar] % chord.length];
    const amp = beatInBar === 0 ? 0.062 : beatInBar % 2 === 0 ? 0.048 : 0.036;
    this.playAcousticPluck(note, now, eighthSec * 2.1, amp);

    // Warm upright bass root & fifth
    if (beatInBar === 0) {
      this.playBass(baseBass, now, eighthSec * 3.5, 0.125);
    } else if (beatInBar === 4) {
      this.playBass(baseBass + 7, now, eighthSec * 2.4, 0.095);
    }

    // Gentle melody pick
    if (section >= 1 && (beatInBar === 1 || beatInBar === 4 || beatInBar === 6)) {
      if (Math.random() < 0.48 && step - this.lastPhraseStep >= 2) {
        this.lastPhraseStep = step;
        const pool = track.melodyPool;
        const mNote = pool[(this.phraseInterval + beatInBar) % pool.length];
        this.phraseInterval = (this.phraseInterval + 1) % pool.length;
        this.playAcousticPluck(mNote, now, eighthSec * 2.2, 0.045);
      }
    }

    // Light brushed shaker & soft thumb kick
    if (!this.dropoutBar) {
      if (beatInBar === 0 || (beatInBar === 5 && barInSec % 2 === 1)) {
        this.playKick(now, 0.14);
      }
      if (beatInBar === 2 || beatInBar === 6) {
        this.playHat(now, 0.022, true);
      } else {
        this.playHat(now, 0.01, false);
      }
    }
  }

  private playChord(notes: number[], when: number, dur: number, amp: number, filterStart = 1150) {
    if (!this.ctx || !this.masterGain) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterStart, when);
    filter.frequency.exponentialRampToValueAtTime(Math.max(420, filterStart * 0.45), when + dur);

    const chordGain = this.ctx.createGain();
    chordGain.gain.setValueAtTime(0.0001, when);
    chordGain.gain.linearRampToValueAtTime(amp, when + 0.04);
    chordGain.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    filter.connect(chordGain);
    chordGain.connect(this.masterGain);

    const tapeDrift = (Math.random() - 0.5) * 4;
    notes.forEach((midi, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(midiToHz(midi), when + idx * 0.014);
      osc.detune.value = (idx - 1.5) * 3.8 + tapeDrift;
      osc.connect(filter);
      osc.start(when + idx * 0.014);
      osc.stop(when + dur + 0.06);
    });
  }

  private playSynthPadChord(notes: number[], when: number, dur: number, amp: number, filterPeak = 1500) {
    if (!this.ctx || !this.masterGain) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(480, when);
    filter.frequency.linearRampToValueAtTime(filterPeak, when + dur * 0.35);
    filter.frequency.exponentialRampToValueAtTime(520, when + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(amp, when + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    filter.connect(gain);
    gain.connect(this.masterGain);

    notes.forEach((midi, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(midiToHz(midi), when);
      osc.detune.value = (idx - 1.5) * 8;
      osc.connect(filter);
      osc.start(when);
      osc.stop(when + dur + 0.08);
    });
  }

  private playPluckChord(notes: number[], when: number, dur: number, amp: number, echoAmt = 0) {
    if (!this.ctx || !this.masterGain) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1250;
    filter.Q.value = 0.8;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(amp, when + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    filter.connect(gain);
    gain.connect(this.masterGain);
    if (echoAmt > 0 && this.echoSend) {
      const send = this.ctx.createGain();
      send.gain.value = echoAmt;
      gain.connect(send);
      send.connect(this.echoSend);
    }

    notes.forEach((midi) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(midiToHz(midi), when);
      osc.connect(filter);
      osc.start(when);
      osc.stop(when + dur + 0.04);
    });
  }

  private playPluck(midi: number, when: number, dur: number, amp: number, echoAmt = 0) {
    if (!this.ctx || !this.masterGain) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, when);
    filter.frequency.exponentialRampToValueAtTime(520, when + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(amp, when + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(midiToHz(midi), when);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    if (echoAmt > 0 && this.echoSend) {
      const send = this.ctx.createGain();
      send.gain.value = echoAmt;
      gain.connect(send);
      send.connect(this.echoSend);
    }
    osc.start(when);
    osc.stop(when + dur + 0.04);
  }

  private playAcousticPluck(midi: number, when: number, dur: number, amp: number) {
    if (!this.ctx || !this.masterGain) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2100, when);
    filter.frequency.exponentialRampToValueAtTime(480, when + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(amp, when + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(midiToHz(midi), when);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(when);
    osc.stop(when + dur + 0.04);
  }

  private playWhistle(midi: number, when: number, dur: number, amp: number) {
    if (!this.ctx || !this.masterGain) return;
    const hz = midiToHz(midi);
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(hz * 0.94, when);
    osc.frequency.exponentialRampToValueAtTime(hz, when + 0.07);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(amp, when + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(when);
    osc.stop(when + dur + 0.05);
  }

  private playPadSwell(midi: number, when: number, dur: number, amp: number) {
    if (!this.ctx || !this.masterGain) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(580, when);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(amp, when + dur * 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(midiToHz(midi), when);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(when);
    osc.stop(when + dur + 0.08);
  }

  private playBass(midi: number, when: number, dur: number, amp: number) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(midiToHz(midi), when);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(amp, when + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(when);
    osc.stop(when + dur + 0.04);
  }

  private playSawBass(midi: number, when: number, dur: number, amp: number) {
    if (!this.ctx || !this.masterGain) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, when);
    filter.frequency.exponentialRampToValueAtTime(210, when + dur);

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(midiToHz(midi), when);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(amp, when + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(when);
    osc.stop(when + dur + 0.04);
  }

  private playMelodicNote(
    midi: number,
    when: number,
    dur: number,
    amp: number,
    isBell = false,
    echoAmt = 0
  ) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = isBell ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(midiToHz(midi), when);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(amp, when + (isBell ? 0.012 : 0.025));
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    osc.connect(gain);
    gain.connect(this.masterGain);
    if (echoAmt > 0 && this.echoSend) {
      const send = this.ctx.createGain();
      send.gain.value = echoAmt;
      gain.connect(send);
      send.connect(this.echoSend);
    }
    osc.start(when);
    osc.stop(when + dur + 0.04);
  }

  private playKick(when: number, amp: number) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, when);
    osc.frequency.exponentialRampToValueAtTime(42, when + 0.14);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(amp, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.22);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(when);
    osc.stop(when + 0.24);
  }

  private playSnare(when: number, amp: number, freq = 1150, echoAmt = 0) {
    if (!this.ctx || !this.masterGain) return;
    const len = Math.floor(this.ctx.sampleRate * 0.12);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.8;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(amp, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.12);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    if (echoAmt > 0 && this.echoSend) {
      const send = this.ctx.createGain();
      send.gain.value = echoAmt;
      gain.connect(send);
      send.connect(this.echoSend);
    }
    noise.start(when);
    noise.stop(when + 0.13);
  }

  private playHat(when: number, amp: number, openShimmer = false) {
    if (!this.ctx || !this.masterGain) return;
    const dur = openShimmer ? 0.11 : 0.035;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = openShimmer ? 4400 : 5200;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(amp, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(when);
    noise.stop(when + dur + 0.01);
  }

  public dispose() {
    this.stopLoop();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const lofiRadio = new LofiRadioEngine();
