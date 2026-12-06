---
name: spec-driven-development
description: Creates specs before coding. Use when starting a new project, feature, or significant change and no specification exists yet. Use when requirements are unclear, ambiguous, or only exist as a vague idea. Use when writing a PRD or SPEC.md, defining scope and non-goals, or turning a feature request or user story into testable acceptance criteria (given, when, then).
---

# Spec-Driven Development

## Overview

Write a structured specification before writing any code. The spec is the shared source of truth between you and the human engineer — it defines what we're building, why, and how we'll know it's done. Code without a spec is guessing.

## When to Use

- Starting a new project or feature
- Requirements are ambiguous or incomplete
- The change touches multiple files or modules
- You're about to make an architectural decision
- The task would take more than 30 minutes to implement

**When NOT to use:** Single-line fixes, typo corrections, or changes where requirements are unambiguous and self-contained.

**Related skills:**
- The idea itself is still vague → `idea-refine`
- You can't tell what the user actually wants → `interview-me` (one question at a time), then come back
- Turning the approved spec into tasks → `planning-and-task-breakdown`
- Recording an architectural decision made in the spec → `documentation-and-adrs`
- Project-wide commands, structure, and boundaries for agents → `context-engineering` (rules files)

## The Gated Workflow

Spec-driven development has four phases. Do not advance to the next phase until the current one is validated.

```
SPECIFY ──→ PLAN ──→ TASKS ──→ IMPLEMENT
   │          │        │          │
   ▼          ▼        ▼          ▼
 Human      Human    Human      Human
 reviews    reviews  reviews    reviews
```

### Phase 1: Specify

Start with a high-level vision. Ask the human clarifying questions until requirements are concrete.

**Surface assumptions immediately.** Before writing any spec content, list what you're assuming:

```
ASSUMPTIONS I'M MAKING:
1. This is a web application (not native mobile)
2. Authentication uses session-based cookies (not JWT)
3. The database is PostgreSQL (based on existing Prisma schema)
4. We're targeting modern browsers only (no IE11)
→ Correct me now or I'll proceed with these.
```

Don't silently fill in ambiguous requirements. The spec's entire purpose is to surface misunderstandings *before* code gets written — assumptions are the most dangerous form of misunderstanding.

**Write the spec in two layers.**

The **feature layer** is the spec proper. Every spec has it:

1. **Objective:** the problem, who has it, why now, and what success looks like for them.
2. **Scope, non-goals, and anti-goals:** what this change includes and, just as explicitly, what it doesn't. Non-goals stop the agent (and reviewers) from building the obvious next thing. Anti-goals name what would make the work a failure even if every criterion passes: an export that is correct but leaks another workspace's rows into the logs, a redesign that adds a step to checkout.
3. **Behavior and acceptance criteria:** each one specific enough to become a test (see below).
4. **Edge cases and errors:** empty, huge, and malformed input; permissions and other tenants' data; partial failure; retries.
5. **Non-functional requirements:** measurable performance targets, security and privacy rules, accessibility, data retention.
6. **Open questions and assumptions:** what the human must decide before or during implementation.

The **project layer** describes how to work in the codebase: tech stack, commands, project structure, code style, testing strategy, and boundaries. These are the areas GitHub found in the most effective agent instruction files (`AGENTS.md`). In an existing repository they belong in the rules file (`context-engineering`), so link to it rather than copying. Write them into the spec only for a new project, or when the rules file lacks them; then also add them to the rules file.

- **Commands:** full executable commands with flags. Arguments for an npm script go after `--`: `npm run lint --fix` passed nothing to the linter (npm consumed the flag), while `npm run lint -- --fix` passed `--fix`.
  ```
  Build: npm run build
  Test: npm test -- --coverage
  Lint: npm run lint -- --fix
  Dev: npm run dev
  ```
