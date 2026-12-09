export const MAX_FIELD_DPR = 1.5;
export const MAX_FIELD_PIXELS = 2.5e6;

/**
 * Pixel ratio for the field's drawing buffer. Cost follows canvas pixels, so the ratio is
 * the device's own, capped at `maxDpr` and lowered further when the buffer would exceed `maxPixels`.
 */
export function fieldPixelRatio(
  cssWidth: number,
  cssHeight: number,
  devicePixelRatio: number,
  maxDpr = MAX_FIELD_DPR,
  maxPixels = MAX_FIELD_PIXELS,
): number {
  const device = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  const ratio = Math.min(device, maxDpr);
  const area = cssWidth * cssHeight;
  if (!(area > 0)) return ratio;
  return Math.min(ratio, Math.sqrt(maxPixels / area));
}
