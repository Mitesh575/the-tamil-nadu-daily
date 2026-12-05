import type { LanguageCode } from "../types/news";

export interface NeuralVoiceOption {
  id: string;
  label: string;
  lang: LanguageCode;
  engine: "kokoro" | "piper";
}

export interface NeuralTtsCapabilities {
  available: boolean;
  enReady: boolean;
  taReady: boolean;
  voices: NeuralVoiceOption[];
}

let cachedCapsPromise: Promise<NeuralTtsCapabilities> | null = null;

export function fetchNeuralCapabilities(): Promise<NeuralTtsCapabilities> {
  if (!cachedCapsPromise) {
    cachedCapsPromise = fetch("/api/tts/voices")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to check neural voices");
        return res.json() as Promise<NeuralTtsCapabilities>;
      })
      .catch(() => ({
        available: false,
        enReady: false,
        taReady: false,
        voices: [],
      }));
  }
  return cachedCapsPromise;
}

export function isNaturalVoice(voice: SpeechSynthesisVoice | null): boolean {
  if (!voice) return false;
  const n = voice.name.toLowerCase();
  return (
    n.includes("natural") ||
    n.includes("neural") ||
    n.includes("online") ||
    n.includes("google")
  );
}

function scoreVoice(voice: SpeechSynthesisVoice, lang: LanguageCode): number {
  const voiceLang = voice.lang.toLowerCase();
  const name = voice.name.toLowerCase();
  let score = 0;

  if (lang === "ta") {
    if (voiceLang === "ta-in") score += 120;
    else if (voiceLang.startsWith("ta")) score += 90;
    else return -1;
  } else {
    if (voiceLang === "en-in") score += 120;
    else if (voiceLang === "en-gb" || voiceLang === "en-us") score += 95;
    else if (voiceLang.startsWith("en")) score += 75;
    else return -1;
  }

  // Strongly prefer neural / natural / online / Google voices over robotic local SAPI5 voices
  if (name.includes("natural")) score += 300;
  if (name.includes("neural")) score += 260;
  if (name.includes("online")) score += 200;
  if (name.includes("google")) score += 170;

  // Slightly favor Indian voices known for clear English/Tamil articulation
  if (name.includes("pallavi") || name.includes("valluvar")) {
    score += name.includes("pallavi") ? 45 : 10;
  }
  if (name.includes("neerja") || name.includes("prabhat")) {
    score += 45;
  }

  // Penalize legacy desktop SAPI5 synthetic voices when better options exist
  if (
    voice.localService &&
    !name.includes("natural") &&
    !name.includes("neural") &&
    !name.includes("google")
  ) {
    score -= 40;
  }

  return score;
}

export function rankVoicesForLang(
  voices: SpeechSynthesisVoice[],
  lang: LanguageCode
): SpeechSynthesisVoice[] {
  const scored: { voice: SpeechSynthesisVoice; score: number }[] = [];
  for (const voice of voices) {
    const score = scoreVoice(voice, lang);
    if (score >= 0) {
      scored.push({ voice, score });
    }
  }
  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.voice.name.localeCompare(b.voice.name);
  });
  return scored.map((entry) => entry.voice);
}

export function formatVoiceLabel(voice: SpeechSynthesisVoice): string {
  return voice.name
    .replace(/^Microsoft\s+/i, "")
    .replace(/\s+-\s+English\s+\([^)]+\)$/i, "")
    .replace(/\s+-\s+Tamil\s+\([^)]+\)$/i, "")
    .replace(/\s+Desktop$/i, "")
    .trim();
}

function cleanTextForSpeech(raw: string, lang: LanguageCode): string {
  let text = raw
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\|+/g, ", ")
    .replace(/\s*—\s*/g, ", ")
    .replace(/\s*–\s*/g, ", ")
    .replace(/°C/gi, lang === "ta" ? " டிகிரி செல்சியஸ்" : " degrees Celsius")
    .replace(/₹\s?([\d,]+(?:\.\d+)?)/g, lang === "ta" ? "$1 ரூபாய்" : "$1 rupees")
    .replace(/([\d.]+)\s?%/g, lang === "ta" ? "$1 சதவீதம்" : "$1 percent")
    .replace(/\s+/g, " ")
    .trim();

  if (lang === "en") {
    text = text
      .replace(/\bT\.N\.\b/g, "Tamil Nadu")
      .replace(/\bTN\b/g, "Tamil Nadu")
      .replace(/\bCM\b/g, "Chief Minister")
      .replace(/\bPM\b/g, "Prime Minister")
      .replace(/\bSC\b/g, "Supreme Court")
      .replace(/\bHC\b/g, "High Court")
      .replace(/\bIMD\b/g, "India Meteorological Department")
      .replace(/\bDr\.\s+/g, "Doctor ")
      .replace(/\bMr\.\s+/g, "Mister ")
      .replace(/\bMrs\.\s+/g, "Missus ")
      .replace(/\bMs\.\s+/g, "Ms ");
  } else {
    text = text
      .replace(/\bT\.N\.\b/g, "தமிழ்நாடு")
      .replace(/\bTN\b/g, "தமிழ்நாடு")
      .replace(/\bCM\b/g, "முதலமைச்சர்")
      .replace(/\bPM\b/g, "பிரதமர்");
  }

  return text.replace(/\s+/g, " ").trim();
}

function splitLongClause(clause: string, maxLen = 185): string[] {
  if (clause.length <= maxLen) return [clause];

  const pieces: string[] = [];
  const subClauses = clause.split(/(?<=[,;:\u0964])\s+/);

  let current = "";
  const flushCurrent = () => {
    if (current.trim()) {
      pieces.push(current.trim());
      current = "";
    }
  };

  for (const sub of subClauses) {
    const cleanSub = sub.trim();
    if (!cleanSub) continue;

    if (cleanSub.length <= maxLen) {
      if (!current) {
        current = cleanSub;
      } else if (current.length + 1 + cleanSub.length <= maxLen) {
        current = `${current} ${cleanSub}`;
      } else {
        flushCurrent();
        current = cleanSub;
      }
      continue;
    }

    flushCurrent();
    // Never slice mid-word: split cleanly at whitespace word boundaries
    const words = cleanSub.split(/\s+/);
    let wordBuf = "";
    for (const word of words) {
      if (!wordBuf) {
        wordBuf = word;
      } else if (wordBuf.length + 1 + word.length <= maxLen) {
        wordBuf = `${wordBuf} ${word}`;
      } else {
        pieces.push(wordBuf);
        wordBuf = word;
      }
    }
    if (wordBuf) pieces.push(wordBuf);
  }

  flushCurrent();
  return pieces;
}

export function prepareSpokenSegments(
  headline: string,
  paragraphs: string[],
  lang: LanguageCode
): string[] {
  const blocks = [headline, ...paragraphs]
    .map((block) => cleanTextForSpeech(block, lang))
    .filter(Boolean);

  const segments: string[] = [];
  for (const block of blocks) {
    const sentences = block.split(/(?<=[.!?।])\s+/);
    for (const sentence of sentences) {
      const trimmed = sentence.trim();
      if (!trimmed) continue;
      segments.push(...splitLongClause(trimmed, 185));
    }
  }

  return segments;
}
