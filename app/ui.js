// Shared pieces (same as Components.kt and Widgets.kt)
import { html, useState } from "../vendor/preact.js";
import ICONS from "./icons.js";
import { fmtDate, toInput } from "./util.js";
export { html };
export const Icon = ({ n, s = 20, c, label }) => html`<svg class="ic" width=${s} height=${s} viewBox="0 0 24 24" fill="none" stroke=${c || "currentColor"} stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" role=${label ? "img" : undefined} aria-label=${label} aria-hidden=${label ? undefined : "true"} dangerouslySetInnerHTML=${{ __html: ICONS[n] || ICONS.brush }} />`;

const WORK = { Poster: "image", Logo: "sparkles", Banner: "panorama", Branding: "palette", "Social Post": "share", "UI Design": "device", Video: "film" };
const EXP = { "Software / Tools": "monitor", Internet: "wifi", Hardware: "laptop", "Office Supplies": "box", Marketing: "megaphone", Travel: "plane", Food: "food" };
const NOTE = { update: "info", offer: "gift", maintenance: "settings", thanks: "star" };
const GUIDE = { Home: "home", Layers: "layers", People: "users", AccountBalanceWallet: "wallet", Print: "print", NotificationsActive: "bellRing" };
export const expenseIcon = c => EXP[c] || "receipt", noticeIcon = t => NOTE[t] || "megaphone", guideIcon = i => GUIDE[i] || "info";

export const Logo = ({ s = 40 }) => html`<svg class="logo" width=${s} height=${s} viewBox="0 0 100 100" aria-hidden="true">
  <path d="M16.7 26.7 L65.8 5.8 C70.3 4 75.3 6.5 76.8 11.2 L79.7 20.3 L16.7 30.8 Z" fill="url(#lgB)"/>
  <path d="M6.7 34.7 C6.7 29.3 10.5 24.8 15.8 24 L83.7 13.7 C89.8 12.7 93.5 19.8 89 24.3 L20.7 82.5 C14.3 88 6.7 83.5 6.7 75.2 Z" fill="url(#lgF)"/>
  <path d="M12.5 25.8 L83.7 15 C86.3 14.7 88.7 16 89.2 18.3" fill="none" stroke="rgba(255,255,255,.8)" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M35.8 88.7 L54.7 69.2 L64.2 77 L85.3 55" fill="none" stroke="url(#lgA)" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M73.7 52.5 L91.3 49 C93 48.7 94.3 50.2 93.8 51.8 L89.3 68.7 Z" fill="url(#lgH)"/></svg>`;
export const LogoDefs = ({ c }) => {
  const g = (id, l, x1, y1, x2, y2) => html`<linearGradient id=${id} x1=${x1} y1=${y1} x2=${x2} y2=${y2}>${l.map((k, i) => html`<stop offset=${i / (l.length - 1)} stop-color=${k}/>`)}</linearGradient>`;
  return html`<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${g("lgB", c.logoBackGradient, .2, .1, .78, .3)}${g("lgF", c.logoFrontGradient, .75, .14, .1, .84)}${g("lgA", c.logoArrowGradient, .9, .5, .35, .9)}${g("lgH", c.logoHeadGradient, .93, .48, .73, .68)}</defs></svg>`;
};

const AV = ["#16A34A", "#7C3AED", "#2563EB", "#DB2777", "#EA580C", "#0891B2"];
const hash = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0; return Math.abs(h); };
export const Letter = ({ name, s = 44 }) => html`<span class="letter" style=${`width:${s}px;height:${s}px;font-size:${s * .42}px;background:${AV[hash(name) % 6]}d9`}>${(Array.from(name.trim())[0] || "?").toUpperCase()}</span>`;
export const Avatar = ({ user, s }) => {
  const [bad, setBad] = useState(false);
  return html`<span class="avatar" style=${`width:${s}px;height:${s}px;font-size:${s * .36}px`}>${user?.photoURL && !bad
    ? html`<img src=${user.photoURL} alt="" referrerpolicy="no-referrer" onError=${() => setBad(true)}/>` : html`<b>${(Array.from(user?.displayName || user?.email || "N")[0]).toUpperCase()}</b>`}</span>`;
};
export const Tile = ({ n, s = 44, round, cat }) => html`<span class=${`tile ${round ? "round" : ""} ${cat ? "cat" : ""}`} style=${`width:${s}px;height:${s}px`}><${Icon} n=${cat ? WORK[cat] || "brush" : n} s=${s * .47}/></span>`;

