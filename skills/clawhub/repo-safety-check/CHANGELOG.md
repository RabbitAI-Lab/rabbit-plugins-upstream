# Changelog

## 0.1.0 (unreleased)

First version.

- Read-only audit of public GitHub repositories: secrets in every commit (gitleaks, with a weaker built-in
  fallback), risky files ever committed, personal details, commit email addresses, GitHub Pages and hosted
  service addresses, GitHub security settings, internal-looking documents.
- `--deep`: install with install scripts off, `npm audit`, and (unless `--no-build`) the project's own build and
  tests in a temporary copy.
- `--local PATH` to check a clone before publishing. `--json` output. `--gists`, `--user`, `--include-forks`,
  `--name`, `--config`, `--no-network`, `--strict`.
- Works as an OpenClaw skill, a Claude Code skill and a plain command.
