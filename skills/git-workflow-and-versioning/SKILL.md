---
name: git-workflow-and-versioning
description: Structures git workflow and release versioning. Use when committing, writing commit messages, branching, rebasing, or resolving merge conflicts, including conflicts in lockfiles. Use when undoing or recovering work (stash, reset, revert, reflog, untracking a file that belongs in .gitignore), force-pushing a rewritten branch, running parallel agents in git worktrees, or setting up pre-commit hooks. Use when cutting a release, choosing a semantic version bump, tagging, or writing a changelog.
---

# Git Workflow and Versioning

## Overview

Git is your safety net. Treat commits as save points, branches as sandboxes, and history as documentation. With AI agents generating code at high speed, disciplined version control is the mechanism that keeps changes manageable, reviewable, and reversible.

## When to Use

- Committing, writing commit messages, or splitting a working tree into commits
- Branching, rebasing, or resolving a merge conflict
- Undoing a change or recovering lost work
- Running several agents in parallel on one repository
- Setting up commit hooks or `.gitignore`
- Cutting a release: version bump, tag, changelog

**Hand off to another skill when:**
- Finding the commit that introduced a bug with `git bisect` → `debugging-and-error-recovery`
- A secret was committed or pushed → `security-and-hardening` (rotate it first; untracking the file is not enough)
- Enforcing checks on every pull request → `ci-cd-and-automation`
- Deploying the release → `shipping-and-launch`; removing a deprecated API → `deprecation-and-migration`

## Core Principles

### Trunk-Based Development (Recommended)

Keep `main` always deployable. Work in short-lived branches and merge them back at least once a day. DORA's trunk-based development capability sets that bar (merge at least daily, three or fewer active branches) and links the practice to higher software delivery performance.

```
main ──●──●──●──●──●──●──●──●──●──  (always deployable)
        ╲      ╱  ╲    ╱
         ●──●─╱    ●──╱    ← short-lived branches (hours to a day)
```

This is the recommended default. Teams using gitflow or long-lived branches can adapt the principles (atomic commits, small changes, descriptive messages) to their branching model — the commit discipline matters more than the specific branching strategy.

- **Dev branches are costs.** Every day a branch lives, it accumulates merge risk.
- **Release branches are acceptable.** When you need to stabilize a release while main moves forward.
- **Feature flags > long branches.** Prefer deploying incomplete work behind flags rather than keeping it on a branch for weeks.

### 1. Commit Early, Commit Often

Each successful increment gets its own commit (the slice cycle is in `incremental-implementation`). Don't accumulate large uncommitted changes: a commit is a save point you can return to.

### 2. Atomic Commits

Each commit does one logical thing:

```
# Good: Each commit is self-contained
git log --oneline
a1b2c3d Add task creation endpoint with validation
d4e5f6g Add task creation form component
h7i8j9k Connect form to API and add loading state
m1n2o3p Add task creation tests (unit + integration)

# Bad: Everything mixed together
git log --oneline
x1y2z3a Add task feature, fix sidebar, update deps, refactor utils
```

To split a mixed working tree, stage by hunk (`git add -p`), commit, and repeat. Run the tests on each commit, not only the last.

### 3. Descriptive Messages

Commit messages explain the *why*, not just the *what*:

```
# Good: Explains intent
feat: add email validation to registration endpoint

Prevents invalid email formats from reaching the database.
Uses Zod schema validation at the route handler level,
consistent with existing validation patterns in auth.ts.

# Bad: Describes what's obvious from the diff
update auth.ts
```

**Format ([Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/)):**
```
<type>[optional scope][!]: <short description>

<optional body explaining why, not what>

<optional footer, e.g. BREAKING CHANGE: what consumers must change>
```

**Types:**
- `feat` — New feature (a minor version bump)
- `fix` — Bug fix (a patch bump)
- `refactor` — Code change that neither fixes a bug nor adds a feature
- `perf` — Performance improvement
- `test` — Adding or updating tests
- `docs` — Documentation only
- `build` / `ci` — Build system, dependencies, pipeline config
- `chore` — Other maintenance

