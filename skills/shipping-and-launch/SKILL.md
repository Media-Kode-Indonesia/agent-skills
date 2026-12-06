---
name: shipping-and-launch
description: Prepares production launches. Use when preparing to ship or deploy to production, or when you need a go/no-go before going live. Use when you need a pre-launch checklist, launch monitoring, a staged or canary release, a percentage rollout of a feature flag to users and its cleanup, or a rollback plan. Use when you need to roll back a bad deploy.
---

# Shipping and Launch

## Overview

Ship with confidence. The goal is not just to deploy — it's to deploy safely, with monitoring in place, a rollback plan ready, and a clear understanding of what success looks like. Every launch should be reversible, observable, and incremental.

## When to Use

- Deploying a feature to production for the first time
- Releasing a significant change to users
- Migrating data or infrastructure
- Opening a beta or early access program
- Any deployment that carries risk (all of them)
- Rolling a feature flag out by percentage, or cleaning it up afterwards
- Rolling back a bad deploy

**Related skills:**
- Deploy pipelines, required checks, and approval gates → `ci-cd-and-automation`
- Dashboards, SLOs, and alert rules → `observability-and-instrumentation`
- Schema changes the previous release must survive → `deprecation-and-migration`
- Tagging the release and writing the changelog → `git-workflow-and-versioning`
- Merging unfinished work behind a flag → `incremental-implementation`
- Finding the cause after the rollback → `debugging-and-error-recovery`

## The Pre-Launch Checklist

### Code Quality

- [ ] All tests pass (unit, integration, e2e)
- [ ] Build succeeds with no warnings
- [ ] Lint and type checking pass
- [ ] Code reviewed and approved
- [ ] No TODO comments that should be resolved before launch
- [ ] No `console.log` debugging statements in production code
- [ ] Error handling covers expected failure modes

### Security

- [ ] No secrets in code or version control
- [ ] `npm audit` shows no critical or high vulnerabilities
- [ ] Input validation on all user-facing endpoints
- [ ] Authentication and authorization checks in place
- [ ] Security headers configured (CSP, HSTS, etc.)
- [ ] Rate limiting on authentication endpoints
- [ ] CORS configured to specific origins (not wildcard)

### Performance

- [ ] Core Web Vitals within "Good" thresholds at p75 (LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1)
- [ ] No N+1 queries in critical paths
- [ ] Images optimized (compression, responsive sizes, lazy loading)
- [ ] Bundle size within budget
- [ ] Database queries have appropriate indexes
- [ ] Caching configured for static assets and repeated queries

### Accessibility

- [ ] Keyboard navigation works for all interactive elements
- [ ] Screen reader can convey page content and structure
- [ ] Color contrast meets WCAG 2.2 AA (4.5:1 for text; 3:1 for large text and UI components)
- [ ] Focus management correct for modals and dynamic content
- [ ] Error messages are descriptive and associated with form fields
- [ ] No accessibility warnings in axe-core or Lighthouse

### Infrastructure

