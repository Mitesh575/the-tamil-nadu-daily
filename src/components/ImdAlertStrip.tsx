import { CloudLightning, ExternalLink, MapPin } from "lucide-react";
import { prefetchArticleDetail } from "../hooks/useArticleDetail";
import type { TranslationMap } from "../hooks/useNewsFeed";
import type { LanguageCode, NewsArticle } from "../types/news";
import { formatRelativeTime } from "../utils/formatTime";

interface ImdAlertStripProps {
  articles: NewsArticle[];
  lang: LanguageCode;
  translations: TranslationMap;
  onSelectArticle: (article: NewsArticle) => void;
  onOpenWeatherDesk: () => void;
}

/**
 * Newsprint Front-Page Weather & Disaster Alert Strip surfacing live IMD/RMC Chennai
 * warnings, rain alerts, and affected districts.
 */
export function ImdAlertStrip({
  articles,
  lang,
  translations,
  onSelectArticle,
  onOpenWeatherDesk,
}: ImdAlertStripProps) {
  const weatherAlerts = articles
    .filter(
      (a) =>
        a.category === "weather" &&
        /(rain|monsoon|cyclone|imd|rmc|weather|flood|alert|reservoir|dam|thunder|மழை|புயல்|வானிலை|வெள்ளம்|அணை|எச்சரிக்கை)/i.test(
          a.headline + " " + (a.headlineTa || "")
        )
    )
    .sort((a, b) => Number(b.isImportant) - Number(a.isImportant) || b.score - a.score)
    .slice(0, 3);

  if (weatherAlerts.length === 0) return null;

  const affectedDistricts = Array.from(
    new Set(
      articles
        .filter((a) => a.category === "weather" && a.district)
        .map((a) => (lang === "ta" && a.districtTa ? a.districtTa : a.district!))
    )
  ).slice(0, 6);

  const getHeadline = (a: NewsArticle) => {
    const cached = translations[a.id];
    return lang === "ta"
      ? cached?.headlineTa || a.headlineTa || a.originalHeadline
      : cached?.headlineEn || a.headline;
  };

  return (
    <section className="np-imd-strip" aria-label="IMD and Disaster Weather Bulletin">
      <div className="np-container">
        <div className="np-imd-box">
          <div className="np-imd-head">
            <div className="np-imd-title-group mono">
              <span className="np-red-stamp">
                <CloudLightning size={11} strokeWidth={2} />
                <span>{lang === "ta" ? "IMD வானிலை எச்சரிக்கை" : "IMD / MONSOON BULLETIN"}</span>
              </span>
              {affectedDistricts.length > 0 && (
                <span className="np-imd-districts">
                  <MapPin size={11} strokeWidth={1.5} />
                  <span>{affectedDistricts.join(" · ")}</span>
                </span>
              )}
            </div>

            <button
              type="button"
              className="np-link-btn mono"
              onClick={onOpenWeatherDesk}
            >
              <span>{lang === "ta" ? "வானிலை பிரிவுக்குச் செல்" : "ALL WEATHER ALERTS"}</span>
              <ExternalLink size={12} strokeWidth={1.5} />
            </button>
          </div>

          <div className="np-imd-grid">
            {weatherAlerts.map((alert) => (
              <button
                key={alert.id}
                type="button"
                className="np-imd-item"
                onMouseEnter={() => prefetchArticleDetail(alert)}
                onClick={() => onSelectArticle(alert)}
              >
                <div className="np-imd-item-top mono">
                  <span>{lang === "ta" ? alert.sourceTa : alert.source}</span>
                  <span>·</span>
                  <span>{formatRelativeTime(alert.publishedAt, lang).toUpperCase()}</span>
                </div>
                <strong className={`np-imd-headline ${lang === "ta" ? "is-tamil" : ""}`}>
                  {getHeadline(alert)}
                </strong>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
