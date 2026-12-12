import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COMPLETION_SOUNDS, START_SOUNDS } from '@/domain/constants';
import { audioService } from '@/services/audio';

function createMockAudioContext() {
  const oscillators: { type: OscillatorType; started: boolean; stopped: boolean; freqCalls: number[] }[] = [];
  const gains: { values: number[] }[] = [];
  const filters: { type: BiquadFilterType }[] = [];

  class MockParam {
    values: number[] = [];
    setValueAtTime(v: number) {
      this.values.push(v);
    }
    linearRampToValueAtTime(v: number) {
      this.values.push(v);
    }
    exponentialRampToValueAtTime(v: number) {
      this.values.push(v);
    }
  }

  class MockAudioContext {
    state: AudioContextState = 'running';
    currentTime = 0;
    destination = {};
    resume = vi.fn(async () => {
      this.state = 'running';
    });

    createOscillator() {
      const freq = new MockParam();
      const detune = new MockParam();
      const record: { type: OscillatorType; started: boolean; stopped: boolean; freqCalls: number[] } = {
        type: 'sine',
        started: false,
        stopped: false,
        freqCalls: freq.values,
      };
      oscillators.push(record);
      return {
        get type() {
          return record.type;
        },
        set type(v: OscillatorType) {
          record.type = v;
        },
        frequency: freq,
        detune,
        onended: null as null | (() => void),
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(() => {
          record.started = true;
        }),
        stop: vi.fn(() => {
          record.stopped = true;
        }),
      };
    }

    createGain() {
      const gain = new MockParam();
      gains.push({ values: gain.values });
      return {
        gain,
        connect: vi.fn(),
        disconnect: vi.fn(),
      };
    }

    createBiquadFilter() {
      const record: { type: BiquadFilterType } = { type: 'lowpass' };
      filters.push(record);
      return {
        get type() {
          return record.type;
        },
        set type(v: BiquadFilterType) {
          record.type = v;
        },
        frequency: new MockParam(),
        Q: new MockParam(),
        connect: vi.fn(),
        disconnect: vi.fn(),
      };
    }

    createDynamicsCompressor() {
      return {
        threshold: new MockParam(),
        knee: new MockParam(),
        ratio: new MockParam(),
        attack: new MockParam(),
        release: new MockParam(),
        connect: vi.fn(),
        disconnect: vi.fn(),
      };
    }
  }

  return { MockAudioContext, oscillators, gains, filters };
}

describe('Procedural Web Audio API engine', () => {
  let mock: ReturnType<typeof createMockAudioContext>;

  beforeEach(() => {
    vi.useFakeTimers();
    mock = createMockAudioContext();
    (window as unknown as { AudioContext: unknown }).AudioContext = mock.MockAudioContext;
    // Reset internal singleton context cleanly
    audioService.stopAll();
    (audioService as unknown as { ctx: null; compressor: null }).ctx = null;
    (audioService as unknown as { ctx: null; compressor: null }).compressor = null;
  });

  afterEach(() => {
    audioService.stopAll();
    vi.useRealTimers();
  });

  it('plays all 5 distinct start sounds cleanly', () => {
    expect(START_SOUNDS).toHaveLength(5);
    for (const s of START_SOUNDS) {
      const before = mock.oscillators.length;
      const ok = audioService.playStart(s.id, 0.7);
      expect(ok).toBe(true);
      expect(mock.oscillators.length).toBeGreaterThan(before);
    }
  });

  it('plays all 5 distinct multi-layered completion alarms and updates playing state', () => {
    expect(COMPLETION_SOUNDS).toHaveLength(5);
    for (const s of COMPLETION_SOUNDS) {
      const states: boolean[] = [];
      const before = mock.oscillators.length;
      const ok = audioService.playCompletion(s.id, 0.8, {
        repeat: false,
        onPlayingChange: (p) => states.push(p),
      });
      expect(ok).toBe(true);
      expect(states).toContain(true);
      // Every completion alarm synthesizes multiple layered oscillators
      expect(mock.oscillators.length - before).toBeGreaterThanOrEqual(6);
      audioService.stopAll();
      expect(states[states.length - 1]).toBe(false);
    }
  });

  it('respects volume = 0 (silent) and scales master gain with volume', () => {
    expect(audioService.playStart('pulse-chime', 0)).toBe(false);
    expect(audioService.playCompletion('apex-horn', 0)).toBe(false);

    audioService.playStart('pulse-chime', 0.25);
    const lowMaster = mock.gains[0].values[0];
    audioService.playStart('pulse-chime', 1.0);
    const highMaster = mock.gains.find((g) => g.values[0] > lowMaster)?.values[0] ?? 0;
    expect(highMaster).toBeGreaterThan(lowMaster * 2);
  });

  it('supports alarm repetition and immediate stopAll() cancellation', () => {
    const states: boolean[] = [];
    audioService.playCompletion('sector-beacon', 0.75, {
      repeat: true,
      onPlayingChange: (p) => states.push(p),
    });

    const firstCount = mock.oscillators.length;
    expect(audioService.isPlayingAlarm()).toBe(true);

    // Advance past first burst + pause -> triggers repeat burst
    vi.advanceTimersByTime(2600);
    expect(mock.oscillators.length).toBeGreaterThan(firstCount);

    // Stop alarm immediately -> no further bursts fire
    audioService.stopAll();
    expect(audioService.isPlayingAlarm()).toBe(false);
    expect(states[states.length - 1]).toBe(false);

    const countAfterStop = mock.oscillators.length;
    vi.advanceTimersByTime(10_000);
    expect(mock.oscillators.length).toBe(countAfterStop);
  });
});
