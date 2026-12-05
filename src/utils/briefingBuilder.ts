import type { TranslationMap } from "../hooks/useNewsFeed";
import type { AlmanacCity, LanguageCode, NewsArticle } from "../types/news";

export interface BriefingTrack {
  id: string;
  tag: string;
  headline: string;
  spokenText: string;
  article?: NewsArticle;
}

function normalizeTrackSpeech(raw: string, lang: LanguageCode): string {
  let text = raw
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\|+/g, ", ")
    .replace(/\s*—\s*/g, ", ")
    .replace(/°C/gi, lang === "ta" ? " டிகிரி செல்சியஸ்" : " degrees Celsius")
    .replace(/₹\s?([\d,]+(?:\.\d+)?)/g, lang === "ta" ? "$1 ரூபாய்" : "$1 rupees")
    .replace(/([\d.]+)\s?%/g, lang === "ta" ? "$1 சதவீதம்" : "$1 percent")
    .replace(/\s+/g, " ")
    .trim();

  if (lang === "en") {
    text = text
      .replace(/\bT\.N\.\b/g, "Tamil Nadu")
      .replace(/\bTN\b/g, "Tamil Nadu")
      .replace(/\bCM\b/g, "Chief Minister")
      .replace(/\bPM\b/g, "Prime Minister")
      .replace(/\bSC\b/g, "Supreme Court")
      .replace(/\bHC\b/g, "High Court")
      .replace(/\bIMD\b/g, "India Meteorological Department");
  } else {
    text = text
      .replace(/\bT\.N\.\b/g, "தமிழ்நாடு")
      .replace(/\bTN\b/g, "தமிழ்நாடு")
      .replace(/\bCM\b/g, "முதலமைச்சர்")
      .replace(/\bPM\b/g, "பிரதமர்");
  }

  return text;
}

function getHeadlineAndLead(
  article: NewsArticle,
  lang: LanguageCode,
  translations: TranslationMap
): { headline: string; lead: string } {
  const tr = translations[article.id];
  const headline =
    lang === "ta"
      ? tr?.headlineTa || article.headlineTa || article.headline
      : tr?.headlineEn || article.headline;

  const rawLead =
    lang === "ta"
      ? tr?.summaryTa || article.summaryTa || article.fullSummary || article.summary
      : tr?.summaryEn || article.fullSummary || article.summary;

  const firstSentence = rawLead
    .split(/(?<=[.!?।])\s+/)[0]
    ?.trim()
    .slice(0, 220);

  return {
    headline,
    lead: firstSentence && firstSentence !== headline ? firstSentence : "",
  };
}

export function buildDailyBriefingQueue(params: {
  lang: LanguageCode;
  topHeadlines: NewsArticle[];
  allArticles: NewsArticle[];
  homeDistrict?: string;
  almanacCities: AlmanacCity[];
  translations: TranslationMap;
}): BriefingTrack[] {
  const { lang, topHeadlines, allArticles, homeDistrict, almanacCities, translations } = params;
  const tracks: BriefingTrack[] = [];
  const usedIds = new Set<string>();

  // Track 0: Quick Tamil Nadu Weather & Almanac opener
  if (almanacCities.length > 0) {
    const rainCities = almanacCities.filter((c) => c.isRain);
    const citySnippets = almanacCities.slice(0, 3).map((c) =>
      lang === "ta"
        ? `${c.cityTa} ${c.tempC} டிகிரி செல்சியஸ் (${c.conditionTa})`
        : `${c.cityEn} is ${c.tempC} degrees Celsius with ${c.conditionEn.toLowerCase()}`
    );

    const weatherLine =
      lang === "ta"
        ? `வணக்கம். தமிழ்நாடு டெய்லி காலை ஒலிச் செய்திகளுக்கு வரவேற்கிறோம். வானிலை நிலவரம்: ${citySnippets.join(", ")}.${
            rainCities.length > 0
              ? ` ${rainCities.map((c) => c.cityTa).join(", ")} பகுதிகளில் மழை வாய்ப்பு உள்ளது.`
              : ""
          }`
        : `Welcome to The Tamil Nadu Daily two-minute audio briefing. First, Tamil Nadu weather: ${citySnippets.join("; ")}.${
            rainCities.length > 0
              ? ` Rain watch is active in ${rainCities.map((c) => c.cityEn).join(" and ")}.`
              : ""
          }`;

    tracks.push({
      id: "briefing-weather",
      tag: lang === "ta" ? "வானிலை அறிக்கை" : "WEATHER DESK",
      headline:
        lang === "ta"
          ? `தமிழ்நாடு 5-நகர வானிலை சுருக்கம் (${almanacCities[0]?.cityTa}: ${almanacCities[0]?.tempC}°C)`
          : `TN 5-Hub Weather Snapshot (${almanacCities[0]?.cityEn}: ${almanacCities[0]?.tempC}°C)`,
      spokenText: normalizeTrackSpeech(weatherLine, lang),
    });
  }

  // Track 1-2: Pinned Home District updates (if set)
  if (homeDistrict) {
    const districtStories = allArticles
      .filter((a) => a.district === homeDistrict)
      .slice(0, 2);

    for (const story of districtStories) {
      usedIds.add(story.id);
      const { headline, lead } = getHeadlineAndLead(story, lang, translations);
      const text =
        lang === "ta"
          ? `${story.districtTa || homeDistrict} மாவட்டச் செய்தி: ${headline}. ${lead}`
          : `From ${homeDistrict} district desk: ${headline}. ${lead}`;

      tracks.push({
        id: story.id,
        tag: (lang === "ta" ? story.districtTa || homeDistrict : homeDistrict).toUpperCase(),
        headline,
        spokenText: normalizeTrackSpeech(text, lang),
        article: story,
      });
    }
  }

  // Remaining Tracks: Top 5 Front Page / urgent TN headlines
  const leadPool = topHeadlines.length > 0 ? topHeadlines : allArticles;
  for (const story of leadPool) {
    if (tracks.length >= 7) break;
    if (usedIds.has(story.id)) continue;
    usedIds.add(story.id);

    const { headline, lead } = getHeadlineAndLead(story, lang, translations);
    const sourceName = lang === "ta" ? story.sourceTa : story.source;
    const text =
      lang === "ta"
        ? `${sourceName} செய்தி: ${headline}. ${lead}`
        : `Reported by ${sourceName}: ${headline}. ${lead}`;

    tracks.push({
      id: story.id,
      tag: lang === "ta" ? "முதல் பக்கம்" : "FRONT PAGE",
      headline,
      spokenText: normalizeTrackSpeech(text, lang),
      article: story,
    });
  }

  return tracks;
}
