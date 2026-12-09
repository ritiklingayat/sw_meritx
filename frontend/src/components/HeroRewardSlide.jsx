import React from "react";
import { Award, Crown, Medal, Pause, Play, Sparkles, Trophy } from "lucide-react";
import "./HeroRewardSlide.css";

function SpecialAchievementArtwork() {
  return (
    <svg
      viewBox="0 0 600 600"
      className="mx-special-svg"
      role="img"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="mxSpecBgGlow" cx="50%" cy="42%" r="48%">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.34" />
          <stop offset="45%" stopColor="#2739b8" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#0d1530" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="mxGoldMetal" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fff4c7" />
          <stop offset="32%" stopColor="#f7cf68" />
          <stop offset="68%" stopColor="#d4952a" />
          <stop offset="100%" stopColor="#8c5a12" />
        </linearGradient>
        <linearGradient id="mxGoldVertical" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffeaa0" />
          <stop offset="50%" stopColor="#e2aa3b" />
          <stop offset="100%" stopColor="#946016" />
        </linearGradient>
        <linearGradient id="mxCrystalLeft" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#e0f7ff" stopOpacity="0.95" />
          <stop offset="48%" stopColor="#67e8f9" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#1e40af" stopOpacity="0.88" />
        </linearGradient>
        <linearGradient id="mxCrystalRight" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
          <stop offset="40%" stopColor="#38bdf8" stopOpacity="0.62" />
          <stop offset="100%" stopColor="#162563" stopOpacity="0.92" />
        </linearGradient>
        <linearGradient id="mxPedestal" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#111938" />
          <stop offset="30%" stopColor="#273870" />
          <stop offset="50%" stopColor="#3c52a1" />
          <stop offset="70%" stopColor="#223163" />
          <stop offset="100%" stopColor="#0e1630" />
        </linearGradient>
        <linearGradient id="mxRibbon" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3548c5" />
          <stop offset="50%" stopColor="#1f2d8c" />
          <stop offset="100%" stopColor="#0ca7b7" />
        </linearGradient>
        <filter id="mxSpecBlur" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="12" />
        </filter>
      </defs>

      {/* Studio backdrop radial aura */}
      <circle cx="300" cy="245" r="230" fill="url(#mxSpecBgGlow)" />
      <ellipse
        cx="300"
        cy="428"
        rx="168"
        ry="24"
        fill="#050918"
        opacity="0.75"
        filter="url(#mxSpecBlur)"
      />

      {/* Luminous Halo Ring */}
      <circle
        cx="300"
        cy="235"
        r="128"
        fill="none"
        stroke="url(#mxGoldMetal)"
        strokeWidth="1.8"
        opacity="0.35"
      />
      <circle
        cx="300"
        cy="235"
        r="150"
        fill="none"
        stroke="#67e8f9"
        strokeWidth="1"
        strokeDasharray="4 8"
        opacity="0.35"
      />

      {/* Floating Metallic Tokens */}
      <g opacity="0.92">
        <ellipse cx="128" cy="195" rx="22" ry="26" transform="rotate(-18 128 195)" fill="url(#mxGoldMetal)" />
        <ellipse cx="126" cy="193" rx="16" ry="20" transform="rotate(-18 126 193)" fill="none" stroke="#fff7d6" strokeWidth="1.5" opacity="0.75" />

        <ellipse cx="472" cy="178" rx="20" ry="24" transform="rotate(22 472 178)" fill="url(#mxGoldMetal)" />
        <ellipse cx="470" cy="176" rx="14" ry="18" transform="rotate(22 470 176)" fill="none" stroke="#fff7d6" strokeWidth="1.5" opacity="0.75" />

        <ellipse cx="146" cy="316" rx="16" ry="19" transform="rotate(16 146 316)" fill="url(#mxGoldMetal)" />
        <ellipse cx="458" cy="296" rx="17" ry="21" transform="rotate(-20 458 296)" fill="url(#mxGoldMetal)" />
      </g>

      {/* Pedestal Base */}
      <path d="M192 405 L408 405 L426 426 L174 426 Z" fill="url(#mxPedestal)" stroke="#67e8f9" strokeOpacity="0.3" />
      <rect x="206" y="378" width="188" height="27" rx="5" fill="url(#mxPedestal)" stroke="url(#mxGoldMetal)" strokeWidth="1.5" />
      <rect x="234" y="362" width="132" height="16" rx="4" fill="url(#mxGoldVertical)" />
      <rect x="256" y="386" width="88" height="11" rx="3" fill="url(#mxGoldMetal)" opacity="0.88" />

      {/* Crystal & Champagne-Gold Star Obelisk Trophy */}
      <g>
        {/* Gold outer wings */}
        <path
          d="M270 362 L242 222 L282 140 L300 362 Z"
          fill="url(#mxGoldVertical)"
          opacity="0.92"
        />
        <path
          d="M330 362 L358 222 L318 140 L300 362 Z"
          fill="url(#mxGoldMetal)"
          opacity="0.95"
        />

        {/* Faceted Crystal Spire */}
        <polygon points="300,82 252,216 300,356" fill="url(#mxCrystalLeft)" />
        <polygon points="300,82 348,216 300,356" fill="url(#mxCrystalRight)" />
        <polygon points="300,82 276,204 300,262" fill="#ffffff" opacity="0.34" />
        <polygon points="300,82 324,204 300,262" fill="#a5f3fc" opacity="0.22" />
        <line x1="300" y1="82" x2="300" y2="356" stroke="#ffffff" strokeWidth="1.6" opacity="0.72" />

        {/* Crown Star Crest */}
        <polygon
          points="300,148 310,174 338,176 316,193 323,220 300,204 277,220 284,193 262,176 290,174"
          fill="url(#mxGoldMetal)"
          stroke="#fff7d6"
          strokeWidth="1.4"
        />
      </g>

      {/* Ribboned Honor Medallion Resting at Base Right */}
      <g transform="translate(366, 336)">
        <path d="M-24 -64 L-6 -12 L12 -18 L-2 -68 Z" fill="url(#mxRibbon)" />
        <path d="M24 -64 L6 -12 L-12 -18 L2 -68 Z" fill="url(#mxRibbon)" />
        <circle cx="0" cy="20" r="44" fill="url(#mxGoldMetal)" stroke="#fff3c4" strokeWidth="2" />
        <circle cx="0" cy="20" r="35" fill="#13214d" stroke="url(#mxGoldMetal)" strokeWidth="2.5" />
        <polygon
          points="0,-2 6,12 22,13 10,23 14,38 0,30 -14,38 -10,23 -22,13 -6,12"
          fill="url(#mxGoldMetal)"
        />
      </g>

      {/* Specular Sparkle Accents */}
      <g fill="#ffffff">
        <circle cx="204" cy="144" r="2.5" opacity="0.85" />
        <circle cx="408" cy="134" r="3" opacity="0.9" />
        <circle cx="300" cy="70" r="3.5" opacity="0.95" />
        <circle cx="176" cy="264" r="2" opacity="0.7" />
        <circle cx="430" cy="248" r="2.2" opacity="0.75" />
      </g>
    </svg>
  );
}

