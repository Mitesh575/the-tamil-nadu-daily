import crypto from "node:crypto";
import {
  CATEGORY_RULES,
  IMPORTANT_PATTERNS,
  INDIA_IMPORTANT_PATTERNS,
  TN_DISTRICTS,
  TN_RELEVANCE_PATTERN,
} from "../config/taxonomy.js";
import type { CategoryId, NewsArticle } from "../types.js";
import type { RawFeedItem } from "./rssFetcher.js";

/**
 * Determine whether an article from a non-TN-scoped feed is relevant to Tamil Nadu
 * (national India-scoped feeds pass through into the separate `india` wire).
 */
export function isTamilNaduRelevant(item: RawFeedItem): boolean {
  if (item.feed.scope === "india") return true;
  if (item.feed.tnScoped) return true;
  if (item.feed.allowGlobalTopic) {
    // Filter out pure shopping discount/promo listicles from global tech feeds
    const text = `${item.title} ${item.summary}`;
    if (/\b(major discounts|sale is live|price drop|best deals|recharge plan|promo code|under rs|amazon sale|flipkart sale)\b/i.test(text)) {
      return false;
    }
    return true;
  }
  const text = `${item.title} ${item.summary}`;
  return TN_RELEVANCE_PATTERN.test(text);
}

/**
 * Classify an article into one of the 10 Tamil Nadu news categories.
 * Weather/disaster alerts and high-signal keywords take priority over generic feed defaults.
 */
