import type { Metadata, Viewport } from 'next';
import '@fontsource/barlow-condensed/400.css';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-mono/600.css';
import './globals.css';
import { AppShell } from '@/components/layout/AppShell';

export const metadata: Metadata = {
  title: 'OVERCLOCK — Sistema de Estudio',
  description:
    'Sistema de estudio de alto rendimiento con telemetría inspirada en Fórmula 1. Local-first.',
  manifest: '/manifest.webmanifest',
};

export const viewport: Viewport = {
  themeColor: '#020808',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="theme-mercedes" data-animations="on" data-glow="on">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
