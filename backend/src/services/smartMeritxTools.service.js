import { prisma } from '../config/prisma.js';
import { formatExam } from './exam.service.js';
import { WalletService } from './wallet.service.js';
import { StudentService } from './student.service.js';
import { LeaderboardService } from './leaderboard.service.js';
import { WebSearchService } from './webSearch.service.js';

function formatIstDateTime(isoString) {
  if (!isoString) return 'Not scheduled';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return String(isoString);
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
}

export function extractExamSchedule(exam) {
  const schedule = exam?.schedule && typeof exam.schedule === 'object' ? exam.schedule : {};
  let startsAt = schedule.startsAt || exam?.startsAt || null;

  if (!startsAt && exam?.date) {
    const timeStr = exam.time || '10:00 AM';
    const [tPart, modifier] = String(timeStr).trim().split(' ');
    let [h, m] = (tPart || '10:00').split(':').map(Number);
    if (modifier?.toUpperCase() === 'PM' && h < 12) h += 12;
    if (modifier?.toUpperCase() === 'AM' && h === 12) h = 0;
    const isoDate = `${exam.date}T${String(h || 0).padStart(2, '0')}:${String(m || 0).padStart(2, '0')}:00+05:30`;
    const parsed = new Date(isoDate);
    if (!Number.isNaN(parsed.getTime())) startsAt = parsed.toISOString();
  }

  let endsAt = schedule.endsAt || exam?.endsAt || null;
  if (!endsAt && startsAt) {
    const durationMins = Number(exam?.duration || 180);
    endsAt = new Date(new Date(startsAt).getTime() + durationMins * 60000).toISOString();
  }

  let registrationOpensAt = schedule.registrationOpensAt || null;
  let registrationClosesAt = schedule.registrationClosesAt || null;
  if (!registrationOpensAt && startsAt) {
    registrationOpensAt = new Date(new Date(startsAt).getTime() - 14 * 86400000).toISOString();
  }
  if (!registrationClosesAt && startsAt) {
    registrationClosesAt = new Date(new Date(startsAt).getTime() - 3600000).toISOString();
  }

  return {
    startsAt,
    endsAt,
    registrationOpensAt,
    registrationClosesAt
  };
}

export function computeExamScheduleStatus(exam, referenceDate = new Date()) {
  const nowMs = referenceDate.getTime();
  const { startsAt, endsAt, registrationOpensAt, registrationClosesAt } = extractExamSchedule(exam);

  const regStartMs = registrationOpensAt ? new Date(registrationOpensAt).getTime() : 0;
  const regEndMs = registrationClosesAt ? new Date(registrationClosesAt).getTime() : Infinity;
  const examStartMs = startsAt ? new Date(startsAt).getTime() : 0;
  const examEndMs = endsAt ? new Date(endsAt).getTime() : Infinity;

  const isCancelled = exam.status === 'cancelled';
  const isPublished = exam.status === 'published' || exam.status === 'completed';

  let examStatus = 'Scheduled';
  let isLive = false;
  let isStartingSoon = false;
  let isCompleted = false;

  if (isCancelled) {
    examStatus = 'Cancelled';
  } else if (exam.status === 'completed' || (examEndMs && isFinite(examEndMs) && nowMs > examEndMs)) {
    examStatus = 'Completed';
    isCompleted = true;
  } else if (examStartMs && nowMs >= examStartMs && (!examEndMs || nowMs <= examEndMs)) {
    examStatus = 'Live';
    isLive = true;
  } else if (examStartMs && examStartMs - nowMs <= 30 * 60 * 1000 && nowMs < examStartMs) {
    examStatus = 'Starting Soon';
    isStartingSoon = true;
  } else if (examStartMs && nowMs < examStartMs) {
    examStatus = 'Scheduled';
  }

  let registrationStatus = 'Registration Open';
  let isRegistrationOpen = true;
  if (isCancelled || isCompleted || !isPublished || exam.registrationOpen === false) {
    registrationStatus = 'Registration Closed';
    isRegistrationOpen = false;
  } else if (regStartMs && nowMs < regStartMs) {
    registrationStatus = 'Upcoming Registration';
    isRegistrationOpen = false;
  } else if (regEndMs && isFinite(regEndMs) && nowMs > regEndMs) {
    registrationStatus = 'Registration Closed';
    isRegistrationOpen = false;
  }

  return {
    startsAt,
    endsAt,
    registrationOpensAt,
    registrationClosesAt,
    startsAtIST: formatIstDateTime(startsAt),
    endsAtIST: formatIstDateTime(endsAt),
    registrationOpensAtIST: formatIstDateTime(registrationOpensAt),
    registrationClosesAtIST: formatIstDateTime(registrationClosesAt),
    examStatus,
    isLive,
    isStartingSoon,
    isCompleted,
    isCancelled,
    registrationStatus,
    isRegistrationOpen
  };
}

