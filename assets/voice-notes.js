/* Own Pace Living voice notes: record, live transcript, saved on this device (IndexedDB). */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var recBtn = $("vnRec"), label = $("vnRecLabel"), timeEl = $("vnTime"), text = $("vnText"), msg = $("vnMsg"), list = $("vnList");
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var canRec = !!(navigator.mediaDevices && window.MediaRecorder);
  var rec = null, chunks = [], audioBlob = null, recog = null, finalText = "", on = false, t0 = 0, timer = null, wake = null, stream = null;
  var MAX = 10 * 60 * 1000;

  // ---- storage
  var dbp = new Promise(function (res, rej) {
    if (!window.indexedDB) return rej();
    var r = indexedDB.open("opl-voice-notes", 1);
    r.onupgradeneeded = function () { r.result.createObjectStore("notes", { keyPath: "id" }); };
    r.onsuccess = function () { res(r.result); }; r.onerror = rej;
  });
  function store(mode, fn) { return dbp.then(function (db) { return new Promise(function (res, rej) { var tx = db.transaction("notes", mode); var q = fn(tx.objectStore("notes")); tx.oncomplete = function () { res(q && q.result); }; tx.onerror = rej; }); }); }
  function allNotes() { return store("readonly", function (s) { return s.getAll(); }); }

  function say(t) { msg.textContent = t; }
  function fmt(ms) { var s = Math.floor(ms / 1000); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); }

  // ---- recording
  function start() {
    if (!canRec && !SR) { say("Sorry, this browser can't record. You can still type a note."); return; }
    audioBlob = null; chunks = []; finalText = text.value ? text.value.replace(/\s*$/, " ") : "";
    var go = canRec ? navigator.mediaDevices.getUserMedia({ audio: true }) : Promise.resolve(null);
    go.then(function (s) {
      stream = s;
      if (s) {
        rec = new MediaRecorder(s);
        rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onstop = function () { audioBlob = new Blob(chunks, { type: rec.mimeType || "audio/webm" }); s.getTracks().forEach(function (t) { t.stop(); }); };
        rec.start(1000);
      }
      if (SR) {
        recog = new SR(); recog.continuous = true; recog.interimResults = true; recog.lang = navigator.language || "en-US";
        recog.onresult = function (e) {
          var interim = "";
          for (var i = e.resultIndex; i < e.results.length; i++) {
            if (e.results[i].isFinal) finalText += e.results[i][0].transcript.trim() + " ";
            else interim += e.results[i][0].transcript;
          }
          text.value = finalText + interim;
        };
        recog.onend = function () { if (on) { try { recog.start(); } catch (x) {} } };
        try { recog.start(); } catch (x) {}
      }
      on = true; t0 = Date.now();
      recBtn.classList.add("on"); label.textContent = "Tap to stop";
      say(SR ? "Listening. Talk as long as you like." : "Recording. This browser can't write down words, so you can type them after.");
      timer = setInterval(function () { var d = Date.now() - t0; timeEl.textContent = "Recording " + fmt(d); if (d > MAX) stop(); }, 500);
      if (navigator.wakeLock) navigator.wakeLock.request("screen").then(function (w) { wake = w; }).catch(function () {});
    }).catch(function () { say("We couldn't use the microphone. Please allow the microphone and try again."); });
  }
  function stop() {
    on = false; clearInterval(timer);
    if (rec && rec.state !== "inactive") rec.stop();
    if (recog) { try { recog.stop(); } catch (x) {} }
    if (wake) { wake.release().catch(function () {}); wake = null; }
    recBtn.classList.remove("on"); label.textContent = "Tap to keep talking";
    timeEl.textContent = "Stopped. Tap Save this note when you're happy with it.";
    say("");
  }
  recBtn.addEventListener("click", function () { on ? stop() : start(); });

  // ---- save / list
  $("vnSave").addEventListener("click", function () {
    if (on) stop();
    setTimeout(function () {
      var t = text.value.trim();
      if (!t && !audioBlob) { say("Nothing to save yet. Tap the big button and talk."); return; }
      var note = { id: Date.now(), date: new Date().toISOString(), text: t, audio: audioBlob };
      store("readwrite", function (s) { return s.put(note); }).then(function () {
        text.value = ""; audioBlob = null; finalText = ""; label.textContent = "Tap to start talking"; timeEl.textContent = "";
        say("Saved. You'll find it below."); render();
      }).catch(function () { say("Sorry, this browser wouldn't save it. Copy your words before you leave."); });
    }, 400);
  });
  $("vnClear").addEventListener("click", function () { if (on) stop(); text.value = ""; finalText = ""; audioBlob = null; label.textContent = "Tap to start talking"; timeEl.textContent = ""; say(""); });

  function btn(txt, cls, fn) { var b = document.createElement("button"); b.type = "button"; b.className = "vn-btn" + (cls ? " " + cls : ""); b.textContent = txt; b.addEventListener("click", fn); return b; }
  function render() {
    allNotes().then(function (notes) {
      notes.sort(function (a, b) { return b.id - a.id; });
      list.innerHTML = "";
      if (!notes.length) { list.innerHTML = "<p>No notes yet.</p>"; return; }
      notes.forEach(function (n) {
        var d = document.createElement("div"); d.className = "vn-note";
        var h = document.createElement("h3"); h.textContent = new Date(n.date).toLocaleString([], { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }); d.appendChild(h);
        var p = document.createElement("p"); p.textContent = n.text || "(Recording only, no words written down.)"; d.appendChild(p);
        var url = null;
        if (n.audio) { url = URL.createObjectURL(n.audio); var a = document.createElement("audio"); a.controls = true; a.src = url; d.appendChild(a); }
        var row = document.createElement("div"); row.className = "vn-row";
        if (n.text) {
          row.appendChild(btn("Copy words", "", function (e) { var b = e.target; (navigator.clipboard ? navigator.clipboard.writeText(n.text) : Promise.reject()).then(function () { b.textContent = "Copied!"; }).catch(function () { b.textContent = "Couldn't copy"; }); }));
          row.appendChild(btn("Email it", "", function () { location.href = "mailto:?subject=" + encodeURIComponent("My note") + "&body=" + encodeURIComponent(n.text); }));
        }
        if (url) row.appendChild(btn("Save recording", "", function () { var l = document.createElement("a"); l.href = url; l.download = "voice-note-" + n.id + (n.audio.type.indexOf("mp4") > -1 ? ".m4a" : ".webm"); l.click(); }));
        var del = btn("Delete", "warn", function () {
          if (!del.dataset.sure) { del.dataset.sure = "1"; del.textContent = "Tap again to delete"; return; }
          store("readwrite", function (s) { return s.delete(n.id); }).then(render);
        });
        row.appendChild(del); d.appendChild(row); list.appendChild(d);
      });
    }).catch(function () { list.innerHTML = "<p>This browser can't keep saved notes. You can still copy or email each note.</p>"; });
  }
  render();
  if (!canRec && !SR) say("This browser can't record. You can still type a note and save it.");
})();
