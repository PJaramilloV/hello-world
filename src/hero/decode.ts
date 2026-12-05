export const DECODE_GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*+<>/\=?';

/**
 * One frame of the "decoding" effect: the first floor(progress * length)
 * characters are the real text, the rest are random glyphs. Spaces stay spaces.
 */
export function scrambleFrame(
  target: string,
  progress: number,
  rand: () => number,
  glyphs: string = DECODE_GLYPHS,
): string {
  const p = Math.min(1, Math.max(0, progress));
  const locked = Math.floor(p * target.length);
  let out = '';
  for (let i = 0; i < target.length; i++) {
    const ch = target[i];
    if (i < locked || ch === ' ') out += ch;
    else out += glyphs[Math.floor(rand() * glyphs.length) % glyphs.length];
  }
  return out;
}
