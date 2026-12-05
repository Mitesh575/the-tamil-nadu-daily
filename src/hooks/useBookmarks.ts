import { useCallback, useEffect, useMemo, useState } from "react";
import type { NewsArticle } from "../types/news";

const STORAGE_KEY = "tn-daily-bookmarks-v1";

function loadBookmarks(): NewsArticle[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Persist saved articles in localStorage so bookmarks remain accessible
 * across sessions and even after live RSS items rotate out.
 */
export function useBookmarks() {
  const [bookmarks, setBookmarks] = useState<NewsArticle[]>(loadBookmarks);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(bookmarks));
    } catch {
      // Ignore quota errors
    }
  }, [bookmarks]);

  const bookmarkedIds = useMemo(
    () => new Set(bookmarks.map((b) => b.id)),
    [bookmarks]
  );

  const toggleBookmark = useCallback((article: NewsArticle) => {
    setBookmarks((prev) => {
      const exists = prev.some((item) => item.id === article.id);
      if (exists) {
        return prev.filter((item) => item.id !== article.id);
      }
      return [article, ...prev];
    });
  }, []);

  return { bookmarks, bookmarkedIds, toggleBookmark };
}
