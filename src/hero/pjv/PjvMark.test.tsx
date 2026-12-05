import React from 'react';
import { render, screen } from '@testing-library/react';
import PjvMark from './PjvMark';
import Main from '../../components/Main';

vi.mock('../fonts', () => ({ loadHeroFont: () => Promise.resolve(), HERO_FONT_FAMILY: '"Space Grotesk", sans-serif' }));

beforeAll(() => {
  // jsdom has no 2D canvas; give components a no-op context.
  const noop = () => {};
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ({
    setTransform: noop, clearRect: noop, fillRect: noop, fillText: noop, beginPath: noop, rect: noop, fill: noop,
    createLinearGradient: () => ({ addColorStop: noop }),
    getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
  }) as unknown as CanvasRenderingContext2D);
});

test('renders an accessible PJV canvas and no external avatar', () => {
  render(<Main mode="dark" />);
  expect(screen.getByRole('img', { name: 'PJV' }).tagName).toBe('CANVAS');
  expect(document.querySelector('img[src*="purepng"]')).toBeNull();
});

test('theme change does not remount the canvas', () => {
  const { rerender } = render(<PjvMark mode="dark" />);
  const c = screen.getByRole('img', { name: 'PJV' });
  rerender(<PjvMark mode="light" />);
  expect(screen.getByRole('img', { name: 'PJV' })).toBe(c);
});
