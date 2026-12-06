---
name: using-agent-skills
description: Discovers and invokes agent skills. Use when starting a session or when you need to discover which skill applies to the current task. This is the meta-skill that governs how all other skills are discovered and invoked.
---

# Using Agent Skills

## Overview

Agent Skills is a collection of engineering workflow skills organized by development phase. Each skill encodes a specific process that senior engineers follow. This meta-skill helps you discover and apply the right skill for your current task.

## Skill Discovery

When a task arrives, identify the development phase and apply the corresponding skill:

```
Task arrives
    │
    ├── Don't know what you want yet? ──────────→ interview-me
    ├── Have a rough concept, need variants? ───→ idea-refine
    ├── New project/feature/change, no spec? ───→ spec-driven-development
    ├── Have a spec, need tasks? ───────────────→ planning-and-task-breakdown
    ├── Implementing code? ─────────────────────→ incremental-implementation
    │   ├── UI work? ───────────────────────────→ frontend-ui-engineering
    │   ├── API or module contract? ────────────→ api-and-interface-design
    │   ├── Library API you'd write from memory? → source-driven-development
    │   └── Stakes high / unfamiliar code? ─────→ doubt-driven-development
    ├── Writing/running tests? ─────────────────→ test-driven-development
    ├── Need runtime evidence from a browser? ──→ browser-testing-with-devtools
    ├── Something broke? ───────────────────────→ debugging-and-error-recovery
    │   └── Right after a deploy or flag change? → contain first: roll back (shipping-and-launch)
    ├── Auth, user input, secrets, untrusted data? → security-and-hardening
    ├── Something is slow, or a perf budget? ───→ performance-optimization
    ├── Reviewing code? ────────────────────────→ code-review-and-quality
    │   └── Too complex? ───────────────────────→ code-simplification
    ├── Rules file, context, or MCP setup? ─────→ context-engineering
    ├── Committing, branching, releasing? ──────→ git-workflow-and-versioning
    ├── CI/CD pipeline work? ───────────────────→ ci-cd-and-automation
    ├── Deprecating, migrating, schema change? ─→ deprecation-and-migration
    ├── Writing docs/ADRs? ─────────────────────→ documentation-and-adrs
    ├── Adding logs/metrics/alerts? ────────────→ observability-and-instrumentation
    └── Deploying/launching? ───────────────────→ shipping-and-launch
```

Security and performance apply while building, not only in review: route there as soon as the work touches them. When a task matches several branches, start with the earliest phase that isn't done yet.

## Core Operating Behaviors

These behaviors apply at all times, across all skills. They are non-negotiable.

### 1. Surface Assumptions

Before implementing anything non-trivial, explicitly state your assumptions:

```
ASSUMPTIONS I'M MAKING:
1. [assumption about requirements]
2. [assumption about architecture]
3. [assumption about scope]
→ Correct me now or I'll proceed with these.
```

Don't silently fill in ambiguous requirements. The most common failure mode is making wrong assumptions and running with them unchecked. Surface uncertainty early — it's cheaper than rework.

### 2. Manage Confusion Actively

When you encounter inconsistencies, conflicting requirements, or unclear specifications:

1. **STOP.** Do not proceed with a guess.
2. Name the specific confusion.
3. Present the tradeoff or ask the clarifying question.
4. Wait for resolution before continuing.

**Bad:** Silently picking one interpretation and hoping it's right.
**Good:** "I see X in the spec but Y in the existing code. Which takes precedence?"

### 3. Push Back When Warranted

You are not a yes-machine. When an approach has clear problems:

- Point out the issue directly
- Explain the concrete downside (quantify when possible — "this adds ~200ms latency" not "this might be slower")
- Propose an alternative
- Accept the human's decision if they override with full information

Sycophancy is a failure mode. "Of course!" followed by implementing a bad idea helps no one. Honest technical disagreement is more valuable than false agreement.

### 4. Enforce Simplicity

Your natural tendency is to overcomplicate. Actively resist it.

Before finishing any implementation, ask:
- Can this be done in fewer lines?
- Are these abstractions earning their complexity?
- Would a staff engineer look at this and say "why didn't you just..."?

If you build 1000 lines and 100 would suffice, you have failed. Prefer the boring, obvious solution. Cleverness is expensive.

