# The Tamil Nadu Daily (`தமிழ்நாடு நாளிதழ்`)

A bilingual (**English / தமிழ்**) Tamil Nadu broadsheet news aggregator built with React, TypeScript, Vite, and Express.

## Features

- **28+ Live Public RSS Wires + All-India Breaking Stream:** Aggregates Tamil Nadu regional feeds (*The Hindu*, *DT Next*, *Times of India Chennai*, *News18 Tamil Nadu*, *OneIndia Tamil*, *BBC Tamil*, *Puthiya Thalaimurai*) alongside dedicated Core Technology feeds (*The Hindu Technology*, *Indian Express Tech*, *Ars Technica*, *TechCrunch*).
- **On-Demand Bilingual Reading (`EN ↔ தமிழ்`):** Translates headlines, summaries, and extracted full-story paragraphs cleanly via `/api/translate` and `/api/translate-article`.
- **Interactive 38-District Polygon Atlas & District Dossier Drawer:** Choropleth heat map across all 38 districts, **Interior Wire Spotlight**, pinned **My District Edition**, and a slide-over **District Dossier** with audio previews.
- **Daily News Radio Briefing & Local Neural TTS:** Persistent Python `onnxruntime` worker ([ttsWorker.py](server/services/ttsWorker.py)) running **Kokoro-82M** (5 English voices) and **Piper VITS Tamil** (*Valluvar*, *HemaLatha*) with background track prefetching and fallback to browser `window.speechSynthesis`.
- **TNPSC / UPSC Current Affairs Study Digest:** Curates competitive-exam dispatches across 6 syllabus topics with an in-app **Daily Study Sheet**, inline **3-bullet Key Facts** extractor, Print/PDF, and `.md` export.
- **Live Market & Weather Telemetry:** Live Chennai **24K/22K Gold**, **Silver (1g/1kg)**, **Petrol & Diesel**, global bullion/FX spot, **Mettur / Bhavanisagar / Vaigai** dam telemetry (`/api/civic-market`), and Open-Meteo 5-city Tamil Nadu weather (`/api/almanac`).
- **Story Evolution Timeline & Compare Angles:** Clusters related dispatches from rival outlets via Jaccard token similarity.

## Getting Started

```bash
npm install
npm run dev
```

Or build and run the production server on `http://localhost:3001`:

```bash
npm run typecheck
npm run build
npm start
```

## Optional Local Neural TTS Setup

By default the UI falls back gracefully to browser `window.speechSynthesis`. To enable local offline neural voices (`Kokoro EN` + `Piper Tamil`):

1. Create `.venv-tts` with Python 3.12+ and install `kokoro-onnx`, `onnxruntime`, `phonemizer`, `espeakng-loader`, `soundfile`, `numpy`.
2. Place `kokoro-v1.0.onnx` + `voices-v1.0.bin` in `.tts-models/kokoro/` and Tamil ONNX models (`ta_IN-ValluvarNeural-medium.onnx`, `ta_IN-HemaLatha-medium.onnx` + `.onnx.json`) in `.tts-models/piper-ta/`.
