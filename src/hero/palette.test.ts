import { heroPalette } from './palette';

test('dark palette', () =>
  expect(heroPalette('dark')).toEqual({ stops: ['#e600f0', '#8a1cc8', '#4b2aa8'], background: '#0d1116' }));

test('light palette', () =>
  expect(heroPalette('light')).toEqual({ stops: ['#b000c0', '#6a14a0', '#3a1f8a'], background: '#f8f9fa' }));
