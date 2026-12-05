import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpenCheck,
  Check,
  Clock,
  Copy,
  ExternalLink,
  History,
  Info,
  Languages,
  MapPin,
  Square,
  User,
  Volume2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CATEGORY_MAP } from "../data/categories";
import { UI_STRINGS } from "../data/i18n";
import { prefetchArticleDetail, useArticleDetail } from "../hooks/useArticleDetail";
import type { TranslationMap } from "../hooks/useNewsFeed";
import type { LanguageCode, NewsArticle } from "../types/news";
import { formatExactIst, formatRelativeTime } from "../utils/formatTime";
import { extractStudyFacts } from "../utils/examDigest";
import {
  fetchNeuralCapabilities,
  formatVoiceLabel,
  isNaturalVoice,
  type NeuralTtsCapabilities,
  prepareSpokenSegments,
  rankVoicesForLang,
} from "../utils/speechReader";

interface ArticleDetailModalProps {
  article: NewsArticle | null;
  articlesList: NewsArticle[];
  globalLang: LanguageCode;
  isBookmarked: boolean;
  onToggleBookmark: (article: NewsArticle) => void;
  onSelectArticle: (article: NewsArticle) => void;
  onClose: () => void;
  onStartSingleAudio?: () => void;
  translations: TranslationMap;
}

