/**
 * OVERCLOCK Procedural Web Audio API Engine.
 *
 * Generates all sounds programmatically with zero external audio assets:
 * - 5 distinct, short, gentle Start sounds
 * - 5 distinct, loud, multi-layered, distortion-free Completion alarms
 *   routed through a DynamicsCompressorNode
 * - Autoplay-safe AudioContext unlocking on user interaction
 * - Active oscillator/timer registry with instant click-free stopAll()
 */
import type { CompletionSoundId, StartSoundId } from '@/domain/types';

export interface PlayCompletionOptions {
  repeat?: boolean;
  onPlayingChange?: (playing: boolean) => void;
}

class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private activeNodes: Set<{ stop: () => void }> = new Set();
  private repeatTimer: ReturnType<typeof setTimeout> | null = null;
  private finishTimer: ReturnType<typeof setTimeout> | null = null;
  private playingChangeCb: ((playing: boolean) => void) | null = null;
  private isAlarmActive = false;

  /** Initializes or resumes AudioContext synchronously on user interaction. */
  unlock(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) return null;
        this.ctx = new AudioCtor();

        if (typeof this.ctx.createDynamicsCompressor === 'function') {
          const comp = this.ctx.createDynamicsCompressor();
          comp.threshold.setValueAtTime(-14, this.ctx.currentTime);
          comp.knee.setValueAtTime(18, this.ctx.currentTime);
          comp.ratio.setValueAtTime(8, this.ctx.currentTime);
          comp.attack.setValueAtTime(0.005, this.ctx.currentTime);
          comp.release.setValueAtTime(0.18, this.ctx.currentTime);
          comp.connect(this.ctx.destination);
          this.compressor = comp;
        }
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private getOutputNode(ctx: AudioContext): AudioNode {
    return this.compressor ?? ctx.destination;
  }

  private clampVolume(volume: number): number {
    if (!Number.isFinite(volume)) return 0.75;
    return Math.max(0, Math.min(1, volume));
  }

  private trackOsc(osc: OscillatorNode, endAt: number): void {
    const entry = {
      stop: () => {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // Already stopped
        }
      },
    };
    this.activeNodes.add(entry);
    osc.onended = () => {
      this.activeNodes.delete(entry);
      try {
        osc.disconnect();
      } catch {
        // Ignore
      }
    };
    osc.stop(endAt);
  }

  /** Immediately silences any active alarm or preview sound without audio pops. */
  stopAll(): void {
    if (this.repeatTimer) {
      clearTimeout(this.repeatTimer);
      this.repeatTimer = null;
    }
    if (this.finishTimer) {
      clearTimeout(this.finishTimer);
      this.finishTimer = null;
    }
    for (const node of Array.from(this.activeNodes)) {
      node.stop();
    }
    this.activeNodes.clear();

    if (this.isAlarmActive) {
      this.isAlarmActive = false;
      this.playingChangeCb?.(false);
    }
    this.playingChangeCb = null;
  }

  isPlayingAlarm(): boolean {
    return this.isAlarmActive;
  }

  /** Plays one of 5 short, gentle, technological Pomodoro start sounds. */
  playStart(soundId: StartSoundId, volume: number): boolean {
    const v = this.clampVolume(volume);
    if (v <= 0.001) return false;
    const ctx = this.unlock();
    if (!ctx) return false;

    try {
      const out = this.getOutputNode(ctx);
      const t = ctx.currentTime + 0.01;
      // Keep start sounds gentle (~40% ceiling relative to loud alarms)
      const master = ctx.createGain();
      master.gain.setValueAtTime(v * 0.42, t);
      master.connect(out);

      switch (soundId) {
        case 'pulse-chime': {
          // Warm fundamental sine + gentle octave harmonic through lowpass
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(2600, t);
          lp.connect(master);

          const layers = [
            { freq: 523.25, gain: 0.7, dur: 0.4 },
            { freq: 1046.5, gain: 0.28, dur: 0.28 },
          ];
          for (const l of layers) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(l.freq, t);
            g.gain.setValueAtTime(0.0001, t);
            g.gain.linearRampToValueAtTime(l.gain, t + 0.015);
            g.gain.exponentialRampToValueAtTime(0.0001, t + l.dur);
            osc.connect(g);
            g.connect(lp);
            osc.start(t);
            this.trackOsc(osc, t + l.dur + 0.02);
          }
          break;
        }

        case 'telemetry-ping': {
          // Crisp two-note ascending fifth (C5 -> G5) with micro-detuned triangle + sine
          const notes = [
            { freq: 523.25, start: 0, dur: 0.17 },
            { freq: 783.99, start: 0.12, dur: 0.26 },
          ];
          for (const n of notes) {
            const s = t + n.start;
            for (const detune of [-3, 3]) {
              const osc = ctx.createOscillator();
              const g = ctx.createGain();
              osc.type = detune < 0 ? 'triangle' : 'sine';
              osc.frequency.setValueAtTime(n.freq, s);
              osc.detune.setValueAtTime(detune, s);
              g.gain.setValueAtTime(0.0001, s);
              g.gain.linearRampToValueAtTime(0.4, s + 0.012);
              g.gain.exponentialRampToValueAtTime(0.0001, s + n.dur);
              osc.connect(g);
              g.connect(master);
              osc.start(s);
              this.trackOsc(osc, s + n.dur + 0.02);
            }
          }
          break;
        }

        case 'pit-release': {
          // Smooth 3-step filtered minimalist arpeggio (A4 -> C#5 -> E5)
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(1900, t);
          lp.Q.setValueAtTime(1.2, t);
          lp.connect(master);

          const freqs = [440, 554.37, 659.25];
          freqs.forEach((freq, i) => {
            const s = t + i * 0.095;
            const dur = i === 2 ? 0.28 : 0.14;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, s);
            g.gain.setValueAtTime(0.0001, s);
            g.gain.linearRampToValueAtTime(0.65, s + 0.01);
            g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
            osc.connect(g);
            g.connect(lp);
            osc.start(s);
            this.trackOsc(osc, s + dur + 0.02);
          });
          break;
        }

        case 'glass-tap': {
          // True FM synthesis glassy digital tap (carrier 880Hz, mod 1760Hz)
          const carrier = ctx.createOscillator();
          const mod = ctx.createOscillator();
          const modGain = ctx.createGain();
          const amp = ctx.createGain();

          carrier.type = 'sine';
          carrier.frequency.setValueAtTime(880, t);
          mod.type = 'sine';
          mod.frequency.setValueAtTime(1760, t);

          modGain.gain.setValueAtTime(180, t);
          modGain.gain.exponentialRampToValueAtTime(4, t + 0.14);

          amp.gain.setValueAtTime(0.0001, t);
          amp.gain.linearRampToValueAtTime(0.75, t + 0.008);
          amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);

          mod.connect(modGain);
          modGain.connect(carrier.frequency);
          carrier.connect(amp);
          amp.connect(master);

          mod.start(t);
          carrier.start(t);
          this.trackOsc(mod, t + 0.38);
          this.trackOsc(carrier, t + 0.38);
          break;
        }

        case 'cyber-lock': {
          // Warm lowpass-swept pad fifth + delicate high confirmation ping
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(550, t);
          lp.frequency.exponentialRampToValueAtTime(1700, t + 0.16);
          lp.frequency.exponentialRampToValueAtTime(500, t + 0.45);
          lp.connect(master);

          for (const freq of [261.63, 392.0]) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(freq, t);
            g.gain.setValueAtTime(0.0001, t);
            g.gain.linearRampToValueAtTime(0.24, t + 0.04);
            g.gain.exponentialRampToValueAtTime(0.0001, t + 0.44);
            osc.connect(g);
            g.connect(lp);
            osc.start(t);
            this.trackOsc(osc, t + 0.46);
          }

          // Subtle high confirmation tick
          const tickAt = t + 0.13;
          const ping = ctx.createOscillator();
          const pg = ctx.createGain();
          ping.type = 'sine';
          ping.frequency.setValueAtTime(1318.5, tickAt);
          pg.gain.setValueAtTime(0.0001, tickAt);
          pg.gain.linearRampToValueAtTime(0.4, tickAt + 0.01);
          pg.gain.exponentialRampToValueAtTime(0.0001, tickAt + 0.24);
          ping.connect(pg);
          pg.connect(master);
          ping.start(tickAt);
          this.trackOsc(ping, tickAt + 0.26);
          break;
        }
      }
      return true;
    } catch {
      return false;
    }
  }

  /** Synthesizes one full cycle of the chosen loud completion alarm and returns its duration in ms. */
  private triggerCompletionBurst(
    ctx: AudioContext,
    soundId: CompletionSoundId,
    volume: number,
  ): number {
    const out = this.getOutputNode(ctx);
    const t = ctx.currentTime + 0.01;
    const master = ctx.createGain();
    // Loud & authoritative while protected from clipping by the DynamicsCompressorNode
    master.gain.setValueAtTime(volume * 0.92, t);
    master.connect(out);

    switch (soundId) {
      case 'apex-horn': {
        // 3 strong rhythmic harmonic bursts (detuned saw + triangle fifth + sub-sine)
        const bursts = [0, 0.56, 1.12];
        for (const offset of bursts) {
          const s = t + offset;
          const dur = 0.42;
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(900, s);
          lp.frequency.exponentialRampToValueAtTime(3200, s + 0.08);
          lp.frequency.exponentialRampToValueAtTime(1400, s + dur);
          lp.Q.setValueAtTime(2.0, s);
          lp.connect(master);

          const voices: { freq: number; type: OscillatorType; amp: number }[] = [
            { freq: 440, type: 'sawtooth', amp: 0.32 },
            { freq: 443, type: 'sawtooth', amp: 0.32 },
            { freq: 659.25, type: 'triangle', amp: 0.35 },
            { freq: 220, type: 'sine', amp: 0.45 },
          ];
          for (const voice of voices) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = voice.type;
            osc.frequency.setValueAtTime(voice.freq, s);
            g.gain.setValueAtTime(0.0001, s);
            g.gain.linearRampToValueAtTime(voice.amp, s + 0.02);
            g.gain.setValueAtTime(voice.amp * 0.88, s + dur * 0.72);
            g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
            osc.connect(g);
            g.connect(lp);
            osc.start(s);
            this.trackOsc(osc, s + dur + 0.02);
          }
        }
        return 1700;
      }

      case 'sector-beacon': {
        // 4 crisp alternating dual-tone pit-wall telemetry pulses with FM harmonic edge
        const pulses = [0, 0.42, 0.84, 1.26];
        pulses.forEach((offset, idx) => {
          const s = t + offset;
          const base = idx % 2 === 0 ? 740 : 1108.73; // F#5 / C#6
          const dur = 0.3;

          const carrier = ctx.createOscillator();
          const mod = ctx.createOscillator();
          const modGain = ctx.createGain();
          const sub = ctx.createOscillator();
          const amp = ctx.createGain();
          const subAmp = ctx.createGain();

          carrier.type = 'triangle';
          carrier.frequency.setValueAtTime(base, s);
          mod.type = 'sine';
          mod.frequency.setValueAtTime(base * 2, s);
          modGain.gain.setValueAtTime(95, s);
          modGain.gain.exponentialRampToValueAtTime(15, s + dur);

          sub.type = 'sine';
          sub.frequency.setValueAtTime(base * 0.5, s);

          amp.gain.setValueAtTime(0.0001, s);
          amp.gain.linearRampToValueAtTime(0.62, s + 0.015);
          amp.gain.setValueAtTime(0.55, s + dur * 0.7);
          amp.gain.exponentialRampToValueAtTime(0.0001, s + dur);

          subAmp.gain.setValueAtTime(0.0001, s);
          subAmp.gain.linearRampToValueAtTime(0.38, s + 0.015);
          subAmp.gain.exponentialRampToValueAtTime(0.0001, s + dur);

          mod.connect(modGain);
          modGain.connect(carrier.frequency);
          carrier.connect(amp);
          amp.connect(master);
          sub.connect(subAmp);
          subAmp.connect(master);

          mod.start(s);
          carrier.start(s);
          sub.start(s);
          this.trackOsc(mod, s + dur + 0.02);
          this.trackOsc(carrier, s + dur + 0.02);
          this.trackOsc(sub, s + dur + 0.02);
        });
        return 1750;
      }

      case 'checkered-fanfare': {
        // Multi-voice triumphant fanfare (C5 -> E5 -> G5 -> full C major chord)
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(3400, t);
        lp.connect(master);

        const steps = [
          { freqs: [523.25, 261.63], start: 0, dur: 0.24 },
          { freqs: [659.25, 329.63], start: 0.22, dur: 0.24 },
          { freqs: [783.99, 392.0], start: 0.44, dur: 0.28 },
          { freqs: [1046.5, 783.99, 659.25, 523.25, 261.63], start: 0.72, dur: 1.15 },
        ];

        for (const step of steps) {
          const s = t + step.start;
          const perVoice = 0.7 / Math.sqrt(step.freqs.length);
          step.freqs.forEach((f, idx) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = idx === 0 ? 'square' : idx === step.freqs.length - 1 ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(f, s);
            g.gain.setValueAtTime(0.0001, s);
            g.gain.linearRampToValueAtTime(perVoice, s + 0.02);
            g.gain.setValueAtTime(perVoice * 0.85, s + step.dur * 0.65);
            g.gain.exponentialRampToValueAtTime(0.0001, s + step.dur);
            osc.connect(g);
            g.connect(lp);
            osc.start(s);
            this.trackOsc(osc, s + step.dur + 0.03);
          });
        }
        return 1980;
      }

      case 'radar-klaxon': {
        // 3 dual-frequency sweeping radar alerts with 10Hz amplitude modulation
        const sweeps = [0, 0.6, 1.2];
        for (const offset of sweeps) {
          const s = t + offset;
          const dur = 0.48;
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(2600, s);
          lp.connect(master);

          const envGain = ctx.createGain();
          envGain.gain.setValueAtTime(0.0001, s);
          envGain.gain.linearRampToValueAtTime(0.7, s + 0.03);
          envGain.gain.setValueAtTime(0.62, s + dur * 0.75);
          envGain.gain.exponentialRampToValueAtTime(0.0001, s + dur);
          envGain.connect(lp);

          // Subtle LFO tremolo
          const lfo = ctx.createOscillator();
          const lfoGain = ctx.createGain();
          lfo.frequency.setValueAtTime(10, s);
          lfoGain.gain.setValueAtTime(0.18, s);
          lfo.connect(lfoGain);
          lfoGain.connect(envGain.gain);
          lfo.start(s);
          this.trackOsc(lfo, s + dur + 0.02);

          const pairs: [number, number, OscillatorType][] = [
            [580, 980, 'sawtooth'],
            [870, 1470, 'triangle'],
          ];
          for (const [f0, f1, type] of pairs) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(f0, s);
            osc.frequency.exponentialRampToValueAtTime(f1, s + dur * 0.85);
            g.gain.setValueAtTime(0.42, s);
            osc.connect(g);
            g.connect(envGain);
            osc.start(s);
            this.trackOsc(osc, s + dur + 0.02);
          }
        }
        return 1800;
      }

      case 'chrono-bell': {
        // Additive metallic bell synthesis struck 3 times with 4 inharmonic partials
        const strikes = [0, 0.65, 1.3];
        const base = 587.33; // D5
        const partials = [
          { ratio: 1.0, amp: 0.55, dur: 0.85 },
          { ratio: 2.0, amp: 0.34, dur: 0.65 },
          { ratio: 2.756, amp: 0.24, dur: 0.48 },
          { ratio: 4.07, amp: 0.16, dur: 0.32 },
        ];
        for (const offset of strikes) {
          const s = t + offset;
          for (const p of partials) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(base * p.ratio, s);
            g.gain.setValueAtTime(0.0001, s);
            g.gain.linearRampToValueAtTime(p.amp, s + 0.008);
            g.gain.exponentialRampToValueAtTime(0.0001, s + p.dur);
            osc.connect(g);
            g.connect(master);
            osc.start(s);
            this.trackOsc(osc, s + p.dur + 0.02);
          }
        }
        return 2200;
      }
    }
  }

  /**
   * Plays the selected powerful completion alarm.
   * Supports optional repetition until stopped by user (capped at 45s safety ceiling).
   */
  playCompletion(
    soundId: CompletionSoundId,
    volume: number,
    options: PlayCompletionOptions = {},
  ): boolean {
    const v = this.clampVolume(volume);
    if (v <= 0.001) return false;
    const ctx = this.unlock();
    if (!ctx) return false;

    // Prevent overlapping alarms
    this.stopAll();

    try {
      this.isAlarmActive = true;
      this.playingChangeCb = options.onPlayingChange ?? null;
      this.playingChangeCb?.(true);

      const startedAt = Date.now();
      const maxRepeatDurationMs = 45_000;

      const fire = () => {
        if (!this.isAlarmActive) return;
        const burstMs = this.triggerCompletionBurst(ctx, soundId, v);

        if (options.repeat && Date.now() - startedAt < maxRepeatDurationMs) {
          this.repeatTimer = setTimeout(() => {
            fire();
          }, burstMs + 650);
        } else {
          this.finishTimer = setTimeout(() => {
            if (this.isAlarmActive) {
              this.isAlarmActive = false;
              this.playingChangeCb?.(false);
              this.playingChangeCb = null;
            }
          }, burstMs + 80);
        }
      };

      fire();
      return true;
    } catch {
      this.stopAll();
      return false;
    }
  }

  /** Soft gentle chime when a break ends so user knows focus is ready. */
  playBreakEnd(volume: number): boolean {
    return this.playStart('pit-release', volume);
  }
}

export const audioService = new ProceduralAudioEngine();
