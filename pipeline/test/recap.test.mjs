import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  PRODUCT, auditLine, cleanTitle, coveringEntry, filterPRs, hasEntry, headingRange, parseReviewedChangelog,
  privateReference, recentWeeks, renderEntry, reviewedFor, upsertEntry, windowLabel, windowProblem,
} from "../recap.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const T = PRODUCT.ticketPrefixes[0];
const PRODUCT_FILE = { MENU: "frontend/src/app/page.tsx", DDF: "apps/web/src/app/page.tsx" }[T];
const RESEARCH_FILE = { MENU: "backend/scripts/mock_eval/run.py", DDF: "docs/research/notes.md" }[T];
const pr = (title, over = {}) => ({ number: 90001, title, author: "someone", files: [PRODUCT_FILE], ...over });
const reasonFor = (p) => filterPRs([p]).dropped[0]?.reason;

test("titles lose prefixes, ticket IDs, PR numbers and internal asides", () => {
  const cases = [
    [`feat(x): match the columns of any report (${T}-125)`, "Match the columns of any report"],
    [`Explain the evidence (${T}-163, ${T}-158)`, "Explain the evidence"],
    [`Evaluate plans (${T}-181–185)`, "Evaluate plans"],
    [`${T}-159 · Show the result`, "Show the result"],
    [`${T}-163 • Show the result`, "Show the result"],
    [`${T}-12/${T}-13 pricing page`, "Pricing page"],
    [`${T}-48 slice 4: action cards`, "Action cards"],
    [`Threshold fix, ${T}-69 stability label`, "Threshold fix, stability label"],
    [`Daily jobs stop reading as stale (needs owner yes)`, "Daily jobs stop reading as stale"],
    [`Search chips (#206)`, "Search chips"],
    [`Pricing simulator (roadmap P0)`, "Pricing simulator"],
    [`Ask which assumption matters and test proposal pools offline`, "Ask which assumption matters"],
    [`Fix the export #321`, "Fix the export"],
    [`Show [the details](https://github.com/smynkr/x/pull/3) sooner`, "Show the details sooner"],
    [`Show the map https://github.com/smynkr/x/pull/3`, "Show the map"],
    // Only offline testing is research; an offline feature is a feature.
    [`Show saved maps and make them available offline`, "Show saved maps and make them available offline"],
    // An area name is not a conventional prefix, and brand casing survives.
    [`Square sales: skip zero lines`, "Square sales: skip zero lines"],
    [`iOS notification fix`, "iOS notification fix"],
    [`Keep the signed 80-character GSM-7 format`, "Keep the signed 80-character GSM-7 format"],
  ];
  for (const [input, expected] of cases) assert.equal(cleanTitle(input), expected);
});

test("work that changed no product code is left out, with a reason", () => {
  assert.equal(reasonFor(pr("Replay forecasts to test agreement", { files: [RESEARCH_FILE, "docs/wiki/log.md"] })), "no product code changed");
  assert.equal(reasonFor(pr("Cover the page", { files: [PRODUCT_FILE.replace(".tsx", ".test.tsx")] })), "no product code changed");
  assert.equal(reasonFor(pr("Show the result")), undefined);
  // A PR that touches both still counts.
  assert.equal(reasonFor(pr("Show the result", { files: [RESEARCH_FILE, PRODUCT_FILE] })), undefined);
});

test("internal, unfinished, bot and title-less PRs are left out", () => {
  assert.equal(reasonFor(pr("fix(worker): use a fixed pool")), "internal area");
  assert.equal(reasonFor(pr(`feat(mobile): session controller (${T}-218 Part 2)`)), "one part of unfinished work");
  assert.equal(reasonFor(pr("Bump next", { author: "dependabot" })), "bot");
  assert.equal(reasonFor(pr("Release phase 2 of the dashboard")), undefined);
  assert.equal(reasonFor(pr(`fix: ${T}-51`)), "no public wording in the title");
  assert.equal(reasonFor(pr("Fix #206")), "no public wording in the title");
  assert.equal(reasonFor(pr("docs(wiki): record the release")), "docs-only");
});

test("recap-omit.json leaves out single PRs and records why", () => {
  const omit = JSON.parse(readFileSync(path.join(ROOT, "pipeline/recap-omit.json"), "utf8"));
  const [number, why] = Object.entries(omit).find(([key]) => /^\d+$/.test(key));
  assert.equal(reasonFor(pr("Show the result", { number: Number(number) })), `recap-omit.json: ${why}`);
  for (const [n, reason] of Object.entries(omit)) assert.ok(/^(\d+|[a-z][a-z0-9-]+)$/.test(n) && reason.trim(), `bad entry ${n}`);
});

