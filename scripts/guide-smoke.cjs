// Manual production-build regression. With 'next start' on loopback and a
// local Playwright installation on the Node path, run 'node scripts/guide-smoke.cjs'.
// A dev server does not reproduce the rewrite hydration failure.
const assert = require('node:assert/strict');
const { chromium, firefox, webkit } = require('playwright');

async function checkPageURL(page, path) {
  const url = 'https://docs.menuwright.com' + path;
  assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), url);
  assert.equal(await page.locator('meta[property="og:url"]').getAttribute('content'), url);
}

async function checkGuideControls(page, width) {
  const clipped = await page.evaluate(() => {
    const selectors = [
      '#nd-subnav a', '#nd-subnav button', '#nd-sidebar [data-search-full]',
      'main .mw-wordmark', 'article h1', '.mw-page-actions button', '.mw-page-actions a', '.mw-guide-title',
    ];
    return [...document.querySelectorAll(selectors.join(','))].filter(el => {
      if (!el.getClientRects().length) return false;
      const box = el.getBoundingClientRect();
      if (box.left < -1 || box.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 2) return true;
      const range = document.createRange();
      range.selectNodeContents(el);
      return [...range.getClientRects()].some(r => r.left < -1 || r.right > innerWidth + 1);
    }).map(el => el.getAttribute('aria-label') || el.textContent.trim());
  });
  assert.deepEqual(clipped, [], 'Guide controls at ' + width + 'px');
}

async function checkProductName(title) {
  assert.ok(await title.evaluate(async el => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const range = document.createRange();
    const node = el.firstChild;
    const start = node.textContent.indexOf('MenuWright');
    if (start < 0) return false;
    range.setStart(node, start);
    range.setEnd(node, start + 'MenuWright'.length);
    return range.getClientRects().length === 1;
  }), 'MenuWright fits on one line after resizing');
}

async function checkEnlargedGuide(page, width) {
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await checkGuideControls(page, width);
  if (width === 320) {
    await checkProductName(page.locator('.mw-guides a[href="/menuwright"] .mw-guide-title'));
    const nav = page.locator('#nd-subnav');
    await nav.getByRole('button', { name: 'Open Sidebar' }).click();
    const drawer = page.locator('#nd-sidebar-mobile');
    await drawer.locator('a[href="/menuwright/csv-import"]').first().waitFor();
    await drawer.getByRole('button', { name: 'Close Sidebar' }).click();
    await drawer.waitFor({ state: 'hidden' });
    await nav.getByRole('button', { name: 'Open Search' }).click();
    const search = page.locator('#fd-search-dialog-content');
    await search.locator('input').fill('pizza');
    await search.getByText('Menu matrix methodology', { exact: true }).first().waitFor();
    await search.locator('input').fill('UnrecognizedDish'.repeat(5));
    const empty = search.getByText(/No matches for/);
    await empty.waitFor();
    assert.ok(await empty.evaluate(el => {
      const box = el.closest('#fd-search-dialog-content').getBoundingClientRect();
      const text = document.createRange();
      text.selectNodeContents(el);
      return [...text.getClientRects()].every(r => r.left >= box.left && r.right <= box.right);
    }), 'Long, unsuccessful searches fit the dialog');
    await search.getByRole('button', { name: 'Close Search' }).click();
    await search.waitFor({state: 'hidden'});
  }
  await page.locator('.mw-page-actions').getByRole('button', { name: 'Open', exact: true }).click();
  await page.getByRole('link', { name: 'View as Markdown' }).waitFor();
  await page.keyboard.press('Escape');
  if (width === 320) {
    // A fresh, wide page did not reproduce WebKit's stale phone layout.
    await page.setViewportSize({ width: 390, height: 900 });
    const title = page.locator('.mw-guides a[href="/menuwright"] .mw-guide-title');
    await title.scrollIntoViewIfNeeded();
    await page.setViewportSize({ width: 768, height: 900 });
    await checkProductName(title);
    await page.setViewportSize({ width, height: 900 });
  }
}