export const IconBtn = ({ n, label, onClick, c, badge, disabled }) => html`<button type="button" class="ibtn" aria-label=${badge ? `${label}, ${badge} unread` : label} onClick=${onClick} disabled=${disabled}><${Icon} n=${n} s=${22} c=${c}/>${badge > 0 && html`<i class="bdg">${badge > 9 ? "9+" : badge}</i>`}</button>`;
export const Header = ({ title, onBack, children }) => html`<header class="phead">${onBack && html`<${IconBtn} n="back" label="Back" onClick=${onBack}/>`}<h1>${title}</h1>${children}</header>`;
export const AddBtn = ({ onClick, label }) => html`<button type="button" class="addbtn" aria-label=${label} onClick=${onClick}><${Icon} n="plus" s=${22}/></button>`;
export const Section = ({ title, action, onAction }) => html`<div class="sec"><h2>${title}</h2>${action && html`<button type="button" onClick=${onAction}>${action} →</button>`}</div>`;
export const Card = ({ children, cls = "" }) => html`<div class=${"card " + cls}>${children}</div>`;
export const Row = ({ onClick, children }) => html`<div class=${"row" + (onClick ? " tap" : "")} role=${onClick ? "button" : undefined} tabindex=${onClick ? 0 : undefined} onClick=${onClick} onKeyDown=${onClick && (e => { if (e.key === "Enter" && e.target === e.currentTarget) onClick(); })}>${children}</div>`;
export const Chev = () => html`<${Icon} n="chevron" s=${20} c="var(--muted)"/>`;
export const MenuRow = ({ n, title, sub, badge, trailing, onClick }) => html`<${Row} onClick=${onClick}><${Tile} n=${n} s=${46}/><div class="grow"><b class="t16">${title}</b><small>${sub}</small></div>${badge > 0 && html`<i class="count">${badge}</i>`}${trailing && html`<small>${trailing}</small>`}<${Chev}/><//>`;
export const Empty = ({ title, sub }) => html`<div class="empty"><${Logo} s=${64}/><b>${title}</b><small>${sub}</small></div>`;
export const Btn = ({ children, onClick, busy, disabled, ghost, type = "button" }) => html`<button type=${type} class=${"btn" + (ghost ? " ghost" : "")} onClick=${onClick} disabled=${busy || disabled}>${busy ? html`<i class="spin" aria-label="Loading"></i>` : children}</button>`;
export const Err = ({ children }) => (children ? html`<p class="err" role="alert">${children}</p>` : null);
export const Chips = ({ items, sel, onSel, fill, pill }) => html`<div class=${`chips ${fill ? "fill" : ""} ${pill ? "pill" : ""}`}>${items.map((l, i) => html`<button type="button" aria-pressed=${i === sel} class=${i === sel ? "on" : ""} onClick=${() => onSel(i)}>${l}</button>`)}</div>`;
export const Growth = ({ pct, goodUp = true }) => (pct == null ? null : html`<span class="grw" style=${`--c:var(--${pct >= 0 === goodUp ? "green" : "red"})`}><${Icon} n=${pct >= 0 ? "arrowUp" : "arrowDown"} s=${12}/>${pct >= 0 ? "+" : ""}${pct}%</span>`);
export const Stat = ({ l, v, c = "#fff" }) => html`<div class="stat"><small>${l}</small><b style=${`color:${c}`}>${v}</b></div>`;
export const Status = ({ done, onClick }) => html`<button type="button" class=${"status " + (done ? "done" : "")} onClick=${onClick}>${done ? "Finished" : "Pending"}</button>`;