test("run logs on GitHub show PR numbers and reasons, never private titles", () => {
  const left = { ...pr("Secret plan"), reason: "chore" };
  assert.equal(auditLine("left out", left, { GITHUB_ACTIONS: "true" }), "  left out #90001 [chore]");
  assert.equal(auditLine("left out", left, {}), "  left out #90001 [chore] Secret plan");
});

test("entries carry no links or PR numbers and escape MDX", () => {
  const entry = renderEntry("December 13–19, 2026", { reviewed: null, kept: [pr(`feat: show <b> & {x} (${T}-1)`), pr("Fix the header"), pr("Add a chart")] });
  assert.equal(entry, [
    "## December 13–19, 2026", "",
    "### New features", "", "- Show &lt;b&gt; & &lbrace;x&rbrace;", "",
    "### Updates", "", "- Add a chart", "",
    "### Fixes", "", "- Fix the header", "",
  ].join("\n"));
  assert.match(renderEntry("X", { reviewed: null, kept: [] }), /No customer-facing changes\./);
});

test("reviewed entries replace PR titles", () => {
  const entry = renderEntry("X", { reviewed: [{ surface: "Maps", change: "Maps load faster." }], kept: [pr("Add a chart")] });
  assert.equal(entry, "## X\n\n- **Maps:** Maps load faster.\n");
  // Several changes to one thing can land in a week, so the order is stated; text stays on one line.
  const two = renderEntry("X", { reviewed: [{ surface: "Maps", change: "New.\n## Not a heading" }, { surface: "Maps", change: "Old." }], kept: [] });
  assert.equal(two, "## X\n\nNewest first. A later change can replace an earlier one.\n\n- **Maps:** New. ## Not a heading\n- **Maps:** Old.\n");
});

test("a reviewed week stays reviewed, newest first, even when its only entry is omitted", () => {
  const entries = [{ slug: "old", date: "2026-12-14" }, { slug: "new", date: "2026-12-18" }, { slug: "other", date: "2026-12-21" }];
  const slugs = (omit) => reviewedFor(entries, "2026-12-13", "2026-12-19", omit)?.map((e) => e.slug);
  assert.deepEqual(slugs({}), ["new", "old"]);
  assert.deepEqual(slugs({ old: "internal", new: "internal" }), []);
  assert.equal(reviewedFor(entries, "2026-11-01", "2026-11-07", {}), null);
  assert.equal(renderEntry("X", { reviewed: [], kept: [pr("Add a chart")] }), "## X\n\nNo customer-facing changes.\n");
});

test("ticket IDs and private links are caught whatever the source", () => {
  assert.equal(privateReference(`- **Maps:** Faster (${T}-12).`), `${T}-12`);
  assert.equal(privateReference("- See https://github.com/smynkr/app/pull/9)."), "github.com/smynkr/app/pull/9");
  assert.equal(privateReference("- Fixed in PR #390."), "PR #390");
  assert.equal(privateReference("- https://github.com/other/app/pull/9"), "github.com/other/app/pull/9");
  assert.equal(privateReference("- Channel 16, GSM-7, #4 on the chart"), null);
});

test("the reviewed changelog parser is exact or fails", () => {
  const field = (o) => `  {\n${Object.entries(o).map(([k, v]) => `    ${k}: ${v},`).join("\n")}\n  },`;
  const good = { slug: '"a"', date: '"2026-12-14"', change: '"Says \\"hi\\"; date: \\"no\\" {x}"', surface: "'Maps, it\\'s \"new\"'", commit: '"abc1234"' };
  const wrap = (...e) => `interface E { slug: string; date: string }\nexport const CHANGELOG_ENTRIES: readonly E[] = [\n${e.join("\n")}\n];\n`;
  assert.deepEqual(parseReviewedChangelog(wrap(field(good))), [
    { slug: "a", date: "2026-12-14", change: 'Says "hi"; date: "no" {x}', surface: 'Maps, it\'s "new"', commit: "abc1234" },
  ]);
  const single = field({ ...good, change: `'Says \\"hi\\" and "bye"'` });
  assert.equal(parseReviewedChangelog(wrap(single))[0].change, 'Says "hi" and "bye"');
  const commented = wrap(field(good).replace("    change:", '    // date: "2020-01-01",\n    change:'));
  assert.equal(parseReviewedChangelog(commented)[0].date, "2026-12-14");
  const draft = `  /*\n${field({ ...good, slug: '"draft"' })}\n  */`;
  assert.deepEqual(parseReviewedChangelog(wrap("  // newest first", field(good), draft, field(good))).map((e) => e.slug), ["a", "a"]);
  assert.throws(() => parseReviewedChangelog("export const OTHER = [];"), /no CHANGELOG_ENTRIES/);
  assert.throws(() => parseReviewedChangelog(wrap()), /did not parse cleanly/);
  const { change: _, ...incomplete } = good;
  assert.throws(() => parseReviewedChangelog(wrap(field(incomplete))), /entry 1 is incomplete/);
  for (const bad of [field({ ...good, change: "`template`" }), field({ ...good, slug: "SLUG_CONST" }), "  ...olderEntries,", "  LATEST,"])
    assert.throws(() => parseReviewedChangelog(wrap(field(good), bad)), /did not parse cleanly after 1 entries/);
});

