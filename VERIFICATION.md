# Bujeet — Verification Report (HMS Daring, Captain 6)

Date: 2026-07-28
Scope: integration, independent Station-1 review, and sea trials of the
**production build** (`dist/`, served statically, driven in a real browser).

---

## 1. Integration fixes made

| # | File | Change | Why |
|---|------|--------|-----|
| 1 | `index.html` | Added `<link rel="manifest" href="./manifest.webmanifest" />` and `<link rel="apple-touch-icon" href="./icons/icon-192.png" />` to `<head>` | Work order from HMS Spey (PWA ship was forbidden to edit `index.html`) |

That is the **only** project file modified during integration. No other
source file needed fixing — everything else worked as delivered.

## 2. Build

```
$ npm run build
> tsc --noEmit && vite build
✓ 53 modules transformed.
dist/index.html                     0.66 kB
dist/assets/index-dHIQj5n0.css     10.69 kB
dist/assets/index--pcSc7Zo.js   1,116.36 kB   (gzip: 327.75 kB)
✓ built in 4.18s
```

Clean: `tsc --noEmit` passes, vite build succeeds. The only warning is the
chunk-size notice (exceljs is ~1 MB pre-gzip; cosmetic, see Findings).
`dist/index.html` contains the manifest + apple-touch-icon links.

## 3. Sea trials — production build in a real browser

Served `dist/` via `python3 -m http.server 4173` and drove
`http://127.0.0.1:4173/` through the embedded browser (clicks, form fills,
screenshots — no dev server, no mocks).

### 3.1 Budget tab

Actions: added incomes **Salary $3000** and **Freelance $450.50**; added
categories **Groceries $400**, **Rent $1200**, **Fun $150** (palette rotated
colors automatically: `#e5484d`, `#e5943a`, `#d4b106`); clicked
"Move Rent up".

Observed summary strip (all correct):

| Tile | Shown | Expected |
|------|-------|----------|
| Total income | $3,450.50 | 3000 + 450.50 |
| Total planned | $1,750.00 | 400 + 1200 + 150 |
| Unallocated | $1,700.50 | income − planned |
| Actual surplus | $3,450.50 | no expenses yet |

localStorage inspection (`bujeet-data-v1`) confirmed the reorder swapped
`sortOrder` (Rent 0, Groceries 1, Fun 2) and all amounts persisted as numbers.

### 3.2 Persistence

Full page reload → identical totals, rows, and category order. Verified
again later after restore (section 3.6).

### 3.3 Spending tab

Logged 4 expenses through the real form:

| Date | Category | Note | Amount |
|------|----------|------|--------|
| 2026-07-01 | Rent | July rent | 1200.00 |
| 2026-07-05 | Groceries | market run | 85.25 |
| 2026-07-12 | Groceries | supermarket | 120.00 |
| 2026-07-15 | Fun | concert tickets | 180.00 |

Observed: Spent **$1,585.25**, Remaining **$1,865.25** (both correct).
Rent bar at **100%** with NO over-budget flag (spec: exactly 100% is not
over). Fun at **120%** with red bar + **"OVER BUDGET"** badge. Expense log
sorted newest-first. Screenshot verified in dark mode; bars use category
colors, over-budget bar uses the danger token.

### 3.4 Month navigation

- "→" to August 2026: all tiles $0.00, "No categories yet…", empty log. ✓
- Budget tab → "Copy from previous month": August received July's incomes +
  categories (totals $3,450.50 / $1,750.00), zero expenses. No confirm
  dialog because August had no data (correct per design). ✓
- "←" back to July: original data intact, Actual surplus $1,865.25. ✓

### 3.5 Excel export — bytes captured FROM THE BROWSER

Hooked `URL.createObjectURL` in the page, then clicked the real
**Download Excel** button. Status line showed `Saved bujeet-2026-07.xlsx.`.
The captured Blob (8,032 bytes, correct xlsx MIME) was base64'd in page
context with an in-page SHA-256, transferred out, and re-hashed on disk:

```
in-page  sha256: a9bafac9c84399f60f6a738545f74e673289b67d5a82849882cdfb250591fc3e
on-disk  sha256: a9bafac9c84399f60f6a738545f74e673289b67d5a82849882cdfb250591fc3e   (byte-identical)
```

Raw zip inspection (`unzip` + grep of `xl/worksheets/sheet1.xml`) — live
formulas present:

