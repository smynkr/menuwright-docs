#!/usr/bin/env node
/**
 * recap.mjs — weekly changelog entries from the REAL record of one app
 * repository (smynkr/MenuMakeover). Zero LLM: every line is either a merged-PR
 * title or, where the app keeps a reviewed changelog, that reviewed text.
 *
 * This site is public and the app repository is private, so entries never carry
 * pull-request links, PR numbers or ticket IDs, and work that changed no
 * product code (research, evals, wiki records) is left out. recap-omit.json
 * lists single items a person judged internal. Everything left out is logged with
 * its reason, so a quiet week stays checkable from the run log. Run logs are
 * public too: on GitHub they show PR numbers, never titles.
 *
 * Usage:
 *   node pipeline/recap.mjs --repo smynkr/MenuMakeover [--dry-run]
 *   node pipeline/recap.mjs --repo smynkr/MenuMakeover --since 2026-07-19 --until 2026-07-25
 *   node pipeline/recap.mjs --repo smynkr/MenuMakeover --since … --until … --force  # rewrite in place
 *
 * With no dates it writes the last completed Sunday–Saturday week, plus any of
 * the three weeks before it that has no entry (a failed run heals itself).
 *
 * Requires: Node 18+, `gh` CLI authenticated with read access to the app repo.
 * Zero npm dependencies. Everything below PRODUCT is identical in
 * menuwright-docs and dontdiefishing-docs; change both together.
 */

import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const PRODUCT = {
  changelog: ["menuwright", "changelog.mdx"],
  ticketPrefixes: ["MENU"],
  // A PR is user-facing only if it changes one of these.
  // ios/ is not listed: the iPhone app has no public release yet.
  productPaths: [/^frontend\/(src|public)\//, /^backend\/app\//],
  // { path, since }: a reviewed, customer-written changelog in the app repo and the
  // first week it fully covers. Weeks before that, or with no entry, use PR titles.
  reviewedChangelog: null,
};

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, "..");
const CHANGELOG_PATH = path.join(REPO_ROOT, ...PRODUCT.changelog);
const CATCH_UP_WEEKS = 4;
// { "<PR number, or slug of a reviewed entry>": "<why customers should not see it>" }
const OMIT = JSON.parse(readFileSync(path.join(HERE, "recap-omit.json"), "utf8"));

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

function fail(msg) { console.error(`\n[recap] ERROR: ${msg}\n`); process.exit(1); }
function log(msg) { console.log(`[recap] ${msg}`); }

function parseArgs(argv) {
  const out = {
    repo: process.env.RECAP_REPO || null,
    since: null,
    until: null,
    dryRun: false,
    force: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => { const v = argv[++i]; if (v === undefined) fail(`${a} requires a value`); return v; };
    switch (a) {
      case "--repo": out.repo = next(); break;
      case "--since": out.since = next(); break;
      case "--until": out.until = next(); break;
      case "--dry-run": out.dryRun = true; break;
      case "--force": out.force = true; break;
      case "--help": case "-h": printHelp(); process.exit(0); break;
      default: fail(`Unknown argument: ${a} (--help for usage)`);
    }
  }
  if (!out.repo) fail("--repo <owner/name> is required (or set RECAP_REPO env var)");
  return out;
}

function printHelp() {
  console.log(`
recap.mjs — write weekly changelog entries from the app repository's real record.

  --repo <owner/name>   App repository to read (required)
  --since <YYYY-MM-DD>  Window start (default: 6 days before --until)
  --until <YYYY-MM-DD>  Window end
  --dry-run             Print the entries; write nothing
  --force               Rewrite an entry that already exists, in place

With neither --since nor --until: the last completed Sunday–Saturday week, plus
any of the ${CATCH_UP_WEEKS - 1} weeks before it that has no entry.
`);
}

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

function parseDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) fail(`invalid date "${s}" (want YYYY-MM-DD)`);
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3])
    fail(`invalid calendar date "${s}"`);
  return d;
}
function fmtDate(d) { return d.toISOString().slice(0, 10); }
function addDays(d, n) { const x = new Date(d); x.setUTCDate(x.getUTCDate() + n); return x; }

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function windowLabel(since, until) {
  const s = parseDate(since), u = parseDate(until);
  if (since === until) return `${MONTHS[s.getUTCMonth()]} ${s.getUTCDate()}, ${s.getUTCFullYear()}`;
  if (s.getUTCMonth() === u.getUTCMonth() && s.getUTCFullYear() === u.getUTCFullYear())
    return `${MONTHS[s.getUTCMonth()]} ${s.getUTCDate()}–${u.getUTCDate()}, ${s.getUTCFullYear()}`;
  return `${MONTHS[s.getUTCMonth()]} ${s.getUTCDate()} – ${MONTHS[u.getUTCMonth()]} ${u.getUTCDate()}, ${u.getUTCFullYear()}`;
}

