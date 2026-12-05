import type { AlmanacCity } from "../types.js";

interface HubSpec {
  cityEn: string;
  cityTa: string;
  district: string;
  lat: number;
  lon: number;
}

const TN_HUBS: HubSpec[] = [
  { cityEn: "Chennai", cityTa: "சென்னை", district: "Chennai", lat: 13.08, lon: 80.27 },
  { cityEn: "Coimbatore", cityTa: "கோவை", district: "Coimbatore", lat: 11.02, lon: 76.96 },
  { cityEn: "Madurai", cityTa: "மதுரை", district: "Madurai", lat: 9.93, lon: 78.12 },
  { cityEn: "Trichy", cityTa: "திருச்சி", district: "Tiruchirappalli", lat: 10.79, lon: 78.70 },
  { cityEn: "Tirunelveli", cityTa: "நெல்லை", district: "Tirunelveli", lat: 8.71, lon: 77.76 },
];

const CACHE_TTL_MS = 15 * 60 * 1000;
let cachedCities: AlmanacCity[] | null = null;
let cachedAt = 0;

function mapWmoCode(code: number, precip: number): { en: string; ta: string; isRain: boolean } {
  if (code >= 95) return { en: "THUNDERSTORM", ta: "இடி மின்னல்", isRain: true };
  if (code >= 80 || (code >= 51 && code <= 67) || precip >= 0.4) {
    return { en: "RAIN", ta: "மழை", isRain: true };
  }
  if (code === 45 || code === 48) return { en: "MIST", ta: "பனிமூட்டம்", isRain: false };
  if (code >= 2) return { en: "CLOUDY", ta: "மேகமூட்டம்", isRain: false };
  if (code === 1) return { en: "PT. CLOUDY", ta: "மித மேகம்", isRain: false };
  return { en: "CLEAR", ta: "தெளிவு", isRain: false };
}

/**
 * Fetch live weather conditions across 5 major Tamil Nadu regional hubs
 * from the key-free Open-Meteo API, cached for 15 minutes.
 */
export async function getAlmanacWeather(): Promise<{ cities: AlmanacCity[]; updatedAt: string }> {
  const now = Date.now();
  if (cachedCities && now - cachedAt < CACHE_TTL_MS) {
    return { cities: cachedCities, updatedAt: new Date(cachedAt).toISOString() };
  }

  const lats = TN_HUBS.map((h) => h.lat).join(",");
  const lons = TN_HUBS.map((h) => h.lon).join(",");
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=temperature_2m,precipitation,weather_code&timezone=Asia%2FKolkata`;

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
    const payload = (await res.json()) as Array<{
      current?: { temperature_2m?: number; precipitation?: number; weather_code?: number };
    }>;

    const cities: AlmanacCity[] = TN_HUBS.map((hub, idx) => {
      const cur = Array.isArray(payload) ? payload[idx]?.current : undefined;
      const tempC = Math.round(Number(cur?.temperature_2m ?? 28));
      const precipMm = Math.round(Number(cur?.precipitation ?? 0) * 10) / 10;
      const code = Number(cur?.weather_code ?? 1);
      const cond = mapWmoCode(code, precipMm);

      return {
        cityEn: hub.cityEn,
        cityTa: hub.cityTa,
        district: hub.district,
        tempC,
        precipMm,
        conditionEn: cond.en,
        conditionTa: cond.ta,
        isRain: cond.isRain,
      };
    });

    cachedCities = cities;
    cachedAt = now;
    return { cities, updatedAt: new Date(now).toISOString() };
  } catch {
    if (cachedCities) {
      return { cities: cachedCities, updatedAt: new Date(cachedAt).toISOString() };
    }
    return { cities: [], updatedAt: new Date(now).toISOString() };
  }
}