test("weeks are whole Sunday–Saturday weeks, whatever day the job runs", () => {
  const last = (today) => recentWeeks(today, 1)[0];
  assert.deepEqual(last("2026-12-27"), { since: "2026-12-20", until: "2026-12-26" }); // Sunday, on schedule
  assert.deepEqual(last("2026-12-30"), { since: "2026-12-20", until: "2026-12-26" }); // run by hand midweek
  assert.deepEqual(last("2026-12-26"), { since: "2026-12-13", until: "2026-12-19" }); // Saturday: week not over
  assert.deepEqual(recentWeeks("2027-01-03", 3).map((w) => w.until), ["2026-12-19", "2026-12-26", "2027-01-02"]);
  assert.equal(windowLabel("2026-12-27", "2027-01-02"), "December 27 – January 2, 2027");
});

test("heading dates parse, and unknown headings are ignored", () => {
  assert.deepEqual(headingRange("December 13–19, 2026"), { since: "2026-12-13", until: "2026-12-19" });
  assert.deepEqual(headingRange("November 29 – December 5, 2026"), { since: "2026-11-29", until: "2026-12-05" });
  assert.deepEqual(headingRange("December 27 – January 2, 2027"), { since: "2026-12-27", until: "2027-01-02" });
  assert.deepEqual(headingRange("October 10, 2026"), { since: "2026-10-10", until: "2026-10-10" });
  assert.deepEqual(headingRange("2026-08-10 — Documentation rebuild"), { since: "2026-08-10", until: "2026-08-10" });
  assert.equal(headingRange("Unreleased"), null);
});

test("dates typed by hand cannot add an unfinished, partial or overlapping week", () => {
  const doc = "## December 13–19, 2026\n\nx\n\n## December 8, 2026\n\nx\n\n## July 1 – August 8, 2026\n\nx\n";
  const today = "2026-12-25";
  const problem = (since, until) => windowProblem(doc, { since, until }, today);
  assert.match(problem("2026-12-20", "2026-12-26"), /not over yet/);
  assert.match(problem("2026-12-19", "2026-12-25"), /not over yet/);
  assert.match(problem("2026-12-14", "2026-12-20"), /Sunday–Saturday/);
  assert.match(problem("2026-11-30", "2026-12-02"), /Sunday–Saturday/);
  assert.match(problem("2026-07-26", "2026-08-01"), /already covered by "July 1 – August 8, 2026"/);
  assert.match(problem("2026-12-05", "2026-12-01"), /after/);
  assert.equal(problem("2026-07-01", "2026-08-08"), null); // rewriting an entry that exists
  assert.equal(problem("2026-12-06", "2026-12-12"), null); // a one-day note does not cover its week
  assert.equal(coveringEntry(doc, { since: "2026-12-06", until: "2026-12-12" }), null);
});

test("a missed week goes into date order and a rewrite stays in place", () => {
  const front = '---\ntitle: "Changelog"\n---\n\n';
  const e = (label) => `## ${label}\n\n- ${label}\n`;
  const doc = `${front}${e("December 6–12, 2026")}\n${e("November 29 – December 5, 2026")}\n${e("November 15–21, 2026")}`;
  const missed = "November 22–28, 2026";
  assert.equal(hasEntry(doc, missed), false);
  const filled = upsertEntry(doc, missed, "2026-11-28", e(missed));
  assert.deepEqual([...filled.matchAll(/^## (.+)$/gm)].map((m) => m[1]),
    ["December 6–12, 2026", "November 29 – December 5, 2026", missed, "November 15–21, 2026"]);
  const rewritten = upsertEntry(filled, missed, "2026-11-28", `## ${missed}\n\n- new text\n`);
  assert.equal(rewritten, filled.replace(`- ${missed}\n`, "- new text\n"));
  const newest = upsertEntry(doc, "December 13–19, 2026", "2026-12-19", e("December 13–19, 2026"));
  assert.ok(newest.startsWith(`${front}## December 13–19, 2026\n`));
  assert.ok(upsertEntry(`${front}Intro.\n`, "X", "2026-12-19", "## X\n").endsWith("Intro.\n\n## X\n"));
});

test("the published changelog has no private links, ticket IDs or duplicate weeks", () => {
  const text = readFileSync(path.join(ROOT, ...PRODUCT.changelog), "utf8");
  assert.doesNotMatch(text, /github\.com\/smynkr\//);
  assert.doesNotMatch(text, new RegExp(`\\b${T}-\\d`));
  const labels = [...text.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
  assert.equal(new Set(labels).size, labels.length);
});
