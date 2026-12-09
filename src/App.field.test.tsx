import React from 'react';
import { act, render, waitFor } from '@testing-library/react';
import App from './App';

vi.mock('./components/Timeline', () => ({ default: () => null }));
vi.mock('./hero/field/webgl', () => ({ supportsWebGL2: () => true }));
vi.mock('./hero/field/noiseField', () => ({
  createNoiseField: () => ({
    setPointer: vi.fn(), setMode: vi.fn(), setScroll: vi.fn(), resize: vi.fn(), frame: vi.fn(), dispose: vi.fn(),
  }),
}));

test('renders one fixed field canvas at page level and turns panels on', async () => {
  const { container } = render(<App />);
  const root = container.querySelector('.main-container')!;
  await waitFor(() => expect(root.querySelector(':scope > canvas.page-field')).not.toBeNull());
  expect(root).toHaveClass('page-field-on');
  expect(container.querySelectorAll('canvas.page-field')).toHaveLength(1);
  expect(container.querySelector('.about-section')).not.toHaveClass('hero-fallback');
});

test('context lost after start: panels off, hero shows the static image', async () => {
  const { container } = render(<App />);
  const canvas = await waitFor(() => {
    const c = container.querySelector('canvas.page-field');
    expect(c).not.toBeNull();
    return c!;
  });
  act(() => { canvas.dispatchEvent(new Event('webglcontextlost')); });
  await waitFor(() => expect(container.querySelector('.main-container')).not.toHaveClass('page-field-on'));
  expect(container.querySelector('.about-section')).toHaveClass('hero-fallback');
  expect(container.querySelector('canvas.page-field')).toBeNull();
});
