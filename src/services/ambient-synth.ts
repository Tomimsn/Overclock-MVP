/**
 * Original Royalty-Free (CC0) Procedural Ambient Track Synthesizer.
 *
 * Generates seamlessly loopable stereo 16-bit PCM WAV Blobs on demand for
 * OVERCLOCK's built-in chill, lo-fi, and deep-focus collections so tracks:
 * - Play through the exact same native HTMLAudioElement as user-uploaded MP3/OGG files
 * - Work 100% offline with zero broken third-party CDN links
 * - Carry zero copyright or licensing risk
 */
import type { AmbientSynthProfile } from '@/domain/music-types';

const SAMPLE_RATE = 16000;
const LOOP_SECONDS = 12;

interface ChordStep {
  freqs: number[];
}

interface ProfileRecipe {
  chords: ChordStep[];
  rainLevel: number;
  pulseRateHz: number;
  shimmerRatio: number;
  warmth: number;
}

const RECIPES: Record<AmbientSynthProfile, ProfileRecipe> = {
  'midnight-drift': {
    chords: [
      { freqs: [110, 164.81, 220, 261.63, 329.63] }, // Am7
      { freqs: [87.31, 130.81, 174.61, 220, 261.63] }, // Fmaj7
      { freqs: [130.81, 196.0, 246.94, 329.63] }, // Cmaj7
      { freqs: [98.0, 146.83, 196.0, 246.94, 293.66] }, // Em7/G
    ],
    rainLevel: 0.012,
    pulseRateHz: 0.25,
    shimmerRatio: 2.0,
    warmth: 0.14,
  },
  'lofi-rain': {
    chords: [
      { freqs: [146.83, 220.0, 261.63, 329.63] }, // Dm9
      { freqs: [98.0, 174.61, 246.94, 293.66] }, // G13
      { freqs: [130.81, 196.0, 246.94, 293.66] }, // Cmaj9
      { freqs: [110.0, 164.81, 220.0, 246.94] }, // Am9
    ],
    rainLevel: 0.048,
    pulseRateHz: 0.5,
    shimmerRatio: 1.5,
    warmth: 0.2,
  },
  'orbital-pad': {
    chords: [
      { freqs: [73.42, 110.0, 146.83, 220.0, 293.66] }, // D5 open space
      { freqs: [65.41, 98.0, 130.81, 196.0, 261.63] }, // C5 open space
      { freqs: [82.41, 123.47, 164.81, 246.94] }, // E5 open space
      { freqs: [73.42, 110.0, 164.81, 220.0] }, // Dsus2
    ],
    rainLevel: 0.008,
    pulseRateHz: 0.125,
    shimmerRatio: 2.0,
    warmth: 0.12,
  },
  'velvet-rhodes': {
    chords: [
      { freqs: [130.81, 164.81, 196.0, 246.94, 293.66] }, // Cmaj9
      { freqs: [110.0, 130.81, 164.81, 196.0, 246.94] }, // Am9
      { freqs: [87.31, 130.81, 164.81, 196.0, 220.0] }, // Fmaj9
      { freqs: [98.0, 146.83, 196.0, 246.94, 329.63] }, // G6
    ],
    rainLevel: 0.022,
    pulseRateHz: 0.5,
    shimmerRatio: 3.0,
    warmth: 0.22,
  },
  'telemetry-pulse': {
    chords: [
      { freqs: [146.83, 174.61, 220.0, 293.66] }, // Dm
      { freqs: [116.54, 174.61, 220.0, 261.63] }, // Bbmaj7
      { freqs: [130.81, 196.0, 261.63, 329.63] }, // C
      { freqs: [110.0, 164.81, 220.0, 261.63] }, // Am
    ],
    rainLevel: 0.01,
    pulseRateHz: 1.0,
    shimmerRatio: 2.0,
    warmth: 0.18,
  },
  'nordic-mist': {
    chords: [
      { freqs: [123.47, 185.0, 246.94, 293.66, 369.99] }, // Bm9
      { freqs: [98.0, 146.83, 185.0, 246.94, 293.66] }, // Gmaj7
      { freqs: [146.83, 220.0, 277.18, 369.99] }, // Dmaj7
      { freqs: [110.0, 164.81, 220.0, 277.18] }, // A6
    ],
    rainLevel: 0.02,
    pulseRateHz: 0.25,
    shimmerRatio: 2.0,
    warmth: 0.15,
  },
};

