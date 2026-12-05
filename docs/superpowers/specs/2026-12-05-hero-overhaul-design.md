# Hero overhaul: decoding name, PJV particle mark, noise-field particle background

Date: 2026-12-05

## Intent

The owner (an ML engineer, AI-focused) just started a new job and is using the moment to make the
portfolio more impressive — a "woah factor" — rather than only adding a new position. The site is not
targeting any particular audience right now; it's self-expression. The owner loves interactive,
motion-based shaders with magnetism/physics feel.

The landing ("about") section is where the woah lives. Everything below it stays as is.

## Goals

1. **Decoding name** — "Pablo Jaramillo" (h1) resolves out of scrambled characters on load, like a
   model sampling output. The subtitle ("ML Engineer") may decode too, after the name.
2. **PJV particle mark** — replaces the current avatar image (hot-linked purepng.com PNG, circular, 150px).
   The letters "PJV" are formed by ~2–3k particles that spring to target positions sampled from
   rasterized text; the cursor repels them, they scatter with inertia and settle back.
3. **Noise-field particle background** — replaces the static `bg-dark.png` / `bg-light.png` ribbon behind
   the about section. ~50–100k GPU-simulated particles flow through a curl-noise field; the cursor
   exerts a magnetic force; particles have velocity and damping (inertia, overshoot, drift back into flow).