/** The last `count` completed Sunday–Saturday weeks before `today`, oldest first. */
export function recentWeeks(today, count) {
  const yesterday = addDays(parseDate(today), -1);
  const lastSaturday = addDays(yesterday, -((yesterday.getUTCDay() + 1) % 7));
  return Array.from({ length: count }, (_, i) => {
    const until = addDays(lastSaturday, -7 * (count - 1 - i));
    return { since: fmtDate(addDays(until, -6)), until: fmtDate(until) };
  });
}

/** Dates a changelog heading covers ("December 13–19, 2026", "2026-08-10 — …"), or null. */
export function headingRange(heading) {
  const iso = /^(\d{4}-\d{2}-\d{2})\b/.exec(heading);
  if (iso) return { since: iso[1], until: iso[1] };
  const m = /^([A-Z][a-z]+) (\d{1,2})(?:\s*–\s*(?:([A-Z][a-z]+) )?(\d{1,2}))?, (\d{4})$/.exec(heading);
  if (!m) return null;
  const from = MONTHS.indexOf(m[1]), to = MONTHS.indexOf(m[3] || m[1]);
  if (from < 0 || to < 0) return null;
  const iso8601 = (y, month, d) => `${y}-${String(month + 1).padStart(2, "0")}-${d.padStart(2, "0")}`;
  return { since: iso8601(from > to ? m[5] - 1 : m[5], from, m[2]), until: iso8601(m[5], to, m[4] || m[2]) };
}

const DAY_MS = 86400000;
const daysIn = ({ since, until }) => (parseDate(until) - parseDate(since)) / DAY_MS + 1;

/** Why a window typed by hand must not be written, or null. Rewriting an existing entry is always whole. */
export function windowProblem(content, w, today) {
  if (w.since > w.until) return "--since is after --until";
  if (w.until >= today) return `the window ends ${w.until}, which is not over yet`;
  if (hasEntry(content, windowLabel(w.since, w.until))) return null;
  if (daysIn(w) !== 7 || parseDate(w.since).getUTCDay() !== 0) return "a new entry must cover one Sunday–Saturday week";
  const cover = coveringEntry(content, w);
  return cover ? `those dates are already covered by "${cover}"` : null;
}

// ---------------------------------------------------------------------------
// Collection
// ---------------------------------------------------------------------------

function run(cmd, args, opts = {}) {
  const res = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, ...opts });
  if (res.error) fail(`failed to run \`${cmd} ${args.join(" ")}\`: ${res.error.message}`);
  if (res.status !== 0 && !opts.allowFail)
    fail(`\`${cmd} ${args.join(" ")}\` exited ${res.status}\n${res.stderr}`);
  return res;
}

const PRS_QUERY = `query($q: String!, $endCursor: String) {
  search(query: $q, type: ISSUE, first: 50, after: $endCursor) {
    issueCount
    pageInfo { hasNextPage endCursor }
    nodes { ... on PullRequest { number title mergedAt author { login } changedFiles files(first: 100) { nodes { path } } } }
  }
}`;

function collectMergedPRs(repo, since, until) {
  const res = run("gh", [
    "api", "graphql", "--paginate", "--slurp",
    "-f", `query=${PRS_QUERY}`, "-f", `q=repo:${repo} is:pr is:merged merged:${since}..${until}`,
  ], { allowFail: true });
  if (res.status !== 0)
    fail(`gh pull-request search failed for ${repo} (exit ${res.status}).\n${(res.stderr || "").slice(-1000)}`);
  let pages;
  try { pages = JSON.parse(res.stdout); } catch { fail("could not parse gh search output"); }
  const total = pages[0]?.data?.search?.issueCount;
  const nodes = pages.flatMap((p) => p?.data?.search?.nodes ?? []);
  // GitHub stops at 1000 results; a short list must never read as a quiet week.
  if (!Number.isInteger(total) || nodes.length !== total)
    fail(`${repo} search returned ${nodes.length} of ${total} PRs — narrow the window or check access`);
  // The search lists 100 files per PR; ask for the rest of a larger one.
  const allFiles = (pr) => {
    const listed = (pr.files?.nodes ?? []).map((f) => f.path);
    if ((pr.changedFiles ?? 0) <= listed.length) return listed;
    return run("gh", ["api", "--paginate", `repos/${repo}/pulls/${pr.number}/files?per_page=100`, "--jq", ".[].filename"]).stdout.trim().split("\n");
  };
  return nodes.map((pr) => ({
    number: pr.number,
    title: pr.title,
    mergedAt: pr.mergedAt || "",
    author: pr.author?.login || "",
    files: allFiles(pr),
  })).sort((a, b) => b.mergedAt.localeCompare(a.mergedAt) || b.number - a.number);
}