function summarizeExam(rawExam, referenceDate = new Date()) {
  const formatted = formatExam(rawExam);
  const sched = computeExamScheduleStatus(rawExam, referenceDate);
  const cfg = rawExam.configuration && typeof rawExam.configuration === 'object' ? rawExam.configuration : {};

  return {
    id: formatted.id,
    title: formatted.title,
    type: formatted.type,
    category: formatted.category,
    subject: formatted.subject,
    durationMinutes: formatted.duration,
    questionsCount: formatted.questions,
    totalMarks: formatted.marks,
    passingMarks: formatted.passingMarks,
    feeInINR: formatted.fee,
    feeDisplay: formatted.fee === 0 ? 'Free (₹0)' : `₹${formatted.fee}`,
    negativeMarking: Boolean(formatted.negativeMarking),
    negativeMarkValue: formatted.negativeMarkValue,
    maxAttempts: formatted.maxAttempts ?? 1,
    proctoringRequired: Boolean(formatted.proctoringRequired),
    cameraRequired: Boolean(formatted.cameraRequired),
    micRequired: Boolean(formatted.micRequired),
    status: formatted.status,
    examStatus: sched.examStatus,
    registrationStatus: sched.registrationStatus,
    isRegistrationOpen: sched.isRegistrationOpen,
    isLive: sched.isLive,
    isCompleted: sched.isCompleted,
    isCancelled: sched.isCancelled,
    startsAtIST: sched.startsAtIST,
    endsAtIST: sched.endsAtIST,
    registrationOpensAtIST: sched.registrationOpensAtIST,
    registrationClosesAtIST: sched.registrationClosesAtIST,
    description: formatted.description || '',
    syllabus: formatted.syllabus || '',
    instructions: Array.isArray(cfg.instructions) ? cfg.instructions : [],
    scoringRules: cfg.rules || null,
    registeredCount: formatted.registeredCount ?? 0,
    detailsPath: `/exams/${formatted.id}`
  };
}

async function fetchNonArchivedExams() {
  return prisma.exam.findMany({
    where: { status: { not: 'archived' } },
    orderBy: { createdAt: 'desc' }
  });
}

