---
name: deprecation-and-migration
description: Manages deprecation and migration. Use when removing or sunsetting old systems, APIs, endpoints, or features, or deciding whether to maintain or replace legacy code. Use when migrating users or callers from one implementation to another, or marking code deprecated with warnings and Deprecation and Sunset headers. Use when changing a database schema without downtime: renaming or dropping a column or table, adding a NOT NULL column, or backfilling data (expand and contract).
---

# Deprecation and Migration

## Overview

Code is a liability, not an asset. Every line of code has ongoing maintenance cost — bugs to fix, dependencies to update, security patches to apply, and new engineers to onboard. Deprecation is the discipline of removing code that no longer earns its keep, and migration is the process of moving users safely from the old to the new.

Most engineering organizations are good at building things. Few are good at removing them. This skill addresses that gap.

## When to Use

- Replacing an old system, API, or library with a new one
- Sunsetting a feature that's no longer needed
- Consolidating duplicate implementations
- Removing dead code that nobody owns but everybody depends on
- Planning the lifecycle of a new system (deprecation planning starts at design time)
- Deciding whether to maintain a legacy system or invest in migration
- Changing a database schema that running code depends on (renaming or dropping a column, adding a `NOT NULL` column, backfilling)

**Related skills:**
- Renaming a function or type that many callers use, keeping every commit green → `incremental-implementation` (Parallel Change)
- Designing the replacement API and its versioning → `api-and-interface-design`
- Rolling out the replacement with canaries and a rollback plan → `shipping-and-launch`
- Deleting code that has no consumers at all → `code-simplification`

## Core Principles

### Code Is a Liability

Every line of code has ongoing cost: it needs tests, documentation, security patches, dependency updates, and mental overhead for anyone working nearby. The value of code is the functionality it provides, not the code itself. When the same functionality can be provided with less code, less complexity, or better abstractions — the old code should go.

### Hyrum's Law Makes Removal Hard

With enough users, every observable behavior becomes depended on — including bugs, timing quirks, and undocumented side effects. This is why deprecation requires active migration, not just announcement. Users can't "just switch" when they depend on behaviors the replacement doesn't replicate.

### Deprecation Planning Starts at Design Time

When building something new, ask: "How would we remove this in 3 years?" Systems designed with clean interfaces, feature flags, and minimal surface area are easier to deprecate than systems that leak implementation details everywhere.

## The Deprecation Decision

Before deprecating anything, answer these questions:

```
1. Does this system still provide unique value?
   → If yes, maintain it. If no, proceed.

2. How many users/consumers depend on it?
   → Quantify the migration scope.

3. Does a replacement exist?
   → If no, build the replacement first. Don't deprecate without an alternative.

4. What's the migration cost for each consumer?
   → If trivially automated, do it. If manual and high-effort, weigh against maintenance cost.

5. What's the ongoing maintenance cost of NOT deprecating?
   → Security risk, engineer time, opportunity cost of complexity.
```

## Compulsory vs Advisory Deprecation

| Type | When to Use | Mechanism |
|------|-------------|-----------|
| **Advisory** | Migration is optional, old system is stable | Warnings, documentation, nudges. Users migrate on their own timeline. |
| **Compulsory** | Old system has security issues, blocks progress, or maintenance cost is unsustainable | Announced deadline. The old system is turned off on date X if a go/no-go on measured usage passes (Step 4). Provide migration tooling. |

**Default to advisory.** Use compulsory only when the maintenance cost or risk justifies forcing migration. Compulsory deprecation requires providing migration tooling, documentation, and support — you can't just announce a deadline.

## The Migration Process

### Step 1: Build the Replacement

Don't deprecate without a working alternative. The replacement must:

- Cover all critical use cases of the old system
- Have documentation and migration guides
- Be proven in production (not just "theoretically better")

### Step 2: Announce and Document

```markdown
## Deprecation Notice: OldService

**Status:** Deprecated as of 2025-03-01
**Replacement:** NewService (see migration guide below)
**Removal date:** Advisory — no hard deadline yet
**Reason:** OldService requires manual scaling and lacks observability.
            NewService handles both automatically.

### Migration Guide
1. Replace `import { client } from 'old-service'` with `import { client } from 'new-service'`
2. Update configuration (see examples below)
3. Run the migration verification script: `npx migrate-check`
```

Then signal the deprecation where consumers will see it while they work, not only in docs and email:

**HTTP APIs.** Return the standard headers on every response from the deprecated endpoint: `Deprecation` (RFC 9745) with the date it was or will be deprecated, `Sunset` (RFC 8594) with the date it stops working, which must not be earlier than the `Deprecation` date, and a `Link` to the migration guide. The two headers use different date formats:

```http
Deprecation: @1798761599
Sunset: Wed, 30 Jun 2027 23:59:59 GMT
Link: <https://example.com/docs/migrate-to-v2>; rel="deprecation"; type="text/html"
```

Log which client made each call to a deprecated endpoint (API key or client ID, not just the IP), so you know whom to contact and when usage reaches zero.

**Libraries and internal code.** A warning nobody sees migrates nobody. Make use of deprecated code fail somewhere the consumer runs every day:

| Ecosystem | Mark it | Make it visible |
|---|---|---|
| TypeScript | `/** @deprecated Use newFn(). Removed in 3.0.0. */` | Editors strike it through, but `tsc` still compiles it without complaint. Enable `@typescript-eslint/no-deprecated` (needs typed linting) so each use fails lint. |
| Node.js | `util.deprecate(fn, 'oldFn() is deprecated. Use newFn().', 'DEP_MYLIB_001')` | Warns once per process. Run consumers' tests with `node --throw-deprecation` in CI, which turns the warning into an error (exit 1). |
| Python | `warnings.warn(msg, DeprecationWarning, stacklevel=2)`, or `@warnings.deprecated` on 3.13+ | `DeprecationWarning` is hidden when it fires from imported code, outside `__main__` and test runners; in a run, only the `FutureWarning` reached the user. Use `FutureWarning` for end users, and run tests with `-W error::DeprecationWarning`. |
| Published packages | `npm deprecate my-lib@"<3" "Use 3.x; see MIGRATION.md"` | Shown on every install of a matching version. |

**Leave the existing tests of the deprecated code as they are.** They prove that current callers still get the same results, and the warning they now print is the one every consumer will see. Don't silence it, in those tests or in the test command (`process.noDeprecation = true`, `--no-deprecation`, `@pytest.mark.filterwarnings("ignore")`). Test the warning itself, with its code, in a new test. A warning from your own code that still calls the deprecated function goes away when that code moves to the replacement.

### Step 3: Migrate Incrementally

Migrate consumers one at a time, not all at once. For each consumer:

```
1. Identify all touchpoints with the deprecated system
2. Update to use the replacement
3. Verify behavior matches (tests, integration checks)
4. Remove references to the old system
5. Confirm no regressions
```

**The Churn Rule:** If you own the infrastructure being deprecated, you are responsible for migrating your users — or providing backward-compatible updates that require no migration. Don't announce deprecation and leave users to figure it out.

### Step 4: Remove the Old System

Removal happens twice: turning the old system off (the `Sunset` date, when calls start failing) and deleting its code. Only the first breaks consumers, so the measurement gate belongs there, not only before the deletion.

**Gate the shutoff.** A few weeks before the Sunset date, hold a go/no-go on measured usage: who still calls it (by client ID, from the logs in Step 2), how often, and whether that is under a threshold agreed when the date was announced (for example, no callers outside named exceptions). If the gate fails, don't let the calendar decide. Run brownouts and contact the remaining callers. Then either move the date (announce it again and update the `Sunset` header) or decide to break those callers on purpose, naming who breaks and who signed off. A compulsory deadline commits you to the date, not to skipping the check.

**Then delete the code**, only after all consumers have migrated:

```
1. Verify zero active usage (metrics, logs, dependency analysis) over a window
   longer than the slowest consumer's cycle: month-end and quarter-end jobs
   call endpoints that a one-week window never sees
2. Remove the code
3. Remove associated tests, documentation, and configuration
4. Remove the deprecation notices
5. Celebrate — removing code is an achievement
```

If usage won't reach zero because some consumers ignore headers and email, schedule **brownouts** before the removal date: announced, short windows in which the old endpoint returns an error whose body links the migration guide. Publish the schedule in advance. A brownout turns an unread notice into an alert in the consumer's own monitoring, while you can still turn the endpoint back on.

## Migration Patterns

### Strangler Fig Pattern

Put a facade (a router, proxy, or API gateway) in front of the old system, then move one capability at a time behind it to the new system. The old system shrinks until it serves nothing, and then you remove it. Percentage splits are a canary *within* one capability, not the pattern itself.

```
Phase 1: Facade in front of the old system; every route goes to old
Phase 2: /reports moves to the new system (canary a share of its traffic first)
Phase 3: /exports, then /invoices, move the same way, one at a time
Phase 4: The old system serves no routes; remove it
```

Each move is reversible at the facade. To check that a moved capability behaves the same, run both for a while: serve the old result, compare it with the new one, and log the differences.

### Adapter Pattern

Create an adapter that translates calls from the old interface to the new implementation. Consumers keep using the old interface while you migrate the backend.

