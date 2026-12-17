# Gemini Smoke Test

Create a standalone HTML system map using the local Diagram Generator instruction pack.

Attach or paste these files if Gemini cannot read local files:

- `GEMINI.md`
- `resources/generation-rules.md`
- `resources/diagram-ir.md`
- `examples/automatic.json`
- `resources/template.html`

## Requirements

- Use `html-first` mode.
- For new architecture diagrams and requested redesigns, start with `examples/automatic.json`, write the semantic JSON, and run `node scripts/render-diagram.mjs input.json output.html`. Use `resources/template.html` for precise coordinate edits and specialized diagrams.
- Use the atlas-style visual system.
- Return one complete HTML document.
- Keep visible text in English.
- Include export controls and the notes rail.
- Do not include draw.io controls unless explicitly requested.
- Do not leave placeholder text.

## Brief

- Browser and mobile clients use CDN and WAF.
- API gateway routes requests into Kubernetes services.
- OIDC provider issues and validates tokens.
- Services include user, order, payment, catalog, and notification.
- PostgreSQL, Redis, Kafka, and object storage provide durable and cached state.
- Payment processor is an external dependency.
- Monitoring stack receives metrics, logs, traces, and alerts.

## Self-Check

After generating the diagram, run the output checker against the generated
file and fix anything it reports before delivering it:

```bash
node scripts/check-diagram.mjs <generated-file.html>
```

The run must end with `check-diagram: PASSED` with zero errors.

For automatically rendered diagrams, also run `node scripts/browser-check.mjs <generated-file.html> screenshots` and inspect the screenshots.

If the environment cannot execute local Node scripts, fall back to `resources/template.html`, generate the HTML manually, and state in your reply that the automated render and checker were not run.