Build order (owner's request, simplest → most complex): 1, then 2, then 3. Each ships independently.

## Non-goals

- No redesign of Expertise, Timeline, Projects, Contact, Footer, or navigation.
- No scroll-reactive whole-page effects (explicitly deferred stretch goal).
- No photo of the owner anywhere.
- Hero particles forming "PJV" (one unified scene) — deferred; possible later upgrade.

## Anti-goals (failure even if it "works")

- Text becomes unreadable over the background (contrast loss) — the name and subtitle must stay legible.
- Page becomes janky/laggy, scroll stutters, or laptops heat up and fans spin while idle on the page.
- A blank or broken hero when WebGL is unavailable.
- Looks generic/template-y ("tsparticles demo") instead of a crafted shader piece.

## Constraints

- Must remain a static site: Vite build → `dist/` → GitHub Pages via `.github/workflows/main.yml`.
  No server, no runtime fetching of assets from third parties.
- Stack: React 19, TypeScript, SCSS, Vite 7. `three@0.160` and `@react-three/fiber@9` are already
  dependencies but currently unused.
- Dark/light mode toggle exists (`App.tsx` holds `mode`, root gets `dark-mode` / `light-mode` class).
  All three features must look right in both modes and react live to the toggle.
- Current palette: dark bg `#0d1116`, light bg `#f8f9fa`, ribbon gradient magenta `#e600f0`-ish →
  violet `#8a1cc8` → indigo `#4b2aa8`; hover accent `#5000ca`.

## Approaches considered

- **A. Lightweight** — hero is a single full-screen fragment shader (noise streaks warped by cursor,
  no real particles); PJV in Canvas 2D. Smallest bundle, but no momentum → loses the magnetism feel
  the owner wants.
- **B. GPU particle sim for hero (three.js) + Canvas 2D particles for PJV** — real inertia in both,
  pieces independent and shippable in the requested order. ~150 KB gz added for three.js. **Chosen.**
- **C. One unified scene** — hero particles themselves assemble into "PJV". Biggest wow, but couples
  mark and background, complicates responsive alignment with HTML text, and can't be built piecewise.
  Deferred as a possible future upgrade of B.

## Design (decided)

### 1. Decoding name
- Plain React component (e.g. `DecodeText`) wrapping the h1 text; no new dependencies.
- Each character cycles through random glyphs and locks in left-to-right over ~1–1.5 s total.
- Final DOM text must equal the real name (accessibility/SEO): render the real text for screen readers
  (`aria-label` or visually-hidden copy) and the animated glyphs `aria-hidden`.
- Runs once on load. Width must not jump while scrambling (monospace-ish glyph set or fixed-width
  per-char spans).

### 2. PJV mark
- Canvas 2D component in place of `.image-wrapper img`, roughly the same footprint (currently 150px;
  may grow — builder's call, see below).
- Target points: draw "PJV" to an offscreen canvas with the site font, sample filled pixels on a grid.
- Physics in JS per frame: spring to target + damping + cursor repulsion within a radius. Particles
  start scattered and assemble on load (pairs nicely with the name decode).
- Colors from the ribbon gradient; in light mode use darker/saturated variants that read on `#f8f9fa`.
- Touch: treat touch point as cursor while touching.

### 3. Noise-field background
- three.js with GPGPU ping-pong simulation (three's `GPUComputationRenderer` from `three/examples/jsm`
  or equivalent): position + velocity textures.
- Forces: curl-noise flow (time-evolving), cursor magnetism (attract/repel — builder may tune, owner
  likes "magnetism"), damping. Rendered as additive (dark) points with gradient coloring by
  velocity/position from the ribbon palette.
- Canvas sits absolutely positioned behind the about section content (`z-index` below `.content`,
  which already has `z-index: 2`), replacing the `background-image` rules in `Main.scss` and `index.scss`.
- Light mode: non-additive / multiply-ish blending with darker hues so particles show on `#f8f9fa`.
- Text legibility: keep or adapt the existing `rgba(0,0,0,0.2)` overlay / add a soft vignette behind text.

### Hero font (owner decided)
- The site's CSS asks for `"Lato"` but never loads it, so visitors currently see OS fallback fonts.
  The owner chose **not** to change site-wide typography.
- Bundle **one self-hosted display font** (woff2 in `src/assets/fonts/`, `@font-face`, OFL-licensed)
  used only for the hero: name, subtitle, and the PJV mark. Everything below the hero keeps its
  current font stack.
- Proposed default: **Space Grotesk** (geometric, slightly technical — fits the AI theme). Alternatives
  if the owner prefers: Sora, Chakra Petch. Owner confirms the face.
- Wait for `document.fonts.ready` (or `FontFace.load`) before rasterizing PJV targets and before
  measuring/starting the decode, so the mark and widths are correct on first run.

### Idle behaviour (owner decided)
- Activity-driven frame scheduling for the background: full rate while the pointer is moving and for a
  few seconds after; then throttle (lower fps, calmer drift / lower force strength) while visible but idle.
  Any pointer/touch movement wakes it instantly. Use a variable timestep so throttling doesn't change
  the simulation's apparent speed abruptly.
- The PJV mark naturally goes quiet once settled; stop its loop when all particles are at rest and
  restart on pointer proximity.
- Success check: on an integrated-GPU laptop, leaving the landing view open should not spin up fans.

### Cross-cutting (my calls, owner may override)
- **Decode timing**: start the name decode after the existing 700 ms `FadeIn` reveals the section, so
  it isn't hidden while it plays.
- **Theme wiring**: pass `mode` from `App` down to `Main` as a prop so canvases recolor live on toggle.
- **Reduced motion**: if `prefers-reduced-motion: reduce`, name renders without scrambling, PJV renders
  static assembled, background renders a single frozen frame (or very slow drift).
- **No WebGL**: fall back to the existing static `bg-dark.png` / `bg-light.png` images (keep the files).
- **Performance**: pause the render loop when the hero is offscreen (IntersectionObserver) or tab hidden;
  cap devicePixelRatio (~1.5); lower particle count on mobile / small viewports.
- **Bundle**: lazy-load the three.js background (`React.lazy` / dynamic import) so first paint isn't
  blocked; static image or plain dark bg shows until ready.
- **Avatar**: remove the purepng.com hot-link entirely.
- Use plain three.js inside a React component (imperative, `useEffect`) rather than
  `@react-three/fiber`, since it's a single full-screen sim; r3f may be removed from deps if unused
  (builder's call).

## Left to the builder

- Exact timings, particle counts, force constants, noise scales, glyph set, colors within the palette.
- PJV mark size and font weight (should feel like a logo, may be larger than the old 150px avatar).
- Whether the subtitle decodes too.
- File/component naming and structure.
- Testing approach (note: existing `src/App.test.tsx` is stale — it looks for "learn react").
