import { FEED_CONFIGS } from "../config/feeds.js";
import type { NewsApiResponse, NewsArticle, RelatedWire, TrendingTopic } from "../types.js";
import { extractArticleDetails, validateNewsImageUrl } from "./articleExtractor.js";
import { normalizeArticle } from "./classifier.js";
import { fetchAllFeeds } from "./rssFetcher.js";
import { translateText } from "./translator.js";

const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes aligned with client auto-refresh
const MAX_AGE_HOURS = 72;

let cachedPayload: NewsApiResponse | null = null;
let cachedAtMs = 0;
let inflightRefresh: Promise<NewsApiResponse> | null = null;

const STOPWORDS = new Set([
  "the", "and", "for", "with", "from", "that", "this", "into", "over", "after",
  "before", "about", "amid", "says", "said", "will", "have", "been", "were",
  "are", "was", "his", "her", "their", "our", "you", "new", "more", "than",
  "tamil", "nadu", "chennai", "india", "indian", "news", "breaking", "latest",
  "video", "watch", "today", "report", "govt", "government", "state",
  "தமிழ்நாடு", "தமிழ்", "சென்னை", "செய்தி", "செய்திகள்", "என", "என்று", "மற்றும்",
]);

function dedupeKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 72);
}

function tokenizeTitle(title: string): Set<string> {
  const words = title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
  return new Set(words);
}

function tokenSimilarity(a: Set<string>, b: Set<string>): { jaccard: number; shared: number } {
  if (a.size === 0 || b.size === 0) return { jaccard: 0, shared: 0 };
  let shared = 0;
  for (const w of a) {
    if (b.has(w)) shared++;
  }
  const union = a.size + b.size - shared;
  return { jaccard: union > 0 ? shared / union : 0, shared };
}

function toRelatedWire(article: NewsArticle): RelatedWire {
  return {
    id: article.id,
    headline: article.headline,
    headlineTa: article.headlineTa,
    originalLanguage: article.originalLanguage,
    originalHeadline: article.originalHeadline,
    summary: article.summary,
    fullSummary: article.fullSummary,
    summaryTa: article.summaryTa,
    source: article.source,
    sourceTa: article.sourceTa,
    sourceId: article.sourceId,
    url: article.url,
    imageUrl: article.imageUrl,
    publishedAt: article.publishedAt,
    category: article.category,
    scope: article.scope,
    district: article.district,
    districtTa: article.districtTa,
    isImportant: article.isImportant,
    score: article.score,
  };
}

/**
 * Group identical or corroborating news stories from different Tamil Nadu outlets
 * under a single primary anchor dispatch with `relatedCoverage` links.
 */
