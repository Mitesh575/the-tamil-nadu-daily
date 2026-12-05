import type { ArticleDetailResponse } from "../types.js";

interface CachedEntry {
  data: ArticleDetailResponse;
  expiresAt: number;
}

const CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_CACHE_ENTRIES = 400;
const articleCache = new Map<string, CachedEntry>();
const inflightExtractions = new Map<string, Promise<ArticleDetailResponse>>();

const BOILERPLATE_PATTERNS = [
  /subscribed with another email/i,
  /logout and login/i,
  /subscribe to continue/i,
  /already a subscriber/i,
  /download .* app/i,
  /choose language/i,
  /read more at:/i,
  /follow us on/i,
  /follow us\s+facebook/i,
  /^trending:/i,
  /interested in this article or have questions/i,
  /fill in your details below/i,
  /watch live tv/i,
  /top playlists/i,
  /terms of service|privacy policy|cookie policy/i,
  /all rights reserved/i,
  /keep watching news18/i,
];

const BAD_IMAGE_PATTERNS = [
  /logo/i,
  /favicon/i,
  /placeholder/i,
  /no[-_]?image/i,
  /sprite/i,
  /thfooterlogo/i,
  /amp-og-image/i,
  /\/theme\/images\//i,
  /googleusercontent\.com/i,
  /\.svg(\?|$)/i,
];

const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-IN,en;q=0.9,ta;q=0.8",
};

function decodeEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

function stripTags(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

export function isSafePublicUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host.endsWith(".local")
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Reject obvious logo/placeholder URLs and tiny (< 3 KB) icon thumbnails such as
 * News18's 980-byte "[...]" placeholder JPEG.
 */
export async function validateNewsImageUrl(rawUrl?: string): Promise<string | undefined> {
  if (!rawUrl) return undefined;
  const safe = isSafePublicUrl(rawUrl);
  if (!safe) return undefined;
  if (BAD_IMAGE_PATTERNS.some((rx) => rx.test(rawUrl))) return undefined;

  try {
    const head = await fetch(safe.toString(), {
      method: "HEAD",
      headers: { "User-Agent": BROWSER_HEADERS["User-Agent"] },
      signal: AbortSignal.timeout(1200),
    });
    if (!head.ok) return undefined;
    const ctype = head.headers.get("content-type") || "";
    if (ctype && !ctype.startsWith("image/")) return undefined;
    const lenStr = head.headers.get("content-length");
    if (lenStr && Number(lenStr) > 0 && Number(lenStr) < 3000) {
      return undefined;
    }
  } catch {
    // If HEAD fails/times out on a non-bad domain, let the browser attempt loading it
  }
  return rawUrl;
}

/**
 * Resolve an opaque news.google.com/rss/articles/... redirect wrapper to the
 * underlying publisher URL using Google News's public batchexecute RPC.
 */
async function resolveGoogleNewsUrl(gnewsUrl: string): Promise<string | null> {
  try {
    const res = await fetch(gnewsUrl, {
      headers: BROWSER_HEADERS,
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const html = await res.text();

    const sg = html.match(/data-n-a-sg="([^"]+)"/)?.[1];
    const ts = html.match(/data-n-a-ts="([^"]+)"/)?.[1];
    const id = gnewsUrl.match(/\/articles\/([^?]+)/)?.[1];
    if (!sg || !ts || !id) return null;

    const inner = JSON.stringify([
      "garturlreq",
      [
        ["X", "X", ["X", "X"], null, null, 1, 1, "US:en", null, 1, null, null, null, null, null, 0, 1],
        "X",
        "X",
        1,
        [1, 1, 1],
        1,
        1,
        null,
        0,
        0,
        null,
        0,
      ],
      id,
      Number(ts),
      sg,
    ]);

    const formBody = new URLSearchParams({
      "f.req": JSON.stringify([[["Fbv4je", inner]]]),
    });

    const rpcRes = await fetch(
      "https://news.google.com/_/DotsSplashUi/data/batchexecute",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
          "User-Agent": BROWSER_HEADERS["User-Agent"],
        },
        body: formBody.toString(),
        signal: AbortSignal.timeout(6000),
      }
    );

    if (!rpcRes.ok) return null;
    const text = await rpcRes.text();

    // Parse batchexecute JSON payload first (immune to escaped query chars like \u003d)
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("[[")) continue;
      try {
        const outer = JSON.parse(trimmed) as unknown[];
        for (const item of outer) {
          if (!Array.isArray(item) || item[0] !== "wrb.fr" || typeof item[2] !== "string") {
            continue;
          }
          const innerArr = JSON.parse(item[2]) as unknown[];
          if (innerArr[0] === "garturlres" && typeof innerArr[1] === "string") {
            const candidate = innerArr[1];
            if (isSafePublicUrl(candidate)) return candidate;
          }
        }
      } catch {
        // Fall through to regex fallback
      }
    }

    const match = text.match(/\\?"garturlres\\?",\s*\\?"(https?:\/\/[^"\\]*(?:\\.[^"\\]*)*)\\?"/);
    const resolved = match?.[1]
      ?.replace(/\\\\u003d|\\u003d/gi, "=")
      .replace(/\\\\u0026|\\u0026/gi, "&")
      .replace(/\\\//g, "/");
    return resolved && isSafePublicUrl(resolved) ? resolved : null;
  } catch {
    return null;
  }
}

