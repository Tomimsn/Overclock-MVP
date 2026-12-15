'use client';

import React, { useEffect } from 'react';
import { MiniMusicPlayer } from '@/components/music/MiniMusicPlayer';
import { PersistentEmbedHost } from '@/components/music/PersistentEmbedHost';
import { Toast } from '@/components/ui/Primitives';
import { AtmosphericEngine } from '@/components/visual-engine/AtmosphericEngine';
import { BackgroundLayer } from '@/components/visual-engine/BackgroundLayer';
import { MusicProvider } from '@/state/MusicContext';
import { OverclockProvider, useToastMessage } from '@/state/OverclockContext';
import { Sidebar } from './Sidebar';

/** Isolated Toast subscriber so showing/hiding toasts NEVER re-renders AppShell or active pages. */
const ToastHost = React.memo(function ToastHost() {
  const toastMessage = useToastMessage();
  return <Toast message={toastMessage} />;
});

function AppShellInner({ children }: { children: React.ReactNode }) {
  // Defer Service Worker registration until after initial load + idle so precaching
  // never competes with initial scripts, fonts, or hydration.
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !('serviceWorker' in navigator) ||
      process.env.NODE_ENV !== 'production'
    ) {
      return;
    }

    let cancelled = false;
    let idleId: number | null = null;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const registerSw = () => {
      if (cancelled) return;
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    };

    const scheduleRegister = () => {
      if (cancelled) return;
      if (typeof window.requestIdleCallback === 'function') {
        idleId = window.requestIdleCallback(registerSw, { timeout: 4000 });
      } else {
        timeoutId = setTimeout(registerSw, 2500);
      }
    };

    if (document.readyState === 'complete') {
      scheduleRegister();
    } else {
      window.addEventListener('load', scheduleRegister, { once: true });
    }

    return () => {
      cancelled = true;
      window.removeEventListener('load', scheduleRegister);
      if (idleId !== null && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId);
      }
      if (timeoutId !== null) clearTimeout(timeoutId);
    };
  }, []);

  return (
    <>
      <BackgroundLayer />
      <AtmosphericEngine />
      <div className="oc-app">
        <Sidebar />
        <main className="oc-main">{children}</main>
      </div>
      <PersistentEmbedHost />
      <MiniMusicPlayer />
      <ToastHost />
    </>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <OverclockProvider>
      <MusicProvider>
        <AppShellInner>{children}</AppShellInner>
      </MusicProvider>
    </OverclockProvider>
  );
}
