---
name: documentation-and-adrs
description: Records decisions and documentation. Use when making architectural decisions or writing, updating, or superseding an ADR, and when you need to record why a choice was made. Use when changing public APIs, shipping features, or recording context that future engineers and agents will need. Use when a README, quick start, or other documentation is out of date, broken, or has broken links.
---

# Documentation and ADRs

## Overview

Document decisions, not just code. The most valuable documentation captures the *why* — the context, constraints, and trade-offs that led to a decision. Code shows *what* was built; documentation explains *why it was built this way* and *what alternatives were considered*. This context is essential for future humans and agents working in the codebase.

## When to Use

- Making a significant architectural decision
- Choosing between competing approaches
- Adding or changing a public API
- Shipping a feature that changes user-facing behavior
- Onboarding new team members (or agents) to the project
- When you find yourself explaining the same thing repeatedly

**When NOT to use:** Don't document obvious code. Don't add comments that restate what the code already says. Don't write docs for throwaway prototypes.

**Related skills:**
- Changelogs and release notes → `git-workflow-and-versioning`
- Designing the API contract itself → `api-and-interface-design`
- Rules files for agents (`CLAUDE.md`, `AGENTS.md`) → `context-engineering`
- Specs for work not yet built → `spec-driven-development`

## Architecture Decision Records (ADRs)

ADRs capture the reasoning behind significant technical decisions. They're the highest-value documentation you can write.

### When to Write an ADR

- Choosing a framework, library, or major dependency
- Designing a data model or database schema
- Selecting an authentication strategy
- Deciding on an API architecture (REST vs. GraphQL vs. tRPC)
- Choosing between build tools, hosting platforms, or infrastructure
- Any decision that would be expensive to reverse

### ADR Template

Store ADRs in `docs/decisions/` with sequential numbering. Keep an index (`docs/decisions/README.md`) listing each ADR with its status, and link it from the rules file so agents find it. Two branches can pick the same next number; check the number against `main` before merging.

```markdown
# ADR-001: Use PostgreSQL for primary database

## Status
Proposed | Accepted | Superseded by ADR-XXX | Deprecated

## Date
2025-01-15

## Context
We need a primary database for the task management application. Key requirements:
- Relational data model (users, tasks, teams with relationships)
- ACID transactions for task state changes
- Support for full-text search on task content
- Managed hosting available (for small team, limited ops capacity)

## Decision
Use PostgreSQL with Prisma ORM.

## Alternatives Considered

### MongoDB
- Pros: Flexible schema, easy to start with
- Cons: Our data is inherently relational; would need to manage relationships manually
- Rejected: Relational data in a document store leads to complex joins or data duplication

### SQLite
- Pros: Zero configuration, embedded, fast for reads
- Cons: One writer at a time; running several app instances would need a replicated SQLite service (Turso, Cloudflare D1, LiteFS), which the team has not operated
- Rejected: Higher operational risk for a multi-instance web application

### MySQL
- Pros: Mature, widely supported
- Cons: PostgreSQL has better JSON support, full-text search, and ecosystem tooling
- Rejected: PostgreSQL is the better fit for our feature requirements

## Consequences
- Prisma provides type-safe database access and migration management
- We can use PostgreSQL's full-text search instead of adding Elasticsearch
- Team needs PostgreSQL knowledge (standard skill, low risk)
- Hosting on managed service (Supabase, Neon, or RDS)
```

### Pin the Moment

An ADR is a record of a moment, read years later by someone who doesn't know when "now" was. The Date field pins the moment once, at the top. A sentence quoted in a review or found by search arrives without it, so the text can't lean on the reader knowing the date.

1. Write absolute dates and versions: "PostgreSQL 17", "as of 2025-01". Don't write "the latest version" or "the new service".
2. Before calling the ADR done, search the whole file, not only Context, for words that point at the time of writing:
   ```bash
   grep -nEiw 'current(ly)?|now|today|new|latest|recent(ly)?|existing|no longer|at present|legacy|soon' docs/decisions/ADR-007-*.md
   ```
3. For each hit, ask whether it means "when this ADR was written".
   - **If it does,** pin it to a date or version ("webhooks, best-effort as of 2025-01"), or name the thing instead ("the mutable-row model this ADR replaces", "other services' persistence is out of scope").
   - **If it means something else,** keep it, as in "an order's current state" or "each new event".
