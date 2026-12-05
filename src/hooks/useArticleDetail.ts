import { useEffect, useState } from "react";
import type { ArticleDetailResponse, LanguageCode, NewsArticle } from "../types/news";

interface DetailState {
  articleId: string;
  data: ArticleDetailResponse;
}

interface TranslatedBody {
  articleId: string;
  lang: LanguageCode;
  headline: string;
  paragraphs: string[];
}

const detailCache = new Map<string, ArticleDetailResponse>();
const inflightDetailRequests = new Map<string, Promise<ArticleDetailResponse>>();
const translatedBodyCache = new Map<string, TranslatedBody>();

/**
 * Fetch and cache extracted publisher article details, deduplicating concurrent
 * requests so hover/next-dispatch preloading never double-fetches.
 */
function fetchArticleDetailCached(article: NewsArticle): Promise<ArticleDetailResponse> {
  const cached = detailCache.get(article.id);
  if (cached) return Promise.resolve(cached);

  const existing = inflightDetailRequests.get(article.id);
  if (existing) return existing;

  const promise = fetch(`/api/article?url=${encodeURIComponent(article.url)}`)
    .then((r) => r.json())
    .then((data: ArticleDetailResponse) => {
      detailCache.set(article.id, data);
      return data;
    })
    .catch(
      (): ArticleDetailResponse => ({
        url: article.url,
        paragraphs: [],
        readingMinutes: 1,
        extracted: false,
        fallbackReason: "Unable to load publisher page right now.",
      })
    )
    .finally(() => {
      inflightDetailRequests.delete(article.id);
    });

  inflightDetailRequests.set(article.id, promise);
  return promise;
}

/**
 * Warm the client & server cache ahead of click (e.g., on row hover or adjacent Next/Prev).
 */
export function prefetchArticleDetail(article?: NewsArticle | null): void {
  if (!article || !article.url) return;
  if (detailCache.has(article.id) || inflightDetailRequests.has(article.id)) return;
  void fetchArticleDetailCached(article);
}

/**
 * Fetch full article paragraphs/metadata for the reader modal and handle
 * full-body EN <-> TA translation on demand, strictly scoped to article.id
 * so switching Next/Prev dispatches can never leak stale text.
 */
export function useArticleDetail(article: NewsArticle | null, activeLang: LanguageCode) {
  const [detailState, setDetailState] = useState<DetailState | null>(() => {
    if (!article) return null;
    const cached = detailCache.get(article.id);
    return cached ? { articleId: article.id, data: cached } : null;
  });
  const [loadingDetail, setLoadingDetail] = useState(() => {
    if (!article) return false;
    return !detailCache.has(article.id);
  });
  const [translatedBodyState, setTranslatedBodyState] = useState<TranslatedBody | null>(null);
  const [translatingBody, setTranslatingBody] = useState(false);

  useEffect(() => {
    setTranslatedBodyState(null);
    setTranslatingBody(false);

    if (!article) {
      setDetailState(null);
      setLoadingDetail(false);
      return;
    }

    const articleId = article.id;
    const cached = detailCache.get(articleId);
    if (cached) {
      setDetailState({ articleId, data: cached });
      setLoadingDetail(false);
      return;
    }

    let cancelled = false;
    setLoadingDetail(true);
    setDetailState(null);

    fetchArticleDetailCached(article)
      .then((data) => {
        if (cancelled) return;
        setDetailState({ articleId, data });
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });

    return () => {
      cancelled = true;
    };
  }, [article?.id, article?.url]);

  const detail =
    article && detailState?.articleId === article.id ? detailState.data : null;

  const sourceLanguage: LanguageCode = article?.originalLanguage || "en";

  const baseParagraphs = (() => {
    if (!article) return [];
    if (detail?.extracted && detail.paragraphs.length > 0) {
      return detail.paragraphs;
    }
    const rssText =
      sourceLanguage === "ta"
        ? article.summaryTa || article.fullSummary || article.summary
        : article.fullSummary || article.summary;
    return rssText ? [rssText] : [];
  })();

  useEffect(() => {
    if (!article || activeLang === sourceLanguage) {
      setTranslatedBodyState(null);
      setTranslatingBody(false);
      return;
    }

    if (loadingDetail || baseParagraphs.length === 0) {
      setTranslatedBodyState(null);
      return;
    }

    const articleId = article.id;
    const key = `${articleId}:${activeLang}:${baseParagraphs.length}`;
    const cached = translatedBodyCache.get(key);
    if (cached) {
      setTranslatedBodyState(cached);
      setTranslatingBody(false);
      return;
    }

    let cancelled = false;
    setTranslatedBodyState(null);
    setTranslatingBody(true);

    fetch("/api/translate-article", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        headline: article.originalHeadline,
        paragraphs: baseParagraphs,
        from: sourceLanguage,
        to: activeLang,
      }),
    })
      .then(async (res) => {
        if (!res.ok) return;
        const json = (await res.json()) as { headline: string; paragraphs: string[] };
        if (cancelled) return;
        const scoped: TranslatedBody = {
          articleId,
          lang: activeLang,
          headline: json.headline,
          paragraphs: json.paragraphs,
        };
        translatedBodyCache.set(key, scoped);
        setTranslatedBodyState(scoped);
      })
      .catch(() => {
        // Fall back to source paragraphs
      })
      .finally(() => {
        if (!cancelled) setTranslatingBody(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    article?.id,
    article?.originalHeadline,
    activeLang,
    sourceLanguage,
    loadingDetail,
    baseParagraphs.length,
    baseParagraphs.join("\u0000"),
  ]);

  const translatedBody =
    article &&
    translatedBodyState?.articleId === article.id &&
    translatedBodyState?.lang === activeLang
      ? translatedBodyState
      : null;

  return {
    detail,
    loadingDetail,
    baseParagraphs,
    translatedBody,
    translatingBody,
  };
}
