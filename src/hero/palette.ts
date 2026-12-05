import type { Mode } from './types';

export interface HeroPalette {
  stops: [string, string, string];
  background: string;
}

const PALETTES: Record<Mode, HeroPalette> = {
  dark: { stops: ['#e600f0', '#8a1cc8', '#4b2aa8'], background: '#0d1116' },
  light: { stops: ['#b000c0', '#6a14a0', '#3a1f8a'], background: '#f8f9fa' },
};

export function heroPalette(mode: Mode): HeroPalette {
  const p = PALETTES[mode];
  return { stops: [...p.stops] as [string, string, string], background: p.background };
}
