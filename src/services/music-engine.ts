/**
 * OVERCLOCK Ambient Audio Engine (Singleton HTMLAudioElement Controller).
 *
 * Strictly separated from React UI components:
 * - Single shared HTMLAudioElement instance (zero duplicate audio overlap)
 * - Clean listener lifecycle & error recovery
 * - Independent music base volume vs smooth, race-free Pomodoro Alarm Ducking
 * - Autoplay-safe play() returning structured outcome (`'playing' | 'autoplay-blocked' | 'error'`)
 */

export interface AmbientEngineSnapshot {
  isPlaying: boolean;
  isBuffering: boolean;
  isDucked: boolean;
  effectiveVolume: number;
  currentTimeSec: number;
  durationSec: number;
  error: string | null;
}

export type PlayAttemptResult =
  | { status: 'playing' }
  | { status: 'autoplay-blocked' }
  | { status: 'error'; message: string };

type SnapshotListener = (snapshot: AmbientEngineSnapshot) => void;
type EndedListener = () => void;

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

class AmbientAudioEngine {
  private audio: HTMLAudioElement | null = null;
  private currentSrc: string | null = null;
  private baseVolume = 0.45;
  private muted = false;
  private ducked = false;
  private duckRatio = 0.2;
  private isPlaying = false;
  private isBuffering = false;
  private currentTimeSec = 0;
  private durationSec = 0;
  private error: string | null = null;

  private rampTimer: ReturnType<typeof setInterval> | null = null;
  private listeners = new Set<SnapshotListener>();
  private endedListeners = new Set<EndedListener>();

  private onPlay = () => {
    this.isPlaying = true;
    this.isBuffering = false;
    this.error = null;
    this.emit();
  };

  private onPause = () => {
    this.isPlaying = false;
    this.isBuffering = false;
    this.emit();
  };

  private onWaiting = () => {
    this.isBuffering = true;
    this.emit();
  };

  private onCanPlay = () => {
    this.isBuffering = false;
    if (this.audio && Number.isFinite(this.audio.duration)) {
      this.durationSec = this.audio.duration;
    }
    this.emit();
  };

  private onLoadedMetadata = () => {
    if (this.audio && Number.isFinite(this.audio.duration)) {
      this.durationSec = this.audio.duration;
      this.emit();
    }
  };

  private onTimeUpdate = () => {
    if (!this.audio) return;
    const ct = Number.isFinite(this.audio.currentTime) ? this.audio.currentTime : 0;
    const dur = Number.isFinite(this.audio.duration) ? this.audio.duration : this.durationSec;
    if (Math.abs(ct - this.currentTimeSec) >= 0.4 || dur !== this.durationSec) {
      this.currentTimeSec = ct;
      this.durationSec = dur;
      this.emit();
    }
  };

  private onEnded = () => {
    this.isPlaying = false;
    this.emit();
    for (const cb of this.endedListeners) {
      cb();
    }
  };

  private onError = () => {
    this.isPlaying = false;
    this.isBuffering = false;
    this.error = 'No se pudo reproducir el archivo de audio seleccionado.';
    this.emit();
  };

