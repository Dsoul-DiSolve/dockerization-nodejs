import { Router } from 'express';
import { z } from 'zod';
import multer from 'multer';
import validate from '../../middlewares/validate.js';
import { chatLimiter, imageSearchLimiter } from '../../middlewares/rateLimit.js';
import AppError from '../../lib/AppError.js';
import { chat, imageSearch, status } from './ai.service.js';

const router = Router();

// Public: tells the frontend which engine answers (Gemini or the local models).
router.get('/status', async (_req, res) => {
  try {
    const s = await status();
    res.json({ available: true, engine: s.engine, models: s.models });
  } catch {
    res.json({ available: false, engine: null, models: null });
  }
});

const chatBody = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().trim().min(1).max(1000, 'Tin nhắn tối đa 1000 ký tự'),
      }),
    )
    .min(1)
    .max(30)
    .refine((m) => m[m.length - 1].role === 'user', { message: 'Tin nhắn cuối phải của khách hàng' }),
});

router.post('/chat', chatLimiter, validate({ body: chatBody }), async (req, res) => {
  res.json(await chat(req.valid.body.messages.slice(-12)));
});

const TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const upload = multer({
  storage: multer.memoryStorage(), // the photo is only analysed, never stored
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) =>
    TYPES.has(file.mimetype)
      ? cb(null, true)
      : cb(AppError.badRequest('Chỉ chấp nhận ảnh JPG, PNG hoặc WEBP', undefined, 'INVALID_FILE')),
}).single('image');

const receiveImage = (req, res, next) =>
  upload(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      return next(
        err.code === 'LIMIT_FILE_SIZE'
          ? AppError.badRequest('Ảnh tối đa 5MB', undefined, 'FILE_TOO_LARGE')
          : AppError.badRequest('Tệp tải lên không hợp lệ', undefined, 'INVALID_FILE'),
      );
    }
    if (err) return next(err);
    if (!req.file) return next(AppError.badRequest('Vui lòng chọn một ảnh', undefined, 'IMAGE_REQUIRED'));
    next();
  });

router.post('/image-search', imageSearchLimiter, receiveImage, async (req, res) => {
  res.json(await imageSearch(req.file.buffer, req.file.mimetype));
});

export default router;
