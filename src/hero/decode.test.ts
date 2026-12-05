import { scrambleFrame } from './decode';

test('progress 1 returns target', () =>
  expect(scrambleFrame('Pablo Jaramillo', 1, Math.random)).toBe('Pablo Jaramillo'));

test('progress 0 keeps spaces and length', () => {
  const s = scrambleFrame('Pablo Jaramillo', 0, () => 0);
  expect(s).toHaveLength(15);
  expect(s[5]).toBe(' ');
  expect(s[0]).toBe('A');
});

test('locks characters left to right', () => {
  const s = scrambleFrame('abcd', 0.5, () => 0);
  expect(s.slice(0, 2)).toBe('ab');
  expect(s.slice(2)).toBe('AA');
});

test('clamps progress outside [0,1]', () => {
  expect(scrambleFrame('ab', 2, Math.random)).toBe('ab');
  expect(scrambleFrame('ab', -1, () => 0)).toBe('AA');
});
