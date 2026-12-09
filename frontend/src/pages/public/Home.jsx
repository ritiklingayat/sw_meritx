import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Eye,
  EyeOff,
  FileCheck2,
  FlaskConical,
  GraduationCap,
  Layers,
  LineChart,
  MonitorCheck,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  Target,
  Timer,
  Trophy,
  User,
  Zap,
} from "lucide-react";
import { SiteFooter, SiteHeader } from "../../components/Layouts";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../lib/api";
import {
  evaluatePasswordCriteria,
  isValidEmail,
  maskEmailAddress,
} from "../../lib/passwordValidation";
import { ExamCard } from "./Exams";
import HeroRewardSlide from "../../components/HeroRewardSlide";
import {
  HERO_CAROUSEL_INTERVAL_MS,
  prizeSlidesConfig,
} from "../../config/prizeSlidesConfig";
import studentStudyImg from "../../assets/Images/redesign/student-study-1.jpg";
import studentLaptopImg from "../../assets/Images/redesign/student-laptop-2.jpg";
import studentSessionImg from "../../assets/Images/redesign/student-session-3.jpg";
import studentFocusImg from "../../assets/Images/redesign/student-focus-4.jpg";
import "./Home.css";

const heroCopyStatic = {
  badge: "MERITX 2027 MOCK SERIES OPEN",
  titleStart: "MCQ practice and testing series for serious ",
  titleHighlight: "MeritX aspirants.",
  description:
    "Choose structured JEE Main, JEE Advanced, NEET UG, and Technical assessments built to sharpen accuracy, pacing, and exam-day confidence.",
  primaryLabel: "Explore Examinations",
  primaryHref: "/exams",
  secondaryLabel: "Student Portal",
  secondaryHref: "#student-portal",
};

const heroSlides = [
  {
    id: "practice-system",
    visualType: "dashboard",
    dotLabel: "MeritX Score & CBT Overview",
  },
  ...prizeSlidesConfig.map((prize) => ({
    ...prize,
    visualType: "reward",
  })),
];

const trustStripItems = [
  { icon: MonitorCheck, label: "NTA-style CBT interface" },
  { icon: Layers, label: "JEE, NEET & Tech tracks" },
  { icon: LineChart, label: "Instant scorecards & rank" },
  { icon: ShieldCheck, label: "AI-proctored integrity" },
  { icon: Sparkles, label: "Smart MeritX AI Assistant" },
];

const cbtHighlights = [
  {
    icon: MonitorCheck,
    text: "NTA-style question layout with section tabs and instant question jumping",
  },
  {
    icon: Timer,
    text: "Live countdown timer with automatic submission when time completes",
  },
  {
    icon: FileCheck2,
    text: "Save & Next, Clear Response, and Mark for Review palette states",
  },
  {
    icon: BarChart3,
    text: "Instant accuracy summary, solution review, and merit leaderboard",
  },
];

const preparationTracks = [
  {
    badge: "ENGINEERING",
    title: "JEE Main",
    meta: "75 MCQs · 300 Marks",
    sub: "Physics · Chemistry · Maths",
    href: "/exams?type=JEE Main",
  },
  {
    badge: "MEDICAL",
    title: "NEET UG",
    meta: "180 MCQs · 720 Marks",
    sub: "Botany · Zoology · Phy · Chem",
    href: "/exams?type=NEET",
  },
  {
    badge: "PREMIER",
    title: "JEE Advanced",
    meta: "Multi-Concept · 216 Marks",
    sub: "Single & Multi-Correct Papers",
    href: "/exams?type=JEE Advanced",
  },
  {
    badge: "SUBJECT",
    title: "Physics",
    meta: "Mechanics · Optics · EM",
    sub: "Numerical & Conceptual Drills",
    href: "/exams",
  },
  {
    badge: "SUBJECT",
    title: "Chemistry",
    meta: "Physical · Organic · Inorganic",
    sub: "NCERT & Reaction Pathways",
    href: "/exams",
  },
  {
    badge: "TECH & IT",
    title: "Java & Core Tech",
    meta: "OOP · Data Structures",
    sub: "Proctored Coding MCQs",
    href: "/exams?type=Technical",
  },
];

const studyEnvironments = [
  {
    image: studentStudyImg,
    alt: "Indian student writing notes beside a textbook in natural daylight",
    title: "Disciplined Concept Study",
    caption: "Build deep fundamentals before entering timed mocks",
  },
  {
    image: studentLaptopImg,
    alt: "Indian student taking an online examination on a laptop at a desk",
    title: "Online CBT Simulation",
    caption: "Rehearse real screen-based pacing from home",
  },
  {
    image: studentSessionImg,
    alt: "Students collaborating and reviewing mock test notes with a laptop",
    title: "Guided Solution Review",
    caption: "Analyze mistakes and refine exam-day strategy",
  },
  {
    image: studentFocusImg,
    alt: "Student studying in a quiet modern library with books and laptop",
    title: "Distraction-Free Focus",
    caption: "Calm, structured environment built for consistency",
  },
];

