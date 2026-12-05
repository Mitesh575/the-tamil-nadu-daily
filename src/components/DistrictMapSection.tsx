import { ArrowDown, ArrowUpRight, CloudLightning, MapPin, Pin, Square, Volume2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CATEGORY_MAP } from "../data/categories";
import { TN_DISTRICTS_GEO, type DistrictGeo, type TnRegion } from "../data/districts";
import {
  TN_DISTRICT_PATHS,
  TN_MAP_HEIGHT,
  TN_MAP_VIEWBOX,
  TN_MAP_WIDTH,
} from "../data/tnDistrictPaths";
import type { TranslationMap } from "../hooks/useNewsFeed";
import type { AlmanacCity, LanguageCode, NewsArticle } from "../types/news";
import { formatRelativeTime } from "../utils/formatTime";
import { fetchNeuralCapabilities } from "../utils/speechReader";

interface DistrictMapSectionProps {
  articles: NewsArticle[];
  lang: LanguageCode;
  selectedDistrict: string;
  onSelectDistrict: (district: string) => void;
  homeDistrict: string;
  onSetHomeDistrict: (district: string) => void;
  onSelectArticle: (article: NewsArticle) => void;
  translations: TranslationMap;
  almanacCities?: AlmanacCity[];
}

interface DistrictStats {
  total: number;
  urgent: number;
  topHeadline?: string;
}

const REGIONS: Array<{ id: "all" | TnRegion; en: string; ta: string }> = [
  { id: "all", en: "ALL 38", ta: "அனைத்து 38" },
  { id: "North", en: "NORTH", ta: "வடக்கு" },
  { id: "West", en: "WEST / KONGU", ta: "மேற்கு" },
  { id: "Central", en: "DELTA / CENTRAL", ta: "மத்திய" },
  { id: "South", en: "SOUTH", ta: "தெற்கு" },
];

/**
 * Compute clamped % position for the floating district pop-up inside .np-svg-frame
 * so edge districts (Chennai, Kanniyakumari, Nilgiris) never clip the callout.
 */
function getPopupCoords(cx: number, cy: number): { leftPct: number; topPct: number; placeBelow: boolean } {
  const rawLeft = (cx / TN_MAP_WIDTH) * 100;
  const rawTop = (cy / TN_MAP_HEIGHT) * 100;
  const leftPct = Math.min(76, Math.max(24, rawLeft));
  const placeBelow = rawTop < 22;
  const topPct = placeBelow ? Math.min(82, rawTop + 4) : Math.max(8, rawTop - 4);
  return { leftPct, topPct, placeBelow };
}

/**
 * Interactive 38-District Tamil Nadu Choropleth Atlas & District Heat Ledger.
 * Hovering any district elevates its shape and reveals a district pop-up card;
 * clicking filters the dispatch ledger below.
 */
