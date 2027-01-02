# Monitoring — Detailed Architecture Guide (TypeScript / OpenTelemetry Metrics, Tracing & SLO Burn-Rate SRE)

## 1. Low-Cardinality Metrics, SLO Histogram Buckets & Trace Context

- Allowlist metric attributes strictly to bounded low-cardinality dimensions (`http.route` template, `http.request.method`, `status_class`, `dependency`); never attach `user_id`, `tenant_id`, raw URLs, or UUIDs to metric labels.
- Define explicit latency histogram bucket boundaries aligned to your SLO threshold (e.g., `[5, 10, 25, 50, 100, 250, 500, 1000, 2500]` ms) so p95/p99 PromQL quantiles remain accurate.
- Propagate W3C `traceparent` context across HTTP/queue boundaries and record `SpanStatusCode.ERROR` with sanitized error classes on every failing span.
- Attach canonical OpenTelemetry Resource attributes (`service.name`, `service.version`, `deployment.environment.name`) once at SDK boot so traces, metrics, and logs correlate seamlessly.
- Use head- or tail-based sampling policies that retain 100% of error and high-latency outlier traces while keeping steady-state 2xx trace volume within budget.

## 2. Multi-Window SLO Burn-Rate Alerts, PII Scrubbing & Graceful Flush

- Page on-call engineers exclusively on user-impacting multi-window SLO burn-rate conditions (e.g., 14.4x burn over 1h AND 5m for 99.9% availability) — route infrastructure saturation to low-urgency capacity tickets.
- Scrub authorization headers, cookies, tokens, and personal contact fields inside span/log processors before export so telemetry pipelines never become a secondary PII store.
- Invoke `await sdk.shutdown()` inside `SIGTERM`/`SIGINT` handlers with a bounded flush timeout so final failure spans and metric deltas leave the container before exit.
- Attach a direct runbook URL and rollback command to every paging alert definition; delete or tune any alert that fires without actionable remediation.
- Monitor telemetry pipeline health itself (dropped spans, OTLP export error rate, collector queue depth) so silent observability blind spots are caught early.