function clusterStories(rawArticles: NewsArticle[]): NewsArticle[] {
  const prioritized = [...rawArticles].sort((a, b) => {
    const aPenalty = a.url.includes("/videos/") ? -30 : 0;
    const bPenalty = b.url.includes("/videos/") ? -30 : 0;
    return b.score + bPenalty - (a.score + aPenalty);
  });

  const clusters: Array<{ anchor: NewsArticle; tokens: Set<string>; key: string }> = [];
  const exactKeys = new Set<string>();
  const seenUrls = new Set<string>();

  for (const item of prioritized) {
    // Same canonical URL (e.g. same The Hindu article syndicated in both /tamil-nadu/ and /cities/chennai/ feeds)
    if (seenUrls.has(item.id)) continue;
    seenUrls.add(item.id);

    const key = dedupeKey(item.originalHeadline);
    if (!key) continue;

    // Exact identical headline from same source -> skip
    if (exactKeys.has(`${item.source}::${key}`)) continue;
    exactKeys.add(`${item.source}::${key}`);

    const tokens = tokenizeTitle(item.headline);
    const itemMs = new Date(item.publishedAt).getTime();

    let matchedCluster: (typeof clusters)[number] | null = null;
    for (const cluster of clusters) {
      if (cluster.anchor.category !== item.category) continue;
      const anchorMs = new Date(cluster.anchor.publishedAt).getTime();
      if (Math.abs(itemMs - anchorMs) > 36 * 60 * 60 * 1000) continue;

      if (key === cluster.key) {
        matchedCluster = cluster;
        break;
      }

      const { jaccard, shared } = tokenSimilarity(tokens, cluster.tokens);
      if (jaccard >= 0.42 || (shared >= 3 && Math.min(tokens.size, cluster.tokens.size) <= 6)) {
        matchedCluster = cluster;
        break;
      }
    }

    if (matchedCluster) {
      const existing = matchedCluster.anchor.relatedCoverage ?? [];
      if (
        item.id !== matchedCluster.anchor.id &&
        item.source !== matchedCluster.anchor.source &&
        !existing.some((r) => r.id === item.id || r.source === item.source) &&
        existing.length < 6
      ) {
        matchedCluster.anchor.relatedCoverage = [...existing, toRelatedWire(item)];
        matchedCluster.anchor.score = Math.round((matchedCluster.anchor.score + 10) * 10) / 10;
        if (!matchedCluster.anchor.imageUrl && item.imageUrl) {
          matchedCluster.anchor.imageUrl = item.imageUrl;
        }
        if (!matchedCluster.anchor.district && item.district) {
          matchedCluster.anchor.district = item.district;
          matchedCluster.anchor.districtTa = item.districtTa;
        }
        if (matchedCluster.anchor.relatedCoverage.length >= 2) {
          matchedCluster.anchor.isImportant = true;
          matchedCluster.anchor.importantReason =
            matchedCluster.anchor.importantReason || "Multi-Source Corroborated";
        }
      }
    } else {
      clusters.push({ anchor: item, tokens, key });
    }
  }

  return clusters.map((c) => c.anchor);
}

function isGenericFallback(summary: string): boolean {
  return /^(Latest .* dispatch from|Latest .* report from)|வெளியிட்டுள்ள சமீபத்திய தமிழ்நாடு செய்தி/i.test(
    summary.trim()
  );
}

const TREND_SKIP = new Set([
  "tamil", "nadu", "chennai", "india", "indian", "news", "latest", "breaking", "updates",
  "today", "watch", "live", "video", "report", "reports", "ahead", "months", "year", "years",
  "after", "amid", "before", "under", "first", "state", "govt", "government", "centre",
  "tells", "says", "said", "over", "into", "with", "from", "this", "that", "what", "why", "how",
  "when", "where", "evening", "morning", "wrap", "focus", "special", "december", "january",
  "february", "march", "april", "may", "june", "july", "august", "september", "october",
  "november", "thursday", "friday", "saturday", "sunday", "monday", "tuesday", "wednesday",
  "hindu", "times", "dinamalar", "dinamani", "news18", "oneindia", "livechennai",
]);

/**
 * Extract recurring high-velocity entities/topics across clustered TN and India dispatches.
 */
