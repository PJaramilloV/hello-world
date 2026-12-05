import { pointsFromAlpha } from './sample';

test('picks opaque pixels on the grid', () => {
  const a = new Uint8ClampedArray(4 * 4 * 4);
  a[(1 * 4 + 2) * 4 + 3] = 255; // pixel (2,1)
  expect(Array.from(pointsFromAlpha(a, 4, 4, 1))).toEqual([2, 1]);
});

test('ignores pixels below threshold', () => {
  const a = new Uint8ClampedArray(2 * 2 * 4);
  a[3] = 100;
  expect(pointsFromAlpha(a, 2, 2, 1)).toHaveLength(0);
});

test('caps at max points', () => {
  const a = new Uint8ClampedArray(100 * 100 * 4).fill(255);
  expect(pointsFromAlpha(a, 100, 100, 1, 2500)).toHaveLength(5000);
});
