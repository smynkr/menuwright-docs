import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { remarkGfm } from "fumadocs-core/mdx-plugins/remark-gfm";
import { mapGenericLucideIcon } from "../_migration/tools/lib/shared.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const canonicalRoots = ["menuwright"];

const localRequire = createRequire(import.meta.url);
const requireFromFumadocs = createRequire(localRequire.resolve("fumadocs-core/package.json"));
const { createProcessor } = await import(pathToFileURL(requireFromFumadocs.resolve("@mdx-js/mdx")).href);
const mdxProcessor = createProcessor({ remarkPlugins: [remarkGfm] });

function collectMdx(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return collectMdx(file);
    return entry.isFile() && entry.name.endsWith(".mdx") ? [file] : [];
  });
}

function canonicalRoute(file) {
  const relative = path.relative(root, file).replaceAll(path.sep, '/').replace(/\.mdx$/, '');
  return relative.endsWith('/index') ? relative.slice(0, -6) : relative;
}

function navigationPages(value, insidePages = false) {
  if (Array.isArray(value)) return value.flatMap((item) => navigationPages(item, insidePages));
  if (!value || typeof value !== 'object') {
    return typeof value === 'string' && insidePages ? [value] : [];
  }
  return Object.entries(value).flatMap(([key, child]) => {
    if (key === 'pages') return navigationPages(child, true);
    if (key === 'page' && typeof child === 'string') return [child];
    return navigationPages(child, false);
  });
}

test('canonical product pages have metadata and navigation coverage', () => {
  const docs = JSON.parse(fs.readFileSync(path.join(root, 'docs.json'), 'utf8'));
  const navRoutes = new Set(
    navigationPages(docs.navigation).map((page) => page.replace(/^\/+/, '').replace(/\/index$/, '')),
  );
  const canonicalFiles = canonicalRoots.flatMap((sourceRoot) => collectMdx(path.join(root, sourceRoot)));

  // Fail closed: a misspelled or missing product root must not silently yield
  // zero files and pass the loop below.
  assert.ok(canonicalFiles.length > 0, 'canonical source inventory must not be empty');
  for (const sourceRoot of canonicalRoots) {
    assert.ok(
      collectMdx(path.join(root, sourceRoot)).length > 0,
      `${sourceRoot}/ must contain at least one canonical MDX page`,
    );
  }

  for (const file of canonicalFiles) {
    const relative = path.relative(root, file);
    const route = canonicalRoute(file);
    const metadata = parseFrontmatter(fs.readFileSync(file, "utf8"));
    assert.match(metadata.title ?? "", /\S/, `${relative} needs a non-empty title`);
    assert.match(metadata.description ?? "", /\S/, `${relative} needs a non-empty description`);
    if (!relative.startsWith(`changelog${path.sep}`)) {
      assert.equal(navRoutes.has(route), true, `${relative} is missing from docs.json navigation`);
    }
  }


  for (const product of canonicalRoots.filter((sourceRoot) => sourceRoot !== 'changelog')) {
    const indexFile = path.join(root, product, 'index.mdx');
    const onboardingFile = path.join(root, product, 'getting-started.mdx');
    assert.equal(fs.existsSync(indexFile), true, `${product}/index.mdx must exist as canonical source`);
    assert.equal(fs.existsSync(onboardingFile), true, `${product}/getting-started.mdx must exist as canonical source`);
    assert.equal(navRoutes.has(product), true, `${product}/index.mdx must be navigable`);
    assert.equal(navRoutes.has(`${product}/getting-started`), true, `${product}/getting-started.mdx must be navigable`);
  }

  // Inverse direction: every navigation route must resolve to a canonical
  // source file, so docs.json cannot point at missing pages.
  for (const route of navRoutes) {
    const file = path.join(root, `${route}.mdx`);
    const indexFile = path.join(root, route, 'index.mdx');
    assert.equal(
      fs.existsSync(file) || fs.existsSync(indexFile),
      true,
      `${route} is listed in docs.json navigation but has no canonical MDX source`,
    );
  }
});

const { parse: parseYaml } = localRequire('yaml');

