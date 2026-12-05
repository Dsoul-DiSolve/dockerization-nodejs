import Category from '../../models/Category.js';
import Product from '../../models/Product.js';
import { escapeRegex } from '../../lib/util.js';
import { listProducts } from '../catalog/catalog.service.js';
import * as ai from './ai.client.js';

// Bridges ai-service and the catalogue. The model only *understands* the request; products
// always come from the shop's own search (Elasticsearch / MongoDB), so the assistant can never
// recommend something the shop does not sell or quote a wrong price.

/** Canonical brand name as stored in the catalogue (case-insensitive), or null if unknown. */
async function resolveBrand(brand, categorySlug) {
  if (!brand) return null;
  const filter = { isActive: true, brand: new RegExp(`^${escapeRegex(brand.trim())}$`, 'i') };
  if (categorySlug) {
    const cat = await Category.findOne({ slug: categorySlug }).select('_id').lean();
    if (cat) filter.category = cat._id;
  }
  const hit = await Product.findOne(filter).select('brand').lean();
  return hit?.brand || null;
}

/**
 * Search with a relaxation ladder: if nothing matches every criterion, loosen the least important
 * ones in order until something does, and report which were loosened. Steps:
 *   widen    budget ±30%            tag       drop the use-case tag
 *   keyword  keep only the main one  keywords  drop model/spec keywords
 *   brand    drop the brand          budget    drop the budget (cheapest first if there was a max)
 * @param {object} c  { category, tag, brand, keywords[], minPrice, maxPrice, sort }
 * @param {string[]} order  step names, in order
 */
async function relaxedSearch(c, order, limit) {
  const kw = c.keywords || [];
  const hasBudget = Boolean(c.minPrice || c.maxPrice);
  const applies = {
    widen: hasBudget,
    tag: Boolean(c.tag),
    keyword: kw.length > 1,
    keywords: kw.length > 0,
    brand: Boolean(c.brand),
    budget: hasBudget,
  };
  const done = [];
  let result;
  for (const step of [null, ...order.filter((s) => applies[s])]) {
    if (step) done.push(step);
    const off = new Set(done);
    const words = off.has('keywords') ? [] : off.has('keyword') ? kw.slice(0, 1) : kw;
    const q = words.join(' ').trim();
    const widen = off.has('widen');
    const budgetOff = off.has('budget');
    result = await listProducts({
      page: 1,
      limit,
      category: c.category || undefined,
      tag: off.has('tag') ? undefined : c.tag || undefined,
      brand: off.has('brand') || !c.brand ? [] : [c.brand],
      minPrice: budgetOff || !c.minPrice ? undefined : Math.round(c.minPrice * (widen ? 0.7 : 1)),
      maxPrice: budgetOff || !c.maxPrice ? undefined : Math.round(c.maxPrice * (widen ? 1.3 : 1)),
      q: q || undefined,
      sort: budgetOff && c.maxPrice ? 'price-asc' : c.sort || (q ? 'relevance' : 'best-selling'),
    });
    if (result.items.length) break;
  }
  // Report what was given up, in the reply's vocabulary ("keyword" is a partial "keywords";
  // "widen" is implied once the budget is dropped entirely).
  const relaxed = [...new Set(done.map((s) => (s === 'keyword' ? 'keywords' : s)))].filter(
    (s) => !(s === 'widen' && done.includes('budget')),
  );
  return { items: result.items, total: result.total, relaxed: result.items.length ? relaxed : [] };
}

const MAX_CARDS = 4;

/** One chatbot turn: understand -> search the catalogue -> write the reply. */
export async function chat(messages) {
  const { intent, search, source: intentSource } = await ai.chatIntent(messages);
  let found = { items: [], total: 0, relaxed: [] };
  if (search) {
    const brand = await resolveBrand(intent.brand, intent.category);
    const criteria = { ...intent, brand };
    found = await relaxedSearch(criteria, ['widen', 'tag', 'keyword', 'keywords', 'brand', 'budget'], 8);
    if (intent.brand && !brand) found.relaxed = ['brand', ...found.relaxed.filter((r) => r !== 'brand')];
  }
  const reply = await ai.chatReply({
    messages,
    intent,
    search,
    products: found.items,
    total: found.total,
    relaxed: found.relaxed,
  });
  const bySlug = new Map(found.items.map((p) => [p.slug, p]));
  const products = (reply.slugs || [])
    .map((s) => bySlug.get(s))
    .filter(Boolean)
    .slice(0, MAX_CARDS);
  return {
    content: reply.reply,
    products,
    engine: reply.source === 'gemini' || intentSource === 'gemini' ? 'gemini' : 'local',
  };
}

/** Image search: recognise the product in the photo, then list matching catalogue products. */
export async function imageSearch(buffer, mimeType, limit = 12) {
  const detected = await ai.classifyImage(buffer, mimeType);
  if (!detected.recognized) return { detected, items: [], total: 0, relaxed: [] };
  const brand = await resolveBrand(detected.brand, detected.category);
  const keywords = detected.model ? [detected.model] : [];
  const found = await relaxedSearch(
    { category: detected.category, brand, keywords, sort: 'best-selling' },
    ['keywords', 'brand'],
    limit,
  );
  return { detected, ...found };
}

export const status = () => ai.aiStatus();
