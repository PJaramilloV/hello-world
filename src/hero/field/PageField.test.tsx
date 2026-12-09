import React from 'react';
import { cleanup, render } from '@testing-library/react';
import PageField from './PageField';
import { supportsWebGL2 } from './webgl';
import { createNoiseField } from './noiseField';
import { statsRequested } from './statsFlag';

const fieldMock = {
  setPointer: vi.fn(), setMode: vi.fn(), setScroll: vi.fn(), resize: vi.fn(), frame: vi.fn(), dispose: vi.fn(),
};

vi.mock('./statsFlag', () => ({ statsRequested: vi.fn(() => false) }));
vi.mock('./webgl', () => ({ supportsWebGL2: vi.fn(() => true) }));
vi.mock('./noiseField', () => ({ createNoiseField: vi.fn(() => fieldMock) }));
vi.mock('../usePrefersReducedMotion', () => ({ usePrefersReducedMotion: vi.fn(() => false) }));

beforeEach(() => {
  vi.mocked(createNoiseField).mockClear();
  vi.mocked(supportsWebGL2).mockReturnValue(true);
  fieldMock.setMode.mockClear();
});

test('falls back when WebGL2 unsupported', () => {
  vi.mocked(supportsWebGL2).mockReturnValue(false);
  const onFallback = vi.fn();
  render(<PageField mode="dark" onFallback={onFallback} />);
  expect(onFallback).toHaveBeenCalled();
  expect(createNoiseField).not.toHaveBeenCalled();
});

test('falls back when the field cannot be created', () => {
  vi.mocked(createNoiseField).mockImplementationOnce(() => { throw new Error('no float textures'); });
  const onFallback = vi.fn();
  render(<PageField mode="dark" onFallback={onFallback} />);
  expect(onFallback).toHaveBeenCalled();
});

test('falls back on webglcontextlost', () => {
  const onFallback = vi.fn();
  const { container } = render(<PageField mode="dark" onFallback={onFallback} />);
  expect(onFallback).not.toHaveBeenCalled();
  expect(container.querySelector('canvas')).toHaveClass('page-field');
  container.querySelector('canvas')!.dispatchEvent(new Event('webglcontextlost'));
  expect(onFallback).toHaveBeenCalled();
  expect(fieldMock.dispose).toHaveBeenCalled();
});

test('theme change calls setMode without recreating the field', () => {
  const { rerender } = render(<PageField mode="dark" onFallback={() => {}} />);
  rerender(<PageField mode="light" onFallback={() => {}} />);
  expect(createNoiseField).toHaveBeenCalledTimes(1);
  expect(fieldMock.setMode).toHaveBeenCalledWith('light');
});

test('reduced motion: theme change redraws the frozen frame', async () => {
  const { usePrefersReducedMotion } = await import('../usePrefersReducedMotion');
  vi.mocked(usePrefersReducedMotion).mockReturnValue(true);
  const { rerender } = render(<PageField mode="dark" onFallback={() => {}} />);
  fieldMock.frame.mockClear();
  rerender(<PageField mode="light" onFallback={() => {}} />);
  expect(fieldMock.setMode).toHaveBeenCalledWith('light');
  expect(fieldMock.frame).toHaveBeenCalled();
  vi.mocked(usePrefersReducedMotion).mockReturnValue(false);
});

test('sizes the field with the capped pixel ratio', () => {
  const rectSpy = vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect')
    .mockReturnValue({ width: 2560, height: 1300, left: 0, top: 0 } as DOMRect);
  const original = window.devicePixelRatio;
  Object.defineProperty(window, 'devicePixelRatio', { value: 1.5, configurable: true });
  render(<PageField mode="dark" onFallback={() => {}} />);
  const [w, h, ratio] = fieldMock.resize.mock.calls.at(-1)!;
  expect([w, h]).toEqual([2560, 1300]);
  expect(ratio).toBeCloseTo(Math.sqrt(2.5e6 / (2560 * 1300)), 3);
  rectSpy.mockRestore();
  Object.defineProperty(window, 'devicePixelRatio', { value: original, configurable: true });
});

