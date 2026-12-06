---
name: performance-optimization
description: Optimizes application performance across frontend, backend, queries, databases, and data processing. Use when performance requirements exist, when a function, endpoint, or query is slow or needs speeding up, when something should load or run faster, or when you suspect performance regressions. Use when Core Web Vitals (LCP, INP, CLS), load times, or bundle size need improvement, when latency, memory use, or N+1 query patterns need fixing, when a batch job or data processing runs too long, or when profiling reveals bottlenecks.
---

# Performance Optimization

## Overview

Measure before optimizing. Performance work without measurement is guessing — and guessing leads to premature optimization that adds complexity without improving what matters. Profile first, identify the actual bottleneck, fix it, measure again. Optimize only what measurements prove matters, and report only numbers a tool actually produced.

## When to Use

- Performance requirements exist in the spec (load time budgets, response time SLAs)
- Users or monitoring report slow behavior
- Core Web Vitals scores are below thresholds
- You suspect a change introduced a regression
- Building features that handle large datasets or high traffic
- A batch job, data transformation, or warehouse query takes too long or costs too much

**When NOT to use:** Don't optimize before you have evidence of a problem. Premature optimization adds complexity that costs more than the performance it gains.

## Core Web Vitals Targets

| Metric | Good | Needs Improvement | Poor |
|--------|------|-------------------|------|
| **LCP** (Largest Contentful Paint) | ≤ 2.5s | ≤ 4.0s | > 4.0s |
| **INP** (Interaction to Next Paint) | ≤ 200ms | ≤ 500ms | > 500ms |
| **CLS** (Cumulative Layout Shift) | ≤ 0.1 | ≤ 0.25 | > 0.25 |

These are assessed at the 75th percentile of real page loads (field data). Lab tools only approximate them: a default Lighthouse run has no user input, so it reports Total Blocking Time (TBT) as the lab proxy for INP and gives INP no weight in its score. Measure INP from real users (the `web-vitals` library or CrUX) or a DevTools trace of real interactions.

## The Optimization Workflow

```
1. MEASURE  → Establish baseline with real data
2. IDENTIFY → Find the actual bottleneck (not assumed)
3. FIX      → Address the specific bottleneck
4. VERIFY   → Measure again, confirm improvement
5. GUARD    → Add monitoring or tests to prevent regression
```

### Step 1: Measure

Two complementary approaches — use both:

- **Synthetic (Lighthouse, DevTools Performance tab):** Controlled conditions, reproducible. Best for CI regression detection and isolating specific issues.
- **RUM (web-vitals library, CrUX):** Real user data in real conditions. Required to validate that a fix actually improved user experience.

**Make the numbers trustworthy:**

- **Measure a production build.** Development builds of React, Vue, and similar frameworks add checks and skip minification, so their timings mislead.
- **Repeat, then compare distributions.** Run at least five times (or a load test for services) and compare medians and percentiles (p75 for Web Vitals, p95/p99 for latency), never single runs or averages. Warm up JIT runtimes first. If the before/after difference is smaller than the run-to-run spread, you haven't shown an improvement.
- **Hold conditions fixed.** Same machine, data volume, CPU and network throttling, and cache state before and after.
- **Report only what you measured.** If you can't run a tool here (no browser, no production data), say so, label findings as potential impact, and mark metrics "not measured", the same rule `web-performance-auditor` applies to its scorecard. A plausible number nobody measured is worse than none.

**Frontend:** run Lighthouse or a DevTools Performance recording against a production build (the Chrome DevTools MCP can record traces; see `browser-testing-with-devtools`), and collect field data in code:

```typescript
import { onLCP, onINP, onCLS } from 'web-vitals';

onLCP(console.log);
onINP(console.log);
onCLS(console.log);
```

**Backend and data:**

| Question | Tool |
|---|---|
| Where does the CPU time go? | A sampling profiler: `node --cpu-prof`, py-spy, Go `pprof` |
| Why is this query slow? | `EXPLAIN ANALYZE` (PostgreSQL, MySQL 8.0.18+) to see the plan, row counts, and index use |
| What is the latency under load? | A load generator that reports percentiles (k6, autocannon, wrk) |
| Is memory growing? | Heap snapshots compared over time (DevTools Memory panel, Python `tracemalloc`) |
| What does a warehouse query scan? | A dry run or query profile (BigQuery `--dry_run`, Snowflake Query Profile) |

### Where to Start Measuring

Use the symptom to decide what to measure first:

```
What is slow?
├── First page load
│   ├── Large bundle? --> Measure bundle size, check code splitting
│   ├── Slow server response? --> Measure TTFB in DevTools Network waterfall
│   │   ├── DNS long? --> Add dns-prefetch / preconnect for known origins
│   │   ├── TCP/TLS long? --> Reuse connections (keep-alive), TLS 1.3, HTTP/3, edge termination
│   │   └── Waiting (server) long? --> Profile backend, check queries and caching
│   └── Render-blocking resources? --> Check network waterfall for CSS/JS blocking
├── Interaction feels sluggish
│   ├── UI freezes on click? --> Profile main thread, look for long tasks (>50ms)
│   ├── Form input lag? --> Check re-renders, controlled component overhead
│   └── Animation jank? --> Check layout thrashing, forced reflows
├── Page after navigation
│   ├── Data loading? --> Measure API response times, check for waterfalls
│   └── Client rendering? --> Profile component render time, check for N+1 fetches
├── Backend / API
│   ├── Single endpoint slow? --> Profile database queries, check indexes
│   ├── All endpoints slow? --> Check connection pool, memory, CPU
│   └── Intermittent slowness? --> Check for lock contention, GC pauses, external deps
└── Batch job / data processing
    ├── Time grows faster than the input? --> Time it at two or three input sizes; look for work inside loops
    ├── Out of memory? --> Check for whole-dataset loads
    └── Warehouse query slow or costly? --> Check bytes scanned and partition pruning
```

### Step 2: Identify the Bottleneck

Common bottlenecks by category:

**Frontend:**

| Symptom | Likely Cause | Investigation |
|---------|-------------|---------------|
| Slow LCP | Large images, render-blocking resources, slow server | Check network waterfall, image sizes |
| High CLS | Images without dimensions, late-loading content, font shifts | Check layout shift attribution |
| Poor INP | Heavy JavaScript on main thread, large DOM updates | Check long tasks in Performance trace |
| Slow initial load | Large bundle, many network requests | Check bundle size, code splitting |

**Backend:**

| Symptom | Likely Cause | Investigation |
|---------|-------------|---------------|
| Slow API responses | N+1 queries, missing indexes, unoptimized queries | Check database query log, `EXPLAIN ANALYZE` |
| Memory growth | Leaked references, unbounded caches, large payloads | Heap snapshot analysis |
| CPU spikes | Synchronous heavy computation, regex backtracking | CPU profiling |
| High latency | Missing caching, redundant computation, network hops | Trace requests through the stack |

**Data and batch processing:**

| Symptom | Likely Cause | Investigation |
|---------|-------------|---------------|
| Time grows much faster than the input | Quadratic work: a search, sort, or query inside a loop | Time two or three input sizes; profile the hot loop |
| Python job slow on large frames | Row-by-row Python (`iterrows`, `apply(axis=1)`) | Profile, then use column operations |
| Job runs out of memory | Whole dataset loaded at once, unused columns read | Process in chunks or streams; read only needed columns |
| Warehouse query slow or costly | Full scan: filter not on the partition or cluster key, `SELECT *` | Dry run or query profile for bytes scanned |
| One task far slower than the rest | Skew on a join or group key (Spark and similar) | Compare per-partition task durations |

### Step 3: Fix Common Anti-Patterns

#### N+1 Queries (Backend)

```typescript
// BAD: N+1 — one query per task for the owner
const tasks = await db.tasks.findMany();
for (const task of tasks) {
  task.owner = await db.users.findUnique({ where: { id: task.ownerId } });
}

// GOOD: a constant number of queries (Prisma's include shown). Depending on the ORM
// and its settings this runs as a JOIN or one batched WHERE id IN (...) query; either
// fixes it, because the query count no longer grows with the number of tasks.
const tasks = await db.tasks.findMany({
  include: { owner: true },
});
```

#### Unbounded Data Fetching and Deep Pagination

```typescript
// BAD: Fetching all records
const allTasks = await db.tasks.findMany();

// OK for shallow pages: offset pagination. The database still reads and discards
// every skipped row, so deep pages get linearly slower.
const tasks = await db.tasks.findMany({
  take: 20,
  skip: (page - 1) * 20,
  orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], // unique order: ties on createdAt alone can shuffle rows between pages
});
```

```sql
-- GOOD for large or endless lists: keyset pagination, constant cost per page.
-- Pass the last row of the previous page; needs an index on (created_at, id).
SELECT id, title, created_at FROM tasks
WHERE (created_at, id) < ($1, $2)
ORDER BY created_at DESC, id DESC
LIMIT 20;
```

