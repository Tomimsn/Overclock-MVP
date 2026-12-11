'use client';

import React, { useEffect } from 'react';
import { Toast } from '@/components/ui/Primitives';
import { AtmosphericEngine } from '@/components/visual-engine/AtmosphericEngine';
import { OverclockProvider, useOverclock } from '@/state/OverclockContext';
import { Sidebar } from './Sidebar';

function AppShellInner({ children }: { children: React.ReactNode }) {
  const { toastMessage } = useOverclock();

  // Register lightweight PWA service worker when supported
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
      <AtmosphericEngine />
      <div className="oc-app">
        <Sidebar />
        <main className="oc-main">{children}</main>
      </div>
      <Toast message={toastMessage} />
    </>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <OverclockProvider>
      <AppShellInner>{children}</AppShellInner>
    </OverclockProvider>
  );
}
