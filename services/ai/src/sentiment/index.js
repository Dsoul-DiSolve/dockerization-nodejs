import { loadSentiment } from '../models.js';
import { generateJson, geminiAvailable } from '../gemini.js';
import { lexiconScore, lexiconSentiment } from './lexicon.js';

export const LABELS = ['positive', 'neutral', 'negative'];

/** Blend the model's probabilities with the lexicon evidence, then pick the top label. */
export function combine(probs, lexScore) {
  const p = { positive: 0, neutral: 0, negative: 0, ...probs };
  const nudge = 0.12 * Math.min(Math.abs(lexScore), 3);
  if (lexScore > 0) p.positive += nudge;
  if (lexScore < 0) p.negative += nudge;
  const total = p.positive + p.neutral + p.negative;
  const label = LABELS.reduce((best, l) => (p[l] > p[best] ? l : best), 'neutral');
  return { label, score: Math.round((p[label] / total) * 100) / 100 };
}

async function local(text) {
  const clf = await loadSentiment();
  const out = await clf(text.slice(0, 1000), { top_k: 3 });
  const probs = Object.fromEntries(out.map((o) => [o.label.toLowerCase(), o.score]));
  return { ...combine(probs, lexiconScore(text).score), source: 'local' };
}

const GEMINI_SCHEMA = {
  type: 'OBJECT',
  properties: {
    label: { type: 'STRING', enum: LABELS },
    score: { type: 'NUMBER' },
  },
  required: ['label', 'score'],
};

async function gemini(text) {
  const r = await generateJson({
    system:
      'You classify the sentiment of Vietnamese customer reviews of computer products for an online shop. ' +
      'Judge the text only (not a star rating). Mixed praise and complaints with no clear lean is "neutral". ' +
      'Return JSON {"label": "positive"|"neutral"|"negative", "score": confidence between 0 and 1}.',
    parts: [{ text: text.slice(0, 2000) }],
    schema: GEMINI_SCHEMA,
  });
  if (!LABELS.includes(r.label)) throw new Error(`unexpected label ${r.label}`);
  const score = Math.min(Math.max(Number(r.score) || 0.5, 0), 1);
  return { label: r.label, score: Math.round(score * 100) / 100, source: 'gemini' };
}

/**
 * Sentiment of one review: Gemini if configured, else the local model, else the lexicon.
 * `preferLocal` skips Gemini (bulk backfill of old reviews must not burn the free quota).
 */
export async function analyzeSentiment(text, { preferLocal = false } = {}) {
  const clean = String(text || '').trim();
  if (!clean) return { label: 'neutral', score: 0.5, source: 'lexicon' };
  if (!preferLocal && geminiAvailable()) {
    try {
      return await gemini(clean);
    } catch (err) {
      console.warn('[ai] gemini sentiment failed, using local model:', err.message);
    }
  }
  try {
    return await local(clean);
  } catch {
    return { ...lexiconSentiment(clean), source: 'lexicon' };
  }
}
