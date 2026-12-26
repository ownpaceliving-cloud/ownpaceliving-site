/**
 * Own Pace Living email signups -> Google Sheet, plus automatic emails (free, sent from Gmail).
 *
 * Setup (signed in as ownpaceliving@gmail.com):
 * 1. Sheet "Own Pace Living signups" > Extensions > Apps Script. Paste this file, Save.
 * 2. Project Settings > Script properties:
 *      POSTAL_ADDRESS  the mailing address every email must show (CAN-SPAM). REQUIRED before sending.
 *      WELCOME_CODE    the Stripe promotion code for 10% off a first order, e.g. WELCOME10.
 *      EMAIL_LIVE      true  (anything else = nothing is sent; signups are still saved)
 *      SECRET          any long random text (signs unsubscribe links).
 * 3. Deploy > Manage deployments > edit > New version (same /exec URL as formEndpoint in assets/config.js).
 * 4. Run installTriggers() once from the editor (adds the daily 9am job for reminders + monthly printable).
 *
 * Sheet columns: Date | Email | List | Page | Quiz result | Welcome sent | Unsubscribed
 * Gmail limit for a free account is about 100 emails a day; sendDaily() stops at 90.
 */
var SITE = "https://ownpaceliving.com";
var FROM_NAME = "Own Pace Living";
var DAILY_CAP = 90;

// Occasion reminders go out 14 days before the date. Add next year's dates here each January.
var OCCASIONS = [
  { list: "reminder-valentines-day", name: "Valentine's Day", date: "2027-02-14", page: "/gifts-valentines-day.html" },
  { list: "reminder-mothers-day", name: "Mother's Day", date: "2027-05-09", page: "/gifts-mothers-day.html" },
  { list: "reminder-fathers-day", name: "Father's Day", date: "2027-06-20", page: "/gifts-fathers-day.html" },
  { list: "reminder-grandparents-day", name: "Grandparents Day", date: "2027-09-12", page: "/gifts-grandparents-day.html" }
];

function props() { return PropertiesService.getScriptProperties(); }
function live() {
  var p = props();
  return p.getProperty("EMAIL_LIVE") === "true" && !!p.getProperty("POSTAL_ADDRESS");
}
function sheet() {
  var s = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  if (s.getLastRow() === 0) s.appendRow(["Date", "Email", "List", "Page", "Quiz result", "Welcome sent", "Unsubscribed"]);
  if (s.getLastColumn() < 7) s.getRange(1, 6, 1, 2).setValues([["Welcome sent", "Unsubscribed"]]);
  return s;
}

function doPost(e) {
  var p = (e && e.parameter) || {};
  var email = String(p.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return out({ ok: false });
  var s = sheet();
  var list = String(p.list || "");
  s.appendRow([new Date(), email, list, String(p.page || ""), String(p.result || ""), "", ""]);
  if (live() && !isUnsubscribed(email)) {
    try {
      sendTemplate(email, welcomeFor(list));
      s.getRange(s.getLastRow(), 6).setValue(new Date());
    } catch (err) { console.error(err); }
  }
  return out({ ok: true });
}

// Unsubscribe link: /exec?unsub=EMAIL&t=TOKEN
function doGet(e) {
  var p = (e && e.parameter) || {};
  var email = String(p.unsub || "").toLowerCase();
  if (email && p.t === token(email)) {
    var s = sheet(), data = s.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) if (String(data[i][1]).toLowerCase() === email) s.getRange(i + 1, 7).setValue(new Date());
    return HtmlService.createHtmlOutput('<div style="font:22px/1.5 Arial,sans-serif;max-width:560px;margin:60px auto;padding:20px">' +
      "<h1>You're unsubscribed.</h1><p>We won't email you again. If this was a mistake, just reply to any of our emails or write to ownpaceliving@gmail.com.</p>" +
      '<p><a href="' + SITE + '">Back to Own Pace Living</a></p></div>');
  }
  return out({ ok: true });
}

function token(email) {
  var sig = Utilities.computeHmacSha256Signature(email, props().getProperty("SECRET") || "set-a-secret");
  return Utilities.base64EncodeWebSafe(sig).slice(0, 22);
}
function isUnsubscribed(email) {
  var data = sheet().getDataRange().getValues();
  for (var i = 1; i < data.length; i++) if (String(data[i][1]).toLowerCase() === email && data[i][6]) return true;
  return false;
}

// ---------- Daily job: occasion reminders + monthly printable ----------
function installTriggers() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "sendDaily") ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("sendDaily").timeBased().everyDays(1).atHour(9).create();
}

