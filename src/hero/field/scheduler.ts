export interface SchedulerOptions {
  activeFps: number;
  idleFps: number;
  idleAfterMs: number;
  idleIntensity: number;
}

export const FIELD_SCHEDULE: SchedulerOptions = { activeFps: 60, idleFps: 24, idleAfterMs: 3000, idleIntensity: 0.35 };

const EASE_MS = 1000;
const JITTER_MS = 0.5; // tolerate vsync timing jitter

/**
 * Activity-driven frame pacing: full rate while the pointer moves (and for
 * `idleAfterMs` after), then a lower frame rate and a calmer intensity.
 */
export function createFrameScheduler(opts: SchedulerOptions = FIELD_SCHEDULE, start: number) {
  let lastActivity = start;
  let lastRender = -Infinity;

  const idleFor = (now: number) => now - lastActivity - opts.idleAfterMs;

  return {
    notifyActivity(now: number) {
      lastActivity = now;
    },
    shouldRender(now: number): boolean {
      const fps = idleFor(now) > 0 ? opts.idleFps : opts.activeFps;
      if (now - lastRender < 1000 / fps - JITTER_MS) return false;
      lastRender = now;
      return true;
    },
    intensity(now: number): number {
      const t = idleFor(now);
      if (t <= 0) return 1;
      return 1 - (1 - opts.idleIntensity) * Math.min(1, t / EASE_MS);
    },
  };
}

export type FrameScheduler = ReturnType<typeof createFrameScheduler>;