```typescript
// Adapter: old interface, new implementation
class LegacyTaskService implements OldTaskAPI {
  constructor(private newService: NewTaskService) {}

  // Old method signature, delegates to new implementation
  getTask(id: number): OldTask {
    const task = this.newService.findById(String(id));
    return this.toOldFormat(task);
  }
}
```

### Feature Flag Migration

Use feature flags to switch consumers from old to new system one at a time:

```typescript
function getTaskService(userId: string): TaskService {
  if (featureFlags.isEnabled('new-task-service', { userId })) {
    return new NewTaskService();
  }
  return new LegacyTaskService();
}
```

### Database Schema Migrations (Expand/Contract)

A schema change is the riskiest migration because the data is the one thing you cannot roll back by reverting a deploy. The failure mode is coupling the schema change to the code change: rename a column in the same release that starts using the new name, and during the rollout window — when old and new code run at once — one of them is querying a column that doesn't exist. The fix is to **never change a column in place**. Migrate in additive phases so old and new code are both valid at every step.

```
EXPAND ──────────────→ MIGRATE ──────────────→ CONTRACT
add the new column,    backfill existing rows,  once no code reads the
nullable, alongside    dual-write old+new from  old column, drop it in
the old one            the app                  a later, separate deploy
```

**Worked example — renaming `name` to `full_name` (PostgreSQL):**

1. **Expand.** Add `full_name` as nullable, and drop `NOT NULL` from `name` so a later release can stop writing it. Deploy. (Old code ignores the new column; nothing breaks.) Otherwise step 5 fails: in a run, the first insert without `name` was rejected with `null value in column "name" … violates not-null constraint`.
2. **Dual-write.** App writes both `name` and `full_name` on every insert/update. Deploy, and wait until **every** instance runs it.
3. **Backfill.** Copy `name → full_name` in batches by primary-key range, each in its own short transaction, pausing between batches:
   ```sql
   UPDATE users SET full_name = name
   WHERE id >= 1 AND id < 10001 AND full_name IS DISTINCT FROM name;
   -- next batch: id >= 10001 AND id < 20001, until past max(id)
   ```
   Then check that `SELECT count(*) FROM users WHERE full_name IS DISTINCT FROM name` returns 0. Checking `full_name IS NULL` isn't enough: in a run, an old instance renamed a user after the backfill; no row was left `NULL`, yet one row disagreed.
4. **Switch reads.** Point the app at `full_name`, keep writing both. Deploy and bake. If `full_name` must be `NOT NULL`, don't let `SET NOT NULL` scan a large table under an exclusive lock: add `CHECK (full_name IS NOT NULL) NOT VALID`, then run `VALIDATE CONSTRAINT` in a separate transaction (reads and writes continue; in the same transaction, the lock the `ADD` took is held through the whole scan and writes wait), then `SET NOT NULL`. PostgreSQL 12 and later use the validated check to skip the scan (in a run it logged "existing constraints … are sufficient to prove that it does not contain nulls"). Then drop the check.
5. **Contract.** Stop writing `name`, then — in a *separate, later* deploy — drop the column.

Steps 1–4 are independently deployable and reversible: if step 4 misbehaves, roll the code back and `full_name` is still being populated. The drop in step 5 is one-way. Treat each phase as a thin vertical slice — see the `incremental-implementation` skill.

