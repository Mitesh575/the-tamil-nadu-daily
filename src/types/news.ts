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

export type NavSectionId = "all" | CategoryId | "india" | "exam" | "saved";

export type LanguageCode = "en" | "ta";

export type NewsScope = "tn" | "india";

export type FeedViewMode = "table" | "grid";

export interface NewsArticle {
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

export interface NewsFilters {
  query: string;
  district: string;
  source: string;
  importantOnly: boolean;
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

export interface DamTelemetry {
  nameEn: string;
  nameTa: string;
  levelFt?: number;
  fullFt?: number;
  dischargeM3s?: number;
  headline?: string;
  source?: string;
}

export interface CivicMarketResponse {
  updatedAt: string;
  locationEn: string;
  locationTa: string;
  gold24kPerGm: number | null;
  gold24kDelta: number | null;
  gold22kPerGm: number | null;
  gold22kDelta: number | null;
  silverPerGm: number | null;
  silverPerKg: number | null;
  petrolPerLtr: number | null;
  dieselPerLtr: number | null;
  spot: {
    xauUsd: number | null;
    xagUsd: number | null;
    usdInr: number | null;
    brentUsd: number | null;
  };
  dams: DamTelemetry[];
  sources: string[];
}
