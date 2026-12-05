# Testing Patterns Reference

Quick reference for common testing patterns across the stack. Use alongside the `test-driven-development` skill.

## Table of Contents

- [Test Structure (Arrange-Act-Assert)](#test-structure-arrange-act-assert)
- [Test Naming Conventions](#test-naming-conventions)
- [Common Assertions](#common-assertions)
- [Mocking Patterns](#mocking-patterns)
- [Numbers, Time, and Properties](#numbers-time-and-properties)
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

// Errors
expect(() => fn()).toThrow();
expect(() => fn()).toThrow(ValidationError);
expect(() => fn()).toThrow('specific message');

// Async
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

## Jest and pytest Equivalents

| Need | Jest | pytest |
|---|---|---|
| Equality | `expect(x).toBe(y)` / `toEqual` | `assert x == y` |
| Float tolerance | `toBeCloseTo(y)` | `x == pytest.approx(y)` |
| Expected error | `expect(() => fn()).toThrow(Err)` | `with pytest.raises(Err):` |
| Per-test setup | `beforeEach` | fixtures |
| Table of cases | `it.each(table)` | `@pytest.mark.parametrize` |
| Mock at a boundary | `jest.fn()`, `jest.mock()` | `unittest.mock`, `monkeypatch` |
| Run one test | `npx jest path -t "name"` | `pytest path::test_name` |

## React/Component Testing

```tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

describe('TaskForm', () => {
  it('submits the form with entered data', async () => {
    const onSubmit = jest.fn();
    render(<TaskForm onSubmit={onSubmit} />);

    // Find elements by accessible role/label (not test IDs)
    await screen.findByRole('textbox', { name: /title/i });
    fireEvent.change(screen.getByRole('textbox', { name: /title/i }), {
      target: { value: 'New Task' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create/i }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({ title: 'New Task' });
    });
  });

  it('shows validation error for empty title', async () => {
    render(<TaskForm onSubmit={jest.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: /create/i }));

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
  // Navigate and authenticate
  await page.goto('/');
  await page.getByRole('textbox', { name: /email/i }).fill('test@example.com');
  await page.getByLabel(/password/i).fill('testpass123');
  await page.getByRole('button', { name: /log in/i }).click();

  // Create a task
  await page.getByRole('button', { name: /new task/i }).click();
  await page.getByRole('textbox', { name: /title/i }).fill('Buy groceries');
  await page.getByRole('button', { name: /create/i }).click();

  // Verify task appears
  const task = page.getByRole('listitem', { name: /buy groceries/i });
  await expect(task).toBeVisible();

  // Complete the task
  await task.getByRole('checkbox', { name: /complete buy groceries/i }).check();
  await expect(task).toHaveCSS('text-decoration-line', 'line-through');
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
| No async error handling | Swallowed errors, false passes | Always `await` async tests |
