# Full-Page Particle Field Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the particle field from the hero to one fixed canvas behind the whole page, add scroll drag, keep the hero's darker look everywhere, put sections on panels, cap canvas resolution, and ship a `?stats` meter with device info.

**Architecture:** The existing `HeroBackground` component becomes `PageField`, rendered once by `App` as a `position: fixed` canvas at `z-index: -1` inside the root container. `App` owns the "field failed" state: while the field is alive the root has class `page-field-on` (panels, darker page colour); when it fails the hero shows the static image. Scroll velocity reuses the existing `createPointerMotion` helper and reaches the simulation as one uniform. The stats meter lives in the lazily loaded field chunk and is created only when the URL has `?stats`.

**Tech Stack:** React 19, TypeScript, SCSS, Vite 7, three@0.160, Vitest 3 + jsdom + Testing Library. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-08-full-page-field-design.md`

## Global Constraints

- No new dependencies; static site (`npm run build` -> `dist/` -> GitHub Pages).
- One layout: no hero-only mode, no `?field=hero`. No `backdrop-filter`.
- Field runs whenever the tab is visible; idle behaviour unchanged (60 fps with input and for 3000 ms after, then 24 fps, intensity 0.35).
- Scroll drag: particles are dragged toward 35% of the content's speed; scroll velocity capped at 6 field units/s (1 viewport height = 2 units); scrolling counts as activity; none under reduced motion.
- Dark mode: 20% black tint over the whole field (canvas `opacity: 0.8` on page colour `#0a0e12`); hero carries no tint of its own while the field is on. Light mode: no tint.
- Panels: Expertise, History, Projects, Contact, plus footer strip. Dark `rgba(13, 17, 22, 0.86)`, light `rgba(248, 249, 250, 0.7)`.
- Canvas drawing buffer <= 2,500,000 pixels; pixel ratio never above 1.5.
- Field fails (no WebGL2, context lost, chunk load error): no canvas, no `page-field-on` class (so no panels), hero shows the static ribbon image.
- `?stats` meter: only exists when the parameter is present; all info from built-in browser APIs; missing APIs show "n/a".
- Branch `feat/full-page-field` from `master`. Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Reference only: the spike is in `git stash` ("spike: full-page field"). Do not apply it; write test-first.

## Review Focus

1. **Jump to a section / Home / End** (thousands of px in under a second): the drag is capped; particles are not flung off screen. (Task 4 test)
2. **Tab hidden, page scrolled, tab shown again**: no drag spike on the first frame back. (Task 4 test)
3. **Field dies after it started** (GPU context lost mid-visit): panels go away and the hero shows the static image; the page stays readable. (Task 1 test)
4. **Very large or very dense screens** (4K at 150%): drawing buffer stays within the cap and the ratio is recomputed on resize. (Task 3 tests)
5. **Clipboard unavailable or refused** (permissions, older browsers): the meter says the copy failed; nothing throws. (Task 5 test)

---

### Task 1: Field at page level, hero stops owning a canvas

**Files:**
- Rename: `src/hero/field/HeroBackground.tsx` -> `src/hero/field/PageField.tsx`; `HeroBackground.test.tsx` -> `PageField.test.tsx`
- Create: `src/hero/field/LazyPageField.tsx`
- Modify: `src/App.tsx`, `src/components/Main.tsx`, `src/assets/styles/Main.scss` (drop `.hero-field` rules), `src/index.scss` (`.page-field`, `.main-container.page-field-on { isolation: isolate }`)
- Test: `src/components/Main.test.tsx` (rewrite), `src/App.test.tsx`, `src/App.field.test.tsx` (new), `src/App.chunk.test.tsx` (new)

