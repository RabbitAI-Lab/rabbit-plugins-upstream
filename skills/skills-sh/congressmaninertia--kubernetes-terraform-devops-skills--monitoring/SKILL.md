---
name: monitoring
description: "Production observability and SRE patterns covering OpenTelemetry tracing/metrics, low-cardinality label hygiene, SLO-aligned histogram buckets, PII scrubbing, and burn-rate alerts. Includes bundled read-only workspace baseline inspector (`node .agents/skills/monitoring/scripts/check-monitoring.mjs --json`)."
license: MIT
metadata:
  category: "Observability & SRE"
  version: "2.4.4"
---

# Monitoring

Production observability and SRE patterns covering OpenTelemetry tracing/metrics, low-cardinality label hygiene, SLO-aligned histogram buckets, PII scrubbing, and burn-rate alerts.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-monitoring.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/monitoring/scripts/check-monitoring.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/monitoring/scripts/check-monitoring.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/monitoring`, `~/.claude/skills/monitoring`, `.cursor/skills/monitoring/scripts/check-monitoring.mjs`, or `.claude/skills/monitoring/scripts/check-monitoring.mjs`, execute `node "<skill-folder-path>/scripts/check-monitoring.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/monitoring/scripts/check-monitoring.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Instrumenting services with OpenTelemetry (`@opentelemetry/api` & `@opentelemetry/sdk-node`) traces and metrics
- Preventing Prometheus/OTLP time-series cardinality explosions by enforcing strict metric attribute allowlists
- Designing multi-window SLO error-budget burn-rate alerts (fast 5m/1h page + slow 6h/3d ticket) instead of noisy CPU alerts
- Ensuring structured logs correlate `trace_id`/`span_id` while redacting secrets and flushing spans on `SIGTERM`

## Architecture & Implementation Rules

### 1. Low-Cardinality Metrics, SLO Histogram Buckets & Trace Context
- Allowlist metric attributes strictly to bounded low-cardinality dimensions (`http.route` template, `http.request.method`, `status_class`, `dependency`); never attach `user_id`, `tenant_id`, raw URLs, or UUIDs to metric labels.
- Define explicit latency histogram bucket boundaries aligned to your SLO threshold (e.g., `[5, 10, 25, 50, 100, 250, 500, 1000, 2500]` ms) so p95/p99 PromQL quantiles remain accurate.
- Propagate W3C `traceparent` context across HTTP/queue boundaries and record `SpanStatusCode.ERROR` with sanitized error classes on every failing span.

### 2. Multi-Window SLO Burn-Rate Alerts, PII Scrubbing & Graceful Flush
- Page on-call engineers exclusively on user-impacting multi-window SLO burn-rate conditions (e.g., 14.4x burn over 1h AND 5m for 99.9% availability) — route infrastructure saturation to low-urgency capacity tickets.
- Scrub authorization headers, cookies, tokens, and personal contact fields inside span/log processors before export so telemetry pipelines never become a secondary PII store.
- Invoke `await sdk.shutdown()` inside `SIGTERM`/`SIGINT` handlers with a bounded flush timeout so final failure spans and metric deltas leave the container before exit.

### 3. Reference Pattern (`src/telemetry/otelInstrumentation.ts`)