function cleanPromoBoilerplate(text: string): string {
  return decodeEntities(text)
    .replace(/(?:👉|\?{2,})?\s*WATCH LIVE TV[\s\S]*/i, "")
    .replace(/Follow US\s*:[\s\S]*/i, "")
    .replace(/Top Playlists[\s\S]*/i, "")
    .replace(/Connect with Website:[\s\S]*/i, "")
    .replace(/About Channel:[\s\S]*/i, "")
    .replace(/Download our News18 Mobile App[\s\S]*/i, "")
    .replace(/Trending:\s*[\s\S]*?advertisement\s+/i, "")
    .replace(/\|\s*ID_[A-Z0-9_]+.*$/i, "")
    .replace(/\s*\|\s*\|\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function splitIntoParagraphs(bodyText: string): string[] {
  const cleaned = decodeEntities(bodyText)
    .replace(/\r\n/g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim();

  if (!cleaned) return [];

  let parts = cleaned
    .split(/\n+/)
    .map((p) => cleanPromoBoilerplate(p))
    .filter((p) => p.length >= 35 && !BOILERPLATE_PATTERNS.some((rx) => rx.test(p)));

  if (parts.length === 1 && parts[0].length > 480) {
    const sentences = parts[0].match(/[^.!?]+[.!?]+(?:\s|$)/g) || [parts[0]];
    const grouped: string[] = [];
    for (let i = 0; i < sentences.length; i += 3) {
      const chunk = sentences.slice(i, i + 3).join("").trim();
      if (chunk) grouped.push(chunk);
    }
    parts = grouped;
  }

  return parts.slice(0, 24);
}

function extractFromJsonLd(html: string): {
  title?: string;
  author?: string;
  imageUrl?: string;
  paragraphs: string[];
} {
  const scripts =
    html.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
  let title: string | undefined;
  let author: string | undefined;
  let imageUrl: string | undefined;
  let paragraphs: string[] = [];

  const inspectNode = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      node.forEach(inspectNode);
      return;
    }
    const obj = node as Record<string, unknown>;
    if (Array.isArray(obj["@graph"])) {
      obj["@graph"].forEach(inspectNode);
    }

    const typeVal = String(obj["@type"] || "");
    if (/NewsArticle|Article|ReportageNewsArticle|VideoObject/i.test(typeVal)) {
      if (typeof obj.headline === "string" && !title) {
        title = decodeEntities(obj.headline).trim();
      }
      if (!author && obj.author) {
        if (typeof obj.author === "string") {
          author = obj.author.trim();
        } else if (Array.isArray(obj.author) && obj.author[0] && typeof (obj.author[0] as any).name === "string") {
          author = String((obj.author[0] as any).name).trim();
        } else if (typeof (obj.author as any).name === "string") {
          author = String((obj.author as any).name).trim();
        }
      }
      if (!imageUrl && obj.image) {
        if (typeof obj.image === "string") {
          imageUrl = obj.image;
        } else if (Array.isArray(obj.image) && typeof obj.image[0] === "string") {
          imageUrl = obj.image[0];
        } else if (Array.isArray(obj.image) && typeof (obj.image[0] as any)?.url === "string") {
          imageUrl = String((obj.image[0] as any).url);
        } else if (typeof (obj.image as any)?.url === "string") {
          imageUrl = String((obj.image as any).url);
        }
      }
      if (typeof obj.articleBody === "string" && obj.articleBody.trim().length > 60) {
        const extracted = splitIntoParagraphs(obj.articleBody);
        if (extracted.length > paragraphs.length) {
          paragraphs = extracted;
        }
      } else if (
        paragraphs.length === 0 &&
        typeof obj.description === "string" &&
        obj.description.trim().length > 60
      ) {
        paragraphs = splitIntoParagraphs(obj.description);
      }
    }
  };

  for (const rawScript of scripts) {
    const jsonMatch = rawScript.match(/>([\s\S]*?)<\/script>/i);
    if (!jsonMatch?.[1]) continue;
    try {
      const parsed = JSON.parse(jsonMatch[1].trim());
      inspectNode(parsed);
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }

  return { title, author, imageUrl, paragraphs };
}

function extractMetaTag(html: string, key: string): string | undefined {
  const rx1 = new RegExp(
    `<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']+)["']`,
    "i"
  );
  const rx2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${key}["']`,
    "i"
  );
  const val = html.match(rx1)?.[1] || html.match(rx2)?.[1];
  return val ? decodeEntities(val).trim() : undefined;
}

function extractNextDataMedia(html: string, targetUrl: string): {
  videoUrl?: string;
  description?: string;
} {
  const nextScript = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i)?.[1];
  if (!nextScript) return {};

  // Match the first MP4 video_url associated with the News18 video page
  const slugId = targetUrl.match(/-(\d+)\.html/)?.[1];
  const videoMatches = Array.from(
    nextScript.matchAll(/"video_url"\s*:\s*"(https?:[^"]+\.mp4)"/gi)
  ).map((m) => m[1]);

  let videoUrl = videoMatches[0];
  if (slugId && videoMatches.length > 1) {
    // Check nearby context for matching headline/id if multiple videos appear
    const idx = nextScript.indexOf(slugId);
    if (idx !== -1) {
      const slice = nextScript.slice(Math.max(0, idx - 1200), idx + 1200);
      const localMatch = slice.match(/"video_url"\s*:\s*"(https?:[^"]+\.mp4)"/i);
      if (localMatch?.[1]) videoUrl = localMatch[1];
    }
  }

  return { videoUrl };
}

