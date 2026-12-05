import {
  Bookmark,
  Briefcase,
  CloudLightning,
  Cpu,
  Eye,
  Film,
  GraduationCap,
  HeartPulse,
  Landmark,
  Languages,
  MapPin,
  ShieldAlert,
  Trophy,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { CATEGORY_MAP } from "../data/categories";
import { UI_STRINGS } from "../data/i18n";
import { prefetchArticleDetail } from "../hooks/useArticleDetail";
import type { TranslationMap } from "../hooks/useNewsFeed";
import type { CategoryId, LanguageCode, NewsArticle } from "../types/news";
import { formatExactIst, formatRelativeTime } from "../utils/formatTime";

const CARD_ICONS: Record<CategoryId, ReactNode> = {
  politics: <Landmark size={20} strokeWidth={1.5} />,
  business: <Briefcase size={20} strokeWidth={1.5} />,
  sports: <Trophy size={20} strokeWidth={1.5} />,
  entertainment: <Film size={20} strokeWidth={1.5} />,
  crime: <ShieldAlert size={20} strokeWidth={1.5} />,
  education: <GraduationCap size={20} strokeWidth={1.5} />,
  health: <HeartPulse size={20} strokeWidth={1.5} />,
  weather: <CloudLightning size={20} strokeWidth={1.5} />,
  technology: <Cpu size={20} strokeWidth={1.5} />,
  local: <MapPin size={20} strokeWidth={1.5} />,
};

interface NewsCardProps {
  article: NewsArticle;
  globalLang: LanguageCode;
  isBookmarked: boolean;
  onToggleBookmark: (article: NewsArticle) => void;
  translation?: TranslationMap[string];
  isTranslating?: boolean;
  onRequestTranslation: (article: NewsArticle, targetLang: LanguageCode) => void;
  onSelectArticle: (article: NewsArticle) => void;
}

export function NewsCard({
  article,
  globalLang,
  isBookmarked,
  onToggleBookmark,
  translation,
  isTranslating = false,
  onRequestTranslation,
  onSelectArticle,
}: NewsCardProps) {
  const [cardLangOverride, setCardLangOverride] = useState<LanguageCode | null>(null);
  const displayLang = cardLangOverride ?? globalLang;
  const t = UI_STRINGS[displayLang];
  const catMeta = CATEGORY_MAP[article.category];

  const resolvedHeadlineTa = translation?.headlineTa || article.headlineTa;
  const resolvedSummaryTa = translation?.summaryTa || article.summaryTa;
  const resolvedHeadlineEn = translation?.headlineEn || article.headline;
  const resolvedSummaryEn = translation?.summaryEn || article.summary;

  const displayHeadline =
    displayLang === "ta"
      ? resolvedHeadlineTa || article.originalHeadline
      : resolvedHeadlineEn;

  const displaySummary =
    displayLang === "ta"
      ? resolvedSummaryTa || article.summary
      : resolvedSummaryEn;

  const handleToggleCardLanguage = () => {
    const nextLang: LanguageCode = displayLang === "en" ? "ta" : "en";
    setCardLangOverride(nextLang);
    onRequestTranslation(article, nextLang);
  };

  return (
    <article
      className="np-column-card is-clickable hard-shadow-hover"
      data-lang={displayLang}
      onMouseEnter={() => prefetchArticleDetail(article)}
      onClick={() => onSelectArticle(article)}
    >
      <div className="np-dispatch-meta-row">
        <div className="np-icon-box" aria-hidden="true">
          {CARD_ICONS[article.category]}
        </div>

        <div className="np-inline-actions" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className={`np-icon-btn mono ${cardLangOverride ? "is-inverted" : ""}`}
            onClick={handleToggleCardLanguage}
            title={displayLang === "en" ? t.showTamilHeadline : t.showEnglishHeadline}
          >
            <Languages size={12} strokeWidth={1.5} />
            <span>{isTranslating ? "…" : displayLang === "en" ? "தமிழ்" : "EN"}</span>
          </button>

          <button
            type="button"
            className={`np-icon-btn ${isBookmarked ? "is-saved" : ""}`}
            onClick={() => onToggleBookmark(article)}
            aria-label={isBookmarked ? t.bookmarkSaved : t.bookmarkSave}
            aria-pressed={isBookmarked}
          >
            <Bookmark size={14} strokeWidth={1.5} fill={isBookmarked ? "currentColor" : "none"} />
          </button>
        </div>
      </div>

      <div className="np-meta-tags mono">
        {article.scope === "india" && <span className="np-tag-india">INDIA</span>}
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
          <span className="np-red-stamp">{t.importantBadge.toUpperCase()}</span>
        )}
        {article.relatedCoverage && article.relatedCoverage.length > 0 && (
          <span className="np-tag-outline np-wires-tag">
            +{article.relatedCoverage.length} {displayLang === "ta" ? "ஊடகம்" : "WIRES"}
          </span>
        )}
      </div>

      <h3 className={`np-card-headline ${displayLang === "ta" ? "is-tamil" : ""}`}>
        <button
          type="button"
          className="np-headline-btn"
          onClick={(e) => {
            e.stopPropagation();
            onSelectArticle(article);
          }}
        >
          {displayHeadline}
        </button>
      </h3>

      {article.imageUrl && (
        <div className="np-card-thumb-wrap">
          <img
            src={article.imageUrl}
            alt={displayHeadline}
            loading="lazy"
            className="np-grayscale-img"
            onLoad={(e) => {
              if (e.currentTarget.naturalWidth < 140 || e.currentTarget.naturalHeight < 80) {
                (e.currentTarget.parentElement as HTMLElement).style.display = "none";
              }
            }}
            onError={(e) => {
              (e.currentTarget.parentElement as HTMLElement).style.display = "none";
            }}
          />
        </div>
      )}

      <p className={`np-card-summary np-justified ${displayLang === "ta" ? "is-tamil" : ""}`}>
        {displaySummary}
      </p>

      <footer className="np-dispatch-footer">
        <div className="np-byline mono">
          <span className="np-byline-src">
            {displayLang === "ta" ? article.sourceTa : article.source}
          </span>
          <span>·</span>
          <time dateTime={article.publishedAt} title={formatExactIst(article.publishedAt)}>
            {formatRelativeTime(article.publishedAt, displayLang).toUpperCase()}
          </time>
        </div>

        <button
          type="button"
          className="np-link-btn mono"
          onClick={(e) => {
            e.stopPropagation();
            onSelectArticle(article);
          }}
        >
          <Eye size={13} strokeWidth={1.5} />
          <span>{t.readMore.toUpperCase()}</span>
        </button>
      </footer>
    </article>
  );
}
