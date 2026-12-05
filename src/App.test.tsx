import React from 'react';
import { render, screen } from '@testing-library/react';
import App from './App';

// react-vertical-timeline-component resolves a nested React 18 under Node,
// which React 19 refuses to render. The Vite build dedupes it, so only tests need this.
vi.mock('./components/Timeline', () => ({ default: () => null }));

test('renders the owner name', () => {
  render(<App />);
  expect(screen.getByRole('heading', { level: 1, name: 'Pablo Jaramillo' })).toBeInTheDocument();
});
