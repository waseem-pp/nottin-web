/*
 * Nottin for iPhone. Flow (same as AppRoot.kt):
 * Google / email login -> password (first time) -> email OTP -> payment (once) -> Home
 */
import { render, useState, useEffect } from "../vendor/preact.js";
import { html, Icon, Logo, LogoDefs, Card, Tile, Btn } from "./ui.js";
import * as R from "./repo.js";
import * as sync from "./sync.js";
import { S, set, onDraw, nav, toast } from "./state.js";
import { Login, Signup, Setup, Otp, Payment, afterAuth } from "./auth.js";
import * as P from "./screens.js";
import * as M from "./menu.js";
import { startLive, remind, badge } from "./live.js";

let subs = [], dataSubs = [];
const stop = l => { l.forEach(f => f()); l.length = 0; };

export function applyTheme() {
  const c = M.theme().colors, r = document.documentElement.style;
  for (const [k, v] of Object.entries(c)) r.setProperty("--" + k, Array.isArray(v) ? `linear-gradient(${/^(bar|center|active|iconTile)/.test(k) ? 180 : 135}deg,${v.join(",")})` : v);
  document.querySelector('meta[name="theme-color"]').content = c.bg;
}

async function logout(msg) {
  stop(subs); stop(dataSubs); nav.reset();
  set({ route: "login", me: {}, extraAdmin: false, clients: [], works: [], expenses: [], notices: [], loaded: false, error: "" });
  badge(); await R.signOut(); if (typeof msg === "string") toast(msg);
}

/** Payment or Home, depending on "paid" and admin. */
function route() {
  if (!S.me.known) return;
  const ok = S.me.paid || R.isOwner() || S.extraAdmin;
  if (!ok) { if (S.adminKnown && S.route !== "payment") { stop(dataSubs); nav.reset(); set({ route: "payment" }); } }
  else if (S.route === "loading" || S.route === "payment") { set({ route: "home" }); scrollTo(0, 0); openData(); }
}
function openData() {
  if (dataSubs.length) return;
  const bad = e => { console.error(e); set({ error: R.friendly(e) }); };
  dataSubs.push(R.listenClients(l => set({ clients: l, error: "" }), bad), R.listenWorks(l => { set({ works: l, loaded: true }); remind(); }, bad), R.listenExpenses(l => set({ expenses: l }), bad), R.listenNotices(l => set({ notices: l })));
}
function signedIn() {
  stop(subs); set({ route: "loading", me: {}, adminKnown: false });
  subs.push(R.listenUser(m => {
    // newest login wins; an old offline copy is never trusted for this
    if (m.fromServer && m.activeSession && m.activeSession !== R.localSession()) return logout("Your account was opened on another device, so you were logged out here.");
    if (!m.fromServer && !m.paid && !S.me.known && navigator.onLine) return;   // wait for the real answer before showing Payment
    set({ me: { ...m, known: true } }); route();
  }, e => { console.error(e); set({ bootError: R.friendly(e) }); }), R.listenAdminStatus(a => { set({ extraAdmin: a, adminKnown: true }); route(); }));
}

const NoSetup = () => html`<main class="auth"><${Logo} s=${80}/><h1 class="big">One step left</h1><p class="sub">This site isn't connected to your Firebase project yet.</p><${Card}><ol class="steps"><li>Firebase Console → Project settings → Your apps → add a Web app</li><li>Copy the values into firebase-config.js</li><li>Upload the website again</li></ol><//></main>`;
function Loading() {
  const [slow, setSlow] = useState(false); useEffect(() => { const t = setTimeout(() => setSlow(true), 12000); return () => clearTimeout(t); }, []);
  return html`<main class="loading"><${Logo} s=${110}/><div class="lbar"><i></i></div>${(slow || S.bootError) && html`<p>${S.bootError || (navigator.onLine ? "Still loading. Check your internet connection." : "You're offline. Connect to the internet to continue.")}</p><${Btn} ghost onClick=${() => location.reload()}>Try again<//>${R.user() && html`<button type="button" class="tbtn" onClick=${() => { set({ bootError: "" }); logout(); }}>Log out</button>`}`}</main>`;
}

const TABS = [P.Home, P.Expenses, P.Works, P.Clients, P.Insights];
const PAGES = { work: P.WorkDetail, editWork: P.EditWork, client: P.ClientDetail, editExpense: P.EditExpense, menu: M.Menu, notifications: M.Notifications, admin: M.Admin, summary: M.Summary, privacy: M.Privacy, appearance: M.Appearance, help: M.Help, about: M.About };
function Shell() {
  const top = S.stack[S.stack.length - 1], C = top ? PAGES[top.p] : TABS[S.tab], q = f => () => { set({ quick: false }); f(); };
  const T = ({ i, n, l }) => html`<button type="button" class=${!top && S.tab === i ? "on" : ""} aria-label=${l} aria-current=${!top && S.tab === i ? "page" : undefined} onClick=${() => nav.tab(i)}><${Icon} n=${n} s=${23}/></button>`;
  const Q = ({ n, l, f }) => html`<button type="button" onClick=${q(f)}><${Tile} n=${n} s=${36}/>${l}</button>`;
  return html`<div class="wrapq"><main key=${top ? `p${S.stack.length}${top.p}${top.id || ""}` : "t" + S.tab} class="fade"><${C} page=${top} release=${sync.release} logout=${logout} applyTheme=${applyTheme}/></main>
    ${S.quick && html`<div class="qbg" onClick=${() => set({ quick: false })}></div><div class="qm"><${Q} n="briefcase" l="Add Work" f=${() => nav.push({ p: "editWork" })}/><${Q} n="layers" l="All Works" f=${() => nav.tab(2)}/><${Q} n="wallet" l="Add Expense" f=${() => nav.push({ p: "editExpense" })}/><${Q} n="userPlus" l="Add Client" f=${() => P.addClient()}/></div>`}
    <nav class="bnav" aria-label="Main"><${T} i=${0} n="home" l="Home"/><${T} i=${1} n="wallet" l="Expenses"/><button type="button" class=${"plus" + (S.quick ? " open" : "")} aria-label="Quick add" aria-expanded=${S.quick} onClick=${() => set({ quick: !S.quick })}><${Icon} n="plus" s=${28}/></button><${T} i=${3} n="users" l="Clients"/><${T} i=${4} n="chart" l="Insights"/></nav></div>`;
}
function App() {
  const [, tick] = useState(0); useEffect(() => { onDraw(() => tick(n => n + 1)); tick(1); }, []);
  const D = S.dialog, r = { login: Login, signup: Signup, setup: Setup, otp: Otp, payment: Payment, home: Shell, nosetup: NoSetup, loading: Loading }[S.route];
  return html`<${LogoDefs} c=${M.theme().colors}/><${r} logout=${logout} verified=${signedIn}/>${D && html`<${D.d} onClose=${() => set({ dialog: null })} ...${D}/>`}${S.toast && html`<div class="toast" role="status">${S.toast}</div>`}`;
}

applyTheme();
render(html`<${App}/>`, document.getElementById("app"));
startLive(() => { applyTheme(); set({}); });
(async () => {
  if (!R.configured) return set({ route: "nosetup" });
  R.wakeServer();
  try {
    const s = await R.start();
    if (s === "in") signedIn(); else if (s === "auth") afterAuth(); else set({ route: "login" });
  } catch (e) { console.error(e); set({ route: "login" }); toast(R.friendly(e)); }
})();
