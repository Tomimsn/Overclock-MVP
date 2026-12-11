/**
 * Procedural Web Audio API sound service.
 * Migrated faithfully from legacy `overclock_exams.html` (L3442–3498).
 * Safely guards SSR and browser autoplay policies.
 */

export type SoundEvent = 'start' | 'break' | 'longbreak' | 'end' | 'ui';

class AudioService {
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    type: OscillatorType,
    duration: number,
    vol: number,
    masterVolume: number,
    delay = 0,
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = type;

      const startAt = ctx.currentTime + delay;
      osc.frequency.setValueAtTime(freq, startAt);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq * 0.5), startAt + duration * 0.8);

      const v = Math.max(0.001, Math.min(1, masterVolume * vol));
      gain.gain.setValueAtTime(0, startAt);
      gain.gain.linearRampToValueAtTime(v, startAt + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + duration);

      osc.start(startAt);
      osc.stop(startAt + duration);
    } catch {
      // Ignore Web Audio errors in restricted environments
    }
  }

  play(event: SoundEvent, enabled: boolean, volume: number): void {
    if (!enabled) return;
    const v = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 0.7;

    switch (event) {
      case 'start':
        this.playTone(440, 'sine', 0.15, 0.4, v);
        this.playTone(660, 'sine', 0.15, 0.3, v, 0.12);
        this.playTone(880, 'sine', 0.2, 0.25, v, 0.24);
        break;
      case 'break':
        this.playTone(880, 'sine', 0.3, 0.3, v);
        this.playTone(660, 'sine', 0.3, 0.25, v, 0.18);
        this.playTone(440, 'sine', 0.4, 0.2, v, 0.36);
        break;
      case 'longbreak':
        this.playTone(523, 'triangle', 0.3, 0.35, v);
        this.playTone(659, 'triangle', 0.3, 0.3, v, 0.2);
        this.playTone(784, 'triangle', 0.5, 0.25, v, 0.4);
        this.playTone(1047, 'sine', 0.6, 0.2, v, 0.65);
        break;
      case 'end':
        this.playTone(660, 'square', 0.08, 0.2, v);
        this.playTone(880, 'sine', 0.25, 0.3, v, 0.1);
        this.playTone(660, 'sine', 0.2, 0.2, v, 0.35);
        break;
      case 'ui':
        this.playTone(880, 'sine', 0.07, 0.15, v);
        break;
    }
  }
}

export const audioService = new AudioService();
