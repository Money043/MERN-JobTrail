import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import * as auth from '../controllers/auth.controller.js';
import requireAuth from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import { loginSchema, registerSchema } from '../validators/auth.schemas.js';
import env from '../config/env.js';

const router = Router();

// Slow down password guessing. Skipped in tests so the suite can log in freely.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.nodeEnv === 'test',
  message: { error: { message: 'Too many attempts, please try again later' } },
});

router.post('/register', authLimiter, validate(registerSchema), auth.register);
router.post('/login', authLimiter, validate(loginSchema), auth.login);
router.get('/me', requireAuth, auth.me);

export default router;
