// Shared code for the SSW Desk links in api/ssw/. The Desk (Tony's app) reads the
// RedCot to-dos assigned to Tony, Josué or Lexie, and can tick them done.
// Every call must send "Authorization: Bearer <SSW_DESK_KEY>". The key lives only in
// Vercel's environment variables, never in this public repo.
import { createHash, timingSafeEqual } from "node:crypto";

export const KEY = "organizer:data";
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const DESK_KEY = process.env.SSW_DESK_KEY || "";

export const PEOPLE = ["Tony", "Josue", "Lexie"];
const KEEP_DONE_MS = 30 * 864e5;

const sha = (s) => createHash("sha256").update(String(s)).digest();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function redis(cmd) {
  const r = await fetch(URL_, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmd),
  });
  if (!r.ok) throw new Error(`Redis ${r.status}`);
  return (await r.json()).result;
}

// Sets headers, answers CORS preflight, and checks the key. Returns true when the
// handler should carry on.
export async function gate(req, res, methods) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
  res.setHeader("Access-Control-Allow-Methods", methods + ", OPTIONS");
  if (req.method === "OPTIONS") { res.status(204).end(); return false; }
  if (!URL_ || !TOKEN || !DESK_KEY) {
    res.status(503).json({ error: "not_configured", missing: { storage: !URL_ || !TOKEN, SSW_DESK_KEY: !DESK_KEY } });
    return false;
  }
  const given = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!timingSafeEqual(sha(given), sha(DESK_KEY))) {
    await sleep(600);
    res.status(401).json({ error: "bad_key" });
    return false;
  }
  if (!methods.split(", ").includes(req.method)) {
    res.setHeader("Allow", methods);
    res.status(405).json({ error: "method" });
    return false;
  }
  return true;
}

// A RedCot to-do assigned to one of the three, open or done in the last 30 days.
export function isDeskTodo(it, now = Date.now()) {
  return !!it && !it.deleted && it.kind === "task" && it.area === "redcot" &&
    PEOPLE.includes(it.assignee) && (!it.done || now - (it.doneAt || it.updated || 0) < KEEP_DONE_MS);
}

export function toDesk(it) {
  return {
    id: it.id,
    title: it.title || "",
    notes: it.notes ? String(it.notes) : null,
    person: it.assignee,
    due: it.due || null,
    done: !!it.done,
    updated_at: new Date(it.updated || it.created || Date.now()).toISOString(),
  };
}

// Writes only if nobody else saved in between, so the organizer's own saves are never lost.
const CAS = "if (redis.call('GET', KEYS[1]) or '') == ARGV[1] then redis.call('SET', KEYS[1], ARGV[2]) return 1 else return 0 end";
export async function update(fn) {
  for (let i = 0; i < 5; i++) {
    const raw = (await redis(["GET", KEY])) || "";
    const cur = raw ? JSON.parse(raw) : { rev: 0, data: null };
    const result = fn(cur);
    if (!result.write) return result;
    const next = { rev: Number(cur.rev || 0) + 1, savedAt: Date.now(), data: cur.data };
    if (await redis(["EVAL", CAS, "1", KEY, raw, JSON.stringify(next)])) return result;
    await sleep(100 + Math.random() * 200);
  }
  throw new Error("busy");
}
