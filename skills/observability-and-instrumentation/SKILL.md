---
name: observability-and-instrumentation
description: Instruments code so production behavior is visible and diagnosable. Use when adding logging, metrics, tracing, dashboards, or alerting, including OpenTelemetry, Prometheus, request IDs on every log line, SLOs, and burn-rate alerts. Use when shipping any feature that runs in production and you need evidence it works. Use when production issues are reported but you can't tell what happened from the available data, or when a scheduled job or data pipeline could stop or serve stale data without anyone noticing.
---

# Observability and Instrumentation

## Overview

Code you can't observe is code you can't operate. Observability is the ability to answer "what is the system doing and why?" from the outside, using the telemetry the code emits. Instrumentation is not a post-launch add-on — it's written alongside the feature, the same way tests are. If a feature ships without telemetry, the first user-reported bug becomes archaeology instead of a query.

## When to Use

- Building any feature that will run in production
- Adding a new service, endpoint, background job, or external integration
- A production incident took too long to diagnose ("we couldn't tell what happened")
- Setting up or reviewing alerting rules
- Reviewing a PR that adds I/O, retries, queues, or cross-service calls

**NOT for:**
- Diagnosing a failure happening right now — use the `debugging-and-error-recovery` skill (observability is what makes that skill fast next time)
- Profiling and optimizing measured slowness — use the `performance-optimization` skill
- Launch-day monitoring checklists and rollback triggers — see the `shipping-and-launch` skill; this skill covers the instrumentation that feeds them

## Process

### 1. Define "working" before instrumenting

Telemetry without a question is noise. Before adding any instrumentation, write down 2–4 questions an on-call engineer will ask about this feature:

```
FEATURE: checkout payment retry
QUESTIONS ON-CALL WILL ASK:
1. What fraction of payments succeed on first attempt vs after retry?
2. When a payment fails permanently, why? (provider error? timeout? validation?)
3. Is the payment provider slower than usual?
→ Every signal below must help answer one of these.
```

If you can't name the questions, you're not ready to instrument — you'll log everything and learn nothing.

**Make the questions your first edit.** Before touching the code, write them into the runbook on-call reads (`OPERATIONS.md`, `docs/runbooks/…`) under a heading such as "Questions on-call will ask"; if there is no runbook, start one. A list kept only in your reasoning doesn't count: nobody else can see it to add the question you missed. As you build, add to each question the signal that answers it. The list decides what you build. Questions you add to the runbook after the code only describe what you built, and a question the code can't answer never makes it onto the list.

### 2. Pick the right signal for each question

| Signal | Answers | Cost profile | Example |
|---|---|---|---|
| **Structured log** | "What happened in this specific case?" | Per-event; grows with traffic | `payment_failed` with provider error code |
| **Metric** | "How often / how fast, in aggregate?" | Fixed per series; cheap to query | p99 latency of provider calls |
| **Trace** | "Where did time go across services?" | Per-request; usually sampled | One slow checkout, broken down by hop |

Rule of thumb: metrics tell you **that** something is wrong, traces tell you **where**, logs tell you **why**.

### 3. Structured logging

Log events, not prose. Every log line is a JSON object with a stable event name and machine-readable fields:

```typescript
// BAD: string interpolation — unqueryable, inconsistent
logger.info(`Payment ${id} failed for user ${userId} after ${n} retries`);

// GOOD: stable event name + structured fields
logger.warn({
  event: 'payment_failed',
  paymentId: id,
  provider: 'stripe',
  errorCode: err.code,
  attempt: n,
}, 'payment failed');
```

**Log levels — use them consistently:**

| Level | Meaning | On-call action |
|---|---|---|
| `error` | Invariant broken; someone may need to act | Investigate |
| `warn` | Degraded but handled (retry succeeded, fallback used) | Watch for trends |
| `info` | Significant business event (order placed, job finished) | None |
| `debug` | Diagnostic detail | Off in production by default |

