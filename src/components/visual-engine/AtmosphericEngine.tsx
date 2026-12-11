'use client';

import React, { useEffect, useRef } from 'react';
import { resolveTheme } from '@/domain/constants';
import { useOverclock } from '@/state/OverclockContext';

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

const PARTICLE_COUNT = 58;

function makeParticle(w: number, h: number): Particle {
  return {
    x: Math.random() * w,
    y: Math.random() * h,
    r: 0.5 + Math.random() * 1.2,
    vx: (Math.random() - 0.5) * 0.18,
    vy: -(0.05 + Math.random() * 0.18),
    alpha: 0.04 + Math.random() * 0.18,
    life: 0,
    maxLife: 280 + Math.random() * 400,
  };
}

/**
 * Migrated Atmospheric Visual Engine (Visual Iteration 8):
 * - 3 radial fog volumes
 * - Perspective telemetry grid canvas
 * - 58 slow-drifting dust particles
 * - Vignette + 14s top-to-bottom scanline
 *
 * Fixes PERF-01: caches theme accent (no per-frame getComputedStyle),
 * pauses RAF loop when tab is hidden or animations are toggled off,
 * and cleans up all listeners & frames cleanly on unmount.
 */
export function AtmosphericEngine() {
  const { data } = useOverclock();
  const gridRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<HTMLCanvasElement | null>(null);
  const accent = resolveTheme(data.settings.theme).accent;
  const animationsEnabled = data.settings.animations;

  // Draw telemetry grid on mount, theme change, and resize
  useEffect(() => {
    const drawGrid = () => {
      const canvas = gridRef.current;
      if (!canvas) return;
      const w = (canvas.width = window.innerWidth);
      const h = (canvas.height = window.innerHeight);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, w, h);

      const hCount = 28;
      for (let i = 0; i <= hCount; i++) {
        const y = (h / hCount) * i;
        ctx.strokeStyle = accent;
        ctx.globalAlpha = 0.006 + (i / hCount) * 0.022;
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      const vCount = 40;
      for (let i = 0; i <= vCount; i++) {
        const x = (w / vCount) * i;
        ctx.strokeStyle = accent;
        ctx.globalAlpha = 0.008;
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }

      const ax = w * 0.3;
      const ay = h * 0.4;
      ctx.globalAlpha = 0.045;
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.moveTo(0, ay);
      ctx.lineTo(w, ay);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ax, 0);
      ctx.lineTo(ax, h);
      ctx.stroke();

      ctx.globalAlpha = 0.06;
      for (let x = 0; x < w; x += w / vCount) {
        ctx.beginPath();
        ctx.moveTo(x, ay - 4);
        ctx.lineTo(x, ay + 4);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };

    drawGrid();
    window.addEventListener('resize', drawGrid);
    return () => window.removeEventListener('resize', drawGrid);
  }, [accent]);

  // Particle animation loop with visibility & animations-toggle awareness
  useEffect(() => {
    const canvas = particlesRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);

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

    if (!animationsEnabled) {
      ctx.clearRect(0, 0, w, h);
      return;
    }

    let rafId: number | null = null;
    let running = !document.hidden;

    const frame = () => {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.life += 1;
        p.x += p.vx;
        p.y += p.vy;

        if (p.life > p.maxLife || p.y < -10 || p.x < -10 || p.x > w + 10) {
          particles[i] = makeParticle(w, h);
          particles[i].y = h + 10;
          continue;
        }

        const t = p.life / p.maxLife;
        const fade = t < 0.15 ? t / 0.15 : t > 0.85 ? (1 - t) / 0.15 : 1;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = accent;
        ctx.globalAlpha = p.alpha * fade;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(frame);
    };

    const onResize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
      init();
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

    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      running = false;
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [accent, animationsEnabled]);

  return (
    <div className="atm-root" aria-hidden="true">
      <div className="atm-fog-a" />
      <div className="atm-fog-b" />
      <div className="atm-fog-c" />
      <canvas className="atm-grid" ref={gridRef} />
      <canvas className="atm-particles" ref={particlesRef} />
      <div className="atm-vignette" />
      {animationsEnabled && <div className="atm-scanline" />}
    </div>
  );
}
