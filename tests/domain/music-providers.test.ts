import { describe, expect, it } from 'vitest';
import { parseSpotifyUrl, parseYouTubeMusicUrl } from '@/domain/music-providers';
import {
  BUILTIN_AMBIENT_TRACKS,
  normalizeMusicPreferences,
} from '@/domain/music-types';
import {
  deleteAudioTrackBlob,
  loadAudioTrackBlob,
  MAX_AUDIO_FILE_BYTES,
  saveAudioTrackBlob,
  validateAudioFile,
} from '@/storage/music-db';

describe('Spotify Embed URL parser', () => {
  it('parses valid Spotify playlist, album, track URLs, localized paths, and URIs', () => {
    const playlist = parseSpotifyUrl(
      'https://open.spotify.com/playlist/37i9dQZF1DX8Uebhn9wzrS?si=abc123',
    );
    expect(playlist.ok).toBe(true);
    if (playlist.ok) {
      expect(playlist.kind).toBe('playlist');
      expect(playlist.embedUrl).toBe(
        'https://open.spotify.com/embed/playlist/37i9dQZF1DX8Uebhn9wzrS?utm_source=generator',
      );
    }

    const album = parseSpotifyUrl(
      'https://open.spotify.com/intl-es/album/4aawyAB9vmqN3uQ7FjRGTy',
    );
    expect(album.ok).toBe(true);
    if (album.ok) {
      expect(album.kind).toBe('album');
      expect(album.contentId).toBe('4aawyAB9vmqN3uQ7FjRGTy');
    }

    const track = parseSpotifyUrl('spotify:track:4cOdK2wGLETKBW3PvgPWqT');
    expect(track.ok).toBe(true);
    if (track.ok) {
      expect(track.kind).toBe('track');
      expect(track.embedUrl).toContain('/embed/track/4cOdK2wGLETKBW3PvgPWqT');
    }
  });

  it('rejects invalid URLs, non-Spotify domains, and unsupported resource types', () => {
    expect(parseSpotifyUrl('').ok).toBe(false);
    expect(parseSpotifyUrl('not-a-url').ok).toBe(false);
    expect(parseSpotifyUrl('javascript:alert(1)').ok).toBe(false);
    expect(parseSpotifyUrl('https://example.com/playlist/37i9dQZF1DX8Uebhn9wzrS').ok).toBe(false);
    expect(parseSpotifyUrl('https://open.spotify.com/artist/0OdUWJ0sBjDrqHygGUXeCF').ok).toBe(
      false,
    );
    expect(parseSpotifyUrl('https://open.spotify.com/track/shortid').ok).toBe(false);
  });
});

describe('YouTube Music URL parser & honest external fallback', () => {
  it('embeds valid YouTube Music tracks, youtu.be links, and public PL/OLAK5uy playlists', () => {
    const song = parseYouTubeMusicUrl('https://music.youtube.com/watch?v=jfKfPfyJRdk');
    expect(song.ok).toBe(true);
    if (song.ok) {
      expect(song.embeddable).toBe(true);
      expect(song.kind).toBe('track');
      expect(song.embedUrl).toBe(
        'https://www.youtube-nocookie.com/embed/jfKfPfyJRdk?rel=0&modestbranding=1',
      );
    }

    const shortLink = parseYouTubeMusicUrl('https://youtu.be/5qap5aO4i9A');
    expect(shortLink.ok).toBe(true);
    if (shortLink.ok) {
      expect(shortLink.embeddable).toBe(true);
      expect(shortLink.embedUrl).toContain('/embed/5qap5aO4i9A');
    }

    const pubList = parseYouTubeMusicUrl(
      'https://music.youtube.com/playlist?list=PLFgquLnL59alCl_2TQvOiD5Vgm1hCaGSI',
    );
    expect(pubList.ok).toBe(true);
    if (pubList.ok) {
      expect(pubList.embeddable).toBe(true);
      expect(pubList.kind).toBe('playlist');
      expect(pubList.embedUrl).toContain('/embed/videoseries?list=PLFgquLnL59alCl_2TQvOiD5Vgm1hCaGSI');
    }
  });

  it('provides an honest external fallback for unsupported radio mixes (RD*), Liked Music (LM), and browse pages', () => {
    const radio = parseYouTubeMusicUrl(
      'https://music.youtube.com/playlist?list=RDCLAK5uy_kmPRjHDECIcuVwnKsx2Ng7fyNgFKWNJFs',
    );
    expect(radio.ok).toBe(true);
    if (radio.ok) {
      expect(radio.embeddable).toBe(false);
      expect(radio.embedUrl).toBeNull();
      expect(radio.fallbackReason).toMatch(/mezclas|radios/i);
    }

    const liked = parseYouTubeMusicUrl('https://music.youtube.com/playlist?list=LM');
    expect(liked.ok).toBe(true);
    if (liked.ok) {
      expect(liked.embeddable).toBe(false);
      expect(liked.embedUrl).toBeNull();
      expect(liked.fallbackReason).toMatch(/personales|privadas/i);
    }

    const browse = parseYouTubeMusicUrl('https://music.youtube.com/channel/UC-9-kyTW8ZkZNDHQJ6FgpwQ');
    expect(browse.ok).toBe(true);
    if (browse.ok) {
      expect(browse.embeddable).toBe(false);
      expect(browse.embedUrl).toBeNull();
    }
  });

  it('rejects non-YouTube and malformed URLs', () => {
    expect(parseYouTubeMusicUrl('').ok).toBe(false);
    expect(parseYouTubeMusicUrl('https://vimeo.com/123456').ok).toBe(false);
    expect(parseYouTubeMusicUrl('javascript:alert(1)').ok).toBe(false);
  });
});

