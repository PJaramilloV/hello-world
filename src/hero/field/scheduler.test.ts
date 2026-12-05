import { createFrameScheduler, FIELD_SCHEDULE } from './scheduler';
import { supportsWebGL2 } from './webgl';

test('renders at active rate right after activity', () => {
  const s = createFrameScheduler(FIELD_SCHEDULE, 0);
  s.notifyActivity(0);
  expect(s.shouldRender(17)).toBe(true);
  expect(s.shouldRender(20)).toBe(false);
  expect(s.shouldRender(34)).toBe(true);
});

test('throttles to idle rate after 3000 ms without activity', () => {
  const s = createFrameScheduler(FIELD_SCHEDULE, 0);
  expect(s.shouldRender(5000)).toBe(true);
  expect(s.shouldRender(5020)).toBe(false);
  expect(s.shouldRender(5042)).toBe(true);
});

test('intensity is 1 when active and 0.35 when fully idle', () => {
  const s = createFrameScheduler(FIELD_SCHEDULE, 0);
  expect(s.intensity(100)).toBe(1);
  expect(s.intensity(3500)).toBeCloseTo(1 - 0.65 * 0.5);
  expect(s.intensity(4000)).toBeCloseTo(0.35);
  expect(s.intensity(60000)).toBeCloseTo(0.35);
});

test('activity wakes it instantly', () => {
  const s = createFrameScheduler(FIELD_SCHEDULE, 0);
  expect(s.intensity(10000)).toBeCloseTo(0.35);
  s.shouldRender(10000);
  s.notifyActivity(10005);
  expect(s.intensity(10005)).toBe(1);
  expect(s.shouldRender(10022)).toBe(true);
});

test('supportsWebGL2 is false in jsdom', () => expect(supportsWebGL2()).toBe(false));
