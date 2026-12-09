import { statsRequested } from './statsFlag';

test.each([
  ['?stats', true],
  ['?stats=1', true],
  ['?a=1&stats', true],
  ['', false],
  ['?a=stats', false],
])('%s -> %s', (query, want) => {
  expect(statsRequested(query)).toBe(want);
});
