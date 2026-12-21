/*
 * All Firebase work lives here. It mirrors the Android app's Repo.kt and uses the same
 * accounts, database fields and server, so both apps show the same data.
 */
import * as fb from "../vendor/firebase.js";
import config from "../firebase-config.js";
import { cfg } from "./sync.js";

export const configured = !Object.values(config).some(v => String(v).startsWith("PASTE_"));
const SESSION = "nottin_session", OTP_AT = "nottin_otp_at", PROXY = "nottin_auth_here";
const store = {
  get: k => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} },
};
export const isStandalone = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
export const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const deviceName = /iPad/.test(navigator.userAgent) ? "Apple iPad" : isIOS ? "Apple iPhone" : "Web browser";

let auth, db, sameSiteAuth = false;

/** Safari blocks Google login that finishes on another domain. vercel.json serves it from this site; this checks that it works. */
async function hasSameSiteAuth() {
  if (store.get(PROXY) === "1") return true;
  try {
    const c = new AbortController(); setTimeout(() => c.abort(), 5000);
    const r = await fetch("/__/auth/handler", { signal: c.signal });
    const ok = r.ok && /fireauth|handler\.js/.test(await r.text());
    if (ok) store.set(PROXY, "1");
    return ok;
  } catch { return false; }
}

/** Starts Firebase. Returns "in" (logged in), "auth" (finish password/OTP) or "out". */
export async function start() {
  sameSiteAuth = location.protocol === "https:" && await hasSameSiteAuth();
  const app = fb.initializeApp(sameSiteAuth ? { ...config, authDomain: location.host } : config);
  auth = fb.getAuth(app);
  try { db = fb.initializeFirestore(app, { localCache: fb.persistentLocalCache({ tabManager: fb.persistentSingleTabManager({ forceOwnership: true }) }) }); }
  catch { db = fb.initializeFirestore(app, {}); }
  await auth.authStateReady();
  if (!auth.currentUser) await fb.getRedirectResult(auth);   // back from Google's page (throws if Google refused)
  if (!auth.currentUser) return "out";
  // iPhone may restart the app while the user reads the code in Gmail, so carry on where they left off
  return localSession() ? "in" : "auth";
}
export const user = () => auth?.currentUser || null;
export const localSession = () => store.get(SESSION);

