## Description:

Fetches live cryptocurrency prices, market data, historical trends, and comparative analysis via the CoinGecko public API and returns structured JSON.

This skill is ready for commercial/non-commercial use.

## Publisher:

[andrey198224](https://clawhub.ai/user/andrey198224)

### License/Terms of Use:

MIT-0

## Use Case:

Developers and agents use this skill to fetch current cryptocurrency prices, market overviews, historical price data, and side-by-side coin comparisons for crypto-specific requests.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: The skill queries CoinGecko over the network and can be affected by API outages, latency, or rate limits.

Mitigation: Run the scripts only for crypto-specific requests, batch coin queries when possible, and retry later if CoinGecko rate limits or fails.

Risk: The requests dependency is not pinned to an exact version.

Mitigation: Install the skill in a virtual environment or container and pin dependencies before use in controlled environments.

Risk: Live market outputs may be mistaken for financial advice or portfolio tracking.

Mitigation: Treat results as informational market data, verify important figures against trusted sources, and avoid relying on the output as financial advice.

## Reference(s):

- [Crypto Market API Reference](references/REFERENCE.md)
- [Example Workflows](references/EXAMPLES.md)
- [CoinGecko API Documentation](https://www.coingecko.com/en/api/documentation)
- [Crypto Market on ClawHub](https://clawhub.ai/andrey198224/skills/crypto-market-data)

## Skill Output:

**Output Type(s):** [JSON, Shell commands, Guidance]

**Output Format:** [Structured JSON from Python scripts, with concise agent guidance when interpreting results]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Requires Python 3.8+, requests, internet access, and CoinGecko coin IDs rather than ticker symbols.]

## Skill Version(s):

1.0.0 (source: server release metadata)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
