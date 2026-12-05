import type { LanguageCode } from "../types.js";

/**
 * Lightweight in-memory translation cache (EN <-> TA) using Google Translate's
 * public GTX endpoint with graceful fallback when offline or rate-limited.
 */
const translationCache = new Map<string, string>();
const MAX_CACHE_SIZE = 1500;

function makeCacheKey(text: string, from: LanguageCode, to: LanguageCode): string {
  return `${from}:${to}:${text}`;
}

export async function translateText(
  text: string,
  from: LanguageCode,
  to: LanguageCode
): Promise<string> {
  const trimmed = text.trim();
  if (!trimmed || from === to) return trimmed;

  const key = makeCacheKey(trimmed, from, to);
  const cached = translationCache.get(key);
  if (cached) return cached;

  try {
    const url = new URL("https://translate.googleapis.com/translate_a/single");
    url.searchParams.set("client", "gtx");
    url.searchParams.set("sl", from);
    url.searchParams.set("tl", to);
    url.searchParams.set("dt", "t");
    url.searchParams.set("q", trimmed);

    const res = await fetch(url.toString(), {
      headers: { "User-Agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(4500),
    });

    if (!res.ok) return trimmed;
    const data = (await res.json()) as unknown[];
    const segments = Array.isArray(data?.[0]) ? (data[0] as unknown[][]) : [];
    const translated = segments
      .map((seg) => (typeof seg?.[0] === "string" ? seg[0] : ""))
      .join("")
      .trim();

    if (translated) {
      if (translationCache.size >= MAX_CACHE_SIZE) {
        const oldestKey = translationCache.keys().next().value;
        if (oldestKey) translationCache.delete(oldestKey);
      }
      translationCache.set(key, translated);
      return translated;
    }
  } catch {
    // Graceful fallback: return original text when network/translation fails
  }

  return trimmed;
}

/**
 * Translate a batch of items concurrently (bounded concurrency to stay polite).
 */
export async function translateBatch(
  items: Array<{ id: string; headline: string; summary: string; from: LanguageCode; to: LanguageCode }>
): Promise<Record<string, { headline: string; summary: string }>> {
  const result: Record<string, { headline: string; summary: string }> = {};
  const CONCURRENCY = 6;

  for (let i = 0; i < items.length; i += CONCURRENCY) {
    const chunk = items.slice(i, i + CONCURRENCY);
    await Promise.all(
      chunk.map(async (item) => {
        const [headline, summary] = await Promise.all([
          translateText(item.headline, item.from, item.to),
          item.summary ? translateText(item.summary, item.from, item.to) : Promise.resolve(""),
        ]);
        result[item.id] = { headline, summary };
      })
    );
  }

  return result;
}

/**
 * Translate an array of full-article paragraphs with bounded concurrency.
 */
export async function translateParagraphs(
  paragraphs: string[],
  from: LanguageCode,
  to: LanguageCode
): Promise<string[]> {
  if (from === to) return paragraphs;
  const bounded = paragraphs.slice(0, 18);
  const translated: string[] = new Array(bounded.length);
  const CONCURRENCY = 4;

  for (let i = 0; i < bounded.length; i += CONCURRENCY) {
    const slice = bounded.slice(i, i + CONCURRENCY);
    await Promise.all(
      slice.map(async (text, offset) => {
        translated[i + offset] = await translateText(text, from, to);
      })
    );
  }

  return translated;
}