**Interfaces:**
- Produces:
  - `PageField` default export, props `{ mode: Mode; onFallback: () => void }`, renders `<canvas class="page-field" aria-hidden="true">`. The IntersectionObserver pause is removed (a fixed canvas is always in view); the `visibilitychange` pause stays.
  - `LazyPageField` default export: `React.lazy` wrapper around `./PageField` whose import `.catch` yields a component that calls `onFallback` once.
  - `Main` props `{ mode: Mode; fieldFailed?: boolean }`: `.about-section` gets `hero-fallback` when `fieldFailed`; Main renders no canvas other than the PJV mark.
  - `App`: `fieldFailed` state; while false renders `<Suspense fallback={null}><LazyPageField .../></Suspense>` as the first child of `.main-container` and adds class `page-field-on` to it.

- [ ] **Step 1: Failing tests**

```tsx
// Main.test.tsx
test('shows the static hero image when the page field failed', () => {
  const { container } = render(<Main mode="dark" fieldFailed />);
  expect(container.querySelector('.about-section')).toHaveClass('hero-fallback');
});
test('no fallback and no field canvas of its own by default', () => {
  const { container } = render(<Main mode="dark" />);
  expect(container.querySelector('.about-section')).not.toHaveClass('hero-fallback');
  expect(container.querySelector('.hero-field, .page-field')).toBeNull();
});

// App.field.test.tsx  (mocks: ./components/Timeline, ./hero/field/webgl -> true, ./hero/field/noiseField -> fieldMock)
test('renders one fixed field canvas at page level and turns panels on', async () => {
  const { container } = render(<App />);
  const root = container.querySelector('.main-container')!;
  await waitFor(() => expect(root.querySelector(':scope > canvas.page-field')).not.toBeNull());
  expect(root).toHaveClass('page-field-on');
  expect(container.querySelector('.about-section')).not.toHaveClass('hero-fallback');
});
test('context lost after start: panels off, hero shows the static image', async () => {
  const { container } = render(<App />);
  const canvas = await waitFor(() => { const c = container.querySelector('canvas.page-field'); expect(c).not.toBeNull(); return c!; });
  act(() => { canvas.dispatchEvent(new Event('webglcontextlost')); });
  await waitFor(() => expect(container.querySelector('.main-container')).not.toHaveClass('page-field-on'));
  expect(container.querySelector('.about-section')).toHaveClass('hero-fallback');
  expect(container.querySelector('canvas.page-field')).toBeNull();
});

// App.chunk.test.tsx  (mocks: Timeline; './hero/field/PageField' factory throws)
test('a failed field chunk leaves a readable page with the static hero', async () => {
  const { container } = render(<App />);
  await waitFor(() => expect(container.querySelector('.about-section')).toHaveClass('hero-fallback'));
  expect(container.querySelector('.main-container')).not.toHaveClass('page-field-on');
  expect(screen.getByRole('heading', { level: 1, name: 'Pablo Jaramillo' })).toBeInTheDocument();
});

// App.test.tsx (jsdom has no WebGL2) — add:
test('without WebGL2 the page falls back: no panels class, static hero', async () => {
  const { container } = render(<App />);
  await waitFor(() => expect(container.querySelector('.about-section')).toHaveClass('hero-fallback'));
  expect(container.querySelector('.main-container')).not.toHaveClass('page-field-on');
});
```

In `PageField.test.tsx` (renamed, imports updated) add `expect(container.querySelector('canvas')).toHaveClass('page-field')` to the context-lost test.

- [ ] **Step 2:** `git mv` the two files, then run `npx vitest run` — expect the new tests to FAIL (missing module `./LazyPageField` / class assertions).
- [ ] **Step 3:** Implement per Interfaces. CSS: `.page-field { position: fixed; inset: 0; width: 100%; height: 100%; z-index: -1; pointer-events: none; }`.
- [ ] **Step 4:** `npx vitest run` — all PASS. `npx tsc --noEmit` — only the known `reportWebVitals.ts` error.
- [ ] **Step 5:** Commit `feat(field): render the particle field once behind the whole page`.

---

### Task 2: Darker look everywhere, no seam, section panels

Styling only; verified in the browser, not in jsdom (jsdom does not apply the SCSS).

