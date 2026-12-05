import { ArrowUpRight, Bookmark, ChevronDown, ChevronUp, Loader2, Printer, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { TranslationMap } from "../hooks/useNewsFeed";
import type { ArticleDetailResponse, LanguageCode, NewsArticle } from "../types/news";
import {
  classifyExamTopic,
  cleanStudyText,
  EXAM_TOPICS,
  type ExamTopicId,
  extractStudyFacts,
} from "../utils/examDigest";
import { formatRelativeTime } from "../utils/formatTime";

interface ExamStudySheetProps {
  articles: NewsArticle[];
  lang: LanguageCode;
  translations: TranslationMap;
  bookmarkedIds: Set<string>;
  onToggleBookmark: (article: NewsArticle) => void;
  onSelectArticle: (article: NewsArticle) => void;
}

const INITIAL_NOTES_LIMIT = 24;

export function ExamStudySheet({
  articles,
  lang,
  translations,
  bookmarkedIds,
  onToggleBookmark,
  onSelectArticle,
}: ExamStudySheetProps) {
  const [showAll, setShowAll] = useState(false);
  const [expandedFacts, setExpandedFacts] = useState<Record<string, string[]>>({});
  const [loadingFactIds, setLoadingFactIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setShowAll(false);
  }, [articles.length]);

  useEffect(() => {
    setExpandedFacts({});
  }, [lang]);

  const sortedArticles = useMemo(() => {
    return [...articles].sort((a, b) => {
      const aSummaryScore = cleanStudyText(a.fullSummary || a.summary).length > 25 ? 1 : 0;
      const bSummaryScore = cleanStudyText(b.fullSummary || b.summary).length > 25 ? 1 : 0;
      if (a.isImportant !== b.isImportant) return a.isImportant ? -1 : 1;
      if (bSummaryScore !== aSummaryScore) return bSummaryScore - aSummaryScore;
      return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
    });
  }, [articles]);

  const visibleArticles = showAll
    ? sortedArticles
    : sortedArticles.slice(0, INITIAL_NOTES_LIMIT);

  const grouped = new Map<Exclude<ExamTopicId, "all">, NewsArticle[]>();
  for (const article of visibleArticles) {
    const topic = classifyExamTopic(article);
    if (!topic) continue;
    const list = grouped.get(topic) ?? [];
    list.push(article);
    grouped.set(topic, list);
  }

  const toggleInlineFacts = async (item: NewsArticle, title: string) => {
    if (expandedFacts[item.id]) {
      setExpandedFacts((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      return;
    }

    setLoadingFactIds((prev) => ({ ...prev, [item.id]: true }));
    try {
      const res = await fetch(`/api/article?url=${encodeURIComponent(item.url)}`);
      const detail: ArticleDetailResponse | null = res.ok ? await res.json() : null;
      let paragraphs = detail?.paragraphs?.length ? detail.paragraphs : [item.fullSummary || item.summary];

      if (lang !== item.originalLanguage && paragraphs.length > 0) {
        try {
          const trRes = await fetch("/api/translate-article", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              headline: item.headline,
              paragraphs: paragraphs.slice(0, 6),
              from: item.originalLanguage,
              to: lang,
            }),
          });
          if (trRes.ok) {
            const trJson = await trRes.json();
            if (Array.isArray(trJson?.paragraphs) && trJson.paragraphs.length > 0) {
              paragraphs = trJson.paragraphs;
            }
          }
        } catch {
          // Keep original paragraphs if translation service fails
        }
      }

      const summary = extractStudyFacts(item, title, paragraphs, lang);
      const fallback = cleanStudyText(
        lang === "ta"
          ? translations[item.id]?.summaryTa || item.summaryTa || item.summary
          : translations[item.id]?.summaryEn || item.summary
      );
      const bullets =
        summary?.bullets && summary.bullets.length > 0
          ? summary.bullets
          : fallback
            ? [fallback]
            : [title];

      setExpandedFacts((prev) => ({ ...prev, [item.id]: bullets }));
    } catch {
      setExpandedFacts((prev) => ({ ...prev, [item.id]: [title] }));
    } finally {
      setLoadingFactIds((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  };

  const todayLabel = new Intl.DateTimeFormat(lang === "ta" ? "ta-IN" : "en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  if (articles.length === 0) {
    return (
      <div className="np-study-empty">
        <strong className="mono">
          {lang === "ta" ? "தேர்ந்தெடுத்த பிரிவில் குறிப்புகள் இல்லை" : "NO EXAM NOTES MATCH CURRENT FILTERS"}
        </strong>
        <p>
          {lang === "ta"
            ? "வேறு தேர்வுப் பிரிவு அல்லது வடிகட்டியைத் தேர்ந்தெடுக்கவும்."
            : "Try selecting All Exam Beats or resetting your keyword/district filter."}
        </p>
      </div>
    );
  }

  return (
    <div className="np-study-sheet" role="region" aria-label="In-App Current Affairs Study Notes">
      <div className="np-study-sheet-head">
        <div>
          <span className="np-red-stamp mono">
            {lang === "ta" ? "தினசரிப் படிப்புத் தாள்" : "DAILY STUDY SHEET"}
          </span>
          <span className="np-study-date mono">
            {todayLabel.toUpperCase()} · {visibleArticles.length} / {articles.length}{" "}
            {lang === "ta" ? "முக்கியக் குறிப்புகள்" : "HIGH-YIELD NOTES"}
          </span>
        </div>

        <button
          type="button"
          className="np-icon-btn mono"
          onClick={() => window.print()}
          title={lang === "ta" ? "அச்சிடு / PDF சேமி" : "Print or Save as PDF"}
        >
          <Printer size={13} strokeWidth={1.6} />
          <span>{lang === "ta" ? "அச்சிடு / PDF" : "PRINT / PDF"}</span>
        </button>
      </div>

      <div className="np-study-groups">
        {EXAM_TOPICS.map((meta) => {
          if (meta.id === "all") return null;
          const items = grouped.get(meta.id);
          if (!items || items.length === 0) return null;

          return (
            <section key={meta.id} className="np-study-section">
              <div className="np-study-sec-head mono">
                <h3>{lang === "ta" ? meta.labelTa : meta.labelEn.toUpperCase()}</h3>
                <span className="np-study-sec-count">{items.length}</span>
              </div>

              <ol className="np-study-list">
                {items.map((item) => {
                  const tr = translations[item.id];
                  const title =
                    lang === "ta"
                      ? tr?.headlineTa || item.headlineTa || item.headline
                      : tr?.headlineEn || item.headline;
                  const cleanSummary = cleanStudyText(
                    lang === "ta"
                      ? tr?.summaryTa || item.summaryTa || item.fullSummary || item.summary
                      : tr?.summaryEn || item.fullSummary || item.summary
                  );
                  const dist = item.district
                    ? lang === "ta" && item.districtTa
                      ? item.districtTa
                      : item.district
                    : item.scope === "india"
                      ? lang === "ta"
                        ? "தேசியம்"
                        : "National"
                      : lang === "ta"
                        ? "தமிழ்நாடு"
                        : "Tamil Nadu";
                  const isSaved = bookmarkedIds.has(item.id);
                  const facts = expandedFacts[item.id];
                  const isLoadingFacts = Boolean(loadingFactIds[item.id]);

                  return (
                    <li key={item.id} className="np-study-item">
                      <div className="np-study-item-main">
                        <div className="np-study-item-meta mono">
                          <span className="np-tag-outline">{dist.toUpperCase()}</span>
                          <span>{lang === "ta" ? item.sourceTa : item.source}</span>
                          <span>·</span>
                          <span>{formatRelativeTime(item.publishedAt, lang).toUpperCase()}</span>
                          {item.isImportant && (
                            <span className="np-red-stamp">{lang === "ta" ? "முக்கியம்" : "HIGH YIELD"}</span>
                          )}
                        </div>

                        <button
                          type="button"
                          className={`np-study-item-title ${lang === "ta" ? "is-tamil" : ""}`}
                          onClick={() => onSelectArticle(item)}
                        >
                          {title}
                        </button>

                        {cleanSummary && cleanSummary !== title && (
                          <p className={`np-study-item-summary ${lang === "ta" ? "is-tamil" : ""}`}>
                            {cleanSummary}
                          </p>
                        )}

                        {facts && facts.length > 0 && (
                          <ul className={`np-study-inline-facts ${lang === "ta" ? "is-tamil" : ""}`}>
                            {facts.map((b, i) => (
                              <li key={`${item.id}-f-${i}`}>{b}</li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="np-study-item-actions mono">
                        <button
                          type="button"
                          className={`np-icon-btn ${facts ? "is-inverted" : ""}`}
                          onClick={() => void toggleInlineFacts(item, title)}
                          disabled={isLoadingFacts}
                          title={lang === "ta" ? "3 முக்கியத் தேர்வுக் குறிப்புகளைப் பெறுக" : "Extract 3-bullet study facts inline"}
                        >
                          {isLoadingFacts ? (
                            <Loader2 size={12} className="spin-icon" />
                          ) : (
                            <Sparkles size={12} strokeWidth={1.6} />
                          )}
                          <span>{lang === "ta" ? "குறிப்புகள்" : "KEY FACTS"}</span>
                          {facts ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                        </button>

                        <button
                          type="button"
                          className={`np-icon-btn ${isSaved ? "is-saved" : ""}`}
                          onClick={() => onToggleBookmark(item)}
                          title={lang === "ta" ? "சேமி" : "Bookmark note"}
                        >
                          <Bookmark size={12} strokeWidth={1.6} fill={isSaved ? "currentColor" : "none"} />
                        </button>

                        <button
                          type="button"
                          className="np-icon-btn"
                          onClick={() => onSelectArticle(item)}
                          title={lang === "ta" ? "முழுக் கட்டுரை" : "Read full dispatch"}
                        >
                          <span>{lang === "ta" ? "முழுச் செய்தி" : "READ"}</span>
                          <ArrowUpRight size={12} strokeWidth={1.6} />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </div>

      {sortedArticles.length > INITIAL_NOTES_LIMIT && (
        <div className="np-study-more mono">
          <button
            type="button"
            className="np-btn np-btn-outline np-btn-sm"
            onClick={() => setShowAll((prev) => !prev)}
          >
            {showAll
              ? lang === "ta"
                ? `முதல் ${INITIAL_NOTES_LIMIT} குறிப்புகள் மட்டும் காட்டு`
                : `SHOW TOP ${INITIAL_NOTES_LIMIT} ONLY`
              : lang === "ta"
                ? `அனைத்து ${sortedArticles.length} குறிப்புகளையும் காட்டு`
                : `SHOW ALL ${sortedArticles.length} EXAM NOTES`}
          </button>
        </div>
      )}
    </div>
  );
}
