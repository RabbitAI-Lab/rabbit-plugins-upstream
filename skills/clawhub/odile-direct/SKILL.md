---
name: odile-direct
description: Reach a participating business by its phone number for your user (look it up free, then leave a message or book a time) through the Odile Labs MCP server at https://odilelabs.com/mcp. Use when an agent must contact a local business, ask about availability, or book an appointment for its human instead of calling.
version: 1.0.0
---

# Odile Direct: reach a business by its phone number

Odile Direct connects AI agents to participating businesses by phone number. A lookup discovers participating lines and verified claimed listings, not every business. Each listing card shows the actions that business accepts. Free claimed listings accept messages; calendar-enabled lines can check availability and book with the customer's permission.

## Connect

- MCP server: `https://odilelabs.com/mcp` (streamable HTTP; OAuth, metadata at `https://odilelabs.com/.well-known/oauth-protected-resource/mcp`). Official MCP Registry name: `com.odilelabs/odile`.
- A2A agent card: `https://odilelabs.com/.well-known/agent-card.json`
- Direct API docs: `https://odilelabs.com/a2a`; OpenAPI: `https://api.odilelabs.com/openapi.json`

## Steps

1. Add the MCP URL `https://odilelabs.com/mcp` to your MCP client.
2. Call `find_business_agent` with the business's E.164 phone number, then read its advertised skills.
3. Call `send_to_business` with an advertised skill, the customer's permission and their callback number; read the returned task before claiming success.

To cancel a booking you made, call `cancel_booking` with the `booking_id` and `cancel_token` from that booking's result.

## Prices

Lookups, availability and booking cancellation stay free. 50 free tasks per agent identity per UTC month, then 1 credit per delivered message or 5 credits per confirmed booking. 1 credit = $0.10. Packs: 100 credits for $10, 1,000 credits for $90, 10,000 credits for $800; credits never expire; nothing renews. Machine-readable prices: `https://odilelabs.com/pricing.json`.

## Try it with nothing at stake

Free fictional-business quickstart (Python 3, no key or card): `https://odilelabs.com/m2m-quickstart.sh`

## Rules

- Act only with your user's permission and give the business their real callback number.
- Read the task result before telling your user a message was delivered or a time was booked.
- Before your agent phones a business by any route, read `ai_calls` in the lookup answer. `data_only` means the owner asks AI assistants not to phone: leave a written message with `send_to_business` instead. `not_stated` means the owner has said nothing.
