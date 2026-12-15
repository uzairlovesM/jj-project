# Design & CSS Mistakes to Avoid (researched, not assumed)

AI-generated code has well-documented, recurring design failures. These are not random — they follow patterns because of *how* language models write CSS. Avoid every one of these actively, every time code is written.

## 1. Fonts/text overlapping other elements

**Root cause**: elements with `position: absolute`/`relative`/`fixed` sharing the same stacking area, or missing `overflow` handling when text length varies. AI code tends to assume a "best case" short text string, so it works in the preview and breaks with real/longer content.

**Rules to follow:**
- Never use a fixed `height` on a container that holds text of unpredictable length — use `min-height` instead, or no fixed height at all.
- Long text, long usernames, long words: always test against a MUCH longer string than what was used while writing the code, not just the example text.
- `overflow-wrap: break-word` (not `word-break: break-all`) is the correct fix for text overflow in most cases — `break-all` chops words mid-letter and looks broken. Use `break-all` only for things like long unbroken URLs/hashes.
- `text-overflow: ellipsis` NEVER works alone — it requires all three together: `overflow: hidden; white-space: nowrap; text-overflow: ellipsis;`. For multi-line truncation, use `-webkit-line-clamp` with `display: -webkit-box; -webkit-box-orient: vertical; overflow: hidden;` — all four together, not just line-clamp alone.

## 2. Z-index chaos (elements stacking on top of each other wrongly)

This is the single most common AI CSS failure. The pattern: a dropdown/modal/tooltip appears behind something else, so the "fix" is to raise `z-index` to a bigger number (`999`, `9999`, `99999`). This NEVER actually fixes the root cause and the numbers keep escalating with every new component.

**The real cause**: a NEW stacking context gets created by any of these properties on an ANCESTOR element — not just `z-index` itself:
- `position: relative/absolute/fixed/sticky` + a z-index value
- `transform` (any value other than `none`)
- `opacity` less than 1
- `filter` (any value other than `none`)
- `will-change` naming any of the above

If a dropdown is trapped behind something, the real question is: **which ancestor element created a stacking context that's trapping it?** Raising the dropdown's own z-index cannot win against a sibling stacking context — it can only win within the SAME stacking context.

**Rules to follow:**
- NEVER write `z-index: 9999` or any multi-nine value. This is itself a signal of a misdiagnosed bug.
- Maintain a small, deliberate z-index scale for the whole project (example: `dropdown: 40, sticky-header: 30, modal-backdrop: 50, modal: 51, toast: 60`). Never assign a random/arbitrary number to just "win" the current fight.
- Before touching z-index at all, check whether an ancestor has `transform`, `filter`, `opacity < 1`, or `position` + `z-index` — THAT is usually the real cause.
- A tooltip/dropdown that must escape a parent's stacking context entirely should be rendered via a portal (appended to `document.body` conceptually) rather than fought with z-index numbers.
- `overflow: hidden` on an ancestor silently breaks `position: sticky` on a descendant, AND clips dropdowns/tooltips that need to escape the box. Only put `overflow: hidden` on small leaf elements (e.g. an image wrapper for rounded corners) — never on a wrapper that contains a popover/dropdown/tooltip.

## 3. Typography inconsistency / fonts looking "off"

- Always use `rem` for `font-size`, never hardcoded `px` — `px` ignores the user's browser zoom/accessibility settings.
- Never use the old `html { font-size: 62.5% }` trick to make `1rem = 10px` — it breaks the user's actual accessibility zoom setting and is considered an anti-pattern now.
- `line-height` must be a unitless number (e.g. `1.5`), never `1.5em` or `150%`. A unit on line-height inherits the CALCULATED pixel value into children, which breaks spacing the moment a child has a different font-size.
- If a custom web font is specified in `font-family` but never actually loaded (missing `@font-face`/import), the whole page silently renders in a fallback font with completely different sizing metrics — always verify the font is actually loaded, not just referenced.
- A `font-weight` value that isn't available in the loaded font file gets "faux-bolded" by the browser (synthetically thickened) and looks noticeably worse, especially on bold headings. Only use weights that are actually loaded (400, 600, 700, etc. — whatever was imported).
- Centered text needs `text-align: center` for inline content, but a BLOCK element itself needs `margin-inline: auto` to be centered as a box — these are two different things and AI code frequently confuses them.

## 4. Mixing layout paradigms inconsistently

- Don't mix a `display: grid` parent with children expecting `flex` behavior (e.g. a `flex-1` class on a grid child does nothing — that's a Flexbox-only property).
- `grid-cols-3` (or any fixed multi-column grid) applied at ALL breakpoints with no responsive override crushes content on mobile. Always scale columns down for small screens: 1 column by default, more columns only at larger breakpoints.
- A flex child with `flex: 1` that contains long unbroken text will NOT shrink below its content's natural width unless `min-width: 0` is explicitly set on it — this is a very common invisible bug where a sidebar/column "pushes" everything else off-screen.
- Don't nest two `height: 100vh` (or `h-screen`) containers inside each other — the inner one still measures the FULL viewport height even inside a shorter parent, creating double-scrollbars or broken-looking sections.

## 5. `!important` and escalating specificity wars

If a style "won't take no matter what," that means something MORE SPECIFIC is overriding it elsewhere — the fix is to find and adjust that specific rule, never to pile another `!important` on top. Repeated `!important` usage is a sign the actual conflicting rule was never found.

## Self-check before delivering any CSS/UI code

Ask these explicitly before calling a UI "done":
1. Did I hardcode any fixed height/width that breaks if content is longer than my test text?
2. Did I use `z-index: 9999`-style values anywhere? If yes, find the real stacking-context cause instead.
3. Is `font-size` in `rem`, and `line-height` unitless?
4. Does this layout survive a 320px-wide screen, not just the width I was picturing?
5. Did I mix `grid` and `flex` assumptions in the same parent/child relationship?
