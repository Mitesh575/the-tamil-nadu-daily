import {
  ExternalLink,
  Radio,
  SkipBack,
  SkipForward,
  Square,
  Volume2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { LanguageCode, NewsArticle } from "../types/news";
import type { BriefingTrack } from "../utils/briefingBuilder";
import {
  fetchNeuralCapabilities,
  formatVoiceLabel,
  isNaturalVoice,
  type NeuralTtsCapabilities,
  rankVoicesForLang,
} from "../utils/speechReader";

interface DailyBriefingBarProps {
  open: boolean;
  tracks: BriefingTrack[];
  lang: LanguageCode;
  onChangeLang: (lang: LanguageCode) => void;
  externalPauseToken: number;
  onClose: () => void;
  onOpenArticle: (article: NewsArticle) => void;
}

export function DailyBriefingBar({
  open,
  tracks,
  lang,
  onChangeLang,
  externalPauseToken,
  onClose,
  onOpenArticle,
}: DailyBriefingBarProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [trackIndex, setTrackIndex] = useState(0);
  const [speechRate, setSpeechRate] = useState(1);
  const [selectedVoiceKey, setSelectedVoiceKey] = useState("");
  const [neuralCaps, setNeuralCaps] = useState<NeuralTtsCapabilities>({
    available: false,
    enReady: false,
    taReady: false,
    voices: [],
  });
  const [allBrowserVoices, setAllBrowserVoices] = useState<SpeechSynthesisVoice[]>([]);

  const sessionRef = useRef(0);
  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const blobCacheRef = useRef<Map<string, Promise<Blob>>>(new Map());

  const browserSpeechSupported =
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined";

  const stopPlayback = useCallback(() => {
    sessionRef.current += 1;
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.removeAttribute("src");
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    if (browserSpeechSupported) {
      window.speechSynthesis.cancel();
    }
    setIsLoadingAudio(false);
    setIsPlaying(false);
  }, [browserSpeechSupported]);

  useEffect(() => {
    let cancelled = false;
    fetchNeuralCapabilities().then((caps) => {
      if (!cancelled) setNeuralCaps(caps);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!browserSpeechSupported) return;
    const sync = () => {
      const list = window.speechSynthesis.getVoices();
      if (list.length > 0) setAllBrowserVoices(list);
    };
    sync();
    window.speechSynthesis.addEventListener("voiceschanged", sync);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", sync);
    };
  }, [browserSpeechSupported]);

  const neuralTamilVoices = useMemo(
    () => neuralCaps.voices.filter((v) => v.lang === "ta"),
    [neuralCaps.voices]
  );

  const neuralEnglishVoices = useMemo(
    () => neuralCaps.voices.filter((v) => v.lang === "en"),
    [neuralCaps.voices]
  );

  const rankedBrowserVoices = useMemo(
    () => rankVoicesForLang(allBrowserVoices, lang),
    [allBrowserVoices, lang]
  );

  const effectiveVoiceKey = useMemo(() => {
    const activeNeuralPool = lang === "ta" ? neuralTamilVoices : neuralEnglishVoices;
    if (selectedVoiceKey) {
      if (
        selectedVoiceKey.startsWith("neural:") &&
        activeNeuralPool.some((v) => v.id === selectedVoiceKey.slice(7))
      ) {
        return selectedVoiceKey;
      }
      if (
        selectedVoiceKey.startsWith("browser:") &&
        rankedBrowserVoices.some((v) => v.voiceURI === selectedVoiceKey.slice(8))
      ) {
        return selectedVoiceKey;
      }
    }
    if (activeNeuralPool.length > 0) {
      return `neural:${activeNeuralPool[0].id}`;
    }
    if (rankedBrowserVoices.length > 0) {
      return `browser:${rankedBrowserVoices[0].voiceURI}`;
    }
    return "";
  }, [selectedVoiceKey, lang, neuralTamilVoices, neuralEnglishVoices, rankedBrowserVoices]);

  const playTrack = useCallback(
    (idx: number, voiceOverride?: string, rateOverride?: number, langOverride?: LanguageCode) => {
      const currentTracks = tracksRef.current;
      if (currentTracks.length === 0) return;
      const safeIdx = Math.min(Math.max(0, idx), currentTracks.length - 1);
      const chosenLang = langOverride ?? lang;
      const chosenKey = voiceOverride ?? effectiveVoiceKey;
      const chosenRate = rateOverride ?? speechRate;

      if (!audioRef.current) {
        audioRef.current = new Audio();
      }

      stopPlayback();
      const session = sessionRef.current;
      setTrackIndex(safeIdx);
      setIsPlaying(true);

      if (chosenKey.startsWith("neural:")) {
        const voiceId = chosenKey.slice(7);
        const controller = new AbortController();
        abortRef.current = controller;

        const fetchTrackBlob = (targetIdx: number): Promise<Blob> => {
          const item = tracksRef.current[targetIdx];
          const cacheKey = `${item.id}|${chosenLang}|${voiceId}|${chosenRate}|${item.spokenText}`;
          const hit = blobCacheRef.current.get(cacheKey);
          if (hit) return hit;

          const p = fetch("/api/tts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
              text: item.spokenText,
              lang: chosenLang,
              voice: voiceId,
              speed: chosenRate,
            }),
          }).then(async (res) => {
            if (!res.ok) throw new Error("Briefing synthesis failed");
            return res.blob();
          });
          blobCacheRef.current.set(cacheKey, p);
          return p;
        };

        const runTrack = async (currentIdx: number) => {
          const liveList = tracksRef.current;
          if (sessionRef.current !== session || currentIdx >= liveList.length) {
            if (sessionRef.current === session) {
              setIsLoadingAudio(false);
              setIsPlaying(false);
            }
            return;
          }

          setTrackIndex(currentIdx);
          setIsLoadingAudio(true);

          try {
            const blob = await fetchTrackBlob(currentIdx);
            if (sessionRef.current !== session || !audioRef.current) return;
            setIsLoadingAudio(false);

            if (currentIdx + 1 < tracksRef.current.length) {
              void fetchTrackBlob(currentIdx + 1).catch(() => {});
            }

            if (objectUrlRef.current) {
              URL.revokeObjectURL(objectUrlRef.current);
            }
            const url = URL.createObjectURL(blob);
            objectUrlRef.current = url;

            const audio = audioRef.current;
            audio.onended = () => {
              if (sessionRef.current === session) {
                if (currentIdx + 1 < tracksRef.current.length) {
                  void runTrack(currentIdx + 1);
                } else {
                  setIsPlaying(false);
                  setTrackIndex(0);
                }
              }
            };
            audio.onerror = () => {
              if (sessionRef.current === session) {
                setIsLoadingAudio(false);
                setIsPlaying(false);
              }
            };
            audio.src = url;
            await audio.play();
          } catch (err) {
            if (err instanceof DOMException && err.name === "AbortError") return;
            if (sessionRef.current === session) {
              setIsLoadingAudio(false);
              setIsPlaying(false);
            }
          }
        };

        void runTrack(safeIdx);
        return;
      }

      if (!browserSpeechSupported) {
        setIsPlaying(false);
        return;
      }

      const browserPool =
        rankedBrowserVoices.length > 0
          ? rankedBrowserVoices
          : rankVoicesForLang(window.speechSynthesis.getVoices(), chosenLang);
      const chosenBrowserVoice = chosenKey.startsWith("browser:")
        ? browserPool.find((v) => v.voiceURI === chosenKey.slice(8)) ?? browserPool[0] ?? null
        : browserPool[0] ?? null;

      const speakIdx = (currentIdx: number) => {
        const liveList = tracksRef.current;
        if (sessionRef.current !== session || currentIdx >= liveList.length) {
          if (sessionRef.current === session) {
            setIsPlaying(false);
            setTrackIndex(0);
          }
          return;
        }
        setTrackIndex(currentIdx);
        const utter = new SpeechSynthesisUtterance(liveList[currentIdx].spokenText);
        utter.lang = chosenBrowserVoice?.lang || (chosenLang === "ta" ? "ta-IN" : "en-IN");
        if (chosenBrowserVoice) utter.voice = chosenBrowserVoice;
        utter.rate = chosenRate;
        utter.onend = () => speakIdx(currentIdx + 1);
        utter.onerror = () => {
          if (sessionRef.current === session) setIsPlaying(false);
        };
        window.speechSynthesis.speak(utter);
      };

      speakIdx(safeIdx);
    },
    [effectiveVoiceKey, speechRate, stopPlayback, lang, browserSpeechSupported, rankedBrowserVoices]
  );

  // Auto-start from Track 0 when opened or when briefing audio language changes
  useEffect(() => {
    if (open && tracks.length > 0) {
      blobCacheRef.current.clear();
      playTrack(0);
    } else {
      stopPlayback();
    }
    return () => {
      stopPlayback();
    };
    // Intentionally triggers only on open / lang changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, lang]);

  useEffect(() => {
    if (externalPauseToken > 0) {
      stopPlayback();
    }
  }, [externalPauseToken, stopPlayback]);

  if (!open || tracks.length === 0) return null;

  const activeTrack = tracks[Math.min(trackIndex, tracks.length - 1)];

  const handleVoiceChange = (nextKey: string) => {
    setSelectedVoiceKey(nextKey);
    if (nextKey.startsWith("neural:")) {
      const id = nextKey.slice(7);
      const picked = neuralCaps.voices.find((v) => v.id === id);
      if (picked && picked.lang !== lang) {
        stopPlayback();
        onChangeLang(picked.lang);
        return;
      }
    } else if (nextKey.startsWith("browser:")) {
      const uri = nextKey.slice(8);
      const picked = allBrowserVoices.find((v) => v.voiceURI === uri);
      if (picked) {
        const pickedLang: LanguageCode = picked.lang.toLowerCase().startsWith("ta") ? "ta" : "en";
        if (pickedLang !== lang) {
          stopPlayback();
          onChangeLang(pickedLang);
          return;
        }
      }
    }

    if (isPlaying) {
      playTrack(trackIndex, nextKey, speechRate);
    }
  };

  return (
    <aside
      className="np-radio-bar"
      role="region"
      aria-label={lang === "ta" ? "தினசரி ஒலிச் செய்தி ஒலிப்பான்" : "Daily News Radio Briefing"}
    >
      <div className="np-container np-radio-inner">
        <div className="np-radio-meta">
          <span className="np-red-stamp mono">
            <Radio size={11} strokeWidth={2} />
            <span>{isPlaying ? (lang === "ta" ? "நேரலை ஒலி" : "ON AIR") : "BRIEFING"}</span>
          </span>
          <span className="np-radio-track-badge mono">
            {trackIndex + 1}/{tracks.length} · {activeTrack.tag}
          </span>
          {isLoadingAudio && (
            <span className="np-radio-loading mono">
              {lang === "ta" ? "தயாராகிறது…" : "SYNTHESIZING…"}
            </span>
          )}
        </div>

        <div className="np-radio-headline-wrap">
          <p className={`np-radio-headline ${lang === "ta" ? "is-tamil" : ""}`}>
            {activeTrack.headline}
          </p>
          {activeTrack.article && (
            <button
              type="button"
              className="np-radio-story-btn mono"
              onClick={() => {
                stopPlayback();
                onOpenArticle(activeTrack.article!);
              }}
            >
              <span>{lang === "ta" ? "செய்தியைப் படி" : "READ STORY"}</span>
              <ExternalLink size={11} strokeWidth={1.75} />
            </button>
          )}
        </div>

        <div className="np-radio-controls mono">
          {/* Audio Briefing Language Toggle (EN | தமிழ்) */}
          <div className="np-audio-rate-group np-radio-lang-toggle" role="group" aria-label="Briefing audio language">
            <button
              type="button"
              className={`np-audio-rate-btn ${lang === "en" ? "is-active" : ""}`}
              onClick={() => {
                if (lang !== "en") {
                  setSelectedVoiceKey("");
                  onChangeLang("en");
                }
              }}
            >
              EN
            </button>
            <button
              type="button"
              className={`np-audio-rate-btn ${lang === "ta" ? "is-active" : ""}`}
              onClick={() => {
                if (lang !== "ta") {
                  setSelectedVoiceKey("");
                  onChangeLang("ta");
                }
              }}
            >
              தமிழ்
            </button>
          </div>

          <button
            type="button"
            className="np-radio-ctrl-btn"
            onClick={() => playTrack(Math.max(0, trackIndex - 1))}
            disabled={trackIndex === 0}
            aria-label="Previous bulletin item"
            title="Previous track"
          >
            <SkipBack size={13} strokeWidth={1.75} />
          </button>

          <button
            type="button"
            className={`np-radio-play-btn ${isPlaying ? "is-playing" : ""}`}
            onClick={() => {
              if (isPlaying) {
                stopPlayback();
              } else {
                playTrack(trackIndex);
              }
            }}
          >
            {isPlaying ? (
              <>
                <Square size={10} strokeWidth={2} fill="currentColor" />
                <span>{lang === "ta" ? "நிறுத்து" : "STOP"}</span>
              </>
            ) : (
              <>
                <Volume2 size={12} strokeWidth={1.75} />
                <span>{lang === "ta" ? "கேள்" : "PLAY"}</span>
              </>
            )}
          </button>

          <button
            type="button"
            className="np-radio-ctrl-btn"
            onClick={() => playTrack(Math.min(tracks.length - 1, trackIndex + 1))}
            disabled={trackIndex >= tracks.length - 1}
            aria-label="Next bulletin item"
            title="Next track"
          >
            <SkipForward size={13} strokeWidth={1.75} />
          </button>

          {(neuralTamilVoices.length > 0 || neuralEnglishVoices.length > 0 || rankedBrowserVoices.length > 0) && (
            <select
              className="np-radio-voice-select mono"
              value={effectiveVoiceKey}
              onChange={(e) => handleVoiceChange(e.target.value)}
              aria-label="Briefing voice"
            >
              {neuralTamilVoices.length > 0 && (
                <optgroup label="Tamil Neural Voices (தமிழ்)">
                  {neuralTamilVoices.map((v) => (
                    <option key={`neural:${v.id}`} value={`neural:${v.id}`}>
                      {v.label} ★
                    </option>
                  ))}
                </optgroup>
              )}
              {neuralEnglishVoices.length > 0 && (
                <optgroup label="English Neural Voices (EN)">
                  {neuralEnglishVoices.map((v) => (
                    <option key={`neural:${v.id}`} value={`neural:${v.id}`}>
                      {v.label} ★
                    </option>
                  ))}
                </optgroup>
              )}
              {rankedBrowserVoices.length > 0 && (
                <optgroup label="Browser / OS Voices (Fallback)">
                  {rankedBrowserVoices.map((v) => (
                    <option key={`browser:${v.voiceURI}`} value={`browser:${v.voiceURI}`}>
                      {formatVoiceLabel(v)}
                      {isNaturalVoice(v) ? " ★" : ""}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          )}

          <div className="np-audio-rate-group" role="group" aria-label="Briefing speed">
            {[0.9, 1, 1.15].map((rate) => (
              <button
                key={rate}
                type="button"
                className={`np-audio-rate-btn ${speechRate === rate ? "is-active" : ""}`}
                onClick={() => {
                  setSpeechRate(rate);
                  if (isPlaying) {
                    playTrack(trackIndex, effectiveVoiceKey, rate);
                  }
                }}
              >
                {rate === 1 ? "1.0x" : `${rate}x`}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="np-radio-close-btn"
            onClick={() => {
              stopPlayback();
              onClose();
            }}
            aria-label="Close daily audio briefing"
            title="Close briefing"
          >
            <X size={15} strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </aside>
  );
}
