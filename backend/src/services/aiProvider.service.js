import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { TOOL_DECLARATIONS, SmartMeritxToolsService } from './smartMeritxTools.service.js';

const DEFAULT_MODELS = {
  gemini: 'gemini-2.5-flash',
  openai: 'gpt-4o-mini',
  groq: 'openai/gpt-oss-120b',
  openrouter: 'openai/gpt-4o-mini'
};

const GROQ_RATE_LIMIT_FALLBACKS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b'];

function toOpenAiToolSchemas(declarations) {
  return declarations.map((fn) => {
    const params = fn.parameters ? { ...fn.parameters } : { type: 'object', properties: {} };
    const required = new Set(params.required || []);
    const nextProps = {};
    for (const [k, prop] of Object.entries(params.properties || {})) {
      if (!required.has(k) && typeof prop?.type === 'string') {
        nextProps[k] = { ...prop, type: [prop.type, 'null'] };
      } else {
        nextProps[k] = prop;
      }
    }
    return {
      type: 'function',
      function: {
        ...fn,
        parameters: {
          ...params,
          properties: nextProps
        }
      }
    };
  });
}

const OPENAI_COMPAT_URLS = {
  openai: 'https://api.openai.com/v1/chat/completions',
  groq: 'https://api.groq.com/openai/v1/chat/completions',
  openrouter: 'https://openrouter.ai/api/v1/chat/completions'
};

function isUsableSecret(val) {
  if (!val || typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  if (/^your_/i.test(trimmed) || trimmed.includes('your_gemini_api_key') || trimmed.includes('your_openai_api_key')) {
    return false;
  }
  return true;
}

function parseDataUrl(image) {
  if (!image?.dataUrl || typeof image.dataUrl !== 'string') return null;
  const match = image.dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  return {
    mimeType: match[1] === 'image/jpg' ? 'image/jpeg' : match[1],
    base64: match[2],
    dataUrl: image.dataUrl
  };
}

class ProviderError extends Error {
  constructor(code, message, { statusCode = 502, retryable = true, httpStatus = null } = {}) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
    this.retryable = retryable;
    this.httpStatus = httpStatus;
  }
}

function classifyProviderHttpError(status, rawMessage = '', provider = 'ai') {
  const msg = String(rawMessage || '').trim();
  const lower = msg.toLowerCase();

  if (status === 401 || status === 403 || lower.includes('api key not valid') || lower.includes('invalid api key') || lower.includes('incorrect api key')) {
    return new ProviderError(
      'AI_INVALID_KEY',
      `Invalid or unauthorized API key for ${provider}.`,
      { statusCode: 503, retryable: false, httpStatus: status }
    );
  }
  if (lower.includes('rate limit') || lower.includes('rate_limit') || lower.includes('resource_exhausted') || lower.includes('tokens per minute') || lower.includes('requests per minute')) {
    return new ProviderError(
      'AI_RATE_LIMIT',
      `AI rate limit reached on ${provider}. Please wait a few seconds and try again.`,
      { statusCode: 429, retryable: true, httpStatus: status }
    );
  }
  if (lower.includes('insufficient_quota') || lower.includes('exceeded your current quota') || lower.includes('credit balance') || lower.includes('billing')) {
    return new ProviderError(
      'AI_QUOTA_EXCEEDED',
      `API quota exceeded for ${provider}.`,
      { statusCode: 429, retryable: false, httpStatus: status }
    );
  }
  if (status === 429) {
    return new ProviderError(
      'AI_RATE_LIMIT',
      `AI rate limit reached on ${provider}. Please wait a moment and try again.`,
      { statusCode: 429, retryable: true, httpStatus: status }
    );
  }
  if (status === 404 || lower.includes('model') && (lower.includes('not found') || lower.includes('does not exist') || lower.includes('not supported'))) {
    return new ProviderError(
      'AI_MODEL_UNAVAILABLE',
      `Configured AI model is unavailable on ${provider}: ${msg.slice(0, 160)}`,
      { statusCode: 503, retryable: false, httpStatus: status }
    );
  }
  if (lower.includes('image_url') || lower.includes('does not support image') || lower.includes('multimodal') || lower.includes('vision')) {
    return new ProviderError(
      'AI_VISION_UNSUPPORTED',
      `The active model on ${provider} does not support image input. Please paste the question text instead.`,
      { statusCode: 400, retryable: false, httpStatus: status }
    );
  }
  return new ProviderError(
    'AI_UPSTREAM_ERROR',
    msg ? `${provider} error (HTTP ${status}): ${msg.slice(0, 200)}` : `${provider} returned HTTP ${status}`,
    { statusCode: status >= 500 ? 503 : 502, retryable: status >= 500, httpStatus: status }
  );
}

