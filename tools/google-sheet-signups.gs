/**
 * Own Pace Living email signups -> Google Sheet.
 * Setup (5 minutes, signed in as ownpaceliving@gmail.com):
 * 1. Create a Google Sheet named "Own Pace Living signups".
 * 2. Extensions > Apps Script. Delete what's there, paste this file, click Save.
 * 3. Deploy > New deployment > type "Web app". Execute as: Me. Who has access: Anyone. Deploy, allow access.
 * 4. Copy the Web app URL (ends in /exec) and paste it as formEndpoint in assets/config.js.
 */
function doPost(e) {
  var p = (e && e.parameter) || {};
  var email = String(p.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return out({ ok: false });
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  if (sheet.getLastRow() === 0) sheet.appendRow(["Date", "Email", "List", "Page", "Quiz result"]);
  sheet.appendRow([new Date(), email, String(p.list || ""), String(p.page || ""), String(p.result || "")]);
  return out({ ok: true });
}
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
