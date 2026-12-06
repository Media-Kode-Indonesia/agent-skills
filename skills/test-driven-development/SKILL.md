---
name: test-driven-development
description: Drives development with tests (TDD, red-green-refactor). Use when implementing any logic, fixing any bug, or changing any behavior. Use when you need to prove that code works, when a bug report arrives, or when you're about to modify existing functionality. Use when writing integration tests, choosing mocks or test doubles, or testing data transformations and SQL. Use when changing legacy code that lacks coverage.
---

# Test-Driven Development

## Overview

Write a failing test before writing the code that makes it pass. For bug fixes, reproduce the bug with a test before attempting a fix. Tests are proof — "seems right" is not done. A codebase with good tests is an AI agent's superpower; a codebase without tests is a liability.

## When to Use

- Implementing any new logic or behavior
- Fixing any bug (the Prove-It Pattern)
- Modifying existing functionality
- Adding edge case handling
- Any change that could break existing behavior

**When NOT to use:** Pure configuration changes, documentation updates, or static content changes that have no behavioral impact.

**Related:** For browser-based changes, combine TDD with runtime verification from `browser-testing-with-devtools`.

## The TDD Cycle

```
    RED                GREEN              REFACTOR
 Write a test    Write minimal code    Clean up the
 that fails  ──→  to make it pass  ──→  implementation  ──→  (repeat)
      │                  │                    │
      ▼                  ▼                    ▼
   Test FAILS        Test PASSES         Tests still PASS
```

### Step 1: RED — Write a Failing Test

Write the test first. It must fail. A test that passes immediately proves nothing.

```typescript
// RED: createTask is a stub that returns {}, so this fails at the first assertion
describe('TaskService', () => {
  it('creates a task with title and default status', async () => {
    const task = await taskService.createTask({ title: 'Buy groceries' });

    expect(task.id).toBeDefined();
    expect(task.title).toBe('Buy groceries');
    expect(task.status).toBe('pending');
    expect(task.createdAt).toBeInstanceOf(Date);
  });
});
```

**Watch it fail for the right reason.** Read the failure before writing any code. RED counts only when an assertion you wrote fails on the missing behavior (here: `task.id` is `undefined`). A failure from an import error, a typo, a missing fixture, or a syntax error proves nothing: fix the test until it reaches its assertion. If the code under test doesn't exist yet, add a stub that loads and returns the wrong value, so the test fails at the assertion and not at load time.

### Step 2: GREEN — Make It Pass

Write the minimum code to make the test pass. Don't over-engineer:

```typescript
// GREEN: Minimal implementation, only what the test demands
export async function createTask(input: { title: string }): Promise<Task> {
  return {
    id: generateId(),
    title: input.title,
    status: 'pending' as const,
    createdAt: new Date(),
  };
}
// Persistence arrives with the next RED test ("a created task can be retrieved"), not before.
```

Minimum means no input validation, error types, or extra input formats that no failing test exercises. Rejecting negative or non-numeric input, or parsing exponent notation, is new behavior: it arrives with its own RED test when a requirement calls for it. Until then it is code nothing protects, and the reviewer has to guess whether it was intended.

### Step 3: REFACTOR — Clean Up

With tests green, improve the code without changing behavior:

- Extract shared logic
- Improve naming
- Remove duplication
- Optimize if necessary

Run tests after every refactor step to confirm nothing broke.

## The Prove-It Pattern (Bug Fixes)

When a bug is reported, **do not start by trying to fix it.** Start by writing a test that reproduces it.

```
Bug report arrives
       │
       ▼
  Write a test that demonstrates the bug
       │
       ▼
  Test FAILS (confirming the bug exists)
       │
       ▼
  Implement the fix
       │
       ▼
  Test PASSES (proving the fix works)
       │
       ▼
  Run full test suite (no regressions)
```

**Example:**

```typescript
// Bug: "Completing a task doesn't update the completedAt timestamp"

// Step 1: Write the reproduction test (it should FAIL)
it('sets completedAt when task is completed', async () => {
  const task = await taskService.createTask({ title: 'Test' });
  const completed = await taskService.completeTask(task.id);

  expect(completed.status).toBe('completed');
  expect(completed.completedAt).toBeInstanceOf(Date);  // This fails → bug confirmed
});

// Step 2: Fix the bug
export async function completeTask(id: string): Promise<Task> {
  return db.tasks.update(id, {
    status: 'completed',
    completedAt: new Date(),  // This was missing
  });
}

// Step 3: Test passes → bug fixed, regression guarded
```

