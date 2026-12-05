export interface Vec2 { x: number; y: number }

const SMOOTHING_S = 0.08; // time constant of the velocity low-pass filter

/**
 * Tracks pointer velocity (sim units/s) from per-frame positions, low-pass
 * filtered so it eases out when the pointer stops, and capped at `maxSpeed`.
 */
export function createPointerMotion(maxSpeed = 3) {
  let last: Vec2 | null = null;
  const vel: Vec2 = { x: 0, y: 0 };

  return {
    update(x: number, y: number, dt: number): Vec2 {
      if (!last || dt <= 0) {
        last = { x, y };
        return { x: vel.x, y: vel.y };
      }
      const rawX = (x - last.x) / dt;
      const rawY = (y - last.y) / dt;
      last = { x, y };
      const k = 1 - Math.exp(-dt / SMOOTHING_S);
      vel.x += (rawX - vel.x) * k;
      vel.y += (rawY - vel.y) * k;
      const speed = Math.hypot(vel.x, vel.y);
      if (speed > maxSpeed) {
        vel.x *= maxSpeed / speed;
        vel.y *= maxSpeed / speed;
      }
      return { x: vel.x, y: vel.y };
    },
    /** Forget the last position (pointer left / re-entered) so the next update doesn't spike. */
    reset() {
      last = null;
      vel.x = 0;
      vel.y = 0;
    },
  };
}
