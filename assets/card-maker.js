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
  function draw() {
    var t = theme(), W = c.width, H = c.height;
    ctx.fillStyle = t.bg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = t.band; ctx.fillRect(0, 0, W, 200); ctx.fillRect(0, H - 90, W, 90);
    ctx.fillStyle = "#F7F1E6"; ctx.textAlign = "center";
    ctx.font = "84px Georgia, serif"; ctx.fillText(t.title, W / 2, 130);
    ctx.font = "60px Georgia, serif";
    for (var i = 0; i < 6; i++) { ctx.fillText(t.deco, 90 + i * 180, H - 25); }
    var fx = 140, fy = 260, fw = 800, fh = 640;
    ctx.fillStyle = "#ffffff"; ctx.fillRect(fx - 16, fy - 16, fw + 32, fh + 32);
    if (img) {
      var r = Math.max(fw / img.width, fh / img.height), w = img.width * r, h = img.height * r;
      ctx.save(); ctx.beginPath(); ctx.rect(fx, fy, fw, fh); ctx.clip();
      ctx.drawImage(img, fx + (fw - w) / 2, fy + (fh - h) / 2, w, h); ctx.restore();
    } else {
      ctx.fillStyle = t.band; ctx.globalAlpha = 0.15; ctx.fillRect(fx, fy, fw, fh); ctx.globalAlpha = 1;
      ctx.fillStyle = t.band; ctx.font = "220px Georgia, serif"; ctx.fillText("?", W / 2, fy + fh / 2 + 75);
    }
    ctx.fillStyle = t.ink;
    var to = $("cm-to").value.trim(), from = $("cm-from").value.trim();
    ctx.font = "bold 54px Georgia, serif"; if (to) ctx.fillText("Dear " + to + ",", W / 2, 990);
    ctx.font = "44px Arial, sans-serif"; wrap($("cm-msg").value.trim(), W / 2, to ? 1060 : 1010, 900, 58);
    ctx.font = "italic 48px Georgia, serif"; if (from) ctx.fillText("Love, " + from, W / 2, 1220);
  }
  document.getElementById("cm-form").addEventListener("input", draw);
  $("cm-photo").addEventListener("change", function (e) {
    var f = e.target.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () { img = new Image(); img.onload = draw; img.src = r.result; };
    r.readAsDataURL(f);
  });
  function unlock() { $("cm-gate").hidden = true; $("cm-send").hidden = false; try { localStorage.setItem("opl_email", "1"); } catch (e) {} }
  if (localStorage.getItem("opl_email")) unlock();
  $("cm-email").addEventListener("submit", function (e) {
    e.preventDefault();
    var em = $("cm-em").value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { $("cm-em").focus(); return; }
    var cfg = window.OPL_CONFIG || {};
    if (cfg.formEndpoint) { fetch(cfg.formEndpoint, { method: "POST", headers: { Accept: "application/json" }, body: new FormData(e.target) }).catch(function () {}); }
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