**Log errors under the logger's error key.** An `Error`'s `message` and `stack` are non-enumerable: `JSON.stringify(err)` keeps only custom fields such as `code`, so `logger.error({ error: err })` logged `{"code":"ETIMEDOUT"}` with no message or stack. pino's serializer handles the `err` key: `logger.error({ err }, 'payment failed')` logged `type`, `message`, `stack`, and `code`.

**Correlation IDs are mandatory.** Generate (or accept) a request ID at the system boundary and attach it to every log line, span, and outbound call. Without it, you cannot reconstruct a single request from interleaved logs. An inbound ID is client-controlled input: accept it only if it matches the expected format, or generate a new one:

```typescript
// Express: child logger per request, ID propagated downstream
const REQUEST_ID = /^[A-Za-z0-9._-]{8,128}$/;

app.use((req, res, next) => {
  const inbound = req.get('x-request-id');
  req.id = inbound && REQUEST_ID.test(inbound) ? inbound : crypto.randomUUID();
  req.log = logger.child({ requestId: req.id });
  res.setHeader('x-request-id', req.id);
  next();
});
```

If the service runs OpenTelemetry (step 5), the trace ID already is the correlation ID: it travels in the W3C `traceparent` header, and the pino and winston instrumentations add `trace_id` and `span_id` to every log line. Use those, and keep `x-request-id` only for callers outside the trace.

**Never log secrets, tokens, passwords, or full PII.** This is a hard rule from the `security-and-hardening` skill — telemetry pipelines are a classic data-leak path. Allowlist fields; don't log whole request bodies. Add redaction as a safety net, not a substitute: `pino({ redact: ['req.headers.authorization', '*.password'] })` masked exactly those paths, and the email address in the same object went through unchanged.

### 4. Metrics

For request-driven services, instrument **RED** on every endpoint and every external dependency: **R**ate (requests/sec), **E**rrors (failure rate), **D**uration (latency histogram, not average). For resources (queues, pools, hosts), use **USE**: **U**tilization, **S**aturation, **E**rrors.

As with tracing, the vendor-neutral path is the OpenTelemetry metrics API (same SDK and context as step 5). The example below uses Prometheus' `prom-client` — one common backend choice, not the only one; the RED/USE and cardinality rules are identical either way.

```typescript
import { Histogram } from 'prom-client';

const httpDuration = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration',
  labelNames: ['method', 'route', 'status_class'],  // '2xx', not '200'
  buckets: [0.05, 0.1, 0.25, 0.3, 0.5, 1, 2.5, 5],  // include the SLO threshold (0.3 s here)
});

app.use((req, res, next) => {
  const end = httpDuration.startTimer();
  res.on('finish', () => end({
    method: req.method,
    route: req.route ? req.baseUrl + req.route.path : 'unmatched',  // the template, never req.originalUrl
    status_class: `${Math.floor(res.statusCode / 100)}xx`,
  }));
  next();
});
```

The route label is where cardinality usually leaks in. After 500 requests to `/api/tasks/<uuid>` and 100 scanner hits on random paths, labeling by `req.originalUrl` produced 600 series; the route template with an `unmatched` fallback produced 2.

**Cardinality is the failure mode.** Every unique label combination is a separate time series. Labels must come from small, fixed sets (route template, status class, provider name). Never use user IDs, raw URLs, error messages, or other unbounded values as labels — that belongs in logs and traces.

```
OK as label:    route="/api/tasks/:id"   status_class="5xx"   provider="stripe"
NEVER a label:  user_id, email, request_id, full URL, error message text
```

Track averages never, percentiles always: an average hides the 1% of users having a terrible time. Use histograms and read p50/p95/p99.

### 5. Distributed tracing

Use OpenTelemetry — it's the vendor-neutral standard, and auto-instrumentation covers HTTP, gRPC, and common DB clients with near-zero code:

```typescript
// tracing.ts — must run before the app's modules load (see the ESM note below)
import { NodeSDK } from '@opentelemetry/sdk-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';

const sdk = new NodeSDK({
  serviceName: 'checkout-service',
  instrumentations: [getNodeAutoInstrumentations()],
});
sdk.start();
```

