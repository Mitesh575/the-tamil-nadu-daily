import { Camera } from "lucide-react";
import { useMemo, useState } from "react";
import { CATEGORY_MAP } from "../data/categories";
import { prefetchArticleDetail } from "../hooks/useArticleDetail";
import type { TranslationMap } from "../hooks/useNewsFeed";
import type { LanguageCode, NewsArticle } from "../types/news";
import { formatRelativeTime } from "../utils/formatTime";

interface PhotoJournalStripProps {
  tnArticles: NewsArticle[];
  indiaArticles: NewsArticle[];
  lang: LanguageCode;
  translations: TranslationMap;
  onSelectArticle: (article: NewsArticle) => void;
}

const SKIP_IMAGE_RX = /logo|favicon|amp-og-image|\/theme\/images\/|placeholder|sprite|\.svg(\?|$)/i;

/**
 * Curated Newsprint Visual Photojournal Desk displaying verified, uncropped
 * news photography from across Tamil Nadu and national dispatches.
 */
export function PhotoJournalStrip({
  tnArticles,
  indiaArticles,
  lang,
  translations,
  onSelectArticle,
}: PhotoJournalStripProps) {
  const [rejectedIds, setRejectedIds] = useState<Set<string>>(() => new Set());

  const photos = useMemo(() => {
    const candidates = [...tnArticles, ...indiaArticles.slice(0, 12)].filter(
      (a) =>
        Boolean(a.imageUrl) &&
        !SKIP_IMAGE_RX.test(a.imageUrl!) &&
        !rejectedIds.has(a.id)
    );

    const picked: NewsArticle[] = [];
    const seenUrls = new Set<string>();
    const sourceCount = new Map<string, number>();

    // Prefer important / multi-wire stories with diverse outlets
    const ranked = [...candidates].sort((a, b) => {
      const aScore = a.score + (a.isImportant ? 35 : 0) + (a.relatedCoverage?.length ?? 0) * 15;
      const bScore = b.score + (b.isImportant ? 35 : 0) + (b.relatedCoverage?.length ?? 0) * 15;
      return bScore - aScore;
    });

    for (const item of ranked) {
      if (picked.length >= 8) break;
      if (!item.imageUrl || seenUrls.has(item.imageUrl)) continue;
      const sc = sourceCount.get(item.source) || 0;
      if (sc >= 3) continue;
      seenUrls.add(item.imageUrl);
      sourceCount.set(item.source, sc + 1);
      picked.push(item);
    }

    return picked;
  }, [tnArticles, indiaArticles, rejectedIds]);

  if (photos.length === 0) return null;

  const markRejected = (id: string) => {
    setRejectedIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const getHeadline = (a: NewsArticle) => {
    const cached = translations[a.id];
    return lang === "ta"
      ? cached?.headlineTa || a.headlineTa || a.originalHeadline
      : cached?.headlineEn || a.headline;
  };

  return (
    <section id="photojournal" className="np-section" aria-label="Wire photojournal gallery">
      <div className="np-container">
        <div className="np-section-header">
          <span className="np-kicker mono">
            {lang === "ta"
              ? "பிரிவு P · நேரலைப் படத் தொகுப்பு"
              : "SECTION P · WIRE PHOTOJOURNAL · VISUAL DISPATCHES"}
          </span>
          <div className="np-map-title-row">
            <div>
              <h2 className="np-section-h2">
                {lang === "ta" ? "தமிழ்நாடு & தேசியப் படச் செய்திகள்" : "Press Photography Desk"}
              </h2>
              <p className="np-section-sub">
                {lang === "ta"
                  ? "சரிபார்க்கப்பட்ட நேரலைச் செய்திப் படங்கள் — எதையும் கிளிக் செய்து முழுச் செய்தியைப் படிக்கவும்"
                  : "Verified dispatches captured in print — click any photograph to read the full report"}
              </p>
            </div>
            <span className="np-count-tag mono">
              <Camera size={13} strokeWidth={1.5} />
              <span>{photos.length} PLATES</span>
            </span>
          </div>
        </div>

        <div className="np-photo-grid">
          {photos.map((item, idx) => {
            const cat = CATEGORY_MAP[item.category];
            const tagLabel =
              item.scope === "india"
                ? "INDIA"
                : item.district
                  ? (lang === "ta" && item.districtTa ? item.districtTa : item.district).toUpperCase()
                  : (lang === "ta" ? cat.labelTa : cat.shortEn).toUpperCase();

            return (
              <article
                key={item.id}
                className="np-pj-card is-clickable hard-shadow-hover"
                onMouseEnter={() => prefetchArticleDetail(item)}
                onClick={() => onSelectArticle(item)}
              >
                <div className="np-pj-frame">
                  <img
                    src={item.imageUrl}
                    alt={getHeadline(item)}
                    loading="lazy"
                    className="np-grayscale-img"
                    onLoad={(e) => {
                      if (e.currentTarget.naturalWidth < 180 || e.currentTarget.naturalHeight < 100) {
                        markRejected(item.id);
                      }
                    }}
                    onError={() => markRejected(item.id)}
                  />
                  <span className="np-pj-plate mono">
                    FIG. P{idx + 1}
                  </span>
                </div>

                <div className="np-pj-body">
                  <div className="np-pj-meta mono">
                    <span className={item.scope === "india" ? "np-tag-india" : "np-tag-outline"}>
                      {tagLabel}
                    </span>
                    {item.isImportant && (
                      <span className="np-red-dot" title="Urgent">●</span>
                    )}
                    <span className="np-pj-time">
                      {formatRelativeTime(item.publishedAt, lang).toUpperCase()}
                    </span>
                  </div>

                  <h3 className={`np-pj-headline ${lang === "ta" ? "is-tamil" : ""}`}>
                    {getHeadline(item)}
                  </h3>

                  <span className="np-pj-source mono">
                    {lang === "ta" ? item.sourceTa : item.source}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