/**
 * Entries of a reviewed changelog module, read as text (never executed). The
 * array may hold only object literals with string fields, and comments; anything
 * else (a spread, a constant, a template) fails instead of returning a short list.
 */
export function parseReviewedChangelog(source) {
  const array = /\bCHANGELOG_ENTRIES\b[^=]*=\s*\[([\s\S]*?\n)\];/.exec(source);
  if (!array) throw new Error("reviewed changelog has no CHANGELOG_ENTRIES array");
  const string = `"(?:[^"\\\\\\n]|\\\\.)*"|'(?:[^'\\\\\\n]|\\\\.)*'`;
  const gap = "(?:\\s|//[^\\n]*|/\\*[\\s\\S]*?\\*/)*";
  const item = new RegExp(`${gap}\\{((?:${gap}\\w+:\\s*(?:${string})\\s*,?)+)${gap}\\},?${gap}`, "y");
  // Comments are matched first, so a commented-out field is never read as one.
  const field = new RegExp(`//[^\\n]*|/\\*[\\s\\S]*?\\*/|(\\w+):\\s*(${string})`, "g");
  const decode = (raw) => JSON.parse(raw[0] === '"' ? raw
    : `"${raw.slice(1, -1).replace(/\\.|"/g, (c) => (c === "\\'" ? "'" : c === '"' ? '\\"' : c))}"`);
  const entries = [];
  for (let at = 0; at < array[1].length; at = item.lastIndex) {
    item.lastIndex = at;
    const match = item.exec(array[1]);
    if (!match) throw new Error(`reviewed changelog did not parse cleanly after ${entries.length} entries`);
    const entry = Object.fromEntries([...match[1].matchAll(field)].filter(([, key]) => key).map(([, key, raw]) => [key, decode(raw)]));
    if (!entry.slug || !/^\d{4}-\d{2}-\d{2}$/.test(entry.date || "") || !entry.change || !entry.surface)
      throw new Error(`reviewed changelog did not parse cleanly: entry ${entries.length + 1} is incomplete`);
    entries.push(entry);
  }
  if (entries.length === 0) throw new Error("reviewed changelog did not parse cleanly: it is empty");
  return entries;
}

/** Reviewed entries for the window, newest first, or null if the reviewed changelog has none. */
export function reviewedFor(entries, since, until, omit = OMIT) {
  const inWindow = entries.filter((e) => e.date >= since && e.date <= until);
  if (inWindow.length === 0) return null;
  return inWindow.filter((e) => !omit[e.slug]).sort((a, b) => b.date.localeCompare(a.date));
}

function collectReviewed(repo, since, until) {
  if (!PRODUCT.reviewedChangelog || since < PRODUCT.reviewedChangelog.since) return null;
  const res = run("gh", [
    "api", `repos/${repo}/contents/${PRODUCT.reviewedChangelog.path}`, "-H", "Accept: application/vnd.github.raw+json",
  ]);
  let entries;
  try { entries = parseReviewedChangelog(res.stdout); } catch (err) { fail(err.message); }
  return reviewedFor(entries, since, until);
}

// ---------------------------------------------------------------------------
// Noise filter
// ---------------------------------------------------------------------------

