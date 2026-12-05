import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lexiconScore, lexiconSentiment } from '../src/sentiment/lexicon.js';
import { combine } from '../src/sentiment/index.js';

test('lexicon reads Vietnamese opinions', () => {
  assert.equal(lexiconSentiment('Máy chạy mượt, rất hài lòng, đáng tiền').label, 'positive');
  assert.equal(lexiconSentiment('Hàng lỗi, giao chậm, thất vọng').label, 'negative');
  assert.equal(lexiconSentiment('Đã nhận hàng').label, 'neutral');
});

test('negation flips polarity and longer phrases win', () => {
  assert.ok(lexiconScore('không hài lòng').score < 0);
  assert.ok(lexiconScore('không tệ chút nào').score > 0);
  assert.equal(lexiconScore('không hài lòng').hits.length, 1);
});

test('diacritics are kept so words do not collide', () => {
  // "thực tế" (reality) must not match "tệ" (bad)
  assert.equal(lexiconScore('hiệu năng thực tế').score, 0);
});

test('combine nudges the model with lexicon evidence', () => {
  const probs = { positive: 0.4, neutral: 0.45, negative: 0.15 };
  assert.equal(combine(probs, 0).label, 'neutral');
  assert.equal(combine(probs, 2).label, 'positive');
});
