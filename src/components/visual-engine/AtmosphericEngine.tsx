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

const PARTICLE_COUNT = 28;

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
 * - Neutral architectural telemetry grid (theme-scheme aware, never tints content)
 * - Subtle optional dust particles (paused when hidden, disabled on mobile / reduced motion)
 * - Subscribes only to `useOverclockData` so timer ticks never trigger re-renders
 */
export const AtmosphericEngine = React.memo(function AtmosphericEngine() {
  const { data } = useOverclockData();
  const gridRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<HTMLCanvasElement | null>(null);

  const theme = resolveTheme(data.settings.theme);
  const gridColor = theme.tokens.gridLine;
  const particleColor = theme.scheme === 'light' ? 'rgba(15, 23, 42, 0.32)' : 'rgba(255, 255, 255, 0.36)';
  const animationsEnabled = data.settings.animations;

  // Draw crisp neutral architectural grid (debounced resize via rAF)
  useEffect(() => {
    let resizeRaf: number | null = null;

    const drawGrid = () => {
      const canvas = gridRef.current;
      if (!canvas) return;
      const w = (canvas.width = window.innerWidth);
      const h = (canvas.height = window.innerHeight);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = gridColor;
      ctx.lineWidth = 1;

      const step = w < 640 ? 48 : 64;
      ctx.beginPath();
      for (let x = step; x < w; x += step) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, h);
      }
      for (let y = step; y < h; y += step) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(w, y + 0.5);
      }
      ctx.stroke();
    };

    const scheduleDraw = () => {
      if (resizeRaf !== null) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = null;
        drawGrid();
      });
    };

    drawGrid();
    window.addEventListener('resize', scheduleDraw, { passive: true });
    return () => {
      if (resizeRaf !== null) cancelAnimationFrame(resizeRaf);
      window.removeEventListener('resize', scheduleDraw);
    };
  }, [gridColor]);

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

    if (!animationsEnabled || prefersReduced || w < 640) {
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
    let running = !document.hidden;

    const frame = () => {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = particleColor;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.life += 1;
        p.x += p.vx;
        p.y += p.vy;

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
      rafId = requestAnimationFrame(frame);
    };

    const onResize = () => {
      if (resizeRaf !== null) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = null;
        w = canvas.width = window.innerWidth;
        h = canvas.height = window.innerHeight;
        if (w < 640) {
          running = false;
          if (rafId !== null) {
            cancelAnimationFrame(rafId);
            rafId = null;
          }
          ctx.clearRect(0, 0, w, h);
          return;
        }
        init();
      });
    };

    const onVisibility = () => {
      running = !document.hidden;
      if (running && rafId === null) {
        rafId = requestAnimationFrame(frame);
      } else if (!running && rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    if (running) {
      rafId = requestAnimationFrame(frame);
    }

    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      running = false;
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (resizeRaf !== null) cancelAnimationFrame(resizeRaf);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [particleColor, animationsEnabled]);

  return (
    <div className="atm-root" aria-hidden="true">
      <canvas className="atm-grid" ref={gridRef} />
      <canvas className="atm-particles" ref={particlesRef} />
    </div>
  );
});
