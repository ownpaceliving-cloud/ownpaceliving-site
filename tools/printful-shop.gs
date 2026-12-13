/**
 * Own Pace Living shop backend (Google Apps Script web app).
 *
 * What it does, all free:
 *   1. "mockup": takes a customer's photo, saves it to Google Drive, asks Printful
 *      for a real product mockup (blanket or pillow with the photo on it).
 *   2. "status": returns the finished mockup image links.
 *   3. "checkout": creates a Stripe Checkout page at OUR price (prices live here,
 *      never trusted from the browser) and returns its link.
 *   5. "voice": the big "Tell us what would help" button. Saves the voice recording to
 *      Google Drive and emails you the spoken words as text (NOTIFY_EMAIL, or your own address).
 *   4. Every 5 minutes it asks Stripe for new paid checkouts (straight from Stripe,
 *      so nobody can fake one) and creates the matching Printful order.
 *
 * SETUP (one time, about 10 minutes):
 *   a. script.google.com > New project > paste this file.
 *   b. Project Settings (gear) > Script properties > add:
 *        PRINTFUL_TOKEN   = your Printful private token (developers.printful.com > Your tokens)
 *        STRIPE_SECRET    = your Stripe secret key (Stripe > Developers > API keys, starts sk_live_)
 *        SITE_URL         = https://ownpaceliving.com
 *        AUTO_CONFIRM     = false   (orders wait as drafts in Printful until you click Confirm.
 *                                    Change to true once the first few orders look right.)
 *        NOTIFY_EMAIL     = where voice messages are emailed (optional; default = this Google account)
 *        MEOWL_IMAGE_URL  = public link to the Meowl print file (PNG, transparent background)
 *      Never paste these keys into chat or into the website code.
 *   c. Deploy > New deployment > Web app > Execute as: Me > Who has access: Anyone > Deploy.
 *      Copy the /exec URL into assets/config.js as shopEndpoint.
 *   d. Triggers (clock icon) > Add Trigger > processPaidOrders > Time-driven > Minutes timer
 *      > Every 5 minutes. If an order can't be sent, you get an email.
 */

// ONE-TIME SETUP: paste your keys between the quotes, click Run on setupKeys, then
// DELETE the keys from this function again so they don't sit in the code.
function setupKeys() {
  var keys = {
    PRINTFUL_TOKEN: "",
    STRIPE_SECRET: "",
    SITE_URL: "https://ownpaceliving.com",
    AUTO_CONFIRM: "false",
    MEOWL_IMAGE_URL: ""
  };
  var props = PropertiesService.getScriptProperties();
  Object.keys(keys).forEach(function (k) { if (keys[k]) props.setProperty(k, keys[k]); });
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "processPaidOrders") ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("processPaidOrders").timeBased().everyMinutes(5).create();
  Logger.log("Saved. Now delete the keys above and Deploy > New deployment > Web app.");
}

// Our prices in cents. The browser only sends a product key; prices come from here.
var SWEAT_COLORS = { "Red": [5442, 5443, 5444, 5445, 5446], "Forest Green": [18763, 18764, 18765, 18766, 18767],
  "Navy": [5498, 5499, 5500, 5501, 5502], "Sport Grey": [5514, 5515, 5516, 5517, 5518] };
