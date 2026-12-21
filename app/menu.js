// User menu, notifications, summary, security, themes, help, about, admin (same as MenuScreens.kt and AdminScreen.kt)
import { useState, useEffect } from "../vendor/preact.js";
import { html, Icon, Logo, IconBtn, Header, Section, Card, Row, Chev, Tile, Letter, Avatar, Empty, Btn, Err, Chips, Growth, Stat, Field, Input, Area, Select, Switch, Dialog, TBtn, Confirm, MenuRow, noticeIcon, guideIcon } from "./ui.js";
import * as R from "./repo.js";
import * as sync from "./sync.js";
import { S, set, nav, toast } from "./state.js";
import * as U from "./util.js";
import { prefs, setPrefs } from "./prefs.js";
import { WorkRow, clientName, notices, printMonth, go } from "./screens.js";
import { canNotify, askNotify, checkNow } from "./live.js";
const { money, sum } = U, dlg = d => set({ dialog: d }), close = () => set({ dialog: null });
export const isAdmin = () => R.isOwner() || S.extraAdmin;
const cfg = () => sync.cfg, open = u => { location.href = u; };
const wa = () => window.open(`https://wa.me/${cfg().whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent("Hi Nottin Support, I need help with the Nottin app.")}`, "_blank");
const mail = s => open(`mailto:${cfg().supportEmail}?subject=${encodeURIComponent(s)}`);

export function Menu({ page, logout }) {
  const u = R.user(), mo = Math.max(1, Math.floor((Date.now() - (Date.parse(u?.metadata?.creationTime) || Date.now())) / (30 * U.DAY))), to = p => () => nav.push({ p });
  const unread = notices(sync.release).filter(n => n.createdAt > prefs().seen).length, MS = ({ n, v, l }) => html`<div><${Icon} n=${n} c="var(--light)" s=${24}/><b class="t18">${v}</b><small>${l}</small></div>`;
  return html`<div class="page"><${Header} title="User Menu" onBack=${() => nav.pop(page)}><${IconBtn} n="settings" label="Settings" onClick=${to("privacy")}/><//>
    <section class="hero prof"><${Avatar} user=${u} s=${92}/><div class="grow"><b class="t22">${u?.displayName}</b><span class="lt el">@${(u?.email || "").split("@")[0]}</span><span class="prem"><${Icon} n="crown" s=${16}/>${isAdmin() ? "Admin" : "Premium User"}</span></div></section>
    <${Card} cls="mst"><${MS} n="users" v=${S.clients.length} l="Clients"/><${MS} n="chart" v=${U.moneyShort(sum(S.works, R.received))} l="Total Earned"/><${MS} n="calendar" v=${mo} l=${mo === 1 ? "Month" : "Months"}/><//>
    <${MenuRow} n="chart" title="Monthly Summary" sub="View & print monthly works and analytics" onClick=${to("summary")}/><${MenuRow} n="bell" title="Notifications" sub="Welcome greetings & announcements" badge=${unread} onClick=${to("notifications")}/><${MenuRow} n="shield" title="Privacy & Security" sub="Manage account security & reminders" onClick=${to("privacy")}/>
    <${MenuRow} n="moon" title="Appearance" sub=${`Theme (${theme().label}) & display`} onClick=${to("appearance")}/><${MenuRow} n="headset" title="Help & Support" sub="WhatsApp support, user guide & FAQ" onClick=${to("help")}/><${MenuRow} n="info" title="About Nottin" sub="Founder, contact info & app details" trailing=${"v" + cfg().version} onClick=${to("about")}/>
    ${isAdmin() && html`<${MenuRow} n="admin" title="Admin Panel" sub="Approve payments & post announcements" onClick=${to("admin")}/>`}
    <${Btn} onClick=${() => dlg({ d: Confirm, title: "Log out?", text: "You can log back in anytime with your Google account.", ok: "Log out", onOk: () => { close(); logout(); } })}><${Icon} n="logout"/>Log Out<//></div>`;
}

