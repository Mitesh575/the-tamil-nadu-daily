/**
 * Shared TypeScript types for the Tamil Nadu Daily News aggregator backend.
 */

export type CategoryId =
  | "politics"
  | "business"
  | "sports"
  | "entertainment"
  | "crime"
  | "education"
  | "health"
  | "weather"
  | "technology"
  | "local";

export type LanguageCode = "en" | "ta";

export type NewsScope = "tn" | "india";

export interface FeedConfig {
  id: string;
  sourceName: string;
  sourceNameTa: string;
  url: string;
  language: LanguageCode;
  /** Default category hint when article text doesn't strongly match another category */
  defaultCategory: CategoryId;
  /** True if the feed itself is already scoped to Tamil Nadu / Tamil audience */
  tnScoped: boolean;
  /** Allows thematic national/global vertical feeds (e.g., Core Tech) without TN keyword gating */
  allowGlobalTopic?: boolean;
  /** Regional vs All-India national edition scope */
  scope?: NewsScope;
  /** Weight used when scoring Top Headlines */
  authorityWeight: number;
}

export interface NewsArticle {
  id: string;
  /** Primary display headline in English (or translated/original depending on source) */
  headline: string;
  /** Optional/secondary Tamil headline */
  headlineTa?: string;
  /** Original language of the source feed */
  originalLanguage: LanguageCode;
  /** Original raw headline from the RSS feed */
  originalHeadline: string;
  /** Concise 2-3 line summary in English or Tamil */
  summary: string;
  /** Untruncated cleaned RSS description/body when available */
  fullSummary?: string;
  /** Optional Tamil summary */
  summaryTa?: string;
  source: string;
  sourceTa: string;
  sourceId: string;
  url: string;
  imageUrl?: string;
  publishedAt: string; // ISO 8601
  category: CategoryId;
  scope?: NewsScope;
  district?: string;
  districtTa?: string;
  isImportant: boolean;
  importantReason?: string;
  score: number;
  relatedCoverage?: RelatedWire[];
}

export interface RelatedWire {
  id: string;
  headline: string;
  headlineTa?: string;
  originalLanguage: LanguageCode;
  originalHeadline: string;
  summary: string;
  fullSummary?: string;
  summaryTa?: string;
  source: string;
  sourceTa: string;
  sourceId: string;
  url: string;
  imageUrl?: string;
  publishedAt: string;
  category: CategoryId;
  scope?: NewsScope;
  district?: string;
  districtTa?: string;
  isImportant: boolean;
  score: number;
}

export interface FeedStatus {
  id: string;
  sourceName: string;
  ok: boolean;
  itemCount: number;
  error?: string;
}

export interface TrendingTopic {
  label: string;
  query: string;
  count: number;
  urgentCount: number;
  scope: NewsScope | "mixed";
}

export interface AlmanacCity {
  cityEn: string;
  cityTa: string;
  district: string;
  tempC: number;
  precipMm: number;
  conditionEn: string;
  conditionTa: string;
  isRain: boolean;
}

export interface NewsApiResponse {
  articles: NewsArticle[];
  topHeadlines: NewsArticle[];
  indiaBreaking: NewsArticle[];
  trendingTopics?: TrendingTopic[];
  lastUpdated: string;
  nextRefreshAt: string;
  sourcesStatus: FeedStatus[];
  availableSources: string[];
  availableDistricts: string[];
  totalFetched: number;
  failedFeeds: number;
}

export interface ArticleDetailResponse {
  url: string;
  title?: string;
  author?: string;
  imageUrl?: string;
  videoUrl?: string;
  paragraphs: string[];
  readingMinutes: number;
  extracted: boolean;
  fallbackReason?: string;
}
