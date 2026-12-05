import mongoose from 'mongoose';

// A comment on a product. Anyone can comment; guests supply a display name.
// `rating` is a snapshot of the author's star rating when the comment was written (logged-in only).
const reviewSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    guestName: { type: String, trim: true, maxlength: 60, default: null },
    authorName: { type: String, required: true, trim: true, maxlength: 100 },
    comment: { type: String, required: true, trim: true, maxlength: 2000 },
    rating: { type: Number, min: 1, max: 5, default: null },
    // Filled asynchronously by ai-service (review.created -> review.sentiment_analyzed).
    sentiment: {
      type: new mongoose.Schema(
        {
          label: { type: String, enum: ['positive', 'neutral', 'negative'], required: true },
          score: { type: Number, min: 0, max: 1 },
          source: { type: String, enum: ['gemini', 'local', 'lexicon'] },
          analyzedAt: { type: Date },
        },
        { _id: false },
      ),
      default: null,
    },
  },
  { timestamps: true },
);

reviewSchema.index({ product: 1, createdAt: -1 });
reviewSchema.index({ product: 1, 'sentiment.label': 1, createdAt: -1 });

export default mongoose.model('Review', reviewSchema);