```
<f>SUM(B5:B8)</f>                                — income total (with 2 spare rows)
<f>SUMIF($B$26:$B$54,$A13,$D$26:$D$54)</f>       — per-category Actual (×3, spare expense rows in range)
<f>B13-C13</f>  <f>IF(B13=0,"",C13/B13)</f>      — Remaining, % used per category
<f>SUM(B13:B15)</f> <f>SUM(C13:C15)</f> <f>SUM(D13:D15)</f> — Budget totals
<f>B9</f> <f>B16</f> <f>C16</f> <f>B19-B21</f>   — live Summary block
```

exceljs read-back assertions (9/9 PASS) — cached results match the UI
exactly:

| Cell | Formula | Cached | Matches UI |
|------|---------|--------|------------|
| B9 | SUM(B5:B8) | 3450.5 | ✓ total income |
| C13 | SUMIF(...,$A13,...) | 1200 | ✓ Rent actual |
| C14 | SUMIF(...,$A14,...) | 205.25 | ✓ Groceries actual |
| C15 | SUMIF(...,$A15,...) | 180 | ✓ Fun actual |
| B16 / C16 | SUM totals | 1750 / 1585.25 | ✓ |
| B22 | B19-B21 | 1865.25 | ✓ remaining |

Expense ledger rows 26–29 carry real dates (Excel date serials), category
names, notes, and amounts; ranges include 25 spare rows so the sheet keeps
recalculating when edited in Excel.

### 3.6 JSON backup / wipe / restore

1. Clicked **Download backup**; captured Blob (`application/json`, 2,863 B):
   `schemaVersion: 1`, months `2026-07` (2 incomes / 3 categories /
   4 expenses) and `2026-08` (2 / 3 / 0). ✓
2. `localStorage.clear()` + reload → app showed a completely empty July
   (all tiles $0.00, "No income yet", "No categories yet"). ✓
3. Restored via the app's real `<input type="file">` change handler
   (File injected via DataTransfer; `window.confirm` stubbed to "OK" because
   native dialogs aren't drivable from the harness — the confirm text was
   captured and is correct: "…replaces ALL data… (2 months of budgets)").
   Status: **"Backup restored — 2 months of data loaded."**;
   `bujeet-data-v1` repopulated with both months; Budget tab showed all
   original numbers, including the Rent-first ordering. ✓

### 3.7 Network audit

`read_network_requests` across the entire session (all tabs/steps):

| Request | Type | Verdict |
|---------|------|---------|
| `GET http://127.0.0.1:4173/` (×2 page loads) | same-origin document | OK |
| `GET /assets/index--pcSc7Zo.js` (×2) | same-origin script | OK |
| `GET /assets/index-dHIQj5n0.css` (×2) | same-origin style | OK |
| `GET data:image/svg+xml;base64,…` | Chrome's own date-picker icon (data: URI, no network) | OK |
| (SW-context fetches: `sw.js`, `manifest.webmanifest`, precache of `./`, `./index.html`) | same-origin static | OK |

**Zero third-party hosts. Zero requests carrying user data.** All budget
operations (add/edit/log/export/backup/restore) produced no network traffic
at all. Consistent with the README privacy guarantee.

### 3.8 PWA / service worker / offline

- `navigator.serviceWorker.getRegistration()` on the served prod build:
  registered, `state: "activated"`, scope `http://127.0.0.1:4173/`,
  script `sw.js`. ✓
- `fetch('./manifest.webmanifest')` → 200; name "Bujeet", 5 icons. ✓
- Cache `bujeet-v1` contained `/`, `/index.html`, both hashed assets, and
  the manifest. ✓
- **Real offline test (done LAST):** killed the HTTP server, reloaded the
  page — the full app loaded from the SW cache with all user data intact. ✓
- Light color-scheme check: forced `prefers-color-scheme: light` — clean
  light theme, all tokens flip, data intact (screenshot verified). Dark
  verified earlier. ✓

### 3.9 Console audit

`read_console_messages` after the full session: **"No console logs."** —
zero errors, zero warnings.

## 4. Independent Station-1 review (non-author)

Reviewed all five ships' code against `src/CONTRACT.md`:
`src/lib/*`, `src/state/store.tsx`, `src/App.tsx`, `src/main.tsx`,
`src/features/{budget,tracking,export}/**`, `src/styles/global.css`,
`public/sw.js`, `public/manifest.webmanifest`,
`.github/workflows/deploy.yml`, `README.md`.

### Findings

