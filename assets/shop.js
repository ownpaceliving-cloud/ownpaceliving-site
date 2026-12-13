/* Own Pace Living shop: live Printful previews + Stripe checkout via the Apps Script backend. */
(function () {
  var cfg = window.OPL_CONFIG || {};
  var url = cfg.shopEndpoint;
  var box = document.querySelector("[data-shop]");
  if (!box) return;
  if (!url) return; // waitlist stays visible
  if (!cfg.shopLive && !/[?&]shoptest=1/.test(location.search)) return;
  if (box.getAttribute("data-requires") && !cfg[box.getAttribute("data-requires")]) return;
  box.hidden = false;
  var wait = document.querySelector("[data-waitlist]");
  if (wait) wait.hidden = true;

  var product = box.querySelector("[name=product]");
  var option = box.querySelector("[name=option]"); // color/size or shape, when the product has choices
  var composeName = box.getAttribute("data-compose"); // e.g. "sweatshirt": we design the print file in the browser
  function opt() { return option ? option.value : ""; }
  var qty = box.querySelector("[name=quantity]");
  var file = box.querySelector("input[type=file]");
  var previewBtn = box.querySelector("[data-preview]");
  var buyBtn = box.querySelector("[data-buy]");
  var msg = box.querySelector("[data-msg]");
  var gallery = box.querySelector("[data-gallery]");
  var photo = null; // {dataUrl, width, height}
  var imageUrl = null;

  function say(t, bad) { msg.textContent = t; msg.style.color = bad ? "#a8322d" : ""; }
  function post(body) {
    return fetch(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); });
  }

  if (file) file.addEventListener("change", function () {
    var f = file.files && file.files[0];
    if (!f) return;
    imageUrl = null;
    if (buyBtn) buyBtn.disabled = true;
    var img = new Image();
    img.onload = function () {
      var max = 4000, s = Math.min(1, max / Math.max(img.width, img.height));
      var c = document.createElement("canvas");
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      photo = { dataUrl: c.toDataURL("image/jpeg", 0.92), width: c.width, height: c.height };
      URL.revokeObjectURL(img.src);
      if (c.width < 1500 || c.height < 1500) say("This photo is a little small, so it may print soft. A larger photo will look sharper.", true);
      else say("Great photo. Now tap the preview button to see it.");
    };
    img.src = URL.createObjectURL(f);
  });

  [product, option].forEach(function (el) {
    if (el) el.addEventListener("change", function () { imageUrl = null; if (buyBtn) buyBtn.disabled = true; if (photo) say("Tap the preview button again to see this choice."); });
  });

  function poll(key, tries) {
    return post({ action: "status", taskKey: key }).then(function (r) {
      if (!r.ok) throw new Error(r.error);
      if (r.status === "completed") return r.mockups;
      if (r.status === "failed" || tries > 30) throw new Error("Preview failed. Please try another photo.");
      return new Promise(function (res) { setTimeout(res, 3000); }).then(function () { return poll(key, tries + 1); });
    });
  }

  if (previewBtn) previewBtn.addEventListener("click", function () {
    var needsPhoto = !!file;
    if (needsPhoto && !photo) { say("Please choose a photo first.", true); return; }
    previewBtn.disabled = true;
    say("Making your preview. This takes about 30 seconds...");
    var body = { action: "mockup", product: product.value, option: opt() };
    var ready = Promise.resolve(photo);
    if (needsPhoto && composeName && window.OPL_COMPOSE && window.OPL_COMPOSE[composeName]) {
      ready = window.OPL_COMPOSE[composeName](photo, box);
    }
    ready.then(function (img) {
      if (needsPhoto) { body.image = img.dataUrl; body.width = img.width; body.height = img.height; }
      return post(body);
    }).then(function (r) {
      if (!r.ok) throw new Error(r.error);
      imageUrl = r.imageUrl;
      return poll(r.taskKey, 0);
    }).then(function (urls) {
      gallery.innerHTML = "";
      urls.slice(0, 4).forEach(function (u) {
        var im = document.createElement("img");
        im.src = u; im.alt = "Preview of your finished order"; im.loading = "lazy";
        gallery.appendChild(im);
      });
      // Swap the big product photo at the top for the customer's own preview.
      var hero = document.querySelector("[data-hero-img]");
      if (hero && urls[0]) { hero.src = urls[0]; hero.alt = "Preview of your order with your photo"; var tag = document.querySelector("[data-hero-tag]"); if (tag) tag.textContent = "Your photo"; }
      say("Here it is! Happy with it? Tap Buy now.");
      if (buyBtn) buyBtn.disabled = false;
    }).catch(function (e) { say(e.message || "Something went wrong. Please try again.", true); })
      .then(function () { previewBtn.disabled = false; });
  });

  if (buyBtn) buyBtn.addEventListener("click", function () {
    buyBtn.disabled = true;
    say("Opening secure checkout...");
    post({ action: "checkout", product: product.value, option: opt(), quantity: qty ? qty.value : 1, imageUrl: imageUrl })
      .then(function (r) {
        if (!r.ok) throw new Error(r.error);
        if (window.fbq) window.fbq("track", "InitiateCheckout", { content_name: product.value });
        window.location.href = r.url;
      })
      .catch(function (e) { say(e.message || "Checkout didn't open. Please try again.", true); buyBtn.disabled = false; });
  });
})();
