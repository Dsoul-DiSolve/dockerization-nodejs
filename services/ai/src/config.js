// Runtime configuration (set in docker-compose.yml). Gemini is optional: without a key every
// feature runs on the local models bundled in the image.
const config = {
  port: Number(process.env.PORT || 5000),
  rabbitUrl: process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672',
  modelsDir: process.env.AI_MODELS_DIR || './models',
  gemini: {
    apiKey: process.env.GEMINI_API_KEY || '',
    model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
    timeoutMs: Number(process.env.GEMINI_TIMEOUT_MS || 15000),
  },
};

export const geminiEnabled = Boolean(config.gemini.apiKey);
export default config;
