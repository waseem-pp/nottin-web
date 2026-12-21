// Login, sign up, password, email code and payment (same as AuthScreens.kt and PaymentScreen.kt)
import { useState, useEffect } from "../vendor/preact.js";
import QR from "../vendor/qrcode.js";
import { html, Icon, Logo, Btn, Err, Input, Card, IconBtn, TBtn } from "./ui.js";
import * as R from "./repo.js";
import { cfg } from "./sync.js";
import { S, set, toast } from "./state.js";
import { shareFile } from "./pdf.js";

/** Runs an action with loading and error state. */
export function useAction() {
  const [st, up] = useState({ busy: false, err: "" });
  return [st, async f => { up({ busy: true, err: "" }); try { await f(); up({ busy: false, err: "" }); } catch (e) { console.error(e); up({ busy: false, err: R.friendly(e) }); } }, err => up({ busy: false, err })];
}
export const afterAuth = () => set({ route: R.needsPassword() ? "setup" : "otp" });
const google = async () => { if (await R.signInWithGoogle()) afterAuth(); };

const Brand = () => html`<div class="brand"><${Logo} s=${72}/><i></i><div><b>Nottin</b><small>WORK & PAYMENT TRACKER</small></div></div>`;
const Title = ({ t, s }) => html`<h1 class="big">${t}</h1><p class="sub">${s}</p>`;
const Google = ({ text, run, busy }) => html`<button type="button" class="google" disabled=${busy} onClick=${() => run(google)}><svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M45 24.5c0-1.600-.1-2.800-.4-4H24v7.500h12c-.2 2-1.600 5-4.500 7l6.800 5.300C42.500 36.500 45 31 45 24.500z"/><path fill="#34A853" d="M24 46c5.900 0 10.900-1.900 14.500-5.300l-6.900-5.300c-1.900 1.300-4.300 2.200-7.600 2.200-5.800 0-10.700-3.800-12.400-9.100l-7.200 5.500C8 41.200 15.400 46 24 46z"/><path fill="#FBBC05" d="M11.600 28.500a13.600 13.600 0 0 1 0-8.900l-7.200-5.600a22 22 0 0 0 0 20z"/><path fill="#EA4335" d="M24 10.400c4.100 0 6.900 1.800 8.500 3.300l6.200-6C34.900 4.200 29.900 2 24 2 15.400 2 8 6.900 4.400 14l7.200 5.600C13.300 14.200 18.200 10.400 24 10.400z"/></svg>${text}</button>`;

function InstallCard() {
  if (R.isStandalone || !R.isIOS) return null;
  const inApp = /CriOS|FxiOS|EdgiOS|Instagram|FBAN|FBAV|WhatsApp/i.test(navigator.userAgent) || !/Safari/i.test(navigator.userAgent);
  return html`<${Card} cls="install"><b>${inApp ? "Open this page in Safari first" : "Add Nottin to your Home Screen first"}</b>
    <small>${inApp ? "Then you can add Nottin to your Home Screen." : html`In Safari, tap <b>Share</b>, then <b>Add to Home Screen</b>. Open Nottin from the new icon and log in there. The icon keeps its own login.`}</small>
    ${inApp && html`<a class="btn ghost" href=${"x-safari-" + location.href}>Open in Safari</a>`}<//>`;
}

