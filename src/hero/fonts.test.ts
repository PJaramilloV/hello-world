import { loadHeroFont } from './fonts';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

test('resolves when fonts load', async () => {
  const load = vi.fn(() => Promise.resolve([]));
  await expect(loadHeroFont(2500, { load } as unknown as FontFaceSet)).resolves.toBeUndefined();
  expect(load).toHaveBeenCalled();
});

test('resolves after timeout when load hangs', async () => {
  let settled = false;
  const p = loadHeroFont(2500, { load: () => new Promise(() => {}) } as unknown as FontFaceSet).then(() => { settled = true; });
  await vi.advanceTimersByTimeAsync(2499);
  expect(settled).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  await p;
  expect(settled).toBe(true);
});

test('resolves when load rejects', async () => {
  await expect(loadHeroFont(2500, { load: () => Promise.reject(new Error('blocked')) } as unknown as FontFaceSet)).resolves.toBeUndefined();
});

test('resolves immediately when FontFaceSet missing', async () => {
  await expect(loadHeroFont(2500, undefined)).resolves.toBeUndefined();
});
