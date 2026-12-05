import { RawImage } from '@huggingface/transformers';
import { CATEGORIES, SLUGS, categoryName } from '../categories.js';
import { loadClip } from '../models.js';
import { generateJson, geminiAvailable } from '../gemini.js';

// "Not a computer product" classes so a selfie or a cat photo is not forced into a category.
const OTHER_PROMPTS = [
  'a photo of a person',
  'a photo of an animal',
  'a photo of food',
  'a photo of a car',
  'a photo of a building or landscape',
  'a photo of a smartphone',
  'a photo of furniture',
];

const norm = (v) => {
  const n = Math.hypot(...v) || 1;
  return v.map((x) => x / n);
};
const mean = (rows) => norm(rows[0].map((_, i) => rows.reduce((s, r) => s + r[i], 0) / rows.length));
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);

let classes; // [{ slug, embedding }] — text side computed once

async function classEmbeddings(clip) {
  if (classes) return classes;
  const embed = async (prompts) => {
    const { text_embeds } = await clip.text(clip.tokenizer(prompts, { padding: true, truncation: true }));
    return text_embeds.tolist().map(norm);
  };
  const out = [];
  // Prompt ensemble: average several phrasings per category (more robust than one label).
  for (const c of CATEGORIES) out.push({ slug: c.slug, embedding: mean(await embed(c.prompts)) });
  for (const row of await embed(OTHER_PROMPTS)) out.push({ slug: null, embedding: row });
  classes = out;
  return classes;
}

async function local(buffer, mimeType) {
  const clip = await loadClip();
  const cls = await classEmbeddings(clip);
  const image = await RawImage.fromBlob(new Blob([buffer], { type: mimeType }));
  const { image_embeds } = await clip.vision(await clip.processor(image));
  const e = norm(image_embeds.tolist()[0]);
  const logits = cls.map((c) => 100 * dot(c.embedding, e)); // CLIP logit scale
  const max = Math.max(...logits);
  const exp = logits.map((l) => Math.exp(l - max));
  const sum = exp.reduce((a, b) => a + b, 0);

  const other = cls.reduce((s, c, i) => (c.slug ? s : s + exp[i] / sum), 0);
  const ranked = cls
    .map((c, i) => ({ slug: c.slug, confidence: exp[i] / sum }))
    .filter((c) => c.slug)
    .sort((a, b) => b.confidence - a.confidence);
  const top = ranked[0];
  const recognized = other < 0.5 && top.confidence >= 0.2;
  return {
    recognized,
    category: recognized ? top.slug : null,
    confidence: Math.round(top.confidence * 100) / 100,
    alternatives: ranked.slice(recognized ? 1 : 0, 3).map((a) => ({
      slug: a.slug,
      name: categoryName(a.slug),
      confidence: Math.round(a.confidence * 100) / 100,
    })),
    brand: null,
    model: null,
    keywords: [],
    source: 'local',
  };
}

const GEMINI_SCHEMA = {
  type: 'OBJECT',
  properties: {
    isComputerProduct: { type: 'BOOLEAN' },
    category: { type: 'STRING', enum: SLUGS, nullable: true },
    brand: { type: 'STRING', nullable: true },
    model: { type: 'STRING', nullable: true },
    keywords: { type: 'ARRAY', items: { type: 'STRING' } },
    confidence: { type: 'NUMBER' },
  },
  required: ['isComputerProduct', 'category', 'keywords', 'confidence'],
};

async function gemini(buffer, mimeType) {
  const r = await generateJson({
    system:
      'You identify computer products in photos for an online shop that sells only these categories: ' +
      CATEGORIES.map((c) => `${c.slug} (${c.name})`).join(', ') +
      '. Return JSON: isComputerProduct, category (one of the slugs or null), brand (e.g. "ASUS") or null, ' +
      'model (e.g. "RTX 4070") or null if unreadable, keywords (2-4 short search terms such as brand, ' +
      'chipset or capacity — never generic words), confidence 0-1. Read printed text and logos when visible.',
    parts: [
      { inlineData: { mimeType, data: buffer.toString('base64') } },
      { text: 'What computer product is this?' },
    ],
    schema: GEMINI_SCHEMA,
  });
  const recognized = Boolean(r.isComputerProduct && SLUGS.includes(r.category));
  return {
    recognized,
    category: recognized ? r.category : null,
    confidence: Math.round(Math.min(Math.max(Number(r.confidence) || 0.7, 0), 1) * 100) / 100,
    alternatives: [],
    brand: r.brand || null,
    model: r.model || null,
    keywords: (Array.isArray(r.keywords) ? r.keywords : []).map(String).slice(0, 4),
    source: 'gemini',
  };
}

/** Identify the product category (and, with Gemini, brand/model) in an uploaded photo. */
export async function classifyImage(buffer, mimeType) {
  if (geminiAvailable()) {
    try {
      return await gemini(buffer, mimeType);
    } catch (err) {
      console.warn('[ai] gemini vision failed, using local CLIP:', err.message);
    }
  }
  return local(buffer, mimeType);
}
