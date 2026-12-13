/* Riff recorder, prototype v1.
   One big button: reads a topic out loud, records the mic in 2-second chunks,
   and saves every chunk on the phone (IndexedDB) the moment it arrives, so a crash,
   a dropped signal or a killed tab never loses more than ~2 seconds.
   It also logs when the screen locks or the page goes to the background, and after
   Stop it compares the length of the saved audio with the real elapsed time.
   That tells us whether this phone keeps recording with the screen locked. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var big = $("big"), statusEl = $("status"), logEl = $("log"), meterBar = document.querySelector("#meter i");
  var topicText = $("topicText"), sessionsEl = $("sessions");

  // ---------- topics: fresh daily headlines (topics.json, built by a free daily job) + evergreen backups ----------
  var EVERGREEN = [
    "Is working from home better for people, or did we lose something? Pick a side.",
    "Tipping is everywhere now, even at self checkout. Fair, or out of control?",
    "Should phones be banned in schools? Yes or no, and why?",
    "What's one thing everybody buys that's a total rip-off? Make the case.",
    "Is a college degree still worth the money? Defend your answer.",
    "Streaming was supposed to be cheaper than cable. Is it now worse? Why?",
    "What's a rule of everyday life you'd get rid of tomorrow?",
    "Subscriptions for everything, even car features. Where's your line?",
    "Is social media making people happier or more miserable? Pick one.",
    "Seventy-dollar games with a battle pass on top. Fair, or a cash grab?",
    "Remakes and sequels everywhere, in movies and games. Out of ideas, or giving people what they want?",
    "AI writing, art and voices. Which uses are fine, and which ones cross a line for you?",
    "Self-checkout. Convenience, or stores making customers do the work for free?",
    "Is it rude to call someone without texting first? Defend your answer.",
    "What's the most overrated thing right now? Go."
  ].map(function (t) { return { spoken: t, display: t }; });
  var TOPICS = EVERGREEN.slice(), topicIdx = Math.floor(Math.random() * EVERGREEN.length);
  fetch("topics.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    if (!d || !d.topics || !d.topics.length) return;
    var fresh = d.topics.map(function (t) { return { spoken: t.spoken, display: t.headline + " — " + t.ask, source: t.source, link: t.link, category: t.category }; });
    // fresh headlines first (in a new random order each time), evergreen after
    for (var i = fresh.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = fresh[i]; fresh[i] = fresh[j]; fresh[j] = x; }
    TOPICS = fresh.concat(EVERGREEN); topicIdx = 0;
    if (!cur) showTopic();
    log(fresh.length + " fresh topics loaded (updated " + d.updated + ")");
  }).catch(function () {});
  function topicObj() { return TOPICS[topicIdx % TOPICS.length]; }
  function currentTopic() { return topicObj().spoken; }
  function showTopic() {
    var t = topicObj();
    topicText.textContent = t.display;
    $("topicSrc").textContent = t.source ? t.source + (t.category ? " · " + t.category : "") : "";
  }
  var speaking = false, speakTimer = 0;
  function speak(text, force) {
    if ((!force && !$("optSpeak").checked) || !window.speechSynthesis) return;
    try {
      speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(text); u.rate = 1.02;
      var done = function () { if (speaking) { speaking = false; lastSound = now(); } clearTimeout(speakTimer); };
      speaking = true; u.onend = u.onerror = done;
      // some phones never fire "end"; give up after roughly how long the line takes to say
      clearTimeout(speakTimer); speakTimer = setTimeout(done, 1500 + text.split(/\s+/).length * 450);
      speechSynthesis.speak(u);
    } catch (e) { speaking = false; }
  }
  function nextTopic(spoken) {
    topicIdx++; showTopic(); followUps = 0;
    speak((spoken ? "Next topic. " : "") + currentTopic());
    if (cur) { cur.topics.push({ t: now(), topic: currentTopic() }); log("topic: " + currentTopic().slice(0, 60) + "…"); }
  }

  // ---------- talk-back: when you pause, it asks a follow-up; after a few, it moves on ----------
  var FOLLOW = [
    "Why do you think that?",
    "Okay, but what's the other side's best argument, and why is it wrong?",
    "Give me that take in one sentence, like a headline.",
    "Who wins and who loses here?",
    "If you were in charge, what would you do instead?",
    "Has this ever happened to you, or someone you know? Tell the story.",
    "What would make you change your mind?",
    "What's the part nobody's talking about?",
    "Say it louder for the people in the back. What's the real problem?",
    "Is this going to matter a year from now? Why?"
  ];
  var lastSound = 0, talkedSince = 0, followUps = 0, followIdx = Math.floor(Math.random() * FOLLOW.length);
  function talkBackTick(level) {
    if (!cur || speaking || !$("optTalk").checked) return;
    var t = now();
    if (level > 0.035) { if (!talkedSince) talkedSince = t; lastSound = t; return; }
    // you talked for at least 5s, then went quiet for 3.5s
    if (talkedSince && lastSound - talkedSince > 5000 && t - lastSound > 3500) {
      talkedSince = 0;
      if (followUps >= 2) { nextTopic(true); return; }
      followUps++;
      var q = FOLLOW[followIdx++ % FOLLOW.length];
      log("follow-up: " + q); speak(q, true);
    } else if (talkedSince && t - lastSound > 3500) talkedSince = 0; // a short burst, not a real answer
  }

  // ---------- log ----------
  var t0 = 0;
  function now() { return Date.now(); }
  function log(msg) {
    var s = t0 ? ((now() - t0) / 1000).toFixed(1) + "s " : "";
    var line = new Date().toLocaleTimeString() + "  " + s + msg;
    logEl.textContent = line + "\n" + logEl.textContent;
    if (cur) cur.events.push({ t: now(), msg: msg });
  }
  function say(t, cls) { statusEl.textContent = t; statusEl.className = cls || ""; }

  // ---------- storage ----------
  var db;
  function openDb() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open("riff", 1);
      r.onupgradeneeded = function () {
        var d = r.result;
        d.createObjectStore("sessions", { keyPath: "id" });
        d.createObjectStore("chunks", { keyPath: ["sid", "i"] });
      };
      r.onsuccess = function () { db = r.result; res(db); };
      r.onerror = function () { rej(r.error); };
    });
  }
  function tx(store, mode, fn) {
    return new Promise(function (res, rej) {
      var t = db.transaction(store, mode), s = t.objectStore(store), out;
      out = fn(s);
      t.oncomplete = function () { res(out && out.result !== undefined ? out.result : out); };
      t.onerror = function () { rej(t.error); };
    });
  }
  function putSession(s) { var copy = Object.assign({}, s); delete copy.stream; return tx("sessions", "readwrite", function (st) { st.put(copy); }); }
  function allSessions() { return tx("sessions", "readonly", function (st) { return st.getAll(); }); }
  function chunksFor(sid) {
    return tx("chunks", "readonly", function (st) { return st.getAll(IDBKeyRange.bound([sid, 0], [sid, Infinity])); });
  }
  function deleteSession(sid) {
    return Promise.all([
      tx("sessions", "readwrite", function (st) { st.delete(sid); }),
      tx("chunks", "readwrite", function (st) { st.delete(IDBKeyRange.bound([sid, 0], [sid, Infinity])); })
    ]);
  }

  // ---------- recording ----------
  var cur = null, recorder = null, stream = null, wakeLock = null, audioCtx = null, rafId = 0;

  function pickMime() {
    var opts = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/aac", "audio/ogg;codecs=opus"];
    for (var i = 0; i < opts.length; i++) if (window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(opts[i])) return opts[i];
    return "";
  }

  async function lockScreenOn() {
    if (!$("optWake").checked || !("wakeLock" in navigator)) return;
    try {
      wakeLock = await navigator.wakeLock.request("screen");
      log("screen kept on (wake lock)");
      wakeLock.addEventListener("release", function () { log("wake lock released"); });
    } catch (e) { log("wake lock not available: " + e.message); }
  }

  function startMeter() {
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      var src = audioCtx.createMediaStreamSource(stream), an = audioCtx.createAnalyser();
      an.fftSize = 512; src.connect(an);
      var buf = new Uint8Array(an.fftSize);
      // a timer (not animation frames) so pause detection keeps going if the phone allows it in the background
      rafId = setInterval(function () {
        an.getByteTimeDomainData(buf);
        var sum = 0; for (var i = 0; i < buf.length; i++) { var v = (buf[i] - 128) / 128; sum += v * v; }
        var level = Math.sqrt(sum / buf.length);
        meterBar.style.width = Math.min(100, level * 400) + "%";
        talkBackTick(level);
      }, 150);
    } catch (e) { log("level meter off: " + e.message); }
  }

  async function start() {
    if (!navigator.mediaDevices || !window.MediaRecorder) { say("This browser can't record audio. Try Chrome or Safari.", "bad"); return; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (e) { say("Microphone blocked. Allow the mic for this site and try again.", "bad"); log("mic error: " + e.message); return; }

    var mime = pickMime();
    recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
    t0 = now();
    cur = {
      id: "s" + t0, started: t0, ended: null, mime: recorder.mimeType || mime || "audio/webm",
      chunks: 0, bytes: 0, chunkTimes: [], hidden: [], events: [], topics: [{ t: t0, topic: currentTopic() }], transcript: [],
      wakeLock: $("optWake").checked, standalone: isStandalone(), ua: navigator.userAgent
    };
    var sid = cur.id, i = 0;
    recorder.ondataavailable = function (e) {
      if (!e.data || !e.data.size || !cur) return;
      var idx = i++;
      cur.chunks++; cur.bytes += e.data.size; cur.chunkTimes.push(now());
      if (document.hidden) log("chunk " + idx + " arrived while screen locked/hidden (" + e.data.size + " bytes)");
      tx("chunks", "readwrite", function (st) { st.put({ sid: sid, i: idx, t: now(), blob: e.data, up: 0 }); })
        .then(pump).catch(function (err) { log("save failed: " + err.message); });
    };
    recorder.onerror = function (e) { log("recorder error: " + (e.error && e.error.message)); };
    recorder.onpause = function () { log("recorder paused by the system"); };
    recorder.onresume = function () { log("recorder resumed"); };
    stream.getAudioTracks().forEach(function (tr) {
      tr.onmute = function () { log("MIC MUTED by the phone"); };
      tr.onunmute = function () { log("mic unmuted"); };
      tr.onended = function () { log("MIC ENDED by the phone"); };
    });
    recorder.start(2000);
    await putSession(cur);
    log("recording started (" + cur.mime + (cur.standalone ? ", home-screen app" : ", browser tab") + ")");

    big.classList.add("on"); big.innerHTML = "Stop<small>tap when you're done</small>";
    say("Recording. Talk whenever you're ready.", "ok");
    lockScreenOn();
    lastSound = now(); talkedSince = 0; followUps = 0;
    startMeter();
    speak(currentTopic());
    startVoice();
  }

  async function stop() {
    if (!recorder) return;
    var rec = recorder, s = cur;
    big.disabled = true;
    await new Promise(function (res) { rec.onstop = res; try { rec.stop(); } catch (e) { res(); } });
    stream.getTracks().forEach(function (t) { t.stop(); });
    if (wakeLock) { try { await wakeLock.release(); } catch (e) {} wakeLock = null; }
    if (audioCtx) { try { audioCtx.close(); } catch (e) {} audioCtx = null; }
    clearInterval(rafId); meterBar.style.width = "0";
    if (window.speechSynthesis) speechSynthesis.cancel();
    stopVoice();
    s.ended = now();
    if (s.hidden.length && !s.hidden[s.hidden.length - 1].end) s.hidden[s.hidden.length - 1].end = s.ended;
    log("stopped");
    recorder = null; stream = null;
    await new Promise(function (r) { setTimeout(r, 300); }); // let the last chunk save
    say("Checking the recording…");
    s.result = await analyse(s);
    s.drive = drive() ? { state: "pending" } : null;
    await putSession(s);
    pump();
    cur = null; t0 = 0;
    big.disabled = false; big.classList.remove("on"); big.innerHTML = "Start<small>tap once, then riff</small>";
    say(s.result.headline, s.result.cls);
    renderSessions();
  }

  // ---------- did it survive the lock? ----------
  function audioDuration(blob) {
    return blob.arrayBuffer().then(function (ab) {
      var Ctx = window.AudioContext || window.webkitAudioContext, c = new Ctx();
      return new Promise(function (res) {
        c.decodeAudioData(ab, function (b) { res(b.duration); c.close(); }, function () { res(null); c.close(); });
      });
    }).catch(function () { return null; });
  }
  async function analyse(s) {
    var rows = await chunksFor(s.id);
    var blob = new Blob(rows.map(function (r) { return r.blob; }), { type: s.mime });
    var wall = (s.ended - s.started) / 1000;
    var dur = await audioDuration(blob);
    var hiddenSec = s.hidden.reduce(function (a, h) { return a + ((h.end || s.ended) - h.start) / 1000; }, 0);
    // chunks expected every 2s; count how many arrived during hidden time
    var hiddenChunks = s.chunkTimes.filter(function (t) { return s.hidden.some(function (h) { return t >= h.start && t <= (h.end || s.ended); }); }).length;
    var muted = s.events.some(function (e) { return /MUTED|ENDED|paused/.test(e.msg); });
    var r = { wall: wall, audio: dur, hiddenSec: hiddenSec, hiddenChunks: hiddenChunks, bytes: blob.size, muted: muted };
    var lost = dur == null ? null : Math.max(0, wall - dur);
    if (dur == null) { r.headline = "Saved. (This browser can't measure the length, so listen back to check the locked part.)"; r.cls = "warn"; r.pass = null; }
    else if (hiddenSec < 5) { r.headline = "Saved " + fmt(dur) + ". The screen never locked, so this one doesn't test locking."; r.cls = "warn"; r.pass = null; }
    else if (lost < 2 + wall * 0.05 && !muted) { r.headline = "PASS: kept recording through " + fmt(hiddenSec) + " of locked screen. Saved " + fmt(dur) + "."; r.cls = "ok"; r.pass = true; }
    else { r.headline = "FAIL: lost about " + fmt(lost || hiddenSec) + " while the screen was locked. Keep the screen on, or try the home-screen app."; r.cls = "bad"; r.pass = false; }
    return r;
  }
  function fmt(sec) { sec = Math.round(sec); var m = Math.floor(sec / 60), s = sec % 60; return m ? m + "m " + s + "s" : s + "s"; }

  // ---------- library ----------
  var urls = [];
  async function renderSessions() {
    urls.forEach(URL.revokeObjectURL); urls = [];
    var list = (await allSessions()).sort(function (a, b) { return b.started - a.started; });
    if (!list.length) { sessionsEl.innerHTML = '<p class="meta">No sessions yet.</p>'; return; }
    sessionsEl.innerHTML = "";
    for (const s of list) {
      if (cur && s.id === cur.id) continue;
      var rows = await chunksFor(s.id);
      var blob = new Blob(rows.map(function (r) { return r.blob; }), { type: s.mime });
      var url = URL.createObjectURL(blob); urls.push(url);
      var ext = /mp4|aac/.test(s.mime) ? "m4a" : /ogg/.test(s.mime) ? "ogg" : "webm";
      var when = new Date(s.started).toLocaleString();
      var div = document.createElement("div"); div.className = "sess";
      var res = s.result || { headline: s.ended ? "" : "Recovered: the page closed mid-session, but the audio up to that point was saved.", cls: "warn" };
      div.innerHTML =
        '<div><b>' + when + '</b></div>' +
        '<div class="verdict ' + (res.cls || "") + '"></div>' +
        '<div class="meta">' + (s.standalone ? "Home-screen app" : "Browser tab") + " · screen-on " + (s.wakeLock ? "ON" : "OFF") +
        " · " + rows.length + " chunks · " + Math.round(blob.size / 1024) + " KB</div>" +
        '<div class="meta drive"></div>' +
        '<audio controls preload="metadata"></audio>' +
        '<div class="row"><button type="button" class="mp3">Save as MP3</button><a class="btn dl">Original file</a></div>' +
        '<div class="row"><button type="button" class="txt">Transcript</button><button type="button" class="copy">Copy test report</button><button type="button" class="del">Delete</button></div>';
      div.querySelector(".verdict").textContent = res.headline || "";
      driveLine(div.querySelector(".drive"), s, rows);
      div.querySelector("audio").src = url;
      var a = div.querySelector(".dl"); a.href = url; a.download = "riff-" + new Date(s.started).toISOString().slice(0, 16).replace(/[:T]/g, "-") + "." + ext;
      var base = a.download.replace(/\.[a-z0-9]+$/, "");
      div.querySelector(".mp3").onclick = (function (blob, base) { return function () {
        var btn = this; btn.disabled = true; btn.textContent = "Making MP3…";
        toMp3(blob, function (p) { btn.textContent = "Making MP3… " + Math.round(p * 100) + "%"; })
          .then(function (mp3) { btn.textContent = "Save as MP3"; btn.disabled = false; saveFile(mp3, base + ".mp3"); })
          .catch(function (e) { btn.textContent = "Save as MP3"; btn.disabled = false; say("Couldn't make the MP3 (" + e.message + "). Use Original file.", "bad"); });
      }; })(blob, base);
      div.querySelector(".txt").onclick = (function (s, base) { return function () {
        if (!(s.transcript || []).length) { say("No transcript for this one. Tick \"Voice commands + transcript\" before you start.", "warn"); return; }
        saveFile(new Blob([transcriptText(s)], { type: "text/plain" }), base + ".txt");
      }; })(s, base);
      div.querySelector(".copy").onclick = (function (s) { return function () {
        var txt = report(s);
        (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { say("Test report copied. Paste it to Claude.", "ok"); })
          .catch(function () { prompt("Copy this report:", txt); });
      }; })(s);
      div.querySelector(".del").onclick = (function (s) { return function () {
        if (confirm("Delete this session from the phone?")) deleteSession(s.id).then(renderSessions);
      }; })(s);
      sessionsEl.appendChild(div);
    }
  }
  function report(s) {
    var r = s.result || {};
    return [
      "Riff lock test " + new Date(s.started).toISOString(),
      "Result: " + (r.headline || "recovered/unfinished"),
      "Mode: " + (s.standalone ? "home-screen app" : "browser tab") + ", keep-screen-on " + (s.wakeLock ? "on" : "off"),
      "Elapsed " + (r.wall || 0).toFixed(1) + "s, audio " + (r.audio == null ? "?" : r.audio.toFixed(1)) + "s, hidden " + (r.hiddenSec || 0).toFixed(1) + "s, chunks while hidden " + (r.hiddenChunks || 0),
      "Format " + s.mime + ", " + (s.chunks || 0) + " chunks",
      "Device " + s.ua,
      "Events:", (s.events || []).map(function (e) { return "  +" + ((e.t - s.started) / 1000).toFixed(1) + "s " + e.msg; }).join("\n")
    ].join("\n");
  }

  // ---------- screen lock / background tracking ----------
  document.addEventListener("visibilitychange", function () {
    if (!cur) return;
    if (document.hidden) { cur.hidden.push({ start: now(), end: null }); log("screen locked or app in background"); }
    else {
      var h = cur.hidden[cur.hidden.length - 1]; if (h && !h.end) h.end = now();
      log("back on screen" + (h ? " after " + fmt((h.end - h.start) / 1000) : ""));
      if (recorder) log("recorder state: " + recorder.state);
      if (wakeLock === null || (wakeLock && wakeLock.released)) lockScreenOn();
    }
    putSession(cur);
  });
  window.addEventListener("pagehide", function () { if (cur) { log("page closing"); putSession(cur); } });

  function isStandalone() { return (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true; }

  // ---------- voice commands + free live transcript (phone's built-in speech recognition, optional) ----------
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, sr = null, srOn = false;
  function startVoice() {
    if (!SR || !$("optVoice").checked) return;
    srOn = true;
    try {
      sr = new SR(); sr.continuous = true; sr.interimResults = false; sr.lang = navigator.language || "en-US";
      sr.onresult = function (e) {
        for (var i = e.resultIndex; i < e.results.length; i++) {
          if (!e.results[i].isFinal) continue;
          var txt = e.results[i][0].transcript.trim(); if (!txt || !cur) continue;
          if (speaking) continue; // that was the phone talking
          cur.transcript.push({ t: now() - cur.started, text: txt });
          var low = txt.toLowerCase();
          if (/\b(stop|end) (the )?recording\b/.test(low)) { log("heard: stop recording"); stop(); return; }
          if (/\b(next|new|different) (topic|question)\b|\bskip (it|this)\b/.test(low)) { log("heard: next topic"); nextTopic(true); }
          else if (/\b(repeat|say that again|say it again)\b/.test(low)) speak(currentTopic(), true);
        }
      };
      sr.onerror = function (e) { log("voice commands: " + e.error); if (e.error === "not-allowed" || e.error === "service-not-allowed") srOn = false; };
      sr.onend = function () { if (srOn && cur) { try { sr.start(); } catch (e) {} } };
      sr.start();
      log("voice commands on");
    } catch (e) { log("voice commands unavailable: " + e.message); }
  }
  function stopVoice() { srOn = false; if (sr) { try { sr.stop(); } catch (e) {} sr = null; } }

  // ---------- MP3 export (plays on any phone, computer, CapCut, Descript, YouTube) ----------
  function loadLame() {
    if (window.lamejs) return Promise.resolve();
    return new Promise(function (res, rej) { var sc = document.createElement("script"); sc.src = "lame.min.js"; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); });
  }
  async function toMp3(blob, onProgress) {
    await loadLame();
    var ab = await blob.arrayBuffer();
    var Ctx = window.AudioContext || window.webkitAudioContext, c;
    try { c = new Ctx({ sampleRate: 44100 }); } catch (e) { c = new Ctx(); }
    var buf = await new Promise(function (res, rej) { c.decodeAudioData(ab, res, rej); });
    c.close();
    var rate = buf.sampleRate, ch0 = buf.getChannelData(0), ch1 = buf.numberOfChannels > 1 ? buf.getChannelData(1) : null;
    var enc = new lamejs.Mp3Encoder(1, rate, 96), out = [], block = 1152 * 20, pcm = new Int16Array(block);
    for (var i = 0; i < ch0.length; i += block) {
      var n = Math.min(block, ch0.length - i);
      for (var k = 0; k < n; k++) { var v = ch1 ? (ch0[i + k] + ch1[i + k]) / 2 : ch0[i + k]; v = Math.max(-1, Math.min(1, v)); pcm[k] = v < 0 ? v * 0x8000 : v * 0x7fff; }
      var mp3 = enc.encodeBuffer(n === block ? pcm : pcm.subarray(0, n)); if (mp3.length) out.push(new Uint8Array(mp3));
      if ((i / block) % 50 === 0) { onProgress && onProgress(i / ch0.length); await new Promise(function (r) { setTimeout(r, 0); }); }
    }
    var end = enc.flush(); if (end.length) out.push(new Uint8Array(end));
    return new Blob(out, { type: "audio/mpeg" });
  }
  function saveFile(blob, name) {
    var file = null; try { file = new File([blob], name, { type: blob.type }); } catch (e) {}
    // phones: open the share sheet (Save to Files, Drive, AirDrop, email). computers: normal download.
    if (file && navigator.canShare && navigator.canShare({ files: [file] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
      return navigator.share({ files: [file], title: name }).catch(function () { plainDownload(blob, name); });
    }
    plainDownload(blob, name);
  }
  function plainDownload(blob, name) {
    var a = document.createElement("a"), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
  }
  function transcriptText(s) {
    var lines = ["Riff session " + new Date(s.started).toLocaleString(), ""];
    var evs = (s.topics || []).map(function (t) { return typeof t === "string" ? null : { t: t.t - s.started, line: "[TOPIC] " + t.topic }; }).filter(Boolean)
      .concat((s.transcript || []).map(function (x) { return { t: x.t, line: x.text }; })).sort(function (a, b) { return a.t - b.t; });
    evs.forEach(function (e) { var sec = Math.round(e.t / 1000); lines.push("[" + Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0") + "] " + e.line); });
    return lines.join("\n");
  }

  // ---------- free Google Drive backup (tools/riff-drive-backup.gs, set up once) ----------
  function drive() { try { var d = JSON.parse(localStorage.getItem("riffDrive") || "null"); return d && d.url && d.code ? d : null; } catch (e) { return null; } }
  (function readConnectLink() {
    var m = location.hash.match(/drive=([^&]+)&code=([\w]+)/);
    if (!m) return;
    localStorage.setItem("riffDrive", JSON.stringify({ url: decodeURIComponent(m[1]), code: m[2] }));
    history.replaceState(null, "", location.pathname);
    setTimeout(function () { say("Connected to your Google Drive. New sessions back up automatically.", "ok"); }, 50);
  })();
  function showDrive() {
    var d = drive();
    $("driveState").textContent = d ? "On: every session saves to Drive > Riff sessions." : "Off: sessions stay on this phone only.";
    $("driveOff").style.display = d ? "" : "none";
  }
  function b64(blob) {
    return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(",")[1] || ""); }; r.onerror = rej; r.readAsDataURL(blob); });
  }
  async function send(body) {
    var d = drive(); body.code = d.code;
    var r = await fetch(d.url, { method: "POST", body: JSON.stringify(body) }); // text/plain: no CORS preflight
    var j = await r.json();
    if (!j.ok) throw new Error(j.error || "Drive said no");
    return j;
  }
  function extFor(mime) { return /mp4|aac/.test(mime) ? "m4a" : /ogg/.test(mime) ? "ogg" : "webm"; }
  function baseName(s) { return "riff-" + new Date(s.started).toISOString().slice(0, 16).replace(/[:T]/g, "-"); }
  var pumping = false, pumpAgain = false, retryTimer = 0, backoff = 2000;
  async function pump() {
    if (!drive() || !db) return;
    if (pumping) { pumpAgain = true; return; }
    pumping = true; clearTimeout(retryTimer);
    try {
      var list = (await allSessions()).sort(function (a, b) { return a.started - b.started; });
      for (const s0 of list) {
        var s = (cur && s0.id === cur.id) ? cur : s0;
        if (s.drive && s.drive.state === "done") continue;
        if (!s.drive && s.ended) continue; // made before Drive was connected
        var rows = await chunksFor(s.id), label = new Date(s.started).toLocaleString();
        for (const r of rows) {
          if (r.up) continue;
          await send({ action: "put", sid: s.id, name: "audio", i: r.i, data: await b64(r.blob), label: label });
          r.up = 1; await tx("chunks", "readwrite", function (st) { st.put(r); });
        }
        if (s === cur) { if (!s.drive) s.drive = { state: "pending" }; continue; } // still recording
        if (!s.ended) s.ended = rows.length ? rows[rows.length - 1].t : s.started; // page closed mid-session: back up what was saved
        var base = baseName(s), d = s.drive || (s.drive = {});
        if (!d.joined) {
          var j = await send({ action: "join", sid: s.id, name: "audio", parts: rows.length, filename: base + "." + extFor(s.mime), mime: s.mime });
          d.joined = true; d.folder = j.folder; await putSession(s); log("backed up to Drive: " + base);
        }
        if (!d.text && (s.transcript || []).length) { await send({ action: "text", sid: s.id, filename: base + "-transcript.txt", text: transcriptText(s) }); d.text = true; await putSession(s); }
        if (!d.mp3) {
          var mp3 = await toMp3(new Blob(rows.map(function (r) { return r.blob; }), { type: s.mime }));
          await send({ action: "file", sid: s.id, filename: base + ".mp3", mime: "audio/mpeg", data: await b64(mp3) });
          d.mp3 = true; await putSession(s);
        }
        d.state = "done"; await putSession(s);
        renderSessions();
      }
      backoff = 2000;
    } catch (e) {
      log("Drive backup waiting (" + e.message + "), retrying in " + Math.round(backoff / 1000) + "s");
      retryTimer = setTimeout(pump, backoff); backoff = Math.min(backoff * 2, 60000);
    } finally { pumping = false; if (pumpAgain) { pumpAgain = false; setTimeout(pump, 0); } }
  }
  function driveLine(el, s, rows) {
    if (!s.drive) { el.textContent = drive() ? "Not in Drive (recorded before Drive was connected)" : ""; return; }
    if (s.drive.state === "done") { el.innerHTML = 'In Google Drive ✓ <a href="" target="_blank" rel="noopener">open folder</a>'; el.querySelector("a").href = s.drive.folder || "https://drive.google.com"; return; }
    var up = rows.filter(function (r) { return r.up; }).length;
    el.textContent = "Backing up to Drive: " + up + " of " + rows.length + " pieces" + (up === rows.length ? ", finishing…" : "") + (navigator.onLine ? "" : " (waiting for signal)");
  }
  window.addEventListener("online", function () { backoff = 2000; pump(); });
  $("driveOff").addEventListener("click", function () { if (confirm("Stop backing up to Google Drive on this phone?")) { localStorage.removeItem("riffDrive"); showDrive(); } });

  // ---------- buttons ----------
  big.addEventListener("click", function () { recorder ? stop() : start(); });
  $("next").addEventListener("click", function () { nextTopic(false); });
  $("repeat").addEventListener("click", function () { speak(currentTopic()); });

  showDrive();
  openDb().then(function () { renderSessions(); pump(); }).catch(function (e) { say("Can't save on this phone (private browsing?): " + e.message, "bad"); });
  showTopic();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () {});
})();