async function resolveExamMatches(examIdOrQuery) {
  const query = String(examIdOrQuery || '').trim();
  const exams = await fetchNonArchivedExams();
  if (!query) return [];

  const qLower = query.toLowerCase();
  const exact = exams.find((e) => e.id.toLowerCase() === qLower || (e.courseId && e.courseId.toLowerCase() === qLower));
  if (exact) return [exact];

  const tokens = qLower.split(/\s+/).filter((t) => t.length >= 2);
  const scored = exams
    .map((exam) => {
      const hay = `${exam.id} ${exam.title} ${exam.type} ${exam.category} ${exam.subject}`.toLowerCase();
      let score = 0;
      if (exam.title.toLowerCase().includes(qLower)) score += 10;
      if (exam.type.toLowerCase().includes(qLower)) score += 8;
      if (exam.subject.toLowerCase().includes(qLower)) score += 6;
      if (exam.category.toLowerCase().includes(qLower)) score += 5;
      for (const tok of tokens) {
        if (hay.includes(tok)) score += 2;
      }
      return { exam, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.map((s) => s.exam);
}

const PLATFORM_HELP_GUIDES = {
  registration_login: {
    title: 'Student Registration & Login',
    steps: [
      'Go to Student Registration (/register) and enter your Full Name, Email Address, Password, and Confirm Password.',
      'Password must be at least 8 characters with at least one uppercase letter, one lowercase letter, one number, and one special character.',
      'Accept the Terms & Conditions and Privacy Policy, then click "Send OTP & Continue".',
      'Check your email for the 6-digit Brevo verification code (valid for 5 minutes), enter it on /verify-email, and click "Complete Registration".',
      'Sign in anytime at /login with your registered student email and password. If you forget your password, use Forgot Password (/forgot-password) for a 6-digit email reset OTP.'
    ]
  },
  exam_registration: {
    title: 'How to Register for an Exam',
    steps: [
      'Sign in to your Student Dashboard (/student) and open "Available Exams" (/student/browse) or the public /exams page.',
      'Check the exam fee, schedule, and confirm that Registration Status is "Registration Open".',
      'If the exam has a fee above ₹0, make sure your Student Wallet (/student/wallet) has sufficient balance (top up via /student/deposit).',
      'Click Register on the exam details page. The fee (if any) is deducted atomically from your wallet, and the exam appears under "My Exams" (/student/exams).'
    ]
  },
  wallet: {
    title: 'Student Wallet & Balance',
    steps: [
      'Open Wallet (/student/wallet) from the Student Dashboard sidebar to check your available balance, locked balance, total deposited, and transaction history.',
      'To add funds, open Add Money (/student/deposit) and recharge between ₹1 and ₹1,000 per transaction.',
      'When you register for a paid exam, the exact exam fee is deducted from your wallet and recorded in Transaction History (/student/transactions).',
      'Note: MeritX is an examination practice platform; financial flags control real-money vs demo wallet mode.'
    ]
  },
  start_exam: {
    title: 'How to Start an Exam',
    steps: [
      'Open "My Exams" (/student/exams) from your Student Dashboard.',
      'Locate your confirmed exam. You can start only when the exam status is "Live" (between Start Time and End Time).',
      'Click "Start Exam" to open the exam delivery workspace (/take/:id).',
      'Complete the pre-exam Camera, Microphone, and Fullscreen check (if proctoring is enabled for that exam), acknowledge the instructions, and begin.'
    ]
  },
  camera_mic: {
    title: 'Camera & Microphone Permission Troubleshooting',
    steps: [
      'Click the camera/lock icon in your browser address bar and set Camera and Microphone permissions to "Allow".',
      'Close other applications (Zoom, Teams, Meet, OBS, or other browser tabs) that may be locking your webcam or microphone.',
      'Use a modern desktop or mobile browser (Chrome, Edge, or Safari) over HTTPS or localhost.',
      'Refresh the pre-exam check page and re-test hardware access. If an exam does not require proctoring, hardware checks are skipped.'
    ]
  },
  exam_not_appearing: {
    title: 'Exam Not Appearing in My Exams',
    steps: [
      'Confirm you are signed in with the same student email used during registration.',
      'Check "My Exams" (/student/exams) and "Transaction History" (/student/transactions) to verify the registration was confirmed.',
      'If registration failed due to insufficient wallet balance, add money at /student/deposit and complete registration on /student/browse.',
      'Refresh the page or log out and sign back in. If the issue persists, raise a ticket at Support (/student/support).'
    ]
  },
  proctoring_technical: {
    title: 'Exam Rules, Proctoring & Technical Issues',
    steps: [
      'Stay in fullscreen mode and do not switch browser tabs or windows during a proctored exam.',
      'MeritX uses a 3-warning progressive proctoring policy: repeated violations (tab switch, fullscreen exit, camera/mic interruption) trigger warnings and auto-terminate the attempt at 3 warnings.',
      'Your answers are auto-saved continuously to the server. If your internet briefly drops, your saved answers remain intact.',
      'Your exam timer ends at whichever comes first: Start Time + Exam Duration OR the Exam Window End Time.'
    ]
  },
  results_leaderboard: {
    title: 'Checking Results & Leaderboards',
    steps: [
      'View completed attempts, scores, accuracy, and question-wise answer explanations under "Previous Exams" / Results (/student/results).',
      'View rankings and top-3 podiums on Leaderboard (/student/leaderboard).',
      'MeritX ranks candidates using a 4-level deterministic tie-breaker: (1) Highest Score, (2) Highest Accuracy %, (3) Least Time Taken, (4) Earliest Submission Time.'
    ]
  },
  support: {
    title: 'Contacting MeritX Support',
    steps: [
      'Log in to your Student Dashboard and open Support (/student/support) to submit a support ticket directly to the admin team.',
      'You can also ask MeritX Mentor anytime for step-by-step troubleshooting on login, registration, wallet, exam start, or proctoring issues.'
    ]
  }
};

export const TOOL_DECLARATIONS = [
  {
    name: 'getAvailableExams',
    description: 'Fetch all non-archived exams on MeritX with exact counts (total, published, registration open, live, upcoming, completed), categories, fees, and schedules.',
    parameters: {
      type: 'object',
      properties: {
        category: { type: 'string', description: 'Optional category or exam type filter (e.g. JEE, NEET, MHT-CET, Programming)' },
        search: { type: 'string', description: 'Optional keyword search across title, subject, or type' }
      }
    }
  },
  {
    name: 'getExamDetails',
    description: 'Get full live details for a specific exam (title, price in INR, duration, marks, negative marking, proctoring, schedule, syllabus, instructions).',
    parameters: {
      type: 'object',
      properties: {
        examIdOrQuery: { type: 'string', description: 'Exam ID or name/keyword such as "JEE Main", "JEE Advanced", "NEET", "Java"' }
      },
      required: ['examIdOrQuery']
    }
  },
  {
    name: 'getUpcomingExams',
    description: 'Get currently Live, Starting Soon, and Scheduled upcoming exams sorted chronologically.',
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'getExamPrice',
    description: 'Get the exact registration fee in INR and registration availability for a specific exam.',
    parameters: {
      type: 'object',
      properties: {
        examIdOrQuery: { type: 'string', description: 'Exam ID or keyword' }
      },
      required: ['examIdOrQuery']
    }
  },
  {
    name: 'getExamSchedule',
    description: 'Get the exact IST start date/time, end date/time, duration, and registration window for a specific exam.',
    parameters: {
      type: 'object',
      properties: {
        examIdOrQuery: { type: 'string', description: 'Exam ID or keyword' }
      },
      required: ['examIdOrQuery']
    }
  },
  {
    name: 'getExamRules',
    description: 'Get negative marking rules, max attempts, proctoring requirements, and exam instructions (for a specific exam or MeritX platform rules).',
    parameters: {
      type: 'object',
      properties: {
        examIdOrQuery: { type: 'string', description: 'Optional exam ID or keyword' }
      }
    }
  },
  {
    name: 'getExamLeaderboard',
    description: 'Get leaderboard stats (participants, highest/average score, tie-breaking rules, and logged-in student rank if authenticated) for an exam.',
    parameters: {
      type: 'object',
      properties: {
        examIdOrQuery: { type: 'string', description: 'Exam ID or keyword' }
      }
    }
  },
  {
    name: 'getStudentRegisteredExams',
    description: 'Get the currently logged-in student’s confirmed registered exams and attempt status.',
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'getStudentWalletBalance',
    description: 'Get the currently logged-in student’s wallet balance, available balance, totals, and recent transactions.',
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'getStudentExamHistory',
    description: 'Get the currently logged-in student’s exam attempt history (in progress, submitted, terminated, scores).',
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'getStudentResults',
    description: 'Get the currently logged-in student’s completed exam results, percentages, and accuracy.',
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'getPlatformHelp',
    description: 'Get step-by-step MeritX platform help for registration, login, exam registration, wallet, starting an exam, camera/mic permissions, missing exams, proctoring, results/leaderboard, or support.',
    parameters: {
      type: 'object',
      properties: {
        topic: {
          type: 'string',
          description: 'Topic key: registration_login | exam_registration | wallet | start_exam | camera_mic | exam_not_appearing | proctoring_technical | results_leaderboard | support'
        }
      },
      required: ['topic']
    }
  },
  {
    name: 'webSearch',
    description: 'Search the live web for recent or changing information such as current affairs, current world leaders, latest AI/technology developments, recent news in India, or recent competitive exam updates. Always cite real URLs returned by this tool and never fabricate links.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Concise web search query, e.g. "current president of India 2026" or "latest AI developments"'
        }
      },
      required: ['query']
    }
  }
];