var SWEAT_SIZES = ["S", "M", "L", "XL", "2XL"];
function sweatVariants_() {
  var v = {};
  Object.keys(SWEAT_COLORS).forEach(function (c) { SWEAT_SIZES.forEach(function (sz, i) { v[c + " / " + sz] = SWEAT_COLORS[c][i]; }); });
  return v;
}
// Prices are in cents and live ONLY here (never trusted from the browser).
// "variants": the customer picks one option (color/size or shape); its Printful variant id is looked up here.
var PRODUCTS = {
  "blanket-50x60": { name: "Family Photo Blanket, 50 x 60 in", price: 8900, printfulProduct: 395, variant: 10986, customerPhoto: true },
  "blanket-60x80": { name: "Family Photo Blanket, 60 x 80 in", price: 10900, printfulProduct: 395, variant: 13222, customerPhoto: true },
  "sweatshirt":    { name: "Family Photo Christmas Sweatshirt", price: 4495, printfulProduct: 145, variants: sweatVariants_(), customerPhoto: true, placement: "front" },
  "mug-11":        { name: "Photo Mug, 11 oz", price: 2495, printfulProduct: 19, variant: 1320, customerPhoto: true },
  "mug-15":        { name: "Photo Mug, 15 oz", price: 2995, printfulProduct: 19, variant: 4830, customerPhoto: true },
  "ornament":      { name: "Photo Ornament (ceramic)", price: 1995, printfulProduct: 881,
                     variants: { "Circle": 22782, "Heart": 22783, "Star": 22784, "Snowflake": 22785 }, customerPhoto: true, placement: "front" },
  "meowl-mini":    { name: "Meowl Pillow, Mini 10 in",    price: 3900, printfulProduct: 743, variant: 19122, customerPhoto: false },
  "meowl-classic": { name: "Meowl Pillow, Classic 16 in", price: 4900, printfulProduct: 743, variant: 19123, customerPhoto: false },
  "meowl-big":     { name: "Meowl Pillow, Big 22 in",     price: 5900, printfulProduct: 743, variant: 19124, customerPhoto: false },
  "meowl-pair":    { name: "Meowl Pair, two Classic 16 in", price: 8900, printfulProduct: 743, variant: 19123, customerPhoto: false, units: 2 }
};
// The Printful variant for a product + the option the customer picked (null if the option isn't valid).
function variantFor_(p, option) {
  if (!p.variants) return p.variant;
  return p.variants.hasOwnProperty(option) ? p.variants[option] : null;
}

function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k) || ""; }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doGet() { return json_({ ok: true, service: "opl-shop" }); }

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents || "{}");
    if (body.action === "mockup") return json_(createMockup_(body));
    if (body.action === "status") return json_(mockupStatus_(body.taskKey));
    if (body.action === "checkout") return json_(createCheckout_(body));
    if (body.action === "voice") return json_(voiceMessage_(body));
    return json_({ ok: false, error: "unknown action" });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: "Something went wrong. Please try again or email ownpaceliving@gmail.com." });
  }
}

// ---------- Printful ----------
// Printful account tokens need a store id. We use the first store on the account
// (create one in Printful: Stores > Add store > Manual order platform / API).
function pfStore_() {
  var id = prop_("PRINTFUL_STORE_ID");
  if (id) return id;
  var res = UrlFetchApp.fetch("https://api.printful.com/stores", { muteHttpExceptions: true,
    headers: { Authorization: "Bearer " + prop_("PRINTFUL_TOKEN") } });
  var stores = (JSON.parse(res.getContentText()).result) || [];
  if (!stores.length) throw new Error("No Printful store yet. In Printful: Stores > Add store > Manual order platform / API.");
  id = String(stores[0].id);
  PropertiesService.getScriptProperties().setProperty("PRINTFUL_STORE_ID", id);
  return id;
}

function pf_(method, path, payload) {
  var opts = { method: method, muteHttpExceptions: true, contentType: "application/json",
    headers: { Authorization: "Bearer " + prop_("PRINTFUL_TOKEN"), "X-PF-Store-Id": pfStore_() } };
  if (payload) opts.payload = JSON.stringify(payload);
  var res = UrlFetchApp.fetch("https://api.printful.com" + path, opts);
  var data = JSON.parse(res.getContentText());
  if (res.getResponseCode() >= 300) throw new Error("Printful " + res.getResponseCode() + ": " + res.getContentText());
  return data.result;
}

function savePhoto_(dataUrl) {
  var m = /^data:(image\/(jpeg|png));base64,(.+)$/.exec(dataUrl || "");
  if (!m) throw new Error("bad image");
  var bytes = Utilities.base64Decode(m[3]);
  if (bytes.length > 25 * 1024 * 1024) throw new Error("image too large");
  var folders = DriveApp.getFoldersByName("OPL customer photos");
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder("OPL customer photos");
  var file = folder.createFile(Utilities.newBlob(bytes, m[1], "photo-" + Date.now() + (m[2] === "png" ? ".png" : ".jpg")));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); // Printful must be able to download it
  return "https://drive.google.com/uc?export=download&id=" + file.getId();
}

