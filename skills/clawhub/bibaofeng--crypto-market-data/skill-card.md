## Description:

Query real-time and historical cryptocurrency market data via CoinGecko through AIsa, including prices, charts, OHLC candles, token contract lookups, market rankings, exchange data, categories, trending searches, and crypto news.

This skill is ready for commercial/non-commercial use.

## Publisher:

[bibaofeng](https://clawhub.ai/user/bibaofeng)

### License/Terms of Use:

MIT-0

## Use Case:

Developers, analysts, and agent workflows use this skill for read-only cryptocurrency market research, price tracking, token lookup, portfolio analysis, exchange research, and market-cap screening from a CLI.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Using this skill sends the AISA_API_KEY and requested crypto identifiers, contract addresses, exchange IDs, and market-data queries to AIsa.

Mitigation: Use an appropriate AIsa key for the environment, avoid submitting sensitive or unnecessary query data, and install only where that data sharing is acceptable.

Risk: The manifest description is broader than the documented crypto-only scope and could be mistaken for equities, dividends, or traditional finance support.

Mitigation: Use the skill only for cryptocurrency market data and route stocks, dividends, and other traditional finance tasks to a purpose-built source.

## Reference(s):

- [AIsa](https://aisa.one)
- [AIsa CoinGecko API Reference](https://aisa.one/docs/api-reference)
- [Agent Skills Specification](https://agentskills.io/specification)

## Skill Output:

**Output Type(s):** [text, shell commands, configuration, guidance]

**Output Format:** [Markdown guidance with shell commands; CLI execution returns JSON on stdout.]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Requires Python 3 and AISA_API_KEY; outputs reflect CoinGecko-backed AIsa API responses.]

## Skill Version(s):

1.0.1 (source: frontmatter and server release metadata)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
