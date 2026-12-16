import test from 'node:test';
import assert from 'node:assert';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { SmartMeritxToolsService, TOOL_DECLARATIONS } from '../src/services/smartMeritxTools.service.js';
import { AiProviderService } from '../src/services/aiProvider.service.js';
import { WebSearchService } from '../src/services/webSearch.service.js';
import { buildSystemPrompt } from '../src/services/smartMeritx.service.js';
import { GuestMentorService, GUEST_RESTRICTION_REPLY } from '../src/services/guestMentor.service.js';
import { AuthService } from '../src/services/auth.service.js';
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

async function getTestAuthContext() {
  const origFindUnique = prisma.user.findUnique;
  const mockStudent = {
    id: 'test-student-mentor-1',
    name: 'Aarav Sharma',
    email: 'aarav.mentor.test@meritx.demo',
    role: 'STUDENT',
    isActive: true
  };
  prisma.user.findUnique = async ({ where }) => {
    if (where?.id === mockStudent.id) return mockStudent;
    return origFindUnique.call(prisma.user, { where });
  };
  const { token } = AuthService.generateTokens(mockStudent);
  return {
    student: mockStudent,
    token,
    restore: () => {
      prisma.user.findUnique = origFindUnique;
    }
  };
}

test('MeritX Mentor System Prompt - Authenticated Full AI Mentor & Tools', () => {
  const prompt = buildSystemPrompt({ name: 'Aarav', role: 'STUDENT' });
  assert(prompt.includes('MeritX Mentor'));
  assert(prompt.includes('NOT restricted to MeritX-related queries for authenticated members'));
  assert(prompt.includes('Correct Answer:'));
  assert(prompt.includes('webSearch'));
  assert(TOOL_DECLARATIONS.some((t) => t.name === 'webSearch'));
});

test('MeritX Mentor Guest Mode - Allows Approved MeritX Account & Navigation Topics Only', () => {
  const approvedPrompts = [
    'How do I create a MeritX account?',
    'How do I register on MeritX?',
    'How do I log in?',
    'How can I reset my forgotten password?',
    'How do I navigate the MeritX website?',
    'What is MeritX and what are its features?',
    'How can I access available courses and examinations after registration?'
  ];

  for (const q of approvedPrompts) {
    const res = GuestMentorService.handleGuestMessage({ message: q });
    assert.strictEqual(res.ok, true, `Expected guest topic to be allowed: ${q}`);
    assert.strictEqual(res.restricted, false);
    assert.strictEqual(res.mode, 'guest');
    assert(res.reply.length > 20);
  }

  // Affirmative follow-up after restriction message offers account creation guide
  const followUp = GuestMentorService.handleGuestMessage({
    message: 'Yes please',
    history: [{ role: 'assistant', content: GUEST_RESTRICTION_REPLY }]
  });
  assert.strictEqual(followUp.ok, true);
  assert.strictEqual(followUp.topic, 'create_account');
});

test('MeritX Mentor Guest Mode - Blocks Math, Programming, Science, GK, Exam Prep & Images', () => {
  const blockedPrompts = [
    'Solve this mathematics problem: 2x + 5 = 15',
    'Explain Python programming',
    'Give me Java interview questions',
    'Explain science concepts like photosynthesis',
    'Answer my general knowledge questions: Who is the Prime Minister of India?',
    'Help me prepare for competitive examinations',
    'Give me exam answers or solutions',
    'Which data structure follows FIFO? A) Stack B) Queue C) Tree D) Graph',
    'How do I create a Python dictionary?',
    'How to register an event listener in JavaScript?',
    'How to create a MeritX account and also solve 15 + 27?'
  ];

  for (const q of blockedPrompts) {
    const res = GuestMentorService.handleGuestMessage({ message: q });
    assert.strictEqual(res.ok, false, `Expected guest prompt to be blocked: ${q}`);
    assert.strictEqual(res.statusCode, 403);
    assert.strictEqual(res.restricted, true);
    assert.strictEqual(res.requiresAuth, true);
    assert.strictEqual(res.reply, GUEST_RESTRICTION_REPLY);
    assert(Array.isArray(res.actions) && res.actions.some((a) => a.path === '/login'));
    assert(Array.isArray(res.actions) && res.actions.some((a) => a.path === '/register'));
  }

  const imageBlocked = GuestMentorService.handleGuestMessage({
    message: 'Check this',
    image: { dataUrl: 'data:image/png;base64,iVBORw0KGgo=' }
  });
  assert.strictEqual(imageBlocked.ok, false);
  assert.strictEqual(imageBlocked.restricted, true);
});

test('MeritX Mentor Tools - Retrieves Live Exam Count & Catalog from Database', async () => {
  const dbCount = await prisma.exam.count({ where: { status: { not: 'archived' } } });
  const catalog = await SmartMeritxToolsService.getAvailableExams();

  assert.strictEqual(catalog.counts.totalNonArchived, dbCount);
  assert(Array.isArray(catalog.exams));
  assert(catalog.exams.length === dbCount);
  assert(catalog.currentTimeIST);

  if (catalog.exams.length > 0) {
    const firstExam = catalog.exams[0];
    const priceRes = await SmartMeritxToolsService.getExamPrice({ examIdOrQuery: firstExam.id });
    assert.strictEqual(priceRes.found, true);
    assert(priceRes.matches.length >= 1);
    assert.strictEqual(typeof priceRes.matches[0].feeInINR, 'number');
  }
});

