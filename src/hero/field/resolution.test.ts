import { fieldPixelRatio } from './resolution';

test('ordinary screens keep their own pixel ratio', () => {
  expect(fieldPixelRatio(1707, 950, 1.125)).toBe(1.125);
});

test('never exceeds 1.5', () => {
  expect(fieldPixelRatio(375, 812, 3)).toBe(1.5);
});

test('large dense screens are scaled down to the pixel cap', () => {
  const r = fieldPixelRatio(2560, 1300, 1.5);
  expect(r).toBeLessThan(1.5);
  expect(2560 * 1300 * r * r).toBeLessThanOrEqual(2.5e6 + 1);
  expect(2560 * 1300 * r * r).toBeGreaterThan(2.45e6);
});

test('degenerate input', () => {
  expect(fieldPixelRatio(0, 0, 2)).toBe(1.5);
  expect(fieldPixelRatio(800, 600, NaN)).toBe(1);
});
