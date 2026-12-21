/*
 * Invoice and monthly report PDFs: same layout as PdfUtils.kt.
 * Pages are drawn on a canvas, so ₹ and names in any language come out right.
 */
import { cfg } from "./sync.js";
import { received, pending } from "./repo.js";
import { money, fmtDay, fmtDate, sum } from "./util.js";
const W = 595, H = 842, MG = 36, R = W - MG, Z = 2.6;
const purple = "#6D28D9", dark = "#18181B", muted = "#646473", green = "#16A34A", amber = "#D97706", red = "#DC2626", line = "#E1E1E8", box = "#F4F0FF";

function book() {
  const pages = []; let c;
  const b = {
    y: 0,
    page() { const v = document.createElement("canvas"); v.width = W * Z; v.height = H * Z; c = v.getContext("2d"); c.scale(Z, Z); c.fillStyle = "#fff"; c.fillRect(0, 0, W, H); pages.push(v); return pages.length; },
    font(size, bold) { c.font = `${bold ? 700 : 400} ${size}px -apple-system, "Helvetica Neue", Roboto, "Noto Sans", Arial, sans-serif`; },
    t(s, x, y, size, col = dark, bold = false, right = false) { b.font(size, bold); c.fillStyle = col; c.textAlign = right ? "right" : "left"; c.fillText(s, x, y); },
    fit(s, size, max) { b.font(size); if (c.measureText(s).width <= max) return s; let a = Array.from(s); while (a.length > 1 && c.measureText(a.join("") + "…").width > max) a.pop(); return a.join("") + "…"; },
    rect(x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); },
    hr(y, a = MG, z = R) { b.rect(a, y, z - a, 1, line); },
    done: () => toPdf(pages),
  };
  return b;
}

