import React from 'react';
import { render } from '@testing-library/react';
import HeroBackground from './HeroBackground';
import { supportsWebGL2 } from './webgl';
import { createNoiseField } from './noiseField';

const fieldMock = {
  setPointer: vi.fn(), setMode: vi.fn(), resize: vi.fn(), frame: vi.fn(), dispose: vi.fn(),
};

vi.mock('./webgl', () => ({ supportsWebGL2: vi.fn(() => true) }));
vi.mock('./noiseField', () => ({ createNoiseField: vi.fn(() => fieldMock) }));

beforeEach(() => {
  vi.mocked(createNoiseField).mockClear();
  vi.mocked(supportsWebGL2).mockReturnValue(true);
  fieldMock.setMode.mockClear();
});

test('falls back when WebGL2 unsupported', () => {
  vi.mocked(supportsWebGL2).mockReturnValue(false);
  const onFallback = vi.fn();
  render(<HeroBackground mode="dark" onFallback={onFallback} />);
  expect(onFallback).toHaveBeenCalled();
  expect(createNoiseField).not.toHaveBeenCalled();
});

test('falls back when the field cannot be created', () => {
  vi.mocked(createNoiseField).mockImplementationOnce(() => { throw new Error('no float textures'); });
  const onFallback = vi.fn();
  render(<HeroBackground mode="dark" onFallback={onFallback} />);
  expect(onFallback).toHaveBeenCalled();
});

test('falls back on webglcontextlost', () => {
  const onFallback = vi.fn();
  const { container } = render(<HeroBackground mode="dark" onFallback={onFallback} />);
  expect(onFallback).not.toHaveBeenCalled();
  container.querySelector('canvas')!.dispatchEvent(new Event('webglcontextlost'));
  expect(onFallback).toHaveBeenCalled();
  expect(fieldMock.dispose).toHaveBeenCalled();
});

test('theme change calls setMode without recreating the field', () => {
  const { rerender } = render(<HeroBackground mode="dark" onFallback={() => {}} />);
  rerender(<HeroBackground mode="light" onFallback={() => {}} />);
  expect(createNoiseField).toHaveBeenCalledTimes(1);
  expect(fieldMock.setMode).toHaveBeenCalledWith('light');
});
