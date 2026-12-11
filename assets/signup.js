/* Friendly welcome offer: slides in once, after 20 seconds or partway down the page.
   Shows only when a form endpoint is set in config.js, and stays away for 14 days after "No thanks". */
(function () {
  var cfg = window.OPL_CONFIG || {};
  if (!cfg.formEndpoint || cfg.welcomeOffer === false) return;
  try {
    if (localStorage.getItem("opl_email")) return;
    var until = +localStorage.getItem("opl_welcome_snooze") || 0;
    if (Date.now() < until) return;
  } catch (e) { return; }
  if (/send-a-smile|thanks/.test(location.pathname)) return;
  var shown = false;
  function show() {
    if (shown) return; shown = true;
    var box = document.createElement("aside");
    box.className = "welcome"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Welcome offer");
    box.innerHTML =
      '<button class="close" type="button" aria-label="Close">&times;</button>' +
      '<h2>10% off your first order</h2>' +
      '<p>Join our list for gift ideas and simple tips. We&#39;ll email your code right away.</p>' +
      '<form class="form" data-form="welcome" novalidate>' +
      '<label for="wl-em">Your email</label>' +
      '<input id="wl-em" name="email" type="email" autocomplete="email" required placeholder="name@example.com">' +
      '<input type="hidden" name="list" value="welcome-10">' +
      '<button class="btn btn-primary" type="submit">Send my 10% code</button></form>' +
      '<p class="form-note" style="margin-top:10px">Or <a href="/send-a-smile.html">send a free photo card to the grandkids</a>.</p>' +
      '<button class="no" type="button">No thanks</button>';
    document.body.appendChild(box);
    function snooze() { try { localStorage.setItem("opl_welcome_snooze", String(Date.now() + 14 * 864e5)); } catch (e) {} box.remove(); }
    box.querySelector(".close").onclick = snooze; box.querySelector(".no").onclick = snooze;
    box.addEventListener("submit", function () { try { localStorage.setItem("opl_email", "1"); } catch (e) {} });
  }
  setTimeout(show, 20000);
  window.addEventListener("scroll", function () {
    if (window.scrollY > (document.body.scrollHeight - innerHeight) * 0.5) show();
  }, { passive: true });
})();
