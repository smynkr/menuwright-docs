import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  PRODUCT, auditLine, cleanTitle, filterPRs, hasEntry, headingEndDate, parseReviewedChangelog,
  recentWeeks, renderEntry, upsertEntry, windowLabel,
} from "../recap.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const T = PRODUCT.ticketPrefixes[0];
const PRODUCT_FILE = { MENU: "frontend/src/app/page.tsx", DDF: "apps/web/src/app/page.tsx" }[T];
const RESEARCH_FILE = { MENU: "backend/scripts/mock_eval/run.py", DDF: "docs/research/notes.md" }[T];
const pr = (title, over = {}) => ({ number: 90001, title, author: "someone", files: [PRODUCT_FILE], filesTruncated: false, ...over });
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
  // Mixed PRs still count, and an unlistably large PR is never hidden on partial evidence.
  assert.equal(reasonFor(pr("Show the result", { files: [RESEARCH_FILE, PRODUCT_FILE] })), undefined);
  assert.equal(reasonFor(pr("Big redesign", { files: [RESEARCH_FILE], filesTruncated: true })), undefined);
});

test("internal, unfinished, bot and title-less PRs are left out", () => {
  assert.equal(reasonFor(pr("fix(worker): use a fixed pool")), "internal area");
  assert.equal(reasonFor(pr(`feat(mobile): session controller (${T}-218 Part 2)`)), "one part of unfinished work");
  assert.equal(reasonFor(pr("Bump next", { author: "dependabot" })), "bot (dependabot)");
  assert.equal(reasonFor(pr(`fix: ${T}-51`)), "no public wording in the title");
  assert.equal(reasonFor(pr("docs(wiki): record the release")), "docs-only");
});

test("recap-omit.json leaves out single PRs and records why", () => {
  const omit = JSON.parse(readFileSync(path.join(ROOT, "pipeline/recap-omit.json"), "utf8"));
  const [number, why] = Object.entries(omit)[0];
  assert.equal(reasonFor(pr("Show the result", { number: Number(number) })), `recap-omit.json: ${why}`);
  for (const [n, reason] of Object.entries(omit)) assert.ok(/^\d+$/.test(n) && reason.trim(), `bad entry ${n}`);
});

test("run logs on GitHub show PR numbers and reasons, never private titles", () => {
  const left = { ...pr("Secret plan"), reason: "chore" };
  assert.equal(auditLine("left out", left, { GITHUB_ACTIONS: "true" }), "  left out #90001 [chore]");
  assert.equal(auditLine("left out", left, {}), "  left out #90001 [chore] Secret plan");
});

test("entries carry no links or PR numbers and escape MDX", () => {
  const entry = renderEntry("December 13–19, 2026", { reviewed: [], kept: [pr(`feat: show <b> & {x} (${T}-1)`), pr("Fix the header"), pr("Add a chart")] });
  assert.equal(entry, [
    "## December 13–19, 2026", "",
    "### New features", "", "- Show &lt;b&gt; & &lbrace;x&rbrace;", "",
    "### Updates", "", "- Add a chart", "",
    "### Fixes", "", "- Fix the header", "",
  ].join("\n"));
  assert.match(renderEntry("X", { reviewed: [], kept: [] }), /No customer-facing changes\./);
});

test("reviewed entries replace PR titles", () => {
  const entry = renderEntry("X", { reviewed: [{ surface: "Maps", change: "Maps load faster." }], kept: [pr("Add a chart")] });
  assert.equal(entry, "## X\n\n- **Maps:** Maps load faster.\n");
});

test("the reviewed changelog parser is exact or fails", () => {
  const field = (o) => `  {\n${Object.entries(o).map(([k, v]) => `    ${k}: ${v},`).join("\n")}\n  },`;
  const good = { slug: '"a"', date: '"2026-12-14"', change: '"Says \\"hi\\"; date: \\"no\\" {x}"', surface: "'Maps, it\\'s \"new\"'", commit: '"abc1234"' };
  const wrap = (...e) => `interface E { slug: string; date: string }\nexport const CHANGELOG_ENTRIES: readonly E[] = [\n${e.join("\n")}\n];\n`;
  assert.deepEqual(parseReviewedChangelog(wrap(field(good))), [
    { slug: "a", date: "2026-12-14", change: 'Says "hi"; date: "no" {x}', surface: 'Maps, it\'s "new"', commit: "abc1234" },
  ]);
  assert.throws(() => parseReviewedChangelog("export const OTHER = [];"), /no CHANGELOG_ENTRIES/);
  assert.throws(() => parseReviewedChangelog(wrap()), /did not parse cleanly/);
  assert.throws(() => parseReviewedChangelog(wrap(field({ ...good, change: "`template`" }))), /did not parse cleanly/);
  assert.throws(() => parseReviewedChangelog(wrap(field(good), field({ ...good, slug: "SLUG_CONST" }))), /did not parse cleanly/);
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
  assert.equal(headingEndDate("December 13–19, 2026"), "2026-12-19");
  assert.equal(headingEndDate("November 29 – December 5, 2026"), "2026-12-05");
  assert.equal(headingEndDate("October 10, 2026"), "2026-10-10");
  assert.equal(headingEndDate("2026-08-10 — Documentation rebuild"), "2026-08-10");
  assert.equal(headingEndDate("Unreleased"), null);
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
