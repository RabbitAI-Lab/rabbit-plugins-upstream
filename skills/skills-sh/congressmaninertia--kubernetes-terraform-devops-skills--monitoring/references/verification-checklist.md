# Monitoring — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] OpenTelemetry SDK initializes bounded `BatchSpanProcessor` and `PeriodicExportingMetricReader` with explicit `service.name`/`service.version`.
- [ ] Every metric counter and histogram enforces low-cardinality templated route labels (zero user/request IDs in labels).
- [ ] Alert definitions implement multi-window SLO error-budget burn-rate rules with linked runbooks.

## 2. Runtime & Reliability Verification

- [ ] In-memory OTel span/metric exporter tests verify `2xx` and `5xx` error paths record exact attributes without leaking exception secrets.
- [ ] `SIGTERM` shutdown flushes buffered spans and metrics cleanly within the container grace period.
- [ ] Active time-series cardinality under simulated multi-tenant traffic remains strictly constant.
