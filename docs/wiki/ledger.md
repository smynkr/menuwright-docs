---
title: Durable ledger
category: current-state
updated: 2027-01-01
summary: Dated durable facts and their source anchors
nav_order: 130
sources: [".codex/harness-memory.json", "README.md", "package.json", "next.config.mjs", "docs.json", "_migration/tools/lib/shared.mjs", "components/brand/products.ts", "app/[...slug]/layout.tsx", "components/guide-navigation.tsx", "scripts/guide-smoke.cjs", "scripts/look.test.mjs", "DESIGN.md", "app/global.css", "lib/brand.ts", "lib/sample-dishes.ts", "public/logo.svg", "pipeline/docs-agent.mjs", "pipeline/docs-agent.yml", "pipeline/test/regression.test.mjs", "menuwright/csv-import.mdx", "menuwright/getting-started.mdx", "menuwright/index.mdx", "menuwright/menu-matrix.mdx", "pipeline/recap.mjs", "pipeline/recap-omit.json", "app/(home)/page.tsx", "app/[...slug]/page.tsx", "app/sitemap.ts", "menuwright/data-import.mdx", "menuwright/changelog.mdx", "app/not-found.tsx", "components/brand/dish-map.tsx", "components/brand/wordmark.tsx", "components/docs-search-dialog.tsx", "components/guide-scroller.tsx", "components/intercom.tsx", "components/mdx.tsx", "menuwright/square.mdx", "menuwright/billing.mdx", "menuwright/faq.mdx", "scripts/docs-contracts.test.mjs", "menuwright/insights-trends.mdx"]
---

# Durable ledger

## 2027-01-01 — Continuing with saved sales

- The web setup in `menuwright/getting-started.mdx`, `data-import.mdx`
  and `square.mdx` checks the selected restaurant. With sales on the current
  menu, review those dishes and dates. With only dishes, upload sales.
  An archived dish also prevents loading a practice menu. If a lookup
  fails, try again or choose a file. An error does not mean the menu is empty.
- Check both guide copies with `scripts/docs-contracts.test.mjs`. In the
  companion web app, import sales from one browser and open setup in a
  second one. Check that one report uses the original sales and cost totals.
  Also open setup in two tabs of an empty restaurant. Starting the sample
  twice should give both tabs a way to reach the same analysis.

## 2026-12-31 — Comparing completed analyses

- In `menuwright/insights-trends.mdx`, keep **Period** separate from the
  date the analysis ran. Check two completed runs with sales, a real zero
  and a failed attempt. Only the completed results belong on the chart.
- Use `scripts/docs-contracts.test.mjs` for both copies of the guide.
  On the companion dashboard build, followed Menu & Sales to Run Analysis
  and Menu Insights to Forecast. The table appeared after a single attempt.
  Tab and the arrow keys reached Status at 320 and 390 pixels.

## 2026-12-31 — Importing item sales reports from Square

- The direct connection can read test data. Restaurant owners can upload
  a report from Square on any plan. Explain how to check discounts and
  choose a period for undated rows before describing the sandbox.
- Check the web labels on Connect Data, Settings and Menu & Sales. The
  connection controls may be absent when the integration is unavailable.
  Keep the sales upload path visible in the guide. Verify live availability
  separately before making a claim about real seller accounts.
- Only describe confirmed product behavior. The status of a provider review
  cannot be inferred from a sandbox label or the availability of a button.
- The web dashboard shows sync or reconnect actions but no Disconnect button.
  Check connected and expired accounts in both Settings and Menu & Sales.
  Keep the support instructions specific to the web dashboard.

## 2026-12-31 — Reading guides with large text

- At 320 CSS pixels the page actions ran past the edge of the guide.
  At double text size, readers could also lose search, navigation and
  parts of the chart. A long search with no matches clipped its explanation.
  Fit the controls to the available space and wrap long strings. Keep the
  dish positions and table columns intact in local scroll areas. Measure
  overflow on resize and label scrollable tables by their column headings
  so keyboard users can skip tables that fit.
- Exercise search, sidebar, Markdown actions, keyboard scrolling and the
  missing-page recovery control in `scripts/guide-smoke.cjs`. Resize from
  phone to tablet while viewing related links. Loading the wide page directly
  missed a split product name in WebKit.
