---
name: incremental-implementation
description: Delivers changes incrementally in thin, verified slices. Use when implementing any feature or change that touches more than one file. Use when you're about to write a large amount of code at once, or when a task feels too big to land in one step. Use when hiding unfinished work behind a feature flag so it can merge to main, or when changing a function or type that many callers use while keeping every commit building and green.
---

# Incremental Implementation

## Overview

Build in thin vertical slices — implement one piece, test it, verify it, then expand. Avoid implementing an entire feature in one pass. Each increment should leave the system in a working, testable state. This is the execution discipline that makes large features manageable.

## When to Use

- Implementing any multi-file change
- Building a new feature from a task breakdown
- Refactoring existing code
- Any time you're tempted to write more than ~100 lines before testing
- Merging unfinished work to main behind a feature flag
- Changing a function, type, or module that many callers depend on

**When NOT to use:** Single-file, single-function changes where the scope is already minimal.

**Related skills:**
- No task list yet → `planning-and-task-breakdown`
- Writing the failing test for each slice → `test-driven-development`
- Commits, and returning to the last green commit → `git-workflow-and-versioning`
- Database schema changes (expand/contract) → `deprecation-and-migration`
- Flag rollout, ownership, and removal → `shipping-and-launch`

## The Increment Cycle

```
┌──────────────────────────────────────┐
│                                      │
│   Implement ──→ Test ──→ Verify ──┐  │
│       ▲                           │  │
│       └───── Commit ◄─────────────┘  │
│              │                       │
│              ▼                       │
│          Next slice                  │
│                                      │
└──────────────────────────────────────┘
```

**Start from a known baseline.** Before the first slice, run the test suite and the build once. If something already fails, write it down (in the task list or plan) before changing anything. You don't own a pre-existing failure, but you must not hide it, or later mistake it for one your slice caused.

For each slice:

1. **Implement** the smallest complete piece of functionality
2. **Test** — for new logic, write the failing test first (`test-driven-development`); then run the suite
3. **Verify** — confirm the slice works as expected (tests pass, build succeeds, manual check)
4. **Commit** -- save your progress with a descriptive message (see `git-workflow-and-versioning` for atomic commit guidance)
5. **Move to the next slice** — carry forward, don't restart

**When one command runs the tests and then commits, the tests' exit code must decide whether the commit runs.** A pipe returns the exit code of its last command. In `npm test 2>&1 | grep -E '^# (pass|fail)' && git commit …`, grep also succeeds on `# fail 1`, so the commit goes through anyway. In one run the output read `# pass 0`, `# fail 1`, followed by the new commit's hash. To shorten the output and still block the commit, put `set -o pipefail;` first (`set -o pipefail; npm test 2>&1 | tail -5 && git commit …`). The other option is to run the tests and the commit as two separate steps, and read the result in between.

If a slice fails verification and the fix isn't obvious, go back to the last green commit (stash the attempt; see `git-workflow-and-versioning`) and cut a smaller slice. Don't stack the next slice on a broken one.

## Slicing Strategies

### Vertical Slices (Preferred)

Build one complete path through the stack:

```
Slice 1: Create a task (DB + API + basic UI)
    → Tests pass, user can create a task via the UI

Slice 2: List tasks (query + API + UI)
    → Tests pass, user can see their tasks

Slice 3: Edit a task (update + API + UI)
    → Tests pass, user can modify tasks

Slice 4: Delete a task (delete + API + UI + confirmation)
    → Tests pass, full CRUD complete
```

Each slice delivers working end-to-end functionality.

### Contract-First Slicing

When backend and frontend need to develop in parallel:

```
Slice 0: Define the API contract (types, interfaces, OpenAPI spec)
Slice 1a: Implement backend against the contract + API tests
Slice 1b: Implement frontend against mock data matching the contract
Slice 2: Integrate and test end-to-end
```

### Risk-First Slicing

Tackle the riskiest or most uncertain piece first:

```
Slice 1: Prove the WebSocket connection works (highest risk)
Slice 2: Build real-time task updates on the proven connection
Slice 3: Add offline support and reconnection
```

If Slice 1 fails, you discover it before investing in Slices 2 and 3.

### Parallel Change (Expand → Migrate → Contract)

When many callers depend on what you're changing (a function signature, a type, a module path), don't change the definition and every caller in one step. Keep the old and new side by side:

```
Commit 1 (expand):    add formatMoney(cents, currency) next to formatPrice(cents);
                      formatPrice now calls formatMoney(cents, 'USD')
Commit 2..n (migrate): move callers to formatMoney, one module per commit,
                      including the tests that call formatPrice
Commit n+1 (contract): grep -rn "formatPrice" src test → no matches;
                      delete formatPrice, and change nothing else
```

