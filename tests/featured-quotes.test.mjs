import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { featuredQuoteForDay, featuredQuotes, featuredQuoteById, quoteHref, resolveFeaturedRoute } from '../src/featured-quotes.mjs';

const routeFor = path => path.slice(2).split('/');

test('21 daily quotes and one separate institutional appendix', () => {
  const counts = Object.fromEntries(['cubing', 'sport', 'wisdom', 'extra'].map(category => [category, featuredQuotes.filter(q => q.category === category).length]));
  assert.deepEqual(counts, { cubing: 9, sport: 6, wisdom: 6, extra: 1 });
  assert.equal(new Set(featuredQuotes.map(q => q.id)).size, featuredQuotes.length);
  assert.equal(featuredQuoteById('zhuangzi-cook-ding').author, '庖丁');
});

test('every entry has 3 distinct direct pages, a named speaker, context and source', () => {
  const paths = new Set();
  for (const quote of featuredQuotes) {
    assert.ok(quote.lines.length >= 2 && quote.lines.length <= 3);
    for (const key of ['english', 'author', 'role', 'bio', 'origin', 'meaning', 'sourceLabel']) assert.ok(quote[key]?.trim(), `${quote.id}: missing ${key}`);
    assert.equal(new URL(quote.sourceUrl).protocol, 'https:');
    for (const page of ['', 'person', 'meaning']) {
      const path = quoteHref(quote, page);
      paths.add(path);
      assert.deepEqual(resolveFeaturedRoute(routeFor(path)), { page: page || 'cover', quote });
    }
  }
  assert.equal(paths.size, 66);
  assert.deepEqual(resolveFeaturedRoute(['quotes']), { page: 'library' });
  assert.deepEqual(resolveFeaturedRoute(['quotes', 'daily']), { page: 'daily' });
  assert.equal(resolveFeaturedRoute([]), null);
  for (const route of [['quotes', 'unknown'], ['quotes', 'du-yusheng', 'bad'], ['quotes', 'du-yusheng', 'cover'], ['quotes', 'du-yusheng', 'person', 'more']]) assert.deepEqual(resolveFeaturedRoute(route), { page: 'missing' });
  assert.equal(resolveFeaturedRoute(['formulas']), null);
});

test('daily rotation follows Shanghai midnight, stays stable within a day, and skips the appendix', () => {
  const instant = ms => new Date(ms);
  assert.equal(featuredQuoteForDay(instant('2026-11-28T15:59:59.999Z')).id, 'richard-feynman');
  assert.equal(featuredQuoteForDay(instant('2026-11-28T16:00:00.000Z')).id, 'du-yusheng');
  assert.equal(featuredQuoteForDay(instant('2026-11-29T15:59:59.999Z')).id, 'du-yusheng');
  assert.equal(featuredQuoteForDay(instant('2026-11-29T16:00:00.000Z')).id, 'max-park');
  const anchor = Date.parse('2026-11-28T16:00:00.000Z');
  const items = Array.from({ length: 21 }, (_, i) => featuredQuoteForDay(new Date(anchor + i * 86400000)));
  assert.equal(new Set(items).size, 21);
  assert.ok(items.every(q => q.category !== 'extra'));
  assert.equal(featuredQuoteForDay(new Date(anchor + 21 * 86400000)), items[0]);
});