// ---------------- SERVER ----------------
async function api(path, body = {}) {
  const token = await user().getIdToken();
  const c = new AbortController(), t = setTimeout(() => c.abort(), 60000);   // free server may need ~30 s to wake up
  let r;
  try {
    r = await fetch(`${cfg.serverUrl}/api/${path}`, {
      method: "POST", signal: c.signal, body: JSON.stringify(body),
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    });
  } catch (e) {
    throw new Error(!navigator.onLine ? "No internet connection." : e.name === "AbortError"
      ? "Server is waking up. Please try again in a few seconds."
      : "Couldn't reach the Nottin server. Please try again in a few seconds.");
  } finally { clearTimeout(t); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Server error (${r.status})`);
  return j;
}
export const wakeServer = () => fetch(cfg.serverUrl + "/health", { mode: "no-cors" }).catch(() => {});

// ---------------- LOGIN ----------------
export async function signInWithGoogle() {
  const p = new fb.GoogleAuthProvider();
  p.setCustomParameters({ prompt: "select_account" });
  if (isStandalone && isIOS && sameSiteAuth) { await fb.signInWithRedirect(auth, p); return false; }
  try { await fb.signInWithPopup(auth, p); }
  catch (e) {
    if (!sameSiteAuth || !["auth/popup-blocked", "auth/operation-not-supported-in-this-environment"].includes(e.code)) throw e;
    await fb.signInWithRedirect(auth, p); return false;
  }
  return true;
}
export const signInWithEmail = (e, p) => fb.signInWithEmailAndPassword(auth, e, p);
export const resetPassword = e => fb.sendPasswordResetEmail(auth, e);
export const needsPassword = () => !user()?.providerData.some(p => p.providerId === "password");
export async function linkPassword(pw) {
  if (needsPassword()) await fb.linkWithCredential(user(), fb.EmailAuthProvider.credential(user().email, pw));
}
export async function sendEmailOtp() { await api("sendEmailOtp"); store.set(OTP_AT, `${user().uid}:${Date.now()}`); }
/** Seconds since the last code was sent to this account (a code lasts 10 minutes). */
export function otpAge() {
  const [uid, at] = (store.get(OTP_AT) || "").split(":");
  return uid && uid === user()?.uid ? (Date.now() - at) / 1000 : Infinity;
}
export async function verifyEmailOtp(code) {
  const id = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join("");
  await api("verifyEmailOtp", { code, sessionId: id, device: deviceName });
  store.set(SESSION, id); store.set(OTP_AT, null);
}
export async function signOut() {
  store.set(SESSION, null); store.set(OTP_AT, null);
  await fb.signOut(auth).catch(() => {});
}

// ---------------- USER + PAYMENT ----------------
const userRef = () => fb.doc(db, "users", user().uid);
export const listenUser = (cb, err) => fb.onSnapshot(userRef(), { includeMetadataChanges: true }, s => {
  const d = s.data() || {};
  cb({ activeSession: d.activeSession, paid: d.paid === true, status: d.paymentStatus, utr: d.paymentUtr, fromServer: !s.metadata.fromCache });
}, err);
export const submitPaymentRef = utr =>
  fb.setDoc(userRef(), { paymentUtr: utr, paymentStatus: "pending", paymentSubmittedAt: Date.now() }, { merge: true });
export const upiQuery = () =>
  `pa=${cfg.upiId}&pn=${encodeURIComponent(cfg.upiName)}&am=${cfg.price}.00&cu=INR&tn=${encodeURIComponent("Nottin lifetime access")}`;

// ---------------- ADMIN ----------------
export const isOwner = () => cfg.owners.some(e => e.toLowerCase() === (user()?.email || "").toLowerCase());
const quiet = () => {};
export const listenAdminStatus = cb => fb.onSnapshot(fb.doc(db, "admins", (user().email || "none").toLowerCase()), s => cb(s.exists()), () => cb(false));
export const listenAdmins = cb => fb.onSnapshot(fb.collection(db, "admins"), s =>
  cb(s.docs.map(d => ({ email: d.id, at: d.data().addedAt || 0 })).sort((a, b) => a.at - b.at)), quiet);
export const addAdmin = e => fb.setDoc(fb.doc(db, "admins", e), { email: e, addedAt: Date.now(), addedBy: user().email || "" });
export const removeAdmin = e => fb.deleteDoc(fb.doc(db, "admins", e));
export const listenPendingPayments = (cb, err) => fb.onSnapshot(fb.query(fb.collection(db, "users"), fb.where("paymentStatus", "==", "pending")), s =>
  cb(s.docs.map(d => { const x = d.data(); return { uid: d.id, name: x.name || "", email: x.email || "", utr: x.paymentUtr || "", at: x.paymentSubmittedAt || 0 }; })
    .sort((a, b) => a.at - b.at)), err);
export const approvePayment = uid => fb.updateDoc(fb.doc(db, "users", uid), { paid: true, paymentStatus: "approved", paidAt: fb.serverTimestamp() });
export const rejectPayment = uid => fb.updateDoc(fb.doc(db, "users", uid), { paymentStatus: "rejected" });

// ---------------- CLIENTS, WORKS, EXPENSES (saved offline first, synced later) ----------------
const col = n => fb.collection(userRef(), n);
const at = (n, id) => fb.doc(col(n), id);
export const newId = () => fb.doc(fb.collection(db, "ids")).id;
const num = v => (typeof v === "number" && isFinite(v) ? v : 0);

export const received = w => w.payments.reduce((s, p) => s + p.amount, 0);
export const pending = w => Math.max(0, w.amount - received(w));

const listen = (name, map, sort, cb, err) => fb.onSnapshot(col(name), s => cb(s.docs.map(d => map(d.id, d.data())).sort(sort)), err);
export const listenClients = (cb, err) => listen("clients", (id, d) => ({ id, name: d.name || "", phone: d.phone || "", createdAt: num(d.createdAt) }),
  (a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()), cb, err);
export const listenWorks = (cb, err) => listen("works", (id, d) => ({
  id, clientId: d.clientId || "", clientName: d.clientName || "", title: d.title || "Work", category: d.category || "Other",
  amount: num(d.amount), payments: (Array.isArray(d.payments) ? d.payments : []).filter(Boolean).map(p => ({ amount: num(p.amount), at: num(p.at) })),
  finished: d.finished === true, description: d.description || "", dueDate: num(d.dueDate) || null,
  createdAt: num(d.createdAt ?? d.created_at), completedAt: num(d.completedAt ?? d.completed_at) || null,
}), (a, b) => b.createdAt - a.createdAt, cb, err);
export const listenExpenses = (cb, err) => listen("expenses", (id, d) => ({
  id, category: d.category || "Other", amount: num(d.amount), description: d.description || "", date: num(d.date),
}), (a, b) => b.date - a.date, cb, err);

const clientMap = c => ({ name: c.name.trim(), phone: (c.phone || "").trim(), createdAt: c.createdAt });
const workMap = w => ({
  clientId: w.clientId, clientName: w.clientName, title: w.title, category: w.category, amount: w.amount, payments: w.payments,
  finished: w.finished, description: w.description, dueDate: w.dueDate ?? null, createdAt: w.createdAt, completedAt: w.completedAt ?? null, updatedAt: Date.now(),
});
const expenseMap = e => ({ category: e.category, amount: e.amount, description: e.description.trim(), date: e.date });

export const saveClient = c => fb.setDoc(at("clients", c.id), clientMap(c));
export const saveWork = w => fb.setDoc(at("works", w.id), workMap(w));
export const saveExpense = e => fb.setDoc(at("expenses", e.id), expenseMap(e));
export const deleteWork = id => fb.deleteDoc(at("works", id));
export const deleteExpense = id => fb.deleteDoc(at("expenses", id));
/** Deletes the client and all their works. */
export async function deleteClient(id) {
  const works = fb.getDocs(fb.query(col("works"), fb.where("clientId", "==", id)));
  fb.deleteDoc(at("clients", id));
  (await works).docs.forEach(d => fb.deleteDoc(d.ref));
}

// ---------------- NOTIFICATIONS ----------------
export const listenNotices = cb => fb.onSnapshot(fb.query(fb.collection(db, "notifications"), fb.orderBy("createdAt", "desc"), fb.limit(50)), s =>
  cb(s.docs.map(d => { const x = d.data(); return { id: d.id, title: x.title || "", body: x.body || "", type: x.type || "general", createdAt: num(x.createdAt) }; })), quiet);
export const postNotice = (title, body, type) => fb.addDoc(fb.collection(db, "notifications"), { title: title.trim(), body: body.trim(), type, createdAt: Date.now() });
export const deleteNotice = id => fb.deleteDoc(fb.doc(db, "notifications", id));

// ---------------- OLD IPHONE DATA (saved only on the phone by the previous version) ----------------
const OLD = "nottin_safari_v1";
export function oldData() {
  try {
    const o = JSON.parse(store.get(OLD));
    const n = { works: o.works || [], clients: o.clients || [], expenses: o.expenses || [] };
    return n.works.length + n.clients.length + n.expenses.length ? n : null;
  } catch { return null; }
}
/** Copies it into the account. Fixed ids make it safe to run twice. The old copy stays on the phone. */
export async function importOld(clients) {
  const o = oldData(), now = Date.now(), jobs = [], byName = new Map(clients.map(c => [c.name.trim().toLowerCase(), c]));
  if (!o) return 0;
  const clientFor = (name, phone = "") => {
    const n = String(name || "Client").trim() || "Client", k = n.toLowerCase();
    if (!byName.has(k)) {
      const c = { id: "ios-c-" + Array.from(k, x => x.codePointAt(0).toString(36)).join("-").slice(0, 200), name: n, phone, createdAt: now };
      byName.set(k, c); jobs.push(["clients", c.id, clientMap(c)]);
    }
    return byName.get(k);
  };
  o.clients.forEach(c => clientFor(c.name, String(c.contact || "")));
  o.works.forEach((w, i) => {
    const c = clientFor(w.client), made = Number(w.id) || now, amount = Number(w.total) || 0, got = Number(w.received) || 0;
    const done = amount > 0 && got >= amount, due = Date.parse(w.due);
    jobs.push(["works", `ios-w-${w.id || i}`, workMap({
      clientId: c.id, clientName: c.name, title: w.title || "Work", category: "Other", amount: Math.max(amount, got),
      payments: got > 0 ? [{ amount: got, at: made }] : [], finished: done, description: "", dueDate: due || null, createdAt: made, completedAt: done ? made : null,
    })]);
  });
  o.expenses.forEach((e, i) => {
    const d = Date.parse(`${e.date} ${new Date().getFullYear()}`) || now;
    jobs.push(["expenses", `ios-e-${o.expenses.length - i}`, expenseMap({
      category: cfg.expenseCategories.includes(e.category) ? e.category : e.category === "Software" ? "Software / Tools" : "Other",
      amount: Number(e.amount) || 0, description: e.title || "", date: Math.min(d, now),
    })]);
  });
  for (let i = 0; i < jobs.length; i += 400) {
    const b = fb.writeBatch(db);
    jobs.slice(i, i + 400).forEach(([n, id, d]) => b.set(at(n, id), d));
    await b.commit();
  }
  return jobs.length;
}

export function friendly(e) {
  const m = {
    "auth/popup-closed-by-user": "Sign-in cancelled", "auth/cancelled-popup-request": "Sign-in cancelled", "auth/user-cancelled": "Sign-in cancelled",
    "auth/popup-blocked": "Safari blocked the Google window. Tap the button again and choose Allow.",
    "auth/unauthorized-domain": "This website isn't allowed in Firebase yet. Add it under Authentication → Settings → Authorized domains.",
    "auth/email-already-in-use": "This email is already used by another account.", "auth/credential-already-in-use": "This email is already used by another account.",
    "auth/invalid-credential": "Wrong email or password. Please check and try again.", "auth/wrong-password": "Wrong email or password. Please check and try again.",
    "auth/user-not-found": "Wrong email or password. Please check and try again.", "auth/invalid-email": "Enter a valid email",
    "auth/too-many-requests": "Too many attempts. Please wait a little and try again.", "auth/network-request-failed": "No internet connection.",
    "permission-denied": "You don't have access to this. Check that the Firestore rules are published.", unavailable: "No internet connection.",
  };
  return m[e?.code] || e?.message || "Something went wrong";
}
