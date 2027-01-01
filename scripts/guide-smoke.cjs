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

async function check(browser, base, width) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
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
      }
      assert.deepEqual(errors, [], route);
    }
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
