import mongoose from 'mongoose';
import Review from '../models/Review.js';
import { publish } from './broker.js';
import { emitToProduct } from '../socket.js';

const LABELS = new Set(['positive', 'neutral', 'negative']);

/** review.sentiment_analyzed (from ai-service): store the label and push it to open product pages. */
export async function saveSentiment({ data }) {
  if (!data || !mongoose.isValidObjectId(data.id) || !LABELS.has(data.label)) return;
  const sentiment = {
    label: data.label,
    score: Math.min(Math.max(Number(data.score) || 0, 0), 1),
    source: ['gemini', 'local', 'lexicon'].includes(data.source) ? data.source : 'local',
    analyzedAt: new Date(),
  };
  const review = await Review.findByIdAndUpdate(data.id, { sentiment }, { new: true })
    .select('product')
    .lean();
  if (review) {
    emitToProduct(String(review.product), 'review:sentiment', {
      id: String(review._id),
      sentiment: { label: sentiment.label, score: sentiment.score },
    });
  }
}

/**
 * ai.sentiment_backfill_requested (ai-service start-up): re-send every review that has no label
 * yet (seed data, or reviews written while ai-service was down). Marked `backfill` so ai-service
 * uses its local model and does not spend the Gemini quota on old data.
 */
export async function backfillSentiment() {
  const pending = await Review.find({ sentiment: null }).select('product comment').limit(5000).lean();
  for (const r of pending) {
    await publish('review.created', {
      id: String(r._id),
      productId: String(r.product),
      comment: r.comment,
      backfill: true,
    });
  }
  if (pending.length) console.log(`[api] sent ${pending.length} reviews for sentiment analysis`);
}
