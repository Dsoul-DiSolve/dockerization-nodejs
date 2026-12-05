# Debian (glibc) base: onnxruntime-node ships prebuilt binaries that do not run on Alpine/musl.
FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# Keep only what a Linux CPU container can use: drop the Windows/macOS binaries and the
# CUDA/TensorRT GPU providers (~450 MB). Both linux/x64 and linux/arm64 stay (Apple Silicon).
RUN npm ci --omit=dev && npm cache clean --force \
  && rm -rf node_modules/onnxruntime-node/bin/napi-v*/win32 node_modules/onnxruntime-node/bin/napi-v*/darwin \
  && find node_modules/onnxruntime-node/bin \( -name 'libonnxruntime_providers_cuda.so' \
       -o -name 'libonnxruntime_providers_tensorrt.so' \) -delete

FROM node:22-bookworm-slim
ENV NODE_ENV=production \
    AI_MODELS_DIR=/app/models
WORKDIR /app
RUN mkdir -p /app/models && chown node:node /app /app/models
# --chown at copy time (a later `chown -R` would duplicate node_modules in another layer).
COPY --chown=node:node --from=deps /app/node_modules ./node_modules
COPY --chown=node:node package.json ./
COPY --chown=node:node src ./src
USER node
# Download the local models (sentiment + CLIP, ~410 MB quantised) into the image, so the
# container works offline and needs no API key.
RUN node src/prefetch.js
EXPOSE 5000
HEALTHCHECK --interval=10s --timeout=3s --start-period=30s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:5000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/index.js"]
