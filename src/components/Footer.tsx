import { CATEGORIES } from "../data/categories";
import { UI_STRINGS } from "../data/i18n";
import type { CategoryId, FeedStatus, LanguageCode } from "../types/news";
import { formatExactIst } from "../utils/formatTime";

interface FooterProps {
  lang: LanguageCode;
  lastUpdated?: string;
  sourcesStatus?: FeedStatus[];
  onSelectCategory?: (cat: CategoryId) => void;
}

export function Footer({
  lang,
  lastUpdated,
  sourcesStatus = [],
  onSelectCategory,
}: FooterProps) {
  const t = UI_STRINGS[lang];
  const activeFeeds = sourcesStatus.filter((s) => s.ok);
  const wireCodes = ["TH", "DM", "DN", "TOI", "N18", "OI"];

  return (
    <footer className="np-footer">
      <div className="np-container np-footer-grid">
        <div className="np-footer-col np-footer-col-wide">
          <div className="np-footer-title">{t.mastheadTitle}</div>
          <p className="np-footer-note">{t.autoRefreshNote}</p>
          <p className="np-footer-colophon mono">
            EDITION: VOL. 1.0 | PRINTED ON THE WEB · CHENNAI, TAMIL NADU
          </p>
          {lastUpdated && (
            <p className="np-footer-time mono">
              {t.lastUpdated.toUpperCase()}: {formatExactIst(lastUpdated)}
            </p>
          )}
        </div>

        <div className="np-footer-col">
          <h4 className="mono">{lang === "ta" ? "முதன்மைப் பிரிவுகள்" : "PRIMARY DESKS"}</h4>
          <ul>
            {CATEGORIES.slice(0, 5).map((c) => (
              <li key={c.id}>
                <a href="#news-desk" onClick={() => onSelectCategory?.(c.id)}>
                  {lang === "ta" ? c.labelTa : c.labelEn}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="np-footer-col">
          <h4 className="mono">{lang === "ta" ? "துணைப் பிரிவுகள்" : "SPECIALTY DESKS"}</h4>
          <ul>
            {CATEGORIES.slice(5).map((c) => (
              <li key={c.id}>
                <a href="#news-desk" onClick={() => onSelectCategory?.(c.id)}>
                  {lang === "ta" ? c.labelTa : c.labelEn}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="np-footer-col">
          <h4 className="mono">{lang === "ta" ? "செய்தி ஊடகங்கள்" : "WIRE SOURCES"}</h4>
          <div className="np-footer-squares">
            {wireCodes.map((code) => (
              <a key={code} href="#news-desk" className="np-footer-square mono">
                {code}
              </a>
            ))}
          </div>
          <p className="np-footer-wire-count mono">
            {activeFeeds.length}/{sourcesStatus.length || 21} WIRES ACTIVE
          </p>
        </div>
      </div>
    </footer>
  );
}
