import promoBanner from '../assets/Images/redesign/promo-banner.jpg';

/**
 * Centralized configuration for the MeritX first-visit promotional popup.
 * Update these fields to enable/disable the modal, adjust display frequency,
 * or point the advertisement at a specific exam, course, or test series.
 */
export const promoConfig = {
  enabled: true,
  /**
   * Display frequency modes:
   * - 'first_visit': shown once per browser (persisted in localStorage)
   * - 'once_per_session': shown once per tab session (persisted in sessionStorage)
   * - 'cooldown_hours': shown again after `cooldownHours` have elapsed (persisted in localStorage)
   */
  frequency: 'once_per_session',
  cooldownHours: 24,
  storageKey: 'meritx_promo_dismissed_v1',
  delayMs: 550,
  badge: 'MERITX TEST SERIES 2027',
  title: 'All-India CBT Mock Series',
  description:
    'Attempt timed JEE Main, JEE Advanced, NEET UG, and Technical assessments in an exact NTA-style exam interface with instant analytics.',
  ctaLabel: 'Explore Exams',
  targetRoute: '/exams',
  image: promoBanner,
  imageAlt: 'MeritX All-India CBT Mock Test Series promotional banner',
};
