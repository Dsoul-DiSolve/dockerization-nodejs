import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isSearchable, parseIntent, parseMessage } from '../src/chat/intent.js';

const user = (content) => ({ role: 'user', content });

test('category, use case and max budget', () => {
  const i = parseMessage('Laptop gaming dưới 30 triệu');
  assert.equal(i.category, 'laptop');
  assert.equal(i.tag, 'gaming');
  assert.equal(i.maxPrice, 30_000_000);
  assert.ok(isSearchable(i));
});

test('budget formats', () => {
  assert.equal(parseMessage('màn hình dưới 5tr').maxPrice, 5_000_000);
  assert.equal(parseMessage('ssd dưới 500k').maxPrice, 500_000);
  assert.equal(parseMessage('cpu dưới 10.000.000đ').maxPrice, 10_000_000);
  const range = parseMessage('vga từ 10 đến 15 triệu');
  assert.equal(range.minPrice, 10_000_000);
  assert.equal(range.maxPrice, 15_000_000);
  const about = parseMessage('pc khoảng 20 triệu');
  assert.ok(about.minPrice < 20_000_000 && about.maxPrice > 20_000_000);
});

test('keywords and brands', () => {
  const i = parseMessage('có card RTX 4060 của asus không');
  assert.equal(i.category, 'gpu');
  assert.ok(i.keywords.some((k) => /4060/.test(k)));
  assert.equal(i.brand, 'ASUS');
});

test('smalltalk and out of scope', () => {
  assert.equal(parseMessage('xin chào').smalltalk, 'greeting');
  assert.equal(parseMessage('cảm ơn shop').smalltalk, 'thanks');
  assert.ok(parseMessage('bán điện thoại iphone không').outOfScope);
});

test('follow-up turns inherit category and budget', () => {
  const i = parseIntent([
    user('mình cần laptop gaming'),
    { role: 'assistant', content: '...' },
    user('tầm 25 triệu thôi'),
  ]);
  assert.equal(i.category, 'laptop');
  assert.ok(i.maxPrice >= 25_000_000);
});