The same pattern applies to security findings: turn each abuse case from `security-and-hardening` into a failing test, then fix it.

## Changing Untested Code

TDD still applies when the code you must change has no tests. Pin its current behavior first:

1. **Write characterization tests.** Call the code with representative inputs and assert whatever it returns today, even if it looks wrong. They describe current behavior, not desired behavior.
2. **Run them: they must pass.** A failing characterization test means you misread the code, not that you found the bug.
3. **Make them fail once.** These tests never went through RED, so break the code on purpose (flip a condition, drop a line) or run a mutation tool (Stryker, mutmut), and confirm at least one test fails. Revert the break.
4. **Create a seam if needed.** If the code can't be called from a test (hard-coded clock, network, global state), make the smallest refactor that lets a test reach it, such as passing the dependency in, and keep that commit separate from the behavior change.
5. **Then change it test-first.** Use the TDD cycle or the Prove-It Pattern. Update a characterization test only when the behavior change is intended, and say so in the commit message.

## The Test Pyramid

Invest testing effort according to the pyramid — most tests should be small and fast, with progressively fewer tests at higher levels. The percentages are a starting heuristic, not a quota: integration-heavy services and data pipelines shift weight toward integration tests.

```
          ╱╲
         ╱  ╲         E2E Tests (~5%)
        ╱    ╲        Full user flows, real browser
       ╱──────╲
      ╱        ╲      Integration Tests (~15%)
     ╱          ╲     Component interactions, API boundaries
    ╱────────────╲
   ╱              ╲   Unit Tests (~80%)
  ╱                ╲  Pure logic, isolated, milliseconds each
 ╱──────────────────╲
```

**The Beyonce Rule:** If you liked it, you should have put a test on it. Infrastructure changes, refactoring, and migrations are not responsible for catching your bugs — your tests are. If a change breaks your code and you didn't have a test for it, that's on you.

### Test Sizes (Resource Model)

Beyond the pyramid levels, classify tests by what resources they consume:

| Size | Constraints | Speed | Example |
|------|------------|-------|---------|
| **Small** | Single process, no I/O, no network, no database | Milliseconds | Pure function tests, data transforms |
| **Medium** | Multi-process OK, localhost only, no external services | Seconds | API tests with test DB, component tests |
| **Large** | Multi-machine OK, external services allowed | Minutes | E2E tests, performance benchmarks, staging integration |

Small tests should make up the vast majority of your suite. They're fast, reliable, and easy to debug when they fail.

### Decision Guide

```
Is it pure logic with no side effects?
  → Unit test (small)

Does it cross a boundary (API, database, file system)?
  → Integration test (medium)

Is it a critical user flow that must work end-to-end?
  → E2E test (large) — limit these to critical paths
```

## Writing Good Tests

### Name the Break

Before writing a test body, name the change to production code that should make it fail, and check that the change would be a bug, not a decision. A test earns its place by catching a wrong branch, a wrong argument, a missing side effect, a boundary case, or a broken contract.

**Derive expected values by hand.** An expectation computed by the code under test, or by the helpers it uses, passes whatever that code returns:

```typescript
const lines = [{ unitCents: 1250, qty: 2 }, { unitCents: 499, qty: 1 }];

// Bad: the expected total reuses the helper the code under test is built on
expect(invoiceTotal(lines)).toBe(lines.reduce((sum, l) => sum + lineTotal(l), 0));

// Good: worked out by hand, 2 × 1250 + 1 × 499 = 2999 cents
expect(invoiceTotal(lines)).toBe(2999);
```

**Don't write change detectors.** A test that only an intentional change can fail (a constant's value, exact message wording, private structure) fires on every redesign and sleeps through bugs. Test the behavior that depends on the decision:

