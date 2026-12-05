import config, { geminiEnabled } from './config.js';

// Minimal Gemini REST client (generateContent, JSON output). Every caller treats a thrown
// error as "use the local model instead", so a bad key, quota exhaustion or an outage never
// breaks a feature.
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

let disabledUntil = 0; // short circuit-breaker after auth/quota errors

export const geminiAvailable = () => geminiEnabled && Date.now() >= disabledUntil;

async function call(body) {
  const res = await fetch(`${ENDPOINT}/${encodeURIComponent(config.gemini.model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.gemini.apiKey },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(config.gemini.timeoutMs),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    const err = new Error(`Gemini HTTP ${res.status}: ${text.slice(0, 200)}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

/**
 * Ask Gemini for a JSON object.
 * @param {object} o
 * @param {string} o.system   system instruction
 * @param {Array}  o.parts    user parts: { text } or { inlineData: { mimeType, data } }
 * @param {object} [o.schema] response schema (OpenAPI subset); dropped and retried if rejected
 */
export async function generateJson({ system, parts, schema }) {
  if (!geminiAvailable()) throw new Error('Gemini not configured');
  const base = {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.3 },
  };
  let data;
  try {
    data = await call(
      schema ? { ...base, generationConfig: { ...base.generationConfig, responseSchema: schema } } : base,
    );
  } catch (err) {
    if (err.status === 400 && schema) data = await call(base);
    else {
      // Bad key / quota (401, 403, 429) or retired model (404): stop calling Gemini for a while
      // instead of adding a failing round-trip to every request.
      if ([401, 403, 404, 429].includes(err.status))
        disabledUntil = Date.now() + (err.status === 404 ? 600_000 : 60_000);
      throw err;
    }
  }
  const text = (data.candidates?.[0]?.content?.parts || [])
    .map((p) => p.text || '')
    .join('')
    .trim();
  if (!text) throw new Error(`Gemini returned no text (${data.candidates?.[0]?.finishReason || 'unknown'})`);
  return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ''));
}
