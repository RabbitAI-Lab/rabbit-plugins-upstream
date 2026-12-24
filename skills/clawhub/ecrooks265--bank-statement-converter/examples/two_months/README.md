# Example: two overlapping UK statements

`current-2026-01.csv` and `current-2026-02.csv` are invented exports of one current account (paid out / paid in
columns, running balance, dd/mm/yyyy). The February file starts on 26 January, so six days appear in both.

    python scripts/convert_statement.py examples/two_months/current-2026-01.csv examples/two_months/current-2026-02.csv --to csv,xero,quickbooks --currency GBP --date-format dmy --out examples/two_months/output

The repeated days are kept once (two identical £5.00 Tesco payments on the same day stay, because both are in one
file), the balance is proven row by row, and the report lists Netflix, the gym and the weekly veg box as recurring
payments. (The gym's price rise comes in March, so a longer history would show it under Price changes.) Add `xlsx` or `ofx` to `--to` for those files.
