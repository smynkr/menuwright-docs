# Design

The help site is set like the printed menu on menuwright.com. The app repository
(`smynkr/MenuMakeover`, `DESIGN.md` and `frontend/src/app/globals.css`) owns the
brand; this page says how the help site applies it. If they differ, the app wins.

- **Status:** active, last refreshed 2026-12-28.
- **Readers:** independent restaurant owners, often on a phone between shifts.
  They come to find one guide, follow it, and leave.

## Look

- **Light is the default:** cream paper `#faf5e8`, ink `#21231d`, tomato `#bc321c`.
  Dark is the app's workspace: deep green `#12231e` and `#1b302a`, with peach
  `#ffac83` in place of tomato, except the main button, which stays tomato as in
  the app. Colors live in `app/global.css` as `--color-fd-*` and `--mw-*` values;
  components use those and never a hex of their own.
- **Type:** Fraunces for page titles, section titles and guide names. Geist for
  everything read or pressed. Geist Mono for labels, figures and code.
- **The menu line is the signature:** a name, a dotted leader, and a figure where
  the price would be. Guide lists use it with the reading time (`.mw-leader`).
  The page head ends in one, above the double rule of a printed menu.
- **Rules, not boxes.** Hairlines separate sections. Tables have a heavy rule
  above and below and no frame. No gradients, glows or drop shadows on the page.
- **Small caps labels** (`.mw-eyebrow`) name the group a page belongs to.
- **The fork doubles as a W.** Its path is in `lib/brand.ts`, shared by the
  wordmark, the icons and the sharing pictures.

## Parts

| Part | File |
|---|---|
| Wordmark | `components/brand/wordmark.tsx` |
| Front page opening | `components/brand/home-intro.tsx` |
| Guide lists (`Cards`, `Card`, `GuideMenu`) | `components/brand/guide-menu.tsx` |
| Dish map | `components/brand/dish-map.tsx`, data in `lib/sample-dishes.ts` |
| Numbered steps (`ProcessFlow`) | `components/brand/process-flow.tsx` |
| Page head, "Keep reading" | `components/docs-content-page.tsx`, `components/related-guides.tsx` |
| Sharing pictures | `lib/share-image.tsx`, fonts in `assets/fonts/` |

`Card` takes an `icon` because the source sets one; a menu line does not show it.

## Dish map

- It is a drawing of the public sample menu, not a screenshot: a screenshot's
  labels shrink to about 6 px on a phone and go out of date.
- The two cutoffs and the groups are computed, and a test holds them to the
  figures menuwright.com shows.
- The four group colors are checked against each background for color-blind
  readers. Position and the corner labels say the same thing, so color is never
  the only signal. Dish names stay in ink.

## Accessibility

- WCAG 2.2 AA. Check text on tinted backgrounds, not only on the page color.
- Touch targets are at least 44 px on phones. Focus is always visible.
- The dish map has a table with the same figures for screen readers.
- `prefers-reduced-motion` turns off every transition; nothing depends on motion.

## Before a change ships

Run the checks in `docs/wiki/current-state.md`, then look at the pages, not only
their text: every guide at 1280 and 390 px, in light and dark.