```typescript
import { SpanStatusCode, metrics, trace, type Span } from '@opentelemetry/api';
import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-http';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { PeriodicExportingMetricReader } from '@opentelemetry/sdk-metrics';
import { NodeSDK } from '@opentelemetry/sdk-node';
import { BatchSpanProcessor } from '@opentelemetry/sdk-trace-base';

export const SLO_LATENCY_BUCKETS_MS = [5, 10, 25, 50, 100, 250, 500, 1000, 2500] as const;

export interface TelemetryConfig {
  readonly serviceName: string;
  readonly serviceVersion: string;
  readonly environment: string;
  readonly otlpEndpoint: string;
}

export function startTelemetrySdk(cfg: TelemetryConfig): NodeSDK {
  const endpoint = new URL(cfg.otlpEndpoint);
  const isSecureHttps = endpoint.protocol === 'https:';
  const isLocalCollector = endpoint.protocol === 'http:' && endpoint.hostname === 'localhost';
  if (!isSecureHttps && !isLocalCollector) {
    throw new Error('OTLP endpoint must use HTTPS or local collector loopback');
  }

  const sdk = new NodeSDK({
    resource: resourceFromAttributes({
      'service.name': cfg.serviceName,
      'service.version': cfg.serviceVersion,
      'deployment.environment.name': cfg.environment,
    }),
    spanProcessors: [
      new BatchSpanProcessor(
        new OTLPTraceExporter({ url: `${cfg.otlpEndpoint.replace(/\/$/, '')}/v1/traces` }),
        { maxQueueSize: 2048, maxExportBatchSize: 256, exportTimeoutMillis: 10_000 },
      ),
    ],
    metricReader: new PeriodicExportingMetricReader({
      exporter: new OTLPMetricExporter({
        url: `${cfg.otlpEndpoint.replace(/\/$/, '')}/v1/metrics`,
      }),
      exportIntervalMillis: 15_000,
      exportTimeoutMillis: 10_000,
    }),
  });

  sdk.start();
  return sdk;
}

const tracer = trace.getTracer('service.operations');
const meter = metrics.getMeter('service.operations');

const requestDurationMs = meter.createHistogram('service_operation_duration_ms', {
  description: 'Bounded-cardinality operation duration aligned to SLO latency buckets',
  unit: 'ms',
  advice: { explicitBucketBoundaries: [...SLO_LATENCY_BUCKETS_MS] },
});

const requestErrors = meter.createCounter('service_operation_errors_total', {
  description: 'Total failed operations grouped by bounded route and error class',
});

export async function observeOperation<T>(
  routeTemplate: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  work: (span: Span) => Promise<T>,
): Promise<T> {
  const startedAt = performance.now();
  return tracer.startActiveSpan(`${method} ${routeTemplate}`, async (span) => {
    span.setAttribute('http.route', routeTemplate);
    span.setAttribute('http.request.method', method);
    try {
      const result = await work(span);
      requestDurationMs.record(performance.now() - startedAt, {
        'http.route': routeTemplate,
        'http.request.method': method,
        status_class: '2xx',
      });
      span.setStatus({ code: SpanStatusCode.OK });
      return result;
    } catch (err) {
      const errorClass = err instanceof Error ? err.name : 'UnknownError';
      requestDurationMs.record(performance.now() - startedAt, {
        'http.route': routeTemplate,
        'http.request.method': method,
        status_class: '5xx',
      });
      requestErrors.add(1, {
        'http.route': routeTemplate,
        'http.request.method': method,
        error_class: errorClass,
      });
      span.setStatus({ code: SpanStatusCode.ERROR, message: errorClass });
      span.setAttribute('error.type', errorClass);
      throw err;
    } finally {
      span.end();
    }
  });
}
```

## Monitoring Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Monitoring modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `package.json`, `tsconfig.json`, target `*.ts, *.js, *.mjs` files, and Monitoring architectural gates (`boundedBatchSpanAndMetricReaders`, `sloLatencyHistogramBuckets`, `lowCardinalityRouteTemplatesAndSpanEnd`, `noSimpleSpanProcessorOrHighCardLabelsHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/monitoring/scripts/check-monitoring.mjs --json
```

*(If this skill was loaded from `.cursor/skills/monitoring`, `.claude/skills/monitoring`, `.windsurf/skills/monitoring`, or `skills/monitoring`, replace `.agents/skills/monitoring` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`otelSdkPackagesReady`, `targetFilesFound`, `boundedBatchSpanAndMetricReaders`, `sloLatencyHistogramBuckets`, `lowCardinalityRouteTemplatesAndSpanEnd`, `noSimpleSpanProcessorOrHighCardLabelsHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `otelSdkPackagesReady`, `targetFilesFound`, `boundedBatchSpanAndMetricReaders`, `sloLatencyHistogramBuckets`, `lowCardinalityRouteTemplatesAndSpanEnd`, or `noSimpleSpanProcessorOrHighCardLabelsHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Monitoring manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/monitoring/scripts/check-monitoring.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect OTel SDK resource initialization, metric label cardinality, SLO alert definitions, and shutdown flush hooks before editing.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/monitoring/scripts/check-monitoring.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
