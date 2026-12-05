import { ArrowDownRight } from "lucide-react";
import { CATEGORIES } from "../data/categories";
import type { CategoryId, LanguageCode, NewsApiResponse } from "../types/news";

interface HeroSectionProps {
  lang: LanguageCode;
  data: NewsApiResponse | null;
  onSelectCategory: (cat: CategoryId) => void;
}

export function HeroSection({ lang, data, onSelectCategory }: HeroSectionProps) {
  const articles = data?.articles ?? [];
  const activeSources = (data?.sourcesStatus ?? []).filter((s) => s.ok).length;
  const districtCount = data?.availableDistricts.length ?? 0;
  const importantCount = articles.filter((a) => a.isImportant).length;

  const topCategories = CATEGORIES.slice(0, 4).map((cat) => ({
    id: cat.id,
    label: lang === "ta" ? cat.labelTa : cat.shortEn.toUpperCase(),
    count: articles.filter((a) => a.category === cat.id).length,
  }));

  return (
    <section className="np-front-banner newsprint-texture" aria-label="Broadsheet overview">
      <div className="np-container np-grid-12 np-collapsed-grid">
        {/* Left 8-col Editorial Banner */}
        <div className="np-col-8 np-banner-lead np-cell-r">
          <div className="np-kicker-row mono">
            <span className="np-red-stamp">
              {lang === "ta" ? "நேரலைப் பதிப்பு" : "LIVE WIRE EDITION"}
            </span>
            <span>
              {lang === "ta"
                ? `${activeSources} ஊடகங்கள் · ${districtCount} மாவட்டங்கள்`
                : `${activeSources} PUBLIC RSS WIRES · ${districtCount} DISTRICTS COVERED`}
            </span>
          </div>

          <h1 className={`np-hero-h1 ${lang === "ta" ? "is-tamil" : ""}`}>
            {lang === "ta" ? (
              <>தமிழ்நாட்டின் இன்றைய முழுச் செய்திப் பதிப்பு.</>
            ) : (
              <>
                TAMIL NADU
                <br />
                IN PRINT.
              </>
            )}
          </h1>

          <p className={`np-dropcap-para ${lang === "ta" ? "is-tamil" : ""}`}>
            {lang === "ta" ? (
              <>
                தமிழ்நாடு முழுவதும் உள்ள தி இந்து, தினமலர், தினமணி, டைம்ஸ் ஆஃப் இந்தியா சென்னை மற்றும் நியூஸ்18 தமிழ்நாடு ஆகிய ஊடகங்களின் இன்றைய செய்திகளை 10 பிரிவுகளில் உடனுக்குடன் படிக்கலாம். எந்தச் செய்தியையும் கிளிக் செய்து முழு விவரத்தையும் தமிழிலும் ஆங்கிலத்திலும் வாசிக்கவும்.
              </>
            ) : (
              <>
                Authoritative live reporting aggregated every fifteen minutes from The Hindu, Dinamalar, Dinamani, Times of India Chennai, and News18 Tamil Nadu. Click any dispatch in the ledger or broadsheet columns below to open the complete story in English or Tamil.
              </>
            )}
          </p>

          <div className="np-hero-actions">
            <a href="#top-headlines" className="np-btn np-btn-primary">
              <span>{lang === "ta" ? "முதல் பக்கச் செய்திகள்" : "Read Front Page"}</span>
              <ArrowDownRight size={15} strokeWidth={1.5} />
            </a>
            <a href="#news-desk" className="np-btn np-btn-outline">
              <span>{lang === "ta" ? "செய்தி அட்டவணை & பிரிவுகள்" : "Open Dispatch Ledger"}</span>
            </a>
          </div>
        </div>

        {/* Right 4-col Pressroom Index Ledger */}
        <aside className="np-col-4 np-press-box" aria-label="Edition telemetry">
          <div className="np-press-header mono">
            <span>{lang === "ta" ? "பதிப்பு விவரம்" : "EDITION LEDGER"}</span>
            <span>FIG. 1.0</span>
          </div>

          <div className="np-press-stats">
            <div className="np-press-stat np-cell-r np-cell-b">
              <span className="np-stat-label mono">
                {lang === "ta" ? "செய்திகள்" : "DISPATCHES"}
              </span>
              <strong className="np-stat-val">{articles.length || "—"}</strong>
            </div>
            <div className="np-press-stat np-cell-b">
              <span className="np-stat-label mono">
                {lang === "ta" ? "அவசரம்" : "URGENT"}
              </span>
              <strong className="np-stat-val is-red">{importantCount || "—"}</strong>
            </div>
            <div className="np-press-stat np-cell-r np-cell-b">
              <span className="np-stat-label mono">
                {lang === "ta" ? "ஊடகங்கள்" : "WIRES"}
              </span>
              <strong className="np-stat-val">{activeSources || "—"}</strong>
            </div>
            <div className="np-press-stat np-cell-b">
              <span className="np-stat-label mono">
                {lang === "ta" ? "மாவட்டங்கள்" : "DISTRICTS"}
              </span>
              <strong className="np-stat-val">{districtCount || "—"}</strong>
            </div>
          </div>

          <div className="np-press-desks">
            <p className="np-press-desks-title mono">
              {lang === "ta" ? "பிரிவு எண்ணிக்கை" : "TOP DESKS BY VOLUME"}
            </p>
            {topCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className="np-press-desk-row"
                onClick={() => {
                  onSelectCategory(cat.id);
                  document.getElementById("news-desk")?.scrollIntoView({ behavior: "smooth" });
                }}
              >
                <span className="mono">{cat.label}</span>
                <span className="np-press-dots" aria-hidden="true" />
                <strong className="mono">{cat.count}</strong>
              </button>
            ))}
          </div>
        </aside>
      </div>
    </section>
  );
}