function writeString(view: DataView, offset: number, str: string): void {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

/** Synthesizes raw stereo 16-bit PCM WAV bytes for a built-in ambient track profile. */
export function synthesizeAmbientWavBuffer(profile: AmbientSynthProfile): ArrayBuffer {
  const recipe = RECIPES[profile] ?? RECIPES['midnight-drift'];
  const totalSamples = SAMPLE_RATE * LOOP_SECONDS;
  const numChannels = 2;
  const bytesPerSample = 2;
  const dataSize = totalSamples * numChannels * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  // Standard PCM WAV header
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true); // bits per sample
  writeString(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  const chordCount = recipe.chords.length;
  const chordDuration = LOOP_SECONDS / chordCount;
  const twoPi = Math.PI * 2;

  // Deterministic PRNG + one-pole lowpass state for soft rain/vinyl texture
  let seed = 1337 + profile.length * 97;
  let lpL = 0;
  let lpR = 0;
  const nextNoise = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };

  let offset = 44;
  for (let i = 0; i < totalSamples; i++) {
    const t = i / SAMPLE_RATE;
    const chordFloat = t / chordDuration;
    const chordIdx = Math.floor(chordFloat) % chordCount;
    const localT = t - Math.floor(chordFloat) * chordDuration;
    const norm = localT / chordDuration;

    // Smooth crossfade envelope per chord (avoids clicks at chord & loop boundaries)
    const attack = Math.min(1, localT / 0.65);
    const release = Math.min(1, (chordDuration - localT) / 0.65);
    const env = Math.sin(Math.min(attack, release) * (Math.PI / 2));

    // Gentle breathing modulation synchronized to integer cycles over the loop
    const lfoL = 0.84 + 0.16 * Math.sin(twoPi * recipe.pulseRateHz * t);
    const lfoR = 0.84 + 0.16 * Math.sin(twoPi * recipe.pulseRateHz * t + 0.9);

    const chord = recipe.chords[chordIdx];
    let sampleL = 0;
    let sampleR = 0;

    for (let k = 0; k < chord.freqs.length; k++) {
      const f = chord.freqs[k];
      // Quantize frequencies slightly to integer loop cycles for seamless wrap
      const qf = Math.round(f * LOOP_SECONDS) / LOOP_SECONDS;
      const pan = chord.freqs.length > 1 ? k / (chord.freqs.length - 1) : 0.5;
      const gainL = Math.cos(pan * (Math.PI / 2));
      const gainR = Math.sin(pan * (Math.PI / 2));

      const fund = Math.sin(twoPi * qf * t);
      const warm = recipe.warmth * Math.sin(twoPi * (qf * 2) * t + 0.4);
      const shimmer =
        k === chord.freqs.length - 1
          ? 0.08 * Math.sin(twoPi * (qf * recipe.shimmerRatio) * t) * (1 - norm * 0.6)
          : 0;

      const voice = (fund + warm + shimmer) / chord.freqs.length;
      sampleL += voice * (0.45 + 0.55 * gainL);
      sampleR += voice * (0.45 + 0.55 * gainR);
    }

    // Soft filtered rain / analog room texture
    if (recipe.rainLevel > 0) {
      lpL = lpL * 0.92 + nextNoise() * 0.08;
      lpR = lpR * 0.92 + nextNoise() * 0.08;
      sampleL += lpL * recipe.rainLevel;
      sampleR += lpR * recipe.rainLevel;
    }

    // Loop boundary micro-fade (150ms) guarantees zero pop on repeat
    const edgeSamples = Math.round(SAMPLE_RATE * 0.15);
    const edgeFade =
      i < edgeSamples
        ? i / edgeSamples
        : i > totalSamples - edgeSamples
          ? (totalSamples - i) / edgeSamples
          : 1;

    const outL = Math.max(-0.92, Math.min(0.92, sampleL * env * lfoL * edgeFade * 0.55));
    const outR = Math.max(-0.92, Math.min(0.92, sampleR * env * lfoR * edgeFade * 0.55));

    view.setInt16(offset, Math.round(outL * 32767), true);
    view.setInt16(offset + 2, Math.round(outR * 32767), true);
    offset += 4;
  }

  return buffer;
}

/** Synthesizes a smooth, click-free, seamlessly loopable stereo WAV Blob. */
export function synthesizeAmbientWavBlob(profile: AmbientSynthProfile): Blob {
  return new Blob([synthesizeAmbientWavBuffer(profile)], { type: 'audio/wav' });
}

const blobUrlCache = new Map<AmbientSynthProfile, string>();

/** Returns a cached Object URL for a built-in ambient track profile. */
export function getOrCreateAmbientBlobUrl(profile: AmbientSynthProfile): string {
  const existing = blobUrlCache.get(profile);
  if (existing) return existing;
  const blob = synthesizeAmbientWavBlob(profile);
  const url = URL.createObjectURL(blob);
  blobUrlCache.set(profile, url);
  return url;
}

export function revokeAmbientSynthCache(): void {
  for (const url of blobUrlCache.values()) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Ignore
    }
  }
  blobUrlCache.clear();
}
