(function () {
  function track(name, custom) {
    if (typeof window.fbq !== "function") return;
    custom ? window.fbq("trackCustom", name) : window.fbq("track", name);
  }
  window.OPL_track = track;
  document.addEventListener("submit", async function (e) {
    var form = e.target.closest("form[data-form]");
    if (!form) return;
    e.preventDefault();
    var email = form.querySelector('input[type="email"]');
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) {
      email && email.focus();
      showMsg(form, "Please enter a valid email address, like name@example.com.", true);
      return;
    }
    var cfg = window.OPL_CONFIG || {};
    if (!cfg.formEndpoint) {
      showMsg(form, "Sorry, signups aren't open yet. Please email ownpaceliving@gmail.com and we'll add you.", true);
      return;
    }
    var btn = form.querySelector('button[type="submit"]');
    btn.disabled = true; btn.textContent = "Sending…";
    try {
      var fd = new FormData(form); fd.append("page", location.pathname);
      if (/script\.google\.com/.test(cfg.formEndpoint)) {
        // Google Apps Script: send as a simple form post; the response can't be read cross-site.
        await fetch(cfg.formEndpoint, { method: "POST", mode: "no-cors", body: new URLSearchParams(fd) });
      } else {
        var res = await fetch(cfg.formEndpoint, { method: "POST", headers: { Accept: "application/json" }, body: fd });
        if (!res.ok) throw new Error("bad status");
      }
      form.innerHTML = '<p class="form-success">Thank you! Please check your email.</p>';
      track(form.dataset.form === "quiz-result" ? "QuizSignup" : "Lead", form.dataset.form === "quiz-result");
    } catch (err) {
      btn.disabled = false; btn.textContent = "Try again";
      showMsg(form, "Something went wrong. Please try again, or email ownpaceliving@gmail.com.", true);
    }
  });
  function showMsg(form, text, isErr) {
    var p = form.querySelector(".form-msg");
    if (!p) { p = document.createElement("p"); p.className = "form-msg form-note"; p.setAttribute("role", "alert"); form.appendChild(p); }
    p.textContent = text; p.style.color = isErr ? "#9b1c1c" : "";
  }
})();
