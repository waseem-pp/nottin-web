/*
 * Automatic updates and reminders.
 * 1) Settings: when a new GitHub release appears, sync.js reads its price, themes, FAQ etc.
 * 2) App files: when new files are on the website, the app reloads itself once you're not typing.
 */
import * as sync from "./sync.js";
import { S, set, toast } from "./state.js";
import { prefs, setPrefs } from "./prefs.js";
import { isStandalone, isIOS } from "./repo.js";
import { interval } from "./util.js";

const FILES = ["safari.html", "firebase-config.js", ...["main", "ui", "state", "auth", "screens", "menu", "live", "repo", "sync", "defaults", "pdf", "util", "prefs", "icons"].map(f => `app/${f}.js`)];
let running = null, waiting = false, afterSync = () => {};
async function fingerprint() {
  const t = await Promise.all(FILES.map(async f => { const r = await fetch("./" + f, { cache: "no-cache" }); if (!r.ok) throw new Error(f); return r.text(); }));
  let h = 5381; const s = t.join("\u0000"); for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) | 0; return h;
}
const typing = () => S.dialog || ["setup", "otp", "payment"].includes(S.route) || ["editWork", "editExpense", "admin"].includes(S.stack[S.stack.length - 1]?.p) || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "");
/** Reloads into the new files, but never while something is being typed. */
export function applyWaiting() { if (waiting && !typing()) { waiting = false; location.reload(); } }

async function check(force) {
  const r = await sync.syncRelease(force);
  if (r.changed) { afterSync(); toast(`Updated to v${r.version}`); } else set({});
  if (running == null) return r.changed;
  if ((await fingerprint()) !== running) { waiting = true; applyWaiting(); return true; }
  return r.changed;
}
export const checkNow = () => check(true);

export function startLive(onSync) {
  afterSync = onSync;
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).catch(() => {});
  fingerprint().then(h => { running = h; }).catch(() => {});
  const quiet = () => { if (navigator.onLine && !document.hidden) check(false).catch(() => {}); };
  quiet(); setInterval(quiet, 10 * 60e3);
  document.addEventListener("visibilitychange", () => { quiet(); remind(); }); setInterval(remind, 60e3); setInterval(applyWaiting, 5000);
}

// ---------------- REMINDERS ----------------
export function canNotify() {
  if (typeof Notification === "undefined") return isIOS && !isStandalone ? "install" : "none";
  return { granted: "yes", denied: "blocked" }[Notification.permission] || "ask";
}
export async function askNotify() { if (typeof Notification !== "undefined") await Notification.requestPermission(); badge(); return canNotify(); }
/** Number of pending works on the app icon. */
export function badge() {
  const n = S.route === "home" && prefs().reminder ? S.works.filter(w => !w.finished).length : 0;
  if (navigator.setAppBadge) (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
}
/** iPhone web apps can't run in the background, so this checks while open and each time the app is opened. */
export async function remind() {
  const p = prefs(), l = S.works.filter(w => !w.finished); badge();
  if (S.route !== "home" || !S.loaded || !p.reminder || !l.length || document.hidden) return;
  if (!p.lastReminder) return setPrefs({ lastReminder: Date.now() });
  if (Date.now() - p.lastReminder < p.reminderMins * 60e3) return;
  setPrefs({ lastReminder: Date.now() });
  const title = l.length === 1 ? "1 pending work reminder" : `${l.length} pending works reminder`;
  const body = `Still pending: ${l.slice(0, 4).map(w => (w.clientName ? `${w.title} (${w.clientName})` : w.title)).join(", ")}${l.length > 4 ? ` +${l.length - 4} more` : ""}. Mark as finished when done.`;
  if (canNotify() === "yes") try { return (await navigator.serviceWorker.ready).showNotification(title, { body, icon: "./icon-512.png", tag: "nottin-pending" }); } catch {}
  toast(`${title}. ${body}`);
}
export { interval };