function classifyThrownError(err, provider = 'ai') {
  if (err instanceof ProviderError) return err;
  const name = String(err?.name || '');
  const msg = String(err?.message || 'Unknown AI error');
  const lower = msg.toLowerCase();

  if (name === 'TimeoutError' || name === 'AbortError' || lower.includes('timed out') || lower.includes('timeout')) {
    return new ProviderError(
      'AI_TIMEOUT',
      `The AI request to ${provider} timed out.`,
      { statusCode: 504, retryable: true }
    );
  }
  if (lower.includes('fetch failed') || lower.includes('enotfound') || lower.includes('econnrefused') || lower.includes('econnreset') || lower.includes('network')) {
    return new ProviderError(
      'AI_NETWORK_ERROR',
      `Could not reach ${provider} network endpoint.`,
      { statusCode: 503, retryable: true }
    );
  }
  if (lower.includes('empty response') || lower.includes('malformed') || lower.includes('json')) {
    return new ProviderError(
      'AI_BAD_RESPONSE',
      `Received an empty or malformed response from ${provider}.`,
      { statusCode: 502, retryable: true }
    );
  }
  return new ProviderError('AI_UPSTREAM_ERROR', msg, { statusCode: 502, retryable: true });
}

function toUserFriendlyError(classified, config) {
  const providerLabel = config.provider.toUpperCase();
  switch (classified.code) {
    case 'AI_NOT_CONFIGURED':
      return {
        ok: false,
        code: 'AI_NOT_CONFIGURED',
        statusCode: 503,
        retryable: false,
        userMessage:
          'MeritX Mentor AI is not configured yet. Please add an AI provider API key (such as GEMINI_API_KEY or OPENAI_API_KEY) on the server.',
        devMessage:
          `Missing AI API key in backend/.env. Set GEMINI_API_KEY (recommended), OPENAI_API_KEY, GROQ_API_KEY, or OPENROUTER_API_KEY and restart the backend.`,
        provider: config.provider,
        model: config.model
      };
    case 'AI_INVALID_KEY':
      return {
        ok: false,
        code: classified.code,
        statusCode: 503,
        retryable: false,
        userMessage: 'MeritX Mentor could not authenticate with the AI service. Please contact the administrator.',
        devMessage: `${providerLabel} rejected the configured API key (HTTP ${classified.httpStatus || 401}). Check backend/.env.`,
        provider: config.provider,
        model: config.model
      };
    case 'AI_QUOTA_EXCEEDED':
      return {
        ok: false,
        code: classified.code,
        statusCode: 429,
        retryable: false,
        userMessage: 'MeritX Mentor AI usage quota has been reached. Please try again later or contact the administrator.',
        devMessage: `${providerLabel} reported quota exceeded for model "${config.model}".`,
        provider: config.provider,
        model: config.model
      };
    case 'AI_RATE_LIMIT':
      return {
        ok: false,
        code: classified.code,
        statusCode: 429,
        retryable: true,
        userMessage: 'MeritX Mentor is handling many requests right now. Please wait a few seconds and retry.',
        devMessage: `${providerLabel} rate limit (HTTP 429) on model "${config.model}".`,
        provider: config.provider,
        model: config.model
      };
    case 'AI_MODEL_UNAVAILABLE':
      return {
        ok: false,
        code: classified.code,
        statusCode: 503,
        retryable: false,
        userMessage: 'The configured MeritX Mentor AI model is currently unavailable. Please contact the administrator.',
        devMessage: classified.message,
        provider: config.provider,
        model: config.model
      };
    case 'AI_VISION_UNSUPPORTED':
      return {
        ok: false,
        code: classified.code,
        statusCode: 400,
        retryable: false,
        userMessage:
          'Image upload is not supported by the currently active AI model. Please paste or type the question as text instead.',
        devMessage: classified.message,
        provider: config.provider,
        model: config.model
      };
    case 'AI_TIMEOUT':
      return {
        ok: false,
        code: classified.code,
        statusCode: 504,
        retryable: true,
        userMessage: 'MeritX Mentor took too long to respond. Please retry your question.',
        devMessage: classified.message,
        provider: config.provider,
        model: config.model
      };
    case 'AI_NETWORK_ERROR':
      return {
        ok: false,
        code: classified.code,
        statusCode: 503,
        retryable: true,
        userMessage: 'Could not connect to the AI service right now. Please check your connection and retry.',
        devMessage: classified.message,
        provider: config.provider,
        model: config.model
      };
    default:
      return {
        ok: false,
        code: classified.code || 'AI_UPSTREAM_ERROR',
        statusCode: classified.statusCode || 502,
        retryable: true,
        userMessage: 'MeritX Mentor encountered an issue generating a response. Please try again.',
        devMessage: classified.message,
        provider: config.provider,
        model: config.model
      };
  }
}

