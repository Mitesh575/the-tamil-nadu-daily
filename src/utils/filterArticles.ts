import type { NavSectionId, NewsArticle, NewsFilters } from "../types/news";
import { isExamRelevantArticle } from "./examDigest";

/**
 * Filter articles by active navigation section (all, category, or saved bookmarks)
 * along with keyword query, district, source, and important-only flags.
 */
export function filterArticles(
  articles: NewsArticle[],
  activeSection: NavSectionId,
  filters: NewsFilters,
  bookmarkedIds: Set<string>
): NewsArticle[] {
  const queryLower = filters.query.trim().toLowerCase();

  return articles.filter((article) => {
    if (activeSection === "saved") {
      if (!bookmarkedIds.has(article.id)) return false;
    } else if (activeSection === "exam") {
      if (!isExamRelevantArticle(article)) return false;
    } else if (activeSection !== "all" && activeSection !== "india") {
      if (article.category !== activeSection) return false;
    }

    if (filters.importantOnly && !article.isImportant) return false;
    if (filters.district && article.district !== filters.district) return false;
    if (filters.source && article.source !== filters.source) return false;

    if (queryLower) {
      const haystack = [
        article.headline,
        article.headlineTa || "",
        article.summary,
        article.summaryTa || "",
        article.source,
        article.district || "",
        article.districtTa || "",
      ]
        .join(" ")
        .toLowerCase();

      if (!haystack.includes(queryLower)) return false;
    }

    return true;
  });
}
