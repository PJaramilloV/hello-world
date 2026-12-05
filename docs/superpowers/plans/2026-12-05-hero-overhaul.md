# Hero Overhaul Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the about-section's static ribbon image and hot-linked avatar with a decoding name, a "PJV" particle mark, and a GPU noise-field particle background, all interactive and theme-aware.

**Architecture:** Pure, unit-tested logic modules (decode frames, particle physics, text sampling, frame scheduling, palette) under `src/hero/`, wrapped by thin React components that own canvases and animation loops. The background is a three.js GPGPU simulation (`GPUComputationRenderer`) loaded lazily; the PJV mark is Canvas 2D. `App` passes `mode` down so everything recolors live.

**Tech Stack:** React 19, TypeScript, SCSS, Vite 7, three@0.160 (+ `@types/three@0.160`), `@fontsource/space-grotesk`, Vitest 3 + jsdom + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-05-hero-overhaul-design.md`

## Global Constraints

- Static site only: `npm run build` → `dist/` → GitHub Pages. No runtime requests to third-party hosts (fonts are bundled via `@fontsource`, served from `dist/`).
- Everything below the about section keeps its current look and font stack; only the hero uses Space Grotesk.
- `type Mode = 'dark' | 'light'` everywhere; dark bg `#0d1116`, light bg `#f8f9fa`.
- Palette stops — dark: `#e600f0`, `#8a1cc8`, `#4b2aa8`; light: `#b000c0`, `#6a14a0`, `#3a1f8a`.
- `prefers-reduced-motion: reduce` → no scramble, PJV static & assembled, background a single frozen frame.
- No WebGL2 or context lost → static `bg-dark.png` / `bg-light.png` (keep those files).
- Decode: starts after 700 ms (FadeIn duration), runs 1200 ms.
- PJV: at most 2500 particles. Field: 256×256 (65 536) particles at viewport width ≥ 768 px, 128×128 below.
- devicePixelRatio capped at 1.5 for both canvases.
- Field idle: full rate (60 fps) while pointer active and 3000 ms after; then 24 fps and force/drift intensity 0.35. Pointer/touch wakes instantly.
- Field loop paused when hero is offscreen (IntersectionObserver) or `document.hidden`. PJV loop stops when settled; restarts on pointer movement over it.
- Work on branch `feat/hero-overhaul`. Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Theme toggle mid-animation** — toggling dark/light recolors PJV and field in place; no remount, no restart, no flash. (Task 4 test, Task 6 test)
2. **Resize / orientation change** — PJV re-samples targets and particles flow to the new shape without losing count; field canvas resizes, not stretches. (Task 3 test)
3. **Touch release** — after `pointerup`/`pointerleave`/`pointercancel` the pointer is inactive; no phantom repulsion point stuck where the finger lifted. (Task 3 test)
4. **WebGL context lost** (mobile GPU reset, backgrounded tab) — hero switches to the static image instead of going blank. (Task 6 test)
5. **Font fails or hangs** (offline, blocked) — `loadHeroFont` resolves after a timeout so decode and PJV still start with the fallback font. (Task 1 test)

---

### Task 1: Test infrastructure, hero font, shared hero utilities

The current `npx vitest run` crashes (vitest 1 cannot load ESM-only vite 7), and `src/App.test.tsx` is a stale CRA test.

**Files:**
- Modify: `package.json` (devDeps: `vitest@^3.2`, `jsdom`, `@types/three@~0.160.0`; deps: `@fontsource/space-grotesk`)
- Modify: `vite.config.ts` (add `test: { environment: 'jsdom', setupFiles: './src/setupTests.ts', globals: true }`; use `/// <reference types="vitest/config" />`)
- Modify: `src/App.test.tsx` (replace stale test)
- Create: `src/hero/types.ts`, `src/hero/palette.ts`, `src/hero/fonts.ts`, `src/hero/usePrefersReducedMotion.ts`
- Test: `src/hero/palette.test.ts`, `src/hero/fonts.test.ts`

**Interfaces:**
- Produces:
  - `type Mode = 'dark' | 'light'` (`types.ts`)
  - `heroPalette(mode: Mode): { stops: [string, string, string]; background: string }`
  - `HERO_FONT_FAMILY = '"Space Grotesk", sans-serif'`
  - `loadHeroFont(timeoutMs = 2500, fonts: FontFaceSet | undefined = document.fonts): Promise<void>` — never rejects
  - `usePrefersReducedMotion(): boolean` — live-updates on media query change; `false` when `matchMedia` absent

