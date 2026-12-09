// Hardware details for the ?stats meter, from built-in browser APIs only.
// Anything a browser does not expose comes back as null and prints as "n/a".

export interface DeviceInfo {
  gpu: string | null;
  cpuThreads: number | null;
  memoryGb: number | null;
  screen: string;
  viewport: string;
  pixelRatio: number;
  maxTextureSize: number | null;
  floatTargets: boolean | null;
  userAgent: string;
}

/** "ANGLE (AMD, AMD Radeon(TM) Graphics (0x0000164C) Direct3D11 vs_5_0 ps_5_0, D3D11)" -> the card's name. */
export function shortGpuName(raw: string): string {
  const angle = /^ANGLE \((.*)\)$/.exec(raw.trim());
  if (!angle) return raw.trim();
  const parts = angle[1].split(', ');
  const device = parts.length >= 2 ? parts[1] : parts[0];
  return device.replace(/\s+(Direct3D|OpenGL|Vulkan|Metal).*$/, '').trim() || raw.trim();
}

const positive = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);

export function readDeviceInfo(gl: WebGL2RenderingContext | null, win: Window = window): DeviceInfo {
  let gpu: string | null = null;
  let maxTextureSize: number | null = null;
  let floatTargets: boolean | null = null;
  if (gl) {
    try {
      const debug = gl.getExtension('WEBGL_debug_renderer_info');
      const raw = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      gpu = typeof raw === 'string' && raw ? shortGpuName(raw) : null;
      maxTextureSize = positive(gl.getParameter(gl.MAX_TEXTURE_SIZE));
      floatTargets = gl.getExtension('EXT_color_buffer_float') !== null;
    } catch {
      // A lost context throws or returns nothing; leave what we could not read as unknown.
    }
  }
  const nav = win.navigator as Navigator & { deviceMemory?: number };
  return {
    gpu,
    cpuThreads: positive(nav.hardwareConcurrency),
    memoryGb: positive(nav.deviceMemory),
    screen: `${win.screen.width}×${win.screen.height}`,
    viewport: `${win.innerWidth}×${win.innerHeight}`,
    pixelRatio: win.devicePixelRatio || 1,
    maxTextureSize,
    floatTargets,
    userAgent: nav.userAgent,
  };
}

interface BatteryLike { level: number; charging: boolean }

/** "87% · charging" / "54% · on battery"; null where the Battery API is missing or refused. Never rejects. */
export async function readBattery(nav: Navigator = navigator): Promise<string | null> {
  const getBattery = (nav as Navigator & { getBattery?: () => Promise<BatteryLike> }).getBattery;
  if (typeof getBattery !== 'function') return null;
  try {
    const battery = await getBattery.call(nav);
    return `${Math.round(battery.level * 100)}% · ${battery.charging ? 'charging' : 'on battery'}`;
  } catch {
    return null;
  }
}

const NA = 'n/a';
const row = (label: string, value: string) => `${label.padEnd(10)}${value}`;

export function formatDeviceInfo(info: DeviceInfo, battery: string | null): string[] {
  const threads = info.cpuThreads === null ? `threads ${NA}` : `${info.cpuThreads} threads`;
  // deviceMemory is deliberately coarse: the browser rounds and caps it.
  const memory = info.memoryGb === null ? `memory ${NA}` : `memory ~${info.memoryGb} GB`;
  const texture = info.maxTextureSize === null ? NA : String(info.maxTextureSize);
  const float = info.floatTargets === null ? NA : info.floatTargets ? 'yes' : 'no';
  return [
    row('GPU', info.gpu ?? NA),
    row('CPU', `${threads} · ${memory}`),
    row('screen', `${info.screen} @${info.pixelRatio} · viewport ${info.viewport}`),
    row('battery', battery ?? NA),
    row('WebGL', `max texture ${texture} · float targets ${float}`),
  ];
}
