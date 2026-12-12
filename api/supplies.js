// Redcot supplies and reorder points, read from the "Supplies & Reorders" tab of the
// Sticker Stock Warehouse Tracker Google Sheet.
// Live mode: set SUPPLIES_CSV_URL to that tab's "Publish to web" CSV link.
// Without it (or if Google can't be reached) the snapshot in _supplies.js is used.
import { createHash, timingSafeEqual } from "node:crypto";
import { SUPPLIES_SNAPSHOT } from "./_supplies.js";

const PASSWORD = process.env.APP_PASSWORD || "";
const CSV_URL = process.env.SUPPLIES_CSV_URL || "";
const sha = (s) => createHash("sha256").update(String(s)).digest();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function parseCsv(text) {
  const rows = [];
  let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

const num = (s) => {
  const m = String(s ?? "").replace(/,/g, "").match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
};
const unit = (s) => (String(s ?? "").replace(/[-\d.,$\s]+/, "").trim() || "");

// Turns sheet rows into supply items. Columns are found by their header names.
export function toItems(rows) {
  const head = (rows[0] || []).map((h) => h.trim().toLowerCase());
  const col = (...names) => head.findIndex((h) => names.some((n) => h.startsWith(n)));
  const ci = { item: col("item"), cat: col("category"), sup: col("supplier"), total: col("total"), unitCost: col("unit cost"), on: col("on hand"), at: col("reorder at", "reorder point") };
  if (ci.item < 0 || ci.on < 0 || ci.at < 0) throw new Error("columns");
  return rows.slice(1).filter((r) => (r[ci.item] || "").trim()).map((r) => {
    const g = (i) => (i >= 0 ? (r[i] || "").trim() : "");
    const onHand = num(g(ci.on)), reorderAt = num(g(ci.at));
    const status = onHand == null || reorderAt == null ? "unset" : onHand <= reorderAt ? "low" : "ok";
    return {
      item: g(ci.item), category: g(ci.cat), supplier: g(ci.sup),
      cost: num(g(ci.total)) ?? num(g(ci.unitCost)),
      onHand, reorderAt, unit: unit(g(ci.on)) || unit(g(ci.at)), status,
    };
  });
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!PASSWORD) return res.status(503).json({ error: "not_configured" });
  const given = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!timingSafeEqual(sha(given), sha(PASSWORD))) {
    await sleep(600);
    return res.status(401).json({ error: "bad_password" });
  }
  const base = { sheet: SUPPLIES_SNAPSHOT.sheet };
  if (CSV_URL) {
    try {
      const u = new URL(CSV_URL);
      if (u.protocol !== "https:" || u.hostname !== "docs.google.com") throw new Error("host");
      const r = await fetch(u, { redirect: "follow", signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error("http " + r.status);
      const items = toItems(parseCsv(await r.text()));
      return res.status(200).json({ ...base, source: "live", asOf: new Date().toISOString(), items });
    } catch (e) {
      return res.status(200).json({ ...base, source: "snapshot", liveError: true, asOf: SUPPLIES_SNAPSHOT.asOf, items: toItems(SUPPLIES_SNAPSHOT.csv) });
    }
  }
  return res.status(200).json({ ...base, source: "snapshot", asOf: SUPPLIES_SNAPSHOT.asOf, items: toItems(SUPPLIES_SNAPSHOT.csv) });
}