// Fill the whole print area with the image (cover), centered.
function position_(productId, variantId, imgW, imgH, placement) {
  var pf = pf_("get", "/mockup-generator/printfiles/" + productId);
  var vp = (pf.variant_printfiles || []).filter(function (v) { return v.variant_id === variantId; })[0];
  var printfileId = vp && vp.placements && vp.placements[placement || "default"];
  var printfile = (pf.printfiles || []).filter(function (p) { return p.printfile_id === printfileId; })[0] || pf.printfiles[0];
  var W = printfile.width, H = printfile.height;
  var scale = Math.max(W / imgW, H / imgH);
  var w = Math.round(imgW * scale), h = Math.round(imgH * scale);
  return { area_width: W, area_height: H, width: w, height: h, top: Math.round((H - h) / 2), left: Math.round((W - w) / 2) };
}

function createMockup_(body) {
  var p = PRODUCTS[body.product];
  if (!p) return { ok: false, error: "unknown product" };
  var variant = variantFor_(p, body.option);
  if (!variant) return { ok: false, error: "Please pick a color, size or shape." };
  var imageUrl = p.customerPhoto ? savePhoto_(body.image) : prop_("MEOWL_IMAGE_URL");
  var file = { placement: p.placement || "default", image_url: imageUrl };
  if (body.width && body.height) file.position = position_(p.printfulProduct, variant, body.width, body.height, p.placement);
  var task = pf_("post", "/mockup-generator/create-task/" + p.printfulProduct,
    { variant_ids: [variant], format: "jpg", files: [file] });
  return { ok: true, taskKey: task.task_key, imageUrl: imageUrl };
}

function mockupStatus_(taskKey) {
  var t = pf_("get", "/mockup-generator/task?task_key=" + encodeURIComponent(taskKey));
  if (t.status !== "completed") return { ok: true, status: t.status, error: t.error || null };
  var urls = [];
  (t.mockups || []).forEach(function (m) {
    urls.push(m.mockup_url);
    (m.extra || []).forEach(function (x) { urls.push(x.url); });
  });
  return { ok: true, status: "completed", mockups: urls };
}

// ---------- Stripe ----------
function stripe_(method, path, form) {
  var opts = { method: method, muteHttpExceptions: true,
    headers: { Authorization: "Bearer " + prop_("STRIPE_SECRET") } };
  if (form) opts.payload = form;
  var res = UrlFetchApp.fetch("https://api.stripe.com/v1" + path, opts);
  var data = JSON.parse(res.getContentText());
  if (res.getResponseCode() >= 300) throw new Error("Stripe " + res.getResponseCode() + ": " + res.getContentText());
  return data;
}

var PAGES = { blanket: "/photo-blanket.html", meowl: "/meowls.html", sweatshirt: "/christmas-sweaters.html", mug: "/photo-mug.html", ornament: "/photo-ornament.html" };

function createCheckout_(body) {
  var p = PRODUCTS[body.product];
  if (!p) return { ok: false, error: "unknown product" };
  var imageUrl = p.customerPhoto ? String(body.imageUrl || "") : prop_("MEOWL_IMAGE_URL");
  if (p.customerPhoto && imageUrl.indexOf("https://drive.google.com/uc?export=download&id=") !== 0) return { ok: false, error: "Please add your photo first." };
  var variant = variantFor_(p, body.option);
  if (!variant) return { ok: false, error: "Please pick a color, size or shape." };
  var qty = Math.max(1, Math.min(10, parseInt(body.quantity, 10) || 1));
  var name = p.name + (p.variants ? " (" + body.option + ")" : "");
  var site = prop_("SITE_URL") || "https://ownpaceliving.com";
  var session = stripe_("post", "/checkout/sessions", {
    "mode": "payment",
    "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": String(p.price),
    "line_items[0][price_data][product_data][name]": name,
    "line_items[0][quantity]": String(qty),
    "shipping_address_collection[allowed_countries][0]": "US",
    "allow_promotion_codes": "true",
    "metadata[product]": body.product,
    "metadata[image_url]": imageUrl,
    "metadata[quantity]": String(qty),
    "metadata[option]": String(body.option || ""),
    "success_url": site + "/thanks.html?order=1",
    "cancel_url": site + (PAGES[body.product.split("-")[0]] || "/shop.html")
  });
  return { ok: true, url: session.url };
}

