import base64
import contextlib
import io
import json
import os
import re
import sys
import unicodedata
from pathlib import Path

import numpy as np

BASE_DIR = Path(__file__).resolve().parents[2]
MODELS_DIR = BASE_DIR / ".tts-models"
KOKORO_MODEL = MODELS_DIR / "kokoro" / "kokoro-v1.0.onnx"
KOKORO_VOICES = MODELS_DIR / "kokoro" / "voices-v1.0.bin"

TAMIL_MODELS = {
    "ta_valluvar": MODELS_DIR / "piper-ta" / "ta_IN-ValluvarNeural-medium.onnx",
    "ta_hemalatha": MODELS_DIR / "piper-ta" / "ta_IN-HemaLatha-medium.onnx",
}

_kokoro_instance = None
_piper_cache = {}
_espeak_ready = False


def ensure_espeak():
    global _espeak_ready
    if _espeak_ready:
        return
    import espeakng_loader
    from phonemizer.backend.espeak.wrapper import EspeakWrapper

    EspeakWrapper.set_library(espeakng_loader.get_library_path())
    EspeakWrapper.set_data_path(espeakng_loader.get_data_path())
    _espeak_ready = True


def get_kokoro():
    global _kokoro_instance
    if _kokoro_instance is None:
        if not KOKORO_MODEL.exists() or not KOKORO_VOICES.exists():
            raise FileNotFoundError("Kokoro ONNX model files missing in .tts-models/kokoro")
        from kokoro_onnx import Kokoro

        with contextlib.redirect_stdout(sys.stderr):
            _kokoro_instance = Kokoro(str(KOKORO_MODEL), str(KOKORO_VOICES))
    return _kokoro_instance


def get_tamil_model(voice_id: str):
    import onnxruntime as ort

    key = voice_id if voice_id in TAMIL_MODELS else "ta_valluvar"
    if key not in _piper_cache:
        model_path = TAMIL_MODELS[key]
        config_path = Path(f"{model_path}.json")
        if not model_path.exists() or not config_path.exists():
            raise FileNotFoundError(f"Tamil ONNX model missing: {model_path}")

        with open(config_path, "r", encoding="utf-8") as cfg_file:
            cfg = json.load(cfg_file)

        with contextlib.redirect_stdout(sys.stderr):
            sess = ort.InferenceSession(str(model_path), providers=["CPUExecutionProvider"])

        _piper_cache[key] = (sess, cfg)
    return _piper_cache[key]


def ipa_to_piper_ids(ipa: str, id_map: dict) -> list[int]:
    bos = id_map.get("^", [1])
    pad = id_map.get("_", [0])
    eos = id_map.get("$", [2])

    ids: list[int] = []
    ids.extend(bos)
    ids.extend(pad)

    i = 0
    n = len(ipa)
    while i < n:
        matched = False
        if i + 2 <= n:
            pair = ipa[i : i + 2]
            if pair in id_map:
                ids.extend(id_map[pair])
                ids.extend(pad)
                i += 2
                matched = True
        if not matched:
            ch = ipa[i]
            if ch in id_map:
                ids.extend(id_map[ch])
                ids.extend(pad)
            else:
                for nfd_ch in unicodedata.normalize("NFD", ch):
                    if nfd_ch in id_map:
                        ids.extend(id_map[nfd_ch])
                        ids.extend(pad)
            i += 1

    ids.extend(eos)
    return ids


def synthesize_english(text: str, voice_id: str, speed: float) -> bytes:
    import soundfile as sf

    kokoro = get_kokoro()
    selected = voice_id or "af_heart"
    kokoro_lang = "en-gb" if selected.startswith(("bf_", "bm_")) else "en-us"
    clamped_speed = max(0.65, min(1.5, float(speed or 1.0)))

    with contextlib.redirect_stdout(sys.stderr):
        samples, sample_rate = kokoro.create(
            text,
            voice=selected,
            speed=clamped_speed,
            lang=kokoro_lang,
            sentence_pause=0.22,
            clause_pause=0.09,
        )

    buf = io.BytesIO()
    sf.write(buf, samples, sample_rate, format="WAV", subtype="PCM_16")
    return buf.getvalue()


