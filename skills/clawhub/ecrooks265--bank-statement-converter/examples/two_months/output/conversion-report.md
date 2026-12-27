# Statement conversion report

## current

- 17 transactions, 2026-01-03 to 2026-02-25, from current-2026-01.csv, current-2026-02.csv.
- Money in 4,200.00; money out 610.16; net 3,589.84; closing balance 4,589.84.
- 3 transactions appeared in two overlapping files and were kept once.
- Running balance checked: every row adds up.

## Recurring payments (subscriptions, bills, memberships)

| Merchant | How often | Seen | Usual amount | Last paid | About per year | Price changes |
|---|---|---|---|---|---|---|
| Riverford Veg Box | weekly | 8 | 22.40 | 2026-02-24 | 1,164.80 | - |
| Puregym Ltd Ref | monthly | 2 | 24.99 | 2026-02-15 | 299.88 | - |
| Netflix.Com | monthly | 2 | 10.99 | 2026-02-03 | 131.88 | - |

About 1,596.56 a year in total. A payment needs two or more occurrences at a steady interval to show here, so new subscriptions and yearly ones may need a longer history.

Written: csv, quickbooks, xero in `examples/two_months/output`.