- Guidance checked December 31, 2026 includes W3C notes on
  [text resizing](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html),
  [reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) and
  [long strings](https://www.w3.org/WAI/WCAG22/Techniques/css/C33), and
  [MDN container queries](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Containment/Container_queries).
  The tests cover these examples. They do not certify conformance.

## 2026-12-31 — Price comparisons and links to the guides

- The menu matrix guide follows the web price simulator, including the temporary
  A/B comparison and the difference between a preview and applying prices.
  The import guide explains why a practice cost needs confirmation. The worked
  example uses the same pizza and side order as the public demo.
- The home page and 12 short guide URLs have equivalent product-prefixed pages.
  Each pair points to its existing sitemap URL in both canonical and Open Graph
  metadata. This keeps bookmarks and the shorter paths working. The browser
  check in `scripts/guide-smoke.cjs` covers direct loads, navigation and Back
  on a production build.
- Basis checked December 31, 2026. [Google's canonical URL guidance](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls)
  recommends consistent signals across links and sitemaps.
  [Next.js metadata](https://nextjs.org/docs/app/api-reference/functions/generate-metadata)
  supports page-specific canonical and Open Graph URLs.

## 2026-12-28 — The help site takes MenuWright's current look

- The purple design, the animated background and the screenshot of the old
  website are gone. Colors, type and the fork mark follow the app repository;
  `DESIGN.md` says how the help site applies them.
- The front page and the menu matrix guide draw the dish map from the public
  sample menu. The groups and both cutoffs are computed in
  `lib/sample-dishes.ts`, so there is no picture to go out of date.
- The library's previous and next cards are off. "Keep reading" is the one list
  at the end of a guide, and `scripts/guide-smoke.cjs` checks it there.

Re-establish with `npm run test:links`, then look at the pages as `DESIGN.md`
describes.

## 2026-12-25 — Weekly changelog entries rewritten for customers

- Every weekly entry was regenerated without pull-request links, PR numbers or
  ticket IDs, and without work that changed no product code. Links pointed to the
  private app repository and returned 404 to readers.
- Entries use cleaned merged-PR titles; iPhone-app-only work is left out until that app has a public release.
- `pipeline/recap.mjs` now fills any of the last four completed weeks that has no
  entry. Rules and commands: `pipeline/README.md`.

Re-establish with:

```bash
npm run test:weekly-recap
node pipeline/recap.mjs --repo smynkr/MenuMakeover --dry-run
```

## 2026-12-20 — Match item sales to the receipt

The CSV and onboarding guides use the net amount for all units of a dish.
The example reconciles two discounted soups and one fish to the food subtotal.
The guide distinguishes a clean template that can save on selection from
the preview for skipped rows, overlapping periods and dated ingredient costs.
The example and the recovery instructions are checked by `npm run test:links`.

The clean import URL and the prefixed route resolve to the same page.
Fumadocs now builds its active links from the matched route segments so
[rewritten paths](https://nextjs.org/docs/app/api-reference/functions/use-pathname#avoid-hydration-mismatch-with-rewrites)
keep the same adjacent links after hydration. Run `node scripts/guide-smoke.cjs`
against a local production build with Playwright available to verify both paths,
the link to the next page, back navigation and the FAQ.

## 2026-10-09 — MenuWright standalone guide alignment

The standalone landing page and menu-matrix methodology were aligned to the
MenuWright product source at [MenuMakeover
`669272490209f0b81a85f0596f97de443e354b83`](https://github.com/smynkr/MenuMakeover/tree/669272490209f0b81a85f0596f97de443e354b83).
The landing page adds discovery for the existing Menu Scan guide and keeps the
sample-data, missing-cost, and Square sandbox limits explicit. This editorial
update does not establish a Square production launch; the integration remains
described as sandbox-only pending production app review.

- When a sales record has positive quantity and revenue, the engine derives
  effective unit price from gross revenue divided by quantity; otherwise it
  uses menu price. Partial-cost items without food costs receive provisional
  revenue-share classifications, while no-cost mode uses revenue share only as
  a profitability proxy
  ([analysis engine](https://github.com/smynkr/MenuMakeover/blob/669272490209f0b81a85f0596f97de443e354b83/backend/app/services/analysis.py#L52-L100),
  [classification paths](https://github.com/smynkr/MenuMakeover/blob/669272490209f0b81a85f0596f97de443e354b83/backend/app/services/analysis.py#L132-L245)).
- Dashboard quadrant names are product-facing aliases; they do not rename the
  analysis engine's underlying labels
  ([dashboard labels](https://github.com/smynkr/MenuMakeover/blob/669272490209f0b81a85f0596f97de443e354b83/frontend/src/components/menu-matrix.tsx#L31-L49)).

These are source-alignment and guide-discovery clarifications, not a product
release; the product changelog remains unchanged. [[current-state]] remains the
repository topology summary.

## 2026-08-28 — Docs-agent Cloudflare controls shipped

- `menuwright-docs` PR #27 added optional `DOCS_AGENT_GLM_REASONING_EFFORT` and
  `DOCS_AGENT_GLM_GATEWAY_ID` support to the generic HTTP backend.
- Gateway routing adds `cf-aig-gateway-id` and disables prompt/response payload
  retention while preserving metadata. Invalid reasoning-effort values fail
  closed; unset options preserve the previous payload byte-for-byte.
- The reusable workflow template maps both optional repository variables.
- Verification: 35 Node pipeline tests pass; canonical-memory and Vercel gates
  were green at merge. Crossreview reached its three-round cap with all
  verified P2/P3 findings fixed.

Re-establish with:

```bash
node --test pipeline/test/regression.test.mjs
npm run memory:check
```

## 2026-08-11 — Harness-memory conformance (audit FAIL → PASS)

- Added `docs/wiki/_schema.md` (schema + routing + capture contract; group_id
  boundary, content-boundary section, memory gates, Hindsight/Mem Palace
  fully-archived marker). The wiki previously had only index/current-state/
  ledger and failed the harness-memory audit on the missing schema and the
  missing archived-memory marker.
- AGENTS.md: added the Hindsight and Mem Palace fully-archived marker to
  Memory routing.
- Regenerated `docs/AGENT_SOT.md` + `docs/wiki/_sources.json`
  (`npm run memory:generate`); `npm run memory:check` passes and
  `audit-repo.mjs` reports PASS.

Re-establish with:

```bash
npm run memory:check
```


## 2026-08-11 — Review-lane fixes: fail-closed memory gate, T9, generated meta

- pipeline/docs-agent.mjs: a failed `memory:generate` after canonical edits
  now aborts the draft (previously logged and shipped a PR whose memory gate
  would reject it). T9 rewritten to assert the fail-closed contract (no PR,
  non-zero exit, diagnostic); T9b unchanged. 33 pipeline tests pass.
- content/docs regenerated: meta.json title is now MenuWright (llms.txt and
  search breadcrumbs were still "Axiomancer Labs").
- FocusDeadEndHeading span -> div (valid HTML); cyan comments -> purple.

Re-establish with:

```bash
npm run memory:check
npm run test:pipeline
```


## 2026-08-11 — docs.json asset-path fix

- `favicon` and `logo` in docs.json pointed at `/images/favicon.svg` and
  `/images/logo-{light,dark}.svg`, which do not exist in `public/` (the nav
  renders `/logo.svg` via NavTitle, so nothing was visibly broken).
  Corrected to the real paths (`/favicon.svg`, `/logo.svg`), matching the
  TileTactician reference.

Re-establish with:

```bash
npm run memory:check
npm run test:links
npm run links:check
npm run types:check
npm run build
```


## 2026-08-11 — Dark-first MenuWright brand theme pass

- fd theme tokens replaced the template cyan with the MenuWright purple
  family: dark `#5D3EFB` on the `#0A0A0A` void, light `#3B1FD8` on paper
  (AA-accessible), ring/accent/glow aligned, `.ax-glow` and constellation
  recolored to purple, dead Axiom CSS utilities removed.
- Dark is now the presentation default (`RootProvider theme={{ defaultTheme: 'dark' }}`).
- docs.json identity: name MenuWright, brand colors, logo href to
  menuwright.com.
- OG card and 404 rebranded to the utensil mark and the menu voice; per-page
  siteName fixed to MenuWright Docs.
- Verified: gates green, dark default + toggle, OG render; deployed via PR #5.

Re-establish with:

```bash
npm run test:links
npm run links:check
npm run types:check
npm run build
npm run memory:check
```

## 2026-08-10 — Standalone MenuWright docs site established

- Scoped from the axiom-docs Fumadocs stack as a single-product site:
  canonical flat MDX under `menuwright/`, generated `content/docs/`, contract
  tests, related-guide wayfinding, and the docs-agent pipeline. All Axiom
  product content, hub components, changelog, Notion mirror, and weekly-recap
  machinery were removed.
- Brand: MenuWright accent `#5D3EFB` (from the live landing capture), custom
  crossed-utensils mark (`public/logo.svg`), favicon tile
  (`public/favicon.svg`); no Axiom identity anywhere in the chrome.
- Clean URLs: `/` and `/getting-started` … `/faq` rewrite onto the
  `menuwright/*` canonical routes (`next.config.mjs`).
- DNS `docs.menuwright.com` already pointed at Vercel anycast
  (76.76.21.21); domain attached to the Vercel project during launch.
- Automation: `pipeline/docs-agent.yml` template adapted for
  `smynkr/menuwright-docs`; the `MenuMakeover` repo receives the workflow
  with `DOCS_AGENT_PRODUCT: menuwright`.

Re-establish with:

```bash
node _migration/tools/run-migration.mjs
npm run test:links
npm run links:check
npm run types:check
npm run build
npm run memory:check
```

## Related

- [[current-state]] — current repository-owned topology