- **Project structure:** where source code, tests, and docs live.
- **Code style:** one real snippet beats three paragraphs describing it.
- **Testing strategy:** framework, test locations, which test levels for which concerns. When the stack is still an open question, write the levels now and say how each acceptance criterion will be checked (unit, integration, end to end, load, or a manual check); only the framework and locations wait for the stack decision.
- **Boundaries:**
  - **Always do:** run tests before commits, follow naming conventions, validate inputs
  - **Ask first:** database schema changes, adding dependencies, changing CI config
  - **Never do:** commit secrets, edit vendor directories, remove failing tests without approval

**Spec template:**

```markdown
# Spec: [Feature Name]

## Objective
[The problem, who has it, why now, what success looks like]

## Scope
[What this change includes]

## Non-Goals
[What it explicitly does not include, even if it seems like the obvious next step]

## Anti-Goals
[What would make this a failure even if every acceptance criterion passes]

## Acceptance Criteria
- [ ] Given [state], when [action], then [observable result with concrete values]

## Edge Cases and Errors
[Empty, huge, malformed input; permissions; partial failure]

## Non-Functional Requirements
[Performance targets with how they're measured; security, privacy, accessibility]

## Project Conventions
[Link to AGENTS.md / CLAUDE.md. Spell out tech stack, commands, structure, style,
testing, and boundaries here only for a new project or where the rules file lacks them.]

## Open Questions
[Decisions the human must make; assumptions to confirm]
```

**Write acceptance criteria that can fail.** "Fast", "easy to use", and "robust" can't be tested. A criterion names the starting state, the action, and an observable result with concrete values, so each one maps to a test:

```
VAGUE: "Users can export their tasks, and it should be fast"

TESTABLE:
- Given a workspace with 10,000 tasks, when an owner exports, a CSV with one row per task
  and the columns id,title,status,due_date is returned within 10 seconds
- Given a member who is not an owner, the Export button is hidden and the export
  endpoint returns 403
- Given a title containing a comma, a double quote, or a line break, the cell is quoted
  as RFC 4180 requires, and the file opens in a spreadsheet with the title intact
- Non-goals: scheduled exports, Excel format, exporting comments
```

**Reframe instructions as success criteria.** When receiving vague requirements, translate them into concrete conditions:

```
REQUIREMENT: "Make the dashboard faster"

REFRAMED SUCCESS CRITERIA:
- LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 at the 75th percentile of real-user page loads
  (Google's "good" Core Web Vitals thresholds)
- The dashboard's data API responds in < 500 ms at p95
→ Are these the right targets?
```

This lets you loop, retry, and problem-solve toward a clear goal rather than guessing what "faster" means.

**Run a builder check before asking for approval.** The author fills gaps from memory; a reader who has only the document can't. Hand the spec to a fresh subagent with no access to this conversation:

```
You are a senior engineer handed the spec at [SPEC_PATH]. You must plan and build
what it describes, and you cannot ask its author anything.

List only the questions you would still need answered to plan this well: places
where you would have to guess and a wrong guess would change what gets built.
For each, say why the answer matters, most important first. Skip what the spec
deliberately leaves to the builder, what you could reasonably decide yourself,
and wording nitpicks. If nothing important is left, say so.
```

Sort what comes back into three piles:

- **Already answered** by the conversation or the codebase: write the answer into the spec.
- **Minor:** a sensible builder could decide it without changing what gets built. Decide it and mark it in the spec as your call.
- **The human's:** only they can answer it, and the answer changes what gets built. Ask in one message, most important first, then update the spec.

One round is enough. Hand the spec over with the list of calls you made, so the human checks those while reading. Without a subagent tool, do the pass yourself, reading the document as that outside builder, and say so.

### Phase 2: Plan

With the validated spec, generate a technical implementation plan:

1. Identify the major components and their dependencies
2. Determine the implementation order (what must be built first)
3. Note risks and mitigation strategies
4. Identify what can be built in parallel vs. what must be sequential
5. Define verification checkpoints between phases

> Follow `planning-and-task-breakdown` for the dependency-graph mapping and vertical-slicing mechanics behind these steps; it is the canonical source. The bullets above are a lightweight summary; if they ever diverge, `planning-and-task-breakdown` takes precedence.
>
> **Output convention:** Save the plan to `tasks/plan.md` and the task list to `tasks/todo.md`, per the `/plan` command convention. Create `tasks/` if it does not exist. Downstream commands (`/build`, etc.) expect these paths.

