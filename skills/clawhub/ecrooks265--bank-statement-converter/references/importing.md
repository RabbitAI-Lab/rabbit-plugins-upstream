# Importing the converted files

Menu names change between versions; these are the usual routes. Try a small file first.

| Program | Use | Where |
|---|---|---|
| Xero | `-xero.csv` (or `.ofx`) | Accounting, Bank accounts, the account, Import a statement. Dates must match the organisation's region (dd/mm/yyyy in UK, AU, NZ; mm/dd/yyyy in US): set `--date-out`. Xero skips lines it has already imported. |
| QuickBooks Online | `-quickbooks.csv` (3-column) or `.ofx` | Transactions, Bank transactions, Upload transactions (Link account, Upload from file). Pick the date format it shows. |
| QuickBooks Desktop | `.ofx` (rename to `.qbo` only if it insists) | File, Utilities, Import, Web Connect Files. |
| Quicken | `.ofx` (or `.qif` for older versions) | File, File Import, Web Connect / QIF. |
| GnuCash | `.ofx` or `.qif` | File, Import, Import OFX/QFX or QIF. |
| Moneydance, Banktivity, MoneyMoney | `.ofx` | File, Import. |
| Wave | `.csv` (date, description, amount) | Transactions, More, Upload a bank statement. |
| FreeAgent, Sage, Zoho Books | `.ofx` or `.csv` | Banking, Upload statement. |
| Excel, Numbers, Google Sheets | `statements.xlsx` or `.csv` | Open. |

## About the formats

- **OFX** is the most widely accepted. Stable transaction IDs (FITID) stop double imports in programs that check
  them. The account ID is the account number or IBAN found in the file, else the file name; bank ID is 000000000.
- **QIF** is older and has no IDs or balances; use it only for programs without OFX.
- **Xero CSV** columns: Date, Amount (negative = money out), Payee, Description, Reference.
- **QuickBooks CSV** uses the 3-column layout: the 4-column credit/debit layout flips between bank and card accounts.

## When an import is refused

- Dates read wrongly: the date order doesn't match the program's setting; rerun with `--date-out`.
- "No transactions found": the file is for a different account type (card vs bank) or the period is already imported.
- Duplicates after import: the program doesn't check IDs; delete the import and use the OFX instead of CSV.