export function Login() {
  const [email, setE] = useState(""), [pw, setP] = useState(""), [st, run, fail] = useAction();
  return html`<main class="auth"><${Brand}/><${InstallCard}/><${Title} t="Welcome back" s="Log in to manage your work & payments"/>
    <${Google} text="Continue with Google" run=${run} busy=${st.busy}/><div class="or"><span>or</span></div>
    <form onSubmit=${e => { e.preventDefault(); if (!email.includes("@")) fail("Enter a valid email"); else if (pw.length < 8) fail("Password must be at least 8 characters"); else run(async () => { await R.signInWithEmail(email.trim(), pw); afterAuth(); }); }}>
      <${Input} v=${email} set=${setE} ph="Email" type="email" mode="email" icon="mail" auto="username"/>
      <${Input} v=${pw} set=${setP} ph="Password" type="password" icon="lock" auto="current-password"/>
      <div class="right"><${TBtn} onClick=${() => (email.includes("@") ? run(async () => { await R.resetPassword(email.trim()); toast(`Password reset link sent to ${email.trim()}`); }) : fail("Enter your email first"))}>Forgot password?<//></div>
      <${Btn} type="submit" busy=${st.busy}>Log in<//></form><${Err}>${st.err}<//>
    <p class="switch">New to Nottin? <button type="button" onClick=${() => set({ route: "signup" })}>Create account</button></p></main>`;
}

export function Signup() {
  const [st, run] = useAction();
  const steps = ["Sign up with your Google account", "Set a password (8+ characters)", "Verify with an OTP sent to your Gmail", `Pay ₹${cfg.price} once by UPI — lifetime access`];
  return html`<main class="auth"><${Brand}/><${InstallCard}/><${Title} t="Create your account" s="Never lose track of a payment again"/>
    <${Card}><ol class="steps">${steps.map(s => html`<li>${s}</li>`)}</ol><//><${Google} text="Sign up with Google" run=${run} busy=${st.busy}/><${Err}>${st.err}<//>
    <p class="switch">Already have an account? <button type="button" onClick=${() => set({ route: "login" })}>Log in</button></p></main>`;
}

export function Setup({ logout }) {
  const [a, setA] = useState(""), [b, setB] = useState(""), [st, run, fail] = useAction(), ok = a.length >= 8;
  return html`<main class="auth"><div class="bk"><${IconBtn} n="back" label="Back" onClick=${() => logout()}/></div><${Logo} s=${72}/><${Title} t="Create a password" s=${R.user()?.email}/>
    <form onSubmit=${e => { e.preventDefault(); if (!ok) fail("Password must be at least 8 characters"); else if (a !== b) fail("Passwords don't match"); else run(async () => { await R.linkPassword(a); set({ route: "otp" }); }); }}>
      <${Input} v=${a} set=${setA} ph="Password (min 8 characters)" type="password" icon="lock" auto="new-password"/><${Input} v=${b} set=${setB} ph="Repeat password" type="password" icon="lock" auto="new-password"/>
      <p class="hint" style=${ok && (!b || a === b) ? "color:var(--green)" : ""}>${ok ? "✓" : "•"} At least 8 characters${b ? (a === b ? "   ✓ Passwords match" : "   ✗ Passwords don't match") : ""}</p>
      <${Btn} type="submit" busy=${st.busy}>Continue<//></form><${Err}>${st.err}<//></main>`;
}

export function Otp({ logout, verified }) {
  const age = R.otpAge();
  const [code, setC] = useState(""), [sent, setSent] = useState(age < 600), [sec, setSec] = useState(Math.max(0, Math.ceil(30 - age))), [st, run] = useAction();
  const send = () => run(async () => { await R.sendEmailOtp(); setSent(true); setSec(30); });
  useEffect(() => { if (!sent) send(); }, []);
  useEffect(() => { if (sec > 0) { const t = setTimeout(() => setSec(sec - 1), 1000); return () => clearTimeout(t); } }, [sec]);
  return html`<main class="auth"><div class="bk"><${IconBtn} n="back" label="Back" onClick=${() => logout()}/></div><span class="bigic"><${Icon} n="mailCheck" s=${36}/></span>
    <${Title} t="Check your Gmail" s=${sent ? `We sent a 6-digit code to ${R.user()?.email} (check Spam too)` : `Sending a 6-digit code to ${R.user()?.email}. The first one can take about 30 seconds.`}/>
    <form onSubmit=${e => { e.preventDefault(); if (code.length === 6 && sent) run(async () => { await R.verifyEmailOtp(code); verified(); }); }}>
      <${Input} v=${code} set=${v => { const x = v.replace(/\D/g, "").slice(0, 6); setC(x); return x; }} ph="6-digit OTP" mode="numeric" auto="one-time-code"/>
      <${Btn} type="submit" busy=${st.busy} disabled=${code.length !== 6 || !sent}>Verify<//></form><${Err}>${st.err}<//>
    ${sec > 0 ? html`<p class="hint mid">Resend code in ${sec}s</p>` : !st.busy && html`<div class="mid"><${TBtn} onClick=${send}>Resend code<//></div>`}</main>`;
}