const BOT_AUTHORS = /(\[bot\]|^github-actions$|^dependabot$|^renovate$)/i;
const TEST_FILE = /(\.(test|spec)\.[a-z]+$|\/__tests__\/)/;
const NOISE_RULES = [
  [/^chore(\(|:)/i, "chore"],
  [/^test(\(|:|$)/i, "test-only"],
  [/^ci(\(|:|$)/i, "CI-only"],
  [/^build(\(|:|$)/i, "build-only"],
  [/^docs(\(|:)/i, "docs-only"],
  [/^style(\(|:)/i, "style-only"],
  [/^refactor(\(|:)/i, "refactor"],
  [/^(feat|fix|perf)\((worker|db|evals?|ci|deps|infra|harness|docs-agent|wiki)\)/i, "internal area"],
  [/\([^)]*\bpart \d+\)/i, "one part of unfinished work"],
];

function changesProduct(pr) {
  return pr.files.some((f) =>
    PRODUCT.productPaths.some((re) => re.test(f)) && !TEST_FILE.test(f) && f !== PRODUCT.reviewedChangelog?.path);
}

export function filterPRs(prs) {
  const kept = [], dropped = [];
  for (const pr of prs) {
    const rule = NOISE_RULES.find(([re]) => re.test(pr.title));
    const reason =
      pr.author && BOT_AUTHORS.test(pr.author) ? "bot"
      : rule ? rule[1]
      : OMIT[pr.number] ? `recap-omit.json: ${OMIT[pr.number]}`
      : !changesProduct(pr) ? "no product code changed"
      : !/\S\s+\S/.test(cleanTitle(pr.title)) ? "no public wording in the title"
      : null;
    if (reason) dropped.push({ ...pr, reason });
    else kept.push(pr);
  }
  return { kept, dropped };
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

const CONVENTIONAL_PREFIX = /^(feat|fix|perf|chore|docs|refactor|test|ci|build|style|revert)(\([^)]*\))?!?:\s*/i;
const PREFIX = `(?:${PRODUCT.ticketPrefixes.join("|")})`;
// One ticket or a run of them: MENU-12, MENU-81..85, MENU-12/MENU-13, MENU-5 and MENU-7
const TICKETS = `\\b${PREFIX}-\\d+(?:\\s*(?:[-–/,&+]|\\.\\.|and|to|through)\\s*(?:${PREFIX}-)?\\d+)*\\b`;
const INTERNAL_ASIDE = new RegExp(
  `\\s*[([][^()[\\]]*(?:${TICKETS}|#\\d+|\\bowner (?:yes|sign-off)\\b|\\bP\\d\\b)[^()[\\]]*[)\\]]`, "gi");
const LEADING_TICKET = new RegExp(`^${TICKETS}(?:\\s+(?:follow-up|(?:phase|slice) \\d+))?\\s*[:·•—–-]?\\s*`, "i");
// "Show X and test Y offline": the PR ships X; the offline half is research.
const OFFLINE_TAIL = /\s+and (?:test|evaluate|measure|compare|replay|rehearse|backtest)\b[^,]*\boffline$/i;
const INLINE_TICKET = new RegExp(`${TICKETS}\\s*`, "gi");

/** A PR title as a customer should see it: no prefix, ticket ID, PR number or internal aside. */
export function cleanTitle(title) {
  const text = title
    .replace(CONVENTIONAL_PREFIX, "")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1") // Markdown link or image: keep its words
    .replace(/https?:\/\/\S+/g, "")
    .replace(INTERNAL_ASIDE, "")
    .replace(/\s*#\d+\b/g, "")
    .replace(LEADING_TICKET, "")
    .replace(INLINE_TICKET, "")
    .replace(OFFLINE_TAIL, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s:·•—–,;-]+|[\s:·•—–,;-]+$/g, "");
  return /^[a-z][a-z]/.test(text) ? text[0].toUpperCase() + text.slice(1) : text;
}
/** What in an entry must never be published here, or null. */
export function privateReference(entry) {
  return new RegExp(`${TICKETS}|\\bPR ?#\\d+|github\\.com/(?:smynkr/[^\\s)]*|[^\\s)]+/pull/\\d+)`, "i").exec(entry)?.[0] ?? null;
}
function escapeMdx(s) {
  return String(s).replace(/[<>{}]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "{": "&lbrace;", "}": "&rbrace;" }[c]));
}
function categorize(title) {
  if (/^feat(\(|:|!)/i.test(title)) return "features";
  if (/^fix(\(|:|!|\s)/i.test(title)) return "fixes";
  return "updates";
}

const SECTION_TITLE = { features: "New features", updates: "Updates", fixes: "Fixes" };
const SECTION_ORDER = ["features", "updates", "fixes"];

export function renderEntry(label, { reviewed, kept }) {
  const lines = [`## ${label}`, ""];
  const shown = reviewed ?? kept;
  if (shown.length === 0) {
    lines.push("No customer-facing changes.", "");
  } else if (reviewed) {
    if (reviewed.length > 1) lines.push("Newest first. A later change can replace an earlier one.", "");
    const oneLine = (s) => escapeMdx(s.replace(/\s+/g, " ").trim());
    for (const e of reviewed) lines.push(`- **${oneLine(e.surface)}:** ${oneLine(e.change)}`);
    lines.push("");
  } else {
    for (const section of SECTION_ORDER) {
      const rows = kept.filter((pr) => categorize(pr.title) === section);
      if (rows.length === 0) continue;
      lines.push(`### ${SECTION_TITLE[section]}`, "");
      for (const pr of rows) lines.push(`- ${escapeMdx(cleanTitle(pr.title))}`);
      lines.push("");
    }
  }
  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// Changelog file management
// ---------------------------------------------------------------------------

function headings(content) {
  return [...content.matchAll(/^## (.+?)\s*$/gm)].map((m) => ({ text: m[1], index: m.index }));
}

export function hasEntry(content, label) {
  return headings(content).some((h) => h.text === label);
}

/** The entry of a week or longer that shares days with this window. Short hand-written notes do not count. */
export function coveringEntry(content, { since, until }) {
  return headings(content).map((h) => h.text).find((text) => {
    const range = headingRange(text);
    return range && daysIn(range) >= 7 && range.since <= until && range.until >= since;
  }) ?? null;
}

/** Replace the entry for this window in place, or insert it in date order (newest first). */
export function upsertEntry(content, label, until, entry) {
  const all = headings(content);
  const existing = all.findIndex((h) => h.text === label);
  if (existing !== -1) {
    const end = all[existing + 1]?.index ?? content.length;
    return content.slice(0, all[existing].index) + entry + "\n" + content.slice(end);
  }
  const older = all.find((h) => { const range = headingRange(h.text); return range && range.until < until; });
  if (!older) return `${content.trimEnd()}\n\n${entry}`;
  return content.slice(0, older.index) + entry + "\n" + content.slice(older.index);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

/** One audit line. Titles are private, so they are printed only outside GitHub Actions. */
export function auditLine(what, pr, env = process.env) {
  return `  ${what} #${pr.number}${pr.reason ? ` [${pr.reason}]` : ""}${env.GITHUB_ACTIONS ? "" : ` ${pr.title}`}`;
}

function buildEntry(repo, { since, until }) {
  const label = windowLabel(since, until);
  const { kept, dropped } = filterPRs(collectMergedPRs(repo, since, until));
  const reviewed = collectReviewed(repo, since, until);
  log(`${label} (${since} → ${until}): ${kept.length + dropped.length} merged PR(s)`);
  if (reviewed) log(`  using ${reviewed.length} reviewed changelog entr${reviewed.length === 1 ? "y" : "ies"}, not PR titles`);
  for (const pr of kept) log(auditLine(reviewed ? "not used, reviewed text instead" : "kept", pr));
  for (const pr of dropped) log(auditLine("left out", pr));
  const entry = renderEntry(label, { reviewed, kept });
  if (privateReference(entry)) fail(`the entry for ${label} still has a ticket ID or private link; fix the source or add it to recap-omit.json`);
  return { label, until, entry };
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!existsSync(CHANGELOG_PATH)) fail(`changelog not found at ${CHANGELOG_PATH}`);
  let content = readFileSync(CHANGELOG_PATH, "utf8");

  const today = fmtDate(new Date());
  let todo;
  if (opts.since || opts.until) {
    const until = opts.until || fmtDate(addDays(parseDate(opts.since), 6));
    const w = { since: opts.since || fmtDate(addDays(parseDate(until), -6)), until };
    const problem = windowProblem(content, w, today);
    if (problem) fail(problem);
    todo = [w].filter(() => opts.force || !hasEntry(content, windowLabel(w.since, w.until)));
  } else {
    const weeks = recentWeeks(today, CATCH_UP_WEEKS);
    todo = weeks.filter((w, i) => 
      (opts.force && i === weeks.length - 1 && hasEntry(content, windowLabel(w.since, w.until))) || !coveringEntry(content, w));
  }

  log(`repo: ${opts.repo}`);
  if (todo.length === 0) { log("every week in range already has an entry. Pass --force to rewrite one."); return; }

  for (const w of todo) {
    const { label, until, entry } = buildEntry(opts.repo, w);
    if (opts.dryRun) { log("--dry-run: would write —\n"); console.log(entry); continue; }
    content = upsertEntry(content, label, until, entry);
  }
  if (opts.dryRun) return;

  writeFileSync(CHANGELOG_PATH, content, "utf8");
  log(`wrote ${CHANGELOG_PATH}`);

  // Canonical flat source is the contract: regenerate the Fumadocs mirror and
  // the memory source manifest so gates stay green (migration is idempotent).
  run("node", ["_migration/tools/run-migration.mjs"], { cwd: REPO_ROOT });
  const mg = run("npm", ["run", "memory:generate"], { cwd: REPO_ROOT, allowFail: true });
  if (mg.status !== 0) log("memory:generate skipped or failed (see logs) — migration mirror still written");
  log("done.");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