test('MeritX Mentor Tools - Strict Auth & Privacy Guard on Student Data', async () => {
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

test('MeritX Mentor WebSearch - Live Web Search Returns Real Results & URLs', async () => {
  const result = await WebSearchService.search('quantum computing');
  assert.strictEqual(typeof result.available, 'boolean');
  assert(result.searchedAtIST);
  if (result.available) {
    assert(Array.isArray(result.results) && result.results.length > 0);
    assert(result.results[0].url.startsWith('http'));
    assert(result.results[0].title.length > 0);
  }
});

test('MeritX Mentor Backend Security - Direct API Requests Without Auth & Session Expiry', async () => {
  const origGemini = env.GEMINI_API_KEY;
  const origProvider = env.AI_PROVIDER;
  const origFetch = globalThis.fetch;
  let geminiCalled = false;

  try {
    env.AI_PROVIDER = 'gemini';
    env.GEMINI_API_KEY = 'test-secret-gemini-key';

    globalThis.fetch = async (url, init) => {
      if (String(url).includes('generativelanguage.googleapis.com')) {
        geminiCalled = true;
      }
      return origFetch(url, init);
    };

    // 1. Guest status check
    const statusRes = await callApi('/api/ai/status');
    assert.strictEqual(statusRes.status, 200);
    assert.strictEqual(statusRes.data.assistant, 'MeritX Mentor');
    assert.strictEqual(statusRes.data.authenticated, false);
    assert.strictEqual(statusRes.data.mode, 'guest');
    assert.strictEqual(statusRes.data.apiKey, undefined);
    assert.strictEqual(statusRes.data.capabilities.generalAssistant, false);

    // 2. Guest allowed help via /api/ai/chat (no Gemini call)
    const guestHelpRes = await callApi('/api/ai/chat', {
      method: 'POST',
      body: { message: 'How do I create a MeritX account?' }
    });
    assert.strictEqual(guestHelpRes.status, 200);
    assert.strictEqual(guestHelpRes.data.mode, 'guest');
    assert.strictEqual(guestHelpRes.data.restricted, false);
    assert(guestHelpRes.data.reply.includes('/register'));
    assert.strictEqual(geminiCalled, false);

    // 3. Direct API call without auth for math/programming/GK -> 403 Denied, no Gemini call
    for (const restrictedMsg of [
      'Solve 2x + 5 = 15',
      'Explain Python programming',
      'Who is the president of India?'
    ]) {
      const deniedRes = await callApi('/api/ai/chat', {
        method: 'POST',
        body: { message: restrictedMsg }
      });
      assert.strictEqual(deniedRes.status, 403);
      assert.strictEqual(deniedRes.data.success, false);
      assert.strictEqual(deniedRes.data.error, 'GUEST_ACCESS_RESTRICTED');
      assert.strictEqual(deniedRes.data.restricted, true);
      assert.strictEqual(deniedRes.data.requiresAuth, true);
      assert.strictEqual(deniedRes.data.reply, GUEST_RESTRICTION_REPLY);
    }

    // 4. Direct streaming API call without auth -> 403 Denied, no Gemini call
    const streamDenied = await callApi('/api/ai/chat/stream', {
      method: 'POST',
      body: { message: 'Explain Java OOP' }
    });
    assert.strictEqual(streamDenied.status, 403);
    assert.strictEqual(streamDenied.data.error, 'GUEST_ACCESS_RESTRICTED');
    assert.strictEqual(geminiCalled, false);

    // 5. Expired JWT restores guest restrictions
    const expiredToken = jwt.sign(
      { userId: 'expired-u1', email: 'exp@meritx.demo', role: 'STUDENT' },
      env.JWT_SECRET,
      { expiresIn: -10 }
    );
    const expiredStatus = await callApi('/api/ai/status', {
      headers: { Authorization: `Bearer ${expiredToken}` }
    });
    assert.strictEqual(expiredStatus.status, 200);
    assert.strictEqual(expiredStatus.data.authenticated, false);
    assert.strictEqual(expiredStatus.data.sessionExpired, true);
    assert.strictEqual(expiredStatus.data.mode, 'guest');

    const expiredChat = await callApi('/api/ai/chat', {
      method: 'POST',
      headers: { Authorization: `Bearer ${expiredToken}` },
      body: { message: 'Solve x^2 = 16' }
    });
    assert.strictEqual(expiredChat.status, 403);
    assert.strictEqual(expiredChat.data.sessionExpired, true);
    assert.strictEqual(expiredChat.data.error, 'GUEST_ACCESS_RESTRICTED');
    assert.strictEqual(geminiCalled, false);
  } finally {
    env.GEMINI_API_KEY = origGemini;
    env.AI_PROVIDER = origProvider;
    globalThis.fetch = origFetch;
  }
});

test('MeritX Mentor API - Authenticated Validation & Unconfigured AI Error (No Fake Replies)', async () => {
  const origGemini = env.GEMINI_API_KEY;
  const origOpenAi = env.OPENAI_API_KEY;
  const origGroq = env.GROQ_API_KEY;
  const origOr = env.OPENROUTER_API_KEY;
  const origAi = env.AI_API_KEY;
  const authCtx = await getTestAuthContext();

  try {
    env.GEMINI_API_KEY = '';
    env.OPENAI_API_KEY = '';
    env.GROQ_API_KEY = '';
    env.OPENROUTER_API_KEY = '';
    env.AI_API_KEY = '';

    const statusRes = await callApi('/api/ai/status', {
      headers: { Authorization: `Bearer ${authCtx.token}` }
    });
    assert.strictEqual(statusRes.status, 200);
    assert.strictEqual(statusRes.data.assistant, 'MeritX Mentor');
    assert.strictEqual(statusRes.data.authenticated, true);
    assert.strictEqual(statusRes.data.mode, 'authenticated');
    assert.strictEqual(statusRes.data.configured, false);
    assert.strictEqual(statusRes.data.apiKey, undefined);
    assert(statusRes.data.capabilities.generalAssistant === true);
    assert(statusRes.data.capabilities.streaming === true);
    assert(statusRes.data.capabilities.webSearch === true);

    const emptyRes = await callApi('/api/ai/chat', {
      method: 'POST',
      headers: { Authorization: `Bearer ${authCtx.token}` },
      body: { message: '   ' }
    });
    assert.strictEqual(emptyRes.status, 422);

    const unconfiguredRes = await callApi('/api/ai/chat', {
      method: 'POST',
      headers: { Authorization: `Bearer ${authCtx.token}` },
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
    authCtx.restore();
  }
});

test('MeritX Mentor Authenticated AI - Full Gemini Access (Math, Coding, GK, Tool Calling & Vision)', async () => {
  const origKey = env.GEMINI_API_KEY;
  const origProvider = env.AI_PROVIDER;
  const origFetch = globalThis.fetch;
  const authCtx = await getTestAuthContext();

  let callNum = 0;
  const capturedBodies = [];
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

    const apiRes = await callApi('/api/ai/chat', {
      method: 'POST',
      headers: { Authorization: `Bearer ${authCtx.token}` },
      body: {
        message: 'Which data structure follows FIFO? A) Stack B) Queue C) Tree D) Graph',
        history: [
          { role: 'user', content: 'What is machine learning?' },
          { role: 'assistant', content: 'ML has supervised, unsupervised, and reinforcement learning.' }
        ],
        image: { dataUrl: 'data:image/png;base64,iVBORw0KGgo=' }
      }
    });

    assert.strictEqual(apiRes.status, 200);
    assert.strictEqual(apiRes.data.ok, true);
    assert.strictEqual(apiRes.data.mode, 'ai');
    assert.strictEqual(apiRes.data.authenticated, true);
    assert.strictEqual(apiRes.data.provider, 'gemini');
    assert(apiRes.data.usedTools.includes('getAvailableExams'));
    assert(apiRes.data.reply.includes('Queue'));

    // Verify conversation history, system prompt with MeritX Mentor, and inlineData image passed to Gemini
    const firstPayload = capturedBodies[0];
    assert(firstPayload.systemInstruction.parts[0].text.includes('MeritX Mentor'));
    assert.strictEqual(firstPayload.contents.length, 3);
    assert.strictEqual(firstPayload.contents[2].parts[1].inlineData.mimeType, 'image/png');
  } finally {
    env.GEMINI_API_KEY = origKey;
    env.AI_PROVIDER = origProvider;
    globalThis.fetch = origFetch;
    authCtx.restore();
  }
});

test('MeritX Mentor Authenticated Streaming & Error Classification', async () => {
  const origKey = env.OPENAI_API_KEY;
  const origProvider = env.AI_PROVIDER;
  const origFetch = globalThis.fetch;
  const authCtx = await getTestAuthContext();

  try {
    env.AI_PROVIDER = 'openai';
    env.OPENAI_API_KEY = 'test-mocked-openai-key';

    // 1. Authenticated SSE Streaming via /api/ai/chat/stream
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
      headers: { Authorization: `Bearer ${authCtx.token}` },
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
      headers: { Authorization: `Bearer ${authCtx.token}` },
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
      headers: { Authorization: `Bearer ${authCtx.token}` },
      body: { message: 'Hello' }
    });
    assert.strictEqual(quotaRes.status, 429);
    assert.strictEqual(quotaRes.data.error, 'AI_QUOTA_EXCEEDED');
  } finally {
    env.OPENAI_API_KEY = origKey;
    env.AI_PROVIDER = origProvider;
    globalThis.fetch = origFetch;
    authCtx.restore();
  }
});