- [ ] **Step 1:** `git checkout -b feat/hero-overhaul`; install: `npm i -D vitest@^3.2 jsdom @types/three@~0.160.0` and `npm i @fontsource/space-grotesk`. Add the `test` block to `vite.config.ts`.
- [ ] **Step 2: Replace `src/App.test.tsx`**

```tsx
test('renders the owner name', () => {
  render(<App />);
  expect(screen.getByRole('heading', { level: 1, name: 'Pablo Jaramillo' })).toBeInTheDocument();
});
```

- [ ] **Step 3: Write failing tests**

```ts
// palette.test.ts
test('dark palette', () => expect(heroPalette('dark')).toEqual({ stops: ['#e600f0', '#8a1cc8', '#4b2aa8'], background: '#0d1116' }));
test('light palette', () => expect(heroPalette('light')).toEqual({ stops: ['#b000c0', '#6a14a0', '#3a1f8a'], background: '#f8f9fa' }));

// fonts.test.ts (vi.useFakeTimers())
test('resolves when fonts load', async () => { /* fonts.load resolves → promise resolves */ });
test('resolves after timeout when load hangs', async () => {
  const p = loadHeroFont(2500, { load: () => new Promise(() => {}) } as any);
  await vi.advanceTimersByTimeAsync(2500);
  await expect(p).resolves.toBeUndefined();
});
test('resolves when load rejects', async () => { /* load: () => Promise.reject() → resolves */ });
test('resolves immediately when FontFaceSet missing', async () => { await expect(loadHeroFont(2500, undefined)).resolves.toBeUndefined(); });
```

- [ ] **Step 4:** Run `npx vitest run src/hero` — expect FAIL (modules missing).
- [ ] **Step 5:** Implement the four modules. `loadHeroFont` races `Promise.all([fonts.load('700 1em "Space Grotesk"'), fonts.load('400 1em "Space Grotesk"')])` against a timeout, swallowing errors. Import `@fontsource/space-grotesk/400.css` and `/700.css` in `src/index.tsx`.
- [ ] **Step 6:** Run `npx vitest run src/hero` — expect PASS. (`App.test.tsx` passes after Task 2.)
- [ ] **Step 7:** Commit `chore: fix test setup, add hero font and shared hero utils`.

---

### Task 2: Decoding name and subtitle

**Files:**
- Create: `src/hero/decode.ts`, `src/hero/DecodeText.tsx`
- Modify: `src/components/Main.tsx` (h1 + p use `DecodeText`; accept `{ mode: Mode }` prop), `src/App.tsx` (`<Main mode={mode as Mode} />`; type `mode` state as `Mode`), `src/assets/styles/Main.scss` (h1/p `font-family: HERO_FONT_FAMILY` value)
- Test: `src/hero/decode.test.ts`, `src/hero/DecodeText.test.tsx`

**Interfaces:**
- Consumes: `usePrefersReducedMotion`, `loadHeroFont`, `Mode`
- Produces:
  - `DECODE_GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*+<>/\\=?'`
  - `scrambleFrame(target: string, progress: number, rand: () => number, glyphs = DECODE_GLYPHS): string`
  - `<DecodeText text: string; as?: 'h1' | 'p'; delayMs?: number; durationMs?: number; className?: string />` — defaults `delayMs=700`, `durationMs=1200`

- [ ] **Step 1: Failing tests for `scrambleFrame`**

```ts
test('progress 1 returns target', () => expect(scrambleFrame('Pablo Jaramillo', 1, Math.random)).toBe('Pablo Jaramillo'));
test('progress 0 keeps spaces and length', () => {
  const s = scrambleFrame('Pablo Jaramillo', 0, () => 0);
  expect(s).toHaveLength(15); expect(s[5]).toBe(' '); expect(s[0]).toBe('A');
});
test('locks characters left to right', () => {
  const s = scrambleFrame('abcd', 0.5, () => 0);   // floor(0.5*4)=2 locked
  expect(s.slice(0, 2)).toBe('ab'); expect(s.slice(2)).toBe('AA');
});
test('clamps progress outside [0,1]', () => expect(scrambleFrame('ab', 2, Math.random)).toBe('ab'));
```

- [ ] **Step 2: Failing tests for `DecodeText`** (fake timers; mock `../hero/fonts` so `loadHeroFont` resolves immediately)

