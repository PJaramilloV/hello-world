import React, { useEffect, useRef } from 'react';
import type { Mode } from '../types';
import { usePrefersReducedMotion } from '../usePrefersReducedMotion';
import { createFrameScheduler, FIELD_SCHEDULE } from './scheduler';
import { supportsWebGL2 } from './webgl';
import { createNoiseField, type NoiseField } from './noiseField';

const MAX_DPR = 1.5;
const MAX_DT = 1 / 30;
const REDUCED_MOTION_STEPS = 120;

interface Props {
  mode: Mode;
  onFallback: () => void;
}

export default function HeroBackground({ mode, onFallback }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fieldRef = useRef<NoiseField | null>(null);
  const modeRef = useRef<Mode>(mode);
  const fallbackRef = useRef(onFallback);
  const redrawFrozenRef = useRef<(() => void) | null>(null);
  const reduced = usePrefersReducedMotion();
  fallbackRef.current = onFallback;

  useEffect(() => {
    modeRef.current = mode;
    fieldRef.current?.setMode(mode);
    // With reduced motion nothing animates, so repaint the frozen frame in the new colours.
    redrawFrozenRef.current?.();
  }, [mode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!supportsWebGL2()) {
      fallbackRef.current();
      return;
    }

    let field: NoiseField;
    try {
      field = createNoiseField(canvas, { mode: modeRef.current, texSize: window.innerWidth >= 768 ? 256 : 128 });
    } catch {
      fallbackRef.current();
      return;
    }
    fieldRef.current = field;

    const scheduler = createFrameScheduler(FIELD_SCHEDULE, performance.now());
    let raf = 0, last = performance.now(), visible = true, disposed = false;

    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!scheduler.shouldRender(now)) return;
      const dt = Math.min((now - last) / 1000, MAX_DT);
      last = now;
      field.frame(dt, scheduler.intensity(now));
    };
    const start = () => {
      if (raf || disposed || reduced || !visible || document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };

    const layout = () => {
      const rect = canvas.getBoundingClientRect();
      field.resize(rect.width, rect.height, Math.min(window.devicePixelRatio || 1, MAX_DPR));
      if (reduced) {
        // One settled, frozen frame.
        for (let i = 0; i < REDUCED_MOTION_STEPS; i++) field.frame(1 / 60, 1);
      }
    };
    layout();
    if (reduced) redrawFrozenRef.current = layout;

    const toSim = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const aspect = rect.width / Math.max(rect.height, 1);
      const u = (e.clientX - rect.left) / rect.width;
      const v = (e.clientY - rect.top) / rect.height;
      const inside = u >= 0 && u <= 1 && v >= 0 && v <= 1;
      const pressed = e.pointerType !== 'touch' || e.buttons > 0 || e.type === 'pointerdown';
      return { x: (u * 2 - 1) * aspect, y: -(v * 2 - 1), active: inside && pressed };
    };
    const onMove = (e: PointerEvent) => {
      const p = toSim(e);
      field.setPointer(p);
      if (p.active) scheduler.notifyActivity(performance.now());
    };
    const onRelease = (e: PointerEvent) => {
      if (e.type === 'pointerup' && e.pointerType !== 'touch') return;
      field.setPointer({ x: 10, y: 10, active: false });
    };
    const onLeaveWindow = () => field.setPointer({ x: 10, y: 10, active: false });
    const onVisibility = () => (document.hidden ? stop() : start());

    const onContextLost = (e: Event) => {
      e.preventDefault?.();
      teardown();
      fallbackRef.current();
    };

    let ro: ResizeObserver | undefined;
    let io: IntersectionObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(layout);
      ro.observe(canvas);
    }
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) start(); else stop();
      });
      io.observe(canvas);
    }

    canvas.addEventListener('webglcontextlost', onContextLost);
    if (!reduced) {
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerdown', onMove);
      window.addEventListener('pointerup', onRelease);
      window.addEventListener('pointercancel', onRelease);
      document.documentElement.addEventListener('pointerleave', onLeaveWindow);
      document.addEventListener('visibilitychange', onVisibility);
    }
    start();

    function teardown() {
      if (disposed) return;
      disposed = true;
      stop();
      ro?.disconnect();
      io?.disconnect();
      canvas!.removeEventListener('webglcontextlost', onContextLost);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onMove);
      window.removeEventListener('pointerup', onRelease);
      window.removeEventListener('pointercancel', onRelease);
      document.documentElement.removeEventListener('pointerleave', onLeaveWindow);
      document.removeEventListener('visibilitychange', onVisibility);
      fieldRef.current = null;
      redrawFrozenRef.current = null;
      field.dispose();
    }
    return teardown;
  }, [reduced]);

  return <canvas ref={canvasRef} className="hero-field" aria-hidden="true" />;
}
