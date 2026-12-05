import { createNoiseField } from './noiseField';

const computes: Array<Record<string, number>> = [];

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
      computes.push({ uXScale: pos.material.uniforms.uXScale.value as number });
    }
    getCurrentRenderTarget() { return { texture: {} }; }
    dispose() {}
  },
}));

test('widening the view stretches particle x positions once, then stops', () => {
  const field = createNoiseField(document.createElement('canvas'), { mode: 'dark', texSize: 128 });
  field.resize(100, 100, 1);  // aspect 1 (same as initial)
  field.frame(1 / 60, 1);
  field.resize(300, 100, 1);  // aspect 3
  field.frame(1 / 60, 1);
  field.frame(1 / 60, 1);
  expect(computes.map((c) => c.uXScale)).toEqual([1, 3, 1]);
});