export function Notifications({ page }) {
  const [t, setT] = useState(0), [seen] = useState(prefs().seen), [perm, setPerm] = useState(canNotify()); useEffect(() => { setPrefs({ seen: Date.now() }); }, []);
  const l = notices(sync.release).filter(n => !t || n.type === "update");
  return html`<div class="page"><${Header} title="Notifications" onBack=${() => nav.pop(page)}><${IconBtn} n="trash" label="Clear" onClick=${() => dlg({ d: Confirm, title: "Clear notifications?", text: "They'll be removed from this phone.", ok: "Clear", onOk: () => { setPrefs({ cleared: Date.now() }); close(); } })}/><//>
    ${perm === "ask" && html`<${Card}><div class="line"><${Tile} n="bellRing" round/><div class="grow"><b>Enable pending work reminders</b><small>Get reminded when you open Nottin, and see the number of pending works on the app icon.</small></div></div><${Btn} onClick=${async () => setPerm(await askNotify())}>Enable Notifications<//><//>`}
    <${Chips} fill items=${["All", "Updates"]} sel=${t} onSel=${setT}/>${!l.length && html`<${Empty} title="No notifications" sub="Announcements from Nottin will appear here"/>`}
    ${l.map(n => html`<${Row} key=${n.id}><${Tile} n=${noticeIcon(n.type)} round s=${52}/><div class="grow"><b class="wrap">${n.title}${n.createdAt > seen && html`<i class="new" aria-label="New"></i>`}</b><small class="xs">${U.fmtDateTime(n.createdAt)}</small><p class="nb">${n.body}</p></div><//>`)}${l.length > 0 && html`<div class="or"><span>End of Notifications</span></div>`}</div>`;
}

export function Summary({ page }) {
  const [o, setO] = useState(0), a = U.monthStart(o), b = U.monthStart(o + 1), label = U.fmtMonth(a), W = S.works, got = U.earned(W, a, b), out = U.spent(S.expenses, a, b), added = W.filter(w => w.createdAt >= a && w.createdAt < b), cl = new Map(), ex = new Map();
  W.forEach(w => cl.set(clientName(w), (cl.get(clientName(w)) || 0) + U.earned([w], a, b))); S.expenses.filter(e => e.date >= a && e.date < b).forEach(e => ex.set(e.category, (ex.get(e.category) || 0) + e.amount));
  const best = m => { const x = [...m].filter(e => e[1] > 0).sort((p, q) => q[1] - p[1])[0]; return x ? `${x[0]} • ${money(x[1])}` : "—"; }, L = ({ l, v }) => html`<div class="sl"><span>${l}</span><b>${v}</b></div>`;
  return html`<div class="page"><${Header} title="Monthly Summary" onBack=${() => nav.pop(page)}><${IconBtn} n="print" label="Print month works" onClick=${() => printMonth(o)}/><//>
    <${Card}><div class="line"><${IconBtn} n="left" label="Previous month" onClick=${() => setO(o - 1)}/><b class="grow mid t18">${label}</b><${IconBtn} n="chevron" label="Next month" disabled=${o >= 0} onClick=${() => setO(o + 1)}/></div><//>
    <${Card}><div class="line"><div class="grow"><small>Earned</small><b class="t26">${money(got)}</b></div><${Growth} pct=${U.growth(got, U.earned(W, U.monthStart(o - 1), a))}/></div><div class="stats"><${Stat} l="Expenses" v=${money(out)} c="var(--light)"/><${Stat} l="Profit" v=${money(got - out)} c=${`var(--${got >= out ? "green" : "red"})`}/></div><//>
    <${Card}><${L} l="Present date" v=${U.fmtDay(Date.now())}/><${L} l="Works added" v=${added.length}/><${L} l="Total works amount" v=${money(sum(added, w => w.amount))}/><${L} l="Pending from month works" v=${money(sum(added, R.pending))}/><${L} l="Finished (of month works)" v=${added.filter(w => w.finished).length}/><${L} l="Top client" v=${best(cl)}/><${L} l="Biggest expense" v=${best(ex)}/><//>
    <${Btn} onClick=${() => printMonth(o)}>Print Month Works Amount (${label})<//>${added.length > 0 && html`<${Section} title=${`Works in ${label} (${added.length})`}/>`}${added.map(w => html`<${WorkRow} key=${w.id} w=${w} sub=${clientName(w)} both/>`)}</div>`;
}