export class SmartMeritxToolsService {
  static async getAvailableExams({ category = '', search = '' } = {}) {
    const now = new Date();
    const rawExams = await fetchNonArchivedExams();
    let list = rawExams.map((e) => summarizeExam(e, now));

    if (category) {
      const catLower = String(category).toLowerCase();
      list = list.filter(
        (e) =>
          e.category.toLowerCase().includes(catLower) ||
          e.type.toLowerCase().includes(catLower)
      );
    }

    if (search) {
      const sLower = String(search).toLowerCase();
      list = list.filter(
        (e) =>
          e.title.toLowerCase().includes(sLower) ||
          e.subject.toLowerCase().includes(sLower) ||
          e.type.toLowerCase().includes(sLower) ||
          e.category.toLowerCase().includes(sLower)
      );
    }

    const published = list.filter((e) => e.status === 'published');
    const registrationOpen = published.filter((e) => e.isRegistrationOpen);
    const live = published.filter((e) => e.examStatus === 'Live');
    const upcoming = published.filter((e) => ['Scheduled', 'Starting Soon'].includes(e.examStatus));
    const completed = list.filter((e) => e.examStatus === 'Completed');

    const byCategory = {};
    for (const e of published) {
      byCategory[e.category] = (byCategory[e.category] || 0) + 1;
    }

    return {
      currentTimeIST: formatIstDateTime(now.toISOString()),
      counts: {
        totalNonArchived: list.length,
        publishedExams: published.length,
        registrationOpenNow: registrationOpen.length,
        liveNow: live.length,
        upcoming: upcoming.length,
        completed: completed.length
      },
      byCategory,
      exams: list.map((e) => ({
        id: e.id,
        title: e.title,
        type: e.type,
        category: e.category,
        subject: e.subject,
        feeDisplay: e.feeDisplay,
        durationMinutes: e.durationMinutes,
        questionsCount: e.questionsCount,
        totalMarks: e.totalMarks,
        examStatus: e.examStatus,
        registrationStatus: e.registrationStatus,
        isRegistrationOpen: e.isRegistrationOpen,
        startsAtIST: e.startsAtIST,
        endsAtIST: e.endsAtIST,
        detailsPath: e.detailsPath
      }))
    };
  }

