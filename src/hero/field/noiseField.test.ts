import { createNoiseField } from './noiseField';

const computes: Array<{ uXScale: number; pointerVel: { x: number; y: number }; scrollVel: unknown }> = [];

vi.mock('three', async (orig) => {
  const real = await orig<typeof import('three')>();
  class FakeRenderer {
    capabilities = { isWebGL2: true };
    autoClear = true;
    setClearColor() {}
    setPixelRatio() {}
    setSize() {}
    clear() {}
    setRenderTarget() {}
    render() {}
    dispose() {}
  }
  return { ...real, WebGLRenderer: FakeRenderer };
});

vi.mock('three/examples/jsm/misc/GPUComputationRenderer.js', () => ({
  GPUComputationRenderer: class {
    vars: Array<{ name: string; material: { uniforms: Record<string, { value: unknown }> } }> = [];
    constructor(public w: number, public h: number) {}
    createTexture() { return { image: { data: new Float32Array(this.w * this.h * 4) } }; }
    addVariable(name: string) { const v = { name, material: { uniforms: {} } }; this.vars.push(v); return v; }
    setVariableDependencies() {}
    init() { return null; }
    compute() {
      const pos = this.vars.find((v) => v.name === 'texturePosition')!;
      const vel = this.vars.find((v) => v.name === 'textureVelocity')!;
      const pv = vel.material.uniforms.uPointerVel.value as { x: number; y: number };
      computes.push({ uXScale: pos.material.uniforms.uXScale.value as number, pointerVel: { x: pv.x, y: pv.y }, scrollVel: vel.material.uniforms.uScrollVel?.value });
    }
    getCurrentRenderTarget() { return { texture: {} }; }
    dispose() {}
  },
}));

beforeEach(() => { computes.length = 0; });

test('widening the view stretches particle x positions once, then stops', () => {
  const field = createNoiseField(document.createElement('canvas'), { mode: 'dark', texSize: 128 });
  field.resize(100, 100, 1);  // aspect 1 (same as initial)
  field.frame(1 / 60, 1);
  field.resize(300, 100, 1);  // aspect 3
  field.frame(1 / 60, 1);
  field.frame(1 / 60, 1);
  expect(computes.map((c) => c.uXScale)).toEqual([1, 3, 1]);
});

test('moving the pointer feeds its velocity to the sim; releasing clears it', () => {
  const field = createNoiseField(document.createElement('canvas'), { mode: 'dark', texSize: 128 });
  field.setPointer({ x: 0, y: 0, active: true });
  field.frame(1 / 60, 1);
  field.setPointer({ x: 0.05, y: 0, active: true });
  field.frame(1 / 60, 1);
  expect(computes[1].pointerVel.x).toBeGreaterThan(0);
  field.setPointer({ x: 10, y: 10, active: false });
  field.frame(1 / 60, 1);
  expect(computes[2].pointerVel).toEqual({ x: 0, y: 0 });
});

test('scroll velocity reaches the simulation', () => {
  const field = createNoiseField(document.createElement('canvas'), { mode: 'dark', texSize: 128 });
  field.setScroll(1.5);
  field.frame(1 / 60, 1);
  expect(computes[0].scrollVel).toBe(1.5);
});
