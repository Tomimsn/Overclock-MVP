'use client';

import React, { useEffect, useRef } from 'react';
import { resolveTheme } from '@/domain/constants';
import { useOverclockData } from '@/state/OverclockContext';

interface Particle {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  life: number;
  maxLife: number;
}

const PARTICLE_COUNT = 22;
// Half-resolution backing canvas cuts GPU texture memory & upload bandwidth by 75% (2MB vs 8.3MB)
// while giving ambient dust motes a softer atmospheric look.
const CANVAS_SCALE = 0.5;
// 12 FPS via setTimeout (no 60Hz requestAnimationFrame wakeups) moves particles ~0.5px/frame
// with dt-normalized velocity — visually indistinguishable while slashing CPU/GPU compositing work.
const FRAME_INTERVAL_MS = 83;

function makeParticle(w: number, h: number): Particle {
  const x = Math.random() * w;
  const y = Math.random() * h;
  return {
    x,
    y,
    prevX: x,
    prevY: y,
    r: 0.8 + Math.random() * 1.1,
    vx: (Math.random() - 0.5) * 0.14 * CANVAS_SCALE,
    vy: -(0.04 + Math.random() * 0.14) * CANVAS_SCALE,
    alpha: 0.05 + Math.random() * 0.12,
    life: 0,
    maxLife: 320 + Math.random() * 380,
  };
}

/**
 * Lightweight Structural Visual Engine:
 * - Zero full-screen color fog/tint overlays or red/hue screen filters
 * - Pure CSS architectural telemetry grid (zero canvas allocation, zero resize JS redraws)
 * - Low-overhead atmospheric dust particles on a 0.5x canvas stepped at 12fps with dirty-rect
 *   clearing (avoids 60Hz rAF wakeups and full-viewport clears behind `backdrop-filter` panels)
 * - Pauses automatically when tab is hidden; disabled on mobile / reduced motion
 */
export const AtmosphericEngine = React.memo(function AtmosphericEngine() {
  const { data, customThemes } = useOverclockData();
  const particlesRef = useRef<HTMLCanvasElement | null>(null);

  const theme = resolveTheme(data.settings.theme, customThemes);
  const particleColor =
    theme.scheme === 'light' ? 'rgba(15, 23, 42, 0.34)' : 'rgba(255, 255, 255, 0.38)';
  const animationsEnabled = data.settings.animations;

  useEffect(() => {
    const canvas = particlesRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let cssW = window.innerWidth;
    let w = (canvas.width = Math.max(1, Math.ceil(cssW * CANVAS_SCALE)));
    let h = (canvas.height = Math.max(1, Math.ceil(window.innerHeight * CANVAS_SCALE)));

    if (!animationsEnabled || prefersReduced) {
      ctx.clearRect(0, 0, w, h);
      return;
    }

    const particles: Particle[] = [];
    const init = () => {
      particles.length = 0;
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const p = makeParticle(w, h);
        p.life = Math.random() * p.maxLife;
        particles.push(p);
      }
      ctx.clearRect(0, 0, w, h);
    };
    init();

    let timerId: ReturnType<typeof setTimeout> | null = null;
    let resizeRaf: number | null = null;
    let running = !document.hidden && cssW >= 640;
    let lastDrawTime = performance.now();

    const step = () => {
      timerId = null;
      if (!running) return;

      const now = performance.now();
      const dtScale = Math.min(6, Math.max(1, (now - lastDrawTime) / 16.6667));
      lastDrawTime = now;

      // Dirty-rect clear only the tiny bounding box around each particle's prior position
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const pad = Math.ceil(p.r) + 2;
        ctx.clearRect(Math.floor(p.prevX) - pad, Math.floor(p.prevY) - pad, pad * 2 + 2, pad * 2 + 2);
      }

      ctx.fillStyle = particleColor;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.life += dtScale;
        p.x += p.vx * dtScale;
        p.y += p.vy * dtScale;

        if (p.life > p.maxLife || p.y < -6 || p.x < -6 || p.x > w + 6) {
          const fresh = makeParticle(w, h);
          fresh.y = h + 4;
          fresh.prevY = fresh.y;
          particles[i] = fresh;
          continue;
        }

        const t = p.life / p.maxLife;
        const fade = t < 0.15 ? t / 0.15 : t > 0.85 ? (1 - t) / 0.15 : 1;
        const size = p.r * 1.6;

        ctx.globalAlpha = p.alpha * fade;
        ctx.fillRect(p.x - size * 0.5, p.y - size * 0.5, size, size);
        p.prevX = p.x;
        p.prevY = p.y;
      }
      ctx.globalAlpha = 1;

      if (running) {
        timerId = setTimeout(step, FRAME_INTERVAL_MS);
      }
    };

    const startLoop = () => {
      if (running && timerId === null) {
        lastDrawTime = performance.now();
        timerId = setTimeout(step, FRAME_INTERVAL_MS);
      }
    };

    const stopLoop = () => {
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
    };

    const onResize = () => {
      if (resizeRaf !== null) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = null;
        cssW = window.innerWidth;
        w = canvas.width = Math.max(1, Math.ceil(cssW * CANVAS_SCALE));
        h = canvas.height = Math.max(1, Math.ceil(window.innerHeight * CANVAS_SCALE));
        if (cssW < 640) {
          running = false;
          stopLoop();
          ctx.clearRect(0, 0, w, h);
          return;
        }
        init();
        if (!document.hidden && !running) {
          running = true;
          startLoop();
        }
      });
    };

    const onVisibility = () => {
      running = !document.hidden && cssW >= 640;
      if (running) {
        startLoop();
      } else {
        stopLoop();
      }
    };

    if (running) {
      startLoop();
    } else {
      ctx.clearRect(0, 0, w, h);
    }

    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      running = false;
      stopLoop();
      if (resizeRaf !== null) cancelAnimationFrame(resizeRaf);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [particleColor, animationsEnabled]);

  return (
    <div className="atm-root" aria-hidden="true">
      <div className="atm-grid" />
      <canvas className="atm-particles" ref={particlesRef} />
    </div>
  );
});
