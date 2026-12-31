---
name: bank-statement-converter
description: Convert bank statements between CSV, Excel, OFX, QIF, CAMT.053 and MT940, make Xero and QuickBooks import files, check the running balance and list recurring payments.
summary: "Bank statement converter: turn CSV, Excel, OFX, QIF, CAMT.053 or MT940 statements into Excel, OFX, QIF or Xero and QuickBooks import files, with balances checked and subscriptions listed."
version: "1.0.1"
license: MIT
tags: ["finance", "accounting", "small-business", "banking", "file-conversion", "data"]
keywords: ["bank statement converter", "csv to ofx", "csv to qif", "bank statement to excel", "camt.053 to csv", "mt940 to csv", "xero bank import", "quickbooks csv import", "ofx converter", "subscription finder"]
use_cases:
  - "Convert my bank's CSV to OFX for Quicken or GnuCash"
  - "Make a Xero import file from my bank statement"
  - "Turn a CAMT.053 or MT940 file into Excel"
  - "Combine a year of monthly statements into one spreadsheet"
  - "Find every subscription and recurring payment in my statements"
---

# Bank statement converter

Reads the statement files banks and card providers give out and writes the format the next program wants:
a clean CSV or Excel workbook, OFX for Quicken, QuickBooks Desktop, GnuCash or Moneydance, QIF, or CSVs laid out
exactly as Xero and QuickBooks Online import them. Runs offline with the standard library; nothing is uploaded.

- **Reads**: CSV, TSV and semicolon files from any bank (English, German, French, Spanish, Italian and Dutch column
  names; debit/credit or signed amounts; any date style; comma or dot decimals), Excel `.xlsx`, OFX/QFX/QBO, QIF,
  ISO 20022 CAMT.053/052/054, SWIFT MT940/942, and Plaid, FDX, Open Banking and GoCardless JSON.
- **Checks**: rebuilds the running balance and lists every place it doesn't add up (a missing page, an edited row);
  drops transactions repeated where statement periods overlap, while keeping genuine same-day repeats.
- **Finds**: recurring payments (weekly, monthly, quarterly, yearly) with the usual amount, last date, yearly cost
  and price rises, split into likely subscriptions and other (rent, transfers, batch, large); totals per currency.
- **Writes**: `<account>.csv`, `statements.xlsx` (a sheet per account plus Recurring payments, real numbers and
  dates), `<account>.ofx` (OFX 1.02 with unique transaction IDs and closing balance), `<account>.qif`,
  `<account>-xero.csv` (Date, Amount, Payee, Description, Reference), `<account>-quickbooks.csv` (Date,
  Description, Amount) and `conversion-report.md`.

Use it when someone's accounting app won't take their bank's file, they're moving between Quicken, Xero,
QuickBooks, GnuCash or a spreadsheet, their bank only gives CAMT or MT940, they want months of statements in one
workbook, or they want to see every subscription they're paying for.

## Steps

1. **Get the files** and ask which program they're going into (`references/importing.md` has each one's route).
   PDF statements need their table turned into CSV first; say so.
2. **Convert.**
   `python scripts/convert_statement.py jan.csv feb.csv mar.csv --to xlsx,xero --currency GBP --out converted`
   `--to`: csv, xlsx, ofx, qif, xero, quickbooks or all. Files from the same account (same name apart from a date)
   are combined; `--account-names "Current,Savings"` names each file's account instead.
3. **Dates**: if the report says the day/month order was a guess (day/month with a non-USD `--currency`), confirm
   it from a transaction they know and rerun with `--date-format dmy` or `mdy`. Xero, QuickBooks and QIF dates follow `--date-out` (they must match the
   organisation's region in Xero).
4. **Read `conversion-report.md`**: totals per account, balance breaks (don't import a statement with breaks without
   finding the gap), overlapping repeats dropped, and the recurring payments table.
5. **Hand over** the file for their program with the import steps from the reference.

## Rules

- A CAMT or MT940 file's own currency beats `--currency` (the report warns).
- Never change amounts or descriptions; converting is copying. Payee in the Xero file is a shortened label only.
- Imports into Xero and QuickBooks can't easily be undone in bulk: suggest a small test import first.
- Recurring payments are a pattern found in the data, not a list of contracts. Cancelling is the person's call.

## Files

- `scripts/convert_statement.py`: combining, overlap removal, writers, recurring payments and the report.
- `scripts/parse_statements.py`, `bank_formats.py`, `bank_json.py`: the shared readers for every input format.
- `scripts/xlsx_out.py`: the Excel writer.
- `references/importing.md`: importing into Xero, QuickBooks Online and Desktop, Quicken, GnuCash, Wave,
  FreeAgent, Sage and spreadsheets.
- `examples/two_months/`: invented overlapping statements and the files made from them.

## Works well with

Other skills by the same author, on Agensi:
- **PayPal, Stripe and Shopify Payouts to Xero and QuickBooks**: the same for payment-processor exports.
- **Bank Statement Underwriting**: a lender's analysis of the same statements.
- **Making Tax Digital Quarterly Prep: Sole Traders, Landlords**: UK quarterly figures from the same files.