function extractSemanticParagraphs(html: string): string[] {
  const articleBlock =
    html.match(/<article[^>]*>([\s\S]*?)<\/article>/i)?.[1] ||
    html.match(/<main[^>]*>([\s\S]*?)<\/main>/i)?.[1] ||
    html;

  const cleanedBlock = articleBlock.replace(
    /<(script|style|nav|header|footer|aside|noscript)[^>]*>[\s\S]*?<\/\1>/gi,
    " "
  );

  const rawPs = cleanedBlock.match(/<p[^>]*>([\s\S]*?)<\/p>/gi) || [];
  const seen = new Set<string>();
  const paragraphs: string[] = [];

  for (const pTag of rawPs) {
    const text = cleanPromoBoilerplate(stripTags(pTag));
    if (text.length < 50) continue;
    if (BOILERPLATE_PATTERNS.some((rx) => rx.test(text))) continue;
    if (seen.has(text)) continue;
    seen.add(text);
    paragraphs.push(text);
    if (paragraphs.length >= 20) break;
  }

  return paragraphs;
}

/**
 * Fetch and extract clean full-article paragraphs, video, and validated lead image
 * for any public news URL (including Google News URL resolution).
 */
export async function extractArticleDetails(rawUrl: string): Promise<ArticleDetailResponse> {
  const safeInitial = isSafePublicUrl(rawUrl);
  if (!safeInitial) {
    return {
      url: rawUrl,
      paragraphs: [],
      readingMinutes: 1,
      extracted: false,
      fallbackReason: "Invalid or unsupported article URL.",
    };
  }

  const cacheKey = safeInitial.toString();
  const now = Date.now();
  const cached = articleCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  const existingInflight = inflightExtractions.get(cacheKey);
  if (existingInflight) {
    return existingInflight;
  }

  const work = runExtractArticleDetails(cacheKey, now);
  inflightExtractions.set(cacheKey, work);
  try {
    return await work;
  } finally {
    inflightExtractions.delete(cacheKey);
  }
}

