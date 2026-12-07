# Scoot Sheet · Party Insights (React + MUI on Vercel)

React rebuild of the Apps Script "Party Insights" web app for **Bright Paper (BP)** and **SJAE**.
Data still lives in each company's Google Sheet. Calls are still saved to the same CALL LOG tab.

## How it works

```
Browser (React)  --Google sign-in token-->  Vercel /api  --service account-->  Google Sheets
```

- **The Google Sheet is never shared with salespeople.** It is shared only with the service account.
  Both sheets stay **Restricted**.
- The browser only signs the user in with Google. The server checks the token and the `brightpaper.co.in`
  domain, then decides what the user may see. This mirrors `webUser_()` / `allowedRows_()` in Code.gs:
  - OWNERS see every party.
  - A Sales Co-ordinator sees only the parties whose Code-sheet SalesP is in their scope.
  - Calls are always logged under their own name.
- Access lists live in `api/_lib/config.ts`, copied from each Code.gs. `ACCESS_JSON` overrides them.
- Calls are written cell by cell. **CALL LOG column C (Party Code) is a formula and is never written.**
  - Contact number: 10 digits, stored as text.
  - Dates: dd/MM/yyyy (today in IST).
- Status is calculated on **KG, never rupees**: an exact port of `statusOf_()` in `src/lib/status.ts`,
  tested by its 13-case table.

## API

| Route | What it does |
|---|---|
| `GET /api/data?company=bp` | User, scoped parties (monthly aggregates), calls, outcome list |
| `GET /api/bills?company=bp&code=CA0083` | Bill lines of one party (scope re-checked) |
| `POST /api/call` | Append one call to CALL LOG (like `submitCallLog`) |

Columns are found by **header name**, not fixed letters.

## One-time setup

1. **Google Cloud project** with the **Google Sheets API** enabled.
2. **OAuth client** (Web application). Add these Authorized JavaScript origins:
   - `http://localhost:5173`
   - the Vercel URL, e.g. `https://scoot-sheet.vercel.app`
3. **Service account** `scoot-sheet-api`:
   - Create a JSON key and save it as `service-account.json` in the project root. It is git-ignored.
     Never paste it anywhere.
   - Share **both** sheets with the service account email as **Editor**.
   - Then set both sheets to **Restricted**.

## Local development

```bash
npm install
cp .env.example .env.local   # fill VITE_GOOGLE_CLIENT_ID and GOOGLE_CLIENT_ID
npm run dev                  # http://localhost:5173 — /api runs inside Vite
npx vitest run               # status rules
npm run build
```

Local-only switches in `.env.local` (both are ignored on Vercel):
- `DEV_DATA_DIR`: read CSV copies instead of the live sheet.
- `DEV_AUTH_EMAIL`: skip sign-in.

Remove `DEV_DATA_DIR` to test against the real sheets.

## Deploy to Vercel

1. Import the project in Vercel. The framework (Vite) and the `api/` functions are detected automatically.
2. Environment Variables (Production + Preview):
   - `VITE_GOOGLE_CLIENT_ID`: the OAuth Client ID
   - `GOOGLE_CLIENT_ID`: the same Client ID
   - `GOOGLE_SERVICE_ACCOUNT_JSON`: the whole key file contents
3. Deploy, then add the Vercel URL to the OAuth client's Authorized JavaScript origins.

## Code map

```
api/_lib/config.ts    companies, sheet IDs, tab gids, access lists, CALL LOG outcomes/colours
api/_lib/auth.ts      token check, webUser()
api/_lib/google.ts    service-account Sheets client
api/_lib/load.ts      read + parse tabs, remove LY copies from CURRENT YEAR SALE
api/_lib/scope.ts     per-user filtering + monthly aggregates
api/data.ts, bills.ts, call.ts
src/lib/status.ts     statusOf_() port (+ status.test.ts)
src/lib/followup.ts   rowData_() port: priority, reasons, asks, note, WhatsApp list
src/lib/whatsapp.ts   WhatsApp message (Devanagari, no emoji), copied from Code.gs
src/lib/analytics.ts  per-party rows for the selected month
src/pages/            Dashboard, ScootSheet, PartyDetail, CallLog, SignIn
apps-script/          reference copies of the live Code.gs (not deployed, do not edit)
```