function extractTrendingTopics(
  tnArticles: NewsArticle[],
  indiaArticles: NewsArticle[]
): TrendingTopic[] {
  const combined = [...tnArticles.slice(0, 140), ...indiaArticles.slice(0, 40)];
  const stats = new Map<
    string,
    { label: string; score: number; tnIds: Set<string>; inIds: Set<string>; urgentIds: Set<string> }
  >();

  for (const article of combined) {
    const text = article.headline;
    // Match TitleCase 1-2 word phrases or acronyms (AIIMS, ISRO, RBI, IMD, TVK, DMK, PM Modi, Supreme Court)
    const matches =
      text.match(/\b(?:[A-Z]{2,6}|[A-Z][a-z]{2,})(?:\s+(?:[A-Z]{2,6}|[A-Z][a-z]{2,}))?\b/g) || [];
    const seenInHeadline = new Set<string>();

    for (const rawPhrase of matches) {
      const words = rawPhrase.split(/\s+/).filter((w) => !TREND_SKIP.has(w.toLowerCase()));
      if (words.length === 0) continue;
      const cleanLabel = words.join(" ");
      if (cleanLabel.length < 3 || TREND_SKIP.has(cleanLabel.toLowerCase())) continue;

      const key = cleanLabel.toLowerCase();
      if (seenInHeadline.has(key)) continue;
      seenInHeadline.add(key);

      const entry = stats.get(key) || {
        label: cleanLabel,
        score: 0,
        tnIds: new Set<string>(),
        inIds: new Set<string>(),
        urgentIds: new Set<string>(),
      };

      const wireBoost = 1 + (article.relatedCoverage?.length ?? 0) * 0.6;
      const urgentBoost = article.isImportant ? 1.5 : 1;
      entry.score += wireBoost * urgentBoost;

      if (article.scope === "india") entry.inIds.add(article.id);
      else entry.tnIds.add(article.id);

      if (article.isImportant) entry.urgentIds.add(article.id);
      stats.set(key, entry);
    }
  }

    const ranked = Array.from(stats.values())
    .map((e) => ({
      label: e.label,
      query: e.label,
      count: e.tnIds.size + e.inIds.size,
      urgentCount: e.urgentIds.size,
      scope: (e.tnIds.size > 0 && e.inIds.size > 0
        ? "mixed"
        : e.inIds.size > 0
          ? "india"
          : "tn") as TrendingTopic["scope"],
      _rankScore: e.score,
    }))
    .filter((item) => item.count >= 2)
    .sort((a, b) => b._rankScore - a._rankScore);

  // Deduplicate single words/plurals overshadowed by an existing phrase
  const picked: TrendingTopic[] = [];
  for (const item of ranked) {
    if (picked.length >= 10) break;
    const low = item.label.toLowerCase();
    const stem = low.replace(/s$/, "");
    const overlaps = picked.some((p) => {
      const pLow = p.label.toLowerCase();
      const pStem = pLow.replace(/s$/, "");
      return pStem === stem || ((pLow.includes(low) || low.includes(pLow)) && Math.abs(p.count - item.count) <= 1);
    });
    if (overlaps) continue;
    picked.push({
      label: item.label,
      query: item.query,
      count: item.count,
      urgentCount: item.urgentCount,
      scope: item.scope,
    });
  }

  return picked;
}

/**
 * Validate News18 thumbnails (rejecting 980-byte placeholder icons) and enrich
 * Top 5 + leading articles with missing images or summaries from the publisher page.
 */
async function enrichLeadingMediaAndSummaries(articles: NewsArticle[]): Promise<void> {
  const weatherTargets = articles.filter((a) => a.category === "weather").slice(0, 6);
  const seenIds = new Set<string>();
  const targets: NewsArticle[] = [];
  for (const item of [...articles.slice(0, 24), ...weatherTargets]) {
    if (!seenIds.has(item.id)) {
      seenIds.add(item.id);
      targets.push(item);
    }
  }
  const CONCURRENCY = 5;

  for (let i = 0; i < targets.length; i += CONCURRENCY) {
    const chunk = targets.slice(i, i + CONCURRENCY);
    await Promise.all(
      chunk.map(async (article) => {
        if (article.imageUrl) {
          article.imageUrl = await validateNewsImageUrl(article.imageUrl);
        }

        const needsImage = !article.imageUrl;
        const needsSummary = isGenericFallback(article.summary);

        if (needsImage || needsSummary) {
          const details = await extractArticleDetails(article.url);
          if (details.imageUrl && !article.imageUrl) {
            article.imageUrl = details.imageUrl;
          }
          if (details.url && details.url !== article.url && article.url.includes("news.google.com")) {
            article.url = details.url;
          }
          if (needsSummary && details.paragraphs.length > 0) {
            const full = details.paragraphs.slice(0, 3).join(" ");
            article.fullSummary = details.paragraphs.join("\n\n");
            article.summary = full.length > 220 ? full.slice(0, 217).trim() + "…" : full;
            if (article.originalLanguage === "ta") {
              article.summaryTa = article.summary;
            }
          }
        }
      })
    );
  }
}

