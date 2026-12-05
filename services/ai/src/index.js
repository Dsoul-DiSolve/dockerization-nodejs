import express from 'express';
import config, { geminiEnabled } from './config.js';
import { brokerReady, publish, startConsumer } from './broker.js';
import { geminiAvailable } from './gemini.js';
import { loadClip, loadSentiment, modelState, MODELS } from './models.js';
import { analyzeSentiment } from './sentiment/index.js';
import { classifyImage } from './vision/index.js';
import { respond, understand } from './chat/index.js';

// ai-service: every AI feature of the shop, behind one internal HTTP API (only the api calls it).
//  - POST /sentiment, /vision/classify, /chat/intent, /chat/reply
//  - consumes review.created -> publishes review.sentiment_analyzed (RabbitMQ)
//  - on start, publishes ai.sentiment_backfill_requested so reviews written while this
//    service was down (or seeded) get labelled too
// Gemini is used when GEMINI_API_KEY is set; otherwise (or on any Gemini error) the local
// ONNX models bundled in the image answer, so the features always work offline.
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '200kb' }));

const bad = (res, message) =>
  res.status(400).json({ error: { code: 'VALIDATION_ERROR', message, details: null } });

function cleanMessages(input) {
  if (!Array.isArray(input) || !input.length) return null;
  const out = input
    .slice(-20)
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map((m) => ({ role: m.role, content: m.content.slice(0, 1000) }));
  return out.some((m) => m.role === 'user') ? out : null;
}

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    engine: geminiAvailable() ? 'gemini' : 'local',
    gemini: { configured: geminiEnabled, model: geminiEnabled ? config.gemini.model : null },
    models: Object.fromEntries(
      Object.entries(modelState()).map(([k, v]) => [k, { id: MODELS[k], state: v }]),
    ),
    rabbitmq: brokerReady(),
  });
});

app.post('/sentiment', async (req, res, next) => {
  const text = req.body?.text;
  if (typeof text !== 'string' || !text.trim()) return bad(res, 'text is required');
  try {
    res.json(await analyzeSentiment(text.slice(0, 2000)));
  } catch (err) {
    next(err);
  }
});

app.post(
  '/vision/classify',
  express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '6mb' }),
  async (req, res, next) => {
    if (!Buffer.isBuffer(req.body) || !req.body.length)
      return bad(res, 'send a JPEG, PNG or WebP image body');
    try {
      res.json(await classifyImage(req.body, req.get('content-type')));
    } catch (err) {
      next(err);
    }
  },
);

app.post('/chat/intent', async (req, res, next) => {
  const messages = cleanMessages(req.body?.messages);
  if (!messages) return bad(res, 'messages must contain at least one user message');
  try {
    res.json(await understand(messages));
  } catch (err) {
    next(err);
  }
});

app.post('/chat/reply', async (req, res, next) => {
  const messages = cleanMessages(req.body?.messages);
  if (!messages) return bad(res, 'messages must contain at least one user message');
  const { intent = {}, search = false, products = [], total = 0, relaxed = [] } = req.body;
  try {
    res.json(
      await respond({
        messages,
        intent,
        search: Boolean(search),
        products: Array.isArray(products) ? products.slice(0, 8) : [],
        total: Number(total) || 0,
        relaxed: Array.isArray(relaxed) ? relaxed.map(String) : [],
      }),
    );
  } catch (err) {
    next(err);
  }
});

app.use((err, _req, res, _next) => {
  console.error('[ai] request failed', err);
  const status = err.status || err.statusCode || 500;
  res.status(status >= 400 && status < 600 ? status : 500).json({
    error: { code: status === 413 ? 'PAYLOAD_TOO_LARGE' : 'AI_ERROR', message: err.message, details: null },
  });
});

async function onReview(routingKey, data) {
  if (!data?.id) return;
  const result = await analyzeSentiment(data.comment || '', { preferLocal: Boolean(data.backfill) });
  publish('review.sentiment_analyzed', { id: data.id, productId: data.productId, ...result });
}

async function main() {
  app.listen(config.port, () =>
    console.log(
      `[ai] listening on :${config.port} (engine: ${geminiEnabled ? 'gemini + local fallback' : 'local'})`,
    ),
  );
  // Warm the local models in the background so the first request is fast.
  loadSentiment().catch(() => {});
  loadClip().catch(() => {});

  await startConsumer({
    url: config.rabbitUrl,
    queue: 'ai.reviews',
    bindings: ['review.created'],
    handler: onReview,
  });
  publish('ai.sentiment_backfill_requested', { reason: 'startup' });
}

main().catch((err) => {
  console.error('[ai] fatal', err);
  process.exit(1);
});