async function runExtractArticleDetails(cacheKey: string, now: number): Promise<ArticleDetailResponse> {
  let fetchTarget = cacheKey;
  if (new URL(cacheKey).hostname.includes("news.google.com")) {
    const resolved = await resolveGoogleNewsUrl(fetchTarget);
    if (!resolved) {
      return {
        url: fetchTarget,
        paragraphs: [],
        readingMinutes: 1,
        extracted: false,
        fallbackReason:
          "This story is hosted via Google News. Use Open Original Edition to view the publisher page.",
      };
    }
    fetchTarget = resolved;
  }

  try {
    const response = await fetch(fetchTarget, {
      headers: BROWSER_HEADERS,
      signal: AbortSignal.timeout(8500),
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403 || response.status === 429) {
        return {
          url: fetchTarget,
          paragraphs: [],
          readingMinutes: 1,
          extracted: false,
          fallbackReason: `This publisher restricts embedded reading (HTTP ${response.status}). Use "Open Original Edition" to read the complete article directly on their site.`,
        };
      }
      throw new Error(`Publisher returned HTTP ${response.status}`);
    }

    const html = await response.text();
    const ld = extractFromJsonLd(html);
    let paragraphs = ld.paragraphs;

    if (paragraphs.length < 2) {
      const semantic = extractSemanticParagraphs(html);
      if (semantic.length > paragraphs.length) {
        paragraphs = semantic;
      }
    }

    const rawOgDesc =
      extractMetaTag(html, "og:description") || extractMetaTag(html, "description");
    const ogDesc = rawOgDesc ? cleanPromoBoilerplate(rawOgDesc) : undefined;
    if (paragraphs.length === 0 && ogDesc && ogDesc.length > 35) {
      paragraphs = [ogDesc];
    }

    const finalPageUrl = response.url || fetchTarget;
    const title = ld.title || extractMetaTag(html, "og:title");
    const author = ld.author || extractMetaTag(html, "author");
    const rawImageCandidate =
      ld.imageUrl || extractMetaTag(html, "og:image") || extractMetaTag(html, "twitter:image");
    let resolvedImageCandidate = rawImageCandidate;
    if (rawImageCandidate && !/^https?:\/\//i.test(rawImageCandidate)) {
      try {
        resolvedImageCandidate = new URL(rawImageCandidate, finalPageUrl).toString();
      } catch {
        resolvedImageCandidate = undefined;
      }
    }
    const imageUrl = await validateNewsImageUrl(resolvedImageCandidate);

    const { videoUrl } = extractNextDataMedia(html, fetchTarget);

    const wordCount = paragraphs.join(" ").split(/\s+/).filter(Boolean).length;
    const readingMinutes = Math.max(1, Math.ceil(wordCount / 200));

    const result: ArticleDetailResponse = {
      url: response.url || fetchTarget,
      title,
      author,
      imageUrl,
      videoUrl,
      paragraphs,
      readingMinutes,
      extracted: paragraphs.length > 0 || Boolean(videoUrl),
      fallbackReason:
        paragraphs.length === 0 && !videoUrl
          ? "Full article text could not be extracted from this publisher page."
          : undefined,
    };

    if (articleCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = articleCache.keys().next().value;
      if (oldestKey) articleCache.delete(oldestKey);
    }
    articleCache.set(cacheKey, { data: result, expiresAt: now + CACHE_TTL_MS });
    return result;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to load article page";
    return {
      url: fetchTarget,
      paragraphs: [],
      readingMinutes: 1,
      extracted: false,
      fallbackReason: msg,
    };
  }
}
