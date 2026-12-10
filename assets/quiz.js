(function () {
  var root = document.getElementById("quiz");
  if (!root) return;
  var Q = [
    { id: "where", q: "Where does your parent spend most of their day?", a: [
      ["home", "Mostly at home"], ["yard", "At home, plus the yard, garden or mailbox"], ["out", "Often out: errands, walks, driving or visiting"] ] },
    { id: "alone", q: "Who do they live with?", a: [
      ["alone", "They live alone"], ["partner", "With a spouse or partner"], ["family", "With family, or a caregiver is there most days"] ] },
    { id: "worry", q: "Are you worried they might fall and not be able to get up or call for help?", a: [
      ["yes", "Yes, that worries me"], ["some", "A little, sometimes"], ["no", "Not really"] ] },
    { id: "tech", q: "How comfortable are they with technology?", a: [
      ["smart", "Happy with a smartphone or smartwatch"], ["basic", "A basic cell phone at most"], ["none", "Prefers nothing new or complicated"] ] },
    { id: "wear", q: "What would they actually wear every day?", a: [
      ["pendant", "A small pendant around the neck"], ["wrist", "Something on the wrist, like a watch"], ["unsure", "Not sure, whatever is simplest"] ] }
  ];
  var R = {
    mobile_gps: { tag: "On-the-go", title: "A mobile system with GPS", why: "Your parent is out and about, so look for a small mobile device that works anywhere with cell service and can share their location with responders.", look: ["Works anywhere in the US on cellular, no home phone needed", "GPS location shared when the button is pressed", "Optional automatic fall detection", "Battery that lasts at least a day, with an easy charging cradle"] },
    home_fall: { tag: "At home", title: "An in-home system with automatic fall detection", why: "Your parent is mostly at home and a fall is your biggest worry, so look for a home system whose pendant can call for help automatically if it senses a fall.", look: ["Automatic fall detection on the pendant or wristband", "Works on cellular, so a landline isn't needed", "Range that covers the whole house and yard", "Waterproof, so it can be worn in the shower"] },
    home_basic: { tag: "Simple", title: "A simple in-home button system", why: "Your parent is mostly at home and wants something easy, so a simple base station with a one-button pendant is usually the most reliable choice.", look: ["One large, easy-to-press button", "Works on cellular, so a landline isn't needed", "24/7 trained response center", "No long contract; month-to-month pricing"] },
    smartwatch: { tag: "Tech-friendly", title: "A medical alert smartwatch", why: "Your parent is comfortable with technology and likes the idea of a watch, so a medical alert smartwatch looks like an everyday watch while giving one-touch access to help.", look: ["Looks like a regular watch", "One-touch SOS to a 24/7 response center", "GPS and cellular built in", "Battery that lasts at least a day"] }
  };
  var step = 0, ans = {};
  function pick() {
    if (ans.wear === "wrist" && ans.tech === "smart") return "smartwatch";
    if (ans.where === "out") return ans.tech === "smart" && ans.wear !== "pendant" ? "smartwatch" : "mobile_gps";
    if (ans.worry === "yes" || (ans.worry === "some" && ans.alone === "alone")) return "home_fall";
    return "home_basic";
  }
  function render() {
    if (step >= Q.length) return result();
    var item = Q[step];
    var pct = Math.round((step / Q.length) * 100);
    root.innerHTML =
      '<div class="quiz-progress" aria-hidden="true"><span style="width:' + pct + '%"></span></div>' +
      '<p class="quiz-count">Question ' + (step + 1) + " of " + Q.length + "</p>" +
      '<form id="qf"><fieldset><legend>' + item.q + '</legend><div class="options">' +
      item.a.map(function (o, i) {
        return '<label class="option"><input type="radio" name="q" value="' + o[0] + '"' + (ans[item.id] === o[0] ? " checked" : "") + (i === 0 ? " required" : "") + "> " + o[1] + "</label>";
      }).join("") +
      '</div></fieldset><div class="quiz-nav">' +
      (step > 0 ? '<button type="button" class="btn btn-outline" id="back">Back</button>' : "<span></span>") +
      '<button type="submit" class="btn btn-primary">' + (step === Q.length - 1 ? "See my result" : "Next") + "</button></div></form>";
    if (step === 0 && !ans._started) { ans._started = 1; window.OPL_track && window.OPL_track("QuizStart", true); }
    var f = document.getElementById("qf");
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var v = f.querySelector("input:checked");
      if (!v) { f.querySelector("legend").insertAdjacentHTML("afterend", '<p class="form-note" role="alert" style="color:#9b1c1c">Please choose one answer.</p>'); return; }
      ans[item.id] = v.value; step++; render(); root.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    var b = document.getElementById("back");
    if (b) b.addEventListener("click", function () { step--; render(); });
    var first = f.querySelector("input"); if (first && step > 0) first.focus();
  }
  function result() {
    var key = pick(), r = R[key];
    var link = ((window.OPL_CONFIG || {}).affiliateLinks || {})[key];
    window.OPL_track && window.OPL_track("QuizComplete", true);
    root.innerHTML =
      '<div class="quiz-progress" aria-hidden="true"><span style="width:100%"></span></div>' +
      '<div class="result-card"><span class="tag">' + r.tag + "</span><h2>Our suggestion: " + r.title + "</h2><p>" + r.why + "</p>" +
      "<h3>What to look for</h3><ul class=\"checklist\">" + r.look.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>" +
      (link ? '<p><a class="btn btn-primary" href="' + link + '" rel="sponsored noopener" target="_blank" id="aff">See our top pick for this type</a></p><p class="form-note">Opens the provider&#39;s website. We may earn a commission at no extra cost to you.</p>' : "") +
      '</div><div style="margin-top:32px"><h2>Get a side-by-side comparison by email</h2><p>We&#39;ll send a simple chart comparing the top systems of this type: monthly price, fees, contracts and features. One email, no phone calls.</p>' +
      '<form class="form" data-form="quiz-result" novalidate><label for="qem">Your email</label><input id="qem" name="email" type="email" autocomplete="email" required placeholder="name@example.com">' +
      '<input type="hidden" name="list" value="medical-alert-quiz"><input type="hidden" name="result" value="' + key + '">' +
      '<button class="btn btn-gold" type="submit">Email me the comparison</button><p class="form-note">Unsubscribe any time. We never sell your information.</p></form>' +
      '<p style="margin-top:18px"><button type="button" class="btn btn-outline" id="redo">Start over</button></p></div>';
    var a = document.getElementById("aff");
    if (a) a.addEventListener("click", function () { window.OPL_track && window.OPL_track("AffiliateClick", true); });
    document.getElementById("redo").addEventListener("click", function () { step = 0; ans = { _started: 1 }; render(); });
  }
  render();
})();
