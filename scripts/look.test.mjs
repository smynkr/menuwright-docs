import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { FORK_PATH } from '../lib/brand.ts';
import { readingMinutes } from '../lib/reading-time.ts';
import { averageMargin, popularShare, sampleDishes } from '../lib/sample-dishes.ts';

const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('the dish map sorts the sample menu the way menuwright.com does', () => {
  const count = (group) => sampleDishes.filter((dish) => dish.group === group).length;
  assert.deepEqual([count('star'), count('gem'), count('crowd'), count('leftover')], [3, 3, 5, 1]);
  assert.equal(popularShare, 0.06);
  assert.equal(averageMargin, 10.38);
});

test('the menu matrix guide states the cutoffs the map draws', () => {
  const cutoffs = `${popularShare * 100}% of items sold and $${averageMargin.toFixed(2)} left per order`;
  assert.ok(read('menuwright/menu-matrix.mdx').includes(cutoffs), cutoffs);
});

test('reading time counts words, not markup or link targets, and is never zero', () => {
  assert.equal(readingMinutes(''), 1);
  assert.equal(readingMinutes('word '.repeat(660)), 3);
  assert.equal(readingMinutes('<Card href="/a-long-address" /> | --- | '.repeat(500)), 1);
  assert.equal(readingMinutes('[word](https://example.com/one/two) '.repeat(660)), 3);
});

test('every icon carries the current fork', () => {
  for (const icon of ['app/icon.svg', 'public/favicon.svg', 'public/logo.svg']) {
    assert.ok(read(icon).includes(FORK_PATH), icon);
  }
});
