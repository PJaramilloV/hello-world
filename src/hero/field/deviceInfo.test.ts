import { formatDeviceInfo, readBattery, readDeviceInfo, shortGpuName } from './deviceInfo';

const UNMASKED = 0x9246;
function fakeGl(o: { renderer: string; maxTexture: number; float: boolean }) {
  return {
    MAX_TEXTURE_SIZE: 0x0d33,
    RENDERER: 0x1f01,
    getExtension: (name: string) =>
      name === 'WEBGL_debug_renderer_info' ? { UNMASKED_RENDERER_WEBGL: UNMASKED }
        : name === 'EXT_color_buffer_float' ? (o.float ? {} : null)
          : null,
    getParameter: (p: number) => (p === UNMASKED ? o.renderer : p === 0x0d33 ? o.maxTexture : null),
  } as unknown as WebGL2RenderingContext;
}
function fakeWin(o: { hardwareConcurrency?: number; deviceMemory?: number; screen: [number, number]; inner: [number, number]; dpr: number }) {
  return {
    navigator: { hardwareConcurrency: o.hardwareConcurrency, deviceMemory: o.deviceMemory, userAgent: 'TestAgent/1.0' },
    screen: { width: o.screen[0], height: o.screen[1] },
    innerWidth: o.inner[0],
    innerHeight: o.inner[1],
    devicePixelRatio: o.dpr,
  } as unknown as Window;
}
const bare = () => readDeviceInfo(null, fakeWin({ screen: [800, 600], inner: [800, 600], dpr: 1 }));

test('shortGpuName unwraps ANGLE strings', () => {
  expect(shortGpuName('ANGLE (AMD, AMD Radeon(TM) Graphics (0x0000164C) Direct3D11 vs_5_0 ps_5_0, D3D11)'))
    .toBe('AMD Radeon(TM) Graphics (0x0000164C)');
});

test('shortGpuName leaves other strings alone', () => {
  expect(shortGpuName('Apple GPU')).toBe('Apple GPU');
});

test('reads what the browser exposes', () => {
  const info = readDeviceInfo(
    fakeGl({ renderer: 'Apple GPU', maxTexture: 16384, float: true }),
    fakeWin({ hardwareConcurrency: 8, deviceMemory: 8, screen: [1707, 1067], inner: [774, 888], dpr: 1.125 }),
  );
  expect(info).toMatchObject({
    gpu: 'Apple GPU', cpuThreads: 8, memoryGb: 8, screen: '1707×1067', viewport: '774×888',
    pixelRatio: 1.125, maxTextureSize: 16384, floatTargets: true, userAgent: 'TestAgent/1.0',
  });
});

test('missing APIs become null, not errors', () => {
  expect(bare()).toMatchObject({ gpu: null, cpuThreads: null, memoryGb: null, maxTextureSize: null, floatTargets: null });
});

test('a context that throws is treated as unknown', () => {
  const gl = { getExtension: () => { throw new Error('lost'); }, getParameter: () => { throw new Error('lost'); } } as unknown as WebGL2RenderingContext;
  expect(readDeviceInfo(gl, fakeWin({ screen: [800, 600], inner: [800, 600], dpr: 1 })).gpu).toBeNull();
});

test('formatDeviceInfo has one line per topic', () => {
  const info = readDeviceInfo(
    fakeGl({ renderer: 'Apple GPU', maxTexture: 16384, float: true }),
    fakeWin({ hardwareConcurrency: 8, deviceMemory: 8, screen: [1707, 1067], inner: [774, 888], dpr: 1.125 }),
  );
  const lines = formatDeviceInfo(info, '87% · charging');
  expect(lines.map((l) => l.split(/\s+/)[0])).toEqual(['GPU', 'CPU', 'screen', 'battery', 'WebGL']);
  expect(lines.join('\n')).toContain('Apple GPU');
  expect(lines.join('\n')).toContain('8 threads');
  expect(lines.join('\n')).toContain('87% · charging');
});

test('formatDeviceInfo prints n/a for unknowns', () => {
  const lines = formatDeviceInfo(bare(), null).join('\n');
  expect(lines).toMatch(/GPU\s+n\/a/);
  expect(lines).toMatch(/battery\s+n\/a/);
});

test('readBattery formats level and state', async () => {
  expect(await readBattery({ getBattery: () => Promise.resolve({ level: 0.87, charging: true }) } as unknown as Navigator)).toBe('87% · charging');
  expect(await readBattery({ getBattery: () => Promise.resolve({ level: 0.54, charging: false }) } as unknown as Navigator)).toBe('54% · on battery');
});

test('readBattery is null when unsupported or rejected', async () => {
  expect(await readBattery({} as Navigator)).toBeNull();
  expect(await readBattery({ getBattery: () => Promise.reject(new Error('denied')) } as unknown as Navigator)).toBeNull();
});
