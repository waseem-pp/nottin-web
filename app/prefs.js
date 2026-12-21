// Small settings saved on this iPhone (same as Prefs.kt).
const K = "nottin_prefs_v2";
const base = { hide: false, seen: 0, cleared: 0, reminder: true, reminderMins: 300, theme: "purple", welcomeAt: 0, lastReminder: 0, importDone: false, seenVersion: "" };
let p;
try { p = { ...base, ...JSON.parse(localStorage.getItem(K) || "{}") }; } catch { p = { ...base }; }
const write = () => { try { localStorage.setItem(K, JSON.stringify(p)); } catch {} };
if (!p.welcomeAt) { p.welcomeAt = Date.now(); write(); }
export const prefs = () => p;
export function setPrefs(patch) { p = { ...p, ...patch }; write(); }
