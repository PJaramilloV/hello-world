import React from 'react';
import { render } from '@testing-library/react';
import PageField from './PageField';
import { supportsWebGL2 } from './webgl';
import { createNoiseField } from './noiseField';

const fieldMock = {
  setPointer: vi.fn(), setMode: vi.fn(), resize: vi.fn(), frame: vi.fn(), dispose: vi.fn(),
};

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
