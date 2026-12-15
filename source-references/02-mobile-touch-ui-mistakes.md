# Mobile UI & Touch Interaction Mistakes to Avoid

These are the most common reasons a web UI "feels broken" specifically on phones even when it looks fine on a desktop browser or in a preview window. All four points the user explicitly flagged are covered here with their real root cause.

## 1. UI doesn't fit on mobile screens

**Root cause**: code gets written/tested against a wide desktop preview, with fixed pixel widths and no breakpoints — so it never actually gets checked at a narrow width.

**Rules to follow:**
- Never use fixed `px` widths for layout containers — use `%`, `max-width`, `rem`, or responsive units.
- Always add `img { max-width: 100%; height: auto; }` so images can never force horizontal overflow.
- Always test (mentally and explicitly describe testing) at a 320–390px width — this is the realistic narrow end of phone screens, not just "a phone" in the abstract.
- A page should NEVER scroll sideways by accident. If horizontal scroll appears, something specific is wider than the screen — a fixed-width element, an un-constrained image, or an unbroken long string/URL. Find and fix that specific element rather than papering over it with `overflow-x: hidden` on `<body>` (see point below on why that's also wrong).
- Don't use `height: 100vh` for a full-screen section meant to fit a phone screen exactly — `vh` is measured with the browser's address bar/toolbar HIDDEN, so on a real phone (toolbar visible) the section is taller than the visible area. Use `100dvh` (dynamic viewport height) instead, which accounts for the toolbar.
- Always include the proper responsive meta tag: `<meta name="viewport" content="width=device-width, initial-scale=1">` — a missing or wrong viewport tag causes the whole page to render desktop-width and then get force-zoomed out, making everything tiny.

## 2. Accidental text selection / "copy cursor" appearing on tap (the user's specific point)

**What the user described**: tapping something shows a text-selection cursor/highlight (meant for copying text) when it should only do that on a genuine long-press on actual copyable content — buttons, icons, cards, and UI chrome should NEVER trigger text selection on a normal tap.

**Root cause**: `user-select` is left at its browser default (`auto`) on interactive UI elements. The browser's default behavior treats any text node as selectable by drag or tap-hold, and on many mobile browsers even a slightly-held single tap can trigger it on a `<button>` or `<div>` of text if no `user-select` rule overrides it.

**Rules to follow — apply this split deliberately, not by accident:**

- **UI chrome that should NEVER be selectable** — buttons, nav bars, icons, labels, tabs, cards, toggles, any clickable control: set `user-select: none;` (and `-webkit-user-select: none;` for Safari, which still needs the prefix). This stops the copy-cursor/highlight from appearing on tap or tap-hold for these elements.
  ```css
  button, .nav-item, .icon, .tab, .card-header, .toggle {
    -webkit-user-select: none;
    user-select: none;
    -webkit-touch-callout: none; /* also stops iOS "press and hold" menu on non-text UI */
  }
  ```
- **Actual content people might want to copy** — a paragraph of article text, an order number, a code snippet, an address, a price: leave `user-select` at its default (`auto`), or explicitly set `user-select: text;` if a parent rule has turned it off site-wide. Never blanket-apply `user-select: none` to the whole page/body — that removes the ability to copy or look up ordinary text, which actively harms usability (people select text to copy it, translate it, or have it read aloud).
- For a single value meant to be copied in full with one tap (an order ID, a wallet address, a coupon code), use `user-select: all;` so one tap/click selects the entire value instead of starting a partial drag-select.
- Don't rely on `user-select: none` alone to stop iOS's long-press context menu (the "Copy / Look Up / Share" popup) — also add `-webkit-touch-callout: none;` specifically for iOS Safari.
- A clickable `<a>` or button rendered INSIDE editable/selectable text is especially fragile on iOS: a touch on it is interpreted as "tap the link," which fights with any selection gesture nearby. Keep interactive controls (buttons, links) visually and structurally separate from blocks of selectable text where possible.

## 3. Scrolling / finger-move feels broken or unresponsive

**Root cause categories (check in this order):**

**a) Touch events blocking the browser's native scroll** — if any JavaScript attaches a `touchstart`/`touchmove` listener without marking it `{ passive: true }`, the browser must wait to see if the listener calls `preventDefault()` before it can scroll, which causes visible scroll lag/stutter. Always pass `{ passive: true }` to scroll-related touch listeners unless that specific listener genuinely needs to block scrolling (e.g. a custom drag/swipe gesture), in which case use `touch-action` instead (see below) rather than `preventDefault()` in a non-passive listener.

**b) Wrong or missing `touch-action`** — this CSS property tells the browser which native gestures (pan/scroll, pinch-zoom, double-tap-zoom) to keep handling natively vs. hand off to JavaScript:
  ```css
  /* A custom drawing/map area that handles all its own gestures */
  .canvas-area { touch-action: none; }

  /* A horizontal carousel your own JS swipes — let the page still scroll vertically */
  .carousel { touch-action: pan-y; }

  /* Buttons/controls: disable the double-tap-to-zoom delay so taps feel instant */
  button, .tappable { touch-action: manipulation; }
  ```
  Getting this wrong is the single most common reason "scrolling feels laggy" or "a swipe does the wrong thing" on a custom-built mobile UI.

**c) A scrollable container with `overflow-y: auto` that ALSO has a focused/editable area inside it** — iOS treats any touch on a focused contenteditable/input region as "working with text," not "scrolling," even if the touch lands on empty padding within that same editable area. Keep extra spacing/padding OUTSIDE the editable element as a separate sibling block, not as padding inside it.

**d) Programmatic scroll-position "correction" fighting the user's gesture** — never run a loop or scroll-event handler that repeatedly writes to `scrollTop` to "keep it in bounds." Any continuous programmatic write to scroll position while a finger is actively scrolling will fight and kill the native gesture, making scrolling feel locked or stuttery. If an edge-snap/bounce correction is genuinely needed, do it as a single one-time write after the gesture ends (scroll events have gone quiet, no finger down) — never as a continuous watcher.

**e) `overflow-x: hidden` on `<body>` as a horizontal-scroll "fix"** — this is a common band-aid that has a hidden side effect: it silently converts `overflow-y` to `auto` as well and disables every `position: sticky` element on the page. If horizontal scroll is happening, find and fix the specific overflowing element instead of applying this to `<body>`.

## 4. General mobile touch-target sizing

- Every tappable element (button, link, icon-button, checkbox) should have a minimum touch target of about 44×44px (iOS HIG) / 48×48dp (Material Design) — even if the visible icon is smaller, pad the clickable area to reach this minimum. Small tap targets are one of the most common sources of "mis-taps" on generated mobile UIs.
- Leave adequate spacing between adjacent tappable elements (buttons in a row, list items) so a finger doesn't accidentally hit the neighboring target.

## Self-check before delivering any mobile UI code

1. Did I set `user-select: none` + `-webkit-touch-callout: none` on buttons/icons/UI chrome, while leaving real content text selectable?
2. Did I set `touch-action` appropriately on any custom-gesture element (not left at browser default `auto` when a custom swipe/drag is involved)?
3. Are any touch/scroll listeners missing `{ passive: true }`?
4. Does any code write to `scrollTop` repeatedly/in a loop while scrolling is active?
5. Did I use `100vh` where `100dvh` was actually needed for a true full-screen mobile section?
6. Are touch targets at least ~44px, with spacing between adjacent ones?