async function checkNarrowContent(page, base) {
  for (const [path, name] of [['/menu-matrix', 'Dish map'], ['/billing', 'Table with columns What you get, Free, Core, Pro']]) {
    await page.goto(base + path, { waitUntil: 'networkidle' });
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    const scroller = page.getByRole('group', { name, exact: true }).first();
    await scroller.waitFor();
    if (name === 'Dish map') {
      await page.getByText('Scroll sideways to see the full dish map.').waitFor();
      assert.equal(await scroller.locator('.mw-map-dish').count(), 12);
      const table = scroller.getByRole('table', { name: 'The same dishes as a table' });
      assert.equal(await table.locator('tbody tr').count(), 12);
    }
    const clipped = await scroller.evaluate(async el => {
      await document.fonts.ready;
      const plot = el.firstElementChild;
      const content = plot.getBoundingClientRect();
      return [...plot.querySelectorAll('.mw-map-dish > span, .mw-map-group, th, td')]
        .filter(cell => {
          const range = document.createRange();
          range.selectNodeContents(cell);
          return [...range.getClientRects()].some(rect =>
            rect.left < content.left - 1 || rect.right > content.right + 1 ||
            rect.top < content.top - 1 || rect.bottom > content.bottom + 1);
        }).map(cell => cell.textContent);
    });
    assert.deepEqual(clipped, [], 'Labels must fit inside the scrollable content');
    assert.equal(await scroller.evaluate(el => el.tabIndex), 0);
    await scroller.scrollIntoViewIfNeeded();
    await scroller.focus();
    await page.waitForFunction(el => el === document.activeElement && el.scrollWidth > el.clientWidth,
      await scroller.elementHandle());
    // WebKit can coalesce a zero-duration press while focus scrolls the page.
    await page.keyboard.press('ArrowRight', { delay: 100 });
    await page.waitForFunction(el => el.scrollLeft > 0, await scroller.elementHandle());
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.evaluate(() => { document.documentElement.style.fontSize = '100%'; });
    await page.waitForFunction(() => {
      const areas = [...document.querySelectorAll('.mw-map-window, .mw-table')];
      return areas.length && areas.every(el => el.scrollWidth <= el.clientWidth && el.tabIndex === -1);
    });
    await page.setViewportSize({ width: 320, height: 800 });
  }
  await page.goto(base + '/data-import', { waitUntil: 'networkidle' });
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  const alias = page.locator('table').getByText('ingredient_cost', { exact: true });
  assert.ok(await alias.evaluate(async el => {
    await document.fonts.ready;
    const table = el.closest('table').getBoundingClientRect();
    return el.getBoundingClientRect().right <= table.right + 1;
  }), 'The final import alias is fully inside the table');
  const missing = await page.goto(base + '/missing-guide-for-smoke-test', { waitUntil: 'networkidle' });
  assert.equal(missing.status(), 404);
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await page.getByRole('button', { name: 'Search the guides' }).waitFor();
  await checkGuideControls(page, 320);
}

async function check(browser, base, width) {
  const page = await browser.newPage({
    viewport: { width, height: width === 390 ? 850 : 900 },
    reducedMotion: width <= 390 ? 'reduce' : 'no-preference',
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && /hydrat|React error #41[89]|server rendered HTML/i.test(message.text())) {
      errors.push(message.text());
    }
  });
  await page.route('**/*', route =>
    new URL(route.request().url()).origin === base ? route.continue() : route.abort());
  page.setDefaultTimeout(12000);
  try {
    await page.goto(base + '/', { waitUntil: 'networkidle' });
    await checkPageURL(page, '/menuwright');
    if (width === 390) {
      // Firefox retained the narrow title column when text grew during a resize.
      for (const [size, scale] of [[1024, 150], [1360, 200]]) {
        await page.setViewportSize({ width: size, height: 850 });
        await page.evaluate(s => { document.documentElement.style.fontSize = s + '%'; }, scale);
        await checkProductName(page.locator('.mw-home-intro h1'));
      }
      await page.setViewportSize({ width, height: 900 });
    }
    for (const route of ['/csv-import', '/menuwright/csv-import', '/getting-started', '/faq']) {
      const response = await page.goto(base + route, { waitUntil: 'networkidle' });
      assert.equal(response.status(), 200, route);
      assert.equal(await page.evaluate(() =>
        document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, route);
      const article = page.locator('article');
      // The prose can link to the same guide, so look only in the "Keep reading" list.
      const nextPage = href => page.locator('section[aria-labelledby="related-guides-title"] a[href="' + href + '"]');
      const canonical = '/menuwright/' + route.split('/').at(-1);
      await checkPageURL(page, canonical);
      if (width >= 1280) {
        await page.locator('aside a[data-active="true"][href="' + canonical + '"]').first().waitFor();
      }
      if (route.endsWith('csv-import')) {
        assert.match(await article.innerText(), /Skipped rows/);
        const next = nextPage('/menuwright/data-import');
        await next.click();
        await page.waitForURL('**/menuwright/data-import');
        await page.getByRole('heading', { name: 'Data import and menu items' }).first().waitFor();
        await checkPageURL(page, '/menuwright/data-import');
        await page.goBack();
        await page.waitForURL(base + route);
        await next.waitFor();
        await checkPageURL(page, canonical);
      }
      if (route === '/faq') {
        await nextPage('/menuwright/changelog').waitFor();
        await checkGuideControls(page, width);
        if (width === 320 || width === 768) await checkEnlargedGuide(page, width);
      }
      assert.deepEqual(errors, [], route);
    }
    if (width === 320) await checkNarrowContent(page, base);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function main() {
  const port = Number(process.env.PORT || '3000');
  assert.ok(Number.isInteger(port) && port > 0 && port <= 65535);
  for (const engine of [chromium, firefox, webkit]) {
    const browser = await engine.launch(engine === chromium && process.env.CHROME_CHANNEL
      ? { channel: process.env.CHROME_CHANNEL } : {});
    try {
      for (const width of [320, 390, 768, 1280]) {
        await check(browser, new URL('http://127.0.0.1:' + port).origin, width);
        console.log(engine.name(), width, 'passed');
      }
    } finally {
      await browser.close();
    }
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
