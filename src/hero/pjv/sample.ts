/**
 * Grid-samples an RGBA buffer, returning interleaved [x, y, x, y, ...] pixel
 * coordinates whose alpha is >= threshold. Evenly subsampled down to `max` points.
 */
export function pointsFromAlpha(
  alpha: Uint8ClampedArray,
  width: number,
  height: number,
  step: number,
  max = 2500,
  threshold = 128,
): Float32Array {
  const all: number[] = [];
  const s = Math.max(1, Math.floor(step));
  for (let y = 0; y < height; y += s) {
    for (let x = 0; x < width; x += s) {
      if (alpha[(y * width + x) * 4 + 3] >= threshold) all.push(x, y);
    }
  }
  const n = all.length / 2;
  if (n <= max) return new Float32Array(all);
  const out = new Float32Array(max * 2);
  for (let i = 0; i < max; i++) {
    const j = Math.floor((i * n) / max);
    out[i * 2] = all[j * 2];
    out[i * 2 + 1] = all[j * 2 + 1];
  }
  return out;
}

/** Draws `text` centred on an offscreen canvas and returns its pixels. */
export function rasterizeText(text: string, font: string, width: number, height: number): ImageData {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return new ImageData(width, height);
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.fillText(text, width / 2, height / 2);
  return ctx.getImageData(0, 0, width, height);
}
