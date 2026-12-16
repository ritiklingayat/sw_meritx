import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Send,
  X,
  Maximize2,
  Minimize2,
  Minus,
  Trash2,
  RefreshCw,
  AlertCircle,
  Sparkles,
  Copy,
  Check,
  ImagePlus,
  Square,
  ExternalLink,
  Globe,
  LogIn,
  UserPlus,
  Lock
} from 'lucide-react';
import { api, apiStream } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import './SmartMeritX.css';

export const GUEST_SUGGESTED_QUESTIONS = [
  'How do I create a MeritX account?',
  'How do I log in?',
  'How do I reset my password?',
  'How do I navigate the MeritX website?',
  'What are the features of MeritX?',
  'How do I access courses & exams after registration?'
];

export const SUGGESTED_QUESTIONS = [
  'Which data structure follows FIFO? A) Stack B) Queue C) Tree D) Graph',
  'Explain quantum computing in simple words',
  'Write a Java program to reverse a string',
  'What are the latest AI developments?',
  'How many exams are available on MeritX?',
  'Generate a 3-question practice quiz on calculus'
];

const GUEST_WELCOME_MESSAGE =
  "Hello! I'm MeritX Mentor. I can help you get started with MeritX, create your account, and guide you through the platform. Sign in to unlock your full AI learning assistant!";

const AUTH_WELCOME_MESSAGE =
  "Welcome back! I'm MeritX Mentor, your personal AI learning assistant. Ask me anything about programming, mathematics, science, competitive exams, or any other topic. I'm here to help!";

const DEFAULT_GUEST_ACTIONS = [
  { label: 'Sign In', path: '/login', variant: 'primary' },
  { label: 'Create Account', path: '/register', variant: 'secondary' }
];

function SmartBotIcon({ size = 28 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="smx-bot-svg"
    >
      <line x1="18" y1="3.5" x2="18" y2="8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="18" cy="3" r="2.2" fill="#67e8f9" />
      <rect x="6" y="8" width="24" height="20" rx="7" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="2.1" />
      <rect x="3" y="14.5" width="3" height="7" rx="1.5" fill="currentColor" />
      <rect x="30" y="14.5" width="3" height="7" rx="1.5" fill="currentColor" />
      <rect x="10" y="12.5" width="16" height="9.5" rx="4" fill="#0f172a" fillOpacity="0.88" stroke="#67e8f9" strokeWidth="1.2" />
      <circle cx="14.5" cy="17.2" r="1.9" fill="#67e8f9" />
      <circle cx="21.5" cy="17.2" r="1.9" fill="#67e8f9" />
      <path d="M14.5 24.5C15.8 25.5 20.2 25.5 21.5 24.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M29.5 5.5L30.3 7.5L32.3 8.3L30.3 9.1L29.5 11.1L28.7 9.1L26.7 8.3L28.7 7.5L29.5 5.5Z" fill="#67e8f9" />
    </svg>
  );
}

function isSafeHref(url = '') {
  return /^(https?:\/\/|\/)/i.test(String(url).trim());
}

