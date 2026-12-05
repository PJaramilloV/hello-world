export const HERO_FONT_FAMILY = '"Space Grotesk", sans-serif';

/**
 * Waits for the hero font faces to load. Never rejects: on failure or after
 * `timeoutMs` it resolves anyway so animations start with the fallback font.
 */
export function loadHeroFont(
  timeoutMs = 2500,
  fonts: FontFaceSet | undefined = typeof document !== 'undefined' ? document.fonts : undefined,
): Promise<void> {
  if (!fonts || typeof fonts.load !== 'function') return Promise.resolve();
  const loaded = Promise.all([
    fonts.load('700 1em "Space Grotesk"'),
    fonts.load('400 1em "Space Grotesk"'),
  ]).then(
    () => undefined,
    () => undefined,
  );
  const timeout = new Promise<void>((resolve) => setTimeout(resolve, timeoutMs));
  return Promise.race([loaded, timeout]);
}