def synthesize_tamil(text: str, voice_id: str, speed: float) -> bytes:
    import soundfile as sf
    from phonemizer import phonemize

    ensure_espeak()
    sess, cfg = get_tamil_model(voice_id or "ta_valluvar")
    sample_rate = int(cfg.get("audio", {}).get("sample_rate", 22050))
    inf_cfg = cfg.get("inference", {})
    noise_scale = float(inf_cfg.get("noise_scale", 0.667))
    base_length_scale = float(inf_cfg.get("length_scale", 1.0))
    noise_w = float(inf_cfg.get("noise_w", 0.8))
    clamped_speed = max(0.65, min(1.5, float(speed or 1.0)))
    length_scale = base_length_scale / clamped_speed
    id_map = cfg["phoneme_id_map"]

    sentences = [s.strip() for s in re.split(r"(?<=[.!?।])\s+|\n+", text) if s.strip()]
    if not sentences:
        sentences = [text]

    silence_samples = int(sample_rate * 0.22)
    chunks: list[np.ndarray] = []

    for idx, sent in enumerate(sentences):
        with contextlib.redirect_stdout(sys.stderr):
            ipa = phonemize(
                sent,
                language="ta",
                backend="espeak",
                with_stress=True,
                preserve_punctuation=True,
                strip=True,
            )
        phoneme_ids = ipa_to_piper_ids(str(ipa), id_map)
        if len(phoneme_ids) <= 3:
            continue

        arr = np.expand_dims(np.array(phoneme_ids, dtype=np.int64), 0)
        lengths = np.array([arr.shape[1]], dtype=np.int64)
        scales = np.array([noise_scale, length_scale, noise_w], dtype=np.float32)

        inputs = {
            "input": arr,
            "input_lengths": lengths,
            "scales": scales,
        }
        input_names = {inp.name for inp in sess.get_inputs()}
        if "sid" in input_names:
            inputs["sid"] = np.array([0], dtype=np.int64)

        audio_out = sess.run(None, inputs)[0]
        audio_1d = np.squeeze(audio_out).astype(np.float32)
        if idx > 0 and chunks:
            chunks.append(np.zeros(silence_samples, dtype=np.float32))
        chunks.append(audio_1d)

    if not chunks:
        raise ValueError("Unable to synthesize non-empty Tamil audio")

    combined = np.concatenate(chunks) if len(chunks) > 1 else chunks[0]
    combined = np.clip(combined, -1.0, 1.0)

    buf = io.BytesIO()
    sf.write(buf, combined, sample_rate, format="WAV", subtype="PCM_16")
    return buf.getvalue()


def main() -> None:
    if hasattr(sys.stdin, "reconfigure"):
        sys.stdin.reconfigure(encoding="utf-8")
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    os.environ.setdefault("OMP_NUM_THREADS", "4")

    for raw_line in sys.stdin:
        line = raw_line.strip()
        if not line:
            continue
        req_id = None
        try:
            payload = json.loads(line)
            req_id = payload.get("id")
            if payload.get("ping"):
                sys.stdout.write(json.dumps({"id": req_id, "ok": True, "ready": True}) + "\n")
                sys.stdout.flush()
                continue

            text = str(payload.get("text") or "").strip()
            lang = "ta" if payload.get("lang") == "ta" else "en"
            voice = str(payload.get("voice") or "").strip()
            speed = float(payload.get("speed") or 1.0)

            if not text:
                raise ValueError("Empty text for speech synthesis")

            wav_bytes = (
                synthesize_tamil(text, voice, speed)
                if lang == "ta"
                else synthesize_english(text, voice, speed)
            )
            encoded = base64.b64encode(wav_bytes).decode("ascii")
            sys.stdout.write(
                json.dumps({"id": req_id, "ok": True, "audioBase64": encoded}) + "\n"
            )
            sys.stdout.flush()
        except Exception as exc:
            sys.stdout.write(
                json.dumps({"id": req_id, "ok": False, "error": str(exc)}) + "\n"
            )
            sys.stdout.flush()


if __name__ == "__main__":
    main()