**"Imported first" is only enough for CommonJS.** Auto-instrumentation patches modules as they load. In an ESM app, `import './tracing.js'` as the first line still left Express and pino unpatched: the HTTP span had no route name, there were no Express spans, and log lines had no `trace_id`. Start the SDK before the app loads and register the ESM hook:

```javascript
// instrumentation.mjs — run with: node --import ./instrumentation.mjs app.mjs
import { register } from 'node:module';
register('@opentelemetry/instrumentation/hook.mjs', import.meta.url);
await import('./tracing.mjs');  // the NodeSDK setup above
```

With the hook, the same app produced the route-named HTTP span, the Express spans, and `trace_id` in logs. For CommonJS, `node --require ./tracing.js app.js` does the same job. Either way, check the result in the tracing UI (step 7).

**Flush before exit.** Exporters batch spans in memory. A job that called `process.exit()` right after its work exported nothing; with `await sdk.shutdown()` first, the span arrived. Call `sdk.shutdown()` at the end of every short-lived job and on `SIGTERM` in services.

Add manual spans only around meaningful internal units of work (e.g., `applyDiscounts`, `chargeProvider`) and attach the attributes on-call will filter by. Propagate context across every async boundary — HTTP headers, queue message metadata — or the trace dies at the gap. Sample head-based at a low rate by default; keep 100% of errors if your backend supports tail sampling.

### Batch jobs and data pipelines

A job that fails to run emits nothing, so request-style alerts never notice it. For every scheduled job or pipeline stage:

- **Record the last success:** a gauge such as `job_last_success_timestamp_seconds`, set only when the run completes. Short-lived jobs can't be scraped, so push it (Prometheus Pushgateway, `prom-client`'s `Pushgateway`) or send it through OpenTelemetry.
- **Record the work, not only the outcome:** duration, rows read, rows written, rows rejected. A run that "succeeds" with 0 rows is an incident.
- **Alert on staleness:** `time() - job_last_success_timestamp_seconds{job="nightly_export"} > 26 * 3600` for a daily job catches crashes, missed schedules, and hangs with one rule.
- **Measure data freshness** where consumers feel it: the age of the newest row in the output table, not just the job's exit code.

### 6. Alerting

Alert on **symptoms users feel**, not on causes:

```
SYMPTOM (page-worthy):           CAUSE (dashboard, not a page):
error rate > 1% for 5 min        CPU at 85%
p99 latency > 2s                 one pod restarted
queue age > 10 min               disk at 70%
```

Cause-based alerts fire when nothing is wrong and miss failures you didn't predict. Symptom-based alerts fire exactly when users are hurt, regardless of the cause.

**Burn-rate alerts turn an SLO into pages.** With a 99.9% availability SLO over 30 days, the error budget is 0.1%. A burn rate of 14.4 sustained for 1 hour consumes 2% of the month's budget (14.4 / 720 hours); 6 for 6 hours consumes 5%. Page on fast burns, ticket on slow ones, and require a short window too so the alert stops soon after recovery:

```promql
# Page: 2% of the monthly budget in 1 hour, still burning in the last 5 minutes
(
  sum(rate(http_request_duration_seconds_count{status_class="5xx"}[1h]))
    / sum(rate(http_request_duration_seconds_count[1h])) > (14.4 * 0.001)
)
and
(
  sum(rate(http_request_duration_seconds_count{status_class="5xx"}[5m]))
    / sum(rate(http_request_duration_seconds_count[5m])) > (14.4 * 0.001)
)
```

**No data is not "healthy".** If the service stops reporting, the error-rate expression returns nothing and the alert never fires. Pair symptom alerts with one for missing telemetry: `up{job="checkout"} == 0 or absent(up{job="checkout"})`.

Rules for every alert you create:

1. **It must be actionable.** If the response is "ignore it, it self-heals", delete the alert.
2. **It links to a runbook** — even three lines: what it means, first query to run, escalation path.
3. **It has a threshold and duration** justified by the SLO or by historical data, not by a guess.
4. Use two severities only: **page** (user-facing, act now) and **ticket** (degradation, act this week). A third tier becomes noise that trains people to ignore everything.

