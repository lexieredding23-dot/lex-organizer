// POST /api/ssw/todos/<id> with { "done": true, "by": "Tony" } ticks a to-do done
// in the organizer ("done": false undoes it). Only RedCot to-dos assigned to
// Tony, Josué or Lexie can be changed, and only their done state.
import { gate, update, isDeskTodo, toDesk, PEOPLE } from "../../_ssw.js";

export default async function handler(req, res) {
  if (!(await gate(req, res, "POST"))) return;
  let body;
  try { body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {}; }
  catch (e) { return res.status(400).json({ error: "bad_json" }); }
  if (typeof body.done !== "boolean") return res.status(400).json({ error: "done_must_be_true_or_false" });
  const id = String(req.query.id || "");
  const by = PEOPLE.find((p) => p.toLowerCase() === String(body.by || "").trim().toLowerCase().replace("é", "e")) || null;

  try {
    const r = await update((cur) => {
      const items = (cur.data && cur.data.items) || {};
      const it = Object.prototype.hasOwnProperty.call(items, id) ? items[id] : null;
      if (!isDeskTodo(it)) return { status: 404, json: { error: "not_found" } };
      if (!!it.done === body.done) return { status: 200, json: toDesk(it) };
      const now = Date.now();
      const next = { ...it, done: body.done, doneAt: body.done ? now : null, doneBy: body.done ? by : null, updated: now };
      items[id] = next;
      return { write: true, status: 200, json: toDesk(next) };
    });
    return res.status(r.status).json(r.json);
  } catch (e) {
    return res.status(e.message === "busy" ? 503 : 500).json({ error: e.message === "busy" ? "busy_try_again" : "storage_error" });
  }
}