const TIER_ICONS = {
  gold: Crown,
  silver: Medal,
  bronze: Award,
  special: Sparkles,
};

export default function HeroRewardSlide({
  slide,
  isPaused,
  onTogglePause,
  isActive,
}) {
  const TierIcon = TIER_ICONS[slide.tier] || Trophy;

  return (
    <button
      type="button"
      className={`mx-reward-card tier-${slide.tier} ${isPaused ? "is-paused" : ""}`}
      onClick={onTogglePause}
      aria-pressed={isPaused}
      aria-label={`${slide.rankLabel} — ${slide.prizeAmount}. ${
        isPaused
          ? "Carousel paused. Activate to resume automatic rotation."
          : "Auto-rotating. Activate to pause on this prize slide."
      }`}
      tabIndex={isActive ? 0 : -1}
    >
      {/* Background 3D Artwork Layer */}
      <div className="mx-reward-media" aria-hidden="true">
        {slide.image ? (
          <img
            src={slide.image}
            alt={slide.imageAlt}
            className="mx-reward-img"
            loading="eager"
            decoding="async"
          />
        ) : (
          <SpecialAchievementArtwork />
        )}
        <div className="mx-reward-vignette" />
        <div className="mx-reward-sheen" />

        {/* Subtle Floating Celebratory Particles */}
        <span className="mx-particle p1" />
        <span className="mx-particle p2" />
        <span className="mx-particle p3" />
        <span className="mx-particle p4" />
        <span className="mx-particle p5" />
        <span className="mx-particle p6" />
      </div>

      {/* Top Row: Rank Badge & Interactive Pause/Play Indicator */}
      <div className="mx-reward-top">
        <span className="mx-reward-rank-pill">
          <TierIcon size={13} aria-hidden="true" />
          <span>{slide.rankLabel}</span>
        </span>

        <span className="mx-reward-state-pill" aria-hidden="true">
          {isPaused ? <Play size={11} fill="currentColor" /> : <Pause size={11} />}
          <span>{isPaused ? "Paused · Play" : "Tap to pause"}</span>
        </span>
      </div>

      {/* Bottom Glassmorphic Prize Showcase */}
      <div className="mx-reward-bottom">
        <div className="mx-reward-meta-row">
          <span className="mx-reward-prefix">{slide.prizePrefix}</span>
          <span
            className={`mx-reward-status-tag ${
              slide.isConfirmed ? "confirmed" : "placeholder"
            }`}
          >
            {slide.badgeText}
          </span>
        </div>

        <strong
          className={`mx-reward-amount ${
            slide.isConfirmed ? "is-confirmed" : "is-placeholder"
          }`}
        >
          {slide.prizeAmount}
        </strong>

        <p className="mx-reward-headline">{slide.headline}</p>
        <small className="mx-reward-support">
          {slide.isConfirmed ? slide.supportingText : slide.statusNote}
        </small>
      </div>
    </button>
  );
}
