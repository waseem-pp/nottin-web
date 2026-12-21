// Home, Works, Clients, Expenses, Insights (same as the Kotlin screens)
import { useState, useEffect } from "../vendor/preact.js";
import { html, Icon, Logo, IconBtn, Header, AddBtn, Section, Card, Row, Chev, Tile, Letter, Avatar, Empty, Btn, Err, Chips, Growth, Stat, Status, Field, Input, Area, Select, DateInput, Dialog, TBtn, Confirm, LineChart, Bars, expenseIcon } from "./ui.js";
import * as R from "./repo.js";
import { cfg } from "./sync.js";
import { S, set, nav, toast } from "./state.js";
import * as U from "./util.js";
import { clientInvoice, monthlyReport, shareFile } from "./pdf.js";
import { prefs, setPrefs } from "./prefs.js";
const { money, received, pending, sum } = { ...U, received: R.received, pending: R.pending };

export const clientOf = id => S.clients.find(c => c.id === id);
export const clientName = w => clientOf(w.clientId)?.name || w.clientName;
const worksOf = id => S.works.filter(w => w.clientId === id);
const isActive = c => worksOf(c.id).some(w => !w.finished || pending(w) > 0);
/** Saves happen on the phone first and sync later; only a refusal is shown. */
export const go = p => { Promise.resolve(p).catch(e => { console.error(e); toast(R.friendly(e)); }); };
const dlg = d => set({ dialog: d }), close = () => set({ dialog: null });
const dec = f => v => { let x = v.replace(/,/g, "").replace(/[^\d.]/g, ""); f(x); return x; };
const toggle = w => go(R.saveWork({ ...w, finished: !w.finished, completedAt: w.finished ? null : Date.now() }));

const Mark = ({ n, bad, off, label }) => html`<span class="mark" role="img" aria-label=${label}><${Icon} n=${n} s=${19}/><i style=${`background:var(--${off ? "muted" : bad ? "primary" : "green"})`}>${bad || off ? "!" : html`<${Icon} n="check" s=${10} c="var(--bg)"/>`}</i></span>`;
export function WorkRow({ w, sub, amount = true, both, page }) {
  const p = pending(w), fin = w.finished && w.completedAt ? U.fmtDay(w.completedAt) : "—", add = w.createdAt ? U.fmtDay(w.createdAt) : "—";
  return html`<${Row} onClick=${() => nav.push({ p: "work", id: w.id })}><${Tile} cat=${w.category} s=${52}/><div class="grow"><b>${w.title}</b><small>${sub}</small>
    ${both ? html`<small class="xs">Added: ${add}</small><small class="xs" style=${fin !== "—" ? "color:var(--green)" : ""}>Finished: ${fin}</small>` : html`<small class="xs">${[w.createdAt && `Added: ${add}`, fin !== "—" && `Finished: ${fin}`].filter(Boolean).join(" • ")}</small>`}
    ${amount && html`<span class="amt" style=${`color:var(--${w.amount <= 0 ? "muted" : p > 0 ? "light" : "green"})`}>${w.amount <= 0 ? "Amount TBD" : p > 0 ? `${money(w.amount)} • ${money(p)} due` : money(w.amount)}</span>`}</div>
    <${Mark} n="clock" bad=${!w.finished} label=${w.finished ? "Work finished" : "Work pending"}/><${Mark} n="wallet" bad=${p > 0} off=${w.amount <= 0} label=${w.amount <= 0 ? "Amount not set" : p > 0 ? "Cash pending" : "Paid"}/><${Chev}/><//>`;
}

// ---------------------------------------------------------------- HOME
export const welcome = () => ({ id: "welcome", type: "thanks", createdAt: prefs().welcomeAt, title: `Welcome to Nottin, ${R.user()?.displayName?.split(" ")[0] || "there"}! 👋`,
  body: "Thanks for joining Nottin! Track your clients, pending works, cash received, expenses, client invoices, and monthly printouts all in one place. Check Help & Support for the user catalogue anytime." });