  static async getExamDetails({ examIdOrQuery } = {}) {
    const matches = await resolveExamMatches(examIdOrQuery);
    if (!matches.length) {
      return {
        found: false,
        message: `No examination matched "${examIdOrQuery}".`,
        availableTitles: (await fetchNonArchivedExams()).map((e) => ({ id: e.id, title: e.title }))
      };
    }

    const now = new Date();
    if (matches.length > 1 && matches[0].id.toLowerCase() !== String(examIdOrQuery).trim().toLowerCase()) {
      return {
        found: true,
        ambiguous: matches.length > 1,
        matchCount: matches.length,
        exams: matches.slice(0, 5).map((e) => summarizeExam(e, now))
      };
    }

    return {
      found: true,
      ambiguous: false,
      exam: summarizeExam(matches[0], now)
    };
  }

  static async getUpcomingExams() {
    const now = new Date();
    const rawExams = await fetchNonArchivedExams();
    const summaries = rawExams.map((e) => summarizeExam(e, now));
    const upcomingOrLive = summaries
      .filter((e) => e.status === 'published' && !e.isCompleted && !e.isCancelled)
      .sort((a, b) => new Date(a.startsAtIST).getTime() - new Date(b.startsAtIST).getTime());

    const completed = summaries.filter((e) => e.isCompleted);

    return {
      currentTimeIST: formatIstDateTime(now.toISOString()),
      upcomingOrLiveCount: upcomingOrLive.length,
      completedCount: completed.length,
      upcomingOrLiveExams: upcomingOrLive,
      recentlyCompletedExams: completed.slice(0, 5).map((e) => ({
        id: e.id,
        title: e.title,
        examStatus: e.examStatus,
        registrationStatus: e.registrationStatus,
        startsAtIST: e.startsAtIST,
        endsAtIST: e.endsAtIST
      }))
    };
  }

