// GET /api/ssw/todos: the RedCot to-dos assigned to Tony, Josué or Lexie,
// including ones done in the last 30 days. For the SSW Desk's To-dos tab.
import { gate, redis, KEY, isDeskTodo, toDesk } from "../../_ssw.js";

export default async function handler(req, res) {
  if (!(await gate(req, res, "GET"))) return;
  try {
    const raw = await redis(["GET", KEY]);
    const items = raw ? Object.values((JSON.parse(raw).data || {}).items || {}) : [];
    const now = Date.now();
    const out = items.filter((it) => isDeskTodo(it, now)).map(toDesk)
      .sort((a, b) => a.done - b.done || (a.due || "9999").localeCompare(b.due || "9999") || a.title.localeCompare(b.title));
    return res.status(200).json(out);
  } catch (e) {
    return res.status(500).json({ error: "storage_error" });
  }
}