```tsx
test('exposes real text to assistive tech while scrambling', () => {
  render(<DecodeText as="h1" text="Pablo Jaramillo" />);
  expect(screen.getByRole('heading', { name: 'Pablo Jaramillo' })).toBeInTheDocument();
});
test('settles on the real text after delay + duration', async () => {
  const { container } = render(<DecodeText text="ML Engineer" />);
  await act(() => vi.advanceTimersByTimeAsync(700 + 1200 + 50));
  expect(container.querySelector('[aria-hidden="true"]')!.textContent).toBe('ML Engineer');
});
test('reduced motion renders final text immediately', () => { /* mock usePrefersReducedMotion → true; glyph span text === text on first render */ });
```

- [ ] **Step 3:** Run `npx vitest run src/hero/decode src/hero/DecodeText` — expect FAIL.
- [ ] **Step 4:** Implement. Element gets `aria-label={text}`; inner span `aria-hidden="true"` holds one `<span class="decode-char">` per char with fixed `min-width` via `ch` so width doesn't jump. Animation: after `loadHeroFont()` and `delayMs`, a rAF loop computes `progress = elapsed / durationMs` and sets `scrambleFrame(...)`. Cancel on unmount.
- [ ] **Step 5:** Wire into `Main.tsx` (h1 "Pablo Jaramillo", p "ML Engineer" with `delayMs={1100}`) and pass `mode` from `App`.
- [ ] **Step 6:** Run `npx vitest run` — expect all PASS, including `App.test.tsx`.
- [ ] **Step 7:** `npm run dev`, look at the hero in both modes: name scrambles then settles; no layout jump.
- [ ] **Step 8:** Commit `feat(hero): decoding name and subtitle`.

---

### Task 3: PJV particle physics and text sampling (pure)

**Files:**
- Create: `src/hero/pjv/sample.ts`, `src/hero/pjv/physics.ts`
- Test: `src/hero/pjv/sample.test.ts`, `src/hero/pjv/physics.test.ts`

**Interfaces:**
- Produces:
  - `pointsFromAlpha(alpha: Uint8ClampedArray /* RGBA */, width: number, height: number, step: number, max = 2500, threshold = 128): Float32Array` — interleaved x,y in pixels; if more than `max`, subsample evenly
  - `rasterizeText(text: string, font: string, width: number, height: number): ImageData` — offscreen canvas wrapper (not unit-tested)
  - `interface Particles { pos: Float32Array; vel: Float32Array; target: Float32Array; count: number }`
  - `createParticles(targets: Float32Array, width: number, height: number, rand = Math.random): Particles` — starts scattered randomly over the canvas
  - `retarget(p: Particles, targets: Float32Array): Particles` — keeps existing positions; adds/removes particles to match new count
  - `interface Pointer { x: number; y: number; active: boolean }`
  - `interface PhysicsParams { spring: number; damping: number; repelRadius: number; repelStrength: number }`, `DEFAULT_PHYSICS: PhysicsParams` (builder tunes)
  - `stepParticles(p: Particles, pointer: Pointer, dt: number, params = DEFAULT_PHYSICS): boolean` — mutates; returns `true` when settled (every particle within 0.5 px of target and speed < 0.05 px/frame-equivalent)

- [ ] **Step 1: Failing tests**

```ts
// sample.test.ts
test('picks opaque pixels on the grid', () => {
  const a = new Uint8ClampedArray(4 * 4 * 4); a[(1 * 4 + 2) * 4 + 3] = 255;   // pixel (2,1)
  expect(Array.from(pointsFromAlpha(a, 4, 4, 1))).toEqual([2, 1]);
});
test('caps at max points', () => { /* fully opaque 100x100, step 1, max 2500 → length 5000 */ });

// physics.test.ts
test('converges to targets and reports settled', () => {
  const p = createParticles(new Float32Array([50, 50]), 100, 100, () => 0);
  let settled = false; for (let i = 0; i < 2000 && !settled; i++) settled = stepParticles(p, { x: 0, y: 0, active: false }, 1 / 60);
  expect(settled).toBe(true); expect(p.pos[0]).toBeCloseTo(50, 0);
});
test('active pointer pushes nearby particle away', () => {
  const p = createParticles(new Float32Array([50, 50]), 100, 100); p.pos.set([50, 50]); p.vel.fill(0);
  stepParticles(p, { x: 45, y: 50, active: true }, 1 / 60);
  expect(p.vel[0]).toBeGreaterThan(0);
});
test('inactive pointer exerts no force (touch released)', () => {
  const p = createParticles(new Float32Array([50, 50]), 100, 100); p.pos.set([50, 50]); p.vel.fill(0);
  stepParticles(p, { x: 45, y: 50, active: false }, 1 / 60);
  expect(p.vel[0]).toBe(0);
});
test('retarget keeps positions and matches new count', () => {
  const p = createParticles(new Float32Array([1, 1, 2, 2]), 10, 10); const before = p.pos[0];
  const q = retarget(p, new Float32Array([5, 5, 6, 6, 7, 7]));
  expect(q.count).toBe(3); expect(q.pos[0]).toBe(before);
});
test('large dt does not explode', () => { /* one step with dt=0.5 → all |vel| finite and < 1e4 */ });
```

