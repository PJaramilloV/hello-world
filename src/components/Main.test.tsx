import React from 'react';
import { render } from '@testing-library/react';
import Main from './Main';

test('shows the static hero image when the page field failed', () => {
  const { container } = render(<Main mode="dark" fieldFailed />);
  expect(container.querySelector('.about-section')).toHaveClass('hero-fallback');
});

test('no fallback and no field canvas of its own by default', () => {
  const { container } = render(<Main mode="dark" />);
  expect(container.querySelector('.about-section')).not.toHaveClass('hero-fallback');
  expect(container.querySelector('.hero-field, .page-field')).toBeNull();
});
