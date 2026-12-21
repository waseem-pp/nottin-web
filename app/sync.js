/*
 * Keeps the iOS app in step with your Android releases.
 * It finds the newest GitHub release, then reads the settings straight from that release's Kotlin files:
 * price, UPI ID, support contacts, owners, categories, themes, help guide, FAQ and About text.
 * You change them once in the Android project; the iOS app picks them up after the release.
 */
import DEFAULTS from "./defaults.js";

export const GITHUB_REPO = "waseem-pp/Nottin";
const SRC = "app/src/main/java/com/nottin/app/";
export const FILES = {
  repo: SRC + "data/Repo.kt", models: SRC + "data/Models.kt", prefs: SRC + "data/Prefs.kt",
  theme: SRC + "ui/theme/Theme.kt", menu: SRC + "ui/screens/MenuScreens.kt",
};
const CFG_KEY = "nottin_cfg_v2", REL_KEY = "nottin_rel_v2";

const STR = '"((?:[^"\\\\]|\\\\.)*)"';
const unq = s => s.replace(/\\(u[0-9a-fA-F]{4}|.)/g, (_, c) =>
  c[0] === "u" && c.length === 5 ? String.fromCharCode(parseInt(c.slice(1), 16)) : ({ n: "\n", t: "\t" }[c] ?? c));