  static async getExamPrice({ examIdOrQuery } = {}) {
    const matches = await resolveExamMatches(examIdOrQuery);
    if (!matches.length) {
      return {
        found: false,
        message: `Could not find an exam matching "${examIdOrQuery}".`
      };
    }
    const now = new Date();
    return {
      found: true,
      matches: matches.slice(0, 5).map((m) => {
        const s = summarizeExam(m, now);
        return {
          id: s.id,
          title: s.title,
          feeInINR: s.feeInINR,
          feeDisplay: s.feeDisplay,
          registrationStatus: s.registrationStatus,
          isRegistrationOpen: s.isRegistrationOpen,
          examStatus: s.examStatus
        };
      })
    };
  }

  static async getExamSchedule({ examIdOrQuery } = {}) {
    const matches = await resolveExamMatches(examIdOrQuery);
    if (!matches.length) {
      return { found: false, message: `No exam matched "${examIdOrQuery}".` };
    }
    const now = new Date();
    return {
      found: true,
      currentTimeIST: formatIstDateTime(now.toISOString()),
      schedules: matches.slice(0, 5).map((m) => {
        const s = summarizeExam(m, now);
        return {
          id: s.id,
          title: s.title,
          durationMinutes: s.durationMinutes,
          examStatus: s.examStatus,
          registrationStatus: s.registrationStatus,
          isRegistrationOpen: s.isRegistrationOpen,
          startsAtIST: s.startsAtIST,
          endsAtIST: s.endsAtIST,
          registrationOpensAtIST: s.registrationOpensAtIST,
          registrationClosesAtIST: s.registrationClosesAtIST
        };
      })
    };
  }

  static async getExamRules({ examIdOrQuery = '' } = {}) {
    const platformRules = {
      attemptLimitDefault: 'Each student is limited to 1 attempt per exam unless configured otherwise.',
      deadlinePolicy: 'Time limit is whichever occurs earlier: Attempt Start + Exam Duration OR the Exam Window End Time.',
      proctoringPolicy: '3-warning progressive enforcement: tab switches, window blur, fullscreen exits, or camera/mic interruptions trigger warnings; reaching 3 warnings auto-terminates the attempt.',
      autoSave: 'Answers are continuously auto-saved to the server and auto-submitted when time expires.'
    };

    if (!examIdOrQuery) {
      const exams = await fetchNonArchivedExams();
      const now = new Date();
      return {
        platformRules,
        examMarkingOverview: exams.slice(0, 10).map((e) => {
          const s = summarizeExam(e, now);
          return {
            id: s.id,
            title: s.title,
            negativeMarking: s.negativeMarking,
            negativeMarkValue: s.negativeMarkValue,
            proctoringRequired: s.proctoringRequired,
            maxAttempts: s.maxAttempts,
            instructions: s.instructions
          };
        })
      };
    }

    const matches = await resolveExamMatches(examIdOrQuery);
    if (!matches.length) {
      return { found: false, platformRules, message: `No exam matched "${examIdOrQuery}".` };
    }

    const now = new Date();
    return {
      found: true,
      platformRules,
      exams: matches.slice(0, 4).map((m) => {
        const s = summarizeExam(m, now);
        return {
          id: s.id,
          title: s.title,
          negativeMarking: s.negativeMarking,
          negativeMarkValue: s.negativeMarkValue,
          scoringRules: s.scoringRules,
          maxAttempts: s.maxAttempts,
          proctoringRequired: s.proctoringRequired,
          cameraRequired: s.cameraRequired,
          micRequired: s.micRequired,
          passingMarks: s.passingMarks,
          totalMarks: s.totalMarks,
          instructions: s.instructions
        };
      })
    };
  }

