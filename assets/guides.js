/* Adds the Amazon Associates tag (from config.js) to every Amazon link on guide pages. */
(function () {
  var tag = (window.OPL_CONFIG && window.OPL_CONFIG.amazonTag) || "";
  document.querySelectorAll("a[data-amz]").forEach(function (a) {
    if (tag) { a.href += (a.href.indexOf("?") > -1 ? "&" : "?") + "tag=" + encodeURIComponent(tag); }
    a.addEventListener("click", function () {
      if (window.fbq) { window.fbq("trackCustom", "AffiliateClick", { network: "amazon" }); }
    });
  });
})();
/* Adds the Zazzle Ambassador referral ID to Zazzle links. */
(function () {
  var id = (window.OPL_CONFIG && window.OPL_CONFIG.zazzleId) || "";
  document.querySelectorAll("a[data-zazzle]").forEach(function (a) {
    if (id) { a.href += (a.href.indexOf("?") > -1 ? "&" : "?") + "rf=" + encodeURIComponent(id); }
    a.addEventListener("click", function () { if (window.fbq) { window.fbq("trackCustom", "AffiliateClick", { network: "zazzle" }); } });
  });
})();
