export interface DamTelemetry {
  nameEn: string;
  nameTa: string;
  levelFt?: number;
  fullFt?: number;
  dischargeM3s?: number;
  headline?: string;
  source?: string;
}

export interface CivicMarketSnapshot {
  updatedAt: string;
  locationEn: string;
  locationTa: string;
  gold24kPerGm: number | null;
  gold24kDelta: number | null;
  gold22kPerGm: number | null;
  gold22kDelta: number | null;
  silverPerGm: number | null;
  silverPerKg: number | null;
  petrolPerLtr: number | null;
  dieselPerLtr: number | null;
  spot: {
    xauUsd: number | null;
    xagUsd: number | null;
    usdInr: number | null;
    brentUsd: number | null;
  };
  dams: DamTelemetry[];
  sources: string[];
}

const CACHE_TTL_MS = 15 * 60 * 1000;
let cachedSnapshot: CivicMarketSnapshot | null = null;
let cachedAtMs = 0;

const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
  Accept: "text/html,application/json,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-IN,en;q=0.9",
};

async function fetchText(url: string, timeoutMs = 8000): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: BROWSER_HEADERS, signal: controller.signal });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJson<T>(url: string, timeoutMs = 7000): Promise<T | null> {
  const raw = await fetchText(url, timeoutMs);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function parseNumber(raw?: string | null): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/,/g, "").trim();
  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) ? num : null;
}

