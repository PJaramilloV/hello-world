import React, { useEffect, useRef } from 'react';
import type { Mode } from '../types';
import { heroPalette } from '../palette';
import { loadHeroFont } from '../fonts';
import { usePrefersReducedMotion } from '../usePrefersReducedMotion';
import { pointsFromAlpha, rasterizeText } from './sample';
import { createParticles, retarget, stepParticles, DEFAULT_PHYSICS, type Particles, type Pointer } from './physics';

const TEXT = 'PJV';
const SAMPLE_STEP = 3;   // css px between sampled points
const DOT = 2.4;         // css px particle size
const MAX_DPR = 1.5;

export default function PjvMark({ mode }: { mode: Mode }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef<Mode>(mode);
  const redrawRef = useRef<() => void>(() => {});
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    modeRef.current = mode;
    redrawRef.current();
  }, [mode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    let particles: Particles | null = null;
    let width = 0, height = 0, dpr = 1;
    let raf = 0, running = false, last = 0, disposed = false;
    const pointer: Pointer = { x: 0, y: 0, active: false };

    const draw = () => {
      if (!particles) return;
      const { stops } = heroPalette(modeRef.current);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const g = ctx.createLinearGradient(0, 0, width, height);
      g.addColorStop(0, stops[0]);
      g.addColorStop(0.5, stops[1]);
      g.addColorStop(1, stops[2]);
      ctx.fillStyle = g;
      // Soft glow reads well on the dark background; crisp dots on light.
      ctx.shadowColor = modeRef.current === 'dark' ? stops[0] : 'transparent';
      ctx.shadowBlur = modeRef.current === 'dark' ? 10 : 0;
      ctx.beginPath();
      for (let i = 0; i < particles.count; i++) ctx.rect(particles.pos[i * 2] - DOT / 2, particles.pos[i * 2 + 1] - DOT / 2, DOT, DOT);
      ctx.fill();
    };
    redrawRef.current = () => { if (!running) draw(); };

    const tick = (now: number) => {
      if (disposed || !particles) return;
      const dt = (now - last) / 1000;
      last = now;
      const settled = stepParticles(particles, pointer, dt, DEFAULT_PHYSICS);
      draw();
      if (settled && !pointer.active) { running = false; return; }
      raf = requestAnimationFrame(tick);
    };

    const start = () => {
      if (running || reduced || disposed) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };

    const layout = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      width = rect.width; height = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      const size = Math.min(height * 0.9, width / 1.9);
      const img = rasterizeText(TEXT, `700 ${size}px "Space Grotesk", sans-serif`, Math.round(width), Math.round(height));
      const targets = pointsFromAlpha(img.data, img.width, img.height, SAMPLE_STEP);
      if (!particles) {
        particles = createParticles(targets, width, height);
        if (reduced) particles.pos.set(targets);
      } else {
        particles = retarget(particles, targets);
        if (reduced) particles.pos.set(targets);
      }
      draw();
      start();
    };

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left, y = e.clientY - rect.top;
      const r = DEFAULT_PHYSICS.repelRadius;
      const near = x > -r && y > -r && x < rect.width + r && y < rect.height + r;
      pointer.x = x; pointer.y = y;
      // Mouse hovers; touch only counts while the finger is down.
      pointer.active = near && (e.pointerType !== 'touch' || e.buttons > 0 || e.type === 'pointerdown');
      if (pointer.active) start();
    };
    const onRelease = (e: PointerEvent) => {
      if (e.type === 'pointerup' && e.pointerType !== 'touch') return;
      pointer.active = false;
    };
    const onLeaveWindow = () => { pointer.active = false; };

    let ro: ResizeObserver | undefined;
    loadHeroFont().then(() => {
      if (disposed) return;
      layout();
      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(() => layout());
        ro.observe(canvas);
      }
    });

    if (!reduced) {
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerdown', onMove);
      window.addEventListener('pointerup', onRelease);
      window.addEventListener('pointercancel', onRelease);
      document.documentElement.addEventListener('pointerleave', onLeaveWindow);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro?.disconnect();
      redrawRef.current = () => {};
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onMove);
      window.removeEventListener('pointerup', onRelease);
      window.removeEventListener('pointercancel', onRelease);
      document.documentElement.removeEventListener('pointerleave', onLeaveWindow);
    };
  }, [reduced]);

  return <canvas ref={canvasRef} className="pjv-mark" role="img" aria-label="PJV" />;
}