- [ ] **Step 2:** Run `npx vitest run src/hero/pjv` — expect FAIL.
- [ ] **Step 3:** Implement. Semi-implicit Euler: `vel += (spring*(target-pos) + repel)*dt; vel *= exp(-damping*dt); pos += vel*dt`, with `dt` clamped to `1/30`. Repulsion `repelStrength * (1 - d/repelRadius)^2` along `(pos - pointer)/d` for `d < repelRadius`, only when `pointer.active`.
- [ ] **Step 4:** Run `npx vitest run src/hero/pjv` — expect PASS.
- [ ] **Step 5:** Commit `feat(hero): PJV particle physics and text sampling`.

---

### Task 4: PJV mark component replaces avatar

**Files:**
- Create: `src/hero/pjv/PjvMark.tsx`
- Modify: `src/components/Main.tsx` (replace `<img src="https://purepng.com/...">` with `<PjvMark mode={mode} />`), `src/assets/styles/Main.scss` (`.image-wrapper` sizing: drop `img` rules; mark box ~220×120 px desktop, scales down under 768 px — builder tunes)
- Test: `src/hero/pjv/PjvMark.test.tsx`

**Interfaces:**
- Consumes: `rasterizeText`, `pointsFromAlpha`, `createParticles`, `retarget`, `stepParticles`, `Pointer`, `heroPalette`, `loadHeroFont`, `HERO_FONT_FAMILY`, `usePrefersReducedMotion`, `Mode`
- Produces: `<PjvMark mode: Mode />` — renders `<canvas role="img" aria-label="PJV">`

- [ ] **Step 1: Failing tests** (jsdom has no 2D context; stub `HTMLCanvasElement.prototype.getContext` to return a minimal mock)

```tsx
test('renders an accessible PJV canvas and no external avatar', () => {
  render(<Main mode="dark" />);
  expect(screen.getByRole('img', { name: 'PJV' }).tagName).toBe('CANVAS');
  expect(document.querySelector('img[src*="purepng"]')).toBeNull();
});
test('theme change does not remount the canvas', () => {
  const { rerender } = render(<PjvMark mode="dark" />);
  const c = screen.getByRole('img', { name: 'PJV' });
  rerender(<PjvMark mode="light" />);
  expect(screen.getByRole('img', { name: 'PJV' })).toBe(c);
});
```

