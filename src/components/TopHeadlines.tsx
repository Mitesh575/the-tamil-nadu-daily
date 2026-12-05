import { Bookmark, Eye, Languages, MapPin } from "lucide-react";
import { useState } from "react";
import { CATEGORY_MAP } from "../data/categories";
import { UI_STRINGS } from "../data/i18n";
import { prefetchArticleDetail } from "../hooks/useArticleDetail";
import type { TranslationMap } from "../hooks/useNewsFeed";
import type { LanguageCode, NewsArticle } from "../types/news";
import { formatExactIst, formatRelativeTime } from "../utils/formatTime";

interface TopHeadlinesProps {
  stories: NewsArticle[];
  globalLang: LanguageCode;
  loading: boolean;
  bookmarkedIds: Set<string>;
  onToggleBookmark: (article: NewsArticle) => void;
  translations: TranslationMap;
  onRequestTranslation: (article: NewsArticle, targetLang: LanguageCode) => void;
  onSelectArticle: (article: NewsArticle) => void;
}

export function TopHeadlines({
  stories,
  globalLang,
  loading,
  bookmarkedIds,
  onToggleBookmark,
  translations,
  onRequestTranslation,
  onSelectArticle,
}: TopHeadlinesProps) {
  const t = UI_STRINGS[globalLang];
  const [overrides, setOverrides] = useState<Record<string, LanguageCode>>({});

  if (loading && stories.length === 0) {
    return (
      <section id="top-headlines" className="np-section" aria-label={t.topHeadlines}>
        <div className="np-container">
          <div className="np-section-header">
            <span className="np-kicker mono">SECTION A · PAGE 1</span>
            <h2 className="np-section-h2">{t.topHeadlines}</h2>
            <p className="np-section-sub">{t.topHeadlinesSub}</p>
          </div>
          <div className="np-grid-12 np-collapsed-grid">
            <div className="np-col-8 np-cell-r np-skeleton-block is-tall" />
            <div className="np-col-4">
              <div className="np-skeleton-block" />
              <div className="np-skeleton-block" />
              <div className="np-skeleton-block" />
              <div className="np-skeleton-block" />
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (stories.length === 0) return null;

  const [lead, ...rest] = stories.slice(0, 5);

  const getTexts = (article: NewsArticle) => {
    const activeLang = overrides[article.id] ?? globalLang;
    const cached = translations[article.id];
    const headline =
      activeLang === "ta"
        ? cached?.headlineTa || article.headlineTa || article.originalHeadline
        : cached?.headlineEn || article.headline;
    const summary =
      activeLang === "ta"
        ? cached?.summaryTa || article.summaryTa || article.summary
        : cached?.summaryEn || article.summary;

    return { activeLang, headline, summary };
  };

  const toggleItemLang = (article: NewsArticle) => {
    const current = overrides[article.id] ?? globalLang;
    const next: LanguageCode = current === "en" ? "ta" : "en";
    setOverrides((prev) => ({ ...prev, [article.id]: next }));
    onRequestTranslation(article, next);
  };

  const leadTexts = getTexts(lead);
  const leadCat = CATEGORY_MAP[lead.category];

  return (
    <section id="top-headlines" className="np-section" aria-label={t.topHeadlines}>
      <div className="np-container">
        <div className="np-section-header">
          <span className="np-kicker mono">
            {globalLang === "ta" ? "பிரிவு A · முதல் பக்கம்" : "SECTION A · PAGE 1 · TOP 5 DISPATCHES"}
          </span>
          <h2 className="np-section-h2">{t.topHeadlines}</h2>
          <p className="np-section-sub">{t.topHeadlinesSub}</p>
        </div>

        {/* Asymmetric 8-Col / 4-Col Collapsed Broadsheet Grid */}
        <div className="np-grid-12 np-collapsed-grid">
          {/* 8-Col Lead Front Page Dispatch (#01) */}
          <article
            className="np-col-8 np-cell-r np-lead-dispatch is-clickable hard-shadow-hover"
            onMouseEnter={() => prefetchArticleDetail(lead)}
            onClick={() => onSelectArticle(lead)}
          >
            <div className="np-dispatch-meta-row">
              <div className="np-meta-tags mono">
                <span className="np-tag-outline">NO. 01</span>
                <span className="np-tag-outline">
                  {leadTexts.activeLang === "ta" ? leadCat.labelTa : leadCat.shortEn.toUpperCase()}
                </span>
                {lead.district && (
                  <span className="np-tag-outline">
                    <MapPin size={11} strokeWidth={1.5} />
                    <span>
                      {(leadTexts.activeLang === "ta" && lead.districtTa
                        ? lead.districtTa
                        : lead.district
                      ).toUpperCase()}
                    </span>
                  </span>
                )}
                {lead.isImportant && (
                  <span className="np-red-stamp">
                    {UI_STRINGS[leadTexts.activeLang].importantBadge.toUpperCase()}
                  </span>
                )}
                {lead.relatedCoverage && lead.relatedCoverage.length > 0 && (
                  <span className="np-tag-outline np-wires-tag">
                    +{lead.relatedCoverage.length} {leadTexts.activeLang === "ta" ? "ஊடகம்" : "WIRES"}
                  </span>
                )}
              </div>

              <div className="np-inline-actions" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className="np-icon-btn mono"
                  onClick={() => toggleItemLang(lead)}
                >
                  <Languages size={13} strokeWidth={1.5} />
                  <span>{leadTexts.activeLang === "en" ? "தமிழ்" : "EN"}</span>
                </button>
                <button
                  type="button"
                  className={`np-icon-btn ${bookmarkedIds.has(lead.id) ? "is-saved" : ""}`}
                  onClick={() => onToggleBookmark(lead)}
                  aria-label={t.bookmarkSave}
                >
                  <Bookmark
                    size={14}
                    strokeWidth={1.5}
                    fill={bookmarkedIds.has(lead.id) ? "currentColor" : "none"}
                  />
                </button>
              </div>
            </div>

            <h3 className={`np-lead-headline ${leadTexts.activeLang === "ta" ? "is-tamil" : ""}`}>
              <button
                type="button"
                className="np-headline-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectArticle(lead);
                }}
              >
                {leadTexts.headline}
              </button>
            </h3>

            {lead.imageUrl ? (
              <figure className="np-figure">
                <div className="np-photo-frame">
                  <img
                    src={lead.imageUrl}
                    alt={leadTexts.headline}
                    loading="lazy"
                    className="np-grayscale-img"
                    onLoad={(e) => {
                      if (e.currentTarget.naturalWidth < 160 || e.currentTarget.naturalHeight < 90) {
                        (e.currentTarget.closest("figure") as HTMLElement).style.display = "none";
                      }
                    }}
                    onError={(e) => {
                      (e.currentTarget.closest("figure") as HTMLElement).style.display = "none";
                    }}
                  />
                </div>
                <figcaption className="np-figcaption mono">
                  FIG. 1.1 — {leadTexts.activeLang === "ta" ? lead.sourceTa : lead.source} ARCHIVE PHOTOGRAPH
                </figcaption>
              </figure>
            ) : (
              <div className="np-halftone-placeholder" aria-hidden="true">
                <span className="mono">FIG. 1.1 — WIRE DISPATCH</span>
              </div>
            )}

            <p className={`np-lead-body ${leadTexts.activeLang === "ta" ? "is-tamil" : ""}`}>
              {leadTexts.summary}
            </p>

            <div className="np-dispatch-footer">
              <div className="np-byline mono">
                <strong>{leadTexts.activeLang === "ta" ? lead.sourceTa : lead.source}</strong>
                <span>·</span>
                <time dateTime={lead.publishedAt} title={formatExactIst(lead.publishedAt)}>
                  {formatRelativeTime(lead.publishedAt, leadTexts.activeLang).toUpperCase()}
                </time>
              </div>

              <button
                type="button"
                className="np-link-btn mono"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectArticle(lead);
                }}
              >
                <Eye size={14} strokeWidth={1.5} />
                <span>{UI_STRINGS[leadTexts.activeLang].readMore.toUpperCase()} →</span>
              </button>
            </div>
          </article>

          {/* 4-Col Side Column Dispatches (#02 - #05) */}
          <div className="np-col-4 np-side-dispatches">
            <div className="np-side-col-head mono">
              <span>{globalLang === "ta" ? "இன்றைய முக்கியச் செய்திகள்" : "INSIDE TODAY'S EDITION"}</span>
            </div>

            {rest.map((story, idx) => {
              const { activeLang, headline, summary } = getTexts(story);
              const cat = CATEGORY_MAP[story.category];
              const rank = String(idx + 2).padStart(2, "0");

              return (
                <article
                  key={story.id}
                  className="np-side-item is-clickable"
                  onMouseEnter={() => prefetchArticleDetail(story)}
                  onClick={() => onSelectArticle(story)}
                >
                  <div className="np-dispatch-meta-row">
                    <div className="np-meta-tags mono">
                      <span className="np-rank-num">NO. {rank}</span>
                      <span>
                        {activeLang === "ta" ? cat.labelTa : cat.shortEn.toUpperCase()}
                      </span>
                      {story.isImportant && (
                        <span className="np-red-stamp">
                          {UI_STRINGS[activeLang].importantBadge.toUpperCase()}
                        </span>
                      )}
                    </div>

                    <div className="np-inline-actions" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="np-icon-btn mono"
                        onClick={() => toggleItemLang(story)}
                      >
                        {activeLang === "en" ? "தமிழ்" : "EN"}
                      </button>
                      <button
                        type="button"
                        className={`np-icon-btn ${bookmarkedIds.has(story.id) ? "is-saved" : ""}`}
                        onClick={() => onToggleBookmark(story)}
                        aria-label={t.bookmarkSave}
                      >
                        <Bookmark
                          size={13}
                          strokeWidth={1.5}
                          fill={bookmarkedIds.has(story.id) ? "currentColor" : "none"}
                        />
                      </button>
                    </div>
                  </div>

                  <h3 className={`np-side-headline ${activeLang === "ta" ? "is-tamil" : ""}`}>
                    <button
                      type="button"
                      className="np-headline-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectArticle(story);
                      }}
                    >
                      {headline}
                    </button>
                  </h3>

                  <p className={`np-side-summary ${activeLang === "ta" ? "is-tamil" : ""}`}>
                    {summary}
                  </p>

                  <div className="np-dispatch-footer">
                    <div className="np-byline mono">
                      <span>{activeLang === "ta" ? story.sourceTa : story.source}</span>
                      <span>·</span>
                      <time dateTime={story.publishedAt} title={formatExactIst(story.publishedAt)}>
                        {formatRelativeTime(story.publishedAt, activeLang).toUpperCase()}
                      </time>
                    </div>

                    <button
                      type="button"
                      className="np-link-btn mono"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectArticle(story);
                      }}
                    >
                      <span>{UI_STRINGS[activeLang].readMore.toUpperCase()}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
