import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { OverclockLogo } from '@/components/brand/OverclockLogo';
import { Sidebar } from '@/components/layout/Sidebar';
import { THEMES } from '@/domain/themes';
import { OverclockProvider } from '@/state/OverclockContext';

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ prefetch: vi.fn(), push: vi.fn() }),
}));

afterEach(() => {
  cleanup();
});

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

describe('OVERCLOCK Final Brand Identity, Logo Variants & Favicon Suite', () => {
  it('renders all 4 reusable logo variants cleanly with zero SVG filters or masks', () => {
    const { container } = render(
      <div>
        <OverclockLogo variant="full" size={28} showTagline />
        <OverclockLogo variant="symbol" size={26} />
        <OverclockLogo variant="mono" size={24} />
        <OverclockLogo variant="compact" size={16} />
      </div>,
    );

    expect(screen.getByTestId('overclock-logo-full')).toHaveTextContent('OVERCLOCK');
    expect(screen.getByTestId('overclock-logo-symbol')).toBeInTheDocument();
    expect(screen.getByTestId('overclock-logo-mono')).toBeInTheDocument();
    expect(screen.getByTestId('overclock-logo-compact')).toBeInTheDocument();

    // Pure lightweight vector geometry — zero expensive SVG filters or masks
    expect(container.querySelectorAll('svg')).toHaveLength(4);
    expect(container.querySelectorAll('filter, mask')).toHaveLength(0);
  });

  it('renders the definitive OVERCLOCK symbol inside Sidebar linked to home', () => {
    render(
      <OverclockProvider>
        <Sidebar />
      </OverclockProvider>,
    );

    const homeLink = screen.getByRole('link', { name: 'OVERCLOCK — Inicio' });
    expect(homeLink).toHaveAttribute('href', '/');
    expect(screen.getByTestId('overclock-logo-symbol')).toBeInTheDocument();
  });

  it('ships complete static brand SVGs, multi-format favicons, Apple Touch Icon, and valid PWA manifest', () => {
    const requiredAssets = [
      'favicon.svg',
      'favicon.ico',
      'favicon-16x16.png',
      'favicon-32x32.png',
      'apple-touch-icon.png',
      'icon.svg',
      'icon-192.png',
      'icon-512.png',
      'brand/overclock-logo-full.svg',
      'brand/overclock-symbol.svg',
      'brand/overclock-symbol-mono.svg',
      'brand/overclock-symbol-sm.svg',
    ];

    for (const rel of requiredAssets) {
      const fullPath = path.join(PUBLIC_DIR, rel);
      expect(fs.existsSync(fullPath), `Missing public/${rel}`).toBe(true);
      const stat = fs.statSync(fullPath);
      expect(stat.size).toBeGreaterThan(100);
    }

    // Verify valid PNG magic header on raster icons
    for (const png of ['favicon-16x16.png', 'favicon-32x32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png']) {
      const buf = fs.readFileSync(path.join(PUBLIC_DIR, png));
      expect(buf.subarray(0, 4)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    }

    // Verify manifest references official icon suite cleanly
    const manifest = JSON.parse(
      fs.readFileSync(path.join(PUBLIC_DIR, 'manifest.webmanifest'), 'utf8'),
    );
    expect(manifest.short_name).toBe('OVERCLOCK');
    const srcs = manifest.icons.map((i: { src: string }) => i.src);
    expect(srcs).toEqual(expect.arrayContaining(['/icon.svg', '/icon-192.png', '/icon-512.png']));
  });

  it('preserves all existing themes untouched', () => {
    expect(THEMES.length).toBeGreaterThanOrEqual(18);
    expect(THEMES.some((t) => t.key === 'mercedes')).toBe(true);
    expect(THEMES.some((t) => t.key === 'ferrari')).toBe(true);
    expect(THEMES.some((t) => t.key === 'clean-light')).toBe(true);
  });
});
