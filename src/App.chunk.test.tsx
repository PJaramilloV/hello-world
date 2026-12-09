import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import App from './App';

vi.mock('./components/Timeline', () => ({ default: () => null }));
// Simulates a 404 / network error on the lazily loaded three.js chunk.
vi.mock('./hero/field/PageField', () => { throw new Error('Failed to fetch dynamically imported module'); });

test('a failed field chunk leaves a readable page with the static hero', async () => {
  const { container } = render(<App />);
  await waitFor(() => expect(container.querySelector('.about-section')).toHaveClass('hero-fallback'));
  expect(container.querySelector('.main-container')).not.toHaveClass('page-field-on');
  expect(screen.getByRole('heading', { level: 1, name: 'Pablo Jaramillo' })).toBeInTheDocument();
});
