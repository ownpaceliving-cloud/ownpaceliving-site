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

  // ---------- topics (evergreen starters until the live news topic engine is built) ----------
  var TOPICS = [
    "Seventy-dollar games with a battle pass on top. Fair, or a cash grab? Pick a side and say why.",
    "Studios keep laying people off right after record profits. Is that ever the right call? Yes or no, and why?",
    "Live service games: should a studio shut one down after a year, or owe players more time?",
    "Early access. Smart way to build a game with players, or charging people to beta test?",
    "Remakes and remasters everywhere. Is the industry out of ideas, or are players asking for this?",
    "Subscription libraries like Game Pass. Good for players long term, or bad for the games themselves?",
    "Should every big game launch on PC on day one? Make the case.",
    "Microtransactions in full-price single-player games. Ever acceptable? Where's your line?",
    "Delays. Would you rather a game ship late and good, or on time and patched? Be honest.",
    "AI in game development. Which uses are fine, and which ones cross a line for you?",
    "Review scores. Do they still matter, or do players just watch streamers now?",
    "Handheld PCs versus home consoles. Which one is the future, and why?",
    "Mobile games make the most money in the industry. Should console players care?",
    "Should games have an easy mode by law of common sense? Defend your answer.",
    "Game prices: should a 10-hour game cost less than a 100-hour game?"
  ];
  var topicIdx = Math.floor(Math.random() * TOPICS.length);
  function currentTopic() { return TOPICS[topicIdx % TOPICS.length]; }
  function showTopic() { topicText.textContent = currentTopic(); }
  function speak(text) {
    if (!$("optSpeak").checked || !window.speechSynthesis) return;
    try { speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(text); u.rate = 1.02; speechSynthesis.speak(u); } catch (e) {}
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
      (function loop() {
        an.getByteTimeDomainData(buf);
        var sum = 0; for (var i = 0; i < buf.length; i++) { var v = (buf[i] - 128) / 128; sum += v * v; }
        meterBar.style.width = Math.min(100, Math.sqrt(sum / buf.length) * 400) + "%";
        rafId = requestAnimationFrame(loop);
      })();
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
      chunks: 0, bytes: 0, chunkTimes: [], hidden: [], events: [], topics: [currentTopic()],
      wakeLock: $("optWake").checked, standalone: isStandalone(), ua: navigator.userAgent
    };
    var sid = cur.id, i = 0;
    recorder.ondataavailable = function (e) {
      if (!e.data || !e.data.size || !cur) return;
      var idx = i++;
      cur.chunks++; cur.bytes += e.data.size; cur.chunkTimes.push(now());
      if (document.hidden) log("chunk " + idx + " arrived while screen locked/hidden (" + e.data.size + " bytes)");
      tx("chunks", "readwrite", function (st) { st.put({ sid: sid, i: idx, t: now(), blob: e.data }); })
        .catch(function (err) { log("save failed: " + err.message); });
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
    startMeter();
    speak(currentTopic());
  }

  async function stop() {
    if (!recorder) return;
    var rec = recorder, s = cur;
    big.disabled = true;
    await new Promise(function (res) { rec.onstop = res; try { rec.stop(); } catch (e) { res(); } });
    stream.getTracks().forEach(function (t) { t.stop(); });
    if (wakeLock) { try { await wakeLock.release(); } catch (e) {} wakeLock = null; }
    if (audioCtx) { try { audioCtx.close(); } catch (e) {} audioCtx = null; }
    cancelAnimationFrame(rafId); meterBar.style.width = "0";
    if (window.speechSynthesis) speechSynthesis.cancel();
    s.ended = now();
    if (s.hidden.length && !s.hidden[s.hidden.length - 1].end) s.hidden[s.hidden.length - 1].end = s.ended;
    log("stopped");
    recorder = null; stream = null;
    await new Promise(function (r) { setTimeout(r, 300); }); // let the last chunk save
    say("Checking the recording…");
    s.result = await analyse(s);
    await putSession(s);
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
        '<audio controls preload="metadata"></audio>' +
        '<div class="row"><a class="btn dl">Download</a><button type="button" class="copy">Copy test report</button><button type="button" class="del">Delete</button></div>';
      div.querySelector(".verdict").textContent = res.headline || "";
      div.querySelector("audio").src = url;
      var a = div.querySelector(".dl"); a.href = url; a.download = "riff-" + new Date(s.started).toISOString().slice(0, 16).replace(/[:T]/g, "-") + "." + ext;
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

  // ---------- buttons ----------
  big.addEventListener("click", function () { recorder ? stop() : start(); });
  $("next").addEventListener("click", function () {
    topicIdx++; showTopic(); speak(currentTopic());
    if (cur) { cur.topics.push(currentTopic()); log("next topic: " + currentTopic().slice(0, 40) + "…"); }
  });
  $("repeat").addEventListener("click", function () { speak(currentTopic()); });

  openDb().then(renderSessions).catch(function (e) { say("Can't save on this phone (private browsing?): " + e.message, "bad"); });
  showTopic();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () {});
})();