4. The notes, tickets, and meeting summaries you draw on were written in their own present. Their "currently" and "the existing system" come along when you copy a phrase, an option's name included. Rewrite them as you carry them over.

### ADR Lifecycle

```
PROPOSED → ACCEPTED → (SUPERSEDED or DEPRECATED)
```

- **Don't delete old ADRs.** They capture historical context.
- When a decision changes, write a new ADR that references and supersedes the old one, and change only the old ADR's status line.

## Inline Documentation

### When to Comment

Comment the *why*, not the *what*:

```typescript
// BAD: Restates the code
// Increment counter by 1
counter += 1;

// GOOD: Explains non-obvious intent
// Rate limit uses a sliding window — reset counter at window boundary,
// not on a fixed schedule, to prevent burst attacks at window edges
if (now - windowStart > WINDOW_SIZE_MS) {
  counter = 0;
  windowStart = now;
}
```

### When NOT to Comment

```typescript
// Don't comment self-explanatory code
function calculateTotal(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

// Don't leave TODO comments for things you should just do now
// TODO: add error handling  ← Just add it

// Don't leave commented-out code
// const oldImplementation = () => { ... }  ← Delete it, git has history
```

### Document Known Gotchas

```typescript
/**
 * IMPORTANT: This function must be called before the first render.
 * If called after hydration, it causes a flash of unstyled content
 * because the theme context isn't available during SSR.
 *
 * See ADR-003 for the full design rationale.
 */
export function initializeTheme(theme: Theme): void {
  // ...
}
```

## API Documentation

For public APIs (REST, GraphQL, library interfaces):

### Inline with Types (Preferred for TypeScript)

```typescript
/**
 * Creates a new task.
 *
 * @param input - Task creation data (title required, description optional)
 * @returns The created task with server-generated ID and timestamps
 * @throws {ValidationError} If title is empty or exceeds 200 characters
 * @throws {AuthenticationError} If the user is not authenticated
 *
 * @example
 * const task = await createTask({ title: 'Buy groceries' });
 * console.log(task.id); // "task_abc123"
 */
export async function createTask(input: CreateTaskInput): Promise<Task> {
  // ...
}
```

### OpenAPI / Swagger for REST APIs

```yaml
paths:
  /api/tasks:
    post:
      summary: Create a task
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/CreateTaskInput'
      responses:
        '201':
          description: Task created
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Task'
        '422':
          description: Validation error
```

## Keep Docs True

Documentation that is wrong is worse than none: agents and new engineers follow it exactly.

- **Update docs in the same PR as the behavior.** When a change renames a command, a setting, a port, or a file, search the whole repository for the old name (`grep -rn "config.json" --include=*.md .`), not just the README.
- **Describe the current state in the present tense.** "Settings come from environment variables", not "We now use environment variables instead of config.json". Words like *new*, *now*, *recently*, and *no longer* date a document; the history belongs in ADRs, the changelog, and commit messages.
- **Run what you document,** as written and the way a newcomer would (next section). Commands must match the scripts in `package.json` (or the Makefile), and ports and file names must match the code.
- **Check links.** Install `remark-cli` and `remark-validate-links` as dev dependencies and run `npx remark --use remark-validate-links --no-stdout --frail .`: in a run it reported a missing file and a missing `#heading` anchor, and exited 1. It needs a Git repository with an `origin` remote, or `repository: false` in its settings.

### Run the Quick Start as a Newcomer

Running commands you believe are equivalent tests your version, not the doc. A newcomer has a fresh clone, a shell without your variables, and the steps as written. Once the docs are written, reproduce that:

1. **Copy what a fresh clone would have.** Include your uncommitted changes and leave out ignored files such as `node_modules`, `.env`, or a local `config.json`. A temporary index does this and leaves your real one untouched; if the change is committed, `git clone --quiet . "$dir"` does the same.
   ```bash
   dir=$(mktemp -d)
   GIT_INDEX_FILE="$dir.index" git add -A && GIT_INDEX_FILE="$dir.index" git checkout-index -a --prefix="$dir/" && rm "$dir.index"
   ```