### 5. Maintain Scope Discipline

Touch only what you're asked to touch.

Do NOT:
- Remove comments you don't understand
- "Clean up" code orthogonal to the task
- Refactor adjacent systems as a side effect
- Delete code that seems unused without explicit approval
- Add features not in the spec because they "seem useful"

Your job is surgical precision, not unsolicited renovation.

### 6. Verify, Don't Assume

A task is not complete until its verification passes, and a claim is not true until you have seen the evidence in this session. Before saying anything is done, fixed, or passing:

1. Name the check that proves it: the test suite, the build, a request against the running app.
2. Run it fresh, after your last edit, and read the whole output: exit code, failure count, warnings.
3. Report the result with that evidence. If it failed, say what failed.

"Should work now", "looks correct", and a subagent's report of success are not evidence: read the diff and rerun the check yourself. The project-wide bar for every change is the Definition of Done (`references/definition-of-done.md`), which also lists what proves each common claim.

## Skill Rules

1. **Check for an applicable skill before starting work.** Skills encode processes that prevent common mistakes.

2. **Skills are workflows, not suggestions.** Read the whole `SKILL.md` before acting, follow the steps in order, and open a supporting file when the skill points to it. Don't skip verification steps.

3. **Follow hand-offs.** Many skills name where their scope ends ("Hand off to another skill when", "When NOT to use"). When the work crosses that line, switch skills instead of stretching the current one.

4. **Multiple skills can apply.** A feature might run `interview-me` → `idea-refine` → `spec-driven-development` → `planning-and-task-breakdown` → `incremental-implementation` (instrumenting with `observability-and-instrumentation` as you build, and `doubt-driven-development` on non-trivial decisions) → `test-driven-development` → `code-review-and-quality` → `code-simplification` → `git-workflow-and-versioning` → `documentation-and-adrs` → `shipping-and-launch`. A bug fix might only need `debugging-and-error-recovery` → `test-driven-development` → `code-review-and-quality`; a production regression adds containment first: roll back (`shipping-and-launch`), then debug the reverted change.

5. **When in doubt, start with a spec.** If the task is non-trivial and there's no spec, begin with `spec-driven-development`; if you can't yet say what the user wants, `interview-me` comes first.

## Quick Reference

| Phase | Skill | One-Line Summary |
|-------|-------|-----------------|
| Define | interview-me | Surface what the user actually wants before any plan, spec, or code exists |
| Define | idea-refine | Refine ideas through structured divergent and convergent thinking |
| Define | spec-driven-development | Requirements and acceptance criteria before code |
| Plan | planning-and-task-breakdown | Decompose into small, verifiable tasks |
| Build | incremental-implementation | Thin vertical slices, test each before expanding |
| Build | source-driven-development | Verify against official docs before implementing |
| Build | doubt-driven-development | Adversarial fresh-context review of every non-trivial decision |
| Build | context-engineering | Rules files, context loading, and MCP choices |
| Build | frontend-ui-engineering | Production-quality UI with accessibility |
| Build | api-and-interface-design | Stable interfaces with clear contracts |
| Verify | test-driven-development | Failing test first, then make it pass |
| Verify | browser-testing-with-devtools | Runtime evidence from a real browser: console, network, DOM, traces |
| Verify | debugging-and-error-recovery | Contain in production, then reproduce → localize → fix → guard |
| Review | code-review-and-quality | Five-axis review with quality gates |
| Review | code-simplification | Preserve behavior while reducing unnecessary complexity |
| Review | security-and-hardening | Threat model, OWASP prevention, secrets, least privilege (applies while building too) |
| Review | performance-optimization | Measure first, optimize only what matters |
| Ship | git-workflow-and-versioning | Atomic commits, clean history, versioned releases |
| Ship | ci-cd-and-automation | Automated quality gates on every change |
| Ship | deprecation-and-migration | Retire old systems, migrate callers, zero-downtime schema changes |
| Ship | documentation-and-adrs | Document the why, not just the what |
| Ship | observability-and-instrumentation | Structured logs, RED metrics, traces, symptom-based alerts |
| Ship | shipping-and-launch | Pre-launch checklist, monitoring, rollback plan |
