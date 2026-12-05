import { BookOpenCheck, Check, Copy, Download, FileText, Table } from "lucide-react";
import { useState } from "react";
import type { TranslationMap } from "../hooks/useNewsFeed";
import type { LanguageCode, NewsArticle } from "../types/news";
import {
  buildExamStudyPackMarkdown,
  classifyExamTopic,
  EXAM_TOPICS,
  type ExamTopicId,
} from "../utils/examDigest";

export type ExamViewMode = "notes" | "ledger";

interface ExamDigestBarProps {
  articles: NewsArticle[];
  allExamPool: NewsArticle[];
  lang: LanguageCode;
  activeTopic: ExamTopicId;
  onSelectTopic: (topic: ExamTopicId) => void;
  examViewMode: ExamViewMode;
  onChangeExamViewMode: (mode: ExamViewMode) => void;
  translations: TranslationMap;
}

export function ExamDigestBar({
  articles,
  allExamPool,
  lang,
  activeTopic,
  onSelectTopic,
  examViewMode,
  onChangeExamViewMode,
  translations,
}: ExamDigestBarProps) {
  const [copied, setCopied] = useState(false);

  const topicCounts: Record<ExamTopicId, number> = {
    all: allExamPool.length,
    polity: 0,
    schemes: 0,
    judiciary: 0,
    economy: 0,
    science: 0,
    tn_affairs: 0,
  };
  for (const item of allExamPool) {
    const t = classifyExamTopic(item);
    if (t) topicCounts[t] += 1;
  }

  const handleCopyMarkdown = async () => {
    const md = buildExamStudyPackMarkdown(articles, lang, translations);
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      handleDownloadMarkdown();
    }
  };

  const handleDownloadMarkdown = () => {
    const md = buildExamStudyPackMarkdown(articles, lang, translations);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const isoDate = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `tn-daily-exam-digest-${lang}-${isoDate}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="np-exam-bar" role="region" aria-label="TNPSC Current Affairs Study Tools">
      <div className="np-exam-bar-top">
        <div className="np-exam-bar-title">
          <BookOpenCheck size={16} strokeWidth={1.75} />
          <div>
            <strong className="mono">
              {lang === "ta"
                ? "TNPSC / UPSC நடப்பு நிகழ்வுகள் தொகுப்பு"
                : "TNPSC / UPSC CURRENT AFFAIRS DIGEST"}
            </strong>
            <p>
              {lang === "ta"
                ? "அரசுத் திட்டங்கள், நீதிமன்றத் தீர்ப்புகள், பொருளாதாரம் & இஸ்ரோ செய்திகள் மட்டும் (சினிமா/கிசுகிசு நீக்கப்பட்டது)"
                : "Filtered for Schemes, Judiciary, Polity, Economy, ISRO & TN Infrastructure — zero entertainment noise."}
            </p>
          </div>
        </div>

        <div className="np-exam-bar-actions mono">
          <div className="np-view-switch" role="group" aria-label="Study view switcher">
            <button
              type="button"
              className={`np-switch-btn ${examViewMode === "notes" ? "is-active" : ""}`}
              onClick={() => onChangeExamViewMode("notes")}
            >
              <FileText size={13} strokeWidth={1.6} />
              <span>{lang === "ta" ? "படிப்புத் தாள்" : "STUDY SHEET"}</span>
            </button>
            <button
              type="button"
              className={`np-switch-btn ${examViewMode === "ledger" ? "is-active" : ""}`}
              onClick={() => onChangeExamViewMode("ledger")}
            >
              <Table size={13} strokeWidth={1.6} />
              <span>{lang === "ta" ? "செய்திப் பட்டியல்" : "DISPATCH LIST"}</span>
            </button>
          </div>

          <button
            type="button"
            className={`np-btn np-btn-outline np-btn-sm ${copied ? "is-inverted" : ""}`}
            onClick={() => void handleCopyMarkdown()}
            disabled={articles.length === 0}
          >
            {copied ? <Check size={13} strokeWidth={2} /> : <Copy size={13} strokeWidth={1.75} />}
            <span>
              {copied
                ? lang === "ta"
                  ? "நகலெடுக்கப்பட்டது!"
                  : "COPIED!"
                : lang === "ta"
                  ? "குறிப்பு நகலெடு"
                  : "COPY NOTES"}
            </span>
          </button>

          <button
            type="button"
            className="np-btn np-btn-primary np-btn-sm"
            onClick={handleDownloadMarkdown}
            disabled={articles.length === 0}
          >
            <Download size={13} strokeWidth={1.75} />
            <span>{lang === "ta" ? ".MD பதிவிறக்கு" : "EXPORT .MD"}</span>
          </button>
        </div>
      </div>

      <div className="np-exam-topics mono" role="tablist" aria-label="Exam syllabus filters">
        {EXAM_TOPICS.map((topic) => (
          <button
            key={topic.id}
            type="button"
            role="tab"
            aria-selected={activeTopic === topic.id}
            className={`np-exam-topic-pill ${activeTopic === topic.id ? "is-active" : ""}`}
            onClick={() => onSelectTopic(topic.id)}
          >
            <span>{lang === "ta" ? topic.labelTa : topic.labelEn.toUpperCase()}</span>
            <span className="np-exam-topic-count">{topicCounts[topic.id]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
