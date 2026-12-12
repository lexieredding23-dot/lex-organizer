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

## Redcot supplies to reorder

The Redcot tab shows supplies that are at or below their reorder point, from the **Supplies & Reorders** tab of the Sticker Stock Warehouse Tracker sheet ("On hand" and "Reorder at" columns). "Add order task" puts an "Order ..." task in Redcot for today.

Out of the box it uses a snapshot of that tab (`api/_supplies.js`). To make it follow the sheet live:

1. In the sheet, click **File → Share → Publish to web**, pick the **Supplies & Reorders** tab and **Comma-separated values (.csv)**, and click **Publish**. Only that tab is published, at a hard-to-guess link.
2. Copy the link. In Vercel, add it under **Settings → Environment Variables** as `SUPPLIES_CSV_URL`, then redeploy.
