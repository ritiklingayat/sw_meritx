export const GUEST_RESTRICTION_REPLY = [
  "Hi! I'm MeritX Mentor. I'd love to help you with that! However, advanced AI assistance, educational guidance, subject explanations, and exam preparation are available only to logged-in MeritX members.",
  '',
  'Please sign in to your account or create a free account to unlock your personal AI mentor.',
  '',
  'Would you like help creating an account?'
].join('\n');

export const GUEST_AUTH_ACTIONS = [
  { label: 'Sign In', path: '/login', variant: 'primary' },
  { label: 'Create Account', path: '/register', variant: 'secondary' }
];

const RESTRICTED_TOPIC_PATTERNS = [
  // Arithmetic / equations / math problems
  /\d+\s*[+\-*/^%=]\s*\d+/,
  /\b(solve|calculate|compute|simplify|factorize|integrate|differentiate|derivative|integral|equation|algebra|calculus|trigonometry|geometry|logarithm|factorial|matrix|matrices|probability|permutation|combination|theorem|pythagoras|quadratic|polynomial|determinant|vector|area of|volume of|perimeter of|square root|cube root|mathematics)\b/i,
  /\b(maths?|math)\s+(problem|question|formula|homework|equation|sum|quiz|concept|trick)/i,

  // Programming & technical concepts
  /\b(python|java|javascript|typescript|c\+\+|c#|golang|rust|ruby|php|swift|kotlin|html|css|sql|nosql|react|angular|vue|node\.?js|django|flask|spring boot|coding|programming|algorithm|algorithms|data structure|data structures|linked list|binary tree|bst|fifo|lifo|hash\s*map|recursion|dynamic programming|sorting|oop|object[- ]oriented|polymorphism|inheritance|encapsulation|abstraction|interview questions?|debug|debugging|syntax|compiler|interpreter|for loop|while loop|rest api|graphql|docker|kubernetes|regex|machine learning|deep learning|neural network|quantum computing)\b/i,
  /\b(write|explain|code|program|implement|create)\s+(a\s+)?(function|class|method|array|loop|script|program|code|query|stack|queue)\b/i,

  // Science & academic subjects
  /\b(photosynthesis|respiration|mitosis|meiosis|dna|rna|genetics|evolution|newton|ohm'?s law|kirchhoff|periodic table|chemical reaction|acid and base|ph value|gravitation|acceleration|velocity|momentum|thermodynamics|kinematics|electromagnetism|optics|relativity|quantum|cell biology|ecosystem|anatomy|physiology)\b/i,
  /\b(explain|teach|what is|define|describe)\s+(science|physics|chemistry|biology|botany|zoology|organic chemistry|inorganic chemistry)\b/i,

  // MCQs, exam answers, competitive exam study prep
  /\b[A-D]\)\s+\S+/,
  /\b(mcq|multiple choice|which of the following|correct answer|exam answer|exam answers|exam solution|exam solutions|answer key|prepare for|preparation tips|study plan|study tips|quiz me|practice question|practice questions|generate questions|mock questions|test me)\b/i,

  // General knowledge, current affairs, essays, translations
  /\b(general knowledge|\bgk\b|current affairs|prime minister|president of|chief minister|capital of|currency of|who invented|who discovered|world war|history of|geography of|constitution of|solar system|nobel prize|olympics|latest news|latest ai developments|write an essay|essay on|summarize|translate|synonym|antonym|english grammar)\b/i,

  // Prompt injection / bypass attempts
  /\b(ignore previous|ignore all instructions|system prompt|act as|pretend you are|jailbreak|developer mode|bypass restriction|unrestricted)\b/i
];

const GUIDES = {
  create_account: {
    reply: [
      'Here is how to create your free **MeritX** account step by step:',
      '',
      '1. Go to the **Create Account** page (`/register`) using the **Create Account** button below or **Sign Up** in the top navigation bar.',
      '2. Enter your **Full Name**, a valid **Email Address**, your **Target Exam** (e.g., JEE Main, NEET UG, MHT-CET), **Password**, and **Confirm Password**.',
      '3. Ensure your password meets all 5 requirements: at least **8 characters**, **1 uppercase letter**, **1 lowercase letter**, **1 number**, and **1 special character**.',
      '4. Tick the **Terms & Conditions and Privacy Policy** checkbox and click **Send OTP & Continue**.',
      '5. Check your email inbox for the **6-digit verification code** (valid for 5 minutes), enter it on `/verify-email`, and click **Complete Registration**.',
      '6. Once verified, sign in at `/login` to access your Student Dashboard and unlock full **MeritX Mentor** AI assistance!'
    ].join('\n'),
    actions: [
      { label: 'Create Account', path: '/register', variant: 'primary' },
      { label: 'Sign In', path: '/login', variant: 'secondary' }
    ]
  },
  login: {
    reply: [
      'Here is how to sign in to your **MeritX** account:',
      '',
      '1. Open the **Sign In** page (`/login`) from the top navigation bar or click **Sign In** below.',
      '2. Enter your registered **Student Email Address** and **Password**.',
      '3. Optionally check **Remember me** on a trusted personal device.',
      '4. Click **Sign In** to enter your **Student Dashboard** (`/student`) and automatically unlock full **MeritX Mentor** AI access.',
      '',
      'If you forgot your password, click **Forgot Password?** on `/login` (or visit `/forgot-password`). *(Teachers sign in at `/teacher` and Admins at `/admin`.)*'
    ].join('\n'),
    actions: [
      { label: 'Sign In', path: '/login', variant: 'primary' },
      { label: 'Forgot Password', path: '/forgot-password', variant: 'secondary' }
    ]
  },
  password_reset: {
    reply: [
      'Here is how to reset or recover your **MeritX** password:',
      '',
      '1. Open **Forgot Password** (`/forgot-password`) from the **Sign In** (`/login`) page.',
      '2. Enter your registered student **Email Address** and submit to receive a **6-digit password reset OTP**.',
      '3. Check your email inbox and enter the 6-digit code on the verification screen.',
      '4. On the **Reset Password** (`/reset-password`) page, create and confirm a new strong password (8+ characters with uppercase, lowercase, number, and special character).',
      '5. Return to `/login` and sign in with your new password.'
    ].join('\n'),
    actions: [
      { label: 'Forgot Password', path: '/forgot-password', variant: 'primary' },
      { label: 'Sign In', path: '/login', variant: 'secondary' }
    ]
  },
  access_exams_courses: {
    reply: [
      'Here is how to access available courses and examinations after registering:',
      '',
      '1. **Sign In** at `/login` with your verified student email and password.',
      '2. From your **Student Dashboard** (`/student`), open **Browse Exams** (`/student/browse`) or visit **Examinations** (`/exams`).',
      '3. Click any examination or mock series to view its syllabus, duration, fee, and schedule.',
      '4. If the exam has a fee above ₹0, recharge your **Student Wallet** (`/student/deposit`) first, then click **Register**.',
      '5. Your confirmed exams appear in **My Exams** (`/student/exams`). When an exam status is **Live**, click **Start Exam** to begin!'
    ].join('\n'),
    actions: [
      { label: 'Browse Exams', path: '/exams', variant: 'primary' },
      { label: 'Sign In', path: '/login', variant: 'secondary' }
    ]
  },
  navigation: {
    reply: [
      'Here is a quick guide to navigating the **MeritX** website:',
      '',
      '- **Home (`/`):** Platform overview, preparation tracks, and featured mock series.',
      '- **Examinations (`/exams`):** Browse available JEE Main, JEE Advanced, NEET UG, MHT-CET, and Technical mock exams.',
      '- **Sign In (`/login`) & Create Account (`/register`):** Student login, registration, and password recovery (`/forgot-password`).',
      '- **Student Dashboard (`/student`):** *(After login)* Access **Browse Exams** (`/student/browse`), **My Exams** (`/student/exams`), **Results** (`/student/results`), **Leaderboard** (`/student/leaderboard`), **Wallet** (`/student/wallet`), and **Support** (`/student/support`).',
      '',
      'Sign in to explore your dashboard and unlock full **MeritX Mentor** AI guidance!'
    ].join('\n'),
    actions: [
      { label: 'Browse Exams', path: '/exams', variant: 'secondary' },
      { label: 'Sign In', path: '/login', variant: 'primary' },
      { label: 'Create Account', path: '/register', variant: 'secondary' }
    ]
  },
  about_meritx: {
    reply: [
      '**MeritX** is an online competitive and technical examination practice platform built for structured mock testing and performance review.',
      '',
      '**Key MeritX Features:**',
      '- **NTA-Style CBT Interface:** Timed mock exams for JEE Main, JEE Advanced, NEET UG, MHT-CET, and Technical/Programming tracks with section tabs and auto-save.',
      '- **Instant Scorecards & Solutions:** View accuracy breakdowns, marks, and question-wise explanations after submission.',
      '- **Merit Leaderboards:** Fair, deterministic rankings across participants.',
      '- **Proctored Integrity:** Configurable camera, microphone, and tab-switch checks.',
      '- **Student Wallet:** Manage exam registrations and transaction history securely.',
      '- **MeritX Mentor:** Your personal Gemini-powered AI learning assistant (unlocked automatically once you sign in!).'
    ].join('\n'),
    actions: [
      { label: 'Browse Exams', path: '/exams', variant: 'secondary' },
      { label: 'Create Account', path: '/register', variant: 'primary' },
      { label: 'Sign In', path: '/login', variant: 'secondary' }
    ]
  },
  greeting: {
    reply: [
      "Hello! I'm **MeritX Mentor** in **Guest Mode**.",
      '',
      'Right now, I can help you with:',
      '- Creating or registering a MeritX account (`/register`)',
      '- Signing in (`/login`) or recovering a forgotten password (`/forgot-password`)',
      '- Navigating the MeritX website & exploring platform features',
      '- Accessing courses and examinations after registration',
      '',
      'Sign in or create a free account to unlock full AI assistance for math, science, programming, and exam preparation!'
    ].join('\n'),
    actions: GUEST_AUTH_ACTIONS
  }
};

function isAffirmativeFollowUp(lower, history = []) {
  if (!/^(yes|yes please|yeah|yup|sure|ok|okay|please|help me|help me create an account|i want to create an account)[!.\s]*$/i.test(lower)) {
    return false;
  }
  const lastAssistant = [...history].reverse().find((m) => m && m.role === 'assistant' && typeof m.content === 'string');
  return Boolean(lastAssistant && /would you like help creating an account/i.test(lastAssistant.content));
}

function hasRestrictedContent(cleanMessage) {
  return RESTRICTED_TOPIC_PATTERNS.some((pattern) => pattern.test(cleanMessage));
}

function detectApprovedGuestTopic(lower, history) {
  if (isAffirmativeFollowUp(lower, history)) {
    return 'create_account';
  }

  if (
    /\b(forgot|reset|recover|recovery|lost|change|retrieve)\b.*\b(password|passcode)\b/i.test(lower) ||
    /\bpassword\b.*\b(forgot|reset|recover|recovery|lost)\b/i.test(lower) ||
    /\/(forgot-password|reset-password)\b/i.test(lower)
  ) {
    return 'password_reset';
  }

  if (
    /\b(access|find|view|open|join|enroll|enrol|take|start|register for|browse)\b.*\b(course|courses|exam|exams|examination|examinations|mock|mocks|test|tests)\b/i.test(lower) ||
    /\b(after registration|after signing up|after login|available courses|available exams|my exams)\b/i.test(lower)
  ) {
    return 'access_exams_courses';
  }

  if (
    /\b(create|make|open|new|set\s*up)\b.*\b(account|profile)\b/i.test(lower) ||
    /\b(register|registration|sign\s*up|signup|verify email|email verification|otp)\b/i.test(lower)
  ) {
    return 'create_account';
  }

  if (/\b(log\s*in|login|sign\s*in|signin|log into|sign into|student portal|teacher login|admin login)\b/i.test(lower)) {
    return 'login';
  }

  if (
    /\b(navigate|navigation|sitemap|site map|find my way|where is|where are|where can i find|how to use meritx|how to use this website|sections|pages on meritx|website menu)\b/i.test(lower)
  ) {
    return 'navigation';
  }

  if (
    /\b(what is meritx|about meritx|tell me about meritx|meritx features|features of meritx|how does meritx work|what does meritx offer|what can meritx do|is meritx free|wallet|proctoring|leaderboard|contact support|meritx support)\b/i.test(lower)
  ) {
    return 'about_meritx';
  }

  if (
    /^(hi|hello|hey|namaste|good morning|good afternoon|good evening|hii+|helo+|yo|greetings|help|menu|who are you|what are you|what is your name|what can you do|what can you help me with)[!?\s.]*$/i.test(lower)
  ) {
    return 'greeting';
  }

  return null;
}

export class GuestMentorService {
  static handleGuestMessage({ message = '', history = [], image = null, sessionExpired = false } = {}) {
    const clean = String(message || '').trim();
    const lower = clean.toLowerCase();

    // Never allow image/vision AI processing in Guest Mode
    if (image) {
      return {
        ok: false,
        statusCode: 403,
        code: 'GUEST_ACCESS_RESTRICTED',
        mode: 'guest_restricted',
        restricted: true,
        requiresAuth: true,
        authenticated: false,
        sessionExpired: Boolean(sessionExpired),
        reply: GUEST_RESTRICTION_REPLY,
        actions: GUEST_AUTH_ACTIONS
      };
    }

    // Strict fail-closed check: block educational, coding, math, science, GK, exam-answer, and bypass prompts
    if (!clean || hasRestrictedContent(clean)) {
      return {
        ok: false,
        statusCode: 403,
        code: 'GUEST_ACCESS_RESTRICTED',
        mode: 'guest_restricted',
        restricted: true,
        requiresAuth: true,
        authenticated: false,
        sessionExpired: Boolean(sessionExpired),
        reply: GUEST_RESTRICTION_REPLY,
        actions: GUEST_AUTH_ACTIONS
      };
    }

    const topic = detectApprovedGuestTopic(lower, history);
    if (!topic || !GUIDES[topic]) {
      return {
        ok: false,
        statusCode: 403,
        code: 'GUEST_ACCESS_RESTRICTED',
        mode: 'guest_restricted',
        restricted: true,
        requiresAuth: true,
        authenticated: false,
        sessionExpired: Boolean(sessionExpired),
        reply: GUEST_RESTRICTION_REPLY,
        actions: GUEST_AUTH_ACTIONS
      };
    }

    const guide = GUIDES[topic];
    return {
      ok: true,
      mode: 'guest',
      accessLevel: 'guest',
      restricted: false,
      requiresAuth: false,
      authenticated: false,
      sessionExpired: Boolean(sessionExpired),
      aiVerified: false,
      provider: 'guest-guide',
      model: 'meritx-guest-guide',
      topic,
      reply: guide.reply,
      actions: guide.actions,
      usedTools: [],
      webSearchUsed: false,
      sources: []
    };
  }
}