The plan should be reviewable: the human should be able to read it and say "yes, that's the right approach" or "no, change X."

### Phase 3: Tasks

Break the plan into discrete, implementable tasks:

- Each task should be completable in a single focused session
- Each task has explicit acceptance criteria
- Each task includes a verification step (test, build, manual check)
- Tasks are ordered by dependency, not by perceived importance
- No task should require changing more than ~5 files

> Follow `planning-and-task-breakdown` for the full task-sizing and dependency-ordering mechanics; it is the canonical source. The template below is a lightweight inline form; if they ever diverge, `planning-and-task-breakdown` takes precedence.

**Task template:**
```markdown
- [ ] Task: [Description]
  - Acceptance: [What must be true when done]
  - Verify: [How to confirm — test command, build, manual check]
  - Files: [Which files will be touched]
```

### Phase 4: Implement

Execute tasks one at a time following `skills/incremental-implementation/SKILL.md` (`incremental-implementation`) and `skills/test-driven-development/SKILL.md` (`test-driven-development`). Use `skills/context-engineering/SKILL.md` (`context-engineering`) to load the right spec sections and source files at each step rather than flooding the agent with the entire spec.

## Keeping the Spec Alive

The spec is a living document, not a one-time artifact:

- **Update when decisions change** — If you discover the data model needs to change, update the spec first, then implement.
- **Update when scope changes** — Features added or cut should be reflected in the spec.
- **Commit the spec** — The spec belongs in version control alongside the code: `SPEC.md` at the root for a new project (the `/spec` convention), or the location the project's rules file names for specs. `/build auto` looks in those places.
- **Change it in the same PR as the behavior** — A spec that describes last month's behavior misleads the next agent, which reads it as the truth.
- **Reference the spec in PRs** — Link back to the spec section that each PR implements.

## Common Rationalizations

| Rationalization | Reality |
|---|---|
| "This is simple, I don't need a spec" | Simple tasks don't need *long* specs, but they still need acceptance criteria. A two-line spec is fine. |
| "I'll write the spec after I code it" | That's documentation, not specification. The spec's value is in forcing clarity *before* code. |
| "The spec will slow us down" | A 15-minute spec prevents hours of rework. Waterfall in 15 minutes beats debugging in 15 hours. |
| "Requirements will change anyway" | That's why the spec is a living document. Update it in the same PR that changes the behavior; a stale spec misleads every agent that reads it. |
| "The acceptance criteria are obvious" | "Fast" and "easy to use" can't fail a test. Write the state, action, and concrete result. |
| "Let me put the commands and code style in the spec too" | In an existing repo they already live in the rules file. Copies drift; link instead. |
| "I wrote the spec, so I know it's complete" | You fill its gaps from memory without noticing. A reader with only the document is the test: run the builder check. |
| "The user knows what they want" | Even clear requests have implicit assumptions. The spec surfaces those assumptions. |

## Red Flags

- Starting to write code without any written requirements
- Asking "should I just start building?" before clarifying what "done" means
- Implementing features not mentioned in any spec or task list
- Making architectural decisions without documenting them
- Skipping the spec because "it's obvious what to build"
- A spec with no non-goals
- Acceptance criteria no test could fail ("fast", "intuitive", "works well")
- A feature spec that copies the project's rules file instead of linking it
- A spec approved before anyone without the conversation's context tried to plan from it

## Verification

Before proceeding to implementation, confirm:

- [ ] The feature layer is complete: objective, scope, non-goals and anti-goals, acceptance criteria, edge cases, non-functional requirements, open questions
- [ ] A builder check ran (a fresh subagent, or your own pass as an outside builder), and each question it raised is answered in the spec, marked as your call, or asked of the human
- [ ] Every acceptance criterion names a state, an action, and a concrete result, so it maps to a test
- [ ] The project layer (commands, structure, style, testing, boundaries) is linked from the rules file, or written out for a new project
- [ ] The human has reviewed and approved the spec
- [ ] The spec is saved to a file in the repository
