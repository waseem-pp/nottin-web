// Money, dates and calculations (same results as Util.kt and Models.kt)
import { prefs } from "./prefs.js";
import { received } from "./repo.js";
const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2 });
const M = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const p2 = n => String(n).padStart(2, "0"), D = t => new Date(t);
export const money = v => inr.format(v || 0);
export const moneyShort = v => { const f = n => n.toFixed(1).replace(/\.0$/, ""); return v >= 1e5 ? `₹${f(v / 1e5)}L` : v >= 1e3 ? `₹${f(v / 1e3)}K` : money(v); };
export const shown = v => (prefs().hide ? "₹ ••••" : money(v));
export const fmtDate = t => `${M[D(t).getMonth()].slice(0, 3)} ${p2(D(t).getDate())}, ${D(t).getFullYear()}`;
export const fmtDay = t => `${p2(D(t).getDate())} ${M[D(t).getMonth()].slice(0, 3)} ${D(t).getFullYear()}`;
export const fmtDateTime = t => { const d = D(t), h = d.getHours(); return `${M[d.getMonth()].slice(0, 3)} ${d.getDate()}, ${d.getFullYear()} • ${h % 12 || 12}:${p2(d.getMinutes())} ${h < 12 ? "am" : "pm"}`; };
export const fmtMonth = t => `${M[D(t).getMonth()]} ${D(t).getFullYear()}`;
export const fmtShort = (t, monthOnly) => M[D(t).getMonth()].slice(0, 3) + (monthOnly ? "" : " " + D(t).getDate());
export const greeting = () => { const h = new Date().getHours(); return h >= 5 && h < 12 ? "Good Morning" : h >= 12 && h < 17 ? "Good Afternoon" : "Good Evening"; };
export const plain = v => (v ? String(v) : "");
export const interval = m => { const h = Math.floor(m / 60), r = m % 60; return !h ? `${m} minutes` : !r ? `${h} hour${h === 1 ? "" : "s"}` : `${h} hr ${r} min`; };
/** <input type=date> value <-> millis (midnight UTC, like the Android date picker) */
export const toInput = t => (t ? `${D(t).getFullYear()}-${p2(D(t).getMonth() + 1)}-${p2(D(t).getDate())}` : "");
export const fromInput = v => (v ? Date.parse(v + "T00:00:00Z") : null);
export const DAY = 864e5;
export const startOfToday = () => new Date().setHours(0, 0, 0, 0);
export const monthStart = o => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth() + o, 1).getTime(); };
export const sum = (l, f) => l.reduce((s, x) => s + f(x), 0);
export const earned = (works, a, b) => sum(works, w => sum(w.payments.filter(p => p.at >= a && p.at < b), p => p.amount));
export const spent = (ex, a, b) => sum(ex.filter(e => e.date >= a && e.date < b), e => e.amount);
export const growth = (c, p) => (p <= 0 ? null : Math.round(((c - p) / p) * 100));
export const series = (works, a, b, n) => Array.from({ length: n + 1 }, (_, i) => earned(works, a, a + ((b - a) / n) * i + 1));
export const overdue = w => w.dueDate != null && w.amount - received(w) > 0 && w.dueDate < startOfToday();
