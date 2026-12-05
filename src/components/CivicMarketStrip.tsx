import { Coins, Droplets, Fuel, RefreshCw, TrendingDown, TrendingUp } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { CivicMarketResponse, LanguageCode } from "../types/news";
import { formatExactIst } from "../utils/formatTime";

interface CivicMarketStripProps {
  lang: LanguageCode;
  refreshTrigger?: string;
}

function formatInr(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "—";
  return `₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(val)}`;
}

export function CivicMarketStrip({ lang, refreshTrigger }: CivicMarketStripProps) {
  const [data, setData] = useState<CivicMarketResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const loadMarket = useCallback(async (force = false) => {
    setLoading(true);
    try {
      const res = await fetch(force ? "/api/civic-market?refresh=1" : "/api/civic-market");
      if (!res.ok) return;
      const json = (await res.json()) as CivicMarketResponse;
      setData(json);
    } catch {
      // Non-critical civic strip; fail silently
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMarket(false);
  }, [loadMarket, refreshTrigger]);

  if (!data) return null;

  const mettur = data.dams[0];
  const otherDams = data.dams.slice(1);

  const renderDelta = (delta: number | null) => {
    if (delta === null || delta === 0) return null;
    const isUp = delta > 0;
    return (
      <span className={`np-mkt-delta mono ${isUp ? "is-up" : "is-down"}`}>
        {isUp ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
        <span>
          {isUp ? "+" : ""}
          {formatInr(delta)}
        </span>
      </span>
    );
  };

  return (
    <section
      className="np-market-wrap"
      aria-label={lang === "ta" ? "சென்னை தங்கம், வெள்ளி, எரிபொருள் & அணை நிலவரம்" : "Daily Tamil Nadu Civic and Market Strip"}
    >
      <div className="np-container">
        <div className="np-market-box">
          <div className="np-market-bar">
            <div className="np-market-head mono">
              <span className="np-red-stamp">
                {lang === "ta" ? "சந்தை & அணை" : "LIVE MARKET & CIVIC"}
              </span>
              <span>{lang === "ta" ? data.locationTa : data.locationEn.toUpperCase()}</span>
            </div>

            <div className="np-market-cells">
              {/* 24K Gold */}
              <div className="np-market-cell">
                <span className="np-mkt-label mono">
                  <Coins size={12} strokeWidth={1.6} />
                  <span>{lang === "ta" ? "24K தங்கம் (1g)" : "24K GOLD (1G)"}</span>
                </span>
                <div className="np-mkt-value-row">
                  <strong className="np-mkt-value mono">{formatInr(data.gold24kPerGm)}</strong>
                  {renderDelta(data.gold24kDelta)}
                </div>
              </div>

              {/* 22K Gold */}
              <div className="np-market-cell">
                <span className="np-mkt-label mono">
                  <Coins size={12} strokeWidth={1.6} />
                  <span>{lang === "ta" ? "22K ஆபரணத் தங்கம்" : "22K GOLD (1G)"}</span>
                </span>
                <div className="np-mkt-value-row">
                  <strong className="np-mkt-value mono">{formatInr(data.gold22kPerGm)}</strong>
                  {renderDelta(data.gold22kDelta)}
                </div>
              </div>

              {/* Silver */}
              <div className="np-market-cell">
                <span className="np-mkt-label mono">
                  <Coins size={12} strokeWidth={1.6} />
                  <span>{lang === "ta" ? "வெள்ளி (1g / 1kg)" : "SILVER (1G / 1KG)"}</span>
                </span>
                <div className="np-mkt-value-row">
                  <strong className="np-mkt-value mono">{formatInr(data.silverPerGm)}</strong>
                  {data.silverPerKg && (
                    <span className="np-mkt-sub mono">{formatInr(data.silverPerKg)}/kg</span>
                  )}
                </div>
              </div>

              {/* Petrol & Diesel */}
              <div className="np-market-cell">
                <span className="np-mkt-label mono">
                  <Fuel size={12} strokeWidth={1.6} />
                  <span>{lang === "ta" ? "பெட்ரோல் · டீசல்" : "PETROL · DIESEL"}</span>
                </span>
                <div className="np-mkt-value-row mono">
                  <strong className="np-mkt-value">{formatInr(data.petrolPerLtr)}</strong>
                  <span className="np-mkt-sep">·</span>
                  <strong className="np-mkt-value">{formatInr(data.dieselPerLtr)}</strong>
                  <span className="np-mkt-sub">/L</span>
                </div>
              </div>

              {/* Dam / Reservoir Levels */}
              <div className="np-market-cell is-dam-cell">
                <span className="np-mkt-label mono">
                  <Droplets size={12} strokeWidth={1.6} />
                  <span>
                    {mettur
                      ? lang === "ta"
                        ? mettur.nameTa
                        : `${mettur.nameEn.toUpperCase()} DAM`
                      : lang === "ta"
                        ? "அணை நீர்மட்டம்"
                        : "TN RESERVOIRS"}
                  </span>
                </span>
                <div className="np-mkt-value-row mono">
                  {mettur?.levelFt !== undefined ? (
                    <strong className="np-mkt-value">
                      {mettur.levelFt} / {mettur.fullFt} ft
                    </strong>
                  ) : mettur?.dischargeM3s !== undefined ? (
                    <strong className="np-mkt-value">{mettur.dischargeM3s} m³/s</strong>
                  ) : (
                    <strong className="np-mkt-value">—</strong>
                  )}
                  {otherDams.length > 0 && (
                    <span className="np-mkt-sub">
                      {otherDams
                        .filter((d) => d.levelFt !== undefined || d.dischargeM3s !== undefined)
                        .map((d) => {
                          const label = lang === "ta" ? d.nameTa : d.nameEn.split(" ")[0];
                          if (d.levelFt !== undefined) {
                            return `${label}: ${d.levelFt}/${d.fullFt}ft`;
                          }
                          return `${label}: ${d.dischargeM3s}m³/s`;
                        })
                        .join(" · ")}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              className="np-market-refresh mono"
              onClick={() => void loadMarket(true)}
              disabled={loading}
              title={lang === "ta" ? "சந்தை விலையைப் புதுப்பிக்கவும்" : "Refresh live market rates"}
              aria-label="Refresh live civic and market prices"
            >
              <RefreshCw size={12} className={loading ? "spin-icon" : ""} />
            </button>
          </div>

          <div className="np-market-foot mono">
            <span>
              {data.spot.xauUsd ? `GLOBAL SPOT: XAU $${data.spot.xauUsd}/oz` : ""}
              {data.spot.xagUsd ? ` · XAG $${data.spot.xagUsd}/oz` : ""}
              {data.spot.usdInr ? ` · USD/INR ₹${data.spot.usdInr}` : ""}
              {data.spot.brentUsd ? ` · BRENT $${data.spot.brentUsd}` : ""}
            </span>
            <span>
              {data.sources.join(" · ")} · {formatExactIst(data.updatedAt)}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
