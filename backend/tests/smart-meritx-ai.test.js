import test from 'node:test';
import assert from 'node:assert';
import app from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { SmartMeritxToolsService, TOOL_DECLARATIONS } from '../src/services/smartMeritxTools.service.js';
import { AiProviderService } from '../src/services/aiProvider.service.js';
import { WebSearchService } from '../src/services/webSearch.service.js';
import { buildSystemPrompt } from '../src/services/smartMeritx.service.js';
import { env } from '../src/config/env.js';

async function callApi(path, options = {}) {
  const server = app.listen(0);
  const port = server.address().port;
  const url = `http://127.0.0.1:${port}${path}`;
  try {
    const res = await fetch(url, {
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      },
      body: options.body ? JSON.stringify(options.body) : undefined
    });
    const text = await res.text();
    let data = {};
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }
    return { status: res.status, ok: res.ok, data, raw: text };
  } finally {
    server.close();
  }
}

test('Smart MeritX System Prompt - General-Purpose ChatGPT-Like Assistant & Unrestrictive Rules', () => {
  const prompt = buildSystemPrompt(null);
  assert(prompt.includes('general-purpose intelligent assistant'));
  assert(prompt.includes('NOT restricted to MeritX-related queries'));
  assert(prompt.includes('Correct Answer:'));
  assert(prompt.includes('webSearch'));
  assert(!prompt.includes('guide back to MeritX'));
  assert(TOOL_DECLARATIONS.some((t) => t.name === 'webSearch'));
});

test('Smart MeritX Tools - Retrieves Live Exam Count & Catalog from Database', async () => {
  const dbCount = await prisma.exam.count({ where: { status: { not: 'archived' } } });
  const catalog = await SmartMeritxToolsService.getAvailableExams();

  assert.strictEqual(catalog.counts.totalNonArchived, dbCount);
  assert(Array.isArray(catalog.exams));
  assert(catalog.exams.length === dbCount);
  assert(catalog.currentTimeIST);
});

test('Smart MeritX Tools - Retrieves Actual Exam Price, Duration & Schedule', async () => {
  const jeePrice = await SmartMeritxToolsService.getExamPrice({ examIdOrQuery: 'jee-main-01' });
  assert.strictEqual(jeePrice.found, true);
  assert(jeePrice.matches.length >= 1);
  assert.strictEqual(typeof jeePrice.matches[0].feeInINR, 'number');

  const ambigJee = await SmartMeritxToolsService.getExamDetails({ examIdOrQuery: 'JEE' });
  assert.strictEqual(ambigJee.found, true);
  assert(ambigJee.ambiguous === true || ambigJee.exam);
});

test('Smart MeritX Tools - Strict Auth & Privacy Guard on Student Data', async () => {
  const guestReg = await SmartMeritxToolsService.getStudentRegisteredExams(null);
  assert.strictEqual(guestReg.authenticated, false);

  const guestWallet = await SmartMeritxToolsService.getStudentWalletBalance(null);
  assert.strictEqual(guestWallet.authenticated, false);

  const adminWallet = await SmartMeritxToolsService.getStudentWalletBalance({ id: 'admin-1', role: 'ADMIN' });
  assert.strictEqual(adminWallet.isStudent, false);

  const lb = await SmartMeritxToolsService.getExamLeaderboard({});
  if (lb.found && lb.topThree.length > 0) {
    assert.strictEqual(lb.topThree[0].studentEmail, undefined);
    assert.strictEqual(lb.topThree[0].studentId, undefined);
  }
});

test('Smart MeritX WebSearch - Live Web Search Returns Real Results & URLs', async () => {
  const result = await WebSearchService.search('quantum computing');
  assert.strictEqual(typeof result.available, 'boolean');
  assert(result.searchedAtIST);
  if (result.available) {
    assert(Array.isArray(result.results) && result.results.length > 0);
    assert(result.results[0].url.startsWith('http'));
    assert(result.results[0].title.length > 0);
  }
});

test('Smart MeritX API - Validation, Status & Honest Unconfigured Error (No Fake Replies)', async () => {
  const origGemini = env.GEMINI_API_KEY;
  const origOpenAi = env.OPENAI_API_KEY;
  const origGroq = env.GROQ_API_KEY;
  const origOr = env.OPENROUTER_API_KEY;
  const origAi = env.AI_API_KEY;

  try {
    env.GEMINI_API_KEY = '';
    env.OPENAI_API_KEY = '';
    env.GROQ_API_KEY = '';
    env.OPENROUTER_API_KEY = '';
    env.AI_API_KEY = '';

    const statusRes = await callApi('/api/ai/status');
    assert.strictEqual(statusRes.status, 200);
    assert.strictEqual(statusRes.data.assistant, 'Smart MeritX');
    assert.strictEqual(statusRes.data.configured, false);
    assert.strictEqual(statusRes.data.apiKey, undefined);
    assert(statusRes.data.capabilities.streaming === true);
    assert(statusRes.data.capabilities.webSearch === true);

    const emptyRes = await callApi('/api/ai/chat', {
      method: 'POST',
      body: { message: '   ' }
    });
    assert.strictEqual(emptyRes.status, 422);

    const unconfiguredRes = await callApi('/api/ai/chat', {
      method: 'POST',
      body: { message: 'What is artificial intelligence?' }
    });
    assert.strictEqual(unconfiguredRes.status, 503);
    assert.strictEqual(unconfiguredRes.data.success, false);
    assert.strictEqual(unconfiguredRes.data.error, 'AI_NOT_CONFIGURED');
    assert(/not configured/i.test(unconfiguredRes.data.message));
  } finally {
    env.GEMINI_API_KEY = origGemini;
    env.OPENAI_API_KEY = origOpenAi;
    env.GROQ_API_KEY = origGroq;
    env.OPENROUTER_API_KEY = origOr;
    env.AI_API_KEY = origAi;
  }
});

