# Testing Patterns Reference

Quick reference for common testing patterns across the stack. Use alongside the `test-driven-development` skill.

## Table of Contents

- [Test Structure (Arrange-Act-Assert)](#test-structure-arrange-act-assert)
- [Test Naming Conventions](#test-naming-conventions)
- [Common Assertions](#common-assertions)
- [Mocking Patterns](#mocking-patterns)
- [Numbers, Time, and Properties](#numbers-time-and-properties)
- [Data Pipelines and SQL](#data-pipelines-and-sql)
- [Jest and pytest Equivalents](#jest-and-pytest-equivalents)
- [React/Component Testing](#reactcomponent-testing)
- [API / Integration Testing](#api--integration-testing)
- [E2E Testing (Playwright)](#e2e-testing-playwright)
- [Test Anti-Patterns](#test-anti-patterns)

## Test Structure (Arrange-Act-Assert)

```typescript
it('describes expected behavior', () => {
  // Arrange: Set up test data and preconditions
  const input = { title: 'Test Task', priority: 'high' };

  // Act: Perform the action being tested
  const result = createTask(input);

  // Assert: Verify the outcome
  expect(result.title).toBe('Test Task');
  expect(result.priority).toBe('high');
  expect(result.status).toBe('pending');
});
```

## Test Naming Conventions

```typescript
// Pattern: [unit] [expected behavior] [condition]
describe('TaskService.createTask', () => {
  it('creates a task with default pending status', () => {});
  it('throws ValidationError when title is empty', () => {});
  it('trims whitespace from title', () => {});
  it('generates a unique ID for each task', () => {});
});
```

## Common Assertions

```typescript
// Equality
expect(result).toBe(expected);           // Strict equality (===)
expect(result).toEqual(expected);        // Deep equality (objects/arrays)
expect(result).toStrictEqual(expected);  // Deep equality + type matching

// Truthiness
expect(result).toBeTruthy();
expect(result).toBeFalsy();
expect(result).toBeNull();
expect(result).toBeDefined();
expect(result).toBeUndefined();

// Numbers
expect(result).toBeGreaterThan(5);
expect(result).toBeLessThanOrEqual(10);
expect(result).toBeCloseTo(0.3, 5);      // Floating point

// Strings
expect(result).toMatch(/pattern/);
expect(result).toContain('substring');

// Arrays / Objects
expect(array).toContain(item);
expect(array).toHaveLength(3);
expect(object).toHaveProperty('key', 'value');

// Errors (synchronous functions only: a rejected promise never reaches toThrow)
expect(() => fn()).toThrow();
expect(() => fn()).toThrow(ValidationError);
expect(() => fn()).toThrow('specific message');

// Async: always await, or the assertion runs after the test has finished
await expect(asyncFn()).resolves.toBe(value);
await expect(asyncFn()).rejects.toThrow(Error);
```

## Mocking Patterns

### Mock Functions

```typescript
const mockFn = jest.fn();
mockFn.mockReturnValue(42);
mockFn.mockResolvedValue({ data: 'test' });
mockFn.mockImplementation((x) => x * 2);

expect(mockFn).toHaveBeenCalled();
expect(mockFn).toHaveBeenCalledWith('arg1', 'arg2');
expect(mockFn).toHaveBeenCalledTimes(3);
```

### Mock Modules

```typescript
// Mock an entire module
jest.mock('./database', () => ({
  query: jest.fn().mockResolvedValue([{ id: 1, title: 'Test' }]),
}));

// Mock specific exports
jest.mock('./utils', () => ({
  ...jest.requireActual('./utils'),
  generateId: jest.fn().mockReturnValue('test-id'),
}));
```

### Mock at Boundaries Only

```
Mock these:                    Don't mock these:
├── Database calls             ├── Internal utility functions
├── HTTP requests              ├── Business logic
├── File system operations     ├── Data transformations
├── External API calls         ├── Validation functions
└── Time/Date (when needed)    └── Pure functions
```

## Numbers, Time, and Properties

### Money

Compute in integer minor units or a decimal type, round once at a defined point, and assert exact values. Binary floats can't represent most decimal fractions: `3 * 3.335` is `10.004999999999999` in JavaScript, so rounding it gives `10.00` instead of `10.01`.

```typescript
// Integer minor units: unit price in thousandths, line total rounded half-up to cents
const lineTotalCents = (quantity: number, unitPriceMilli: number) =>
  Math.round((quantity * unitPriceMilli) / 10);

it('rounds three units at 3.335 to 10.01', () => {
  expect(lineTotalCents(3, 3335)).toBe(1001);
});
```

`Math.round` rounds halves toward positive infinity, so `-1000.5` becomes `-1000`. For refunds and other negative amounts, division, or banker's rounding, use a decimal library instead of hand-rolled rounding.

```python
from decimal import Decimal, ROUND_HALF_UP

def invoice_total(lines):
    total = sum(Decimal(quantity) * Decimal(unit_price) for quantity, unit_price in lines)
    return total.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

def test_rounds_three_units_at_3_335_to_10_01():
    # Build Decimals from strings: Decimal(3.335) inherits the float error and rounds to 10.00
    assert invoice_total([(3, "3.335")]) == Decimal("10.01")
```

### Other Floats

Assert with a tolerance, never exact equality:

```typescript
expect(0.1 + 0.2).toBeCloseTo(0.3);
```

```python
assert 0.1 + 0.2 == pytest.approx(0.3)
```

### Time and Randomness

Prefer passing the clock in, as `checkOverdue(task, now)` does. When you can't change the signature, freeze the clock for the test:

```typescript
beforeEach(() => jest.useFakeTimers().setSystemTime(new Date('2025-01-02T00:00:00Z')));
afterEach(() => jest.useRealTimers());
```

Inject random generators the same way (`shuffle(items, rng)`) and seed them in tests. fast-check and Hypothesis report the failing input so a failure can be replayed.

### Property-Based Tests

For parsers, calculations, and serializers, assert an invariant over generated inputs instead of a handful of examples:

```typescript
import fc from 'fast-check';

it('splitting an amount never loses or creates a cent', () => {
  fc.assert(
    fc.property(fc.integer({ min: 0, max: 1_000_000 }), fc.integer({ min: 1, max: 50 }), (totalCents, parts) => {
      const shares = splitCents(totalCents, parts);
      expect(shares).toHaveLength(parts);
      expect(shares.reduce((sum, share) => sum + share, 0)).toBe(totalCents);
    }),
  );
});
```

```python
from hypothesis import given, strategies as st

@given(st.integers(min_value=0, max_value=1_000_000), st.integers(min_value=1, max_value=50))
def test_split_never_loses_or_creates_a_cent(total_cents, parts):
    shares = split_cents(total_cents, parts)
    assert len(shares) == parts
    assert sum(shares) == total_cents
```

A property must be able to fail: check it once against a naive implementation (for example, every share set to `round(total / parts)`) and watch it fail before trusting it.

## Data Pipelines and SQL

Hand-build a tiny input that contains the awkward cases (repeated keys, NULLs, ties), then assert the whole output table. Here the default `groupby` silently drops the order with no country; this test fails on that assertion until the code passes `dropna=False`:

```python
import pandas as pd

def revenue_by_country(orders: pd.DataFrame) -> pd.DataFrame:
    return orders.groupby("country", dropna=False, as_index=False)["amount_cents"].sum()

def test_revenue_by_country_keeps_orders_without_a_country():
    orders = pd.DataFrame({
        "country": ["ID", "ID", "SG", None],
        "amount_cents": [100, 250, 300, 50],
    })

    result = revenue_by_country(orders)

    expected = pd.DataFrame({"country": ["ID", "SG", None], "amount_cents": [350, 300, 50]})
    pd.testing.assert_frame_equal(
        result.sort_values("country").reset_index(drop=True), expected  # row order isn't guaranteed
    )
    assert result["amount_cents"].sum() == orders["amount_cents"].sum()  # nothing dropped
```

Test SQL on the engine production runs. For an embedded engine that is the engine itself; for Postgres or a warehouse, a container or a dedicated test project:

```python
import duckdb

TOP_CUSTOMERS_SQL = """
SELECT customer_id, SUM(amount_cents) AS total_cents
FROM orders
GROUP BY customer_id
ORDER BY total_cents DESC, customer_id
"""

def test_top_customers_breaks_ties_by_id():
    con = duckdb.connect()  # production runs DuckDB
    con.execute(
        "CREATE TABLE orders AS SELECT * FROM (VALUES (2, 200), (1, 300), (2, 100), (3, 100), (NULL, 50))"
        " t(customer_id, amount_cents)"
    )
    assert con.sql(TOP_CUSTOMERS_SQL).fetchall() == [(1, 300), (2, 300), (3, 100), (None, 50)]
```

Why the engine matters (measured on SQLite 3.53 and DuckDB 2.0):

| Expression | SQLite | DuckDB |
|---|---|---|
| `ORDER BY x` with NULLs | NULLs first | NULLs last |
| `SELECT 7/2` | `3` | `3.5` |
| `'Apple' LIKE 'apple'` | true | false |

Data-quality checks in the pipeline (uniqueness, not-null, accepted values, row-count reconciliation with dbt tests or Great Expectations) complement these tests: they catch bad inputs in production, while unit tests catch bad logic before it ships.

## Jest and pytest Equivalents

| Need | Jest | pytest |
|---|---|---|
| Equality | `expect(x).toBe(y)` / `toEqual` | `assert x == y` |
| Float tolerance | `toBeCloseTo(y)` | `x == pytest.approx(y)` |
| Expected error | `expect(() => fn()).toThrow(Err)`; async: `await expect(p).rejects.toThrow(Err)` | `with pytest.raises(Err):` |
| Per-test setup | `beforeEach` | fixtures |
| Table of cases | `it.each(table)` | `@pytest.mark.parametrize` |
| Mock at a boundary | `jest.fn()`, `jest.mock()` | `unittest.mock`, `monkeypatch` |
| Run one test | `npx jest path -t "name"` | `pytest path::test_name` |

## React/Component Testing

```tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

describe('TaskForm', () => {
  it('submits the form with entered data', async () => {
    const user = userEvent.setup(); // real event sequences (focus, keydown, input), unlike fireEvent
    const onSubmit = jest.fn();
    render(<TaskForm onSubmit={onSubmit} />);

    // Find elements by accessible role/label (not test IDs)
    await user.type(screen.getByRole('textbox', { name: /title/i }), 'New Task');
    await user.click(screen.getByRole('button', { name: /create/i }));

    expect(onSubmit).toHaveBeenCalledWith({ title: 'New Task' });
  });

  it('shows validation error for empty title', async () => {
    const user = userEvent.setup();
    render(<TaskForm onSubmit={jest.fn()} />);

    await user.click(screen.getByRole('button', { name: /create/i }));

    expect(await screen.findByText(/title is required/i)).toBeInTheDocument();
  });
});
```

## API / Integration Testing

```typescript
import request from 'supertest';
import { app } from '../src/app';

describe('POST /api/tasks', () => {
  it('creates a task and returns 201', async () => {
    const response = await request(app)
      .post('/api/tasks')
      .send({ title: 'Test Task' })
      .set('Authorization', `Bearer ${testToken}`)
      .expect(201);

    expect(response.body).toMatchObject({
      id: expect.any(String),
      title: 'Test Task',
      status: 'pending',
    });
  });

  it('returns 422 for invalid input', async () => {
    const response = await request(app)
      .post('/api/tasks')
      .send({ title: '' })
      .set('Authorization', `Bearer ${testToken}`)
      .expect(422);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 401 without authentication', async () => {
    await request(app)
      .post('/api/tasks')
      .send({ title: 'Test' })
      .expect(401);
  });
});
```

## E2E Testing (Playwright)

```typescript
import { test, expect } from '@playwright/test';

test('user can create and complete a task', async ({ page }) => {
  // Navigate and authenticate (in a real suite, log in once in a setup project and reuse storageState)
  await page.goto('/');
  await page.getByRole('textbox', { name: /email/i }).fill('test@example.com');
  await page.getByLabel(/password/i).fill('testpass123');
  await page.getByRole('button', { name: /log in/i }).click();

  // Create a task
  await page.getByRole('button', { name: /new task/i }).click();
  await page.getByRole('textbox', { name: /title/i }).fill('Buy groceries');
  await page.getByRole('button', { name: /create/i }).click();

  // Verify task appears. A list item takes no accessible name from its text,
  // so getByRole('listitem', { name }) matches nothing: filter by text instead
  const task = page.getByRole('listitem').filter({ hasText: 'Buy groceries' });
  await expect(task).toBeVisible();

  // Complete the task, and assert its state rather than its styling
  const checkbox = task.getByRole('checkbox', { name: /complete buy groceries/i });
  await checkbox.check();
  await expect(checkbox).toBeChecked();
});
```

## Test Anti-Patterns

| Anti-Pattern | Problem | Better Approach |
|---|---|---|
| Testing implementation details | Breaks on refactor | Test inputs/outputs |
| Snapshot everything | No one reviews snapshot diffs | Assert specific values |
| Shared mutable state | Tests pollute each other | Setup/teardown per test |
| Testing third-party code | Wastes time, not your bug | Mock the boundary |
| Skipping tests to pass CI | Hides real bugs | Fix or delete the test |
| Using `test.skip` permanently | Dead code | Remove or fix it |
| Overly broad assertions | Doesn't catch regressions | Be specific |
| Partial assertions on ordered results | `tasks[0]` vs `tasks[1]` passes for many wrong sorts | Assert the full order (`toEqual` on the list of IDs) |
| No async error handling | Swallowed errors, false passes | Always `await` async tests |
