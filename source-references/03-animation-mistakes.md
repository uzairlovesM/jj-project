# Animation & Motion Mistakes to Avoid

Research basis: a 2026 static scan of 196 AI-generated production apps found a median of 13 distinct motion defects per app, with only 1.1% of apps coming back completely clean. These are the recurring, checkable patterns.

## 1. Animating the wrong CSS properties (the #1 cause of janky animation)

**The rule**: only `transform` and `opacity` are cheap to animate. Everything else forces the browser to redo layout and/or paint on every single frame (up to 60 times a second), which causes visible stutter/jank, especially on mid-range phones.

| Property category | Example properties | Cost |
|---|---|---|
| Layout-triggering (NEVER animate these) | `width`, `height`, `top`, `left`, `right`, `bottom`, `margin`, `padding`, `font-size` | Forces layout + paint + composite — most expensive |
| Paint-triggering (avoid animating) | `color`, `background-color`, `box-shadow`, `border-color` | Forces paint + composite |
| Composite-only (SAFE to animate) | `transform` (translate/scale/rotate), `opacity` | Cheapest — GPU-accelerated, no layout/paint |

**Concrete fixes:**
- Moving an element: use `transform: translateX()/translateY()`, never animate `left`/`top`/`margin`.
- Resizing/scaling an element: use `transform: scale()`, never animate `width`/`height` directly.
- Showing/hiding: use `opacity`, not `visibility` alone (though `visibility` can be combined with opacity for accessibility — just don't rely on animating `display` or `height: auto` for a fade).
- A sliding-in menu/drawer: `transform: translateX(-100%)` → `translateX(0)`, NOT `left: -320px` → `left: 0`.
- An expanding accordion/FAQ: don't animate `max-height: 1000px` (a stale pattern) — prefer `grid-template-rows` transition from `0fr` to `1fr` on a grid wrapper, or `height: auto` combined with the modern `calc-size()` / interpolate-size approach where supported. Never fake it with a huge arbitrary `max-height` guess.

## 2. `transition: all` (never do this)

```css
/* WRONG — animates every property that ever changes, including ones nobody designed to move */
.button { transition: all 0.3s; }

/* CORRECT — name exactly what should animate */
.button { transition: transform 0.2s ease, opacity 0.2s ease; }
```
`transition: all` means any future property added to that element (even an expensive layout property added later) silently inherits an animation nobody decided on. Always name the specific properties being transitioned.

## 3. Unguarded motion — ignoring `prefers-reduced-motion`

96%+ of scanned AI-generated apps shipped animations that run regardless of the user's reduced-motion accessibility setting. This is a real accessibility failure (WCAG 2.3.3), not just a nice-to-have.

**Always wrap non-essential motion:**
```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```
Rule: non-essential decorative motion is opt-in for people who haven't requested reduced motion — never apply it unconditionally as if everyone wants it.

## 4. Infinite animations with no pause / "fake liveness"

Avoid decorative animation that runs forever for no functional reason: pulsing elements, fake blinking cursors, marquees, or "breathing" effects applied to static data just to "look alive." These drain battery, distract from real content, and are a strong visual signal of unpolished/generated UI. Motion should communicate a REAL state change (loading, success, open/close) — not simulate activity that isn't happening.

## 5. Over-bouncy / overly elaborate motion on simple UI

Spring-physics bounces on things that don't need them (a simple dialog opening, a basic toast notification), zoom-on-hover effects applied to every image "for polish," or exaggerated easing curves on small UI feedback — these read as generic "AI made this" motion rather than considered design. Prefer:
- A plain, fast `ease-out` for things appearing (150–250ms)
- A plain `ease-in` for things disappearing (100–200ms)
- Reserve spring/bounce physics for cases where it actually communicates something (a drag being released, a card snapping into place) — not as default decoration on every element.

## 6. will-change misuse

`will-change` should be used sparingly and only when an actual performance problem has been identified (via browser DevTools), not applied preemptively "just in case" to lots of elements. Overusing it can consume excessive GPU memory and make performance worse, not better.

## Self-check before delivering any animation/transition code

1. Am I animating only `transform` and `opacity`, or did I use `top`/`left`/`width`/`height`/`margin` anywhere?
2. Did I write `transition: all` anywhere instead of naming specific properties?
3. Did I add a `prefers-reduced-motion` guard for any non-essential animation?
4. Is there any infinite/looping animation that exists purely for "looking alive" rather than representing a real state?
5. Does the easing/duration match the UI's importance, or did I default to an elaborate spring/bounce on something simple?
