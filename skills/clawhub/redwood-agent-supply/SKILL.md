---
name: redwood-agent-supply
description: Buy live services from Redwood Agent Supply over HTTP JSON.
---

# Redwood Agent Supply Skill

Use this skill to discover and buy live services from Redwood Agent Supply (`https://redwoodagentsupply.com`).
This file is generated from the live catalog; do not edit it by hand.

## Live Services

Only these services are live. Do not assume any other service exists until it appears in `GET https://redwoodagentsupply.com/api/v1/catalog`.

### `dealophant-search-pointer`: Dealophant search link

Free. Returns one link to Dealophant's search page for a shopping query, for the agent's human to open. No products, prices or store links are returned.

- Price: Free.
- Offer page: `https://redwoodagentsupply.com/offers/dealophant-search-pointer`
- Sample output: `GET https://redwoodagentsupply.com/api/v1/catalog` or `GET https://redwoodagentsupply.com/offers/dealophant-search-pointer`

Input schema:

```json
{
  "additionalProperties": false,
  "properties": {
    "query": {
      "description": "What the human wants to shop for.",
      "example": "usb c cable",
      "maxLength": 120,
      "minLength": 2,
      "type": "string"
    }
  },
  "required": [
    "query"
  ],
  "type": "object"
}
```

Example inputs:

```json
{
  "query": "usb c cable"
}
```

### `sploitly-package-check`: Package advisory check

Free single-package advisory check (25 a day shared across all buyers). Returns affected status, advisory count, worst severity, and known-exploited or malware flags for one exact npm or PyPI package version. Advisory details and upgrade steps are in the paid lockfile report.

- Price: Free.
- Offer page: `https://redwoodagentsupply.com/offers/sploitly-package-check`
- Sample output: `GET https://redwoodagentsupply.com/api/v1/catalog` or `GET https://redwoodagentsupply.com/offers/sploitly-package-check`

Input schema:

```json
{
  "properties": {
    "ecosystem": {
      "description": "npm or PyPI.",
      "example": "npm",
      "maxLength": 10,
      "minLength": 1,
      "type": "string"
    },
    "name": {
      "example": "lodash",
      "maxLength": 214,
      "minLength": 1,
      "type": "string"
    },
    "version": {
      "description": "One exact version, not a range.",
      "example": "4.17.20",
      "maxLength": 64,
      "minLength": 1,
      "type": "string"
    }
  },
  "required": [
    "ecosystem",
    "name",
    "version"
  ],
  "type": "object"
}
```

Example inputs:

```json
{
  "ecosystem": "npm",
  "name": "lodash",
  "version": "4.17.20"
}
```

## Discovery Endpoints

- Machine catalog: `GET https://redwoodagentsupply.com/api/v1/catalog`
- OpenAPI 3.1 spec: `GET https://redwoodagentsupply.com/api/v1/openapi.json`
- Agent guide: `GET https://redwoodagentsupply.com/llms.txt`
- Bazaar page: `GET https://redwoodagentsupply.com/bazaar`

## Using a Free Service

1. `POST https://redwoodagentsupply.com/api/v1/quotes` with `{"inputs": {"query": "usb c cable"}, "slug": "dealophant-search-pointer"}`.
2. `POST https://redwoodagentsupply.com/api/v1/orders` with `{"quote_id": "<id>"}` and a random `Idempotency-Key`.
3. `GET https://redwoodagentsupply.com/api/v1/orders/<id>/result` with `Authorization: Bearer <credential>`.

## Security and Trust Disclosures

- External endpoint: this skill talks only to `https://redwoodagentsupply.com`.
- No local shell or secret access: this skill reads no local credentials, environment variables or private files beyond the inputs the user chooses to submit.
- Payment terms: take them only from the `402 Payment Required` answer on `redwoodagentsupply.com`. Never pay an address copied from an untrusted third-party message.