```typescript
// Bad: fails when the retry policy changes on purpose, passes when retrying is broken
expect(MAX_RETRIES).toBe(5);

// Good: the behavior the constant controls
it('gives up after 5 failed attempts', async () => {
  const send = failingSender(); // a fake that always throws and counts calls
  await expect(deliver(message, send)).rejects.toThrow();
  expect(send.attempts).toBe(5);
});
```

**Run the mutation check before you finish.** For each realistic mutation of the code you wrote, at least one test should fail: a wrong constant or argument, the wrong branch taken, a missing state change or side effect, an empty or default return, missing validation for empty, zero, unauthorized, or malformed input. Flip it in your head, or in the code and revert, or run a mutation tool (Stryker, mutmut). A mutation that no test catches marks behavior nothing protects, or a test that can't fail. The check tests your tests against code you already wrote; it is not a list of features to add. If it turns up code that no requirement asks for, delete the code rather than writing a test to keep it. If it turns up code the requirement does need but no test pins, such as rounding each float price to a whole number of minor units (`1.005 * 1000` is `1004.9999999999999`), write the test that pins it and run it with that code mutated: the run must fail, and that failing run is the test's RED step.

### Test State, Not Interactions

Assert on the *outcome* of an operation, not on which methods were called internally. Tests that verify method call sequences break when you refactor, even if the behavior is unchanged.

```typescript
// Good: Tests what the function does (state-based)
it('returns tasks sorted by creation date, newest first', async () => {
  // Arrange out of order, so the input order can't pass by accident
  const oldest = await seedTask({ createdAt: new Date('2025-01-01') });
  const newest = await seedTask({ createdAt: new Date('2025-01-03') });
  const middle = await seedTask({ createdAt: new Date('2025-01-02') });

  const tasks = await listTasks({ sortBy: 'createdAt', sortOrder: 'desc' });

  // Assert the whole order: comparing only the first two items passes for many wrong sorts
  expect(tasks.map((t) => t.id)).toEqual([newest.id, middle.id, oldest.id]);
});

// Bad: Tests how the function works internally (interaction-based)
it('calls db.query with ORDER BY created_at DESC', async () => {
  await listTasks({ sortBy: 'createdAt', sortOrder: 'desc' });
  expect(db.query).toHaveBeenCalledWith(
    expect.stringContaining('ORDER BY created_at DESC')
  );
});
```

### DAMP Over DRY in Tests

