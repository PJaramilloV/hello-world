import { createPointerMotion } from './pointerMotion';

test('reports velocity when the pointer moves', () => {
  const m = createPointerMotion();
  m.update(0, 0, 1 / 60);
  const v = m.update(0.1, 0, 1 / 60); // 0.1 units in 1/60 s = 6 units/s raw
  expect(v.x).toBeGreaterThan(0);
  expect(v.y).toBe(0);
});

test('velocity decays to ~0 when the pointer stays still', () => {
  const m = createPointerMotion();
  m.update(0, 0, 1 / 60);
  m.update(0.1, 0, 1 / 60);
  let v = { x: 1, y: 1 };
  for (let i = 0; i < 60; i++) v = m.update(0.1, 0, 1 / 60);
  expect(Math.hypot(v.x, v.y)).toBeLessThan(0.01);
});

test('caps very fast flicks', () => {
  const m = createPointerMotion(3);
  m.update(0, 0, 1 / 60);
  let v = { x: 0, y: 0 };
  for (let i = 1; i < 30; i++) v = m.update(i * 1.0, 0, 1 / 60);
  expect(Math.hypot(v.x, v.y)).toBeLessThanOrEqual(3 + 1e-9);
});

test('a jump (pointer re-entering) does not create a velocity spike', () => {
  const m = createPointerMotion();
  m.update(0, 0, 1 / 60);
  m.reset();
  const v = m.update(5, 5, 1 / 60);
  expect(v).toEqual({ x: 0, y: 0 });
});
