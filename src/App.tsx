import { useEffect, useMemo, useState } from "react";
import { AlmanacStrip } from "./components/AlmanacStrip";
import { ArticleDetailModal } from "./components/ArticleDetailModal";
import { CategoryNav } from "./components/CategoryNav";
import { CivicMarketStrip } from "./components/CivicMarketStrip";
import { DailyBriefingBar } from "./components/DailyBriefingBar";
import { DistrictMapSection } from "./components/DistrictMapSection";
import { EditorialShowcase } from "./components/EditorialShowcase";
import { ErrorBanner } from "./components/ErrorBanner";
import { ExamDigestBar, type ExamViewMode } from "./components/ExamDigestBar";
import { ExamStudySheet } from "./components/ExamStudySheet";
import { FilterBar } from "./components/FilterBar";
import { Footer } from "./components/Footer";
import { Header } from "./components/Header";
import { HeroSection } from "./components/HeroSection";
import { HomeDistrictStrip } from "./components/HomeDistrictStrip";
import { ImdAlertStrip } from "./components/ImdAlertStrip";
import { IndiaWireSection } from "./components/IndiaWireSection";
import { LiveTicker } from "./components/LiveTicker";
import { NewsGrid } from "./components/NewsGrid";
import { NewsTable } from "./components/NewsTable";
import { PhotoJournalStrip } from "./components/PhotoJournalStrip";
import { TopHeadlines } from "./components/TopHeadlines";
import { CATEGORIES, CATEGORY_MAP } from "./data/categories";
import { TN_DISTRICTS_GEO } from "./data/districts";
import { UI_STRINGS } from "./data/i18n";
import { useBookmarks } from "./hooks/useBookmarks";
import { useNewsFeed } from "./hooks/useNewsFeed";
import { useTheme } from "./hooks/useTheme";
import type {
  AlmanacCity,
  CategoryId,
  FeedViewMode,
  LanguageCode,
  NavSectionId,
  NewsArticle,
  NewsFilters,
  TrendingTopic,
} from "./types/news";
import { buildDailyBriefingQueue } from "./utils/briefingBuilder";
import { classifyExamTopic, type ExamTopicId, isExamRelevantArticle } from "./utils/examDigest";
import { filterArticles } from "./utils/filterArticles";

