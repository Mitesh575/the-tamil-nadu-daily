import type { LanguageCode } from "../types/news";

/**
 * Format an ISO timestamp into a concise relative string ("14m ago", "2h ago")
 * plus an exact IST formatted timestamp for tooltips and footers.
 */
export function formatRelativeTime(isoDate: string, lang: LanguageCode): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";

  const diffMs = Math.max(0, Date.now() - date.getTime());
  const mins = Math.floor(diffMs / 60000);
  const hours = Math.floor(mins / 60);
  const days = Math.floor(hours / 24);

  if (lang === "ta") {
    if (mins < 1) return "இப்போது";
    if (mins < 60) return `${mins} நிமிடம் முன்`;
    if (hours < 24) return `${hours} மணி முன்`;
    return `${days} நாள் முன்`;
  }

  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
}

export function formatExactIst(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date) + " IST";
}

export function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.floor(msRemaining / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
