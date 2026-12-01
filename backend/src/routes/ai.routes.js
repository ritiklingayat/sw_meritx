import { Router } from 'express';
import { AiController, aiChatSchema } from '../controllers/ai.controller.js';
import { optionalAuthenticate } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import { aiRateLimiter } from '../middleware/rateLimiter.middleware.js';

const router = Router();

router.get('/status', optionalAuthenticate, AiController.status);
router.post('/chat', aiRateLimiter, optionalAuthenticate, validateBody(aiChatSchema), AiController.chat);
router.post('/chat/stream', aiRateLimiter, optionalAuthenticate, validateBody(aiChatSchema), AiController.chatStream);

export default router;