function qrCanvas(text, px = 720) {
  const q = QR(0, "M"); q.addData(text); q.make();
  const n = q.getModuleCount(), s = Math.floor(px / (n + 4)), v = document.createElement("canvas"); v.width = v.height = s * (n + 4);
  const c = v.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, v.width, v.height); c.fillStyle = "#000";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) c.fillRect((x + 2) * s, (y + 2) * s, s, s);
  return v;
}

export function Payment({ logout }) {
  const [utr, setU] = useState(""), [again, setA] = useState(false), [copied, setCp] = useState(false), [st, run] = useAction();
  const q = R.upiQuery(), url = qrCanvas("upi://pay?" + q).toDataURL(), { status, utr: old } = S.me;
  const save = () => { const b = atob(url.split(",")[1]); shareFile(new Blob([Uint8Array.from(b, c => c.charCodeAt(0))], { type: "image/png" }), "Nottin-payment-QR.png"); };
  return html`<main class="auth"><${Logo} s=${80}/><h1 class="big mid">Unlock Nottin</h1><p class="sub mid">Pay ₹${cfg.price} once by UPI. Use forever.</p>
    ${status === "pending" && !again ? html`<${Card}><div class="line"><${Icon} n="hourglass" c="var(--amber)"/><b class="t17">Waiting for approval</b></div><p class="lt">Transaction ID: ${old}</p>
      <small>We're checking your payment. The app unlocks automatically once it's approved — you can close it and come back later.</small><//><${TBtn} onClick=${() => setA(true)}>Entered a wrong ID? Submit again<//>`
    : html`${status === "rejected" && html`<${Card}><b style="color:var(--red)">Payment not found</b><small>We couldn't find ₹${cfg.price} with ID ${old}. Check the ID in your UPI app and submit again.</small><//>`}
      <${Card}><b>Step 1 • Pay ₹${cfg.price}</b><img class="qr" src=${url} width="210" height="210" alt="UPI QR code"/><small class="mid">Scan from another phone, or open your UPI app here</small>
        <div class="upi"><a href=${"gpay://upi/pay?" + q}>GPay</a><a href=${"phonepe://pay?" + q}>PhonePe</a><a href=${"paytmmp://pay?" + q}>Paytm</a><a href=${"upi://pay?" + q}>Other</a></div>
        <div class="line"><div class="grow"><small>UPI ID</small><b>${cfg.upiId}</b></div><${TBtn} onClick=${async () => { try { await navigator.clipboard.writeText(cfg.upiId); setCp(true); } catch { toast(cfg.upiId); } }}>${copied ? "Copied" : "Copy"}<//><${TBtn} onClick=${save}>Save QR<//></div>
        <small>If an app doesn't open, save the QR and choose it from the gallery inside your UPI app.</small><//>
      <${Card}><b>Step 2 • Enter the transaction ID</b><small>After paying, copy the 12-digit UPI transaction ID (UTR / Ref no.) from your UPI app.</small>
        <${Input} v=${utr} set=${v => { const x = v.replace(/\D/g, "").slice(0, 12); setU(x); return x; }} ph="12-digit transaction ID" mode="numeric"/>
        <${Btn} busy=${st.busy} disabled=${utr.length !== 12} onClick=${() => run(async () => { await R.submitPaymentRef(utr); setA(false); })}>Submit for approval<//><//>`}
    <${Err}>${st.err}<//><${TBtn} c="muted" onClick=${() => logout()}>Log out<//></main>`;
}
