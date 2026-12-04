# Roban AI — Web Design System

This document defines the visual language of [roban-ai.github.io](https://roban-ai.github.io/).
Every change to the site should follow — and update — these rules.

The site is light by default, quiet, and restrained: a pre-launch home page that feels
composed rather than empty. Red is a signal color, used sparingly.

## 1. Brand foundation

### Color

| Token | Hex / value | Usage |
| --- | --- | --- |
| `--red` | `#E51717` | Official brand red. Primary button fill, the mark. |
| `--red-hover` | `#F52A2A` | Hover state of primary red. |
| `--red-press` | `#C21212` | Pressed state of primary red. |
| `--red-bright` | `#FF4D4D` | Red as *text/glow* on dark (legible against `#0D0D10`). |
| `--red-wash` | `rgba(229,23,23,.14)` | Hover fill in menus. |
| `--red-glow` | `rgba(229,23,23,.32)` | Hero orb gradient core only. |
| `--bg` | `#0D0D10` | Page background. |
| `--bg-raise` | `#131317` | Raised surfaces. |
| `--panel` | `rgba(23,23,28,.92)` | Floating panels (menu). |
| `--ink` | `#F5F5F6` | Primary text. |
| `--ink-dim` | `#C9C9CF` | Secondary text, buttons at rest. |
| `--muted` | `#94949C` | Captions, footer. |
| `--line` | `rgba(255,255,255,.08)` | Hairlines. |
| `--line-strong` | `rgba(255,255,255,.16)` | Control borders. |

Rules:

- Red is a **signal**, never a surface — the only red fills on the page are the
  primary button and the reversed logo lockup (which is artwork, not UI).
- Red text on dark uses `--red-bright`, not `--red`; `#E51717` text on
  `#0D0D10` fails contrast.
- Depth comes from the dark neutral scale, never from new hues.
- Total red area should stay well under ~10% of any viewport.

### Logo

Assets in `assets/`:

| File | Contents | Use |
| --- | --- | --- |
| `logo-mark.png` | Circular red mark, white glyph, **transparent** PNG. | Favicon (works on dark and light tab bars), header, footer. |
| `logo-lockup.png` | Horizontal lockup, transparent background. | Light placements, documents. |
| `logo-lockup-red.png` | Reversed lockup: white wordmark on a red card. | Dark backgrounds, hero showcase. |
| `apple-touch-icon.png` | Solid red square with white glyph. | iOS home-screen icon (iOS composites transparency to black). |

Usage rules:

- The mark's transparent corners are deliberate — never re-add a white box.
- Display lockups at their natural aspect ratio (`logo-lockup-red.png` ≈ 2.55:1).
  Always pair `width`-based sizing with `height: auto` (or `aspect-ratio`).
- Clear space around any lockup ≥ 25% of the mark's diameter.
- Minimum mark size: 20 px digital. Minimum lockup height: 20 px.
- Do not recolor, rotate, add effects, or stretch the logo.

## 2. Typography

- Family: `Inter, "SF Pro Text", -apple-system, "Segoe UI", Roboto, Arial, sans-serif`.
  No external font dependency — system rendering keeps load instant.
- Scale (fluid, desktop maxima):

  | Role | Size | Weight | Tracking |
  | --- | --- | --- | --- |
  | H1 | 42–74 px | 700 | -0.035em |
  | H2 | 27 px | 700 | -0.02em |
  | Body / row | 16.5 px | 500 | 0 |
  | Button / link | 13.5–14.5 px | 620–640 | 0.005em |
  | Status pill / micro-label | 11.5 px | 650–700 | 0.14em, uppercase |

- Headings use `text-wrap: balance`; one idea per heading, no taglines.
- Micro-labels are muted and uppercase; the small red dot is the only accent.

## 3. Space and shape

- Page shell: `min(1120px, 100% − 48px)`, centered.
- Compact rhythm: header 64 px (sticky, translucent, blurred), hero padding
  64/48 px, section padding 44/64 px, footer ~58 px.
- Radii: cards/panels 12–20 px; buttons, triggers and status pills are **pills**
  (`999 px`), echoing the circular mark.
- 1 px hairlines for structure; shadows only on floating layers (menu, hero card).

## 4. Atmosphere (the "pre-launch" layer)

Decorative background, all optional and cheap:

| Layer | Implementation | Notes |
| --- | --- | --- |
| Trajectories | `<canvas data-ambient-scene="hero|paper">` | Three fine Three.js curves with a few moving points; confined to existing hero space, no full-page starfield or meteors. |
| Film grain | `body::after` SVG turbulence | Fixed, 4.5% opacity, `pointer-events: none`. |
| Float | `.hero-card` | ±6 px vertical float, 7 s. |
| Parallax | hero `--px/--py` vars and Three.js scene | Desktop pointers only; small camera-depth response and card shift. |
| Reveals | `.reveal` / `[data-reveal]` | Staggered rise on load; IntersectionObserver for below-fold content. |

Rules:

- Every animation collapses under `prefers-reduced-motion: reduce`.
- Effects never carry information; removing them must leave the page fully usable.
- Keep it calm: long durations (7–24 s), low opacities. No pulsing text.
- Three.js is pinned and vendored locally, loaded only on pages with a scene.
  Cap rendering at 30 fps and DPR 1.5; pause when hidden or offscreen. Reduced
  motion gets a static frame. Missing WebGL leaves all content usable.
- `assets/ambient-scene.css` is shared by the homepage and LoEI header. It adds
  no layout space, intercepts no input, and masks the paper decoration away
  from its main reading area. Keep data charts deterministic and separate.

## 5. Components

### Buttons

- **Primary** — `--red` fill, white text, pill, soft red glow shadow.
  Hover lifts 1 px and brightens; active presses down 1 px.
- **Ghost** — transparent, `--line-strong` border, `--ink-dim` text.
  Hover brightens border and text, adds a 4% white fill.
- Sizes: default 46 px tall; `btn-sm` 38 px (header).
- External links open in a new tab and end with a `↗` glyph.

### Status pill / micro-label

- Pill: 1 px border, 3% white fill, uppercase tracked text, 7 px red dot with
  `pulse` + expanding `ping` halo — the "awaiting launch" signal.
- Micro-label: same typography, no border; 5 px static red dot.

### Dropdown menu

- Pill trigger with rotating caret; opens on click, closes on outside click
  and `Escape`; `aria-expanded` / `hidden` managed; focus returns to the
  trigger on `Escape`.
- Panel: top-right anchored, 216 px min, blurred `--panel` background,
  menu shadow; hidden state uses `visibility` so items are not tabbable.
- Items hover with `--red-wash`.

### Cards & Rows

- Blog items render as visual cards (`.blog-grid` / `.blog-card`) using restrained
  low-key background artwork in `assets/` paired with a left-weighted dark gradient
  scrim (`rgba(10,10,14,.90)` -> `.28`) so title, description, and publication date
  maintain full contrast across both light and dark themes. Keep artwork completely free
  of embedded text or logos.
- Row links use `.work-link`, turning `--red-bright` on hover.

## 6. Bilingual content (EN / 中文)

Both languages live in the same document; switching never navigates.

- Every translatable string is a pair of spans: `<span data-lang="en">…</span><span data-lang="zh">…</span>`.
  One is hidden via `html.lang-en [data-lang="zh"]{display:none!important}` and the inverse rule.
- The switcher is a 64×30 px pill in the header (`.lang-toggle`) with "EN / 中" labels
  and a light knob that slides 30 px (`transform`, 280 ms) — active label sits on the knob in dark text.
- State lives on `<html>`: class `lang-en` / `lang-zh` plus the `lang` attribute (`en` / `zh-CN`)
  for screen readers. The choice persists in `localStorage` (`roban-lang`); default is English.
- Markup ships with `class="lang-en"`, so the page is English even before JS runs.
- Glyphs shared by both languages (GitHub, arrows, the wordmark) stay outside the
  `data-lang` spans so nothing shifts between languages; the font stack keeps Latin
  fonts ahead of the CJK fallbacks (`PingFang SC`, `Microsoft YaHei`, `Noto Sans SC`).
- Uppercase micro-labels keep their letter-spacing in Chinese — the airy tracking is intentional.

## 7. Motion

- Easing: `cubic-bezier(0.32, 0.72, 0, 1)` for transforms; plain ease for colors.
- UI durations: 180 ms (color/border), 320 ms (transform/shadow),
  140 ms close delay on menus, 280 ms for the language knob.
- Ambient durations: 7–24 s (see §4).
- `prefers-reduced-motion` disables everything in §4 and shortens UI transitions.

## 8. Accessibility

- Text contrast: `--ink` on `--bg` ≈ 17:1; `--ink-dim` ≈ 10:1; `--muted` ≈ 5:1;
  white on `--red` ≥ 4.5:1. Never set `--red` text on dark — use `--red-bright`.
- Focus: 2 px `--red-bright` outline, 3 px offset, on `:focus-visible` only.
- Decorative layers (`.ambient-scene`, `.hero-visual`) are `aria-hidden`.
- Touch targets ≥ 38 px.

## 9. File map

```
index.html                          home page; generated shared header/footer regions
styles.css                          shared visual tokens, controls, layout, home styles
assets/site.js                      shared language, dropdown, reveal, atmosphere behavior
assets/components/header.html       canonical static header and no-JavaScript navigation
assets/components/footer.html       canonical static footer
scripts/build-site.py               synchronize marked regions; --check detects drift
assets/                             brand artwork
blog/levels-of-embodied-intelligence/ bilingual LoEI project page, animations, and benchmark explorer
DESIGN.md                           this document
```

## 10. Do / Don't

**Do** — keep one idea per screen; let the dark field do the talking; spend red
on one signal per view (button, dot, or word); reuse the pill; keep copy minimal.

**Don't** — flood the page with red or bright colors; add new hues or hard
gradients; use red text at `#E51717` on dark; stretch or recolor the logo;
re-add a white box behind the mark; add taglines or filler sections.

## 11. Shared shell and research pages

Header and footer have one source of truth in `assets/components/`. Each checked-in
page contains `<!-- site:header:start -->` / `<!-- site:header:end -->` and the
equivalent `footer` markers. Run `python3 scripts/build-site.py` after editing
components, then `python3 scripts/build-site.py --check` before committing.
The script synchronizes marked regions and the head theme bootstrap; all generated HTML is committed, so
serving the site never requires JavaScript, Python, a framework, or a build service.
The header provides plain links in a `noscript` fallback, and page content is
visible without JavaScript. Each page's main element uses `id="main-content"`.

All pages load the shared `styles.css` and `assets/site.js` (`defer`) using
depth-relative URLs, so navigation and brand assets work in HTTP and file previews. Page-specific
CSS adds editorial composition and scopes its selectors under the page class;
it does not redefine brand tokens, `.btn`, `.lang-toggle`, `.site-header`, or footer.
Research pages use the same dark neutral palette, typography and pill controls.

The language API uses existing paired `data-lang` content plus:

- `data-alt-en` / `data-alt-zh` on media.
- `data-aria-label-en` / `data-aria-label-zh` on labeled controls.
- `data-title-en` / `data-title-zh` on `<title>` or titled elements.
- `data-description-en` / `data-description-zh` on the description meta tag.
- `document` event `roban:languagechange`, with `event.detail.language`.
- `window.RobanSite.setLanguage("en" | "zh")` when a page needs an explicit switch.

A language change updates the document language, accessible descriptions,
metadata and switch state without navigation. Shared menu behavior supports
Escape, outside click, arrow-key navigation, Home/End, and closing when focus
leaves. Pending close/open callbacks are cancelled on rapid toggles. Reduced
motion disables reveals; content is not dependent on an animation completing.

Development and integration use `main` only; do not create a `dev` branch. Generating
shared fragments is a local file operation, never a GitHub Pages deployment.

## 12. Research articles

Research project pages under `blog/` extend the shared design system with editorial
layouts rather than a new theme. Use the same tokens, buttons, shared header/footer,
and 1120px shell. Section spacing may expand to 64–108px for long-form reading. Body
text remains neutral; red marks primary actions and selected active indicators.

- Interactive charts and step diagrams must retain complete static fallbacks or accessible descriptions and collapse cleanly under `prefers-reduced-motion: reduce`.
- Root-relative asset paths are forbidden in generated pages: direct `file://` preview must work. Shared templates use `{{root}}`; the generator resolves depth.
- On HTTP(S), shared navigation normalizes marked `index.html` links to folder URLs.
- Images, SVG text labels, alt text, document titles and explanatory copy switch together across EN / 中文.

Project-specific links belong in the homepage Blog list body.
The shared navigation is reserved for site-level destinations and organization links.

## 13. Survey and benchmark pages

`blog/levels-of-embodied-intelligence/` uses the same shared shell and brand tokens.
Its filters use `.menu-trigger`, `.menu-panel`, and `.menu-item`; these are shared
controls, not a second theme. Model types use neutral labeled pills. Dense data
scrolls inside its own table container on narrow screens. All benchmark and model
pages are generated with the same header, footer and language persistence.

The survey hero is compact: full-width introduction, one row for counts and the primary action, and no publication-status filler. Mathematical or author annotations use semantic HTML superscripts (for example `†` or `‡`), never raw caret notation.

The LoEI reading guide follows the current English paper. Its six-level table
keeps definitions, distinctions and evidence together; long level names wrap
inside their column. Technical routes and the illustrative workbench case use
native disclosures, with full content available without JavaScript. Learning
autonomy describes the whole deployed system; avoid absolute slogans such as
“never forgets” or equating online adaptation with a particular level.

Literature figures reuse the paper's frozen counts and `chart_tokens.json`
palette in both themes. Animated playhead sweeps, surge-era expansions, and
sequential flow pulses pause offscreen via `IntersectionObserver`, respond to
interactive selection or pointer scrubbing, and keep labels readable on narrow
screens while preserving static value tables and method notes. Benchmark entry
dates and comparison settings remain separate from the paper's revision date.

## 14. Light and dark themes

White is the default, independent of OS preference. Shared semantic tokens in
`styles.css` define both palettes; `html[data-theme="dark"]` opts into dark.
Light uses white / #F5F5F7 surfaces, #202027 primary text, #656570 captions,
and #C71212 accent text. The dark values in §1 remain the dark palette.
Use `--neutral-rgb` for neutral overlays, never hard-code white hover fills.

The rightmost theme control is a 32px circle with a 20px sun/moon SVG and a 40px hit area,
visually distinct from the EN/中 pill. Rotation and scale crossfade take 320ms;
reduced-motion disables the transition. A stable bilingual accessible label
and aria-pressed identify dark mode; the tooltip names the next action.
`assets/theme.js` runs before CSS, remembers `roban-theme`, synchronizes tabs,
and updates browser chrome. Storage failure safely falls back to white.
Every generated page receives this bootstrap through build-site.py.
Optional Three.js trajectories use restrained neutral/red lines in both themes;
the main page background stays clean.
Animation reference: https://toggles.dev/ (original inline SVG implementation).

## 15. Blog publication dates

`assets/blog-posts.json` is the manually maintained source of original publication
dates. Each top-level blog must have one `published` value, normally `YYYY-MM-DD`.
Use `YYYY-MM` only when an older publication record has month-level precision;
do not invent a day. Never derive publication dates from a paper revision, a build
clock, Git history, file timestamps, or content edits. Change a value only when
the original date itself needs an intentional correction.

Homepage rows and article headers share `.publication-date`: a small calendar
icon, muted 12px text, tabular numerals, and no badge border or extra caption.
English uses `17 Nov 2026`; Chinese uses `2026年11月17日`. The semantic `time`
element retains the ISO date and a localized accessible publication label.
For a month-only record, use `October 2026` / `2026年10月`.

Place `<!-- site:publication:SLUG:start -->` and the matching
`<!-- site:publication:SLUG:end -->` in each homepage blog row and in its article
header. `scripts/build-site.py` fills both from the same manifest; `--check`
rejects missing articles, missing dates, invalid calendar values, and markup drift.
Publication dates remain separate from scientific result dates and paper versions.