function sendDaily() {
  if (!live()) return;
  var tz = "America/Los_Angeles";
  var today = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd");
  var jobs = [];
  OCCASIONS.forEach(function (o) {
    var d = new Date(o.date + "T12:00:00"); d.setDate(d.getDate() - 14);
    if (Utilities.formatDate(d, tz, "yyyy-MM-dd") === today) jobs.push({ lists: [o.list], tpl: reminderEmail(o) });
  });
  if (today.slice(8) === "01") jobs.push({ lists: ["printables-monthly"], tpl: printableEmail(Utilities.formatDate(new Date(), tz, "MMMM")) });
  if (!jobs.length) return;

  var data = sheet().getDataRange().getValues(), sent = 0, done = {};
  var unsub = {};
  for (var i = 1; i < data.length; i++) if (data[i][6]) unsub[String(data[i][1]).toLowerCase()] = true;
  jobs.forEach(function (job) {
    for (var i = 1; i < data.length && sent < DAILY_CAP; i++) {
      var email = String(data[i][1]).toLowerCase(), key = job.tpl.subject + email;
      if (job.lists.indexOf(String(data[i][2])) < 0 || unsub[email] || done[key]) continue;
      try { sendTemplate(email, job.tpl); sent++; done[key] = 1; } catch (err) { console.error(err); }
    }
  });
}

// ---------- Email templates (big type, one clear button) ----------
function welcomeFor(list) {
  var code = props().getProperty("WELCOME_CODE") || "";
  if (list === "welcome-10" && code) return {
    subject: "Your 10% code is inside",
    heading: "Welcome! Here's your 10% off",
    body: "Thanks for joining. Use this code at checkout for 10% off your first order:" +
      '<p style="font-size:34px;font-weight:bold;letter-spacing:3px;background:#F6F3ED;border:2px dashed #466653;padding:16px;text-align:center">' + code + "</p>" +
      "Every photo gift is made to order, and you'll see a real preview with your photo before you pay.",
    button: "See the photo gifts", url: "/shop.html"
  };
  if (list.indexOf("reminder-") === 0) {
    var o = OCCASIONS.filter(function (x) { return x.list === list; })[0];
    var name = o ? o.name : "the big day";
    return {
      subject: "You're on the list for a " + name + " reminder",
      heading: "We'll remind you before " + name,
      body: "We'll send one email two weeks before " + name + ", so a gift made just for them arrives on time. That's it, no flood of emails.",
      button: "See " + name + " ideas now", url: o ? o.page : "/gifts.html"
    };
  }
  if (list === "printables-monthly") return {
    subject: "Your free large-print printables",
    heading: "Thanks! Here are this month's printables",
    body: "Print a big word search (a new one every time you click), a 2027 calendar with big numbers, or a simple medicine chart. We'll send a new one on the first of each month.",
    button: "Open the printables", url: "/printables.html"
  };
  if (list.indexOf("waitlist") >= 0) return {
    subject: "You're on the list",
    heading: "You're on the list",
    body: "Thanks! We'll email you as soon as it's ready to order. In the meantime, our family photo blanket, mug and ornament are ready now.",
    button: "See what's ready now", url: "/shop.html"
  };
  return {
    subject: "Thanks for joining Own Pace Living",
    heading: "Thanks for joining",
    body: "We'll send gift ideas and simple tips now and then. Never a flood of emails.",
    button: "Visit Own Pace Living", url: "/"
  };
}

function reminderEmail(o) {
  return {
    subject: o.name + " is in two weeks",
    heading: o.name + " is two weeks away",
    body: "Here's the reminder you asked for. Photo gifts are made to order, so this week is the safe time to order and have it arrive on time. You'll see a real preview with your photo before you pay.",
    button: "See " + o.name + " gift ideas", url: o.page
  };
}

function printableEmail(month) {
  return {
    subject: "Your free " + month + " printables",
    heading: "New printables for " + month,
    body: "A fresh large-print word search, this month's big-number calendar page and the medicine chart, all free to print at home.",
    button: "Print this month's pages", url: "/printables.html"
  };
}

function sendTemplate(email, t) {
  var addr = props().getProperty("POSTAL_ADDRESS");
  var unsubUrl = ScriptApp.getService().getUrl() + "?unsub=" + encodeURIComponent(email) + "&t=" + token(email);
  var link = SITE + t.url + (t.url.indexOf("?") < 0 ? "?" : "&") + "utm_source=email&utm_medium=email";
  var html = '<div style="font:20px/1.55 Arial,Helvetica,sans-serif;color:#24302a;max-width:600px;margin:0 auto;padding:24px;background:#fff">' +
    '<p style="font-size:18px;color:#466653;font-weight:bold;margin:0 0 8px">Own Pace Living</p>' +
    '<h1 style="font:bold 30px/1.2 Georgia,serif;margin:0 0 16px">' + t.heading + "</h1>" +
    "<p>" + t.body + "</p>" +
    '<p style="margin:28px 0"><a href="' + link + '" style="background:#466653;color:#fff;text-decoration:none;font-weight:bold;padding:16px 28px;border-radius:30px;display:inline-block">' + t.button + "</a></p>" +
    '<hr style="border:0;border-top:1px solid #ddd;margin:28px 0">' +
    '<p style="font-size:15px;color:#555">You got this email because you signed up at ownpaceliving.com. ' +
    '<a href="' + unsubUrl + '" style="color:#555">Unsubscribe</a>.<br>Own Pace Living, ' + addr + "</p></div>";
  var text = t.heading + "\n\n" + t.body.replace(/<[^>]+>/g, " ") + "\n\n" + t.button + ": " + link +
    "\n\nUnsubscribe: " + unsubUrl + "\nOwn Pace Living, " + addr;
  MailApp.sendEmail({ to: email, subject: t.subject, body: text, htmlBody: html, name: FROM_NAME });
}

function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
