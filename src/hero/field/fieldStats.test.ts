import { createFieldStats } from './fieldStats';
import type { NoiseField } from './noiseField';

const field = {
  setPointer: vi.fn(), setMode: vi.fn(), setScroll: vi.fn(), resize: vi.fn(), frame: vi.fn(), dispose: vi.fn(),
} as unknown as NoiseField;

const meter = () => document.querySelector<HTMLElement>('pre.field-stats');
const setClipboard = (value: unknown) => Object.defineProperty(navigator, 'clipboard', { value, configurable: true });
const flush = () => new Promise((r) => setTimeout(r, 0));

let stats: ReturnType<typeof createFieldStats> | undefined;
beforeEach(() => {
  // jsdom has no canvas contexts; the meter must cope with that.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterEach(() => {
  stats?.dispose();
  stats = undefined;
  vi.restoreAllMocks();
});

const create = () => (stats = createFieldStats(document.createElement('canvas'), field, { particles: 65536 }, () => {}));

test('shows timings and the device block', () => {
  create();
  const text = meter()!.textContent!;
  for (const word of ['particles', '65,536', 'GPU', 'CPU', 'screen', 'battery', 'WebGL']) expect(text).toContain(word);
});

test('measure runs the frame it is given', () => {
  create();
  const run = vi.fn();
  stats!.measure(run);
  stats!.tick(1000, false);
  expect(run).toHaveBeenCalledTimes(1);
});

test('click copies a report that includes the user agent', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  setClipboard({ writeText });
  create();
  meter()!.click();
  await flush();
  expect(writeText).toHaveBeenCalledTimes(1);
  expect(writeText.mock.calls[0][0]).toContain('user agent');
  expect(writeText.mock.calls[0][0]).toContain(navigator.userAgent);
  expect(meter()!.textContent).toContain('copied');
});

test('refused clipboard shows a failure note and does not throw', async () => {
  setClipboard({ writeText: vi.fn().mockRejectedValue(new Error('denied')) });
  create();
  meter()!.click();
  await flush();
  expect(meter()!.textContent).toContain('copy failed');
});

test('missing clipboard API shows a failure note', async () => {
  setClipboard(undefined);
  create();
  meter()!.click();
  await flush();
  expect(meter()!.textContent).toContain('copy failed');
});

test('dispose removes the meter and the globals', () => {
  create();
  expect((window as unknown as Record<string, unknown>).__fieldBench).toBeTypeOf('function');
  stats!.dispose();
  stats = undefined;
  expect(meter()).toBeNull();
  expect((window as unknown as Record<string, unknown>).__fieldBench).toBeUndefined();
  expect((window as unknown as Record<string, unknown>).__fieldStep).toBeUndefined();
});

test('a text selection inside the meter survives the periodic refresh', () => {
  create();
  const el = meter()!;
  const node = el.firstChild;
  window.getSelection()!.selectAllChildren(el);
  stats!.tick(0, false);
  stats!.tick(600, false);
  expect(el.firstChild).toBe(node);
  expect(window.getSelection()!.toString()).toContain('field stats');
  window.getSelection()!.removeAllRanges();
});

test('the click that ends a selection does not trigger a copy', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  setClipboard({ writeText });
  create();
  window.getSelection()!.selectAllChildren(meter()!);
  meter()!.click();
  await flush();
  expect(writeText).not.toHaveBeenCalled();
  window.getSelection()!.removeAllRanges();
});
