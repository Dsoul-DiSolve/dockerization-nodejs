import { CATEGORIES, SLUGS } from '../categories.js';
import { generateJson, geminiAvailable } from '../gemini.js';
import { isSearchable, parseIntent } from './intent.js';
import { formatVnd, highlight, nonSearchReply, searchReply } from './reply.js';

// Shop assistant, two steps per turn (the api runs the catalogue search in between):
//   1. understand(messages)  -> search intent (category, budget, use case, brand…)
//   2. respond(...)          -> reply text + which of the found products to show
// Gemini handles both steps when a key is configured; otherwise rules + templates do.
// Either way the products come from the real catalogue, never from the model.

const SORTS = ['price-asc', 'price-desc', 'top-rated', 'best-selling'];

const transcript = (messages) =>
  messages
    .slice(-10)
    .map((m) => `${m.role === 'user' ? 'Khách' : 'Trợ lý'}: ${m.content}`)
    .join('\n');

const INTENT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    smalltalk: { type: 'STRING', enum: ['greeting', 'thanks', 'help', 'none'] },
    outOfScope: { type: 'BOOLEAN' },
    category: { type: 'STRING', enum: SLUGS, nullable: true },
    useCase: { type: 'STRING', nullable: true },
    brand: { type: 'STRING', nullable: true },
    keywords: { type: 'ARRAY', items: { type: 'STRING' } },
    sort: { type: 'STRING', enum: SORTS, nullable: true },
    minPrice: { type: 'NUMBER', nullable: true },
    maxPrice: { type: 'NUMBER', nullable: true },
  },
  required: ['smalltalk', 'outOfScope', 'category', 'keywords'],
};

async function geminiIntent(messages, rules) {
  const r = await generateJson({
    system:
      'You extract product-search filters from a Vietnamese conversation with the assistant of "Circuit", a shop ' +
      'that sells ONLY computers and components. Categories (slug: name): ' +
      CATEGORIES.map((c) => `${c.slug}: ${c.name}`).join('; ') +
      '. Use the latest customer message, keeping context (category, budget) from earlier turns when the customer ' +
      'refers back to it. Prices are in VND ("30 triệu" = 30000000, "15tr" = 15000000, "500k" = 500000). ' +
      '"khoảng/tầm X" means roughly 0.8X to 1.15X. useCase is a short Vietnamese phrase (e.g. "chơi game", ' +
      '"văn phòng", "đồ họa") or null. keywords are specific model/spec terms only (e.g. "RTX 4060", "32GB", ' +
      '"144Hz"), never generic words. outOfScope is true when asking for things the shop does not sell ' +
      '(phones, TVs…). smalltalk is "none" when the customer asks about products.',
    parts: [{ text: transcript(messages) }],
    schema: INTENT_SCHEMA,
  });
  const category = SLUGS.includes(r.category) ? r.category : null;
  const num = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v)) : null);
  return {
    smalltalk: ['greeting', 'thanks', 'help'].includes(r.smalltalk) ? r.smalltalk : null,
    outOfScope: Boolean(r.outOfScope) && !category,
    category,
    useCase: r.useCase || null,
    // Catalogue tags are shop-specific; reuse the rule-based tag when both agree on the category.
    tag: rules.category === category ? rules.tag : null,
    brand: r.brand || null,
    keywords: (Array.isArray(r.keywords) ? r.keywords : []).map(String).slice(0, 3),
    sort: SORTS.includes(r.sort) ? r.sort : null,
    minPrice: num(r.minPrice),
    maxPrice: num(r.maxPrice),
  };
}

/** Step 1: what is the customer looking for? */
export async function understand(messages) {
  const rules = parseIntent(messages);
  let intent = rules;
  let source = 'local';
  if (geminiAvailable()) {
    try {
      intent = await geminiIntent(messages, rules);
      source = 'gemini';
    } catch (err) {
      console.warn('[ai] gemini intent failed, using rules:', err.message);
    }
  }
  const search = !intent.smalltalk && !intent.outOfScope && isSearchable(intent);
  return { intent, search, source };
}

const REPLY_SCHEMA = {
  type: 'OBJECT',
  properties: {
    reply: { type: 'STRING' },
    slugs: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['reply', 'slugs'],
};

async function geminiReply({ messages, products, relaxed }) {
  const catalogue = products.map((p) => ({
    slug: p.slug,
    name: p.name,
    brand: p.brand,
    price: p.minPrice !== p.maxPrice ? `từ ${formatVnd(p.minPrice)}` : formatVnd(p.minPrice),
    inStock: p.inStock !== false,
    rating: p.ratingCount ? `${p.avgRating}/5 (${p.ratingCount})` : null,
    specs: highlight(p),
  }));
  const r = await generateJson({
    system:
      'Bạn là trợ lý bán hàng của Circuit, cửa hàng chỉ bán máy tính và linh kiện máy tính. Trả lời bằng tiếng Việt, ' +
      'thân thiện, ngắn gọn (tối đa khoảng 120 từ), không dùng markdown. CHỈ được giới thiệu sản phẩm có trong danh ' +
      'sách PRODUCTS (đúng tên và giá), tuyệt đối không bịa sản phẩm, giá hay khuyến mãi. Nếu PRODUCTS rỗng thì nói ' +
      'shop chưa có mẫu phù hợp và gợi ý khách đổi tiêu chí. Nếu RELAXED không rỗng, nói rõ đây là lựa chọn gần ' +
      'nhất vì không có mẫu khớp hoàn toàn. Với câu chào/cảm ơn/hỏi ngoài phạm vi thì trả lời lịch sự và mời khách ' +
      'nêu nhu cầu. Trả về JSON {"reply": "...", "slugs": [tối đa 4 slug trong PRODUCTS, theo thứ tự nên xem]}.',
    parts: [
      {
        text:
          `HỘI THOẠI:\n${transcript(messages)}\n\nPRODUCTS:\n${JSON.stringify(catalogue)}\n\n` +
          `RELAXED: ${JSON.stringify(relaxed)}`,
      },
    ],
    schema: REPLY_SCHEMA,
  });
  const known = new Set(products.map((p) => p.slug));
  const reply = String(r.reply || '').trim();
  if (!reply) throw new Error('empty reply');
  return { reply, slugs: (r.slugs || []).filter((s) => known.has(s)).slice(0, 4) };
}

/**
 * Step 2: write the answer.
 * @param {object} o  { messages, intent, search, products, total, relaxed }
 */
export async function respond({ messages, intent, search, products = [], total = 0, relaxed = [] }) {
  if (geminiAvailable()) {
    try {
      const r = await geminiReply({ messages, products: search ? products : [], relaxed });
      return { ...r, source: 'gemini' };
    } catch (err) {
      console.warn('[ai] gemini reply failed, using template:', err.message);
    }
  }
  if (!search) return { reply: nonSearchReply(intent), slugs: [], source: 'local' };
  return {
    reply: searchReply(intent, { products, total, relaxed }),
    slugs: products.slice(0, 4).map((p) => p.slug),
    source: 'local',
  };
}