function parseFrontmatter(text) {
  const match = text.match(/^---\s*\n([\s\S]*?)\n---(?:\s*\n|$)/);
  if (!match) return {};
  let parsed;
  try {
    parsed = parseYaml(match[1]);
  } catch {
    return {};
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
  return Object.fromEntries(
    Object.entries(parsed)
      .filter(([, value]) => typeof value === 'string' || typeof value === 'number')
      .map(([key, value]) => [key, typeof value === 'number' ? String(value) : value]),
  );
}

function staticAttributeValue(attribute) {
  if (typeof attribute.value === "string") return attribute.value;
  if (attribute.value?.type !== "mdxJsxAttributeValueExpression") return null;
  const expression = attribute.value.data?.estree?.body?.[0]?.expression;
  if (expression?.type === "Literal" && typeof expression.value === "string") return expression.value;
  if (expression?.type === "TemplateLiteral" && expression.expressions.length === 0) {
    const cooked = expression.quasis[0]?.value?.cooked;
    if (typeof cooked === "string") return cooked;
  }
  return null;
}

/** Return true when an MDX document contains a legacy typed warning Callout. */
export function hasLegacyWarningCallout(text) {
  const tree = mdxProcessor.parse(text);
  const legacyTypes = new Set(["warn", "warning", "danger", "error"]);
  let found = false;
  const visit = (node) => {
    if (found || !node || typeof node !== "object") return;
    if ((node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") && node.name === "Callout") {
      const type = (node.attributes ?? []).find((attribute) => attribute.type === "mdxJsxAttribute" && attribute.name === "type");
      const value = type && staticAttributeValue(type);
      if (typeof value === "string" && legacyTypes.has(value.trim().toLowerCase())) found = true;
    }
    for (const child of node.children ?? []) visit(child);
  };
  visit(tree);
  return found;
}



test("canonical warning callouts use Mintlify's semantic component", () => {
  const legacy = [];
  for (const sourceRoot of canonicalRoots) {
    for (const file of collectMdx(path.join(root, sourceRoot))) {
      const text = fs.readFileSync(file, "utf8");
      if (hasLegacyWarningCallout(text)) legacy.push(path.relative(root, file));
    }
  }
  for (const rootFile of ["menuwright/getting-started.mdx"]) {
    const text = fs.readFileSync(path.join(root, rootFile), "utf8");
    if (hasLegacyWarningCallout(text)) legacy.push(rootFile);
  }
  assert.deepEqual(legacy, []);
});

test("legacy warning Callout detection is structural and ignores inert MDX", () => {
  const cases = [
    ['<Callout type="warn">legacy</Callout>', true],
    ['<Callout type = "warning">legacy</Callout>', true],
    ["<Callout type={'danger'}>legacy</Callout>", true],
    ["<Callout type={'w\\u0061rn'}>legacy</Callout>", true],
    ['<Callout type={"\\x77arn"}>legacy</Callout>', true],
    ['<Callout type="  warn  ">legacy</Callout>', true],
    ["<Callout type={'  warning  '}>legacy</Callout>", true],
    ["<Callout type={`d\\u0061nger`}>legacy</Callout>", true],
    ["<Callout type={`${kind}`}>dynamic</Callout>", false],
    ['<Callout title="x" type="ERROR">legacy</Callout>', true],
    ['<Callout\n  title="x > y"\n  type = {"warn"}\n>legacy</Callout>', true],
    ['```mdx\n<Callout type="warn">example</Callout>\n```', false],
    ['{/* <Callout type="warn">example</Callout> */}\n<Warning>semantic</Warning>', false],
    ['<Callout type={severity}>dynamic</Callout>', false],
    ['<Warning>semantic</Warning>', false],
  ];
  for (const [source, expected] of cases) assert.equal(hasLegacyWarningCallout(source), expected, source);
});

test("product identity accents are unique", () => {
  const source = fs.readFileSync(path.join(root, 'components', 'brand', 'products.ts'), 'utf8');
  const accents = [...source.matchAll(/accent:\s*'#([0-9A-Fa-f]{6})'/g)].map((match) => match[1].toLowerCase());
  assert.ok(accents.length >= 1, `expected at least one product accent, found ${accents.length}`);
  assert.equal(new Set(accents).size, accents.length, 'product accents must be unique so the hub legend and cards stay distinguishable');
});

test("migration maps semantic generic card icons", () => {
  assert.equal(mapGenericLucideIcon("book"), "Book");
  assert.equal(mapGenericLucideIcon("terminal"), "Terminal");
  assert.equal(mapGenericLucideIcon("utensils"), "UtensilsCrossed");
});

for (const folder of ["menuwright", "content/docs/menuwright"]) {
  test(folder + " helps an owner resume setup without a second import", () => {
    const read = name => fs.readFileSync(path.join(root, folder, name + ".mdx"), "utf8");
    const start = read("getting-started");
    const choices = start.split("## 2.")[1].split("## 3.")[0];
    assert.match(choices, /Continue with saved sales/);
    assert.match(choices, /Check saved sales again/);
    assert.match(choices, /empty restaurant/i);
    assert.match(choices, /Open your analysis/);
    assert.match(choices, /USD template[^.]*can save immediately/i);
    assert.match(read("square"), /empty restaurant[^.]*Try it instantly with sample data/i);
    assert.doesNotMatch(start, /under ten minutes|wizard offers three paths/i);
    const sample = read("data-import").split("## Explore with sample data")[1].split("## Remove")[0];
    assert.match(sample, /archived dishes/i);
    assert.match(sample, /Continue with saved sales/);
    assert.match(sample, /Open your analysis/);
    assert.doesNotMatch(sample, /onboarding error directs you|endpoint returns a conflict/i);
    assert.match(read("changelog"), /\[Continue with saved sales\]\(\/menuwright\/getting-started\)/);
  });
  test(folder + " distinguishes an analysis attempt from a zero-sales result", () => {
    const page = fs.readFileSync(path.join(root, folder, "insights-trends.mdx"), "utf8");
    const trends = page.split("## Trends\n")[1].split("\n## ")[0];
    assert.match(trends, /two completed analyses with sales totals/i);
    assert.match(trends, /\*\*Revenue and Margin Over Time\*\*/);
    assert.match(trends, /no margin data[^.]*\*\*Revenue Over Time\*\*/i);
    assert.match(trends, /failed attempts stay in the table\. Their totals are unavailable and stay off the chart\./i);
    assert.match(trends, /completed analysis with \$0 in sales still counts\./i);
    assert.match(trends, /Insights[\s\S]+?Forecast[\s\S]+?Item Trends/);
    assert.doesNotMatch(trends, /Item-level trends|line for each analysis/);
  });

  test(folder + " directs Square sellers to their item report before sandbox setup", () => {
    const read = name => fs.readFileSync(path.join(root, folder, name + ".mdx"), "utf8");
    const square = read("square");
    const intro = square.split(/^## /m)[0];
    assert.match(intro, /sandbox/i);
    assert.match(intro, /item sales report/i);
    assert.match(intro, /\/menuwright\/csv-import/);
    assert.match(square, /Connect Square sandbox/);
    assert.match(square, /Connect sandbox/);
    assert.match(square, /restaurant owner/);
    for (const page of ["square", "faq"]) {
      assert.match(read(page), /web dashboard has no .*Disconnect.*button/i);
      assert.match(read(page), /mailto:support@menuwright\.com/);
    }
    const row = read("billing").split("\n").find(line => line.startsWith("|") && /Square/i.test(line));
    assert.ok(row, "state the current Square connection limit in the plan table");
    assert.deepEqual(row.split("|").slice(2, -1).map(cell => cell.trim()), Array(3).fill("Sandbox only"));
    for (const page of ["index", "getting-started", "faq", "square"]) {
      assert.doesNotMatch(read(page), /fastest way to bring a real menu|sync your catalog and sales automatically/i);
      assert.doesNotMatch(read(page), /while Square reviews|production app is under review|approval from Square is pending|until Square approves/i);
    }
  });

  test(folder + " import guide reconciles a discounted receipt and explains the saved rows", () => {
    const guide = fs.readFileSync(path.join(root, folder, "csv-import.mdx"), "utf8");
    const example = guide.match(/```csv\n([\s\S]+?)\n```/);
    assert.ok(example, "give operators a complete sales file they can check against the receipt");
    const [header, ...rows] = example[1].split("\n");
    assert.equal(header, "item_name,date,quantity_sold,gross_revenue");
    assert.deepEqual(rows.map(row => row.split(",").slice(2).map(Number)), [[2, 2 * 7 - 2], [1, 18]]);
    assert.match(guide, /net sales/i);
    assert.match(guide, /skipped/i);
    assert.match(guide, /save immediately/i);
    assert.match(guide, /total_food_cost/);
    assert.doesNotMatch(guide, /all-or-nothing|bad row fails/i);
  });
}

test("a visitor's browser keeps nothing, and the chat loads only when asked", () => {
  // menuwright.com/privacy, sections 2 and 9, promises this for the whole site.
  const analytics = fs.readFileSync(path.join(root, "components/posthog-provider.tsx"), "utf8");
  for (const setting of [
    "persistence: 'memory'",
    "disable_persistence: true",
    "disable_session_recording: true",
    "mask_all_text: true",
    "mask_all_element_attributes: true",
    "respect_dnt: true",
    "advanced_disable_flags: true",
  ]) {
    assert.ok(analytics.includes(setting), setting);
  }
  // Intercom's script sets cookies, so only the button's click may add it.
  const chat = fs.readFileSync(path.join(root, "components/intercom.tsx"), "utf8");
  const onClick = chat.slice(chat.indexOf("function open()"), chat.indexOf("if (chat === 'open')"));
  assert.ok(chat.includes("onClick={open}"), "the button opens the chat");
  assert.equal(chat.split("createElement('script')").length, 2, "one place adds the script");
  assert.ok(onClick.includes("createElement('script')"), "and it is the click");
});
