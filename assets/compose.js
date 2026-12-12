/* Own Pace Living: designs the print file in the browser before it goes to Printful.
   Each function takes the customer's photo {dataUrl,width,height} and the shop box,
   and resolves to the print-ready image {dataUrl,width,height}. */
(function () {
  function load(src) {
    return new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = rej; i.src = src; });
  }
  function cover(ctx, img, x, y, w, h) {
    var s = Math.max(w / img.width, h / img.height), sw = w / s, sh = h / s;
    ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function snowflake(ctx, x, y, r) {
    ctx.save(); ctx.translate(x, y); ctx.lineWidth = r / 5; ctx.lineCap = "round";
    for (var i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r);
      ctx.moveTo(0, -r * 0.55); ctx.lineTo(r * 0.25, -r * 0.8); ctx.moveTo(0, -r * 0.55); ctx.lineTo(-r * 0.25, -r * 0.8); ctx.stroke();
    }
    ctx.restore();
  }
  function fontsReady() { return (document.fonts && document.fonts.load) ? document.fonts.load("120px Gloock").catch(function () {}) : Promise.resolve(); }

  window.OPL_COMPOSE = {
    // Front print of a crewneck sweatshirt: 12 x 16 in at 150 dpi.
    sweatshirt: function (photo, box) {
      var W = 1800, H = 2400;
      var color = ((box.querySelector("[name=option]") || {}).value || "").split(" / ")[0];
      var ink = color === "Sport Grey" ? "#1f4d3a" : "#ffffff";
      var accent = color === "Sport Grey" ? "#a8322d" : "#f2c94c";
      var nameLine = ((box.querySelector("[name=nameline]") || {}).value || "").trim().slice(0, 32);
      return Promise.all([load(photo.dataUrl), fontsReady()]).then(function (r) {
        var img = r[0], c = document.createElement("canvas"); c.width = W; c.height = H;
        var ctx = c.getContext("2d");
        ctx.textAlign = "center"; ctx.fillStyle = ink; ctx.strokeStyle = ink;
        ctx.font = "230px Gloock, Georgia, serif"; ctx.fillText("Merry", W / 2, 330);
        ctx.fillText("Christmas", W / 2, 560);
        // photo in a rounded frame
        var px = 160, py = 680, pw = W - 320, ph = 1180;
        ctx.save(); roundRect(ctx, px - 30, py - 30, pw + 60, ph + 60, 70); ctx.fillStyle = accent; ctx.fill(); ctx.restore();
        ctx.save(); roundRect(ctx, px, py, pw, ph, 50); ctx.clip(); cover(ctx, img, px, py, pw, ph); ctx.restore();
        ctx.strokeStyle = accent; ctx.fillStyle = accent;
        snowflake(ctx, 190, 260, 90); snowflake(ctx, W - 190, 260, 90); snowflake(ctx, 230, 2120, 70); snowflake(ctx, W - 230, 2120, 70);
        if (nameLine) { ctx.fillStyle = ink; ctx.font = "150px Gloock, Georgia, serif"; ctx.fillText(nameLine, W / 2, 2140, W - 520); }
        return { dataUrl: c.toDataURL("image/png"), width: W, height: H };
      });
    },
    // Mug wrap (wide): the photo on both sides so it shows whichever hand holds it.
    mug: function (photo) {
      var W = 2700, H = 1050;
      return load(photo.dataUrl).then(function (img) {
        var c = document.createElement("canvas"); c.width = W; c.height = H;
        var ctx = c.getContext("2d"); ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);
        var w = 1000, h = 900, y = (H - h) / 2;
        [175, W - 175 - w].forEach(function (x) { ctx.save(); roundRect(ctx, x, y, w, h, 40); ctx.clip(); cover(ctx, img, x, y, w, h); ctx.restore(); });
        return { dataUrl: c.toDataURL("image/jpeg", 0.92), width: W, height: H };
      });
    }
  };
})();
