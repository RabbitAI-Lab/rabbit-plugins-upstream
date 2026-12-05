# Paddle access policy

An access policy limits which endpoints Paddle connections may call through Maton. Change it only when the user asks; see the Connections section of SKILL.md. Also at https://docs.maton.ai/paddle#permissions.

## Read-only access policy

The rules the Maton console saves when the user picks **Read** for Paddle: its 70 read-only endpoints. Endpoints Maton has found to return credentials, start jobs, or spend credits are left out; a few reads that can change state or return a secret depending on their parameters stay in, and their descriptions say how. Save them as `policy.json` and pass `--access-policy-file policy.json` to `maton connection create` or `maton connection update`; trim or extend them when the user wants narrower or wider access.

```bash
maton connection create paddle --access-policy-file policy.json
maton connection update {connection_id} --access-policy-file policy.json
```

```json
{
  "allow": [
    {"method": "GET", "path": "account"},
    {"method": "GET", "path": "customers/{id}/addresses"},
    {"method": "GET", "path": "customers/{id}/addresses/{id}"},
    {"method": "GET", "path": "adjustments"},
    {"method": "GET", "path": "adjustments/{id}/credit-note"},
    {"method": "GET", "path": "customers/{id}/businesses"},
    {"method": "GET", "path": "customers/{id}/businesses/{id}"},
    {"method": "GET", "path": "checkout-domains"},
    {"method": "GET", "path": "checkout-domains/{id}"},
    {"method": "GET", "path": "countries"},
    {"method": "GET", "path": "currencies"},
    {"method": "GET", "path": "customers"},
    {"method": "GET", "path": "customers/{id}"},
    {"method": "GET", "path": "customers/{id}/credit-balances"},
    {"method": "GET", "path": "discount-groups"},
    {"method": "GET", "path": "discount-groups/{id}"},
    {"method": "GET", "path": "discounts"},
    {"method": "GET", "path": "discounts/{id}"},
    {"method": "GET", "path": "event-types"},
    {"method": "GET", "path": "events"},
    {"method": "GET", "path": "ips"},
    {"method": "GET", "path": "metrics/active-subscribers"},
    {"method": "GET", "path": "metrics/chargebacks"},
    {"method": "GET", "path": "metrics/checkout-conversion"},
    {"method": "POST", "path": "metrics/explore"},
    {"method": "GET", "path": "metrics/explore/entities"},
    {"method": "GET", "path": "metrics/monthly-recurring-revenue"},
    {"method": "GET", "path": "metrics/monthly-recurring-revenue-change"},
    {"method": "GET", "path": "metrics/refunds"},
    {"method": "GET", "path": "metrics/revenue"},
    {"method": "GET", "path": "notifications/{id}/logs"},
    {"method": "GET", "path": "notifications"},
    {"method": "GET", "path": "notifications/{id}"},
    {"method": "GET", "path": "customers/{id}/payment-methods"},
    {"method": "GET", "path": "customers/{id}/payment-methods/{id}"},
    {"method": "GET", "path": "prices"},
    {"method": "GET", "path": "prices/{id}"},
    {"method": "POST", "path": "pricing-preview"},
    {"method": "GET", "path": "products"},
    {"method": "GET", "path": "products/{id}"},
    {"method": "GET", "path": "reports"},
    {"method": "GET", "path": "reports/{id}"},
    {"method": "GET", "path": "reports/{id}/download-url"},
    {"method": "GET", "path": "settings/balance-currency"},
    {"method": "GET", "path": "settings/checkout-features"},
    {"method": "GET", "path": "settings/checkout-payment-methods"},
    {"method": "GET", "path": "settings/checkout-recovery"},
    {"method": "GET", "path": "settings/checkout-styles-overlay"},
    {"method": "GET", "path": "settings/checkout-url"},
    {"method": "GET", "path": "settings/currency-conversions"},
    {"method": "GET", "path": "settings/statement-descriptor"},
    {"method": "GET", "path": "settings/tax"},
    {"method": "GET", "path": "simulations/{id}/runs/{id}/events"},
    {"method": "GET", "path": "simulations/{id}/runs/{id}/events/{id}"},
    {"method": "GET", "path": "simulations/{id}/runs"},
    {"method": "GET", "path": "simulations/{id}/runs/{id}"},
    {"method": "GET", "path": "simulation-types"},
    {"method": "GET", "path": "simulations"},
    {"method": "GET", "path": "simulations/{id}"},
    {"method": "GET", "path": "subscriptions/{id}/history"},
    {"method": "GET", "path": "subscriptions"},
    {"method": "GET", "path": "subscriptions/{id}"},
    {"method": "POST", "path": "subscriptions/{id}/charge/preview"},
    {"method": "PATCH", "path": "subscriptions/{id}/preview"},
    {"method": "GET", "path": "transactions"},
    {"method": "POST", "path": "transactions/preview"},
    {"method": "GET", "path": "transactions/{id}"},
    {"method": "GET", "path": "transactions/{id}/invoice"},
    {"method": "GET", "path": "verifications"},
    {"method": "GET", "path": "verifications/{id}"}
  ],
  "deny": []
}
```

## Endpoints

The read endpoints in this policy are listed with descriptions at https://docs.maton.ai/paddle#permissions. To narrow or widen access, change the rules above; a path is relative to the app, and `{id}` matches one path segment.