export const notices = rel => [...S.notices, rel && { id: "rel" + rel.version, type: "update", createdAt: rel.at, title: `What's New in v${rel.version}`, body: rel.notes }, welcome()]
  .filter(Boolean).filter(n => n.createdAt > prefs().cleared).sort((a, b) => b.createdAt - a.createdAt);

function OldData() {
  const [busy, setB] = useState(false), o = !prefs().importDone && R.oldData();
  if (!o) return null;
  return html`<${Card}><div class="line"><${Icon} n="cloud" c="var(--light)"/><b class="grow">Data from the old version</b></div>
    <small>This iPhone has ${o.works.length} works, ${o.clients.length} clients and ${o.expenses.length} expenses that aren't in your account yet.</small>
    <${Btn} busy=${busy} onClick=${async () => { setB(true); try { await R.importOld(S.clients); setPrefs({ importDone: true }); toast("Added to your account"); } catch (e) { toast(R.friendly(e)); } setB(false); }}>Move to my account<//>
    <${TBtn} c="muted" onClick=${() => dlg({ d: Confirm, title: "Skip the old data?", text: "It won't be added to your account, and this message won't show again.", ok: "Skip", onOk: () => { setPrefs({ importDone: true }); close(); } })}>Skip<//><//>`;
}
export function Home({ release }) {
  const u = R.user(), now = Date.now(), d = U.DAY, W = S.works, got = sum(W, received), out = sum(S.expenses, e => e.amount), late = W.filter(U.overdue).length;
  const todo = W.filter(w => !w.finished).slice(0, 5), first = (u?.displayName || "").split(" ")[0], unread = notices(release).filter(n => n.createdAt > prefs().seen).length;
  const HS = ({ n, l, v }) => html`<div><${Icon} n=${n} s=${16} c="var(--light)"/><small>${l}</small><b>${v}</b></div>`;
  return html`<div class="page"><div class="top"><${Logo} s=${40}/><b>Nottin</b><${IconBtn} n="bell" label="Notifications" badge=${unread} onClick=${() => nav.push({ p: "notifications" })}/><button type="button" class="avb" aria-label="User menu" onClick=${() => nav.push({ p: "menu" })}><${Avatar} user=${u} s=${42}/></button></div>
    <div><h1 class="hi">${U.greeting()}${first && `, ${first}`} 👋</h1><small class="t14">Here's your business overview</small></div>
    ${S.error && html`<${Card}><b style="color:var(--red)">Couldn't load your data</b><small>${S.error}</small><//>`}<${OldData}/>
    <section class="hero"><div class="line"><span class="live"><i></i>Live Earnings<${Icon} n="chart" s=${15} c="var(--light)"/></span><span class="grow"></span><${Growth} pct=${U.growth(U.earned(W, now - 30 * d, now + 1), U.earned(W, now - 60 * d, now - 30 * d))}/><button type="button" class="trend" aria-label="Insights" onClick=${() => nav.tab(4)}><${Icon} n="trend"/></button></div>
      <div class="total">${U.shown(got)}</div><${LineChart} vals=${U.series(W, now - 30 * d, now, 15)} h=${92}/>
      <div class="three"><${HS} n="chart" l="Profit" v=${U.shown(got - out)}/><${HS} n="wallet" l="Expenses" v=${U.shown(out)}/><${HS} n="clock" l="Pending" v=${U.shown(sum(W, pending))}/></div></section>
    ${late > 0 && html`<${Row} onClick=${() => nav.tab(2)}><${Tile} n="warning" round s=${40}/><div class="grow"><b style="color:var(--red)">${late} overdue payment${late > 1 ? "s" : ""}</b><small>Due date passed and money still pending</small></div><${Chev}/><//>`}
    <${Section} title="Pending Works" action="View All" onAction=${() => nav.tab(2)}/>
    ${S.loaded && !todo.length && html`<${Empty} title="No pending works" sub=${W.length ? "All works are completed!" : "Tap + below to add your first job"}/>`}
    ${todo.map(w => html`<${WorkRow} key=${w.id} w=${w} sub=${clientName(w)} amount=${false}/>`)}</div>`;
}

// ---------------------------------------------------------------- PDF DIALOGS
const PdfDialog = ({ title, text, name, build }) => html`<${Dialog} title=${title} onClose=${close} actions=${html`<${TBtn} c="muted" onClick=${close}>Cancel<//><${TBtn} c="green" onClick=${() => { try { const b = build(); close(); shareFile(b, name + ".pdf"); } catch (e) { console.error(e); toast("Couldn't make the PDF. Please try again."); } }}>Share / Print PDF<//>`}><p>${text}</p><small>Choose Print, Save to Files, WhatsApp or Mail on the next screen.</small><//>`;
export function printMonth(offset) {
  const a = U.monthStart(offset), b = U.monthStart(offset + 1), label = U.fmtMonth(a), works = S.works.filter(w => w.createdAt >= a && w.createdAt < b), earned = U.earned(S.works, a, b), spent = U.spent(S.expenses, a, b), u = R.user();
  dlg({ d: PdfDialog, title: `Print ${label} Report`, text: `${works.length} works (${money(sum(works, w => w.amount))}) • Expenses ${money(spent)} • Profit ${money(earned - spent)}`, name: `Nottin_Report_${label}`,
    build: () => monthlyReport({ label, works, earned, spent, expenses: S.expenses.filter(e => e.date >= a && e.date < b), clientName, name: u?.displayName || "", email: u?.email || "" }) });
}
function invoice(c) {
  const done = worksOf(c.id).filter(w => w.finished), u = R.user();
  if (!done.length) return dlg({ d: Dialog, title: "No completed works", onClose: close, children: html`<p>Only completed works are included in the invoice. Mark a work for ${c.name} as finished first.</p>`, actions: html`<${TBtn} onClick=${close}>OK<//>` });
  dlg({ d: PdfDialog, title: `Invoice • ${c.name}`, text: `${done.length} completed work${done.length === 1 ? "" : "s"} • Total ${money(sum(done, w => w.amount))} • Pending ${money(sum(done, pending))}`, name: `Invoice_${c.name}`, build: () => clientInvoice(c, done, u?.displayName || "", u?.email || "") });
}

// ---------------------------------------------------------------- WORKS
export function Works() {
  const [f, setF] = useState(0), [q, setQ] = useState(null), [sort, setS] = useState("0"), k = (q || "").trim().toLowerCase();
  let l = S.works.filter(w => !k || w.title.toLowerCase().includes(k) || clientName(w).toLowerCase().includes(k)).filter(w => [true, !w.finished, pending(w) > 0, w.finished][f]);
  if (sort === "1") l = [...l].sort((a, b) => (a.dueDate ?? Infinity) - (b.dueDate ?? Infinity) || 0); if (sort === "2") l = [...l].sort((a, b) => b.amount - a.amount);
  return html`<div class="page"><${Header} title="Works"><${IconBtn} n="print" label="Print monthly works" onClick=${() => printMonth(0)}/><${IconBtn} n="search" label="Search" onClick=${() => setQ(q == null ? "" : null)}/>
      <label class="ibtn"><${Icon} n="sort" s=${22}/><select aria-label="Sort works" value=${sort} onChange=${e => setS(e.target.value)}><option value="0">Newest first</option><option value="1">Due date</option><option value="2">Highest amount</option></select></label><${AddBtn} label="Add work" onClick=${() => nav.push({ p: "editWork" })}/><//>
    ${q != null && html`<${Input} v=${q} set=${setQ} ph="Search work or client" icon="search"/>`}<${Chips} pill items=${["All", "Work Pending", "Cash Pending", "Finished"]} sel=${f} onSel=${setF}/>
    <small>${l.length} work${l.length === 1 ? "" : "s"} • ${l.filter(w => !w.finished).length} work pending • ${money(sum(l, pending))} cash pending</small>
    ${S.loaded && !l.length && html`<${Empty} title=${S.works.length ? "Nothing here" : "No works yet"} sub=${S.works.length ? "Try another filter" : "Tap + to add your first work"}/>`}
    ${l.map(w => html`<${WorkRow} key=${w.id} w=${w} sub=${clientName(w)}/>`)}</div>`;
}

function PayDialog({ id }) {
  const w = S.works.find(x => x.id === id), [v, setV] = useState(""), [err, setE] = useState(""); if (!w) return null; const p = pending(w);
  const save = () => { const n = parseFloat(v); if (!(n > 0)) setE("Enter an amount"); else if (n > p + .001) setE(`More than pending (${money(p)})`); else { go(R.saveWork({ ...w, payments: [...w.payments, { amount: n, at: Date.now() }] })); close(); } };
  return html`<${Dialog} title="Add payment received" onClose=${close} actions=${html`<${TBtn} c="muted" onClick=${close}>Cancel<//><${TBtn} onClick=${save}>Save<//>`}><p>${w.title} • Pending ${money(p)}</p>
    <${Input} v=${v} set=${dec(setV)} ph="Amount received now" mode="decimal" prefix="₹"/><div><button type="button" class="full" onClick=${() => setV(String(p))}>Full pending ${money(p)}</button></div><${Err}>${err}<//><//>`;
}
export function WorkDetail({ page }) {
  const w = S.works.find(x => x.id === page.id); useEffect(() => { if (!w) nav.pop(page); }); if (!w) return null; const p = pending(w), late = U.overdue(w), a = w.amount > 0;
  const Dt = ({ n, c = "muted", t }) => html`<div class="dt" style=${`color:var(--${c})`}><${Icon} n=${n} s=${16}/>${t}</div>`, edit = () => nav.push({ p: "editWork", id: w.id });
  return html`<div class="page"><${Header} title="Work" onBack=${() => nav.pop(page)}><${IconBtn} n="edit" label="Edit" onClick=${edit}/><${IconBtn} n="trash" label="Delete" onClick=${() => dlg({ d: Confirm, title: "Delete work?", text: `“${w.title}” and its payments will be removed.`, ok: "Delete", onOk: () => { close(); go(R.deleteWork(w.id)); nav.pop(page); } })}/><//>
    <${Card}><div class="line"><${Tile} cat=${w.category} s=${64}/><div class="grow"><b class="t20">${w.title}</b><button type="button" class="lnk" onClick=${() => clientOf(w.clientId) && nav.push({ p: "client", id: w.clientId })}>${clientName(w)}</button><small>${w.category}</small></div><${Status} done=${w.finished} onClick=${() => toggle(w)}/></div><//>
    <${Card}><div class="stats"><${Stat} l="Amount" v=${a ? money(w.amount) : "TBD"} c=${a ? "#fff" : "var(--muted)"}/><${Stat} l="Received" v=${money(received(w))} c="var(--green)"/><${Stat} l="Pending" v=${a ? money(p) : "TBD"} c=${`var(--${!a ? "muted" : p > 0 ? "amber" : "green"})`}/></div>
      ${a && html`<div class="bar"><i style=${`width:${Math.min(100, (received(w) / w.amount) * 100)}%;background:var(--green)`}></i></div>`}
      ${w.createdAt > 0 && html`<${Dt} n="calendar" t=${`Added: ${U.fmtDay(w.createdAt)}`}/>`}${w.finished && html`<${Dt} n="checkCircle" c="green" t=${`Finished: ${w.completedAt ? U.fmtDay(w.completedAt) : "—"}`}/>`}${w.dueDate && html`<${Dt} n="clock" c=${late ? "red" : "muted"} t=${(late ? "Overdue • " : "Due ") + U.fmtDate(w.dueDate)}/>`}<//>
    ${w.description && html`<${Card}><small>Description</small><p class="desc">${w.description}</p><//>`}
    <${Card}><b>Payments received</b>${!w.payments.length && html`<small>No payments yet</small>`}${[...w.payments].sort((x, y) => y.at - x.at).map(x => html`<div class="line"><${Icon} n="money" s=${18} c="var(--green)"/><small class="grow">${U.fmtDateTime(x.at)}</small><b style="color:var(--green)">+${money(x.amount)}</b></div>`)}<//>
    ${!a ? html`<${Btn} onClick=${edit}>Set amount<//>` : p > 0 && html`<${Btn} onClick=${() => dlg({ d: PayDialog, id: w.id })}>Add payment received<//>`}<${Btn} ghost onClick=${() => toggle(w)}>${w.finished ? "Mark as pending" : "Mark work as finished"}<//></div>`;
}

export function ClientDialog({ c, done }) {
  const [n, setN] = useState(c?.name || ""), [p, setP] = useState(c?.phone || ""), [err, setE] = useState("");
  const save = () => { if (!n.trim()) return setE("Enter a name"); const x = { id: c?.id || R.newId(), createdAt: c?.createdAt || Date.now(), name: n.trim(), phone: p.trim() }; go(R.saveClient(x)); close(); done?.(x); };
  return html`<${Dialog} title=${c ? "Edit client" : "New client"} onClose=${close} actions=${html`<${TBtn} c="muted" onClick=${close}>Cancel<//><${TBtn} onClick=${save}>Save<//>`}><${Input} v=${n} set=${setN} ph="Company / person name"/><${Input} v=${p} set=${v => { const x = v.replace(/[^\d+]/g, "").slice(0, 13); setP(x); return x; }} ph="Phone (optional)" type="tel" mode="tel"/><${Err}>${err}<//><//>`;
}
export const addClient = done => dlg({ d: ClientDialog, done });

export function EditWork({ page }) {
  const old = page.id && S.works.find(w => w.id === page.id);
  const [v, up] = useState(() => ({ c: old?.clientId || page.client || "", cn: "", t: old?.title || "", cat: old?.category || cfg.workCategories[0], a: U.plain(old?.amount), r: "", due: old?.dueDate || null, d: old?.description || "", fin: old?.finished || false })), [err, setE] = useState("");
  const s = k => x => up(o => ({ ...o, [k]: x })), cats = cfg.workCategories.includes(v.cat) ? cfg.workCategories : [...cfg.workCategories, v.cat];
  const pick = x => (x === "+" ? (up(o => ({ ...o })), addClient(c => up(o => ({ ...o, c: c.id, cn: c.name })))) : s("c")(x));
  const opts = [["", "Select client"], ...S.clients.map(c => [c.id, c.name]), ...(v.c && !clientOf(v.c) ? [[v.c, v.cn || old?.clientName || "Client"]] : []), ["+", "+ New client"]];
  const save = () => {
    const a = v.a === "" ? 0 : Number(v.a), r = Number(v.r || 0), had = old ? received(S.works.find(w => w.id === old.id) || old) : 0;
    if (!v.c) return setE("Select a client"); if (!v.t.trim()) return setE("Enter the work name"); if (!(a >= 0)) return setE("Enter a valid amount"); if (!(r >= 0)) return setE("Enter a valid received amount");
    if (!a && r > 0) return setE("Enter the total amount when recording a payment"); if (a > 0 && r > a) return setE("Received can't be more than the amount"); if (had > a) return setE(`Amount can't be less than already received (${money(had)})`);
    const now = Date.now(), cur = (old && S.works.find(w => w.id === old.id)) || old;
    go(R.saveWork({ ...(cur || { id: R.newId(), payments: r > 0 ? [{ amount: r, at: now }] : [], createdAt: now }), clientId: v.c, clientName: clientOf(v.c)?.name || v.cn || old?.clientName || "", title: v.t.trim(), category: v.cat, amount: a, description: v.d.trim(), dueDate: v.due, finished: v.fin, completedAt: v.fin ? cur?.completedAt || now : null }));
    nav.pop(page);
  };
  return html`<div class="page"><${Header} title=${old ? "Edit Work" : "Add Work"} onBack=${() => nav.pop(page)}/><${Card}>
    <${Field} label="Client" req><${Select} key=${v.c + opts.length} v=${v.c} set=${pick} items=${opts} icon="user" label="Client"/><//><${Field} label="Work Name" req><${Input} v=${v.t} set=${s("t")} ph="e.g. Poster Design"/><//>
    <${Field} label="Category"><${Chips} pill items=${cats} sel=${cats.indexOf(v.cat)} onSel=${i => s("cat")(cats[i])}/><//><${Field} label="Work Status"><${Select} v=${v.fin ? "1" : "0"} set=${x => s("fin")(x === "1")} items=${[["0", "Pending"], ["1", "Finished"]]} icon=${v.fin ? "checkCircle" : "clock"} label="Work status"/><//>
    <${Field} label="Amount (₹)"><${Input} v=${v.a} set=${dec(s("a"))} ph="Optional (set after work if undecided)" label="Amount" mode="decimal" prefix="₹"/><//>${!old && html`<${Field} label="Already received (₹)"><${Input} v=${v.r} set=${dec(s("r"))} ph="0" label="Already received" mode="decimal" prefix="₹"/><//>`}
    <${Field} label="Due date"><${DateInput} v=${v.due} set=${x => s("due")(U.fromInput(x))} ph="Select date (optional)" label="Due date" clear/><//><${Field} label="Description"><${Area} v=${v.d} set=${s("d")} ph="Add details, links, or notes…"/><//><//><${Err}>${err}<//><${Btn} onClick=${save}>✓  Save Work<//></div>`;
}

// ---------------------------------------------------------------- CLIENTS
export function Clients() {
  const [f, setF] = useState(0), [q, setQ] = useState(null), k = (q || "").trim().toLowerCase(), l = S.clients.filter(c => (!k || c.name.toLowerCase().includes(k)) && [true, isActive(c), !isActive(c)][f]);
  return html`<div class="page"><${Header} title="Clients"><${IconBtn} n="search" label="Search" onClick=${() => setQ(q == null ? "" : null)}/><${AddBtn} label="Add client" onClick=${() => addClient()}/><//>${q != null && html`<${Input} v=${q} set=${setQ} ph="Search clients" icon="search"/>`}<${Chips} items=${["All", "Active", "Inactive"]} sel=${f} onSel=${setF}/>
    ${S.loaded && !l.length && html`<${Empty} title=${S.clients.length ? "Nothing here" : "No clients yet"} sub=${S.clients.length ? "Try another filter" : "Tap + to add a company or person"}/>`}
    ${l.map(c => { const on = isActive(c), p = sum(worksOf(c.id), pending); return html`<${Row} key=${c.id} onClick=${() => nav.push({ p: "client", id: c.id })}><${Letter} name=${c.name} s=${46}/><div class="grow"><b class="t16">${c.name}</b><small style=${on ? "color:var(--green)" : ""}>${on ? "Active" : "Inactive"}</small></div>${p > 0 && html`<b class="am">${money(p)}</b>`}<${IconBtn} n="receipt" c="var(--light)" label=${`Invoice for ${c.name}`} onClick=${e => { e.stopPropagation(); invoice(c); }}/><${Chev}/><//>`; })}</div>`;
}
export function ClientDetail({ page }) {
  const c = clientOf(page.id); useEffect(() => { if (!c) nav.pop(page); }); if (!c) return null; const W = worksOf(c.id), on = isActive(c);
  return html`<div class="page"><${Header} title="Client" onBack=${() => nav.pop(page)}><${IconBtn} n="receipt" c="var(--light)" label="Invoice" onClick=${() => invoice(c)}/><${IconBtn} n="edit" label="Edit" onClick=${() => dlg({ d: ClientDialog, c })}/><${IconBtn} n="trash" label="Delete" onClick=${() => dlg({ d: Confirm, title: `Delete ${c.name}?`, text: `All ${W.length} works and payments of this client will be deleted.`, ok: "Delete", onOk: () => { close(); go(R.deleteClient(c.id)); nav.pop(page); } })}/><//>
    <${Card}><div class="line"><${Letter} name=${c.name} s=${60}/><div class="grow"><b class="t20">${c.name}</b><small style=${on ? "color:var(--green)" : ""}>${on ? "Active" : "Inactive"}</small>${c.phone && html`<small>${c.phone}</small>`}</div>${c.phone && html`<a class="ibtn" aria-label="Call" href=${"tel:" + c.phone}><${Icon} n="phone" s=${22} c="var(--light)"/></a>`}</div>
      <div class="stats"><${Stat} l="Total" v=${money(sum(W, w => w.amount))}/><${Stat} l="Received" v=${money(sum(W, received))} c="var(--green)"/><${Stat} l="Pending" v=${money(sum(W, pending))} c="var(--amber)"/></div><//>
    <div class="two"><${Btn} onClick=${() => nav.push({ p: "editWork", client: c.id })}>+  Add work<//><${Btn} ghost onClick=${() => invoice(c)}><${Icon} n="receipt" s=${18}/>Invoice<//></div><${Section} title=${`Works (${W.length})`}/>${!W.length && html`<small>No works yet for this client</small>`}${W.map(w => html`<${WorkRow} key=${w.id} w=${w} sub=${w.category}/>`)}</div>`;
}

// ---------------------------------------------------------------- EXPENSES
export function Expenses() {
  const [q, setQ] = useState(null), [cat, setC] = useState(""), [all, setA] = useState(false), k = (q || "").trim().toLowerCase(), E = S.expenses, m = U.monthStart;
  const l = E.filter(e => (!cat || e.category === cat) && (!k || e.description.toLowerCase().includes(k) || e.category.toLowerCase().includes(k))), tm = U.spent(E, m(0), m(1)), lm = U.spent(E, m(-1), m(0));
  return html`<div class="page"><${Header} title="Expenses"><${IconBtn} n="search" label="Search" onClick=${() => setQ(q == null ? "" : null)}/><label class="ibtn"><${Icon} n="filter" s=${22} c=${cat ? "var(--light)" : "#fff"}/><select aria-label="Filter by category" value=${cat} onChange=${e => setC(e.target.value)}><option value="">All categories</option>${cfg.expenseCategories.map(c => html`<option value=${c}>${c}</option>`)}</select></label><${AddBtn} label="Add expense" onClick=${() => nav.push({ p: "editExpense" })}/><//>
    ${q != null && html`<${Input} v=${q} set=${setQ} ph="Search expenses" icon="search"/>`}
    <section class="hero exp"><div class="grow"><div class="line"><${Tile} n="wallet" s=${44}/><span>Total Expenses</span></div><div class="total sm">${money(sum(E, e => e.amount))}</div><small style="color:var(--light)">This month ${money(tm)}</small></div><div class="rt"><${Growth} pct=${U.growth(tm, lm)} goodUp=${false}/><${Bars} vals=${[-5, -4, -3, -2, -1, 0].map(i => U.spent(E, m(i), m(i + 1)))}/></div></section>
    <${Section} title=${cat || "Recent Expenses"} action=${l.length > 10 && (all ? "Show less" : "View All")} onAction=${() => setA(!all)}/>${S.loaded && !l.length && html`<${Empty} title=${E.length ? "Nothing here" : "No expenses yet"} sub=${E.length ? "Try another search or category" : "Tap + to add Adobe, internet bill, etc."}/>`}
    ${(all ? l : l.slice(0, 10)).map(e => html`<${Row} key=${e.id} onClick=${() => nav.push({ p: "editExpense", id: e.id })}><${Tile} n=${expenseIcon(e.category)} round s=${46}/><div class="grow"><b>${e.description || e.category}</b><small>${U.fmtDate(e.date)}</small></div><b>${money(e.amount)}</b><${Chev}/><//>`)}</div>`;
}
export function EditExpense({ page }) {
  const old = page.id && S.expenses.find(e => e.id === page.id), [v, up] = useState(() => ({ c: old?.category || cfg.expenseCategories[0], a: U.plain(old?.amount), d: old?.description || "", t: old?.date || Date.now() })), [err, setE] = useState(""), s = k => x => up(o => ({ ...o, [k]: x }));
  const cats = cfg.expenseCategories.includes(v.c) ? cfg.expenseCategories : [...cfg.expenseCategories, v.c];
  const save = () => { const a = Number(v.a); if (!(a > 0)) return setE("Enter the amount"); go(R.saveExpense({ id: old?.id || R.newId(), category: v.c, amount: a, description: v.d, date: v.t })); nav.pop(page); };
  return html`<div class="page"><${Header} title=${old ? "Edit Expense" : "Add Expense"} onBack=${() => nav.pop(page)}>${old && html`<${IconBtn} n="trash" label="Delete" onClick=${() => dlg({ d: Confirm, title: "Delete expense?", text: `${money(old.amount)} • ${old.category}`, ok: "Delete", onOk: () => { close(); go(R.deleteExpense(old.id)); nav.pop(page); } })}/>`}<//>
    <${Card}><${Field} label="Category" req><${Select} v=${v.c} set=${s("c")} items=${cats.map(c => [c, c])} icon=${expenseIcon(v.c)} label="Category"/><//><${Field} label="Amount (₹)" req><${Input} v=${v.a} set=${dec(s("a"))} ph="Enter amount" mode="decimal" prefix="₹"/><//><${Field} label="Description"><${Area} v=${v.d} set=${s("d")} ph="e.g. Adobe Creative Cloud"/><//><${Field} label="Date"><${DateInput} v=${v.t} set=${x => x && s("t")(U.fromInput(x))} label="Date"/><//><//><${Err}>${err}<//><${Btn} onClick=${save}>✓  Save Expense<//></div>`;
}

// ---------------------------------------------------------------- INSIGHTS
export function Insights() {
  const [r, setR] = useState(1), days = [7, 30, 90, 365][r], now = Date.now(), a = now - days * U.DAY, W = S.works, got = U.earned(W, a, now + 1), out = U.spent(S.expenses, a, now + 1), g = new Map();
  W.forEach(w => g.set(w.clientId, [...(g.get(w.clientId) || []), w]));
  const top = [...g.values()].map(l => [clientName(l[0]), U.earned(l, a, now + 1)]).filter(x => x[1] > 0).sort((x, y) => y[1] - x[1]).slice(0, 5), added = W.filter(w => w.createdAt >= a);
  const OT = ({ n, l, v, c }) => html`<div class="ot"><${Icon} n=${n} s=${22} c=${c}/><small>${l}</small><b>${v}</b></div>`;
  return html`<div class="page"><${Header} title="Insights"/><${Chips} fill items=${["7D", "30D", "3M", "1Y"]} sel=${r} onSel=${setR}/>
    <${Card}><div class="line"><${Tile} n="chart" s=${52}/><div class="grow"><small>Total Earnings</small><b class="t26">${money(got)}</b></div><${Growth} pct=${U.growth(got, U.earned(W, a - days * U.DAY, a))}/></div><${LineChart} key=${r} vals=${U.series(W, a, now, [7, 15, 13, 12][r])} h=${190} labels=${[0, 1, 2, 3, 4].map(i => U.fmtShort(a + ((now - a) * i) / 4, days === 365))}/><//>
    <${Section} title="Overview"/><div class="g3"><${OT} n="trend" l="Profit" v=${U.moneyShort(got - out)} c="var(--green)"/><${OT} n="receipt" l="Expenses" v=${U.moneyShort(out)} c="var(--light)"/><${OT} n="clock" l="Pending" v=${U.moneyShort(sum(W, pending))} c="var(--amber)"/><${OT} n="layers" l="Works added" v=${added.length}/><${OT} n="checkCircle" l="Finished" v=${added.filter(w => w.finished).length} c="var(--green)"/><${OT} n="users" l="Clients" v=${S.clients.length}/></div>
    <${Section} title="Top clients"/>${!top.length && html`<small>No payments in this period yet</small>`}${top.map(([n, v]) => html`<div class="line"><${Letter} name=${n} s=${36}/><div class="grow"><div class="line"><span class="grow el">${n}</span><b style="color:var(--light)">${money(v)}</b></div><div class="bar"><i style=${`width:${(v / top[0][1]) * 100}%`}></i></div></div></div>`)}</div>`;
}
