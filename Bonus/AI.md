# Bonus — AI features

A dedicated microservice, `ai` (`services/ai`), provides three AI features:

1. A shop **chatbot** that recommends real products from the catalogue.
2. **Product search by uploading a photo**.
3. **Sentiment analysis of customer reviews**.

**Hybrid engine.**

- When `GEMINI_API_KEY` is set (optional, in `.env`), the service uses Google Gemini (`gemini-3.5-flash-lite` by default, change it with `GEMINI_MODEL`).
- Without a key, or when Gemini errors out (bad key, quota used up, network down, timeout), every feature runs on **local models baked into the Docker image**. They need no key and no Internet connection, so `docker compose up -d` alone is enough to test everything.
- After a 401, 403 or 429 response from Gemini (or a 404 for a retired model), a circuit breaker skips Gemini for 60 seconds (10 minutes for a 404).

| Feature          | Local engine (default)                                                                                                                                                                         | With `GEMINI_API_KEY`                                                             |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Review sentiment | `twitter-xlm-roberta-base-sentiment` (multilingual XLM-RoBERTa, ONNX q8, about 10 ms per review) + a Vietnamese opinion lexicon with negation handling                                         | Gemini, JSON output constrained by a schema                                       |
| Image search     | OpenAI **CLIP** ViT-B/32 (ONNX q8), zero-shot classification over the 10 categories, with a prompt ensemble and "not a computer product" classes                                               | Gemini vision: category + brand + model read from logos and printed text          |
| Chatbot          | Rule-based Vietnamese intent parser (category, budget such as "dưới 30 triệu" / "15tr" / "500k", use case, brand, models such as RTX 4060 / 32GB / 144Hz, follow-up context) + reply templates | Gemini extracts the intent and writes the reply, restricted to the products found |

Models run in-process with `@huggingface/transformers` (onnxruntime-node, CPU). They are downloaded once at `docker build` (`src/prefetch.js`), so the running container works offline. The image is based on `node:22-bookworm-slim` because onnxruntime needs glibc.

## Architecture

```
browser ─► api ×3 ─► POST ai:5000/chat/intent ─► intent ─► catalogue search (ES / MongoDB) ─► POST ai:5000/chat/reply
           │                                      (relaxation ladder: tag → model → brand → budget)
           ├─► POST ai:5000/vision/classify ─► category (+ brand/model) ─► catalogue search
           └─► RabbitMQ  review.created ─► ai (queue ai.reviews, retry + dead-letter)
                         review.sentiment_analyzed ◄─┘ ─► api stores it ─► socket.io "review:sentiment"
               ai start-up ─► ai.sentiment_backfill_requested ─► api re-sends reviews that have no label yet
```

- **No hallucinated products.** The model only _understands_ the request. Products, prices and stock always come from the shop's own search, and Gemini may only pick slugs from the list it is given (any unknown slug is dropped). When nothing matches every criterion, the search drops the least important criterion step by step and says so in the reply ("Shop chưa có mẫu khớp hoàn toàn…").
- **Out of scope.** Questions about phones, TVs and similar products get a polite answer saying the shop sells only computers and components.
- **Sentiment is asynchronous and event-driven.** Posting a review never waits for the AI. The label appears a moment later on every open product page (socket.io via the Redis adapter, so it works across the 3 api replicas). Seeded reviews, and reviews written while `ai` was down, are labelled by the start-up backfill. Backfill always uses the local model so it does not spend Gemini quota.
- **Graceful degradation.** If the `ai` container is stopped, chat and image search answer `503 AI_UNAVAILABLE` with a friendly message, reviews still work, and the labels are filled in when the service comes back (durable queue plus backfill).
- **Privacy.** An uploaded photo is held in memory only (multer `memoryStorage`) and is never stored.
- **Rate limits.** Shared across replicas through Redis: chat allows 20 messages per minute, image search 30 per 10 minutes.

### Endpoints

| Public (`/api/v1`)                                                | Purpose                                                                               |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `POST /ai/chat`                                                   | `{ messages: [{ role, content }] }` → `{ content, products[], engine }`               |
| `POST /ai/image-search`                                           | multipart field `image` (JPG/PNG/WEBP ≤ 5 MB) → `{ detected, items, total, relaxed }` |
| `GET /ai/status`                                                  | Active engine (`gemini` / `local`) and model state                                    |
| `GET /products/:id/reviews?sentiment=positive\|neutral\|negative` | Filter by sentiment; `summary.sentiment` holds the counts                             |

Internal `ai:5000` endpoints (not exposed): `GET /health`, `POST /sentiment`, `POST /vision/classify`, `POST /chat/intent`, `POST /chat/reply`.

## How to verify

1. **Chatbot**: click the chat bubble at the bottom right and try:
   - "Laptop gaming dưới 30 triệu"
   - then "còn mẫu nào rẻ hơn không?" (keeps the context)
   - "card RTX 4060"
   - "màn hình 2K 144Hz"
   - "bán điện thoại không?" (out of scope)

   Every product card links to a real product page.

2. **Image search**: click the 📷 icon in the header search box (or open `http://localhost:8080/image-search`) and upload a photo of a laptop, monitor, graphics card, RAM stick and so on. The page shows the detected category with a confidence score, alternative categories, and matching products.
3. **Sentiment**:
   - Open any product, then the "Đánh giá & bình luận" section. Each comment has a Tích cực / Trung lập / Tiêu cực badge, and a summary bar with filter chips sits above the list.
   - Post a comment such as "Máy nóng, quạt kêu to, thất vọng". The badge appears by itself a moment later, with no reload needed.
4. **API**:
   ```bash
   curl http://localhost:8080/api/v1/ai/status
   docker compose exec ai node -e "fetch('http://localhost:5000/sentiment',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({text:'Hàng đẹp, chạy mượt, rất hài lòng'})}).then(r=>r.json()).then(console.log)"
   ```
5. **Events**: in the RabbitMQ UI (`http://localhost:15672`, `pcshop` / `pcshop`), see the queues `ai.reviews`, `api.review-sentiment` and `api.sentiment-backfill`.
6. **Fallback**: run `docker compose stop ai`. The chat shows "Trợ lý AI đang tạm thời không khả dụng", and the rest of the shop works. Run `docker compose start ai` to restore it.
7. **Gemini mode (optional)**: add `GEMINI_API_KEY=...` to `.env` (free key from Google AI Studio), then run `docker compose up -d ai`. `GET /api/v1/ai/status` now returns `"engine":"gemini"`. Image search also reads brand and model, and the chatbot writes free-form answers.

## Tests

`cd source/services/ai && npm test` covers the intent parser (budget formats, brands, models, small talk, follow-up context), the Vietnamese lexicon (negation, diacritics), the blending of model and lexicon scores, and the reply templates.

_Screenshots (captioned, 1920 px wide): the [`AI/`](AI/) folder next to this file._