describe('Local audio file validation, IndexedDB fallback, and music preferences normalization', () => {
  it('accepts supported audio files and rejects videos, empty files, and oversized files', () => {
    expect(validateAudioFile({ name: 'chill.mp3', type: 'audio/mpeg', size: 1024 }).ok).toBe(true);
    expect(validateAudioFile({ name: 'ambient.ogg', type: 'audio/ogg', size: 2048 }).ok).toBe(true);
    expect(validateAudioFile({ name: 'study.wav', type: 'audio/wav', size: 4096 }).ok).toBe(true);
    expect(validateAudioFile({ name: 'lossless.flac', type: '', size: 4096 }).ok).toBe(true);

    expect(validateAudioFile({ name: 'video.mp4', type: 'video/mp4', size: 2048 }).ok).toBe(false);
    expect(validateAudioFile({ name: 'notes.txt', type: 'text/plain', size: 100 }).ok).toBe(false);
    expect(validateAudioFile({ name: 'empty.mp3', type: 'audio/mpeg', size: 0 }).ok).toBe(false);
    expect(
      validateAudioFile({ name: 'huge.mp3', type: 'audio/mpeg', size: MAX_AUDIO_FILE_BYTES + 1 }).ok,
    ).toBe(false);
  });

  it('persists and deletes audio blobs via storage fallback and normalizes preferences safely', async () => {
    const id = 'custom_audio_test_1234';
    const blob = new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'audio/mpeg' });
    await saveAudioTrackBlob(id, blob);
    const loaded = await loadAudioTrackBlob(id);
    expect(loaded).not.toBeNull();
    expect(loaded?.size).toBe(4);

    await deleteAudioTrackBlob(id);
    expect(await loadAudioTrackBlob(id)).toBeNull();

    const prefs = normalizeMusicPreferences({
      enabled: true,
      activeSource: 'ambient',
      selectedAmbientTrackId: id,
      volume: 0.65,
      duckOnAlarm: true,
      duckRatio: 0.2,
      uploadedTracks: [
        {
          id,
          title: 'My Lo-Fi Loop',
          artist: 'Me',
          mimeType: 'audio/mpeg',
          sizeBytes: 1024,
          durationSec: 120,
          createdAt: '2026-12-12T00:00:00Z',
        },
      ],
    });

    expect(prefs.selectedAmbientTrackId).toBe(id);
    expect(prefs.volume).toBe(0.65);

    const invalidFallback = normalizeMusicPreferences({
      selectedAmbientTrackId: 'nonexistent_track',
      volume: 99,
    });
    expect(invalidFallback.selectedAmbientTrackId).toBe(BUILTIN_AMBIENT_TRACKS[0].id);
    expect(invalidFallback.volume).toBe(0.45);
  });
});