**Files:**
- Modify: `src/assets/styles/Main.scss` (`.dark-mode .about-section` tint -> `.dark-mode .about-section.hero-fallback`), `src/index.scss`

- [ ] **Step 1:** Add to `src/index.scss`:
  - `.dark-mode.page-field-on { background-color: #0a0e12; }` and `.dark-mode .page-field { opacity: 0.8; }` (together: 20% black over field + page colour).
  - Under `.page-field-on`: `.skills-container, .items-container, .projects-container { margin: 2.5% 5%; padding: 2.5% 5%; border-radius: 18px; background: rgba(13, 17, 22, 0.86); border: 1px solid rgba(255, 255, 255, 0.07); }`, `footer { background: rgba(13, 17, 22, 0.86); }`.
  - Under `.light-mode.page-field-on`: same selectors with `background: rgba(248, 249, 250, 0.7); border-color: rgba(0, 0, 0, 0.08);`.
  - `@media (max-width: 768px)`: panels `margin: 3% 2%; padding: 4% 3%`.
- [ ] **Step 2:** `npm run dev`; in the browser check with computed styles and screenshots, dark and light:
  - `.about-section` background-color is `rgba(0, 0, 0, 0)`; `.page-field` opacity `0.8` (dark) / `1` (light); `.main-container` background `rgb(10, 14, 18)` (dark).
  - No brightness step at the hero's bottom edge.
  - Panel text readable in both themes; field visible through the light panels.
- [ ] **Step 3:** `npx vitest run` — all PASS. Commit `feat(field): uniform dark tint, section panels, no seam below the hero`.

---

### Task 3: Canvas resolution cap

**Files:**
- Create: `src/hero/field/resolution.ts`
- Modify: `src/hero/field/PageField.tsx` (layout uses it; remove local `MAX_DPR`)
- Test: `src/hero/field/resolution.test.ts`, `src/hero/field/PageField.test.tsx`

**Interfaces:**
- Produces: `MAX_FIELD_DPR = 1.5`, `MAX_FIELD_PIXELS = 2.5e6`, `fieldPixelRatio(cssWidth: number, cssHeight: number, devicePixelRatio: number, maxDpr = MAX_FIELD_DPR, maxPixels = MAX_FIELD_PIXELS): number`

- [ ] **Step 1: Failing tests**

```ts
test('ordinary screens keep their own pixel ratio', () => expect(fieldPixelRatio(1707, 950, 1.125)).toBe(1.125));
test('never exceeds 1.5', () => expect(fieldPixelRatio(375, 812, 3)).toBe(1.5));
test('large dense screens are scaled down to the pixel cap', () => {
  const r = fieldPixelRatio(2560, 1300, 1.5);
  expect(r).toBeLessThan(1.5);
  expect(2560 * 1300 * r * r).toBeLessThanOrEqual(2.5e6 + 1);
  expect(2560 * 1300 * r * r).toBeGreaterThan(2.45e6);
});
test('degenerate input', () => {
  expect(fieldPixelRatio(0, 0, 2)).toBe(1.5);
  expect(fieldPixelRatio(800, 600, NaN)).toBe(1);
});

// PageField.test.tsx
test('sizes the field with the capped pixel ratio', () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 2560, height: 1300, left: 0, top: 0 } as DOMRect);
  Object.defineProperty(window, 'devicePixelRatio', { value: 1.5, configurable: true });
  render(<PageField mode="dark" onFallback={() => {}} />);
  const [w, h, ratio] = fieldMock.resize.mock.calls.at(-1)!;
  expect([w, h]).toEqual([2560, 1300]);
  expect(ratio).toBeCloseTo(Math.sqrt(2.5e6 / (2560 * 1300)), 3);
});
```

- [ ] **Step 2:** `npx vitest run src/hero/field` — FAIL (module missing; ratio 1.5).
- [ ] **Step 3:** Implement `fieldPixelRatio` and use it in `PageField`'s `layout`.
- [ ] **Step 4:** `npx vitest run` — PASS. Commit `feat(field): cap the canvas at 2.5 MP`.