export class AiProviderService {
  static resolveProviderConfig() {
    const requested = String(env.AI_PROVIDER || 'auto').toLowerCase();

    const candidates = {
      gemini: isUsableSecret(env.GEMINI_API_KEY)
        ? env.GEMINI_API_KEY.trim()
        : requested === 'gemini' && isUsableSecret(env.AI_API_KEY)
        ? env.AI_API_KEY.trim()
        : null,
      openai: isUsableSecret(env.OPENAI_API_KEY)
        ? env.OPENAI_API_KEY.trim()
        : requested === 'openai' && isUsableSecret(env.AI_API_KEY)
        ? env.AI_API_KEY.trim()
        : null,
      groq: isUsableSecret(env.GROQ_API_KEY)
        ? env.GROQ_API_KEY.trim()
        : requested === 'groq' && isUsableSecret(env.AI_API_KEY)
        ? env.AI_API_KEY.trim()
        : null,
      openrouter: isUsableSecret(env.OPENROUTER_API_KEY)
        ? env.OPENROUTER_API_KEY.trim()
        : requested === 'openrouter' && isUsableSecret(env.AI_API_KEY)
        ? env.AI_API_KEY.trim()
        : null
    };

    let provider = null;
    let apiKey = null;

    if (requested !== 'auto') {
      if (candidates[requested]) {
        provider = requested;
        apiKey = candidates[requested];
      } else if (isUsableSecret(env.AI_API_KEY)) {
        provider = requested;
        apiKey = env.AI_API_KEY.trim();
      }
    } else {
      for (const p of ['gemini', 'openai', 'groq', 'openrouter']) {
        if (candidates[p]) {
          provider = p;
          apiKey = candidates[p];
          break;
        }
      }
    }

    if (!provider || !apiKey) {
      const fallbackProvider = requested === 'auto' ? 'gemini' : requested;
      return {
        configured: false,
        provider: fallbackProvider,
        model: (env.AI_MODEL && env.AI_MODEL.trim()) || DEFAULT_MODELS[fallbackProvider] || DEFAULT_MODELS.gemini,
        apiKey: null
      };
    }

    return {
      configured: true,
      provider,
      model: (env.AI_MODEL && env.AI_MODEL.trim()) || DEFAULT_MODELS[provider],
      apiKey,
      baseUrl: env.AI_BASE_URL ? env.AI_BASE_URL.trim() : OPENAI_COMPAT_URLS[provider] || null
    };
  }

  static buildCombinedSignal(externalSignal) {
    const timeoutSignal = AbortSignal.timeout(env.AI_REQUEST_TIMEOUT_MS || 45000);
    if (!externalSignal) return timeoutSignal;
    if (typeof AbortSignal.any === 'function') {
      return AbortSignal.any([externalSignal, timeoutSignal]);
    }
    return externalSignal;
  }