/**
 * Select the 5 most important, diverse stories of the day for the Top Headlines section.
 */
function selectTopHeadlines(articles: NewsArticle[]): NewsArticle[] {
  const picked: NewsArticle[] = [];
  const usedCategories = new Set<string>();
  const usedSources = new Set<string>();
  const globalTechSources = new Set(["Ars Technica", "TechCrunch", "Indian Express (Tech)", "The Hindu (Technology)", "The Hindu (Sci-Tech)"]);

  // Prefer Tamil Nadu full-text authoritative dispatches on the Front Page Top 5
  const sorted = [...articles].sort((a, b) => {
    const aPenalty = (a.url.includes("/videos/") ? -35 : 0) + (globalTechSources.has(a.source) ? -60 : 0);
    const bPenalty = (b.url.includes("/videos/") ? -35 : 0) + (globalTechSources.has(b.source) ? -60 : 0);
    return b.score + bPenalty - (a.score + aPenalty);
  });

  for (const article of sorted) {
    if (picked.length >= 5) break;
    const catCount = picked.filter((p) => p.category === article.category).length;
    const srcCount = picked.filter((p) => p.source === article.source).length;
    if (catCount >= 2 || srcCount >= 2) continue;

    picked.push(article);
    usedCategories.add(article.category);
    usedSources.add(article.source);
  }

  // Backfill if strict diversity kept fewer than 5
  if (picked.length < 5) {
    for (const article of sorted) {
      if (picked.length >= 5) break;
      if (!picked.some((p) => p.id === article.id)) {
        picked.push(article);
      }
    }
  }

  return picked;
}

/**
 * Pre-translate Top Headlines and leading articles into both English and Tamil
 * with bounded concurrency so toggling language feels instantaneous.
 */
async function enrichTopWithTranslations(articles: NewsArticle[]): Promise<void> {
  const targets = articles.slice(0, 10);
  const CONCURRENCY = 3;

  for (let i = 0; i < targets.length; i += CONCURRENCY) {
    const chunk = targets.slice(i, i + CONCURRENCY);
    await Promise.all(
      chunk.map(async (article) => {
        if (article.originalLanguage === "en" && !article.headlineTa) {
          const [headlineTa, summaryTa] = await Promise.all([
            translateText(article.headline, "en", "ta"),
            translateText(article.summary, "en", "ta"),
          ]);
          article.headlineTa = headlineTa;
          article.summaryTa = summaryTa;
        } else if (article.originalLanguage === "ta") {
          article.headlineTa = article.originalHeadline;
          article.summaryTa = article.summary;
          const [headlineEn, summaryEn] = await Promise.all([
            translateText(article.originalHeadline, "ta", "en"),
            translateText(article.summary, "ta", "en"),
          ]);
          article.headline = headlineEn;
          article.summary = summaryEn;
        }
      })
    );
  }
}

/**
 * Aggregate, classify, deduplicate, and cache Tamil Nadu news from all live RSS feeds.
 */