  private ensureAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') {
      return null;
    }
    if (!this.audio) {
      const el = new Audio();
      el.preload = 'auto';
      el.volume = this.computeTargetVolume();
      el.addEventListener('play', this.onPlay);
      el.addEventListener('pause', this.onPause);
      el.addEventListener('waiting', this.onWaiting);
      el.addEventListener('canplay', this.onCanPlay);
      el.addEventListener('loadedmetadata', this.onLoadedMetadata);
      el.addEventListener('timeupdate', this.onTimeUpdate);
      el.addEventListener('ended', this.onEnded);
      el.addEventListener('error', this.onError);
      this.audio = el;
    }
    return this.audio;
  }

  private computeTargetVolume(): number {
    if (this.muted) return 0;
    const target = this.ducked ? this.baseVolume * this.duckRatio : this.baseVolume;
    return clamp01(target);
  }

  private clearRamp(): void {
    if (this.rampTimer !== null) {
      clearInterval(this.rampTimer);
      this.rampTimer = null;
    }
  }

  private rampToTarget(durationMs: number): void {
    const el = this.audio;
    const target = this.computeTargetVolume();
    this.clearRamp();

    if (!el || durationMs <= 0) {
      if (el) el.volume = target;
      this.emit();
      return;
    }

    const startVol = el.volume;
    const delta = target - startVol;
    if (Math.abs(delta) < 0.005) {
      el.volume = target;
      this.emit();
      return;
    }

    const stepMs = 20;
    const steps = Math.max(1, Math.round(durationMs / stepMs));
    let currentStep = 0;

    this.rampTimer = setInterval(() => {
      currentStep += 1;
      const progress = Math.min(1, currentStep / steps);
      // Smooth ease-out curve
      const eased = 1 - Math.pow(1 - progress, 2);
      const nextVol = clamp01(startVol + delta * eased);
      if (this.audio) {
        this.audio.volume = nextVol;
      }
      if (progress >= 1) {
        this.clearRamp();
        if (this.audio) this.audio.volume = target;
        this.emit();
      }
    }, stepMs);
  }

  subscribe(listener: SnapshotListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  onTrackEnded(listener: EndedListener): () => void {
    this.endedListeners.add(listener);
    return () => {
      this.endedListeners.delete(listener);
    };
  }

  getSnapshot(): AmbientEngineSnapshot {
    return {
      isPlaying: this.isPlaying,
      isBuffering: this.isBuffering,
      isDucked: this.ducked,
      effectiveVolume: this.audio ? this.audio.volume : this.computeTargetVolume(),
      currentTimeSec: this.currentTimeSec,
      durationSec: this.durationSec,
      error: this.error,
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    for (const cb of this.listeners) {
      cb(snap);
    }
  }

  /** Loads an audio source URL (Blob URL or uploaded file Object URL) and configures looping. */
  load(src: string, loop: boolean): void {
    const el = this.ensureAudio();
    if (!el) return;
    this.error = null;
    el.loop = loop;
    if (this.currentSrc !== src) {
      this.currentSrc = src;
      this.currentTimeSec = 0;
      this.durationSec = 0;
      el.src = src;
      try {
        el.load();
      } catch {
        // jsdom does not implement load()
      }
    }
    el.volume = this.computeTargetVolume();
    this.emit();
  }

  async play(src?: string, loop = true): Promise<PlayAttemptResult> {
    const el = this.ensureAudio();
    if (!el) {
      return { status: 'error', message: 'Reproductor de audio no disponible en este entorno.' };
    }
    if (src) {
      this.load(src, loop);
    } else {
      el.loop = loop;
    }

    el.volume = this.computeTargetVolume();

    try {
      const playPromise = el.play();
      if (playPromise && typeof playPromise.then === 'function') {
        await playPromise;
      }
      this.isPlaying = true;
      this.isBuffering = false;
      this.error = null;
      this.emit();
      return { status: 'playing' };
    } catch (err) {
      this.isPlaying = false;
      this.isBuffering = false;
      const errName = err instanceof Error ? err.name : '';
      if (errName === 'NotAllowedError') {
        this.emit();
        return { status: 'autoplay-blocked' };
      }
      const msg = 'No se pudo iniciar la reproducción del audio.';
      this.error = msg;
      this.emit();
      return { status: 'error', message: msg };
    }
  }

  pause(): void {
    if (this.audio) {
      try {
        this.audio.pause();
      } catch {
        // Ignore
      }
    }
    this.isPlaying = false;
    this.isBuffering = false;
    this.emit();
  }

  seek(seconds: number): void {
    if (!this.audio) return;
    const maxDur = Number.isFinite(this.audio.duration) ? this.audio.duration : this.durationSec;
    const clamped = Math.max(0, maxDur > 0 ? Math.min(maxDur, seconds) : seconds);
    try {
      this.audio.currentTime = clamped;
      this.currentTimeSec = clamped;
      this.emit();
    } catch {
      // Ignore seek errors on unbuffered streams
    }
  }

  /** Updates user's independent music volume WITHOUT affecting Pomodoro alarms or ducking state. */
  setBaseVolume(volume: number): void {
    this.baseVolume = clamp01(volume);
    this.clearRamp();
    if (this.audio) {
      this.audio.volume = this.computeTargetVolume();
    }
    this.emit();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.clearRamp();
    if (this.audio) {
      this.audio.volume = this.computeTargetVolume();
    }
    this.emit();
  }

  /**
   * Smooth, idempotent Pomodoro Alarm Ducking.
   * Never mutates `baseVolume`, guards against simultaneous ramps, and restores
   * accurately even if baseVolume or playback state changed during the alarm.
   */
  setDucked(active: boolean, ratio = 0.2): void {
    const clampedRatio = Math.max(0.05, Math.min(0.6, Number.isFinite(ratio) ? ratio : 0.2));
    if (this.ducked === active && Math.abs(this.duckRatio - clampedRatio) < 0.001) {
      return;
    }
    this.ducked = active;
    this.duckRatio = clampedRatio;
    this.rampToTarget(active ? 220 : 500);
    this.emit();
  }

  /** Tears down listeners and cancels timers (primarily for clean test isolation / unmount). */
  dispose(): void {
    this.clearRamp();
    if (this.audio) {
      try {
        this.audio.pause();
      } catch {
        // Ignore
      }
      this.audio.removeEventListener('play', this.onPlay);
      this.audio.removeEventListener('pause', this.onPause);
      this.audio.removeEventListener('waiting', this.onWaiting);
      this.audio.removeEventListener('canplay', this.onCanPlay);
      this.audio.removeEventListener('loadedmetadata', this.onLoadedMetadata);
      this.audio.removeEventListener('timeupdate', this.onTimeUpdate);
      this.audio.removeEventListener('ended', this.onEnded);
      this.audio.removeEventListener('error', this.onError);
      this.audio.src = '';
      this.audio = null;
    }
    this.currentSrc = null;
    this.isPlaying = false;
    this.isBuffering = false;
    this.currentTimeSec = 0;
    this.durationSec = 0;
    this.ducked = false;
    this.error = null;
  }
}

export const ambientAudioEngine = new AmbientAudioEngine();
