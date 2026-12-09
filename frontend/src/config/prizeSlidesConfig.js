import rank1GoldImg from "../assets/Images/rewards/rank-1-gold.jpg";
import rank2SilverImg from "../assets/Images/rewards/rank-2-silver.jpg";
import rank3BronzeImg from "../assets/Images/rewards/rank-3-bronze.jpg";

/**
 * Automatic rotation interval for the homepage hero carousel (in milliseconds).
 */
export const HERO_CAROUSEL_INTERVAL_MS = 2000;

/**
 * Centralized configuration for MeritX homepage prize & reward slides.
 *
 * Only Rank 1 (₹1 CRORE) is currently confirmed. Update `prizeAmount`,
 * `prizePrefix`, `isConfirmed`, and `statusNote` for Ranks 2–4 once
 * official reward figures are finalized.
 */
export const prizeSlidesConfig = [
  {
    id: "rank-1-grand-prize",
    tier: "gold",
    rankNumber: "1ST",
    rankLabel: "FIRST RANK · GOLD CHAMPION",
    badgeText: "CONFIRMED GRAND PRIZE",
    prizePrefix: "GRAND PRIZE",
    prizeAmount: "UP TO ₹1 CRORE",
    isConfirmed: true,
    statusNote: "National Topper Reward",
    headline: "Become the MeritX Grand Champion.",
    supportingText:
      "Lead the national merit leaderboard and claim up to ₹1 Crore in India's premier academic championship reward.",
    image: rank1GoldImg,
    imageAlt:
      "3D gleaming gold championship trophy, gold medal, and floating gold coins",
    dotLabel: "1st Rank: Up to ₹1 Crore Grand Prize",
  },
  {
    id: "rank-2-silver-champion",
    tier: "silver",
    rankNumber: "2ND",
    rankLabel: "SECOND RANK · SILVER CHAMPION",
    badgeText: "SILVER TIER REWARD",
    prizePrefix: "SILVER REWARD",
    prizeAmount: "Reward Amount TBA",
    isConfirmed: false,
    statusNote: "Configurable placeholder · Final amount to be announced",
    headline: "Celebrate Excellence. Become a Silver Champion.",
    supportingText:
      "Stand among the nation's elite performers with prestigious silver championship recognition.",
    image: rank2SilverImg,
    imageAlt:
      "3D brushed sterling silver trophy, silver medal, and floating silver coins",
    dotLabel: "2nd Rank: Silver Champion Reward",
  },
  {
    id: "rank-3-bronze-champion",
    tier: "bronze",
    rankNumber: "3RD",
    rankLabel: "THIRD RANK · BRONZE CHAMPION",
    badgeText: "BRONZE TIER REWARD",
    prizePrefix: "BRONZE REWARD",
    prizeAmount: "Reward Amount TBA",
    isConfirmed: false,
    statusNote: "Configurable placeholder · Final amount to be announced",
    headline: "Achieve Greatness. Claim Your Place.",
    supportingText:
      "Prove your mastery under real timed CBT conditions and earn top-three national honors.",
    image: rank3BronzeImg,
    imageAlt:
      "3D polished bronze championship trophy, bronze medal, and floating bronze coins",
    dotLabel: "3rd Rank: Bronze Champion Reward",
  },
  {
    id: "rank-4-special-achievement",
    tier: "special",
    rankNumber: "4TH",
    rankLabel: "FOURTH RANK · SPECIAL ACHIEVEMENT",
    badgeText: "MERIT RECOGNITION",
    prizePrefix: "SPECIAL REWARD",
    prizeAmount: "Special Reward TBA",
    isConfirmed: false,
    statusNote: "Configurable placeholder · Reward details coming soon",
    headline: "Your Hard Work Deserves Recognition.",
    supportingText:
      "Celebrating standout consistency, precision, and dedication across MeritX national mock exams.",
    image: null, // Uses bespoke 3D crystal-and-champagne-gold SVG artwork
    imageAlt:
      "3D crystal and champagne-gold special achievement trophy and honor medallion",
    dotLabel: "4th Rank: Special Achievement Reward",
  },
];
