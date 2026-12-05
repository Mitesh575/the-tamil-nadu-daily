import type { TranslationMap } from "../hooks/useNewsFeed";
import type { LanguageCode, NewsArticle } from "../types/news";

interface LiveTickerProps {
  stories: NewsArticle[];
  lang: LanguageCode;
  translations: TranslationMap;
  onSelectArticle: (article: NewsArticle) => void;
}

const SOURCE_MARQUEE = [
  "THE HINDU TAMIL NADU",
  "DINAMALAR",
  "DINAMANI",
  "TIMES OF INDIA CHENNAI",
  "NEWS18 TAMIL NADU",
  "ONEINDIA TAMIL",
  "DT NEXT",
  "HINDU TAMIL THISAI",
];

/**
 * Ink-black stock/breaking news crawl with #CC0000 red accent badge.
 */
export function LiveTicker({ stories, lang, translations, onSelectArticle }: LiveTickerProps) {
  const tickerItems = stories.slice(0, 10);

  const getHeadline = (item: NewsArticle) => {
    const cached = translations[item.id];
    return lang === "ta"
      ? cached?.headlineTa || item.headlineTa || item.originalHeadline
      : cached?.headlineEn || item.headline;
  };

  return (
    <div className="np-ticker-bar" role="region" aria-label="Breaking news crawl">
      <div className="np-ticker-badge mono">
        <span>{lang === "ta" ? "அவசரச் செய்தி" : "BREAKING WIRE"}</span>
      </div>

      <div className="np-ticker-viewport">
        <div className="np-ticker-track">
          {[0, 1].map((dup) => (
            <div key={dup} className="np-ticker-group">
              {tickerItems.length > 0
                ? tickerItems.map((item) => (
                    <button
                      type="button"
                      key={`${dup}-${item.id}`}
                      className="np-ticker-item"
                      onClick={() => onSelectArticle(item)}
                    >
                      {item.scope === "india" && (
                        <span className="np-ticker-scope mono">
                          {lang === "ta" ? "இந்தியா" : "INDIA"}
                        </span>
                      )}
                      <span className="np-ticker-source mono">
                        {lang === "ta" ? item.sourceTa : item.source}
                      </span>
                      <span className="np-ticker-headline">{getHeadline(item)}</span>
                      <span className="np-ticker-sep" aria-hidden="true">◆</span>
                    </button>
                  ))
                : SOURCE_MARQUEE.map((src) => (
                    <span key={`${dup}-${src}`} className="np-ticker-brand mono">
                      {src}
                    </span>
                  ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
