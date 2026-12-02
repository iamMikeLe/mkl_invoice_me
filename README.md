# Invoice Me

A desktop app for Czech freelancers to create invoices from reusable templates: numbering series, optional VAT, a QR
Platba payment code, PDF export and an invoice history with paid and overdue status. Electron, React, TypeScript, Vite.

![Template editor with a live invoice preview and QR Platba](docs/screenshot-editor.png)

## Download

Signed and notarized macOS builds are on the [Releases page](https://github.com/iamMikeLe/mkl_invoice_me/releases/latest):
`Invoice-Me-1.0.0-arm64.dmg` for Apple Silicon, `Invoice-Me-1.0.0-x64.dmg` for Intel.

## Run

```bash
npm install
npm run dev      # start the app with hot reload
npm run dist     # build a Windows installer into ./release
npm run dist:mac # build signed and notarized macOS .dmg files into ./release
npm run icon     # re-render public/icon.png from build/icon.svg
```

macOS builds are signed with the Developer ID in `package.json` and notarized; set `APPLE_KEYCHAIN_PROFILE` to a
`notarytool` keychain profile first.

## How it works

- **Templates** (sidebar → Templates) hold supplier, customer, line items, currency, VAT, due days and numbering patterns.
- **History** (sidebar → History) lists every exported invoice grouped by year with yearly totals, paid/unpaid/overdue
  status, and a full snapshot of the data. From there you can open the PDF, export it again, mark it paid,
  start a new invoice from the same template, or edit and reissue it under the same number.
- **Numbering**: patterns support `{YYYY}`, `{YY}`, `{MM}`, `{DD}` (from the issue date) and `{N}`, `{NN}`, `{NNN}`…
  (sequence number, zero-padded). The next number continues from the highest issued invoice with the same pattern,
  so `ML{YYYY}-{NN}` gives ML2026-01, ML2026-02, … and restarts every year. For your first invoice, type the number
  you want (e.g. ML2026-12) and the series continues from there.
- **VAT** (optional): tick *Charge VAT* in the Items section. Each item gets a rate (21 / 12 / 0 %), the invoice shows
  the taxable supply date (DUZP), a VAT summary per rate, and the total including VAT. VAT is calculated per rate
  from the summed bases.
- **Export PDF & record** prints the preview to A4 with Chromium (`webContents.printToPDF`) and adds it to history.
  Exporting a number that already exists replaces that history entry, after you confirm.
- **QR Platba**: generated from the bank account (Czech `number/bank` or IBAN), total, VS and due date.

![An issued invoice in the history](docs/screenshot-history.png)

Data is stored in the app data folder (`templates.json`, `invoices.json`): `~/Library/Application Support/Invoice Me/` on macOS, `%APPDATA%\Invoice Me\` on Windows.

## Your own details

On first launch the app creates its templates from `local/templates.json` if that file exists, otherwise from a
made-up example. `local/` is git-ignored, so your real supplier and customer details never reach the repository.
After the first launch the app keeps everything in its data folder, so the file is only needed for a fresh install.

To start from your own details, put an array of templates in `local/templates.json` (the same shape as
`electron/defaultTemplate.ts`), or start from the example and edit it in the app.

## License

MIT, see [LICENSE](LICENSE).