function TimeDialog() {
  const m = prefs().reminderMins, [h, setH] = useState(U.plain(Math.floor(m / 60))), [n, setN] = useState(U.plain(m % 60)), [err, setE] = useState(""), num = f => v => { const x = v.replace(/\D/g, "").slice(0, 3); f(x); return x; };
  return html`<${Dialog} title="Set reminder time" onClose=${close} actions=${html`<${TBtn} c="muted" onClick=${close}>Cancel<//><${TBtn} onClick=${() => { const t = Number(h) * 60 + Number(n); if (t < 15) setE("Minimum reminder interval is 15 minutes"); else { setPrefs({ reminderMins: t }); close(); } }}>Save<//>`}><p>Choose how often to receive pending work reminders (minimum 15 minutes).</p><div class="two"><${Input} v=${h} set=${num(setH)} ph="Hours" mode="numeric"/><${Input} v=${n} set=${num(setN)} ph="Minutes" mode="numeric"/></div><${Err}>${err}<//><//>`;
}
export function Privacy({ page, logout }) {
  const [msg, setM] = useState(""), [perm, setPerm] = useState(canNotify()), p = prefs(), base = [15, 30, 60, 120, 180, 300, 480, 720, 1440], opts = base.includes(p.reminderMins) ? base : [...base, p.reminderMins], email = R.user()?.email;
  return html`<div class="page"><${Header} title="Privacy & Security" onBack=${() => nav.pop(page)}/><${Card}><small>Account</small><b class="el">${email}</b><span class="ok">✓ Google sign-in   ✓ Password   ✓ Email OTP</span><//>
    <${MenuRow} n="lock" title="Change password" sub="We'll email you a reset link" onClick=${async () => { try { await R.resetPassword(email); setM(`Reset link sent to ${email}`); } catch (e) { setM(R.friendly(e)); } }}/>${msg && html`<small style="color:var(--light)">${msg}</small>`}
    <${Card}><div class="line"><${Icon} n="bellRing" c=${`var(--${!p.reminder ? "muted" : perm === "yes" ? "green" : "amber"})`}/><div class="grow"><b>Pending work reminders</b><small>${p.reminder ? `Every ${U.interval(p.reminderMins)} until marked as finished` : "Turned off"}</small></div><${Switch} label="Pending work reminders" on=${p.reminder} set=${v => { setPrefs({ reminder: v }); set({}); }}/></div>
      ${p.reminder && html`${perm === "ask" && html`<${Btn} onClick=${async () => setPerm(await askNotify())}>Allow Notifications<//>`}${perm === "blocked" && html`<small>Notifications are off. Turn them on in iPhone Settings → Notifications → Nottin.</small>`}${perm === "install" && html`<small>Add Nottin to your Home Screen to allow notifications.</small>`}
        <${Field} label="Notify after every"><${Select} key=${p.reminderMins} v=${String(p.reminderMins)} set=${v => { if (v === "c") dlg({ d: TimeDialog }); else { setPrefs({ reminderMins: Number(v) }); set({}); } }} items=${[...opts.map(m => [String(m), U.interval(m)]), ["c", "Custom time…"]]} icon="clock" label="Reminder interval"/><//><small>On iPhone, reminders appear while Nottin is open or when you open it.</small>`}<//>
    <${Card}><div class="line"><${Icon} n="device" c="var(--light)"/><div class="grow"><b>This device</b><small>${R.deviceName}</small></div></div><small>Your account works on one phone at a time. Logging in on a new phone logs this one out automatically.</small><//>
    <${MenuRow} n="logout" title="Log out" sub="Sign out of this phone" onClick=${() => logout()}/></div>`;
}

export const theme = () => cfg().themes.find(t => t.id === prefs().theme) || cfg().themes[0];
const grad = l => `linear-gradient(135deg,${[].concat(l).join(",")})`;
export function Appearance({ page, applyTheme }) {
  return html`<div class="page"><${Header} title="Appearance" onBack=${() => nav.pop(page)}/><${Section} title="Theme"/>${cfg().themes.map(t => { const on = t.id === theme().id, c = t.colors; return html`<button type="button" class=${"theme" + (on ? " on" : "")} aria-pressed=${on} onClick=${() => { setPrefs({ theme: t.id }); applyTheme(); set({}); }}>
      <span class="tp" style=${`background:${grad(c.heroGradient)};border-color:${c.stroke}`}><i style=${`background:${c.liveDot}`}></i><i style=${`background:${grad(c.tileGradient)}`}></i><i style=${`background:${grad(c.cardGradient)};border:1px solid ${c.cardBorder}`}></i><i style=${`background:${grad(c.activeTabGradient)}`}></i></span><span class="grow"><b class="t16">${t.label}</b><small>${t.subtitle}</small></span><${Icon} n=${on ? "checkCircle" : "circle"} c=${on ? "var(--green)" : "var(--muted)"}/></button>`; })}
    <${Card}><div class="line"><${Icon} n="eyeOff" c="var(--light)"/><div class="grow"><b>Hide amounts on Home</b><small>Shows ₹ •••• when someone is looking at your screen</small></div><${Switch} label="Hide amounts on Home" on=${prefs().hide} set=${v => { setPrefs({ hide: v }); set({}); }}/></div><//></div>`;
}