#### Algorithmic Complexity and Data Processing

```python
# BAD: O(n²): a search inside a loop over the same data
for order in orders:
    customer = next(c for c in customers if c["id"] == order["customer_id"])

# GOOD: O(n): build the lookup once
customers_by_id = {c["id"]: c for c in customers}
for order in orders:
    customer = customers_by_id[order["customer_id"]]

# BAD: row-by-row Python over a DataFrame
df["total"] = df.apply(lambda r: r["qty"] * r["price"], axis=1)

# GOOD: vectorized column arithmetic
df["total"] = df["qty"] * df["price"]

# Large files: stream in chunks and read only the columns you need
for chunk in pd.read_csv("orders.csv", usecols=["qty", "price"], chunksize=50_000):
    process(chunk)
```

In a warehouse, filter on the partition or cluster columns, select only the columns you need, and check bytes scanned with a dry run before scheduling the query.

#### Missing Image Optimization (Frontend)

```html
<!-- BAD: No dimensions, no format optimization -->
<img src="/hero.jpg" />

<!-- GOOD: LCP image: dimensions, modern format, responsive sizes, high priority, never lazy -->
<img
  src="/hero-1200.avif"
  srcset="/hero-800.avif 800w, /hero-1200.avif 1200w, /hero-1600.avif 1600w"
  sizes="(max-width: 1200px) 100vw, 1200px"
  width="1200"
  height="600"
  fetchpriority="high"
  alt="Hero image description"
/>

<!-- GOOD: Below-the-fold image — lazy loaded + async decoding -->
<img
  src="/content.webp"
  width="800"
  height="400"
  loading="lazy"
  decoding="async"
  alt="Content image description"
/>
```

For art direction and format fallbacks with `<picture>`, see `references/performance-checklist.md`.

#### Unnecessary Re-renders (React)

A child re-renders whenever its parent does, whatever its props. A stable prop only saves work when the child is memoized:

```tsx
const TaskFilters = React.memo(function TaskFilters({ options }: FilterProps) {
  return <div>{/* expensive render */}</div>;
});

// BAD: a new object on every render defeats React.memo
function TaskList() {
  return <TaskFilters options={{ sortBy: 'date', order: 'desc' }} />;
}

// GOOD: stable reference, so the memoized child skips re-rendering
const DEFAULT_OPTIONS = { sortBy: 'date', order: 'desc' } as const;
function TaskList() {
  return <TaskFilters options={DEFAULT_OPTIONS} />;
}

// useMemo for an expensive computation the profiler points at
function TaskStats({ tasks }: Props) {
  const stats = useMemo(() => calculateStats(tasks), [tasks]);
  return <div>{stats.completed} / {stats.total}</div>;
}
```

If the project uses React Compiler, it memoizes components and values automatically; add manual `memo` or `useMemo` only where the profiler still shows wasted renders.

#### Large Bundle Size

```typescript
// Modern bundlers (Vite, webpack 5+) handle named imports with tree-shaking automatically,
// provided the dependency ships ESM and is marked `sideEffects: false` in package.json.
// Profile before changing import styles — the real gains come from splitting and lazy loading.

// GOOD: Dynamic import for heavy, rarely-used features
const ChartLibrary = lazy(() => import('./ChartLibrary'));

// GOOD: Route-level code splitting wrapped in Suspense
const SettingsPage = lazy(() => import('./pages/Settings'));

function App() {
  return (
    <Suspense fallback={<Spinner />}>
      <SettingsPage />
    </Suspense>
  );
}
```

#### Missing Caching (Backend)

```typescript
// In-process cache for frequently read, rarely changed data. Callers share the
// in-flight load, so an expiry doesn't send every concurrent request to the database.
const CACHE_TTL_MS = 5 * 60 * 1000;
let cached: { value: Promise<AppConfig>; expiresAt: number } | null = null;

function getAppConfig(): Promise<AppConfig> {
  if (cached && Date.now() < cached.expiresAt) return cached.value;
  const value = db.config.findFirstOrThrow();
  cached = { value, expiresAt: Date.now() + CACHE_TTL_MS };
  value.catch(() => { cached = null; }); // don't cache failures
  return value;
}

// Static assets with content-hashed filenames: cache for a year, never revalidate
app.use('/assets', express.static('dist/assets', { maxAge: '1y', immutable: true }));

// API responses: decide who may store them
res.set('Cache-Control', 'private, max-age=60');  // per-user data: only that user's browser
res.set('Cache-Control', 'public, max-age=300');  // identical for every user: CDNs may share it
```

