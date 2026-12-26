#!/usr/bin/env node
/**
 * recap.mjs — weekly changelog entries from the REAL record of one app
 * repository (smynkr/MenuMakeover). Zero LLM: every line is either a merged-PR
 * title or, where the app keeps a reviewed changelog, that reviewed text.
 *
 * This site is public and the app repository is private, so entries never carry
 * pull-request links, PR numbers or ticket IDs, and work that changed no
 * product code (research, evals, wiki records) is left out. recap-omit.json
 * lists single PRs a person judged internal. Everything left out is logged with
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
// { "<PR number>": "<why customers should not see it>" }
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

/** End date of a changelog heading ("December 13–19, 2026", "2026-08-10 — …"), or null. */
export function headingEndDate(heading) {
  const iso = /^(\d{4}-\d{2}-\d{2})\b/.exec(heading);
  if (iso) return iso[1];
  const m = /^([A-Z][a-z]+) \d{1,2}(?:\s*–\s*(?:([A-Z][a-z]+) )?(\d{1,2}))?, (\d{4})$/.exec(heading);
  if (!m) return null;
  const month = MONTHS.indexOf(m[2] || m[1]);
  const day = m[3] || /^[A-Z][a-z]+ (\d{1,2})/.exec(heading)[1];
  if (month < 0) return null;
  return `${m[4]}-${String(month + 1).padStart(2, "0")}-${day.padStart(2, "0")}`;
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
  return nodes.map((pr) => ({
    number: pr.number,
    title: pr.title,
    mergedAt: pr.mergedAt || "",
    author: pr.author?.login || "",
    files: (pr.files?.nodes ?? []).map((f) => f.path),
    filesTruncated: (pr.changedFiles ?? 0) > (pr.files?.nodes ?? []).length,
  })).sort((a, b) => b.mergedAt.localeCompare(a.mergedAt) || b.number - a.number);
}

/**
 * Entries of a reviewed changelog module, read as text (never executed).
 * Fails instead of returning a short list if the file stops matching.
 */
export function parseReviewedChangelog(source) {
  const start = source.indexOf("CHANGELOG_ENTRIES");
  if (start === -1) throw new Error("reviewed changelog has no CHANGELOG_ENTRIES");
  const body = source.slice(start);
  const entries = [];
  const field = /\b(slug|date|change|surface|commit|note):\s*("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')/g;
  for (const [, key, raw] of body.matchAll(field)) {
    const value = JSON.parse(raw[0] === '"' ? raw : `"${raw.slice(1, -1).replace(/\\'/g, "'").replace(/"/g, '\\"')}"`);
    if (key === "slug") entries.push({});
    if (entries.length === 0) throw new Error("reviewed changelog entry does not start with slug");
    entries[entries.length - 1][key] = value;
  }
  const expected = (body.match(/^\s*slug:/gm) || []).length;
  const complete = entries.every((e) => e.slug && /^\d{4}-\d{2}-\d{2}$/.test(e.date || "") && e.change && e.surface);
  if (entries.length === 0 || entries.length !== expected || !complete)
    throw new Error(`reviewed changelog did not parse cleanly (${entries.length} of ${expected} entries)`);
  return entries;
}

function collectReviewed(repo, since, until) {
  if (!PRODUCT.reviewedChangelog || since < PRODUCT.reviewedChangelog.since) return [];
  const res = run("gh", [
    "api", `repos/${repo}/contents/${PRODUCT.reviewedChangelog.path}`, "-H", "Accept: application/vnd.github.raw+json",
  ]);
  let entries;
  try { entries = parseReviewedChangelog(res.stdout); } catch (err) { fail(err.message); }
  return entries.filter((e) => e.date >= since && e.date <= until);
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
  [/\b(part|phase) \d/i, "one part of unfinished work"],
];

function changesProduct(pr) {
  if (pr.filesTruncated) return true; // too many files to list: never hide it on partial evidence
  return pr.files.some((f) =>
    PRODUCT.productPaths.some((re) => re.test(f)) && !TEST_FILE.test(f) && f !== PRODUCT.reviewedChangelog?.path);
}

export function filterPRs(prs) {
  const kept = [], dropped = [];
  for (const pr of prs) {
    const rule = NOISE_RULES.find(([re]) => re.test(pr.title));
    const reason =
      pr.author && BOT_AUTHORS.test(pr.author) ? `bot (${pr.author})`
      : rule ? rule[1]
      : OMIT[pr.number] ? `recap-omit.json: ${OMIT[pr.number]}`
      : !changesProduct(pr) ? "no product code changed"
      : !cleanTitle(pr.title) ? "no public wording in the title"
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
const OFFLINE_TAIL = /\s+and [^,]*\boffline$/i;
const INLINE_TICKET = new RegExp(`${TICKETS}\\s*`, "gi");

/** A PR title as a customer should see it: no prefix, ticket ID, PR number or internal aside. */
export function cleanTitle(title) {
  const text = title
    .replace(CONVENTIONAL_PREFIX, "")
    .replace(INTERNAL_ASIDE, "")
    .replace(LEADING_TICKET, "")
    .replace(INLINE_TICKET, "")
    .replace(OFFLINE_TAIL, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s:·•—–,;-]+|[\s:·•—–,;-]+$/g, "");
  return /^[a-z][a-z]/.test(text) ? text[0].toUpperCase() + text.slice(1) : text;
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
  if (reviewed.length > 0) {
    for (const e of reviewed) lines.push(`- **${escapeMdx(e.surface)}:** ${escapeMdx(e.change)}`);
    lines.push("");
  } else if (kept.length === 0) {
    lines.push("No customer-facing changes.", "");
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

/** Replace the entry for this window in place, or insert it in date order (newest first). */
export function upsertEntry(content, label, until, entry) {
  const all = headings(content);
  const existing = all.findIndex((h) => h.text === label);
  if (existing !== -1) {
    const end = all[existing + 1]?.index ?? content.length;
    return content.slice(0, all[existing].index) + entry + "\n" + content.slice(end);
  }
  const older = all.find((h) => { const end = headingEndDate(h.text); return end !== null && end < until; });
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
  if (reviewed.length > 0) log(`  using ${reviewed.length} reviewed changelog entr${reviewed.length === 1 ? "y" : "ies"}, not PR titles`);
  for (const pr of kept) log(auditLine(reviewed.length > 0 ? "covered by reviewed text" : "kept", pr));
  for (const pr of dropped) log(auditLine("left out", pr));
  return { label, until, entry: renderEntry(label, { reviewed, kept }) };
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!existsSync(CHANGELOG_PATH)) fail(`changelog not found at ${CHANGELOG_PATH}`);
  let content = readFileSync(CHANGELOG_PATH, "utf8");

  let windows;
  if (opts.since || opts.until) {
    const until = opts.until || fmtDate(addDays(parseDate(opts.since), 6));
    windows = [{ since: opts.since || fmtDate(addDays(parseDate(until), -6)), until }];
  } else {
    windows = recentWeeks(fmtDate(new Date()), CATCH_UP_WEEKS);
    if (opts.force) windows = windows.slice(-1);
  }
  if (windows.some((w) => w.since > w.until)) fail("--since is after --until");

  log(`repo: ${opts.repo}`);
  const todo = windows.filter((w) => opts.force || !hasEntry(content, windowLabel(w.since, w.until)));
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
