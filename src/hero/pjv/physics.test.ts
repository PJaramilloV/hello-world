import { createParticles, retarget, stepParticles } from './physics';

const idle = { x: 0, y: 0, active: false };

test('converges to targets and reports settled', () => {
  const p = createParticles(new Float32Array([50, 50]), 100, 100, () => 0);
  let settled = false;
  for (let i = 0; i < 2000 && !settled; i++) settled = stepParticles(p, idle, 1 / 60);
  expect(settled).toBe(true);
  expect(p.pos[0]).toBeCloseTo(50, 0);
  expect(p.pos[1]).toBeCloseTo(50, 0);
});

test('active pointer pushes nearby particle away', () => {
  const p = createParticles(new Float32Array([50, 50]), 100, 100);
  p.pos.set([50, 50]); p.vel.fill(0);
  stepParticles(p, { x: 45, y: 50, active: true }, 1 / 60);
  expect(p.vel[0]).toBeGreaterThan(0);
});

test('inactive pointer exerts no force (touch released)', () => {
  const p = createParticles(new Float32Array([50, 50]), 100, 100);
  p.pos.set([50, 50]); p.vel.fill(0);
  stepParticles(p, { x: 45, y: 50, active: false }, 1 / 60);
  expect(p.vel[0]).toBe(0);
  expect(p.vel[1]).toBe(0);
});

test('retarget keeps positions and matches new count', () => {
  const p = createParticles(new Float32Array([1, 1, 2, 2]), 10, 10);
  const before = [p.pos[0], p.pos[1], p.pos[2], p.pos[3]];
  const q = retarget(p, new Float32Array([5, 5, 6, 6, 7, 7]));
  expect(q.count).toBe(3);
  expect(Array.from(q.pos.slice(0, 4))).toEqual(before);
  expect(Array.from(q.target)).toEqual([5, 5, 6, 6, 7, 7]);
});

test('retarget can shrink', () => {
  const p = createParticles(new Float32Array([1, 1, 2, 2, 3, 3]), 10, 10);
  expect(retarget(p, new Float32Array([5, 5])).count).toBe(1);
});

test('large dt does not explode', () => {
  const p = createParticles(new Float32Array([50, 50, 10, 10]), 100, 100);
  stepParticles(p, { x: 50, y: 50, active: true }, 0.5);
  for (const v of Array.from(p.vel)) { expect(Number.isFinite(v)).toBe(true); expect(Math.abs(v)).toBeLessThan(1e4); }
});