  static async fetchWithRetry(url, options, { provider = 'ai', signal = null, maxRetries = 1 } = {}) {
    let lastErr;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      if (signal?.aborted) {
        throw new ProviderError('AI_ABORTED', 'Request aborted by client.', { statusCode: 499, retryable: false });
      }
      try {
        const res = await fetch(url, {
          ...options,
          signal: this.buildCombinedSignal(signal)
        });

        if (res.status === 429 || res.status >= 500) {
          const retryAfterSec = Number(res.headers.get('retry-after') || 0);
          const text = await res.text().catch(() => '');
          let msg = text;
          try {
            const parsed = JSON.parse(text);
            msg = parsed?.error?.message || parsed?.message || text;
          } catch {
            // keep raw text
          }
          const classified = classifyProviderHttpError(res.status, msg, provider);
          if (classified.retryable && attempt < maxRetries && !signal?.aborted) {
            const waitMs = retryAfterSec > 0 && retryAfterSec <= 5 ? retryAfterSec * 1000 : (attempt + 1) * 1000;
            await new Promise((r) => setTimeout(r, waitMs));
            continue;
          }
          throw classified;
        }

        return res;
      } catch (err) {
        if (err instanceof ProviderError) throw err;
        lastErr = classifyThrownError(err, provider);
        if (lastErr.retryable && attempt < maxRetries && !signal?.aborted) {
          await new Promise((r) => setTimeout(r, (attempt + 1) * 700));
          continue;
        }
        throw lastErr;
      }
    }
    throw lastErr;
  }

  static async chatWithTools({ systemPrompt, history = [], userMessage, image = null, authUser = null, signal = null }) {
    return this.executeChat({
      systemPrompt,
      history,
      userMessage,
      image,
      authUser,
      signal,
      stream: false
    });
  }

  static async chatWithToolsStream({
    systemPrompt,
    history = [],
    userMessage,
    image = null,
    authUser = null,
    signal = null,
    onStatus = null,
    onDelta = null
  }) {
    return this.executeChat({
      systemPrompt,
      history,
      userMessage,
      image,
      authUser,
      signal,
      stream: true,
      onStatus,
      onDelta
    });
  }

  static async executeChat({
    systemPrompt,
    history = [],
    userMessage,
    image = null,
    authUser = null,
    signal = null,
    stream = false,
    onStatus = null,
    onDelta = null
  }) {
    const config = this.resolveProviderConfig();
    if (!config.configured) {
      return toUserFriendlyError(
        new ProviderError('AI_NOT_CONFIGURED', 'AI API key not configured', { statusCode: 503, retryable: false }),
        config
      );
    }

    try {
      if (config.provider === 'gemini') {
        return await this.runGeminiLoop({
          config,
          systemPrompt,
          history,
          userMessage,
          image,
          authUser,
          signal,
          stream,
          onStatus,
          onDelta
        });
      }
      let hasStreamed = false;
      const wrappedOnDelta = onDelta
        ? (chunk) => {
            hasStreamed = true;
            onDelta(chunk);
          }
        : null;
      try {
        return await this.runOpenAiCompatLoop({
          config,
          systemPrompt,
          history,
          userMessage,
          image,
          authUser,
          signal,
          stream,
          onStatus,
          onDelta: wrappedOnDelta
        });
      } catch (openAiErr) {
        const classified = classifyThrownError(openAiErr, config.provider);
        // On Groq free tier (8k TPM per model), transparently try sibling Groq models if rate-limited before any tokens streamed
        if (config.provider === 'groq' && classified.code === 'AI_RATE_LIMIT' && !hasStreamed && !signal?.aborted) {
          const altModels = GROQ_RATE_LIMIT_FALLBACKS.filter((m) => m !== config.model);
          for (const altModel of altModels) {
            try {
              logger.warn('[SmartMeritX] Groq TPM limit reached; switching to sibling model', {
                from: config.model,
                to: altModel
              });
              return await this.runOpenAiCompatLoop({
                config: { ...config, model: altModel },
                systemPrompt,
                history,
                userMessage,
                image,
                authUser,
                signal,
                stream,
                onStatus,
                onDelta: wrappedOnDelta
              });
            } catch (altErr) {
              const altClassified = classifyThrownError(altErr, config.provider);
              if (altClassified.code !== 'AI_RATE_LIMIT' || hasStreamed || signal?.aborted) {
                throw altErr;
              }
              openAiErr = altErr;
            }
          }
        }
        throw openAiErr;
      }
    } catch (err) {
      if (signal?.aborted) {
        return {
          ok: false,
          code: 'AI_ABORTED',
          statusCode: 499,
          retryable: false,
          userMessage: 'Request cancelled.',
          provider: config.provider,
          model: config.model
        };
      }
      const classified = classifyThrownError(err, config.provider);
      logger.error('❌ [SmartMeritX AI Provider Error]', {
        provider: config.provider,
        model: config.model,
        code: classified.code,
        httpStatus: classified.httpStatus,
        error: classified.message
      });
      return toUserFriendlyError(classified, config);
    }
  }

  static collectWebSources(toolName, toolResult, sources) {
    if (toolName === 'webSearch' && toolResult?.available && Array.isArray(toolResult.results)) {
      for (const r of toolResult.results) {
        if (r?.url && r?.title && !sources.some((s) => s.url === r.url)) {
          sources.push({
            title: r.title,
            url: r.url,
            source: r.source || 'Web'
          });
        }
      }
    }
  }

  static buildGeminiUserParts(userMessage, image) {
    const parts = [];
    const text = String(userMessage || '').trim() || 'Please solve or explain the question shown in this image.';
    parts.push({ text });
    const parsedImg = parseDataUrl(image);
    if (parsedImg) {
      parts.push({
        inlineData: {
          mimeType: parsedImg.mimeType,
          data: parsedImg.base64
        }
      });
    }
    return parts;
  }

  static async readSseEvents(bodyStream, onEvent) {
    const reader = bodyStream.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');

      let boundary = buffer.indexOf('\n\n');
      while (boundary !== -1) {
        const rawBlock = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        boundary = buffer.indexOf('\n\n');

        const dataLines = rawBlock
          .split('\n')
          .filter((l) => l.startsWith('data:'))
          .map((l) => l.slice(5).trimStart());

        if (dataLines.length > 0) {
          const payload = dataLines.join('\n').trim();
          if (payload) await onEvent(payload);
        }
      }
    }

    if (buffer.trim()) {
      const dataLines = buffer
        .split('\n')
        .filter((l) => l.startsWith('data:'))
        .map((l) => l.slice(5).trimStart());
      if (dataLines.length > 0) {
        const payload = dataLines.join('\n').trim();
        if (payload) await onEvent(payload);
      }
    }
  }

  static async runGeminiLoop({
    config,
    systemPrompt,
    history,
    userMessage,
    image,
    authUser,
    signal,
    stream,
    onStatus,
    onDelta
  }) {
    const action = stream ? 'streamGenerateContent?alt=sse&' : 'generateContent?';
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:${action}key=${encodeURIComponent(config.apiKey)}`;

    const contents = [
      ...history.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(m.content || '') }]
      })),
      {
        role: 'user',
        parts: this.buildGeminiUserParts(userMessage, image)
      }
    ];

    const usedTools = [];
    const sources = [];
    const maxRounds = 5;

    for (let round = 0; round < maxRounds; round++) {
      const payload = {
        systemInstruction: {
          parts: [{ text: systemPrompt }]
        },
        contents,
        tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: env.AI_MAX_TOKENS || 2048
        }
      };

      const res = await this.fetchWithRetry(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        },
        { provider: config.provider, signal }
      );

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw classifyProviderHttpError(res.status, errData?.error?.message || '', config.provider);
      }

      if (!stream) {
        let data;
        try {
          data = await res.json();
        } catch {
          throw new ProviderError('AI_BAD_RESPONSE', 'Malformed JSON response from Gemini.');
        }

        const candidate = data?.candidates?.[0];
        const parts = candidate?.content?.parts || [];
        const functionCalls = parts.filter((p) => p.functionCall);

        if (functionCalls.length > 0) {
          contents.push({ role: 'model', parts });
          const responseParts = [];
          for (const part of functionCalls) {
            const { name, args } = part.functionCall;
            usedTools.push(name);
            const toolResult = await SmartMeritxToolsService.executeTool(name, args || {}, authUser);
            this.collectWebSources(name, toolResult, sources);
            responseParts.push({
              functionResponse: {
                name,
                response: { result: toolResult }
              }
            });
          }
          contents.push({ role: 'user', parts: responseParts });
          continue;
        }

        const replyText = parts
          .filter((p) => typeof p.text === 'string')
          .map((p) => p.text)
          .join('\n')
          .trim();

        if (!replyText) {
          throw new ProviderError('AI_BAD_RESPONSE', 'Empty response received from Gemini model.');
        }

        return {
          ok: true,
          reply: replyText,
          provider: config.provider,
          model: config.model,
          usedTools: Array.from(new Set(usedTools)),
          webSearchUsed: usedTools.includes('webSearch'),
          sources
        };
      }

      // Streaming SSE handling for Gemini
      const roundModelParts = [];
      const functionCalls = [];
      let streamedText = '';

      await this.readSseEvents(res.body, async (rawJson) => {
        if (rawJson === '[DONE]') return;
        let chunk;
        try {
          chunk = JSON.parse(rawJson);
        } catch {
          return;
        }
        const parts = chunk?.candidates?.[0]?.content?.parts || [];
        for (const p of parts) {
          roundModelParts.push(p);
          if (p.functionCall) {
            functionCalls.push(p);
          } else if (typeof p.text === 'string' && p.text.length > 0) {
            streamedText += p.text;
            if (onDelta) onDelta(p.text);
          }
        }
      });

      if (functionCalls.length > 0) {
        contents.push({ role: 'model', parts: roundModelParts });
        const responseParts = [];
        for (const part of functionCalls) {
          const { name, args } = part.functionCall;
          usedTools.push(name);
          if (onStatus) onStatus({ stage: 'tool', tool: name });
          const toolResult = await SmartMeritxToolsService.executeTool(name, args || {}, authUser);
          this.collectWebSources(name, toolResult, sources);
          responseParts.push({
            functionResponse: {
              name,
              response: { result: toolResult }
            }
          });
        }
        contents.push({ role: 'user', parts: responseParts });
        if (onStatus) onStatus({ stage: 'thinking' });
        continue;
      }

      const finalReply = streamedText.trim();
      if (!finalReply) {
        throw new ProviderError('AI_BAD_RESPONSE', 'Empty streaming response received from Gemini model.');
      }

      return {
        ok: true,
        reply: finalReply,
        provider: config.provider,
        model: config.model,
        usedTools: Array.from(new Set(usedTools)),
        webSearchUsed: usedTools.includes('webSearch'),
        sources
      };
    }

    throw new ProviderError('AI_UPSTREAM_ERROR', 'Exceeded maximum tool execution rounds.');
  }

  static buildOpenAiUserContent(userMessage, image) {
    const text = String(userMessage || '').trim() || 'Please solve or explain the question shown in this image.';
    const parsedImg = parseDataUrl(image);
    if (!parsedImg) return text;
    return [
      { type: 'text', text },
      { type: 'image_url', image_url: { url: parsedImg.dataUrl } }
    ];
  }

  static async runOpenAiCompatLoop({
    config,
    systemPrompt,
    history,
    userMessage,
    image,
    authUser,
    signal,
    stream,
    onStatus,
    onDelta
  }) {
    const endpoint = config.baseUrl;
    if (!endpoint) {
      throw new ProviderError('AI_NOT_CONFIGURED', `No API endpoint configured for provider "${config.provider}".`, {
        statusCode: 503,
        retryable: false
      });
    }

    const messages = [
      { role: 'system', content: systemPrompt },
      ...history.map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: String(m.content || '')
      })),
      { role: 'user', content: this.buildOpenAiUserContent(userMessage, image) }
    ];

    const tools = toOpenAiToolSchemas(TOOL_DECLARATIONS);

    const usedTools = [];
    const sources = [];
    const maxRounds = 5;

    for (let round = 0; round < maxRounds; round++) {
      const payload = {
        model: config.model,
        messages,
        tools,
        tool_choice: 'auto',
        temperature: 0.4,
        max_tokens: env.AI_MAX_TOKENS || 2048,
        ...(stream ? { stream: true } : {})
      };

      const res = await this.fetchWithRetry(
        endpoint,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${config.apiKey}`
          },
          body: JSON.stringify(payload)
        },
        { provider: config.provider, signal }
      );

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw classifyProviderHttpError(res.status, errData?.error?.message || errData?.message || '', config.provider);
      }

      if (!stream) {
        let data;
        try {
          data = await res.json();
        } catch {
          throw new ProviderError('AI_BAD_RESPONSE', `Malformed JSON response from ${config.provider}.`);
        }

        const choiceMsg = data?.choices?.[0]?.message;
        const toolCalls = choiceMsg?.tool_calls || [];

        if (toolCalls.length > 0) {
          messages.push(choiceMsg);
          for (const tc of toolCalls) {
            const fnName = tc.function?.name;
            let parsedArgs = {};
            try {
              parsedArgs = tc.function?.arguments ? JSON.parse(tc.function.arguments) : {};
            } catch {
              parsedArgs = {};
            }
            usedTools.push(fnName);
            const toolResult = await SmartMeritxToolsService.executeTool(fnName, parsedArgs, authUser);
            this.collectWebSources(fnName, toolResult, sources);
            messages.push({
              role: 'tool',
              tool_call_id: tc.id,
              content: JSON.stringify(toolResult)
            });
          }
          continue;
        }

        const replyText = String(choiceMsg?.content || '').trim();
        if (!replyText) {
          throw new ProviderError('AI_BAD_RESPONSE', `Empty response received from ${config.provider}.`);
        }

        return {
          ok: true,
          reply: replyText,
          provider: config.provider,
          model: config.model,
          usedTools: Array.from(new Set(usedTools)),
          webSearchUsed: usedTools.includes('webSearch'),
          sources
        };
      }

      // Streaming SSE handling for OpenAI-compatible APIs
      let streamedText = '';
      const toolCallsByIndex = new Map();

      await this.readSseEvents(res.body, async (rawData) => {
        if (rawData === '[DONE]') return;
        let chunk;
        try {
          chunk = JSON.parse(rawData);
        } catch {
          return;
        }

        const delta = chunk?.choices?.[0]?.delta;
        if (!delta) return;

        if (typeof delta.content === 'string' && delta.content.length > 0) {
          streamedText += delta.content;
          if (onDelta) onDelta(delta.content);
        }

        if (Array.isArray(delta.tool_calls)) {
          for (const tcDelta of delta.tool_calls) {
            const idx = tcDelta.index ?? 0;
            const existing = toolCallsByIndex.get(idx) || {
              id: tcDelta.id || `call_${idx}`,
              type: 'function',
              function: { name: '', arguments: '' }
            };
            if (tcDelta.id) existing.id = tcDelta.id;
            if (tcDelta.function?.name) existing.function.name += tcDelta.function.name;
            if (tcDelta.function?.arguments) existing.function.arguments += tcDelta.function.arguments;
            toolCallsByIndex.set(idx, existing);
          }
        }
      });

      const assembledToolCalls = Array.from(toolCallsByIndex.values()).filter((t) => t.function?.name);
      if (assembledToolCalls.length > 0) {
        messages.push({
          role: 'assistant',
          content: streamedText || null,
          tool_calls: assembledToolCalls
        });
        for (const tc of assembledToolCalls) {
          const fnName = tc.function.name;
          let parsedArgs = {};
          try {
            parsedArgs = tc.function.arguments ? JSON.parse(tc.function.arguments) : {};
          } catch {
            parsedArgs = {};
          }
          usedTools.push(fnName);
          if (onStatus) onStatus({ stage: 'tool', tool: fnName });
          const toolResult = await SmartMeritxToolsService.executeTool(fnName, parsedArgs, authUser);
          this.collectWebSources(fnName, toolResult, sources);
          messages.push({
            role: 'tool',
            tool_call_id: tc.id,
            content: JSON.stringify(toolResult)
          });
        }
        if (onStatus) onStatus({ stage: 'thinking' });
        continue;
      }

      const finalReply = streamedText.trim();
      if (!finalReply) {
        throw new ProviderError('AI_BAD_RESPONSE', `Empty streaming response received from ${config.provider}.`);
      }

      return {
        ok: true,
        reply: finalReply,
        provider: config.provider,
        model: config.model,
        usedTools: Array.from(new Set(usedTools)),
        webSearchUsed: usedTools.includes('webSearch'),
        sources
      };
    }

    throw new ProviderError('AI_UPSTREAM_ERROR', 'Exceeded maximum tool execution rounds.');
  }
}
