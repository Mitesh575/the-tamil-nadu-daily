import { ArrowRight, MapPin, PinOff } from "lucide-react";
import { TN_DISTRICTS_GEO } from "../data/districts";
import { prefetchArticleDetail } from "../hooks/useArticleDetail";
import type { TranslationMap } from "../hooks/useNewsFeed";
import type { LanguageCode, NewsArticle } from "../types/news";
import { formatRelativeTime } from "../utils/formatTime";

interface HomeDistrictStripProps {
  homeDistrict: string;
  articles: NewsArticle[];
  lang: LanguageCode;
  translations: TranslationMap;
  onSelectArticle: (article: NewsArticle) => void;
  onFilterHomeDistrict: () => void;
  onUnpinHomeDistrict: () => void;
}

/**
 * Personalized "My Home District Edition" shelf pinned on the front page
 * whenever the reader sets a home district from the 38-district atlas.
 */
export function HomeDistrictStrip({
  homeDistrict,
  articles,
  lang,
  translations,
  onSelectArticle,
  onFilterHomeDistrict,
  onUnpinHomeDistrict,
}: HomeDistrictStripProps) {
  if (!homeDistrict) return null;

  const districtMeta = TN_DISTRICTS_GEO.find((d) => d.en === homeDistrict);
  const localStories = articles.filter((a) => a.district === homeDistrict);
  const topLocal = localStories.slice(0, 3);

  const getHeadline = (a: NewsArticle) => {
    const cached = translations[a.id];
    return lang === "ta"
      ? cached?.headlineTa || a.headlineTa || a.originalHeadline
      : cached?.headlineEn || a.headline;
  };

  return (
    <section className="np-home-strip" aria-label="My Home District Edition">
      <div className="np-container">
        <div className="np-home-box">
          <div className="np-home-head mono">
            <div className="np-home-title-group">
              <span className="np-red-stamp">
                {lang === "ta" ? "என் மாவட்டப் பதிப்பு" : "MY DISTRICT EDITION"}
              </span>
              <span className="np-home-name">
                <MapPin size={12} strokeWidth={1.75} />
                <strong>
                  {lang === "ta" && districtMeta
                    ? `${districtMeta.ta} (${districtMeta.region})`
                    : `${homeDistrict.toUpperCase()} (${districtMeta?.region.toUpperCase() || "TN"})`}
                </strong>
              </span>
              <span className="np-home-count">
                · {localStories.length} {lang === "ta" ? "செய்திகள் இன்று" : "DISPATCHES TODAY"}
              </span>
            </div>

            <div className="np-home-actions">
              <button
                type="button"
                className="np-icon-btn mono"
                onClick={onFilterHomeDistrict}
              >
                <span>{lang === "ta" ? "அட்டவணையில் காட்டு" : "FILTER LEDGER"}</span>
                <ArrowRight size={11} strokeWidth={1.5} />
              </button>
              <button
                type="button"
                className="np-icon-btn mono"
                onClick={onUnpinHomeDistrict}
                title={lang === "ta" ? "மாவட்டப் பதிப்பை நீக்கு" : "Unpin home district"}
              >
                <PinOff size={11} strokeWidth={1.5} />
                <span>{lang === "ta" ? "நீக்கு" : "UNPIN"}</span>
              </button>
            </div>
          </div>

          {topLocal.length > 0 ? (
            <div className="np-home-cards">
              {topLocal.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="np-home-card"
                  onMouseEnter={() => prefetchArticleDetail(item)}
                  onClick={() => onSelectArticle(item)}
                >
                  <div className="np-home-card-meta mono">
                    <span>{lang === "ta" ? item.sourceTa : item.source}</span>
                    <span>·</span>
                    <span>{formatRelativeTime(item.publishedAt, lang).toUpperCase()}</span>
                    {item.isImportant && <span className="np-red-dot">●</span>}
                  </div>
                  <p className={`np-home-card-title ${lang === "ta" ? "is-tamil" : ""}`}>
                    {getHeadline(item)}
                  </p>
                </button>
              ))}
            </div>
          ) : (
            <div className="np-home-empty mono">
              {lang === "ta"
                ? `${districtMeta?.ta || homeDistrict} மாவட்டத்திற்கான புதிய செய்திகள் இன்னும் வரவில்லை — அடுத்த 15 நிமிடப் புதுப்பிப்பில் சரிபார்க்கப்படும்.`
                : `No dispatches explicitly filed under ${homeDistrict} yet in the current window — checked every 15 minutes.`}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
