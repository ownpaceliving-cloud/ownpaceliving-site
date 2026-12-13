/* Clipper: long video -> transcript -> best clips -> styled 9:16 MP4s, all in the browser, free.
   Transcription: Whisper via Transformers.js in a worker (worker.js).
   Rendering: the video is drawn onto a 1080x1920 canvas (blurred fill, punch-in zooms, word-pop
   captions, hook title, progress bar) and recorded with MediaRecorder together with the voice and
   optional background music (auto-ducked under speech). */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var state = { file: null, url: "", name: "", words: [], audio16: null, clips: [] };

  // ---------- 1. video ----------
  $("file").addEventListener("change", function () {
    var f = this.files[0]; if (!f) return;
    if (state.url) URL.revokeObjectURL(state.url);
    state.file = f; state.url = URL.createObjectURL(f); state.name = f.name.replace(/\.[^.]+$/, "");
    state.words = []; state.audio16 = null; state.clips = [];
    $("preview").src = state.url; $("preview").hidden = false;
    renderVid.src = state.url;
    $("transcribe").disabled = false;
    $("transcript").hidden = true; $("clips").innerHTML = ""; $("outputs").innerHTML = "";
    setStatus("tStatus", "Ready. Click Transcribe.");
    updateButtons();
  });

  function setStatus(id, t, err) { $(id).textContent = t; $(id).className = "status" + (err ? " err" : ""); }
  function setBar(id, p) { $(id).style.width = Math.round(Math.max(0, Math.min(1, p)) * 100) + "%"; }
  function fmt(t) { t = Math.max(0, t); var m = Math.floor(t / 60), s = t - m * 60; return m + ":" + (s < 10 ? "0" : "") + s.toFixed(1); }
  function fmt0(t) { t = Math.max(0, Math.round(t)); var m = Math.floor(t / 60), s = t % 60; return m + ":" + (s < 10 ? "0" : "") + s; }
  function parseTime(v) {
    v = String(v).trim(); if (/^\d+(\.\d+)?$/.test(v)) return parseFloat(v);
    var p = v.split(":").map(parseFloat); var t = 0; p.forEach(function (x) { t = t * 60 + (x || 0); }); return t;
  }

  // ---------- 2. transcript ----------
  async function decode16k(file) {
    var ab = await file.arrayBuffer();
    var Ctx = window.AudioContext || window.webkitAudioContext, c;
    try { c = new Ctx({ sampleRate: 16000 }); } catch (e) { c = new Ctx(); }
    var buf = await c.decodeAudioData(ab);
    c.close();
    var d = buf.getChannelData(0);
    if (buf.numberOfChannels > 1) { var d2 = buf.getChannelData(1), m = new Float32Array(d.length); for (var i = 0; i < d.length; i++) m[i] = (d[i] + d2[i]) / 2; d = m; }
    if (buf.sampleRate !== 16000) { // fallback resample (linear)
      var ratio = buf.sampleRate / 16000, out = new Float32Array(Math.floor(d.length / ratio));
      for (var j = 0; j < out.length; j++) out[j] = d[Math.floor(j * ratio)];
      d = out;
    }
    return d;
  }

  var worker = null;
  $("transcribe").addEventListener("click", async function () {
    if (!state.file) return;
    this.disabled = true;
    try {
      setStatus("tStatus", "Reading the audio…"); setBar("tBar", 0);
      state.audio16 = await decode16k(state.file);
      if (!worker) worker = new Worker("worker.js", { type: "module" });
      worker.onmessage = function (e) {
        var m = e.data;
        if (m.type === "status") setStatus("tStatus", m.text);
        else if (m.type === "progress") { setBar("tBar", m.pct); if (m.what === "model") setStatus("tStatus", "Downloading the speech model (first time only)… " + Math.round(m.pct * 100) + "%"); }
        else if (m.type === "error") { setStatus("tStatus", "Transcription failed: " + m.text, true); $("transcribe").disabled = false; }
        else if (m.type === "done") {
          state.words = cleanWords(m.words); setBar("tBar", 1);
          setStatus("tStatus", "Done: " + state.words.length + " words. Now find clips.");
          showTranscript(); $("transcribe").disabled = false; updateButtons();
        }
      };
      var copy = state.audio16.slice(); // keep our copy for loudness scoring
      worker.postMessage({ audio: copy, model: $("model").value, language: "en" }, [copy.buffer]);
    } catch (e) {
      setStatus("tStatus", "Couldn't read this file's audio: " + e.message, true); this.disabled = false;
    }
  });

  function cleanWords(ws) {
    var out = [];
    ws.forEach(function (w) {
      var t = w.w.replace(/\s+/g, " ").trim(); if (!t || /^\[.*\]$|^\(.*\)$/.test(t)) return; // drop [Music] etc.
      out.push({ w: t, s: +w.s, e: Math.max(+w.e, +w.s + 0.05) });
    });
    out.sort(function (a, b) { return a.s - b.s; });
    return out;
  }

  function sentences() {
    var ss = [], cur = [];
    state.words.forEach(function (w, i) {
      var prev = state.words[i - 1];
      if (cur.length && prev && w.s - prev.e > 0.9) { ss.push(cur); cur = []; }
      cur.push(w);
      if (/[.?!]["')]?$/.test(w.w) || cur.length > 40) { ss.push(cur); cur = []; }
    });
    if (cur.length) ss.push(cur);
    return ss.map(function (ws) { return { s: ws[0].s, e: ws[ws.length - 1].e, text: ws.map(function (w) { return w.w; }).join(" "), words: ws }; });
  }

  function showTranscript() {
    var el = $("transcript"); el.hidden = false;
    el.textContent = sentences().map(function (s) { return "[" + fmt0(s.s) + "] " + s.text; }).join("\n");
  }

  $("saveT").addEventListener("click", function () {
    download(new Blob([JSON.stringify({ name: state.name, words: state.words })], { type: "application/json" }), state.name + "-transcript.json");
  });
  $("loadT").addEventListener("change", function () {
    var f = this.files[0]; if (!f) return;
    f.text().then(function (t) {
      var d = JSON.parse(t); state.words = cleanWords(d.words || []);
      setStatus("tStatus", "Loaded " + state.words.length + " words."); showTranscript(); updateButtons();
      if (state.file && !state.audio16) decode16k(state.file).then(function (a) { state.audio16 = a; });
    }).catch(function (e) { setStatus("tStatus", "That file didn't load: " + e.message, true); });
  });

  function updateButtons() {
    var has = state.words.length > 0;
    $("auto").disabled = !has; $("copyPrompt").disabled = !has; $("saveT").disabled = !has;
    $("render").disabled = !(state.file && state.clips.some(function (c) { return c.on; }));
  }

  // ---------- 3. clip picking ----------
  var HOOK = /\b(you|your|why|how|what|never|always|nobody|everyone|everybody|secret|truth|mistake|crazy|insane|honestly|actually|problem|worst|best|stop|wrong|literally|biggest|hate|love|money|free|nobody's|here's|the thing|hot take|i think|i bet|imagine|wait|listen)\b/i;
  var WEAK_START = /^(and|but|so|um|uh|like|because|or|then|yeah|okay|ok|right|also)\b/i;

  function rmsBetween(s, e) {
    var a = state.audio16; if (!a) return 0;
    var i0 = Math.max(0, Math.floor(s * 16000)), i1 = Math.min(a.length, Math.floor(e * 16000)), sum = 0, n = 0;
    for (var i = i0; i < i1; i += 40) { sum += a[i] * a[i]; n++; }
    return n ? Math.sqrt(sum / n) : 0;
  }

  function findClips() {
    var ss = sentences(), N = +$("nClips").value || 6, minL = +$("minLen").value || 25, maxL = Math.max(minL + 2, +$("maxLen").value || 55);
    var totalDur = state.words.length ? state.words[state.words.length - 1].e : 0;
    var globalRms = rmsBetween(0, totalDur) || 1e-6, cands = [];
    for (var i = 0; i < ss.length; i++) {
      var j = i, text = "";
      while (j < ss.length && ss[j].e - ss[i].s < minL) j++;
      for (; j < ss.length && ss[j].e - ss[i].s <= maxL; j++) {
        var s = ss[i].s, e = ss[j].e, dur = e - s, seg = ss.slice(i, j + 1);
        text = seg.map(function (x) { return x.text; }).join(" ");
        var nWords = seg.reduce(function (a, x) { return a + x.words.length; }, 0);
        var first = ss[i].text, score = 0;
        if (HOOK.test(first)) score += 2;
        if (/\?/.test(first)) score += 1.5;
        if (/\d/.test(first)) score += 0.8;
        if (WEAK_START.test(first)) score -= 2;
        if (first.split(" ").length < 4) score -= 0.5;
        score += Math.min(3, (nWords / dur) / 1.2);                      // talks fast and full
        score += Math.min(2, (text.match(/[!?]/g) || []).length * 0.4);  // emotion and questions
        score += Math.min(2.5, (rmsBetween(s, e) / globalRms - 1) * 3);  // louder than usual
        score += (seg.filter(function (x) { return HOOK.test(x.text); }).length / seg.length) * 1.5;
        if (/[.!?]$/.test(ss[j].text)) score += 0.5;                     // ends on a full stop
        cands.push({ s: s, e: e, score: score, text: text, first: first, seg: seg });
      }
    }
    cands.sort(function (a, b) { return b.score - a.score; });
    var picked = [];
    for (var k = 0; k < cands.length && picked.length < N; k++) {
      var c = cands[k];
      if (picked.some(function (p) { return c.s < p.e + 2 && c.e > p.s - 2; })) continue;
      picked.push(c);
    }
    picked.sort(function (a, b) { return a.s - b.s; });
    return picked.map(function (c) {
      var best = c.seg.slice().sort(function (a, b) { return (HOOK.test(b.text) + /\?/.test(b.text)) - (HOOK.test(a.text) + /\?/.test(a.text)); })[0];
      return { start: Math.max(0, c.s - 0.15), end: c.e + 0.35, title: shorten(c.first, 70), hook: shorten(best.text, 60), score: c.score, on: true };
    });
  }
  function shorten(t, n) { t = t.replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : t; }

  $("auto").addEventListener("click", function () {
    state.clips = findClips(); showClips();
    if (!state.clips.length) alert("No clips found. Try a wider length range.");
  });

  $("copyPrompt").addEventListener("click", function () {
    var lines = sentences().map(function (s) { return "[" + fmt(s.s) + " - " + fmt(s.e) + "] " + s.text; }).join("\n");
    var p = "You are a short-form video editor. Below is a timestamped transcript of a long video. Pick the " + ($("nClips").value || 6) +
      " strongest clips for TikTok, YouTube Shorts and Reels, each " + $("minLen").value + " to " + $("maxLen").value + " seconds long.\n" +
      "A strong clip: opens with a hook in the first 2 seconds (no warm-up), has one clear idea, a strong opinion, a funny moment or a surprising fact, and ends on a complete thought. Don't cut mid-sentence.\n" +
      "For each clip give: start and end (seconds, from the transcript times), a title (under 70 characters, curiosity-driven, no clickbait lies), a hook (on-screen text, under 8 words), and a caption (one sentence + 3 to 5 hashtags).\n" +
      "Answer ONLY with JSON like: [{\"start\":12.4,\"end\":51.0,\"title\":\"...\",\"hook\":\"...\",\"caption\":\"...\"}]\n\nTRANSCRIPT:\n" + lines;
    copyText(p, "Prompt copied. Paste it into Claude.");
  });

  $("usePasted").addEventListener("click", function () {
    var t = $("pasted").value, m = t.match(/\[[\s\S]*\]/);
    try {
      var arr = JSON.parse(m ? m[0] : t);
      state.clips = arr.map(function (c) {
        return { start: parseTime(c.start), end: parseTime(c.end), title: c.title || "", hook: c.hook || "", caption: c.caption || "", on: true };
      }).filter(function (c) { return c.end > c.start; });
      showClips();
    } catch (e) { alert("Couldn't read that. Paste only the [ ... ] part of Claude's answer."); }
  });

  function wordsIn(s, e) { return state.words.filter(function (w) { return w.e > s && w.s < e; }); }

  function showClips() {
    var box = $("clips"); box.innerHTML = "";
    state.clips.forEach(function (c, i) {
      var d = document.createElement("div"); d.className = "clip";
      d.innerHTML = '<input type="checkbox" class="on">' +
        '<div><div class="row" style="margin:0"><input type="text" class="title" placeholder="Title"></div>' +
        '<div class="row" style="margin:4px 0"><input type="text" class="hook" placeholder="Hook text on screen"></div>' +
        '<div class="times">Start <input type="text" class="s"> End <input type="text" class="e"> <span class="len"></span>' +
        (c.score != null ? ' <span class="score">score ' + c.score.toFixed(1) + '</span>' : '') +
        ' <button type="button" class="play">Play</button></div><div class="said"></div></div>';
      var q = function (sel) { return d.querySelector(sel); };
      q(".on").checked = c.on; q(".title").value = c.title; q(".hook").value = c.hook;
      q(".s").value = fmt(c.start); q(".e").value = fmt(c.end);
      var refresh = function () {
        q(".len").textContent = Math.round(c.end - c.start) + "s";
        q(".said").textContent = "“" + shorten(wordsIn(c.start, c.end).map(function (w) { return w.w; }).join(" "), 220) + "”";
      };
      refresh();
      q(".on").onchange = function () { c.on = this.checked; updateButtons(); drawPreview(); };
      q(".title").oninput = function () { c.title = this.value; };
      q(".hook").oninput = function () { c.hook = this.value; drawPreview(); };
      q(".s").onchange = function () { c.start = parseTime(this.value); refresh(); };
      q(".e").onchange = function () { c.end = parseTime(this.value); refresh(); };
      q(".play").onclick = function () {
        var v = $("preview"); v.currentTime = c.start; v.play();
        var stopAt = function () { if (v.currentTime >= c.end) { v.pause(); v.removeEventListener("timeupdate", stopAt); } };
        v.addEventListener("timeupdate", stopAt);
      };
      box.appendChild(d);
    });
    updateButtons(); drawPreview();
  }

  // ---------- 4. drawing ----------
  var stage = $("stage"), sctx = stage.getContext("2d");
  var renderVid = document.createElement("video"); renderVid.playsInline = true; renderVid.preload = "auto"; renderVid.crossOrigin = "anonymous";
  var STYLES = {
    pop:   { fill: "#ffffff", hi: "#ffd23f", stroke: "#000000", box: false, pop: true },
    neon:  { fill: "#ffffff", hi: "#39ff88", stroke: "#000000", box: false, pop: true },
    box:   { fill: "#ffffff", hi: "#ffffff", stroke: null, box: true, pop: false },
    clean: { fill: "#ffffff", hi: "#ffffff", stroke: "rgba(0,0,0,.85)", box: false, pop: false }
  };
  function opts() {
    return { layout: $("layout").value, cropX: +$("cropX").value, cap: $("capStyle").value, capY: +$("capY").value, capWords: +$("capWords").value,
      upper: $("capCase").value === "upper", hookOn: $("hookOn").checked, hookAll: $("hookAll").checked, zoom: $("zoomOn").checked,
      bar: $("barOn").checked, handle: $("handle").value.trim() };
  }
  function groupsFor(clip, n) {
    var ws = wordsIn(clip.start, clip.end), gs = [], g = [];
    ws.forEach(function (w, i) {
      var prev = ws[i - 1];
      if (g.length && (g.length >= n || (prev && w.s - prev.e > 0.45) || /[.?!,]$/.test(prev.w))) { gs.push(g); g = []; }
      g.push(w);
    });
    if (g.length) gs.push(g);
    return gs.map(function (g, i) { return { s: g[0].s, e: g[g.length - 1].e, words: g, i: i }; });
  }
  function ease(x) { return x < 0 ? 0 : x > 1 ? 1 : 1 - Math.pow(1 - x, 3); }

  function drawFrame(ctx, W, H, vid, clip, t, groups, o) {
    var vw = vid.videoWidth || 16, vh = vid.videoHeight || 9, rel = t - clip.start, dur = clip.end - clip.start;
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
    // current caption group (also drives the punch-in zoom)
    var gi = -1;
    for (var i = 0; i < groups.length; i++) { if (t >= groups[i].s - 0.05) gi = i; else break; }
    var g = gi >= 0 ? groups[gi] : null;
    var showCap = g && t <= g.e + 0.6;
    var zoom = 1;
    if (o.zoom && g) { var target = (gi % 4 === 1 || gi % 4 === 2) ? 1.09 : 1.0; var prevT = (((gi - 1) % 4 === 1 || (gi - 1) % 4 === 2) ? 1.09 : 1.0); zoom = prevT + (target - prevT) * ease((t - g.s) / 0.18); }
    if (o.layout === "crop") {
      var scale = Math.max(W / vw, H / vh) * zoom, dw = vw * scale, dh = vh * scale;
      var dx = (W - dw) * o.cropX, dy = (H - dh) / 2;
      ctx.drawImage(vid, dx, dy, dw, dh);
    } else {
      var bs = Math.max(W / vw, H / vh) * 1.15;
      ctx.save(); ctx.filter = "blur(36px) brightness(0.5)";
      ctx.drawImage(vid, (W - vw * bs) / 2, (H - vh * bs) / 2, vw * bs, vh * bs);
      ctx.restore();
      var fw = W * zoom, fh = fw * vh / vw, cy = H * 0.42;
      if (fh > H * 0.75) { fh = H * 0.75 * zoom; fw = fh * vw / vh; }
      ctx.save(); ctx.beginPath(); ctx.rect(0, cy - H * 0.375, W, H * 0.75); ctx.clip();
      ctx.drawImage(vid, (W - fw) / 2, cy - fh / 2, fw, fh);
      ctx.restore();
    }
    var u = W / 1080;
    // hook title
    if (o.hookOn && clip.hook && (o.hookAll || rel < 3.5)) {
      var a = o.hookAll ? 1 : Math.min(1, (3.5 - rel) / 0.3) * ease(rel / 0.25 + 0.001);
      ctx.save(); ctx.globalAlpha = Math.max(0, a);
      ctx.font = "900 " + (64 * u) + "px Impact, 'Arial Black', system-ui, sans-serif";
      var lines = wrap(ctx, clip.hook.toUpperCase(), W * 0.82), lh = 74 * u, top = H * 0.085;
      var bw = Math.max.apply(null, lines.map(function (l) { return ctx.measureText(l).width; })) + 60 * u, bh = lines.length * lh + 34 * u;
      ctx.fillStyle = "#ffffff"; roundRect(ctx, (W - bw) / 2, top, bw, bh, 22 * u); ctx.fill();
      ctx.fillStyle = "#111111"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      lines.forEach(function (l, k) { ctx.fillText(l, W / 2, top + 17 * u + lh * (k + 0.5)); });
      ctx.restore();
    }
    // captions
    if (o.cap !== "none" && showCap) {
      var st = STYLES[o.cap] || STYLES.pop, size = 92 * u, y = H * o.capY;
      var since = t - g.s, pop = st.pop ? 1 + 0.12 * (1 - ease(since / 0.15)) : 1;
      ctx.save(); ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.font = "900 " + size + "px Impact, 'Arial Black', system-ui, sans-serif";
      var toks = g.words.map(function (w) { var x = w.w.replace(/^[,.]+|[,.]+$/g, ""); return o.upper ? x.toUpperCase() : x; });
      var space = ctx.measureText(" ").width, widths = toks.map(function (x) { return ctx.measureText(x).width; });
      var total = widths.reduce(function (a, b) { return a + b; }, 0) + space * (toks.length - 1);
      var maxW = W * 0.88, sc = total > maxW ? maxW / total : 1;
      ctx.translate(W / 2, y); ctx.scale(sc * pop, sc * pop);
      var x = -total / 2;
      toks.forEach(function (tok, k) {
        var w = g.words[k], active = t >= w.s - 0.03 && (t < w.e + 0.05 || k === toks.length - 1);
        if (st.box) { ctx.fillStyle = "rgba(0,0,0,.82)"; roundRect(ctx, x - 14, -size * 0.62, widths[k] + 28, size * 1.24, 14); ctx.fill(); }
        if (st.stroke) { ctx.lineJoin = "round"; ctx.lineWidth = size * 0.16; ctx.strokeStyle = st.stroke; ctx.strokeText(tok, x, 0); }
        ctx.fillStyle = active && st.pop ? st.hi : st.fill;
        if (active && st.pop) { ctx.save(); ctx.translate(x + widths[k] / 2, 0); ctx.scale(1.08, 1.08); ctx.translate(-(x + widths[k] / 2), 0); if (st.stroke) ctx.strokeText(tok, x, 0); ctx.fillText(tok, x, 0); ctx.restore(); }
        else ctx.fillText(tok, x, 0);
        x += widths[k] + space;
      });
      ctx.restore();
    }
    if (o.handle) {
      ctx.save(); ctx.font = "700 " + (38 * u) + "px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = "rgba(255,255,255,.75)";
      ctx.fillText(o.handle, W / 2, H * 0.94); ctx.restore();
    }
    if (o.bar) { ctx.fillStyle = "rgba(255,255,255,.25)"; ctx.fillRect(0, H - 12 * u, W, 12 * u); ctx.fillStyle = "#ffd23f"; ctx.fillRect(0, H - 12 * u, W * Math.max(0, Math.min(1, rel / dur)), 12 * u); }
  }
  function wrap(ctx, text, maxW) {
    var words = text.split(" "), lines = [], line = "";
    words.forEach(function (w) { var test = line ? line + " " + w : w; if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test; });
    if (line) lines.push(line);
    return lines.slice(0, 3);
  }
  function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

  // live style preview: first selected clip, a moment with a caption on screen
  var previewTimer = 0;
  function drawPreview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(function () {
      var c = state.clips.find(function (x) { return x.on; }); if (!c || !renderVid.src || rendering) return;
      var o = opts(), gs = groupsFor(c, o.capWords), g = gs[Math.min(1, gs.length - 1)];
      var t = g ? (g.words[Math.min(1, g.words.length - 1)].s + 0.02) : c.start + 1;
      var onSeek = function () { renderVid.removeEventListener("seeked", onSeek); drawFrame(sctx, stage.width, stage.height, renderVid, c, t, gs, Object.assign({}, o, { hookAll: true })); };
      renderVid.addEventListener("seeked", onSeek); renderVid.currentTime = t;
    }, 120);
  }
  ["layout", "cropX", "capStyle", "capY", "capWords", "capCase", "hookOn", "hookAll", "zoomOn", "barOn", "handle"].forEach(function (id) { $(id).addEventListener("input", drawPreview); });

  // ---------- 5. render ----------
  var ac = null, voiceSrc = null, voiceGain, musicGain, analyser, dest, musicEl = null, musicSrc = null, rendering = false, cancelled = false;
  $("music").addEventListener("change", function () {
    var f = this.files[0]; if (!f) return;
    if (!musicEl) { musicEl = new Audio(); musicEl.loop = true; }
    musicEl.src = URL.createObjectURL(f);
  });
  function setupAudio() {
    if (ac) return;
    ac = new (window.AudioContext || window.webkitAudioContext)();
    dest = ac.createMediaStreamDestination();
    voiceSrc = ac.createMediaElementSource(renderVid);
    voiceGain = ac.createGain(); analyser = ac.createAnalyser(); analyser.fftSize = 1024;
    voiceSrc.connect(voiceGain); voiceGain.connect(dest); voiceSrc.connect(analyser);
    musicGain = ac.createGain(); musicGain.gain.value = 0; musicGain.connect(dest);
  }
  function pickMime() {
    var list = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1,mp4a", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
    for (var i = 0; i < list.length; i++) if (MediaRecorder.isTypeSupported(list[i])) return list[i];
    return "";
  }
  function seek(v, t) { return new Promise(function (res) { var f = function () { v.removeEventListener("seeked", f); res(); }; v.addEventListener("seeked", f); v.currentTime = t; }); }

  async function renderClip(c, idx, total) {
    var size = +$("size").value, W = size, H = Math.round(size * 16 / 9);
    var canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext("2d"), o = opts(), groups = groupsFor(c, o.capWords);
    setupAudio(); await ac.resume();
    if (musicEl && !musicSrc) { musicSrc = ac.createMediaElementSource(musicEl); musicSrc.connect(musicGain); }
    var base = +$("musicVol").value, duck = $("duckOn").checked, buf = new Uint8Array(analyser.fftSize);
    await seek(renderVid, c.start);
    drawFrame(ctx, W, H, renderVid, c, c.start, groups, o);
    var stream = new MediaStream([canvas.captureStream(30).getVideoTracks()[0], dest.stream.getAudioTracks()[0]]);
    var mime = pickMime(), rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: size >= 1080 ? 8e6 : 5e6, audioBitsPerSecond: 160000 } : {});
    var chunks = []; rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
    var stopped = new Promise(function (res) { rec.onstop = res; });
    if (musicEl) { musicEl.currentTime = 0; musicGain.gain.value = base; await musicEl.play().catch(function () {}); }
    rec.start(500);
    await renderVid.play();
    await new Promise(function (resolve) {
      var level = 0;
      (function tick() {
        var t = renderVid.currentTime;
        drawFrame(ctx, W, H, renderVid, c, t, groups, o);
        if (musicEl && duck) {
          analyser.getByteTimeDomainData(buf);
          var s = 0; for (var i = 0; i < buf.length; i += 4) { var v = (buf[i] - 128) / 128; s += v * v; }
          level = level * 0.85 + Math.sqrt(s / (buf.length / 4)) * 0.15;
          musicGain.gain.setTargetAtTime(level > 0.02 ? base * 0.35 : base, ac.currentTime, 0.15);
        }
        setBar("rBar", (idx + (t - c.start) / (c.end - c.start)) / total);
        if (t >= c.end || renderVid.ended || cancelled) { resolve(); return; }
        requestAnimationFrame(tick);
      })();
    });
    renderVid.pause(); if (musicEl) musicEl.pause();
    // short music fade at the end
    rec.stop(); await stopped;
    return new Blob(chunks, { type: (mime || "video/webm").split(";")[0] });
  }

  $("render").addEventListener("click", async function () {
    var todo = state.clips.filter(function (c) { return c.on; }); if (!todo.length) return;
    rendering = true; cancelled = false; this.disabled = true; $("cancel").hidden = false;
    for (var i = 0; i < todo.length && !cancelled; i++) {
      var c = todo[i];
      setStatus("rStatus", "Making clip " + (i + 1) + " of " + todo.length + ": " + (c.title || ""));
      try {
        var blob = await renderClip(c, i, todo.length);
        if (!cancelled) addOutput(c, blob, i);
      } catch (e) { setStatus("rStatus", "Clip " + (i + 1) + " failed: " + e.message, true); console.error(e); }
    }
    rendering = false; $("cancel").hidden = true; this.disabled = false;
    if (!cancelled) { setBar("rBar", 1); setStatus("rStatus", "Done. Download each clip below."); }
  });
  $("cancel").addEventListener("click", function () { cancelled = true; setStatus("rStatus", "Stopped."); });

  function postText(c) {
    if (c.caption) return (c.title ? c.title + "\n\n" : "") + c.caption;
    var stop = /^(the|and|that|this|with|have|just|like|they|what|your|you|for|was|are|but|not|its|it's|about|really|there|their|from|when|would|could|because|going|gonna|know|think|yeah|okay|then|them|been|were|will|very|some|more|than)$/i;
    var counts = {};
    wordsIn(c.start, c.end).forEach(function (w) { var k = w.w.toLowerCase().replace(/[^a-z0-9]/g, ""); if (k.length > 3 && !stop.test(k)) counts[k] = (counts[k] || 0) + 1; });
    var tags = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).slice(0, 3).map(function (k) { return "#" + k; });
    return (c.title || c.hook) + "\n\n" + tags.concat(["#shorts", "#fyp"]).join(" ");
  }
  function addOutput(c, blob, i) {
    var ext = blob.type.indexOf("mp4") >= 0 ? "mp4" : "webm", url = URL.createObjectURL(blob);
    var name = (state.name + "-clip" + (i + 1) + "-" + (c.title || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)).replace(/-+$/, "") + "." + ext;
    var d = document.createElement("div"); d.className = "out";
    d.innerHTML = '<video controls playsinline></video><div class="t"></div><div class="row"><a class="btn dl">Download</a><button type="button" class="cp">Copy post text</button></div>' +
      (ext === "webm" ? '<p class="note">This browser saved WebM. Most apps take it; for MP4, use a recent Chrome.</p>' : "");
    d.querySelector("video").src = url; d.querySelector(".t").textContent = c.title || c.hook || "Clip " + (i + 1);
    var a = d.querySelector(".dl"); a.href = url; a.download = name;
    d.querySelector(".cp").onclick = function () { copyText(postText(c), "Post text copied."); };
    $("outputs").appendChild(d);
  }

  // ---------- helpers ----------
  function download(blob, name) { var a = document.createElement("a"), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 60000); }
  function copyText(t, msg) {
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { setStatus("rStatus", msg); alert(msg); })
      .catch(function () { var ta = document.createElement("textarea"); ta.value = t; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); alert(msg); });
  }

  // test hook (used by automated checks): inject a transcript without running Whisper
  window.__clipper = { state: state, setWords: function (w) { state.words = cleanWords(w); showTranscript(); updateButtons(); }, findClips: findClips };
})();
