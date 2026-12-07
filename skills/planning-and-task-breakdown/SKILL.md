---
name: planning-and-task-breakdown
description: Breaks work into ordered tasks with acceptance criteria. Use when you have a spec or clear requirements and need to break work into implementable tasks. Use when a task feels too large to start, when you need to estimate scope, when an unknown needs a spike first, or when parallel work is possible.
---

# Planning and Task Breakdown

## Overview

Decompose work into small, verifiable tasks with explicit acceptance criteria. Good task breakdown is the difference between an agent that completes work reliably and one that produces a tangled mess. Every task should be small enough to implement, test, and verify in a single focused session.

## When to Use

- You have a spec and need to break it into implementable units
- A task feels too large or vague to start
- Work needs to be parallelized across multiple agents or sessions
- You need to communicate scope to a human
- The implementation order isn't obvious

**When NOT to use:** Single-file changes with obvious scope, or when the spec already contains well-defined tasks.

**Related skills:**
- No spec or clear requirements yet → `spec-driven-development`
- Executing the tasks one at a time → `incremental-implementation` (or `/build`)
- Running tasks in parallel agents → worktrees in `git-workflow-and-versioning`

## The Planning Process

### Step 1: Enter Plan Mode

Before writing any code, operate in read-only mode:

- Read the spec and relevant codebase sections
- Identify existing patterns and conventions
- Map dependencies between components
- Note risks and unknowns

**Do NOT write code during planning.** The output is a plan document saved to `tasks/plan.md` and a task list saved to `tasks/todo.md`, not implementation.

### Step 2: Identify the Dependency Graph

Map what depends on what:

```
Database schema
    │
    ├── API models/types
    │       │
    │       ├── API endpoints
    │       │       │
    │       │       └── Frontend API client
    │       │               │
    │       │               └── UI components
    │       │
    │       └── Validation logic
    │
    └── Seed data / migrations
```

Use the graph to order work, not to schedule whole layers. Within a slice, build bottom-up: the schema change before the endpoint that reads it, the endpoint before the UI that calls it. Across slices, don't build every layer first; that is the horizontal slicing Step 3 warns against. Order slices by dependency, then risk, then value.

### Step 3: Slice Vertically

Instead of building all the database, then all the API, then all the UI — build one complete feature path at a time:

**Bad (horizontal slicing):**
```
Task 1: Build entire database schema
Task 2: Build all API endpoints
Task 3: Build all UI components
Task 4: Connect everything
```

**Good (vertical slicing):**
```
Task 1: User can create an account (schema + API + UI for registration)
Task 2: User can log in (auth schema + API + UI for login)
Task 3: User can create a task (task schema + API + UI for creation)
Task 4: User can view task list (query + API + UI for list view)
```

Each vertical slice delivers working, testable functionality.

**Pipelines and background work slice the same way.** When work flows through stages (upload → queue → worker → result, event → job → email), a stage is a layer, not a slice. A parser or a worker that nothing runs end to end yet is "Build all API endpoints" again. Make the first slice the thinnest path through every stage: one happy-path input and the simplest version of each stage, with no retries or edge cases. Each later slice then adds one capability to the working path.

**Bad (slicing a pipeline by stage):**
```
Task 1: Image resize module
Task 2: Thumbnail worker
Task 3: Upload endpoint
Task 4: End-to-end tests
```

**Good (a thin path first, then thicken it):**
```
Task 1: A user uploads a JPEG and sees its thumbnail in the gallery (upload + job + worker + gallery, with the end-to-end test)
Task 2: PNG and WebP uploads get thumbnails too
Task 3: A failed resize shows "Couldn't process" with a retry
Task 4: Uploads over 20 MB are rejected before they are queued
```

Keep the first slice thin by cutting behavior, not stages: one input format, no validation, no retries. If it still won't fit the ~5-file budget, cut more behavior before you cut a stage.

**Tests ride with the slice they prove.** When the spec lists test types (unit, integration, end-to-end), put each one in the task whose behavior it checks. The end-to-end test belongs to the first slice, the first task where it can pass. A task made only of tests is "Connect everything" in disguise: until it runs, nobody knows the stages fit.

**Read the titles back.** Apart from spikes, each task title should name what a user or caller can do once it's done ("A user sees a thumbnail for an uploaded JPEG"), not a component ("Image resize module", "Thumbnail worker"). A component title marks a layer.

### Step 4: Write Tasks

Each task follows this structure:

```markdown
## Task [N]: [Short descriptive title]

**Description:** One paragraph explaining what this task accomplishes.

**Acceptance criteria:**
- [ ] [Specific, testable condition]
- [ ] [Specific, testable condition]

**Covers:** [Spec acceptance criteria this task satisfies, e.g. AC1, AC3]

**Verification:**
- [ ] Tests pass: [the project's test command, filtered to this task's tests]
- [ ] Build succeeds: `npm run build`
- [ ] Manual check: [description of what to verify]

**Dependencies:** [Task numbers this depends on, or "None"]

**Interfaces:**
- Consumes: [names and signatures this task uses from earlier tasks, e.g. `getTask(id: string): Promise<Task>` from Task 2]
- Produces: [names, parameters, and return types later tasks rely on]

**Files likely touched:**
- `src/path/to/file.ts`
- `tests/path/to/test.ts`

**Estimated scope:** [XS | S | M | L, from the sizing table below]
```

**Pin the interfaces between tasks.** Whoever implements a task, especially a fresh agent given one task at a time, sees that task and little else. The Interfaces block is how it learns the exact names and types its neighbors use. A function called `clearLayers()` in Task 3 and `clearAllLayers()` in Task 7 is a bug the plan wrote, not the implementer.

**Write the filter for the project's test runner.** `npm test -- --grep export` works with Mocha, but node's test runner rejected `--grep` (exit 9), and Jest and Vitest rejected it as an unknown option (exit 1). Use `--test-name-pattern=export` for `node --test`, `-t export` for Jest or Vitest, and `--grep export` for Mocha. A filter that matches nothing still passes: Jest, Vitest, and Mocha exited 0 with no tests run, and `node --test` reported `tests 1, pass 1` for a file in which no test ran. The verification step must say how to confirm the task's tests actually ran, such as checking that their names appear in the output.

### Step 5: Order and Checkpoint

Arrange tasks so that:

1. Dependencies are satisfied (build foundation first)
2. Each task leaves the system in a working state
3. Verification checkpoints occur after every 2-3 tasks
4. High-risk tasks are early (fail fast)

**Spike the unknowns first.** When an open question blocks how a task can be built ("can our queue handle a 50,000-row export?"), add a time-boxed spike task ahead of the tasks that depend on it. Its acceptance criterion is a written answer or decision, not production code. Throw the spike's code away or rebuild it properly in the tasks that follow.

Add explicit checkpoints:

```markdown
## Checkpoint: After Tasks 1-3
- [ ] All tests pass
- [ ] Application builds without errors
- [ ] Core user flow works end-to-end
- [ ] Review with human before proceeding
```

### Step 6: Review the Plan Against the Spec

Before asking for approval, reread the spec and check the plan against it. Fix what you find in place.

1. **Coverage.** Every spec acceptance criterion maps to a task (`Covers:`), and every task maps to a criterion.
2. **Review Focus.** List up to five inputs or failure modes the spec implies but never states, most likely first: an empty list, a missing optional field, a duplicate submission, a user without access, a slow or failing dependency, data that a downstream tool interprets (a CSV cell starting with `=`). A spec that is silent on an input is not permission for that input to break the program. Put them in the plan's Review Focus section, and add each one's test to the acceptance criteria of the task that owns that code.
3. **Lines that decide nothing.** "TBD", "handle edge cases", "add appropriate validation", and "write tests for the above" leave the implementer guessing. Replace each with the specific case, value, or test.
4. **Consistency.** Every name a task consumes is produced by an earlier task, with the same signature and types.
5. **Proportion.** A plan longer than the code it describes has written the code instead of deciding it. Keep signatures, test names, and the spec's exact values; drop function bodies that the signature and tests already determine.

## Task Sizing Guidelines

| Size | Files | Scope | Example |
|------|-------|-------|---------|
| **XS** | 1 | Single function or config change | Add a validation rule |
| **S** | 1-2 | One component or endpoint | Add a new API endpoint |
| **M** | 3-5 | One feature slice | User registration flow |
| **L** | 5-8 | Multi-component feature | Search with filtering and pagination |
| **XL** | 8+ | **Too large — break it down further** | — |

If a task is L or larger, it should be broken into smaller tasks. An agent performs best on S and M tasks.

**When to break a task down further:**
- It would take more than one focused session (roughly 2+ hours of agent work)
- You cannot describe the acceptance criteria in 3 or fewer bullet points
- It touches two or more independent subsystems (e.g., auth and billing)
- You find yourself writing "and" in the task title (a sign it is two tasks)

## Output Files

- **Plan document:** Save the implementation plan to `tasks/plan.md`.
- **Task list:** Save the checklist-style task list to `tasks/todo.md`.

Create the `tasks/` directory if it does not exist. These paths are the convention expected by the `/build` command and other downstream tooling.

## Plan Document Template

