// Stores the organizer's data as one JSON document in Upstash Redis (Vercel Marketplace).
// Protected by the APP_PASSWORD environment variable.
import { createHash, timingSafeEqual } from "node:crypto";
import { SEED } from "./_seed.js";
import { INBOX_KEY } from "./payments.js";

const KEY = "organizer:data";
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const PASSWORD = process.env.APP_PASSWORD || "";

const sha = (s) => createHash("sha256").update(String(s)).digest();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function redis(cmd) {
  const r = await fetch(URL_, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmd),
  });
  if (!r.ok) throw new Error(`Redis ${r.status}`);
  return (await r.json()).result;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!URL_ || !TOKEN || !PASSWORD) {
    return res.status(503).json({ error: "not_configured", missing: { storage: !URL_ || !TOKEN, password: !PASSWORD } });
  }
  const given = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!timingSafeEqual(sha(given), sha(PASSWORD))) {
    await sleep(600);
    return res.status(401).json({ error: "bad_password" });
  }

  try {
    const raw = await redis(["GET", KEY]);
    const current = raw ? JSON.parse(raw) : { rev: 0, data: null };

    if (req.method === "GET") {
      // New payments dropped in by /api/payments. The app adds any it hasn't seen yet.
      let inbox = [];
      try {
        const flat = (await redis(["HGETALL", INBOX_KEY])) || [];
        for (let i = 1; i < flat.length; i += 2) inbox.push(JSON.parse(flat[i]));
      } catch (e) {}
      return res.status(200).json({ ...current, seed: SEED, inbox });
    }

    if (req.method === "PUT") {
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
      if (!body.data || typeof body.data !== "object") return res.status(400).json({ error: "no_data" });
      if (Number(body.baseRev) !== Number(current.rev)) return res.status(409).json(current);
      const next = { rev: Number(current.rev) + 1, savedAt: Date.now(), data: body.data };
      await redis(["SET", KEY, JSON.stringify(next)]);
      return res.status(200).json({ rev: next.rev, savedAt: next.savedAt });
    }

    res.setHeader("Allow", "GET, PUT");
    return res.status(405).json({ error: "method" });
  } catch (e) {
    return res.status(500).json({ error: "storage_error" });
  }
}
