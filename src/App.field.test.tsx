import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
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

describe('background switch in the nav bar', () => {
  afterEach(() => { window.localStorage.clear(); });
  const fieldCanvas = (c: HTMLElement) => c.querySelector('canvas.page-field');

  test('turns the field off (static hero, no panels) and back on', async () => {
    const { container } = render(<App />);
    await waitFor(() => expect(fieldCanvas(container)).not.toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Turn background animation off' }));
    expect(fieldCanvas(container)).toBeNull();
    expect(container.querySelector('.main-container')).not.toHaveClass('page-field-on');
    expect(container.querySelector('.about-section')).toHaveClass('hero-fallback');
    fireEvent.click(screen.getByRole('button', { name: 'Turn background animation on' }));
    await waitFor(() => expect(fieldCanvas(container)).not.toBeNull());
    expect(container.querySelector('.main-container')).toHaveClass('page-field-on');
    expect(container.querySelector('.about-section')).not.toHaveClass('hero-fallback');
  });

  test('the choice is remembered on the next visit', async () => {
    const first = render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Turn background animation off' }));
    first.unmount();
    const { container } = render(<App />);
    expect(screen.getByRole('button', { name: 'Turn background animation on' })).toBeInTheDocument();
    expect(fieldCanvas(container)).toBeNull();
    expect(container.querySelector('.about-section')).toHaveClass('hero-fallback');
  });

  test('the switch disappears when the field cannot run', async () => {
    const { container } = render(<App />);
    const canvas = await waitFor(() => { const c = fieldCanvas(container); expect(c).not.toBeNull(); return c!; });
    expect(screen.getByRole('button', { name: /background animation/ })).toBeInTheDocument();
    act(() => { canvas.dispatchEvent(new Event('webglcontextlost')); });
    await waitFor(() => expect(screen.queryByRole('button', { name: /background animation/ })).toBeNull());
  });
});
