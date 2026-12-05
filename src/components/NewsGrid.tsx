import { Bookmark, SearchX } from "lucide-react";
import { UI_STRINGS } from "../data/i18n";
import type { TranslationMap } from "../hooks/useNewsFeed";
import type { LanguageCode, NavSectionId, NewsArticle } from "../types/news";
import { NewsCard } from "./NewsCard";

interface NewsGridProps {
  articles: NewsArticle[];
  loading: boolean;
  globalLang: LanguageCode;
  activeSection: NavSectionId;
  bookmarkedIds: Set<string>;
  onToggleBookmark: (article: NewsArticle) => void;
  translations: TranslationMap;
  translatingIds: Set<string>;
  onRequestTranslation: (article: NewsArticle, targetLang: LanguageCode) => void;
  onSelectArticle: (article: NewsArticle) => void;
}

export function NewsGrid({
  articles,
  loading,
  globalLang,
  activeSection,
  bookmarkedIds,
  onToggleBookmark,
  translations,
  translatingIds,
  onRequestTranslation,
  onSelectArticle,
}: NewsGridProps) {
  const t = UI_STRINGS[globalLang];

  if (loading && articles.length === 0) {
    return (
      <div className="np-collapsed-columns" aria-busy="true">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="np-column-card np-skeleton-block" />
        ))}
      </div>
    );
  }

  if (articles.length === 0) {
    const isSavedEmpty = activeSection === "saved";
    return (
      <div className="np-empty-box">
        {isSavedEmpty ? <Bookmark size={28} strokeWidth={1.5} /> : <SearchX size={28} strokeWidth={1.5} />}
        <h3>{isSavedEmpty ? t.noSavedTitle : t.noResultsTitle}</h3>
        <p>{isSavedEmpty ? t.noSavedBody : t.noResultsBody}</p>
      </div>
    );
  }

  return (
    <div className="np-collapsed-columns" key={activeSection}>
      {articles.map((article) => (
        <NewsCard
          key={article.id}
          article={article}
          globalLang={globalLang}
          isBookmarked={bookmarkedIds.has(article.id)}
          onToggleBookmark={onToggleBookmark}
          translation={translations[article.id]}
          isTranslating={translatingIds.has(article.id)}
          onRequestTranslation={onRequestTranslation}
          onSelectArticle={onSelectArticle}
        />
      ))}
    </div>
  );
}