A `!` after the type (`feat!: drop the v1 endpoint`) or a `BREAKING CHANGE:` footer marks a breaking change, which means a major bump. If the project uses the convention, enforce it with a `commit-msg` hook (see [Commit Hooks](#commit-hooks)) rather than by memory.

### 4. Keep Concerns Separate

Don't combine formatting changes with behavior changes. Don't combine refactors with features. Each type of change should be a separate commit — and ideally a separate PR:

```
# Good: Separate concerns
git commit -m "refactor: extract validation logic to shared utility"
git commit -m "feat: add phone number validation to registration"

# Bad: Mixed concerns
git commit -m "refactor validation and add phone number field"
```

**Separate refactoring from feature work.** A refactoring change and a feature change are two different changes — submit them separately. This makes each change easier to review, revert, and understand in history. Small cleanups (renaming a variable) can be included in a feature commit at reviewer discretion.

### 5. Size Your Changes

Aim for about 100 changed lines per commit or PR, and split anything near 1000. The size thresholds and splitting strategies live in `code-review-and-quality`.

## Branching Strategy

```
main (always deployable)
  │
  ├── feature/task-creation    ← One feature per branch
  ├── feature/user-settings    ← Parallel work
  └── fix/duplicate-tasks      ← Bug fixes
```

- Branch from `main` (or the team's default branch)
- Merge within a day where you can; a branch that lives for days is accumulating merge risk
- Delete branches after merge
- Prefer feature flags over long-lived branches for incomplete features
- Name branches `<type>/<short-description>`: `feature/task-creation`, `fix/duplicate-tasks`, `chore/update-deps`, `refactor/auth-module`

**Keep your branch current.** Fetch and update it from `main` often (`git fetch origin && git rebase origin/main` for a branch only you use; merge `origin/main` into a shared one). Small, frequent updates mean small conflicts.

**Rewriting a branch you already pushed** (after a rebase or amend) needs a force push. Use `git push --force-with-lease --force-if-includes`, never plain `--force`. With `--force-with-lease` alone, a teammate's commit pushed to the same branch was rejected at first, but after a `git fetch` (which editors run in the background) the same command overwrote that commit. Adding `--force-if-includes` rejected it. Never rewrite `main` or a branch others build on.

## Resolving Conflicts

1. **Show the common ancestor.** Set `git config --global merge.conflictStyle zdiff3`. Each conflict then shows the base version between the two sides, so you can see what each side *changed*, not just where they ended up:
   ```
   <<<<<<< HEAD
   limit = 50
   ||||||| 8096352
   limit = 10
   =======
   limit = 20
   >>>>>>> x
   ```
2. **Understand both intents before editing.** `git log --merge -p -- <file>` lists the commits on each side that touched the file. The right result usually keeps both changes; taking one side wholesale (`git checkout --ours` / `--theirs`) is correct only when you've confirmed the other side's change is obsolete. If the intent is unclear, ask the author instead of guessing.
3. **Regenerate generated files instead of merging them.** For a conflicted `package.json` and `package-lock.json`, resolve `package.json` by hand, then run `npm install`. In npm 10 that rewrote the conflicted lockfile with the dependencies from both sides and no conflict markers. Never hand-edit markers in a lockfile.
4. **Run the tests before you continue.** A merge with no textual conflict can still break: one side renames a function while the other adds a new call to it. Then `git add` the files and `git rebase --continue` (or commit the merge).

## Undoing and Recovering

| Situation | Command | Note |
|---|---|---|
| An attempt failed; return to the last commit | `git stash push -u -m "attempt: <what>"` | Keeps the attempt recoverable (`git stash list`). `git reset --hard HEAD` restored tracked files but left new files in place, and discards edits for good. |
| Undo the last local commit, keep the changes | `git reset --soft HEAD~1` | Only for commits not yet pushed |
| Undo a commit already pushed | `git revert <sha>` | Adds a new commit that reverses it; history others pulled stays intact |
| A commit "disappeared" after a reset or rebase | `git reflog`, then `git branch rescue <sha>` | The reflog has every commit HEAD pointed to, but not uncommitted edits |
| A file is in `.gitignore` but still shows changes | `git rm --cached <file>` and commit | `.gitignore` only affects untracked files. After `.env` was committed, adding it to `.gitignore` left it tracked; it stays in history either way, so treat any secret in it as leaked. |

Destructive commands (`git reset --hard`, `git clean -fd`, `git checkout -- .`, `git push --force`) discard work with no undo. An agent runs them only on its own changes and only after stashing or committing anything it might need.

## Working with Worktrees

For parallel AI agent work, give each agent its own worktree: a separate directory with its own branch, sharing one repository.

```bash
# Create a worktree on a new branch (-b); without -b the branch must already exist
git worktree add -b feature/task-creation ../project-task-creation main
git worktree add -b feature/user-settings ../project-user-settings main

git worktree list                                  # what's checked out where

# When done: remove the worktree, then the branch once it's merged
git worktree remove ../project-task-creation
git branch -d feature/task-creation
```

- **One branch, one worktree.** Git refused to check out a branch that another worktree already had.
- **Each worktree is a separate checkout.** Install dependencies in each one (`node_modules` is per directory), and give each its own dev-server port and test database so parallel runs don't collide.
- **Removing a worktree doesn't remove its branch,** and `git worktree remove` refused while the worktree had uncommitted or untracked files. `--force` deletes them for good, so commit or stash first.

## The Save Point Pattern

```
Agent starts work
    │
    ├── Makes a change
    │   ├── Test passes? → Commit → Continue
    │   └── Test fails? → Fix, or stash the attempt → Investigate from the last commit
    │
    └── Feature complete → All commits form a clean history
```

This pattern means you never lose more than one increment of work. If an agent goes off the rails, `git stash push -u` takes you back to the last commit and keeps the failed attempt for inspection (see [Undoing and Recovering](#undoing-and-recovering)).

## Change Summaries

After any modification, provide a structured summary. This makes review easier, documents scope discipline, and surfaces unintended changes:

```
CHANGES MADE:
- src/routes/tasks.ts: Added validation middleware to POST endpoint
- src/lib/validation.ts: Added TaskCreateSchema using Zod

THINGS I DIDN'T TOUCH (intentionally):
- src/routes/auth.ts: Has similar validation gap but out of scope
- src/middleware/error.ts: Error format could be improved (separate task)

POTENTIAL CONCERNS:
- The Zod schema is strict — rejects extra fields. Confirm this is desired.
- Added zod as a dependency (72KB gzipped) — already in package.json
```

This pattern catches wrong assumptions early and gives reviewers a clear map of the change. The "DIDN'T TOUCH" section is especially important — it shows you exercised scope discipline and didn't go on an unsolicited renovation.

## Pre-Commit Hygiene

Before every commit:

```bash
git diff --staged     # 1. Read exactly what you're about to commit
npm test              # 2. Tests
npm run lint          # 3. Lint
npx tsc --noEmit      # 4. Types
```

Scan for secrets with a real scanner, not a keyword grep; the setup is in `security-and-hardening`.

### Commit Hooks

Automate the checks with git hooks. With husky 9 and lint-staged:

```bash
npm install --save-dev husky lint-staged
npx husky init                     # adds "prepare": "husky" and .husky/pre-commit (runs npm test)
echo "npx lint-staged" > .husky/pre-commit
```

```json
// package.json
{
  "lint-staged": {
    "*.{ts,tsx}": ["eslint --fix", "prettier --write"],
    "*.{json,md}": ["prettier --write"]
  }
}
```

For Conventional Commits, add `@commitlint/cli` and `@commitlint/config-conventional`, a `commitlint.config.mjs` with `export default { extends: ['@commitlint/config-conventional'] };`, and a `.husky/commit-msg` hook containing `npx --no -- commitlint --edit "$1"`. With that hook, `update a.js` was rejected and `feat: add a` went through.

Hooks run on the developer's machine and `git commit --no-verify` skips them (a badly formatted file and a non-conventional message both went through). Run the same checks in CI so they can't be bypassed.

## Handling Generated Files

- **Commit generated files** only if the project expects them (e.g., `package-lock.json`, Prisma migrations)
- **Don't commit** build output (`dist/`, `.next/`), environment files (`.env`), or IDE config (`.vscode/settings.json` unless shared)
- **Have a `.gitignore`** from the first commit that covers: `node_modules/`, `dist/`, `.env`, `.env.local`, `*.pem`. Adding a pattern later does not untrack a file already committed (see [Undoing and Recovering](#undoing-and-recovering)).

## Using Git for Debugging

```bash
git log --oneline -20                 # what changed recently
git diff HEAD~5..HEAD -- src/         # how a directory changed
git log -S"applyDiscount" --oneline   # commits that added or removed this text
git blame src/services/task.ts        # who last changed each line
git log --grep="validation" --oneline # search commit messages
```

To find the commit that introduced a regression, use `git bisect run` as described in `debugging-and-error-recovery`.

## Release & Versioning

Commits are how *you* track change; a **version** is how your *consumers* track it. The moment anything else depends on your code — another team, a published package, a deployed client — "latest on main" stops being a sufficient answer to "what am I running, and is it safe to upgrade?" A version number and a changelog are the contract that answers it.

### Semantic Versioning

For anything with consumers, version `MAJOR.MINOR.PATCH` and let the number carry meaning:

```
  MAJOR  breaking change — consumers must change their code to upgrade
  MINOR  new functionality, backward-compatible — safe to upgrade
  PATCH  bug fix, backward-compatible — safe to upgrade
```

The number is a promise, so make the code match it. A "patch" that changes behavior consumers relied on is a major change wearing a disguise (Hyrum's Law — see the `api-and-interface-design` skill). A "fix" that changes an output format consumers parse is breaking even if the old format was a bug. When unsure whether a change is breaking, assume it is; a surprise major is far cheaper than a broken consumer.

Before 1.0.0, consumers' version ranges treat the minor number as the breaking one: npm's `^0.4.0` accepted 0.4.9 but not 0.5.0. Bump the minor for a breaking change in 0.x.

### Tag the release, and let the tag be the source of truth

A release is an immutable point in history, not a moving branch. Tag it with an annotated tag so it can always be reproduced, and keep the version in the manifest, the tag, and the changelog identical.

For an npm package at the repository root, `npm version` does the bump, commit, and tag in one step:

```bash
npm version minor -m "Release %s"   # package.json + package-lock.json → 1.4.0, commit "Release 1.4.0", annotated tag v1.4.0
git push --follow-tags              # pushes the commit and its annotated tags (not lightweight ones)
```

It refused to run with uncommitted changes. In a package that is not at the repository root (a monorepo workspace), it only edited `package.json`: no commit, no tag, exit code 0. There, commit and tag yourself:

```bash
git commit -am "Release 1.4.0"
git tag -a v1.4.0 -m "Release 1.4.0"
git push origin HEAD v1.4.0
```

**When someone else pushes or publishes.** If the release needs another person's approval, stop after the tag. Hand over the remaining steps as commands they can paste and run in order, not as prose such as "merge, then publish". Start from where you left the repository. If the release commit is on a branch, the merge comes first; otherwise the push sends a default branch that doesn't contain the release commit:

```bash
git switch main
git merge --ff-only release/v1.4.0   # puts the release commit, and so the tag, on main
git push origin main v1.4.0
npm publish                          # from the package's directory
```

Before you hand them over, check them against the repository: the branches exist, and the merge can fast-forward (`git merge-base --is-ancestor main release/v1.4.0` exits 0).

### Keep a changelog written for humans

A changelog is not `git log`. It's the curated, consumer-facing answer to "what changed and do I care?" — grouped by `Added / Changed / Deprecated / Removed / Fixed / Security`, newest on top, every entry phrased around user impact, not internal mechanics. The [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) format keeps an `Unreleased` section at the top:

```markdown
## [Unreleased]
### Added
- Export tasks as CSV

## [1.4.0] - 2025-06-12
### Added
- Bulk task import via CSV
### Fixed
- Timezone drift in recurring task due dates
### Deprecated
- `GET /v1/tasks/all` — use the paginated `GET /v1/tasks` (removal in 2.0)
```

Write the entry under `Unreleased` in the same change that makes the change, while the impact is fresh — not reconstructed from commit archaeology at release time. At release, rename `Unreleased` to the version and date and start a new empty `Unreleased` section. Breaking changes get a migration note and a deprecation window (follow the `deprecation-and-migration` skill); shipping the actual release is the `shipping-and-launch` skill's job — this section is the versioning contract that feeds it.

## Common Rationalizations

| Rationalization | Reality |
|---|---|
| "I'll commit when the feature is done" | One giant commit is impossible to review, debug, or revert. Commit each slice. |
| "The message doesn't matter" | Messages are documentation. Future you (and future agents) will need to understand what changed and why. |
| "We squash-merge anyway, so commits don't matter" | Squash-merging works when the PR is one logical change. A squashed PR that mixes a refactor, a fix, and a feature can only be reverted all at once. |
| "Branches add overhead" | Short-lived branches are free and prevent conflicting work from colliding. Long-lived branches are the problem — merge at least daily. |
| "I'll split this change later" | Large changes are harder to review, riskier to deploy, and harder to revert. Split before submitting, not after. |
| "I don't need a .gitignore" | Until `.env` with production secrets gets committed. Set it up immediately. |
| "`git reset --hard` gets me back to a clean state" | It left new files in place and threw away edits with no undo. `git stash push -u` does both jobs and keeps the attempt. |
| "`--force-with-lease` is always safe" | After a background fetch it overwrote a teammate's commit. Add `--force-if-includes`. |
| "The conflict markers are gone, so the merge is done" | A clean textual merge can still be semantically broken. Run the tests. |
| "It's just a small fix, bump the patch" | Check what consumers can observe. A behavior change they relied on is a major, whatever the diff size. |
| "The changelog is just the commit log" | Commits are for you; the changelog is for consumers, curated by impact. Generating one from raw commits buries what matters. |
| "We'll write the changelog at release time" | By then the impact is reconstructed from memory and half of it is missing. Write the entry under `Unreleased` with the change. |

## Red Flags

- Large uncommitted changes accumulating
- Commit messages like "fix", "update", "misc"
- Formatting changes mixed with behavior changes
- No `.gitignore` in the project
- Committing `node_modules/`, `.env`, or build artifacts
- Long-lived branches that diverge significantly from main
- `git push --force` (or `--force-with-lease` without `--force-if-includes`) on a branch others push to; any rewrite of `main`
- `git reset --hard`, `git clean -fd`, or `git checkout -- .` run without stashing first
- Conflicts resolved by taking one side wholesale, or by hand-editing a lockfile
- A merge or rebase continued without running the tests
- A commit chained after piped test output (`npm test | grep … && git commit`) without `set -o pipefail`: the pipe returns grep's exit code, so the commit runs even when tests fail
- A breaking change shipped under a minor or patch version bump
- A release with no tag, or a version number hand-edited out of sync with the tag
- A user-facing release with no changelog entry, or a changelog that's just dumped commit messages
- Release steps handed to someone else as prose, or as commands that don't work in order from where the repository was left

## Verification

For every commit:

- [ ] Commit does one logical thing
- [ ] Message explains the why, follows type conventions
- [ ] Tests pass before committing
- [ ] No secrets in the diff
- [ ] No formatting-only changes mixed with behavior changes
- [ ] `.gitignore` covers standard exclusions

For every merge or rebase:

- [ ] Each conflict keeps the intent of both sides, or the dropped side was confirmed obsolete
- [ ] Lockfiles and other generated files were regenerated, not hand-merged
- [ ] The full test suite passed after resolving
- [ ] Any force push used `--force-with-lease --force-if-includes` on a branch you own

For every release (anything with consumers):

- [ ] The version bump matches the change: breaking → major, additive → minor, fix → patch (in 0.x, breaking → minor)
- [ ] Manifest version, annotated tag, and changelog heading are identical, and the tag points at the release commit
- [ ] The changelog has a curated, human-readable entry grouped by impact, and a fresh empty `Unreleased` section
- [ ] If someone else pushes or publishes, they have the exact commands in order, starting from the branch the release commit is on
