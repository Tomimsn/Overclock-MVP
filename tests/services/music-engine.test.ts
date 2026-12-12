import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  synthesizeAmbientWavBlob,
  synthesizeAmbientWavBuffer,
} from '@/services/ambient-synth';
import { ambientAudioEngine } from '@/services/music-engine';

class MockAudio {
  src = '';
  loop = false;
  preload = 'auto';
  volume = 1;
  paused = true;
  private listeners: Record<string, Set<() => void>> = {};
  playBehavior: 'ok' | 'not-allowed' | 'error' = 'ok';

  addEventListener(event: string, cb: () => void) {
    if (!this.listeners[event]) this.listeners[event] = new Set();
    this.listeners[event].add(cb);
  }
  removeEventListener(event: string, cb: () => void) {
    this.listeners[event]?.delete(cb);
  }
  emit(event: string) {
    this.listeners[event]?.forEach((cb) => cb());
  }
  load() {}
  play(): Promise<void> {
    if (this.playBehavior === 'not-allowed') {
      const err = new Error('Autoplay blocked');
      err.name = 'NotAllowedError';
      return Promise.reject(err);
    }
    if (this.playBehavior === 'error') {
      return Promise.reject(new Error('Decode error'));
    }
    this.paused = false;
    this.emit('play');
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
    this.emit('pause');
  }
}

describe('AmbientAudioEngine & Procedural CC0 Synth', () => {
  let latestAudio: MockAudio | null = null;
  const OriginalAudio = window.Audio;

  beforeEach(() => {
    vi.useFakeTimers();
    ambientAudioEngine.dispose();
    latestAudio = null;
    const CapturingAudio = function CapturingAudio() {
      const inst = new MockAudio();
      latestAudio = inst;
      return inst;
    };
    (window as unknown as { Audio: unknown }).Audio = CapturingAudio;
  });

  afterEach(() => {
    ambientAudioEngine.dispose();
    window.Audio = OriginalAudio;
    vi.useRealTimers();
  });

  it('synthesizes a valid stereo RIFF/WAVE PCM blob for built-in ambient profiles', () => {
    const buffer = synthesizeAmbientWavBuffer('midnight-drift');
    const blob = synthesizeAmbientWavBlob('midnight-drift');
    expect(blob.type).toBe('audio/wav');
    expect(blob.size).toBe(buffer.byteLength);
    expect(blob.size).toBeGreaterThan(100_000);
    const header = new Uint8Array(buffer.slice(0, 12));
    const riff = String.fromCharCode(...header.slice(0, 4));
    const wave = String.fromCharCode(...header.slice(8, 12));
    expect(riff).toBe('RIFF');
    expect(wave).toBe('WAVE');
  });

  it('plays, pauses, handles NotAllowedError autoplay blocks, and respects mute/volume', async () => {
    ambientAudioEngine.setBaseVolume(0.6);
    const res = await ambientAudioEngine.play('blob:track-1', true);
    expect(res.status).toBe('playing');
    expect(ambientAudioEngine.getSnapshot().isPlaying).toBe(true);
    expect(latestAudio?.volume).toBeCloseTo(0.6, 2);

    ambientAudioEngine.pause();
    expect(ambientAudioEngine.getSnapshot().isPlaying).toBe(false);

    if (latestAudio) latestAudio.playBehavior = 'not-allowed';
    const blocked = await ambientAudioEngine.play('blob:track-1', true);
    expect(blocked.status).toBe('autoplay-blocked');
    expect(ambientAudioEngine.getSnapshot().isPlaying).toBe(false);
  });

  it('smoothly ducks volume during Pomodoro alarms and restores baseVolume cleanly without stacking', async () => {
    ambientAudioEngine.setBaseVolume(0.8);
    await ambientAudioEngine.play('blob:track-1', true);
    expect(latestAudio?.volume).toBeCloseTo(0.8, 2);

    // Trigger ducking (20% of 0.8 = 0.16)
    ambientAudioEngine.setDucked(true, 0.2);
    // Repeated identical calls must NOT stack reductions
    ambientAudioEngine.setDucked(true, 0.2);

    vi.advanceTimersByTime(300);
    expect(latestAudio?.volume).toBeCloseTo(0.16, 2);
    expect(ambientAudioEngine.getSnapshot().isDucked).toBe(true);

    // User adjusts base volume to 0.5 while alarm is still ringing -> ducked target updates to 0.10
    ambientAudioEngine.setBaseVolume(0.5);
    expect(latestAudio?.volume).toBeCloseTo(0.1, 2);

    // Alarm ends -> smoothly restores to user's updated baseVolume (0.5), NOT old 0.8 or 0.1!
    ambientAudioEngine.setDucked(false, 0.2);
    vi.advanceTimersByTime(600);
    expect(latestAudio?.volume).toBeCloseTo(0.5, 2);
    expect(ambientAudioEngine.getSnapshot().isDucked).toBe(false);
  });
});
