import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Sparkles, X } from 'lucide-react';
import { promoConfig } from '../config/promoConfig';
import './PromoModal.css';

function shouldShowPromo(config) {
  if (!config?.enabled) return false;

  try {
    if (config.frequency === 'once_per_session') {
      return !sessionStorage.getItem(config.storageKey);
    }

    const stored = localStorage.getItem(config.storageKey);
    if (!stored) return true;

    if (config.frequency === 'first_visit') {
      return false;
    }

    if (config.frequency === 'cooldown_hours') {
      const lastSeen = Number(stored);
      if (!Number.isFinite(lastSeen)) return true;
      const elapsedHours = (Date.now() - lastSeen) / (1000 * 60 * 60);
      return elapsedHours >= (config.cooldownHours || 24);
    }
  } catch {
    return false;
  }

  return true;
}

function recordPromoSeen(config) {
  try {
    const value = String(Date.now());
    if (config.frequency === 'once_per_session') {
      sessionStorage.setItem(config.storageKey, value);
    } else {
      localStorage.setItem(config.storageKey, value);
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
}

export default function PromoModal({ config = promoConfig }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [imgError, setImgError] = useState(false);
  const closeBtnRef = useRef(null);
  const previousFocusRef = useRef(null);

  useEffect(() => {
    if (!shouldShowPromo(config)) return undefined;

    const timer = window.setTimeout(() => {
      previousFocusRef.current = document.activeElement;
      setOpen(true);
      recordPromoSeen(config);
    }, config.delayMs ?? 550);

    return () => window.clearTimeout(timer);
  }, [config]);

  useEffect(() => {
    if (!open) return undefined;

    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 50);

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        handleClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const handleClose = () => {
    recordPromoSeen(config);
    setOpen(false);
    if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
      window.setTimeout(() => previousFocusRef.current?.focus(), 0);
    }
  };

  const handleNavigate = () => {
    recordPromoSeen(config);
    setOpen(false);
    navigate(config.targetRoute || '/exams');
  };

  if (!open) return null;

  return (
    <div
      className="mx-promo-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <div
        className="mx-promo-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mx-promo-title"
        aria-describedby="mx-promo-desc"
      >
        <div className="mx-promo-header">
          <div className="mx-promo-title-wrap">
            {config.badge && (
              <span className="mx-promo-badge">
                <Sparkles size={11} aria-hidden="true" />
                {config.badge}
              </span>
            )}
            <h2 id="mx-promo-title">{config.title}</h2>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="mx-promo-close"
            onClick={handleClose}
            aria-label="Close promotional announcement"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          className="mx-promo-media-btn"
          onClick={handleNavigate}
          aria-label={`${config.title} — ${config.ctaLabel}`}
        >
          {!imgError && config.image ? (
            <img
              src={config.image}
              alt={config.imageAlt || config.title}
              className="mx-promo-img"
              onError={() => setImgError(true)}
            />
          ) : (
            <div className="mx-promo-fallback">
              <span className="mx-promo-fallback-kicker">MERITX MOCK SERIES</span>
              <strong>{config.title}</strong>
              <small>NTA-Style CBT · Live Scheduling · Instant Analytics</small>
            </div>
          )}
        </button>

        <div className="mx-promo-footer">
          <p id="mx-promo-desc" className="mx-promo-desc">
            {config.description}
          </p>
          <div className="mx-promo-actions">
            <button
              type="button"
              className="btn btn-outline small mx-promo-later"
              onClick={handleClose}
            >
              Maybe Later
            </button>
            <button
              type="button"
              className="btn btn-primary mx-promo-cta"
              onClick={handleNavigate}
            >
              {config.ctaLabel || 'Explore Exams'}
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
