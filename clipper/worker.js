// Clipper transcription worker: free Whisper speech-to-text running inside the browser
// (Transformers.js). No server, no API key. The model downloads once and is cached by the browser.
import { pipeline, env } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.6";

env.allowLocalModels = false;
let asr = null, loadedModel = "";

self.onmessage = async (e) => {
  const { audio, model, language } = e.data;
  try {
    if (!asr || loadedModel !== model) {
      self.postMessage({ type: "status", text: "Downloading the speech model (first time only)…" });
      asr = await pipeline("automatic-speech-recognition", model, {
        dtype: "q8",
        progress_callback: (p) => {
          if (p.status === "progress" && p.total) self.postMessage({ type: "progress", what: "model", pct: p.loaded / p.total });
        },
      });
      loadedModel = model;
    }
    self.postMessage({ type: "status", text: "Transcribing… (about 1 to 3 minutes per 10 minutes of video)" });
    // work through the audio in 5-minute slices so long videos show progress and don't run out of memory
    const SR = 16000, SLICE = SR * 300, words = [];
    for (let off = 0; off < audio.length; off += SLICE) {
      const part = audio.subarray(off, Math.min(audio.length, off + SLICE));
      const opts = { return_timestamps: "word", chunk_length_s: 30, stride_length_s: 5 };
      if (language && !model.endsWith(".en")) { opts.language = language; opts.task = "transcribe"; }
      const out = await asr(part, opts);
      const base = off / SR;
      for (const c of out.chunks || []) {
        const [s, en] = c.timestamp;
        const text = (c.text || "").trim();
        if (!text) continue;
        words.push({ w: text, s: base + (s ?? 0), e: base + (en ?? (s ?? 0) + 0.3) });
      }
      self.postMessage({ type: "progress", what: "transcribe", pct: Math.min(1, (off + SLICE) / audio.length) });
    }
    self.postMessage({ type: "done", words });
  } catch (err) {
    self.postMessage({ type: "error", text: String(err && err.message || err) });
  }
};
