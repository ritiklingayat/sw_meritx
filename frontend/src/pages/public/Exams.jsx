import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Users,
  ArrowUpRight,
  Search,
  SlidersHorizontal,
  CheckCircle2,
  Lock,
  Sparkles,
  Compass,
  Clock3,
  ShieldCheck,
} from 'lucide-react';
import { SiteFooter, SiteHeader, Empty, Loading } from '../../components/Layouts';
import { api, money } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import {
  getExamScheduleInfo,
  formatDate,
  formatTime,
} from '../../services/schedulingService';
import './Exams.css';

export function ExamCard({ exam, action }) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 10000);
    return () => clearInterval(timer);
  }, []);

  const schedule = getExamScheduleInfo(exam, new Date(now));
  const isFeeHidden = exam.feeVisible === false;
  const tagText = String(exam.tag || '');
  const isHighlighted =
    schedule.isLive ||
    tagText.toLowerCase().includes('popular') ||
    tagText.toLowerCase().includes('trending');

  const ribbonLabel = schedule.isLive
    ? 'LIVE NOW'
    : tagText.toLowerCase().includes('popular')
    ? 'MOST POPULAR'
    : tagText.toLowerCase().includes('trending')
    ? 'TRENDING'
    : '';

  const statusTone =
    schedule.examStatus === 'Live'
      ? 'live'
      : schedule.examStatus === 'Starting Soon'
      ? 'soon'
      : schedule.examStatus === 'Completed'
      ? 'ended'
      : 'upcoming';

  const hasScoreTag = tagText.toLowerCase().startsWith('score:');

  return (
    <article className={`mx-exam-card ${isHighlighted ? 'highlighted' : ''}`}>
      {ribbonLabel && (
        <div className="mx-exam-ribbon" aria-hidden="true">
          ★ {ribbonLabel}
        </div>
      )}

      {/* Dark Navy Feature Header (Matches Reference Card Structure) */}
      <div className="mx-exam-card-dark">
        <div className="mx-exam-pills">
          <span className="mx-exam-pill accent">{exam.type || 'Standard Exam'}</span>
          <span className="mx-exam-pill">{exam.duration || 60} MIN</span>
          <span className="mx-exam-pill">
            {schedule.proctoringRequired ? 'PROCTORED' : 'CBT MODE'}
          </span>
        </div>

        <h3 className="mx-exam-dark-title">{exam.title}</h3>

        <ul className="mx-exam-bullets">
          <li>{exam.questions || 30} MCQs</li>
          <li>{exam.marks || 100} Marks</li>
          <li>{formatDate(schedule.startsAt || exam.date)}</li>
          <li>
            {formatTime(schedule.startsAt)} – {formatTime(schedule.endsAt)}
          </li>
          <li>{exam.negativeMarking === false ? 'No Negative Mark' : 'Negative Marking'}</li>
          <li>{schedule.registrationStatus}</li>
        </ul>
      </div>

      {/* Light Body Footer */}
      <div className="mx-exam-card-light">
        <div className="mx-exam-meta-row">
          <span className="mx-exam-joined">
            <Users size={13} aria-hidden="true" />
            {(exam.registered || 0).toLocaleString('en-IN')} Joined
          </span>
          <span className={`mx-exam-status-chip ${statusTone}`}>
            ● {schedule.examStatus === 'Starting Soon' ? schedule.countdownText : schedule.examStatus}
          </span>
        </div>

        <div className="mx-exam-subject-line">{exam.subject}</div>

        {hasScoreTag ? (
          <div className="mx-exam-score-pill">{tagText}</div>
        ) : (
          <p className="mx-exam-desc">
            {exam.description ||
              'Timed competitive mock examination with detailed scorecard and review.'}
          </p>
        )}

        <div className="mx-exam-bottom">
          <div className="mx-exam-price-col">
            <small>REGISTRATION</small>
            {isFeeHidden ? (
              <Link to="/login" state={{ from: `/exams/${exam.id}`, examId: exam.id, examTitle: exam.title }} className="mx-exam-login-price">
                <Lock size={12} aria-hidden="true" /> Login to view
              </Link>
            ) : (
              <strong>{exam.fee ? money(exam.fee) : 'FREE'}</strong>
            )}
          </div>

          <div className="mx-exam-action-col">
            {action || (
              <Link to={'/exams/' + exam.id} className="btn btn-primary small mx-exam-cta">
                View Details <ArrowUpRight size={14} />
              </Link>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

const categoryTracks = [
  { id: 'All', label: 'All Exams' },
  { id: 'JEE Main', label: 'JEE Main' },
  { id: 'JEE Advanced', label: 'JEE Advanced' },
  { id: 'NEET', label: 'NEET UG' },
  { id: 'Technical', label: 'Technical / IT' },
];

export default function Exams() {
  const { token, user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialType = searchParams.get('type') || 'All';

  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState(initialType);
  const [sortBy, setSortBy] = useState('recommended');

  useEffect(() => {
    const paramType = searchParams.get('type');
    if (paramType) setFilter(paramType);
  }, [searchParams]);

  useEffect(() => {
    api('/exams', { token })
      .then((d) => setExams(d.exams || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [token]);

  const handleTrackChange = (trackId) => {
    setFilter(trackId);
    if (trackId === 'All') {
      searchParams.delete('type');
      setSearchParams(searchParams, { replace: true });
    } else {
      setSearchParams({ type: trackId }, { replace: true });
    }
  };

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = exams.filter((e) => {
      const typeStr = `${e.type || ''} ${e.category || ''} ${e.title || ''}`.toLowerCase();
      const matchesFilter =
        filter === 'All' ||
        filter === 'All Exams' ||
        typeStr.includes(filter.toLowerCase());
      const matchesQuery =
        !q ||
        `${e.title || ''} ${e.subject || ''} ${e.type || ''} ${e.description || ''}`
          .toLowerCase()
          .includes(q);
      return matchesFilter && matchesQuery;
    });

    if (sortBy === 'fee_asc') {
      return [...list].sort((a, b) => Number(a.fee || 0) - Number(b.fee || 0));
    }
    if (sortBy === 'popular') {
      return [...list].sort((a, b) => Number(b.registered || 0) - Number(a.registered || 0));
    }
    return list;
  }, [exams, filter, query, sortBy]);

  return (
    <>
      <SiteHeader />
      <main className="exams-page">
        <div className="container">
          <nav className="exams-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span>/</span>
            <span>Examinations</span>
          </nav>

          <div className="exams-heading">
            <h1>
              Our Examinations for <span className="gradient-text">JEE, NEET & Tech</span>
            </h1>
            <p>
              Structured mock tests and timed assessments built on an authentic NTA-style
              CBT interface. Filter by exam track, search by subject, and register directly
              from your student wallet.
            </p>
          </div>

          <div className="exam-controls-bar">
            <div className="exam-filter-pill">
              <SlidersHorizontal size={16} aria-hidden="true" />
              <select
                aria-label="Filter exam track"
                value={filter}
                onChange={(e) => handleTrackChange(e.target.value)}
              >
                <option value="All">All Tracks</option>
                <option value="JEE">JEE (Main & Adv)</option>
                <option value="NEET">NEET UG</option>
                <option value="Technical">Technical / Java</option>
              </select>
            </div>

            <div className="exam-track-tabs" role="tablist" aria-label="Exam category tabs">
              {categoryTracks.map((track) => (
                <button
                  key={track.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === track.id}
                  className={`exam-track-tab ${filter === track.id ? 'active' : ''}`}
                  onClick={() => handleTrackChange(track.id)}
                >
                  {track.label}
                </button>
              ))}
            </div>

            <div className="exam-search">
              <Search size={17} aria-hidden="true" />
              <input
                aria-label="Search exams"
                placeholder="Search exams, subjects..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="exam-guidance-strip">
            <div className="exam-guidance-left">
              <span className="exam-guidance-icon" aria-hidden="true">
                <Compass size={20} />
              </span>
              <div>
                <strong>Not sure which examination fits your preparation?</strong>
                <p>
                  Ask Smart MeritX AI Assistant for guidance or head to your student
                  portal to track registered mocks.
                </p>
              </div>
            </div>
            <div className="exam-guidance-actions">
              <button
                type="button"
                className="btn btn-primary small"
                onClick={() => window.dispatchEvent(new CustomEvent('meritx:open-chatbot'))}
              >
                <Sparkles size={14} aria-hidden="true" /> Ask Smart MeritX
              </button>
              <Link
                to={user ? '/' + user.role : '/register'}
                className="btn btn-outline small"
              >
                {user ? 'Open Dashboard' : 'Student Portal'} <ArrowUpRight size={14} />
              </Link>
            </div>
          </div>

          {!loading && (
            <div className="exam-results-meta">
              <span>
                <strong>{shown.length}</strong> examination{shown.length === 1 ? '' : 's'} found
              </span>
              <label className="exam-sort-wrap">
                <span>Sorted by</span>
                <select
                  aria-label="Sort examinations"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <option value="recommended">Recommended</option>
                  <option value="popular">Most Joined</option>
                  <option value="fee_asc">Fee: Low to High</option>
                </select>
              </label>
            </div>
          )}

          {loading ? (
            <Loading />
          ) : shown.length ? (
            <div className="exam-list-grid">
              {shown.map((e) => (
                <ExamCard key={e.id} exam={e} />
              ))}
            </div>
          ) : (
            <Empty title="No matching exams" text="Try a different search or exam track filter." />
          )}

          <div className="exam-note">
            <CheckCircle2 size={17} aria-hidden="true" />
            <span>
              Paid examinations use your secure MeritX student wallet & simulated Razorpay
              demo checkout.
            </span>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