const whyMeritxCards = [
  {
    kicker: "ASSESSMENTS",
    graphic: "bars",
    title: "Structured Mocks",
    subtitle: "JEE, NEET & Tech exams",
    desc: "Published mock schedules with clear attempt windows, marking schemes, and syllabus scope.",
  },
  {
    kicker: "SUBJECTS",
    graphic: "avatars",
    title: "4 Core Domains",
    subtitle: "Physics · Chem · Maths · Bio",
    desc: "Plus technical programming assessments covering OOP, Java, and core data structures.",
  },
  {
    kicker: "CBT ENGINE",
    graphic: "dots",
    title: "Real Exam Flow",
    subtitle: "6-state question palette",
    desc: "Navigate sections smoothly, mark questions for review, and auto-save responses in real time.",
  },
  {
    kicker: "ANALYTICS",
    graphic: "cards",
    title: "Instant Review",
    subtitle: "Scorecards & explanations",
    desc: "Get immediate evaluation, subject accuracy breakdown, and leaderboard rankings after submission.",
  },
  {
    kicker: "INTEGRITY",
    graphic: "grid",
    title: "AI Proctoring",
    subtitle: "Camera, audio & tab checks",
    desc: "Configurable proctored assessments that preserve fair testing standards across sessions.",
  },
  {
    kicker: "GUIDANCE",
    graphic: "timeline",
    title: "24/7 AI Tutor",
    subtitle: "Smart MeritX Assistant",
    desc: "Ask subject doubts, upload question images, or query live exam schedules right inside the app.",
  },
];

const coverageTracks = [
  { name: "JEE Main", sub: "PCM Mock Series" },
  { name: "JEE Advanced", sub: "Analytical Papers" },
  { name: "NEET UG", sub: "NCERT Biology & PCB" },
  { name: "MHT-CET", sub: "State Entrance Prep" },
  { name: "Java & OOP", sub: "Tech Assessments" },
  { name: "Smart AI", sub: "Instant Doubt Help" },
];

