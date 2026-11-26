export class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  public init(): void {
    try {
      if (!this.ctx) {
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AC) {
          this.ctx = new AC();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // Ignore audio init restrictions in headless environments
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  public playTone(
    freq: number,
    type: OscillatorType = 'sine',
    dur = 0.12,
    vol = 0.14,
    slide: number | null = null
  ): void {
    if (this.muted || !this.ctx || vol <= 0.004) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slide) {
        osc.frequency.exponentialRampToValueAtTime(slide, now + dur);
      }
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur);
    } catch {
      // Ignore transient Web Audio errors
    }
  }

  public playClick(): void {
    this.playTone(540, 'triangle', 0.06, 0.07);
  }

  public playError(): void {
    this.playTone(145, 'sawtooth', 0.2, 0.11, 90);
  }

  public playSuccess(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      window.setTimeout(() => this.playTone(f, 'triangle', 0.17, 0.11), i * 65);
    });
  }

  public playKick(vol = 0.28): void {
    this.playTone(125, 'sine', 0.15, vol, 36);
  }

  public playSnare(vol = 0.15): void {
    if (this.muted || !this.ctx || vol <= 0.004) return;
    try {
      const now = this.ctx.currentTime;
      const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.1, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'highpass';
      flt.frequency.value = 850;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.005, now + 0.1);
      src.connect(flt);
      flt.connect(g);
      g.connect(this.ctx.destination);
      src.start(now);
    } catch {
      // Ignore transient Web Audio errors
    }
  }

  public playRockNote(lane: number, boost = false): void {
    const freqs = [110, 146.83, 220, 329.63];
    const types: OscillatorType[] = ['sawtooth', 'triangle', 'sawtooth', 'square'];
    const f = freqs[lane] ?? 220;
    const t = types[lane] ?? 'sawtooth';
    this.playTone(f * (boost ? 1.5 : 1), t, 0.25, 0.15);
  }
}
