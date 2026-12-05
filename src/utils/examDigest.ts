import type { TranslationMap } from "../hooks/useNewsFeed";
import type { LanguageCode, NewsArticle } from "../types/news";

export type ExamTopicId =
  | "all"
  | "polity"
  | "schemes"
  | "judiciary"
  | "economy"
  | "science"
  | "tn_affairs";

export interface ExamTopicMeta {
  id: ExamTopicId;
  labelEn: string;
  labelTa: string;
}

export const EXAM_TOPICS: ExamTopicMeta[] = [
  { id: "all", labelEn: "All Exam Beats", labelTa: "அனைத்துத் தேர்வுப் பிரிவுகள்" },
  { id: "polity", labelEn: "Polity & Governance", labelTa: "அரசியலமைப்பு & ஆட்சி" },
  { id: "schemes", labelEn: "Schemes & Welfare", labelTa: "திட்டங்கள் & நலன்" },
  { id: "judiciary", labelEn: "Judiciary & Law", labelTa: "நீதிமன்றத் தீர்ப்புகள்" },
  { id: "economy", labelEn: "Economy & RBI", labelTa: "பொருளாதாரம் & நிதி" },
  { id: "science", labelEn: "Science, ISRO & Env", labelTa: "அறிவியல் & சுற்றுச்சூழல்" },
  { id: "tn_affairs", labelEn: "TN Affairs & Infra", labelTa: "தமிழ்நாடு & கட்டமைப்பு" },
];

const EXCLUDE_NOISE_REGEX =
  /\b(box office|trailer|teaser|ott release|biggboss|bigg boss|actress|actor|celebrity|horoscope|astrology|zodiac|rasipalan|viral video|cricket score|ipl auction|fantasy xi|dream11|sensex slips|today headlines|top headlines|live updates|sollathigaram|sollatheengamma|murder|stabbed|arrested for|gold snatching|lottery)\b|தலைப்புச் செய்திகள்|ராசிபலன்|இரவு \d+ மணி|காலை \d+ மணி|மதியம் \d+ மணி|சொல்லதிகாரம்|கொலை|கைது|நகை பறிப்பு/i;

const JUDICIARY_REGEX =
  /\b(supreme court|high court|madras high court|bench|verdict|petition|constitution|writ|pil|tribunal|chief justice|hc directs|sc directs|statute|ordinance|law commission)\b|உயர்நீதிமன்றம்|உச்சநீதிமன்றம்|தீர்ப்பு|அரசியலமைப்பு/i;

const SCHEMES_REGEX =
  /\b(scheme|yojana|subsidy|pension|magalir urimai|pudhumai penn|naan mudhalvan|breakfast scheme|welfare|grant|scholar|cm announces|inaugurates|laid foundation|tnpsc|recruitment|upsc|government order|go released)\b|திட்டம்|மகளிர் உரிமை|புதுமைப் பெண்|நான் முதல்வன்|உதவித்தொகை|அரசாணை|டிஎன்பிஎஸ்சி/i;

const SCIENCE_ENV_REGEX =
  /\b(isro|satellite|rocket|space mission|climate|cyclone|monsoon|reservoir|mettur|dam|conservation|biodiversity|wildlife|sanctuary|tiger reserve|mangrove|solar|renewable|green hydrogen|semiconductor|ai mission|iit madras)\b|இஸ்ரோ|செயற்கைக்கோள்|புயல்|அணை|மேட்டூர்|வனவிலங்கு|சூரிய|அறிவியல்|ஐஐடி/i;

const ECONOMY_REGEX =
  /\b(rbi|repo rate|gdp|inflation|budget|fiscal|gst|export|fdi|investment|mou signed|msme|sipcot|ev plant|manufacturing|industrial corridor|world bank|adb|niti aayog)\b|பட்ஜெட்|ஜிஎஸ்டி|முதலீடு|பொருளாதாரம்|ரிசர்வ் வங்கி|சிப்காட்/i;

const POLITY_REGEX =
  /\b(parliament|lok sabha|rajya sabha|assembly|bill passed|delimitation|election commission|voter roll|governor|cabinet|ministry|policy|amendment|census|finance commission|local body)\b|நாடாளுமன்றம்|மக்களவை|மாநிலங்களவை|சட்டப்பேரவை|மசோதா|ஆளுநர்|அமைச்சரவை|தேர்தல் ஆணையம்|வாக்காளர் பட்டியல்|மக்கள் தொகை/i;

const TN_INFRA_REGEX =
  /\b(chennai metro|cmrl|parandur|vande bharat|desalination|keeladi|excavation|asi|unesco|padma|nirf|medical college|renewable corridor|port trust|state award)\b|மெட்ரோ|பரந்தூர்|கீழடி|அகழாய்வு|யுனெஸ்கோ|விருது|பூங்கா/i;

export function cleanStudyText(raw?: string): string {
  if (!raw) return "";
  const cleaned = raw
    .replace(/^Copied\s+Follow Us\s+/i, "")
    .replace(/-{3,}/g, " · ")
    .replace(/\s+/g, " ")
    .trim();

  // Filter out empty synthetic RSS placeholder descriptions
  if (
    /^(?:Latest|Breaking)\s+.+\s+dispatch\s+from\s+.+\s+covering/i.test(cleaned) ||
    /^(?:Read\s+the\s+full\s+story|Click\s+to\s+read)/i.test(cleaned)
  ) {
    return "";
  }
  return cleaned;
}