| # | Severity | Ship / file | Finding | Action |
|---|----------|-------------|---------|--------|
| 1 | Info | Victory / bundle | Single 1.1 MB JS chunk (exceljs). Vite warns; load is fine for a local PWA and SW caches it after first visit. | Note only |
| 2 | Low | Somerset / `xlsx.ts` | `SUMIF` matches by category **name**; two categories with the identical name would double-count in the Actual column of the export. UI itself is id-keyed and unaffected. | Note only (edge case; totals row still consistent with what Excel recomputes) |
| 3 | Low | Lancaster / `tracking/lib.ts` | `parseAmount` replaces only the first comma, so `"1,000.50"` is rejected (user must retype) rather than parsed as thousands-separated. Budget tab's parser handles it. Inconsistent but safe — never NaN. | Note only |
| 4 | Info | Lancaster / `tracking.css:99` | One hard-coded `color:#fff` (badge text on the danger fill). Readable in both themes. | Note only |
| 5 | Info | Kent+Lancaster | Two separate `parseAmount`/`formatMoney` implementations (budget vs tracking). Both correct; duplication is by-design per contract's "own your feature dir" rule. | Note only |
| — | — | All | **No contract violations, no store bypasses, no NaN paths found (both parsers reject non-finite/garbage), no `dangerouslySetInnerHTML`/`innerHTML`/`eval` anywhere in `src/`, no network calls in app code (grep verified: only `sw.js` uses `fetch`, same-origin GET only), SW never caches POSTs or cross-origin, navigations are network-first (no stale pinning), math delegated to `calc.ts` everywhere, dark/light tokens complete.** | — |

Nothing found that breaks the mission metric, so no review-driven code
changes were made.

### Per-ship verdicts

| Ship | Area | Verdict |
|------|------|---------|
| HMS Victory | scaffold, domain model, store, storage, calc, shell | **Pass** — reducer immutably correct incl. MOVE_CATEGORY swap and REMOVE_CATEGORY orphan cleanup; loadData never throws; REPLACE_ALL re-validates |
| HMS Kent | Budget tab | **Pass** — draft-commit editing reverts bad input; confirms destructive copy/remove; math from calc.ts |
| HMS Lancaster | Spending tab | **Pass** — capped bars, strict `spent > planned` over-flag, local-date `todayISO`; finding #3 minor |
| HMS Somerset | Export tab | **Pass** — live SUMIF/SUM/reference formulas confirmed in real browser-produced bytes; backup validates before restore with confirm |
| HMS Spey | PWA layer | **Pass** — SW registers on prod build, offline reload works, manifest 200 with 5 icons, deploy.yml uses current action versions |

## 5. README cross-check

- `npm install` / `npm run dev` / `npm run build` / `npm run preview` — all
  exist in `package.json` and `build` verified working. ✓
- Deploy: workflow at claimed path; builds with `npm ci` + `npm run build`,
  uploads `dist`, deploys with `actions/deploy-pages@v4`; instructions to set
  Pages source to "GitHub Actions" match the workflow's `pages: write`
  permission model. Relative `base: './'` claim matches `vite.config.ts`. ✓
- Privacy claims match the network audit (3.7). Storage key name
  `bujeet-data-v1` matches `src/lib/storage.ts`. Offline claim verified
  (3.8). ✓

## 6. Known limitations

- Native `confirm()` dialogs could not be clicked through the automation
  harness; the restore confirm was stubbed to "accept" after capturing its
  (correct) message text. Copy-into-empty-month intentionally shows no
  confirm, so that path ran un-stubbed.
- The xlsx was verified from browser-produced bytes (SHA-256-matched) with
  raw zip XML + exceljs read-back; it was not opened in desktop Excel.
- Findings 2–3 above are unfixed cosmetic/edge-case nits, left as-is per
  "minimal integration fixes" standing orders.
- Duplicate category names double-count only inside the exported sheet's
  SUMIF column (finding #2); the app UI is unaffected.

## 7. Mission metric — verdict

| Metric element | Verdict |
|----------------|---------|
| Static build serves and runs (no dev server) | **PASS** |
| Create a monthly budget | **PASS** |
| Add/edit custom categories (colors, reorder) | **PASS** |
| Log expenses | **PASS** |
| Planned-vs-actual totals (incl. over-budget flag) | **PASS** |
| Download working .xlsx with live-formula totals | **PASS** (SUMIF + SUM + reference formulas, cached values match UI) |
| No runtime network calls carry user data | **PASS** (full-session audit: same-origin static assets only) |
| Persistence + JSON backup/restore | **PASS** |
| PWA: manifest + SW + offline | **PASS** |