  static async getExamLeaderboard({ examIdOrQuery = '' } = {}, authUser = null) {
    let targetExam = null;
    if (examIdOrQuery) {
      const matches = await resolveExamMatches(examIdOrQuery);
      targetExam = matches[0] || null;
    } else {
      const exams = await fetchNonArchivedExams();
      targetExam = exams[0] || null;
    }

    if (!targetExam) {
      return {
        found: false,
        tieBreakingRules: [
          '1. Highest Total Score (descending)',
          '2. Highest Accuracy % (descending)',
          '3. Least Time Taken (ascending)',
          '4. Earliest Submission Timestamp (ascending)'
        ],
        message: 'No matching examination found for leaderboard.'
      };
    }

    const studentId = authUser?.role === 'STUDENT' ? authUser.id : null;
    const lb = await LeaderboardService.getLeaderboard(targetExam.id, studentId);

    return {
      found: true,
      examId: targetExam.id,
      examTitle: targetExam.title,
      tieBreakingRules: [
        '1. Highest Total Score (descending)',
        '2. Highest Accuracy % (descending)',
        '3. Least Time Taken (ascending)',
        '4. Earliest Submission Timestamp (ascending)'
      ],
      totalParticipants: lb.totalParticipants,
      highestScore: lb.highestScore,
      averageScore: lb.averageScore,
      lowestScore: lb.lowestScore,
      topThree: (lb.topThree || []).map((r) => ({
        rank: r.rank,
        studentFirstName: String(r.studentName || 'Candidate').split(' ')[0],
        score: r.score,
        maximumMarks: r.maximumMarks,
        accuracy: r.accuracy,
        formattedTime: r.formattedTime
      })),
      currentStudentRank: lb.currentStudentRank
        ? {
            rank: lb.currentStudentRank.rank,
            score: lb.currentStudentRank.score,
            maximumMarks: lb.currentStudentRank.maximumMarks,
            percentage: lb.currentStudentRank.percentage,
            accuracy: lb.currentStudentRank.accuracy,
            formattedTime: lb.currentStudentRank.formattedTime
          }
        : null
    };
  }

  static requireStudentUser(authUser) {
    if (!authUser) {
      return {
        authenticated: false,
        message: 'You are not signed in. Please sign in with your Student account at /login to view your personal MeritX data.'
      };
    }
    if (String(authUser.role).toUpperCase() !== 'STUDENT') {
      return {
        authenticated: true,
        isStudent: false,
        message: 'Personal student records are only available for authenticated Student accounts.'
      };
    }
    return null;
  }

  static async getStudentRegisteredExams(authUser) {
    const guard = this.requireStudentUser(authUser);
    if (guard) return guard;

    const now = new Date();
    const [registrations, attempts] = await Promise.all([
      prisma.examRegistration.findMany({
        where: { studentId: authUser.id },
        include: { exam: true },
        orderBy: { registeredAt: 'desc' }
      }),
      prisma.examAttempt.findMany({
        where: { studentId: authUser.id },
        select: { examId: true, status: true, startedAt: true, submittedAt: true }
      })
    ]);

    const attemptMap = new Map(attempts.map((a) => [a.examId, a]));

    return {
      authenticated: true,
      studentName: authUser.name,
      registeredCount: registrations.length,
      registrations: registrations.map((r) => {
        const summary = summarizeExam(r.exam, now);
        const att = attemptMap.get(r.examId);
        return {
          examId: r.examId,
          examTitle: summary.title,
          amountPaidINR: Math.round(Number(r.amountPaid || 0) / 100),
          registrationStatus: r.status,
          registeredAt: r.registeredAt,
          examStatus: summary.examStatus,
          startsAtIST: summary.startsAtIST,
          endsAtIST: summary.endsAtIST,
          attemptStatus: att?.status || 'not_started'
        };
      })
    };
  }

