'use client';

import React, { useEffect, useState } from 'react';
import { useOverclock } from '@/state/OverclockContext';

/**
 * Global Persistent Background Layer mounted inside AppShell.
 *
 * Fixes all background system issues:
 * - Renders globally across ALL routes (never lost on navigation)
 * - Uses real image preloading with loading / loaded / error states
 * - Never leaves a broken image or blank screen: renders the tailored
 *   fallback gradient immediately and fades the image smoothly in once loaded
 * - Applies a dark telemetry readability scrim so F1 cards and typography
 *   stay sharp and high-contrast over bright custom photos
 */
export function BackgroundLayer() {
  const { activeBackground, reportBackgroundError } = useOverclock();
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const imageUrl = activeBackground.url;
  const isNone = activeBackground.id === 'none';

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
          opacity: isLoaded ? 0.35 : 0.9,
        }}
      />

      {/* Loaded static background image */}
      {imageUrl && failedUrl !== imageUrl && (
        <div
          className="absolute inset-0 bg-cover bg-center transition-opacity duration-700"
          style={{
            backgroundImage: `url("${imageUrl.replace(/"/g, '\\"')}")`,
            opacity: isLoaded ? 0.28 : 0,
          }}
        />
      )}

      {/* Dark telemetry readability scrim to preserve contrast on all pages */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 95% 95% at 50% 45%, rgba(2, 6, 12, 0.38) 0%, rgba(2, 6, 12, 0.78) 100%)',
        }}
      />
    </div>
  );
}
