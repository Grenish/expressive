# Motion

M3 Expressive animates with **springs**, not fixed durations and easing curves. Expressive keeps every spring in
`lib/expressive/tokens/motion.ts` and runs state changes as CSS transitions whose easing is a `linear()` curve
sampled from the spring, so most motion costs no JavaScript and works with server rendering.

## Spring types

| Type | Animates | Overshoot | Utilities |
| --- | --- | --- | --- |
| **spatial** | position, size, scale, rotation, border radius | yes (bouncy in `expressive`) | `spring-spatial-fast`, `spring-spatial-default`, `spring-spatial-slow` |
| **effects** | color, opacity, shadow | never | `spring-effects-fast`, `spring-effects-default`, `spring-effects-slow` |

Pick the type by **what** changes, not how big the element is. Pick the speed by size and distance: `fast` for
small things (buttons, switches, chips), `default` for medium (dialogs, sheets, indicators that travel), `slow` for
large or full-screen.

```tsx
<div className="transition-[transform,border-radius] spring-spatial-fast active:scale-95 active:rounded-shape-medium" />
<div className="transition-opacity spring-effects-default data-starting-style:opacity-0" />
```

A `spring-*` utility sets `transition-duration` and `transition-timing-function`; pair it with a `transition-…`
property list. When one element animates both spatial and effects properties with different springs, write the
`transition` shorthand with the variables, as the dialog does:

```tsx
className="[transition:transform_var(--ex-spring-spatial-default-duration)_var(--ex-spring-spatial-default-easing),opacity_var(--ex-spring-effects-default-duration)_var(--ex-spring-effects-default-easing)]"
```

Built-in spring keyframe utilities (all honor the active scheme, reduced motion, and RTL):

- `animate-pop` — small scale-in spring pop for selection marks.
- `animate-slide-from-start`, `animate-slide-from-end`, `animate-slide-to-start`, `animate-slide-to-end` — paged horizontal slides (flip automatically under `dir="rtl"`).
- `animate-fade-in`, `animate-fade-out` — cross-fades synced to spatial default duration.

**Never** write `duration-300 ease-in-out` or `cubic-bezier(...)` for UI state changes: they won't follow the motion
scheme or reduced motion.

## Schemes

| Scheme | Feel | Spatial springs (fast / default / slow) |
| --- | --- | --- |
| `expressive` (default) | Lively, with visible overshoot | damping 0.6 / 0.8 / 0.8 |
| `standard` | Calm, damped, utilitarian | damping 0.9 throughout |
| `tactile` | Quick and crisp, like a mechanical key | damping 0.6 / 0.8 / 0.9, high stiffness; settles almost twice as fast as `expressive` |
| `fluid` | Soft and liquid: elements stretch, squash and wobble | low stiffness; needs the Motion or GSAP engine |
| `gooey` | Thick liquid: shapes melt together, neck, snap and swallow each other | damping 0.72 / 0.74 / 0.8, low stiffness; needs the Motion or GSAP engine |

Set the default for the app with `npx @grenishrai/expressive theme --scheme standard` or
`createTheme({ motion: { scheme: "standard" } })`. Override per component with the `motion` prop, which every
animated component accepts:

```tsx
<Button motion="standard">Save</Button>
<DialogContent motion="expressive">…</DialogContent>
<Switch motion="none" />  {/* no animation for this one */}
```

Change single springs with `createTheme({ motion: { springs: { expressive: { spatial: { fast: { stiffness: 600 } } } } } })`.
CSS transitions and script-driven motion both follow it.

Choosing: `expressive` for consumer, playful or brand-forward products; `standard` for calm, utilitarian
tools; `tactile` for dashboards, editors and other tools people click all day, where `expressive` feels slow (works on
every engine); `fluid` for a signature, liquid feel where performance budgets allow (it runs per-frame JavaScript); `gooey` when the
motion itself should be the memorable part, usually on one tab row or menu rather than a whole app.

## Fluid motion

Fluid treats elements like droplets. Four behaviors, driven by real springs and the element's velocity:

- **Stretch with speed**: moving elements elongate along their direction and wobble back (the switch handle).
- **Press jelly**: buttons, icon buttons, FABs and chips squash on press and spring back.
- **Touch response**: crossing a control quickly gives it a small squash.
- **Soft arrivals**: checkboxes, radios and navigation indicators swell in; dialogs swell up from below.

Requirements: the **Motion** or **GSAP** engine. With the CSS engine, `fluid` falls back to `expressive` and logs one
warning. The Expressive CLI won't pair fluid with CSS:

```bash
npx @grenishrai/expressive init --scheme fluid               # picks the Motion engine
npx @grenishrai/expressive theme --scheme fluid --motion gsap
```

Tuning:

```tsx
createTheme({
  motion: {
    scheme: "fluid",
    fluid: { viscosity: 0.045, maxStretch: 0.3, squash: 0.07, wobble: 0.32 },
  },
});
```

### Fluid in custom components

```tsx
import { useRef } from "react";
import { useFluidLayout, useFluidPop, useFluidPress } from "@/lib/expressive/use-fluid";

function Chip({ selected }: { selected: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  useFluidPress(ref);                                   // squash on press
  useFluidPop(ref, { attributes: ["data-selected"] });  // jelly when it becomes selected
  return <button ref={ref} data-selected={selected ? "" : undefined} className="fluid:transition-colors" />;
}

function Indicator({ index }: { index: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useFluidLayout(ref, { attributes: ["data-index"] });  // drift + stretch to the new layout (FLIP)
  return <span ref={ref} data-index={index} style={{ left: index * 96 }} className="absolute fluid:transition-none" />;
}
```

The hooks do nothing unless the element's scheme is fluid or gooey and the engine supports it. While active, the element has
`data-fluid`; use the `fluid:` variant to turn off CSS transitions of the properties the hooks animate (usually
`transform`) so the two don't fight. `useFluidEnter()` returns a callback ref for elements that mount when opened
(popups). `useComposedRef(a, b)` combines refs.

## Gooey motion

Gooey is fluid plus surface tension: shapes that touch are one shape. Everything fluid bends still bends, and these also
melt:

- **Tabs** (`primary`, `secondary`, `pill`, `segmented`, `floating`) and the **navigation** bar, rail, drawer and
  sidebar: a drop pulls off the old item on a neck that thins and snaps, and what was left is flung after it and swallowed.
- **FAB menu**: items bud off the button as a string of drops, pinch apart and spread into place. Closing runs them back
  together and the button swallows them.

It needs the Motion or GSAP engine like fluid, and falls back to `expressive` the same way. Under reduced motion it's off.
The outline is one SVG path traced each frame, with no blur filter: it exists only while something moves, sits under the
text, and takes the element's color and shadow. The real element is hidden meanwhile and takes over at rest.

```tsx
<Tabs defaultValue="all">
  <TabsList variant="pill" motion="gooey">…</TabsList>
</Tabs>

createTheme({ motion: { scheme: "gooey", gooey: { stick: 0.42, reach: 2.4, wobble: 0.3 } } });
```

`stick` is how far away shapes start to melt together and `reach` how far a neck stretches before it snaps, both in
thicknesses of the shape. The other settings are fluid's. They're also CSS variables (`--ex-gooey-reach`), so one part of
the page can differ. The CLI has no flag for them.

For your own filled shape, `useGooLayout` is `useFluidLayout` as goo:

```tsx
import { useRef } from "react";
import { useGooLayout } from "@/lib/expressive/use-goo";

function Marker({ index }: { index: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useGooLayout(ref, { attributes: ["data-index"] });
  return (
    <span
      ref={ref}
      data-index={index}
      style={{ left: index * 96 }}
      className="absolute size-12 rounded-shape-full bg-primary fluid:transition-none"
    />
  );
}
```

The positioned parent needs room around the shape, and anything inside the marker is hidden while it moves, so keep labels
outside it. Install it with
`npx @grenishrai/expressive add goo-motion` (or `npx shadcn@latest add @expressive/goo-motion`).

## Imperative animation: useMotion

For animations triggered in code (not by a state attribute):

