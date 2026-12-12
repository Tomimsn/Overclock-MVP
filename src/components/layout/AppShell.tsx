'use client';

import React, { useEffect } from 'react';
import { MiniMusicPlayer } from '@/components/music/MiniMusicPlayer';
import { PersistentEmbedHost } from '@/components/music/PersistentEmbedHost';
import { Toast } from '@/components/ui/Primitives';
import { AtmosphericEngine } from '@/components/visual-engine/AtmosphericEngine';
import { BackgroundLayer } from '@/components/visual-engine/BackgroundLayer';
import { MusicProvider } from '@/state/MusicContext';
import { OverclockProvider, useOverclockData } from '@/state/OverclockContext';
import { Sidebar } from './Sidebar';

function AppShellInner({ children }: { children: React.ReactNode }) {
  const { toastMessage } = useOverclockData();

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      process.env.NODE_ENV === 'production'
    ) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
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
      <Toast message={toastMessage} />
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
