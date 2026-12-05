import {
  env,
  pipeline,
  AutoTokenizer,
  AutoProcessor,
  CLIPTextModelWithProjection,
  CLIPVisionModelWithProjection,
} from '@huggingface/transformers';
import config from './config.js';

// Local ONNX models run in-process with transformers.js (CPU, no GPU, no API key).
// They are downloaded into the image at build time (src/prefetch.js), so the running
// container needs no Internet access.
env.cacheDir = config.modelsDir;

export const MODELS = {
  // XLM-RoBERTa fine-tuned for 3-class sentiment; multilingual, handles Vietnamese well.
  sentiment: 'onnx-community/twitter-xlm-roberta-base-sentiment-ONNX',
  // OpenAI CLIP ViT-B/32: image and text in one embedding space (zero-shot classification).
  clip: 'Xenova/clip-vit-base-patch32',
};
const DTYPE = 'q8'; // 8-bit quantised weights: ~4x smaller, fast on CPU

const state = { sentiment: 'idle', clip: 'idle' };
const loaders = {};

function lazy(name, load) {
  return () => {
    loaders[name] ??= (async () => {
      state[name] = 'loading';
      const t0 = Date.now();
      try {
        const value = await load();
        state[name] = 'ready';
        console.log(`[ai] model ${name} ready in ${Date.now() - t0} ms`);
        return value;
      } catch (err) {
        state[name] = 'error';
        loaders[name] = undefined; // allow a later retry
        console.error(`[ai] model ${name} failed to load:`, err.message);
        throw err;
      }
    })();
    return loaders[name];
  };
}

export const loadSentiment = lazy('sentiment', () =>
  pipeline('text-classification', MODELS.sentiment, { dtype: DTYPE }),
);

export const loadClip = lazy('clip', async () => {
  const [tokenizer, processor, text, vision] = await Promise.all([
    AutoTokenizer.from_pretrained(MODELS.clip),
    AutoProcessor.from_pretrained(MODELS.clip),
    CLIPTextModelWithProjection.from_pretrained(MODELS.clip, { dtype: DTYPE }),
    CLIPVisionModelWithProjection.from_pretrained(MODELS.clip, { dtype: DTYPE }),
  ]);
  return { tokenizer, processor, text, vision };
});

export const modelState = () => ({ ...state });
