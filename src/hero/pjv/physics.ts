export interface Particles {
  pos: Float32Array;
  vel: Float32Array;
  target: Float32Array;
  count: number;
}

export interface Pointer { x: number; y: number; active: boolean }

export interface PhysicsParams {
  spring: number;        // 1/s² — pull toward target
  damping: number;       // 1/s  — velocity decay rate
  repelRadius: number;   // px
  repelStrength: number; // px/s² at the pointer
}

/** Slightly under-damped so particles overshoot a touch before settling. */
export const DEFAULT_PHYSICS: PhysicsParams = { spring: 60, damping: 9, repelRadius: 45, repelStrength: 9000 };

const MAX_DT = 1 / 30;
const SETTLE_DIST = 0.5; // px
const SETTLE_SPEED = 3;  // px/s (~0.05 px per 60 fps frame)

export function createParticles(targets: Float32Array, width: number, height: number, rand: () => number = Math.random): Particles {
  const count = targets.length / 2;
  const pos = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    pos[i * 2] = rand() * width;
    pos[i * 2 + 1] = rand() * height;
  }
  return { pos, vel: new Float32Array(count * 2), target: new Float32Array(targets), count };
}

export function retarget(p: Particles, targets: Float32Array): Particles {
  const count = targets.length / 2;
  const pos = new Float32Array(count * 2);
  const vel = new Float32Array(count * 2);
  const keep = Math.min(count, p.count) * 2;
  pos.set(p.pos.subarray(0, keep));
  vel.set(p.vel.subarray(0, keep));
  // New particles spawn at a random existing particle so they flow out of the mark.
  for (let i = keep / 2; i < count; i++) {
    const src = p.count > 0 ? Math.floor(Math.random() * p.count) : -1;
    pos[i * 2] = src >= 0 ? p.pos[src * 2] : targets[i * 2];
    pos[i * 2 + 1] = src >= 0 ? p.pos[src * 2 + 1] : targets[i * 2 + 1];
  }
  return { pos, vel, target: new Float32Array(targets), count };
}

/** Advances one step in place. Returns true when every particle is at rest on its target. */
export function stepParticles(p: Particles, pointer: Pointer, dt: number, params: PhysicsParams = DEFAULT_PHYSICS): boolean {
  const h = Math.min(Math.max(dt, 0), MAX_DT);
  const decay = Math.exp(-params.damping * h);
  const r = params.repelRadius;
  let settled = true;

  for (let i = 0; i < p.count; i++) {
    const ix = i * 2, iy = ix + 1;
    const x = p.pos[ix], y = p.pos[iy];
    let ax = params.spring * (p.target[ix] - x);
    let ay = params.spring * (p.target[iy] - y);

    if (pointer.active) {
      const dx = x - pointer.x, dy = y - pointer.y;
      const d = Math.hypot(dx, dy);
      if (d < r && d > 1e-6) {
        const f = params.repelStrength * (1 - d / r) ** 2;
        ax += (dx / d) * f;
        ay += (dy / d) * f;
      }
    }

    const vx = (p.vel[ix] + ax * h) * decay;
    const vy = (p.vel[iy] + ay * h) * decay;
    p.vel[ix] = vx;
    p.vel[iy] = vy;
    p.pos[ix] = x + vx * h;
    p.pos[iy] = y + vy * h;

    if (settled && (Math.hypot(p.target[ix] - p.pos[ix], p.target[iy] - p.pos[iy]) > SETTLE_DIST || Math.hypot(vx, vy) > SETTLE_SPEED)) {
      settled = false;
    }
  }
  return settled;
}