```tsx
import { useRef } from "react";
import { useMotion } from "@/lib/expressive/use-motion";

function Pop() {
  const ref = useRef<HTMLDivElement>(null);
  const { animate, isFluid, reducedMotion, engine } = useMotion(); // or useMotion("standard")
  const pop = () => animate(ref.current, { transform: ["scale(0.8)", "scale(1)"] }, { type: "spatial", speed: "fast" });
  return <div ref={ref} onClick={pop} />;
}
```

- `animate(element, keyframes, { type, speed, delay })` returns `{ finished, cancel }`. It reads the element's scheme
  (the `motion` argument, else `--ex-motion-scheme` from the theme), and under reduced motion or `"none"` jumps to the
  last keyframe. Keyframes are CSS properties (`transform`, `height`, `opacity`), not Motion or GSAP shorthands like `x`.
- `finished` resolves when the animation ends or is cancelled. The last keyframe stays on the element until `cancel()`
  gives the element its own styles back, so call it after animating `height` to let the content reflow.
- `isFluid(element)` reports whether `element` currently animates with the fluid or gooey scheme on an engine that
  supports them.
- `reducedMotion` is `true` under OS reduced motion or `motion="none"`.
- `engine` is the active adapter's name (`"css"`, `"motion"`, `"gsap"`, or custom).

Override the engine for a subtree (or the whole app in shadcn CLI setups) with `<MotionAdapterContext value={adapter}>`.

## Engines

| Engine | Dependency | Fluid, gooey | Choose when |
| --- | --- | --- | --- |
| CSS (Web Animations) | none | no | Default. Smallest bundle; everything except fluid and gooey. |
| Motion | `motion` | yes | The app already uses Motion, or you want fluid or gooey. |
| GSAP | `gsap` | yes | The app already uses GSAP, or you want fluid or gooey. |

### Expressive CLI projects

`tokens/motion.ts` picks the engine with one export line. `npx @grenishrai/expressive theme --motion <engine>` edits it
and installs the adapter:

```tsx
export { adapter } from "@/lib/expressive/adapters/css";       // default, no dependency
// export { adapter } from "@/lib/expressive/adapters/motion"; // Motion (formerly Framer Motion)
// export { adapter } from "@/lib/expressive/adapters/gsap";   // GSAP
```

### shadcn CLI projects (`@expressive/*`)

Leave `lib/expressive/tokens/motion.ts` untouched: `shadcn add` reinstalls `motion.ts` whenever you add a component that
depends on `motion`, so editing it causes overwrite prompts on every future install. Instead, add the adapter and wrap
your app in `MotionAdapterContext`:

```bash
npx shadcn@latest add @expressive/motion-adapter-motion
```

```tsx
// app/providers.tsx
"use client";

import { adapter } from "@/lib/expressive/adapters/motion";
import { MotionAdapterContext } from "@/lib/expressive/use-motion";

export function Providers({ children }: { children: React.ReactNode }) {
  return <MotionAdapterContext value={adapter}>{children}</MotionAdapterContext>;
}
```

### Custom engines

Implement `MotionAdapter` (`{ name, animate(element, keyframes, { spring, delay }), fluid? }`) using
`springDuration(spring)` and `springToLinear(spring)` from `@/lib/expressive/spring`. `finished` must also resolve on
`cancel()`, and `cancel()` must restore the element's own styles, even after the end.

Using Motion or GSAP for your own animations alongside Expressive is fine. Read spring values with
`getSpring(scheme, type, speed, element)` from `tokens/motion.ts` (returns `{ dampingRatio, stiffness }`) to stay
consistent. With `element`, it includes springs the theme changed.

## Enter and exit with Base UI

Base UI popups (dialog, menu, tooltip, drawer/sheets, toast) set `data-starting-style` on mount and
`data-ending-style` before unmount, and wait for transitions to finish. Animate between them with spring utilities:

```tsx
className="origin-(--transform-origin) transition-[transform,opacity] spring-spatial-fast data-starting-style:scale-90 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0"
```

## Reduced motion

With `prefers-reduced-motion: reduce`, every spring duration becomes 0, `useMotion` jumps to the final state, ripples
are skipped and fluid and gooey motion are off. Nothing extra is needed when you use the utilities and hooks. Indeterminate
progress keeps moving (and spinning arcs / bouncing dots in `Loading` switch to a gentle fade), because the activity
is the information. `motion="none"` turns motion off for one component.