test('Smart MeritX AI Provider - Gemini Tool Calling (MeritX + WebSearch), Vision & Follow-up Context', async () => {
  const origKey = env.GEMINI_API_KEY;
  const origProvider = env.AI_PROVIDER;
  const origFetch = globalThis.fetch;

  let callNum = 0;
  let capturedBodies = [];
  try {
    env.AI_PROVIDER = 'gemini';
    env.GEMINI_API_KEY = 'test-mocked-gemini-key';

    globalThis.fetch = async (url, init) => {
      const urlStr = String(url);
      if (urlStr.includes('generativelanguage.googleapis.com')) {
        callNum += 1;
        capturedBodies.push(JSON.parse(init.body));
        if (callNum === 1) {
          return new Response(
            JSON.stringify({
              candidates: [
                {
                  content: {
                    role: 'model',
                    parts: [{ functionCall: { name: 'getAvailableExams', args: {} } }]
                  }
                }
              ]
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  role: 'model',
                  parts: [{ text: '**Correct Answer: B. Queue**\n\nA queue follows FIFO.' }]
                }
              }
            ]
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return origFetch(url, init);
    };

    const result = await AiProviderService.chatWithTools({
      systemPrompt: 'Test system prompt',
      history: [
        { role: 'user', content: 'What is machine learning?' },
        { role: 'assistant', content: 'ML has supervised, unsupervised, and reinforcement learning.' }
      ],
      userMessage: 'Which data structure follows FIFO? A) Stack B) Queue C) Tree D) Graph',
      image: { dataUrl: 'data:image/png;base64,iVBORw0KGgo=' },
      authUser: null
    });

    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.provider, 'gemini');
    assert(result.usedTools.includes('getAvailableExams'));
    assert(result.reply.includes('Queue'));

    // Verify conversation history and inlineData image were passed to Gemini
    const firstPayload = capturedBodies[0];
    assert.strictEqual(firstPayload.contents.length, 3);
    assert.strictEqual(firstPayload.contents[2].parts[1].inlineData.mimeType, 'image/png');
  } finally {
    env.GEMINI_API_KEY = origKey;
    env.AI_PROVIDER = origProvider;
    globalThis.fetch = origFetch;
  }
});

test('Smart MeritX AI Provider - OpenAI SSE Streaming Endpoint & Error Classification', async () => {
  const origKey = env.OPENAI_API_KEY;
  const origProvider = env.AI_PROVIDER;
  const origFetch = globalThis.fetch;

  try {
    env.AI_PROVIDER = 'openai';
    env.OPENAI_API_KEY = 'test-mocked-openai-key';

    // 1. Test SSE Streaming via /api/ai/chat/stream
    globalThis.fetch = async (url, init) => {
      if (String(url).includes('api.openai.com')) {
        const body = JSON.parse(init.body);
        assert.strictEqual(body.stream, true);
        const ssePayload = [
          'data: {"choices":[{"delta":{"content":"Java is "}}]}\n\n',
          'data: {"choices":[{"delta":{"content":"an object-oriented language."}}]}\n\n',
          'data: [DONE]\n\n'
        ].join('');
        return new Response(ssePayload, {
          status: 200,
          headers: { 'Content-Type': 'text/event-stream' }
        });
      }
      return origFetch(url, init);
    };

    const streamRes = await callApi('/api/ai/chat/stream', {
      method: 'POST',
      body: { message: 'What is Java?' }
    });
    assert.strictEqual(streamRes.status, 200);
    assert(streamRes.raw.includes('event: delta'));
    assert(streamRes.raw.includes('event: done'));
    assert(streamRes.raw.includes('Java is an object-oriented language.'));

    // 2. Test 401 Invalid Key classification (never leaks API key)
    globalThis.fetch = async (url, init) => {
      if (String(url).includes('api.openai.com')) {
        return new Response(JSON.stringify({ error: { message: 'Incorrect API key provided' } }), { status: 401 });
      }
      return origFetch(url, init);
    };
    const invalidKeyRes = await callApi('/api/ai/chat', {
      method: 'POST',
      body: { message: 'Hello' }
    });
    assert.strictEqual(invalidKeyRes.status, 503);
    assert.strictEqual(invalidKeyRes.data.error, 'AI_INVALID_KEY');
    assert(!JSON.stringify(invalidKeyRes.data).includes('test-mocked-openai-key'));

    // 3. Test 429 Quota Exceeded classification
    globalThis.fetch = async (url, init) => {
      if (String(url).includes('api.openai.com')) {
        return new Response(JSON.stringify({ error: { message: 'You exceeded your current quota' } }), { status: 429 });
      }
      return origFetch(url, init);
    };
    const quotaRes = await callApi('/api/ai/chat', {
      method: 'POST',
      body: { message: 'Hello' }
    });
    assert.strictEqual(quotaRes.status, 429);
    assert.strictEqual(quotaRes.data.error, 'AI_QUOTA_EXCEEDED');
  } finally {
    env.OPENAI_API_KEY = origKey;
    env.AI_PROVIDER = origProvider;
    globalThis.fetch = origFetch;
  }
});