export default function App() {
  useTheme();
  const { bookmarks, bookmarkedIds, toggleBookmark } = useBookmarks();
  const {
    data,
    loading,
    refreshing,
    error,
    msUntilRefresh,
    refreshNow,
    translations,
    translatingIds,
    requestTranslations,
  } = useNewsFeed();

  const [lang, setLang] = useState<LanguageCode>("en");
  const [activeSection, setActiveSection] = useState<NavSectionId>("all");
  const [examTopic, setExamTopic] = useState<ExamTopicId>("all");
  const [examViewMode, setExamViewMode] = useState<ExamViewMode>("notes");
  const [viewMode, setViewMode] = useState<FeedViewMode>("table");
  const [selectedArticle, setSelectedArticle] = useState<NewsArticle | null>(null);
  const [briefingOpen, setBriefingOpen] = useState(false);
  const [briefingLang, setBriefingLang] = useState<LanguageCode>("en");
  const [radioPauseToken, setRadioPauseToken] = useState(0);
  const [almanacCities, setAlmanacCities] = useState<AlmanacCity[]>([]);
  const [homeDistrict, setHomeDistrict] = useState<string>(() => {
    try {
      return localStorage.getItem("tn_home_district") || "";
    } catch {
      return "";
    }
  });
  const [filters, setFilters] = useState<NewsFilters>({
    query: "",
    district: "",
    source: "",
    importantOnly: false,
  });

  const handleSetHomeDistrict = (district: string) => {
    setHomeDistrict(district);
    try {
      if (district) localStorage.setItem("tn_home_district", district);
      else localStorage.removeItem("tn_home_district");
    } catch {
      // Ignore storage failures in restricted contexts
    }
  };

  const handleSelectTrendingTopic = (topic: TrendingTopic) => {
    setFilters((prev) => ({ ...prev, query: topic.query }));
    if (topic.scope === "india") {
      setActiveSection("india");
    } else if (topic.scope === "tn" && activeSection === "india") {
      setActiveSection("all");
    }
  };

  const liveArticles = data?.articles ?? [];
  const indiaArticles = data?.indiaBreaking ?? [];

  useEffect(() => {
    let cancelled = false;
    fetch("/api/almanac")
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!cancelled && Array.isArray(payload?.cities)) {
          setAlmanacCities(payload.cities);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [data?.lastUpdated]);

  const tickerStories = useMemo(() => {
    const tnUrgent = liveArticles.filter((a) => a.isImportant);
    const tnPool = tnUrgent.length > 0 ? tnUrgent : data?.topHeadlines ?? [];
    const blended: NewsArticle[] = [];
    const maxLen = Math.max(tnPool.length, indiaArticles.length);
    for (let i = 0; i < Math.min(maxLen, 5); i++) {
      if (tnPool[i]) blended.push(tnPool[i]);
      if (indiaArticles[i]) blended.push(indiaArticles[i]);
    }
    return blended;
  }, [liveArticles, indiaArticles, data?.topHeadlines]);

  const categoryCounts = useMemo(() => {
    const counts = Object.fromEntries(
      CATEGORIES.map((c) => [c.id, 0])
    ) as Record<CategoryId, number>;
    for (const article of liveArticles) {
      counts[article.category] = (counts[article.category] || 0) + 1;
    }
    return counts;
  }, [liveArticles]);

  const allDistrictOptions = useMemo(
    () =>
      Array.from(
        new Set([
          ...(data?.availableDistricts ?? []),
          ...TN_DISTRICTS_GEO.map((d) => d.en),
        ])
      ).sort(),
    [data?.availableDistricts]
  );

  const examPool = useMemo(() => {
    const merged = [...liveArticles, ...indiaArticles];
    const seen = new Set<string>();
    return merged.filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return isExamRelevantArticle(item);
    });
  }, [liveArticles, indiaArticles]);

  const briefingTracks = useMemo(
    () =>
      buildDailyBriefingQueue({
        lang: briefingLang,
        topHeadlines: data?.topHeadlines ?? [],
        allArticles: liveArticles,
        homeDistrict,
        almanacCities,
        translations,
      }),
    [briefingLang, data?.topHeadlines, liveArticles, homeDistrict, almanacCities, translations]
  );

  useEffect(() => {
    setBriefingLang(lang);
  }, [lang]);

  useEffect(() => {
    if (!briefingOpen || briefingLang === lang) return;
    const homeStories = homeDistrict
      ? liveArticles.filter((a) => a.district === homeDistrict).slice(0, 3)
      : [];
    const briefingTargets = [
      ...homeStories,
      ...(data?.topHeadlines ?? []).slice(0, 7),
    ];
    if (briefingTargets.length > 0) {
      void requestTranslations(briefingTargets, briefingLang);
    }
  }, [briefingOpen, briefingLang, lang, homeDistrict, liveArticles, data?.topHeadlines, requestTranslations]);

  const baseArticles =
    activeSection === "saved"
      ? bookmarks
      : activeSection === "india"
        ? indiaArticles
        : activeSection === "exam"
          ? examTopic === "all"
            ? examPool
            : examPool.filter((a) => classifyExamTopic(a) === examTopic)
          : liveArticles;

  const filteredArticles = useMemo(
    () => filterArticles(baseArticles, activeSection, filters, bookmarkedIds),
    [baseArticles, activeSection, filters, bookmarkedIds]
  );

  useEffect(() => {
    const homeStories = homeDistrict
      ? liveArticles.filter((a) => a.district === homeDistrict).slice(0, 3)
      : [];
    const examSlice = activeSection === "exam" ? filteredArticles.slice(0, 24) : [];
    const visible = [
      ...homeStories,
      ...(data?.topHeadlines ?? []).slice(0, 5),
      ...examSlice,
      ...filteredArticles.slice(0, 12),
      ...indiaArticles.slice(0, 6),
    ];
    if (visible.length > 0) {
      void requestTranslations(visible, lang);
    }
  }, [filteredArticles, indiaArticles, liveArticles, data?.topHeadlines, homeDistrict, activeSection, lang, requestTranslations]);

  const handleRequestSingleTranslation = (
    article: NewsArticle,
    targetLang: LanguageCode
  ) => {
    void requestTranslations([article], targetLang);
  };

  const t = UI_STRINGS[lang];
  const activeCategoryMeta =
    activeSection !== "all" &&
    activeSection !== "saved" &&
    activeSection !== "india" &&
    activeSection !== "exam"
      ? CATEGORY_MAP[activeSection]
      : null;

  const sectionHeading =
    activeSection === "saved"
      ? t.savedArticles
      : activeSection === "india"
        ? t.indiaNews
        : activeSection === "exam"
          ? t.examDigest
          : activeCategoryMeta
            ? lang === "ta"
              ? activeCategoryMeta.labelTa
              : activeCategoryMeta.labelEn
            : t.allNews;

  const sectionDescription =
    activeSection === "saved"
      ? lang === "ta"
        ? "உங்கள் சாதனத்தில் சேமிக்கப்பட்ட கட்டுரைகள்"
        : "Personal clippings filed locally in your browser"
      : activeSection === "india"
        ? lang === "ta"
          ? "நாடாளுமன்றம், உச்சநீதிமன்றம், பொருளாதாரம், இஸ்ரோ & தேசிய அவசரச் செய்திகள்"
          : "All-India high-impact national headlines & breaking stories curated across leading wires"
        : activeSection === "exam"
          ? lang === "ta"
            ? "TNPSC, UPSC & போட்டித் தேர்வுகளுக்குப் பயன்படும் அரசுத் திட்டங்கள், நீதிமன்றத் தீர்ப்புகள் & முக்கிய நிகழ்வுகள்"
            : "Curated for TNPSC / UPSC & competitive exams — Schemes, Judiciary, Economy, ISRO, Polity & TN Infrastructure"
          : activeCategoryMeta
          ? lang === "ta"
            ? activeCategoryMeta.descriptionTa
            : activeCategoryMeta.descriptionEn
          : lang === "ta"
            ? "தமிழ்நாடு முழுவதும் உள்ள அனைத்துப் பிரிவு செய்திகளும் ஒரே இடத்தில்"
            : "Complete dispatches across all 10 Tamil Nadu editorial desks";

  return (
    <div className="np-app">
      <Header
        lang={lang}
        onToggleLang={() => setLang((prev) => (prev === "en" ? "ta" : "en"))}
        lastUpdated={data?.lastUpdated}
        msUntilRefresh={msUntilRefresh}
        refreshing={refreshing}
        onRefresh={() => void refreshNow()}
        savedCount={bookmarks.length}
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        homeDistrict={homeDistrict}
        briefingOpen={briefingOpen}
        onToggleBriefing={() => setBriefingOpen((prev) => !prev)}
      />

      <main>
        <LiveTicker
          stories={tickerStories}
          lang={lang}
          translations={translations}
          onSelectArticle={setSelectedArticle}
        />

        <ErrorBanner
          lang={lang}
          error={error}
          sourcesStatus={data?.sourcesStatus}
          failedFeeds={data?.failedFeeds}
          onRetry={() => void refreshNow()}
        />

        <HeroSection
          lang={lang}
          data={data}
          onSelectCategory={(cat) => setActiveSection(cat)}
        />

        <ImdAlertStrip
          articles={liveArticles}
          lang={lang}
          translations={translations}
          onSelectArticle={setSelectedArticle}
          onOpenWeatherDesk={() => {
            setActiveSection("weather");
            document.getElementById("news-desk")?.scrollIntoView({ behavior: "smooth" });
          }}
        />

        <AlmanacStrip
          lang={lang}
          refreshTrigger={data?.lastUpdated}
          onSelectCityDistrict={(district) => {
            setFilters((prev) => ({ ...prev, district }));
            document.getElementById("district-map")?.scrollIntoView({ behavior: "smooth" });
          }}
        />

        <CivicMarketStrip lang={lang} refreshTrigger={data?.lastUpdated} />

        <HomeDistrictStrip
          homeDistrict={homeDistrict}
          articles={liveArticles}
          lang={lang}
          translations={translations}
          onSelectArticle={setSelectedArticle}
          onFilterHomeDistrict={() => {
            setActiveSection("all");
            setFilters((prev) => ({ ...prev, district: homeDistrict }));
            document.getElementById("news-desk")?.scrollIntoView({ behavior: "smooth" });
          }}
          onUnpinHomeDistrict={() => handleSetHomeDistrict("")}
        />

        <TopHeadlines
          stories={data?.topHeadlines ?? []}
          globalLang={lang}
          loading={loading}
          bookmarkedIds={bookmarkedIds}
          onToggleBookmark={toggleBookmark}
          translations={translations}
          onRequestTranslation={handleRequestSingleTranslation}
          onSelectArticle={setSelectedArticle}
        />

        <div className="np-ornament" aria-hidden="true">
          ✧ ✧ ✧
        </div>

        <IndiaWireSection
          stories={indiaArticles}
          globalLang={lang}
          loading={loading}
          bookmarkedIds={bookmarkedIds}
          onToggleBookmark={toggleBookmark}
          translations={translations}
          onRequestTranslation={handleRequestSingleTranslation}
          onSelectArticle={setSelectedArticle}
          onOpenIndiaDesk={() => {
            setActiveSection("india");
            document.getElementById("news-desk")?.scrollIntoView({ behavior: "smooth" });
          }}
        />

        <div className="np-ornament" aria-hidden="true">
          ✧ ✧ ✧
        </div>

        <PhotoJournalStrip
          tnArticles={liveArticles}
          indiaArticles={indiaArticles}
          lang={lang}
          translations={translations}
          onSelectArticle={setSelectedArticle}
        />

        <div className="np-ornament" aria-hidden="true">
          ✧ ✧ ✧
        </div>

        <DistrictMapSection
          articles={liveArticles}
          lang={lang}
          selectedDistrict={filters.district}
          onSelectDistrict={(district) => {
            setFilters((prev) => ({ ...prev, district }));
          }}
          homeDistrict={homeDistrict}
          onSetHomeDistrict={handleSetHomeDistrict}
          onSelectArticle={setSelectedArticle}
          translations={translations}
          almanacCities={almanacCities}
        />

        <div className="np-ornament" aria-hidden="true">
          ✧ ✧ ✧
        </div>

        {/* Broadsheet 10-Desk Ledger & Column Grid */}
        <section id="news-desk" className="np-section newsprint-texture np-desk-section">
          <div className="np-container np-grid-12 np-collapsed-grid">
            <div className="np-col-3 np-cell-r">
              <CategoryNav
                lang={lang}
                activeSection={activeSection}
                onSelectSection={setActiveSection}
                counts={categoryCounts}
                totalCount={liveArticles.length}
                indiaCount={indiaArticles.length}
                examCount={examPool.length}
                savedCount={bookmarks.length}
              />
            </div>

            <div className="np-col-9 np-feed-pane">
              <div className="np-desk-header">
                <span className="np-kicker mono">
                  {lang === "ta" ? "பிரிவு B · நேரலைச் செய்தித் தொகுப்பு" : "SECTION B · WIRE ARCHIVE & LEDGER"}
                </span>
                <h2 className="np-section-h2">{sectionHeading}</h2>
                <p className="np-section-sub">{sectionDescription}</p>
              </div>

              {activeSection === "exam" && (
                <ExamDigestBar
                  articles={filteredArticles}
                  allExamPool={examPool}
                  lang={lang}
                  activeTopic={examTopic}
                  onSelectTopic={setExamTopic}
                  examViewMode={examViewMode}
                  onChangeExamViewMode={setExamViewMode}
                  translations={translations}
                />
              )}

              <FilterBar
                lang={lang}
                filters={filters}
                onChange={setFilters}
                availableDistricts={allDistrictOptions}
                availableSources={data?.availableSources ?? []}
                resultCount={filteredArticles.length}
                viewMode={viewMode}
                onChangeViewMode={setViewMode}
                trendingTopics={data?.trendingTopics ?? []}
                onSelectTopic={handleSelectTrendingTopic}
                hideViewSwitcher={activeSection === "exam" && examViewMode === "notes"}
                hideTrending={activeSection === "exam"}
              />

              {activeSection === "exam" && examViewMode === "notes" ? (
                <ExamStudySheet
                  articles={filteredArticles}
                  lang={lang}
                  translations={translations}
                  bookmarkedIds={bookmarkedIds}
                  onToggleBookmark={toggleBookmark}
                  onSelectArticle={setSelectedArticle}
                />
              ) : viewMode === "table" ? (
                <NewsTable
                  key={activeSection}
                  articles={filteredArticles}
                  loading={loading}
                  globalLang={lang}
                  activeSection={activeSection}
                  bookmarkedIds={bookmarkedIds}
                  onToggleBookmark={toggleBookmark}
                  translations={translations}
                  translatingIds={translatingIds}
                  onRequestTranslation={handleRequestSingleTranslation}
                  onSelectArticle={setSelectedArticle}
                />
              ) : (
                <NewsGrid
                  key={activeSection}
                  articles={filteredArticles}
                  loading={loading}
                  globalLang={lang}
                  activeSection={activeSection}
                  bookmarkedIds={bookmarkedIds}
                  onToggleBookmark={toggleBookmark}
                  translations={translations}
                  translatingIds={translatingIds}
                  onRequestTranslation={handleRequestSingleTranslation}
                  onSelectArticle={setSelectedArticle}
                />
              )}
            </div>
          </div>
        </section>

        <EditorialShowcase
          lang={lang}
          onJumpToSection={(section) => setActiveSection(section)}
        />
      </main>

      <Footer
        lang={lang}
        lastUpdated={data?.lastUpdated}
        sourcesStatus={data?.sourcesStatus}
        onSelectCategory={(cat) => setActiveSection(cat)}
      />

      <ArticleDetailModal
        article={selectedArticle}
        articlesList={
          selectedArticle?.scope === "india" && activeSection !== "exam"
            ? indiaArticles
            : selectedArticle &&
                !filteredArticles.some((a) => a.id === selectedArticle.id)
              ? data?.topHeadlines ?? [selectedArticle]
              : filteredArticles
        }
        globalLang={lang}
        isBookmarked={selectedArticle ? bookmarkedIds.has(selectedArticle.id) : false}
        onToggleBookmark={toggleBookmark}
        onSelectArticle={setSelectedArticle}
        onClose={() => setSelectedArticle(null)}
        onStartSingleAudio={() => setRadioPauseToken((n) => n + 1)}
        translations={translations}
      />

      <DailyBriefingBar
        open={briefingOpen}
        tracks={briefingTracks}
        lang={briefingLang}
        onChangeLang={setBriefingLang}
        externalPauseToken={radioPauseToken}
        onClose={() => setBriefingOpen(false)}
        onOpenArticle={(art) => setSelectedArticle(art)}
      />
    </div>
  );
}
