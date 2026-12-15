'use client';

import React, { useEffect, useState } from 'react';
import { useOverclockData } from '@/state/OverclockContext';

/**
 * Global Persistent Background Layer mounted inside AppShell.
 *
 * - Renders globally across ALL routes (never lost on navigation)
 * - Subscribes only to `useOverclockData` so timer ticks never re-render it
 * - Uses real image preloading with loading / loaded / fallback states
 * - Never applies a color tint filter over the user's wallpaper: uses a neutral
 *   theme-scheme readability scrim (`var(--bg-scrim)`) so photos keep true colors
 */
export const BackgroundLayer = React.memo(function BackgroundLayer() {
  const { hydrated, activeBackground, reportBackgroundError } = useOverclockData();
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const imageUrl = activeBackground.url;
  const isNone = !hydrated || activeBackground.id === 'none';

  useEffect(() => {
    if (!imageUrl || isNone) return;

    let cancelled = false;
    const img = new Image();
    img.referrerPolicy = 'no-referrer';

    img.onload = () => {
      if (cancelled) return;
      setLoadedUrl(imageUrl);
      setFailedUrl((prev) => (prev === imageUrl ? null : prev));
      reportBackgroundError(null);
    };

    img.onerror = () => {
      if (cancelled) return;
      setFailedUrl(imageUrl);
      reportBackgroundError(activeBackground.id);
    };

    img.src = imageUrl;

    return () => {
      cancelled = true;
      img.onload = null;
      img.onerror = null;
    };
  }, [imageUrl, isNone, activeBackground.id, reportBackgroundError]);

  if (isNone) return null;

  const isLoaded = Boolean(imageUrl && loadedUrl === imageUrl && failedUrl !== imageUrl);

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden"
      aria-hidden="true"
      data-testid="global-background-layer"
      data-bg-id={activeBackground.id}
      data-bg-state={isLoaded ? 'loaded' : failedUrl === imageUrl ? 'fallback' : 'loading'}
    >
      {/* Visual fallback gradient — visible while loading or if remote image fails */}
      <div
        className="absolute inset-0 transition-opacity duration-500"
        style={{
          background: activeBackground.fallbackGradient,
          opacity: isLoaded ? 0.2 : 0.85,
        }}
      />

      {/* Loaded static background image — retains original natural colors */}
      {imageUrl && failedUrl !== imageUrl && (
        <div
          className="absolute inset-0 bg-cover bg-center transition-opacity duration-500"
          style={{
            backgroundImage: `url("${imageUrl.replace(/"/g, '\\"')}")`,
            opacity: isLoaded ? 0.28 : 0,
          }}
        />
      )}

      {/* Neutral scheme-aware readability scrim (zero hue tint) */}
      <div
        className="absolute inset-0"
        style={{
          background: 'var(--bg-scrim)',
        }}
      />
    </div>
  );
});