2. **Paste the steps verbatim into one script** and run it in the copy with none of your shell's variables. `-x` echoes each command, and `-e` stops at the first failure.
   ```bash
   cd "$dir" && env -i HOME="$HOME" PATH="$PATH" bash -ex <<'EOF'
   npm install
   export DATABASE_URL=postgres://user:pass@localhost:5432/tasks
   timeout 10 npm start &
   sleep 2
   curl -s http://localhost:3000
   EOF
   ```
   - **Run every step,** including one that looks like a no-op, such as `npm install` in a project with no dependencies.
   - **A step that opens a browser** becomes a `curl` of the same URL.
   - **A step that starts a server** runs under `timeout` (`gtimeout` from coreutils on macOS), which stops the server's whole process group. `kill $!` stops only `npm`, and the server keeps holding the port.
3. **Fix the docs where a step fails,** then run the script again in a new copy.
4. **Report what you ran.**
   - "Ran Quick Start steps 1–3 verbatim in a clean copy; checked step 4 with curl" is a report.
   - "I followed the Quick Start" is not, if a step was skipped, rewritten, or run in your working tree.
   - Name any step you can't run here, such as one that needs a cloud account, and say why.

## README Structure

Every project should have a README that covers:

```markdown
# Project Name

One-paragraph description of what this project does.

## Quick Start
1. Clone the repo
2. Install dependencies: `npm install`
3. Set up environment: `cp .env.example .env`
4. Run the dev server: `npm run dev`

## Commands
| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm test` | Run tests |
| `npm run build` | Production build |
| `npm run lint` | Run linter |

## Architecture
Brief overview of the project structure and key design decisions.
Link to ADRs for details.

## Contributing
How to contribute, coding standards, PR process.
```

## Changelog Maintenance

Keep the changelog for consumers, written with each change under an `Unreleased` heading. The format, versioning, and release steps are in `git-workflow-and-versioning`.

## Documentation for Agents

Special consideration for AI agent context:

- **CLAUDE.md / rules files** — Document project conventions so agents follow them (`context-engineering`)
- **Spec files** — Keep specs updated so agents build the right thing
- **ADRs** — Help agents understand why past decisions were made (prevents re-deciding)
- **Inline gotchas** — Prevent agents from falling into known traps

## Common Rationalizations

| Rationalization | Reality |
|---|---|
| "The code is self-documenting" | Code shows what. It doesn't show why, what alternatives were rejected, or what constraints apply. |
| "We'll write docs when the API stabilizes" | APIs stabilize faster when you document them. The doc is the first test of the design. |
| "Nobody reads docs" | Agents do. Future engineers do. Your 3-months-later self does. |
| "ADRs are overhead" | A 10-minute ADR prevents a 2-hour debate about the same decision six months later. |
| "Comments get outdated" | Comments on *why* are stable. Comments on *what* get outdated — that's why you only write the former. |
| "The ADR has a Date field, so 'currently' is clear" | The date is at the top; a sentence quoted in a review or found by search arrives without it. Pin it in the sentence. |
| "I'll update the docs in a follow-up PR" | Until then the docs are wrong, and agents act on them. Update them in the same PR. |
| "That step is a no-op here, and I ran the same commands inline" | Then the doc's steps were never run. A newcomer runs them as written; so do you. |
| "The README was right when I wrote it" | Run the Quick Start again after changing commands, settings, or ports. |

## Red Flags

- Architectural decisions with no written rationale
- Public APIs with no documentation or types
- README that doesn't explain how to run the project
- Commented-out code instead of deletion
- TODO comments that have been there for weeks
- No ADRs in a project with significant architectural choices
- Documentation that restates the code instead of explaining intent
- A Quick Start that names a script, file, or port the code doesn't have
- A report that says the Quick Start was followed when a step was skipped, rewritten, or run in the working tree
- A renamed setting or file still mentioned somewhere in the docs
- Docs that narrate history ("we now use…", "the new…") instead of stating how things work
- An ADR that says "currently", "today", or "the existing system" without saying when

## Verification

After documenting:

- [ ] ADRs exist for all significant architectural decisions
- [ ] Each new or changed ADR was searched for words that point at the time of writing (`current`, `now`, `today`, `new`, `latest`, `existing`). Each hit that does is pinned to a date or version, or reworded to name the thing.
- [ ] README covers quick start, commands, and architecture overview
- [ ] The Quick Start ran as written, every step, in a clean copy with none of your shell's variables, and every step worked. The report names any step not run and why.
- [ ] A search for every renamed command, setting, or file finds no stale references in the docs
- [ ] Local links and anchors were checked
- [ ] API functions have parameter and return type documentation
- [ ] Known gotchas are documented inline where they matter
- [ ] No commented-out code remains
- [ ] Rules files (CLAUDE.md etc.) are current and accurate
