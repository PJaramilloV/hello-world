import React, { useEffect, useRef } from 'react';
import type { Mode } from '../types';
import { usePrefersReducedMotion } from '../usePrefersReducedMotion';
import { createFrameScheduler, FIELD_SCHEDULE } from './scheduler';
import { supportsWebGL2 } from './webgl';
import { createNoiseField, type NoiseField } from './noiseField';
import { fieldPixelRatio } from './resolution';
import { createPointerMotion } from './pointerMotion';
import { statsRequested } from './statsFlag';
import { createFieldStats, type FieldStats } from './fieldStats';

const MAX_DT = 1 / 30;
const REDUCED_MOTION_STEPS = 120;
const MAX_SCROLL_SPEED = 6; // field units/s (1 viewport height = 2 units)

interface Props {
  mode: Mode;
  onFallback: () => void;
}

export default function PageField({ mode, onFallback }: Props) {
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

    const texSize = window.innerWidth >= 768 ? 256 : 128;
    let field: NoiseField;
    try {
      field = createNoiseField(canvas, { mode: modeRef.current, texSize });
    } catch {
      fallbackRef.current();
      return;
    }
    fieldRef.current = field;

    const scheduler = createFrameScheduler(FIELD_SCHEDULE, performance.now());
    let raf = 0, last = performance.now(), disposed = false;
    let stats: FieldStats | undefined;
    // Scroll position in field units, turned into a smoothed, capped velocity.
    const scrollMotion = createPointerMotion(MAX_SCROLL_SPEED);
    // Built from pixel deltas, so a change in viewport height (a phone's address bar
    // collapsing, a window resize) is not mistaken for scrolling.
    let scrollUnits = 0, lastScrollY = window.scrollY;
    const scrollPos = () => {
      const y = window.scrollY;
      scrollUnits += (y - lastScrollY) / (Math.max(window.innerHeight, 1) / 2);
      lastScrollY = y;
      return scrollUnits;
    };

    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      stats?.tick(now, scheduler.intensity(now) < 1);
      if (!scheduler.shouldRender(now)) return;
      const dt = Math.min((now - last) / 1000, MAX_DT);
      last = now;
      field.setScroll(scrollMotion.update(0, scrollPos(), dt).y);
      const intensity = scheduler.intensity(now);
      if (stats) stats.measure(() => field.frame(dt, intensity));
      else field.frame(dt, intensity);
    };
    const start = () => {
      if (raf || disposed || reduced || document.hidden) return;
      last = performance.now();
      // Forget where the page was, so scrolling done while paused doesn't fling the field.
      scrollMotion.reset();
      lastScrollY = window.scrollY;
      raf = requestAnimationFrame(loop);
    };

    const layout = () => {
      const rect = canvas.getBoundingClientRect();
      field.resize(rect.width, rect.height, fieldPixelRatio(rect.width, rect.height, window.devicePixelRatio));
      if (reduced) {
        // One settled, frozen frame.
        for (let i = 0; i < REDUCED_MOTION_STEPS; i++) field.frame(1 / 60, 1);
      }
    };
    layout();
    if (reduced) redrawFrozenRef.current = layout;
    // Debug meter, only with ?stats in the URL.
    if (statsRequested()) stats = createFieldStats(canvas, field, { particles: texSize * texSize }, layout);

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
    const onScroll = () => scheduler.notifyActivity(performance.now());
    const onVisibility = () => (document.hidden ? stop() : start());

    const onContextLost = (e: Event) => {
      e.preventDefault?.();
      teardown();
      fallbackRef.current();
    };

    let ro: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(layout);
      ro.observe(canvas);
    }

    canvas.addEventListener('webglcontextlost', onContextLost);
    if (!reduced) {
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerdown', onMove);
      window.addEventListener('pointerup', onRelease);
      window.addEventListener('pointercancel', onRelease);
      document.documentElement.addEventListener('pointerleave', onLeaveWindow);
      document.addEventListener('visibilitychange', onVisibility);
      window.addEventListener('scroll', onScroll, { passive: true });
    }
    start();

    function teardown() {
      if (disposed) return;
      disposed = true;
      stop();
      stats?.dispose();
      ro?.disconnect();
      canvas!.removeEventListener('webglcontextlost', onContextLost);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onMove);
      window.removeEventListener('pointerup', onRelease);
      window.removeEventListener('pointercancel', onRelease);
      document.documentElement.removeEventListener('pointerleave', onLeaveWindow);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('scroll', onScroll);
      fieldRef.current = null;
      redrawFrozenRef.current = null;
      field.dispose();
    }
    return teardown;
  }, [reduced]);

  return <canvas ref={canvasRef} className="page-field" aria-hidden="true" />;
}
