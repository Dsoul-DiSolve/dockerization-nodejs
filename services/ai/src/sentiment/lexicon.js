import { escapeRegex } from '../text.js';

// Small hand-written Vietnamese opinion lexicon for product reviews. Used to nudge the
// multilingual model on shop-specific wording, and alone if the model cannot load.
// Matching is done on lower-cased text WITH diacritics: stripping them makes words collide
// (e.g. "tệ" bad vs. "thực tế" reality).
const POSITIVE = [
  'tốt',
  'rất tốt',
  'tuyệt',
  'tuyệt vời',
  'xuất sắc',
  'hài lòng',
  'ưng',
  'ưng ý',
  'đáng tiền',
  'đáng mua',
  'mượt',
  'chạy mát',
  'mát mẻ',
  'êm',
  'đẹp',
  'sắc nét',
  'chính hãng',
  'nhiệt tình',
  'chu đáo',
  'ổn',
  'ổn định',
  'ok',
  'thích',
  'xịn',
  'ngon',
  'bền',
  'vượt mong đợi',
  'giao hàng nhanh',
  'giao nhanh',
  'đóng gói cẩn thận',
  'khuyên mua',
  'nên mua',
  'recommend',
  'hoàn hảo',
  'cảm ơn shop',
  'giá tốt',
  'giá hợp lý',
  'đúng mô tả',
  'chất lượng cao',
  '5 sao',
  'yên tâm',
];
const NEGATIVE = [
  'tệ',
  'dở',
  'kém',
  'lỗi',
  'hỏng',
  'hư',
  'chậm',
  'nóng',
  'ồn',
  'kêu to',
  'thất vọng',
  'đắt',
  'không đáng',
  'móp',
  'vỡ',
  'trầy',
  'xước',
  'đổi trả',
  'hoàn tiền',
  'lừa',
  'hàng giả',
  'fake',
  'tụt nhanh',
  'đừng mua',
  'không nên mua',
  'bực',
  'chán',
  'rè',
  'chết điểm',
  'sọc',
  'treo máy',
  'giật',
  'lag',
  'nóng máy',
  'phí tiền',
  'tốn tiền',
  'tồi',
  'kém chất lượng',
  'không hài lòng',
  'không như quảng cáo',
  '1 sao',
  'thiếu',
  'sai hàng',
  'không hoạt động',
  'không lên',
];
const NEGATORS = ['không', 'chẳng', 'chả', 'chưa', 'đâu có', 'không hề'];

const BOUNDARY = '[^\\p{L}\\p{N}]';
const rx = (phrase) => new RegExp(`(^|${BOUNDARY})(${escapeRegex(phrase)})(?=$|${BOUNDARY})`, 'giu');

// Longer phrases first so "không hài lòng" wins over "hài lòng".
const ENTRIES = [...POSITIVE.map((p) => ({ p, w: 1 })), ...NEGATIVE.map((p) => ({ p, w: -1 }))].sort(
  (a, b) => b.p.length - a.p.length,
);

function negated(text, index) {
  const before = text.slice(Math.max(0, index - 14), index).trim();
  return NEGATORS.some((n) => before.endsWith(n));
}

/** Returns { score, hits } — score > 0 leans positive, < 0 negative. */
export function lexiconScore(input) {
  let text = String(input || '')
    .normalize('NFC')
    .toLowerCase();
  let score = 0;
  const hits = [];
  for (const { p, w } of ENTRIES) {
    text = text.replace(rx(p), (match, pre, word, offset) => {
      const start = offset + pre.length;
      const sign = negated(text, start) ? -w : w;
      score += sign;
      hits.push(sign > 0 ? `+${word}` : `-${word}`);
      return pre + ' '.repeat(word.length); // consume so shorter phrases don't double count
    });
  }
  return { score, hits };
}

/** Lexicon-only classification (fallback when the model is unavailable). */
export function lexiconSentiment(text) {
  const { score } = lexiconScore(text);
  if (score === 0) return { label: 'neutral', score: 0.5 };
  return { label: score > 0 ? 'positive' : 'negative', score: Math.min(0.5 + 0.15 * Math.abs(score), 0.9) };
}