export const Field = ({ label, req, children }) => html`<div class="fld"><span>${label}${req && html`<em> *</em>`}</span>${children}</div>`;
export const Input = ({ v, set, ph, type = "text", mode, icon, prefix, auto, max, label }) => {
  const [show, setShow] = useState(false), pw = type === "password";
  return html`<label class="inp">${icon && html`<${Icon} n=${icon} c="var(--light)"/>`}${prefix && html`<span>${prefix}</span>`}
    <input value=${v} type=${pw && show ? "text" : type} inputmode=${mode} placeholder=${ph} aria-label=${label || ph} autocomplete=${auto || "off"} maxlength=${max} autocapitalize=${type === "text" ? "sentences" : "none"}
      onInput=${e => { const x = set(e.target.value); if (typeof x === "string") e.target.value = x; }}/>
    ${pw && html`<button type="button" aria-label=${show ? "Hide password" : "Show password"} onClick=${() => setShow(!show)}><${Icon} n=${show ? "eyeOff" : "eye"} c="var(--muted)"/></button>`}</label>`;
};
export const Area = ({ v, set, ph }) => html`<textarea class="inp area" rows="4" placeholder=${ph} aria-label=${ph} value=${v} onInput=${e => set(e.target.value)}></textarea>`;
export const Select = ({ v, set, items, icon, label }) => html`<label class="inp">${icon && html`<${Icon} n=${icon} c="var(--light)"/>`}<select aria-label=${label} value=${v} onChange=${e => set(e.target.value)}>${items.map(([k, l]) => html`<option value=${k} selected=${k === v}>${l}</option>`)}</select><${Icon} n="down" c="var(--muted)"/></label>`;
/** Shows the date nicely and opens the iPhone date wheel on tap. */
export const DateInput = ({ v, set, ph, label, clear }) => html`<div class="inp date"><${Icon} n="calendar" c="var(--light)"/><span class=${v ? "" : "ph"}>${v ? (clear ? "Due " : "") + fmtDate(v) : ph}</span>
  <input type="date" aria-label=${label} value=${toInput(v)} onChange=${e => set(e.target.value)}/>${clear && v && html`<button type="button" class="clr" onClick=${() => set("")}>Clear</button>`}</div>`;
export const Switch = ({ on, set, label }) => html`<button type="button" role="switch" aria-checked=${on} aria-label=${label} class=${"sw" + (on ? " on" : "")} onClick=${() => set(!on)}><i></i></button>`;

export const Dialog = ({ title, children, onClose, actions }) => html`<div class="dlg" onClick=${e => e.target === e.currentTarget && onClose()}><div class="dbox" role="dialog" aria-modal="true" aria-label=${title}><h3>${title}</h3>${children}<div class="dact">${actions}</div></div></div>`;
export const TBtn = ({ children, onClick, c = "light", disabled }) => html`<button type="button" class="tbtn" style=${`color:var(--${c})`} disabled=${disabled} onClick=${onClick}>${children}</button>`;
export const Confirm = ({ title, text, ok, onClose, onOk }) => html`<${Dialog} title=${title} onClose=${onClose} actions=${html`<${TBtn} c="muted" onClick=${onClose}>Cancel<//><${TBtn} c="red" onClick=${onOk}>${ok}<//>`}><p>${text}</p><//>`;

let gid = 0;
export function LineChart({ vals, h, labels }) {
  const [id] = useState(() => "ch" + ++gid), w = 320, pad = 10, mx = Math.max(...vals, 1);
  const p = vals.map((v, i) => [(i * w) / (vals.length - 1), h - pad - (v / mx) * (h - pad * 2)]);
  let d = `M${p[0]}`; for (let i = 1; i < p.length; i++) { const x = (p[i - 1][0] + p[i][0]) / 2; d += `C${x} ${p[i - 1][1]} ${x} ${p[i][1]} ${p[i]}`; }
  const step = Math.max(1, Math.floor(p.length / 6)), last = p[p.length - 1];
  return html`<div class="chart"><svg viewBox=${`0 0 ${w} ${h}`} width="100%" role="img" aria-label="Earnings chart">
    <defs><linearGradient id=${id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--chartLine)" stop-opacity=".45"/><stop offset="1" stop-color="var(--chartLine)" stop-opacity="0"/></linearGradient></defs>
    <path d=${`${d}L${w} ${h}L0 ${h}Z`} fill=${`url(#${id})`}/><path d=${d} fill="none" stroke="var(--chartLine)" stroke-width="2.5" stroke-linecap="round"/>
    ${p.filter((_, i) => i % step === 0).map(q => html`<circle cx=${q[0]} cy=${q[1]} r="3" fill="var(--chartLine)"/>`)}
    <circle cx=${last[0]} cy=${last[1]} r="9" fill="var(--chartLine)" opacity=".3"/><circle cx=${last[0]} cy=${last[1]} r="4.5" fill="#fff"/></svg>
    ${labels && html`<div class="lbls">${labels.map(l => html`<span>${l}</span>`)}</div>`}</div>`;
}
export const Bars = ({ vals }) => { const m = Math.max(...vals, 1); return html`<div class="bars" aria-hidden="true">${vals.map((v, i) => html`<i style=${`height:${Math.max(7, (v / m) * 100)}%;opacity:${.35 + (.65 * (i + 1)) / vals.length}`}></i>`)}</div>`; };
