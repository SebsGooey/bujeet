# Bujeet

A private, in-browser monthly budgeting app. Plan a budget with your own
categories, log what you actually spend, and export an interactive Excel
workbook with live formulas — all without a single byte of your data ever
leaving your device.

Bujeet is a fully static progressive web app (PWA): no backend, no accounts,
no analytics, no network calls. Deploy it to GitHub Pages unchanged, or just
run it locally.

## The privacy guarantee

**All of your data lives in your browser's localStorage, on your device.
Nothing is ever transmitted anywhere.**

- No backend or database — the site is plain static files.
- No analytics, trackers, or telemetry of any kind.
- No CDN scripts or web fonts — every library is bundled into the app itself.
- The only network activity is your browser downloading the app's own static
  files (HTML/JS/CSS/icons) from wherever it is hosted.

**Verify it yourself:** open the app, press F12 (DevTools), go to the
**Network** tab, then use the app — add income, categories, expenses, export
a spreadsheet. You will see zero requests carrying your data; after the
initial page load (app files only), the network stays silent. You can even go
fully offline (DevTools > Network > "Offline") and keep using the app.

The flip side of on-device storage: **your data exists only in that browser
profile on that machine.** See [Backups](#backups-and-moving-devices) below.

## Features

- **Monthly budgets** — each month has its own plan; step between months
  freely, and copy last month's setup into a new month with one click.
- **Flexible categories** — create any categories you like, with custom
  names, colors, planned amounts, and ordering.
- **Spending tracker** — log expenses (date, note, amount) against
  categories and see actual vs. planned at a glance.
- **Excel export** — download an `.xlsx` workbook with *live formulas*
  (totals, per-category sums, remaining budget), so the spreadsheet stays
  interactive after export — edit a number and the totals recalculate.
- **JSON backup/restore** — export your complete data as a JSON file and
  import it on any other device or browser.
- **Works offline** — after the first visit, the app loads and works with no
  connection at all (it's a PWA with a service worker).
- **Installable** — add it to your home screen or desktop like a native app.

## Run it locally

Requires Node.js (any recent LTS).

```bash
npm install
npm run dev      # dev server at http://localhost:5173
npm run build    # production build in dist/
npm run preview  # serve the production build locally
```

## Deploy to GitHub Pages

The repo ships with a GitHub Actions workflow
(`.github/workflows/deploy.yml`) that builds and publishes automatically.

1. Create a new GitHub repository and push this code to its `main` branch:

   ```bash
   git init
   git add -A
   git commit -m "Bujeet"
   git branch -M main
   git remote add origin https://github.com/<you>/<repo>.git
   git push -u origin main
   ```

2. In the repository, open **Settings → Pages** and set **Source** to
   **GitHub Actions**.

3. Push to `main` (or re-run the "Deploy to GitHub Pages" workflow from the
   **Actions** tab). Your app appears at
   `https://<you>.github.io/<repo>/`.

The app is built with relative paths (`base: './'`), so it works at any
subpath without configuration. Deploying it does not change the privacy
story: GitHub only serves the static files; your budget data never leaves
your browser.

## Backups and moving devices

Because everything is stored per-browser-profile:

- **Clearing site data (or "clear cookies and site data") erases your
  budgets.** Uninstalling the browser, OS cleanups, or private/incognito
  windows can too.
- Data does not sync between browsers or devices.

So: use **JSON export** (in the app's Export tab) regularly to save a backup
file, and store it somewhere safe. To move to a new device or browser, open
the app there and use **JSON import** to restore the backup. The export file
is plain JSON — your data, readable by you, useful for archiving.

## Offline & PWA behavior

- A small hand-written service worker (`public/sw.js`) caches the app shell,
  so the app opens and works fully offline after your first visit.
- Page loads are **network-first**: whenever you're online you always get
  the latest version of the app; the cache is only an offline fallback, so
  you can never get stuck on a stale version.
- Static assets use content-hashed filenames and are cached
  cache-first — instant loads, never stale.
- On supported browsers you'll get an "Install app" option (address bar icon
  on desktop Chrome/Edge, "Add to Home Screen" on mobile) to run Bujeet in
  its own window.

## Tech notes

- React + TypeScript + Vite; vanilla CSS with design tokens
  (light/dark via `prefers-color-scheme`).
- Excel export via [exceljs](https://github.com/exceljs/exceljs) and
  [file-saver](https://github.com/eligrey/FileSaver.js), bundled — no CDN.
- Storage: a single localStorage key (`bujeet-data-v1`) holding versioned
  JSON; corrupt or missing data falls back to an empty state, never a crash.
- App icons are provided as SVG plus real PNGs (192/512, separate maskable
  variants), generated from the same design.

## License

No license file yet — all rights reserved by default. Add one if you plan to
share or accept contributions.
