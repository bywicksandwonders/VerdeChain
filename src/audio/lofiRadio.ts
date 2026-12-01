export interface LofiTrackDef {
  id: string;
  title: string;
  artist: string;
  bpm: number;
  chords: number[][]; // 4-bar MIDI chord voicings
  bass: number[]; // 4-bar MIDI bass roots
  melodyPool: number[]; // Pentatonic notes for soft Rhodes fills
}

export const LOFI_TRACKS: LofiTrackDef[] = [
  {
    id: 'late_night_hydro',
    title: 'Late Night Hydro',
    artist: 'Basement Tape #01',
    bpm: 72,
    chords: [
      [53, 57, 60, 64], // Fmaj7
      [52, 55, 59, 62], // Em7
      [50, 53, 57, 60], // Dm7
      [48, 52, 55, 59], // Cmaj7
    ],
    bass: [41, 40, 38, 36],
    melodyPool: [69, 71, 72, 74, 76, 79],
  },
  {
    id: 'velvet_basement',
    title: 'Velvet Basement',
    artist: 'SPV Beats',
    bpm: 68,
    chords: [
      [57, 60, 64, 67, 71], // Am9
      [53, 57, 60, 64], // Fmaj7
      [50, 53, 57, 60, 64], // Dm9
      [52, 56, 59, 62], // E7
    ],
    bass: [45, 41, 38, 40],
    melodyPool: [69, 72, 74, 76, 79, 81],
  },
  {
    id: 'blockchain_drizzle',
    title: 'Blockchain Drizzle',
    artist: 'Electrum Dust',
    bpm: 74,
    chords: [
      [51, 55, 58, 62], // Ebmaj7
      [48, 51, 55, 58, 62], // Cm9
      [56, 60, 63, 67], // Abmaj7
      [58, 62, 65, 67], // Bb6
    ],
    bass: [39, 36, 44, 46],
    melodyPool: [67, 70, 72, 74, 75, 79],
  },
  {
    id: 'golden_cola',
    title: 'Golden Cola Sunset',
    artist: 'Alleyway Cassette',
    bpm: 70,
    chords: [
      [55, 59, 62, 66], // Gmaj7
      [52, 55, 59, 62, 66], // Em9
      [48, 52, 55, 59], // Cmaj7
      [50, 54, 57, 59], // D6
    ],
    bass: [43, 40, 36, 38],
    melodyPool: [67, 69, 71, 74, 76, 78],
  },
];

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class LofiRadioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private crackleBuffer: AudioBuffer | null = null;
  private crackleSource: AudioBufferSourceNode | null = null;

  private timerId: number | null = null;
  private step = 0;
  private unlocked = false;

  public enabled = true;
  public muted = false;
  public volume = 0.45;
  public trackIndex = 0;

  private listeners = new Set<() => void>();

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    this.listeners.forEach((fn) => fn());
  }

  public getCurrentTrack(): LofiTrackDef {
    return LOFI_TRACKS[this.trackIndex % LOFI_TRACKS.length];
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
      this.buildCrackleBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private buildCrackleBuffer() {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const r = Math.random();
      data[i] = r < 0.0025 ? (Math.random() * 2 - 1) * 0.45 : (Math.random() * 2 - 1) * 0.025;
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
    filter.frequency.value = 1800;
    filter.Q.value = 0.7;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.06;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start();
    this.crackleSource = src;
  }

  private stopCrackle() {
    if (this.crackleSource) {
      try {
        this.crackleSource.stop();
        this.crackleSource.disconnect();
      } catch {
        // ignore already stopped
      }
      this.crackleSource = null;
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

  public applySettings(opts: { enabled: boolean; muted: boolean; volume: number; trackIndex: number }) {
    this.enabled = opts.enabled;
    this.muted = opts.muted;
    this.volume = opts.volume;
    this.trackIndex = ((opts.trackIndex % LOFI_TRACKS.length) + LOFI_TRACKS.length) % LOFI_TRACKS.length;

    if (this.unlocked) {
      this.ensureGraph();
      this.syncMasterGain();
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
    this.enabled = true;
    this.ensureGraph();
    this.syncMasterGain();
    if (!this.muted) this.startLoop();
    this.emit();
  }

  public prevTrack() {
    this.unlocked = true;
    this.trackIndex = (this.trackIndex - 1 + LOFI_TRACKS.length) % LOFI_TRACKS.length;
    this.step = 0;
    this.enabled = true;
    this.ensureGraph();
    this.syncMasterGain();
    if (!this.muted) this.startLoop();
    this.emit();
  }

  public isPlaying(): boolean {
    return this.timerId !== null;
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
      const track = this.getCurrentTrack();
      this.scheduleStep(track, this.step);
      this.step = (this.step + 1) % 32; // 4 bars x 8 eighth-notes

      const eighthMs = (60 / track.bpm / 2) * 1000;
      const swingMs = this.step % 2 === 1 ? eighthMs * 1.12 : eighthMs * 0.88;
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
    const bar = Math.floor(step / 8);
    const beatInBar = step % 8;
    const eighthSec = 60 / track.bpm / 2;

    // Warm electric piano chord on bar downbeat + soft syncopated ghost chord on beat 3.5
    if (beatInBar === 0) {
      this.playChord(track.chords[bar], now, eighthSec * 6.8, 0.09);
      this.playBass(track.bass[bar], now, eighthSec * 5.2, 0.14);
    } else if (beatInBar === 5) {
      this.playChord(track.chords[bar], now, eighthSec * 2.4, 0.045);
    }

    // Soft Rhodes melody sprinkles
    if ((beatInBar === 2 || beatInBar === 6 || beatInBar === 7) && Math.random() < 0.55) {
      const note = track.melodyPool[Math.floor(Math.random() * track.melodyPool.length)];
      this.playMelodicNote(note, now, eighthSec * 1.9, 0.05);
    }

    // Dusty Boom-Bap Lofi Kick (steps 0, 3, 4 on bar)
    if (beatInBar === 0 || beatInBar === 3 || (beatInBar === 5 && bar % 2 === 1)) {
      this.playKick(now, beatInBar === 0 ? 0.24 : 0.15);
    }

    // Mellow brushed snare on beats 2 and 4 (eighth-steps 2 and 6)
    if (beatInBar === 2 || beatInBar === 6) {
      this.playSnare(now, 0.085);
    }

    // Closed soft hi-hat on every eighth with subtle human velocity
    this.playHat(now, beatInBar % 2 === 0 ? 0.032 : 0.018);
  }

  private playChord(notes: number[], when: number, dur: number, amp: number) {
    if (!this.ctx || !this.masterGain) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1150, when);
    filter.frequency.exponentialRampToValueAtTime(520, when + dur);

    const chordGain = this.ctx.createGain();
    chordGain.gain.setValueAtTime(0.0001, when);
    chordGain.gain.linearRampToValueAtTime(amp, when + 0.045);
    chordGain.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    filter.connect(chordGain);
    chordGain.connect(this.masterGain);

    notes.forEach((midi, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(midiToHz(midi), when + idx * 0.014);
      osc.detune.value = (idx - 1.5) * 3.5;
      osc.connect(filter);
      osc.start(when + idx * 0.014);
      osc.stop(when + dur + 0.05);
    });
  }

  private playBass(midi: number, when: number, dur: number, amp: number) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(midiToHz(midi), when);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(amp, when + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(when);
    osc.stop(when + dur + 0.04);
  }

  private playMelodicNote(midi: number, when: number, dur: number, amp: number) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(midiToHz(midi), when);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(amp, when + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    osc.connect(gain);
    gain.connect(this.masterGain);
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

  private playSnare(when: number, amp: number) {
    if (!this.ctx || !this.masterGain) return;
    const len = Math.floor(this.ctx.sampleRate * 0.12);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1150;
    filter.Q.value = 0.8;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(amp, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.12);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(when);
    noise.stop(when + 0.13);
  }

  private playHat(when: number, amp: number) {
    if (!this.ctx || !this.masterGain) return;
    const len = Math.floor(this.ctx.sampleRate * 0.035);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 5200;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(amp, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.035);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(when);
    noise.stop(when + 0.04);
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