  static async getStudentWalletBalance(authUser) {
    const guard = this.requireStudentUser(authUser);
    if (guard) return guard;

    const wallet = await WalletService.getWallet(authUser.id);
    return {
      authenticated: true,
      studentName: authUser.name,
      balanceINR: wallet.balance,
      availableBalanceINR: wallet.availableBalance,
      lockedBalanceINR: wallet.lockedBalance,
      currency: wallet.currency,
      totalDepositedINR: wallet.totalDeposited,
      totalSpentINR: wallet.totalSpent,
      recentTransactions: (wallet.transactions || []).slice(0, 8).map((t) => ({
        type: t.type,
        direction: t.direction,
        amountINR: t.amount,
        status: t.status,
        description: t.description,
        createdAtIST: formatIstDateTime(t.createdAt)
      }))
    };
  }

  static async getStudentExamHistory(authUser) {
    const guard = this.requireStudentUser(authUser);
    if (guard) return guard;

    const attempts = await prisma.examAttempt.findMany({
      where: { studentId: authUser.id },
      include: { exam: true, result: true },
      orderBy: { startedAt: 'desc' }
    });

    return {
      authenticated: true,
      studentName: authUser.name,
      totalAttempts: attempts.length,
      attempts: attempts.map((a) => ({
        examId: a.examId,
        examTitle: a.exam?.title || a.examId,
        status: a.status,
        startedAtIST: formatIstDateTime(a.startedAt),
        submittedAtIST: a.submittedAt ? formatIstDateTime(a.submittedAt) : null,
        timeTakenSeconds: a.timeTaken,
        warningCount: a.warningCount,
        score: a.result?.score ?? null,
        maximumMarks: a.result?.maximumMarks ?? a.exam?.marks ?? null,
        percentage: a.result?.percentage ?? null,
        accuracy: a.result?.accuracy ?? null
      }))
    };
  }

  static async getStudentResults(authUser) {
    const guard = this.requireStudentUser(authUser);
    if (guard) return guard;

    const results = await StudentService.getResults(authUser.id);
    return {
      authenticated: true,
      studentName: authUser.name,
      completedCount: results.length,
      results: results.map((r) => ({
        examId: r.examId,
        examTitle: r.examTitle,
        score: r.score,
        maximumMarks: r.maximumMarks,
        percentage: r.percentage,
        accuracy: r.accuracy,
        attempted: r.attempted,
        correct: r.correct,
        incorrect: r.incorrect,
        unattempted: r.unattempted,
        status: r.status,
        submittedAtIST: formatIstDateTime(r.submittedAt)
      }))
    };
  }

  static getPlatformHelp({ topic = 'support' } = {}) {
    const key = String(topic || 'support').toLowerCase().trim();
    const guide = PLATFORM_HELP_GUIDES[key] || PLATFORM_HELP_GUIDES.support;
    return {
      topic: key,
      ...guide,
      availableTopics: Object.keys(PLATFORM_HELP_GUIDES)
    };
  }

  static async executeTool(name, args = {}, authUser = null) {
    switch (name) {
      case 'getAvailableExams':
        return this.getAvailableExams(args);
      case 'getExamDetails':
        return this.getExamDetails(args);
      case 'getUpcomingExams':
        return this.getUpcomingExams();
      case 'getExamPrice':
        return this.getExamPrice(args);
      case 'getExamSchedule':
        return this.getExamSchedule(args);
      case 'getExamRules':
        return this.getExamRules(args);
      case 'getExamLeaderboard':
        return this.getExamLeaderboard(args, authUser);
      case 'getStudentRegisteredExams':
        return this.getStudentRegisteredExams(authUser);
      case 'getStudentWalletBalance':
        return this.getStudentWalletBalance(authUser);
      case 'getStudentExamHistory':
        return this.getStudentExamHistory(authUser);
      case 'getStudentResults':
        return this.getStudentResults(authUser);
      case 'getPlatformHelp':
        return this.getPlatformHelp(args);
      case 'webSearch':
        return WebSearchService.search(args?.query || '');
      default:
        return { error: `Unknown tool "${name}"` };
    }
  }
}
