import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { LanguageCode } from "../types.js";

export interface NeuralVoiceOption {
  id: string;
  label: string;
  lang: LanguageCode;
  engine: "kokoro" | "piper";
}

export const NEURAL_VOICES: NeuralVoiceOption[] = [
  { id: "af_heart", label: "Heart (Female · Natural EN)", lang: "en", engine: "kokoro" },
  { id: "af_bella", label: "Bella (Female · Clear Broadcast)", lang: "en", engine: "kokoro" },
  { id: "am_michael", label: "Michael (Male · News Anchor)", lang: "en", engine: "kokoro" },
  { id: "bf_emma", label: "Emma (Female · British Studio)", lang: "en", engine: "kokoro" },
  { id: "bm_george", label: "George (Male · British Studio)", lang: "en", engine: "kokoro" },
  { id: "ta_valluvar", label: "Valluvar (Male · Neural Tamil)", lang: "ta", engine: "piper" },
  { id: "ta_hemalatha", label: "HemaLatha (Female · Neural Tamil)", lang: "ta", engine: "piper" },
];

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "../..");
const PYTHON_EXE = path.join(PROJECT_ROOT, ".venv-tts", "Scripts", "python.exe");
const WORKER_SCRIPT = path.join(__dirname, "ttsWorker.py");
const KOKORO_MODEL = path.join(PROJECT_ROOT, ".tts-models", "kokoro", "kokoro-v1.0.onnx");
const KOKORO_VOICES = path.join(PROJECT_ROOT, ".tts-models", "kokoro", "voices-v1.0.bin");
const PIPER_VALLUVAR = path.join(
  PROJECT_ROOT,
  ".tts-models",
  "piper-ta",
  "ta_IN-ValluvarNeural-medium.onnx"
);
const PIPER_HEMALATHA = path.join(
  PROJECT_ROOT,
  ".tts-models",
  "piper-ta",
  "ta_IN-HemaLatha-medium.onnx"
);

interface PendingJob {
  resolve: (wav: Buffer) => void;
  reject: (err: Error) => void;
}

let workerProc: ChildProcessWithoutNullStreams | null = null;
let stdoutBuffer = "";
let nextJobId = 1;
const pendingJobs = new Map<number, PendingJob>();

// Bounded in-memory LRU cache (key -> WAV buffer) for instant repeat & next-segment playback
const audioCache = new Map<string, Buffer>();
const MAX_CACHE_ENTRIES = 80;

export function getNeuralTtsCapabilities() {
  const pythonReady = fs.existsSync(PYTHON_EXE) && fs.existsSync(WORKER_SCRIPT);
  const enReady = pythonReady && fs.existsSync(KOKORO_MODEL) && fs.existsSync(KOKORO_VOICES);
  const taReady =
    pythonReady && (fs.existsSync(PIPER_VALLUVAR) || fs.existsSync(PIPER_HEMALATHA));

  const availableVoices = NEURAL_VOICES.filter((v) => {
    if (v.engine === "kokoro") return enReady;
    if (v.id === "ta_valluvar") return pythonReady && fs.existsSync(PIPER_VALLUVAR);
    if (v.id === "ta_hemalatha") return pythonReady && fs.existsSync(PIPER_HEMALATHA);
    return false;
  });

  return {
    available: enReady || taReady,
    enReady,
    taReady,
    voices: availableVoices,
  };
}

function ensureWorker(): ChildProcessWithoutNullStreams {
  if (workerProc && !workerProc.killed && workerProc.exitCode === null) {
    return workerProc;
  }

  stdoutBuffer = "";
  const proc = spawn(PYTHON_EXE, [WORKER_SCRIPT], {
    cwd: PROJECT_ROOT,
    stdio: ["pipe", "pipe", "pipe"],
  });

  proc.stdout.setEncoding("utf8");
  proc.stdout.on("data", (chunk: string) => {
    stdoutBuffer += chunk;
    let newlineIdx = stdoutBuffer.indexOf("\n");
    while (newlineIdx !== -1) {
      const line = stdoutBuffer.slice(0, newlineIdx).trim();
      stdoutBuffer = stdoutBuffer.slice(newlineIdx + 1);
      if (line) {
        try {
          const msg = JSON.parse(line);
          const job = pendingJobs.get(Number(msg.id));
          if (job) {
            pendingJobs.delete(Number(msg.id));
            if (msg.ok && typeof msg.audioBase64 === "string") {
              job.resolve(Buffer.from(msg.audioBase64, "base64"));
            } else {
              job.reject(new Error(msg.error || "TTS synthesis failed"));
            }
          }
        } catch {
          // Ignore malformed partial output
        }
      }
      newlineIdx = stdoutBuffer.indexOf("\n");
    }
  });

  proc.stderr.setEncoding("utf8");
  proc.stderr.on("data", (errText: string) => {
    if (errText.trim()) {
      console.error("[NeuralTTS Worker]", errText.trim());
    }
  });

  proc.on("exit", (code) => {
    workerProc = null;
    for (const [id, job] of pendingJobs.entries()) {
      pendingJobs.delete(id);
      job.reject(new Error(`TTS worker exited unexpectedly (code ${code ?? "null"})`));
    }
  });

  workerProc = proc;
  return proc;
}

export async function synthesizeNeuralSpeech(params: {
  text: string;
  lang: LanguageCode;
  voice?: string;
  speed?: number;
}): Promise<Buffer> {
  const cleanText = params.text.trim().slice(0, 1200);
  if (!cleanText) {
    throw new Error("Empty text for neural TTS");
  }

  const caps = getNeuralTtsCapabilities();
  const langVoices = caps.voices.filter((v) => v.lang === params.lang);
  if (langVoices.length === 0) {
    throw new Error(`No local neural voice models available for language '${params.lang}'`);
  }

  const chosenVoice =
    langVoices.find((v) => v.id === params.voice)?.id ?? langVoices[0].id;
  const speed = Math.max(0.75, Math.min(1.4, Number(params.speed) || 1.0));

  const cacheKey = crypto
    .createHash("sha1")
    .update(`${params.lang}|${chosenVoice}|${speed.toFixed(2)}|${cleanText}`)
    .digest("hex");

  const cached = audioCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const proc = ensureWorker();
  const id = nextJobId++;

  const wavBuffer = await new Promise<Buffer>((resolve, reject) => {
    const timer = setTimeout(() => {
      pendingJobs.delete(id);
      reject(new Error("Neural TTS synthesis timed out"));
    }, 45_000);

    pendingJobs.set(id, {
      resolve: (buf) => {
        clearTimeout(timer);
        resolve(buf);
      },
      reject: (err) => {
        clearTimeout(timer);
        reject(err);
      },
    });

    const line = JSON.stringify({
      id,
      text: cleanText,
      lang: params.lang,
      voice: chosenVoice,
      speed,
    });
    proc.stdin.write(`${line}\n`, "utf8");
  });

  if (audioCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = audioCache.keys().next().value;
    if (oldestKey) audioCache.delete(oldestKey);
  }
  audioCache.set(cacheKey, wavBuffer);
  return wavBuffer;
}
