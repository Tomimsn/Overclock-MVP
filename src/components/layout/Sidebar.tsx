'use client';

import React, { useCallback, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  BookOpen,
  Calendar,
  CheckSquare,
  Clock,
  Home,
  Music,
  PenLine,
  Settings,
} from 'lucide-react';
import { OverclockLogo } from '@/components/brand/OverclockLogo';
import { useTimerStatus } from '@/state/OverclockContext';

const NAV_ITEMS = [
  { href: '/', label: 'RESUMEN DE HOY', icon: Home },
  { href: '/session', label: 'SESIÓN DE ENFOQUE', icon: Clock },
  { href: '/music', label: 'MÚSICA', icon: Music },
  { href: '/telemetry', label: 'TELEMETRÍA', icon: Activity },
  { href: '/subjects', label: 'MATERIAS Y EXÁMENES', icon: BookOpen },
  { href: '/todo', label: 'TAREAS (TO-DO)', icon: CheckSquare },
  { href: '/dump', label: 'DESCARGA MENTAL', icon: PenLine },
  { href: '/calendar', label: 'CALENDARIO', icon: Calendar },
] as const;

export const Sidebar = React.memo(function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const timerStatus = useTimerStatus();
  const prefetchedRef = useRef<Set<string>>(new Set());

  // Intent-based route prefetch (hover/focus) avoids firing 25+ RSC & JS chunk fetches
  // on initial page load while keeping navigation transitions near-instant.
  const prefetchRoute = useCallback(
    (href: string) => {
      if (href === pathname || prefetchedRef.current.has(href)) return;
      prefetchedRef.current.add(href);
      router.prefetch(href);
    },
    [pathname, router],
  );

  return (
    <nav className="oc-sidebar" aria-label="Navegación principal">
      <div className="oc-sidebar-logo">
        <Link
          href="/"
          prefetch={false}
          aria-label="OVERCLOCK — Inicio"
          title="OVERCLOCK"
          className="inline-flex items-center justify-center rounded-[10px] p-1.5 transition-transform duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
        >
          <OverclockLogo variant="symbol" size={26} />
        </Link>
        <span className="oc-logo-text sr-only">OVERCLOCK</span>
      </div>

      <div className="oc-nav-track flex flex-col items-center w-full py-2.5">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          const isTimerRunningHere = href === '/session' && timerStatus === 'running';
          return (
            <Link
              key={href}
              href={href}
              prefetch={false}
              onMouseEnter={() => prefetchRoute(href)}
              onFocus={() => prefetchRoute(href)}
              className={`oc-nav-btn ${active ? 'active' : ''}`}
              aria-current={active ? 'page' : undefined}
              aria-label={label}
            >
              <span className="oc-nav-indicator" />
              <Icon size={16} strokeWidth={1.6} />
              {isTimerRunningHere && (
                <span
                  className="absolute top-2.5 right-2.5 w-1.5 h-1.5 rounded-full bg-[var(--green)]"
                  title="Sesión en curso"
                />
              )}
              <span className="oc-nav-tooltip">{label}</span>
            </Link>
          );
        })}
      </div>

      <div className="oc-sidebar-spacer flex-1" />

      <div className="oc-sidebar-footer flex flex-col items-center py-2.5 gap-1 w-full relative">
        <div
          className="oc-mode-dot w-5 h-0.5 my-1 opacity-70"
          style={{ background: 'var(--accent)' }}
        />
        <Link
          href="/settings"
          prefetch={false}
          onMouseEnter={() => prefetchRoute('/settings')}
          onFocus={() => prefetchRoute('/settings')}
          className={`oc-nav-btn ${pathname === '/settings' ? 'active' : ''}`}
          aria-current={pathname === '/settings' ? 'page' : undefined}
          aria-label="CONFIGURACIÓN"
        >
          <span className="oc-nav-indicator" />
          <Settings size={16} strokeWidth={1.6} />
          <span className="oc-nav-tooltip">CONFIGURACIÓN</span>
        </Link>
      </div>
    </nav>
  );
});