describe('scroll drag', () => {
  const setScrollY = (y: number) => {
    Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
    window.dispatchEvent(new Event('scroll'));
  };
  const setHidden = (hidden: boolean) => {
    Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'Date'] });
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
    fieldMock.setScroll.mockClear();
    fieldMock.frame.mockClear();
  });
  afterEach(() => {
    cleanup();
    Object.defineProperty(document, 'hidden', { value: false, configurable: true });
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
    vi.useRealTimers();
  });

  test('scrolling down drags the field upward', () => {
    render(<PageField mode="dark" onFallback={() => {}} />);
    vi.advanceTimersByTime(50);
    setScrollY(400);
    vi.advanceTimersByTime(50);
    expect(fieldMock.setScroll.mock.calls.at(-1)![0]).toBeGreaterThan(0);
  });

  test('a huge jump is capped at 6 units/s', () => {
    render(<PageField mode="dark" onFallback={() => {}} />);
    vi.advanceTimersByTime(50);
    setScrollY(50000);
    vi.advanceTimersByTime(200);
    const max = Math.max(...fieldMock.setScroll.mock.calls.map((c) => Math.abs(c[0])));
    expect(max).toBeLessThanOrEqual(6 + 1e-9);
    expect(max).toBeGreaterThan(0);
  });

  test('no drag spike when the tab comes back after scrolling while hidden', () => {
    render(<PageField mode="dark" onFallback={() => {}} />);
    vi.advanceTimersByTime(50);
    setHidden(true);
    setScrollY(9000);
    setHidden(false);
    fieldMock.setScroll.mockClear();
    vi.advanceTimersByTime(60);
    expect(fieldMock.setScroll.mock.calls[0][0]).toBe(0);
  });

  test('scrolling wakes the field from its idle frame rate', () => {
    render(<PageField mode="dark" onFallback={() => {}} />);
    vi.advanceTimersByTime(6000);
    fieldMock.frame.mockClear();
    vi.advanceTimersByTime(400);
    const idle = fieldMock.frame.mock.calls.length;
    setScrollY(100);
    fieldMock.frame.mockClear();
    vi.advanceTimersByTime(400);
    const awake = fieldMock.frame.mock.calls.length;
    // The fake clock ticks every 16 ms, just under the 60 fps interval, so 'awake' reads
    // about 30 fps here; it is still clearly above the 24 fps idle rate.
    expect(awake).toBeGreaterThan(idle + 2);
  });

  test('a viewport height change while scrolled down is not read as scrolling', () => {
    render(<PageField mode="dark" onFallback={() => {}} />);
    vi.advanceTimersByTime(50);
    setScrollY(5000);
    vi.advanceTimersByTime(2000); // let the real scroll's drag die away
    fieldMock.setScroll.mockClear();
    // Phone address bar collapsing, or a window resize: no scrolling happened.
    Object.defineProperty(window, 'innerHeight', { value: 700, configurable: true });
    vi.advanceTimersByTime(100);
    const max = Math.max(...fieldMock.setScroll.mock.calls.map((c) => Math.abs(c[0])));
    expect(max).toBeLessThan(1e-3);
  });

  test('reduced motion: no scroll drag', async () => {
    const { usePrefersReducedMotion } = await import('../usePrefersReducedMotion');
    vi.mocked(usePrefersReducedMotion).mockReturnValue(true);
    render(<PageField mode="dark" onFallback={() => {}} />);
    setScrollY(400);
    vi.advanceTimersByTime(100);
    expect(fieldMock.setScroll.mock.calls.filter((c) => c[0] !== 0)).toHaveLength(0);
    vi.mocked(usePrefersReducedMotion).mockReturnValue(false);
  });
});

describe('?stats meter', () => {
  beforeEach(() => { vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null); });
  afterEach(() => {
    vi.mocked(statsRequested).mockReturnValue(false);
    vi.restoreAllMocks();
  });

  test('no meter unless ?stats is present', () => {
    render(<PageField mode="dark" onFallback={() => {}} />);
    expect(document.querySelector('.field-stats')).toBeNull();
  });

  test('meter appears with ?stats and goes away on unmount', () => {
    vi.mocked(statsRequested).mockReturnValue(true);
    const { unmount } = render(<PageField mode="dark" onFallback={() => {}} />);
    expect(document.querySelector('.field-stats')).not.toBeNull();
    unmount();
    expect(document.querySelector('.field-stats')).toBeNull();
  });
});