export function detectCategory(item: RawFeedItem): CategoryId {
  const text = `${item.title} ${item.summary}`;

  let bestCategory: CategoryId = item.feed.defaultCategory;
  let bestScore = 0;

  for (const rule of CATEGORY_RULES) {
    let matches = 0;
    for (const pattern of rule.keywords) {
      const globalPattern = new RegExp(
        pattern.source,
        pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`
      );
      const found = text.match(globalPattern);
      if (found) {
        matches += found.length;
      }
    }

    // Boost feed's native vertical (stronger for dedicated core-tech feeds) and weather alerts
    const boost =
      rule.id === "weather"
        ? 0.5
        : rule.id === item.feed.defaultCategory
          ? item.feed.allowGlobalTopic
            ? 1.5
            : 0.6
          : 0;
    const weighted = matches > 0 ? matches + boost : 0;

    if (weighted > bestScore) {
      bestScore = weighted;
      bestCategory = rule.id;
    }
  }

    // Keep core Technology vertical feeds anchored cleanly unless clearly a non-tech crime/sports dispatch
    if (bestScore === 0 && item.feed.allowGlobalTopic && item.feed.defaultCategory === "technology") {
      return "technology";
    }

  // If a local/city feed matched no strong thematic category, keep it in local
  if (bestScore === 0 && item.feed.defaultCategory === "local") {
    return "local";
  }

  return bestCategory;
}

/**
 * Extract the primary Tamil Nadu district mentioned in the title or summary.
 */
export function detectDistrict(item: RawFeedItem): { en?: string; ta?: string } {
  if (item.feed.scope === "india") return {};

  const titleFirst = item.title;
  const fullText = `${item.title} ${item.summary}`;

  // Prioritize matches in the headline first
  for (const dist of TN_DISTRICTS) {
    if (dist.pattern.test(titleFirst)) {
      return { en: dist.en, ta: dist.ta };
    }
  }
  for (const dist of TN_DISTRICTS) {
    if (dist.pattern.test(fullText)) {
      return { en: dist.en, ta: dist.ta };
    }
  }

  if (item.feed.id.includes("chennai")) {
    return { en: "Chennai", ta: "சென்னை" };
  }
  return {};
}

/**
 * Compute importance badge + ranking score for Top Headlines.
 */
export function scoreArticle(
  item: RawFeedItem,
  category: CategoryId,
  nowMs: number
): { isImportant: boolean; importantReason?: string; score: number } {
  const text = `${item.title} ${item.summary}`;
  const ageHours = Math.max(0, (nowMs - item.publishedAt.getTime()) / (1000 * 60 * 60));

  // Recency decay: fresh items (< 6 hours) score high, older than 48h taper down
  const recencyScore = Math.max(0, 100 - ageHours * 2.4);

  let impactBonus = 0;
  let importantReason: string | undefined;

  const patterns =
    item.feed.scope === "india"
      ? [...INDIA_IMPORTANT_PATTERNS, ...IMPORTANT_PATTERNS]
      : IMPORTANT_PATTERNS;

  for (const imp of patterns) {
    if (imp.pattern.test(text)) {
      impactBonus += 28;
      if (!importantReason) importantReason = imp.reason;
    }
  }

  if (category === "weather" && /(alert|cyclone|heavy rain|red|orange|flood|மழை|புயல்|எச்சரிக்கை)/i.test(text)) {
    impactBonus += 25;
    importantReason = importantReason || "Weather Alert";
  }

  const imageBonus = item.imageUrl ? 6 : 0;
  const summaryBonus = item.summary.length > 40 ? 8 : 0;
  const publisherName = item.publisherOverride || item.feed.sourceName;
  const premierDailyBonus =
    /(the hindu|times of india|news18|dinamalar|dinamani|daily thanthi|dt next|new indian express|vikatan|puthiya thalaimurai|thanthi tv|businessline|economic times)/i.test(
      publisherName
    )
      ? 14
      : 0;
  const score =
    (recencyScore + impactBonus + imageBonus + summaryBonus + premierDailyBonus) *
    item.feed.authorityWeight;

  const isImportant =
    Boolean(importantReason) ||
    (ageHours <= 4 && item.feed.authorityWeight >= 1.2 && score >= 115);

  return {
    isImportant,
    importantReason: isImportant ? importantReason || "Breaking" : undefined,
    score: Math.round(score * 10) / 10,
  };
}

/**
 * Transform a raw RSS item into a normalized NewsArticle.
 */
export function normalizeArticle(item: RawFeedItem, nowMs = Date.now()): NewsArticle | null {
  if (!isTamilNaduRelevant(item)) return null;

  const category = detectCategory(item);
  const district = detectDistrict(item);
  const { isImportant, importantReason, score } = scoreArticle(item, category, nowMs);

  const id = crypto.createHash("sha1").update(item.link).digest("hex").slice(0, 14);
  const sourceName = item.publisherOverride || item.feed.sourceName;
  const sourceNameTa = item.publisherOverride || item.feed.sourceNameTa;

  const scope = item.feed.scope ?? "tn";
  const isTamil = item.feed.language === "ta";
  const scopeLabelEn = scope === "india" ? "India" : "Tamil Nadu";
  const scopeLabelTa = scope === "india" ? "இந்திய" : "தமிழ்நாடு";
  const fallbackEn = `Latest ${category} dispatch from ${sourceName} covering ${scopeLabelEn}.`;
  const fallbackTa = `${sourceNameTa} வெளியிட்டுள்ள சமீபத்திய ${scopeLabelTa} செய்தி.`;
  const hasRealSummary = Boolean(item.summary && item.summary.trim().length > 0);

  return {
    id,
    headline: item.title,
    headlineTa: isTamil ? item.title : undefined,
    originalLanguage: item.feed.language,
    originalHeadline: item.title,
    summary: hasRealSummary ? item.summary : fallbackEn,
    fullSummary: hasRealSummary ? item.fullSummary || item.summary : isTamil ? fallbackTa : fallbackEn,
    summaryTa: isTamil ? (hasRealSummary ? item.fullSummary || item.summary : fallbackTa) : undefined,
    source: sourceName,
    sourceTa: sourceNameTa,
    sourceId: item.feed.id,
    url: item.link,
    imageUrl: item.imageUrl,
    publishedAt: item.publishedAt.toISOString(),
    category,
    scope,
    district: district.en,
    districtTa: district.ta,
    isImportant,
    importantReason,
    score,
  };
}
