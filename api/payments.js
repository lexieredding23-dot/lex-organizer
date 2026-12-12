// Payment intake: lets an automated helper (for example a daily task that reads bank
// "payment received" emails) drop new customer payments into the organizer's
// Payments tab, so each one gets checked in QuickBooks before late fees post.
//
// POST /api/payments with header "Authorization: Bearer <INTAKE_TOKEN>" and a body like
//   { "payments": [ { "id": "gmail-msg-id", "payer": "Customer LLC", "amount": 104.75,
//                     "date": "2026-10-27", "source": "relay", "account": "SSW Income",
//                     "ref": "free text, e.g. the email subject" } ] }
//
// INTAKE_TOKEN is separate from APP_PASSWORD on purpose: it can only add payments,
// never read or change anything else. Entries are keyed by id, so sending the same
// payment twice does nothing.
import { createHash, timingSafeEqual } from "node:crypto";

export const INBOX_KEY = "organizer:payments-inbox";
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const INTAKE = process.env.INTAKE_TOKEN || "";
const SOURCES = ["relay", "billcom", "portal", "qbpay", "check", "other"];
const MAX = 50;

const sha = (s) => createHash("sha256").update(String(s)).digest();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const str = (v, n) => String(v ?? "").trim().slice(0, n);

async function redis(cmd) {
  const r = await fetch(URL_, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmd),
  });
  if (!r.ok) throw new Error(`Redis ${r.status}`);
  return (await r.json()).result;
}

export function clean(p) {
  if (!p || typeof p !== "object") return null;
  const id = str(p.id, 80).replace(/[^\w.:-]/g, "");
  const payer = str(p.payer, 120);
  const amount = Math.round(Number(p.amount) * 100) / 100;
  const date = str(p.date, 10);
  if (!id || !payer || !(amount > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const source = SOURCES.includes(p.source) ? p.source : "other";
  return { id, payer, amount, date, source, account: str(p.account, 80), invoices: str(p.invoices, 120), ref: str(p.ref, 300), receivedAt: Date.now() };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!URL_ || !TOKEN || !INTAKE) return res.status(503).json({ error: "not_configured" });
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "method" });
  }
  const given = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!timingSafeEqual(sha(given), sha(INTAKE))) {
    await sleep(600);
    return res.status(401).json({ error: "bad_token" });
  }
  let body;
  try {
    body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
  } catch (e) {
    return res.status(400).json({ error: "bad_json" });
  }
  const list = Array.isArray(body.payments) ? body.payments.slice(0, MAX) : [];
  const good = list.map(clean).filter(Boolean);
  if (!good.length) return res.status(400).json({ error: "no_valid_payments", rejected: list.length });
  try {
    let added = 0;
    for (const p of good) added += Number(await redis(["HSETNX", INBOX_KEY, p.id, JSON.stringify(p)])) || 0;
    return res.status(200).json({ added, duplicate: good.length - added, rejected: list.length - good.length });
  } catch (e) {
    return res.status(500).json({ error: "storage_error" });
  }
}
