import { Bookmark, Eye, Languages, MapPin, SearchX } from "lucide-react";
import { useState } from "react";
import { CATEGORY_MAP } from "../data/categories";
import { UI_STRINGS } from "../data/i18n";
import { prefetchArticleDetail } from "../hooks/useArticleDetail";
import type { TranslationMap } from "../hooks/useNewsFeed";
import type { LanguageCode, NavSectionId, NewsArticle } from "../types/news";
import { formatExactIst, formatRelativeTime } from "../utils/formatTime";

interface NewsTableProps {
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

export function NewsTable({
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
}: NewsTableProps) {
  const t = UI_STRINGS[globalLang];
  const [overrides, setOverrides] = useState<Record<string, LanguageCode>>({});

  if (loading && articles.length === 0) {
    return (
      <div className="np-table-wrap" aria-busy="true">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="np-skeleton-row" />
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
    <div className="np-table-wrap">
      <table className="np-table">
        <thead>
          <tr className="mono">
            <th>{t.colDesk.toUpperCase()}</th>
            <th>{t.colHeadline.toUpperCase()}</th>
            <th>{t.colSource.toUpperCase()}</th>
            <th>{t.colTime.toUpperCase()}</th>
            <th className="is-right">{t.colActions.toUpperCase()}</th>
          </tr>
        </thead>
        <tbody>
          {articles.map((article, idx) => {
            const displayLang = overrides[article.id] ?? globalLang;
            const cached = translations[article.id];
            const catMeta = CATEGORY_MAP[article.category];
            const isBookmarked = bookmarkedIds.has(article.id);
            const isTranslating = translatingIds.has(article.id);

            const headline =
              displayLang === "ta"
                ? cached?.headlineTa || article.headlineTa || article.originalHeadline
                : cached?.headlineEn || article.headline;

            const summary =
              displayLang === "ta"
                ? cached?.summaryTa || article.summaryTa || article.summary
                : cached?.summaryEn || article.summary;

            return (
              <tr
                key={article.id}
                className="np-table-row"
                onMouseEnter={() => prefetchArticleDetail(article)}
                onClick={() => onSelectArticle(article)}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectArticle(article);
                  }
                }}
                aria-label={`Open full dispatch: ${headline}`}
              >
                <td data-label={t.colDesk}>
                  <div className="np-meta-tags mono">
                    <span className="np-rank-num">{String(idx + 1).padStart(2, "0")}</span>
                    {article.scope === "india" && (
                      <span className="np-tag-india">INDIA</span>
                    )}
                    <span className="np-tag-outline">
                      {displayLang === "ta" ? catMeta.labelTa : catMeta.shortEn.toUpperCase()}
                    </span>
                    {article.district && (
                      <span className="np-tag-outline">
                        <MapPin size={10} strokeWidth={1.5} />
                        <span>
                          {(displayLang === "ta" && article.districtTa
                            ? article.districtTa
                            : article.district
                          ).toUpperCase()}
                        </span>
                      </span>
                    )}
                    {article.isImportant && (
                      <span className="np-red-stamp">
                        {UI_STRINGS[displayLang].importantBadge.toUpperCase()}
                      </span>
                    )}
                    {article.relatedCoverage && article.relatedCoverage.length > 0 && (
                      <span className="np-tag-outline np-wires-tag">
                        +{article.relatedCoverage.length} {displayLang === "ta" ? "ஊடகம்" : "WIRES"}
                      </span>
                    )}
                  </div>
                </td>

                <td data-label={t.colHeadline}>
                  <div className="np-table-headline-cell">
                    {article.imageUrl && (
                      <div className="np-table-thumb-wrap">
                        <img
                          src={article.imageUrl}
                          alt=""
                          loading="lazy"
                          className="np-grayscale-img"
                          onLoad={(e) => {
                            if (e.currentTarget.naturalWidth < 120 || e.currentTarget.naturalHeight < 70) {
                              (e.currentTarget.parentElement as HTMLElement).style.display = "none";
                            }
                          }}
                          onError={(e) => {
                            (e.currentTarget.parentElement as HTMLElement).style.display = "none";
                          }}
                        />
                      </div>
                    )}
                    <div className="np-table-text-wrap">
                      <div className={`np-table-headline ${displayLang === "ta" ? "is-tamil" : ""}`}>
                        {headline}
                      </div>
                      <div className={`np-table-summary ${displayLang === "ta" ? "is-tamil" : ""}`}>
                        {summary}
                      </div>
                    </div>
                  </div>
                </td>

                <td data-label={t.colSource} className="np-table-source mono">
                  {displayLang === "ta" ? article.sourceTa : article.source}
                </td>

                <td data-label={t.colTime} className="np-table-time mono">
                  <time dateTime={article.publishedAt} title={formatExactIst(article.publishedAt)}>
                    {formatRelativeTime(article.publishedAt, displayLang).toUpperCase()}
                  </time>
                </td>

                <td data-label={t.colActions} className="is-right">
                  <div className="np-inline-actions" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className={`np-icon-btn mono ${overrides[article.id] ? "is-inverted" : ""}`}
                      onClick={() => {
                        const next: LanguageCode = displayLang === "en" ? "ta" : "en";
                        setOverrides((prev) => ({ ...prev, [article.id]: next }));
                        onRequestTranslation(article, next);
                      }}
                      title={displayLang === "en" ? t.showTamilHeadline : t.showEnglishHeadline}
                    >
                      <Languages size={11} strokeWidth={1.5} />
                      <span>{isTranslating ? "…" : displayLang === "en" ? "தமிழ்" : "EN"}</span>
                    </button>

                    <button
                      type="button"
                      className={`np-icon-btn ${isBookmarked ? "is-saved" : ""}`}
                      onClick={() => onToggleBookmark(article)}
                      aria-label={isBookmarked ? t.bookmarkSaved : t.bookmarkSave}
                    >
                      <Bookmark size={13} strokeWidth={1.5} fill={isBookmarked ? "currentColor" : "none"} />
                    </button>

                    <button
                      type="button"
                      className="np-icon-btn is-open"
                      onClick={() => onSelectArticle(article)}
                      title={UI_STRINGS[displayLang].readMore}
                      aria-label={UI_STRINGS[displayLang].readMore}
                    >
                      <Eye size={13} strokeWidth={1.5} />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
