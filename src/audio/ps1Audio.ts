class PS1AudioEngine {
  private ctx: AudioContext | null = null;
  private lastHoverAt = 0;
  public muted = false;
  public volume = 0.75;

  private ensureContext(): AudioContext | null {
    if (this.muted || this.volume <= 0.01) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainVal = 0.08,
    delay = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const scaledGain = Math.max(0.0002, gainVal * this.volume);
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFreq),
        now + duration
      );
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(scaledGain, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(
    duration: number,
    filterFreq: number,
    gainVal = 0.06,
    delay = 0,
    filterType: BiquadFilterType = 'bandpass'
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const scaledGain = Math.max(0.0002, gainVal * this.volume);
    const bufferSize = Math.max(128, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    const now = ctx.currentTime + delay;
    gain.gain.setValueAtTime(scaledGain, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration + 0.02);
  }

  playClick() {
    this.playTone(540, 340, 0.045, 'triangle', 0.045);
    this.playTone(1080, 720, 0.03, 'sine', 0.025, 0.01);
  }

  playHover() {
    const now = performance.now();
    if (now - this.lastHoverAt < 90) return;
    this.lastHoverAt = now;
    this.playTone(460, 560, 0.03, 'sine', 0.018);
  }

  playDoor() {
    this.playTone(180, 90, 0.11, 'triangle', 0.07, 0);
    this.playNoise(0.08, 600, 0.045, 0.02, 'lowpass');
    this.playTone(320, 440, 0.07, 'sine', 0.035, 0.06);
  }

  playSoil() {
    this.playNoise(0.18, 360, 0.1, 0, 'bandpass');
    this.playNoise(0.12, 520, 0.05, 0.05, 'lowpass');
    this.playTone(135, 72, 0.14, 'triangle', 0.08);
  }

  playSeed() {
    this.playTone(620, 930, 0.06, 'sine', 0.06, 0);
    this.playTone(930, 1240, 0.07, 'triangle', 0.055, 0.045);
    this.playTone(1240, 1560, 0.08, 'sine', 0.045, 0.09);
  }

  playWater() {
    this.playNoise(0.24, 1450, 0.07, 0, 'bandpass');
    this.playTone(420, 620, 0.09, 'sine', 0.045, 0.02);
    this.playTone(560, 840, 0.09, 'sine', 0.045, 0.07);
    this.playTone(740, 1080, 0.1, 'sine', 0.04, 0.12);
  }

  playHarvest() {
    this.playNoise(0.05, 2800, 0.06, 0, 'highpass');
    this.playNoise(0.05, 2400, 0.05, 0.055, 'highpass');
    this.playTone(523.25, 523.25, 0.1, 'triangle', 0.06, 0.02);
    this.playTone(659.25, 659.25, 0.1, 'triangle', 0.06, 0.09);
    this.playTone(783.99, 1046.5, 0.18, 'sine', 0.07, 0.16);
  }

  playProcess() {
    this.playTone(190, 290, 0.12, 'sawtooth', 0.045, 0);
    this.playNoise(0.16, 1200, 0.05, 0.04, 'bandpass');
    this.playTone(440, 660, 0.15, 'triangle', 0.06, 0.09);
  }

  playLtcConfirm() {
    this.playTone(140, 110, 0.1, 'sine', 0.07, 0);
    this.playTone(587.33, 587.33, 0.09, 'sine', 0.07, 0);
    this.playTone(880, 880, 0.09, 'sine', 0.07, 0.07);
    this.playTone(1174.66, 1174.66, 0.11, 'triangle', 0.07, 0.14);
    this.playTone(1760, 1760, 0.2, 'sine', 0.06, 0.21);
  }

  playMessage() {
    this.playTone(740, 920, 0.07, 'sine', 0.05, 0);
    this.playTone(987.77, 1174.66, 0.09, 'sine', 0.05, 0.07);
  }

  playSave() {
    this.playTone(392, 392, 0.07, 'triangle', 0.05, 0);
    this.playTone(493.88, 493.88, 0.07, 'triangle', 0.05, 0.06);
    this.playTone(587.33, 587.33, 0.08, 'triangle', 0.055, 0.12);
    this.playTone(783.99, 783.99, 0.16, 'sine', 0.065, 0.18);
  }

  playSiren() {
    this.playTone(580, 860, 0.22, 'sawtooth', 0.075, 0);
    this.playTone(860, 580, 0.22, 'sawtooth', 0.075, 0.22);
    this.playTone(580, 860, 0.22, 'sawtooth', 0.075, 0.44);
  }

  playAlertPop() {
    this.playTone(760, 1140, 0.08, 'square', 0.045, 0);
    this.playTone(1140, 1320, 0.09, 'triangle', 0.045, 0.06);
  }

  playGunshot(weaponId?: string) {
    if (weaponId === 'suppressed_spec9') {
      this.playNoise(0.06, 2200, 0.065, 0, 'bandpass');
      this.playTone(340, 140, 0.055, 'triangle', 0.05, 0);
      return;
    }
    if (weaponId === 'tactical_45') {
      this.playNoise(0.11, 880, 0.11, 0, 'lowpass');
      this.playTone(210, 62, 0.1, 'sawtooth', 0.085, 0);
      return;
    }
    if (weaponId === 'micro_pdw') {
      this.playNoise(0.065, 1650, 0.085, 0, 'bandpass');
      this.playTone(280, 110, 0.06, 'sawtooth', 0.065, 0);
      return;
    }
    if (weaponId === 'sawed_trench_12g') {
      this.playNoise(0.24, 520, 0.16, 0, 'lowpass');
      this.playNoise(0.14, 1500, 0.1, 0.015, 'bandpass');
      this.playTone(135, 42, 0.2, 'sawtooth', 0.12, 0);
      return;
    }
    if (weaponId === 'ak_krinkov') {
      this.playNoise(0.11, 1080, 0.125, 0, 'bandpass');
      this.playTone(210, 74, 0.095, 'sawtooth', 0.09, 0);
      return;
    }
    if (weaponId === 'm4_carbine') {
      this.playNoise(0.095, 1420, 0.115, 0, 'bandpass');
      this.playTone(240, 86, 0.085, 'sawtooth', 0.08, 0);
      return;
    }
    if (weaponId === 'marksman_dmr') {
      this.playNoise(0.18, 920, 0.14, 0, 'bandpass');
      this.playTone(190, 52, 0.16, 'sawtooth', 0.11, 0);
      return;
    }
    if (weaponId === 'vulcan_saw') {
      this.playNoise(0.085, 1180, 0.12, 0, 'bandpass');
      this.playTone(180, 70, 0.075, 'square', 0.085, 0);
      return;
    }
    this.playNoise(0.09, 1280, 0.09, 0, 'bandpass');
    this.playTone(250, 85, 0.08, 'triangle', 0.07, 0);
  }

  playHitConfirm() {
    this.playTone(620, 960, 0.055, 'triangle', 0.05, 0);
  }

  playHitHurt() {
    this.playNoise(0.1, 480, 0.09, 0, 'lowpass');
    this.playTone(140, 58, 0.12, 'sawtooth', 0.08, 0);
  }

  playJump() {
    this.playTone(170, 340, 0.08, 'triangle', 0.045, 0);
    this.playNoise(0.045, 760, 0.025, 0, 'bandpass');
  }

  playLand() {
    this.playTone(130, 68, 0.075, 'triangle', 0.045, 0);
    this.playNoise(0.055, 420, 0.032, 0, 'lowpass');
  }

  playError() {
    this.playTone(230, 150, 0.11, 'sawtooth', 0.055, 0);
    this.playTone(170, 110, 0.14, 'sawtooth', 0.055, 0.09);
  }
}

export const ps1Audio = new PS1AudioEngine();