export function classifyExamTopic(article: NewsArticle): Exclude<ExamTopicId, "all"> | null {
  const blob = `${article.headline} ${article.headlineTa || ""} ${article.summary} ${article.summaryTa || ""}`;

  if (
    article.category === "entertainment" ||
    article.category === "crime" ||
    article.category === "sports" ||
    EXCLUDE_NOISE_REGEX.test(blob)
  ) {
    return null;
  }

  if (JUDICIARY_REGEX.test(blob)) return "judiciary";
  if (SCHEMES_REGEX.test(blob)) return "schemes";
  if (SCIENCE_ENV_REGEX.test(blob)) return "science";
  if (ECONOMY_REGEX.test(blob)) return "economy";
  if (POLITY_REGEX.test(blob)) return "polity";
  if (TN_INFRA_REGEX.test(blob)) return "tn_affairs";

  if (article.isImportant && (article.category === "education" || article.category === "health")) {
    return "schemes";
  }
  if (article.isImportant && article.category === "weather") {
    return "science";
  }

  return null;
}

export function isExamRelevantArticle(article: NewsArticle): boolean {
  return classifyExamTopic(article) !== null;
}

export function getExamTopicMeta(
  topicId: Exclude<ExamTopicId, "all">
): ExamTopicMeta {
  return EXAM_TOPICS.find((t) => t.id === topicId) || EXAM_TOPICS[1];
}

export interface StudyFactSummary {
  topic: ExamTopicMeta;
  bullets: string[];
  markdownNote: string;
}

export function extractStudyFacts(
  article: NewsArticle,
  headline: string,
  paragraphs: string[],
  lang: LanguageCode
): StudyFactSummary | null {
  const topicId = classifyExamTopic(article);
  if (!topicId) return null;

  const topic = getExamTopicMeta(topicId);
  const fullText = [headline, ...paragraphs]
    .map((p) => cleanStudyText(p))
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

  const candidates = fullText
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 28 && s.length <= 240);

  const scored = candidates.map((sentence, idx) => {
    let score = idx === 0 ? 3 : 0;
    if (/\d+/.test(sentence)) score += 3;
    if (/(₹|%|crore|lakh|billion|million|district|court|ministry|bill|scheme|committee|isro|rbi|கோடி|லட்சம்|சதவீதம்)/i.test(sentence)) {
      score += 4;
    }
    if (/^(copied|follow us|read more|watch)/i.test(sentence)) score -= 10;
    return { sentence, score, idx };
  });

  scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
  const picked: string[] = [];
  for (const entry of scored) {
    if (picked.length >= 3) break;
    if (entry.score < 0) continue;
    const clean = cleanStudyText(entry.sentence);
    if (clean && !picked.some((existing) => existing.toLowerCase() === clean.toLowerCase())) {
      picked.push(clean);
    }
  }

  if (picked.length === 0 && headline) {
    picked.push(headline);
  }

  const dateStr = new Date(article.publishedAt).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const label = lang === "ta" ? topic.labelTa : topic.labelEn;
  const location = article.district
    ? lang === "ta" && article.districtTa
      ? article.districtTa
      : article.district
    : article.scope === "india"
      ? lang === "ta"
        ? "இந்தியா / தேசியம்"
        : "India / National"
      : lang === "ta"
        ? "தமிழ்நாடு"
        : "Tamil Nadu";

  const markdownNote = [
    `### [${label}] ${headline}`,
    `- **Date:** ${dateStr} | **Focus:** ${location} | **Source:** ${article.source}`,
    ...picked.map((b) => `- ${b}`),
    `- **Reference:** ${article.url}`,
  ].join("\n");

  return { topic, bullets: picked, markdownNote };
}

export function buildExamStudyPackMarkdown(
  articles: NewsArticle[],
  lang: LanguageCode,
  translations: TranslationMap
): string {
  const today = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "full",
  }).format(new Date());

  const grouped = new Map<Exclude<ExamTopicId, "all">, NewsArticle[]>();
  for (const article of articles) {
    const topic = classifyExamTopic(article);
    if (!topic) continue;
    const arr = grouped.get(topic) ?? [];
    arr.push(article);
    grouped.set(topic, arr);
  }

  const lines: string[] = [
    `# The Tamil Nadu Daily — TNPSC / Current Affairs Study Digest`,
    `**Edition Date:** ${today}`,
    `**Language:** ${lang === "ta" ? "Tamil (தமிழ்)" : "English"} | **Curated Notes:** ${articles.length}`,
    "",
  ];

  for (const meta of EXAM_TOPICS) {
    if (meta.id === "all") continue;
    const list = grouped.get(meta.id);
    if (!list || list.length === 0) continue;

    lines.push(`## ${lang === "ta" ? meta.labelTa : meta.labelEn} (${list.length})`);
    lines.push("");

    for (const item of list) {
      const tr = translations[item.id];
      const title =
        lang === "ta"
          ? tr?.headlineTa || item.headlineTa || item.headline
          : tr?.headlineEn || item.headline;
      const summary = cleanStudyText(
        lang === "ta"
          ? tr?.summaryTa || item.summaryTa || item.fullSummary || item.summary
          : tr?.summaryEn || item.fullSummary || item.summary
      );
      const dist = item.district
        ? lang === "ta" && item.districtTa
          ? item.districtTa
          : item.district
        : item.scope === "india"
          ? "National"
          : "Tamil Nadu";

      lines.push(`- **${title}** *(${item.source} · ${dist})*`);
      if (summary && summary !== title) {
        lines.push(`  - ${summary}`);
      }
      lines.push(`  - Source: ${item.url}`);
    }
    lines.push("");
  }

  return lines.join("\n");
}