/** Wraps the pages in a minimal PDF file (one JPEG per A4 page). */
function toPdf(pages) {
  const parts = [], off = []; let len = 0;
  const add = x => { const u = typeof x === "string" ? new TextEncoder().encode(x) : x; parts.push(u); len += u.length; };
  const obj = (n, head, data) => { off[n] = len; add(`${n} 0 obj\n${head}`); if (data) { add("\nstream\n"); add(data); add("\nendstream"); } add("\nendobj\n"); };
  add("%PDF-1.4\n");
  obj(1, "<</Type/Catalog/Pages 2 0 R>>");
  obj(2, `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${3 + i * 3} 0 R`).join(" ")}]>>`);
  pages.forEach((p, i) => {
    const n = 3 + i * 3, jpg = Uint8Array.from(atob(p.toDataURL("image/jpeg", 0.93).split(",")[1]), x => x.charCodeAt(0));
    const s = `q ${W} 0 0 ${H} 0 0 cm /I Do Q`;
    obj(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</XObject<</I ${n + 2} 0 R>>>>/Contents ${n + 1} 0 R>>`);
    obj(n + 1, `<</Length ${s.length}>>`, s);
    obj(n + 2, `<</Type/XObject/Subtype/Image/Width ${p.width}/Height ${p.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>`, jpg);
    p.width = 0;   // free memory on iPhone
  });
  const x = len, n = off.length;
  add(`xref\n0 ${n}\n0000000000 65535 f \n${off.slice(1).map(o => String(o).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<</Size ${n}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(parts, { type: "application/pdf" });
}

function tableHead(b, second, x2) {
  b.rect(MG, b.y, R - MG, 24, box);
  const y = b.y + 16, h = (s, x, r) => b.t(s, x, y, 9.5, purple, true, r);
  h("#", MG + 6); h(second, MG + x2); h("Status", MG + 235); h("Amount", MG + 365, true); h("Received", MG + 445, true); h("Pending", R - 6, true);
  b.y += 30;
}
function amounts(b, w) {
  const y = b.y + 12, a = w.amount > 0, p = pending(w);
  b.t(a ? money(w.amount) : "TBD", MG + 365, y, 10, a ? dark : muted, false, true);
  b.t(money(received(w)), MG + 445, y, 10, green, false, true);
  b.t(a ? money(p) : "TBD", R - 6, y, 10, p > 0 ? amber : muted, p > 0, true);
}

export function clientInvoice(client, works, name, email) {
  const list = works.filter(w => w.finished), b = book(), now = Date.now(), d = new Date();
  const no = `INV-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}-${client.id.replace(/^ios-c-/, "").slice(0, 4).toUpperCase()}`;
  b.page(); b.rect(0, 0, W, 14, purple); b.y = 48;
  b.t("NOTTIN", MG, 48, 22, purple, true); b.t("INVOICE", R, 48, 22, dark, true, true);
  b.t(name || "Nottin Freelance", MG, 66, 11, dark, true); b.t(`Invoice #: ${no}`, R, 66, 10, muted, false, true);
  b.t(email || cfg.supportEmail, MG, 81, 10, muted); b.t(`Issued Date: ${fmtDay(now)}`, R, 81, 10, dark, true, true);
  b.t(`Phone / WhatsApp: ${cfg.whatsapp}`, MG, 95, 10, muted);
  b.hr(113); b.t("BILL TO", MG, 133, 9, muted, true); b.t(client.name, MG, 149, 14, dark, true); b.y = 149;
  if (client.phone) { b.y += 15; b.t(`Phone: ${client.phone}`, MG, b.y, 10, muted); }
  b.y += 22; tableHead(b, "Work / Category", 28);
  list.forEach((w, i) => {
    if (b.y > H - 130) { const n = b.page(); b.rect(0, 0, W, 8, purple); b.t(`${no} (continued - page ${n})`, MG, 40, 10, muted); b.y = 56; tableHead(b, "Work / Category", 28); }
    const p = pending(w), st = w.amount <= 0 ? "Amount TBD" : p > 0 ? "Cash Due" : "Done & Paid";
    b.t(`${i + 1}`, MG + 6, b.y + 12, 10);
    b.t(b.fit(`${w.title} (${w.category})`, 10, 198), MG + 28, b.y + 12, 10);
    b.t(w.completedAt ? fmtDay(w.completedAt) : "—", MG + 28, b.y + 24, 8.5, muted);
    b.t(st, MG + 235, b.y + 12, 9, p > 0 || w.amount <= 0 ? amber : green, true);
    amounts(b, w); b.y += 32; b.hr(b.y); b.y += 6;
  });
  b.y += 14; if (b.y > H - 120) { b.page(); b.y = 48; }
  const L = R - 230, y = b.y, pen = sum(list, pending);
  b.rect(L, y, 230, 82, box);
  b.t("Total Amount", L + 12, y + 22, 10.5, muted); b.t(money(sum(list, w => w.amount)), R - 12, y + 22, 11, dark, true, true);
  b.t("Total Received", L + 12, y + 44, 10.5, muted); b.t(money(sum(list, received)), R - 12, y + 44, 11, green, true, true);
  b.t("Balance Pending", L + 12, y + 68, 12, purple, true); b.t(money(pen), R - 12, y + 68, 13, pen > 0 ? amber : green, true, true);
  b.t("Generated via Nottin • Thank you for your business!", MG, H - 28, 9.5, muted);
  return b.done();
}

