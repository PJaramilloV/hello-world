import React from 'react';
import { render, screen } from '@testing-library/react';
import App from './App';

test('renders the owner name', () => {
  render(<App />);
  expect(screen.getByRole('heading', { level: 1, name: 'Pablo Jaramillo' })).toBeInTheDocument();
});
