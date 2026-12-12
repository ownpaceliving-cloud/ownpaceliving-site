/* Own Pace Living: big "Tell us what would help" voice button.
   Records a short voice message, turns the words into text in the browser (where supported),
   and sends both to our shop script, which emails the text to us. Turn on with voiceReady:true in config.js. */
(function () {
  var cfg = window.OPL_CONFIG || {};
  if (!cfg.voiceReady || !cfg.shopEndpoint) return;
  if (!navigator.mediaDevices || !window.MediaRecorder) return;

  var css = document.createElement("style");
  css.textContent =
    "body{padding-bottom:96px}.vb-open{position:fixed;right:18px;bottom:18px;z-index:60;display:flex;align-items:center;gap:10px;background:#a8322d;color:#fff;border:0;border-radius:999px;padding:16px 24px;font:700 1.15rem/1.1 'Atkinson Hyperlegible',sans-serif;box-shadow:0 10px 28px rgba(0,0,0,.25);cursor:pointer}" +
    ".vb-open span{font-size:1.6rem}.vb-open:focus-visible{outline:4px solid #f2c94c;outline-offset:3px}" +
    ".vb-back{position:fixed;inset:0;z-index:70;background:rgba(20,28,24,.55);display:flex;align-items:center;justify-content:center;padding:16px}" +
    ".vb-card{background:#fff;border-radius:22px;max-width:520px;width:100%;padding:26px;font-family:'Atkinson Hyperlegible',sans-serif;color:#24302a;box-shadow:0 20px 50px rgba(0,0,0,.3)}" +
    ".vb-card h2{font-family:Gloock,Georgia,serif;font-size:1.9rem;margin:0 0 8px}.vb-card p{font-size:1.15rem;line-height:1.5;margin:0 0 14px}" +
    ".vb-rec{display:block;width:100%;border:0;border-radius:18px;padding:22px;font:700 1.4rem 'Atkinson Hyperlegible',sans-serif;background:#466653;color:#fff;cursor:pointer}" +
    ".vb-rec.on{background:#a8322d}.vb-card textarea,.vb-card input{width:100%;box-sizing:border-box;font:1.15rem 'Atkinson Hyperlegible',sans-serif;padding:12px;border:2px solid #cfd8cf;border-radius:12px;margin:6px 0 12px}" +
    ".vb-card label{font-weight:700;font-size:1.05rem}.vb-row{display:flex;gap:10px;margin-top:6px}.vb-row button{flex:1;border-radius:14px;padding:16px;font:700 1.2rem 'Atkinson Hyperlegible',sans-serif;cursor:pointer}" +
    ".vb-send{background:#466653;color:#fff;border:0}.vb-cancel{background:#fff;color:#24302a;border:2px solid #cfd8cf}.vb-msg{min-height:1.4em;font-weight:700}" +
    "@media (max-width:600px){.vb-open{left:12px;right:12px;bottom:12px;justify-content:center}}";
  document.head.appendChild(css);

  var open = document.createElement("button");
  open.className = "vb-open"; open.type = "button";
  open.innerHTML = '<span aria-hidden="true">🎤</span> Tell us what would help';
  document.body.appendChild(open);

  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  open.addEventListener("click", function () {
    var back = document.createElement("div"); back.className = "vb-back";
    back.innerHTML =
      '<div class="vb-card" role="dialog" aria-modal="true" aria-labelledby="vb-t">' +
      '<h2 id="vb-t">Tell us what would help</h2>' +
      '<p>Tap the big button and just talk. Tell us what&#39;s hard at home, or what you wish someone made. A real person reads every message.</p>' +
      '<button class="vb-rec" type="button">🎤 Tap to start talking</button>' +
      '<p class="vb-msg" aria-live="polite"></p>' +
      '<label for="vb-text">What we heard (you can fix any words)</label>' +
      '<textarea id="vb-text" rows="4" placeholder="Your words will appear here as you talk. You can also type."></textarea>' +
      '<label for="vb-contact">Your email or phone, if you&#39;d like an answer (optional)</label>' +
      '<input id="vb-contact" type="text" autocomplete="email">' +
      '<div class="vb-row"><button class="vb-cancel" type="button">Close</button><button class="vb-send" type="button">Send to us</button></div></div>';
    document.body.appendChild(back);
    var rec = back.querySelector(".vb-rec"), msg = back.querySelector(".vb-msg"), text = back.querySelector("#vb-text");
    var recorder = null, chunks = [], stream = null, sr = null, audio = null, stopTimer = null, base = "";

    function say(t) { msg.textContent = t; }
    function stopAll() {
      if (recorder && recorder.state !== "inactive") recorder.stop();
      if (sr) { try { sr.stop(); } catch (e) {} }
      clearTimeout(stopTimer);
    }
    function close() { stopAll(); if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); back.remove(); open.focus(); }

    rec.addEventListener("click", function () {
      if (recorder && recorder.state === "recording") { stopAll(); return; }
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) {
        stream = s; chunks = []; audio = null; base = text.value ? text.value + " " : "";
        recorder = new MediaRecorder(s);
        recorder.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
        recorder.onstop = function () {
          var blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
          var fr = new FileReader(); fr.onload = function () { audio = fr.result; }; fr.readAsDataURL(blob);
          rec.classList.remove("on"); rec.textContent = "🎤 Tap to talk again";
          say("Got it. Check the words below, then tap Send to us.");
          s.getTracks().forEach(function (t) { t.stop(); });
        };
        recorder.start();
        rec.classList.add("on"); rec.textContent = "⏹ Tap when you're done";
        say("Listening... take your time.");
        stopTimer = setTimeout(stopAll, 120000); // 2 minutes max
        if (SR) {
          sr = new SR(); sr.lang = "en-US"; sr.continuous = true; sr.interimResults = true;
          var finalText = "";
          sr.onresult = function (e) {
            var interim = "";
            for (var i = e.resultIndex; i < e.results.length; i++) {
              if (e.results[i].isFinal) finalText += e.results[i][0].transcript + " ";
              else interim += e.results[i][0].transcript;
            }
            text.value = base + finalText + interim;
          };
          sr.onerror = function () {};
          try { sr.start(); } catch (e) {}
        } else {
          say("Listening... (this browser can't show your words, but we'll still hear your recording)");
        }
      }).catch(function () {
        say("We couldn't use your microphone. You can type your message below instead.");
      });
    });

    back.querySelector(".vb-cancel").addEventListener("click", close);
    back.addEventListener("click", function (e) { if (e.target === back) close(); });
    back.querySelector(".vb-send").addEventListener("click", function () {
      var btn = this;
      stopAll();
      setTimeout(function () {
        if (!text.value.trim() && !audio) { say("Please say or type something first."); return; }
        btn.disabled = true; say("Sending...");
        fetch(cfg.shopEndpoint, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ action: "voice", text: text.value, audio: audio || "", contact: back.querySelector("#vb-contact").value, page: location.pathname }) })
          .then(function (r) { return r.json(); })
          .then(function (r) {
            if (!r.ok) throw new Error(r.error);
            back.querySelector(".vb-card").innerHTML = '<h2>Thank you!</h2><p>We got your message and we read every one. It helps us choose what to make next.</p><div class="vb-row"><button class="vb-send" type="button">Close</button></div>';
            back.querySelector(".vb-send").addEventListener("click", close);
          })
          .catch(function () { btn.disabled = false; say("That didn't send. Please try again, or email ownpaceliving@gmail.com."); });
      }, 600); // let the recording finish saving
    });
    rec.focus();
  });
})();