// Runs every 5 minutes (time trigger, see setup step d). Stripe webhooks can't be used
// because Apps Script answers with a redirect, which Stripe counts as a failure.
function processPaidOrders() {
  cleanupOldPhotos_();
  var props = PropertiesService.getScriptProperties();
  var since = Math.floor(Date.now() / 1000) - 3 * 24 * 3600; // look back 3 days
  var list = stripe_("get", "/checkout/sessions?limit=50&status=complete&created%5Bgte%5D=" + since, null);
  (list.data || []).forEach(function (s) {
    if (s.payment_status !== "paid" || !s.metadata || !PRODUCTS[s.metadata.product]) return;
    if (props.getProperty("done_" + s.id)) return;
    try {
      var id = createPrintfulOrder_(s);
      props.setProperty("done_" + s.id, String(id));
    } catch (err) {
      console.error(err);
      MailApp.sendEmail(Session.getEffectiveUser().getEmail(), "OPL order needs a look",
        "Stripe payment " + s.id + " could not be sent to Printful automatically:\n\n" + err);
      props.setProperty("done_" + s.id, "error");
    }
  });
}

function createPrintfulOrder_(s) {
  var p = PRODUCTS[s.metadata.product];
  var ship = (s.collected_information && s.collected_information.shipping_details) || s.shipping_details || {};
  var a = ship.address || (s.customer_details && s.customer_details.address) || {};
  var confirm = prop_("AUTO_CONFIRM") === "true";
  var order = pf_("post", "/orders?confirm=" + confirm, {
    external_id: s.id.slice(-32),
    shipping: "STANDARD",
    recipient: {
      name: ship.name || (s.customer_details && s.customer_details.name) || "",
      email: s.customer_details && s.customer_details.email,
      address1: a.line1, address2: a.line2 || "", city: a.city,
      state_code: a.state, zip: a.postal_code, country_code: a.country || "US"
    },
    items: [{ variant_id: variantFor_(p, s.metadata.option), quantity: (p.units || 1) * (parseInt(s.metadata.quantity, 10) || 1), files: [{ type: p.placement || "default", url: s.metadata.image_url }] }]
  });
  return order.id;
}

// Also runs on the 5-minute trigger: deletes customer photos older than 60 days.
function cleanupOldPhotos_() {
  var folders = DriveApp.getFoldersByName("OPL customer photos");
  if (!folders.hasNext()) return;
  var cutoff = Date.now() - 60 * 24 * 3600 * 1000;
  var files = folders.next().getFiles();
  while (files.hasNext()) { var f = files.next(); if (f.getDateCreated().getTime() < cutoff) f.setTrashed(true); }
}

// ---------- Voice messages ("Tell us what would help" button) ----------
function voiceMessage_(body) {
  var text = String(body.text || "").slice(0, 5000).trim();
  var contact = String(body.contact || "").slice(0, 200).trim();
  var page = String(body.page || "").slice(0, 300);
  var audioLink = "";
  var m = /^data:(audio\/[a-z0-9.+-]+)(;[^,]*)?;base64,(.+)$/i.exec(String(body.audio || ""));
  if (m) {
    var bytes = Utilities.base64Decode(m[3]);
    if (bytes.length > 8 * 1024 * 1024) return { ok: false, error: "That recording is too long. Please keep it under 2 minutes." };
    var folders = DriveApp.getFoldersByName("OPL voice messages");
    var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder("OPL voice messages");
    var ext = m[1].indexOf("mp4") >= 0 ? ".m4a" : m[1].indexOf("ogg") >= 0 ? ".ogg" : ".webm";
    var f = folder.createFile(Utilities.newBlob(bytes, m[1], "voice-" + Date.now() + ext)); // stays private to you
    audioLink = f.getUrl();
  }
  if (!text && !audioLink) return { ok: false, error: "We didn't catch anything. Please try again." };
  var to = prop_("NOTIFY_EMAIL") || Session.getEffectiveUser().getEmail();
  MailApp.sendEmail(to, "New voice message from the website",
    "What they said:\n\n" + (text || "(no words were picked up; listen to the recording)") +
    "\n\nHow to reach them: " + (contact || "(not given)") +
    "\nPage: " + page +
    "\nRecording: " + (audioLink || "(none)") + "\n");
  return { ok: true };
}
