import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { extractArticleDetails } from "./services/articleExtractor.js";
import { getAlmanacWeather } from "./services/almanac.js";
import { getCivicMarketSnapshot } from "./services/civicMarket.js";
import { getNeuralTtsCapabilities, synthesizeNeuralSpeech } from "./services/neuralTts.js";
import { getAggregatedNews } from "./services/newsStore.js";
import { translateBatch, translateParagraphs, translateText } from "./services/translator.js";
import type { LanguageCode } from "./types.js";

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(express.json({ limit: "256kb" }));

/**
 * GET /api/news
 * Query params:
 *   refresh=1  -> bypasses 15-minute server cache and fetches live RSS feeds immediately
 */
app.get("/api/news", async (req, res) => {
  const forceRefresh = req.query.refresh === "1" || req.query.refresh === "true";
  try {
    const data = await getAggregatedNews(forceRefresh);
    if (data.articles.length === 0 && data.failedFeeds === data.sourcesStatus.length) {
      res.status(503).json({
        error: "Unable to reach any Tamil Nadu RSS feeds right now. Please check your internet connection and retry.",
        data,
      });
      return;
    }
    res.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to aggregate news feeds";
    res.status(500).json({ error: message });
  }
});

/**
 * POST /api/translate
 * Batch translates requested article headlines & summaries between English and Tamil.
 */
app.post("/api/translate", async (req, res) => {
  try {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const sanitized = items.slice(0, 25).map((item: any) => ({
      id: String(item.id || ""),
      headline: String(item.headline || "").slice(0, 300),
      summary: String(item.summary || "").slice(0, 400),
      from: (item.from === "ta" ? "ta" : "en") as LanguageCode,
      to: (item.to === "en" ? "en" : "ta") as LanguageCode,
    }));

    const translations = await translateBatch(sanitized.filter((i: { id: string; headline: string }) => i.id && i.headline));
    res.json({ translations });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Translation failed";
    res.status(500).json({ error: message });
  }
});

/**
 * GET /api/article?url=...
 * Extracts full article paragraphs and metadata on demand for the reader modal.
 */
app.get("/api/article", async (req, res) => {
  const url = typeof req.query.url === "string" ? req.query.url : "";
  if (!url) {
    res.status(400).json({ error: "Missing url query parameter" });
    return;
  }
  try {
    const details = await extractArticleDetails(url);
    res.json(details);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to extract article";
    res.status(500).json({ error: message });
  }
});

/**
 * POST /api/translate-article
 * Translates a single article's headline and extracted body paragraphs for the modal.
 */
app.post("/api/translate-article", async (req, res) => {
  try {
    const headline = String(req.body?.headline || "").slice(0, 400);
    const paragraphs = Array.isArray(req.body?.paragraphs)
      ? req.body.paragraphs.map((p: unknown) => String(p || "").slice(0, 1200)).filter(Boolean)
      : [];
    const from = (req.body?.from === "ta" ? "ta" : "en") as LanguageCode;
    const to = (req.body?.to === "en" ? "en" : "ta") as LanguageCode;

    const [translatedHeadline, translatedParagraphs] = await Promise.all([
      headline ? translateText(headline, from, to) : Promise.resolve(""),
      translateParagraphs(paragraphs, from, to),
    ]);

    res.json({ headline: translatedHeadline, paragraphs: translatedParagraphs });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Article translation failed";
    res.status(500).json({ error: message });
  }
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

app.get("/api/almanac", async (_req, res) => {
  try {
    const data = await getAlmanacWeather();
    res.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch almanac telemetry";
    res.status(500).json({ error: message, cities: [] });
  }
});

app.get("/api/civic-market", async (req, res) => {
  const forceRefresh = req.query.refresh === "1" || req.query.refresh === "true";
  try {
    const snapshot = await getCivicMarketSnapshot(forceRefresh);
    res.json(snapshot);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch civic market snapshot";
    res.status(500).json({ error: message });
  }
});

app.get("/api/tts/voices", (_req, res) => {
  res.json(getNeuralTtsCapabilities());
});

app.post("/api/tts", async (req, res) => {
  try {
    const text = String(req.body?.text || "").trim();
    const lang = (req.body?.lang === "ta" ? "ta" : "en") as LanguageCode;
    const voice = typeof req.body?.voice === "string" ? req.body.voice : undefined;
    const speed = typeof req.body?.speed === "number" ? req.body.speed : 1.0;

    if (!text) {
      res.status(400).json({ error: "Missing text for speech synthesis" });
      return;
    }

    const wavBuffer = await synthesizeNeuralSpeech({ text, lang, voice, speed });
    res.setHeader("Content-Type", "audio/wav");
    res.setHeader("Content-Length", String(wavBuffer.length));
    res.setHeader("Cache-Control", "no-store");
    res.send(wavBuffer);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Neural speech synthesis failed";
    res.status(500).json({ error: message });
  }
});

// Serve built frontend in production
if (process.env.NODE_ENV === "production") {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const distDir = path.resolve(__dirname, "../dist");
  app.use(express.static(distDir));
  app.get("*", (_req, res) => {
    res.sendFile(path.join(distDir, "index.html"));
  });
}

app.listen(PORT, () => {
  console.log(`[Tamil Nadu Daily API] Listening on http://localhost:${PORT}`);
});
