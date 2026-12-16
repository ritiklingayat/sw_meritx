import { z } from 'zod';
import { SmartMeritxService } from '../services/smartMeritx.service.js';
import { GuestMentorService } from '../services/guestMentor.service.js';
import { successResponse } from '../utils/apiResponse.js';
import { env } from '../config/env.js';

const imageSchema = z
  .object({
    dataUrl: z
      .string()
      .min(32)
      .max(4_500_000, 'Image size must be 3 MB or smaller.')
      .refine((v) => /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v), {
        message: 'Invalid image format. Supported formats: PNG, JPEG, WEBP, GIF.'
      }),
    name: z.string().max(120).optional()
  })
  .optional()
  .nullable();

export const aiChatSchema = z
  .object({
    message: z
      .string()
      .trim()
      .max(4000, 'Message must be 4000 characters or fewer.')
      .optional()
      .default(''),
    history: z
      .array(
        z.object({
          role: z.enum(['user', 'assistant']),
          content: z.string().max(8000)
        })
      )
      .max(30)
      .optional()
      .default([]),
    image: imageSchema
  })
  .refine((data) => data.message.length > 0 || Boolean(data.image), {
    message: 'Please enter a message or attach an image.',
    path: ['message']
  });

function buildRestrictedPayload(result) {
  return {
    success: false,
    error: result.code || 'GUEST_ACCESS_RESTRICTED',
    message: result.reply,
    reply: result.reply,
    mode: result.mode || 'guest_restricted',
    restricted: true,
    requiresAuth: true,
    authenticated: false,
    sessionExpired: Boolean(result.sessionExpired),
    actions: result.actions || []
  };
}

export class AiController {
  static async status(req, res, next) {
    try {
      const status = SmartMeritxService.getStatus();
      const isAuthenticated = Boolean(req.user);
      const authStatus = req.authStatus || (isAuthenticated ? 'authenticated' : 'guest');

      return successResponse(res, {
        assistant: 'MeritX Mentor',
        configured: isAuthenticated ? status.configured : true,
        aiConfigured: status.configured,
        provider: isAuthenticated ? status.provider : 'guest-guide',
        model: isAuthenticated ? status.model : 'meritx-guest-guide',
        mode: isAuthenticated ? 'authenticated' : 'guest',
        accessLevel: isAuthenticated ? 'full' : 'guest',
        authenticated: isAuthenticated,
        sessionExpired: authStatus === 'expired',
        authStatus,
        role: req.user ? String(req.user.role).toLowerCase() : null,
        capabilities: isAuthenticated
          ? {
              generalAssistant: true,
              mcqSolving: true,
              streaming: true,
              vision: true,
              webSearch: true,
              meritxTools: true
            }
          : {
              generalAssistant: false,
              mcqSolving: false,
              streaming: true,
              vision: false,
              webSearch: false,
              meritxTools: false,
              guestHelpOnly: true
            },
        ...(env.NODE_ENV === 'development' && isAuthenticated && !status.configured
          ? {
              setupHint:
                'Configure GEMINI_API_KEY (recommended), OPENAI_API_KEY, GROQ_API_KEY, or OPENROUTER_API_KEY in backend/.env and restart the backend server.'
            }
          : {})
      });
    } catch (err) {
      next(err);
    }
  }

  static async chat(req, res, next) {
    try {
      const { message, history, image } = req.body;
      const result = await SmartMeritxService.chat({
        message,
        history,
        image,
        authUser: req.user || null,
        authStatus: req.authStatus || 'guest'
      });

      if (!result.ok) {
        if (result.code === 'GUEST_ACCESS_RESTRICTED') {
          return res.status(403).json(buildRestrictedPayload(result));
        }
        return res.status(result.statusCode || 503).json({
          success: false,
          error: result.code || 'AI_UNAVAILABLE',
          message: result.userMessage,
          ...(env.NODE_ENV === 'development' && result.devMessage ? { devMessage: result.devMessage } : {}),
          provider: result.provider,
          model: result.model,
          retryable: Boolean(result.retryable)
        });
      }

      return successResponse(res, result, 'MeritX Mentor response generated');
    } catch (err) {
      next(err);
    }
  }

  static async chatStream(req, res, next) {
    const { message, history, image } = req.body;
    const authUser = req.user || null;
    const authStatus = req.authStatus || 'guest';

    // Strict server-side check BEFORE starting SSE stream for unauthenticated users
    if (!authUser) {
      const guestResult = GuestMentorService.handleGuestMessage({
        message,
        history,
        image,
        sessionExpired: authStatus === 'expired'
      });
      if (!guestResult.ok) {
        return res.status(403).json(buildRestrictedPayload(guestResult));
      }

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      if (typeof res.flushHeaders === 'function') {
        res.flushHeaders();
      }
      res.write(`event: status\ndata: ${JSON.stringify({ stage: 'thinking' })}\n\n`);
      res.write(`event: delta\ndata: ${JSON.stringify({ text: guestResult.reply })}\n\n`);
      res.write(
        `event: done\ndata: ${JSON.stringify({
          reply: guestResult.reply,
          mode: guestResult.mode,
          accessLevel: guestResult.accessLevel,
          restricted: false,
          authenticated: false,
          sessionExpired: Boolean(guestResult.sessionExpired),
          aiVerified: false,
          provider: guestResult.provider,
          model: guestResult.model,
          actions: guestResult.actions || [],
          usedTools: [],
          webSearchUsed: false,
          sources: []
        })}\n\n`
      );
      return res.end();
    }

    let clientClosed = false;
    const abortController = new AbortController();

    req.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
        abortController.abort();
      }
    });

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') {
      res.flushHeaders();
    }

    const sendEvent = (event, data) => {
      if (clientClosed || res.writableEnded) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      sendEvent('status', { stage: 'thinking' });

      const result = await SmartMeritxService.chatStream({
        message,
        history,
        image,
        authUser,
        authStatus,
        signal: abortController.signal,
        onStatus: (statusPayload) => sendEvent('status', statusPayload),
        onDelta: (text) => sendEvent('delta', { text })
      });

      if (clientClosed) return;

      if (!result.ok) {
        sendEvent('error', {
          error: result.code || 'AI_UNAVAILABLE',
          message: result.userMessage,
          ...(env.NODE_ENV === 'development' && result.devMessage ? { devMessage: result.devMessage } : {}),
          provider: result.provider,
          model: result.model,
          retryable: Boolean(result.retryable)
        });
      } else {
        sendEvent('done', {
          reply: result.reply,
          mode: result.mode,
          accessLevel: result.accessLevel || 'full',
          restricted: false,
          authenticated: true,
          aiVerified: result.aiVerified,
          provider: result.provider,
          model: result.model,
          usedTools: result.usedTools || [],
          webSearchUsed: Boolean(result.webSearchUsed),
          sources: result.sources || []
        });
      }
      res.end();
    } catch (err) {
      if (clientClosed) return;
      sendEvent('error', {
        error: 'INTERNAL_SERVER_ERROR',
        message: 'MeritX Mentor encountered an unexpected error. Please try again.',
        ...(env.NODE_ENV === 'development' ? { devMessage: err.message } : {}),
        retryable: true
      });
      res.end();
    }
  }
}
