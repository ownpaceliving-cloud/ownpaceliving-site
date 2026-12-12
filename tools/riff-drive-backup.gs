/**
 * Riff recorder: free backup to your Google Drive (Google Apps Script web app).
 *
 * While you record, the riff page (ownpaceliving.com/riff/) sends each 2-second piece of audio here.
 * Each piece is saved in Drive > "Riff sessions" > one folder per session. When you tap Stop,
 * the pieces are joined into one recording, plus an MP3 and a transcript (when there is one).
 * If the signal drops, the page keeps the pieces on the phone and sends them when it's back.
 * Everything stays private in your own Drive. Free: no paid services.
 *
 * SETUP (one time, about 5 minutes):
 *   1. script.google.com > New project > delete what's there > paste this whole file > Save.
 *   2. Pick "setup" in the function menu at the top > Run > allow access to your Drive.
 *   3. Deploy > New deployment > gear > Web app > Execute as: Me > Who has access: Anyone > Deploy.
 *   4. Pick "connectLink" in the function menu > Run > open the Execution log at the bottom.
 *      Copy the link it shows and open it ON YOUR PHONE. The riff page remembers it from then on.
 *   (The link holds a secret code, so only your phone can save into your Drive. Don't post it anywhere.)
 */

var ROOT_NAME = "Riff sessions";

function setup() {
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty("RIFF_CODE")) props.setProperty("RIFF_CODE", Utilities.getUuid().replace(/-/g, ""));
  root_();
  Logger.log("Ready. Now Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone), then run connectLink.");
}

function connectLink() {
  var url = ScriptApp.getService().getUrl();
  var code = PropertiesService.getScriptProperties().getProperty("RIFF_CODE");
  if (!url || !code) { Logger.log("Run setup and deploy as a web app first."); return; }
  Logger.log("Open this on your phone:\nhttps://ownpaceliving.com/riff/#drive=" + encodeURIComponent(url) + "&code=" + code);
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function doGet() { return json_({ ok: true, service: "riff-backup" }); }

function doPost(e) {
  try {
    var b = JSON.parse(e.postData.contents || "{}");
    if (!b.code || b.code !== PropertiesService.getScriptProperties().getProperty("RIFF_CODE")) return json_({ ok: false, error: "bad code" });
    var sid = String(b.sid || "").replace(/[^\w-]/g, "").slice(0, 40);
    if (!sid) return json_({ ok: false, error: "no session" });
    if (b.action === "ping") return json_({ ok: true });
    if (b.action === "put") return json_(put_(sid, b));
    if (b.action === "join") return json_(join_(sid, b));
    if (b.action === "text") return json_(text_(sid, b));
    if (b.action === "file") return json_(file_(sid, b));
    return json_({ ok: false, error: "unknown action" });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

function root_() {
  var it = DriveApp.getFoldersByName(ROOT_NAME);
  return it.hasNext() ? it.next() : DriveApp.createFolder(ROOT_NAME);
}
function sessionFolder_(sid, label) {
  var root = root_(), it = root.getFoldersByName(sid);
  if (it.hasNext()) return it.next();
  var f = root.createFolder(sid);
  if (label) f.setDescription(label);
  return f;
}
function partName_(name, i) { return name + ".part" + ("00000" + i).slice(-5); }

// one piece of a file (audio chunk or a slice of the MP3). Safe to send twice.
function put_(sid, b) {
  var folder = sessionFolder_(sid, b.label), name = String(b.name || "audio").replace(/[^\w.-]/g, ""), pn = partName_(name, Number(b.i) || 0);
  var old = folder.getFilesByName(pn);
  while (old.hasNext()) old.next().setTrashed(true);
  folder.createFile(Utilities.newBlob(Utilities.base64Decode(b.data), "application/octet-stream", pn));
  return { ok: true, i: b.i };
}

// glue the pieces of one file together in order, then trash the pieces
function join_(sid, b) {
  var folder = sessionFolder_(sid), name = String(b.name || "audio").replace(/[^\w.-]/g, ""), total = Number(b.parts) || 0;
  var bytes = [], missing = [], parts = [];
  for (var i = 0; i < total; i++) {
    var it = folder.getFilesByName(partName_(name, i));
    if (!it.hasNext()) { missing.push(i); continue; }
    var f = it.next(); parts.push(f);
    var pb = f.getBlob().getBytes();
    for (var k = 0; k < pb.length; k++) bytes.push(pb[k]);
  }
  if (missing.length) return { ok: false, error: "missing pieces", missing: missing };
  var outName = String(b.filename || name).replace(/[^\w. -]/g, "");
  var old = folder.getFilesByName(outName);
  while (old.hasNext()) old.next().setTrashed(true);
  var file = folder.createFile(Utilities.newBlob(bytes, b.mime || "application/octet-stream", outName));
  parts.forEach(function (p) { p.setTrashed(true); });
  return { ok: true, url: file.getUrl(), folder: folder.getUrl() };
}

function text_(sid, b) {
  var folder = sessionFolder_(sid), name = String(b.filename || "transcript.txt").replace(/[^\w. -]/g, "");
  var old = folder.getFilesByName(name);
  while (old.hasNext()) old.next().setTrashed(true);
  folder.createFile(name, String(b.text || ""), MimeType.PLAIN_TEXT);
  return { ok: true, folder: folder.getUrl() };
}

// a whole file in one go (the MP3 made on the phone after Stop)
function file_(sid, b) {
  var folder = sessionFolder_(sid), name = String(b.filename || "riff.mp3").replace(/[^\w. -]/g, "");
  var old = folder.getFilesByName(name);
  while (old.hasNext()) old.next().setTrashed(true);
  var file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(b.data), b.mime || "audio/mpeg", name));
  return { ok: true, url: file.getUrl(), folder: folder.getUrl() };
}
