import { ArrowRight, Bookmark, Eye, Globe, Languages } from "lucide-react";
import { useState } from "react";
import { CATEGORY_MAP } from "../data/categories";
import { UI_STRINGS } from "../data/i18n";
import { prefetchArticleDetail } from "../hooks/useArticleDetail";
import type { TranslationMap } from "../hooks/useNewsFeed";
import type { LanguageCode, NewsArticle } from "../types/news";
import { formatExactIst, formatRelativeTime } from "../utils/formatTime";

interface IndiaWireSectionProps {
  stories: NewsArticle[];
  globalLang: LanguageCode;
  loading: boolean;
  bookmarkedIds: Set<string>;
  onToggleBookmark: (article: NewsArticle) => void;
  translations: TranslationMap;
  onRequestTranslation: (article: NewsArticle, targetLang: LanguageCode) => void;
  onSelectArticle: (article: NewsArticle) => void;
  onOpenIndiaDesk: () => void;
}

/**
 * All-India National Breaking & Important Dispatches broadsheet section.
 */
export function IndiaWireSection({
  stories,
  globalLang,
  loading,
  bookmarkedIds,
  onToggleBookmark,
  translations,
  onRequestTranslation,
  onSelectArticle,
  onOpenIndiaDesk,
}: IndiaWireSectionProps) {
  const t = UI_STRINGS[globalLang];
  const [overrides, setOverrides] = useState<Record<string, LanguageCode>>({});

  if (loading && stories.length === 0) {
    return (
      <section id="india-wire" className="np-section" aria-label={t.indiaNews}>
        <div className="np-container">
          <div className="np-skeleton-hero" />
        </div>
      </section>
    );
  }

  if (stories.length === 0) return null;

  const lead = stories[0];
  const rest = stories.slice(1, 7);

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
    <section id="india-wire" className="np-section" aria-label={t.indiaNews}>
      <div className="np-container">
        <div className="np-section-header">
          <span className="np-kicker mono">
            {globalLang === "ta"
              ? "பிரிவு A2 · அகில இந்திய தேசிய முக்கியச் செய்திகள்"
              : "SECTION A2 · ALL-INDIA NATIONAL WIRE · BREAKING & IMPORTANT"}
          </span>
          <div className="np-map-title-row">
            <div>
              <h2 className="np-section-h2">
                {globalLang === "ta" ? "இந்தியா முக்கிய & பிரேக்கிங் செய்திகள்" : "India-Wide Breaking & Important"}
              </h2>
              <p className="np-section-sub">
                {globalLang === "ta"
                  ? "நாடாளுமன்றம், உச்சநீதிமன்றம், பொருளாதாரம், இஸ்ரோ மற்றும் தேசிய அவசரச் செய்திகள்"
                  : "High-impact national dispatches: Parliament, Supreme Court, RBI, ISRO & urgent alerts"}
              </p>
            </div>

            <button
              type="button"
              className="np-btn np-btn-outline"
              onClick={onOpenIndiaDesk}
            >
              <Globe size={14} strokeWidth={1.5} />
              <span>
                {globalLang === "ta"
                  ? `அனைத்து இந்தியச் செய்திகள் (${stories.length})`
                  : `ALL INDIA DISPATCHES (${stories.length})`}
              </span>
              <ArrowRight size={14} strokeWidth={1.5} />
            </button>
          </div>
        </div>

        <div className="np-grid-12 np-collapsed-grid">
          {/* Left 5-Col National Lead Dispatch */}
          <article
            className="np-col-5 np-cell-r np-india-lead is-clickable hard-shadow-hover"
            onMouseEnter={() => prefetchArticleDetail(lead)}
            onClick={() => onSelectArticle(lead)}
          >
            <div className="np-dispatch-meta-row">
              <div className="np-meta-tags mono">
                <span className="np-tag-india">INDIA</span>
                <span className="np-tag-outline">
                  {leadTexts.activeLang === "ta" ? leadCat.labelTa : leadCat.shortEn.toUpperCase()}
                </span>
                {lead.isImportant && (
                  <span className="np-red-stamp">
                    {(lead.importantReason || UI_STRINGS[leadTexts.activeLang].importantBadge).toUpperCase()}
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
                    size={13}
                    strokeWidth={1.5}
                    fill={bookmarkedIds.has(lead.id) ? "currentColor" : "none"}
                  />
                </button>
              </div>
            </div>

            {lead.imageUrl ? (
              <figure className="np-figure">
                <div className="np-photo-frame">
                  <img
                    src={lead.imageUrl}
                    alt={leadTexts.headline}
                    className="np-grayscale-img"
                    loading="lazy"
                    onError={(e) => {
                      const fig = e.currentTarget.closest("figure");
                      if (fig) (fig as HTMLElement).style.display = "none";
                    }}
                  />
                </div>
                <figcaption className="np-figcaption mono">
                  FIG. A2 — {leadTexts.activeLang === "ta" ? lead.sourceTa : lead.source} NATIONAL DESK
                </figcaption>
              </figure>
            ) : (
              <div className="np-halftone-placeholder" aria-hidden="true">
                <span className="mono">NATIONAL WIRE ARCHIVE · INDIA</span>
              </div>
            )}

            <h3 className={`np-india-lead-headline ${leadTexts.activeLang === "ta" ? "is-tamil" : ""}`}>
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

            <p className={`np-lead-body ${leadTexts.activeLang === "ta" ? "is-tamil" : ""}`}>
              {leadTexts.summary}
            </p>

            <footer className="np-dispatch-footer">
              <div className="np-byline mono">
                <span className="np-byline-src">
                  {leadTexts.activeLang === "ta" ? lead.sourceTa : lead.source}
                </span>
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
                <Eye size={13} strokeWidth={1.5} />
                <span>{t.readMore.toUpperCase()}</span>
              </button>
            </footer>
          </article>

          {/* Right 7-Col: 2-Col Subgrid of National Important Stories */}
          <div className="np-col-7 np-india-subgrid">
            {rest.map((item, idx) => {
              const texts = getTexts(item);
              const cat = CATEGORY_MAP[item.category];
              return (
                <article
                  key={item.id}
                  className="np-india-card is-clickable"
                  onMouseEnter={() => prefetchArticleDetail(item)}
                  onClick={() => onSelectArticle(item)}
                >
                  <div className="np-dispatch-meta-row">
                    <div className="np-meta-tags mono">
                      <span className="np-tag-india">IN-{String(idx + 2).padStart(2, "0")}</span>
                      <span className="np-tag-outline">
                        {texts.activeLang === "ta" ? cat.labelTa : cat.shortEn.toUpperCase()}
                      </span>
                      {item.isImportant && (
                        <span className="np-red-stamp">
                          {UI_STRINGS[texts.activeLang].importantBadge.toUpperCase()}
                        </span>
                      )}
                      {item.relatedCoverage && item.relatedCoverage.length > 0 && (
                        <span className="np-tag-outline np-wires-tag">
                          +{item.relatedCoverage.length} {texts.activeLang === "ta" ? "ஊடகம்" : "WIRES"}
                        </span>
                      )}
                    </div>

                    <div className="np-inline-actions" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="np-icon-btn mono"
                        onClick={() => toggleItemLang(item)}
                      >
                        {texts.activeLang === "en" ? "தமிழ்" : "EN"}
                      </button>
                      <button
                        type="button"
                        className={`np-icon-btn ${bookmarkedIds.has(item.id) ? "is-saved" : ""}`}
                        onClick={() => onToggleBookmark(item)}
                        aria-label={t.bookmarkSave}
                      >
                        <Bookmark
                          size={12}
                          strokeWidth={1.5}
                          fill={bookmarkedIds.has(item.id) ? "currentColor" : "none"}
                        />
                      </button>
                    </div>
                  </div>

                  <h3 className={`np-side-headline ${texts.activeLang === "ta" ? "is-tamil" : ""}`}>
                    <button
                      type="button"
                      className="np-headline-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectArticle(item);
                      }}
                    >
                      {texts.headline}
                    </button>
                  </h3>

                  <p className={`np-side-summary ${texts.activeLang === "ta" ? "is-tamil" : ""}`}>
                    {texts.summary}
                  </p>

                  <div className="np-dispatch-footer">
                    <div className="np-byline mono">
                      <span>{texts.activeLang === "ta" ? item.sourceTa : item.source}</span>
                      <span>·</span>
                      <time dateTime={item.publishedAt}>
                        {formatRelativeTime(item.publishedAt, texts.activeLang).toUpperCase()}
                      </time>
                    </div>
                    <span className="np-read-inline mono">{t.readMore.toUpperCase()} →</span>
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