export default function Home() {
  const { user, token, login, logout, sendStudentOtp } = useAuth();
  const nav = useNavigate();

  const [activeSlide, setActiveSlide] = useState(0);
  const [carouselPaused, setCarouselPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false
  );
  const [exams, setExams] = useState([]);
  const [landing, setLanding] = useState(null);
  const [selectedTarget, setSelectedTarget] = useState("All");
  const [previewCardFlipped, setPreviewCardFlipped] = useState(false);
  const [cbtSelectedOption, setCbtSelectedOption] = useState(1);
  const touchStart = useRef(null);

  // Student Authentication on Home Page state (Preserved 100%)
  const [authTab, setAuthTab] = useState("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authConfirmPassword, setAuthConfirmPassword] = useState("");
  const [authName, setAuthName] = useState("");
  const [authTarget, setAuthTarget] = useState("JEE Main");
  const [authAgreeTerms, setAuthAgreeTerms] = useState(false);
  const [authShowPass, setAuthShowPass] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authNotice, setAuthNotice] = useState("");

  const changeSlide = (next) =>
    setActiveSlide((next + heroSlides.length) % heroSlides.length);

  const toggleCarouselPause = () => setCarouselPaused((prev) => !prev);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mediaQuery.matches);
    const handleMotionChange = (event) => setPrefersReducedMotion(event.matches);

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener("change", handleMotionChange);
      return () => mediaQuery.removeEventListener("change", handleMotionChange);
    }
    mediaQuery.addListener(handleMotionChange);
    return () => mediaQuery.removeListener(handleMotionChange);
  }, []);

  useEffect(() => {
    if (carouselPaused || prefersReducedMotion) return undefined;
    const timer = window.setInterval(
      () => setActiveSlide((current) => (current + 1) % heroSlides.length),
      HERO_CAROUSEL_INTERVAL_MS
    );
    return () => window.clearInterval(timer);
  }, [carouselPaused, prefersReducedMotion]);

  useEffect(() => {
    api("/exams", { token })
      .then((examData) => setExams(examData?.exams || []))
      .catch(() => {});
    api("/landing-content")
      .then((contentData) =>
        setLanding(
          contentData?.payload || contentData?.content?.about_courses || null
        )
      )
      .catch(() => {});
  }, [token]);

  const filteredOfferings = useMemo(() => {
    if (selectedTarget === "All") return exams.slice(0, 6);
    return exams
      .filter((e) =>
        `${e.type || ""} ${e.category || ""} ${e.title || ""}`
          .toLowerCase()
          .includes(selectedTarget.toLowerCase())
      )
      .slice(0, 6);
  }, [exams, selectedTarget]);

  const featuredNextExam = exams[0] || {
    id: "jee-main-01",
    title: "JEE Main Grand Mock 01",
    questions: 75,
    duration: 180,
    registered: 2486,
  };

  const handleHomeStudentLogin = async (e) => {
    e.preventDefault();
    setAuthError("");
    setAuthNotice("");
    const cleanEmail = authEmail.trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) {
      setAuthError("Please enter a valid student email address.");
      return;
    }
    if (!authPassword) {
      setAuthError("Please enter your password.");
      return;
    }
    setAuthBusy(true);
    try {
      const u = await login(cleanEmail, authPassword, "student");
      if (u?.role !== "student") {
        logout();
        setAuthError(
          "Access denied: This login is strictly for students. Teachers and Administrators must use their dedicated login portals."
        );
        return;
      }
      nav("/student");
    } catch (err) {
      setAuthError(err.message || "Invalid student credentials.");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleHomeStudentRegister = async (e) => {
    e.preventDefault();
    setAuthError("");
    setAuthNotice("");

    const cleanName = authName.trim();
    const cleanEmail = authEmail.trim().toLowerCase();
    const { isPasswordValid } = evaluatePasswordCriteria(
      authPassword,
      authConfirmPassword
    );

    if (cleanName.length < 2) {
      setAuthError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      setAuthError("Please enter a valid student email address.");
      return;
    }
    if (!isPasswordValid) {
      setAuthError(
        "Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character."
      );
      return;
    }
    if (authPassword !== authConfirmPassword) {
      setAuthError("Password and Confirm Password do not match.");
      return;
    }
    if (!authAgreeTerms) {
      setAuthError("Please agree to the Terms & Conditions to continue.");
      return;
    }

    setAuthBusy(true);
    try {
      const res = await sendStudentOtp({
        name: cleanName,
        email: cleanEmail,
        target: authTarget,
        purpose: "registration",
      });
      nav("/verify-email", {
        state: {
          name: cleanName,
          email: cleanEmail,
          target: authTarget,
          password: authPassword,
          confirmPassword: authConfirmPassword,
          purpose: "registration",
          maskedEmail: res?.maskedEmail || maskEmailAddress(cleanEmail),
          cooldownSeconds: res?.cooldownSeconds || 60,
          initialNotice:
            "A 6-digit verification code has been sent to your email.",
        },
      });
    } catch (err) {
      setAuthError(err.message || "Failed to send verification code.");
    } finally {
      setAuthBusy(false);
    }
  };

  const openChatbot = () => {
    window.dispatchEvent(new CustomEvent("meritx:open-chatbot"));
  };

  return (
    <>
      <SiteHeader />
      <main className="mx-home">
        {/* 1. HERO SECTION WITH AUTO-SLIDING PROMOTIONAL CAROUSEL */}
        <section
          className="mx-hero-section"
          aria-roledescription="carousel"
          aria-label="MeritX featured preparation highlights and championship rewards"
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft") changeSlide(activeSlide - 1);
            if (event.key === "ArrowRight") changeSlide(activeSlide + 1);
          }}
          onTouchStart={(event) => {
            touchStart.current = event.touches[0].clientX;
          }}
          onTouchEnd={(event) => {
            if (touchStart.current === null) return;
            const distance =
              event.changedTouches[0].clientX - touchStart.current;
            touchStart.current = null;
            if (Math.abs(distance) > 45) {
              changeSlide(activeSlide + (distance < 0 ? 1 : -1));
            }
          }}
        >
          <div className="container mx-hero-grid">
            <div className="mx-hero-copy">
              <div className="mx-hero-badge">
                <span className="mx-hero-badge-dot" aria-hidden="true" />
                {heroCopyStatic.badge}
              </div>

              <h1 className="mx-hero-title">
                {heroCopyStatic.titleStart}
                <span className="mx-hero-highlight">
                  {heroCopyStatic.titleHighlight}
                </span>
              </h1>

              <p className="mx-hero-sub">{heroCopyStatic.description}</p>

              <div className="mx-hero-ctas">
                <Link to={heroCopyStatic.primaryHref} className="btn btn-primary">
                  {heroCopyStatic.primaryLabel}
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <a href={heroCopyStatic.secondaryHref} className="btn btn-outline">
                  {heroCopyStatic.secondaryLabel}
                </a>
              </div>

              <div className="mx-hero-track-bar">
                <span className="mx-hero-track-label">TRACK</span>
                <div className="mx-hero-track-pills">
                  {[
                    ["JEE Main", "/exams?type=JEE Main"],
                    ["NEET UG", "/exams?type=NEET"],
                    ["JEE Adv", "/exams?type=JEE Advanced"],
                    ["Tech", "/exams?type=Technical"],
                  ].map(([label, href], idx) => (
                    <Link
                      key={label}
                      to={href}
                      className={`mx-track-chip ${idx === 0 ? "primary" : ""}`}
                    >
                      {label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Visual Stage (Preserved Dashboard Slide + 4 Prize & Reward Slides) */}
            <div className="mx-hero-visual">
              <div className="mx-hero-stage" aria-live="off">
                {heroSlides.map((slideItem, idx) => {
                  const isActive = idx === activeSlide;
                  return (
                    <div
                      key={slideItem.id}
                      className={`mx-hero-slide-slot ${
                        isActive ? "is-active" : ""
                      } ${
                        slideItem.visualType === "dashboard"
                          ? "is-dashboard"
                          : "is-reward"
                      }`}
                      aria-hidden={!isActive}
                    >
                      {slideItem.visualType === "dashboard" ? (
                        <div className="mx-mac-window">
                          <div className="mx-float-pill top-left">
                            <CheckCircle2 size={13} aria-hidden="true" />
                            Physics · Mechanics · <strong>92%</strong>
                          </div>

                          <div className="mx-mac-topbar">
                            <div className="mx-mac-dots" aria-hidden="true">
                              <span />
                              <span />
                              <span />
                            </div>
                            <div className="mx-mac-progress">
                              <span>Sample Readiness: 62%</span>
                              <div className="mx-mac-bar">
                                <i />
                              </div>
                            </div>
                          </div>

                          <div className="mx-mac-body">
                            <div className="mx-mac-chart-card">
                              <small>ILLUSTRATIVE SCORE TREND</small>
                              <div className="mx-mac-score-row">
                                <strong>648</strong>
                                <div className="mx-mac-badges">
                                  <span className="up">↑ +48 Score Lift</span>
                                  <span className="tier">★ Consistent Pace</span>
                                </div>
                              </div>
                              <svg
                                viewBox="0 0 260 90"
                                className="mx-mac-svg"
                                aria-hidden="true"
                              >
                                <defs>
                                  <linearGradient
                                    id="mxChartGrad"
                                    x1="0"
                                    y1="0"
                                    x2="0"
                                    y2="1"
                                  >
                                    <stop
                                      offset="0%"
                                      stopColor="#3548c5"
                                      stopOpacity="0.28"
                                    />
                                    <stop
                                      offset="100%"
                                      stopColor="#0ca7b7"
                                      stopOpacity="0.0"
                                    />
                                  </linearGradient>
                                </defs>
                                <path
                                  d="M6,74 C55,68 95,52 140,42 C185,32 215,18 250,14 L250,86 L6,86 Z"
                                  fill="url(#mxChartGrad)"
                                />
                                <path
                                  d="M6,74 C55,68 95,52 140,42 C185,32 215,18 250,14"
                                  fill="none"
                                  stroke="#2739b8"
                                  strokeWidth="3"
                                  strokeLinecap="round"
                                />
                                <circle cx="250" cy="14" r="4.5" fill="#0ca7b7" />
                              </svg>
                            </div>

                            <div className="mx-mac-side-stack">
                              <div className="mx-mac-mini-card">
                                <small>FEATURED MOCK</small>
                                <strong>{featuredNextExam.title}</strong>
                                <p>
                                  {featuredNextExam.questions || 75} MCQs ·{" "}
                                  {featuredNextExam.duration || 180}m
                                </p>
                                <div className="mx-mac-mini-bottom">
                                  <span>
                                    {(
                                      featuredNextExam.registered || 2486
                                    ).toLocaleString("en-IN")}{" "}
                                    joined
                                  </span>
                                  <Link
                                    to={`/exams/${featuredNextExam.id}`}
                                    className="mx-mac-play-btn"
                                    aria-label={`Open ${featuredNextExam.title}`}
                                    tabIndex={isActive ? 0 : -1}
                                  >
                                    <Play size={12} fill="currentColor" />
                                  </Link>
                                </div>
                              </div>

                              <div className="mx-mac-mini-card">
                                <small>QUESTION BANK</small>
                                <strong>4 Core Subjects</strong>
                                <Link
                                  to="/exams"
                                  className="mx-mac-queue-btn"
                                  tabIndex={isActive ? 0 : -1}
                                >
                                  Browse Exams <ArrowRight size={13} />
                                </Link>
                              </div>
                            </div>
                          </div>

                          <div className="mx-mac-footer">
                            <span>Subject Focus</span>
                            <div className="mx-mac-tags">
                              <i>Electrochemistry</i>
                              <i>Genetics</i>
                              <i>Ray Optics</i>
                            </div>
                          </div>

                          <div className="mx-float-pill bottom-right">
                            <Zap size={13} aria-hidden="true" />
                            Timed CBT · Instant Review
                          </div>
                        </div>
                      ) : (
                        <HeroRewardSlide
                          slide={slideItem}
                          isPaused={carouselPaused}
                          onTogglePause={toggleCarouselPause}
                          isActive={isActive}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Carousel Controls Bar */}
          <div className="container mx-hero-controls">
            <div className="mx-carousel-dots" role="tablist" aria-label="Choose slide">
              {heroSlides.map((slideItem, idx) => (
                <button
                  key={slideItem.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === activeSlide}
                  aria-label={`Slide ${idx + 1}: ${slideItem.dotLabel}`}
                  className={idx === activeSlide ? "active" : ""}
                  onClick={() => setActiveSlide(idx)}
                />
              ))}
            </div>
            <div className="mx-carousel-arrows">
              <button
                type="button"
                className={`mx-carousel-pause-btn ${
                  carouselPaused ? "is-paused" : ""
                }`}
                onClick={toggleCarouselPause}
                aria-pressed={carouselPaused}
                aria-label={
                  carouselPaused
                    ? "Resume automatic slide rotation"
                    : "Pause automatic slide rotation"
                }
              >
                {carouselPaused ? (
                  <>
                    <Play size={13} fill="currentColor" aria-hidden="true" />
                    <span>Resume</span>
                  </>
                ) : (
                  <>
                    <Pause size={13} aria-hidden="true" />
                    <span>Pause</span>
                  </>
                )}
              </button>
              <button
                type="button"
                className="mx-carousel-btn"
                onClick={() => changeSlide(activeSlide - 1)}
                aria-label="Previous hero slide"
              >
                <ArrowLeft size={16} />
              </button>
              <button
                type="button"
                className="mx-carousel-btn"
                onClick={() => changeSlide(activeSlide + 1)}
                aria-label="Next hero slide"
              >
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </section>

        {/* 2. FEATURE TRUST STRIP (Screenshot 3 Top) */}
        <section className="mx-trust-strip" aria-label="Platform highlights">
          <div className="container mx-trust-grid">
            {trustStripItems.map(({ icon: Icon, label }) => (
              <div key={label} className="mx-trust-item">
                <span className="mx-trust-icon" aria-hidden="true">
                  <Icon size={17} />
                </span>
                <span>{label}</span>
              </div>
            ))}
          </div>
        </section>

        {/* 3. CBT MODE SHOWCASE (Screenshot 3) */}
        <section className="mx-cbt-section" id="cbt-mode">
          <div className="container mx-cbt-grid">
            <div className="mx-cbt-copy">
              <span className="mx-section-pill-tag">
                <MonitorCheck size={14} aria-hidden="true" /> CBT MODE
              </span>
              <h2>
                Practice in exact{" "}
                <span className="mx-accent-blue">NTA exam conditions.</span>
              </h2>
              <p>
                Same interface. Same timer. Same pacing discipline. So real exam
                day feels familiar from the very first question.
              </p>

              <ul className="mx-cbt-list">
                {cbtHighlights.map(({ icon: Icon, text }) => (
                  <li key={text}>
                    <span className="mx-cbt-list-icon" aria-hidden="true">
                      <Icon size={16} />
                    </span>
                    <span>{text}</span>
                  </li>
                ))}
              </ul>

              <Link to="/exams" className="btn btn-primary">
                Try a Free Mock Exam <ArrowRight size={16} />
              </Link>
            </div>

            {/* Realistic NTA-Style CBT Interface Preview */}
            <div className="mx-cbt-mockup" aria-label="CBT exam interface preview">
              <div className="mx-cbt-mockup-head">
                <div className="mx-cbt-cand">
                  <div className="mx-cbt-avatar" aria-hidden="true">
                    <User size={15} />
                  </div>
                  <div>
                    <small>Candidate: MeritX Aspirant</small>
                    <strong>MeritX Grand Mock · Physics</strong>
                  </div>
                </div>
                <div className="mx-cbt-timer-pill">
                  <Clock3 size={13} aria-hidden="true" /> 02:58:14
                </div>
              </div>

              <div className="mx-cbt-mockup-body">
                <div className="mx-cbt-question-pane">
                  <div className="mx-cbt-q-title">Question 5:</div>
                  <p className="mx-cbt-q-text">
                    A body starts from rest and accelerates uniformly at 2 m/s².
                    What distance does it cover in 5 seconds?
                  </p>
                  <div className="mx-cbt-options">
                    {["10 m", "20 m", "25 m", "50 m"].map((opt, idx) => (
                      <button
                        key={opt}
                        type="button"
                        className={`mx-cbt-opt ${
                          cbtSelectedOption === idx ? "selected" : ""
                        }`}
                        onClick={() => setCbtSelectedOption(idx)}
                      >
                        <span className="mx-cbt-radio" />
                        <span>
                          {idx + 1}) {opt}
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="mx-cbt-actions">
                    <span className="mx-cbt-btn save">SAVE & NEXT</span>
                    <span className="mx-cbt-btn clear">CLEAR</span>
                    <span className="mx-cbt-btn review">MARK FOR REVIEW</span>
                  </div>
                </div>

                <aside className="mx-cbt-palette-pane">
                  <div className="mx-cbt-legend">
                    <span>
                      <i className="ans" /> Answered
                    </span>
                    <span>
                      <i className="not-ans" /> Not Ans
                    </span>
                    <span>
                      <i className="mark" /> Marked
                    </span>
                    <span>
                      <i className="not-vis" /> Unvisited
                    </span>
                  </div>
                  <div className="mx-cbt-grid-nums">
                    {Array.from({ length: 20 }, (_, i) => {
                      const n = i + 1;
                      const cls =
                        n === 1 || n === 4
                          ? "ans"
                          : n === 2 || n === 3
                          ? "mark"
                          : n === 5
                          ? "current"
                          : "";
                      return (
                        <span key={n} className={`mx-cbt-num ${cls}`}>
                          {n}
                        </span>
                      );
                    })}
                  </div>
                </aside>
              </div>
            </div>
          </div>
        </section>

        {/* 4. DARK PREPARATION TRACKS BENTO (Screenshot 4 Structure) */}
        <section className="mx-dark-band" id="tracks">
          <div className="container">
            <div className="mx-dark-header">
              <h2>
                <span className="mx-accent-cyan">Focused preparation</span>{" "}
                across India’s core competitive & tech tracks.
              </h2>
              <div className="mx-dark-pills">
                <span>JEE Main & Advanced</span>
                <span>NEET UG Medical</span>
                <span>Java & Tech Assessments</span>
              </div>
            </div>

            <div className="mx-tracks-bento">
              <Link to="/exams" className="mx-track-feature-card">
                <img
                  src={studentStudyImg}
                  alt="Student focused on exam preparation"
                />
                <div className="mx-track-feature-overlay">
                  <span className="mx-track-play">
                    <Trophy size={16} aria-hidden="true" />
                  </span>
                  <small>COMPLETE EXAM SUITE</small>
                  <h3>All-India CBT Readiness</h3>
                  <p>
                    Timed Physics, Chemistry, Mathematics, Biology & Coding
                    assessments in one workspace.
                  </p>
                </div>
              </Link>

              <div className="mx-tracks-subgrid">
                {preparationTracks.map((track) => (
                  <Link
                    key={track.title}
                    to={track.href}
                    className="mx-track-mini-card"
                  >
                    <div className="mx-track-mini-top">
                      <span>{track.badge}</span>
                      <ArrowUpRight size={15} aria-hidden="true" />
                    </div>
                    <strong>{track.title}</strong>
                    <b>{track.meta}</b>
                    <small>{track.sub}</small>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 5. OUR OFFERINGS — EXAM DISCOVERY GRID (Screenshot 5) */}
        <section className="mx-offerings-section" id="offerings">
          <div className="container">
            <div className="mx-section-top">
              <div>
                <span className="mx-eyebrow-dot">● OUR OFFERINGS</span>
                <h2>
                  {landing?.heading || "Choose examinations built"}{" "}
                  <span className="mx-accent-blue">for your target.</span>
                </h2>
                <p>
                  {landing?.description ||
                    "Structured mock examinations for JEE Main, JEE Advanced, MHT-CET, NEET UG, and Technical assessments."}
                </p>
              </div>
              <Link to="/exams" className="btn btn-outline small">
                {landing?.buttonLabel || "Explore all exams"}{" "}
                <ArrowRight size={15} />
              </Link>
            </div>

            <div className="mx-target-switcher">
              <span className="mx-target-label">TARGET</span>
              <div className="mx-target-pills" role="tablist" aria-label="Filter exams by target">
                {[
                  ["All", "All Exams"],
                  ["JEE Main", "JEE Main"],
                  ["JEE Advanced", "JEE Advanced"],
                  ["NEET", "NEET UG"],
                  ["Technical", "Technical"],
                ].map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    role="tab"
                    aria-selected={selectedTarget === val}
                    className={selectedTarget === val ? "active" : ""}
                    onClick={() => setSelectedTarget(val)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mx-offerings-grid">
              {filteredOfferings.map((exam) => (
                <ExamCard key={exam.id} exam={exam} />
              ))}
            </div>
          </div>
        </section>

        {/* 6. DARK FEATURES BENTO (Screenshot 6) */}
        <section className="mx-dark-band" id="features">
          <div className="container">
            <div className="mx-dark-intro">
              <span className="mx-eyebrow-dot cyan">● FEATURES</span>
              <h2>
                Platform tools that help you{" "}
                <span className="mx-accent-cyan">sharpen your score.</span>
              </h2>
            </div>

            <div className="mx-features-grid">
              {/* Feature Card 1: Instant Scorecards */}
              <article className="mx-feature-dark-card">
                <div className="mx-feature-preview scorecard">
                  <div className="mx-preview-head">
                    <span className="mx-preview-badge">AUTO-GRADED</span>
                    <span className="mx-preview-time">Instant</span>
                  </div>
                  <div className="mx-preview-score-box">
                    <div className="mx-preview-ring">
                      <strong>84%</strong>
                      <small>Accuracy</small>
                    </div>
                    <div className="mx-preview-bars">
                      <div>
                        <span>Physics</span>
                        <i>
                          <b style={{ width: "86%" }} />
                        </i>
                      </div>
                      <div>
                        <span>Chemistry</span>
                        <i>
                          <b style={{ width: "78%" }} />
                        </i>
                      </div>
                      <div>
                        <span>Maths / Bio</span>
                        <i>
                          <b style={{ width: "90%" }} />
                        </i>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="mx-feature-body">
                  <div className="mx-feature-title-row">
                    <span className="mx-feature-icon" aria-hidden="true">
                      <LineChart size={16} />
                    </span>
                    <div>
                      <h3>Detailed Scorecards</h3>
                      <small>ANALYZE</small>
                    </div>
                  </div>
                  <p>
                    Review accuracy, subject-wise marks, and answer explanations
                    immediately after submitting any mock.
                  </p>
                </div>
              </article>

              {/* Feature Card 2: Multi-Subject Question Bank */}
              <article className="mx-feature-dark-card">
                <div className="mx-feature-preview builder">
                  <div className="mx-preview-head">
                    <span className="mx-preview-badge">SUBJECT BANK</span>
                    <span className="mx-preview-chip">MULTI-PATTERN</span>
                  </div>
                  <div className="mx-builder-chips">
                    <span className="active">Biology</span>
                    <span>Physics</span>
                    <span>Chemistry</span>
                    <span>Maths</span>
                  </div>
                  <div className="mx-builder-rows">
                    <div>
                      <CheckCircle2 size={14} color="#38bdf8" />
                      <span>Human Physiology & Genetics</span>
                      <small>45 Qs</small>
                    </div>
                    <div>
                      <CheckCircle2 size={14} color="#38bdf8" />
                      <span>Mechanics & Electromagnetism</span>
                      <small>30 Qs</small>
                    </div>
                  </div>
                  <div className="mx-builder-foot">
                    <span>Timed · Negative Marking</span>
                    <Link to="/exams">Explore →</Link>
                  </div>
                </div>
                <div className="mx-feature-body">
                  <div className="mx-feature-title-row">
                    <span className="mx-feature-icon" aria-hidden="true">
                      <BookOpen size={16} />
                    </span>
                    <div>
                      <h3>Structured Question Banks</h3>
                      <small>PRACTICE</small>
                    </div>
                  </div>
                  <p>
                    Practice curated Physics, Chemistry, Mathematics, Biology,
                    and Java MCQs aligned to real exam patterns.
                  </p>
                </div>
              </article>

              {/* Feature Card 3: Smart MeritX AI Assistant */}
              <article className="mx-feature-dark-card">
                <div className="mx-feature-preview ai-card">
                  <button
                    type="button"
                    className={`mx-flip-card ${
                      previewCardFlipped ? "flipped" : ""
                    }`}
                    onClick={() => setPreviewCardFlipped((prev) => !prev)}
                  >
                    <small>SMART MERITX AI</small>
                    <strong>
                      {previewCardFlipped
                        ? "FIFO = First-In, First-Out (Queue)"
                        : "Which data structure follows FIFO?"}
                    </strong>
                    <span>
                      {previewCardFlipped
                        ? "TAP TO FLIP QUESTION"
                        : "TAP TO REVEAL ANSWER"}
                    </span>
                  </button>
                </div>
                <div className="mx-feature-body">
                  <div className="mx-feature-title-row">
                    <span className="mx-feature-icon" aria-hidden="true">
                      <BrainCircuit size={16} />
                    </span>
                    <div>
                      <h3>Smart MeritX AI Tutor</h3>
                      <small>REVISE</small>
                    </div>
                  </div>
                  <p>
                    Ask concept questions, upload MCQ screenshots, or check live
                    exam schedules with the built-in AI assistant.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* 7. STUDY ENVIRONMENTS 4-COLUMN GALLERY (Screenshot 7 Structure + Section 6 Images) */}
        <section className="mx-gallery-section">
          <div className="container">
            <div className="mx-gallery-head">
              <span className="mx-eyebrow-dot">● BUILT FOR ASPIRANTS</span>
              <h2>
                Designed for focused{" "}
                <span className="mx-accent-blue">competitive preparation.</span>
              </h2>
              <p>
                Whether revising NCERT fundamentals or rehearsing 3-hour CBT
                papers, MeritX keeps your workflow calm and distraction-free.
              </p>
            </div>

            <div className="mx-divider-label">
              <span>LEARNING ENVIRONMENTS</span>
            </div>

            <div className="mx-gallery-grid">
              {studyEnvironments.map((item) => (
                <article key={item.title} className="mx-gallery-card">
                  <div className="mx-gallery-img-wrap">
                    <img src={item.image} alt={item.alt} loading="lazy" />
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.caption}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 8. WHY MERITX — 6-CARD CAPABILITY GRID (Screenshot 8) */}
        <section className="mx-why-section" id="about">
          <div className="container">
            <div className="mx-why-head">
              <span className="mx-eyebrow-dot">● WHY MERITX</span>
              <h2>
                Built for serious aspirants,{" "}
                <span className="mx-accent-blue">verified end-to-end.</span>
              </h2>
            </div>

            <div className="mx-why-grid">
              {whyMeritxCards.map((card) => (
                <article key={card.kicker} className="mx-why-card">
                  <span className="mx-why-kicker">{card.kicker}</span>

                  <div className={`mx-why-graphic ${card.graphic}`} aria-hidden="true">
                    {card.graphic === "bars" && (
                      <div className="g-bars">
                        <span style={{ height: "34%" }} />
                        <span style={{ height: "46%" }} />
                        <span style={{ height: "54%" }} />
                        <span style={{ height: "72%" }} />
                        <span style={{ height: "88%" }} />
                        <span style={{ height: "100%" }} />
                      </div>
                    )}
                    {card.graphic === "avatars" && (
                      <div className="g-avatars">
                        <span>P</span>
                        <span>C</span>
                        <span>M</span>
                        <span>B</span>
                        <span className="plus">+</span>
                      </div>
                    )}
                    {card.graphic === "dots" && (
                      <div className="g-dots">
                        {Array.from({ length: 24 }, (_, idx) => (
                          <i key={idx} className={idx % 3 === 0 ? "lit" : ""} />
                        ))}
                      </div>
                    )}
                    {card.graphic === "cards" && (
                      <div className="g-cards">
                        <span />
                        <span className="front" />
                      </div>
                    )}
                    {card.graphic === "grid" && (
                      <div className="g-matrix">
                        {Array.from({ length: 27 }, (_, idx) => (
                          <i key={idx} />
                        ))}
                      </div>
                    )}
                    {card.graphic === "timeline" && (
                      <div className="g-timeline">
                        <i />
                        <span />
                        <span />
                        <span className="end" />
                      </div>
                    )}
                  </div>

                  <h3>{card.title}</h3>
                  <strong>{card.subtitle}</strong>
                  <p>{card.desc}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 9. TRACKS STRIP + ASK SMART MERITX COUNSELLOR CARD (Screenshot 9) */}
        <section className="mx-coverage-section">
          <div className="container">
            <div className="mx-coverage-head">
              <span className="mx-eyebrow-dot">● EXAM COVERAGE</span>
              <h2>
                Supporting India’s key{" "}
                <span className="mx-accent-blue">entrance & tech tracks.</span>
              </h2>
            </div>

            <div className="mx-coverage-strip">
              {coverageTracks.map((t) => (
                <Link key={t.name} to="/exams" className="mx-coverage-tile">
                  <strong>{t.name}</strong>
                  <small>{t.sub}</small>
                </Link>
              ))}
            </div>

            {/* Counsellor / Smart MeritX Card */}
            <div className="mx-counsellor-card">
              <div className="mx-counsellor-copy">
                <span className="mx-eyebrow-dot">● HAPPY TO HELP!</span>
                <h3>
                  Not sure which exam fits?{" "}
                  <span className="mx-accent-blue">Ask Smart MeritX.</span>
                </h3>
                <p>
                  Chat instantly with our built-in AI exam assistant to compare
                  mock tests, solve practice MCQs, or explore registration
                  steps.
                </p>
                <div className="mx-counsellor-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={openChatbot}
                  >
                    <Sparkles size={15} aria-hidden="true" /> Open Smart MeritX
                  </button>
                  <Link to="/exams" className="btn btn-outline">
                    Browse All Exams <ArrowRight size={15} />
                  </Link>
                </div>
              </div>

              <div className="mx-counsellor-preview">
                <div className="mx-chat-widget-head">
                  <div className="mx-chat-widget-avatar" aria-hidden="true">
                    <Sparkles size={16} />
                  </div>
                  <div>
                    <strong>Smart MeritX Assistant</strong>
                    <small>● Online now · AI Exam Helper</small>
                  </div>
                </div>
                <div className="mx-chat-bubble-in">
                  Hi! Which examination are you preparing for right now?
                </div>
                <div className="mx-chat-quick-chips">
                  <button type="button" onClick={openChatbot}>
                    JEE Main & Advanced
                  </button>
                  <button type="button" onClick={openChatbot}>
                    NEET UG Biology
                  </button>
                  <button type="button" onClick={openChatbot}>
                    How to register?
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 10. STUDENT WORKSPACE ACCESS (Preserved Functional Login & OTP Register) */}
        <section className="home-auth-section" id="student-portal">
          <div className="container">
            <div className="mx-auth-intro">
              <span className="mx-eyebrow-dot">● STUDENT WORKSPACE ACCESS</span>
              <h2>
                Start Your{" "}
                <span className="mx-accent-blue">Preparation Journey</span>
              </h2>
              <p>
                Access timed mock tests, question-wise analytics, wallet
                registrations, and performance reports.
              </p>
            </div>

            <div className="home-auth-card">
              {user ? (
                <div style={{ textAlign: "center", padding: "16px 0" }}>
                  <div className="mx-signed-avatar">
                    {user?.name?.charAt(0) || "S"}
                  </div>
                  <h3 className="mx-signed-name">Signed in as {user?.name}</h3>
                  <p className="mx-signed-meta">
                    Role: <strong>{user?.role}</strong> · {user?.email}
                  </p>
                  <Link
                    to={user.role === "student" ? "/student" : "/" + user.role}
                    className="btn btn-primary"
                  >
                    Open Dashboard <ArrowRight size={16} />
                  </Link>
                </div>
              ) : (
                <>
                  <div className="home-auth-tabs">
                    <button
                      type="button"
                      className={`home-auth-tab ${
                        authTab === "login" ? "active" : ""
                      }`}
                      onClick={() => {
                        setAuthTab("login");
                        setAuthError("");
                        setAuthNotice("");
                      }}
                    >
                      <User size={15} /> Student Login
                    </button>
                    <button
                      type="button"
                      className={`home-auth-tab ${
                        authTab === "register" ? "active" : ""
                      }`}
                      onClick={() => {
                        setAuthTab("register");
                        setAuthError("");
                        setAuthNotice("");
                      }}
                    >
                      <GraduationCap size={15} /> Create Student Account
                    </button>
                  </div>

                  {authNotice && (
                    <div className="alert success">{authNotice}</div>
                  )}
                  {authError && <div className="alert error">{authError}</div>}

                  {authTab === "login" ? (
                    <form onSubmit={handleHomeStudentLogin}>
                      <div className="field">
                        <label>Student Email Address</label>
                        <input
                          type="email"
                          value={authEmail}
                          onChange={(e) => setAuthEmail(e.target.value)}
                          placeholder="student@example.com"
                          required
                        />
                      </div>

                      <div className="field">
                        <label>Password</label>
                        <div className="password-wrap">
                          <input
                            type={authShowPass ? "text" : "password"}
                            value={authPassword}
                            onChange={(e) => setAuthPassword(e.target.value)}
                            placeholder="Enter password"
                            required
                          />
                          <button
                            type="button"
                            onClick={() => setAuthShowPass(!authShowPass)}
                            aria-label={
                              authShowPass ? "Hide password" : "Show password"
                            }
                          >
                            {authShowPass ? (
                              <EyeOff size={16} />
                            ) : (
                              <Eye size={16} />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="mx-auth-forgot-row">
                        <Link to="/forgot-password">Forgot Password?</Link>
                      </div>

                      <button
                        type="submit"
                        className="btn btn-primary home-auth-submit"
                        disabled={authBusy}
                      >
                        {authBusy ? "Signing in..." : "Sign In as Student"}{" "}
                        <ArrowRight size={16} />
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleHomeStudentRegister} noValidate>
                      <div className="field">
                        <label>Full Name</label>
                        <input
                          type="text"
                          value={authName}
                          onChange={(e) => setAuthName(e.target.value)}
                          placeholder="Your full name"
                          required
                        />
                      </div>

                      <div className="field">
                        <label>Student Email Address</label>
                        <input
                          type="email"
                          value={authEmail}
                          onChange={(e) => setAuthEmail(e.target.value)}
                          placeholder="student@example.com"
                          required
                        />
                      </div>

                      <div className="field">
                        <label>Create Password</label>
                        <div className="password-wrap">
                          <input
                            type={authShowPass ? "text" : "password"}
                            value={authPassword}
                            onChange={(e) => setAuthPassword(e.target.value)}
                            placeholder="8+ chars, upper, lower, number, symbol"
                            minLength={8}
                            required
                          />
                          <button
                            type="button"
                            onClick={() => setAuthShowPass(!authShowPass)}
                            aria-label={
                              authShowPass ? "Hide password" : "Show password"
                            }
                          >
                            {authShowPass ? (
                              <EyeOff size={16} />
                            ) : (
                              <Eye size={16} />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="field">
                        <label>Confirm Password</label>
                        <input
                          type={authShowPass ? "text" : "password"}
                          value={authConfirmPassword}
                          onChange={(e) =>
                            setAuthConfirmPassword(e.target.value)
                          }
                          placeholder="Re-enter your password"
                          required
                        />
                      </div>

                      <div className="field">
                        <label>Target Examination</label>
                        <select
                          value={authTarget}
                          onChange={(e) => setAuthTarget(e.target.value)}
                        >
                          <option>JEE Main</option>
                          <option>JEE Advanced</option>
                          <option>NEET UG</option>
                          <option>MHT-CET</option>
                        </select>
                      </div>

                      <label className="mx-auth-terms-row">
                        <input
                          type="checkbox"
                          checked={authAgreeTerms}
                          onChange={(e) => setAuthAgreeTerms(e.target.checked)}
                        />
                        <span>
                          I agree to the Terms &amp; Conditions and Privacy
                          Policy
                        </span>
                      </label>

                      <button
                        type="submit"
                        className="btn btn-primary home-auth-submit"
                        disabled={authBusy}
                      >
                        {authBusy
                          ? "Sending OTP via Brevo..."
                          : "Send OTP & Continue"}{" "}
                        <ArrowRight size={16} />
                      </button>
                    </form>
                  )}
                </>
              )}
            </div>
          </div>
        </section>

        {/* 11. FAQ & TRANSPARENCY SECTION */}
        <section className="mx-faq-section" id="contact">
          <div className="container mx-faq-grid">
            <div>
              <span className="mx-eyebrow-dot">● GOOD TO KNOW</span>
              <h2>
                Built as a transparent{" "}
                <span className="mx-accent-blue">learning platform.</span>
              </h2>
              <p>
                Student profiles, exam registrations, and practice attempts are
                stored securely via the MeritX API. Wallet & payment flows run
                in test/demo mode.
              </p>
              <Link className="btn btn-outline small" to="/login">
                Student Login <ArrowRight size={15} />
              </Link>
            </div>
            <div className="mx-faq-list">
              {[
                [
                  "How is my exam progress saved?",
                  "Your student account, registrations, in-progress responses, and completed scorecards are saved by the MeritX API.",
                ],
                [
                  "Are payments or prizes real money?",
                  "No. Fee, wallet top-up, and prize items run in test/illustrative demo mode with no real monetary charges.",
                ],
                [
                  "How do I start a mock examination?",
                  "Sign in or register as a student, open any published exam from the catalog, complete registration, and launch the CBT interface during the exam window.",
                ],
              ].map(([question, answer], index) => (
                <details key={question} open={index === 0}>
                  <summary>
                    {question}
                    <ChevronDown size={18} />
                  </summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
