'use client';

import React, { useEffect, useRef } from 'react';
import { resolveTheme } from '@/domain/constants';
import { useOverclockData } from '@/state/OverclockContext';

interface Particle {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  life: number;
  maxLife: number;
}

const PARTICLE_COUNT = 26;
// 24 FPS keeps subtle sub-pixel dust motion visually identical while cutting continuous
// full-viewport canvas clears & GPU compositing wakeups by ~60%.
const TARGET_FRAME_MS = 1000 / 24;

function makeParticle(w: number, h: number): Particle {
  return {
    x: Math.random() * w,
    y: Math.random() * h,
    r: 0.6 + Math.random() * 1.0,
    vx: (Math.random() - 0.5) * 0.14,
    vy: -(0.04 + Math.random() * 0.14),
    alpha: 0.04 + Math.random() * 0.12,
    life: 0,
    maxLife: 320 + Math.random() * 380,
  };
}

/**
 * Lightweight Structural Visual Engine:
 * - Zero full-screen color fog/tint overlays or red/hue screen filters
 * - Pure CSS architectural telemetry grid (zero 8MB canvas texture, zero resize JS redraws)
 * - Subtle optional dust particles throttled to 24fps with delta-time compensation
 *   (paused when hidden, disabled on mobile / reduced motion)
 * - Subscribes only to `useOverclockData` so timer ticks, toasts, and clock updates never re-render it
 */
export const AtmosphericEngine = React.memo(function AtmosphericEngine() {
  const { data, customThemes } = useOverclockData();
  const particlesRef = useRef<HTMLCanvasElement | null>(null);

  const theme = resolveTheme(data.settings.theme, customThemes);
  const particleColor =
    theme.scheme === 'light' ? 'rgba(15, 23, 42, 0.32)' : 'rgba(255, 255, 255, 0.36)';
  const animationsEnabled = data.settings.animations;

  // Lightweight neutral ambient particles (skipped on small screens or reduced motion)
  useEffect(() => {
    const canvas = particlesRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);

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
    };
    init();

    let rafId: number | null = null;
    let resizeRaf: number | null = null;
    let running = !document.hidden && w >= 640;
    let lastDrawTime = 0;

    const frame = (now: number) => {
      if (!running) return;
      rafId = requestAnimationFrame(frame);

      if (lastDrawTime > 0 && now - lastDrawTime < TARGET_FRAME_MS) {
        return;
      }
      // Normalize velocity to original 60fps baseline regardless of frame throttle
      const dtScale =
        lastDrawTime > 0 ? Math.min(4, (now - lastDrawTime) / 16.6667) : 1;
      lastDrawTime = now;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = particleColor;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.life += dtScale;
        p.x += p.vx * dtScale;
        p.y += p.vy * dtScale;

        if (p.life > p.maxLife || p.y < -8 || p.x < -8 || p.x > w + 8) {
          particles[i] = makeParticle(w, h);
          particles[i].y = h + 8;
          continue;
        }

        const t = p.life / p.maxLife;
        const fade = t < 0.15 ? t / 0.15 : t > 0.85 ? (1 - t) / 0.15 : 1;

        ctx.globalAlpha = p.alpha * fade;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const startLoop = () => {
      if (running && rafId === null) {
        lastDrawTime = 0;
        rafId = requestAnimationFrame(frame);
      }
    };

    const stopLoop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const onResize = () => {
      if (resizeRaf !== null) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = null;
        w = canvas.width = window.innerWidth;
        h = canvas.height = window.innerHeight;
        if (w < 640) {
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
      running = !document.hidden && w >= 640;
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