export function Help({ page }) {
  const [g, setG] = useState(0), [f, setF] = useState(-1);
  return html`<div class="page"><${Header} title="Help & Support" onBack=${() => nav.pop(page)}/><${MenuRow} n="chat" title="WhatsApp Support" sub=${cfg().whatsapp} onClick=${wa}/><${MenuRow} n="mail" title="Email us" sub=${cfg().supportEmail} onClick=${() => mail("Nottin help")}/>
    <${Section} title="User Catalogue • How to Use"/>${cfg().guide.map((x, i) => html`<button type="button" class="card acc" aria-expanded=${g === i} onClick=${() => setG(g === i ? -1 : i)}><span class="line"><${Tile} n=${guideIcon(x.icon)} s=${36}/><b class="grow">${x.title}</b><${Icon} n=${g === i ? "up" : "down"} c="var(--muted)"/></span>${g === i && html`<span class="nb">${x.steps}</span>`}</button>`)}
    <${Section} title="FAQ"/>${cfg().faqs.map(([q, a], i) => html`<button type="button" class="card acc" aria-expanded=${f === i} onClick=${() => setF(f === i ? -1 : i)}><b>${q}</b>${f === i && html`<small>${a}</small>`}</button>`)}</div>`;
}

export function About({ page }) {
  const [st, setS] = useState("Tap to check for updates"), [busy, setB] = useState(false), v = cfg().version;
  const check = async () => { if (busy) return; setB(true); setS("Checking…"); try { setS((await checkNow()) ? "New version found. Updating…" : `You are on the latest version (v${sync.cfg.version})`); } catch { setS("Couldn't check right now. Try again later."); } setB(false); };
  return html`<div class="page"><${Header} title="About Nottin" onBack=${() => nav.pop(page)}/><div class="empty"><${Logo} s=${104}/><b style="font-size:38px">Nottin</b><small>Version ${v} • iOS</small></div><${Card}><b class="lt">About the App</b><p class="desc mu">${cfg().about}</p><//><${Card}><b class="lt">Founder</b><b class="t16">${cfg().founder}</b><//>
    <${Card}><b class="lt">Contact Info</b><button type="button" class="ci" onClick=${() => mail("About Nottin")}><${Icon} n="mail" c="var(--light)"/><span class="grow"><small>Email</small>${cfg().supportEmail}</span><${Chev}/></button><button type="button" class="ci" onClick=${wa}><${Icon} n="chat" c="var(--green)"/><span class="grow"><small>WhatsApp Support</small>${cfg().whatsapp}</span><${Chev}/></button><//>
    <${MenuRow} n="update" title="Check for Updates" sub=${st} trailing=${"v" + v} onClick=${check}/></div>`;
}

