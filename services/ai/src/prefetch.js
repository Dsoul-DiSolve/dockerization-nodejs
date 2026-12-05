import { loadClip, loadSentiment } from './models.js';

// Build-time step (Dockerfile): download and load every local model once so the image ships
// with them and the service starts offline.
await Promise.all([loadSentiment(), loadClip()]);
console.log('[ai] models downloaded');
process.exit(0);