- [ ] **Step 2:** Run `npx vitest run src/hero/pjv/PjvMark` — expect FAIL.
- [ ] **Step 3:** Implement. On mount: await `loadHeroFont()`, size canvas to its box × min(dpr, 1.5), rasterize `"PJV"` in `700 <size>px Space Grotesk`, sample with step ≈ 3 px. rAF loop runs `stepParticles` and draws particles colored by x across `heroPalette(mode).stops` (read mode from a ref so toggles don't restart). Stop the loop when `stepParticles` returns `true`; restart on `pointermove`/`pointerdown` over the canvas. `pointerleave`/`pointerup`/`pointercancel` → `active=false`. `ResizeObserver` → re-rasterize and `retarget`. Reduced motion: place particles at targets and draw one frame.
- [ ] **Step 4:** Run `npx vitest run` — expect PASS.
- [ ] **Step 5:** `npm run dev`: particles assemble on load, scatter from the cursor and settle; toggle theme mid-motion; narrow the window and check the mark re-forms; DevTools mobile emulation: touch, then lift, no stuck hole.
- [ ] **Step 6:** Commit `feat(hero): PJV particle mark replaces avatar`.

---

### Task 5: Field frame scheduler and WebGL detection (pure)

**Files:**
- Create: `src/hero/field/scheduler.ts`, `src/hero/field/webgl.ts`
- Test: `src/hero/field/scheduler.test.ts`

**Interfaces:**
- Produces:
  - `interface SchedulerOptions { activeFps: number; idleFps: number; idleAfterMs: number; idleIntensity: number }`, `FIELD_SCHEDULE: SchedulerOptions = { activeFps: 60, idleFps: 24, idleAfterMs: 3000, idleIntensity: 0.35 }`
  - `createFrameScheduler(opts = FIELD_SCHEDULE, start: number): { notifyActivity(now: number): void; shouldRender(now: number): boolean; intensity(now: number): number }` — `shouldRender` returns `true` at most once per `1000/fps` ms; `intensity` eases linearly from 1 to `idleIntensity` over the 1000 ms after `idleAfterMs`
  - `supportsWebGL2(): boolean` — creates a throwaway canvas; `false` on any exception or null context

- [ ] **Step 1: Failing tests**

```ts
test('renders at active rate right after activity', () => {
  const s = createFrameScheduler(FIELD_SCHEDULE, 0); s.notifyActivity(0);
  expect(s.shouldRender(17)).toBe(true); expect(s.shouldRender(20)).toBe(false);
});
test('throttles to idle rate after 3000 ms without activity', () => {
  const s = createFrameScheduler(FIELD_SCHEDULE, 0);
  s.shouldRender(5000); expect(s.shouldRender(5020)).toBe(false); expect(s.shouldRender(5042)).toBe(true);
});
test('intensity is 1 when active and 0.35 when fully idle', () => {
  const s = createFrameScheduler(FIELD_SCHEDULE, 0);
  expect(s.intensity(100)).toBe(1); expect(s.intensity(4000)).toBeCloseTo(0.35);
});
test('activity wakes it instantly', () => { /* idle at 10000, notifyActivity(10000) → intensity(10000) === 1 */ });
test('supportsWebGL2 is false in jsdom', () => expect(supportsWebGL2()).toBe(false));
```

- [ ] **Step 2:** Run `npx vitest run src/hero/field` — expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npx vitest run src/hero/field` — expect PASS.
- [ ] **Step 5:** Commit `feat(hero): field frame scheduler and WebGL detection`.

---

### Task 6: Noise-field particle background

**Files:**
- Create: `src/hero/field/shaders.ts` (GLSL strings), `src/hero/field/noiseField.ts` (three.js sim + render), `src/hero/field/HeroBackground.tsx`
- Modify: `src/components/Main.tsx` (render `<HeroBackground mode={mode} />` as first child of `.about-section`), `src/assets/styles/Main.scss` + `src/index.scss` (remove `background-image` from `.about-section`; add `position: relative; overflow: hidden`; move the images to `.about-section.hero-fallback` / `.light-mode .about-section.hero-fallback`; canvas `position:absolute; inset:0; z-index:1`; soft radial vignette behind `.content` for legibility)
- Test: `src/hero/field/HeroBackground.test.tsx`

**Interfaces:**
- Consumes: `createFrameScheduler`, `FIELD_SCHEDULE`, `supportsWebGL2`, `heroPalette`, `usePrefersReducedMotion`, `Mode`
- Produces:
  - `interface NoiseField { setPointer(p: { x: number; y: number; active: boolean }): void; setMode(mode: Mode): void; resize(width: number, height: number, dpr: number): void; frame(dt: number, intensity: number): void; dispose(): void }`
  - `createNoiseField(canvas: HTMLCanvasElement, opts: { mode: Mode; texSize: 128 | 256 }): NoiseField` — throws if WebGL2 / float render targets unavailable
  - `<HeroBackground mode: Mode />` — default export, imported in `Main.tsx` via `React.lazy`; adds class `hero-fallback` to its parent section (via `onFallback` callback prop from `Main`) when WebGL unsupported, `createNoiseField` throws, or `webglcontextlost` fires

- [ ] **Step 1: Failing tests** (mock `./webgl` and `./noiseField`)

```tsx
test('falls back when WebGL2 unsupported', () => {
  vi.mocked(supportsWebGL2).mockReturnValue(false); const onFallback = vi.fn();
  render(<HeroBackground mode="dark" onFallback={onFallback} />);
  expect(onFallback).toHaveBeenCalled(); expect(createNoiseField).not.toHaveBeenCalled();
});
test('falls back on webglcontextlost', () => {
  vi.mocked(supportsWebGL2).mockReturnValue(true); const onFallback = vi.fn();
  const { container } = render(<HeroBackground mode="dark" onFallback={onFallback} />);
  container.querySelector('canvas')!.dispatchEvent(new Event('webglcontextlost'));
  expect(onFallback).toHaveBeenCalled();
});
test('theme change calls setMode without recreating the field', () => {
  const { rerender } = render(<HeroBackground mode="dark" onFallback={() => {}} />);
  rerender(<HeroBackground mode="light" onFallback={() => {}} />);
  expect(createNoiseField).toHaveBeenCalledTimes(1); expect(fieldMock.setMode).toHaveBeenCalledWith('light');
});
```

(`<HeroBackground mode onFallback: () => void />` — the prop is part of the interface.)

- [ ] **Step 2:** Run `npx vitest run src/hero/field/HeroBackground` — expect FAIL.
- [ ] **Step 3: Implement `shaders.ts` + `noiseField.ts`.** `GPUComputationRenderer` from `three/examples/jsm/misc/GPUComputationRenderer.js` with `texturePosition` and `textureVelocity` (`texSize²` particles). Sim space: x ∈ [−aspect, aspect], y ∈ [−1, 1]. Uniforms: `uTime, uDt, uPointer (vec2, sim space), uPointerActive, uIntensity, uAspect`. Velocity shader:

```glsl
vec3 flow = curlNoise(vec3(pos * 1.2, uTime * 0.05));          // 3D simplex curl, xy used
vel += (flow.xy * 0.35 * uIntensity - vel) * 1.5 * uDt;          // follow the field
vec2 d = uPointer - pos; float r2 = dot(d, d);
vel += uPointerActive * uIntensity * normalize(d + 1e-5) * (0.9 * exp(-r2 / 0.04) - 1.6 * exp(-r2 / 0.004)) * uDt; // attract ring, repel core
vel *= exp(-0.8 * uDt);
```

Position shader integrates and wraps to bounds. Render: `THREE.Points` with a `BufferGeometry` of per-particle UVs; vertex shader reads `texturePosition`; size ~1.5 px × dpr; color = mix across palette stops by speed and y. Dark mode `AdditiveBlending` on transparent clear; light mode `NormalBlending` with alpha ~0.5. `setMode` updates color uniforms and blending only. Constants are starting points — tune by eye.
- [ ] **Step 4: Implement `HeroBackground.tsx`.** If reduced motion: create, run ~120 sim steps, render once, never loop. Otherwise rAF loop: skip unless `scheduler.shouldRender(now)`; `field.frame(min(dt, 1/30), scheduler.intensity(now))`. `pointermove`/`pointerdown` on `window` → `notifyActivity` + `setPointer` (convert client coords to sim space using the canvas rect); `pointerleave`/`pointerup`(touch)/`pointercancel` → `active=false`. Pause on `IntersectionObserver` not intersecting or `visibilitychange` hidden. `ResizeObserver` → `resize(w, h, min(dpr, 1.5))`. `texSize = innerWidth >= 768 ? 256 : 128`. Dispose on unmount.
- [ ] **Step 5:** In `Main.tsx`: `const HeroBackground = lazy(() => import('../hero/field/HeroBackground'))` inside `<Suspense fallback={null}>`; `fallback` state toggles `hero-fallback` class. Update the CSS as listed under Files.
- [ ] **Step 6:** Run `npx vitest run` — expect all PASS.
- [ ] **Step 7:** `npm run dev`, check: flow looks alive, cursor magnetism (ring pull, core push) with inertia; idle 3 s → visibly calmer, DevTools Performance shows ~24 fps; scroll past hero → rAF stops; theme toggle recolors in place; text stays legible in both modes; DevTools "Rendering → emulate prefers-reduced-motion" → frozen frame; in console `document.querySelector('.about-section canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()` → static image appears.
- [ ] **Step 8:** Commit `feat(hero): GPU noise-field particle background`.

---

### Task 7: Build and final verification

**Files:** possibly `package.json` (remove `@react-three/fiber` if still unused — `grep -r "@react-three" src` returns nothing)

- [ ] **Step 1:** Run `npx vitest run` — all PASS.
- [ ] **Step 2:** Run `npx tsc --noEmit` — no errors.
- [ ] **Step 3:** Run `npm run build` — succeeds; three.js lands in a separate lazy chunk (check `dist/assets/` for a chunk containing `HeroBackground`); no request to a non-same-origin host in `dist/index.html` or CSS (`grep -r "https://" dist/assets/*.css` shows no font URLs).
- [ ] **Step 4:** `npm run preview`, check desktop dark + light, 375×812 mobile emulation, and that sections below the hero look unchanged against the live site.
- [ ] **Step 5:** Commit `chore: remove unused r3f, final cleanup` (only if something changed).
