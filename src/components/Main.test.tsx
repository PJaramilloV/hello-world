import React from 'react';
import { render, waitFor } from '@testing-library/react';
import Main from './Main';

// Simulates a 404 / network error on the lazily loaded three.js chunk.
vi.mock('../hero/field/HeroBackground', () => { throw new Error('Failed to fetch dynamically imported module'); });

test('a failed background chunk falls back to the static image instead of crashing', async () => {
  const { container } = render(<Main mode="dark" />);
  await waitFor(() => expect(container.querySelector('.about-section')).toHaveClass('hero-fallback'));
  expect(container.querySelector('h1')).toBeInTheDocument();
});
