import { useCallback, useEffect, useRef, useState } from "react";
import type { LanguageCode, NewsApiResponse, NewsArticle } from "../types/news";

const AUTO_REFRESH_MS = 15 * 60 * 1000; // 15 minutes

export interface TranslationMap {
  [articleId: string]: {
    headlineTa?: string;
    summaryTa?: string;
    headlineEn?: string;
    summaryEn?: string;
  };
}

export function useNewsFeed() {
  const [data, setData] = useState<NewsApiResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [msUntilRefresh, setMsUntilRefresh] = useState<number>(AUTO_REFRESH_MS);
  const [translations, setTranslations] = useState<TranslationMap>({});
  const [translatingIds, setTranslatingIds] = useState<Set<string>>(new Set());

  const nextRefreshTargetRef = useRef<number>(Date.now() + AUTO_REFRESH_MS);

  const fetchNews = useCallback(async (force = false) => {
    if (force) {
      setRefreshing(true);
    } else {
      setLoading((prev) => (data ? prev : true));
    }
    setError(null);

    try {
      const endpoint = force ? "/api/news?refresh=1" : "/api/news";
      const response = await fetch(endpoint);
      const body = await response.json().catch(() => null);

      if (!response.ok) {
        const msg =
          body?.error ||
          `Server returned HTTP ${response.status} while loading Tamil Nadu news feeds.`;
        if (body?.data) {
          setData(body.data as NewsApiResponse);
        }
        throw new Error(msg);
      }

      setData(body as NewsApiResponse);
      nextRefreshTargetRef.current = Date.now() + AUTO_REFRESH_MS;
      setMsUntilRefresh(AUTO_REFRESH_MS);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Network error: unable to connect to the news aggregator.";
      setError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [data]);

  // Initial fetch + 15-minute auto-refresh interval
  useEffect(() => {
    void fetchNews(false);

    const refreshInterval = window.setInterval(() => {
      void fetchNews(true);
    }, AUTO_REFRESH_MS);

    const countdownInterval = window.setInterval(() => {
      setMsUntilRefresh(Math.max(0, nextRefreshTargetRef.current - Date.now()));
    }, 1000);

    return () => {
      window.clearInterval(refreshInterval);
      window.clearInterval(countdownInterval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Request on-demand translation for one or more articles when toggled to EN or TA.
   */
  const requestTranslations = useCallback(
    async (articles: NewsArticle[], targetLang: LanguageCode) => {
      const pending = articles.filter((a) => {
        const cached = translations[a.id];
        if (targetLang === "ta") {
          return !a.headlineTa && !cached?.headlineTa && !translatingIds.has(a.id);
        }
        return a.originalLanguage === "ta" && !cached?.headlineEn && a.headline === a.originalHeadline && !translatingIds.has(a.id);
      });

      if (pending.length === 0) return;

      const batch = pending.slice(0, 20);
      setTranslatingIds((prev) => {
        const next = new Set(prev);
        batch.forEach((a) => next.add(a.id));
        return next;
      });

      try {
        const res = await fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            items: batch.map((a) => ({
              id: a.id,
              headline: targetLang === "ta" ? a.headline : a.originalHeadline,
              summary: targetLang === "ta" ? a.summary : a.summaryTa || a.summary,
              from: targetLang === "ta" ? "en" : "ta",
              to: targetLang,
            })),
          }),
        });

        if (!res.ok) return;
        const json = (await res.json()) as {
          translations: Record<string, { headline: string; summary: string }>;
        };

        setTranslations((prev) => {
          const next = { ...prev };
          for (const [id, val] of Object.entries(json.translations || {})) {
            next[id] = {
              ...next[id],
              ...(targetLang === "ta"
                ? { headlineTa: val.headline, summaryTa: val.summary }
                : { headlineEn: val.headline, summaryEn: val.summary }),
            };
          }
          return next;
        });
      } catch {
        // Translation failures fall back silently to original text
      } finally {
        setTranslatingIds((prev) => {
          const next = new Set(prev);
          batch.forEach((a) => next.delete(a.id));
          return next;
        });
      }
    },
    [translations, translatingIds]
  );

  return {
    data,
    loading,
    refreshing,
    error,
    msUntilRefresh,
    refreshNow: () => fetchNews(true),
    translations,
    translatingIds,
    requestTranslations,
  };
}
