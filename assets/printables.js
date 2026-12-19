/* Free large-print printables: word search (new every time), 2027 calendar, medication chart. All made in the browser. */
(function () {
  var $ = function (s) { return document.querySelector(s); };
  // Tabs
  document.querySelectorAll("[data-tab]").forEach(function (b) {
    b.addEventListener("click", function () {
      document.querySelectorAll("[data-tab]").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); x.className = "btn " + (x === b ? "btn-primary" : "btn-outline"); });
      document.querySelectorAll("[data-panel]").forEach(function (p) { p.hidden = p.dataset.panel !== b.dataset.tab; });
    });
  });
  function choosePanel() {
    var id = location.hash.slice(1);
    if (!["cal","med","ws"].includes(id)) id = "ws";
    document.querySelector('[data-tab="'+id+'"]').click();
  }
  choosePanel();
  window.addEventListener("hashchange",choosePanel);
  document.querySelectorAll("[data-print]").forEach(function (b) { b.addEventListener("click", function () { window.print(); }); });

  // ---------- Word search ----------
  var THEMES = {
    garden: ["TOMATO", "ROSES", "TULIP", "SHOVEL", "SEEDS", "WATER", "DAISY", "BASIL", "FENCE", "BLOOM", "HONEY", "ROBIN"],
    kitchen: ["APRON", "OVEN", "KETTLE", "SPOON", "BREAD", "BUTTER", "PIE", "LADLE", "RECIPE", "COFFEE", "TOAST", "SUGAR"],
    cats: ["WHISKERS", "PURR", "KITTEN", "TABBY", "CATNIP", "PAWS", "MEOW", "YARN", "NAP", "LITTER", "CALICO", "TAIL"],
    winter: ["SNOW", "MITTENS", "SCARF", "COCOA", "SLED", "FROST", "CABIN", "BOOTS", "QUILT", "FIRE", "ICICLE", "COZY"],
    family: ["GRANDMA", "HUGS", "PHOTO", "DINNER", "COUSIN", "STORIES", "LAUGH", "PICNIC", "BABY", "UNCLE", "AUNT", "LOVE"],
    travel: ["MAP", "SNACKS", "RADIO", "BRIDGE", "MOTEL", "LAKE", "DINER", "POSTCARD", "HIGHWAY", "CAMERA", "SUNSET", "MILES"]
  };
  var N = 12, LETTERS = "ABCDEFGHIJKLMNOPRSTUVWY";
  function makeGrid(words) {
    for (var attempt = 0; attempt < 50; attempt++) {
      var g = [], placed = [];
      for (var r = 0; r < N; r++) g.push(new Array(N).fill(""));
      var dirs = [[0, 1], [1, 0], [1, 1]]; // across, down, diagonal (no backwards: easier to read)
      var ok = words.every(function (w) {
        for (var t = 0; t < 200; t++) {
          var d = dirs[Math.floor(Math.random() * dirs.length)];
          var r0 = Math.floor(Math.random() * (N - d[0] * (w.length - 1)));
          var c0 = Math.floor(Math.random() * (N - d[1] * (w.length - 1)));
          var fits = true;
          for (var i = 0; i < w.length; i++) { var ch = g[r0 + d[0] * i][c0 + d[1] * i]; if (ch && ch !== w[i]) { fits = false; break; } }
          if (fits) { for (i = 0; i < w.length; i++) g[r0 + d[0] * i][c0 + d[1] * i] = w[i]; placed.push(w); return true; }
        }
        return false;
      });
      if (ok) {
        for (r = 0; r < N; r++) for (var c = 0; c < N; c++) if (!g[r][c]) g[r][c] = LETTERS[Math.floor(Math.random() * LETTERS.length)];
        return g;
      }
    }
    return null;
  }
  function drawWS() {
    var theme = $("#ws-theme").value, words = THEMES[theme].slice().sort(function () { return Math.random() - 0.5; }).slice(0, 10);
    var g = makeGrid(words);
    var name = $("#ws-theme").selectedOptions[0].textContent;
    var html = '<h2 class="pr-h">Word search: ' + name + '</h2><table class="ws-grid" aria-label="Word search grid">';
    g.forEach(function (row) { html += "<tr>" + row.map(function (ch) { return "<td>" + ch + "</td>"; }).join("") + "</tr>"; });
    html += '</table><p class="pr-sub">Find these words. They go across, down or diagonally.</p><ul class="ws-words">' + words.sort().map(function (w) { return "<li>" + w + "</li>"; }).join("") + '</ul><p class="pr-foot">Free from ownpaceliving.com/printables.html</p>';
    $("#ws-sheet").innerHTML = html;
  }
  $("#ws-theme").addEventListener("change", drawWS);
  $("#ws-new").addEventListener("click", drawWS);
  drawWS();

  // ---------- 2027 calendar ----------
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var sel = $("#cal-month");
  MONTHS.forEach(function (m, i) { var o = document.createElement("option"); o.value = i; o.textContent = m + " 2027"; sel.appendChild(o); });
  function drawCal() {
    var m = +sel.value, y = 2027, first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate();
    var html = '<h2 class="pr-h">' + MONTHS[m] + " " + y + '</h2><table class="cal-grid"><tr>' + ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(function (d) { return "<th>" + d + "</th>"; }).join("") + "</tr><tr>";
    var cell = 0;
    for (var i = 0; i < first; i++, cell++) html += "<td></td>";
    for (var d = 1; d <= days; d++, cell++) { if (cell && cell % 7 === 0) html += "</tr><tr>"; html += "<td><span>" + d + "</span></td>"; }
    while (cell % 7) { html += "<td></td>"; cell++; }
    html += '</tr></table><p class="pr-foot">Free from ownpaceliving.com/printables.html</p>';
    $("#cal-sheet").innerHTML = html;
  }
  var now = new Date(); sel.value = now.getFullYear() === 2027 ? now.getMonth() : 0;
  sel.addEventListener("change", drawCal); drawCal();

  // ---------- Medication chart ----------
  function drawMed() {
    var who = $("#med-name").value.trim();
    var rows = ""; for (var i = 0; i < 8; i++) rows += "<tr><td></td><td></td><td></td><td></td><td></td><td></td></tr>";
    $("#med-sheet").innerHTML = '<h2 class="pr-h">' + (who ? who.replace(/</g, "&lt;") + "&#39;s medicines" : "My medicines") + '</h2>' +
      '<table class="med-grid"><tr><th>Medicine</th><th>How much</th><th>Morning</th><th>Noon</th><th>Evening</th><th>Bedtime</th></tr>' + rows + "</table>" +
      '<p class="pr-sub">Doctor&#39;s phone: ____________________ &nbsp; Pharmacy: ____________________</p>' +
      '<p class="pr-foot">Keep this list up to date and bring it to every appointment. Free from ownpaceliving.com/printables.html</p>';
  }
  $("#med-name").addEventListener("input", drawMed); drawMed();
})();
