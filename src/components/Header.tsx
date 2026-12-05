import { Bookmark, BookOpenCheck, Menu, Radio, RefreshCw, X } from "lucide-react";
import { useState } from "react";
import { CATEGORIES } from "../data/categories";
import { UI_STRINGS } from "../data/i18n";
import type { LanguageCode, NavSectionId } from "../types/news";
import { formatCountdown, formatExactIst } from "../utils/formatTime";

interface HeaderProps {
  lang: LanguageCode;
  onToggleLang: () => void;
  lastUpdated?: string;
  msUntilRefresh: number;
  refreshing: boolean;
  onRefresh: () => void;
  savedCount: number;
  activeSection: NavSectionId;
  onSelectSection: (section: NavSectionId) => void;
  homeDistrict?: string;
  briefingOpen: boolean;
  onToggleBriefing: () => void;
}

export function Header({
  lang,
  onToggleLang,
  lastUpdated,
  msUntilRefresh,
  refreshing,
  onRefresh,
  savedCount,
  activeSection,
  onSelectSection,
  homeDistrict,
  briefingOpen,
  onToggleBriefing,
}: HeaderProps) {
  const t = UI_STRINGS[lang];
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const todayLabel = new Intl.DateTimeFormat(lang === "ta" ? "ta-IN" : "en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  const jumpToDesk = (section: NavSectionId) => {
    onSelectSection(section);
    setMobileMenuOpen(false);
    document.getElementById("news-desk")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <header className="np-header">
      {/* Top Edition Metadata Strip */}
      <div className="np-edition-strip">
        <div className="np-container np-edition-strip-inner mono">
          <div className="np-edition-left">
            <span>VOL. I · NO. 337</span>
            <span>|</span>
            <span>{todayLabel.toUpperCase()}</span>
            <span className="np-hide-sm">|</span>
            <span className="np-hide-sm">
              {homeDistrict
                ? lang === "ta"
                  ? `${homeDistrict} சிறப்புப் பதிப்பு`
                  : `VOL. I · ${homeDistrict.toUpperCase()} SPECIAL EDITION`
                : t.editionLabel.toUpperCase()}
            </span>
          </div>
          <div className="np-edition-right">
            {lastUpdated && (
              <span>
                {t.lastUpdated.toUpperCase()}: {formatExactIst(lastUpdated)}
              </span>
            )}
            <span>|</span>
            <span>
              {t.nextRefreshIn.toUpperCase()}: {formatCountdown(msUntilRefresh)}
            </span>
          </div>
        </div>
      </div>

      {/* Main Broadsheet Nameplate */}
      <div className="np-container np-nameplate-row">
        <div className="np-nameplate-side np-hide-md">
          <button
            type="button"
            className={`np-btn np-btn-outline ${briefingOpen ? "is-red-briefing" : ""}`}
            onClick={onToggleBriefing}
            title={
              lang === "ta"
                ? "வானிலை மற்றும் முக்கியச் செய்திகளின் 2 நிமிட ஒலித் தொகுப்பு"
                : "Listen to 2-minute weather & top headlines audio briefing"
            }
          >
            <Radio size={15} strokeWidth={1.75} />
            <span>{lang === "ta" ? "ஒலிச் செய்தி" : "DAILY BRIEFING"}</span>
          </button>

          <button
            type="button"
            className={`np-btn np-btn-outline ${activeSection === "saved" ? "is-inverted" : ""}`}
            onClick={() => jumpToDesk(activeSection === "saved" ? "all" : "saved")}
          >
            <Bookmark size={15} strokeWidth={1.5} fill={savedCount > 0 ? "currentColor" : "none"} />
            <span>
              {t.savedArticles} ({savedCount})
            </span>
          </button>
        </div>

        <button
          type="button"
          className="np-nameplate-center"
          onClick={() => onSelectSection("all")}
        >
          <span className="np-nameplate-title">{t.mastheadTitle}</span>
          <span className="np-nameplate-sub">{t.mastheadSubtitle}</span>
        </button>

        <div className="np-nameplate-actions">
          <button
            type="button"
            className="np-btn np-btn-outline"
            onClick={onToggleLang}
            aria-label="Toggle language between English and Tamil"
          >
            <span>{lang === "en" ? "EN / தமிழ்" : "தமிழ் / EN"}</span>
          </button>

          <button
            type="button"
            className="np-btn np-btn-primary np-hide-sm"
            onClick={onRefresh}
            disabled={refreshing}
          >
            <RefreshCw size={14} strokeWidth={1.5} className={refreshing ? "spin-icon" : ""} />
            <span>{refreshing ? t.refreshing : t.refreshNow}</span>
          </button>

          <button
            type="button"
            className="np-btn np-btn-outline np-hamburger"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label="Toggle section menu"
          >
            {mobileMenuOpen ? <X size={18} strokeWidth={1.5} /> : <Menu size={18} strokeWidth={1.5} />}
          </button>
        </div>
      </div>

      {/* Collapsed Border Section Navigation Strip (Desktop) */}
      <nav className="np-desk-rail np-hide-md" aria-label="Broadsheet sections">
        <div className="np-container np-desk-rail-inner">
          <a href="#top-headlines" className="np-rail-link">
            {lang === "ta" ? "முதல் பக்கம்" : "FRONT PAGE"}
          </a>
          <a href="#india-wire" className="np-rail-link">
            {lang === "ta" ? "இந்தியா" : "INDIA WIRE"}
          </a>
          <a href="#district-map" className="np-rail-link">
            {lang === "ta" ? "38 மாவட்டங்கள்" : "38-DISTRICT MAP"}
          </a>
          <button
            type="button"
            className={`np-rail-link is-exam-rail ${activeSection === "exam" ? "is-active" : ""}`}
            onClick={() => jumpToDesk("exam")}
          >
            {lang === "ta" ? "TNPSC / தேர்வு" : "TNPSC DIGEST"}
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={`np-rail-link ${activeSection === cat.id ? "is-active" : ""}`}
              onClick={() => jumpToDesk(cat.id)}
            >
              {lang === "ta" ? cat.labelTa : cat.shortEn.toUpperCase()}
            </button>
          ))}
        </div>
      </nav>

      {/* Mobile Collapsible Drawer */}
      {mobileMenuOpen && (
        <div className="np-mobile-drawer">
          <div className="np-container np-mobile-drawer-inner">
            <div className="np-mobile-drawer-actions">
              <button
                type="button"
                className="np-btn np-btn-primary"
                onClick={() => {
                  onRefresh();
                  setMobileMenuOpen(false);
                }}
                disabled={refreshing}
              >
                <RefreshCw size={14} strokeWidth={1.5} />
                <span>{refreshing ? t.refreshing : t.refreshNow}</span>
              </button>
              <button
                type="button"
                className={`np-btn np-btn-outline ${briefingOpen ? "is-inverted" : ""}`}
                onClick={() => {
                  onToggleBriefing();
                  setMobileMenuOpen(false);
                }}
              >
                <Radio size={14} strokeWidth={1.75} />
                <span>{lang === "ta" ? "ஒலிச் செய்தி" : "DAILY BRIEFING"}</span>
              </button>
              <button
                type="button"
                className="np-btn np-btn-outline"
                onClick={() => jumpToDesk("exam")}
              >
                <BookOpenCheck size={14} strokeWidth={1.5} />
                <span>{lang === "ta" ? "TNPSC / தேர்வு" : "TNPSC Digest"}</span>
              </button>
              <button
                type="button"
                className="np-btn np-btn-outline"
                onClick={() => jumpToDesk("saved")}
              >
                <Bookmark size={14} strokeWidth={1.5} />
                <span>
                  {t.savedArticles} ({savedCount})
                </span>
              </button>
            </div>
            <div className="np-mobile-drawer-grid">
              <button
                type="button"
                className={`np-drawer-item ${activeSection === "all" ? "is-active" : ""}`}
                onClick={() => jumpToDesk("all")}
              >
                {t.allNews}
              </button>
              <button
                type="button"
                className={`np-drawer-item ${activeSection === "india" ? "is-active" : ""}`}
                onClick={() => jumpToDesk("india")}
              >
                {t.indiaNews}
              </button>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`np-drawer-item ${activeSection === cat.id ? "is-active" : ""}`}
                  onClick={() => jumpToDesk(cat.id)}
                >
                  {lang === "ta" ? cat.labelTa : cat.shortEn}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
