---
name: api-and-interface-design
description: Designs stable APIs and interfaces with explicit contracts. Use when designing or evolving REST or GraphQL endpoints, SDKs, module boundaries, component props, or the contract between frontend and backend. Use when choosing error formats and status codes, how JSON carries dates, IDs and money, pagination, filtering and sorting, versioning, idempotent retries, or concurrency control against lost updates. Use when deciding whether a renamed field, a new enum value or another edit breaks existing clients.
---

# API and Interface Design

## Overview

Design stable, well-documented interfaces that are hard to misuse. Good interfaces make the right thing easy and the wrong thing hard. This applies to REST APIs, GraphQL schemas, module boundaries, component props, and any surface where one piece of code talks to another.

## When to Use

- Designing new API endpoints, GraphQL types, SDKs, or module boundaries
- Defining contracts between teams, or between frontend and backend
- Creating component prop interfaces
- Changing an existing public interface, including "small" changes like renaming a field or adding an enum value

**Hand off to another skill when:**
- Hardening an endpoint (authorization, rate limiting, CORS, mass assignment) → `security-and-hardening`
- Removing an old API or moving consumers to a new one → `deprecation-and-migration`
- Choosing the version number and changelog for a release → `git-workflow-and-versioning`

## Core Principles

### Hyrum's Law

> With a sufficient number of users of an API, all observable behaviors of your system will be depended on by somebody, regardless of what you promise in the contract.

Every public behavior, including undocumented quirks, error message text, timing, default sort order and page size, becomes a de facto contract once users depend on it:

- **Be intentional about what you expose.** Every observable behavior is a potential commitment.
- **Don't leak implementation details.** If users can observe it, they will depend on it.
- **Plan for deprecation at design time.** See `deprecation-and-migration`.
- **Tests are not enough.** Contract tests cover what you promised, not what consumers rely on.

### The One-Version Rule

Avoid forcing consumers to choose between multiple versions of the same dependency or API. Diamond dependency problems arise when different consumers need different versions of the same thing. Design for a world where only one version exists at a time: extend rather than fork.

## Design Process

