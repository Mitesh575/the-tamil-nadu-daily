import {
  Bookmark,
  BookOpenCheck,
  Briefcase,
  CloudLightning,
  Cpu,
  Film,
  Globe,
  GraduationCap,
  HeartPulse,
  Landmark,
  Layers,
  MapPin,
  ShieldAlert,
  Trophy,
} from "lucide-react";
import type { ReactNode } from "react";
import { CATEGORIES } from "../data/categories";
import { UI_STRINGS } from "../data/i18n";
import type { CategoryId, LanguageCode, NavSectionId } from "../types/news";

interface CategoryNavProps {
  lang: LanguageCode;
  activeSection: NavSectionId;
  onSelectSection: (section: NavSectionId) => void;
  counts: Record<CategoryId, number>;
  totalCount: number;
  indiaCount: number;
  examCount: number;
  savedCount: number;
}

const CATEGORY_ICONS: Record<CategoryId, ReactNode> = {
  politics: <Landmark size={15} strokeWidth={1.5} />,
  business: <Briefcase size={15} strokeWidth={1.5} />,
  sports: <Trophy size={15} strokeWidth={1.5} />,
  entertainment: <Film size={15} strokeWidth={1.5} />,
  crime: <ShieldAlert size={15} strokeWidth={1.5} />,
  education: <GraduationCap size={15} strokeWidth={1.5} />,
  health: <HeartPulse size={15} strokeWidth={1.5} />,
  weather: <CloudLightning size={15} strokeWidth={1.5} />,
  technology: <Cpu size={15} strokeWidth={1.5} />,
  local: <MapPin size={15} strokeWidth={1.5} />,
};

export function CategoryNav({
  lang,
  activeSection,
  onSelectSection,
  counts,
  totalCount,
  indiaCount,
  examCount,
  savedCount,
}: CategoryNavProps) {
  const t = UI_STRINGS[lang];

  return (
    <>
      {/* Mobile / Tablet horizontal collapsed tab strip */}
      <nav className="np-mobile-tabs" aria-label="News categories">
        <button
          type="button"
          className={`np-tab-btn mono ${activeSection === "all" ? "is-active" : ""}`}
          onClick={() => onSelectSection("all")}
        >
          <Layers size={14} strokeWidth={1.5} />
          <span>{t.allNews.toUpperCase()}</span>
          <span className="np-tab-count">[{totalCount}]</span>
        </button>

        <button
          type="button"
          className={`np-tab-btn mono ${activeSection === "india" ? "is-active" : ""}`}
          onClick={() => onSelectSection("india")}
        >
          <Globe size={14} strokeWidth={1.5} />
          <span>{t.indiaNews.toUpperCase()}</span>
          <span className="np-tab-count">[{indiaCount}]</span>
        </button>

        <button
          type="button"
          className={`np-tab-btn mono is-exam-tab ${activeSection === "exam" ? "is-active" : ""}`}
          onClick={() => onSelectSection("exam")}
        >
          <BookOpenCheck size={14} strokeWidth={1.5} />
          <span>{t.examDigest.toUpperCase()}</span>
          <span className="np-tab-count">[{examCount}]</span>
        </button>

        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className={`np-tab-btn mono ${activeSection === cat.id ? "is-active" : ""}`}
            onClick={() => onSelectSection(cat.id)}
          >
            {CATEGORY_ICONS[cat.id]}
            <span>{lang === "ta" ? cat.labelTa : cat.shortEn.toUpperCase()}</span>
            <span className="np-tab-count">[{counts[cat.id] || 0}]</span>
          </button>
        ))}

        <button
          type="button"
          className={`np-tab-btn mono ${activeSection === "saved" ? "is-active" : ""}`}
          onClick={() => onSelectSection("saved")}
        >
          <Bookmark size={14} strokeWidth={1.5} />
          <span>{t.savedArticles.toUpperCase()}</span>
          <span className="np-tab-count">[{savedCount}]</span>
        </button>
      </nav>

      {/* Desktop Broadsheet Index Sidebar */}
      <aside className="np-sidebar" aria-label="News desks index">
        <div className="np-sidebar-box">
          <div className="np-sidebar-head mono">
            {lang === "ta" ? "பிரிவு அட்டவணை" : "DESK INDEX · 10 BEATS"}
          </div>

          <ul className="np-sidebar-list">
            <li>
              <button
                type="button"
                className={`np-sidebar-item ${activeSection === "all" ? "is-active" : ""}`}
                onClick={() => onSelectSection("all")}
              >
                <span className="np-sidebar-left">
                  <Layers size={15} strokeWidth={1.5} />
                  <span>{t.allNews}</span>
                </span>
                <span className="mono">{totalCount}</span>
              </button>
            </li>

            <li>
              <button
                type="button"
                className={`np-sidebar-item ${activeSection === "india" ? "is-active" : ""}`}
                onClick={() => onSelectSection("india")}
              >
                <span className="np-sidebar-left">
                  <Globe size={15} strokeWidth={1.5} />
                  <span>{t.indiaNews}</span>
                </span>
                <span className="mono">{indiaCount}</span>
              </button>
            </li>

            <li>
              <button
                type="button"
                className={`np-sidebar-item is-exam-row ${activeSection === "exam" ? "is-active" : ""}`}
                onClick={() => onSelectSection("exam")}
              >
                <span className="np-sidebar-left">
                  <BookOpenCheck size={15} strokeWidth={1.5} />
                  <span>{t.examDigest}</span>
                </span>
                <span className="mono">{examCount}</span>
              </button>
            </li>

            {CATEGORIES.map((cat) => (
              <li key={cat.id}>
                <button
                  type="button"
                  className={`np-sidebar-item ${activeSection === cat.id ? "is-active" : ""}`}
                  onClick={() => onSelectSection(cat.id)}
                >
                  <span className="np-sidebar-left">
                    {CATEGORY_ICONS[cat.id]}
                    <span>{lang === "ta" ? cat.labelTa : cat.labelEn}</span>
                  </span>
                  <span className="mono">{counts[cat.id] || 0}</span>
                </button>
              </li>
            ))}

            <li>
              <button
                type="button"
                className={`np-sidebar-item is-saved-row ${activeSection === "saved" ? "is-active" : ""}`}
                onClick={() => onSelectSection("saved")}
              >
                <span className="np-sidebar-left">
                  <Bookmark size={15} strokeWidth={1.5} />
                  <span>{t.savedArticles}</span>
                </span>
                <span className="mono">{savedCount}</span>
              </button>
            </li>
          </ul>
        </div>
      </aside>
    </>
  );
}