export function DistrictMapSection({
  articles,
  lang,
  selectedDistrict,
  onSelectDistrict,
  homeDistrict,
  onSetHomeDistrict,
  onSelectArticle,
  translations,
  almanacCities = [],
}: DistrictMapSectionProps) {
  const [hoveredDistrict, setHoveredDistrict] = useState<string | null>(null);
  const [regionFilter, setRegionFilter] = useState<"all" | TnRegion>("all");
  const [drawerDistrict, setDrawerDistrict] = useState<string | null>(null);
  const [speakingPreview, setSpeakingPreview] = useState(false);

  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewAbortRef = useRef<AbortController | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const stopPreviewAudio = useCallback(() => {
    if (previewAbortRef.current) {
      previewAbortRef.current.abort();
      previewAbortRef.current = null;
    }
    if (previewAudioRef.current) {
      previewAudioRef.current.onended = null;
      previewAudioRef.current.pause();
      previewAudioRef.current.removeAttribute("src");
    }
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingPreview(false);
  }, []);

  useEffect(() => {
    return () => stopPreviewAudio();
  }, [drawerDistrict, lang, stopPreviewAudio]);

  useEffect(() => {
    if (!drawerDistrict) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerDistrict(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerDistrict]);

  const statsMap = useMemo(() => {
    const map = new Map<string, DistrictStats>();
    for (const d of TN_DISTRICTS_GEO) {
      map.set(d.en, { total: 0, urgent: 0 });
    }
    for (const a of articles) {
      if (!a.district) continue;
      const cur = map.get(a.district) || { total: 0, urgent: 0 };
      cur.total += 1;
      if (a.isImportant) cur.urgent += 1;
      if (!cur.topHeadline) {
        cur.topHeadline = lang === "ta" ? a.headlineTa || a.headline : a.headline;
      }
      map.set(a.district, cur);
    }
    return map;
  }, [articles, lang]);

  const wireSpotlight = useMemo(() => {
    const chennaiCount = statsMap.get("Chennai")?.total || 0;
    const interiorEntries = TN_DISTRICTS_GEO.filter((d) => d.en !== "Chennai")
      .map((d) => {
        const st = statsMap.get(d.en) || { total: 0, urgent: 0 };
        return { geo: d, ...st };
      })
      .filter((item) => item.total > 0)
      .sort((a, b) => b.total - a.total || b.urgent - a.urgent || a.geo.en.localeCompare(b.geo.en));

    const interiorTotal = interiorEntries.reduce((sum, item) => sum + item.total, 0);
    const statewideCount = articles.filter((a) => !a.district).length;
    const topInterior = interiorEntries.slice(0, 6);
    const maxInterior = Math.max(1, topInterior[0]?.total || 1);

    return {
      chennaiCount,
      interiorTotal,
      statewideCount,
      topInterior,
      maxInterior,
      activeDistrictCount: Array.from(statsMap.values()).filter((s) => s.total > 0).length,
    };
  }, [statsMap, articles]);

  const activeName = hoveredDistrict || selectedDistrict || "Chennai";
  const activeGeo = TN_DISTRICTS_GEO.find((d) => d.en === activeName) || TN_DISTRICTS_GEO[1];
  const activeStats = statsMap.get(activeGeo.en) || { total: 0, urgent: 0 };

  const hoveredGeo: DistrictGeo | null = hoveredDistrict
    ? TN_DISTRICTS_GEO.find((d) => d.en === hoveredDistrict) || null
    : null;
  const hoveredPath = hoveredGeo ? TN_DISTRICT_PATHS[hoveredGeo.en] : null;
  const hoveredStats = hoveredGeo ? statsMap.get(hoveredGeo.en) || { total: 0, urgent: 0 } : null;

  // Paint quiet -> active -> urgent -> selected -> hovered so elevated borders never get occluded
  const orderedDistricts = useMemo(() => {
    const rank = (name: string) => {
      if (name === hoveredDistrict) return 4;
      if (name === selectedDistrict) return 3;
      const st = statsMap.get(name);
      if (st && st.urgent > 0) return 2;
      if (st && st.total > 0) return 1;
      return 0;
    };
    return [...TN_DISTRICTS_GEO].sort((a, b) => rank(a.en) - rank(b.en));
  }, [hoveredDistrict, selectedDistrict, statsMap]);

  const visibleList = useMemo(() => {
    const list =
      regionFilter === "all"
        ? TN_DISTRICTS_GEO
        : TN_DISTRICTS_GEO.filter((d) => d.region === regionFilter);

    return [...list].sort((a, b) => {
      const sa = statsMap.get(a.en)?.total || 0;
      const sb = statsMap.get(b.en)?.total || 0;
      if (sb !== sa) return sb - sa;
      return a.en.localeCompare(b.en);
    });
  }, [regionFilter, statsMap]);

  const handleToggleDistrict = (name: string) => {
    const isSame = selectedDistrict === name && drawerDistrict === name;
    if (isSame) {
      onSelectDistrict("");
      setDrawerDistrict(null);
    } else {
      onSelectDistrict(name);
      setDrawerDistrict(name);
    }
  };

  const drawerGeo = drawerDistrict
    ? TN_DISTRICTS_GEO.find((d) => d.en === drawerDistrict) || null
    : null;
  const drawerArticles = useMemo(() => {
    if (!drawerDistrict) return [];
    return articles.filter((a) => a.district === drawerDistrict);
  }, [articles, drawerDistrict]);
  const drawerStats = drawerGeo ? statsMap.get(drawerGeo.en) || { total: 0, urgent: 0 } : null;
  const drawerWeather = drawerGeo
    ? almanacCities.find((c) => c.district.toLowerCase() === drawerGeo.en.toLowerCase()) || null
    : null;

  const toggleDrawerAudioPreview = async () => {
    if (speakingPreview) {
      stopPreviewAudio();
      return;
    }
    if (!drawerGeo || drawerArticles.length === 0) return;

    const topLines = drawerArticles.slice(0, 3).map((item, idx) => {
      const tr = translations[item.id];
      const title =
        lang === "ta"
          ? tr?.headlineTa || item.headlineTa || item.headline
          : tr?.headlineEn || item.headline;
      return `${idx + 1}. ${title}`;
    });

    const spokenText =
      lang === "ta"
        ? `${drawerGeo.ta} மாவட்டச் சுருக்கம்: ${topLines.join(". ")}`
        : `${drawerGeo.en} district audio brief: ${topLines.join(". ")}`;

    if (!previewAudioRef.current) {
      previewAudioRef.current = new Audio();
    }

    setSpeakingPreview(true);
    try {
      const caps = await fetchNeuralCapabilities();
      const voice = caps.voices.find((v) => v.lang === lang);
      if (voice) {
        const controller = new AbortController();
        previewAbortRef.current = controller;
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({ text: spokenText, lang, voice: voice.id, speed: 1.0 }),
        });
        if (!res.ok) throw new Error("TTS failed");
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        previewUrlRef.current = url;
        const audio = previewAudioRef.current;
        audio.onended = () => setSpeakingPreview(false);
        audio.onerror = () => setSpeakingPreview(false);
        audio.src = url;
        await audio.play();
        return;
      }
    } catch {
      // Fallback to browser speech below
    }

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const utter = new SpeechSynthesisUtterance(spokenText);
      utter.lang = lang === "ta" ? "ta-IN" : "en-IN";
      utter.onend = () => setSpeakingPreview(false);
      utter.onerror = () => setSpeakingPreview(false);
      window.speechSynthesis.speak(utter);
    } else {
      setSpeakingPreview(false);
    }
  };

  return (
    <section id="district-map" className="np-section" aria-label="38-District Tamil Nadu Coverage Map">
      <div className="np-container">
        <div className="np-section-header">
          <span className="np-kicker mono">
            {lang === "ta" ? "38 மாவட்ட செய்தி வரைபடம்" : "SECTION B2 · 38-DISTRICT WIRE ATLAS"}
          </span>
          <div className="np-map-title-row">
            <div>
              <h2 className="np-section-h2">
                {lang === "ta" ? "தமிழ்நாடு மாவட்டச் செய்தி வரைபடம்" : "38-District Coverage Pulse"}
              </h2>
              <p className="np-section-sub">
                {lang === "ta"
                  ? "வரைபடத்தில் எந்த மாவட்டத்தின் மீதும் சுட்டியை நகர்த்தி பெயரையும் செய்திகளையும் காணலாம்; அழுத்தி வடிகட்டலாம்"
                  : "Hover any district on the map to preview its name and count; click to filter the dispatch ledger below"}
              </p>
            </div>

            {selectedDistrict && (
              <div className="np-map-btn-group">
                <button
                  type="button"
                  className={`np-btn ${homeDistrict === selectedDistrict ? "np-btn-primary" : "np-btn-outline"}`}
                  onClick={() =>
                    onSetHomeDistrict(homeDistrict === selectedDistrict ? "" : selectedDistrict)
                  }
                >
                  <Pin size={14} strokeWidth={1.5} />
                  <span>
                    {homeDistrict === selectedDistrict
                      ? lang === "ta"
                        ? "என் பதிப்பு (நீக்கு)"
                        : "PINNED MY EDITION"
                      : lang === "ta"
                        ? "என் பதிப்பாகப் பொருத்து"
                        : "PIN AS MY EDITION"}
                  </span>
                </button>
                <button
                  type="button"
                  className="np-btn np-btn-primary"
                  onClick={() => onSelectDistrict("")}
                >
                  <X size={14} strokeWidth={1.5} />
                  <span>
                    {lang === "ta" ? `வடிகட்டி நீக்கு: ${selectedDistrict}` : `CLEAR: ${selectedDistrict.toUpperCase()}`}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="np-grid-12 np-collapsed-grid">
          {/* Left 6-Col: Real 38-District Vector Polygon Atlas */}
          <div className="np-col-6 np-cell-r np-map-canvas-pane">
            <div className="np-map-telemetry mono">
              <div className="np-map-telemetry-title">
                <MapPin size={13} strokeWidth={1.5} />
                <strong>
                  {lang === "ta" ? activeGeo.ta : activeGeo.en.toUpperCase()}
                </strong>
                <span>({activeGeo.region.toUpperCase()})</span>
              </div>
              <div className="np-map-telemetry-counts">
                <span>{activeStats.total} DISPATCHES</span>
                {activeStats.urgent > 0 && (
                  <span className="np-red-stamp">{activeStats.urgent} URGENT</span>
                )}
              </div>
            </div>

            <div
              className="np-svg-frame"
              onMouseLeave={() => setHoveredDistrict(null)}
            >
              <svg
                viewBox={TN_MAP_VIEWBOX}
                className="np-tn-svg"
                role="img"
                aria-label="Interactive 38-district polygon map of Tamil Nadu"
              >
                {/* Cartographic grid lines */}
                {[110, 220, 330, 440].map((y) => (
                  <line key={`h-${y}`} x1="0" y1={y} x2={TN_MAP_WIDTH} y2={y} className="np-grid-line" />
                ))}
                {[110, 220, 330].map((x) => (
                  <line key={`v-${x}`} x1={x} y1="0" x2={x} y2={TN_MAP_HEIGHT} className="np-grid-line" />
                ))}

                {/* All 38 District Polygons */}
                {orderedDistricts.map((d) => {
                  const shape = TN_DISTRICT_PATHS[d.en];
                  if (!shape) return null;

                  const st = statsMap.get(d.en) || { total: 0, urgent: 0 };
                  const isSelected = selectedDistrict === d.en;
                  const isHovered = hoveredDistrict === d.en;
                  const isElevated = isHovered || isSelected;
                  const stateClass = st.urgent > 0
                    ? "is-urgent"
                    : st.total >= 4
                      ? "is-high"
                      : st.total > 0
                        ? "is-active"
                        : "is-quiet";

                  const popTransform = isElevated
                    ? `translate(${shape.cx} ${shape.cy}) scale(1.06) translate(${-shape.cx} ${-shape.cy}) translate(-3 -4)`
                    : undefined;

                  return (
                    <g
                      key={d.en}
                      className={`np-district-shape ${stateClass} ${isSelected ? "is-selected" : ""} ${
                        isHovered ? "is-hovered" : ""
                      }`}
                      onMouseEnter={() => setHoveredDistrict(d.en)}
                      onFocus={() => setHoveredDistrict(d.en)}
                      onBlur={() => setHoveredDistrict(null)}
                      onClick={() => handleToggleDistrict(d.en)}
                      role="button"
                      tabIndex={0}
                      aria-label={`${d.en} district: ${st.total} dispatches`}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleToggleDistrict(d.en);
                        }
                      }}
                    >
                      {isElevated && (
                        <path
                          d={shape.d}
                          transform={`translate(${shape.cx} ${shape.cy}) scale(1.06) translate(${-shape.cx} ${-shape.cy}) translate(2 2)`}
                          className="np-poly-shadow"
                        />
                      )}
                      <path
                        d={shape.d}
                        transform={popTransform}
                        className="np-poly-fill"
                      />
                      {st.urgent > 0 && !isElevated && (
                        <rect
                          x={shape.cx - 2.5}
                          y={shape.cy - 2.5}
                          width={5}
                          height={5}
                          className="np-poly-urgent-pip"
                        />
                      )}
                    </g>
                  );
                })}
              </svg>

              {/* Floating District Pop-Up Callout on Hover */}
              {hoveredGeo && hoveredPath && hoveredStats && (() => {
                const pos = getPopupCoords(hoveredPath.cx, hoveredPath.cy);
                return (
                  <div
                    className={`np-map-popup ${pos.placeBelow ? "is-below" : "is-above"}`}
                    style={{ left: `${pos.leftPct}%`, top: `${pos.topPct}%` }}
                    role="tooltip"
                  >
                    <div className="np-map-popup-head">
                      <strong className={lang === "ta" ? "is-tamil" : ""}>
                        {lang === "ta" ? hoveredGeo.ta : hoveredGeo.en}
                      </strong>
                      <span className="mono np-map-popup-sub">
                        {lang === "ta" ? hoveredGeo.en : hoveredGeo.ta}
                      </span>
                    </div>
                    <div className="np-map-popup-meta mono">
                      <span>{hoveredStats.total} {lang === "ta" ? "செய்திகள்" : "DISPATCHES"}</span>
                      {hoveredStats.urgent > 0 && (
                        <span className="np-map-popup-urgent">{hoveredStats.urgent} URGENT</span>
                      )}
                    </div>
                    {hoveredStats.topHeadline && (
                      <p className={`np-map-popup-lead ${lang === "ta" ? "is-tamil" : ""}`}>
                        {hoveredStats.topHeadline}
                      </p>
                    )}
                  </div>
                );
              })()}
            </div>

            <div className="np-map-legend mono">
              <span className="np-legend-item">
                <i className="np-swatch is-urgent" /> URGENT ALERT
              </span>
              <span className="np-legend-item">
                <i className="np-swatch is-high" /> ACTIVE WIRE
              </span>
              <span className="np-legend-item">
                <i className="np-swatch is-quiet" /> QUIET
              </span>
              {activeStats.topHeadline && (
                <span className="np-legend-headline" title={activeStats.topHeadline}>
                  LEAD: {activeStats.topHeadline}
                </span>
              )}
            </div>

            {/* Interior Districts & Statewide Split replacing skewed 4-belt grid */}
            <div className="np-belt-pulse" aria-label="Interior Tamil Nadu district spotlight">
              <div className="np-belt-pulse-head mono">
                <span>
                  {lang === "ta"
                    ? "மாவட்ட அளவிலான செய்தி முன்னிலை"
                    : "INTERIOR WIRE SPOTLIGHT · BEYOND CHENNAI"}
                </span>
                <strong>
                  {wireSpotlight.activeDistrictCount}/38{" "}
                  {lang === "ta" ? "மாவட்டங்கள்" : "DISTRICTS ACTIVE"}
                </strong>
              </div>

              <div className="np-spotlight-split mono">
                <button
                  type="button"
                  className={`np-split-stat ${selectedDistrict === "Chennai" ? "is-active" : ""}`}
                  onClick={() => handleToggleDistrict("Chennai")}
                  title={lang === "ta" ? "சென்னை தொகுப்பைத் திற" : "Open Chennai dossier"}
                >
                  <span>{lang === "ta" ? "சென்னை மெட்ரோ" : "METRO CHENNAI"}</span>
                  <strong>{wireSpotlight.chennaiCount}</strong>
                </button>
                <div className="np-split-stat">
                  <span>{lang === "ta" ? "மற்ற மாவட்டங்கள்" : "INTERIOR DISTRICTS"}</span>
                  <strong>{wireSpotlight.interiorTotal}</strong>
                </div>
                <div className="np-split-stat">
                  <span>{lang === "ta" ? "மாநிலப் பொது" : "STATEWIDE WIRE"}</span>
                  <strong>{wireSpotlight.statewideCount}</strong>
                </div>
              </div>

              {wireSpotlight.topInterior.length > 0 && (
                <div className="np-belt-grid">
                  {wireSpotlight.topInterior.map((item) => {
                    const pct = Math.max(
                      12,
                      Math.round((item.total / wireSpotlight.maxInterior) * 100)
                    );
                    const isSelected = selectedDistrict === item.geo.en;
                    return (
                      <button
                        key={item.geo.en}
                        type="button"
                        className={`np-belt-card ${isSelected ? "is-active" : ""}`}
                        onClick={() => handleToggleDistrict(item.geo.en)}
                        onMouseEnter={() => setHoveredDistrict(item.geo.en)}
                        onMouseLeave={() => setHoveredDistrict(null)}
                      >
                        <div className="np-belt-top mono">
                          <span className="np-belt-name">
                            {item.urgent > 0 && <span className="np-red-dot">●</span>}
                            <span>{lang === "ta" ? item.geo.ta : item.geo.en.toUpperCase()}</span>
                          </span>
                          <strong>{item.total}</strong>
                        </div>
                        <div className="np-belt-bar-track" aria-hidden="true">
                          <div className="np-belt-bar-fill" style={{ width: `${pct}%` }} />
                        </div>
                        <div className="np-belt-sub mono">
                          <span>{item.geo.region.toUpperCase()}</span>
                          <span>
                            {item.urgent > 0
                              ? `${item.urgent} URGENT`
                              : lang === "ta"
                                ? "தொகுப்பு →"
                                : "OPEN →"}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right 6-Col: 38-District Heat Index Ledger */}
          <div className="np-col-6 np-district-index-pane">
            <div className="np-region-tabs" role="tablist" aria-label="Tamil Nadu regions">
              {REGIONS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  role="tab"
                  aria-selected={regionFilter === r.id}
                  className={`np-region-tab mono ${regionFilter === r.id ? "is-active" : ""}`}
                  onClick={() => setRegionFilter(r.id)}
                >
                  {lang === "ta" ? r.ta : r.en}
                </button>
              ))}
            </div>

            <div className="np-district-grid">
              {visibleList.map((d) => {
                const st = statsMap.get(d.en) || { total: 0, urgent: 0 };
                const isSelected = selectedDistrict === d.en;

                return (
                  <button
                    key={d.en}
                    type="button"
                    className={`np-district-cell ${isSelected ? "is-selected" : ""} ${
                      st.total === 0 ? "is-empty" : ""
                    }`}
                    onClick={() => handleToggleDistrict(d.en)}
                    onMouseEnter={() => setHoveredDistrict(d.en)}
                    onMouseLeave={() => setHoveredDistrict(null)}
                  >
                    <span className="np-district-cell-name">
                      {lang === "ta" ? d.ta : d.en}
                      {homeDistrict === d.en && (
                        <span className="np-home-tag mono">
                          {lang === "ta" ? " ★" : " HOME"}
                        </span>
                      )}
                    </span>
                    <span className="np-district-cell-meta mono">
                      {st.urgent > 0 && <span className="np-red-dot">●</span>}
                      <span>{st.total}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            {(() => {
              const regionDistrictSet = new Set(visibleList.map((d) => d.en));
              const regionStories = articles
                .filter((a) => a.district && regionDistrictSet.has(a.district))
                .slice(0, regionFilter === "all" ? 2 : 5);
              if (regionStories.length === 0) return null;

              return (
                <div className="np-region-feed" aria-label="Regional dispatches highlight">
                  <div className="np-region-feed-head mono">
                    <span>
                      {regionFilter === "all"
                        ? lang === "ta"
                          ? "சமீபத்திய மாவட்டச் செய்திகள்"
                          : "LATEST DISTRICT WIRES"
                        : lang === "ta"
                          ? `${REGIONS.find((r) => r.id === regionFilter)?.ta || ""} முக்கியச் செய்திகள்`
                          : `${REGIONS.find((r) => r.id === regionFilter)?.en || ""} · LATEST WIRES`}
                    </span>
                    <span>
                      {articles.filter((a) => a.district && regionDistrictSet.has(a.district)).length}{" "}
                      {lang === "ta" ? "மொத்தம்" : "TOTAL"}
                    </span>
                  </div>
                  <div className="np-region-feed-list">
                    {regionStories.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className="np-region-feed-row"
                        onClick={() => item.district && handleToggleDistrict(item.district)}
                        title={`Filter ledger to ${item.district}`}
                      >
                        <span className="np-tag-outline mono">
                          {(lang === "ta" && item.districtTa ? item.districtTa : item.district || "").toUpperCase()}
                        </span>
                        <span className={`np-region-feed-title ${lang === "ta" ? "is-tamil" : ""}`}>
                          {lang === "ta" ? item.headlineTa || item.headline : item.headline}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      </div>

      {/* Interactive District Slide-Over Spotlight Drawer */}
      {drawerGeo && drawerStats && (
        <div
          className="np-drawer-backdrop"
          role="presentation"
          onClick={() => setDrawerDistrict(null)}
        >
          <aside
            className="np-district-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={`${drawerGeo.en} District Dossier`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="np-drawer-bar mono">
              <div className="np-drawer-bar-left">
                <span className="np-red-stamp">
                  {lang === "ta" ? "மாவட்டப் பதிப்பு" : "DISTRICT DOSSIER"}
                </span>
                <span>{drawerGeo.region.toUpperCase()}</span>
              </div>
              <button
                type="button"
                className="np-modal-close"
                onClick={() => setDrawerDistrict(null)}
                aria-label="Close district drawer"
              >
                <X size={16} strokeWidth={1.75} />
              </button>
            </div>

            <div className="np-drawer-head">
              <div>
                <h3 className={`np-drawer-title ${lang === "ta" ? "is-tamil" : ""}`}>
                  {lang === "ta" ? drawerGeo.ta : drawerGeo.en}
                </h3>
                <p className="np-drawer-sub mono">
                  {lang === "ta" ? drawerGeo.en.toUpperCase() : drawerGeo.ta} · {drawerStats.total}{" "}
                  {lang === "ta" ? "செய்திகள்" : "DISPATCHES"}
                  {drawerStats.urgent > 0 && (
                    <span className="np-drawer-urgent"> · {drawerStats.urgent} URGENT</span>
                  )}
                </p>
              </div>

              {drawerWeather && (
                <div className="np-drawer-weather mono">
                  <CloudLightning size={13} strokeWidth={1.6} />
                  <strong>{drawerWeather.tempC}°C</strong>
                  <span>{lang === "ta" ? drawerWeather.conditionTa : drawerWeather.conditionEn}</span>
                </div>
              )}

              <div className="np-drawer-btn-row mono">
                <button
                  type="button"
                  className={`np-btn np-btn-sm ${homeDistrict === drawerGeo.en ? "np-btn-primary" : "np-btn-outline"}`}
                  onClick={() =>
                    onSetHomeDistrict(homeDistrict === drawerGeo.en ? "" : drawerGeo.en)
                  }
                >
                  <Pin size={13} strokeWidth={1.6} />
                  <span>
                    {homeDistrict === drawerGeo.en
                      ? lang === "ta"
                        ? "என் மாவட்டம் (நீக்கு)"
                        : "PINNED HOME"
                      : lang === "ta"
                        ? "என் மாவட்டமாகப் பொருத்து"
                        : "PIN HOME"}
                  </span>
                </button>

                {drawerArticles.length > 0 && (
                  <button
                    type="button"
                    className={`np-btn np-btn-sm ${speakingPreview ? "np-btn-primary is-red-active" : "np-btn-outline"}`}
                    onClick={() => void toggleDrawerAudioPreview()}
                  >
                    {speakingPreview ? (
                      <Square size={11} strokeWidth={2} fill="currentColor" />
                    ) : (
                      <Volume2 size={13} strokeWidth={1.6} />
                    )}
                    <span>
                      {speakingPreview
                        ? lang === "ta"
                          ? "நிறுத்து"
                          : "STOP AUDIO"
                        : lang === "ta"
                          ? "ஒலிச் சுருக்கம்"
                          : "LISTEN BRIEF"}
                    </span>
                  </button>
                )}
              </div>
            </div>

            <div className="np-drawer-body">
              {drawerArticles.length === 0 ? (
                <div className="np-drawer-empty">
                  <strong className="mono">
                    {lang === "ta" ? "தற்போது செய்திகள் இல்லை" : "WIRE QUIET IN THIS CYCLE"}
                  </strong>
                  <p>
                    {lang === "ta"
                      ? `${drawerGeo.ta} மாவட்டத்திற்கு இந்த 15 நிமிடப் பதிப்பில் புதிய செய்திகள் பதிவாகவில்லை.`
                      : `No breaking dispatches filed for ${drawerGeo.en} in the current 15-minute RSS cycle.`}
                  </p>
                </div>
              ) : (
                <ul className="np-drawer-list">
                  {drawerArticles.map((item) => {
                    const tr = translations[item.id];
                    const cat = CATEGORY_MAP[item.category];
                    const title =
                      lang === "ta"
                        ? tr?.headlineTa || item.headlineTa || item.headline
                        : tr?.headlineEn || item.headline;

                    return (
                      <li key={item.id} className="np-drawer-card">
                        <div className="np-drawer-card-meta mono">
                          <span className="np-tag-outline">
                            {lang === "ta" ? cat.labelTa : cat.shortEn.toUpperCase()}
                          </span>
                          <span>{lang === "ta" ? item.sourceTa : item.source}</span>
                          <span>·</span>
                          <span>{formatRelativeTime(item.publishedAt, lang).toUpperCase()}</span>
                          {item.isImportant && <span className="np-red-stamp">URGENT</span>}
                        </div>

                        <button
                          type="button"
                          className={`np-drawer-card-title ${lang === "ta" ? "is-tamil" : ""}`}
                          onClick={() => {
                            stopPreviewAudio();
                            setDrawerDistrict(null);
                            onSelectArticle(item);
                          }}
                        >
                          <span>{title}</span>
                          <ArrowUpRight size={14} strokeWidth={1.6} className="np-drawer-arrow" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="np-drawer-foot mono">
              <button
                type="button"
                className="np-btn np-btn-primary np-btn-sm"
                onClick={() => {
                  onSelectDistrict(drawerGeo.en);
                  setDrawerDistrict(null);
                  document.getElementById("news-desk")?.scrollIntoView({ behavior: "smooth" });
                }}
              >
                <ArrowDown size={13} strokeWidth={1.75} />
                <span>
                  {lang === "ta" ? "கீழே முழு அட்டவணையில் காண்க" : "FILTER ARCHIVE BELOW"}
                </span>
              </button>
              <button
                type="button"
                className="np-btn np-btn-outline np-btn-sm"
                onClick={() => {
                  onSelectDistrict("");
                  setDrawerDistrict(null);
                }}
              >
                <span>{lang === "ta" ? "அனைத்து மாவட்டங்கள்" : "CLEAR FILTER"}</span>
              </button>
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
