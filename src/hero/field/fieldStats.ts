// The ?stats meter: a small on-screen readout of what the particle field costs on this
// device, plus what the browser says about the hardware. Only created when the URL asks for it.
import type { NoiseField } from './noiseField';
import { formatDeviceInfo, readBattery, readDeviceInfo } from './deviceInfo';

export interface FieldStats {
  /** Wrap one field frame so its GPU and JS time are measured. */
  measure(run: () => void): void;
  /** Call once per animation frame. */
  tick(now: number, idle: boolean): void;
  dispose(): void;
}

interface TimerExt { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number }
interface BenchResult { width: number; height: number; megapixels: number; frames: number; msPerFrame: number }
type StatsWindow = Window & {
  __fieldBench?: (width: number, height: number, frames?: number) => BenchResult;
  __fieldStep?: (n?: number) => void;
};

const UPDATE_MS = 500;
const NOTE_MS = 2500;
const row = (label: string, value: string) => `${label.padEnd(10)}${value}`;
const ms = (v: number) => v.toFixed(2);

export function createFieldStats(
  canvas: HTMLCanvasElement,
  field: NoiseField,
  info: { particles: number },
  restore: () => void,
): FieldStats {
  let gl: WebGL2RenderingContext | null = null;
  let ext: TimerExt | null = null;
  try {
    gl = canvas.getContext('webgl2') as WebGL2RenderingContext | null; // the field's own context
    ext = gl ? (gl.getExtension('EXT_disjoint_timer_query_webgl2') as TimerExt | null) : null;
  } catch {
    gl = null;
  }

  const device = readDeviceInfo(gl);
  let battery: string | null = null;
  let disposed = false;

  const el = document.createElement('pre');
  el.className = 'field-stats';
  el.title = 'Click to copy this report';
  Object.assign(el.style, {
    position: 'fixed', left: '8px', bottom: '8px', zIndex: '2147483000', margin: '0', padding: '8px 10px',
    font: '11px/1.45 ui-monospace, Menlo, Consolas, monospace', color: '#e8e8e8', background: 'rgba(0, 0, 0, 0.82)',
    border: '1px solid rgba(255, 255, 255, 0.18)', borderRadius: '6px', whiteSpace: 'pre', cursor: 'pointer',
    userSelect: 'text', maxWidth: 'calc(100vw - 16px)', overflowX: 'auto',
  });
  document.body.appendChild(el);

  // Rolling window, reset every UPDATE_MS.
  let windowStart = -1, fieldFrames = 0, browserFrames = 0, jsTotal = 0;
  let gpuTotal = 0, gpuCount = 0, gpuMax = 0;
  let shown = { fieldFps: 0, browserFps: 0, js: 0, gpuAvg: NaN, gpuMax: NaN, idle: false };
  let note = '';
  let noteTimer: ReturnType<typeof setTimeout> | undefined;
  let active: WebGLQuery | null = null;
  const pending: WebGLQuery[] = [];

  const lines = (): string[] => {
    const megapixels = (canvas.width * canvas.height) / 1e6;
    const gpu = Number.isNaN(shown.gpuAvg) ? 'n/a' : `${ms(shown.gpuAvg)} ms avg · ${ms(shown.gpuMax)} max`;
    return [
      row('canvas', `${canvas.width}×${canvas.height} (${megapixels.toFixed(2)} MP)`),
      row('particles', info.particles.toLocaleString('en-US')),
      row('field', `${shown.fieldFps} fps · ${shown.idle ? 'idle' : 'active'}`),
      row('browser', `${shown.browserFps} fps`),
      row('GPU time', gpu),
      row('JS time', `${ms(shown.js)} ms`),
      ...formatDeviceInfo(device, battery),
    ];
  };
  // Someone is selecting the meter's text (the fallback when copying is unavailable).
  const selecting = () => {
    const selection = typeof window.getSelection === 'function' ? window.getSelection() : null;
    return !!selection && !selection.isCollapsed && el.contains(selection.anchorNode);
  };
  const render = () => {
    // Rewriting the text would drop the selection, so leave it alone until they are done.
    if (disposed || selecting()) return;
    el.textContent = [`field stats · ${note || 'click to copy'}`, ...lines()].join('\n');
  };
  const report = () => [
    'field stats', ...lines(), row('user agent', device.userAgent), row('url', window.location.href), row('time', new Date().toISOString()),
  ].join('\n');
  const setNote = (text: string) => {
    note = text;
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => { note = ''; render(); }, NOTE_MS);
    render();
  };

  const onClick = () => {
    if (selecting()) return; // the click that ends a drag-select is not a copy request
    const text = report();
    let copy: Promise<void>;
    try {
      const clipboard = navigator.clipboard;
      copy = clipboard && typeof clipboard.writeText === 'function'
        ? Promise.resolve(clipboard.writeText(text))
        : Promise.reject(new Error('no clipboard'));
    } catch (err) {
      copy = Promise.reject(err);
    }
    copy.then(() => setNote('copied'), () => setNote('copy failed — select the text'));
  };
  el.addEventListener('click', onClick);

  readBattery().then((b) => { battery = b; render(); });

  const pollQueries = () => {
    if (!gl || !ext) return;
    const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT);
    while (pending.length && gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE)) {
      const query = pending.shift()!;
      if (!disjoint) {
        const elapsed = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
        gpuTotal += elapsed;
        gpuCount++;
        gpuMax = Math.max(gpuMax, elapsed);
      }
      gl.deleteQuery(query);
    }
  };

  const w = window as StatsWindow;
  // Console helpers for comparing canvas sizes and for stepping frames by hand.
  w.__fieldBench = (width, height, frames = 120) => {
    field.resize(width, height, 1);
    const start = performance.now();
    for (let i = 0; i < frames; i++) field.frame(1 / 60, 1);
    gl?.finish();
    const msPerFrame = (performance.now() - start) / frames;
    restore();
    return { width, height, megapixels: (width * height) / 1e6, frames, msPerFrame };
  };
  w.__fieldStep = (n = 1) => {
    for (let i = 0; i < n; i++) field.frame(1 / 60, 1);
  };

  render();

  return {
    measure(run) {
      const start = performance.now();
      if (gl && ext && !active && pending.length < 8) {
        active = gl.createQuery();
        if (active) gl.beginQuery(ext.TIME_ELAPSED_EXT, active);
      }
      try {
        run();
      } finally {
        if (gl && ext && active) {
          gl.endQuery(ext.TIME_ELAPSED_EXT);
          pending.push(active);
          active = null;
        }
        jsTotal += performance.now() - start;
        fieldFrames++;
      }
    },
    tick(now, idle) {
      if (disposed) return;
      if (windowStart < 0) windowStart = now;
      browserFrames++;
      pollQueries();
      const elapsed = now - windowStart;
      if (elapsed < UPDATE_MS) return;
      shown = {
        fieldFps: Math.round((fieldFrames * 1000) / elapsed),
        browserFps: Math.round((browserFrames * 1000) / elapsed),
        js: fieldFrames ? jsTotal / fieldFrames : 0,
        gpuAvg: gpuCount ? gpuTotal / gpuCount : ext ? shown.gpuAvg : NaN,
        gpuMax: gpuCount ? gpuMax : ext ? shown.gpuMax : NaN,
        idle,
      };
      windowStart = now;
      fieldFrames = browserFrames = jsTotal = gpuTotal = gpuCount = gpuMax = 0;
      render();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      clearTimeout(noteTimer);
      el.removeEventListener('click', onClick);
      el.remove();
      if (gl) for (const query of pending) gl.deleteQuery(query);
      pending.length = 0;
      delete w.__fieldBench;
      delete w.__fieldStep;
    },
  };
}