function parseGoodReturnsGold(html: string): {
  g24: number | null;
  g24Delta: number | null;
  g22: number | null;
  g22Delta: number | null;
} {
  const matchBlock = (id: string) => {
    const m = html.match(new RegExp(`id=["']${id}["'][^>]*>([\\s\\S]{0,220})`, "i"));
    if (!m) return { price: null, delta: null };
    const decoded = m[1]
      .replace(/<[^>]+>/g, " ")
      .replace(/&#x20b9;|&#8377;/gi, "₹")
      .replace(/&nbsp;/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    const priceMatch = decoded.match(/₹\s*([\d,]+(?:\.\d+)?)/);
    const deltaMatch = decoded.match(/([+-])\s*([\d,]+(?:\.\d+)?)/);
    const price = parseNumber(priceMatch?.[1]);
    const deltaVal = parseNumber(deltaMatch?.[2]);
    const delta =
      deltaVal !== null && deltaMatch?.[1] === "-"
        ? -deltaVal
        : deltaVal !== null
          ? deltaVal
          : null;
    return { price, delta };
  };

  const b24 = matchBlock("24K-price");
  const b22 = matchBlock("22K-price");
  return {
    g24: b24.price,
    g24Delta: b24.delta,
    g22: b22.price,
    g22Delta: b22.delta,
  };
}

function parseGoodReturnsSilver(html: string): {
  perGm: number | null;
  perKg: number | null;
} {
  const extractById = (id: string) => {
    const m = html.match(new RegExp(`id=["']${id}["'][^>]*>([\\s\\S]{0,100}?)<`, "i"));
    if (!m) return null;
    const decoded = m[1]
      .replace(/&#x20b9;|&#8377;/gi, "₹")
      .replace(/&nbsp;/gi, " ")
      .trim();
    const p = decoded.match(/₹\s*([\d,]+(?:\.\d+)?)/);
    return parseNumber(p?.[1]);
  };

  const perGm = extractById("silver-1g-price");
  const perKg = extractById("silver-1kg-price");
  return { perGm, perKg };
}

function parseGoodReturnsFuel(html: string): number | null {
  const m = html.match(/id=["']fp-price["'][^>]*>([\s\S]{0,80}?)</i);
  if (!m) return null;
  const decoded = m[1].replace(/&#x20b9;|&#8377;/gi, "₹").trim();
  const p = decoded.match(/₹\s*([\d,]+(?:\.\d+)?)/);
  return parseNumber(p?.[1]);
}

function parseTnagarLksBackup(html: string): {
  g24: number | null;
  g22: number | null;
  silverGm: number | null;
} {
  const plain = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const m24 = plain.match(/Gold Rate\s*\(\s*24k\s*\)\s*([\d,]+(?:\.\d+)?)/i);
  const m22 = plain.match(/Gold Rate\s*\(\s*22k\s*\)\s*([\d,]+(?:\.\d+)?)/i);
  const mSil = plain.match(/Silver Rate\s*([\d,]+(?:\.\d+)?)/i);
  return {
    g24: parseNumber(m24?.[1]),
    g22: parseNumber(m22?.[1]),
    silverGm: parseNumber(mSil?.[1]),
  };
}

interface YahooChartResponse {
  chart?: {
    result?: Array<{
      meta?: {
        regularMarketPrice?: number;
      };
    }>;
  };
}

interface GoldApiResponse {
  price?: number;
}

interface FloodResponse {
  daily?: {
    river_discharge?: number[];
  };
}

export async function getCivicMarketSnapshot(
  forceRefresh = false
): Promise<CivicMarketSnapshot> {
  const now = Date.now();
  if (!forceRefresh && cachedSnapshot && now - cachedAtMs < CACHE_TTL_MS) {
    return cachedSnapshot;
  }

  const [
    grGoldHtml,
    grSilverHtml,
    grPetrolHtml,
    grDieselHtml,
    tnagarHtml,
    xauJson,
    xagJson,
    usdInrJson,
    brentJson,
    metturFlood,
    bhavaniFlood,
    vaigaiFlood,
    metturNewsRss,
  ] = await Promise.all([
    fetchText("https://www.goodreturns.in/gold-rates/chennai.html"),
    fetchText("https://www.goodreturns.in/silver-rates/chennai.html"),
    fetchText("https://www.goodreturns.in/petrol-price-in-chennai.html"),
    fetchText("https://www.goodreturns.in/diesel-price-in-chennai.html"),
    fetchText("https://www.tnagarlks.com/"),
    fetchJson<GoldApiResponse>("https://api.gold-api.com/price/XAU"),
    fetchJson<GoldApiResponse>("https://api.gold-api.com/price/XAG"),
    fetchJson<YahooChartResponse>(
      "https://query1.finance.yahoo.com/v8/finance/chart/USDINR=X?interval=1d&range=1d"
    ),
    fetchJson<YahooChartResponse>(
      "https://query1.finance.yahoo.com/v8/finance/chart/BZ=F?interval=1d&range=1d"
    ),
    fetchJson<FloodResponse>(
      "https://flood-api.open-meteo.com/v1/flood?latitude=11.80&longitude=77.80&daily=river_discharge&forecast_days=1"
    ),
    fetchJson<FloodResponse>(
      "https://flood-api.open-meteo.com/v1/flood?latitude=11.47&longitude=77.11&daily=river_discharge&forecast_days=1"
    ),
    fetchJson<FloodResponse>(
      "https://flood-api.open-meteo.com/v1/flood?latitude=10.05&longitude=77.59&daily=river_discharge&forecast_days=1"
    ),
    fetchText(
      "https://news.google.com/rss/search?q=Mettur+dam+water+level+feet&hl=en-IN&gl=IN&ceid=IN:en"
    ),
  ]);

  const grGold = grGoldHtml
    ? parseGoodReturnsGold(grGoldHtml)
    : { g24: null, g24Delta: null, g22: null, g22Delta: null };
  const grSilver = grSilverHtml
    ? parseGoodReturnsSilver(grSilverHtml)
    : { perGm: null, perKg: null };
  const backup = tnagarHtml
    ? parseTnagarLksBackup(tnagarHtml)
    : { g24: null, g22: null, silverGm: null };

  const petrolPerLtr = grPetrolHtml ? parseGoodReturnsFuel(grPetrolHtml) : null;
  const dieselPerLtr = grDieselHtml ? parseGoodReturnsFuel(grDieselHtml) : null;

  const gold24kPerGm = grGold.g24 ?? backup.g24;
  const gold22kPerGm = grGold.g22 ?? backup.g22;
  const silverPerGm = grSilver.perGm ?? backup.silverGm;
  const silverPerKg =
    grSilver.perKg ?? (silverPerGm !== null ? Math.round(silverPerGm * 1000) : null);

  let metturFeet: number | undefined;
  let metturHeadline: string | undefined;
  let bhavaniFeet: number | undefined;
  let bhavaniHeadline: string | undefined;
  if (metturNewsRss) {
    const titles = Array.from(metturNewsRss.matchAll(/<item>[\s\S]*?<title>([^<]+)<\/title>/gi)).map(
      (m) => m[1]
    );
    for (const rawTitle of titles) {
      const mFt = rawTitle.match(/(\d+(?:\.\d+)?)\s*(?:feet|ft)/i);
      if (!mFt) continue;
      const ftVal = Number.parseFloat(mFt[1]);
      if (!Number.isFinite(ftVal)) continue;
      if (/\bmettur\b/i.test(rawTitle) && metturFeet === undefined) {
        metturFeet = ftVal;
        metturHeadline = rawTitle;
      } else if (/\bbhavanisagar\b/i.test(rawTitle) && bhavaniFeet === undefined) {
        bhavaniFeet = ftVal;
        bhavaniHeadline = rawTitle;
      }
    }
  }

  const dams: DamTelemetry[] = [
    {
      nameEn: "Mettur (Stanley)",
      nameTa: "மேட்டூர் அணை",
      levelFt: metturFeet,
      fullFt: 120,
      dischargeM3s: metturFlood?.daily?.river_discharge?.[0],
      headline: metturHeadline,
      source: metturFeet ? "News Wire / Open-Meteo" : "Open-Meteo",
    },
    {
      nameEn: "Bhavanisagar",
      nameTa: "பவானிசாகர்",
      levelFt: bhavaniFeet,
      fullFt: 105,
      dischargeM3s: bhavaniFlood?.daily?.river_discharge?.[0],
      headline: bhavaniHeadline,
      source: bhavaniFeet ? "News Wire / Open-Meteo" : "Open-Meteo",
    },
    {
      nameEn: "Vaigai Dam",
      nameTa: "வைகை அணை",
      fullFt: 71,
      dischargeM3s: vaigaiFlood?.daily?.river_discharge?.[0],
      source: "Open-Meteo",
    },
  ];

  const sources: string[] = [];
  if (grGoldHtml || grSilverHtml || grPetrolHtml) sources.push("GoodReturns Chennai");
  if (backup.g24 && !grGold.g24) sources.push("LKS Bullion");
  if (xauJson?.price || xagJson?.price) sources.push("Gold-API Spot");
  if (usdInrJson?.chart?.result?.[0]?.meta?.regularMarketPrice) sources.push("Yahoo FX");
  sources.push("Open-Meteo Hydrology");

  cachedSnapshot = {
    updatedAt: new Date().toISOString(),
    locationEn: "Chennai · Tamil Nadu",
    locationTa: "சென்னை · தமிழ்நாடு",
    gold24kPerGm,
    gold24kDelta: grGold.g24Delta,
    gold22kPerGm,
    gold22kDelta: grGold.g22Delta,
    silverPerGm,
    silverPerKg,
    petrolPerLtr,
    dieselPerLtr,
    spot: {
      xauUsd: xauJson?.price ? Math.round(xauJson.price * 100) / 100 : null,
      xagUsd: xagJson?.price ? Math.round(xagJson.price * 100) / 100 : null,
      usdInr:
        usdInrJson?.chart?.result?.[0]?.meta?.regularMarketPrice
          ? Math.round(usdInrJson.chart.result[0].meta.regularMarketPrice * 100) / 100
          : null,
      brentUsd:
        brentJson?.chart?.result?.[0]?.meta?.regularMarketPrice
          ? Math.round(brentJson.chart.result[0].meta.regularMarketPrice * 100) / 100
          : null,
    },
    dams,
    sources,
  };
  cachedAtMs = now;
  return cachedSnapshot;
}
