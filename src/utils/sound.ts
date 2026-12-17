class ArcadeAudio {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    if (typeof window !== 'undefined') {
      this.muted = localStorage.getItem('playmela_muted') === 'true';
    }
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (typeof window !== 'undefined') {
      localStorage.setItem('playmela_muted', String(this.muted));
    }
    return this.muted;
  }

  playTone(freq: number, duration = 0.09, type: OscillatorType = 'sine', volume = 0.12, slideTo?: number): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  click(): void {
    this.playTone(540, 0.05, 'triangle', 0.08, 420);
  }

  shoot(): void {
    this.playTone(720, 0.08, 'triangle', 0.09, 260);
  }

  splash(): void {
    this.playTone(280, 0.14, 'sine', 0.11, 520);
  }

  hit(): void {
    this.playTone(190, 0.09, 'square', 0.08, 95);
  }

  score(): void {
    this.playTone(523.25, 0.08, 'triangle', 0.1, 659.25);
    setTimeout(() => this.playTone(783.99, 0.12, 'triangle', 0.1), 70);
  }

  fanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.14, 'triangle', 0.1), idx * 80);
    });
  }

  error(): void {
    this.playTone(220, 0.16, 'sawtooth', 0.07, 130);
  }
}

export const arcadeAudio = new ArcadeAudio();
