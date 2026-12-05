import { test } from 'node:test';
import assert from 'node:assert/strict';
import { budgetText, formatVnd, nonSearchReply, searchReply } from '../src/chat/reply.js';
import { respond } from '../src/chat/index.js';

const product = (slug, price) => ({
  slug,
  name: `Laptop ${slug}`,
  brand: 'ASUS',
  minPrice: price,
  maxPrice: price,
  inStock: true,
  shortDescription: 'CPU: Core i7.\nRAM: 16GB.\nGPU: RTX 4060.',
});

test('money formatting', () => {
  assert.equal(formatVnd(25_990_000), '25.990.000đ');
  assert.equal(budgetText({ maxPrice: 30_000_000 }), 'dưới 30 triệu');
});

test('search reply lists real products with price and specs', () => {
  const intent = {
    category: 'laptop',
    useCase: 'chơi game',
    tag: 'gaming',
    maxPrice: 30_000_000,
    keywords: [],
  };
  const text = searchReply(intent, {
    products: [product('a', 25_990_000), product('b', 28_000_000)],
    total: 2,
  });
  assert.match(text, /Mình tìm thấy 2 laptop/);
  assert.match(text, /Laptop a: 25\.990\.000đ/);
  assert.match(text, /CPU: Core i7/);
});

test('relaxed search says it is the closest match', () => {
  const text = searchReply(
    { category: 'laptop', maxPrice: 5_000_000, keywords: [] },
    { products: [product('a', 9_000_000)], total: 1, relaxed: ['budget'] },
  );
  assert.match(text, /chưa có mẫu khớp hoàn toàn/);
});

test('empty result and small talk', () => {
  assert.match(searchReply({ category: 'gpu', keywords: [] }, { products: [], total: 0 }), /chưa có/);
  assert.match(nonSearchReply({ smalltalk: 'greeting' }), /^Chào bạn/);
  assert.match(nonSearchReply({ outOfScope: true }), /chỉ kinh doanh máy tính/);
});

test('respond without Gemini uses the templates and returns found slugs', async () => {
  const r = await respond({
    messages: [{ role: 'user', content: 'laptop gaming' }],
    intent: { category: 'laptop', keywords: [] },
    search: true,
    products: [product('a', 20_000_000), product('b', 21_000_000)],
    total: 2,
  });
  assert.equal(r.source, 'local');
  assert.deepEqual(r.slugs, ['a', 'b']);
});