export function ArticleDetailModal({
  article,
  articlesList,
  globalLang,
  isBookmarked,
  onToggleBookmark,
  onSelectArticle,
  onClose,
  onStartSingleAudio,
  translations,
}: ArticleDetailModalProps) {
  const [modalLangOverride, setModalLangOverride] = useState<LanguageCode | null>(null);
  const [imageRejected, setImageRejected] = useState(false);
  const [copiedFactNote, setCopiedFactNote] = useState(false);
  const [readProgress, setReadProgress] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [segmentProgress, setSegmentProgress] = useState<{ current: number; total: number } | null>(
    null
  );
  const [audioBarOpen, setAudioBarOpen] = useState(false);
  const [neuralCaps, setNeuralCaps] = useState<NeuralTtsCapabilities>({
    available: false,
    enReady: false,
    taReady: false,
    voices: [],
  });
  const [allBrowserVoices, setAllBrowserVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceKey, setSelectedVoiceKey] = useState<string>("");
  const [speechRate, setSpeechRate] = useState<number>(1);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const speechSessionRef = useRef(0);
  const currentSegmentRef = useRef(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioObjectUrlRef = useRef<string | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);

  const browserSpeechSupported =
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined";

  const stopSpeech = useCallback(
    (hideBar = false) => {
      speechSessionRef.current += 1;
      currentSegmentRef.current = 0;

      if (ttsAbortRef.current) {
        ttsAbortRef.current.abort();
        ttsAbortRef.current = null;
      }

      if (audioRef.current) {
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.pause();
        audioRef.current.removeAttribute("src");
      }

      if (audioObjectUrlRef.current) {
        URL.revokeObjectURL(audioObjectUrlRef.current);
        audioObjectUrlRef.current = null;
      }

      if (browserSpeechSupported) {
        window.speechSynthesis.cancel();
      }

      setIsLoadingAudio(false);
      setIsSpeaking(false);
      setSegmentProgress(null);
      if (hideBar) {
        setAudioBarOpen(false);
      }
    },
    [browserSpeechSupported]
  );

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
    const syncVoices = () => {
      const list = window.speechSynthesis.getVoices();
      if (list.length > 0) {
        setAllBrowserVoices(list);
      }
    };
    syncVoices();
    window.speechSynthesis.addEventListener("voiceschanged", syncVoices);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", syncVoices);
    };
  }, [browserSpeechSupported]);

  useEffect(() => {
    setModalLangOverride(null);
    setImageRejected(false);
    setCopiedFactNote(false);
    setReadProgress(0);
    stopSpeech(true);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [article?.id, stopSpeech]);

  const activeLang = modalLangOverride ?? globalLang;
  const t = UI_STRINGS[activeLang];

  const neuralVoicesForLang = useMemo(
    () => neuralCaps.voices.filter((v) => v.lang === activeLang),
    [neuralCaps.voices, activeLang]
  );

  const rankedBrowserVoices = useMemo(
    () => rankVoicesForLang(allBrowserVoices, activeLang),
    [allBrowserVoices, activeLang]
  );

  const effectiveVoiceKey = useMemo(() => {
    if (selectedVoiceKey) {
      if (selectedVoiceKey.startsWith("neural:")) {
        const id = selectedVoiceKey.slice(7);
        if (neuralVoicesForLang.some((v) => v.id === id)) return selectedVoiceKey;
      } else if (selectedVoiceKey.startsWith("browser:")) {
        const uri = selectedVoiceKey.slice(8);
        if (rankedBrowserVoices.some((v) => v.voiceURI === uri)) return selectedVoiceKey;
      }
    }
    if (neuralVoicesForLang.length > 0) {
      return `neural:${neuralVoicesForLang[0].id}`;
    }
    if (rankedBrowserVoices.length > 0) {
      return `browser:${rankedBrowserVoices[0].voiceURI}`;
    }
    return "";
  }, [selectedVoiceKey, neuralVoicesForLang, rankedBrowserVoices]);

  const effectiveIsNeural = effectiveVoiceKey.startsWith("neural:");
  const effectiveBrowserVoice = useMemo(() => {
    if (!effectiveVoiceKey.startsWith("browser:")) return null;
    const uri = effectiveVoiceKey.slice(8);
    return rankedBrowserVoices.find((v) => v.voiceURI === uri) ?? null;
  }, [effectiveVoiceKey, rankedBrowserVoices]);

  const canSpeak = neuralVoicesForLang.length > 0 || browserSpeechSupported;

  useEffect(() => {
    stopSpeech();
  }, [activeLang, stopSpeech]);

  useEffect(() => {
    return () => {
      stopSpeech(true);
    };
  }, [stopSpeech]);

  const {
    detail,
    loadingDetail,
    baseParagraphs,
    translatedBody,
    translatingBody,
  } = useArticleDetail(article, activeLang);

  const currentIdx = article
    ? articlesList.findIndex((item) => item.id === article.id)
    : -1;
  const prevArticle = currentIdx > 0 ? articlesList[currentIdx - 1] : null;
  const nextArticle =
    currentIdx >= 0 && currentIdx < articlesList.length - 1
      ? articlesList[currentIdx + 1]
      : null;

  useEffect(() => {
    if (!article) return;
    if (nextArticle) prefetchArticleDetail(nextArticle);
    if (prevArticle) prefetchArticleDetail(prevArticle);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && prevArticle) onSelectArticle(prevArticle);
      if (e.key === "ArrowRight" && nextArticle) onSelectArticle(nextArticle);
    };

    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [article, onClose, onSelectArticle, prevArticle, nextArticle]);

  if (!article) return null;

  const catMeta = CATEGORY_MAP[article.category];
  const cachedHeadline = translations[article.id];

  const displayHeadline =
    activeLang === article.originalLanguage
      ? article.originalHeadline
      : translatedBody?.headline ||
        (activeLang === "ta"
          ? cachedHeadline?.headlineTa || article.headlineTa || article.originalHeadline
          : cachedHeadline?.headlineEn || article.headline);

  const displayParagraphs =
    activeLang === article.originalLanguage
      ? baseParagraphs
      : translatedBody?.paragraphs && translatedBody.paragraphs.length > 0
        ? translatedBody.paragraphs
        : baseParagraphs;

  const isExpanding =
    loadingDetail ||
    (activeLang !== article.originalLanguage && translatingBody && !translatedBody);

  const immediateLead =
    activeLang === "ta"
      ? cachedHeadline?.summaryTa || article.summaryTa || article.fullSummary || article.summary
      : cachedHeadline?.summaryEn || article.fullSummary || article.summary;

  const shownParagraphs =
    !isExpanding && displayParagraphs.length > 0
      ? displayParagraphs
      : immediateLead
        ? [immediateLead]
        : displayParagraphs;

  const studyFacts = extractStudyFacts(article, displayHeadline, shownParagraphs, activeLang);

  const heroImage = article.imageUrl || detail?.imageUrl;

  const toggleAudioListen = () => {
    if (!canSpeak) return;
    if (isSpeaking) {
      stopSpeech();
      return;
    }
    startSpeechFrom(0);
  };

  const startSpeechFrom = (
    startIdx = 0,
    voiceKeyOverride?: string,
    rateOverride?: number
  ) => {
    if (!canSpeak) return;

    const segments = prepareSpokenSegments(displayHeadline, shownParagraphs, activeLang);
    if (segments.length === 0) return;

    const chosenKey = voiceKeyOverride ?? effectiveVoiceKey;
    const chosenRate = rateOverride ?? speechRate;
    const initialIdx = Math.min(Math.max(0, startIdx), segments.length - 1);

    // Initialize reusable HTMLAudioElement inside user gesture before any async fetch
    if (!audioRef.current) {
      audioRef.current = new Audio();
    }

    stopSpeech();
    onStartSingleAudio?.();
    setAudioBarOpen(true);
    const session = speechSessionRef.current;
    setIsSpeaking(true);
    setSegmentProgress({ current: initialIdx + 1, total: segments.length });

    if (chosenKey.startsWith("neural:")) {
      const voiceId = chosenKey.slice(7);
      const controller = new AbortController();
      ttsAbortRef.current = controller;
      const segmentBlobs = new Map<number, Promise<Blob>>();

      const fetchSegmentBlob = (idx: number): Promise<Blob> => {
        const existing = segmentBlobs.get(idx);
        if (existing) return existing;

        const promise = fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            text: segments[idx],
            lang: activeLang,
            voice: voiceId,
            speed: chosenRate,
          }),
        }).then(async (res) => {
          if (!res.ok) {
            const msg = await res.text().catch(() => "Speech synthesis error");
            throw new Error(msg);
          }
          return res.blob();
        });

        segmentBlobs.set(idx, promise);
        return promise;
      };

      const playNeuralIndex = async (idx: number) => {
        if (speechSessionRef.current !== session || idx >= segments.length) {
          if (speechSessionRef.current === session) {
            currentSegmentRef.current = 0;
            setIsLoadingAudio(false);
            setIsSpeaking(false);
            setSegmentProgress(null);
          }
          return;
        }

        currentSegmentRef.current = idx;
        setSegmentProgress({ current: idx + 1, total: segments.length });
        setIsLoadingAudio(true);

        try {
          const blob = await fetchSegmentBlob(idx);
          if (speechSessionRef.current !== session || !audioRef.current) return;
          setIsLoadingAudio(false);

          // Pre-synthesize next sentence in background while current sentence plays
          if (idx + 1 < segments.length) {
            void fetchSegmentBlob(idx + 1).catch(() => {});
          }

          if (audioObjectUrlRef.current) {
            URL.revokeObjectURL(audioObjectUrlRef.current);
          }
          const url = URL.createObjectURL(blob);
          audioObjectUrlRef.current = url;

          const audio = audioRef.current;
          audio.onended = () => {
            if (speechSessionRef.current === session) {
              void playNeuralIndex(idx + 1);
            }
          };
          audio.onerror = () => {
            if (speechSessionRef.current === session) {
              setIsLoadingAudio(false);
              setIsSpeaking(false);
            }
          };
          audio.src = url;
          await audio.play();
        } catch (err) {
          if (err instanceof DOMException && err.name === "AbortError") return;
          if (speechSessionRef.current === session) {
            setIsLoadingAudio(false);
            setIsSpeaking(false);
          }
        }
      };

      void playNeuralIndex(initialIdx);
      return;
    }

    if (!browserSpeechSupported) {
      setIsSpeaking(false);
      return;
    }

    const latestBrowserVoices = window.speechSynthesis.getVoices();
    const browserPool =
      rankedBrowserVoices.length > 0
        ? rankedBrowserVoices
        : rankVoicesForLang(latestBrowserVoices, activeLang);
    const chosenBrowserVoice = chosenKey.startsWith("browser:")
      ? browserPool.find((v) => v.voiceURI === chosenKey.slice(8)) ?? browserPool[0] ?? null
      : browserPool[0] ?? null;
    const targetBcp47 = chosenBrowserVoice?.lang || (activeLang === "ta" ? "ta-IN" : "en-IN");

    const speakBrowserIndex = (idx: number) => {
      if (speechSessionRef.current !== session || idx >= segments.length) {
        if (speechSessionRef.current === session) {
          currentSegmentRef.current = 0;
          setIsSpeaking(false);
          setSegmentProgress(null);
        }
        return;
      }
      currentSegmentRef.current = idx;
      setSegmentProgress({ current: idx + 1, total: segments.length });

      const utter = new SpeechSynthesisUtterance(segments[idx]);
      utter.lang = targetBcp47;
      if (chosenBrowserVoice) utter.voice = chosenBrowserVoice;
      utter.rate = chosenRate;
      utter.pitch = 1.0;
      utter.onend = () => speakBrowserIndex(idx + 1);
      utter.onerror = () => {
        if (speechSessionRef.current === session) {
          setIsSpeaking(false);
          setSegmentProgress(null);
        }
      };
      window.speechSynthesis.speak(utter);
    };

    speakBrowserIndex(initialIdx);
  };

  const handleVoiceChange = (voiceKey: string) => {
    setSelectedVoiceKey(voiceKey);
    if (isSpeaking) {
      startSpeechFrom(currentSegmentRef.current, voiceKey, speechRate);
    }
  };

  const handleRateChange = (nextRate: number) => {
    setSpeechRate(nextRate);
    if (isSpeaking) {
      startSpeechFrom(currentSegmentRef.current, effectiveVoiceKey, nextRate);
    }
  };

  const handleModalScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll <= 0) {
      setReadProgress(100);
      return;
    }
    const pct = Math.min(100, Math.max(0, Math.round((el.scrollTop / maxScroll) * 100)));
    setReadProgress(pct);
  };

  return (
    <div
      className="np-modal-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="np-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-article-title"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sharp Ink-Black Broadsheet Header Strip */}
        <div className="np-modal-bar">
          <div className="np-modal-bar-left mono">
            <span className="np-red-stamp">{t.fullStory.toUpperCase()}</span>
            <span>{activeLang === "ta" ? catMeta.labelTa : catMeta.shortEn.toUpperCase()}</span>
          </div>

          <div className="np-modal-bar-actions">
            {canSpeak && (
              <button
                type="button"
                className={`np-modal-action-btn mono ${isSpeaking ? "is-speaking" : ""}`}
                onClick={toggleAudioListen}
                aria-pressed={isSpeaking}
                title={
                  isSpeaking
                    ? activeLang === "ta"
                      ? "ஒலிப்பதை நிறுத்து"
                      : "Stop reading aloud"
                    : activeLang === "ta"
                      ? "இயல்பான மனிதக் குரலில் கேட்கவும்"
                      : "Listen in realistic human voice"
                }
              >
                {isSpeaking ? (
                  <Square size={12} strokeWidth={1.75} fill="currentColor" />
                ) : (
                  <Volume2 size={13} strokeWidth={1.5} />
                )}
                <span className="np-hide-sm">
                  {isSpeaking
                    ? activeLang === "ta"
                      ? "நிறுத்து"
                      : "STOP"
                    : activeLang === "ta"
                      ? "கேள்"
                      : "LISTEN"}
                </span>
              </button>
            )}

            <button
              type="button"
              className="np-modal-action-btn mono"
              onClick={() => setModalLangOverride(activeLang === "en" ? "ta" : "en")}
            >
              <Languages size={13} strokeWidth={1.5} />
              <span>
                {translatingBody ? "…" : activeLang === "en" ? "தமிழ்" : "ENGLISH"}
              </span>
            </button>

            <button
              type="button"
              className={`np-modal-action-btn mono ${isBookmarked ? "is-saved" : ""}`}
              onClick={() => onToggleBookmark(article)}
              aria-label={isBookmarked ? t.bookmarkSaved : t.bookmarkSave}
            >
              <Bookmark size={13} strokeWidth={1.5} fill={isBookmarked ? "currentColor" : "none"} />
              <span className="np-hide-sm">
                {(isBookmarked ? t.bookmarkSaved : t.bookmarkSave).toUpperCase()}
              </span>
            </button>

            <button
              type="button"
              className="np-modal-close"
              onClick={onClose}
              aria-label={t.closeModal}
            >
              <X size={16} strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {/* Reading Depth Progress Bar */}
        <div className="np-modal-progress-track" aria-hidden="true">
          <div className="np-modal-progress-fill" style={{ width: `${readProgress}%` }} />
        </div>

        {/* Audio Reader Voice & Speed Control Bar */}
        {canSpeak && audioBarOpen && (
          <div className="np-audio-bar mono" role="region" aria-label="Audio reader controls">
            <div className="np-audio-bar-group">
              <button
                type="button"
                className={`np-audio-play-btn ${isSpeaking ? "is-playing" : ""}`}
                onClick={toggleAudioListen}
              >
                {isSpeaking ? (
                  <>
                    <Square size={10} strokeWidth={2} fill="currentColor" />
                    <span>{activeLang === "ta" ? "நிறுத்து" : "STOP"}</span>
                  </>
                ) : (
                  <>
                    <Volume2 size={12} strokeWidth={1.75} />
                    <span>{activeLang === "ta" ? "மீண்டும் கேள்" : "PLAY"}</span>
                  </>
                )}
              </button>

              {neuralVoicesForLang.length > 0 || rankedBrowserVoices.length > 0 ? (
                <label className="np-audio-voice-select-wrap">
                  <span className="np-audio-label">
                    {activeLang === "ta" ? "குரல்:" : "VOICE:"}
                  </span>
                  <select
                    className="np-audio-voice-select mono"
                    value={effectiveVoiceKey}
                    onChange={(e) => handleVoiceChange(e.target.value)}
                    aria-label={activeLang === "ta" ? "குரலைத் தேர்ந்தெடுக்கவும்" : "Select speech voice"}
                  >
                    {neuralVoicesForLang.length > 0 && (
                      <optgroup
                        label={
                          activeLang === "ta"
                            ? "இயல்பான மனிதக் குரல்கள் (Neural)"
                            : "Realistic Human Voices (Neural)"
                        }
                      >
                        {neuralVoicesForLang.map((voice) => (
                          <option key={`neural:${voice.id}`} value={`neural:${voice.id}`}>
                            {voice.label} ★
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {rankedBrowserVoices.length > 0 && (
                      <optgroup
                        label={
                          activeLang === "ta"
                            ? "கணினி / உலாவி குரல்கள்"
                            : "Browser / OS Voices (Fallback)"
                        }
                      >
                        {rankedBrowserVoices.map((voice) => (
                          <option key={`browser:${voice.voiceURI}`} value={`browser:${voice.voiceURI}`}>
                            {formatVoiceLabel(voice)}
                            {isNaturalVoice(voice) ? " ★" : ""}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </label>
              ) : (
                <span className="np-audio-hint">
                  {activeLang === "ta"
                    ? "தமிழ் குரல் இல்லை"
                    : "No English voice detected"}
                </span>
              )}

              {segmentProgress && (
                <span className="np-audio-progress" aria-live="polite">
                  {isLoadingAudio
                    ? activeLang === "ta"
                      ? "தயாராகிறது…"
                      : "SYNTHESIZING…"
                    : `${segmentProgress.current}/${segmentProgress.total}`}
                </span>
              )}
            </div>

            <div className="np-audio-bar-group">
              <div className="np-audio-rate-group" role="group" aria-label="Playback speed">
                {[0.9, 1, 1.15].map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    className={`np-audio-rate-btn ${speechRate === rate ? "is-active" : ""}`}
                    onClick={() => handleRateChange(rate)}
                  >
                    {rate === 1 ? "1.0x" : `${rate}x`}
                  </button>
                ))}
              </div>

              {(effectiveIsNeural || effectiveBrowserVoice) && (
                <span
                  className={`np-audio-quality ${
                    effectiveIsNeural || isNaturalVoice(effectiveBrowserVoice) ? "is-natural" : ""
                  }`}
                >
                  {effectiveIsNeural
                    ? activeLang === "ta"
                      ? "● இயல்பான மனிதக் குரல்"
                      : "● NEURAL HUMAN VOICE"
                    : isNaturalVoice(effectiveBrowserVoice)
                      ? activeLang === "ta"
                        ? "● இயல்பான குரல்"
                        : "● NATURAL VOICE"
                      : activeLang === "ta"
                        ? "கணினி குரல்"
                        : "OS VOICE"}
                </span>
              )}

              <button
                type="button"
                className="np-audio-dismiss"
                onClick={() => stopSpeech(true)}
                aria-label="Close audio bar"
                title="Close audio controls"
              >
                <X size={13} strokeWidth={1.75} />
              </button>
            </div>
          </div>
        )}

        {/* Scrollable Newspaper Dispatch Body */}
        <div
          ref={scrollContainerRef}
          className="np-modal-scroll"
          onScroll={handleModalScroll}
        >
          {detail?.videoUrl ? (
            <figure className="np-modal-figure">
              <div className="np-modal-video-wrap">
                <video
                  key={detail.videoUrl}
                  controls
                  playsInline
                  preload="metadata"
                  poster={heroImage && !imageRejected ? heroImage : undefined}
                  src={detail.videoUrl}
                />
              </div>
              <figcaption className="np-figcaption np-modal-caption mono">
                FIG. 2.1 — {activeLang === "ta" ? article.sourceTa : article.source} VIDEO DISPATCH
              </figcaption>
            </figure>
          ) : heroImage && !imageRejected ? (
            <figure className="np-modal-figure">
              <div className="np-modal-image-wrap">
                <img
                  src={heroImage}
                  alt={displayHeadline}
                  className="np-grayscale-img"
                  onLoad={(e) => {
                    if (e.currentTarget.naturalWidth < 160 || e.currentTarget.naturalHeight < 90) {
                      setImageRejected(true);
                    }
                  }}
                  onError={() => setImageRejected(true)}
                />
              </div>
              <figcaption className="np-figcaption np-modal-caption mono">
                FIG. 2.1 — {activeLang === "ta" ? article.sourceTa : article.source} DISPATCH PHOTO
              </figcaption>
            </figure>
          ) : (
            <div className="np-halftone-placeholder np-modal-halftone" aria-hidden="true">
              <span className="mono">
                FIG. 2.1 — {(activeLang === "ta" ? article.sourceTa : article.source).toUpperCase()} WIRE ARCHIVE
              </span>
            </div>
          )}

          <div className="np-modal-content">
            <div className="np-meta-tags mono">
              {article.scope === "india" && (
                <span className="np-tag-india">
                  {activeLang === "ta" ? "இந்தியா · தேசியம்" : "INDIA · NATIONAL"}
                </span>
              )}
              <span className="np-tag-outline">
                {activeLang === "ta" ? catMeta.labelTa : catMeta.labelEn.toUpperCase()}
              </span>
              {article.district && (
                <span className="np-tag-outline">
                  <MapPin size={11} strokeWidth={1.5} />
                  <span>
                    {(activeLang === "ta" && article.districtTa
                      ? article.districtTa
                      : article.district
                    ).toUpperCase()}
                  </span>
                </span>
              )}
              {article.isImportant && (
                <span className="np-red-stamp">{t.importantBadge.toUpperCase()}</span>
              )}
            </div>

            <h2
              id="modal-article-title"
              className={`np-modal-headline ${activeLang === "ta" ? "is-tamil" : ""}`}
            >
              {displayHeadline}
            </h2>

            <div className="np-modal-byline mono">
              <strong>{(activeLang === "ta" ? article.sourceTa : article.source).toUpperCase()}</strong>
              {detail?.author && (
                <>
                  <span>·</span>
                  <span className="np-modal-meta-item">
                    <User size={12} strokeWidth={1.5} />
                    <span>BY {detail.author.toUpperCase()}</span>
                  </span>
                </>
              )}
              <span>·</span>
              <time dateTime={article.publishedAt} title={formatExactIst(article.publishedAt)}>
                {formatRelativeTime(article.publishedAt, activeLang).toUpperCase()} ({formatExactIst(article.publishedAt)})
              </time>
              {detail?.readingMinutes && detail.extracted && (
                <>
                  <span>·</span>
                  <span className="np-modal-meta-item">
                    <Clock size={12} strokeWidth={1.5} />
                    <span>
                      {detail.readingMinutes} {t.minRead.toUpperCase()}
                    </span>
                  </span>
                </>
              )}
            </div>

            <div className={`np-modal-body ${activeLang === "ta" ? "is-tamil" : ""}`}>
              {shownParagraphs.map((para, index) => (
                <p key={`${article.id}-p-${index}`} className="np-modal-para">
                  {para}
                </p>
              ))}

              {isExpanding && (
                <div className="np-modal-expanding mono" role="status">
                  <span className="np-expanding-bar" aria-hidden="true" />
                  <span>{t.loadingArticle.toUpperCase()}</span>
                </div>
              )}

              {!loadingDetail && detail && !detail.extracted && (
                <div className="np-modal-fallback-note mono">
                  <div className="np-fallback-text">
                    <Info size={15} strokeWidth={1.5} />
                    <span>
                      {detail.fallbackReason ||
                        (activeLang === "ta"
                          ? "இந்த ஊடகத்தின் முழுக் கட்டுரையை நேரடி தளத்தில் வாசிக்கவும்."
                          : "Full embedded text preview is unavailable for this publisher. Open the original edition below.")}
                    </span>
                  </div>
                  <div className="np-fallback-actions">
                    <a
                      href={detail.url || article.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="np-icon-btn mono"
                    >
                      <span>{activeLang === "ta" ? "மூல தளத்தில் திற" : `OPEN ON ${article.source.toUpperCase()}`}</span>
                      <ExternalLink size={12} strokeWidth={1.5} />
                    </a>
                    {article.relatedCoverage && article.relatedCoverage[0] && (
                      <button
                        type="button"
                        className="np-icon-btn mono"
                        onClick={() => {
                          const alt = article.relatedCoverage![0];
                          onSelectArticle({
                            ...alt,
                            relatedCoverage: [
                              ...article.relatedCoverage!.filter((w) => w.id !== alt.id),
                              article,
                            ],
                          });
                        }}
                      >
                        <span>
                          {activeLang === "ta"
                            ? `${article.relatedCoverage[0].sourceTa} வாசி`
                            : `TRY ${article.relatedCoverage[0].source.toUpperCase()}`}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* TNPSC / Exam Key Facts & Study Takeaways Card */}
            {studyFacts && (
              <section className="np-facts-box" aria-label="Exam Key Facts and Study Takeaways">
                <div className="np-facts-head mono">
                  <span className="np-facts-title">
                    <BookOpenCheck size={14} strokeWidth={1.75} />
                    <span>
                      {activeLang === "ta"
                        ? `தேர்வுக் குறிப்புகள் · ${studyFacts.topic.labelTa}`
                        : `KEY FACTS & EXAM NOTES · ${studyFacts.topic.labelEn.toUpperCase()}`}
                    </span>
                  </span>
                  <button
                    type="button"
                    className={`np-facts-copy-btn mono ${copiedFactNote ? "is-copied" : ""}`}
                    onClick={() => {
                      void navigator.clipboard?.writeText(studyFacts.markdownNote);
                      setCopiedFactNote(true);
                      window.setTimeout(() => setCopiedFactNote(false), 1800);
                    }}
                  >
                    {copiedFactNote ? <Check size={12} strokeWidth={2} /> : <Copy size={12} strokeWidth={1.75} />}
                    <span>
                      {copiedFactNote
                        ? activeLang === "ta"
                          ? "நகலெடுக்கப்பட்டது"
                          : "COPIED"
                        : activeLang === "ta"
                          ? "குறிப்பை நகலெடு"
                          : "COPY NOTE"}
                    </span>
                  </button>
                </div>
                <ul className={`np-facts-list ${activeLang === "ta" ? "is-tamil" : ""}`}>
                  {studyFacts.bullets.map((bullet, idx) => (
                    <li key={`${article.id}-fact-${idx}`}>{bullet}</li>
                  ))}
                </ul>
              </section>
            )}

            {/* Developing Story Chronology & Cross-Wire Coverage Panel */}
            {article.relatedCoverage && article.relatedCoverage.length > 0 && (() => {
              const allNodes = [article, ...article.relatedCoverage].sort(
                (a, b) => new Date(a.publishedAt).getTime() - new Date(b.publishedAt).getTime()
              );

              const switchToWire = (targetId: string) => {
                if (targetId === article.id) return;
                const found = article.relatedCoverage?.find((w) => w.id === targetId);
                if (!found) return;
                onSelectArticle({
                  ...found,
                  relatedCoverage: [
                    ...article.relatedCoverage!.filter((w) => w.id !== found.id),
                    article,
                  ],
                });
              };

              return (
                <>
                  <section className="np-timeline-panel" aria-label="Developing story chronology">
                    <div className="np-wires-head np-timeline-head mono">
                      <History size={13} strokeWidth={1.75} />
                      <span>
                        {activeLang === "ta"
                          ? `செய்தி வளர்ச்சி வரிசை (${allNodes.length} பதிவுகள்)`
                          : `STORY EVOLUTION TIMELINE · ${allNodes.length} DISPATCHES`}
                      </span>
                    </div>
                    <ol className="np-timeline-list">
                      {allNodes.map((node, idx) => {
                        const isCurrent = node.id === article.id;
                        const headline =
                          activeLang === "ta"
                            ? node.headlineTa || node.originalHeadline
                            : node.headline;
                        return (
                          <li
                            key={node.id}
                            className={`np-timeline-item ${isCurrent ? "is-current" : ""}`}
                          >
                            <div className="np-timeline-marker mono">
                              <span>{String(idx + 1).padStart(2, "0")}</span>
                            </div>
                            <div className="np-timeline-body">
                              <div className="np-timeline-meta mono">
                                <strong>{activeLang === "ta" ? node.sourceTa : node.source}</strong>
                                <span>·</span>
                                <time dateTime={node.publishedAt}>
                                  {formatExactIst(node.publishedAt)}
                                </time>
                                {isCurrent && (
                                  <span className="np-red-stamp">
                                    {activeLang === "ta" ? "தற்போது" : "READING"}
                                  </span>
                                )}
                              </div>
                              <p className={`np-timeline-headline ${activeLang === "ta" ? "is-tamil" : ""}`}>
                                {headline}
                              </p>
                            </div>
                            {!isCurrent && (
                              <button
                                type="button"
                                className="np-icon-btn mono"
                                onClick={() => switchToWire(node.id)}
                              >
                                {activeLang === "ta" ? "திற" : "READ"}
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ol>
                  </section>

                  <section className="np-wires-panel" aria-label="Cross-wire coverage">
                    <div className="np-wires-head mono">
                      <span>
                        {activeLang === "ta"
                          ? `பிற ஊடகச் செய்திகள் (${article.relatedCoverage.length})`
                          : `COVERED BY ${article.relatedCoverage.length + 1} WIRES · COMPARE ANGLES`}
                      </span>
                    </div>
                    <div className="np-wires-list">
                      {article.relatedCoverage.map((wire) => (
                        <div key={wire.id} className="np-wire-row">
                          <div className="np-wire-info">
                            <span className="np-wire-source mono">
                              {activeLang === "ta" ? wire.sourceTa : wire.source}
                            </span>
                            <p className={`np-wire-headline ${activeLang === "ta" ? "is-tamil" : ""}`}>
                              {activeLang === "ta"
                                ? wire.headlineTa || wire.originalHeadline
                                : wire.headline}
                            </p>
                          </div>
                          <div className="np-wire-actions">
                            <button
                              type="button"
                              className="np-icon-btn mono"
                              onClick={() => switchToWire(wire.id)}
                            >
                              <span>{activeLang === "ta" ? "வாசி" : "READ WIRE"}</span>
                            </button>
                            <a
                              href={wire.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="np-icon-btn mono"
                              aria-label={`Open ${wire.source}`}
                            >
                              <ExternalLink size={12} strokeWidth={1.5} />
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                </>
              );
            })()}
          </div>
        </div>

        {/* Sticky Modal Footer */}
        <div className="np-modal-footer">
          <div className="np-modal-nav">
            <button
              type="button"
              className="np-btn np-btn-outline"
              disabled={!prevArticle}
              onClick={() => prevArticle && onSelectArticle(prevArticle)}
            >
              <ArrowLeft size={14} strokeWidth={1.5} />
              <span>{t.prevStory}</span>
            </button>

            <button
              type="button"
              className="np-btn np-btn-outline"
              disabled={!nextArticle}
              onClick={() => nextArticle && onSelectArticle(nextArticle)}
            >
              <span>{t.nextStory}</span>
              <ArrowRight size={14} strokeWidth={1.5} />
            </button>
          </div>

          <a
            href={detail?.url || article.url}
            target="_blank"
            rel="noopener noreferrer"
            className="np-btn np-btn-primary"
          >
            <span>{t.openOriginal}</span>
            <ExternalLink size={14} strokeWidth={1.5} />
          </a>
        </div>
      </div>
    </div>
  );
}
