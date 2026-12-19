'use client';

import React, { useEffect, useRef, useState } from 'react';
import { resolveSpotifyUri, resolveYouTubeIds } from '@/domain/music-providers';
import { spotifyAdapter } from '@/services/spotify-adapter';
import { youtubeAdapter } from '@/services/youtube-adapter';
import { useMusicEmbedHost } from '@/state/MusicContext';

interface DockRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function useDockRect(dockEl: HTMLElement | null): DockRect | null {
  const [rect, setRect] = useState<DockRect | null>(null);

  useEffect(() => {
    if (!dockEl) {
      queueMicrotask(() => setRect(null));
      return;
    }

    let rafId: number | null = null;

    const measure = () => {
      const r = dockEl.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) {
        setRect((prev) => (prev === null ? prev : null));
        return;
      }
      const top = Math.round(r.top);
      const left = Math.round(r.left);
      const width = Math.round(r.width);
      const height = Math.round(r.height);
      setRect((prev) =>
        prev &&
        prev.top === top &&
        prev.left === left &&
        prev.width === width &&
        prev.height === height
          ? prev
          : { top, left, width, height },
      );
    };

    const scheduleMeasure = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        measure();
      });
    };

    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleMeasure) : null;
    ro?.observe(dockEl);
    window.addEventListener('resize', scheduleMeasure, { passive: true });
    // Capture-phase scroll listener tracks nested scrolling containers (e.g. `.oc-main`)
    window.addEventListener('scroll', scheduleMeasure, { passive: true, capture: true });

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('scroll', scheduleMeasure, { capture: true });
    };
  }, [dockEl]);

  return rect;
}

/**
 * Application-Level Persistent Embed Host mounted in AppShell.
 *
 * Mounts ONLY the currently active external provider (`activeSource === 'spotify'` OR
 * `activeSource === 'youtube'`) at root layout level so:
 * 1. Active playback NEVER stops or reloads when navigating away from `/music`.
 * 2. Inactive provider iframes are destroyed immediately (eliminating simultaneous
 *    Spotify + YouTube browser child processes, DRM workers, and ~100-160 MB RAM each).
 * 3. Subscribes via `useMusicEmbedHost()` so 1-second progress ticks never re-render it.
 */
export const PersistentEmbedHost = React.memo(function PersistentEmbedHost() {
  const { hydrated, activeSource, activeSpotify, activeYouTube, embedDocks } = useMusicEmbedHost();
  const spotifyHostRef = useRef<HTMLDivElement | null>(null);
  const youtubeHostRef = useRef<HTMLDivElement | null>(null);

  const spotifyItem = hydrated && activeSource === 'spotify' ? activeSpotify : null;
  const youtubeItem = hydrated && activeSource === 'youtube' ? activeYouTube : null;

  const spotifyUri = spotifyItem ? resolveSpotifyUri(spotifyItem) : null;
  const spotifyHeight = spotifyItem?.kind === 'track' ? 152 : 352;
  const ytIds = youtubeItem?.embeddable ? resolveYouTubeIds(youtubeItem) : {};
  const hasYouTubeEmbed = Boolean(ytIds.videoId || ytIds.listId);

  const spotifyRect = useDockRect(embedDocks.spotify);
  const youtubeRect = useDockRect(embedDocks.youtube);

  // Mount / update persistent Spotify controller
  useEffect(() => {
    const el = spotifyHostRef.current;
    if (!el || !spotifyUri) {
      spotifyAdapter.destroy();
      return;
    }
    void spotifyAdapter.mountOrUpdate(el, spotifyUri, spotifyHeight);
  }, [spotifyUri, spotifyHeight]);

  // Mount / update persistent YouTube IFrame API controller
  useEffect(() => {
    const el = youtubeHostRef.current;
    if (!el || !hasYouTubeEmbed) {
      youtubeAdapter.destroy();
      return;
    }
    void youtubeAdapter.mountOrUpdate(el, {
      videoId: ytIds.videoId,
      listId: ytIds.listId,
    });
  }, [hasYouTubeEmbed, ytIds.videoId, ytIds.listId]);

  // Clean up on root app unmount only
  useEffect(() => {
    return () => {
      spotifyAdapter.destroy();
      youtubeAdapter.destroy();
    };
  }, []);

  const showSpotify = Boolean(spotifyUri && spotifyRect);
  const showYouTube = Boolean(hasYouTubeEmbed && youtubeRect);

  return (
    <div aria-hidden={!showSpotify && !showYouTube} data-testid="persistent-embed-host">
      {/* Persistent Spotify Embed Slot */}
      <div
        ref={spotifyHostRef}
        data-testid="persistent-spotify-container"
        style={
          showSpotify && spotifyRect
            ? {
                position: 'fixed',
                top: spotifyRect.top,
                left: spotifyRect.left,
                width: spotifyRect.width,
                height: spotifyRect.height,
                zIndex: 30,
                borderRadius: 6,
                overflow: 'hidden',
              }
            : {
                // Keep hidden audio host inside viewport bounds (1px x 1px) so Chromium
                // never throttles cross-origin iframes or blocks background audio/onReady.
                position: 'fixed',
                bottom: 0,
                right: 0,
                width: 1,
                height: 1,
                opacity: 0.01,
                pointerEvents: 'none',
                zIndex: -1,
                overflow: 'hidden',
              }
        }
      />

      {/* Persistent YouTube IFrame API Slot */}
      <div
        ref={youtubeHostRef}
        data-testid="persistent-youtube-container"
        style={
          showYouTube && youtubeRect
            ? {
                position: 'fixed',
                top: youtubeRect.top,
                left: youtubeRect.left,
                width: youtubeRect.width,
                height: youtubeRect.height,
                zIndex: 30,
                borderRadius: 6,
                overflow: 'hidden',
              }
            : {
                position: 'fixed',
                bottom: 0,
                right: 0,
                width: 1,
                height: 1,
                opacity: 0.01,
                pointerEvents: 'none',
                zIndex: -1,
                overflow: 'hidden',
              }
        }
      />
    </div>
  );
});