### 7. Verify the telemetry itself

Instrumentation is code; it can be wrong. Before calling the work done, trigger the paths and look at the actual output:

- Force an error in staging → find it in the logs by `requestId`, confirm fields are structured (not `[object Object]`)
- Send test traffic → confirm metric series appear with the expected labels and sane values
- Follow one request across services in the tracing UI → no broken spans
- Fire each new alert once (lower the threshold temporarily) → confirm it reaches the right channel and the runbook link works

## Common Rationalizations

| Rationalization | Reality |
|---|---|
| "I'll add logging after it works" | "After" becomes "after the first incident", which is the most expensive moment to discover you're blind. Instrument as you build. |
| "More logs = more observability" | Unstructured noise makes incidents slower, not faster. Three queryable events beat three hundred prose lines. |
| "console.log is fine for now" | Unstructured output can't be filtered, correlated, or alerted on. The structured logger costs five extra minutes once. |
| "I'll put the questions in the runbook once the code is done" | Then they describe the code you wrote. A question it can't answer never makes the list, so the gap ships with it. |
| "We can just look at the dashboards when something breaks" | Dashboards built without defined questions show you everything except the answer. Start from on-call questions. |
| "Alert on everything important, we'll tune later" | A noisy pager trains people to ignore it. The tuning never happens; the missed real page does. |
| "User ID as a metric label makes debugging easier" | It also makes your metrics backend fall over. High-cardinality lookups belong in logs and traces. |
| "Tracing is overkill for our two services" | Two services already means cross-service latency questions logs can't answer. Auto-instrumentation makes the cost trivial. |
| "The tracing file is imported first, so everything is instrumented" | In ESM it isn't: Express and the logger stay unpatched without the loader hook. Look at a real trace before trusting it. |
| "The job has no traffic, so it needs no alert" | A job that never runs emits nothing. Only a staleness alert on its last success notices. |

## Red Flags

- A feature PR with retries, queues, or external calls and zero new telemetry
- On-call questions that exist only in your reasoning, or first appear in a runbook written after the code
- Log lines built by string interpolation instead of structured fields
- No correlation/request ID — each log line is an orphan
- Metrics labeled with user IDs, raw URLs, or error message text (cardinality bomb)
- Latency tracked as an average with no percentiles
- The `route` label filled from the raw URL, or from nothing for unmatched paths
- Errors logged under a custom key (`{ error: err }`), so message and stack are missing
- An inbound `x-request-id` trusted without validation
- An ESM service started without the OpenTelemetry loader hook, or a job that exits without `sdk.shutdown()`
- Scheduled jobs or pipelines with no last-success timestamp and no staleness alert
- Alerts that can't fire when the service stops reporting
- Alerts that fire daily and get acknowledged without action
- Alerts on causes (CPU, memory) paging humans while user-facing error rate is unmonitored
- Secrets, tokens, or full request bodies appearing in logs
- "It works on my machine" as the only evidence a production feature is healthy

## Verification

After instrumenting a feature, confirm:

- [ ] The on-call questions for this feature were written down before the first instrumentation edit, and each signal maps to one
- [ ] All log output is structured (JSON), with stable event names and a correlation ID on every line
- [ ] No secrets, tokens, or unredacted PII in any log line (spot-check actual output)
- [ ] RED metrics exist for every new endpoint and every external dependency, with bounded label sets
- [ ] Latency is a histogram; p95/p99 are queryable
- [ ] A single request can be followed end-to-end in the tracing UI without broken spans, with framework spans present (not only raw HTTP)
- [ ] Short-lived jobs flush telemetry (`sdk.shutdown()`) and have a staleness alert on their last success
- [ ] Every new alert is symptom-based, has a runbook link, and was test-fired once; missing telemetry has its own alert
- [ ] An induced failure in staging was located via telemetry alone, without reading the source

For the at-a-glance version of this list, including the pre-launch instrumentation gate, see `references/observability-checklist.md`.
