# Lex's organizer

A personal planner for PGP, Redcot, Travelex, Hits Home / Jump Global and 54 Transport: tasks with due dates and priorities, notes per area, and a combined Today and This week view.

- `index.html` is the whole app (no build step).
- `api/data.js` is a Vercel function that saves everything to Upstash Redis, behind a password.

The whole app is locked until the password is entered. Private starter data (the tax checklist) lives in `api/_seed.js` and is only sent after the password check.

## One-time setup on Vercel

1. In Vercel, click **Add New → Project**, pick this GitHub repo, and click **Deploy**. Leave every setting as it is.
2. Open the new project, go to **Storage → Create Database → Upstash (Redis)**, choose the free plan, and connect it to this project. Vercel adds the storage keys for you.
3. Go to **Settings → Environment Variables** and add `APP_PASSWORD` with a long password only you know.
4. Go to **Deployments**, open the menu on the latest one, and click **Redeploy** so it picks up the new settings.
5. Open the site and type your password once on each device.

## Using it

- Quick add understands `#pgp`, `#redcot`, `#travelex`, `#hitshome` (or `#jump`), `#54`, `!high`, `!low`, `today`, `tomorrow` and weekdays (`Call bank fri #redcot`).
- Press `n` to add a task and `/` to search.
- Settings lets you rename areas, add a line about each, copy a backup, and load or remove example tasks.

## Payments to check before late fees

QuickBooks adds automatic late fees around the 6th of each month. If a customer's payment landed in the bank but was never applied to its invoice, they get charged a fee they don't owe. The **Payments** tab is the guard against that.

- Every new customer payment goes on the Payments tab until you tick it off. Tick it only once QuickBooks shows it applied to the right invoice(s).
- While anything is waiting, Today shows a banner with the count and the next late-fee date, and the weekly review has a step for it.
- On the 2nd of every month (from January 2027) a high-priority Redcot task reminds you to check QuickBooks before fees post, with the steps in its notes.
- Use **Log a payment** for anything that comes in, or let it fill itself (below).

### Automatic intake (optional)

`api/payments.js` accepts new payments from an automated helper, such as a daily task that reads the bank's "ACH Received" emails. It can only add payments; it can't read or change anything else.

1. In Vercel, add an environment variable `INTAKE_TOKEN` set to a long random value (different from `APP_PASSWORD`), then redeploy.
2. The helper sends `POST /api/payments` with `Authorization: Bearer <INTAKE_TOKEN>` and a body like `{"payments":[{"id":"<email id>","payer":"Customer LLC","amount":104.75,"date":"2026-10-27","source":"relay","account":"SSW Income"}]}`. `source` is one of `relay`, `billcom`, `portal`, `qbpay`, `check`, `other`.
3. The same `id` sent twice is ignored, and a payment you delete in the app stays deleted.

## Redcot to-dos in the SSW Desk

Any Redcot task assigned to Tony, Josué or Lexie shows up in the SSW Desk's To-dos tab. Ticking it done in the Desk ticks it done here too (within a minute), and the task shows who did it. Nothing outside the Redcot tab goes to the Desk.

- Assign a task with **Assign to** in the task's edit box (it only shows for Redcot tasks), or type `@tony`, `@josue` or `@lexie` in the add bar. That also puts the task on the Redcot tab.

### One-time setup

1. Tony sends you the Desk key privately.
2. In Vercel, go to **Settings → Environment Variables**, add `SSW_DESK_KEY` with that key, and redeploy.

### The two links the Desk calls

Both need `Authorization: Bearer <SSW_DESK_KEY>`.

- `GET /api/ssw/todos` lists assigned Redcot to-dos, open ones plus ones done in the last 30 days: `[{"id","title","notes","person":"Tony"|"Josue"|"Lexie","due","done","updated_at"}]`.
- `POST /api/ssw/todos/<id>` with `{"done": true, "by": "Tony"}` marks one done; `"done": false` undoes it. It can only change the done state.