**Rules:**
- **Additive first, destructive last and alone.** Adds (new nullable column, new table, new index) are safe in any deploy; drops and renames get their own deploy *after* no code references the old shape.
- **Every expand step has a tested down path.** Write and run the `down` before merging. The contract step is the exception: a down migration can recreate a dropped column but not its data, so drop only after usage is confirmed zero and a backup exists.
- **Set a lock timeout on DDL, and retry.** Even a fast `ALTER TABLE` needs an exclusive lock; while it waits behind a long transaction, every later query on the table queues behind it. In a run, an `ADD COLUMN` waiting behind a 5-second transaction held up a primary-key `SELECT` for 4 seconds; with `SET lock_timeout = '1s'` the `ALTER` gave up after 1 second and the read waited half a second. Retry the migration later instead.
- **Backfill in batches, off the hot path.** A single `UPDATE` over millions of rows locks the rows and the table for its whole run; chunk it and throttle.
- **Build large indexes without blocking writes** (Postgres `CREATE INDEX CONCURRENTLY`). It cannot run inside a transaction block, and most migration tools wrap each migration in one, so put it in its own migration marked as non-transactional (check your tool's option). A failed concurrent build leaves an `INVALID` index behind; drop it with `DROP INDEX CONCURRENTLY` and retry.
- **Decouple from code by feature flag** when the cutover is risky, exactly as in the Feature Flag Migration pattern above.

## Zombie Code

Zombie code is code that nobody owns but everybody depends on. It's not actively maintained, has no clear owner, and accumulates security vulnerabilities and compatibility issues. Signs:

- No commits in 6+ months but active consumers exist
- No assigned maintainer or team
- Failing tests that nobody fixes
- Dependencies with known vulnerabilities that nobody updates
- Documentation that references systems that no longer exist

**Response:** Either assign an owner and maintain it properly, or deprecate it with a concrete migration plan. Zombie code cannot stay in limbo — it either gets investment or removal.

## Common Rationalizations

| Rationalization | Reality |
|---|---|
| "It still works, why remove it?" | Working code that nobody maintains accumulates security debt and complexity. Maintenance cost grows silently. |
| "Someone might need it later" | If it's needed later, it can be rebuilt. Keeping unused code "just in case" costs more than rebuilding. |
| "The migration is too expensive" | Compare migration cost to ongoing maintenance cost over 2-3 years. Migration is usually cheaper long-term. |
| "We'll deprecate it after we finish the new system" | Deprecation planning starts at design time. By the time the new system is done, you'll have new priorities. Plan now. |
| "Users will migrate on their own" | They won't. Provide tooling, documentation, and incentives — or do the migration yourself (the Churn Rule). |
| "We can maintain both systems indefinitely" | Two systems doing the same thing is double the maintenance, testing, documentation, and onboarding cost. |
| "Just rename the column, it's one line" | During the rollout, old and new code run together — one will query a column that no longer exists. Expand/contract, never rename in place. |
| "I'll add the column and drop the old one in the same migration" | That couples a safe add to a destructive drop. Drops get their own deploy, after no code references the old shape. |
| "We'll write the rollback if we need it" | A migration with no down path is a deploy you can't reverse. Write and run the `down` before merging. |
| "The backfill finished, so the columns match" | Old instances still running during the rollout write only the old column. Compare with `IS DISTINCT FROM` before switching reads. |
| "Callers will see the deprecation warning" | `tsc` compiles deprecated calls without complaint, and Python hides `DeprecationWarning` raised from imported code. Make use fail in lint or CI. |
| "The date is announced, so it has to hold" | A date that breaks thirty paying consumers costs more than a re-announced one. Check measured usage first. Keep the date when the numbers or a named sign-off support it. |
| "We announced it months ago" | Announcements reach the people who read them. Headers, logs of who still calls, and brownouts reach the rest. |

## Red Flags

- Deprecated systems with no replacement available
- Deprecation announcements with no migration tooling or documentation
- "Soft" deprecation that's been advisory for years with no progress
- Zombie code with no owner and active consumers
- New features added to a deprecated system (invest in the replacement instead)
- Deprecation without measuring current usage
- Removing code without verifying zero active consumers
- A Sunset date that turns the old system off whatever the measured usage shows, with measurement gating only the later code deletion
- A schema change and the code that depends on it shipped in the same deploy
- A column renamed or dropped in place rather than via expand/contract
- A migration merged with no tested down path, or a backfill that locks the table
- DDL on a busy table with no `lock_timeout`
- `CREATE INDEX CONCURRENTLY` in a migration that runs inside a transaction
- A backfill verified only with `IS NULL`
- A deprecation that exists only in docs or email: no header, warning, or lint rule, and no record of who still calls it
- Existing tests of the deprecated code edited to silence its warning

## Verification

After completing a deprecation:

- [ ] Replacement is production-proven and covers all critical use cases
- [ ] Migration guide exists with concrete steps and examples
- [ ] Deprecated endpoints return `Deprecation`, `Sunset`, and `Link` headers; deprecated code is marked so that use fails lint or CI
- [ ] The deprecated code's existing tests pass unmodified, and a new test checks the warning
- [ ] The shutoff passed a go/no-go on measured usage against a threshold set in advance; when it failed, the date moved or the remaining callers were named and signed off
- [ ] All active consumers have been migrated (verified by metrics/logs over a full business cycle)
- [ ] Old code, tests, documentation, and configuration are fully removed
- [ ] No references to the deprecated system remain in the codebase
- [ ] Deprecation notices are removed (they served their purpose)

After a database schema migration:

- [ ] The change ships in additive phases (expand → backfill → contract), not a single in-place edit
- [ ] Old and new code are both valid against the schema at every deploy step
- [ ] Each expand migration has a tested down path; backfills run in throttled batches
- [ ] `SELECT count(*) … WHERE new IS DISTINCT FROM old` returned 0 before reads switched
- [ ] DDL runs with a `lock_timeout`; concurrent index builds run outside a transaction
- [ ] Destructive steps (drop/rename) ship in their own deploy after no code references the old shape