Every commit builds and passes the tests, so the work can pause or ship after any of them. The same pattern for database columns is in `deprecation-and-migration`.

**Tests are callers too.** Move the tests that call the old form in a migrate commit of their own, while both forms still exist. Then run the search over the source *and* the tests, and keep its empty output in the run. Only then make the contract commit, and let it only delete. If that commit also rewrites tests, the rewritten tests never ran against the code that still had the old form, so nothing shows that the new form covers what the old tests checked. Reverting the commit would also undo two changes at once.

## Implementation Rules

### Rule 0: Simplicity First

Before writing any code, ask: "What is the simplest thing that could work?"

After writing code, review it against these checks:
- Can this be done in fewer lines?
- Are these abstractions earning their complexity?
- Would a staff engineer look at this and say "why didn't you just..."?
- Am I building for hypothetical future requirements, or the current task?

```
SIMPLICITY CHECK:
✗ Generic EventBus with middleware pipeline for one notification
✓ Simple function call

✗ Abstract factory pattern for two similar components
✓ Two straightforward components with shared utilities

✗ Config-driven form builder for three forms
✓ Three form components
```

Three similar lines of code is better than a premature abstraction. Implement the naive, obviously-correct version first. Optimize only after correctness is proven with tests.

### Rule 0.5: Scope Discipline

Touch only what the task requires.

Do NOT:
- "Clean up" code adjacent to your change
- Refactor imports in files you're not modifying
- Remove comments you don't fully understand
- Add features not in the spec because they "seem useful"
- Modernize syntax in files you're only reading

Read every file you edit in full, not only the function you change. Anything in those files that you would flag in a code review but that is outside your task, leave unchanged and write down when you see it, in the same task list or plan as pre-existing failures. The final report then carries the whole list under a **Noticed but not touching** heading, one line per item with the file and what is wrong:

```
NOTICED BUT NOT TOUCHING:
- src/reports/export.ts: the CSV writer doesn't quote names that contain commas
  (rows shift columns; separate task)
- src/reports/export.ts: legacyLayout() has no callers (dead code)
→ Want me to create tasks for these?
```

If you found nothing, the report says so. Leaving a problem unchanged is the right call. Leaving it out of the report is not, because nobody else knows it exists.

### Rule 1: One Thing at a Time

Each increment changes one logical thing. Don't mix concerns:

**Bad:** One commit that adds a new component, refactors an existing one, and updates the build config.

**Good:** Three separate commits — one for each change.

### Rule 2: Keep It Compilable

After each increment, the project must build and existing tests must pass. Don't leave the codebase in a broken state between slices.

### Rule 3: Feature Flags for Incomplete Features

If a feature isn't ready for users but you need to merge increments, put it behind a flag that is off by default and gates **every entry point**: the server route as well as the UI.

```typescript
// flags.ts: read on every call, so ops can flip a flag per environment without a rebuild
export const isEnabled = (name: string) => process.env[`FEATURE_${name}`] === 'true'; // off unless set

// Server: while the flag is off, the unfinished endpoint doesn't exist
app.post('/api/tasks/:id/share', (req, res, next) => {
  if (!isEnabled('TASK_SHARING')) return res.sendStatus(404);
  next();
}, shareTask);

// UI: the server passes the flag to the page, so the button and the endpoint switch together
{flags.taskSharing && <ShareButton taskId={task.id} />}
```

- **Hiding the button is not enough.** In a run where the flag hid only the share form, `POST /api/tasks/:id/share` still answered 204 to a user who didn't own the task. With the server check it returned 404.
- **Don't read `process.env` in browser code.** In a Vite 8 client bundle, `process.env.FEATURE_TASK_SHARING === 'true'` was always false, even with the variable set during the build. `import.meta.env.VITE_*` worked, but it was inlined as a constant, so changing it means a rebuild. For a flag you can flip at runtime, have the server send it to the client.
- **Test both states:** flag off (no entry point, 404) and flag on.

This lets you merge small increments to the main branch without exposing incomplete work. Rollout, ownership, and removal of flags are covered in `shipping-and-launch`.

### Rule 4: Safe Defaults

New code should default to safe, conservative behavior:

```typescript
// Safe: disabled by default, opt-in
export function createTask(data: TaskInput, options?: { notify?: boolean }) {
  const shouldNotify = options?.notify ?? false;
  // ...
}
```

### Rule 5: Rollback-Friendly

Each increment should be independently revertable:

- Additive changes (new files, new functions) are easy to revert
- Modifications to existing code should be minimal and focused
- Schema changes are additive (expand/contract in `deprecation-and-migration`), so the previous release still runs against the new schema. A down migration can't bring back data from a dropped column.
- Avoid deleting something in one commit and replacing it in the same commit — separate them

## Working with Agents

When directing an agent to implement incrementally:

```
"Let's implement Task 3 from the plan.

Start with just the database schema change and the API endpoint.
Don't touch the UI yet — we'll do that in the next increment.

After implementing, run `npm test` and `npm run build` to verify
nothing is broken."
```

Be explicit about what's in scope and what's NOT in scope for each increment.

When a subagent implements a slice, its report is a claim, not a result: read its diff and rerun the tests before the slice counts as done. Keep the plan and progress in files (`tasks/todo.md`, commits) rather than only in the conversation; a long session gets compacted, and whoever resumes should continue from the file and `git log`, not from memory. For a multi-task run, `/build auto` ends with a fresh-context review of the whole branch.

## Increment Checklist

After each increment, verify:

- [ ] The change does one thing and does it completely
- [ ] All existing tests still pass (`npm test`)
- [ ] The build succeeds (`npm run build`)
- [ ] Type checking passes (`npx tsc --noEmit`)
- [ ] Linting passes (`npm run lint`)
- [ ] The new functionality works as expected
- [ ] The change is committed with a descriptive message

**Note:** Run each verification command after a change that could affect it. After a successful run, don't repeat the same command unless the code has changed since — re-running on unchanged code adds no information.

## Common Rationalizations

| Rationalization | Reality |
|---|---|
| "I'll test it all at the end" | Bugs compound. A bug in Slice 1 makes Slices 2-5 wrong. Test each slice. |
| "It's faster to do it all at once" | It *feels* faster until something breaks and you can't find which of 500 changed lines caused it. |
| "These changes are too small to commit separately" | Small commits are free. Large commits hide bugs and make rollbacks painful. |
| "I'll add the feature flag later" | If the feature isn't complete, it shouldn't be user-visible. Add the flag now. |
| "The button is hidden, so nobody can reach it" | The endpoint still answered anyone who sent the request. Gate the server path too. |
| "I'll fix the build in the next commit" | A broken commit blocks everyone who pulls it and confuses `git bisect`. Use a parallel change so every commit is green. |
| "This refactor is small enough to include" | Refactors mixed with features make both harder to review and debug. Separate them. |
| "The old tests belong to the old form, so they go in the contract commit" | Tests that call the old form are callers. Migrate them while both forms exist, so they prove the new form before anything is deleted. |
| "It's unrelated, so it isn't worth mentioning" | Not fixing it was right. Not reporting it means nobody hears of it. Put it under Noticed but not touching. |
| "Let me run the build command again just to be sure" | After a successful run, repeating the same command adds nothing unless the code has changed since. Run it again after subsequent edits, not as reassurance. |

## Red Flags

- More than 100 lines of code written without running tests
- Multiple unrelated changes in a single increment
- "Let me just quickly add this too" scope expansion
- Skipping the test/verify step to move faster
- Build or tests broken between increments
- A commit chained after piped test output (`npm test | grep … && git commit`) without `pipefail`
- Large uncommitted changes accumulating
- Building abstractions before the third use case demands it
- Touching files outside the task scope "while I'm here"
- Creating new utility files for one-time operations
- Running the same build/test command twice in a row without any intervening code change
- A feature flag that hides the UI but leaves the unfinished endpoint reachable
- A flag read from `process.env` in browser code
- A commit that changes a widely used signature and leaves callers broken until a later commit
- A contract commit that also rewrites tests, or one made while a search still finds the old form in the source or the tests
- A problem seen in an edited file that the final report doesn't mention

## Verification

After completing all increments for a task:

- [ ] The suite and build were run before the first change, and any failure that predates the work is recorded
- [ ] Each increment was individually tested and committed
- [ ] The full test suite passes
- [ ] The build is clean
- [ ] The feature works end-to-end as specified
- [ ] No uncommitted changes remain
- [ ] Every commit on the branch builds and passes the tests, not only the last one (for example `git rebase --exec "npm test" main`)
- [ ] Anything merged unfinished is behind a flag that defaults off, gates both the server and the UI, and has tests for both states
- [ ] For a parallel change, a search over the source and the tests found no use of the old form before the contract commit, and that commit only deletes
- [ ] The final report has a Noticed but not touching list of out-of-scope problems in the edited files, or says there were none

## See Also

Per-increment verification is the local check. Before declaring a task done, apply the project-wide Definition of Done as the final gate, the standing bar every increment clears regardless of the task. See `references/definition-of-done.md`.