export function Admin({ page }) {
  const owner = R.isOwner(), [t, setT] = useState(0), [pay, setPay] = useState(null), [perr, setPE] = useState(""), [ad, setAd] = useState([]), [ti, setTi] = useState(""), [bo, setBo] = useState(""), [ty, setTy] = useState(0), [ok, setOk] = useState(false), [na, setNa] = useState(""), [err, setE] = useState(""), types = cfg().noticeTypes, main = cfg().adminEmail;
  useEffect(() => R.listenPendingPayments(setPay, e => setPE(R.friendly(e))), []); useEffect(() => (owner ? R.listenAdmins(setAd) : undefined), [owner]);
  if (!isAdmin()) return html`<div class="page"><${Header} title="Admin Panel" onBack=${() => nav.pop(page)}/><small>You don't have admin access.</small></div>`;
  const add = () => { const e = na.trim().toLowerCase(); if (!/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(e)) return setE("Enter a valid email"); if (cfg().owners.some(o => o.toLowerCase() === e)) return setE("Already an owner"); if (ad.some(a => a.email === e)) return setE("Already an admin"); go(R.addAdmin(e)); setNa(""); };
  return html`<div class="page"><${Header} title="Admin Panel" onBack=${() => nav.pop(page)}/><${Chips} fill items=${[`Payments (${pay?.length || 0})`, "Announce", ...(owner ? ["Admins"] : [])]} sel=${t} onSel=${setT}/>
    ${t === 0 && html`<small>Check each transaction ID in your bank / UPI app for ₹${cfg().price} before approving.</small><${Err}>${perr}<//>${!pay && !perr && html`<div class="mid"><i class="spin"></i></div>`}${pay && !pay.length && html`<${Empty} title="No pending payments 🎉" sub="New requests will show up here"/>`}
      ${pay?.map(p => html`<${Card} key=${p.uid}><b class="t16">${p.name || "No name"}</b><small>${p.email}</small><b class="lt">UTR: ${p.utr}</b>${p.at > 0 && html`<small>Submitted ${U.fmtDateTime(p.at)}</small>`}<div class="two"><button type="button" class="btn grn" onClick=${() => go(R.approvePayment(p.uid))}>Approve</button><button type="button" class="btn ghost" style="color:var(--red)" onClick=${() => dlg({ d: Confirm, title: "Reject payment?", text: `${p.email} will be asked to check the ID and submit again.`, ok: "Reject", onOk: () => { close(); go(R.rejectPayment(p.uid)); } })}>Reject</button></div><//>`)}`}
    ${t === 1 && html`<${Card}><b>Post to all users</b><${Field} label="Type"><${Chips} pill items=${types.map(x => x[1])} sel=${ty} onSel=${setTy}/><//><${Field} label="Title" req><${Input} v=${ti} set=${v => { setTi(v); setOk(false); }} ph="e.g. New Update Available"/><//><${Field} label="Message" req><${Area} v=${bo} set=${v => { setBo(v); setOk(false); }} ph="Write the announcement…"/><//><${Btn} disabled=${!ti.trim() || !bo.trim()} onClick=${() => { go(R.postNotice(ti, bo, types[ty][0]).then(() => setOk(true))); setTi(""); setBo(""); }}>Post announcement<//>${ok && html`<span class="ok">✓ Posted</span>`}<//>
      <${Section} title=${`Posted (${S.notices.length})`}/>${S.notices.map(n => html`<${Row} key=${n.id}><${Tile} n=${noticeIcon(n.type)} round/><div class="grow"><b class="wrap">${n.title}</b><small class="xs">${U.fmtDateTime(n.createdAt)}</small></div><${IconBtn} n="trash" label="Delete" c="var(--muted)" onClick=${() => go(R.deleteNotice(n.id))}/><//>`)}`}
    ${t === 2 && owner && html`<${Card}><b>Add an admin</b><small>They can approve payments and post announcements, and don't need to pay.</small><${Input} v=${na} set=${v => { setNa(v); setE(""); }} ph="Their Gmail address" type="email" mode="email"/><${Btn} disabled=${!na.trim()} onClick=${add}>Add admin<//><${Err}>${err}<//><//><${Section} title=${`Admins (${ad.length + 1})`}/>
      <${Row}><${Letter} name=${main} s=${40}/><div class="grow"><b class="el">${main}</b><small style="color:var(--amber)">Owner</small></div><//>${ad.map(a => html`<${Row} key=${a.email}><${Letter} name=${a.email} s=${40}/><div class="grow"><b class="el">${a.email}</b><small>${a.at ? `Added ${U.fmtDateTime(a.at)}` : "Admin"}</small></div><${IconBtn} n="trash" label="Remove" c="var(--muted)" onClick=${() => dlg({ d: Confirm, title: "Remove admin?", text: `${a.email} will lose admin access.`, ok: "Remove", onOk: () => { close(); go(R.removeAdmin(a.email)); } })}/><//>`)}`}</div>`;
}
