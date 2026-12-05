import { AlertTriangle, ChevronDown, ChevronUp, RefreshCw } from "lucide-react";
import { useState } from "react";
import { UI_STRINGS } from "../data/i18n";
import type { FeedStatus, LanguageCode } from "../types/news";

interface ErrorBannerProps {
  lang: LanguageCode;
  error: string | null;
  sourcesStatus?: FeedStatus[];
  failedFeeds?: number;
  onRetry: () => void;
}

export function ErrorBanner({
  lang,
  error,
  sourcesStatus = [],
  failedFeeds = 0,
  onRetry,
}: ErrorBannerProps) {
  const t = UI_STRINGS[lang];
  const [showDetails, setShowDetails] = useState(false);

  if (error) {
    return (
      <div className="np-container np-banner-wrap">
        <div className="np-alert is-critical" role="alert">
          <div className="np-alert-main">
            <AlertTriangle size={18} strokeWidth={1.5} />
            <div className="np-alert-text">
              <strong>{t.errorTitle}</strong>
              <p>{error}</p>
            </div>
            <button type="button" className="np-btn np-btn-primary" onClick={onRetry}>
              <RefreshCw size={14} strokeWidth={1.5} />
              <span>{t.retry}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (failedFeeds > 0 && sourcesStatus.length > 0) {
    const failedList = sourcesStatus.filter((s) => !s.ok);
    const okCount = sourcesStatus.length - failedFeeds;

    return (
      <div className="np-container np-banner-wrap">
        <div className="np-alert is-warning" role="status">
          <div className="np-alert-main">
            <AlertTriangle size={16} strokeWidth={1.5} />
            <div className="np-alert-text mono">
              <span>
                {t.partialWarning.toUpperCase()} ({okCount}/{sourcesStatus.length} ACTIVE)
              </span>
            </div>
            <button
              type="button"
              className="np-icon-btn mono"
              onClick={() => setShowDetails((prev) => !prev)}
            >
              <span>{t.viewSources.toUpperCase()}</span>
              {showDetails ? <ChevronUp size={14} strokeWidth={1.5} /> : <ChevronDown size={14} strokeWidth={1.5} />}
            </button>
          </div>

          {showDetails && (
            <div className="np-alert-details mono">
              {failedList.map((feed) => (
                <span key={feed.id} className="np-tag-outline">
                  {feed.sourceName}: {feed.error || "Unavailable"}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return null;
}