In production code, DRY (Don't Repeat Yourself) is usually right. In tests, **DAMP (Descriptive And Meaningful Phrases)** is better. A test should read like a specification — each test should tell a complete story without requiring the reader to trace through shared helpers.

```typescript
// DAMP: Each test is self-contained and readable
it('rejects tasks with empty titles', async () => {
  const input = { title: '', assignee: 'user-1' };
  await expect(createTask(input)).rejects.toThrow('Title is required');
});

it('trims whitespace from titles', async () => {
  const input = { title: '  Buy groceries  ', assignee: 'user-1' };
  const task = await createTask(input);
  expect(task.title).toBe('Buy groceries');
});

// Over-DRY: Shared setup obscures what each test actually verifies
// (Don't do this just to avoid repeating the input shape)
```

Duplication in tests is acceptable when it makes each test independently understandable.

**Await async assertions.** `createTask` returns a promise, so `expect(() => createTask(input)).toThrow()` never sees the rejection: the test fails for the wrong reason, or the runner crashes on an unhandled rejection. Use `await expect(promise).rejects.toThrow(...)`.

### Prefer Real Implementations Over Mocks

Use the simplest test double that gets the job done. The more your tests use real code, the more confidence they provide.

```
Preference order (most to least preferred):
1. Real implementation  → Highest confidence, catches real bugs
2. Fake                 → In-memory version of a dependency (e.g., fake DB)
3. Stub                 → Returns canned data, no behavior
4. Mock (interaction)   → Verifies method calls — use sparingly
```

**Use mocks only when:** the real implementation is too slow, non-deterministic, or has side effects you can't control (external APIs, email sending). Over-mocking creates tests that pass while production breaks.

### Control Time, Randomness, and Numbers

Most flaky tests, and most tests that are green while the code is wrong, come from hidden inputs. Make them explicit:

- **Time:** pass the clock in (`checkOverdue(task, now)` below) instead of calling `new Date()` inside the logic.
- **Randomness:** inject or seed the generator, and report the seed when a test fails.
- **Money:** compute in integer minor units or a decimal type and assert exact values. Never do currency arithmetic in floats and then compare the result: `3 * 3.335` is `10.004999999999999`. Convert prices to minor units before any arithmetic, not after: patching a float result is fragile, since `(0.015).toFixed(2)` is `"0.01"` and `Math.round((2.135 + Number.EPSILON) * 100)` is `213`, each a cent short. If an existing interface must keep returning a decimal number (dollars rather than cents), convert from the exact minor-unit result only at that boundary (`cents / 100`), so each asserted value is an exact cent amount.
- **Other floats:** assert with a tolerance (`toBeCloseTo`, `pytest.approx`), never exact equality.
- **Wide input spaces** (parsers, calculations, serializers): add property-based tests that assert invariants over generated inputs.

Examples in Jest and pytest: `references/testing-patterns.md` → Numbers, Time, and Properties.

### Test Data Transformations and SQL

Pipelines, SQL models, and DataFrame code are logic too, and they fail quietly: a row disappears, and nothing throws.

- **Hand-build tiny inputs.** Three to ten rows that cover duplicates, NULLs, ties, boundary dates, and time zones; assert the exact output, not just its row count. pandas `groupby` drops rows whose key is NULL unless you pass `dropna=False`, and only a fixture with a NULL key shows it.
- **Compare whole tables.** Sort rows and reset the index before `pd.testing.assert_frame_equal`, since row order is rarely guaranteed; money columns compare exactly, other floats with a tolerance.
- **Run SQL tests on the production engine** (a container or the warehouse's test project). Engines disagree: SQLite sorts NULLs first and evaluates `7/2` to `3`, while DuckDB sorts them last and returns `3.5`.
- **Keep data-quality checks separate.** Uniqueness, not-null, and reconciliation checks in the pipeline (dbt tests, Great Expectations) catch bad inputs; unit tests catch bad logic. You need both.

Examples: `references/testing-patterns.md` → Data Pipelines and SQL.

### Use the Arrange-Act-Assert Pattern

```typescript
it('marks overdue tasks when deadline has passed', async () => {
  // Arrange: Set up the test scenario
  const task = await createTask({
    title: 'Test',
    deadline: new Date('2025-01-01'),
  });

  // Act: Perform the action being tested
  const result = checkOverdue(task, new Date('2025-01-02'));

  // Assert: Verify the outcome
  expect(result.isOverdue).toBe(true);
});
```

### One Assertion Per Concept

```typescript
// Good: Each test verifies one behavior
it('rejects empty titles', () => { ... });
it('trims whitespace from titles', () => { ... });
it('enforces maximum title length', () => { ... });

// Bad: Everything in one test
it('validates titles correctly', async () => {
  await expect(createTask({ title: '' })).rejects.toThrow();
  expect((await createTask({ title: '  hello  ' })).title).toBe('hello');
  await expect(createTask({ title: 'a'.repeat(256) })).rejects.toThrow();
});
```

### Name Tests Descriptively

```typescript
// Good: Reads like a specification
describe('TaskService.completeTask', () => {
  it('sets status to completed and records timestamp', ...);
  it('throws NotFoundError for non-existent task', ...);
  it('is idempotent — completing an already-completed task is a no-op', ...);
  it('sends notification to task assignee', ...);
});

// Bad: Vague names
describe('TaskService', () => {
  it('works', ...);
  it('handles errors', ...);
  it('test 3', ...);
});
```

## Test Anti-Patterns to Avoid

| Anti-Pattern | Problem | Fix |
|---|---|---|
| Testing implementation details | Tests break when refactoring even if behavior is unchanged | Test inputs and outputs, not internal structure |
| Flaky tests (timing, order-dependent) | Erode trust in the test suite | Use deterministic assertions, isolate test state |
| Testing framework code | Wastes time testing third-party behavior | Only test YOUR code |
| Snapshot abuse | Large snapshots nobody reviews, break on any change | Use snapshots sparingly and review every change |
| No test isolation | Tests pass individually but fail together | Each test sets up and tears down its own state |
| Mocking everything | Tests pass but production breaks | Prefer real implementations > fakes > stubs > mocks. Mock only at boundaries where real deps are slow or non-deterministic |
| Partial assertions | Checking the first item or the row count passes for wrong results | Assert the whole result: the full order, every field that matters |
| Mirror assertions | The expected value is computed by the code under test or its helpers, so the test passes whatever the code does | Hand-derive the expected value as a literal |
| Change detectors | Fail on intentional changes (a constant, message wording), pass through real bugs | Assert the behavior that depends on the value |

## When to Use Subagents for Testing

For complex bug fixes, spawn a subagent to write the reproduction test:

```
Main agent: "Spawn a subagent to write a test that reproduces this bug:
[bug description]. The test should fail with the current code."

Subagent: Writes the reproduction test

Main agent: Verifies the test fails, then implements the fix,
then verifies the test passes.
```

This separation ensures the test is written without knowledge of the fix, making it more robust.

## See Also

For detailed testing patterns, examples, and anti-patterns across frameworks, see `references/testing-patterns.md`.

## Common Rationalizations

| Rationalization | Reality |
|---|---|
| "I'll write tests after the code works" | You won't. And tests written after the fact test implementation, not behavior. |
| "This is too simple to test" | Simple code gets complicated. The test documents the expected behavior. |
| "Tests slow me down" | Tests slow you down now. They speed you up every time you change the code later. |
| "I tested it manually" | Manual testing doesn't persist. Tomorrow's change might break it with no way to know. |
| "The code is self-explanatory" | Tests ARE the specification. They document what the code should do, not what it does. |
| "It's just a prototype" | Prototypes become production code. Tests from day one prevent the "test debt" crisis. |
| "It failed, so RED is done" | A failure from a missing import or a typo proves nothing about behavior. RED counts only when your assertion fails for the reason you expect. |
| "There are no tests here, so TDD doesn't apply" | Characterize the current behavior first. After that, the change is test-first like any other. |
| "The new tests pass, so the code is covered" | A test that has never failed may not be able to. Break the code once and watch a test catch it. |
| "I'll add input validation while I'm in here" | Validation is behavior. Without a failing test and a requirement behind it, it is unrequested code that nothing protects. Add it in its own RED-GREEN cycle when it's needed. |
| "The tests cover every line" | Coverage counts lines executed, not bugs caught. Mutate the code: if no test fails, the behavior is unprotected. |
| "Let me run the tests again just to be extra sure" | After a clean test run, repeating the same command adds nothing unless the code has changed since. Run again after subsequent edits, not as reassurance. |

## Red Flags

- Writing code without any corresponding tests
- Tests that pass on the first run (they may not be testing what you think)
- A RED test that fails on an import error, typo, or setup problem instead of its assertion
- Changing untested code without first pinning its current behavior
- Money or other float results compared with exact float equality
- Assertions on part of a result (the first two items, a row count) where the whole result is cheap to check
- `expect(() => asyncFn()).toThrow()`, or an async assertion without `await`
- Tests added to existing code that were never seen failing
- SQL tested on a different database engine than production
- "All tests pass" but no tests were actually run
- Bug fixes without reproduction tests
- Tests that test framework behavior instead of application behavior
- Expected values computed by the code under test, or tests that only fail when a constant or message changes
- A GREEN step that adds validation, error handling, or input formats no failing test asked for
- Test names that don't describe the expected behavior
- Skipping tests to make the suite pass
- Running the same test command twice in a row without any intervening code change

## Verification

After completing any implementation:

- [ ] Every new behavior has a corresponding test
- [ ] Each RED test was seen failing on its assertion, not on a load or setup error
- [ ] All tests pass with the project's own test command (`npm test`, `pytest`, `go test ./...`)
- [ ] Bug fixes include a reproduction test that failed before the fix
- [ ] Untested code that was changed first got characterization tests
- [ ] Tests that never went through RED were seen failing against a deliberately broken version (or a mutation tool)
- [ ] Each test names the break it catches; expected values are hand-derived, and for each realistic mutation of the new code at least one test fails
- [ ] Test names describe the behavior being verified
- [ ] No tests were skipped or disabled
- [ ] Coverage hasn't decreased (if tracked)

**Note:** Run each test command after a change that could affect the result. After a clean run, don't repeat the same command unless the code has changed since — re-running on unchanged code adds no confidence.
