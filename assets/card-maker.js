/* Send a Smile card maker. Everything is drawn in the browser; the photo is never uploaded. */
(function () {
  var c = document.getElementById("cm-canvas"); if (!c) return;
  var ctx = c.getContext("2d"), img = null;
  var T = {
    christmas: { bg: "#466653", band: "#a8322d", ink: "#F7F1E6", title: "Merry Christmas", deco: "❄" },
    love: { bg: "#f3d9d6", band: "#b54a5a", ink: "#3a2228", title: "Love you to pieces", deco: "♥" },
    birthday: { bg: "#fbe7b5", band: "#D9A441", ink: "#24302a", title: "Happy birthday!", deco: "★" },
    thinking: { bg: "#f6f3ed", band: "#466653", ink: "#24302a", title: "Thinking of you", deco: "❀" }
  };
  function $(id) { return document.getElementById(id); }
  function theme() { return T[(document.querySelector('input[name="theme"]:checked') || {}).value || "christmas"]; }
  function wrap(text, x, y, max, lh) {
    var words = text.split(" "), line = "";
    words.forEach(function (w) {
      var t = line ? line + " " + w : w;
      if (ctx.measureText(t).width > max && line) { ctx.fillText(line, x, y); line = w; y += lh; } else { line = t; }
    });
    if (line) ctx.fillText(line, x, y);
  }
  function drawFrame(fr, x, y, w, h) {
    var i, n;
    if (fr === "candy") {
      ctx.save(); ctx.beginPath(); ctx.rect(x - 24, y - 24, w + 48, h + 48); ctx.rect(x, y, w, h); ctx.clip("evenodd");
      for (i = -h; i < w + h; i += 40) { ctx.fillStyle = (i / 40) % 2 ? "#ffffff" : "#c8282d"; ctx.beginPath(); ctx.moveTo(x - 24 + i, y - 24); ctx.lineTo(x - 4 + i, y - 24); ctx.lineTo(x - 4 + i - h - 48, y + h + 24); ctx.lineTo(x - 24 + i - h - 48, y + h + 24); ctx.fill(); }
      ctx.restore();
    } else if (fr === "lights") {
      var cols = ["#e53935", "#fdd835", "#43a047", "#1e88e5", "#fb8c00"]; n = 0;
      ctx.strokeStyle = "#1b3d2a"; ctx.lineWidth = 4; ctx.strokeRect(x - 12, y - 12, w + 24, h + 24);
      function bulb(bx, by) { ctx.fillStyle = cols[n++ % cols.length]; ctx.beginPath(); ctx.ellipse(bx, by, 11, 16, 0, 0, Math.PI * 2); ctx.fill(); }
      for (i = 0; i <= w; i += 64) { bulb(x + i, y - 12); bulb(x + i, y + h + 12); }
      for (i = 64; i < h; i += 64) { bulb(x - 12, y + i); bulb(x + w + 12, y + i); }
    } else if (fr === "hearts" || fr === "confetti") {
      var sym = fr === "hearts" ? "\u2665" : "\u25CF", pal = fr === "hearts" ? ["#d6455d", "#f28aa0"] : ["#e53935", "#fdd835", "#43a047", "#1e88e5", "#8e24aa"];
      ctx.font = (fr === "hearts" ? 34 : 18) + "px Arial"; n = 0;
      for (i = 0; i <= w; i += 46) { ctx.fillStyle = pal[n++ % pal.length]; ctx.fillText(sym, x + i, y - 4); ctx.fillText(sym, x + i, y + h + 30); }
      for (i = 40; i < h; i += 46) { ctx.fillStyle = pal[n++ % pal.length]; ctx.fillText(sym, x - 12, y + i); ctx.fillText(sym, x + w + 12, y + i); }
    }
  }
  function draw() {
    var t = theme(), W = c.width, H = c.height;
    ctx.fillStyle = t.bg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = t.band; ctx.fillRect(0, 0, W, 200); ctx.fillRect(0, H - 90, W, 90);
    ctx.fillStyle = "#F7F1E6"; ctx.textAlign = "center";
    ctx.font = "84px Georgia, serif"; ctx.fillText(t.title, W / 2, 130);
    ctx.font = "60px Georgia, serif";
    for (var i = 0; i < 6; i++) { ctx.fillText(t.deco, 90 + i * 180, H - 25); }
    var fx = 140, fy = 260, fw = 800, fh = 640;
    var fr = (document.querySelector('input[name="frame"]:checked') || {}).value || "plain";
    ctx.fillStyle = "#ffffff"; ctx.fillRect(fx - 24, fy - 24, fw + 48, fh + 48);
    if (img) {
      var r = Math.max(fw / img.width, fh / img.height), w = img.width * r, h = img.height * r;
      ctx.save(); ctx.beginPath(); ctx.rect(fx, fy, fw, fh); ctx.clip();
      ctx.drawImage(img, fx + (fw - w) / 2, fy + (fh - h) / 2, w, h); ctx.restore();
    } else {
      ctx.fillStyle = t.band; ctx.globalAlpha = 0.15; ctx.fillRect(fx, fy, fw, fh); ctx.globalAlpha = 1;
      ctx.fillStyle = t.band; ctx.font = "220px Georgia, serif"; ctx.fillText("?", W / 2, fy + fh / 2 + 75);
    }
    drawFrame(fr, fx, fy, fw, fh);
    ctx.fillStyle = t.ink;
    var to = $("cm-to").value.trim(), from = $("cm-from").value.trim();
    ctx.font = "bold 54px Georgia, serif"; if (to) ctx.fillText("Dear " + to + ",", W / 2, 990);
    ctx.font = "44px Arial, sans-serif"; wrap($("cm-msg").value.trim(), W / 2, to ? 1060 : 1010, 900, 58);
    ctx.font = "italic 48px Georgia, serif"; if (from) ctx.fillText("Love, " + from, W / 2, 1220);
  }
  document.getElementById("cm-form").addEventListener("input", draw);
  function loadFile(e) {
    var f = e.target.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () { img = new Image(); img.onload = draw; img.src = r.result; };
    r.readAsDataURL(f);
  }
  $("cm-photo").addEventListener("change", loadFile);
  $("cm-snap-file").addEventListener("change", loadFile);
  var stream = null;
  function stopCam() { if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; $("cm-cam").hidden = true; }
  $("cm-cam-open").addEventListener("click", function () {
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) { $("cm-snap-file").click(); return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false }).then(function (s) {
      stream = s; $("cm-video").srcObject = s; $("cm-cam").hidden = false;
    }).catch(function () { $("cm-snap-file").click(); });
  });
  $("cm-cam-close").addEventListener("click", stopCam);
  $("cm-snap").addEventListener("click", function () {
    var v = $("cm-video"), t = document.createElement("canvas");
    t.width = v.videoWidth; t.height = v.videoHeight;
    var tc = t.getContext("2d"); tc.translate(t.width, 0); tc.scale(-1, 1); tc.drawImage(v, 0, 0);
    img = new Image(); img.onload = draw; img.src = t.toDataURL("image/jpeg", 0.92);
    stopCam();
  });
  function unlock() { $("cm-gate").hidden = true; $("cm-send").hidden = false; try { localStorage.setItem("opl_email", "1"); } catch (e) {} }
  if (localStorage.getItem("opl_email")) unlock();
  $("cm-email").addEventListener("submit", function (e) {
    e.preventDefault();
    var em = $("cm-em").value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { $("cm-em").focus(); return; }
    var cfg = window.OPL_CONFIG || {};
    if (cfg.formEndpoint) {
      var fd = new FormData(e.target); fd.append("page", location.pathname);
      fetch(cfg.formEndpoint, { method: "POST", mode: "no-cors", body: new URLSearchParams(fd) }).catch(function () {});
    }
    if (window.fbq) window.fbq("track", "Lead");
    unlock();
  });
  function blob(cb) { c.toBlob(cb, "image/jpeg", 0.9); }
  $("cm-dl").addEventListener("click", function () {
    blob(function (b) { var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "a-smile-for-you.jpg"; a.click(); });
  });
  $("cm-share").addEventListener("click", function () {
    blob(function (b) {
      var file = new File([b], "a-smile-for-you.jpg", { type: "image/jpeg" });
      var data = { files: [file], title: "A smile for you", text: "Made you a card! ❤" };
      if (navigator.canShare && navigator.canShare(data)) { navigator.share(data).catch(function () {}); }
      else { $("cm-dl").click(); }
    });
  });
  draw();
  if (document.fonts) document.fonts.ready.then(draw);
})();