---

### Task 4: Scroll drag

**Files:**
- Modify: `src/hero/field/noiseField.ts` (`setScroll`, uniform), `src/hero/field/shaders.ts`, `src/hero/field/PageField.tsx`
- Test: `src/hero/field/noiseField.test.ts`, `src/hero/field/PageField.test.tsx`

**Interfaces:**
- Consumes: `createPointerMotion(maxSpeed)` from `./pointerMotion` (`update(x, y, dt) -> {x, y}`, `reset()`).
- Produces: `NoiseField.setScroll(velocity: number): void` — field units/s, positive when the page scrolls down (content and particles move up). Uniform `uScrollVel` (float) on the velocity shader.
- Constants in `PageField.tsx`: `MAX_SCROLL_SPEED = 6`. In the velocity shader, before damping: `vel.y += uScrollVel * 0.35 * 2.5 * uDt;` (2.5/s is the combined follow + damping rate, so the steady state is 35% of the content's speed).

- [ ] **Step 1: Failing tests**

```ts
// noiseField.test.ts — the fake compute() also records uScrollVel
test('scroll velocity reaches the simulation', () => {
  const field = createNoiseField(document.createElement('canvas'), { mode: 'dark', texSize: 128 });
  field.setScroll(1.5);
  field.frame(1 / 60, 1);
  expect(computes[0].scrollVel).toBe(1.5);
});
```

```tsx
// PageField.test.tsx — vi.useFakeTimers() (fakes rAF + performance.now); innerHeight = 800;
// helper setScrollY(y) defines window.scrollY and dispatches 'scroll'
test('scrolling down drags the field upward', () => {
  render(<PageField mode="dark" onFallback={() => {}} />);
  vi.advanceTimersByTime(50);
  setScrollY(400);
  vi.advanceTimersByTime(50);
  expect(fieldMock.setScroll.mock.calls.at(-1)![0]).toBeGreaterThan(0);
});
test('a huge jump is capped at 6 units/s', () => {
  render(<PageField mode="dark" onFallback={() => {}} />);
  vi.advanceTimersByTime(50);
  setScrollY(50000);
  vi.advanceTimersByTime(200);
  const max = Math.max(...fieldMock.setScroll.mock.calls.map((c) => Math.abs(c[0])));
  expect(max).toBeLessThanOrEqual(6 + 1e-9);
  expect(max).toBeGreaterThan(0);
});
test('no drag spike when the tab comes back after scrolling while hidden', () => {
  render(<PageField mode="dark" onFallback={() => {}} />);
  vi.advanceTimersByTime(50);
  setHidden(true); setScrollY(9000); setHidden(false);   // dispatch visibilitychange each time
  fieldMock.setScroll.mockClear();
  vi.advanceTimersByTime(20);
  expect(fieldMock.setScroll.mock.calls[0][0]).toBe(0);
});
test('scrolling wakes the field from its idle frame rate', () => {
  render(<PageField mode="dark" onFallback={() => {}} />);
  vi.advanceTimersByTime(6000);
  fieldMock.frame.mockClear(); vi.advanceTimersByTime(400); const idle = fieldMock.frame.mock.calls.length;
  setScrollY(100);
  fieldMock.frame.mockClear(); vi.advanceTimersByTime(400); const awake = fieldMock.frame.mock.calls.length;
  expect(awake).toBeGreaterThan(idle + 5);
});
test('reduced motion: no scroll drag', () => { /* reduced -> true; setScrollY(400); advance 100ms; setScroll never called with a non-zero value */ });
```

- [ ] **Step 2:** `npx vitest run src/hero/field` — FAIL (`setScroll` missing).
- [ ] **Step 3:** Implement. In `PageField`'s loop, each rendered frame: `field.setScroll(scrollMotion.update(0, window.scrollY / (Math.max(window.innerHeight, 1) / 2), dt).y)`. `scrollMotion.reset()` inside `start()`. A passive `scroll` listener on `window` calls `scheduler.notifyActivity(performance.now())`; not registered under reduced motion.
- [ ] **Step 4:** `npx vitest run` — PASS.
- [ ] **Step 5:** Browser: step the simulation by hand with a scroll value applied and confirm the trails streak vertically, then ease back. Commit `feat(field): scroll drags the particles`.

---

### Task 5: `?stats` meter with device info and click-to-copy

**Files:**
- Create: `src/hero/field/statsFlag.ts`, `src/hero/field/deviceInfo.ts`, `src/hero/field/fieldStats.ts`
- Modify: `src/hero/field/PageField.tsx`
- Test: `src/hero/field/statsFlag.test.ts`, `deviceInfo.test.ts`, `fieldStats.test.ts`, `PageField.test.tsx`

**Interfaces:**
- Produces:
  - `statsRequested(search: string = window.location.search): boolean` — true when the query has a `stats` key.
  - `interface DeviceInfo { gpu: string | null; cpuThreads: number | null; memoryGb: number | null; screen: string; viewport: string; pixelRatio: number; maxTextureSize: number | null; floatTargets: boolean | null; userAgent: string }`
  - `readDeviceInfo(gl: WebGL2RenderingContext | null, win: Window = window): DeviceInfo`
  - `shortGpuName(raw: string): string` — `"ANGLE (AMD, AMD Radeon(TM) Graphics (0x0000164C) Direct3D11 vs_5_0 ps_5_0, D3D11)"` -> `"AMD Radeon(TM) Graphics (0x0000164C)"`; non-ANGLE strings unchanged.
  - `readBattery(nav: Navigator = navigator): Promise<string | null>` — `"87% · charging"` / `"54% · on battery"`; `null` when unsupported or rejected; never rejects.
  - `formatDeviceInfo(info: DeviceInfo, battery: string | null): string[]` — lines starting `GPU`, `CPU`, `screen`, `battery`, `WebGL`; unknown values print `n/a`.
  - `interface FieldStats { measure(run: () => void): void; tick(now: number, idle: boolean): void; dispose(): void }`
  - `createFieldStats(canvas: HTMLCanvasElement, field: NoiseField, info: { particles: number }, restore: () => void): FieldStats` — appends `<pre class="field-stats">` to `document.body`; shows canvas size, particles, field/browser fps, idle/active, GPU ms (via `EXT_disjoint_timer_query_webgl2`, else `n/a`), JS ms, then the device block; clicking it copies the report (meter text + `user agent` line + ISO timestamp) with `navigator.clipboard.writeText`, then shows `copied` or `copy failed — select the text`; under `?stats` only, exposes `window.__fieldBench(width, height, frames?)` and `window.__fieldStep(n?)`; `dispose()` removes the element and both globals.

- [ ] **Step 1: Failing tests**

```ts
// statsFlag.test.ts
test.each([['?stats', true], ['?stats=1', true], ['?a=1&stats', true], ['', false], ['?a=stats', false]])('%s -> %s', (q, want) => expect(statsRequested(q)).toBe(want));

// deviceInfo.test.ts
test('shortGpuName unwraps ANGLE strings', () => expect(shortGpuName('ANGLE (AMD, AMD Radeon(TM) Graphics (0x0000164C) Direct3D11 vs_5_0 ps_5_0, D3D11)')).toBe('AMD Radeon(TM) Graphics (0x0000164C)'));
test('shortGpuName leaves other strings alone', () => expect(shortGpuName('Apple GPU')).toBe('Apple GPU'));
test('reads what the browser exposes', () => {
  const info = readDeviceInfo(fakeGl({ renderer: 'Apple GPU', maxTexture: 16384, float: true }), fakeWin({ hardwareConcurrency: 8, deviceMemory: 8, screen: [1707, 1067], inner: [774, 888], dpr: 1.125 }));
  expect(info).toMatchObject({ gpu: 'Apple GPU', cpuThreads: 8, memoryGb: 8, screen: '1707×1067', viewport: '774×888', pixelRatio: 1.125, maxTextureSize: 16384, floatTargets: true });
});
test('missing APIs become null, not errors', () => {
  const info = readDeviceInfo(null, fakeWin({ screen: [800, 600], inner: [800, 600], dpr: 1 }));
  expect(info).toMatchObject({ gpu: null, cpuThreads: null, memoryGb: null, maxTextureSize: null, floatTargets: null });
});
test('formatDeviceInfo prints n/a for unknowns', () => {
  const lines = formatDeviceInfo(readDeviceInfo(null, fakeWin({ screen: [800, 600], inner: [800, 600], dpr: 1 })), null).join('\n');
  expect(lines).toMatch(/GPU\s+n\/a/); expect(lines).toMatch(/battery\s+n\/a/);
});
test('readBattery formats level and state', async () => expect(await readBattery({ getBattery: () => Promise.resolve({ level: 0.87, charging: true }) } as any)).toBe('87% · charging'));
test('readBattery is null when unsupported or rejected', async () => {
  expect(await readBattery({} as any)).toBeNull();
  expect(await readBattery({ getBattery: () => Promise.reject(new Error('denied')) } as any)).toBeNull();
});

// fieldStats.test.ts (jsdom: canvas.getContext('webgl2') is null)
test('shows timings and the device block', () => { /* create; body has pre.field-stats containing 'particles', 'GPU', 'CPU', 'screen' */ });
test('click copies a report that includes the user agent', async () => { /* navigator.clipboard = { writeText: vi.fn().mockResolvedValue(undefined) }; click; writeText called with text containing 'user agent'; meter shows 'copied' */ });
test('refused clipboard shows a failure note and does not throw', async () => { /* writeText rejects -> meter contains 'copy failed' */ });
test('missing clipboard API shows a failure note', async () => { /* navigator.clipboard undefined -> 'copy failed' */ });
test('dispose removes the meter and the globals', () => { /* no pre.field-stats; window.__fieldBench undefined */ });

// PageField.test.tsx (vi.mock('./statsFlag'))
test('no meter unless ?stats is present', () => { /* statsRequested -> false: document.querySelector('.field-stats') is null */ });
test('meter appears with ?stats', () => { /* statsRequested -> true: not null; unmount removes it */ });
```

- [ ] **Step 2:** `npx vitest run src/hero/field` — FAIL (modules missing).
- [ ] **Step 3:** Implement. GPU name: `WEBGL_debug_renderer_info` -> `UNMASKED_RENDERER_WEBGL`, else `gl.getParameter(gl.RENDERER)`. Float targets: `gl.getExtension('EXT_color_buffer_float') !== null`. `PageField` creates the meter after the first `layout()` when `statsRequested()`, wraps `field.frame` in `stats.measure`, calls `stats.tick` every animation frame, disposes it in teardown.
- [ ] **Step 4:** `npx vitest run` — PASS.
- [ ] **Step 5:** Browser: `/?stats` shows the meter with this machine's GPU; click copies; `/` shows nothing. Commit `feat(field): ?stats meter with device info and click-to-copy`.

---

### Task 6: Build and final verification

- [ ] **Step 1:** `npx vitest run` — all PASS; `npx tsc --noEmit` — only the known `reportWebVitals.ts` error.
- [ ] **Step 2:** `grep -rn "SPIKE\|field=hero\|hero-field" src` — no matches.
- [ ] **Step 3:** `npm run build` — succeeds; the string `field-stats` appears in the `PageField-*.js` chunk and not in `index-*.js`.
- [ ] **Step 4:** `npm run preview`: dark and light, desktop and 375x812; hero bottom edge has no seam; panels readable; `/?stats` meter works.
- [ ] **Step 5:** Commit any cleanup as `chore: full-page field cleanup`.