- [ ] Environment variables set in production
- [ ] Database migrations are backward compatible with the previous release and run before the code that needs them (expand/contract, see `deprecation-and-migration`)
- [ ] The previous release's artifact (image or build) is kept and can be redeployed without a rebuild
- [ ] DNS and SSL configured
- [ ] CDN configured for static assets
- [ ] Logging and error reporting configured
- [ ] Health checks exist and report the release version (commit SHA). The liveness check covers only the process itself: if it calls the database, a database outage restarts every instance at once (Spring Boot's probe documentation warns of this cascade). Dependency checks belong in readiness, and a readiness check on a shared dependency takes every instance out of rotation together, so decide which you want.

### Documentation

- [ ] README updated with any new setup requirements
- [ ] API documentation current
- [ ] ADRs written for any architectural decisions
- [ ] Changelog updated
- [ ] User-facing documentation updated (if applicable)

## Feature Flag Strategy

Ship behind feature flags to decouple deployment from release:

```typescript
// Feature flag check
const flags = await getFeatureFlags(userId);

if (flags.taskSharing) {
  // New feature: task sharing
  return <TaskSharingPanel task={task} />;
}

// Default: existing behavior
return null;
```

**Feature flag lifecycle:**

```
1. DEPLOY with flag OFF     → Code is in production but inactive
2. ENABLE for team/beta     → Internal testing in production environment
3. GRADUAL ROLLOUT          → 5% → 25% → 50% → 100% of users
4. MONITOR at each stage    → Watch error rates, performance, user feedback
5. CLEAN UP                 → Remove flag and dead code path after full rollout
```

**Bucket users by a stable hash, not per request.** A percentage rollout must give the same user the same answer on every request, and raising the percentage must only add users:

```typescript
import { createHash } from 'node:crypto';

// Bucket 0–9999 from flag key + user ID: stable across requests and servers.
export function inRollout(flag: string, userId: string, percent: number): boolean {
  const bucket = createHash('sha256').update(`${flag}:${userId}`).digest().readUInt32BE(0) % 10_000;
  return bucket < percent * 100;
}
```

In a run with 100,000 users at 25%, `Math.random() * 100 < 25` per request gave 37% of users a different version on their next request; the hash gave none, and every user who was in at 5% was still in at 25%. Flag services bucket this way too; make sure the key they hash is the user or account ID, not a session or request ID.

**Rules:**
- Every feature flag has an owner and an expiration date
- Clean up flags within 2 weeks of full rollout
- Don't nest feature flags (creates exponential combinations)
- Test both flag states (on and off) in CI

## Staged Rollout

### The Rollout Sequence

```
1. DEPLOY to staging
   └── Full test suite in staging environment
   └── Manual smoke test of critical flows

2. DEPLOY to production (feature flag OFF)
   └── Verify deployment succeeded (health check)
   └── Check error monitoring (no new errors)

3. ENABLE for team (flag ON for internal users)
   └── Team uses the feature in production
   └── 24-hour monitoring window

4. CANARY rollout (flag ON for 5% of users)
   └── Monitor error rates, latency, user behavior
   └── Compare metrics: canary vs. baseline
   └── 24-48 hour monitoring window
   └── Advance only if all thresholds pass (see table below)
   └── Judge on request counts, not hours (see below)

5. GRADUAL increase (25% -> 50% -> 100%)
   └── Same monitoring at each step
   └── Ability to roll back to previous percentage at any point

6. FULL rollout (flag ON for all users)
   └── Monitor for 1 week
   └── Clean up feature flag
```

### Rollout Decision Thresholds

Use these thresholds to decide whether to advance, hold, or roll back at each stage:

| Metric | Advance (green) | Hold and investigate (yellow) | Roll back (red) |
|--------|-----------------|-------------------------------|-----------------|
| Error rate | Within 10% of baseline | 10-100% above baseline | >2x baseline |
| P95 latency | Within 20% of baseline | 20-50% above baseline | >50% above baseline |
| Client JS errors | No new error types | New errors at <0.1% of sessions | New errors at >0.1% of sessions |
| Business metrics | Neutral or positive | Decline <5% (may be noise) | Decline >5% |

**A stage needs enough traffic to show a difference.** With a 0.5% baseline error rate, telling a doubled error rate apart from noise (80% power, 5% false alarms) takes about 1,600 requests in the canary; at a 0.1% baseline, about 8,000. A 5% canary on a service that gets 2,000 requests an hour sees 100 an hour, so it needs most of a day, whatever the calendar says. Compare canary and baseline over the same window, not before and after.

### When to Roll Back

Roll back immediately if:
- Error rate increases by more than 2x baseline
- P95 latency increases by more than 50%
- User-reported issues spike
- Data integrity issues detected
- Security vulnerability discovered

## Monitoring and Observability

### What to Watch During the Launch

Have the dashboard open before the deploy starts, with canary and baseline side by side and every series tagged with the release version. How to build the metrics, SLOs, and alerts behind it is in `observability-and-instrumentation`.

```
Application:     error rate and p95/p99 latency per endpoint, request volume,
                 the business metric the feature should move
Infrastructure:  CPU and memory, database connection pool, queue depth
Client:          JavaScript errors (new types), Core Web Vitals, API errors seen by the client
```

### Error Reporting

Error reporting has to work before launch, from both the browser and the server, with the release version attached to every event so new errors stand out from old ones. After the deploy, trigger a test error in production and confirm it arrives.

In React, an error boundary needs `static getDerivedStateFromError` to render its fallback; `componentDidCatch` only reports. In a run, a boundary with only `componentDidCatch` and no initial state crashed with `Cannot read properties of null (reading 'hasError')`: a blank page, and nothing reported. The working pattern is in `debugging-and-error-recovery`.

### Post-Launch Verification

In the first hour after launch:

```
1. Confirm the new version is serving: the health or version endpoint returns the new commit SHA on every instance (a 200 from an instance still on the old release proves nothing)
2. Check error monitoring dashboard (no new error types)
3. Check latency dashboard (no regression)
4. Test the critical user flow manually
5. Verify logs are flowing and readable
6. Confirm rollback mechanism works (dry run if possible)
```

## Rollback Strategy

Every deployment needs a rollback plan before it happens:

```markdown
## Rollback Plan for [Feature/Release]

### Trigger Conditions
- Error rate > 2x baseline
- P95 latency > [X]ms
- User reports of [specific issue]

### Rollback Steps
1. Disable feature flag (if applicable)
   OR
1. Redeploy the previous artifact: [command, e.g. `kubectl rollout undo deployment/api`,
   or your platform's "redeploy previous release"]. Don't rebuild from a revert first:
   that waits for the whole CI pipeline.
2. Verify rollback: version endpoint shows the old SHA, error rate back to baseline
3. Revert the change on main so the next deploy doesn't bring it back:
   `git revert <sha>`, or `git revert -m 1 <merge-sha>` for a merge commit
4. Communicate: notify team of rollback

### Database Considerations
- Schema is backward compatible: the previous release runs against it, so roll back
  the code, not the schema
- Data written by the new release: [preserved / cleaned up, and how]

### Time to Rollback (measured in a drill, not guessed)
- Feature flag: [seconds]
- Redeploy previous artifact: [minutes]
- Rebuild from a revert: [your CI pipeline's duration]
```

**Roll back code, not schema.** A down migration that drops a column also drops every value written since the deploy, which is why the schema must stay compatible with the previous release (`deprecation-and-migration`). Know your migration tool's real procedure before you need it: Prisma Migrate, for example, has no rollback command (`prisma migrate rollback` printed `Unknown command "rollback"` in Prisma 7.10), and `git revert` refuses a merge commit unless you pass `-m 1`.
## See Also

- For the project-wide Definition of Done that every change must clear before this checklist, see `references/definition-of-done.md`
- For security pre-launch checks, see `references/security-checklist.md`
- For performance pre-launch checklist, see `references/performance-checklist.md`
- For accessibility verification before launch, see `references/accessibility-checklist.md`

## Common Rationalizations

| Rationalization | Reality |
|---|---|
| "It works in staging, it'll work in production" | Production has different data, traffic patterns, and edge cases. Monitor after deploy. |
| "We don't need feature flags for this" | Every feature benefits from a kill switch. Even "simple" changes can break things. |
| "Monitoring is overhead" | Not having monitoring means you discover problems from user complaints instead of dashboards. |
| "We'll add monitoring later" | Add it before launch. You can't debug what you can't see. |
| "Rolling back is admitting failure" | Rolling back is responsible engineering. Shipping a broken feature is the failure. |
| "The health check is green, so the deploy worked" | Instances still on the old release answer health checks too. Check the version that is serving, the error rate, and the critical flow. |
| "The canary ran for 24 hours with no errors" | At low traffic, a day can hold too few requests to show anything. Count requests, not hours. |
| "We can roll back the migration if it goes wrong" | A down migration loses the data written since the deploy. Keep the schema compatible and roll back the code. |

## Red Flags

- Deploying without a rollback plan
- No monitoring or error reporting in production
- Big-bang releases (everything at once, no staging)
- Feature flags with no expiration or owner
- No one monitoring the deploy for the first hour
- Production environment configuration done by memory, not code
- "It's Friday afternoon, let's ship it"
- Percentage rollout decided per request (`Math.random()`) instead of by a stable hash of the user
- A rollback plan that rebuilds from a revert, or depends on a down migration, and was never timed
- A liveness check that calls the database
- Errors and metrics not tagged with the release version

## Verification

Before deploying:

- [ ] Pre-launch checklist completed (all sections green)
- [ ] Feature flag configured (if applicable)
- [ ] Rollback plan documented, with a timed drill of the redeploy of the previous artifact
- [ ] Migrations are backward compatible with the previous release
- [ ] Monitoring dashboards set up
- [ ] Team notified of deployment

After deploying:

- [ ] Every instance serves the new version (version endpoint shows the new SHA)
- [ ] A test error reached error tracking, tagged with the release
- [ ] Error rate is normal
- [ ] Latency is normal
- [ ] Critical user flow works
- [ ] Logs are flowing
- [ ] Rollback tested or verified ready
