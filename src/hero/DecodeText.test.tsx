import React from 'react';
import { act, render, screen } from '@testing-library/react';
import DecodeText from './DecodeText';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

vi.mock('./fonts', () => ({ loadHeroFont: () => Promise.resolve() }));
vi.mock('./usePrefersReducedMotion', () => ({ usePrefersReducedMotion: vi.fn(() => false) }));

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const glyphs = (c: HTMLElement) => c.querySelector('[aria-hidden="true"]')!.textContent;

test('exposes real text to assistive tech while scrambling', () => {
  render(<DecodeText as="h1" text="Pablo Jaramillo" />);
  expect(screen.getByRole('heading', { level: 1, name: 'Pablo Jaramillo' })).toBeInTheDocument();
});

test('scrambles mid-animation, then settles on the real text after delay + duration', async () => {
  const { container } = render(<DecodeText text="ML Engineer" />);
  await act(() => vi.advanceTimersByTimeAsync(700 + 300));
  expect(glyphs(container)).not.toBe('ML Engineer');
  await act(() => vi.advanceTimersByTimeAsync(900 + 100));
  expect(glyphs(container)).toBe('ML Engineer');
});

test('reduced motion renders final text immediately', () => {
  vi.mocked(usePrefersReducedMotion).mockReturnValue(true);
  const { container } = render(<DecodeText text="ML Engineer" />);
  expect(glyphs(container)).toBe('ML Engineer');
});

test('real text is present in the DOM for screen readers on non-heading elements', () => {
  render(<DecodeText text="ML Engineer" />);
  expect(screen.getByText('ML Engineer')).toBeInTheDocument();
});
