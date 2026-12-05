import { CloudLightning, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import type { AlmanacCity, LanguageCode } from "../types/news";

interface AlmanacStripProps {
  lang: LanguageCode;
  refreshTrigger?: string;
  onSelectCityDistrict: (district: string) => void;
}

/**
 * Live 5-hub Tamil Nadu meteorological strip backed by Open-Meteo telemetry.
 */
export function AlmanacStrip({
  lang,
  refreshTrigger,
  onSelectCityDistrict,
}: AlmanacStripProps) {
  const [cities, setCities] = useState<AlmanacCity[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/almanac")
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { cities?: AlmanacCity[] } | null) => {
        if (!cancelled && json?.cities && json.cities.length > 0) {
          setCities(json.cities);
        }
      })
      .catch(() => {
        // Non-critical strip; stay silent on transient network errors
      });

    return () => {
      cancelled = true;
    };
  }, [refreshTrigger]);

  if (cities.length === 0) return null;

  return (
    <section className="np-almanac-wrap" aria-label="Tamil Nadu 5-city live weather almanac">
      <div className="np-container">
        <div className="np-almanac-bar">
          <div className="np-almanac-head mono">
            <span>{lang === "ta" ? "தமிழக வானிலை" : "TN 5-HUB WEATHER"}</span>
          </div>

          <div className="np-almanac-grid">
            {cities.map((c) => (
              <button
                key={c.cityEn}
                type="button"
                className={`np-almanac-cell ${c.isRain ? "is-rain" : ""}`}
                onClick={() => onSelectCityDistrict(c.district)}
                title={`Filter dispatches & highlight ${c.district} on the 38-district map`}
              >
                <span className="np-almanac-city">
                  {lang === "ta" ? c.cityTa : c.cityEn.toUpperCase()}
                </span>
                <span className="np-almanac-temp mono">{c.tempC}°C</span>
                <span className="np-almanac-cond mono">
                  {c.isRain ? (
                    <CloudLightning size={12} strokeWidth={1.75} />
                  ) : (
                    <Sun size={12} strokeWidth={1.5} />
                  )}
                  <span>{lang === "ta" ? c.conditionTa : c.conditionEn}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