function renderInlineFormatting(text, keyPrefix) {
  const pattern = /(<br\s*\/?>|\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/gi;
  const parts = String(text || '').split(pattern);
  return parts.map((part, i) => {
    if (!part) return null;
    if (/^<br\s*\/?>$/i.test(part)) {
      return <br key={`${keyPrefix}-br-${i}`} />;
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch && isSafeHref(linkMatch[2])) {
      const href = linkMatch[2].trim();
      const external = /^https?:\/\//i.test(href);
      return (
        <a
          key={`${keyPrefix}-lnk-${i}`}
          href={href}
          className="smx-link"
          {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        >
          {linkMatch[1]}
          {external && <ExternalLink size={11} className="smx-link-icon" />}
        </a>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={`${keyPrefix}-b-${i}`}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={`${keyPrefix}-i-${i}`} className="smx-italic-note">{part.slice(1, -1)}</em>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return <code key={`${keyPrefix}-c-${i}`} className="smx-inline-code">{part.slice(1, -1)}</code>;
    }
    return <React.Fragment key={`${keyPrefix}-t-${i}`}>{part}</React.Fragment>;
  });
}

function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div className="smx-code-block">
      <div className="smx-code-header">
        <span className="smx-code-lang">{language || 'code'}</span>
        <button type="button" className="smx-code-copy-btn" onClick={handleCopy}>
          {copied ? <><Check size={12} /> Copied</> : <><Copy size={12} /> Copy</>}
        </button>
      </div>
      <pre className="smx-code-pre">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function FormattedMessage({ content }) {
  const raw = String(content || '').replace(/\r\n/g, '\n');
  const segments = raw.split(/(```[a-zA-Z0-9_+-]*\n[\s\S]*?```)/g);

  const renderMarkdownText = (textBlock, segIdx) => {
    const lines = textBlock.split('\n');
    const blocks = [];
    let listItems = [];
    let listOrdered = false;
    let tableRows = [];

    const flushList = (key) => {
      if (listItems.length > 0) {
        const Tag = listOrdered ? 'ol' : 'ul';
        blocks.push(
          <Tag key={`list-${segIdx}-${key}`} className="smx-msg-list">
            {listItems.map((item, liIdx) => (
              <li key={`li-${segIdx}-${key}-${liIdx}`}>{renderInlineFormatting(item, `li-${segIdx}-${key}-${liIdx}`)}</li>
            ))}
          </Tag>
        );
        listItems = [];
      }
    };

    const flushTable = (key) => {
      if (tableRows.length > 0) {
        const header = tableRows[0];
        const bodyRows = tableRows.slice(1).filter((r) => !r.every((c) => /^:?-+:?$/.test(c.trim())));
        blocks.push(
          <div key={`tbl-${segIdx}-${key}`} className="smx-table-wrap">
            <table className="smx-table">
              <thead>
                <tr>
                  {header.map((cell, ci) => (
                    <th key={`th-${ci}`}>{renderInlineFormatting(cell.trim(), `th-${segIdx}-${key}-${ci}`)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {bodyRows.map((row, ri) => (
                  <tr key={`tr-${ri}`}>
                    {row.map((cell, ci) => (
                      <td key={`td-${ri}-${ci}`}>{renderInlineFormatting(cell.trim(), `td-${segIdx}-${key}-${ri}-${ci}`)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        tableRows = [];
      }
    };

    lines.forEach((rawLine, idx) => {
      const line = rawLine.trim();
      if (!line) {
        flushList(idx);
        flushTable(idx);
        return;
      }

      if (line.startsWith('|') && line.endsWith('|')) {
        flushList(idx);
        const cells = line.slice(1, -1).split('|');
        tableRows.push(cells);
        return;
      }
      flushTable(idx);

      const headingMatch = line.match(/^(#{1,3})\s+(.*)$/);
      if (headingMatch) {
        flushList(idx);
        const level = headingMatch[1].length;
        blocks.push(
          <div key={`h-${segIdx}-${idx}`} className={`smx-msg-h smx-msg-h${level}`}>
            {renderInlineFormatting(headingMatch[2], `h-${segIdx}-${idx}`)}
          </div>
        );
        return;
      }

      if (line.startsWith('> ')) {
        flushList(idx);
        blocks.push(
          <blockquote key={`q-${segIdx}-${idx}`} className="smx-blockquote">
            {renderInlineFormatting(line.slice(2), `q-${segIdx}-${idx}`)}
          </blockquote>
        );
        return;
      }

      const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
      const numMatch = line.match(/^\d+\.\s+(.*)$/);
      if (bulletMatch) {
        if (listItems.length > 0 && listOrdered) flushList(idx);
        listOrdered = false;
        listItems.push(bulletMatch[1]);
      } else if (numMatch) {
        if (listItems.length > 0 && !listOrdered) flushList(idx);
        listOrdered = true;
        listItems.push(numMatch[1]);
      } else {
        flushList(idx);
        blocks.push(
          <p key={`p-${segIdx}-${idx}`} className="smx-msg-p">
            {renderInlineFormatting(line, `p-${segIdx}-${idx}`)}
          </p>
        );
      }
    });

    flushList(lines.length);
    flushTable(lines.length);
    return blocks;
  };

  return (
    <div className="smx-msg-body">
      {segments.map((seg, idx) => {
        if (!seg) return null;
        const codeMatch = seg.match(/^```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```$/);
        if (codeMatch) {
          return <CodeBlock key={`cb-${idx}`} language={codeMatch[1]} code={codeMatch[2].replace(/\n$/, '')} />;
        }
        return <React.Fragment key={`txt-${idx}`}>{renderMarkdownText(seg, idx)}</React.Fragment>;
      })}
    </div>
  );
}

function formatToolLabel(toolName) {
  if (!toolName) return 'MeritX Mentor is thinking...';
  if (toolName === 'webSearch') return 'Searching the web for latest information...';
  return 'Checking live MeritX platform data...';
}

export default function SmartMeritX() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, token, clearSession } = useAuth();

  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [attachedImage, setAttachedImage] = useState(null);
  const [sending, setSending] = useState(false);
  const [thinkingLabel, setThinkingLabel] = useState('MeritX Mentor is thinking...');
  const [errorMsg, setErrorMsg] = useState('');
  const [devErrorMsg, setDevErrorMsg] = useState('');
  const [lastFailedPayload, setLastFailedPayload] = useState(null);
  const [copiedMsgId, setCopiedMsgId] = useState('');
  const [aiStatus, setAiStatus] = useState({
    configured: true,
    aiConfigured: true,
    setupHint: '',
    provider: '',
    model: '',
    mode: token && user ? 'authenticated' : 'guest',
    authenticated: Boolean(token && user),
    sessionExpired: false,
    checked: false
  });

  const messagesContainerRef = useRef(null);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const fileInputRef = useRef(null);
  const abortRef = useRef(null);
  const userKeyRef = useRef(user?.id && token ? `${user.id}:${token.slice(-8)}` : 'guest');

  const isAuthenticatedMode = Boolean(
    user && token && (aiStatus.checked ? aiStatus.authenticated : true)
  );

  const isHiddenRoute = useMemo(() => {
    const p = location.pathname || '/';
    return (
      p.startsWith('/take/') ||
      p.startsWith('/admin') ||
      p.startsWith('/superadmin') ||
      p.startsWith('/teacher')
    );
  }, [location.pathname]);

  const syncBackendAuthStatus = useCallback(() => {
    api('/ai/status', { token })
      .then((res) => {
        if (!res) return;
        const backendAuthed = Boolean(res.authenticated);
        if (token && !backendAuthed) {
          // Backend rejected or expired token -> restore Guest Mode automatically
          clearSession();
        }
        setAiStatus({
          configured: Boolean(res.configured),
          aiConfigured: res.aiConfigured !== undefined ? Boolean(res.aiConfigured) : Boolean(res.configured),
          setupHint: res.setupHint || '',
          provider: res.provider || '',
          model: res.model || '',
          mode: backendAuthed ? 'authenticated' : 'guest',
          authenticated: backendAuthed,
          sessionExpired: Boolean(res.sessionExpired),
          checked: true
        });
      })
      .catch(() => {});
  }, [token, clearSession]);

  useEffect(() => {
    const nextKey = user?.id && token ? `${user.id}:${token.slice(-8)}` : 'guest';
    if (userKeyRef.current !== nextKey) {
      userKeyRef.current = nextKey;
      if (abortRef.current) {
        abortRef.current.abort();
        abortRef.current = null;
      }
      setMessages([]);
      setAttachedImage(null);
      setErrorMsg('');
      setDevErrorMsg('');
      setLastFailedPayload(null);
    }
    syncBackendAuthStatus();
  }, [user?.id, token, syncBackendAuthStatus]);

  useEffect(() => {
    if (!isOpen || isMinimized) return;
    if (messages.length === 0 && !sending) {
      if (messagesContainerRef.current) {
        messagesContainerRef.current.scrollTop = 0;
      }
      return;
    }
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, sending, isOpen, isMinimized]);

  useEffect(() => {
    if (isOpen && !isMinimized && inputRef.current) {
      const t = setTimeout(() => inputRef.current?.focus(), 140);
      return () => clearTimeout(t);
    }
  }, [isOpen, isMinimized]);

  useEffect(() => {
    if (!isOpen) return;
    syncBackendAuthStatus();
    const handleFocus = () => syncBackendAuthStatus();
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [isOpen, syncBackendAuthStatus]);

  useEffect(() => {
    const handleOpenChatbot = () => {
      setIsOpen(true);
      setIsMinimized(false);
    };
    window.addEventListener('meritx:open-chatbot', handleOpenChatbot);
    return () => window.removeEventListener('meritx:open-chatbot', handleOpenChatbot);
  }, []);

  if (isHiddenRoute) return null;

  const firstName = user?.name ? String(user.name).split(' ')[0] : '';
  const welcomeMessage = isAuthenticatedMode
    ? firstName
      ? `Hi ${firstName}! ${AUTH_WELCOME_MESSAGE}`
      : AUTH_WELCOME_MESSAGE
    : GUEST_WELCOME_MESSAGE;
  const activeSuggestions = isAuthenticatedMode ? SUGGESTED_QUESTIONS : GUEST_SUGGESTED_QUESTIONS;

  const handleActionNavigate = (path) => {
    setIsMinimized(true);
    navigate(path);
  };

  const handleImageSelect = (e) => {
    if (!isAuthenticatedMode) return;
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
    if (!allowed.includes(file.type)) {
      setErrorMsg('Please select a PNG, JPEG, WEBP, or GIF image.');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setErrorMsg('Image must be 3 MB or smaller.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setErrorMsg('');
      setAttachedImage({
        name: file.name,
        dataUrl: String(reader.result || '')
      });
    };
    reader.readAsDataURL(file);
  };

  const handleCopyMessage = async (msgId, content) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMsgId(msgId);
      setTimeout(() => setCopiedMsgId(''), 1600);
    } catch {
      // ignore clipboard error
    }
  };

  const handleStopStreaming = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  };

  const sendMessage = async (textOverride = null, imageOverride = null, isRetry = false) => {
    const raw = textOverride !== null ? textOverride : input;
    const cleanText = String(raw || '').trim();
    const activeImage = isAuthenticatedMode
      ? imageOverride !== null
        ? imageOverride
        : textOverride === null
        ? attachedImage
        : null
      : null;

    if ((!cleanText && !activeImage) || sending) return;

    setErrorMsg('');
    setDevErrorMsg('');
    setLastFailedPayload(null);

    const historySnapshot = messages
      .filter((m) => m.content && !m.isStreaming)
      .slice(-20)
      .map((m) => ({
        role: m.role,
        content: m.content
      }));

    if (!isRetry) {
      const userMsg = {
        id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'user',
        content: cleanText || 'Please solve or explain the question in this image.',
        imageUrl: activeImage?.dataUrl || null,
        timestamp: new Date().toISOString()
      };
      setMessages((prev) => [...prev, userMsg]);
    }

    if (textOverride === null) {
      setInput('');
      setAttachedImage(null);
      if (inputRef.current) {
        inputRef.current.style.height = '';
        inputRef.current.style.overflowY = 'hidden';
      }
    }

    setSending(true);
    setThinkingLabel('MeritX Mentor is thinking...');

    const streamMsgId = `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    let hasInsertedStreamBubble = false;
    let accumulatedReply = '';
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      let streamError = null;
      let doneMeta = null;

      await apiStream('/ai/chat/stream', {
        method: 'POST',
        token,
        signal: controller.signal,
        body: {
          message: cleanText,
          history: historySnapshot,
          ...(activeImage ? { image: activeImage } : {})
        },
        onEvent: (eventName, payload) => {
          if (eventName === 'status') {
            setThinkingLabel(
              payload?.stage === 'tool' ? formatToolLabel(payload.tool) : 'MeritX Mentor is thinking...'
            );
          } else if (eventName === 'delta' && payload?.text) {
            accumulatedReply += payload.text;
            if (!hasInsertedStreamBubble) {
              hasInsertedStreamBubble = true;
              setMessages((prev) => [
                ...prev,
                {
                  id: streamMsgId,
                  role: 'assistant',
                  content: accumulatedReply,
                  isStreaming: true,
                  timestamp: new Date().toISOString()
                }
              ]);
            } else {
              setMessages((prev) =>
                prev.map((m) => (m.id === streamMsgId ? { ...m, content: accumulatedReply } : m))
              );
            }
          } else if (eventName === 'done') {
            doneMeta = payload;
          } else if (eventName === 'error') {
            streamError = payload;
          }
        }
      });

      if (streamError) {
        const err = new Error(streamError.message || 'MeritX Mentor encountered an error.');
        err.code = streamError.error;
        err.devMessage = streamError.devMessage;
        throw err;
      }

      const finalText = doneMeta?.reply || accumulatedReply;
      if (!finalText) {
        throw new Error('MeritX Mentor returned an empty response. Please retry.');
      }

      if (doneMeta?.mode === 'ai') {
        setAiStatus((prev) => ({ ...prev, configured: true, authenticated: true, mode: 'authenticated' }));
      }

      const actions = Array.isArray(doneMeta?.actions) ? doneMeta.actions : [];

      if (hasInsertedStreamBubble) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === streamMsgId
              ? {
                  ...m,
                  content: finalText,
                  isStreaming: false,
                  provider: doneMeta?.provider,
                  model: doneMeta?.model,
                  actions,
                  webSearchUsed: Boolean(doneMeta?.webSearchUsed),
                  sources: doneMeta?.sources || []
                }
              : m
          )
        );
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: streamMsgId,
            role: 'assistant',
            content: finalText,
            isStreaming: false,
            provider: doneMeta?.provider,
            model: doneMeta?.model,
            actions,
            webSearchUsed: Boolean(doneMeta?.webSearchUsed),
            sources: doneMeta?.sources || [],
            timestamp: new Date().toISOString()
          }
        ]);
      }
    } catch (err) {
      if (err.name === 'AbortError') {
        if (hasInsertedStreamBubble) {
          setMessages((prev) =>
            prev.map((m) => (m.id === streamMsgId ? { ...m, isStreaming: false } : m))
          );
        }
      } else if (err.code === 'GUEST_ACCESS_RESTRICTED') {
        if (hasInsertedStreamBubble) {
          setMessages((prev) => prev.filter((m) => m.id !== streamMsgId));
        }
        if (err.data?.sessionExpired) {
          clearSession();
          setAiStatus((prev) => ({
            ...prev,
            authenticated: false,
            mode: 'guest',
            sessionExpired: true,
            checked: true
          }));
        }
        const restrictionReply = err.data?.reply || err.message;
        const restrictionActions = Array.isArray(err.data?.actions) && err.data.actions.length
          ? err.data.actions
          : DEFAULT_GUEST_ACTIONS;
        setMessages((prev) => [
          ...prev,
          {
            id: streamMsgId,
            role: 'assistant',
            content: restrictionReply,
            restricted: true,
            sessionExpired: Boolean(err.data?.sessionExpired),
            actions: restrictionActions,
            isStreaming: false,
            timestamp: new Date().toISOString()
          }
        ]);
      } else {
        if (hasInsertedStreamBubble) {
          setMessages((prev) => prev.filter((m) => m.id !== streamMsgId));
        }
        if (err.code === 'AI_NOT_CONFIGURED') {
          setAiStatus((prev) => ({ ...prev, configured: false }));
        }
        setErrorMsg(
          err?.message ||
            'MeritX Mentor is temporarily unavailable. Please check your connection and try again.'
        );
        if (err?.devMessage) {
          setDevErrorMsg(err.devMessage);
        }
        setLastFailedPayload({ text: cleanText, image: activeImage || null });
      }
    } finally {
      abortRef.current = null;
      setSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const handleClearChat = () => {
    handleStopStreaming();
    setMessages([]);
    setErrorMsg('');
    setDevErrorMsg('');
    setLastFailedPayload(null);
    setAttachedImage(null);
    inputRef.current?.focus();
  };

  const handleOpen = () => {
    setIsOpen(true);
    setIsMinimized(false);
  };

  const handleClose = () => {
    handleStopStreaming();
    setIsOpen(false);
    setIsMinimized(false);
    setIsMaximized(false);
  };

  const renderActionButtons = (actions = []) => {
    if (!Array.isArray(actions) || actions.length === 0) return null;
    return (
      <div className="smx-action-row">
        {actions.map((act) => (
          <button
            key={`${act.path}-${act.label}`}
            type="button"
            className={`smx-action-btn ${act.variant === 'primary' ? 'primary' : 'secondary'}`}
            onClick={() => handleActionNavigate(act.path)}
          >
            {act.path === '/login' && <LogIn size={13} aria-hidden="true" />}
            {act.path === '/register' && <UserPlus size={13} aria-hidden="true" />}
            <span>{act.label}</span>
          </button>
        ))}
      </div>
    );
  };

  return (
    <>
      {(!isOpen || isMinimized) && (
        <button
          type="button"
          className={`smx-launcher ${isMinimized ? 'minimized' : ''}`}
          onClick={handleOpen}
          aria-label="Open MeritX Mentor"
          data-tooltip="MeritX Mentor"
        >
          <span className="smx-launcher-glow" aria-hidden="true" />
          <SmartBotIcon size={29} />
          {isMinimized && <span className="smx-launcher-pill-text">MeritX Mentor</span>}
          <span className="smx-launcher-badge" aria-hidden="true">AI</span>
        </button>
      )}

      {isOpen && !isMinimized && (
        <section
          className={`smx-window ${isMaximized ? 'maximized' : ''}`}
          role="dialog"
          aria-label="MeritX Mentor"
        >
          <header className="smx-header">
            <div className="smx-header-brand">
              <div className="smx-avatar">
                <SmartBotIcon size={24} />
              </div>
              <div className="smx-title-group">
                <div className="smx-title-row">
                  <strong>MeritX Mentor</strong>
                  <span className="smx-ai-tag">
                    <Sparkles size={10} /> {isAuthenticatedMode ? 'AI' : 'Guest'}
                  </span>
                </div>
                <div className="smx-subtitle-row">
                  <span
                    className={`smx-status-dot ${
                      isAuthenticatedMode && !aiStatus.configured ? 'fallback' : ''
                    } ${!isAuthenticatedMode ? 'guest' : ''}`}
                  />
                  <small>
                    {isAuthenticatedMode
                      ? aiStatus.configured
                        ? 'Personal AI Learning Assistant · Online'
                        : 'AI API Key Required'
                      : 'Guest Mode · Account & Platform Help'}
                  </small>
                </div>
              </div>
            </div>

            <div className="smx-header-actions">
              {messages.length > 0 && (
                <button
                  type="button"
                  className="smx-icon-btn"
                  onClick={handleClearChat}
                  title="Clear conversation"
                  aria-label="Clear conversation"
                >
                  <Trash2 size={16} />
                </button>
              )}
              <button
                type="button"
                className="smx-icon-btn smx-desktop-only"
                onClick={() => setIsMaximized((prev) => !prev)}
                title={isMaximized ? 'Restore window size' : 'Maximize window'}
                aria-label={isMaximized ? 'Restore window size' : 'Maximize window'}
              >
                {isMaximized ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              </button>
              <button
                type="button"
                className="smx-icon-btn"
                onClick={() => setIsMinimized(true)}
                title="Minimize chat"
                aria-label="Minimize chat"
              >
                <Minus size={16} />
              </button>
              <button
                type="button"
                className="smx-icon-btn"
                onClick={handleClose}
                title="Close MeritX Mentor"
                aria-label="Close MeritX Mentor"
              >
                <X size={17} />
              </button>
            </div>
          </header>

          {isAuthenticatedMode && !aiStatus.configured && (
            <div className="smx-config-banner" role="status">
              <AlertCircle size={15} />
              <div>
                <strong>AI API key not configured.</strong>{' '}
                {aiStatus.setupHint ||
                  'Add GEMINI_API_KEY or OPENAI_API_KEY in backend/.env to enable MeritX Mentor responses.'}
              </div>
            </div>
          )}

          {!isAuthenticatedMode && (
            <div className="smx-guest-banner" role="status">
              <Lock size={14} aria-hidden="true" />
              <span>
                Guest Mode: Account & platform help active. Sign in to unlock full AI mentoring.
              </span>
            </div>
          )}

          <div className="smx-messages" ref={messagesContainerRef}>
            <div className="smx-welcome-card">
              <div className="smx-bubble-row assistant">
                <div className="smx-mini-avatar" aria-hidden="true">
                  <SmartBotIcon size={18} />
                </div>
                <div className="smx-bubble assistant">
                  <FormattedMessage content={welcomeMessage} />
                  {!isAuthenticatedMode && renderActionButtons(DEFAULT_GUEST_ACTIONS)}
                </div>
              </div>

              {messages.length === 0 && (
                <div className="smx-suggestions-wrap">
                  <div className="smx-suggestions-label">
                    {isAuthenticatedMode ? 'Try asking' : 'Guest help topics'}
                  </div>
                  <div className="smx-suggestions-grid">
                    {activeSuggestions.map((q) => (
                      <button
                        key={q}
                        type="button"
                        className="smx-suggestion-chip"
                        onClick={() => sendMessage(q)}
                        disabled={sending}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {messages.map((msg) => (
              <div key={msg.id} className={`smx-bubble-row ${msg.role}`}>
                {msg.role === 'assistant' && (
                  <div className="smx-mini-avatar" aria-hidden="true">
                    <SmartBotIcon size={18} />
                  </div>
                )}
                <div className={`smx-bubble ${msg.role} ${msg.restricted ? 'restricted' : ''}`}>
                  {msg.restricted && (
                    <div className="smx-restricted-badge">
                      <Lock size={12} aria-hidden="true" />
                      <span>
                        {msg.sessionExpired
                          ? 'Session Expired · Sign In Required'
                          : 'Members-Only AI Feature'}
                      </span>
                    </div>
                  )}
                  {msg.imageUrl && (
                    <img src={msg.imageUrl} alt="Uploaded question" className="smx-attached-preview-img" />
                  )}
                  <FormattedMessage content={msg.content} />
                  {msg.role === 'assistant' && msg.actions?.length > 0 && renderActionButtons(msg.actions)}

                  {msg.role === 'assistant' && msg.webSearchUsed && msg.sources?.length > 0 && (
                    <div className="smx-sources-wrap">
                      <div className="smx-sources-label">
                        <Globe size={11} /> Sources
                      </div>
                      <div className="smx-sources-list">
                        {msg.sources.slice(0, 4).map((src) => (
                          <a
                            key={src.url}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="smx-source-chip"
                            title={src.title}
                          >
                            <span>{src.title}</span>
                            <ExternalLink size={10} />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {msg.role === 'assistant' && !msg.isStreaming && (
                    <div className="smx-msg-actions">
                      <button
                        type="button"
                        className="smx-msg-action-btn"
                        onClick={() => handleCopyMessage(msg.id, msg.content)}
                        aria-label="Copy response"
                        title="Copy response"
                      >
                        {copiedMsgId === msg.id ? (
                          <><Check size={12} /> Copied</>
                        ) : (
                          <><Copy size={12} /> Copy</>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {sending && !messages.some((m) => m.isStreaming) && (
              <div className="smx-bubble-row assistant">
                <div className="smx-mini-avatar" aria-hidden="true">
                  <SmartBotIcon size={18} />
                </div>
                <div className="smx-bubble assistant smx-thinking-bubble">
                  <span className="smx-typing-dots" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                  <span className="smx-thinking-text">{thinkingLabel}</span>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="smx-error-box" role="alert">
                <div className="smx-error-content">
                  <div className="smx-error-text">
                    <AlertCircle size={16} />
                    <span>{errorMsg}</span>
                  </div>
                  {devErrorMsg && <div className="smx-error-dev">{devErrorMsg}</div>}
                </div>
                {lastFailedPayload && (
                  <button
                    type="button"
                    className="smx-retry-btn"
                    onClick={() => sendMessage(lastFailedPayload.text, lastFailedPayload.image, true)}
                    disabled={sending}
                  >
                    <RefreshCw size={13} /> Retry
                  </button>
                )}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {isAuthenticatedMode && attachedImage && (
            <div className="smx-attachment-strip">
              <img src={attachedImage.dataUrl} alt={attachedImage.name} className="smx-attachment-thumb" />
              <span className="smx-attachment-name">{attachedImage.name}</span>
              <button
                type="button"
                className="smx-attachment-remove"
                onClick={() => setAttachedImage(null)}
                aria-label="Remove attached image"
              >
                <X size={14} />
              </button>
            </div>
          )}

          <form
            className="smx-input-bar"
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
          >
            {isAuthenticatedMode && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="smx-hidden-file"
                  onChange={handleImageSelect}
                />
                <button
                  type="button"
                  className="smx-attach-btn"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={sending}
                  title="Attach question image"
                  aria-label="Attach question image"
                >
                  <ImagePlus size={18} />
                </button>
              </>
            )}
            <textarea
              ref={inputRef}
              rows={1}
              className="smx-textarea"
              value={input}
              onChange={(e) => {
                const val = e.target.value;
                setInput(val);
                if (!val) {
                  e.target.style.height = '';
                  e.target.style.overflowY = 'hidden';
                } else {
                  e.target.style.height = 'auto';
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 110)}px`;
                  e.target.style.overflowY = e.target.scrollHeight > 110 ? 'auto' : 'hidden';
                }
              }}
              onKeyDown={handleKeyDown}
              placeholder={
                isAuthenticatedMode
                  ? 'Ask anything (math, code, MCQs)...'
                  : 'Ask about login, signup, or MeritX...'
              }
              aria-label="Message MeritX Mentor"
              disabled={sending}
              maxLength={4000}
            />
            {sending ? (
              <button
                type="button"
                className="smx-send-btn stop"
                onClick={handleStopStreaming}
                aria-label="Stop generating"
                title="Stop generating"
              >
                <Square size={15} />
              </button>
            ) : (
              <button
                type="submit"
                className="smx-send-btn"
                disabled={!input.trim() && !attachedImage}
                aria-label="Send message"
              >
                <Send size={17} />
              </button>
            )}
          </form>
        </section>
      )}
    </>
  );
}