export function monthlyReport({ label, works, earned, spent, expenses, clientName, name, email }) {
  const b = book(), profit = earned - spent, amt = sum(works, w => w.amount), pen = sum(works, pending), pc = profit >= 0 ? green : red;
  const next = () => { const n = b.page(); b.rect(0, 0, W, 8, purple); b.t(`Monthly Report • ${label} (page ${n})`, MG, 40, 10, muted); b.y = 56; };
  b.page(); b.rect(0, 0, W, 14, purple);
  b.t("NOTTIN • MONTHLY REPORT", MG, 48, 18, purple, true); b.t(label, R, 48, 16, dark, true, true);
  b.t(name || email, MG, 66, 10.5, dark, true); b.t(`Present Date: ${fmtDay(Date.now())}`, R, 66, 10, dark, true, true);
  b.t(email, MG, 80, 10, muted); let y = 96;
  b.rect(MG, y, R - MG, 114, box);
  [["Total Works Amount", amt, purple], ["Received (Month)", earned, green], ["Work Pending", pen, amber]].forEach(([l, v, c], i) => {
    const x = MG + ((R - MG) / 3) * i + 12; b.t(l, x, y + 20, 8.5, muted, true); b.t(money(v), x, y + 42, 13, c, true);
  });
  b.hr(y + 56, MG + 12, R - 12);
  const x2 = MG + (R - MG) / 2 + 12;
  b.t(`Total Expenses (${label})`, MG + 12, y + 76, 8.5, muted, true); b.t(money(spent), MG + 12, y + 99, 14, red, true);
  b.t("Net Profit (Received − Expenses)", x2, y + 76, 8.5, muted, true); b.t(money(profit), x2, y + 99, 14, pc, true);
  b.y = y + 130; tableHead(b, "Work & Client", 26);
  if (!works.length) { b.t(`No works created in ${label}.`, MG + 6, b.y + 14, 11, muted); b.y += 38; }
  works.forEach((w, i) => {
    if (b.y > H - 120) { next(); tableHead(b, "Work & Client", 26); }
    const p = pending(w), st = !w.finished ? (p > 0 ? "Work & Cash" : "Work Pending") : w.amount <= 0 ? "Amount TBD" : p > 0 ? "Cash Pending" : "Completed";
    b.t(`${i + 1}`, MG + 6, b.y + 12, 10);
    b.t(b.fit(`${w.title} • ${clientName(w)}`, 10, 198), MG + 26, b.y + 12, 10);
    b.t(`Added: ${w.createdAt ? fmtDay(w.createdAt) : "—"}`, MG + 26, b.y + 24, 8.5, muted);
    b.t(`Finished: ${w.finished && w.completedAt ? fmtDay(w.completedAt) : "—"}`, MG + 26, b.y + 35, 8.5, muted);
    b.t(st, MG + 235, b.y + 12, 9, st === "Completed" ? green : amber, true);
    amounts(b, w); b.y += 42; b.hr(b.y); b.y += 6;
  });
  if (b.y > H - 130) next();
  b.y += 8; b.rect(MG, b.y, R - MG, 30, box); y = b.y + 20;
  b.t(`WORKS TOTAL (${works.length})`, MG + 10, y, 10.5, purple, true);
  b.t(money(amt), MG + 365, y, 10.5, dark, true, true); b.t(money(sum(works, received)), MG + 445, y, 10.5, green, true, true); b.t(money(pen), R - 6, y, 10.5, amber, true, true);
  b.y += 46;
  if (expenses.length) {
    if (b.y > H - 120) next();
    b.t(`EXPENSES (${expenses.length})`, MG, b.y, 11, purple, true); b.y += 10;
    b.rect(MG, b.y, R - MG, 24, box); y = b.y + 16;
    b.t("#", MG + 6, y, 9.5, purple, true); b.t("Category / Description", MG + 26, y, 9.5, purple, true); b.t("Date", MG + 360, y, 9.5, purple, true); b.t("Amount", R - 6, y, 9.5, purple, true, true);
    b.y += 30;
    expenses.forEach((e, i) => {
      if (b.y > H - 90) next();
      b.t(`${i + 1}`, MG + 6, b.y + 12, 10); b.t(b.fit(e.description ? `${e.category} • ${e.description}` : e.category, 10, 320), MG + 26, b.y + 12, 10);
      b.t(fmtDate(e.date), MG + 360, b.y + 12, 9.5, muted); b.t(money(e.amount), R - 6, b.y + 12, 10, red, true, true);
      b.y += 22; b.hr(b.y); b.y += 6;
    });
    b.y += 6;
  }
  if (b.y > H - 96) next();
  y = b.y; b.rect(MG, y, R - MG, 54, box);
  b.t(`Total Expenses: ${money(spent)}`, MG + 12, y + 22, 10.5, red, true); b.t(`Received in ${label}: ${money(earned)}`, MG + 12, y + 42, 10, green, true);
  b.t("NET PROFIT", R - 12, y + 20, 9.5, muted, true, true); b.t(money(profit), R - 12, y + 42, 14, pc, true, true);
  b.t(`Generated via Nottin • ${label} Report`, MG, H - 24, 9.5, muted);
  return b.done();
}

/** Opens the iPhone share sheet (Print, Save to Files, WhatsApp, Mail…). Falls back to a download. */
export async function shareFile(blob, name) {
  const file = new File([blob], name.replace(/[^A-Za-z0-9._-]/g, "_"), { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
