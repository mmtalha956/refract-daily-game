const MUTE_KEY = 'refract_audio_muted';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    if (typeof window !== 'undefined') {
      this.muted = window.localStorage.getItem(MUTE_KEY) === 'true';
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

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(MUTE_KEY, String(this.muted));
    }
    return this.muted;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.08,
    delaySec = 0
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  public playMirrorPlace() {
    this.tone(540, 420, 0.055, 'triangle', 0.07);
  }

  public playMirrorRotate() {
    this.tone(720, 560, 0.055, 'triangle', 0.07);
  }

  public playMirrorRemove() {
    this.tone(320, 190, 0.06, 'sine', 0.05);
  }

  public playFire() {
    this.tone(240, 480, 0.11, 'sine', 0.07);
  }

  public playBounce(bounceIndex: number) {
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const freq = scale[bounceIndex % scale.length];
    this.tone(freq, freq * 1.02, 0.12, 'triangle', 0.07);
  }

  public playCrystalHit(hitIndex: number) {
    const notes = [659.25, 783.99, 987.77, 1174.66];
    const root = notes[hitIndex % notes.length];
    this.tone(root, root, 0.22, 'sine', 0.09);
    this.tone(root * 1.5, root * 1.5, 0.26, 'sine', 0.045, 0.02);
  }

  public playPortalWarp() {
    this.tone(420, 860, 0.14, 'sine', 0.065);
  }

  public playWallStop() {
    this.tone(150, 82, 0.08, 'triangle', 0.06);
  }

  public playVictory(isParOrBetter: boolean) {
    const chord = isParOrBetter
      ? [523.25, 659.25, 783.99, 987.77, 1046.5]
      : [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, i) => {
      this.tone(freq, freq, 0.36, 'sine', 0.07, i * 0.065);
    });
  }
}

export const soundFx = new SoundEngine();
