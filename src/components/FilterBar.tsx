import { Filter, LayoutGrid, MapPin, Newspaper, Search, Table2, TrendingUp, X } from "lucide-react";
import { UI_STRINGS } from "../data/i18n";
import type { FeedViewMode, LanguageCode, NewsFilters, TrendingTopic } from "../types/news";

interface FilterBarProps {
  lang: LanguageCode;
  filters: NewsFilters;
  onChange: (next: NewsFilters) => void;
  availableDistricts: string[];
  availableSources: string[];
  resultCount: number;
  viewMode: FeedViewMode;
  onChangeViewMode: (mode: FeedViewMode) => void;
  trendingTopics?: TrendingTopic[];
  onSelectTopic?: (topic: TrendingTopic) => void;
  hideViewSwitcher?: boolean;
  hideTrending?: boolean;
}

export function FilterBar({
  lang,
  filters,
  onChange,
  availableDistricts,
  availableSources,
  resultCount,
  viewMode,
  onChangeViewMode,
  trendingTopics = [],
  onSelectTopic,
  hideViewSwitcher = false,
  hideTrending = false,
}: FilterBarProps) {
  const t = UI_STRINGS[lang];

  const hasActiveFilters =
    Boolean(filters.query.trim()) ||
    Boolean(filters.district) ||
    Boolean(filters.source) ||
    filters.importantOnly;

  const clearAll = () =>
    onChange({
      query: "",
      district: "",
      source: "",
      importantOnly: false,
    });

  return (
    <section className="np-filter-bar" aria-label="Search and filter dispatches">
      <div className="np-search-row">
        <Search size={16} strokeWidth={1.5} className="np-search-icon" aria-hidden="true" />
        <input
          type="search"
          className="np-input-line mono"
          value={filters.query}
          onChange={(e) => onChange({ ...filters, query: e.target.value })}
          placeholder={t.searchPlaceholder}
          aria-label={t.searchPlaceholder}
        />
        {filters.query && (
          <button
            type="button"
            className="np-icon-btn"
            onClick={() => onChange({ ...filters, query: "" })}
            aria-label="Clear search"
          >
            <X size={14} strokeWidth={1.5} />
          </button>
        )}
      </div>

      <div className="np-filter-controls">
        <div className="np-select-wrap">
          <MapPin size={14} strokeWidth={1.5} className="np-select-icon" aria-hidden="true" />
          <select
            className="np-select mono"
            value={filters.district}
            onChange={(e) => onChange({ ...filters, district: e.target.value })}
            aria-label={t.allDistricts}
          >
            <option value="">{t.allDistricts}</option>
            {availableDistricts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div className="np-select-wrap">
          <Newspaper size={14} strokeWidth={1.5} className="np-select-icon" aria-hidden="true" />
          <select
            className="np-select mono"
            value={filters.source}
            onChange={(e) => onChange({ ...filters, source: e.target.value })}
            aria-label={t.allSources}
          >
            <option value="">{t.allSources}</option>
            {availableSources.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          className={`np-btn ${filters.importantOnly ? "np-btn-primary is-red-active" : "np-btn-outline"}`}
          onClick={() =>
            onChange({ ...filters, importantOnly: !filters.importantOnly })
          }
          aria-pressed={filters.importantOnly}
        >
          <span>{t.importantOnly}</span>
        </button>

        {hasActiveFilters && (
          <button type="button" className="np-btn np-btn-ghost" onClick={clearAll}>
            <Filter size={13} strokeWidth={1.5} />
            <span>{t.clearFilters}</span>
          </button>
        )}

        {!hideViewSwitcher && (
          <div className="np-view-group" role="group" aria-label="View mode">
            <button
              type="button"
              className={`np-view-btn mono ${viewMode === "table" ? "is-active" : ""}`}
              onClick={() => onChangeViewMode("table")}
              aria-pressed={viewMode === "table"}
            >
              <Table2 size={14} strokeWidth={1.5} />
              <span>{t.tableView.toUpperCase()}</span>
            </button>
            <button
              type="button"
              className={`np-view-btn mono ${viewMode === "grid" ? "is-active" : ""}`}
              onClick={() => onChangeViewMode("grid")}
              aria-pressed={viewMode === "grid"}
            >
              <LayoutGrid size={14} strokeWidth={1.5} />
              <span>{t.gridView.toUpperCase()}</span>
            </button>
          </div>
        )}

        <span className="np-count-tag mono">
          {resultCount} {t.storiesCount.toUpperCase()}
        </span>
      </div>

      {!hideTrending && trendingTopics.length > 0 && (
        <div className="np-trending-row" aria-label="Trending news topics">
          <span className="np-trending-label mono">
            <TrendingUp size={12} strokeWidth={1.75} />
            <span>{lang === "ta" ? "டிரெண்டிங்:" : "TRENDING NOW:"}</span>
          </span>
          <div className="np-trending-chips">
            {trendingTopics.map((topic) => {
              const isActive = filters.query.trim().toLowerCase() === topic.query.toLowerCase();
              return (
                <button
                  key={topic.label}
                  type="button"
                  className={`np-trending-chip mono ${isActive ? "is-active" : ""}`}
                  onClick={() => {
                    if (isActive) {
                      onChange({ ...filters, query: "" });
                    } else if (onSelectTopic) {
                      onSelectTopic(topic);
                    } else {
                      onChange({ ...filters, query: topic.query });
                    }
                  }}
                >
                  {topic.urgentCount > 0 && <span className="np-red-dot">●</span>}
                  <span>#{topic.label}</span>
                  <span className="np-trending-count">{topic.count}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
