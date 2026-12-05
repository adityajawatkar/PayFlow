# PayFlow

A smart payment management app to track Google Pay, PhonePe, Paytm, bank, and cash transactions. Split bills equally or custom, calculate tips, and record payments easily. Generate UPI QR codes and payment links to request money, track payment status, and securely manage your financial records with CSV import and CSV/JSON backups.

Mobile-first, no build step, no account, no backend. Everything runs in the browser.

## Run it

Open `index.html` in a browser — that works directly.

Or serve it (better on a phone):

```bash
cd /path/to/payflow
python3 -m http.server 8765
```

Then open `http://localhost:8765` on the computer, or
`http://<computer-LAN-IP>:8765` on a phone on the same Wi-Fi.

## GitHub Pages

This is a static site, so it can be hosted free with GitHub Pages:

1. Open **Settings → Pages** in the repository.
2. Under **Source**, choose **Deploy from a branch**, then `main` and `/ (root)`.
3. Click **Save**. After a minute the app is live at
   `https://adityajawatkar.github.io/PayFlow/`.

## What it does

**Payments / transactions**
- Add money you paid or received with date, amount, mode (Google Pay, PhonePe, Paytm, Bank, Cash),
  category, name/UPI ID and note.
- Search, filter by sent/received and by mode, group by day with daily totals.
- Tap a row to edit or delete it.
- Import a CSV export (map the columns on the import screen).
- Export transactions as CSV, or a full JSON backup/restore.

**Bill splitter**
- Enter the bill total and optional tip/extra.
- Split equally or set custom amounts per person.
- Live preview; the save button is blocked until the shares add up exactly.
- Save a split, view it later, copy a summary, or “Record my payment” to add the bill
  to your transactions automatically.

**Request money**
- Enter your UPI ID, the amount, the person’s name and a note.
- Get a QR code and a standard UPI `upi://pay` link they can open or scan.
- Copy the link, copy a ready-made message, or share it.
- Track requests as pending / paid / cancelled (you mark it paid when the money arrives).

## Data and limits — please read

- Everything is stored in this browser’s `localStorage`. There is no account and nothing is sent
  to a server. Clear browser data and it is gone — use Settings → Export backup regularly.
- **PayFlow cannot read your Google Pay or PhonePe accounts directly.** Those apps do not provide
  a public API for a third-party app to pull another person’s transaction history. Add payments
  manually or import a CSV export. Automatic reading would need an Android app with notification
  access, or a bank/PSP integration.
- “Request money” creates a normal UPI **payment link/QR to your own UPI ID**: the other person
  opens it and pays you. It is not a server-side collect push, so it does not send a notification
  to their phone (that requires a PSP/backend). This is stated inside the app too.

## CSV format

Any CSV with a header row works; the import screen lets you map each column. It handles
`₹` symbols, commas, parentheses/DR-CR negatives, and `DD/MM/YYYY` (or ISO) dates.
Use a negative amount for money you paid and a positive amount for money received,
or map separate Debit/Credit columns. Example: see `sample-transactions.csv`.

Duplicate rows (same date, amount, direction and note) are skipped, including rows already in
the app.

## Files

- `index.html` — app shell
- `styles.css` — mobile-first UI
- `js/store.js` — localStorage data layer, CSV parser/import, money/date helpers
- `js/calc.js` — bill-split maths (exact paise)
- `js/upi.js` — UPI link building, QR code, clipboard/share helpers
- `js/app.js` — UI rendering and interactions
- `vendor/qrcode.js` — QR generator (MIT, Kazuhiko Arase)