export async function getAggregatedNews(forceRefresh = false): Promise<NewsApiResponse> {
  const nowMs = Date.now();
  if (!forceRefresh && cachedPayload && nowMs - cachedAtMs < CACHE_TTL_MS) {
    return cachedPayload;
  }

  if (inflightRefresh) {
    return inflightRefresh;
  }

  inflightRefresh = (async () => {
    const { items, statuses } = await fetchAllFeeds(FEED_CONFIGS);
    const cutoffMs = nowMs - MAX_AGE_HOURS * 60 * 60 * 1000;

    const rawTn: NewsArticle[] = [];
    const rawIndia: NewsArticle[] = [];

    for (const raw of items) {
      if (raw.publishedAt.getTime() < cutoffMs) continue;
      const normalized = normalizeArticle(raw, nowMs);
      if (!normalized) continue;
      if (normalized.scope === "india") {
        rawIndia.push(normalized);
      } else {
        rawTn.push(normalized);
      }
    }

    const articles = clusterStories(rawTn);
    const clusteredIndia = clusterStories(rawIndia);

    // Sort newest first for general browsing
    articles.sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );

    // Filter national stream to Breaking & High-Impact dispatches, ranked by urgency + score + recency
    const indiaBreakingAll = clusteredIndia
      .filter(
        (a) =>
          a.isImportant ||
          (a.relatedCoverage && a.relatedCoverage.length >= 1) ||
          a.score >= 120
      )
      .sort((a, b) => {
        if (b.isImportant !== a.isImportant) return Number(b.isImportant) - Number(a.isImportant);
        if (b.score !== a.score) return b.score - a.score;
        return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
      });

    const indiaBreaking = (indiaBreakingAll.length > 0 ? indiaBreakingAll : clusteredIndia).slice(
      0,
      40
    );

    const topHeadlines = selectTopHeadlines(articles);

    // Enrich Top 5, leading TN articles, and top India breaking dispatches
    await enrichLeadingMediaAndSummaries([
      ...topHeadlines,
      ...indiaBreaking.slice(0, 8),
      ...articles.filter((a) => !topHeadlines.some((t) => t.id === a.id)).slice(0, 14),
    ]);

    // Ensure the #1 Lead Front Page dispatch & #1 Lead India dispatch have a validated real photo
    const photoIdx = topHeadlines.findIndex((h) => Boolean(h.imageUrl));
    if (photoIdx > 0) {
      const [withPhoto] = topHeadlines.splice(photoIdx, 1);
      topHeadlines.unshift(withPhoto);
    }
    const indiaPhotoIdx = indiaBreaking.findIndex((h) => Boolean(h.imageUrl));
    if (indiaPhotoIdx > 0 && indiaPhotoIdx < 8) {
      const [withPhoto] = indiaBreaking.splice(indiaPhotoIdx, 1);
      indiaBreaking.unshift(withPhoto);
    }

    await enrichTopWithTranslations([
      ...topHeadlines,
      ...indiaBreaking.slice(0, 6),
      ...articles.filter((a) => !topHeadlines.some((t) => t.id === a.id)).slice(0, 8),
    ]);

    const availableSources = Array.from(
      new Set([...articles, ...indiaBreaking].map((a) => a.source))
    ).sort();
    const availableDistricts = Array.from(
      new Set(articles.map((a) => a.district).filter((d): d is string => Boolean(d)))
    ).sort();

    const failedFeeds = statuses.filter((s) => !s.ok).length;
    const updatedIso = new Date(nowMs).toISOString();
    const nextRefreshIso = new Date(nowMs + CACHE_TTL_MS).toISOString();

    const trendingTopics = extractTrendingTopics(articles, indiaBreaking);

    const payload: NewsApiResponse = {
      articles: articles.slice(0, 450),
      topHeadlines,
      indiaBreaking,
      trendingTopics,
      lastUpdated: updatedIso,
      nextRefreshAt: nextRefreshIso,
      sourcesStatus: statuses,
      availableSources,
      availableDistricts,
      totalFetched: articles.length + indiaBreaking.length,
      failedFeeds,
    };

    // Only overwrite a healthy cache if we got at least some articles
    if (articles.length > 0 || !cachedPayload) {
      cachedPayload = payload;
      cachedAtMs = nowMs;

      // Non-blocking background warm-up for direct publisher links (avoiding Google News RPC rate limits)
      const warmQueue = [
        ...topHeadlines,
        ...indiaBreaking.slice(0, 8),
        ...articles.slice(0, 20),
      ]
        .filter((a) => !a.url.includes("news.google.com"))
        .slice(0, 24);
      void (async () => {
        const CONCURRENCY = 4;
        for (let i = 0; i < warmQueue.length; i += CONCURRENCY) {
          await Promise.allSettled(
            warmQueue.slice(i, i + CONCURRENCY).map((a) => extractArticleDetails(a.url))
          );
        }
      })();
    }

    return payload;
  })();

  try {
    return await inflightRefresh;
  } finally {
    inflightRefresh = null;
  }
}