const strings = s => [...s.matchAll(new RegExp(STR, "g"))].map(m => unq(m[1]));
const constStr = (s, n) => { const m = s.match(new RegExp(`const val ${n}\\s*=\\s*${STR}`)); return m ? unq(m[1]) : null; };
/** 0xAARRGGBB -> css */
const color = h => {
  const n = parseInt(h, 16), a = (n >>> 24) / 255;
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${+a.toFixed(3)})`;
};

/** Reads settings from Kotlin source. Anything missing or odd is skipped, so the last good value stays. */
export function parseKotlin(f) {
  const out = {};
  const put = (k, v, ok) => { if (v != null && ok(v)) out[k] = v; };
  const list = (k, v) => put(k, v, x => x.length > 0);
  if (f.repo) {
    const s = f.repo;
    put("price", Number((s.match(/const val PRICE\s*=\s*(\d+)/) || [])[1]), v => v > 0 && v < 100000);
    put("upiId", constStr(s, "UPI_ID"), v => /^[\w.\-]{2,}@[A-Za-z][\w.]+$/.test(v));
    put("upiName", constStr(s, "UPI_NAME"), v => v.length > 0);
    put("serverUrl", constStr(s, "SERVER_URL"), v => /^https:\/\/[^\s/]+$/.test(v));
    put("adminEmail", constStr(s, "ADMIN_EMAIL"), v => v.includes("@"));
    put("supportEmail", constStr(s, "SUPPORT_EMAIL"), v => v.includes("@"));
    put("whatsapp", constStr(s, "SUPPORT_WHATSAPP"), v => v.replace(/\D/g, "").length >= 10);
    put("founder", constStr(s, "FOUNDER_NAME"), v => v.length > 0);
    const o = s.match(/OWNER_EMAILS\s*=\s*listOf\(([^)]*)\)/);
    if (o) list("owners", [...(o[1].includes("ADMIN_EMAIL") ? [out.adminEmail] : []), ...strings(o[1])].filter(Boolean));
  }
  if (f.models) {
    const cat = n => { const m = f.models.match(new RegExp(`object ${n}\\s*\\{[\\s\\S]*?listOf\\(([\\s\\S]*?)\\)\\s*\\}`)); return m ? strings(m[1]) : null; };
    list("workCategories", cat("WorkCategories") || []);
    list("expenseCategories", cat("ExpenseCategories") || []);
    const n = cat("NoticeTypes") || [];
    if (n.length && n.length % 2 === 0) list("noticeTypes", n.reduce((a, v, i) => (i % 2 ? a[a.length - 1].push(v) : a.push([v]), a), []));
  }
  if (f.prefs && f.theme) {
    const names = [...f.prefs.matchAll(new RegExp(`^\\s*([A-Z_]+)\\(${STR},\\s*${STR},\\s*${STR}\\)`, "gm"))];
    const themes = names.map(m => {
      const v = f.theme.match(new RegExp(`AppTheme\\.${m[1]}\\s*->\\s*(\\w+)`));
      const b = v && f.theme.match(new RegExp(`val ${v[1]}\\s*=\\s*ThemePalette\\(([\\s\\S]*?)\\n\\)`));
      if (!b) return null;
      const colors = {};
      for (const line of b[1].split("\n")) {
        const k = line.match(/^\s*(\w+)\s*=/);
        if (!k) continue;
        const c = [...line.matchAll(/0x([0-9A-Fa-f]{8})/g)].map(x => color(x[1]));
        if (c.length) colors[k[1]] = line.includes("listOf") ? c : c[0]; else if (/Color\.White/.test(line)) colors[k[1]] = "#fff";
      }
      return colors.bg && colors.primary ? { id: unq(m[2]), label: unq(m[3]), subtitle: unq(m[4]), colors } : null;
    }).filter(Boolean);
    list("themes", themes);
  }
  if (f.menu) {
    list("guide", [...f.menu.matchAll(new RegExp(`GuideItem\\(\\s*Icons\\.\\w+\\.(\\w+),\\s*${STR},\\s*${STR}`, "g"))].map(m => ({ icon: m[1], title: unq(m[2]), steps: unq(m[3]) })));
    const q = f.menu.match(/val faqs\s*=\s*listOf\(([\s\S]*?)\n\s*\)\n/);
    if (q) list("faqs", [...q[1].matchAll(new RegExp(`${STR}\\s+to\\s+${STR}`, "g"))].map(m => [unq(m[1]), unq(m[2])]));
    const a = f.menu.match(new RegExp(`"About the App"[\\s\\S]*?Text\\(\\s*${STR}`));
    if (a) put("about", unq(a[1]), v => v.length > 20);
  }
  return out;
}

const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

const merge = c => {
  const m = { ...DEFAULTS, ...(c || {}) };
  // a synced theme list must keep every colour the screens use
  m.themes = m.themes.map(t => ({ ...t, colors: { ...DEFAULTS.themes[0].colors, ...t.colors } }));
  return m;
};
const saved = get(CFG_KEY);
// Never go back to an older cached copy than the one shipped with the site
export let cfg = merge(saved && newer(saved.version, DEFAULTS.version) ? saved : null);
export let release = get(REL_KEY) || null;

export function newer(a, b) {
  const p = v => String(v || "0").replace(/^v/i, "").split("-")[0].split(".").map(x => parseInt(x, 10) || 0);
  const x = p(a), y = p(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}

/** Same clean-up as the Android updater. */
const notes = (body, v) => (body || "").split("\n").map(l => l.trim())
  .filter(l => l && !/^Automatic build from commit/i.test(l)).map(l => l.replace(/^[-*]\s+/, "").replace(/`/g, "")).join("\n")
  || `Nottin v${v} includes the latest improvements, performance upgrades, and fixes.`;

/** Checks GitHub. Returns { changed } when the settings moved to a newer release. */
export async function syncRelease(force = false) {
  if (!force && release && Date.now() - release.checkedAt < 10 * 60e3 && cfg.version === release.version) return { changed: false };
  const r = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, { headers: { Accept: "application/vnd.github+json" }, cache: "no-store" });
  if (!r.ok) throw new Error("Couldn't check for updates right now.");
  const j = await r.json(), tag = j.tag_name, version = String(tag || "").replace(/^v/i, "");
  if (!version) return { changed: false };
  release = { version, notes: notes(j.body, version), at: Date.parse(j.published_at) || Date.now(), checkedAt: Date.now() };
  put(REL_KEY, release);
  if (!newer(version, cfg.version)) return { changed: false };
  const f = {};
  await Promise.all(Object.entries(FILES).map(async ([k, p]) => {
    const x = await fetch(`https://raw.githubusercontent.com/${GITHUB_REPO}/${encodeURIComponent(tag)}/${p}`);
    if (x.ok) f[k] = await x.text(); else if (x.status !== 404) throw new Error("Couldn't read the release settings.");
  }));
  const next = { ...cfg, ...parseKotlin(f), version };
  put(CFG_KEY, next);
  cfg = merge(next);
  return { changed: true, version };
}