1. **Name the consumers and how they upgrade.** A web app deployed with the server can change in the same release; a mobile app or a partner integration runs old code for months. Write down which consumers exist; it decides which changes are breaking.
2. **Write the contract before the code:** TypeScript types or a schema (Zod, OpenAPI, GraphQL SDL), covering error responses as well as success.
3. **Settle the cross-cutting rules once:** error format, naming, wire formats, pagination, idempotency, concurrency. The sections below give the defaults.
4. **Keep the brief and your decisions apart.** Any requirement the brief or ticket doesn't state is a decision you made. That includes auth on an endpoint the brief calls public, a required header, a size or time limit, an extra endpoint, and a default from this skill. List each one in an "Assumptions and additions" section of the design doc or the contract's description, with its reason, so the user can confirm or strike it. A reason is a rule in this skill or something you can point to in the repository. It is never a fact about the consumers that you supplied yourself ("the mobile app retries on timeouts").
5. **Check every change against the compatibility table** in [Evolving a Contract](#evolving-a-contract). Review the diff of the contract file itself (OpenAPI document, GraphQL SDL, exported `.d.ts`), not only the implementation.
6. **Test the contract.** Validate real responses, including error responses, against the published schema in the test suite, and run it.
7. **Commit the contract and its documentation with the implementation.**

### Contract First

Define the interface before implementing it. The contract is the spec; implementation follows.

```typescript
interface TaskAPI {
  // Creates a task and returns it with server-generated fields
  createTask(input: CreateTaskInput, opts: { idempotencyKey: string }): Promise<Task>;

  // Returns one page of tasks matching filters, newest first
  listTasks(params: ListTasksParams): Promise<Page<Task>>;

  // Returns a single task or throws NotFoundError
  getTask(id: TaskId): Promise<Task>;

  // Partial update; fails with PreconditionFailed if the task changed since `version`
  updateTask(id: TaskId, input: UpdateTaskInput, opts: { version: number }): Promise<Task>;

  // Idempotent delete: succeeds even if already deleted
  deleteTask(id: TaskId): Promise<void>;
}
```

## Wire Formats

JSON has fewer types than your language, so declare the wire type explicitly:

- **Timestamps are strings.** `JSON.stringify` turns a `Date` into an ISO string, and `JSON.parse` does not turn it back: a field typed `Date` on the client holds a string, and `task.createdAt.getTime()` throws `TypeError`. Send RFC 3339 strings with an offset (`"2025-01-02T03:04:05Z"`) and parse them at the boundary.
- **64-bit IDs are strings.** `JSON.parse` rounds integers above 2^53 − 1: `9007199254740993` arrives as `9007199254740992`, a different record.
- **Money is never a float.** Send integer minor units (`"amountCents": 1999`) or a decimal string with a currency (`{ "amount": "19.99", "currency": "USD" }`).

```typescript
// Wire type: what actually crosses the network
interface TaskDTO {
  id: string;            // even if the database column is BIGINT
  title: string;
  description: string | null;
  createdAt: string;     // RFC 3339, UTC
  status: 'pending' | 'in_progress' | 'completed';
}
```

## Consistent Error Semantics

Pick one error format and use it everywhere. Prefer the standard one, Problem Details (RFC 9457, `Content-Type: application/problem+json`), over an in-house shape:

```json
{
  "type": "https://api.example.com/problems/validation-error",
  "title": "Request body failed validation",
  "status": 422,
  "detail": "title must not be empty",
  "instance": "/api/tasks",
  "errors": { "title": ["Too small: expected string to have >=1 characters"] }
}
```

`type`, `title`, `status`, `detail` and `instance` are the standard members; add extension members such as `errors` for machine-readable details. Document one status mapping and follow it:

```
400 → Malformed request (unparseable JSON, wrong content type)
401 → Not authenticated
403 → Authenticated but not allowed to perform this action
404 → Resource not found, or exists but the caller may not see it (see security-and-hardening)
409 → Conflict: duplicate, or a request with the same Idempotency-Key is still in progress
412 → If-Match does not match the current version (stale update)
422 → Well-formed but fails validation; also an Idempotency-Key reused with a different body
428 → If-Match required but missing
429 → Rate limited; send Retry-After
500 → Server error (never expose internal details)
```

**Don't mix patterns.** If some endpoints throw, others return null, and others return `{ error }`, the consumer can't predict behavior.

## Validate at Boundaries

Trust internal code. Validate at system edges where external input enters:

```typescript
import * as z from 'zod';

app.post('/api/tasks', async (req, res) => {
  const result = CreateTaskSchema.safeParse(req.body);
  if (!result.success) {
    return res.status(422).type('application/problem+json').json({
      type: 'https://api.example.com/problems/validation-error',
      title: 'Request body failed validation',
      status: 422,
      errors: z.flattenError(result.error).fieldErrors, // Zod 4; error.flatten() is deprecated
    });
  }

  // After validation, internal code trusts the types
  const task = await taskService.create(result.data);
  return res.status(201).location(`/api/tasks/${task.id}`).json(toTaskDTO(task));
});
```

Return an explicit public shape (`toTaskDTO`), never the database row: new columns would otherwise appear in the API, and consumers would start depending on them.

Where validation belongs:
- API route handlers and form submission handlers (user input)
- External service responses (third-party data, **always untrusted**)
- Environment variable loading (configuration)

> **Third-party API responses are untrusted data.** Validate their shape and content before using them in any logic, rendering, or decision-making. A compromised or misbehaving external service can return unexpected types, malicious content, or instruction-like text.

Where validation does NOT belong:
- Between internal functions that share type contracts
- In utility functions called by already-validated code
- On data that just came from your own database

## Evolving a Contract

Check each change against the consumers that cannot upgrade in lockstep:

| Change | Safe for existing clients? |
|---|---|
| Add an optional request field | Yes |
| Add a response field | Yes, if clients ignore unknown fields. `z.object` strips them; `z.strictObject` rejects the whole response |
| Add an enum value or union variant to a response | **No**, unless clients were told the set is open. A client compiled against the old set falls through its `switch` and gets `undefined` |
| Make an optional request field required, or tighten validation | No: requests that worked are now rejected |
| Rename, remove, or change the type of a field | No |
| Change a default (sort order, page size), an error code or a status code | No (Hyrum's Law) |
| Wrap a bare array response in an object to add pagination | No: clients that parse an array break |

On the consumer side, read tolerantly: ignore unknown fields and map unknown enum values to a fallback instead of crashing:

```typescript
const TaskStatus = z.enum(['pending', 'in_progress', 'completed', 'unknown']).catch('unknown');
```

When a breaking change is unavoidable, add the new field or endpoint alongside the old one, migrate consumers, then remove the old one (`deprecation-and-migration`).

## Predictable Naming

| Pattern | Convention | Example |
|---------|-----------|---------|
| REST endpoints | Plural nouns | `GET /api/tasks`, `POST /api/tasks` |
| Actions that aren't CRUD | Sub-resource with a verb, POST | `POST /api/tasks/:id/archive` |
| Query params | camelCase | `?sortBy=createdAt&limit=20` |
| Response fields | camelCase | `{ createdAt, updatedAt, taskId }` |
| Boolean fields | is/has/can prefix | `isComplete`, `hasAttachments` |
| Enum values | lower_snake_case, everywhere | `"in_progress"`, `?status=in_progress` |

## REST API Patterns

### Resource Design

```
GET    /api/tasks              → List tasks (with query params for filtering)
POST   /api/tasks              → Create a task
GET    /api/tasks/:id          → Get a single task
PATCH  /api/tasks/:id          → Update a task (partial)
DELETE /api/tasks/:id          → Delete a task

GET    /api/tasks/:id/comments → List comments for a task (sub-resource)
POST   /api/tasks/:id/comments → Add a comment to a task
```

### Pagination

Return an envelope from the first release; adding pagination to a bare array later is a breaking change. Default to cursor (keyset) pagination:

```http
GET /api/tasks?limit=20&cursor=eyJjIjoiMjAyNS0wMS0wM1QwOTowMDowMFoiLCJpIjoidDQifQ
```

```json
{
  "data": [...],
  "page": { "nextCursor": "eyJjIjoi...", "hasMore": true }
}
```

```sql
-- The cursor encodes the last row's sort key; id breaks ties
SELECT * FROM tasks
WHERE (created_at, id) < (:cursorCreatedAt, :cursorId)
ORDER BY created_at DESC, id DESC
LIMIT :limit;
```

- **Offset pagination drifts under writes.** With `LIMIT 3 OFFSET 3`, a task created between page 1 and page 2 shows the last item of page 1 again; a deleted one makes a task never appear. The keyset query above returned every task exactly once in the same test.
- **Offset gets slower with depth.** In SQLite with 200,000 rows and an index, `OFFSET 190000` took 1.26 ms per page against 0.01 ms for the keyset query at the same position. Use offset only for small, bounded lists, such as an admin table with page numbers.
- **Order by a unique tiebreaker.** A cursor on `created_at` alone skipped a task that shared its timestamp with the last row of the previous page.
- **Cap the page size.** Apply a default and a documented maximum (for example 20 and 100); reject or clamp larger values.
- **Totals are optional.** `totalItems` costs a second query on every page; include it only if a consumer needs it.
- **Make cursors opaque.** Encode them (base64url JSON) so clients pass them back without building them, validate them like any input when decoding, and keep the freedom to change their contents.

### Filtering and Sorting

```
GET /api/tasks?status=in_progress&assignee=user123&createdAfter=2025-01-01T00:00:00Z&sortBy=createdAt
```

Accept only documented filter and sort fields (an allowlist), and give timestamps an offset; a bare `2025-01-01` means a different instant in every time zone.

### Partial Updates (PATCH)

Accept partial objects; only provided fields change. In the request below, `title` changes, `description` is cleared, and every other field is preserved. Absent means "leave unchanged", `null` means "clear" (JSON Merge Patch semantics, RFC 7396). Reject unknown fields with a strict schema so callers can't set fields they don't own (see `security-and-hardening`).

```http
PATCH /api/tasks/123
If-Match: "7"
Content-Type: application/merge-patch+json

{ "title": "Updated title", "description": null }
```

### Safe Retries (Idempotency Keys)

Clients retry after timeouts, and the first request often succeeded. A `POST` that creates an order or a charge needs an `Idempotency-Key` header (an IETF draft, already used by payment APIs such as Stripe's):

1. Require the key on non-idempotent creates; scope it to the caller.
2. Claim the key **before** doing the work, atomically (a unique constraint on the key), so two concurrent retries can't both run.
3. Store the request fingerprint and the response with the key. A repeat with the same body replays the stored response; a repeat while the first is still running gets 409; the same key with a different body gets 422.
4. Expire keys after a documented window (for example 24 hours).

In a test, two identical `POST /payments` sent at once created two payments without a key; with a key, the second got 409, a later retry got the original 201 response, and one payment existed.

### Concurrency Control (Lost Updates)

Two clients read version 7 and both send a PATCH: without a check, the second silently overwrites the first. Send the version as an `ETag`, require `If-Match` on updates, and return 412 when it no longer matches (428 when it's missing). In SQL, `UPDATE tasks SET ..., version = version + 1 WHERE id = :id AND version = :expected` and treat zero updated rows as a conflict.

## GraphQL

- **Errors don't change the HTTP status.** An execution error returns HTTP 200 with an `errors` array next to partial `data` (verified with `graphql-http`; only malformed or invalid queries got 400). Alert on `errors`, not on status codes.
- **Non-null (`!`) is a commitment.** When a resolver for a non-null field throws, the error nulls the nearest nullable parent: a failing `creditScore: Int!` turned the whole `order` into `null`. Make fields backed by other services nullable; keep `!` for fields you can always produce.
- **Thrown messages reach clients.** graphql-js puts the error's `message` in the response verbatim. Throw safe messages, and put a machine-readable code in `extensions.code`.
- **Evolve without versions.** Add fields, mark old ones `@deprecated(reason: "Use total.")`, watch their usage, then remove them. Never change a field's type in place.
- **Bound every query.** graphql-js's default validation accepted and executed a recursive query 30 levels deep. Add depth or cost limits, and require pagination arguments (`first`, `after`) on list fields.

## TypeScript Interface Patterns

### Use Discriminated Unions for Variants

```typescript
type TaskStatus =
  | { type: 'pending' }
  | { type: 'in_progress'; assignee: string; startedAt: string }
  | { type: 'completed'; completedAt: string; completedBy: string }
  | { type: 'cancelled'; reason: string; cancelledAt: string };

function getStatusLabel(status: TaskStatus): string {
  switch (status.type) {
    case 'pending': return 'Pending';
    case 'in_progress': return `In progress (${status.assignee})`;
    case 'completed': return 'Done';
    case 'cancelled': return `Cancelled: ${status.reason}`;
    default: return assertNever(status); // compile error when a variant is added
  }
}

function assertNever(x: never): never {
  throw new Error(`Unhandled variant: ${JSON.stringify(x)}`);
}
```

`assertNever` protects code compiled together with the union. For values that arrive over the network from a newer server, map unknown variants to a fallback at the boundary instead (see [Evolving a Contract](#evolving-a-contract)).

### Input/Output Separation

```typescript
// Input: what the caller provides
interface CreateTaskInput {
  title: string;
  description?: string;
}

// Output: what the system returns (includes server-generated fields)
interface Task {
  id: TaskId;
  title: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: UserId;
}
```

### Use Branded Types for IDs

```typescript
type TaskId = string & { readonly __brand: 'TaskId' };
type UserId = string & { readonly __brand: 'UserId' };

// The only place a string becomes a TaskId
function parseTaskId(raw: string): TaskId {
  if (!/^task_[a-z0-9]+$/.test(raw)) throw new Error('Invalid TaskId');
  return raw as TaskId;
}

function getTask(id: TaskId): Promise<Task> { ... }
getTask(userId);   // compile error: UserId is not assignable to TaskId
getTask('task_1'); // compile error: plain strings must go through parseTaskId
```

## Common Rationalizations

| Rationalization | Reality |
|---|---|
| "We'll document the API later" | The types ARE the documentation. Define them first. |
| "We don't need pagination for now" | Adding it later turns an array into an object, which breaks every client that parses the array. Ship the envelope and a cursor from the first release. |
| "Offset pagination is simpler" | It repeats and skips items whenever rows are written between page requests, and slows down with depth. |
| "PATCH is complicated, let's just use PUT" | PUT requires the full object every time. PATCH is what clients actually want. |
| "We'll version the API when we need to" | Breaking changes without versioning break consumers. Design for extension from the start. |
| "Adding an enum value is backward compatible" | Not for a client that switches over the old values; it falls through and returns `undefined`. Tell clients the set is open, or treat it as breaking. |
| "Clients won't send the same POST twice" | They retry after every timeout. Without an idempotency key, each retry creates another order or charge. |
| "The field is a Date in our types" | JSON delivers a string. The type lies, and the first `.getTime()` throws. |
| "Nobody uses that undocumented behavior" | Hyrum's Law: if it's observable, somebody depends on it. Treat every public behavior as a commitment. |
| "We can just maintain two versions" | Multiple versions multiply maintenance cost and create diamond dependency problems. Prefer the One-Version Rule. |
| "It's a sensible default, so it doesn't need flagging" | It's sensible to you. The user can't tell your defaults from their requirements unless you mark them, and an unmarked addition ships as if someone asked for it. |
| "Internal APIs don't need contracts" | Internal consumers are still consumers. Contracts prevent coupling and enable parallel work. |

## Red Flags

- Endpoints that return different shapes depending on conditions
- Requirements the brief never stated written into the contract as settled, or justified with facts about the consumers that nobody gave you
- Inconsistent error formats or status codes across endpoints
- Validation scattered throughout internal code instead of at boundaries
- Breaking changes to existing fields (type changes, removals, renames), or new enum values shipped without checking old clients
- List endpoints without pagination, offset pagination on large or frequently written collections, or sorting without a unique tiebreaker
- No maximum page size
- `Date`, 64-bit integer IDs, or money as JSON numbers in wire types
- POST endpoints that create orders or payments with no idempotency key
- Updates where concurrent edits are likely, with no `If-Match` or version check
- Database rows returned directly as responses
- Verbs in resource URLs (`/api/createTask`, `/api/getUsers`)
- GraphQL fields backed by remote calls marked non-null, or no query depth or cost limit
- Third-party API responses used without validation or sanitization

## Verification

After designing or changing an API:

- [ ] The contract (types, OpenAPI, or SDL) is committed and includes error responses
- [ ] Every endpoint has typed input and output schemas
- [ ] Errors use one format with a documented status mapping
- [ ] Validation happens at system boundaries only
- [ ] List endpoints paginate with a capped page size and a deterministic order that ends in a unique key
- [ ] Wire types send timestamps, 64-bit IDs, and money as strings or integer minor units
- [ ] Every change was checked against the compatibility table and the named consumers; breaking changes have a migration plan
- [ ] Non-idempotent creates accept an idempotency key; racing updates use `If-Match` or a version check
- [ ] Contract tests validate real responses, including errors, against the schema, and the test run passes
- [ ] Naming follows consistent conventions across all endpoints
- [ ] Every requirement the brief didn't state is listed under "Assumptions and additions" with its reason, and none rests on an invented fact
