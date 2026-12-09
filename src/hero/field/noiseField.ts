import * as THREE from 'three';
import { GPUComputationRenderer, type Variable } from 'three/examples/jsm/misc/GPUComputationRenderer.js';
import type { Mode } from '../types';
import { heroPalette } from '../palette';
import { createPointerMotion } from './pointerMotion';
import { positionShader, renderFragmentShader, renderVertexShader, velocityShader } from './shaders';

export interface NoiseField {
  setPointer(p: { x: number; y: number; active: boolean }): void;
  setMode(mode: Mode): void;
  /** Page scroll velocity in field units/s (1 viewport height = 2 units); positive when scrolling down. */
  setScroll(velocity: number): void;
  resize(width: number, height: number, dpr: number): void;
  frame(dt: number, intensity: number): void;
  dispose(): void;
}

const POINT_SIZE = 1.8; // css px
const TRAIL_DECAY = 3.2; // 1/s — how fast old frames fade (higher = shorter streaks)

function linearColor(hex: string): THREE.Color {
  // Shader output is written raw, so keep the hex values as-is (no sRGB→linear conversion).
  return new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace);
}

/** GPU particle field. Throws if WebGL2 or float render targets are unavailable. */
export function createNoiseField(canvas: HTMLCanvasElement, opts: { mode: Mode; texSize: 128 | 256 }): NoiseField {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
  if (!renderer.capabilities.isWebGL2) {
    renderer.dispose();
    throw new Error('WebGL2 required');
  }
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;

  const size = opts.texSize;
  let aspect = Math.max(canvas.clientWidth, 1) / Math.max(canvas.clientHeight, 1);
  let dpr = 1;

  const gpu = new GPUComputationRenderer(size, size, renderer);
  const pos0 = gpu.createTexture();
  const vel0 = gpu.createTexture();
  const p = pos0.image.data as unknown as Float32Array; // GPUComputationRenderer creates float textures
  for (let i = 0; i < p.length; i += 4) {
    p[i] = (Math.random() * 2 - 1) * aspect;
    p[i + 1] = Math.random() * 2 - 1;
    p[i + 2] = 0;
    p[i + 3] = 1;
  }
  const posVar: Variable = gpu.addVariable('texturePosition', positionShader, pos0);
  const velVar: Variable = gpu.addVariable('textureVelocity', velocityShader, vel0);
  gpu.setVariableDependencies(posVar, [posVar, velVar]);
  gpu.setVariableDependencies(velVar, [posVar, velVar]);

  const simUniforms = () => ({
    uTime: { value: 0 }, uDt: { value: 0 }, uPointer: { value: new THREE.Vector2(10, 10) }, uPointerVel: { value: new THREE.Vector2() },
    uPointerActive: { value: 0 }, uIntensity: { value: 1 }, uAspect: { value: aspect }, uXScale: { value: 1 }, uScrollVel: { value: 0 },
  });
  Object.assign(posVar.material.uniforms, simUniforms());
  Object.assign(velVar.material.uniforms, simUniforms());
  posVar.wrapS = posVar.wrapT = THREE.ClampToEdgeWrapping;
  velVar.wrapS = velVar.wrapT = THREE.ClampToEdgeWrapping;

  const err = gpu.init();
  if (err !== null) {
    renderer.dispose();
    throw new Error(err);
  }

  const reference = new Float32Array(size * size * 2);
  for (let i = 0; i < size * size; i++) {
    reference[i * 2] = ((i % size) + 0.5) / size;
    reference[i * 2 + 1] = (Math.floor(i / size) + 0.5) / size;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(size * size * 3), 3));
  geometry.setAttribute('reference', new THREE.BufferAttribute(reference, 2));

  const material = new THREE.ShaderMaterial({
    vertexShader: renderVertexShader,
    fragmentShader: renderFragmentShader,
    uniforms: {
      texturePosition: { value: null }, textureVelocity: { value: null },
      uAspect: { value: aspect }, uSize: { value: POINT_SIZE },
      uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() },
      uAlpha: { value: 1 },
    },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(points);
  const camera = new THREE.Camera();

  // Trails: instead of clearing, scale the previous frame down (rgb and alpha alike,
  // so the premultiplied transparent canvas stays correct) and draw particles on top.
  const fadeMaterial = new THREE.ShaderMaterial({
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform float uFade; void main(){ gl_FragColor = vec4(0.0, 0.0, 0.0, uFade); }',
    uniforms: { uFade: { value: 0.1 } },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.ZeroFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  const fadeQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fadeMaterial);
  fadeQuad.frustumCulled = false;
  const fadeScene = new THREE.Scene();
  fadeScene.add(fadeQuad);

  let time = 0;
  const pointer = new THREE.Vector2(10, 10);
  let pointerActive = 0;
  const motion = createPointerMotion();
  const pointerVel = new THREE.Vector2();
  let scrollVel = 0;

  const setMode = (mode: Mode) => {
    const { stops } = heroPalette(mode);
    material.uniforms.uC0.value.copy(linearColor(stops[0]));
    material.uniforms.uC1.value.copy(linearColor(stops[1]));
    material.uniforms.uC2.value.copy(linearColor(stops[2]));
    // Dark: additive glow. Light: premultiplied "over" so particles read on #f8f9fa.
    material.blendDst = mode === 'dark' ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor;
    material.uniforms.uAlpha.value = mode === 'dark' ? 0.11 : 0.12;
    material.needsUpdate = true;
  };
  setMode(opts.mode);

  return {
    setPointer({ x, y, active }) {
      pointer.set(x, y);
      pointerActive = active ? 1 : 0;
    },
    setMode,
    setScroll(velocity) {
      scrollVel = Number.isFinite(velocity) ? velocity : 0;
    },
    resize(width, height, nextDpr) {
      if (width <= 0 || height <= 0) return;
      dpr = nextDpr;
      const next = width / height;
      posVar.material.uniforms.uXScale.value *= next / aspect;
      aspect = next;
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      renderer.clear();
      material.uniforms.uAspect.value = aspect;
      material.uniforms.uSize.value = POINT_SIZE * dpr;
      posVar.material.uniforms.uAspect.value = aspect;
      velVar.material.uniforms.uAspect.value = aspect;
    },
    frame(dt, intensity) {
      time += dt * (0.5 + 0.5 * intensity);
      if (pointerActive) {
        const v = motion.update(pointer.x, pointer.y, dt);
        pointerVel.set(v.x, v.y);
      } else {
        motion.reset();
        pointerVel.set(0, 0);
      }
      for (const v of [posVar, velVar]) {
        const u = v.material.uniforms;
        u.uTime.value = time;
        u.uDt.value = dt;
        u.uPointer.value.copy(pointer);
        u.uPointerVel.value.copy(pointerVel);
        u.uPointerActive.value = pointerActive * intensity;
        u.uIntensity.value = intensity;
        u.uScrollVel.value = scrollVel;
      }
      gpu.compute();
      posVar.material.uniforms.uXScale.value = 1;
      material.uniforms.texturePosition.value = gpu.getCurrentRenderTarget(posVar).texture;
      material.uniforms.textureVelocity.value = gpu.getCurrentRenderTarget(velVar).texture;
      renderer.setRenderTarget(null);
      fadeMaterial.uniforms.uFade.value = 1 - Math.exp(-TRAIL_DECAY * dt);
      renderer.render(fadeScene, camera);
      renderer.render(scene, camera);
    },
    dispose() {
      gpu.dispose();
      geometry.dispose();
      material.dispose();
      fadeQuad.geometry.dispose();
      fadeMaterial.dispose();
      renderer.dispose();
    },
  };
}
