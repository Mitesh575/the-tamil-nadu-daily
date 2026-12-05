import { XMLParser } from "fast-xml-parser";
import type { FeedConfig, FeedStatus } from "../types.js";

export interface RawFeedItem {
  title: string;
  summary: string;
  fullSummary: string;
  link: string;
  publishedAt: Date;
  imageUrl?: string;
  publisherOverride?: string;
  feed: FeedConfig;
}

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  trimValues: true,
});

/**
 * Decode common named and numeric HTML entities cleanly.
 */
function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

/**
 * Strip HTML tags, News18 YouTube boilerplate, and excessive whitespace into a crisp summary.
 */
function cleanSummary(raw: string, fallbackTitle: string): { preview: string; full: string } {
  if (!raw) return { preview: "", full: "" };
  let text = decodeHtmlEntities(raw);
  text = text.replace(/<[^>]+>/g, " ");
  // Remove News18 Tamil YouTube channel promo boilerplate & ID tags
  text = text
    .replace(/👉\s*WATCH LIVE TV[\s\S]*/i, "")
    .replace(/Follow US\s*:[\s\S]*/i, "")
    .replace(/Top Playlists[\s\S]*/i, "")
    .replace(/Download our News18 Mobile App[\s\S]*/i, "")
    .replace(/View full coverage on Google News/gi, "")
    .replace(/\|\s*ID_[A-Z0-9_]+.*$/i, "")
    .replace(/(\s*\|\s*){2,}/g, " · ")
    .replace(/\s*\|\s*$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  // If summary is empty or essentially repeats the title (+ publisher), return empty for clean fallback
  const normText = text.toLowerCase();
  const normTitle = fallbackTitle.toLowerCase();
  if (
    !text ||
    normText === normTitle ||
    (normText.startsWith(normTitle.slice(0, Math.min(40, normTitle.length))) &&
      text.length < fallbackTitle.length + 45)
  ) {
    return { preview: "", full: "" };
  }

  const full = text.length > 2500 ? text.slice(0, 2497).trim() + "…" : text;

  // Keep preview summary to ~220 chars cleanly at word boundary for 2-3 line card balance
  if (text.length > 220) {
    const sliced = text.slice(0, 217);
    const lastSpace = sliced.lastIndexOf(" ");
    const preview = (lastSpace > 140 ? sliced.slice(0, lastSpace) : sliced).trim() + "…";
    return { preview, full };
  }
  return { preview: text, full };
}

function extractText(val: unknown): string {
  if (!val) return "";
  if (typeof val === "string") return val;
  if (typeof val === "number") return String(val);
  if (typeof val === "object" && val !== null) {
    const obj = val as Record<string, unknown>;
    if (typeof obj["#text"] === "string") return obj["#text"];
  }
  return "";
}

function extractImageUrl(item: Record<string, unknown>, rawDesc: string): string | undefined {
  const media = item["media:content"] as Record<string, unknown> | Array<Record<string, unknown>> | undefined;
  if (Array.isArray(media)) {
    const found = media.find((m) => typeof m?.["@_url"] === "string");
    if (found) return String(found["@_url"]);
  } else if (media && typeof media["@_url"] === "string") {
    return media["@_url"];
  }

  const thumb = item["media:thumbnail"] as Record<string, unknown> | undefined;
  if (thumb && typeof thumb["@_url"] === "string") {
    return thumb["@_url"];
  }

  const enclosure = item["enclosure"] as Record<string, unknown> | undefined;
  if (enclosure && typeof enclosure["@_url"] === "string") {
    const type = String(enclosure["@_type"] || "");
    if (!type || type.startsWith("image")) {
      return enclosure["@_url"];
    }
  }

  const imgMatch = rawDesc.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (
    imgMatch?.[1] &&
    !/(googleusercontent\.com|logo|favicon|placeholder|sprite|\.svg)/i.test(imgMatch[1])
  ) {
    return imgMatch[1];
  }
  return undefined;
}

/**
 * Fetch and parse a single RSS feed with timeout and graceful error status.
 */
export async function fetchSingleFeed(
  feed: FeedConfig
): Promise<{ items: RawFeedItem[]; status: FeedStatus }> {
  try {
    const response = await fetch(feed.url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "application/rss+xml, application/xml, text/xml, */*;q=0.8",
        "Accept-Language": "en-IN,en;q=0.9,ta;q=0.8",
      },
      signal: AbortSignal.timeout(9000),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const xml = await response.text();
    const parsed = xmlParser.parse(xml) as Record<string, any>;
    const channel = parsed?.rss?.channel;
    const rawItems = channel?.item
      ? Array.isArray(channel.item)
        ? channel.item
        : [channel.item]
      : [];

    const items: RawFeedItem[] = [];

    for (const item of rawItems.slice(0, 45)) {
      let title = decodeHtmlEntities(extractText(item.title)).replace(/\s+/g, " ").trim();
      const link = extractText(item.link).trim();
      if (!title || !link) continue;

      let publisherOverride: string | undefined;
      if (feed.id.startsWith("gnews-")) {
        const sourceTag = extractText(item.source).trim();
        if (sourceTag) {
          publisherOverride = sourceTag;
        }
        // Google News titles end with " - Publisher"
        const suffixIdx = title.lastIndexOf(" - ");
        if (suffixIdx > 15) {
          if (!publisherOverride) {
            publisherOverride = title.slice(suffixIdx + 3).trim();
          }
          title = title.slice(0, suffixIdx).trim();
        }
      }

      const rawDesc = extractText(item["content:encoded"]) || extractText(item.description);
      const { preview: summary, full: fullSummary } = cleanSummary(rawDesc, title);

      const pubStr = extractText(item.pubDate) || extractText(item["dc:date"]);
      const parsedDate = pubStr ? new Date(pubStr) : new Date();
      const publishedAt = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;

      const imageUrl = extractImageUrl(item, rawDesc);

      items.push({
        title,
        summary,
        fullSummary,
        link,
        publishedAt,
        imageUrl,
        publisherOverride,
        feed,
      });
    }

    return {
      items,
      status: {
        id: feed.id,
        sourceName: feed.sourceName,
        ok: true,
        itemCount: items.length,
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown fetch error";
    return {
      items: [],
      status: {
        id: feed.id,
        sourceName: feed.sourceName,
        ok: false,
        itemCount: 0,
        error: message,
      },
    };
  }
}

/**
 * Fetch all configured RSS feeds, staggering Google News endpoints slightly
 * to avoid burst HTTP 429 rate limits while keeping total load fast.
 */
export async function fetchAllFeeds(
  configs: FeedConfig[]
): Promise<{ items: RawFeedItem[]; statuses: FeedStatus[] }> {
  const directFeeds = configs.filter((c) => !c.id.startsWith("gnews-"));
  const gnewsFeeds = configs.filter((c) => c.id.startsWith("gnews-"));

  const directPromise = Promise.all(directFeeds.map((cfg) => fetchSingleFeed(cfg)));

  const gnewsResults: Array<{ items: RawFeedItem[]; status: FeedStatus }> = [];
  for (let i = 0; i < gnewsFeeds.length; i++) {
    if (i > 0) {
      await new Promise((resolve) => setTimeout(resolve, 350));
    }
    let res = await fetchSingleFeed(gnewsFeeds[i]);
    if (!res.status.ok && res.status.error?.includes("429")) {
      await new Promise((resolve) => setTimeout(resolve, 800));
      res = await fetchSingleFeed(gnewsFeeds[i]);
    }
    gnewsResults.push(res);
  }

  const directResults = await directPromise;
  const allResults = [...directResults, ...gnewsResults];
  const items = allResults.flatMap((r) => r.items);
  const statuses = allResults.map((r) => r.status);
  return { items, statuses };
}