Each process holds its own copy and serves stale data for up to the TTL after a change; when that isn't acceptable, invalidate on write or use a shared cache. Never mark a per-user or authenticated response `public`: shared caches don't reuse responses to requests that carry `Authorization` unless the response says `public` (RFC 9111, section 3.5), so `public` is what lets a CDN serve one user's data to another. Add `Vary` for any request header that changes the response.

## Performance Budget

Set budgets and enforce them:

```
JavaScript: < 200KB compressed (initial load)
CSS: < 50KB compressed
Images: < 200KB per image (above the fold)
Fonts: < 100KB total
Core Web Vitals: LCP ≤ 2.5s, INP ≤ 200ms, CLS ≤ 0.1 at p75 of field data
Lab (production build, median of several Lighthouse runs): Performance score ≥ 90, TBT < 200ms
API latency: p95 < 200ms under expected load
```

**Enforce in CI** with deterministic checks:

```bash
# Bundle budget: size-limit plus a plugin (e.g. @size-limit/file) as devDependencies,
# limits in package.json; exits non-zero when a limit is exceeded
npx size-limit

# Lighthouse CI from the official scoped package. The unscoped `lhci` package on npm
# is an unrelated placeholder, so `npx lhci` without a local install runs someone else's code.
npx @lhci/cli autorun
```

Pin both as devDependencies so CI runs the versions in your lockfile. Set Lighthouse CI to several runs per URL (`numberOfRuns`) and assert on the median. Guard N+1 fixes with a test that asserts how many queries an endpoint issues; a query count is stable on any machine. Don't gate merges on wall-clock benchmarks from shared CI runners, whose noise exceeds most real regressions; track those over time instead.

## See Also

For detailed performance checklists, optimization commands, and anti-pattern reference, see `references/performance-checklist.md`.


## Common Rationalizations

| Rationalization | Reality |
|---|---|
| "We'll optimize later" | Performance debt compounds. Fix obvious anti-patterns now, defer micro-optimizations. |
| "It's fast on my machine" | Your machine isn't the user's. Profile on representative hardware and networks. |
| "This optimization is obvious" | If you didn't measure, you don't know. Profile first. |
| "Users won't notice 100ms" | 100ms is half of INP's 200ms budget for an entire interaction, and latency adds up across every call on the critical path. |
| "The framework handles performance" | Frameworks prevent some issues but can't fix N+1 queries or oversized bundles. |
| "One run shows it's faster" | Run-to-run noise is often 10% or more. Compare medians of several runs, or percentiles under load. |
| "Lighthouse says 95, so interactions are fine" | A default Lighthouse run has no user input and doesn't score INP. Check field INP. |
| "The dev server is good enough to measure" | Development builds carry extra checks and no minification. Measure a production build. |
| "Offset pagination works fine" | It reads and discards every skipped row, so deep pages slow down linearly. Use keyset pagination for large lists. |

## Red Flags

- Optimization without profiling data to justify it
- Before/after numbers from a single run, a development build, or different conditions
- Metrics reported that no tool in the session measured
- N+1 query patterns in data fetching
- A search, sort, or query inside a loop over the same data
- List endpoints without pagination, or offset pagination on large lists without a unique sort order
- Images without dimensions, lazy loading, or responsive sizes
- Bundle size growing without review
- `Cache-Control: public` on per-user or authenticated responses
- `npx` of an unscoped tool name that isn't installed locally (`npx lhci` instead of `npx @lhci/cli`)
- No performance monitoring in production
- `React.memo` and `useMemo` everywhere (overusing is as bad as underusing)

## Verification

After any performance-related change:

- [ ] Before and after measurements exist as specific numbers from several runs (median or percentiles), on a production build, under the same conditions
- [ ] The improvement is larger than the run-to-run spread
- [ ] Every reported number came from a tool run in this session or a provided artifact; the rest is marked "not measured"
- [ ] The specific bottleneck is identified and addressed
- [ ] Core Web Vitals are within "Good" thresholds at p75 of field data, or flagged as not measurable here
- [ ] Bundle size hasn't increased significantly
- [ ] No N+1 queries in new data fetching code
- [ ] Performance budget passes in CI (if configured)
- [ ] Output is unchanged: existing tests pass, or before/after output was compared where tests are missing
