# Full-page particle field with scroll drag

Date: 2026-12-08
Builds on: `2026-12-05-hero-overhaul-design.md` (shipped). Supersedes its non-goal "no scroll-reactive whole-page effects".

## Intent

The noise-field background currently lives only in the hero and stops once you scroll past it. The owner
wants it behind the whole page, reacting to scrolling, so the "woah" carries through the visit. A throwaway
spike (`spike/full-page-field`, uncommitted) showed it is affordable: on the owner's integrated Radeon at
1920x1200 the field costs about 1.6-2.6 ms of GPU time per frame full-page versus 1.4-1.9 ms hero-only.

## Goals

1. One particle field fixed behind the entire page, visible in the gaps between sections.
2. Scrolling drags the particles (option A, chosen by the owner).
3. The hero's darker, higher-contrast look applies to the whole page; no visible seam below the hero.
4. Every content section stays legible on a panel, in both themes.

## Non-goals

- Per-card panels, blurred-glass (`backdrop-filter`) panels, or any redesign of section content.
- A hero-only mode. `?field=hero` from the spike is removed; there is one layout.
- Scroll-linked effects other than the drag (no pattern panning, no per-section colour changes).

## Anti-goals

- A visible brightness or colour step anywhere on the page, especially at the hero's bottom edge.
- Text that is hard to read over the field in either theme.
- Scrolling that stutters, or a field that keeps a laptop busy while the page sits idle.

## Approaches considered

- **Page-height canvas** (one canvas as tall as the document, ~6,300 px): about seven times the pixels,
  and cost grows with pixels. Rejected.
- **Hero-only (as shipped)**: cheapest, pauses when scrolled away, but the effect ends after one screen. Rejected by the owner.
- **One viewport-sized canvas fixed behind the content**: same pixels as roughly one screen, never
  scrolled away. **Chosen** (validated by the spike).

Scroll behaviour: **A. drag** (chosen), B. pan the flow pattern with scroll position, C. only wake/energize.

## Design

### Field placement
- The field is rendered once, at app level, as a canvas `position: fixed; inset: 0` behind all content
  (`z-index: -1` inside the root container, which becomes its own stacking context). `pointer-events: none`.
- The hero no longer owns a canvas. Pointer interaction (pull, push, swirl, wake) works anywhere on the page.
- It runs whenever the tab is visible. The existing idle behaviour stays: full rate while there is
  input and for 3 s after, then 24 fps and calmer.

### Scroll drag (owner decided: option A)
- Scrolling moves the particles in the same direction the content moves, at a fraction of its speed,
  with inertia: scroll down and the field sweeps upward, then eases back into its normal flow when
  scrolling stops. Faster scrolling gives a stronger sweep.
- Scroll velocity is measured per frame from the change in `window.scrollY`, converted to field units
  (one viewport height = 2 units), smoothed and capped so a flick or a jump-to-section cannot fling
  everything off screen. Particles that leave the top or bottom wrap around, as they already do.
- Scrolling counts as activity: it wakes the field from its idle slow-down.
- Starting values (builder tunes): particles are dragged toward ~35% of the content's speed; cap at
  ~6 field units/s.
- Not applied under reduced motion.

### Contrast and the seam (owner decided: keep the hero's darker look)
- Today only the hero has a 20% black tint (dark mode), which ends in a hard line now that the field
  continues below it. That tint moves off the hero and is applied uniformly to the whole field in
  dark mode, so the entire page gets the hero's darker, higher-contrast look and the seam disappears.
- The soft oval shade behind the name and PJV mark stays (it fades to nothing, so it has no edge).
- Light mode has no tint today and gets none.

### Section panels
- One panel per content section (Expertise, History, Projects, Contact), plus a strip behind the footer:
  rounded corners, hairline border, no blur.
- Dark: about 86% opaque `#0d1116` (as in the spike). Light: about 70% opaque `#f8f9fa`
  (down from the spike's 90%, per the owner: the field was hard to see through it).
- Content keeps its current alignment and spacing; the field shows in the margins around and between panels.

### Resolution cap
- Cost follows canvas pixels (~1 ms per million on the owner's GPU). The canvas drawing buffer is capped
  at about 2.5 million pixels by lowering its pixel ratio (never above the existing 1.5 cap), so a 4K
  screen costs roughly what a 1920x1200 one does.

### Fallbacks
- No WebGL2, context lost, or the field's code fails to load: no canvas and **no panels** (sections sit on
  the plain page background as before), and the hero shows the static ribbon image.
- Reduced motion: one frozen frame fixed behind the page, panels on, no scroll drag.

### URL switch
- `?stats` stays in the shipped site: the on-screen meter (canvas size, particles, field and browser fps,
  GPU and JS time per frame). It only exists when the parameter is present and ships inside the
  lazily loaded field code. GitHub Pages serves the same page for any query string.
- `?field=hero` and the spike's hero-only code path are removed.

### Device info in the meter (owner decided)
- No new dependencies and nothing loaded unless `?stats` is present; only built-in browser APIs.
- The meter gains a device block: GPU name (WebGL renderer string), CPU threads
  (`navigator.hardwareConcurrency`), memory (`navigator.deviceMemory`, Chromium only, rounded),
  screen size, pixel ratio and viewport, battery level and charging state (`navigator.getBattery()`,
  Chromium only), and WebGL limits (max texture size, float render targets). Anything a browser does not
  expose shows as "n/a" instead of breaking the meter.
- Clicking the meter copies a full text report (timings + device block + user agent + timestamp) to the
  clipboard, for pasting when testing on another machine or phone. If the clipboard is unavailable or
  refused, the meter says so and the text stays selectable.
- Everything stays in the visitor's browser; nothing is sent anywhere.

## My calls (owner may override)

- Phones get the same design with the existing smaller particle count (128x128) and the pixel cap.
  Phone performance was not measured in the spike; `?stats` on the live site is how to check it.
- The spike's benchmark helpers (`window.__fieldBench`, `__fieldStep`) stay available under `?stats` only.
- Work happens on a new branch from `master` (`feat/full-page-field`); the spike is used as reference
  and then discarded.

## Left to the builder

- Exact drag strength, smoothing and cap; exact panel opacity, radius and spacing; how the uniform tint
  is applied (overlay, canvas opacity plus darker page colour, or in the shader).
- Component and file names; whether `HeroBackground` is renamed now that it is page-wide.
- Tests: scroll-velocity helper, the scroll value reaching the simulation, the pixel-cap calculation,
  page-level fallback (no canvas, no panels, static hero image).