```markdown
# Implementation Plan: [Feature/Project Name]

## Overview
[One paragraph summary of what we're building]

## Architecture Decisions
- [Key decision 1 and rationale]
- [Key decision 2 and rationale]

## Task List

### Phase 1: First working path
- [ ] Task 1: ...
- [ ] Task 2: ...

### Checkpoint: First working path
- [ ] Tests pass, builds clean
- [ ] The thinnest path works end to end

### Phase 2: Core Features
- [ ] Task 3: ...
- [ ] Task 4: ...

### Checkpoint: Core Features
- [ ] End-to-end flow works

### Phase 3: Polish
- [ ] Task 5: ...
- [ ] Task 6: ...

### Checkpoint: Complete
- [ ] All acceptance criteria met
- [ ] Ready for review

## Review Focus
[Up to five inputs or failure modes the spec leaves unstated, most likely first, each with the task whose tests cover it. Example: "Workspace with zero tasks: the export is a header-only CSV, not a 500 (Task 2)."]

## Risks and Mitigations
| Risk | Impact | Mitigation |
|------|--------|------------|
| [Risk] | [High/Med/Low] | [Strategy] |

## Open Questions
- [Question needing human input]
```

## Parallelization Opportunities

When multiple agents or sessions are available:

- **Safe to parallelize:** Independent feature slices, tests for already-implemented features, documentation
- **Must be sequential:** Database migrations, shared state changes, dependency chains
- **Needs coordination:** Features that share an API contract (define the contract first, then parallelize)
- **Never in parallel:** Two tasks whose "Files likely touched" overlap. They will conflict. Run them in sequence, or split the shared change into its own earlier task.

## Keeping the Plan Current

- Check off tasks in `tasks/todo.md` as they are completed and verified.
- When a task shows the plan is wrong (a dependency was missed, a spike answered "no"), stop. Update `tasks/plan.md`, reorder or add tasks, and tell the human what changed before continuing. Don't silently drift from the approved plan.
- When the change alters what the spec promised, update the spec too (`spec-driven-development`).

## Common Rationalizations

| Rationalization | Reality |
|---|---|
| "I'll figure it out as I go" | That's how you end up with a tangled mess and rework. 10 minutes of planning saves hours. |
| "The tasks are obvious" | Write them down anyway. Explicit tasks surface hidden dependencies and forgotten edge cases. |
| "Planning is overhead" | Planning is the task. Implementation without a plan is just typing. |
| "I can hold it all in my head" | Context windows are finite. Written plans survive session boundaries and compaction. |
| "We'll figure out the unknown when we get there" | Then every task built before it may need redoing. Spike it first. |
| "The spec doesn't mention that input, so it's out of scope" | Users will send it anyway. Name it in Review Focus and give it a test, or record the decision to reject it with a clear error. |
| "The implementer will pick sensible names" | Each task's implementer picks different ones. Pin the names and types in the Interfaces blocks. |
| "The filtered test run passed" | A filter that matches nothing passes too. Check that the task's tests appear in the output. |
| "The parser (or worker) is a clean unit with its own tests" | Testable on its own isn't working. Until every stage connects, there is nothing to try, and the mismatches between stages surface in the last task. Build the thinnest path through all stages first. |

## Red Flags

- Starting implementation without a written task list
- Tasks that say "implement the feature" without acceptance criteria
- No verification steps in the plan
- All tasks are XL-sized
- No checkpoints between tasks
- Dependency order isn't considered
- A spec acceptance criterion that no task covers, or a task that no criterion needs
- An open question left for "later" that decides how earlier tasks are built
- A verification command copied from another project (`--grep` in a `node --test` or Jest repo)
- Two parallel tasks that touch the same file
- Task text that decides nothing ("handle edge cases", "TBD"), or a name one task uses that no task produces
- A plan with no Review Focus, or one whose items have no test in any task
- A first task that builds one stage of a pipeline (a parser, a worker, an endpoint) that no task runs end to end until later
- A task made only of tests, such as an end-to-end test task at the end of the plan

## Verification

Before starting implementation, confirm:

- [ ] Every task has acceptance criteria
- [ ] Every acceptance criterion in the spec is covered by at least one task
- [ ] Every task has a verification step, written for this project's test runner
- [ ] Every task lists the interfaces it consumes and produces, and the names and types match across tasks
- [ ] The Review Focus names the inputs and failure modes the spec leaves unstated, each with a test in the task that owns it
- [ ] Unknowns that affect the design have a spike task scheduled before the tasks that depend on them
- [ ] Task dependencies are identified and ordered correctly
- [ ] The first task after any spike runs end to end through every stage, and every test sits in the task whose behavior it proves
- [ ] No task touches more than ~5 files
- [ ] Checkpoints exist between major phases
- [ ] The human has reviewed and approved the plan

## See Also

Acceptance criteria are per-task and answer "did we build the right thing?". They sit on top of the project-wide Definition of Done, the standing bar every task clears before it counts as done. See `references/definition-of-done.md`.
